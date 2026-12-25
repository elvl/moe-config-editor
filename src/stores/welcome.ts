import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { PreferenceStorage } from '@/io/preference-storage'
import { useStatusLogStore } from '@/stores/status-log'
import { TEXT } from '@/text/text'

// 初めて開いた人への案内を、もう読んだか(D-055)

// 記憶があること自体を「読んだ」とみなすので、中身は読まない。壊れた記憶を心配しなくてよい
const SAVED_MARK = 'read'

export const useWelcomeStore = defineStore('welcome', () => {
  const statusLog = useStatusLogStore()

  const acknowledged = ref(false)

  let storage: PreferenceStorage | null = null

  function connectStorage(next: PreferenceStorage) {
    storage = next
    acknowledged.value = storage.read() !== null
  }

  function acknowledge() {
    acknowledged.value = true
    const written = storage?.write(SAVED_MARK)
    if (written && !written.ok)
      statusLog.post('error', TEXT.statusLog.welcomeNotSaved(written.message))
  }

  return { acknowledged, connectStorage, acknowledge }
})
