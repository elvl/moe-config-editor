import { TEXT } from '@/text/text'

// 既定の並び順でもある(D、P、E)
export const SERVERS = ['DIAMOND', 'PEARL', 'EMERALD'] as const

export type Server = (typeof SERVERS)[number]

export type Character = {
  server: Server
  name: string
  folderName: string
}

// 同名のキャラを区別するための短い表示。UI ではサーバーを prefix 程度に扱う(spec の用語集)
export const SERVER_ABBREVIATIONS = {
  DIAMOND: 'D',
  PEARL: 'P',
  EMERALD: 'E',
} as const satisfies Record<Server, string>

// キャラをサーバーごとにまとめて出すときの見出し
export const SERVER_NAMES = TEXT.servers satisfies Record<Server, string>

const FOLDER_NAME = /^(DIAMOND|PEARL|EMERALD)_([^_]+)_$/

function isServer(text: string): text is Server {
  return SERVERS.some((server) => server === text)
}

// Windows のファイル名は大文字と小文字を区別しないので、ゲームは大文字の後にピリオドを付けて区別している
function encodeName(name: string): string {
  return name.replace(/[A-Z]/g, '$&.')
}

function decodeName(encoded: string): string {
  return encoded.replace(/([A-Z])\./g, '$1')
}

export function encodeCharacterFolderName(server: Server, name: string): string {
  return `${server}_${encodeName(name)}_`
}

// ゲームが作ったフォルダでなければ null。ユーザーが自分で作ったフォルダ(引退したキャラの置き場など)がありうる
export function parseCharacterFolderName(folderName: string): Character | null {
  const match = FOLDER_NAME.exec(folderName)
  const server = match?.[1]
  const encoded = match?.[2]
  if (server === undefined || encoded === undefined || !isServer(server)) return null
  const name = decodeName(encoded)
  // 大文字とピリオドの組が崩れていれば、ゲームが作った名前ではない。
  // キャラ名にピリオドがあると大文字の目印と区別できないので、ゲームはキャラ名にピリオドを使わせていないとみなす
  if (name.includes('.') || encodeName(name) !== encoded) return null
  return { server, name, folderName }
}

const nameCollator = new Intl.Collator('ja')

export function compareCharacters(a: Character, b: Character): number {
  return (
    SERVERS.indexOf(a.server) - SERVERS.indexOf(b.server) || nameCollator.compare(a.name, b.name)
  )
}
