import { defineStore } from 'pinia'
import { ref } from 'vue'

// 画面の一番下のステータスログに出す知らせ(spec の M4)。読み込みの結果などを残す
export type LogEntry = { id: number; level: 'info' | 'error'; message: string }

// 古いものから捨てる。ずっと使い続けても増え続けないように
const MAX_ENTRIES = 100

export const useStatusLogStore = defineStore('status-log', () => {
  const entries = ref<LogEntry[]>([])
  let nextId = 1

  function post(level: LogEntry['level'], message: string) {
    entries.value = [...entries.value, { id: nextId++, level, message }].slice(-MAX_ENTRIES)
  }

  return { entries, post }
})
