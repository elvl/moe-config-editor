import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'

const projectRoot = fileURLToPath(new URL('../..', import.meta.url))

// 実在しないパスでも検査できるよう、型情報(tsconfig のプロジェクト)を使わずに動かす。
// そのため、検査できるのは型情報を使わないルールだけ
export async function lintMessages(filePath: string, code: string, ruleIds: readonly string[]) {
  const eslint = new ESLint({
    cwd: projectRoot,
    overrideConfig: { languageOptions: { parserOptions: { projectService: false } } },
    ruleFilter: ({ ruleId }) => ruleIds.includes(ruleId),
  })
  const results = await eslint.lintText(code, { filePath })
  return results.flatMap((result) => result.messages)
}
