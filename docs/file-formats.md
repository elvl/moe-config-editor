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

ゲームが古いファイルを読んだときに、足りない行を足すのか、知らない行を消すのかは未確認。

### 既定値

ゲーム内のキー設定画面の上部に「全デフォルト設定」ボタンがあり、その左の2つの選択欄で、当てる既定値の種類(「FPSモード」など)と、当てる枠の列(「左の列」など)を選べる。選んだ列だけが書き換わり、他の列はそのまま残る。各行の「DEF」ボタンは、その行だけを既定値に戻す。

作業者が「FPSモード」の既定値を「左の列」にだけ当てたファイル(`local/key-survey/`)から読み取った、1つ目の枠の既定値を下に挙げる。

- 表にない機能の既定値は `NONE`
- ただし `macropage1`〜`10`、`scpage1`〜`10`、`scpage2_1`、`scpage2_2` は、既定値を当てた後でキーの調査に使ったので分からない
- 2つ目と3つ目の枠の既定値、「FPSモード」以外の種類の既定値は調べていない

| 機能ID | 表示名 | 既定値 |
|---|---|---|
| `moveforward` | 前進 | `w` |
| `moveback` | 後退 | `s` |
| `turnleft` | 左旋回 | `a` |
| `turnright` | 右旋回 | `d` |
| `moveleft` | 左平行移動 | `LEFT` |
| `moveright` | 右平行移動 | `RIGHT` |
| `faceup` | 上を向く | `PGUP` |
| `facedown` | 下を向く | `PGDN` |
| `jump` | ジャンプ | `SPACE` |
| `sitdown` | 座る/立つ | `x` |
| `walkmode` | 歩く/走る | `SHIFT+z` |
| `return_def_picth` | 視線を水平に戻す | `HOME` |
| `autobattle` | 自動戦闘 | `q` |
| `automove` | 自動前進 | `SHIFT+w` |
| `trade` | トレード開始 | `b` |
| `targettoggle` | ターゲットトグル | `TAB` |
| `targetlt` | 直前のターゲットに切り替える | `SHIFT+TAB` |
| `targetlst` | 二つ前のターゲットに切り替える | `CTRL+TAB` |
| `target_myplayer` | ターゲットプレイヤー | `CTRL+F1` |
| `targetgroup1` | ターゲットパーティメンバー 1 | `CTRL+F2` |
| `targetgroup2` | ターゲットパーティメンバー 2 | `CTRL+F3` |
| `targetgroup3` | ターゲットパーティメンバー 3 | `CTRL+F4` |
| `targetgroup4` | ターゲットパーティメンバー 4 | `CTRL+F5` |
| `targetaction` | ターゲットにアクション | `u` |
| `targetnearchara` | 近いキャラクターをターゲット | `e` |
| `targetnearpcnext` | 近い順にPCをターゲット | `SHIFT+p` |
| `targetnearpcprev` | 遠い順にPCをターゲット | `ALT+p` |
| `targetnearnpcnext` | 近い順にNPCをターゲット | `SHIFT+n` |
| `targetnearnpcprev` | 遠い順にNPCをターゲット | `ALT+n` |
| `targetnearcps` | 近い死体をターゲット | `f` |
| `targetnearcpsnext` | 近い順に死体をターゲット | `SHIFT+c` |
| `targetnearcpsprev` | 遠い順に死体をターゲット | `ALT+c` |
| `consider` | Consider | `c` |
| `hail` | 挨拶 | `h` |
| `locktarget` | ロックターゲットモード | `l` |
| `dispnamebb` | トグル 名前ビルボード表示 | `SHIFT+F11` |
| `refreshshowfadetimer` | 一定時間表示フェードタイマーのリセット | `CTRL+F11` |
| `textcomplement` | テキスト入力補完 | `SHIFT+CTRL+SPACE` |
| `windowmovelock` | ウィンドウ移動・リサイズをロック | `CTRL+ALT+SPACE` |
| `tgl_menu` | トグル メインメニュー | `F1` |
| `tgl_status` | トグル ステータスウィンドウ | `F2` |
| `tgl_item` | トグル アイテムウィンドウ | `F3` |
| `tgl_technic` | トグル テクニックウィンドウ | `F5` |
| `tgl_skill` | トグル スキルウィンドウ | `F4` |
| `tgl_questlog` | トグル クエストインフォウィンドウ | `F7` |
| `tgl_system` | トグル システムウィンドウ | `F8` |
| `allwindowhide` | トグル 全ウィンドウ表示/非表示 | `F11` |
| `tgl_command` | トグル コマンドウィンドウ | `F6` |
| `tgl_map` | トグル マップウィンドウ | `m` |
| `openchat_slash` | チャットオープン / | `/` |
| `openchat_party` | チャットオープン party | `p` |
| `openchat_reply` | チャットオープン tell replyname | `r` |
| `openchat_tgt_tell` | チャットオープン target tell | `t` |
| `mainbar_pos` | メインバーの表示位置変更 | `SHIFT+LWIN` |
| `player_window` | トグル プレイヤーステータスウィンドウ | `RWIN` |
| `menu_page_up` | メニューページアップ | `NPADDEC` |
| `menu_page_down` | メニューページダウン | `NPAD0` |
| `sc_page_up` | ショートカットページ1 アップ | `ALT+NPADDEC` |
| `sc_page_down` | ショートカットページ1 ダウン | `ALT+NPAD0` |
| `send_trashcan` | ごみ箱へ送る | `DEL` |
| `camera_viewchange1` | カメラ 変更 1 | `F9` |
| `camera_viewchange2` | カメラ 変更 2 | `SHIFT+F10` |
| `camera_viewchange3` | カメラ 切り替え(1⇔2) | `F10` |
| `camera_moveforward` | カメラ 前進 | `NPAD9` |
| `camera_moveback` | カメラ 後退 | `NPAD3` |
| `camera_turnleft` | カメラ 左旋回 | `NPAD6` |
| `camera_turnright` | カメラ 右旋回 | `NPAD4` |
| `camera_pitchup` | カメラ PITCH UP | `NPAD2` |
| `camera_pitchdown` | カメラ PITCH DOWN | `NPAD8` |
| `camera_reset` | カメラリセット/平行移動 | `NPAD5` |
| `usertargetcancel` | ターゲットの解除 | `MSBTNM` |
| `screenshot` | スクリーンショット | `NPADSUB` |
| `actionscut1` | ショートカット1 1 | `ALT+1` |
| `actionscut2` | ショートカット1 2 | `ALT+2` |
| `actionscut3` | ショートカット1 3 | `ALT+3` |
| `actionscut4` | ショートカット1 4 | `ALT+4` |
| `actionscut5` | ショートカット1 5 | `ALT+5` |
| `actionscut6` | ショートカット1 6 | `ALT+6` |
| `actionscut7` | ショートカット1 7 | `ALT+7` |
| `actionscut8` | ショートカット1 8 | `ALT+8` |
| `actionscut9` | ショートカット1 9 | `ALT+9` |
| `actionscut10` | ショートカット1 10 | `ALT+0` |
| `macroscut1` | メニューボタン 1 | `1` |
| `macroscut2` | メニューボタン 2 | `2` |
| `macroscut3` | メニューボタン 3 | `3` |
| `macroscut4` | メニューボタン 4 | `4` |
| `macroscut5` | メニューボタン 5 | `5` |
| `macroscut6` | メニューボタン 6 | `6` |
| `macroscut7` | メニューボタン 7 | `7` |
| `macroscut8` | メニューボタン 8 | `8` |
| `macroscut9` | メニューボタン 9 | `9` |
| `macroscut10` | メニューボタン 10 | `0` |
| `music1` | リズムゲームキー デフォルトスキン:青(↑) | `UP` |
| `music2` | リズムゲームキー デフォルトスキン:黄(↓) | `DOWN` |
| `music3` | リズムゲームキー デフォルトスキン:緑(←) | `LEFT` |
| `music4` | リズムゲームキー デフォルトスキン:桃(→) | `RIGHT` |

### 機能ID・表示名・表示順の対応表

ゲーム内のキー設定画面(Llewellyn と とりこぼし のスクリーンショット)から作った。画面の項目は、見出しのない1列の並び。

「根拠」の列:

- **値**: スクリーンショットに写ったキーと、ファイルの値が一致した。そのキャラの中で同じ値の機能が他にないので、取り違えようがない
- **名前**: 未設定だったか、同じ値の機能が他にもあって値では区別できないため、機能IDの英語と表示名の意味から対応させた。位置が近い2つを取り違えている可能性が残る(例: `camera_viewchange3` と `camera_reset` はどちらも `v`)

M1 でこの表は `domain/` の定数表に移し、この節はそちらを指すだけにする(1つの知識は1か所に書く)。

| 表示順 | 機能ID | ゲーム内の表示名 | ファイル上の順 | 根拠 |
|---:|---|---|---:|---|
| 1 | `moveforward` | 前進 | 13 | 値 |
| 2 | `moveback` | 後退 | 14 | 値 |
| 3 | `turnleft` | 左旋回 | 15 | 値 |
| 4 | `turnright` | 右旋回 | 16 | 値 |
| 5 | `moveleft` | 左平行移動 | 17 | 名前 |
| 6 | `moveright` | 右平行移動 | 18 | 名前 |
| 7 | `faceup` | 上を向く | 22 | 名前 |
| 8 | `facedown` | 下を向く | 23 | 名前 |
| 9 | `jump` | ジャンプ | 19 | 値 |
| 10 | `sitdown` | 座る/立つ | 24 | 値 |
| 11 | `walkmode` | 歩く/走る | 98 | 値 |
| 12 | `return_def_picth` | 視線を水平に戻す | 95 | 名前 |
| 13 | `autobattle` | 自動戦闘 | 96 | 名前 |
| 14 | `automove` | 自動前進 | 97 | 値 |
| 15 | `usecenterscreen` | 画面中央で右クリック | 99 | 値 |
| 16 | `trade` | トレード開始 | 100 | 名前 |
| 17 | `targettoggle` | ターゲットトグル | 101 | 名前 |
| 18 | `targetlt` | 直前のターゲットに切り替える | 102 | 名前 |
| 19 | `targetlst` | 二つ前のターゲットに切り替える | 103 | 名前 |
| 20 | `target_myplayer` | ターゲットプレイヤー | 20 | 名前 |
| 21 | `targetgroup1` | ターゲットパーティメンバー 1 | 104 | 名前 |
| 22 | `targetgroup2` | ターゲットパーティメンバー 2 | 105 | 名前 |
| 23 | `targetgroup3` | ターゲットパーティメンバー 3 | 106 | 名前 |
| 24 | `targetgroup4` | ターゲットパーティメンバー 4 | 107 | 名前 |
| 25 | `targetaction` | ターゲットにアクション | 21 | 名前 |
| 26 | `targetnearchara` | 近いキャラクターをターゲット | 108 | 名前 |
| 27 | `targetnearpcnext` | 近い順にPCをターゲット | 109 | 値 |
| 28 | `targetnearpcprev` | 遠い順にPCをターゲット | 110 | 名前 |
| 29 | `targetnearnpcnext` | 近い順にNPCをターゲット | 111 | 値 |
| 30 | `targetnearnpcprev` | 遠い順にNPCをターゲット | 112 | 名前 |
| 31 | `targetnearnopetpcnext` | 近い順にNPC(ペット以外)をターゲット | 113 | 値 |
| 32 | `targetnearnopetnpcprev` | 遠い順にNPC(ペット以外)をターゲット | 114 | 名前 |
| 33 | `targetnearcps` | 近い死体をターゲット | 115 | 名前 |
| 34 | `targetnearcpsnext` | 近い順に死体をターゲット | 116 | 名前 |
| 35 | `targetnearcpsprev` | 遠い順に死体をターゲット | 117 | 名前 |
| 36 | `consider` | Consider | 118 | 値 |
| 37 | `hail` | 挨拶 | 119 | 値 |
| 38 | `locktarget` | ロックターゲットモード | 120 | 名前 |
| 39 | `dispnamebb` | トグル 名前ビルボード表示 | 121 | 名前 |
| 40 | `refreshshowfadetimer` | 一定時間表示フェードタイマーのリセット | 122 | 値 |
| 41 | `textcomplement` | テキスト入力補完 | 128 | 値 |
| 42 | `windowmovelock` | ウィンドウ移動・リサイズをロック | 127 | 値 |
| 43 | `tgl_msg_system` | トグル システムメッセージウィンドウ | 130 | 名前 |
| 44 | `tgl_msg_1` | トグル メッセージウィンドウ1 | 131 | 名前 |
| 45 | `tgl_msg_2` | トグル メッセージウィンドウ2 | 132 | 名前 |
| 46 | `tgl_msg_3` | トグル メッセージウィンドウ3 | 133 | 名前 |
| 47 | `tgl_msg_4` | トグル メッセージウィンドウ4 | 134 | 名前 |
| 48 | `tgl_msg_5` | トグル メッセージウィンドウ5 | 135 | 名前 |
| 49 | `tgl_msg_6` | トグル メッセージウィンドウ6 | 136 | 名前 |
| 50 | `tgl_msg_7` | トグル メッセージウィンドウ7 | 137 | 名前 |
| 51 | `tgl_msg_8` | トグル メッセージウィンドウ8 | 138 | 名前 |
| 52 | `tgl_menu` | トグル メインメニュー | 139 | 名前 |
| 53 | `tgl_status` | トグル ステータスウィンドウ | 140 | 名前 |
| 54 | `tgl_item` | トグル アイテムウィンドウ | 141 | 名前 |
| 55 | `tgl_spelleffect` | トグル エフェクトウィンドウ | 142 | 名前 |
| 56 | `tgl_technic` | トグル テクニックウィンドウ | 143 | 名前 |
| 57 | `tgl_pet` | トグル ペットウィンドウ | 144 | 名前 |
| 58 | `tgl_skill` | トグル スキルウィンドウ | 145 | 名前 |
| 59 | `tgl_macro` | トグル ショートカットウィンドウ1 | 146 | 名前 |
| 60 | `tgl_macro2` | トグル ショートカットウィンドウ2 | 147 | 名前 |
| 61 | `tgl_zoneinfo` | トグル ゾーン情報ウィンドウ | 148 | 名前 |
| 62 | `tgl_questlog` | トグル クエストインフォウィンドウ | 149 | 名前 |
| 63 | `tgl_system` | トグル システムウィンドウ | 150 | 名前 |
| 64 | `allwindowhide` | トグル 全ウィンドウ表示/非表示 | 129 | 名前 |
| 65 | `tgl_otion` | トグル オプションウィンドウ | 151 | 名前 |
| 66 | `tgl_tgtpalette` | トグル ターゲットパレットウィンドウ | 152 | 名前 |
| 67 | `tgl_trashcan` | トグル ごみ箱 | 153 | 名前 |
| 68 | `tgl_command` | トグル コマンドウィンドウ | 154 | 名前 |
| 69 | `tgl_map` | トグル マップウィンドウ | 155 | 値 |
| 70 | `openchat_slash` | チャットオープン / | 156 | 値 |
| 71 | `openchat_say` | チャットオープン say | 157 | 名前 |
| 72 | `openchat_tell` | チャットオープン tell | 158 | 名前 |
| 73 | `openchat_party` | チャットオープン party | 159 | 値 |
| 74 | `openchat_fssay` | チャットオープン fssay | 160 | 名前 |
| 75 | `openchat_reply` | チャットオープン tell replyname | 161 | 名前 |
| 76 | `openchat_tgt_tell` | チャットオープン target tell | 162 | 値 |
| 77 | `openchat_shout` | チャットオープン shout | 163 | 名前 |
| 78 | `openchat_auction` | チャットオープン auction | 164 | 名前 |
| 79 | `openchat_emote` | チャットオープン emote | 165 | 名前 |
| 80 | `openchat_ish` | チャットオープン ish | 166 | 値 |
| 81 | `openchat_ch1` | チャットオープン ch1 | 167 | 名前 |
| 82 | `openchat_ch2` | チャットオープン ch2 | 168 | 名前 |
| 83 | `openchat_ch3` | チャットオープン ch3 | 169 | 名前 |
| 84 | `openchat_modenext` | チャットオープン 次のモード | 170 | 名前 |
| 85 | `openchat_modeprev` | チャットオープン 前のモード | 171 | 名前 |
| 86 | `openchat_optionnext` | チャットオープン 次のオプション | 172 | 名前 |
| 87 | `openchat_optionprev` | チャットオープン 前のオプション | 173 | 名前 |
| 88 | `mainbar` | メインバーの表示・非表示 | 174 | 名前 |
| 89 | `mainbar_pos` | メインバーの表示位置変更 | 175 | 名前 |
| 90 | `player_window` | トグル プレイヤーステータスウィンドウ | 176 | 名前 |
| 91 | `target_window` | トグル ターゲットステータスウィンドウ | 177 | 名前 |
| 92 | `menu_page_up` | メニューページアップ | 178 | 名前 |
| 93 | `menu_page_down` | メニューページダウン | 179 | 名前 |
| 94 | `sc_page_up` | ショートカットページ1 アップ | 180 | 名前 |
| 95 | `sc_page_down` | ショートカットページ1 ダウン | 181 | 名前 |
| 96 | `sc2_page_up` | ショートカット2 ページアップ | 182 | 名前 |
| 97 | `sc2_page_down` | ショートカット2 ページダウン | 183 | 名前 |
| 98 | `send_trashcan` | ごみ箱へ送る | 184 | 名前 |
| 99 | `camera_viewchange1` | カメラ 変更 1 | 3 | 名前 |
| 100 | `camera_viewchange2` | カメラ 変更 2 | 4 | 名前 |
| 101 | `camera_viewchange3` | カメラ 切り替え(1⇔2) | 5 | 名前 |
| 102 | `camera_moveforward` | カメラ 前進 | 7 | 値 |
| 103 | `camera_moveback` | カメラ 後退 | 6 | 値 |
| 104 | `camera_turnleft` | カメラ 左旋回 | 8 | 名前 |
| 105 | `camera_turnright` | カメラ 右旋回 | 9 | 名前 |
| 106 | `camera_pitchup` | カメラ PITCH UP | 10 | 名前 |
| 107 | `camera_pitchdown` | カメラ PITCH DOWN | 11 | 名前 |
| 108 | `camera_reset` | カメラリセット/平行移動 | 12 | 名前 |
| 109 | `usertargetcancel` | ターゲットの解除 | 1 | 値 |
| 110 | `screenshot` | スクリーンショット | 2 | 値 |
| 111 | `actionscut1` | ショートカット1 1 | 25 | 値 |
| 112 | `actionscut2` | ショートカット1 2 | 26 | 値 |
| 113 | `actionscut3` | ショートカット1 3 | 27 | 値 |
| 114 | `actionscut4` | ショートカット1 4 | 28 | 値 |
| 115 | `actionscut5` | ショートカット1 5 | 29 | 値 |
| 116 | `actionscut6` | ショートカット1 6 | 30 | 値 |
| 117 | `actionscut7` | ショートカット1 7 | 31 | 値 |
| 118 | `actionscut8` | ショートカット1 8 | 32 | 値 |
| 119 | `actionscut9` | ショートカット1 9 | 33 | 値 |
| 120 | `actionscut10` | ショートカット1 10 | 34 | 値 |
| 121 | `actionscut2_1` | ショートカット2 1 | 35 | 値 |
| 122 | `actionscut2_2` | ショートカット2 2 | 36 | 値 |
| 123 | `actionscut2_3` | ショートカット2 3 | 37 | 値 |
| 124 | `actionscut2_4` | ショートカット2 4 | 38 | 値 |
| 125 | `actionscut2_5` | ショートカット2 5 | 39 | 値 |
| 126 | `actionscut2_6` | ショートカット2 6 | 40 | 値 |
| 127 | `actionscut2_7` | ショートカット2 7 | 41 | 名前 |
| 128 | `actionscut2_8` | ショートカット2 8 | 42 | 名前 |
| 129 | `actionscut2_9` | ショートカット2 9 | 43 | 名前 |
| 130 | `actionscut2_10` | ショートカット2 10 | 44 | 名前 |
| 131 | `macroscut1` | メニューボタン 1 | 45 | 値 |
| 132 | `macroscut2` | メニューボタン 2 | 46 | 値 |
| 133 | `macroscut3` | メニューボタン 3 | 47 | 値 |
| 134 | `macroscut4` | メニューボタン 4 | 48 | 値 |
| 135 | `macroscut5` | メニューボタン 5 | 49 | 値 |
| 136 | `macroscut6` | メニューボタン 6 | 50 | 値 |
| 137 | `macroscut7` | メニューボタン 7 | 51 | 値 |
| 138 | `macroscut8` | メニューボタン 8 | 52 | 値 |
| 139 | `macroscut9` | メニューボタン 9 | 53 | 値 |
| 140 | `macroscut10` | メニューボタン 10 | 54 | 値 |
| 141 | `macropage1` | メニューボタンページ 1 | 55 | 名前 |
| 142 | `macropage2` | メニューボタンページ 2 | 56 | 名前 |
| 143 | `macropage3` | メニューボタンページ 3 | 57 | 名前 |
| 144 | `macropage4` | メニューボタンページ 4 | 58 | 名前 |
| 145 | `macropage5` | メニューボタンページ 5 | 59 | 名前 |
| 146 | `macropage6` | メニューボタンページ 6 | 60 | 名前 |
| 147 | `macropage7` | メニューボタンページ 7 | 61 | 名前 |
| 148 | `macropage8` | メニューボタンページ 8 | 62 | 名前 |
| 149 | `macropage9` | メニューボタンページ 9 | 63 | 名前 |
| 150 | `macropage10` | メニューボタンページ 10 | 64 | 名前 |
| 151 | `scpage1` | ショートカット1 ページ 1 | 65 | 値 |
| 152 | `scpage2` | ショートカット1 ページ 2 | 66 | 値 |
| 153 | `scpage3` | ショートカット1 ページ 3 | 67 | 値 |
| 154 | `scpage4` | ショートカット1 ページ 4 | 68 | 名前 |
| 155 | `scpage5` | ショートカット1 ページ 5 | 69 | 名前 |
| 156 | `scpage6` | ショートカット1 ページ 6 | 70 | 名前 |
| 157 | `scpage7` | ショートカット1 ページ 7 | 71 | 名前 |
| 158 | `scpage8` | ショートカット1 ページ 8 | 72 | 名前 |
| 159 | `scpage9` | ショートカット1 ページ 9 | 73 | 名前 |
| 160 | `scpage10` | ショートカット1 ページ 10 | 74 | 名前 |
| 161 | `scpage2_1` | ショートカット2 ページ 1 | 75 | 名前 |
| 162 | `scpage2_2` | ショートカット2 ページ 2 | 76 | 名前 |
| 163 | `scpage2_3` | ショートカット2 ページ 3 | 77 | 名前 |
| 164 | `scpage2_4` | ショートカット2 ページ 4 | 78 | 名前 |
| 165 | `scpage2_5` | ショートカット2 ページ 5 | 79 | 名前 |
| 166 | `scpage2_6` | ショートカット2 ページ 6 | 80 | 名前 |
| 167 | `scpage2_7` | ショートカット2 ページ 7 | 81 | 名前 |
| 168 | `scpage2_8` | ショートカット2 ページ 8 | 82 | 名前 |
| 169 | `scpage2_9` | ショートカット2 ページ 9 | 83 | 名前 |
| 170 | `scpage2_10` | ショートカット2 ページ 10 | 84 | 名前 |
| 171 | `tgtpalscut1` | ターゲットパレットボタン 1 | 85 | 名前 |
| 172 | `tgtpalscut2` | ターゲットパレットボタン 2 | 86 | 名前 |
| 173 | `tgtpalscut3` | ターゲットパレットボタン 3 | 87 | 名前 |
| 174 | `tgtpalscut4` | ターゲットパレットボタン 4 | 88 | 名前 |
| 175 | `tgtpalscut5` | ターゲットパレットボタン 5 | 89 | 名前 |
| 176 | `tgtpalscut6` | ターゲットパレットボタン 6 | 90 | 名前 |
| 177 | `tgtpalscut7` | ターゲットパレットボタン 7 | 91 | 名前 |
| 178 | `tgtpalscut8` | ターゲットパレットボタン 8 | 92 | 名前 |
| 179 | `tgtpalscut9` | ターゲットパレットボタン 9 | 93 | 名前 |
| 180 | `tgtpalscut10` | ターゲットパレットボタン 10 | 94 | 名前 |
| 181 | `music1` | リズムゲームキー デフォルトスキン:青(↑) | 123 | 値 |
| 182 | `music2` | リズムゲームキー デフォルトスキン:黄(↓) | 124 | 値 |
| 183 | `music3` | リズムゲームキー デフォルトスキン:緑(←) | 125 | 値 |
| 184 | `music4` | リズムゲームキー デフォルトスキン:桃(→) | 126 | 値 |

ショートカットとファイル上の名前の関係(表から読み取れること):

| ゲーム内 | スロットのキー | ページを切り替えるキー | ページ送り |
|---|---|---|---|
| Menu(メニューボタン) | `macroscut1`〜`10` | `macropage1`〜`10` | `menu_page_up`、`menu_page_down` |
| Shortcut1(ショートカット1) | `actionscut1`〜`10` | `scpage1`〜`10` | `sc_page_up`、`sc_page_down` |
| Shortcut2(ショートカット2) | `actionscut2_1`〜`10` | `scpage2_1`〜`10` | `sc2_page_up`、`sc2_page_down` |

- スロットのキーはページごとではなく、スロットごとに1つ。ページを切り替えても、同じスロットには同じキーが効く
- スロット番号は 1〜10。画面の表示も `1`〜`10` のまま(ゲーム内のショートカットの枠には 1〜9, 0 と表示される)

## キー名

ファイルに書かれたキー名の表記。ゲーム内のキー設定画面にも同じ表記で表示される(`CTRL+a`、`SHIFT+NPADMUL` なども、そのまま)。例外は `\` で、画面では `¥` と表示される(日本語のフォントで `\` が `¥` の形になるためと思われる)。英語キーボードの `\` を押しても、画面には `¥` と出る(作業者が確認)。

表記の多くは DirectInput のキーの定数名(`DIK_SYSRQ`、`DIK_APPS`、`DIK_CONVERT`、`DIK_YEN`、`DIK_COLON`、`DIK_PREVTRACK` など)と一致する。ゲームは DirectInput でキーを読んでいて、定数名を元に表記を決めていると思われる。ただし `NPAD`(定数は `NUMPAD`)、`PGUP`(`PRIOR`)、`BS`(`BACK`)のように略しているものがあるので、表記は定数名から推測せず、実際に確かめる。

### 確かめた表記

手元の全ファイルに出てきたものと、作業者がゲーム内で割り当てて確かめたもの(2026-12-08。結果のファイルとスクリーンショットは `local/key-survey/`)。

| 種類 | ファイル上の表記 |
|---|---|
| 英字 | `a`〜`z`(小文字) |
| 数字 | `0`〜`9` |
| 記号 | `,` `.` `/` `-` `=` `;` `'` `` ` `` `[` `]` `\` |
| ファンクションキー | `F1`〜`F15` |
| テンキー | `NPAD0`〜`NPAD9` `NPADDIV` `NPADMUL` `NPADSUB` `NPADADD` `NPADDEC` |
| 矢印 | `UP` `DOWN` `LEFT` `RIGHT` |
| 編集・移動 | `INS` `DEL` `BS` `HOME` `END` `PGUP` `PGDN` |
| その他のキー | `SPACE` `TAB` `ENTER` `CAPSLOCK` `SCROLL` `NUMLOCK` `PAUSE` `SYSRQ` `APPS` `LWIN` `RWIN` |
| 日本語キーボードなどのキー | `YEN`(¥) `ABNTC1`(ろ) `OEM102`(ISO 配列の左 Shift の隣) `NOCONVERT`(無変換) `CONVERT`(変換) `KANA`(かな) `COLON` |
| メディアキー | `PREVTRACK` |
| マウス | `MSBTNM`(中ボタン) `MSBTNS1`(戻る) `MSBTNS2`(進む) |
| 名前のないキー | `x` と2桁の16進数(`x67` `x76` `x80`) |
| 修飾キーとの組み合わせ | `SHIFT+a` `CTRL+a` `ALT+a` `CTRL+ALT+a` `SHIFT+CTRL+a` `SHIFT+CTRL+ALT+a` `SHIFT+,` `SHIFT+UP` `CTRL+TAB` `ALT+F5` `SHIFT+MSBTNM` など |
| 空き | `NONE` |

規則として分かったこと:

- 英字は小文字で書かれる。Shift を押しても `SHIFT+a` のように小文字のまま
- 記号は、Shift を押しても別の記号にならず、`SHIFT+,` のように元のキーの記号で書かれる
- 修飾キーは、押した順に関係なく `SHIFT+CTRL+ALT` の順に並ぶ
- 左右の Shift、Ctrl、Alt は区別されない(右 Shift+a も `SHIFT+a`)。Win キーは `LWIN` と `RWIN` で区別される
- テンキーの Enter は、普通の Enter と同じ `ENTER` になる
- NumLock をオフにしても、テンキーは `NPAD7` や `NPADDEC` のまま(`HOME` や `DEL` にならない)
- 表記に名前がないキーは `x` と2桁の16進数で書かれる。`F16` は `x67`、`F24` は `x76` で、キーボードのスキャンコードと一致する。16進数の英字が大文字か小文字かは、まだ例がない
- `\` は、英語キーボードの `\` のキーでも、Non-US # のキー(NuPhy のキーボードの設定で出した)でも同じ `\` になる

### 割り当てられないもの

作業者が確かめた。

- マウスのホイールを左右に倒す操作(マウスの専用ソフトで別のキーに変えない限り、反応しない)
- Logicool の専用ソフト(G HUB)でマウスのボタンに割り当てたメディアキー。どれも反応しない
- キーボード(NuPhy、Keychron)の設定で出したメディアキーは、次の曲・再生/一時停止・停止・音量など、どれも同じ `x80` になる。キーごとに区別できない
- 英語キーボードの設定で、NuPhy のキーボードの設定で出した漢字キー(IME のオンとオフ)
- Ctrl+マウスの戻るボタンは記録されなかった(Shift+中ボタンは `SHIFT+MSBTNM` になる)

`PREVTRACK`(と、作業者の記憶では `NEXTTRACK`)は昔の設定に残っている。当時のマウス(Mad Catz)が出していた入力と思われる。今の機器でこの表記を出す方法は分からない。

### 分かっていないこと

ブラウザで押されたキー(`KeyboardEvent.code` やマウスのボタン番号)をファイルの表記に変換するには、全部のキーの表記が要る。まだ次が未確認:

- 日本語キーボードを、Windows の日本語配列(106/109キー)で使ったときの表記。とくに `@` `^` `:` `[` `]` 半角/全角 英数。`COLON` は昔の設定に残っているが、どのキーで出るのかは確かめていない
- 日本語配列にしたとき、上の表の表記(`YEN` `ABNTC1` など)が変わらないか

## user.dat(マクロなど)

M5(ショートカットのエミュレーター)で要るまで、詳しい解析は保留している。ここまでに分かったこと:

- バイナリ。先頭4バイトは `PLDT`。先頭24バイトは調べた全ファイルで同じ
- 大きさは、新しい形式では全キャラ 180,804 バイト。2009年のファイルは 180,876 バイト。中身の量によらず大きさが変わらないので、固定長の枠が並んでいると考えられる
- 文字列は Shift_JIS(`83 8D` =「ロ」など)。終端以降は `00` で埋まっている
- 数値はリトルエンディアン
- タグの付いた項目が並ぶ。項目は「2バイトの項目番号、2バイトの型、4バイトの通し番号」で始まり、後ろに値が続く
  - 型 `43 0A`: 4バイトの長さ + 256バイトの枠の文字列。マクロの1行
  - 型 `13 0A`: 4バイトの長さ + 64バイトの枠の文字列。マクロの名前
  - 型 `03 03`、`03 05`: 4バイトの数値と思われる
  - 型 `02 01`、`02 02`: 中身の数を表す見出しと思われる
- マクロはちょうど100個(通し番号 0〜99)。1つのマクロは、項目番号 `04`〜`09` の6行と、`0A` の名前などからなる
- 最後のマクロの後ろに、`03 03` の数値の組が並ぶ領域がある。ショートカットのスロットとマクロの対応と思われるが、未確認

M2 で書き出すのは keyconfig.ini だけなので、user.dat は M1〜M4 では読まない。
