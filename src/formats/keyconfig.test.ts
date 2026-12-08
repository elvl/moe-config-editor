import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  parseKeyconfig,
  readBindings,
  serializeKeyconfig,
  type Keyconfig,
} from '@/formats/keyconfig'

const fixturesRoot = join(process.cwd(), 'fixtures/userdata')

function bytesOf(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0))
}

function parsed(bytes: Uint8Array): Keyconfig {
  const result = parseKeyconfig(bytes)
  if (!result.ok) throw new Error(`解析できない: ${JSON.stringify(result.error)}`)
  return result.value
}

function fixture(folderName: string): Uint8Array {
  return new Uint8Array(readFileSync(join(fixturesRoot, folderName, 'keyconfig.ini')))
}

describe('keyconfig.ini の解析と書き出し', () => {
  test('fixtures のすべてのファイルは、解析して書き出すと元のバイト列に戻る', () => {
    const folders = readdirSync(fixturesRoot)
    expect(folders.length).toBeGreaterThan(0)
    for (const folder of folders) {
      const original = fixture(folder)
      expect({ folder, bytes: serializeKeyconfig(parsed(original)) }).toEqual({
        folder,
        bytes: original,
      })
    }
  })

  test('機能ごとに3つの枠のキーを読む。空き(NONE)は null にする', () => {
    const keyconfig = parsed(fixture('PEARL_L.lewellyn_'))
    expect(readBindings(keyconfig).get('targetaction')).toEqual(['4', '5', null])
    expect(readBindings(keyconfig).get('moveleft')).toEqual([null, null, null])
  })

  test('空きの位置と、同じキーの重複をそのまま保つ', () => {
    const keyconfig = parsed(
      bytesOf('[GameKeyMap]\r\ntargettoggle=NONE|RIGHT|NONE\r\ntargetaction=DOWN|DOWN|NONE\r\n'),
    )
    expect(readBindings(keyconfig).get('targettoggle')).toEqual([null, 'RIGHT', null])
    expect(readBindings(keyconfig).get('targetaction')).toEqual(['DOWN', 'DOWN', null])
  })

  test('= のキーを含む行は、最初の = で機能IDと値に分ける', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\nmacropage4==|SCROLL|NUMLOCK\r\n'))
    expect(readBindings(keyconfig).get('macropage4')).toEqual(['=', 'SCROLL', 'NUMLOCK'])
  })

  test('古い形式のファイルも解析できる。ファイルにない機能と、知らない機能IDは対応表に入らない', () => {
    const keyconfig = parsed(fixture('EMERALD_Z.eephyr_'))
    expect(readBindings(keyconfig).get('actionscut2_1')).toBeUndefined()
    expect(readBindings(keyconfig).get('moveforward')).toBeDefined()
    expect([...readBindings(keyconfig).keys()]).not.toContain('chatchannel_say')
  })

  test('解釈できない行も保持し、書き出すと元に戻る', () => {
    const original = bytesOf(
      '[GameKeyMap]\r\n; コメントのような行\r\njump=SPACE|NONE\r\n\r\nunknown_action=a|b|c\r\n',
    )
    const keyconfig = parsed(original)
    expect(serializeKeyconfig(keyconfig)).toEqual(original)
    expect(readBindings(keyconfig).get('jump')).toBeUndefined()
  })

  test('改行が LF だけのファイルや、ASCII 以外のバイトを含むファイルも、元のバイト列に戻る', () => {
    const original = Uint8Array.of(
      ...bytesOf('[GameKeyMap]\njump=SPACE|NONE|NONE\nx='),
      0x83,
      0x8d,
      ...bytesOf('\n'),
    )
    expect(serializeKeyconfig(parsed(original))).toEqual(original)
  })

  test('1行目が [GameKeyMap] でなければ、解析できないファイルとして扱う', () => {
    const result = parseKeyconfig(bytesOf('jump=SPACE|NONE|NONE\r\n'))
    expect(result).toEqual({ ok: false, error: { kind: 'missing-header' } })
    expect(parseKeyconfig(new Uint8Array())).toEqual({
      ok: false,
      error: { kind: 'missing-header' },
    })
  })

  test('同じ機能が2行あるファイルは、どちらが効くか分からないので解析できないファイルとして扱う', () => {
    const result = parseKeyconfig(
      bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\njump=j|NONE|NONE\r\n'),
    )
    expect(result).toEqual({ ok: false, error: { kind: 'duplicate-action', actionId: 'jump' } })
  })
})
