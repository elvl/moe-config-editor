import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { ACTIONS } from '@/domain/actions'
import {
  assignSlot,
  blankKeyconfig,
  setBinding,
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

function text(keyconfig: Keyconfig): string {
  return String.fromCharCode(...serializeKeyconfig(keyconfig))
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

  test('パッドのキーも読み、書き出すと元のバイト列に戻る', () => {
    const original = bytesOf(
      '[GameKeyMap]\r\nmoveforward=JS1_BTN9|JS1_UP|w\r\nmoveright=JS1_RIGHT2|JS1_LEFT2|JS1_BTN1\r\n',
    )
    const keyconfig = parsed(original)
    expect(readBindings(keyconfig).get('moveforward')).toEqual(['JS1_BTN9', 'JS1_UP', 'w'])
    expect(serializeKeyconfig(keyconfig)).toEqual(original)
  })

  test('パッドのキーの枠も、キーボードのキーで上書きできる', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\nmoveforward=JS1_BTN9|JS1_UP|w\r\n'))
    expect(text(assignSlot(keyconfig, 'moveforward', 0, 'e'))).toBe(
      '[GameKeyMap]\r\nmoveforward=e|JS1_UP|w\r\n',
    )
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

describe('keyconfig.ini の枠の書き換え', () => {
  test('機能の行の1つの枠だけを書き換え、ほかの行は元のバイト列のまま残す', () => {
    const original = fixture('PEARL_L.lewellyn_')
    const updated = assignSlot(parsed(original), 'targetaction', 2, 'SHIFT+=')
    expect(readBindings(updated).get('targetaction')).toEqual(['4', '5', 'SHIFT+='])
    const before = String.fromCharCode(...original)
    expect(text(updated)).toBe(
      before.replace('\r\ntargetaction=4|5|NONE\r\n', '\r\ntargetaction=4|5|SHIFT+=\r\n'),
    )
  })

  test('元の Keyconfig は変えない', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\n'))
    assignSlot(keyconfig, 'jump', 0, null)
    expect(readBindings(keyconfig).get('jump')).toEqual(['SPACE', null, null])
  })

  test('書き換えた行も、元の行の改行コードのまま書き出す', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\njump=SPACE|NONE|NONE\n'))
    expect(text(assignSlot(keyconfig, 'jump', 0, null))).toBe('[GameKeyMap]\njump=NONE|NONE|NONE\n')
  })

  test('ファイルに行がない機能にキーを割り当てると、ゲームと同じく末尾に CRLF で行を足す', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\n'))
    expect(text(assignSlot(keyconfig, 'music1', 1, 'UP'))).toBe(
      '[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\nmusic1=NONE|UP|NONE\r\n',
    )
  })

  test('改行で終わらないファイルでも、最後の行の後ろに行を足す', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE'))
    expect(text(assignSlot(keyconfig, 'music1', 0, 'UP'))).toBe(
      '[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\nmusic1=UP|NONE|NONE\r\n',
    )
  })

  test('ファイルに行がない機能の枠を空きにしても、行は足さない', () => {
    // 空きの行を足すと、ゲームが次のログインで既定値を入れなくなる
    const original = bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\n')
    expect(serializeKeyconfig(assignSlot(parsed(original), 'music1', 0, null))).toEqual(original)
  })
})

describe('まっさらな keyconfig.ini', () => {
  test('すべての機能の行を空きで持ち、ゲームのファイルと同じ書式で書き出す', () => {
    const lines = text(blankKeyconfig()).split('\r\n')
    expect(lines).toEqual(['[GameKeyMap]', ...ACTIONS.map(({ id }) => `${id}=NONE|NONE|NONE`), ''])
  })

  test('機能の集合は、今の形式の実際のファイルと同じ', () => {
    const ids = (keyconfig: Keyconfig) => [...readBindings(keyconfig).keys()].toSorted()
    expect(ids(blankKeyconfig())).toEqual(ids(parsed(fixture('PEARL_L.lewellyn_'))))
  })

  test('書き出したものを解析すると、同じ内容に戻る', () => {
    expect(parsed(serializeKeyconfig(blankKeyconfig()))).toEqual(blankKeyconfig())
  })
})

describe('keyconfig.ini の機能の行の書き換え', () => {
  test('3つの枠をまとめて書き換える', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\n'))
    expect(readBindings(setBinding(keyconfig, 'jump', [null, 'a', 'b'])).get('jump')).toEqual([
      null,
      'a',
      'b',
    ])
  })

  test('割り当てが変わらなければ、同じ Keyconfig を返す', () => {
    // 変わらない操作を、undo の履歴に積まないため
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\njump=SPACE|NONE|NONE\r\n'))
    expect(setBinding(keyconfig, 'jump', ['SPACE', null, null])).toBe(keyconfig)
    expect(setBinding(keyconfig, 'music1', [null, null, null])).toBe(keyconfig)
  })

  test('ファイルに行がない機能には、空きでない割り当てなら末尾に行を足す', () => {
    const keyconfig = parsed(bytesOf('[GameKeyMap]\r\n'))
    expect(text(setBinding(keyconfig, 'music1', ['UP', 'DOWN', null]))).toBe(
      '[GameKeyMap]\r\nmusic1=UP|DOWN|NONE\r\n',
    )
  })
})
