import type { ActionId } from '@/domain/actions'
import { assignedSlots, EMPTY_BINDING, type Binding, type Key } from '@/domain/keys'
import { SLOTS_PER_PAGE } from '@/domain/macro'
import { SHORTCUT_WINDOW_NAMES, slotActionOf, type ShortcutWindowId } from '@/domain/shortcut'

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

// カードに出す機能の表。上から順に1行ずつ並ぶ。ここにない機能は、重要ではないとみなして出さない。
// 出すものを変えるときは、この表だけを書き換える。action は domain/actions.ts の ID
export const CARD_CATEGORIES: readonly CardCategory[] = [
  {
    name: '移動',
    empty: 'skip',
    items: [
      // w a s d の順
      { action: 'moveforward' },
      { action: 'turnleft' },
      { action: 'moveback' },
      { action: 'turnright' },
      { action: 'moveleft', label: '左平行' },
      { action: 'moveright', label: '右平行' },
    ],
  },
  {
    name: '動作',
    empty: 'skip',
    items: [
      { action: 'jump', label: 'ジャンプ' },
      { action: 'sitdown', label: '座る' },
      { action: 'autobattle', label: '自動戦闘' },
      { action: 'automove', label: '自動前進' },
    ],
  },
  slotsOf('menu'),
  slotsOf('shortcut1'),
  slotsOf('shortcut2'),
  {
    name: 'ページ',
    empty: 'skip',
    items: [
      { action: 'menu_page_up', label: 'Menu +' },
      { action: 'menu_page_down', label: 'Menu -' },
      { action: 'sc_page_up', label: 'SC1 +' },
      { action: 'sc_page_down', label: 'SC1 -' },
      { action: 'sc2_page_up', label: 'SC2 +' },
      { action: 'sc2_page_down', label: 'SC2 -' },
    ],
  },
  {
    name: 'ターゲット',
    empty: 'skip',
    items: [
      { action: 'targettoggle', label: 'トグル' },
      { action: 'targetaction', label: 'アクション' },
      { action: 'target_myplayer', label: '自分' },
      { action: 'targetnearpcnext', label: '近いPC' },
      { action: 'targetnearnpcnext', label: '近いNPC' },
      { action: 'targetnearnopetpcnext', label: '近いNPC(ペット以外)' },
      { action: 'usertargetcancel', label: '解除' },
    ],
  },
  {
    name: 'ウィンドウ',
    empty: 'skip',
    items: [
      { action: 'tgl_status', label: 'ステータス' },
      { action: 'tgl_item', label: 'アイテム' },
      { action: 'tgl_technic', label: 'テクニック' },
      { action: 'tgl_skill', label: 'スキル' },
      { action: 'tgl_map', label: 'マップ' },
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
