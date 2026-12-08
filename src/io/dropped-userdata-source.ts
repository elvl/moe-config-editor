import { KEYCONFIG_FILE_NAME, type FileRead, type UserdataSource } from '@/io/userdata-source'

// ドロップされたフォルダを、古い FileSystem Entry API で読む。
// File System Access API は .ini のファイルを扱えず、Program Files の下も選べないため(D-014)

const USERDATA_FOLDER_NAME = 'userdata'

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
    const bytes = new Uint8Array(await (await fileOf(entry)).arrayBuffer())
    return { kind: 'found', bytes }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return { kind: 'missing' }
    return { kind: 'unreadable', message: error instanceof Error ? error.message : String(error) }
  }
}

// ゲームのフォルダ(userdata の親)が落とされたら、中の userdata を読む
async function resolveUserdata(
  dropped: FileSystemDirectoryEntry,
): Promise<FileSystemDirectoryEntry> {
  const children = await readAllEntries(dropped)
  const userdata = children
    .filter(isDirectoryEntry)
    .find((child) => child.name.toLowerCase() === USERDATA_FOLDER_NAME)
  return userdata ?? dropped
}

export async function createDroppedUserdataSource(
  dropped: FileSystemDirectoryEntry,
): Promise<UserdataSource> {
  const root = await resolveUserdata(dropped)
  return {
    listFolders: async () =>
      (await readAllEntries(root)).filter(isDirectoryEntry).map((entry) => entry.name),
    readKeyconfig: (folderName) => readFile(root, `${folderName}/${KEYCONFIG_FILE_NAME}`),
  }
}
