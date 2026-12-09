import { describe, expect, it } from 'vitest'
import { lintMessages } from './lint'

// 実在しないパスでもよい。ESLint はパスで設定を選ぶので、どの層のファイルとして検査するかだけを指定する
async function restrictedImportCount(filePath: string, importPath: string): Promise<number> {
  const statement = `import '${importPath}'\n`
  // .vue は <script> の中だけが JS として検査されるので、包まないと何も検査されずに素通りする
  const code = filePath.endsWith('.vue')
    ? `<script setup lang="ts">\n${statement}</script>\n`
    : statement
  const messages = await lintMessages(filePath, code, ['no-restricted-imports'])
  return messages.length
}

describe('層の依存の向き(architecture.md の 1)', () => {
  it.each([
    ['src/components/BindingGrid.vue', '@/stores/workspace'],
    ['src/components/BindingGrid.vue', '@/domain/action'],
    ['src/components/useGridSelection.ts', '@/components/BindingGrid.vue'],
    ['src/stores/workspace.ts', '@/domain/action'],
    ['src/stores/workspace.ts', '@/formats/keybind'],
    ['src/stores/workspace.ts', '@/io/userdata-source'],
    ['src/formats/keybind.ts', '@/domain/action'],
    ['src/domain/action.ts', '@/domain/key'],
    ['src/main.ts', '@/io/userdata-source'],
    ['src/main.ts', '@/stores/workspace'],
    ['src/App.vue', '@/components/BindingGrid.vue'],
    // 画面の文言は、どの層からも引ける(D-035)
    ['src/domain/layout.ts', '@/text/text'],
    ['src/stores/workspace.ts', '@/text/text'],
    ['src/components/BindingGrid.vue', '@/text/text'],
    ['src/main.ts', '@/text/text'],
  ])('%s から %s を import できる', async (filePath, importPath) => {
    expect(await restrictedImportCount(filePath, importPath)).toBe(0)
  })

  it.each([
    ['src/components/BindingGrid.vue', '@/formats/keybind'],
    ['src/components/BindingGrid.vue', '@/io/userdata-source'],
    ['src/stores/workspace.ts', '@/components/BindingGrid.vue'],
    ['src/formats/keybind.ts', '@/stores/workspace'],
    ['src/formats/keybind.ts', '@/io/userdata-source'],
    ['src/domain/action.ts', '@/formats/keybind'],
    ['src/domain/action.ts', '@/stores/workspace'],
    ['src/domain/action.ts', '@/components/BindingGrid.vue'],
    ['src/io/userdata-source.ts', '@/domain/action'],
    ['src/io/userdata-source.ts', '@/stores/workspace'],
    ['src/domain/action.ts', '@/App.vue'],
    ['src/stores/workspace.ts', '@/main'],
    ['src/text/text.ts', '@/domain/action'],
    ['src/text/text.ts', '@/stores/workspace'],
  ])('%s から %s を import するとエラーになる', async (filePath, importPath) => {
    expect(await restrictedImportCount(filePath, importPath)).toBe(1)
  })
})

describe('親ディレクトリへの相対 import の禁止', () => {
  it.each([
    ['src/domain/action.ts', '../stores/workspace'],
    ['src/domain/action.ts', './sub/../../stores/workspace'],
    ['src/components/grid/BindingGrid.vue', '../TabBar.vue'],
    ['src/main.ts', '../tests/e2e/app.spec'],
  ])('%s から %s を import するとエラーになる', async (filePath, importPath) => {
    expect(await restrictedImportCount(filePath, importPath)).toBe(1)
  })

  it('同じディレクトリとその下への相対 import はできる', async () => {
    expect(await restrictedImportCount('src/domain/action.ts', './key')).toBe(0)
    expect(await restrictedImportCount('src/components/BindingGrid.vue', './grid/cell')).toBe(0)
  })
})

describe('domain、formats、io、text は Vue と Pinia に依存しない', () => {
  it.each([
    ['src/domain/action.ts', 'vue'],
    ['src/formats/keybind.ts', 'pinia'],
    ['src/io/userdata-source.ts', '@vue/reactivity'],
    ['src/text/text.ts', 'vue'],
  ])('%s から %s を import するとエラーになる', async (filePath, importPath) => {
    expect(await restrictedImportCount(filePath, importPath)).toBe(1)
  })

  it('stores と components は Vue と Pinia を使える', async () => {
    expect(await restrictedImportCount('src/stores/workspace.ts', 'pinia')).toBe(0)
    expect(await restrictedImportCount('src/components/BindingGrid.vue', 'vue')).toBe(0)
  })
})
