// HTML in Canvas(https://github.com/WICG/html-in-canvas)。TypeScript の DOM の型定義にまだないので、使うものだけ書く。
// 古い Chrome やほかのブラウザにはないので、省略可能にする
interface CanvasRenderingContext2D {
  drawElementImage?(element: Element, x: number, y: number, width: number, height: number): void
}
