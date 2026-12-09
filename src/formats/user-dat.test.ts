import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { MACRO_COUNT, macroAt, type Macro } from '@/domain/macro'
import { parseUserDat } from '@/formats/user-dat'

const fixturesRoot = join(process.cwd(), 'fixtures/userdata')

function userDatOf(folder: string): Uint8Array {
  return new Uint8Array(readFileSync(join(fixturesRoot, folder, 'user.dat')))
}

// ゲームの /savemacro が書き出した ini を、節ごとの「項目名 → 値」にする。突き合わせの正解に使う
function readSavedMacros(folder: string, fileName: string): Map<string, Map<string, string>> {
  const text = new TextDecoder('shift_jis').decode(
    readFileSync(join(fixturesRoot, folder, fileName)),
  )
  const sections = new Map<string, Map<string, string>>()
  let current = new Map<string, string>()
  for (const line of text.split(/\r\n|\n/)) {
    const section = /^\[(.+)\]$/.exec(line)?.[1]
    if (section !== undefined) {
      current = new Map()
      sections.set(section, current)
      continue
    }
    const at = line.indexOf('=')
    if (at > 0) current.set(line.slice(0, at), line.slice(at + 1))
  }
  return sections
}

function savedMacroOf(fields: Map<string, string>): Macro {
  const field = (name: string) => fields.get(name) ?? ''
  return {
    title: field('title'),
    color: Number(field('color')),
    commands: [1, 2, 3, 4, 5, 6].map((line) => field(`command${line}`)),
    synctech: field('synctech'),
    icon: Number(field('icon')),
    endNotify: Number(field('endnotify')),
  }
}

const twoDigits = (value: number) => String(value).padStart(2, '0')

describe('user.dat のマクロ', () => {
  test('100個すべてが、同じ時点に /savemacro で書き出した ini と一致する', () => {
    const saved = readSavedMacros('PEARL_L.lewellyn_', 'macro_20261209.ini')
    const parsed = parseUserDat(userDatOf('PEARL_L.lewellyn_'))
    if (!parsed.ok) throw new Error(`読めなかった: ${parsed.error.kind}`)
    expect(parsed.value).toHaveLength(MACRO_COUNT)
    for (let page = 1; page <= 10; page++) {
      for (let slot = 1; slot <= 10; slot++) {
        const fields = saved.get(`slot${twoDigits(slot)} of page${twoDigits(page)}`)
        if (!fields) throw new Error(`ini にない: ${page}-${slot}`)
        expect({ page, slot, macro: macroAt(parsed.value, page, slot) }).toEqual({
          page,
          slot,
          macro: savedMacroOf(fields),
        })
      }
    }
  })

  test('fixtures のすべてのキャラ(2009年の形式を含む)の user.dat を読める', () => {
    for (const folder of readdirSync(fixturesRoot)) {
      const parsed = parseUserDat(userDatOf(folder))
      expect({ folder, ok: parsed.ok, count: parsed.ok && parsed.value.length }).toEqual({
        folder,
        ok: true,
        count: MACRO_COUNT,
      })
    }
  })

  test('先頭が PLDT でなければ、user.dat ではないとして読まない', () => {
    expect(parseUserDat(new TextEncoder().encode('[GameKeyMap]\r\n'))).toEqual({
      ok: false,
      error: { kind: 'not-user-dat' },
    })
  })

  test('途中で切れているものは読まない', () => {
    const bytes = userDatOf('PEARL_L.lewellyn_')
    expect(parseUserDat(bytes.slice(0, 5000))).toEqual({ ok: false, error: { kind: 'malformed' } })
  })

  test('知らない型の項目があるものは読まない', () => {
    const bytes = userDatOf('PEARL_L.lewellyn_').slice()
    // 最初の項目の型を、どの規則にも当たらない値に変える
    bytes[22] = 0x07
    bytes[23] = 0x07
    expect(parseUserDat(bytes)).toEqual({ ok: false, error: { kind: 'malformed' } })
  })
})
