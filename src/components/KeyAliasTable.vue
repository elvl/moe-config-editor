<script setup lang="ts">
import { computed } from 'vue'
import type { AliasRow } from '@/domain/key-alias'
import AliasLabelPicker from '@/components/AliasLabelPicker.vue'
import KeyCap from '@/components/KeyCap.vue'
import { useAliasCapture } from '@/components/useAliasCapture'
import { useAliasesStore } from '@/stores/aliases'
import RichText from '@/components/RichText.vue'
import { TEXT } from '@/text/text'

// キーのエイリアスの表(spec の M6)。キーと表示の2列だけの表で、キャラの表の代わりに出す。
// 一番下の行はいつも空けておき、そこに入れると次の空いた行が出る
const aliases = useAliasesStore()
const capture = useAliasCapture()

// 空いた行は計算で足す。記憶する行には入れない
const BLANK_ROW: AliasRow = { key: null, label: null }
const rows = computed(() => [...aliases.rows, BLANK_ROW])

// 入力待ちの枠をもう一度押したら、入力待ちをやめる(キャラの表と同じ)
function pressKey(index: number) {
  if (capture.capturing.value === index) capture.stop()
  else capture.start(index)
}
</script>

<template>
  <div class="key-alias-editor" role="tabpanel" :aria-label="TEXT.tabBar.aliases">
    <table class="key-alias-table sheet" :aria-label="TEXT.keyAlias.table">
      <thead>
        <tr>
          <th scope="col">{{ TEXT.keyAlias.keyColumn }}</th>
          <th scope="col">{{ TEXT.keyAlias.labelColumn }}</th>
          <th scope="col">
            <span class="key-alias-table__remove-header">{{ TEXT.keyAlias.removeColumn }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <!-- 行は並びの番号で区別する。行に名前はなく、並べ替えもしない -->
        <tr v-for="(row, index) in rows" :key="index" :data-blank="index === aliases.rows.length">
          <td class="key-alias-table__key">
            <!-- キーはエイリアスを使わずに出す。何に別名を付けているかを見るための列なので -->
            <button
              type="button"
              class="key-alias-table__key-button key-slot"
              data-alias-key
              :data-state="capture.capturing.value === index ? 'capturing' : 'idle'"
              @click="pressKey(index)"
            >
              <KeyCap :key-name="row.key" :aliases="null" />
            </button>
          </td>
          <td class="key-alias-table__label">
            <AliasLabelPicker :label="row.label" @choose="aliases.setLabel(index, $event)" />
          </td>
          <td class="key-alias-table__remove">
            <button
              v-if="index < aliases.rows.length"
              type="button"
              class="key-alias-table__remove-button inline-button mark-button"
              :aria-label="TEXT.keyAlias.remove(index + 1)"
              @click="aliases.removeRow(index)"
            >
              {{ TEXT.keyAlias.removeMark }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>

    <div class="prose">
      <p v-for="(paragraph, index) in TEXT.keyAlias.guide" :key="index">
        <RichText :text="paragraph" />
      </p>
    </div>
  </div>
</template>
