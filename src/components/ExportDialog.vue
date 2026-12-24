<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { actionLabel } from '@/domain/actions'
import { SERVERS, SERVER_ABBREVIATIONS, SERVER_NAMES, type Character } from '@/domain/character'
import { assignedSlots, type Binding } from '@/domain/keys'
import KeyCardImage from '@/components/KeyCardImage.vue'
import RichText from '@/components/RichText.vue'
import UserdataDropZone from '@/components/UserdataDropZone.vue'
import { useWorkspaceStore, type NamedBindings } from '@/stores/workspace'
import { TEXT } from '@/text/text'

// cardTarget は、キー設定を画像にするキャラ。選んでいなければ null
defineProps<{ cardTarget: NamedBindings | null }>()

const workspace = useWorkspaceStore()
const dialog = useTemplateRef('dialog')

// 最後の読み込みからこれだけたっていたら、書き出す前に、ゲームで変更されていないか確かめるかを聞く(D-045)。
// 読み込んだ直後に毎回聞くと、読まずに押す癖がつくので
const RECHECK_AFTER_MS = 60 * 1000

// closed: 閉じている。閉じている間はカードを描かない(表の選択を動かすたびに、見えないカードを描き直さないため)。
// ask: 確かめるかを聞く。recheck: userdata を落としてもらい、ぶつかりがあれば選んでもらう。ready: 書き出す
type Screen = 'closed' | 'ask' | 'recheck' | 'ready'
const screen = ref<Screen>('closed')
// 経過時間の表示の基準。開いたときと、読み直したときに取り直す(表示中に刻々と変える必要はない)
const now = ref(Date.now())
// 開くたびに既定から始める。外すと全キャラを入れる
const backupChangedOnly = ref(true)
// 元に戻せることを優先して、開くたびに入れる状態から始める(D-009)
const backupUserDat = ref(true)

function minutesSince(time: number): number {
  return Math.floor((now.value - time) / (60 * 1000))
}

function open() {
  workspace.dismissRecheck()
  backupChangedOnly.value = true
  backupUserDat.value = true
  now.value = Date.now()
  const { loadedAt } = workspace
  screen.value = loadedAt !== null && now.value - loadedAt >= RECHECK_AFTER_MS ? 'ask' : 'ready'
  dialog.value?.showModal()
}

// 最新にできたら、書き出しの画面に進む
watch(
  () => workspace.recheckStatus.kind,
  (kind) => {
    if (kind !== 'done') return
    now.value = Date.now()
    screen.value = 'ready'
  },
)

// 変更がなくても、バックアップを取るためだけに書き出せる
const hasChanges = computed(() => workspace.changedCharacters.length > 0)

const recheckSummary = computed(() => {
  const status = workspace.recheckStatus
  if (status.kind !== 'done') return null
  return status.updated.length === 0
    ? TEXT.exportDialog.noUpdates
    : TEXT.exportDialog.updated(status.updated.map(characterLabel).join('、'))
})

const backupTime = computed(() => {
  const { loadedAt } = workspace
  if (loadedAt === null) return null
  const time = new Date(loadedAt).toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return TEXT.exportDialog.backupTime(time, minutesSince(loadedAt))
})

// 変更したキャラは、もうサーバー順に並んでいる。変更したキャラのいないサーバーは出さない
const changedByServer = computed(() =>
  SERVERS.map((server) => ({
    server,
    characters: workspace.changedCharacters.filter((character) => character.server === server),
  })).filter(({ characters }) => characters.length > 0),
)

function characterLabel(character: Character): string {
  return `${SERVER_ABBREVIATIONS[character.server]} ${character.name}`
}

function keysOf(binding: Binding): string {
  const keys = assignedSlots(binding).map(({ key }) => key)
  return keys.length === 0 ? TEXT.exportDialog.noKeys : keys.join(' ')
}
</script>

<template>
  <button
    type="button"
    class="export-dialog__open"
    :disabled="workspace.loadedAt === null"
    @click="open"
  >
    {{ TEXT.exportDialog.open }}
  </button>
  <!-- 画像にするキャラは表の選択で決まるので、中を押しても選択を残す(data-keeps-selection) -->
  <dialog
    ref="dialog"
    class="popup export-dialog"
    aria-labelledby="export-dialog-title"
    data-keeps-selection
    @close="screen = 'closed'"
  >
    <h2 id="export-dialog-title" class="export-dialog__title">{{ TEXT.exportDialog.title }}</h2>

    <template v-if="screen === 'ask' && workspace.loadedAt !== null">
      <p>{{ TEXT.exportDialog.askRecheck(minutesSince(workspace.loadedAt)) }}</p>
      <p>{{ TEXT.exportDialog.askRecheckHint }}</p>
      <div class="export-dialog__choices">
        <button type="button" @click="screen = 'recheck'">{{ TEXT.exportDialog.recheck }}</button>
        <button type="button" @click="screen = 'ready'">{{ TEXT.exportDialog.skipRecheck }}</button>
      </div>
    </template>

    <template v-else-if="screen === 'recheck' && workspace.recheckStatus.kind === 'conflicts'">
      <p>{{ TEXT.exportDialog.conflicts }}</p>
      <table class="export-dialog__conflicts">
        <thead>
          <tr>
            <th scope="col">{{ TEXT.exportDialog.conflictCharacter }}</th>
            <th scope="col">{{ TEXT.exportDialog.conflictAction }}</th>
            <th scope="col">{{ TEXT.exportDialog.conflictGame }}</th>
            <th scope="col">{{ TEXT.exportDialog.conflictTool }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ character, conflict } in workspace.recheckStatus.conflicts"
            :key="`${character.folderName}/${conflict.actionId}`"
          >
            <td>{{ characterLabel(character) }}</td>
            <td>{{ actionLabel(conflict.actionId) }}</td>
            <td>{{ keysOf(conflict.game) }}</td>
            <td>{{ keysOf(conflict.tool) }}</td>
          </tr>
        </tbody>
      </table>
      <div class="export-dialog__choices">
        <button type="button" @click="workspace.resolveConflicts('tool')">
          {{ TEXT.exportDialog.useTool }}
        </button>
        <button type="button" @click="workspace.resolveConflicts('game')">
          {{ TEXT.exportDialog.useGame }}
        </button>
      </div>
    </template>

    <UserdataDropZone
      v-else-if="screen === 'recheck'"
      :loading="workspace.recheckStatus.kind === 'loading'"
      :failure="workspace.recheckStatus.kind === 'failed' ? workspace.recheckStatus.reason : null"
      @drop="workspace.recheckDropped"
    >
      <p v-for="(paragraph, index) in TEXT.exportDialog.recheckGuide" :key="index">
        <RichText :text="paragraph" />
      </p>
    </UserdataDropZone>

    <template v-else-if="screen === 'ready'">
      <p v-if="recheckSummary" role="status">{{ recheckSummary }}</p>
      <template v-if="hasChanges">
        <p>{{ TEXT.exportDialog.summary(workspace.changedCharacters.length) }}</p>
        <!-- サーバーごとにまとめるので、キャラ名にはサーバーの略称を付けない -->
        <ul class="export-dialog__characters" :aria-label="TEXT.exportDialog.characters">
          <li v-for="{ server, characters } in changedByServer" :key="server">
            {{ SERVER_NAMES[server] }}
            <ul class="export-dialog__server" :aria-label="SERVER_NAMES[server]">
              <li v-for="character in characters" :key="character.folderName">
                {{ character.name }}
              </li>
            </ul>
          </li>
        </ul>
      </template>
      <p v-else>{{ TEXT.exportDialog.backupOnly }}</p>
      <p v-if="backupTime">{{ backupTime }}</p>
      <!-- 変更がなければ全キャラのバックアップだけを書き出すので、範囲は選べない -->
      <label v-if="hasChanges" class="export-dialog__backup">
        <input v-model="backupChangedOnly" type="checkbox" />
        {{ TEXT.exportDialog.backupChangedOnly }}
      </label>
      <label class="export-dialog__backup">
        <input v-model="backupUserDat" type="checkbox" />
        {{ TEXT.exportDialog.backupUserDat }}
      </label>

      <form method="dialog" class="export-dialog__actions">
        <button
          type="button"
          @click="
            workspace.downloadExport({
              characters: backupChangedOnly ? 'changed' : 'all',
              userDat: backupUserDat,
            })
          "
        >
          {{ TEXT.exportDialog.download }}
        </button>
      </form>

      <section class="export-dialog__steps" aria-labelledby="export-dialog-steps-title">
        <h3 id="export-dialog-steps-title">{{ TEXT.exportDialog.stepsTitle }}</h3>
        <ol>
          <template v-if="hasChanges">
            <li v-for="(step, index) in TEXT.exportDialog.steps" :key="index">
              <RichText :text="step" />
            </li>
          </template>
          <li><RichText :text="TEXT.exportDialog.restoreStep" /></li>
        </ol>
      </section>
    </template>

    <!-- 画像は今の表の内容から作り、ゲームのファイルには関わらないので、読み直しを聞いている間も使える -->
    <section
      v-if="screen === 'ask' || screen === 'ready'"
      class="export-dialog__card"
      aria-labelledby="export-dialog-card-title"
    >
      <h3 id="export-dialog-card-title">{{ TEXT.keyCard.title }}</h3>
      <KeyCardImage v-if="cardTarget" :target="cardTarget" />
      <p v-else>{{ TEXT.keyCard.noTarget }}</p>
    </section>

    <form method="dialog" class="export-dialog__actions">
      <button>{{ TEXT.exportDialog.close }}</button>
    </form>
  </dialog>
</template>
