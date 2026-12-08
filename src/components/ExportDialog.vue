<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SERVER_ABBREVIATIONS } from '@/domain/character'
import { useWorkspaceStore } from '@/stores/workspace'

const workspace = useWorkspaceStore()
const dialog = useTemplateRef('dialog')
// 元に戻せることを優先して、開くたびにオンから始める(D-009)
const includeBackup = ref(true)

function open() {
  includeBackup.value = true
  dialog.value?.showModal()
}
</script>

<template>
  <button
    type="button"
    class="export-dialog__open"
    :disabled="workspace.changedCharacters.length === 0"
    @click="open"
  >
    書き出す…
  </button>
  <dialog ref="dialog" class="export-dialog" aria-labelledby="export-dialog-title">
    <h2 id="export-dialog-title" class="export-dialog__title">書き出し</h2>
    <p>
      変更した {{ workspace.changedCharacters.length }} キャラの keyconfig.ini を、ZIP
      にしてダウンロードします。
    </p>
    <ul class="export-dialog__characters" aria-label="変更したキャラ">
      <li v-for="character in workspace.changedCharacters" :key="character.folderName">
        {{ SERVER_ABBREVIATIONS[character.server] }} {{ character.name }}
      </li>
    </ul>
    <label class="export-dialog__backup">
      <input v-model="includeBackup" type="checkbox" />
      バックアップを入れる(元のファイルを ZIP の backup フォルダに入れる)
    </label>
    <section class="export-dialog__steps" aria-labelledby="export-dialog-steps-title">
      <h3 id="export-dialog-steps-title">ダウンロードした後の手順</h3>
      <ol>
        <li>
          ゲームを終了します。起動中のゲームが、展開したファイルを書き直すことがあるためです。
        </li>
        <li>
          ZIP を右クリックして「すべて展開」を選び、展開先にゲームの
          <code>userdata</code> フォルダを指定します。同じ名前のファイルは置き換えます。
        </li>
        <li>
          展開した後に <code>userdata</code>
          フォルダをもう一度この画面に落とすと、表示が最新になります。それまでは、変更したキャラは変更済みのまま表示します。
        </li>
        <li v-if="includeBackup">
          元に戻すときは、<code>userdata</code> の中にできる
          <code>backup\&lt;日時&gt;</code> フォルダの中身を、<code>userdata</code>
          に置き換えでコピーします。
        </li>
      </ol>
    </section>
    <form method="dialog" class="export-dialog__actions">
      <button type="button" @click="workspace.downloadExport(includeBackup)">ダウンロード</button>
      <button>閉じる</button>
    </form>
  </dialog>
</template>
