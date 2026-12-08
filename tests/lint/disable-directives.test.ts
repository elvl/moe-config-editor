import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// eslint-disable で許すのは、as の例外として consistent-type-assertions を名指しし、理由を書いたものだけ(D-013)。
// ESLint のルールで検査すると、/* eslint-disable */ がその検査ルールごと止めてしまうので、ESLint の外で検査する
const allowedDirective =
  /^\s*\/\/ eslint-disable-next-line @typescript-eslint\/consistent-type-assertions -- \S/

const projectRoot = fileURLToPath(new URL('../..', import.meta.url))
const thisFile = fileURLToPath(import.meta.url)
const sourceExtensions = /\.(ts|vue)$/

function sourceFiles(): string[] {
  const inDirectories = ['src', 'tests'].flatMap((directory) =>
    readdirSync(join(projectRoot, directory), { recursive: true, encoding: 'utf8' }).map((path) =>
      join(projectRoot, directory, path),
    ),
  )
  const configFiles = readdirSync(projectRoot)
    .filter((name) => name.endsWith('.config.ts'))
    .map((name) => join(projectRoot, name))
  // このファイル自身は、検査する文字列を含むので対象外にする
  return [...inDirectories, ...configFiles].filter(
    (path) => sourceExtensions.test(path) && path !== thisFile,
  )
}

describe('eslint-disable の制限(D-013)', () => {
  it('許可された形以外の eslint-disable がない', () => {
    const violations = sourceFiles().flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((line, index) => ({ line, location: `${relative(projectRoot, path)}:${index + 1}` }))
        .filter(({ line }) => line.includes('eslint-disable') && !allowedDirective.test(line))
        .map(({ location }) => location),
    )
    expect(violations).toEqual([])
  })

  it('許可された形の判定: consistent-type-assertions を名指しし理由を書いたものだけを許す', () => {
    const rule = '@typescript-eslint/consistent-type-assertions'
    expect(allowedDirective.test(`  // eslint-disable-next-line ${rule} -- 型定義が古いため`)).toBe(
      true,
    )
    expect(allowedDirective.test(`// eslint-disable-next-line ${rule}`)).toBe(false)
    expect(allowedDirective.test('// eslint-disable-next-line no-console -- 理由')).toBe(false)
    expect(allowedDirective.test('/* eslint-disable */')).toBe(false)
    expect(allowedDirective.test('const x = 1 // eslint-disable-line')).toBe(false)
  })
})
