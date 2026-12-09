import type { Linter } from 'eslint'
import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginPlaywright from 'eslint-plugin-playwright'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from 'eslint-config-prettier/flat'

// 層ごとに、import してよい別の層。依存の向きの知識はこの表にだけ書く(architecture.md の 1)
// 同じ層の中の import は常に許す。src 直下の main.ts と App.vue は合成ルートなので、どこにでも依存してよい
// text は画面の文言の置き場で、どこにも依存せず、どの層からも引ける(D-035)
const allowedLayerImports = {
  text: [],
  domain: ['text'],
  formats: ['domain', 'text'],
  io: ['text'],
  stores: ['domain', 'formats', 'io', 'text'],
  components: ['stores', 'domain', 'text'],
} as const satisfies Record<string, readonly string[]>

type Layer = keyof typeof allowedLayerImports

const layers = Object.keys(allowedLayerImports).filter(
  (name): name is Layer => name in allowedLayerImports,
)

// Vue に依存してはいけない層。純粋な TypeScript として、テストや再利用をしやすく保つ
const frameworkFreeLayers: readonly Layer[] = ['text', 'domain', 'formats', 'io']

// no-restricted-imports は import の文字列で判定するので、../ で遡られると層の判定をすり抜ける。
// そのため別のディレクトリは必ず @/ で参照させる
const parentRelativeImport = {
  regex: '(^|/)\\.\\.(/|$)',
  message:
    '親ディレクトリへの相対 import は禁止。別のディレクトリは @/ で参照する(architecture.md の 1)',
}

function forbiddenLayersFor(layer: Layer): Layer[] {
  const allowed: readonly Layer[] = allowedLayerImports[layer]
  return layers.filter((other) => other !== layer && !allowed.includes(other))
}

function layerConfig(layer: Layer): Linter.Config {
  const forbidden = forbiddenLayersFor(layer)
  const patterns = [
    parentRelativeImport,
    {
      regex: `^@/(${forbidden.join('|')})(/|$)`,
      message: `${layer} から import してよいのは ${allowedLayerImports[layer].join('、') || '同じ層だけ'}(architecture.md の 1)`,
    },
    {
      regex: '^@/(main|App\\.vue)$',
      message:
        'main.ts と App.vue は合成ルートなので、どこからも import しない(architecture.md の 1)',
    },
  ]
  if (frameworkFreeLayers.includes(layer)) {
    patterns.push({
      regex: '^(vue|pinia)(/|$)|^@vue/',
      message: `${layer} は Vue と Pinia に依存しない(architecture.md の 1)`,
    })
  }
  return {
    name: `app/layer-${layer}`,
    files: [`src/${layer}/**`],
    rules: { 'no-restricted-imports': ['error', { patterns }] },
  }
}

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'playwright-report/**']),

  ...pluginVue.configs['flat/essential'],
  // 型情報を使うルール(switch-exhaustiveness-check など)のために、型情報つきの推奨設定にする
  vueTsConfigs.recommendedTypeChecked,

  // architecture.md の 5 と 9 を機械的に検査する
  {
    name: 'app/type-safety',
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // as const はこのルールの対象外なので、assertionStyle: never でも書ける
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-expect-error': true, 'ts-nocheck': true, 'ts-check': false },
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },

  // CSS は src/styles/ に集める(architecture.md の 6)
  {
    name: 'app/no-style-block',
    files: ['**/*.vue'],
    rules: {
      'vue/no-restricted-block': [
        'error',
        { element: 'style', message: 'CSS は src/styles/ に書く(architecture.md の 6)' },
      ],
    },
  },

  // 後に書いた設定は no-restricted-imports の設定を丸ごと置き換えるので、
  // src 全体の設定を先に置き、層ごとの設定(相対 import の禁止を含む)で上書きする
  {
    name: 'app/src',
    files: ['src/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [parentRelativeImport] }] },
  },
  ...layers.map(layerConfig),

  {
    ...pluginPlaywright.configs['flat/recommended'],
    files: ['tests/e2e/**/*.spec.ts'],
  },

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/*.test.ts', 'tests/lint/**/*.test.ts'],
  },

  skipFormatting,
)
