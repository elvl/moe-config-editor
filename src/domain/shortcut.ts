import { ACTIONS, isActionId, type ActionId } from '@/domain/actions'
import { MACRO_PAGES, SLOTS_PER_PAGE, type PageNumber, type SlotNumber } from '@/domain/macro'
import { TEXT } from '@/text/text'

// ショートカットのエミュレーター(spec の M5)の、窓と命令の決まり

// 並びは、初めて出すときに左から並べる順
export const SHORTCUT_WINDOWS = ['menu', 'shortcut1', 'shortcut2'] as const

export type ShortcutWindowId = (typeof SHORTCUT_WINDOWS)[number]

// 右クリックのメニューの見出しに出す、ゲーム内の窓の名前。文言は TEXT に置き、窓がそろっていることをここで確かめる
export const SHORTCUT_WINDOW_NAMES = TEXT.shortcutWindow.names satisfies Record<
  ShortcutWindowId,
  string
>

export type ShortcutCommand =
  | { kind: 'press'; window: ShortcutWindowId; slot: SlotNumber }
  | { kind: 'select-page'; window: ShortcutWindowId; page: PageNumber }
  | { kind: 'step-page'; window: ShortcutWindowId; delta: 1 | -1 }
  | { kind: 'toggle'; window: ShortcutWindowId }

// 窓ごとの、keyconfig の機能の名付け方。番号のつく機能は番号を受け取って ID を作る。
// toggle が null の窓は、表示を切り替える機能が分かっていない(tgl_menu はメインメニューの切り替えで、
// メニューボタンの窓のものかは確かめていない。spec の未確定事項)
const WINDOW_ACTIONS = {
  menu: {
    slot: (n: number) => `macroscut${n}`,
    page: (n: number) => `macropage${n}`,
    up: 'menu_page_up',
    down: 'menu_page_down',
    toggle: null,
  },
  shortcut1: {
    slot: (n: number) => `actionscut${n}`,
    page: (n: number) => `scpage${n}`,
    up: 'sc_page_up',
    down: 'sc_page_down',
    toggle: 'tgl_macro',
  },
  shortcut2: {
    slot: (n: number) => `actionscut2_${n}`,
    page: (n: number) => `scpage2_${n}`,
    up: 'sc2_page_up',
    down: 'sc2_page_down',
    toggle: 'tgl_macro2',
  },
} as const satisfies Record<ShortcutWindowId, unknown>

function numbers(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1)
}

type CommandEntry = readonly [string, ShortcutCommand]

function windowCommands(window: ShortcutWindowId): CommandEntry[] {
  const names = WINDOW_ACTIONS[window]
  const entries: CommandEntry[] = [
    ...numbers(SLOTS_PER_PAGE).map((slot): CommandEntry => [
      names.slot(slot),
      { kind: 'press', window, slot },
    ]),
    ...numbers(MACRO_PAGES).map((page): CommandEntry => [
      names.page(page),
      { kind: 'select-page', window, page },
    ]),
    [names.up, { kind: 'step-page', window, delta: 1 }],
    [names.down, { kind: 'step-page', window, delta: -1 }],
  ]
  if (names.toggle) entries.push([names.toggle, { kind: 'toggle', window }])
  return entries
}

// 機能 → 命令。上の名付け方から一度だけ作る。名付け方に合う機能が定義表にない(綴りの誤り)ならバグ
const COMMANDS: ReadonlyMap<ActionId, ShortcutCommand> = new Map(
  SHORTCUT_WINDOWS.flatMap(windowCommands).map(([id, command]): [ActionId, ShortcutCommand] => {
    if (!isActionId(id)) throw new Error(`定義表にない機能: ${id}`)
    return [id, command]
  }),
)

export function shortcutCommandOf(actionId: ActionId): ShortcutCommand | null {
  return COMMANDS.get(actionId) ?? null
}

// スロットを押す機能。スロットにキーの名前を出すときに使う
export function slotActionOf(window: ShortcutWindowId, slot: SlotNumber): ActionId | null {
  return (
    ACTIONS.find(({ id }) => {
      const command = COMMANDS.get(id)
      return command?.kind === 'press' && command.window === window && command.slot === slot
    })?.id ?? null
  )
}

export type Orientation = 'vertical' | 'horizontal'

// スロットの枠の中に出すもの。枠の外に出すときは、選ばなかったほう
export type SlotLabel = 'macro' | 'key'

// 表の領域の左上からの位置(px)
export type WindowPosition = { x: number; y: number }

// position が null の窓は、まだ動かしていない。既定の位置(機能名の列の右の下寄りに、窓の順に並べる)に置く。
// 既定の位置は窓の大きさで決まり、窓の大きさは見た目(CSS)で決まるので、ここでは数字を持たない
export type ShortcutWindowState = {
  visible: boolean
  orientation: Orientation
  label: SlotLabel
  outside: boolean
  position: WindowPosition | null
  page: PageNumber
}

export type ShortcutWindows = Readonly<Record<ShortcutWindowId, ShortcutWindowState>>

// 初めて出すときの窓。枠の外にもキーを出すのは、その表示があることに気づいてもらうため(作業者)
export const INITIAL_WINDOW: ShortcutWindowState = {
  visible: true,
  orientation: 'vertical',
  label: 'macro',
  outside: true,
  position: null,
  page: 1,
}

// Menu だけ縦向きにして機能名の列のすぐ右に立て、Shortcut 1 と 2 は横向きでその右に並べる。
// 全部を縦に並べると、表の左の機能名が隠れるため(作業者)
export const INITIAL_WINDOWS: ShortcutWindows = {
  menu: INITIAL_WINDOW,
  shortcut1: { ...INITIAL_WINDOW, orientation: 'horizontal' },
  shortcut2: { ...INITIAL_WINDOW, orientation: 'horizontal' },
}

// 1〜MACRO_PAGES の中で回す
function stepPage(page: PageNumber, delta: number): PageNumber {
  return ((((page - 1 + delta) % MACRO_PAGES) + MACRO_PAGES) % MACRO_PAGES) + 1
}

export function updateWindow(
  windows: ShortcutWindows,
  window: ShortcutWindowId,
  change: Partial<ShortcutWindowState>,
): ShortcutWindows {
  return { ...windows, [window]: { ...windows[window], ...change } }
}

// 命令を窓の状態に当てる。スロットを押しても窓は変わらないので、同じ値を返す
export function applyCommand(windows: ShortcutWindows, command: ShortcutCommand): ShortcutWindows {
  const current = windows[command.window]
  switch (command.kind) {
    case 'press':
      return windows
    case 'select-page':
      return updateWindow(windows, command.window, { page: command.page })
    case 'step-page':
      return updateWindow(windows, command.window, {
        page: stepPage(current.page, command.delta),
      })
    case 'toggle':
      return updateWindow(windows, command.window, { visible: !current.visible })
  }
}
