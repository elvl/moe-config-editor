// 画面に出す文言(ボタン、見出し、メッセージ、読み上げ用の名前)。文言を変えるときは、このファイルだけを書き換える(D-035)。
// 数や名前が入る文言は関数にする。機能名(domain/actions.ts)とキーの略称(domain/keys.ts)はここに置かない
//
// 文の途中にファイル名などのコードを含む説明は、文字とコードの切れ目の並びにする(RichText.vue が描く)

// 説明の中の、コードとして見せるところ
export type CodeSpan = { code: string }

export type RichText = readonly (string | CodeSpan)[]

function code(text: string): CodeSpan {
  return { code: text }
}

export const TEXT = {
  app: {
    title: 'MoE Keymap Editor',
  },

  // 押すとすぐ終わる操作のツールバー。キーテストの間は、ツールバーの代わりにテスト中の文を出す
  toolbar: {
    label: 'Menu',
    undo: 'Undo',
    redo: 'Redo',
    addColumn: 'Insert',
    removeColumns: 'Delete',
  },

  // ツールバーの右に置く切り替えボタン
  viewToggles: {
    label: 'View',
    // 選んでいるキャラの重複キーの数。キャラを選んでいなければ null
    duplicates: (count: number | null) => `Duplicates: ${count ?? '–'}`,
    // キーをどちらで出すか。2つを並べ、選んでいるほうを目立たせる
    keyNames: 'Key',
    aliases: 'Alias',
  },

  // 画面の右上のモードの切り替え
  modeSwitches: {
    label: 'Mode',
    startTest: 'Key Test',
    // テスト中の同じボタン。押すと終える
    stopTest: 'Key Test',
    // 画面の色。押すたびに、今の色を表す文字が入れ替わる
    lightTheme: 'Light Mode',
    darkTheme: 'Dark Mode',
  },

  // キーテストの間ツールバーの代わりに出す文
  testStatus: {
    testing: (name: string) => `${name} のテスト中: 入力はシミュレーションに送られます。Esc で終了`,
    noTarget: '設定を選んでください',
  },

  // 初めて開いた人への案内。label は読み上げ用で、画面には出ない
  welcomeDialog: {
    label: 'はじめに',
    start: 'Load から読みこんで始めるよ。',
    mouseProfile:
      '一時的にマウスの専用ソフトのプロファイルの自動切り替えを止めて、MoE 用のプロファイルにしてから設定してね。',
    close: 'わかった',
  },

  loadDialog: {
    open: 'Load',
    title: 'Load userdata',
    guide: [
      [code('userdata'), ' フォルダを、ここにドロップしてください。'],
      ['例: ', code('C:\\Program Files (x86)\\…\\Master of Epic\\userdata')],
      [
        code('keyconfig.ini'),
        ', ',
        code('user.dat'),
        ' のみ読み込みます。読み込まれたデータはローカルのみで扱い、どこにも送信されません。',
      ],
    ] satisfies readonly RichText[],
    close: 'Close',
  },

  // 読み込みの画面と書き出しの前の読み直しで共通の userdata のドロップゾーン
  userdataDropZone: {
    label: 'userdata のドロップゾーン',
    loading: '読み込み中…',
    notAFolder: 'フォルダではないものがドロップされました。',
    gameFolder:
      'MoE のフォルダがドロップされました。中にある userdata フォルダをドロップしてください。',
    noCharacters: 'キャラクターのフォルダが見つかりませんでした。',
  },

  exportDialog: {
    open: 'Export',
    title: 'Export userdata',
    summary: (count: number) =>
      `変更があった ${count} キャラの設定ファイルとバックアップを ZIP にまとめてダウンロードします。`,
    characters: '変更があったキャラ',
    // 最後の読み込みから時間がたっていたら、書き出す前に聞く(D-045)
    askRecheck: (minutes: number) => `前回の userdata の読み込みは ${minutes} 分前です。`,
    askRecheckHint: '編集中に MoE 内で設定を更新していた場合、変更が前後する可能性があります。',
    recheck: '元の設定ファイルに変更があったかを確かめる',
    skipRecheck: 'このまま書き出す',
    recheckGuide: [
      [code('userdata'), ' フォルダをここにドロップしてください。'],
      ['MoE 側での変更を取り込んで現在の編集内容にマージします。'],
    ] satisfies readonly RichText[],
    conflicts: 'MoE 側と Keymap Editor の変更が衝突しています。どちらを使いますか?',
    conflictCharacter: 'キャラ',
    conflictAction: 'アクション',
    conflictGame: 'MoE',
    conflictTool: 'Keymap Editor',
    // 割り当てがない(枠がすべて空き、または行がない)ときの表示
    noKeys: '—',
    useTool: 'Keymap Editor の値を使う',
    useGame: 'MoE 側の値を使う',
    updated: (names: string) => `MoE での変更を取り込みました (${names})。`,
    noUpdates: 'MoE 側での変更は見つかりませんでした。',
    // time は時:分
    backupTime: (time: string, minutes: number) =>
      `バックアップは ${time} (${minutes} 分前) に読み込んだ時点のものです。`,
    backupOnly:
      'まだ何も編集されていません。必要であれば、全キャラクターのバックアップを作成できます。',
    backupChangedOnly: 'バックアップには編集したキャラのみ入れる',
    backupUserDat: 'バックアップに  user.dat も入れる',
    stepsTitle: '設定を反映するには',
    steps: [
      [
        'MoE クライアントによるログアウト時の上書きを回避するため、前もってログアウトしておきます。',
      ],
      ['ZIP を展開します。'],
      ['展開してできた ', code('userdata'), ' を、元の ', code('userdata'), ' に上書きします。'],
    ] satisfies readonly RichText[],
    restoreStep: [
      'バックアップを適用するときは ',
      code('backup\\<日時>'),
      ' フォルダの中の ',
      code('userdata'),
      ' を、元の ',
      code('userdata'),
      ' に上書きします。',
    ] satisfies RichText,
    download: `ダウンロード`,
    close: 'Close',
  },

  // 書き出しの画面の中の、キー設定を1枚の画像にしたカード
  keyCard: {
    title: '画像にしてコピー',
    copy: '画像をコピー',
    noTarget: '表でキャラを選んでから開くと、キー設定の一覧を画像にしてコピーできます。',
    unsupported:
      'このブラウザでは画像を作れません。Chrome か Edge を最新版に更新すると使えるようになります。',
    encodeFailed: 'PNG を作れませんでした',
  },

  tabBar: {
    tabs: 'Tabs',
    // 足したタブの名前。number は何番目のタブか
    defaultName: (number: number) => `Tab ${number}`,
    sandbox: 'Sandbox',
    aliases: 'Aliases',
    nameInput: 'タブの名前',
    remove: (name: string) => `${name} を消す`,
    removeMark: '×',
    add: 'タブを足す',
    addMark: '+',
  },

  grid: {
    label: 'Keymap',
    corner: 'Action',
    // 名前が空の架空のキャラの見出し。number はサンドボックスの左から何番目の列か
    unnamed: (number: number) => `Set ${number}`,
    nameInput: '設定名',
    emptySlot: '空き',
    keyconfigUnreadable: (message: string) => `keyconfig.ini を読めませんでした: ${message}`,
    keyconfigMalformed: 'keyconfig.ini の形式が違います',
    keyconfigDuplicate: (actionId: string) => `keyconfig.ini に同じ機能が2行あります: ${actionId}`,
  },

  statusLog: {
    label: 'Status Log',
    loaded: (count: number) => `${count} キャラを読み込みました`,
    loadedWithNew: (count: number, known: number, added: number) =>
      `${count} キャラを読み込みました (既存 ${known}, 新規 ${added})`,
    keyconfigMissing: (count: number, names: string) =>
      `${count} キャラの keyconfig.ini がないので、空の状態で始めました: ${names}`,
    macrosUnreadable: (count: number, names: string) =>
      `${count} キャラの user.dat を読めませんでした: ${names}`,
    duplicatedToSandbox: (count: number) => `${count} キャラをサンドボックスに複製しました`,
    savedLayoutMalformed: '保存していたタブの構成が壊れていたので既定の並びにしました。',
    savedLayoutUnsupported:
      '保存していたタブの構成が、この版の Keymap Editor では読めない形式だったので、既定の並びにしました。',
    layoutNotSaved: (message: string) => `タブの構成を保存できませんでした: ${message}`,
    savedWindowsMalformed:
      '保存していたショートカットの表示状態が読めなかったので既定に戻しました。',
    windowsNotSaved: (message: string) =>
      `ショートカットの表示状態を保存できませんでした: ${message}`,
    savedAliasesMalformed: '保存していたエイリアスが読めなかったので空にしました。',
    aliasesNotSaved: (message: string) => `キーのエイリアスを保存できませんでした: ${message}`,
    savedThemeMalformed: '保存していた画面モードが読めなかったので、OS の設定に合わせました。',
    themeNotSaved: (message: string) => `画面モードを保存できませんでした: ${message}`,
    welcomeNotSaved: (message: string) =>
      `案内を読んだことを保存できませんでした。次に開いたときにまた表示されます: ${message}`,
    // row は 1 から数えた行の番号。別の行にあったキーを入れたときに出す(D-048)
    aliasSwapped: (key: string, row: number, exchanged: string) =>
      `${key} はエイリアス一覧の ${row} 行目にあったので、${exchanged} と入れ替えました`,
    aliasMoved: (key: string, row: number) =>
      `${key} はエイリアス一覧の ${row} 行目にあったので、こちらに移しました`,
    cardCopied: 'キー設定の画像をクリップボードにコピーしました',
    cardNotCopied: (message: string) => `画像をコピーできませんでした: ${message}`,
    pasteMalformed: '貼り付けられるのは、この表からコピーしたセルだけです。',
    pasteUnknownKey: (key: string) =>
      `MoE のキー設定に書けないキー名があるので貼り付けませんでした: ${key}`,
  },

  // 書き出しの画面で、キャラをサーバーごとにまとめるときの見出し
  servers: { DIAMOND: 'Diamond', PEARL: 'Pearl', EMERALD: 'Emerald' },

  shortcutWindow: {
    // 右クリックのメニューの見出しにも出す、ゲーム内の窓の名前
    names: { menu: 'Menu', shortcut1: 'Shortcut 1', shortcut2: 'Shortcut 2' },
    previousPage: '前のページ',
    previousPageMark: '-',
    page: 'ページ',
    nextPage: '次のページ',
    nextPageMark: '+',
  },

  shortcutMenu: {
    orientation: '向き',
    vertical: '縦向き',
    horizontal: '横向き',
    inside: '枠の中',
    showMacro: 'マクロ名表示',
    showKey: 'キー表示',
    outside: '枠外',
    showOutside: '枠外にも表示',
    hideOutside: 'しない',
    hide: '表示を消す',
  },

  keyAlias: {
    table: 'Key Alias',
    guide: [
      ['キー名に別名やアイコンを割り当てます。'],
      [
        'キーの枠をクリックしてキーボードやマウスで入力すると、そのキーを記録します。右のプルダウンメニューから割り当てたいアイコンを選択します。',
      ],
      [
        'この機能は多ボタンマウスを使っている場合に特におすすめです。設定前にマウスのプロファイルの自動切り替えを一時的に停止して、手動で MoE 用のプロファイルを選択しておくと良いでしょう。',
      ],
    ] satisfies readonly RichText[],
    keyColumn: 'Key',
    labelColumn: 'Label',
    removeColumn: 'Delete',
    // まだ表示を選んでいない行のプルダウン
    choose: '選択 …',
    // プルダウンの一番下。選ぶと、好きな文字を入れる欄を出す
    custom: '任意の文字',
    customInput: 'エイリアスの文字',
    remove: (row: number) => `${row} 行目を消す`,
    removeMark: '×',
    // マウスのボタンのアイコンの名前。プルダウンでアイコンの横に出し、読み上げにも使う
    icons: {
      'mouse-left': '左クリック',
      'mouse-right': '右クリック',
      'mouse-wheel': 'ホイールクリック',
      'mouse-wheel-below': 'ホイール下のボタン',
      'wheel-up': 'ホイール上回転',
      'wheel-down': 'ホイール下回転',
      'tilt-right': 'ホイール右チルト',
      'tilt-left': 'ホイール左チルト',
      'side-front': 'サイドボタン前',
      'side-upper-front': 'サイドボタン上前',
      'side-upper-back': 'サイドボタン上後',
      'side-lower-back': 'サイドボタン下後',
      'side-lower-front': 'サイドボタン下前',
    },
  },

  emulatorPane: {
    title: 'Key Test',
    clear: 'Clear',
    showWindows: 'Show Shortcut',
    log: 'Test Histry',
    // 押したスロット。window は窓の名前
    place: (window: string, page: number, slot: number) => `${window} ${page}-${slot}`,
    count: (count: number) => `${count} 回`,
  },
} as const
