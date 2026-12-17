import { unzipSync } from 'fflate'
import { describe, expect, test } from 'vitest'
import { buildExportArchive, exportArchiveName } from '@/formats/export-archive'

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

// ZIP の各ファイルの見出し(local file header)から、パスと更新日時を読む。
// 日時は MS-DOS の形式(ローカル時刻、秒は2秒単位)。fflate の展開は日時を返さないので自分で読む
function modifiedTimes(zip: Uint8Array): Record<string, Date> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const times: Record<string, Date> = {}
  let offset = 0
  while (view.getUint32(offset, true) === 0x04034b50) {
    const time = view.getUint16(offset + 10, true)
    const date = view.getUint16(offset + 12, true)
    const compressedSize = view.getUint32(offset + 18, true)
    const nameLength = view.getUint16(offset + 26, true)
    const extraLength = view.getUint16(offset + 28, true)
    const nameStart = offset + 30
    const path = new TextDecoder().decode(zip.subarray(nameStart, nameStart + nameLength))
    times[path] = new Date(
      (date >> 9) + 1980,
      ((date >> 5) & 0x0f) - 1,
      date & 0x1f,
      time >> 11,
      (time >> 5) & 0x3f,
      (time & 0x1f) * 2,
    )
    offset = nameStart + nameLength + extraLength + compressedSize
  }
  return times
}

// 2026-12-09 15:30:04(ローカル時刻)。ZIP の日時は2秒単位なので偶数の秒にする
const exportedAt = new Date(2026, 11, 9, 15, 30, 4)
const loggedOutAt = new Date(2026, 11, 9, 14, 58, 32)

const edited = [
  { path: 'PEARL_L.lewellyn_/keyconfig.ini', bytes: bytesOf('edited-1') },
  { path: 'EMERALD_しばかりき_/keyconfig.ini', bytes: bytesOf('edited-2') },
]

const backup = [
  {
    path: 'PEARL_L.lewellyn_/keyconfig.ini',
    bytes: bytesOf('original-1'),
    modifiedAt: loggedOutAt.getTime(),
  },
  {
    path: 'PEARL_L.lewellyn_/user.dat',
    bytes: bytesOf('macros-1'),
    modifiedAt: loggedOutAt.getTime(),
  },
]

describe('書き出しの ZIP', () => {
  test('ファイル名に、書き出した日時をローカル時刻で入れる', () => {
    expect(exportArchiveName(exportedAt)).toBe('moe-keyconfig-20261209-153004.zip')
  })

  test('書き換えたファイルを userdata フォルダの下に、元のファイルを backup/<日時>/userdata の下に入れる', () => {
    // 展開の仕方(展開ソフト、展開先)によらず、できた userdata フォルダでゲームの userdata を上書きすればよいように(D-046)
    const entries = unzipSync(buildExportArchive({ edited, backup }, exportedAt))
    expect(entries).toEqual({
      'userdata/PEARL_L.lewellyn_/keyconfig.ini': bytesOf('edited-1'),
      'userdata/EMERALD_しばかりき_/keyconfig.ini': bytesOf('edited-2'),
      'backup/20261209-153004/userdata/PEARL_L.lewellyn_/keyconfig.ini': bytesOf('original-1'),
      'backup/20261209-153004/userdata/PEARL_L.lewellyn_/user.dat': bytesOf('macros-1'),
    })
  })

  test('書き換えたファイルは書き出した日時、バックアップは元のファイルの更新日時にする', () => {
    // 展開するときにエクスプローラーが出す上書きの確認で、どちらが新しいかを日時で見分けられるように(D-045)
    const times = modifiedTimes(buildExportArchive({ edited, backup }, exportedAt))
    expect(times['userdata/PEARL_L.lewellyn_/keyconfig.ini']).toEqual(exportedAt)
    expect(times['backup/20261209-153004/userdata/PEARL_L.lewellyn_/keyconfig.ini']).toEqual(
      loggedOutAt,
    )
    expect(times['backup/20261209-153004/userdata/PEARL_L.lewellyn_/user.dat']).toEqual(loggedOutAt)
  })
})
