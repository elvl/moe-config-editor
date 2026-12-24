export type ClipboardImageResult = { ok: true } | { ok: false; message: string }

// PNG の画像をクリップボードに入れる。画像ができるのを待ってから書き込むと、
// クリックから時間がたってブラウザに断られることがあるので、できる前の Promise のまま渡す
export async function writeImageToClipboard(png: Promise<Blob>): Promise<ClipboardImageResult> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}
