import { describe, expect, it } from 'vitest'
import { lintMessages } from './lint'

const file = 'src/domain/example.ts'

async function ruleIdsOf(code: string, ruleIds: readonly string[], filePath = file) {
  const messages = await lintMessages(filePath, code, ruleIds)
  return messages.map((message) => message.ruleId)
}

describe('型をねじ伏せる書き方の禁止(architecture.md の 5)', () => {
  it('any を書くとエラーになる', async () => {
    const rule = '@typescript-eslint/no-explicit-any'
    expect(await ruleIdsOf('export const value: any = 1\n', [rule])).toEqual([rule])
  })

  it('as による型アサーションを書くとエラーになる', async () => {
    const rule = '@typescript-eslint/consistent-type-assertions'
    const code = 'declare const raw: unknown\nexport const text = raw as string\n'
    expect(await ruleIdsOf(code, [rule])).toEqual([rule])
  })

  it('as const は書ける', async () => {
    const rule = '@typescript-eslint/consistent-type-assertions'
    expect(await ruleIdsOf("export const servers = ['DIAMOND'] as const\n", [rule])).toEqual([])
  })

  it('非 null アサーションを書くとエラーになる', async () => {
    const rule = '@typescript-eslint/no-non-null-assertion'
    const code = 'declare const name: string | undefined\nexport const length = name!.length\n'
    expect(await ruleIdsOf(code, [rule])).toEqual([rule])
  })

  it.each(['@ts-ignore', '@ts-expect-error', '@ts-nocheck'])(
    '%s を書くとエラーになる',
    async (directive) => {
      const rule = '@typescript-eslint/ban-ts-comment'
      expect(await ruleIdsOf(`// ${directive} 理由\nexport const value = 1\n`, [rule])).toEqual([
        rule,
      ])
    },
  )
})

describe('.vue に <style> を書かない(architecture.md の 6)', () => {
  const rule = 'vue/no-restricted-block'

  it('<style> ブロックを書くとエラーになる', async () => {
    const code = '<template><p>x</p></template>\n<style scoped>p { color: red }</style>\n'
    expect(await ruleIdsOf(code, [rule], 'src/components/Example.vue')).toEqual([rule])
  })

  it('<template> と <script> だけなら問題ない', async () => {
    const code = '<script setup lang="ts"></script>\n<template><p>x</p></template>\n'
    expect(await ruleIdsOf(code, [rule], 'src/components/Example.vue')).toEqual([])
  })
})
