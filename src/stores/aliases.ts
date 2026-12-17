import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  aliasMap,
  removeAliasRow,
  setAliasKey,
  setAliasLabel,
  type AliasLabel,
  type AliasRow,
} from '@/domain/key-alias'
import type { Key } from '@/domain/keys'
import { formatSavedAliases, parseSavedAliases } from '@/formats/saved-aliases'
import type { PreferenceStorage } from '@/io/preference-storage'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'

// キーのエイリアス(spec の M6)。表とショートカットの窓のキーの表示を変える。
// 表示を変えるだけなので、キー設定の編集の履歴(undo)には入れない

export const useAliasesStore = defineStore('aliases', () => {
  const statusLog = useStatusLogStore()

  const rows = shallowRef<readonly AliasRow[]>([])
  const enabled = ref(false)

  // 画面の主な場所に、キャラの表とエイリアスの表のどちらを出すか。エイリアスのタブを開いている間も、
  // どの表のタブを選んでいるかは workspace が覚えている(表の操作はそのタブを前提に動くので)。記憶はしない
  const view = ref<'grid' | 'aliases'>('grid')

  // キーの表示に使う対応表。オフなら null で、エイリアスを使わない
  const shown = computed(() => (enabled.value ? aliasMap(rows.value) : null))

  let storage: PreferenceStorage | null = null

  function connectStorage(next: PreferenceStorage) {
    storage = next
    const text = storage.read()
    if (text === null) return
    const saved = parseSavedAliases(text)
    if (!saved.ok) {
      statusLog.post('error', TEXT.statusLog.savedAliasesMalformed)
      return
    }
    rows.value = saved.value.rows
    enabled.value = saved.value.enabled
  }

  watch(
    [rows, enabled],
    ([nextRows, nextEnabled]) => {
      if (!storage) return
      const written = storage.write(formatSavedAliases({ enabled: nextEnabled, rows: nextRows }))
      if (!written.ok) statusLog.post('error', TEXT.statusLog.aliasesNotSaved(written.message))
    },
    { flush: 'sync' },
  )

  // キーをエイリアスで出すか、キーの名前のまま出すか。ツールバーの「キー名 | エイリアス」で選ぶ(D-042)
  function show(next: boolean) {
    enabled.value = next
  }

  // エイリアスのタブを押したとき
  function openEditor() {
    view.value = 'aliases'
  }

  // 表のタブを押したとき
  function closeEditor() {
    view.value = 'grid'
  }

  // index が行の数と同じなら、一番下の空いた行
  function setKey(index: number, key: Key | null) {
    const { rows: next, displaced } = setAliasKey(rows.value, index, key)
    rows.value = next
    // 別の行も書き換わったので、気づけるように知らせる
    if (!displaced) return
    const row = displaced.row + 1
    statusLog.post(
      'info',
      displaced.exchanged === null
        ? TEXT.statusLog.aliasMoved(displaced.key, row)
        : TEXT.statusLog.aliasSwapped(displaced.key, row, displaced.exchanged),
    )
  }

  function setLabel(index: number, label: AliasLabel | null) {
    rows.value = setAliasLabel(rows.value, index, label)
  }

  function removeRow(index: number) {
    rows.value = removeAliasRow(rows.value, index)
  }

  return {
    rows,
    enabled,
    view,
    shown,
    connectStorage,
    show,
    openEditor,
    closeEditor,
    setKey,
    setLabel,
    removeRow,
  }
})
