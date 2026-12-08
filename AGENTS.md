# Master of Epic キー設定管理ツール

MMO RPG「Master of Epic」の多数のキャラクターのキー設定を、スプレッドシートのような画面で一括管理するブラウザツール。
サーバーを持たない静的 Web アプリで、ゲームの userdata フォルダを File System Access API で直接読み書きする。

## 必読(作業前に必ず読む)

- docs/spec.md — 何を作るか。用語集と受け入れ条件
- docs/architecture.md — どう作るか。設計ルールと禁止パターン
- docs/decisions.md — なぜそう決めたか

この3つと矛盾する実装をしたくなったら、実装する前に止まって理由を報告すること。

## コマンド

package.json と食い違ったら package.json に合わせてこの節を更新する。

- 開発サーバー: `npm run dev`
- 自動修正: `npm run lint:fix`、整形: `npm run format`
- 検証(全部): `npm run lint && npm run format:check && npm run type-check && npm run test:unit -- --run && npm run test:e2e`
  - `lint` と `format:check` は検査だけでファイルを書き換えない
- 初回だけ: Playwright のブラウザを `npx playwright install chromium` で入れる。WSL で依存ライブラリが足りないと言われたら `sudo env "PATH=$PATH" npx playwright install-deps chromium`(作業者が実行する。nvm の npx は sudo の PATH に入っていないため、PATH を引き継ぐ)

## 作業の進め方

1. 新しい機能は、まず計画だけ出して承認を待つ。計画には「変更するファイル」「増える状態」「増える型」を書く
2. domain/ と formats/ は、受け入れ条件に対応するテストを先に書く
3. 検証を全部通すまで完了と報告しない。テストを消す・緩める・skip することで通すのは禁止
4. 1つの変更ごとに1コミット。コミットメッセージは日本語でよい
5. 回避策・場当たり的な対処で押し通さない。設計で解決できないと感じたら止まって報告する
6. 設計上の判断をしたら docs/decisions.md に追記する。仕様の不明点は推測で埋めず、docs/spec.md の「未確定事項」に追記して質問する
7. 完了報告では「なぜこの設計にしたか」「検討して捨てた案」を短く説明する(作業者はそれを読んで学ぶ)

## コード品質(詳細は docs/architecture.md)

- 1つの知識は1か所にだけ書く。型・定数表・変換規則を複製しない
- 状態は最小限。計算できる値は保存しない。boolean フラグを組み合わせず判別共用体にする
- 抽象化は IO の境界にだけ置く。実装が1つしかないインターフェース、汎用 utils、Manager クラスは作らない
- 「とりあえず動く」コードは書かない。型を `any` や `as` でねじ伏せない

## 触ってはいけないもの

- `src/styles/theme/` 以下(作業者が見た目を仕上げる場所。AI が書く CSS の範囲は architecture.md の 6 を参照)
- `fixtures/` 以下の既存ファイルの中身(ファイルの追加はよい)
- 依存パッケージの追加は、理由と代替案を示して事前に確認する

## 言語

- 識別子は英語。コメント、ドキュメント、テスト名は日本語
- コメントには「何をしているか」ではなく「なぜそうするか」を書く
