import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Locator } from '@playwright/test'

// パス(例: `PEARL_L.lewellyn_/keyconfig.ini`)→ ファイルの中身
export type FolderContents = Record<string, Uint8Array>

const fixturesRoot = join(process.cwd(), 'fixtures/userdata')

// fixtures/userdata のキャラのフォルダの keyconfig.ini
export function fixtureUserdata(): FolderContents {
  return Object.fromEntries(
    readdirSync(fixturesRoot).map((folder) => [
      `${folder}/keyconfig.ini`,
      new Uint8Array(readFileSync(join(fixturesRoot, folder, 'keyconfig.ini'))),
    ]),
  )
}

// fixtures/userdata のファイル1つ(例: `PEARL_L.lewellyn_/user.dat`)を、同じパスで落とす形にする
export function fixtureFile(path: string): FolderContents {
  return { [path]: new Uint8Array(readFileSync(join(fixturesRoot, path))) }
}

export function textBytes(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0))
}

// エクスプローラーからフォルダを落としたときと同じ形のドロップを、target に送る。
// ブラウザが作るフォルダのオブジェクト(FileSystemDirectoryEntry)は自動テストから作れないので、
// アプリが使う部分だけを持つ偽物を作る。アプリ側には手を入れず、本番用の読み込み処理をそのまま通す
export async function dropFolder(target: Locator, folderName: string, contents: FolderContents) {
  const files = Object.entries(contents).map(([path, bytes]) => ({
    path,
    bytes: Array.from(bytes),
  }))
  await target.evaluate(
    (element, { folderName, files }) => {
      type Node = { name: string; children: Map<string, Node> | null; bytes: number[] }
      const root: Node = { name: folderName, children: new Map(), bytes: [] }
      for (const { path, bytes } of files) {
        const segments = path.split('/')
        let directory = root
        segments.forEach((segment, index) => {
          const children = directory.children
          if (!children) throw new Error(`ファイルの下にファイルは置けない: ${path}`)
          const isLast = index === segments.length - 1
          const existing = children.get(segment)
          const node = existing ?? {
            name: segment,
            children: isLast ? null : new Map<string, Node>(),
            bytes: isLast ? bytes : [],
          }
          children.set(segment, node)
          directory = node
        })
      }

      function entryOf(node: Node): object {
        if (!node.children) {
          return {
            name: node.name,
            isFile: true,
            isDirectory: false,
            file: (resolve: (file: File) => void) =>
              setTimeout(() => resolve(new File([new Uint8Array(node.bytes)], node.name))),
          }
        }
        const children = node.children
        return {
          name: node.name,
          isFile: false,
          isDirectory: true,
          createReader: () => {
            let done = false
            return {
              readEntries: (resolve: (entries: object[]) => void) => {
                const batch = done ? [] : [...children.values()].map(entryOf)
                done = true
                setTimeout(() => resolve(batch))
              },
            }
          },
          getFile: (
            path: string,
            _options: object,
            resolve: (entry: object) => void,
            reject: (error: DOMException) => void,
          ) => {
            let current: Node | undefined = node
            for (const segment of path.split('/')) current = current?.children?.get(segment)
            if (current) setTimeout(() => resolve(entryOf(current)))
            else setTimeout(() => reject(new DOMException('見つからない', 'NotFoundError')))
          },
        }
      }

      const event = new DragEvent('drop', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', {
        value: { items: [{ webkitGetAsEntry: () => entryOf(root) }] },
      })
      element.dispatchEvent(event)
    },
    { folderName, files },
  )
}

// フォルダではないもの(ファイル1つ)を落とす
export async function dropFile(target: Locator, fileName: string) {
  await target.evaluate((element, name) => {
    const event = new DragEvent('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', {
      value: { items: [{ webkitGetAsEntry: () => ({ name, isFile: true, isDirectory: false }) }] },
    })
    element.dispatchEvent(event)
  }, fileName)
}
