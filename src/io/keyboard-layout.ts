// 今の Windows の配列で、キーの位置(KeyboardEvent.code)ごとに何の文字が入力されるかの対応表。
// ブラウザに Keyboard API がなければ null
export async function readKeyboardLayoutMap(): Promise<ReadonlyMap<string, string> | null> {
  return (await navigator.keyboard?.getLayoutMap()) ?? null
}
