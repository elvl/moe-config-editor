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
import type { MacroBook } from '@/domain/macro'
import { planRebase, type EditConflict, type RebasePlan } from '@/domain/rebase'
import type { Result } from '@/domain/result'
import {
  BLANK_SANDBOX_CHARACTER,
  INITIAL_SANDBOX_COLUMNS,
  isBlankSandboxCharacter,
  isSandboxColumn,
  sandboxColumnId,
  sandboxName,
  withSandboxBinding,
  type SandboxCharacter,
} from '@/domain/sandbox'
import { formatClipboard, parseClipboard, type ClipboardParseError } from '@/formats/clipboard'
import { buildExportArchive, exportArchiveName, type BackupFile } from '@/formats/export-archive'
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
  blankKeyconfig,
  readBindings,
  serializeKeyconfig,
  setBinding,
  type Keyconfig,
  type KeyconfigParseError,
} from '@/formats/keyconfig'
import { parseUserDat, type UserDatParseError } from '@/formats/user-dat'
import {
  createDroppedUserdataSource,
  isDirectoryEntry,
  isGameFolder,
} from '@/io/dropped-userdata-source'
import { writeImageToClipboard } from '@/io/clipboard-image'
import { downloadFile } from '@/io/download'
import { readKeyboardLayoutMap } from '@/io/keyboard-layout'
import type { PreferenceStorage } from '@/io/preference-storage'
import {
  KEYCONFIG_FILE_NAME,
  USER_DAT_FILE_NAME,
  type CharacterFileName,
  type FileRead,
  type UserdataSource,
} from '@/io/userdata-source'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'

type UnreadableError = { kind: 'unreadable'; message: string }

// keyconfig.ini がないのは失敗ではなく、すべて空きとして始める(D-050)
export type LoadError = KeyconfigParseError | UnreadableError

// マクロ(user.dat)を読めなかった理由。読めなくても、キー設定の編集はできる
export type MacroLoadError = UserDatParseError | UnreadableError | { kind: 'missing' }

// 読み込んだときのファイルのバイト列と更新日時(ミリ秒)。バックアップにそのまま入れ、ディスクの最新と比べる(D-045)
export type OriginalFile = { bytes: Uint8Array; modifiedAt: number }

// 読み込んだ時点の内容。変更済みかどうかを求めるために、編集しても変えない。
// originals は読めたファイルだけを持つ
export type LoadedCharacter = {
  character: Character
  keyconfig: Result<Keyconfig, LoadError>
  macros: Result<MacroBook, MacroLoadError>
  originals: Partial<Record<CharacterFileName, OriginalFile>>
}

// 編集中の内容。undo の対象になる(architecture.md の 3)。書き換えるときは新しい値を作る。
// keyconfigs は、実在のキャラのフォルダ名 → keyconfig.ini。読み込めたキャラだけを持つ。
// sandbox は、サンドボックスの列の ID → 架空のキャラ。ここにない列は空の列
export type WorkspaceDocument = {
  keyconfigs: ReadonlyMap<ColumnId, Keyconfig>
  layout: Layout
  sandbox: ReadonlyMap<ColumnId, SandboxCharacter>
}

// 編集の場の全体。起動したときから、記憶していたタブの構成とサンドボックスで始まり、表を出せる。
// baseline は、読み込んだ userdata の、読み込んだ時点の内容。読み込む前は空。
// 列は baseline と document の両方から求めるので、食い違わないよう1つの値で持ち、丸ごと差し替える
export type WorkspaceState = {
  baseline: readonly LoadedCharacter[]
  // baseline を読んだ時刻(ミリ秒)。読み込む前は null
  loadedAt: number | null
  // 前回記憶した並びになかったキャラ(D-024)。次に読み込むまで示す。undo の対象ではない
  newColumns: ReadonlySet<ColumnId>
  document: WorkspaceDocument
  history: History
}

// 落とされたものを読み込めなかった理由
export type LoadFailure = 'not-a-folder' | 'game-folder' | 'no-characters'

// 読み込みの画面(モーダル)に出す、読み込みの進み具合。失敗しても、表示中の内容はそのまま残す
export type LoadStatus =
  { kind: 'idle' } | { kind: 'loading' } | { kind: 'failed'; reason: LoadFailure }

// ゲームとツールの両方で、同じキャラの同じ機能を違う割り当てに変えたもの
export type CharacterConflict = { character: Character; conflict: EditConflict }

// 書き出しの前に userdata を落とし直して、編集を残したまま最新にする(D-045)進み具合。
// conflicts: 読み直した内容(latest)を、ぶつかりをどちらで解くか選ばれるまで持っておく。表示中の内容はまだ変えない
// done: 最新にした。updated は、読み込んだ後にゲームでファイルの中身が変わっていたキャラ
export type RecheckStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'failed'; reason: LoadFailure }
  | {
      kind: 'conflicts'
      latest: readonly LoadedCharacter[]
      conflicts: readonly CharacterConflict[]
    }
  | { kind: 'done'; updated: readonly Character[] }

// ぶつかった機能に、どちらの割り当てを使うか
export type ConflictChoice = 'tool' | 'game'

// バックアップに入れるもの。characters は、書き換えるキャラだけか、全キャラか
// (all は、ログを抱えた userdata から設定だけを控えたい人のため)。userDat は、keyconfig.ini に加えて
// user.dat(マクロ)も入れるか。ツールは user.dat を書き換えないが、控えがあると助かる(作業者、D-046)
export type BackupOptions = { characters: 'changed' | 'all'; userDat: boolean }

export type ExportOptions = { backup: BackupOptions; exportedAt: Date }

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
// ok: 読み込めた実在のキャラ。bindings にない機能(ファイルに行がない機能)は空き。
//   changedActions は、読み込んだときと割り当てが違う機能(保存せず、比べて求める)
// error: 読み込めなかった実在のキャラ
// sandbox: サンドボックスの架空のキャラ。bindings にない機能は空き。書き出さないので、変更済みかどうかは持たない
// 画面に出す名前と割り当て。エミュレーターやカードが、実在のキャラと架空のキャラを同じに扱うために使う
export type NamedBindings = { name: string; bindings: ReadonlyMap<ActionId, Binding> }

// 開いているタブの index 番目の列の、名前と割り当て。読み込めなかった列には割り当てがないので null。
// 架空のキャラの名前は空でもよいので、空なら左から何番目かで呼ぶ
export function namedBindingsOf(
  column: CharacterColumn | undefined,
  index: number,
): NamedBindings | null {
  switch (column?.kind) {
    case 'ok':
      return { name: column.character.name, bindings: column.bindings }
    case 'sandbox':
      return { name: sandboxName(column.name, index), bindings: column.bindings }
    case 'error':
    case undefined:
      return null
  }
}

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
    if (!sameBinding(binding, baseline.get(actionId) ?? EMPTY_BINDING)) changed.add(actionId)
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

// 何も読み込んでいない状態。saved が null なら、何も記憶していない
function initialState(saved: SavedWorkspace | null): WorkspaceState {
  const sandbox = saved?.sandbox ?? initialSandbox()
  const layout = saved
    ? { tabs: saved.tabs, sandbox: sandbox.columns }
    : initialLayout(crypto.randomUUID(), [], sandbox.columns)
  return {
    baseline: [],
    loadedAt: null,
    newColumns: new Set(),
    document: { keyconfigs: new Map(), layout, sandbox: sandbox.characters },
    history: EMPTY_HISTORY,
  }
}

// 記憶した並びに、実在のキャラが1人もいない。初めて読み込むときは、全部を新しいキャラとして示しても
// 意味がないので、すべて既知として既定の順に並べる(D-024)。並びから実在のキャラが消えることはないので、
// 一度でも読み込めば初回ではなくなる
function isFirstLoad(layout: Layout): boolean {
  return layout.tabs.every((tab) => tab.columns.length === 0)
}

function keyconfigsOf(characters: readonly LoadedCharacter[]): ReadonlyMap<ColumnId, Keyconfig> {
  return new Map(
    characters.flatMap(({ character, keyconfig }) =>
      keyconfig.ok ? [[character.folderName, keyconfig.value] as const] : [],
    ),
  )
}

// 読めたファイルを parse に渡す。読めなかったことは、parse の失敗と同じ形で返す。
// ファイルがないときの扱いはファイルによって違うので、whenMissing で受け取る
function parsedFile<T, E, M>(
  read: FileRead,
  parse: (bytes: Uint8Array) => Result<T, E>,
  whenMissing: Result<T, M>,
): Result<T, E | M | UnreadableError> {
  switch (read.kind) {
    case 'found':
      return parse(read.bytes)
    case 'missing':
      return whenMissing
    case 'unreadable':
      return { ok: false, error: { kind: 'unreadable', message: read.message } }
  }
}

function savedLayoutError(error: SavedWorkspaceParseError): string {
  switch (error.kind) {
    case 'malformed':
      return TEXT.statusLog.savedLayoutMalformed
    case 'unsupported-version':
      return TEXT.statusLog.savedLayoutUnsupported
  }
}

function originalOf({ bytes, modifiedAt }: OriginalFile): OriginalFile {
  return { bytes, modifiedAt }
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index])
}

// 読み込んだ後に、ゲームが keyconfig.ini の中身を変えたか。日時ではなく中身で比べる。
// ゲームは中身が同じでも書き直すことがあり、ツールの ZIP を展開しても日時は新しくなるため
function changedOnDisk(before: LoadedCharacter, latest: LoadedCharacter): boolean {
  const a = before.originals[KEYCONFIG_FILE_NAME]
  const b = latest.originals[KEYCONFIG_FILE_NAME]
  return a === undefined || b === undefined ? a !== b : !sameBytes(a.bytes, b.bytes)
}

async function readCharacters(source: UserdataSource): Promise<LoadedCharacter[]> {
  // 命名規則に合わないフォルダは、ユーザーが自分で作ったものかもしれないので中に入らない
  const characters = (await source.listFolders()).flatMap(
    (folderName) => parseCharacterFolderName(folderName) ?? [],
  )
  return Promise.all(
    characters.map(async (character) => {
      const [keyconfig, userDat] = await Promise.all([
        source.readCharacterFile(character.folderName, KEYCONFIG_FILE_NAME),
        source.readCharacterFile(character.folderName, USER_DAT_FILE_NAME),
      ])
      return {
        character,
        keyconfig: parsedFile(keyconfig, parseKeyconfig, { ok: true, value: blankKeyconfig() }),
        macros: parsedFile(userDat, parseUserDat, { ok: false, error: { kind: 'missing' } }),
        originals: {
          ...(keyconfig.kind === 'found' && { [KEYCONFIG_FILE_NAME]: originalOf(keyconfig) }),
          ...(userDat.kind === 'found' && { [USER_DAT_FILE_NAME]: originalOf(userDat) }),
        },
      }
    }),
  )
}

export const useWorkspaceStore = defineStore('workspace', () => {
  // 中身は書き換えずに丸ごと差し替えるので、深い追跡は要らない。
  // 記憶する場所がつながれば、記憶していた内容で始め直す(connectStorage)
  const state = shallowRef<WorkspaceState>(initialState(null))

  const loadStatus = ref<LoadStatus>({ kind: 'idle' })

  // キー入力をゲームの表記に変えるための配列。調べられなければ、利用者の多い日本語配列とみなす(D-018)
  const keyboardLayout = ref<KeyboardLayout>('jis')

  const statusLog = useStatusLogStore()

  // タブの構成を記憶する場所。合成ルート(main.ts)が本番用を、テストがメモリ上のものを渡す
  let storage: PreferenceStorage | null = null

  function connectStorage(next: PreferenceStorage) {
    storage = next
    state.value = initialState(readSaved())
  }

  // 開いているタブ。タブの構成はドキュメントにあるが、どれを開いているかは undo の対象にしない
  const activeTabId = ref<TabId | null>(null)

  // すべての実在のキャラの列。保存せずに読み込んだ内容から求める
  const realColumns = computed(() => {
    const { baseline, document } = state.value
    return new Map(
      baseline.map((character) => [character.character.folderName, columnOf(character, document)]),
    )
  })

  const sandboxColumns = computed(() => {
    const { document } = state.value
    return new Map(document.layout.sandbox.map((id) => [id, sandboxColumnOf(id, document)]))
  })

  // 実在のキャラのタブ
  const tabs = computed(() => state.value.document.layout.tabs)

  // サンドボックスの列の並びが変わったときだけ、サンドボックスのタブを作り直す。
  // タブが同じなら、サンドボックスの表は描き直されない
  const sandboxOrder = computed(() => state.value.document.layout.sandbox)
  const sandbox = computed(() => sandboxTab(sandboxOrder.value))

  // 画面に並べるすべての表のタブ。サンドボックスは最後に固定する(D-025)。エイリアスのタブは表のタブではないので入れない
  const allTabs = computed(() => [...tabs.value, sandbox.value])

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

  const newColumns = computed(() => state.value.newColumns)

  // エミュレーターに出すマクロ。マクロを読めなかった実在のキャラと、架空のキャラは null
  function macrosOf(columnId: ColumnId): MacroBook | null {
    const loaded = state.value.baseline.find(({ character }) => character.folderName === columnId)
    return loaded?.macros.ok ? loaded.macros.value : null
  }

  // 記憶していた内容を読む。初回(何も記憶していない)と、読めなかったときは null
  function readSaved(): SavedWorkspace | null {
    const text = storage?.read() ?? null
    if (text === null) return null
    const saved = parseSavedWorkspace(text)
    if (saved.ok) return saved.value
    statusLog.post('error', savedLayoutError(saved.error))
    return null
  }

  // 読み込んだ内容を、表の元にする。新しいキャラは、最初のタブの先頭に既定の順で入る。
  // 初回は最初のタブが空なので、既定の順に並ぶ。割り当ての元が変わるので、undo の履歴は捨てる
  function replaceBaseline(
    baseline: readonly LoadedCharacter[],
    keyconfigs: ReadonlyMap<ColumnId, Keyconfig>,
  ) {
    const present = baseline
      .toSorted((a, b) => compareCharacters(a.character, b.character))
      .map(({ character }) => character.folderName)
    const { document } = state.value
    const firstLoad = isFirstLoad(document.layout)
    const { layout, added } = placeNewColumns(document.layout, present)
    state.value = {
      baseline,
      loadedAt: Date.now(),
      newColumns: new Set(firstLoad ? [] : added),
      document: { ...document, keyconfigs, layout },
      history: EMPTY_HISTORY,
    }
    return { present, added, firstLoad }
  }

  // 読み込み直すと、実在のキャラの割り当ては落としたファイルの内容に置き換わる。
  // キャラが1人もいなければ、落とすフォルダを間違えたとみなし、表示中の内容は残す
  async function load(source: UserdataSource) {
    loadStatus.value = { kind: 'loading' }
    const baseline = await readCharacters(source)
    if (baseline.length === 0) {
      loadStatus.value = { kind: 'failed', reason: 'no-characters' }
      return
    }
    const { present, added, firstLoad } = replaceBaseline(baseline, keyconfigsOf(baseline))
    loadStatus.value = { kind: 'idle' }
    activeTabId.value = null
    statusLog.post(
      'info',
      firstLoad
        ? TEXT.statusLog.loaded(present.length)
        : TEXT.statusLog.loadedWithNew(present.length, present.length - added.length, added.length),
    )
    // 置き忘れなどの人為的なミスで、空きに見えるのはファイルがないからだと気づけるように知らせる(D-050)。
    // 読めなかったファイルは keyconfig が失敗になっているので、ここには入らない
    const withoutKeyconfig = baseline
      .flatMap(({ character, keyconfig, originals }) =>
        keyconfig.ok && !originals[KEYCONFIG_FILE_NAME] ? [character] : [],
      )
      .toSorted(compareCharacters)
    if (withoutKeyconfig.length > 0) {
      const names = withoutKeyconfig.map(({ name }) => name).join('、')
      statusLog.post('info', TEXT.statusLog.keyconfigMissing(withoutKeyconfig.length, names))
    }
    // マクロはエミュレーターでしか使わないので、読めなくても読み込みは失敗にせず、知らせるだけにする
    const withoutMacros = baseline
      .flatMap(({ character, macros }) => (macros.ok ? [] : [character]))
      .toSorted(compareCharacters)
    if (withoutMacros.length > 0) {
      const names = withoutMacros.map(({ name }) => name).join('、')
      statusLog.post('error', TEXT.statusLog.macrosUnreadable(withoutMacros.length, names))
    }
  }

  const recheckStatus = ref<RecheckStatus>({ kind: 'idle' })

  // 読み直したキャラごとに、ツールでの編集をどう乗せ直すか。今も前も読めたキャラだけが対象。
  // 前に読めなかったキャラには編集がなく、今読めないキャラは、読み込みと同じく読めないキャラとして示す
  function rebasePlans(latest: readonly LoadedCharacter[]) {
    const { baseline, document } = state.value
    return latest.flatMap(({ character, keyconfig }) => {
      const before = baseline.find((each) => each.character.folderName === character.folderName)
      const edited = document.keyconfigs.get(character.folderName)
      if (!keyconfig.ok || !before?.keyconfig.ok || !edited) return []
      const plan = planRebase(
        readBindings(before.keyconfig.value),
        readBindings(edited),
        readBindings(keyconfig.value),
      )
      return [{ character, plan }]
    })
  }

  function rebasedKeyconfig(latest: Keyconfig, plan: RebasePlan, choice: ConflictChoice) {
    const chosen =
      choice === 'tool' ? plan.conflicts.map(({ actionId, tool }) => [actionId, tool] as const) : []
    return [...plan.kept, ...chosen].reduce(
      (keyconfig, [actionId, binding]) => setBinding(keyconfig, actionId, binding),
      latest,
    )
  }

  function applyRecheck(latest: readonly LoadedCharacter[], choice: ConflictChoice) {
    const { baseline } = state.value
    const plans = new Map(
      rebasePlans(latest).map(({ character, plan }) => [character.folderName, plan]),
    )
    const keyconfigs = new Map(
      [...keyconfigsOf(latest)].map(([id, keyconfig]) => {
        const plan = plans.get(id)
        return [id, plan ? rebasedKeyconfig(keyconfig, plan, choice) : keyconfig] as const
      }),
    )
    const updated = latest
      .filter((each) => {
        const before = baseline.find(
          ({ character }) => character.folderName === each.character.folderName,
        )
        return before !== undefined && changedOnDisk(before, each)
      })
      .map(({ character }) => character)
      .toSorted(compareCharacters)
    replaceBaseline(latest, keyconfigs)
    recheckStatus.value = { kind: 'done', updated }
  }

  // userdata を読み直し、ツールでの編集を残したまま最新にする(D-045)。ぶつかりがあれば、選ばれるまで待つ
  async function recheck(source: UserdataSource) {
    recheckStatus.value = { kind: 'loading' }
    const latest = await readCharacters(source)
    if (latest.length === 0) {
      recheckStatus.value = { kind: 'failed', reason: 'no-characters' }
      return
    }
    const conflicts = rebasePlans(latest)
      .toSorted((a, b) => compareCharacters(a.character, b.character))
      .flatMap(({ character, plan }) => plan.conflicts.map((conflict) => ({ character, conflict })))
    if (conflicts.length > 0) {
      recheckStatus.value = { kind: 'conflicts', latest, conflicts }
      return
    }
    applyRecheck(latest, 'tool')
  }

  function resolveConflicts(choice: ConflictChoice) {
    const status = recheckStatus.value
    if (status.kind !== 'conflicts') return
    applyRecheck(status.latest, choice)
  }

  // 書き出しの画面を開き直したときに、前の読み直しの結果を消す
  function dismissRecheck() {
    recheckStatus.value = { kind: 'idle' }
  }

  // 読み込みの画面を開き直したときに、前の失敗の知らせを消す
  function dismissLoadFailure() {
    if (loadStatus.value.kind === 'failed') loadStatus.value = { kind: 'idle' }
  }

  // タブの構成かサンドボックスの中身が変わるたびに記憶する。undo で戻したときも記憶し直す。
  // 実在のキャラの割り当てを変えただけでは書かない(ゲームのファイルが正なので記憶しない)。
  // 同期で書くのは、テストで書いた結果をすぐ確かめられるようにするため(書くのは小さな JSON)
  watch(
    [() => state.value.document.layout, () => state.value.document.sandbox],
    ([layout, characters]) => {
      if (!storage) return
      const written = storage.write(formatSavedWorkspace(layout, characters))
      if (!written.ok) statusLog.post('error', TEXT.statusLog.layoutNotSaved(written.message))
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

  function backupOf(loaded: LoadedCharacter, fileName: CharacterFileName): BackupFile[] {
    const original = loaded.originals[fileName]
    return original ? [{ path: `${loaded.character.folderName}/${fileName}`, ...original }] : []
  }

  // 書き出しても、変更済みのまま残す。展開したかどうかはツールから分からないため(D-020)
  function buildExport({ backup, exportedAt }: ExportOptions) {
    const { baseline, document } = state.value
    const changed = changedCharacters.value.map(({ folderName }) => {
      const original = baseline.find(({ character }) => character.folderName === folderName)
      const edited = document.keyconfigs.get(folderName)
      // 変更したキャラは、読み込めたキャラだけ
      if (!original || !edited) throw new Error(`書き出せないキャラ: ${folderName}`)
      return { original, edited }
    })
    // 変更したキャラがいなければ、バックアップを取るためだけの書き出し。編集したキャラだけでは空になるので、全キャラにする
    const backupCharacters =
      backup.characters === 'changed' && changed.length > 0
        ? changed.map(({ original }) => original)
        : baseline.toSorted((a, b) => compareCharacters(a.character, b.character))
    const backupFiles = backupCharacters.flatMap((loaded) => [
      ...backupOf(loaded, KEYCONFIG_FILE_NAME),
      ...(backup.userDat ? backupOf(loaded, USER_DAT_FILE_NAME) : []),
    ])
    const editedFiles = changed.map(({ original, edited }) => ({
      path: `${original.character.folderName}/${KEYCONFIG_FILE_NAME}`,
      bytes: serializeKeyconfig(edited),
    }))
    return {
      fileName: exportArchiveName(exportedAt),
      bytes: buildExportArchive({ edited: editedFiles, backup: backupFiles }, exportedAt),
    }
  }

  function downloadExport(backup: BackupOptions) {
    const { fileName, bytes } = buildExport({ backup, exportedAt: new Date() })
    downloadFile(fileName, bytes, 'application/zip')
  }

  // カードの画像をクリップボードに入れ、結果を知らせる。見た目では入ったかどうか分からないので
  async function copyCardImage(png: Promise<Blob>) {
    const written = await writeImageToClipboard(png)
    if (written.ok) statusLog.post('info', TEXT.statusLog.cardCopied)
    else statusLog.post('error', TEXT.statusLog.cardNotCopied(written.message))
  }

  // ユーザーの1操作を、履歴の1項目にする(architecture.md の 3)。
  // edit が1つもキャラを書き換えなければ、何も変わらない操作なので履歴に積まない
  function commit(edit: (document: WorkspaceDocument) => WorkspaceDocument) {
    const current = state.value
    const document = edit(current.document)
    if (document === current.document) return
    state.value = {
      ...current,
      document,
      history: { past: [...current.history.past, current.document], future: [] },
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
    statusLog.post('info', TEXT.statusLog.duplicatedToSandbox(sources.length))
  }

  const canUndo = computed(() => state.value.history.past.length > 0)
  const canRedo = computed(() => state.value.history.future.length > 0)

  function undo() {
    const current = state.value
    const previous = current.history.past.at(-1)
    if (!previous) return
    state.value = {
      ...current,
      document: previous,
      history: {
        past: current.history.past.slice(0, -1),
        future: [...current.history.future, current.document],
      },
    }
  }

  function redo() {
    const current = state.value
    const next = current.history.future.at(-1)
    if (!next) return
    state.value = {
      ...current,
      document: next,
      history: {
        past: [...current.history.past, current.document],
        future: current.history.future.slice(0, -1),
      },
    }
  }

  // 落とされたものが userdata のフォルダなら、その読み出し口を返す
  async function sourceOfDropped(
    entry: FileSystemEntry | null,
  ): Promise<Result<UserdataSource, LoadFailure>> {
    if (!entry || !isDirectoryEntry(entry)) return { ok: false, error: 'not-a-folder' }
    if (await isGameFolder(entry)) return { ok: false, error: 'game-folder' }
    return { ok: true, value: createDroppedUserdataSource(entry) }
  }

  async function loadDropped(entry: FileSystemEntry | null) {
    const source = await sourceOfDropped(entry)
    if (!source.ok) {
      loadStatus.value = { kind: 'failed', reason: source.error }
      return
    }
    // 配列は Windows の設定で変えられるので、読み込むたびに調べ直す
    const layoutMap = await readKeyboardLayoutMap()
    if (layoutMap) keyboardLayout.value = layoutOf(layoutMap)
    await load(source.value)
  }

  async function recheckDropped(entry: FileSystemEntry | null) {
    const source = await sourceOfDropped(entry)
    if (!source.ok) {
      recheckStatus.value = { kind: 'failed', reason: source.error }
      return
    }
    await recheck(source.value)
  }

  const loadedAt = computed(() => state.value.loadedAt)

  return {
    state,
    loadStatus,
    dismissLoadFailure,
    keyboardLayout,
    connectStorage,
    tabs,
    allTabs,
    sandboxTab: sandbox,
    activeTab,
    columnsOf,
    macrosOf,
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
    loadedAt,
    recheckStatus,
    recheck,
    recheckDropped,
    resolveConflicts,
    dismissRecheck,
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
    copyCardImage,
  }
})
