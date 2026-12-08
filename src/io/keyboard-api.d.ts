// Chrome の Keyboard API(https://wicg.github.io/keyboard-map/)。TypeScript の DOM の型定義にまだないので書く。
// Chrome 以外にはないので、keyboard は省略可能にする
interface Keyboard {
  getLayoutMap(): Promise<ReadonlyMap<string, string>>
}

interface Navigator {
  readonly keyboard?: Keyboard
}
