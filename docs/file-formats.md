# ファイル形式

M0 の調査結果。調べたのは `fixtures/userdata/` の14キャラと、作業者の手元にある全キャラ(30キャラ+引退キャラ置き場の中身)。

## keyconfig.ini(キー設定)

### 文字コードと改行

- ASCII だけ。BOM なし。日本語は出てこない
- 改行は CRLF。最後の行の後ろにも CRLF がある
- 空行、コメント、行頭や `=` の前後の空白はない

調べた全ファイル(45個)が、例外なく次の形だった。

```
[GameKeyMap]
機能ID=キー1|キー2|キー3
機能ID=キー1|キー2|キー3
...
```

- 1行目はセクション名 `[GameKeyMap]` だけ。セクションはこの1つ
- 2行目から、1行に1つの機能。機能IDは小文字の英数字と `_`
- 値は `|` で区切った3つのキー。空きは `NONE`。3つとも必ず書かれる
- 空きの位置は自由。`NONE|RIGHT|NONE` のように、左が空いて2つ目だけ埋まっていることがある
- 同じキーを2つの枠に入れられる(例: `targetaction=DOWN|DOWN|NONE`)
- キー名に `=` が出てくることがある(`macropage4==|SCROLL|NUMLOCK`)。機能IDには `=` がないので、行は**最初の** `=` で機能IDと値に分ける
- キー名に `|` は出てこないと考えられる。Shift で出す記号は元のキーの記号で書かれる(`SHIFT+,`)ので、英語キーボードの `|` は `SHIFT+\` になるはず(未確認)

### 行の順番

ファイル上の行の順番は、ゲーム内のキー設定画面の表示順と**違う**。たとえばファイルは `usertargetcancel`(ターゲットの解除)から始まるが、画面は「前進」から始まる。表示順は後述の対応表を使う。

新しい形式のファイルは、どのキャラでも行の順番が同じだった(31キャラすべてで機能IDの並びが一致)。

### 古い形式

2009年のファイル(`EMERALD_Z.eephyr_`、手元では引退キャラ置き場にある)は、機能IDの集合も順番も今と違う。

- 今はあって古い形式にないもの: `actionscut2_1`〜`10`、`scpage2_1`〜`10`、`sc2_page_up`、`sc2_page_down`、`tgl_macro2`(ショートカット2 が後から増えた)、`targetnearnopetpcnext`、`targetnearnopetnpcprev`、`music1`〜`4`
- 古い形式にだけあるもの: `chatchannel_say`、`chatchannel_ts`、`chatchannel_party`、`openchat_ts`、`openchat_ts_reply_tell`、`openchat_ts_reply_ts`、`openchat_ooc`、`openchat_ich`
- 共通の機能IDも、後半(`tgl_command` 以降)の並びが違う

ゲームが古いファイルをどう書き直すかを、作業者が確かめた(2026-12-09。Zeephyr のファイルを今のキャラにコピーしてログインし、ログアウトした。結果は `local/old-format-test/keyconfig.ini`):

- 元の行は1バイトも変わらない。古い形式にだけある行(`chatchannel_say` など)も消えず、並び順もそのまま
- 足りない機能の行が、ファイルの末尾に足される。値は既定値(`music1`〜`4` は `UP` `DOWN` `LEFT` `RIGHT`、それ以外は `NONE`)
- 足される順は `actionscut2_1`〜`10`、`scpage2_1`〜`10`、`targetnearnopetpcnext`、`targetnearnopetnpcprev`、`music1`〜`4`、`tgl_macro2`、`sc2_page_up`、`sc2_page_down`

### 既定値

公式サイトに、操作モードごとの既定のキー配置がある。キー配置の多くは画像で、全部の機能が載っているわけではない: [マウスモード](https://moepic.com/plg/key_m.php)、[FPSモード](https://moepic.com/plg/key_f.php)、[RPGモード](https://moepic.com/plg/key_r.php)

ゲーム内のキー設定画面の上部に「全デフォルト設定」ボタンがあり、その左の2つの選択欄で、当てる既定値の種類(「FPSモード」など)と、当てる枠の列(「左の列」など)を選べる。選んだ列だけが書き換わり、他の列はそのまま残る。各行の「DEF」ボタンは、その行だけを既定値に戻す。

作業者が「FPSモード」の既定値を「左の列」にだけ当てたファイル(`local/key-survey/keyconfig-us.ini`)から読み取った、1つ目の枠の既定値を下に挙げる。

- 表にない機能の既定値は `NONE`
- ただし `macropage1`〜`10`、`scpage1`〜`10`、`scpage2_1`、`scpage2_2` は、既定値を当てた後でキーの調査に使ったので分からない
- 2つ目と3つ目の枠の既定値、「FPSモード」以外の種類の既定値は調べていない

| 機能ID                 | 表示名                                  | 既定値             |
| ---------------------- | --------------------------------------- | ------------------ |
| `moveforward`          | 前進                                    | `w`                |
| `moveback`             | 後退                                    | `s`                |
| `turnleft`             | 左旋回                                  | `a`                |
| `turnright`            | 右旋回                                  | `d`                |
| `moveleft`             | 左平行移動                              | `LEFT`             |
| `moveright`            | 右平行移動                              | `RIGHT`            |
| `faceup`               | 上を向く                                | `PGUP`             |
| `facedown`             | 下を向く                                | `PGDN`             |
| `jump`                 | ジャンプ                                | `SPACE`            |
| `sitdown`              | 座る/立つ                               | `x`                |
| `walkmode`             | 歩く/走る                               | `SHIFT+z`          |
| `return_def_picth`     | 視線を水平に戻す                        | `HOME`             |
| `autobattle`           | 自動戦闘                                | `q`                |
| `automove`             | 自動前進                                | `SHIFT+w`          |
| `trade`                | トレード開始                            | `b`                |
| `targettoggle`         | ターゲットトグル                        | `TAB`              |
| `targetlt`             | 直前のターゲットに切り替える            | `SHIFT+TAB`        |
| `targetlst`            | 二つ前のターゲットに切り替える          | `CTRL+TAB`         |
| `target_myplayer`      | ターゲットプレイヤー                    | `CTRL+F1`          |
| `targetgroup1`         | ターゲットパーティメンバー 1            | `CTRL+F2`          |
| `targetgroup2`         | ターゲットパーティメンバー 2            | `CTRL+F3`          |
| `targetgroup3`         | ターゲットパーティメンバー 3            | `CTRL+F4`          |
| `targetgroup4`         | ターゲットパーティメンバー 4            | `CTRL+F5`          |
| `targetaction`         | ターゲットにアクション                  | `u`                |
| `targetnearchara`      | 近いキャラクターをターゲット            | `e`                |
| `targetnearpcnext`     | 近い順にPCをターゲット                  | `SHIFT+p`          |
| `targetnearpcprev`     | 遠い順にPCをターゲット                  | `ALT+p`            |
| `targetnearnpcnext`    | 近い順にNPCをターゲット                 | `SHIFT+n`          |
| `targetnearnpcprev`    | 遠い順にNPCをターゲット                 | `ALT+n`            |
| `targetnearcps`        | 近い死体をターゲット                    | `f`                |
| `targetnearcpsnext`    | 近い順に死体をターゲット                | `SHIFT+c`          |
| `targetnearcpsprev`    | 遠い順に死体をターゲット                | `ALT+c`            |
| `consider`             | Consider                                | `c`                |
| `hail`                 | 挨拶                                    | `h`                |
| `locktarget`           | ロックターゲットモード                  | `l`                |
| `dispnamebb`           | トグル 名前ビルボード表示               | `SHIFT+F11`        |
| `refreshshowfadetimer` | 一定時間表示フェードタイマーのリセット  | `CTRL+F11`         |
| `textcomplement`       | テキスト入力補完                        | `SHIFT+CTRL+SPACE` |
| `windowmovelock`       | ウィンドウ移動・リサイズをロック        | `CTRL+ALT+SPACE`   |
| `tgl_menu`             | トグル メインメニュー                   | `F1`               |
| `tgl_status`           | トグル ステータスウィンドウ             | `F2`               |
| `tgl_item`             | トグル アイテムウィンドウ               | `F3`               |
| `tgl_technic`          | トグル テクニックウィンドウ             | `F5`               |
| `tgl_skill`            | トグル スキルウィンドウ                 | `F4`               |
| `tgl_questlog`         | トグル クエストインフォウィンドウ       | `F7`               |
| `tgl_system`           | トグル システムウィンドウ               | `F8`               |
| `allwindowhide`        | トグル 全ウィンドウ表示/非表示          | `F11`              |
| `tgl_command`          | トグル コマンドウィンドウ               | `F6`               |
| `tgl_map`              | トグル マップウィンドウ                 | `m`                |
| `openchat_slash`       | チャットオープン /                      | `/`                |
| `openchat_party`       | チャットオープン party                  | `p`                |
| `openchat_reply`       | チャットオープン tell replyname         | `r`                |
| `openchat_tgt_tell`    | チャットオープン target tell            | `t`                |
| `mainbar_pos`          | メインバーの表示位置変更                | `SHIFT+LWIN`       |
| `player_window`        | トグル プレイヤーステータスウィンドウ   | `RWIN`             |
| `menu_page_up`         | メニューページアップ                    | `NPADDEC`          |
| `menu_page_down`       | メニューページダウン                    | `NPAD0`            |
| `sc_page_up`           | ショートカットページ1 アップ            | `ALT+NPADDEC`      |
| `sc_page_down`         | ショートカットページ1 ダウン            | `ALT+NPAD0`        |
| `send_trashcan`        | ごみ箱へ送る                            | `DEL`              |
| `camera_viewchange1`   | カメラ 変更 1                           | `F9`               |
| `camera_viewchange2`   | カメラ 変更 2                           | `SHIFT+F10`        |
| `camera_viewchange3`   | カメラ 切り替え(1⇔2)                    | `F10`              |
| `camera_moveforward`   | カメラ 前進                             | `NPAD9`            |
| `camera_moveback`      | カメラ 後退                             | `NPAD3`            |
| `camera_turnleft`      | カメラ 左旋回                           | `NPAD6`            |
| `camera_turnright`     | カメラ 右旋回                           | `NPAD4`            |
| `camera_pitchup`       | カメラ PITCH UP                         | `NPAD2`            |
| `camera_pitchdown`     | カメラ PITCH DOWN                       | `NPAD8`            |
| `camera_reset`         | カメラリセット/平行移動                 | `NPAD5`            |
| `usertargetcancel`     | ターゲットの解除                        | `MSBTNM`           |
| `screenshot`           | スクリーンショット                      | `NPADSUB`          |
| `actionscut1`          | ショートカット1 1                       | `ALT+1`            |
| `actionscut2`          | ショートカット1 2                       | `ALT+2`            |
| `actionscut3`          | ショートカット1 3                       | `ALT+3`            |
| `actionscut4`          | ショートカット1 4                       | `ALT+4`            |
| `actionscut5`          | ショートカット1 5                       | `ALT+5`            |
| `actionscut6`          | ショートカット1 6                       | `ALT+6`            |
| `actionscut7`          | ショートカット1 7                       | `ALT+7`            |
| `actionscut8`          | ショートカット1 8                       | `ALT+8`            |
| `actionscut9`          | ショートカット1 9                       | `ALT+9`            |
| `actionscut10`         | ショートカット1 10                      | `ALT+0`            |
| `macroscut1`           | メニューボタン 1                        | `1`                |
| `macroscut2`           | メニューボタン 2                        | `2`                |
| `macroscut3`           | メニューボタン 3                        | `3`                |
| `macroscut4`           | メニューボタン 4                        | `4`                |
| `macroscut5`           | メニューボタン 5                        | `5`                |
| `macroscut6`           | メニューボタン 6                        | `6`                |
| `macroscut7`           | メニューボタン 7                        | `7`                |
| `macroscut8`           | メニューボタン 8                        | `8`                |
| `macroscut9`           | メニューボタン 9                        | `9`                |
| `macroscut10`          | メニューボタン 10                       | `0`                |
| `music1`               | リズムゲームキー デフォルトスキン:青(↑) | `UP`               |
| `music2`               | リズムゲームキー デフォルトスキン:黄(↓) | `DOWN`             |
| `music3`               | リズムゲームキー デフォルトスキン:緑(←) | `LEFT`             |
| `music4`               | リズムゲームキー デフォルトスキン:桃(→) | `RIGHT`            |

### 機能ID・表示名・表示順の対応表

表は `src/domain/actions.ts` の `ACTIONS` にある(表示順に並んでいる)。ゲーム内のキー設定画面(Llewellyn と とりこぼし のスクリーンショット)から作った。画面の項目は、見出しのない1列の並び。

対応の根拠:

- 次の59件は、スクリーンショットに写ったキーとファイルの値が一致し、そのキャラの中で同じ値の機能が他にないので、取り違えようがない: `moveforward`、`moveback`、`turnleft`、`turnright`、`jump`、`sitdown`、`walkmode`、`automove`、`usecenterscreen`、`targetnearpcnext`、`targetnearnpcnext`、`targetnearnopetpcnext`、`consider`、`hail`、`refreshshowfadetimer`、`textcomplement`、`windowmovelock`、`tgl_map`、`openchat_slash`、`openchat_party`、`openchat_tgt_tell`、`openchat_ish`、`camera_moveforward`、`camera_moveback`、`usertargetcancel`、`screenshot`、`actionscut1`、`actionscut2`、`actionscut3`、`actionscut4`、`actionscut5`、`actionscut6`、`actionscut7`、`actionscut8`、`actionscut9`、`actionscut10`、`actionscut2_1`、`actionscut2_2`、`actionscut2_3`、`actionscut2_4`、`actionscut2_5`、`actionscut2_6`、`macroscut1`、`macroscut2`、`macroscut3`、`macroscut4`、`macroscut5`、`macroscut6`、`macroscut7`、`macroscut8`、`macroscut9`、`macroscut10`、`scpage1`、`scpage2`、`scpage3`、`music1`、`music2`、`music3`、`music4`
- 残りの125件は、未設定だったか、同じ値の機能が他にもあって値では区別できないため、機能IDの英語と表示名の意味から対応させた。位置が近い2つを取り違えている可能性が残る(例: `camera_viewchange3` と `camera_reset` はどちらも `v`)

ショートカットとファイル上の名前の関係(表から読み取れること):

| ゲーム内                   | スロットのキー        | ページを切り替えるキー | ページ送り                       |
| -------------------------- | --------------------- | ---------------------- | -------------------------------- |
| Menu(メニューボタン)       | `macroscut1`〜`10`    | `macropage1`〜`10`     | `menu_page_up`、`menu_page_down` |
| Shortcut1(ショートカット1) | `actionscut1`〜`10`   | `scpage1`〜`10`        | `sc_page_up`、`sc_page_down`     |
| Shortcut2(ショートカット2) | `actionscut2_1`〜`10` | `scpage2_1`〜`10`      | `sc2_page_up`、`sc2_page_down`   |

- スロットのキーはページごとではなく、スロットごとに1つ。ページを切り替えても、同じスロットには同じキーが効く
- スロット番号は 1〜10。画面の表示も `1`〜`10` のまま(ゲーム内のショートカットの枠には 1〜9, 0 と表示される)

## キー名

ファイルに書かれたキー名の表記。ゲーム内のキー設定画面にも同じ表記で表示される(`CTRL+a`、`SHIFT+NPADMUL` なども、そのまま)。例外は `\` で、画面では `¥` と表示される(日本語のフォントで `\` が `¥` の形になるためと思われる)。英語キーボードの `\` を押しても、画面には `¥` と出る(作業者が確認)。

表記の多くは DirectInput のキーの定数名(`DIK_SYSRQ`、`DIK_APPS`、`DIK_CONVERT`、`DIK_YEN`、`DIK_COLON`、`DIK_PREVTRACK` など)と一致する。ゲームは DirectInput でキーを読んでいて、定数名を元に表記を決めていると思われる。ただし `NPAD`(定数は `NUMPAD`)、`PGUP`(`PRIOR`)、`BS`(`BACK`)のように略しているものがあるので、表記は定数名から推測せず、実際に確かめる。

### 確かめた表記

手元の全ファイルに出てきたものと、作業者がゲーム内で割り当てて確かめたもの(2026-12-08。結果のファイルとスクリーンショットは `local/key-survey/`。`keyconfig-us.ini` は英語キーボードと英語配列、`keyconfig-106.ini` は日本語キーボードと日本語配列、`keyconfig-us-on-106.ini` は英語キーボードと日本語配列)。英語キーボードは Windows の英語配列、日本語キーボードは Windows の日本語配列(106/109キー)で確かめた。

| 種類                                                                 | ファイル上の表記                                                                                                                                                             |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 英字                                                                 | `a`〜`z`(小文字)                                                                                                                                                             |
| 数字                                                                 | `0`〜`9`                                                                                                                                                                     |
| 記号                                                                 | `,` `.` `/` `-` `=` `;` `'` `` ` `` `[` `]` `\`                                                                                                                              |
| ファンクションキー                                                   | `F1`〜`F15`                                                                                                                                                                  |
| テンキー                                                             | `NPAD0`〜`NPAD9` `NPADDIV` `NPADMUL` `NPADSUB` `NPADADD` `NPADDEC`                                                                                                           |
| 矢印                                                                 | `UP` `DOWN` `LEFT` `RIGHT`                                                                                                                                                   |
| 編集・移動                                                           | `INS` `DEL` `BS` `HOME` `END` `PGUP` `PGDN`                                                                                                                                  |
| その他のキー                                                         | `SPACE` `TAB` `ENTER` `CAPSLOCK` `SCROLL` `NUMLOCK` `PAUSE` `SYSRQ` `APPS` `LWIN` `RWIN`                                                                                     |
| 日本語キーボードのキー(日本語配列)                                   | `KANJI`(半角/全角) `CAPSLOCK`(英数) `KANA`(カタカナひらがな) `NOCONVERT`(無変換) `CONVERT`(変換) `YEN`(¥) `AT`(@) `PREVTRACK`(^) `COLON`(:) `\`(ろ。画面では ¥ と表示される) |
| 日本語キーボードの記号で、英語キーボードと同じ表記のもの(日本語配列) | `-` `[` `]` `;` `,` `.` `/`                                                                                                                                                  |
| 英語配列のときに、キーボードの設定で出した日本語キーボードのキー     | `YEN`(¥) `ABNTC1`(ろ) `OEM102`(ISO 配列の左 Shift の隣) `NOCONVERT`(無変換) `CONVERT`(変換) `KANA`(かな)                                                                     |
| マウス                                                               | `MSBTNM`(中ボタン) `MSBTNS1`(戻る) `MSBTNS2`(進む)                                                                                                                           |
| 名前のないキー                                                       | `x` と2桁の16進数。英字は大文字(`x67` `x6A` `x76` `x80`)                                                                                                                     |
| 修飾キーとの組み合わせ                                               | `SHIFT+a` `CTRL+a` `ALT+a` `CTRL+ALT+a` `SHIFT+CTRL+a` `SHIFT+CTRL+ALT+a` `SHIFT+,` `SHIFT+UP` `CTRL+TAB` `ALT+F5` `SHIFT+MSBTNM` `CTRL+MSBTNS1` など                        |
| 空き                                                                 | `NONE`                                                                                                                                                                       |

規則として分かったこと:

- 英字は小文字で書かれる。Shift を押しても `SHIFT+a` のように小文字のまま
- 記号は、Shift を押しても別の記号にならず、`SHIFT+,` のように元のキーの記号で書かれる
- 修飾キーは、押した順に関係なく `SHIFT+CTRL+ALT` の順に並ぶ
- 左右の Shift、Ctrl、Alt は区別されない(右 Shift+a も `SHIFT+a`)。Win キーは `LWIN` と `RWIN` で区別される
- テンキーの Enter は、普通の Enter と同じ `ENTER` になる
- NumLock をオフにしても、テンキーは `NPAD7` や `NPADDEC` のまま(`HOME` や `DEL` にならない)
- 表記に名前がないキーは `x` と2桁の16進数で書かれる。`F16` は `x67`、`F19` は `x6A`、`F24` は `x76` で、キーボードのスキャンコードと一致する。16進数の英字は大文字(F19 で確かめた。2026-12-09)。F17、F18、F20〜F23 は確かめていないが、スキャンコードの番号どおり `x68` `x69` `x6B`〜`x6E` とみなす
- `\` は、英語キーボードの `\` のキーでも、Non-US # のキー(NuPhy のキーボードの設定で出した)でも同じ `\` になる
- `PREVTRACK` は、日本語キーボードの `^` キー。DirectInput では `^`(`DIK_CIRCUMFLEX`)と前の曲(`DIK_PREVTRACK`)が同じ番号 0x90 なので、ゲームが前の曲の名前を付けていると思われる。メディアキーとは関係ない
- **表記は、キーボードではなく Windows の配列の設定で決まる。** 同じ位置のキーなら、英語キーボードでも日本語キーボードでも、配列の設定が同じなら同じ表記になる。英語キーボードを日本語配列で使うと、日本語キーボードで同じ位置にあるキーの表記になる:

  | 位置(英語キーボードの刻印)   | 英語配列 | 日本語配列                              |
  | ---------------------------- | -------- | --------------------------------------- |
  | `` ` ``                      | `` ` ``  | `KANJI`(半角/全角)                      |
  | `=`                          | `=`      | `PREVTRACK`(^)                          |
  | `[`                          | `[`      | `AT`(@)                                 |
  | `]`                          | `]`      | `[`                                     |
  | `\`                          | `\`      | `]`                                     |
  | `'`                          | `'`      | `COLON`(:)                              |
  | 日本語キーボードの「ろ」     | `ABNTC1` | `\`                                     |
  | `-` `;` `,` `.` `/` CapsLock | 同じ     | 同じ(CapsLock は日本語キーボードの英数) |

### パッド

ゲームはパッド(ジョイスティック)にも対応している。作業者はパッドを持っていないので、名前はゲーム内でパッドを割り当てる動画と、キーボード(Keychron のテンキー)を QMK のジョイスティック機能でパッドにした実験で調べた(2026-12-13。結果は `local/key-survey/pad.ini` と `pad.png`)。全部は分かっていない。

| 種類         | ファイル上の表記                                    | 調べ方                                                           |
| ------------ | --------------------------------------------------- | ---------------------------------------------------------------- |
| ボタン       | `JS1_BTN1`〜`JS1_BTN16`                             | 実験。動画では △○×□ が `BTN1`〜`BTN4`、START・L1・R1 が2桁の番号 |
| 左スティック | `JS1_UP` `JS1_DOWN` `JS1_LEFT` `JS1_RIGHT`          | 実験(X 軸と Y 軸)と動画                                          |
| 右スティック | `JS1_LEFT2` `JS1_RIGHT2`、動画では `JS1_UP2` なども | 実験(Rz 軸)と動画                                                |
| 十字キー     | `JS1_UP1` `JS1_DOWN1` `JS1_LEFT1` `JS1_RIGHT1`      | 動画だけ。画質が悪く、`3` にも見える                             |

分かったこと(実験):

- `JS1` はパッドの1台目と思われる。2台目が `JS2` になるかは確かめていない
- ボタンは17番から先が反応しなかった。ゲームの上限が16らしい
- Z、Rx、Ry 軸は反応しなかった
- テンキーのハット(十字キー)は十字キーとして読まれず、4ビットの値が `BTN1`〜`BTN4` として読まれた。テンキーのボタン1は `BTN9` になった。テンキーの送り方の先頭の1バイト(ハットと空き)を、ゲームが `BTN1`〜`BTN8` として数えていると思われる。本物のパッドとは名前の付き方が違うので、ハードのどの入力がどの名前になるかは、実験からは決めない

このツールでは、パッドのキーを押して記録できない。ファイルにあるものは表示し、そのまま書き出す。名前の全部が分からないので、`JS<数字>_BTN<数字>` と `JS<数字>_UP|DOWN|LEFT|RIGHT`(後ろに `1`〜`3` が付くことがある)の形のものをゲームに書ける表記とみなす(D-038)。

### 割り当てられないもの

作業者が確かめた。

- マウスのホイールを左右に倒す操作(マウスの専用ソフトで別のキーに変えない限り、反応しない)
- Logicool の専用ソフト(G HUB)でマウスのボタンに割り当てたメディアキー。どれも反応しない
- キーボード(NuPhy、Keychron)の設定で出したメディアキーは、次の曲・再生/一時停止・停止・音量など、どれも同じ `x80` になる。キーごとに区別できない
- 英語キーボードの設定で、NuPhy のキーボードの設定で出した漢字キー(IME のオンとオフ)

`PREVTRACK` は、日本語キーボードの `^` キーだった(上を参照)。作業者が記憶していた `NEXTTRACK` は、記憶違いだったらしい。

### ブラウザの入力からの変換

ブラウザで押されたキー(`KeyboardEvent.code` とマウスのボタン番号)からファイルの表記への対応表は `src/domain/keyboard.ts` にある。考え方は D-018。

まだ確かめていないもの:

- 日本語配列での、ISO 配列の左 Shift の隣のキー(`IntlBackslash`)の表記。分かるまで、日本語配列ではこのキーを記録しない

## user.dat(マクロなど)

バイナリ。fixtures の Llewellyn の user.dat を、同じ時点でゲームの `/savemacro` が書き出した `macro_20261209.ini` と突き合わせて確かめた(2026-12-09)。

### 全体

- 大きさは、新しい形式では全キャラ 180,804 バイト。2009年のファイルは 180,876 バイト。中身の量によらず大きさが変わらない(文字列は固定長の枠に入る)
- 先頭20バイトは見出し。先頭4バイトは `PLDT`
- 数値はリトルエンディアン。文字列は Shift_JIS で、終端以降は `00` で埋まっている
- 見出しの後ろは、項目が隙間なく並ぶ。次の規則で、ファイルの最後のバイトまで読み切れる(未知の項目はない)

### 項目

項目は「2バイトの項目番号」「型の2バイト」で始まり、型によって後ろが決まる。

| 型 | 後ろに続くもの | 項目の長さ |
|---|---|---|
| `02 01` | 4バイトの数(入れ子の深さ)。入れ子の始まり | 8 |
| `02 02` | 4バイトの数(深さ + 1)。同じ項目番号の始まりと対になる、入れ子の終わり | 8 |
| `03 03` | 4バイトの通し番号 + 4バイトの数値 | 12 |
| `03 05` | 4バイトの通し番号 + 4バイトの数値 | 12 |
| `XX 0a` | 4バイトの通し番号 + 4バイトの文字列の長さ + 文字列の枠 | 12 + 枠 |
| `02 00` | 最後の項目(項目番号 `FF FF`) | 8 |

文字列の枠の大きさは、型の1バイト目を `n` として `(n − 3) × 4` バイト(`0b` → 32、`13` → 64、`31` → 184、`43` → 256)。

### 入れ子

始まりと終わりの項目で、項目が次のように入れ子になる(項目番号で示す。14キャラすべて同じ)。

```
2 { 1(識別子)
    6 { 0(マクロの数 = 100)
        1 { 2〜12(マクロ1個) } × 100
    }
    8 { 1 { 2, 3 } × 62 }      マクロの後ろ(未確認)
    9 { 0(文字列) }
}
FFFF(最後)
```

ツールは位置や個数を決め打ちにせず、この入れ子をたどってマクロを取り出す(D-032)。

### マクロ(メニューボタン)

- マクロはちょうど100個で、通し番号 0〜99。ゲームの「メニューボタン」の10ページ × 10スロットにあたる。通し番号は `(ページ − 1) × 10 + (スロット − 1)`。`/savemacro` の ini では `[slotSS of pagePP]` の節になる
- keyconfig.ini の機能では、`macroscut1`〜`10`(メニューボタン 1〜10)でスロットを押し、`macropage1`〜`10`(メニューボタンページ 1〜10)でページを切り替える
- 1つのマクロは、次の項目からなる。ini の項目名と、100個すべての値が一致した

| 項目番号 | 型 | 中身 | ini の項目 |
|---|---|---|---|
| 2 | `0b 0a`(32バイト) | 名前 | `title` |
| 3 | `03 03` | 色 | `color` |
| 4〜9 | `43 0a`(256バイト) | 本文の1〜6行目 | `command1`〜`command6` |
| 10 | `13 0a`(64バイト) | シンクテク | `synctech` |
| 11 | `03 05` | アイコンの番号 | `icon` |
| 12 | `03 05` | 完了の通知 | `endnotify` |

### マクロの後ろ(未確認)

- 62件の組(通し番号 0〜61)が並ぶ。組は、項目2の数値(0〜60 の番号が重ならずに並ぶ)と、項目3の数値(0、1、2 のどれか)。マクロの番号とは対応しない。メインメニューの項目の並びと表示の状態ではないかと思うが、確かめていない
- その後ろに、184バイトの枠の文字列が1つある。Llewellyn ではコメントのような文
- ショートカット1、ショートカット2 に置いたものは、user.dat には見当たらない

M2 で書き出すのは keyconfig.ini だけなので、user.dat は M1〜M4 では読まない。M5 で、エミュレーターに出すマクロを読む。読むだけで、書き出さない。
