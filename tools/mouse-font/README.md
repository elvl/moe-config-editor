# MoE Mouse(マウスのボタンのアイコンフォント)

キーのエイリアス(spec の M6)で、マウスのボタンを絵で表示するためのフォント。

- `../../src/assets/fonts/moe-mouse.woff2` — アプリが読むフォント(2KB)。`npm run build` がここに直接書く
- `preview.html` — ブラウザで開くと見本が出る
- `glyphs.mjs` — 形の原図(線で描いた SVG)。形を直すときはここを書き換える。文字の順番を変えたら、`src/domain/key-alias.ts` の `MOUSE_ICONS` も同じ順にする
- 作り直し: このフォルダで `npm ci && npm run build`
  - `npm run sheet` で原図だけを sheet.png に、`npm run shot` でフォントの見本を out/preview.png に描く(shot はリポジトリ直下の Playwright を使う)
  - 作成日時を固定しているので、原図が同じなら同じファイルができる

## 文字コード(私用領域)

| 文字   | 名前              | 意味               |
| ------ | ----------------- | ------------------ |
| U+E000 | mouse-left        | 左クリック         |
| U+E001 | mouse-right       | 右クリック         |
| U+E002 | mouse-wheel       | ホイールクリック   |
| U+E003 | mouse-wheel-below | ホイール下のボタン |
| U+E004 | wheel-up          | ホイール上回転     |
| U+E005 | wheel-down        | ホイール下回転     |
| U+E006 | tilt-right        | ホイール右チルト   |
| U+E007 | tilt-left         | ホイール左チルト   |
| U+E008 | side-front        | サイドボタン前     |
| U+E009 | side-upper-front  | サイドボタン上前   |
| U+E00A | side-upper-back   | サイドボタン上後   |
| U+E00B | side-lower-back   | サイドボタン下後   |
| U+E00C | side-lower-front  | サイドボタン下前   |

## 側面のボタンの向き

側面の図は、前が上、底面が左。ロジクールの設定ツールにならい、ボタンの「上・下」は底面を下とした呼び名なので、図では上=右、下=左になる。

```
  0      0 前(親指ボタン)
 1 2     1 下前  2 上前
 3 4     3 下後  4 上後
```

## アプリでの使い方

`src/styles/base.css` の `@font-face` で読み込み、アイコンの文字を包む `.mouse-icon` の要素だけにこのフォントを当てる(`src/styles/structure/mouse-icon.css`)。
body のフォントを theme で差し替えても、アイコンは消えない。色は文字色(`color`)に従う。

JS の文字列なら `'\uE00B'`、HTML なら `&#xE00B;`、CSS の content なら `'\E00B'` で出る。

## しくみ

線で描いた原図を resvg で 2 倍の画像にし、potrace で塗りの輪郭に戻して、svgicons2svgfont → svg2ttf → ttf2woff2 でフォントにする。
フォントは線を持てず、塗りの輪郭しか持てないため。potrace の穴は偶奇規則なので、`winding.mjs` で入れ子の深さに合わせて輪郭の向きを揃えている(揃えないと穴がつぶれて塗りつぶしになる)。
