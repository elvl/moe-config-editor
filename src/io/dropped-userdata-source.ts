import type { FileRead, UserdataSource } from '@/io/userdata-source'

// ドロップされたフォルダを、古い FileSystem Entry API で読む。
// File System Access API は .ini のファイルを扱えず、Program Files の下も選べないため(D-014)

const GAME_EXECUTABLE_NAME = 'masterofepic.exe'

export function isDirectoryEntry(entry: FileSystemEntry): entry is FileSystemDirectoryEntry {
  return entry.isDirectory
}

function isFileEntry(entry: FileSystemEntry): entry is FileSystemFileEntry {
  return entry.isFile
}

// readEntries は中身を小分けにして返すので、空が返るまで読み続ける
async function readAllEntries(directory: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = directory.createReader()
  const all: FileSystemEntry[] = []
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    )
    if (batch.length === 0) return all
    all.push(...batch)
  }
}

function getEntry(directory: FileSystemDirectoryEntry, path: string): Promise<FileSystemEntry> {
  return new Promise((resolve, reject) => directory.getFile(path, {}, resolve, reject))
}

function fileOf(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject))
}

async function readFile(directory: FileSystemDirectoryEntry, path: string): Promise<FileRead> {
  try {
    const entry = await getEntry(directory, path)
    if (!isFileEntry(entry)) return { kind: 'missing' }
    const file = await fileOf(entry)
    return {
      kind: 'found',
      bytes: new Uint8Array(await file.arrayBuffer()),
      modifiedAt: file.lastModified,
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return { kind: 'missing' }
    return { kind: 'unreadable', message: error instanceof Error ? error.message : String(error) }
  }
}

// ゲームのフォルダ(userdata の親)は読まない。userdata を別のドライブへのリンクにしている人がいて、
// ブラウザはドロップされたフォルダの中のリンクをたどれないため(D-044)。ゲームの実行ファイルがあれば、ゲームのフォルダとみなす
export async function isGameFolder(dropped: FileSystemDirectoryEntry): Promise<boolean> {
  return (await readAllEntries(dropped)).some(
    (child) => isFileEntry(child) && child.name.toLowerCase() === GAME_EXECUTABLE_NAME,
  )
}

export function createDroppedUserdataSource(root: FileSystemDirectoryEntry): UserdataSource {
  return {
    listFolders: async () =>
      (await readAllEntries(root)).filter(isDirectoryEntry).map((entry) => entry.name),
    readCharacterFile: (folderName, fileName) => readFile(root, `${folderName}/${fileName}`),
  }
}
