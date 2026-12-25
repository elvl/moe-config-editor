import { ACTIONS, type ActionId } from '@/domain/actions'
import { assignedSlots, EMPTY_BINDING, type Binding, type Key } from '@/domain/keys'
import { SLOTS_PER_PAGE } from '@/domain/macro'
import {
  SHORTCUT_WINDOW_NAMES,
  shortcutCommandOf,
  slotActionOf,
  type ShortcutWindowId,
} from '@/domain/shortcut'

// キー設定の一覧を1枚の画像にしたカード(spec の「キー設定のカード」)に、何をどう並べるか

export type CardItem = {
  action: ActionId
  // キーに添える短い名前。並びだけで何のキーか分かるもの(移動の前左後右など)には付けない
  label?: string
}

export type CardCategory = {
  name: string
  // キーのない機能の扱い。skip は詰める。show は空きの枠として見せる(何番目の枠かに意味があるとき)
  empty: 'skip' | 'show'
  items: readonly CardItem[]
}

function slotsOf(window: ShortcutWindowId): CardCategory {
  return {
    name: SHORTCUT_WINDOW_NAMES[window],
    empty: 'show',
    items: Array.from({ length: SLOTS_PER_PAGE }, (_, index) =>
      slotActionOf(window, index + 1),
    ).flatMap((action) => (action === null ? [] : [{ action }])),
  }
}

function pagesOf(window: ShortcutWindowId): CardCategory {
  return {
    name: `Pages`,
    empty: 'skip',
    items: ACTIONS.flatMap(({ id }): CardItem[] => {
      const command = shortcutCommandOf(id)
      if (command === null || command.window !== window) return []
      if (command.kind === 'select-page') return [{ action: id, label: `${command.page}` }]
      if (command.kind === 'step-page')
        return [{ action: id, label: command.delta === 1 ? '>>' : '<<' }]
      return []
    }),
  }
}

// カードに出す機能の表。上から順に1行ずつ並ぶ。ここにない機能は、重要ではないとみなして出さない。
// 出すものを変えるときは、この表だけを書き換える。action は domain/actions.ts の ID
export const CARD_CATEGORIES: readonly CardCategory[] = [
  {
    name: 'Move',
    empty: 'skip',
    items: [
      // w a s d の順
      { action: 'moveforward' },
      { action: 'turnleft' },
      { action: 'moveback' },
      { action: 'turnright' },
      { action: 'moveleft', label: '左平行' },
      { action: 'moveright', label: '右平行' },
      { action: 'faceup', label: 'up' },
      { action: 'facedown', label: 'down' },
    ],
  },
  {
    name: 'Action',
    empty: 'skip',
    items: [
      { action: 'jump', label: 'ジャンプ' },
      { action: 'sitdown', label: '座る' },
      { action: 'walkmode', label: '歩く' },
      { action: 'automove', label: '自動前進' },
      { action: 'targetaction', label: 'アクション' },
    ],
  },
  {
    name: 'Camera',
    empty: 'skip',
    items: [
      { action: 'locktarget', label: 'ロックタゲ' },
      { action: 'camera_viewchange1', label: 'M1' },
      { action: 'camera_viewchange2', label: 'M2' },
      { action: 'camera_viewchange3', label: 'M1<>2' },
      { action: 'camera_moveforward', label: '前' },
      { action: 'camera_moveback', label: '後' },
      { action: 'camera_turnleft', label: '左' },
      { action: 'camera_turnright', label: '右' },
      { action: 'camera_pitchup', label: 'up' },
      { action: 'camera_pitchdown', label: 'down' },
      { action: 'camera_reset', label: 'リセット' },
      { action: 'return_def_picth', label: '水平' },
    ],
  },
  slotsOf('menu'),
  pagesOf('menu'),
  slotsOf('shortcut1'),
  pagesOf('shortcut1'),
  slotsOf('shortcut2'),
  pagesOf('shortcut2'),
  {
    name: 'Target',
    empty: 'skip',
    items: [
      { action: 'target_myplayer', label: 'my' },
      { action: 'targettoggle', label: 'tgl' },
      { action: 'targetlt', label: 'lt' },
      { action: 'targetlst', label: 'lst' },
      { action: 'targetnearchara', label: 'pc' },
      { action: 'targetnearnpcnext', label: 'npc' },
      { action: 'targetnearnopetpcnext', label: 'nopet' },
      { action: 'targetnearcps', label: 'cps' },
      { action: 'usertargetcancel', label: '解除' },
    ],
  },
]

export type CardKey = { action: ActionId; label: string | null; key: Key | null }

export type CardRow = { name: string; keys: CardKey[] }

// キーは一番左の1つだけを出す。1つもキーのないカテゴリは、使っていないとみなして行ごと省く
export function cardRows(
  bindings: ReadonlyMap<ActionId, Binding>,
  categories: readonly CardCategory[] = CARD_CATEGORIES,
): CardRow[] {
  return categories.flatMap(({ name, empty, items }) => {
    const keys = items.map(({ action, label }): CardKey => {
      const [first] = assignedSlots(bindings.get(action) ?? EMPTY_BINDING)
      return { action, label: label ?? null, key: first?.key ?? null }
    })
    if (keys.every(({ key }) => key === null)) return []
    return [{ name, keys: empty === 'show' ? keys : keys.filter(({ key }) => key !== null) }]
  })
}
