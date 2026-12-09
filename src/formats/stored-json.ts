// ブラウザに記憶した文字(saved-workspace、saved-emulator)を JSON として読む。
// 壊れた文字は想定内の失敗なので、例外にせず undefined にし、呼び出し側で形の検査に落とす
export function parseStoredJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
