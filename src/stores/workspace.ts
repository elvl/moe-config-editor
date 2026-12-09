import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { ACTIONS, type ActionId } from '@/domain/actions'
import { compareCharacters, parseCharacterFolderName, type Character } from '@/domain/character'
import { layoutOf, type KeyboardLayout } from '@/domain/keyboard'
import { boundsOf, pasteTargets, type CellAddress, type CellRange } from '@/domain/grid'
import {
  EMPTY_BINDING,
  sameBinding,
  withSlot,
  type Binding,
  type Key,
  type SlotIndex,
} from '@/domain/keys'
import {
  addSandboxColumns,
  addTab as addLayoutTab,
  initialLayout,
  moveColumns as moveLayoutColumns,
  nextTabName,
  placeNewColumns,
  removeSandboxColumns as removeLayoutSandboxColumns,
  removeTab as removeLayoutTab,
  renameTab as renameLayoutTab,
  sandboxTab,
  type ColumnDestination,
  type ColumnId,
  type Layout,
  type Tab,
  type TabId,
} from '@/domain/layout'
import type { Result } from '@/domain/result'
import {
  BLANK_SANDBOX_CHARACTER,
  INITIAL_SANDBOX_COLUMNS,
  isBlankSandboxCharacter,
  isSandboxColumn,
  sandboxColumnId,
  withSandboxBinding,
  type SandboxCharacter,
} from '@/domain/sandbox'
import { formatClipboard, parseClipboard, type ClipboardParseError } from '@/formats/clipboard'
import { buildExportArchive, exportArchiveName, type ExportOptions } from '@/formats/export-archive'
import {
  formatSavedWorkspace,
  parseSavedWorkspace,
  type SavedSandbox,
  type SavedWorkspace,
  type SavedWorkspaceParseError,
} from '@/formats/saved-workspace'
import {
  assignSlot as assignKeyconfigSlot,
  parseKeyconfig,
  readBindings,
  serializeKeyconfig,
  setBinding,
  type Keyconfig,
  type KeyconfigParseError,
} from '@/formats/keyconfig'
import { createDroppedUserdataSource, isDirectoryEntry } from '@/io/dropped-userdata-source'
import { downloadFile } from '@/io/download'
import { readKeyboardLayoutMap } from '@/io/keyboard-layout'
import type { PreferenceStorage } from '@/io/preference-storage'
import { KEYCONFIG_FILE_NAME, type FileRead, type UserdataSource } from '@/io/userdata-source'
import { useStatusLogStore } from '@/stores/status-log'

export type LoadError =
  KeyconfigParseError | { kind: 'missing' } | { kind: 'unreadable'; message: string }

// 読み込んだ時点の内容。変更済みかどうかを求めるために、編集しても変えない
export type LoadedCharacter = {
  character: Character
  keyconfig: Result<Keyconfig, LoadError>
}

// 編集中の内容。undo の対象になる(architecture.md の 3)。書き換えるときは新しい値を作る。
// keyconfigs は、実在のキャラのフォルダ名 → keyconfig.ini。読み込めたキャラだけを持つ。
// sandbox は、サンドボックスの列の ID → 架空のキャラ。ここにない列は空の列
export type WorkspaceDocument = {
  keyconfigs: ReadonlyMap<ColumnId, Keyconfig>
  layout: Layout
  sandbox: ReadonlyMap<ColumnId, SandboxCharacter>
}

export type WorkspaceLoadState =
  | { kind: 'empty' }
  | { kind: 'loading' }
  | { kind: 'rejected'; reason: 'not-a-folder' }
  | {
      kind: 'loaded'
      baseline: readonly LoadedCharacter[]
      document: WorkspaceDocument
      history: History
      // 前回記憶した並びになかったキャラ(D-024)。次に読み込むまで示す。undo の対象ではない
      newColumns: ReadonlySet<ColumnId>
    }

// undo/redo のための、今より前と後のドキュメント(D-008)。past の最後が直前、future の最後が直後
export type History = {
  past: readonly WorkspaceDocument[]
  future: readonly WorkspaceDocument[]
}

const EMPTY_HISTORY: History = { past: [], future: [] }

// 貼り付けられなかった理由。クリップボードの文字の形がおかしいか、ゲームに書けないキー名がある
export type PasteError = ClipboardParseError

// 1つの列(実在か架空のキャラ)の、1つの機能の3つの枠をまとめて書き換える指示
export type BindingChange = { columnId: ColumnId; actionId: ActionId; binding: Binding }

// 1つの列の、1つの機能の、1つの枠
export type SlotAddress = { columnId: ColumnId; actionId: ActionId; slot: SlotIndex }

// 表の1列。id は列の ID(実在のキャラはフォルダ名)。
// ok: 読み込めた実在のキャラ。ファイルに行がない機能は bindings に含まれない。
//   changedActions は、読み込んだときと割り当てが違う機能(保存せず、比べて求める)
// error: 読み込めなかった実在のキャラ
// sandbox: サンドボックスの架空のキャラ。bindings にない機能は空き。書き出さないので、変更済みかどうかは持たない
export type CharacterColumn =
  | {
      kind: 'ok'
      id: ColumnId
      character: Character
      bindings: ReadonlyMap<ActionId, Binding>
      changedActions: ReadonlySet<ActionId>
    }
  | { kind: 'error'; id: ColumnId; character: Character; error: LoadError }
  | { kind: 'sandbox'; id: ColumnId; name: string; bindings: ReadonlyMap<ActionId, Binding> }

function changedActionsOf(
  bindings: ReadonlyMap<ActionId, Binding>,
  baseline: ReadonlyMap<ActionId, Binding>,
): Set<ActionId> {
  // 編集で行が消えることはないので、編集後の側から比べれば足りる
  const changed = new Set<ActionId>()
  for (const [actionId, binding] of bindings) {
    const original = baseline.get(actionId)
    if (!original || !sameBinding(binding, original)) changed.add(actionId)
  }
  return changed
}

function columnOf(
  { character, keyconfig }: LoadedCharacter,
  document: WorkspaceDocument,
): CharacterColumn {
  const id = character.folderName
  if (!keyconfig.ok) return { kind: 'error', id, character, error: keyconfig.error }
  const edited = document.keyconfigs.get(id) ?? keyconfig.value
  const bindings = readBindings(edited)
  return {
    kind: 'ok',
    id,
    character,
    bindings,
    changedActions: changedActionsOf(bindings, readBindings(keyconfig.value)),
  }
}

function sandboxColumnOf(id: ColumnId, document: WorkspaceDocument): CharacterColumn {
  const { name, bindings } = document.sandbox.get(id) ?? BLANK_SANDBOX_CHARACTER
  return { kind: 'sandbox', id, name, bindings }
}

// 何も記憶していないときのサンドボックス。空の列を並べて始める(D-025)
function initialSandbox(): SavedSandbox {
  return {
    columns: Array.from({ length: INITIAL_SANDBOX_COLUMNS }, newSandboxColumnId),
    characters: new Map(),
  }
}

function newSandboxColumnId(): ColumnId {
  return sandboxColumnId(crypto.randomUUID())
}

function keyconfigsOf(characters: readonly LoadedCharacter[]): ReadonlyMap<ColumnId, Keyconfig> {
  return new Map(
    characters.flatMap(({ character, keyconfig }) =>
      keyconfig.ok ? [[character.folderName, keyconfig.value] as const] : [],
    ),
  )
}

function keyconfigOf(read: FileRead): Result<Keyconfig, LoadError> {
  switch (read.kind) {
    case 'found':
      return parseKeyconfig(read.bytes)
    case 'missing':
      return { ok: false, error: { kind: 'missing' } }
    case 'unreadable':
      return { ok: false, error: { kind: 'unreadable', message: read.message } }
  }
}

function savedLayoutError(error: SavedWorkspaceParseError): string {
  switch (error.kind) {
    case 'malformed':
      return '記憶していたタブの構成が壊れていたので、既定の並びにしました。'
    case 'unsupported-version':
      return '記憶していたタブの構成が、この版のツールでは読めない形式だったので、既定の並びにしました。'
  }
}

async function readCharacters(source: UserdataSource): Promise<LoadedCharacter[]> {
  // 命名規則に合わないフォルダは、ユーザーが自分で作ったものかもしれないので中に入らない
  const characters = (await source.listFolders()).flatMap(
    (folderName) => parseCharacterFolderName(folderName) ?? [],
  )
  return Promise.all(
    characters.map(async (character) => ({
      character,
      keyconfig: keyconfigOf(await source.readKeyconfig(character.folderName)),
    })),
  )
}

export const useWorkspaceStore = defineStore('workspace', () => {
  // 中身は書き換えずに丸ごと差し替えるので、深い追跡は要らない
  const loadState = shallowRef<WorkspaceLoadState>({ kind: 'empty' })

  // キー入力をゲームの表記に変えるための配列。調べられなければ、利用者の多い日本語配列とみなす(D-018)
  const keyboardLayout = ref<KeyboardLayout>('jis')

  const statusLog = useStatusLogStore()

  // タブの構成を記憶する場所。合成ルート(main.ts)が本番用を、テストがメモリ上のものを渡す
  let storage: PreferenceStorage | null = null

  function connectStorage(next: PreferenceStorage) {
    storage = next
  }

  // 開いているタブ。タブの構成はドキュメントにあるが、どれを開いているかは undo の対象にしない
  const activeTabId = ref<TabId | null>(null)

  // すべての実在のキャラの列。保存せずに読み込んだ内容から求める
  const realColumns = computed(() => {
    const state = loadState.value
    return state.kind === 'loaded'
      ? new Map(
          state.baseline.map((character) => [
            character.character.folderName,
            columnOf(character, state.document),
          ]),
        )
      : new Map<ColumnId, CharacterColumn>()
  })

  const sandboxColumns = computed(() => {
    const state = loadState.value
    return state.kind === 'loaded'
      ? new Map(
          state.document.layout.sandbox.map((id) => [id, sandboxColumnOf(id, state.document)]),
        )
      : new Map<ColumnId, CharacterColumn>()
  })

  // 空のタブを開いていても表(とタブ)は出すので、表を出すかどうかはタブの中身ではなくこれで決める
  const hasCharacters = computed(() => realColumns.value.size > 0)

  // 実在のキャラのタブ
  const tabs = computed(() =>
    loadState.value.kind === 'loaded' ? loadState.value.document.layout.tabs : [],
  )

  // サンドボックスの列の並びが変わったときだけ、サンドボックスのタブを作り直す。
  // タブが同じなら、サンドボックスの表は描き直されない
  const sandboxOrder = computed<readonly ColumnId[]>(() =>
    loadState.value.kind === 'loaded' ? loadState.value.document.layout.sandbox : [],
  )
  const sandbox = computed(() => sandboxTab(sandboxOrder.value))

  // 画面に並べるすべてのタブ。サンドボックスは最後に固定する(D-025)
  const allTabs = computed(() =>
    loadState.value.kind === 'loaded' ? [...tabs.value, sandbox.value] : [],
  )

  // 開いているタブ。消されたなどで見つからなければ、最初のタブ
  const activeTab = computed(
    () => allTabs.value.find((tab) => tab.id === activeTabId.value) ?? allTabs.value[0] ?? null,
  )

  // タブの表に並べる列。タブの並び順で、落とした userdata にあるキャラと、架空のキャラ
  function columnsOf(tab: Tab): CharacterColumn[] {
    return tab.columns.flatMap(
      (id) => realColumns.value.get(id) ?? sandboxColumns.value.get(id) ?? [],
    )
  }

  // 開いているタブの列。表の操作(選択の位置など)はこの並びで数える
  const columns = computed(() => (activeTab.value ? columnsOf(activeTab.value) : []))

  const newColumns = computed(() =>
    loadState.value.kind === 'loaded' ? loadState.value.newColumns : new Set<ColumnId>(),
  )

  // 記憶していた内容を読む。初回(何も記憶していない)と、読めなかったときは null
  function readSaved(): SavedWorkspace | null {
    const text = storage?.read() ?? null
    if (text === null) return null
    const saved = parseSavedWorkspace(text)
    if (saved.ok) return saved.value
    statusLog.post('error', savedLayoutError(saved.error))
    return null
  }

  async function load(source: UserdataSource) {
    loadState.value = { kind: 'loading' }
    const baseline = await readCharacters(source)
    const present = baseline
      .toSorted((a, b) => compareCharacters(a.character, b.character))
      .map(({ character }) => character.folderName)
    const saved = readSaved()
    const savedSandbox = saved?.sandbox ?? initialSandbox()
    // 初回は、全部を新しいキャラとして示しても意味がないので、すべて既知として既定の順に並べる(D-024)
    const { layout, added } = saved
      ? placeNewColumns({ tabs: saved.tabs, sandbox: savedSandbox.columns }, present)
      : { layout: initialLayout(crypto.randomUUID(), present, savedSandbox.columns), added: [] }
    loadState.value = {
      kind: 'loaded',
      baseline,
      document: { keyconfigs: keyconfigsOf(baseline), layout, sandbox: savedSandbox.characters },
      history: EMPTY_HISTORY,
      newColumns: new Set(added),
    }
    activeTabId.value = null
    statusLog.post(
      'info',
      saved
        ? `${present.length} キャラを読み込みました(既存 ${present.length - added.length}、新規 ${added.length})`
        : `${present.length} キャラを読み込みました`,
    )
  }

  // タブの構成かサンドボックスの中身が変わるたびに記憶する。undo で戻したときも記憶し直す。
  // 実在のキャラの割り当てを変えただけでは書かない(ゲームのファイルが正なので記憶しない)。
  // 同期で書くのは、テストで書いた結果をすぐ確かめられるようにするため(書くのは小さな JSON)
  watch(
    [
      () => (loadState.value.kind === 'loaded' ? loadState.value.document.layout : null),
      () => (loadState.value.kind === 'loaded' ? loadState.value.document.sandbox : null),
    ],
    ([layout, characters]) => {
      if (!layout || !characters || !storage) return
      const written = storage.write(formatSavedWorkspace(layout, characters))
      if (!written.ok)
        statusLog.post('error', `タブの構成を記憶できませんでした: ${written.message}`)
    },
    { flush: 'sync' },
  )

  // 読み込んだときから割り当てを変えたキャラ。どのタブにあるかに関係なく、書き出す対象
  const changedCharacters = computed(() =>
    [...realColumns.value.values()]
      .flatMap((column) =>
        column.kind === 'ok' && column.changedActions.size > 0 ? [column.character] : [],
      )
      .toSorted(compareCharacters),
  )

  // 書き出しても、変更済みのまま残す。展開したかどうかはツールから分からないため(D-020)
  function buildExport(options: ExportOptions) {
    const state = loadState.value
    if (state.kind !== 'loaded') throw new Error('読み込む前に書き出そうとした')
    const files = changedCharacters.value.map(({ folderName }) => {
      const original = state.baseline.find(({ character }) => character.folderName === folderName)
      const edited = state.document.keyconfigs.get(folderName)
      // 変更したキャラは、読み込めたキャラだけ
      if (!original?.keyconfig.ok || !edited) throw new Error(`書き出せないキャラ: ${folderName}`)
      return {
        path: `${folderName}/${KEYCONFIG_FILE_NAME}`,
        original: serializeKeyconfig(original.keyconfig.value),
        edited: serializeKeyconfig(edited),
      }
    })
    return {
      fileName: exportArchiveName(options.exportedAt),
      bytes: buildExportArchive(files, options),
    }
  }

  function downloadExport(includeBackup: boolean) {
    const { fileName, bytes } = buildExport({ includeBackup, exportedAt: new Date() })
    downloadFile(fileName, bytes, 'application/zip')
  }

  // ユーザーの1操作を、履歴の1項目にする(architecture.md の 3)。
  // edit が1つもキャラを書き換えなければ、何も変わらない操作なので履歴に積まない
  function commit(edit: (document: WorkspaceDocument) => WorkspaceDocument) {
    const state = loadState.value
    if (state.kind !== 'loaded') throw new Error('読み込む前に編集しようとした')
    const document = edit(state.document)
    if (document === state.document) return
    loadState.value = {
      ...state,
      document,
      history: { past: [...state.history.past, state.document], future: [] },
    }
  }

  function assignSlot({ columnId, actionId, slot }: SlotAddress, key: Key | null) {
    commit((document) => {
      if (isSandboxColumn(columnId)) {
        const character = document.sandbox.get(columnId) ?? BLANK_SANDBOX_CHARACTER
        const binding = character.bindings.get(actionId) ?? EMPTY_BINDING
        const edited = withSandboxBinding(character, actionId, withSlot(binding, slot, key))
        return edited === character
          ? document
          : { ...document, sandbox: new Map(document.sandbox).set(columnId, edited) }
      }
      const keyconfig = document.keyconfigs.get(columnId)
      // 画面は、読み込めたキャラの枠しか入力待ちにしない
      if (!keyconfig) throw new Error(`編集できないキャラの枠を書き換えようとした: ${columnId}`)
      const edited = assignKeyconfigSlot(keyconfig, actionId, slot, key)
      return edited === keyconfig
        ? document
        : { ...document, keyconfigs: new Map(document.keyconfigs).set(columnId, edited) }
    })
  }

  // 範囲への貼り付けやクリア。範囲には読み込めなかったキャラの列も入りうるので、それは飛ばす
  function setBindings(changes: readonly BindingChange[]) {
    commit((document) => {
      let keyconfigs = document.keyconfigs
      let sandbox = document.sandbox
      for (const { columnId, actionId, binding } of changes) {
        if (isSandboxColumn(columnId)) {
          const character = sandbox.get(columnId) ?? BLANK_SANDBOX_CHARACTER
          const next = withSandboxBinding(character, actionId, binding)
          if (next !== character) sandbox = new Map(sandbox).set(columnId, next)
          continue
        }
        const keyconfig = keyconfigs.get(columnId)
        if (!keyconfig) continue
        const next = setBinding(keyconfig, actionId, binding)
        if (next !== keyconfig) keyconfigs = new Map(keyconfigs).set(columnId, next)
      }
      return keyconfigs === document.keyconfigs && sandbox === document.sandbox
        ? document
        : { ...document, keyconfigs, sandbox }
    })
  }

  // --- 表の範囲の操作。範囲は、表に並べた列(columns)と機能の表(ACTIONS)の番号で指す ---

  function bindingAt({ column, row }: CellAddress): Binding {
    const target = columns.value[column]
    const action = ACTIONS[row]
    // 行がない機能と、読み込めなかったキャラのセルは、すべて空きとして写す
    if (!target || target.kind === 'error' || !action) return EMPTY_BINDING
    return target.bindings.get(action.id) ?? EMPTY_BINDING
  }

  function changeAt({ column, row }: CellAddress, binding: Binding): BindingChange[] {
    const target = columns.value[column]
    const action = ACTIONS[row]
    return target && action ? [{ columnId: target.id, actionId: action.id, binding }] : []
  }

  function cellsOf(range: CellRange): CellAddress[][] {
    const { left, top, right, bottom } = boundsOf(range)
    return Array.from({ length: bottom - top + 1 }, (_, i) =>
      Array.from({ length: right - left + 1 }, (_, j) => ({ column: left + j, row: top + i })),
    )
  }

  // OS のクリップボードに入れる文字
  function copyRange(range: CellRange): string {
    return formatClipboard(cellsOf(range).map((cells) => cells.map(bindingAt)))
  }

  function clearRange(range: CellRange) {
    setBindings(
      cellsOf(range)
        .flat()
        .flatMap((cell) => changeAt(cell, EMPTY_BINDING)),
    )
  }

  // コピーした範囲を、選択範囲に敷き詰める(spec の M3)。1回の undo で戻せる
  function pasteRange(range: CellRange, text: string): Result<undefined, PasteError> {
    const parsed = parseClipboard(text)
    if (!parsed.ok) return parsed
    const block = parsed.value
    const copied = { columns: block[0]?.length ?? 0, rows: block.length }
    const size = { columns: columns.value.length, rows: ACTIONS.length }
    setBindings(
      pasteTargets(range, copied, size).flatMap(({ target, source }) =>
        changeAt(target, block[source.row]?.[source.column] ?? EMPTY_BINDING),
      ),
    )
    return { ok: true, value: undefined }
  }

  // --- タブ ---

  function editLayout(edit: (layout: Layout) => Layout) {
    commit((document) => {
      const layout = edit(document.layout)
      return layout === document.layout ? document : { ...document, layout }
    })
  }

  function selectTab(id: TabId) {
    activeTabId.value = id
  }

  // 作ったタブを開く
  function addTab() {
    const id = crypto.randomUUID()
    editLayout((layout) => addLayoutTab(layout, id, nextTabName(layout)))
    activeTabId.value = id
  }

  function renameTab(id: TabId, name: string) {
    editLayout((layout) => renameLayoutTab(layout, id, name))
  }

  function removeTab(id: TabId) {
    editLayout((layout) => removeLayoutTab(layout, id))
  }

  function moveColumns(columns: readonly ColumnId[], destination: ColumnDestination) {
    editLayout((layout) => moveLayoutColumns(layout, columns, destination))
  }

  // --- サンドボックス(D-025) ---

  function addSandboxColumn() {
    editLayout((layout) => addSandboxColumns(layout, [newSandboxColumnId()]))
  }

  // 消すのに確認はしない。undo で戻せるため
  function removeSandboxColumns(ids: readonly ColumnId[]) {
    commit((document) => {
      const layout = removeLayoutSandboxColumns(document.layout, ids)
      if (layout === document.layout) return document
      const sandbox = new Map(document.sandbox)
      for (const id of ids) sandbox.delete(id)
      return { ...document, layout, sandbox }
    })
  }

  // 名前は空でもよい(D-025)
  function renameSandboxCharacter(id: ColumnId, name: string) {
    commit((document) => {
      const character = document.sandbox.get(id) ?? BLANK_SANDBOX_CHARACTER
      if (!isSandboxColumn(id) || character.name === name) return document
      return { ...document, sandbox: new Map(document.sandbox).set(id, { ...character, name }) }
    })
  }

  // 実在のキャラのキーと名前を、サンドボックスの空の列に前から順に写す。空の列が足りなければ足す。
  // サーバーは架空のキャラにはないので写さない。読み込めなかったキャラは写さない
  function duplicateToSandbox(ids: readonly ColumnId[]) {
    const sources = ids.flatMap((id) => {
      const column = realColumns.value.get(id)
      return column?.kind === 'ok' ? [column] : []
    })
    if (sources.length === 0) return
    commit((document) => {
      const blanks = document.layout.sandbox.filter((id) =>
        isBlankSandboxCharacter(document.sandbox.get(id) ?? BLANK_SANDBOX_CHARACTER),
      )
      const added = Array.from({ length: Math.max(0, sources.length - blanks.length) }, () =>
        newSandboxColumnId(),
      )
      const targets = [...blanks, ...added]
      const sandbox = new Map(document.sandbox)
      sources.forEach(({ character, bindings }, index) => {
        const target = targets[index]
        if (target) sandbox.set(target, { name: character.name, bindings })
      })
      return { ...document, layout: addSandboxColumns(document.layout, added), sandbox }
    })
    statusLog.post('info', `${sources.length} キャラをサンドボックスに複製しました`)
  }

  const canUndo = computed(
    () => loadState.value.kind === 'loaded' && loadState.value.history.past.length > 0,
  )
  const canRedo = computed(
    () => loadState.value.kind === 'loaded' && loadState.value.history.future.length > 0,
  )

  function undo() {
    const state = loadState.value
    const previous = state.kind === 'loaded' ? state.history.past.at(-1) : undefined
    if (state.kind !== 'loaded' || !previous) return
    loadState.value = {
      ...state,
      document: previous,
      history: {
        past: state.history.past.slice(0, -1),
        future: [...state.history.future, state.document],
      },
    }
  }

  function redo() {
    const state = loadState.value
    const next = state.kind === 'loaded' ? state.history.future.at(-1) : undefined
    if (state.kind !== 'loaded' || !next) return
    loadState.value = {
      ...state,
      document: next,
      history: {
        past: [...state.history.past, state.document],
        future: state.history.future.slice(0, -1),
      },
    }
  }

  async function loadDropped(entry: FileSystemEntry | null) {
    if (!entry || !isDirectoryEntry(entry)) {
      loadState.value = { kind: 'rejected', reason: 'not-a-folder' }
      return
    }
    // 配列は Windows の設定で変えられるので、読み込むたびに調べ直す
    const layoutMap = await readKeyboardLayoutMap()
    if (layoutMap) keyboardLayout.value = layoutOf(layoutMap)
    await load(await createDroppedUserdataSource(entry))
  }

  return {
    loadState,
    keyboardLayout,
    connectStorage,
    hasCharacters,
    tabs,
    allTabs,
    sandboxTab: sandbox,
    activeTab,
    columnsOf,
    columns,
    newColumns,
    selectTab,
    addTab,
    renameTab,
    removeTab,
    moveColumns,
    addSandboxColumn,
    removeSandboxColumns,
    renameSandboxCharacter,
    duplicateToSandbox,
    changedCharacters,
    load,
    loadDropped,
    assignSlot,
    setBindings,
    copyRange,
    clearRange,
    pasteRange,
    canUndo,
    canRedo,
    undo,
    redo,
    buildExport,
    downloadExport,
  }
})
