import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  compareCharacters,
  encodeCharacterFolderName,
  parseCharacterFolderName,
  type Character,
} from '@/domain/character'

function character(folderName: string): Character {
  const parsed = parseCharacterFolderName(folderName)
  if (!parsed) throw new Error(`キャラのフォルダ名として解析できない: ${folderName}`)
  return parsed
}

describe('キャラのフォルダ名の解析', () => {
  test('サーバーとキャラ名に分ける', () => {
    expect(parseCharacterFolderName('PEARL_とりこぼし_')).toEqual({
      server: 'PEARL',
      name: 'とりこぼし',
      folderName: 'PEARL_とりこぼし_',
    })
  })

  test('大文字の後のピリオドを除いてキャラ名に戻す', () => {
    expect(character('PEARL_A.lice_').name).toBe('Alice')
    expect(character('EMERALD_elA.nV.ital_').name).toBe('elAnVital')
    expect(character('EMERALD_quicK.hacK._').name).toBe('quicKhacK')
  })

  test('命名規則に合わないフォルダはキャラとみなさない', () => {
    for (const name of [
      'gone',
      'window_setting',
      'backup',
      'RUBY_Alice_',
      'PEARL_Alice',
      'PEARL__',
      'PEARL_A_lice_',
    ]) {
      expect({ name, parsed: parseCharacterFolderName(name) }).toEqual({ name, parsed: null })
    }
  })

  test('大文字とピリオドの組が崩れているフォルダはキャラとみなさない', () => {
    // ゲームは大文字の後に必ずピリオドを付ける。崩れていれば、人が作ったフォルダとみなす
    expect(parseCharacterFolderName('PEARL_Alice_')).toBeNull()
    expect(parseCharacterFolderName('PEARL_a.lice_')).toBeNull()
    expect(parseCharacterFolderName('PEARL_.Alice_')).toBeNull()
  })

  test('fixtures のキャラのフォルダは、すべて解析でき、フォルダ名に戻せる', () => {
    const folders = readdirSync(join(process.cwd(), 'fixtures/userdata'))
    expect(folders.length).toBeGreaterThan(0)
    for (const folderName of folders) {
      const parsed = character(folderName)
      expect(encodeCharacterFolderName(parsed.server, parsed.name)).toBe(folderName)
    }
  })

  test('キャラ名をフォルダ名にして戻すと、元のキャラ名になる', () => {
    for (const name of ['Alice', 'elAnVital', 'quicKhacK', 'loveless', 'つりモニー', 'ABC']) {
      expect(character(encodeCharacterFolderName('DIAMOND', name)).name).toBe(name)
    }
  })
})

describe('キャラの既定の並び順', () => {
  test('サーバー D、P、E の順で、その中は名前順に並べる', () => {
    const folders = [
      'EMERALD_つりモニー_',
      'PEARL_とりこぼし_',
      'EMERALD_A.khtar_',
      'DIAMOND_Q.uaternion_',
      'PEARL_L.lewellyn_',
      'EMERALD_loveless_',
      'PEARL_L.ateefah_',
    ]
    const sorted = folders.map(character).toSorted(compareCharacters)
    expect(sorted.map((c) => c.name)).toEqual([
      'Quaternion',
      'Lateefah',
      'Llewellyn',
      'とりこぼし',
      'Akhtar',
      'loveless',
      'つりモニー',
    ])
  })

  test('英字は大文字と小文字を区別せずに並べ、かなより前に置く', () => {
    const sorted = ['EMERALD_しばかりき_', 'EMERALD_loveless_', 'EMERALD_N.ur_', 'EMERALD_A.khtar_']
      .map(character)
      .toSorted(compareCharacters)
    expect(sorted.map((c) => c.name)).toEqual(['Akhtar', 'loveless', 'Nur', 'しばかりき'])
  })

  test('ひらがなとカタカナは、読みが同じなら隣り合う', () => {
    const sorted = [
      'PEARL_とりこぼし_',
      'PEARL_つりモニー_',
      'PEARL_ツリもにー_',
      'PEARL_あおそうこ_',
    ]
      .map(character)
      .toSorted(compareCharacters)
    const names = sorted.map((c) => c.name)
    expect(names[0]).toBe('あおそうこ')
    expect(names.slice(1, 3).toSorted()).toEqual(['ツリもにー', 'つりモニー'].toSorted())
    expect(names[3]).toBe('とりこぼし')
  })
})
