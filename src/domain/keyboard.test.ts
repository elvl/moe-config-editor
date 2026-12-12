import { describe, expect, test } from 'vitest'
import {
  interpretKeyboard,
  interpretMouse,
  isGameKey,
  layoutOf,
  type KeyboardLayout,
} from '@/domain/keyboard'

const NO_MODIFIERS = { shiftKey: false, ctrlKey: false, altKey: false }

function keyOf(code: string, layout: KeyboardLayout = 'us') {
  return interpretKeyboard({ code, ...NO_MODIFIERS }, layout)
}

function assigned(key: string) {
  return { kind: 'assign', key }
}

describe('キーボードの入力をゲームの表記に変える', () => {
  test('英字は小文字、数字はそのまま書く', () => {
    expect(keyOf('KeyA')).toEqual(assigned('a'))
    expect(keyOf('KeyZ')).toEqual(assigned('z'))
    expect(keyOf('Digit0')).toEqual(assigned('0'))
  })

  test('修飾キーは、押した順に関係なく SHIFT、CTRL、ALT の順に付ける', () => {
    expect(
      interpretKeyboard({ code: 'KeyA', shiftKey: true, ctrlKey: true, altKey: true }, 'us'),
    ).toEqual(assigned('SHIFT+CTRL+ALT+a'))
    expect(
      interpretKeyboard({ code: 'F5', shiftKey: false, ctrlKey: false, altKey: true }, 'us'),
    ).toEqual(assigned('ALT+F5'))
  })

  test('記号は、Shift を押しても元のキーの記号で書く', () => {
    expect(
      interpretKeyboard({ code: 'Comma', shiftKey: true, ctrlKey: false, altKey: false }, 'us'),
    ).toEqual(assigned('SHIFT+,'))
  })

  test('テンキーは NPAD で書き、テンキーの Enter は普通の Enter と同じにする', () => {
    expect(keyOf('Numpad7')).toEqual(assigned('NPAD7'))
    expect(keyOf('NumpadMultiply')).toEqual(assigned('NPADMUL'))
    expect(keyOf('NumpadDecimal')).toEqual(assigned('NPADDEC'))
    expect(keyOf('NumpadEnter')).toEqual(assigned('ENTER'))
  })

  test('名前の付いたキーは、ゲームの略した表記で書く', () => {
    expect(
      ['ArrowDown', 'Backspace', 'PageUp', 'PrintScreen', 'ContextMenu'].map((code) => keyOf(code)),
    ).toEqual(['DOWN', 'BS', 'PGUP', 'SYSRQ', 'APPS'].map(assigned))
  })

  test('Win キーは左右を区別する', () => {
    expect(keyOf('MetaLeft')).toEqual(assigned('LWIN'))
    expect(keyOf('MetaRight')).toEqual(assigned('RWIN'))
  })

  test('F15 までは名前で、F16 からはスキャンコードの16進数で書く', () => {
    expect(['F1', 'F15', 'F16', 'F19', 'F24'].map((code) => keyOf(code))).toEqual(
      ['F1', 'F15', 'x67', 'x6A', 'x76'].map(assigned),
    )
  })

  test('同じ位置のキーでも、英語配列と日本語配列で表記が変わる', () => {
    const codes = ['Backquote', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Quote']
    expect(codes.map((code) => keyOf(code, 'us'))).toEqual(
      ['`', '=', '[', ']', '\\', "'"].map(assigned),
    )
    expect(codes.map((code) => keyOf(code, 'jis'))).toEqual(
      ['KANJI', 'PREVTRACK', 'AT', '[', ']', 'COLON'].map(assigned),
    )
  })

  test('日本語キーボードの「ろ」は、英語配列では ABNTC1、日本語配列では \\ になる', () => {
    expect(keyOf('IntlRo', 'us')).toEqual(assigned('ABNTC1'))
    expect(keyOf('IntlRo', 'jis')).toEqual(assigned('\\'))
  })

  test('日本語キーボードのほかのキーは、どちらの配列でも同じ表記になる', () => {
    for (const layout of ['us', 'jis'] as const) {
      expect(
        ['IntlYen', 'NonConvert', 'Convert', 'KanaMode', 'Minus'].map((code) =>
          keyOf(code, layout),
        ),
      ).toEqual(['YEN', 'NOCONVERT', 'CONVERT', 'KANA', '-'].map(assigned))
    }
  })

  test('Esc は、修飾キーを押していても枠を空きにする', () => {
    expect(keyOf('Escape')).toEqual({ kind: 'clear' })
    expect(
      interpretKeyboard({ code: 'Escape', shiftKey: true, ctrlKey: false, altKey: false }, 'us'),
    ).toEqual({ kind: 'clear' })
  })

  test('修飾キーだけを押しても記録しない', () => {
    for (const code of ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'AltRight']) {
      expect(keyOf(code)).toEqual({ kind: 'ignore' })
    }
  })

  test('表記の分からないキーは記録しない', () => {
    expect(keyOf('MediaTrackNext')).toEqual({ kind: 'ignore' })
    // ISO 配列の左 Shift の隣のキーは、日本語配列での表記を確かめていない
    expect(keyOf('IntlBackslash', 'us')).toEqual(assigned('OEM102'))
    expect(keyOf('IntlBackslash', 'jis')).toEqual({ kind: 'ignore' })
  })
})

describe('マウスのボタンをゲームの表記に変える', () => {
  function buttonOf(button: number) {
    return interpretMouse({ button, ...NO_MODIFIERS })
  }

  test('中ボタン、戻る、進むのボタンを記録する', () => {
    expect([1, 3, 4].map(buttonOf)).toEqual(['MSBTNM', 'MSBTNS1', 'MSBTNS2'].map(assigned))
  })

  test('修飾キーを付けて記録する', () => {
    expect(interpretMouse({ button: 3, shiftKey: false, ctrlKey: true, altKey: false })).toEqual(
      assigned('CTRL+MSBTNS1'),
    )
  })

  test('左と右のクリックは記録しない', () => {
    expect(buttonOf(0)).toEqual({ kind: 'ignore' })
    expect(buttonOf(2)).toEqual({ kind: 'ignore' })
  })
})

describe('配列の見分け', () => {
  test('英語キーボードの [ の位置が @ なら日本語配列、そうでなければ英語配列とみなす', () => {
    expect(layoutOf(new Map([['BracketLeft', '@']]))).toBe('jis')
    expect(layoutOf(new Map([['BracketLeft', '[']]))).toBe('us')
  })
})

describe('ゲームの表記として正しいキーかの判定', () => {
  test('キーボードとマウスから作れる表記と、名前のないキーの表記は正しい', () => {
    for (const key of ['a', 'SHIFT+,', 'SHIFT+CTRL+ALT+F5', 'PREVTRACK', 'CTRL+MSBTNS1', 'x80']) {
      expect({ key, valid: isGameKey(key) }).toEqual({ key, valid: true })
    }
  })

  test('パッドのボタンと、スティックや十字キーの向きの表記は正しい', () => {
    for (const key of [
      'JS1_BTN1',
      'JS1_BTN16',
      'JS1_UP',
      'JS1_RIGHT2',
      'JS1_DOWN1',
      'JS1_LEFT3',
      'JS2_BTN3',
      'SHIFT+JS1_BTN4',
    ]) {
      expect({ key, valid: isGameKey(key) }).toEqual({ key, valid: true })
    }
  })

  test('知らない名前、修飾キーの順番や重なりがおかしいものは正しくない', () => {
    for (const key of ['A', 'ESC', 'NONE', 'CTRL+SHIFT+a', 'SHIFT+SHIFT+a', 'SHIFT+', 'x6a', '']) {
      expect({ key, valid: isGameKey(key) }).toEqual({ key, valid: false })
    }
  })

  test('パッドの表記に似ていても、形が違うものは正しくない', () => {
    for (const key of [
      'JS_BTN1',
      'JS1_BTN',
      'JS1_BTN0',
      'js1_btn1',
      'JS1_UP4',
      'JS1_FORWARD',
      'JS1',
    ]) {
      expect({ key, valid: isGameKey(key) }).toEqual({ key, valid: false })
    }
  })
})
