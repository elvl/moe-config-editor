// 作ったファイルを、ブラウザのダウンロードとして保存させる。ツールはディスクに直接書き込まない(D-014)
export function downloadFile(fileName: string, bytes: Uint8Array, type: string) {
  // Blob は SharedArrayBuffer の上の配列を受け取らないので、普通の ArrayBuffer にコピーして渡す
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // クリックした時点でダウンロードは始まっているので、すぐに URL を手放してよい
  URL.revokeObjectURL(url)
}
