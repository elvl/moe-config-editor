import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, test } from 'vitest'
import { createMemoryPreferenceStorage } from '@/io/memory-preference-storage'
import { useStatusLogStore } from '@/stores/status-log'
import { useWelcomeStore } from '@/stores/welcome'
import { TEXT } from '@/text/text'

describe('初めて開いた人への案内', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('記憶がなければ、まだ読んでいない。開いただけでは記憶しない', () => {
    const storage = createMemoryPreferenceStorage(null)
    const welcome = useWelcomeStore()
    welcome.connectStorage(storage)
    expect(welcome.acknowledged).toBe(false)
    expect(storage.saved()).toBeNull()
  })

  test('読んだことを記憶し、次に開いたときは読んだことになっている', () => {
    const storage = createMemoryPreferenceStorage(null)
    const welcome = useWelcomeStore()
    welcome.connectStorage(storage)
    welcome.acknowledge()
    expect(welcome.acknowledged).toBe(true)

    setActivePinia(createPinia())
    const reopened = useWelcomeStore()
    reopened.connectStorage(storage)
    expect(reopened.acknowledged).toBe(true)
  })

  test('記憶できなくても案内は閉じ、ステータスログで知らせる', () => {
    const welcome = useWelcomeStore()
    welcome.connectStorage({
      read: () => null,
      write: () => ({ ok: false, message: '容量の上限' }),
    })
    welcome.acknowledge()
    expect(welcome.acknowledged).toBe(true)
    expect(useStatusLogStore().entries.at(-1)?.message).toBe(
      TEXT.statusLog.welcomeNotSaved('容量の上限'),
    )
  })
})
