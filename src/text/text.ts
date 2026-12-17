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

  // 押すとすぐ終わる操作の帯。キーテストの間は、この帯の代わりにテスト中の知らせを出す
  toolbar: {
    label: '操作',
    undo: 'Undo',
    redo: 'Redo',
    addColumn: '列を足す',
    removeColumns: '選んだ列を消す',
  },

  // 操作の帯と同じ行の右に置く、表の見せ方の切り替え
  viewToggles: {
    label: '表示',
    // 選んでいるキャラの重複キーの数。キャラを選んでいなければ null
    duplicates: (count: number | null) => `重複 ${count ?? '–'}件`,
    // キーをどちらで出すか。2つを並べ、選んでいるほうを目立たせる
    keyNames: 'キー名',
    aliases: 'エイリアス',
  },

  // 画面の右上の、モードの切り替え
  modeSwitches: {
    label: 'モード',
    startTest: '▶ テスト',
    // テスト中の同じボタン。押すと終える
    stopTest: '● テスト',
    // 画面の色。押すたびに、今の色を表す文字が入れ替わる
    lightTheme: 'ライト',
    darkTheme: 'ダーク',
  },

  // キーテストの間、操作の帯の代わりに出す知らせ
  testStatus: {
    testing: (name: string) => `${name}のテスト中：入力はシミュレーションに送られます。Esc で終了`,
    noTarget: '表からキャラを選んでください',
  },

  loadDialog: {
    open: 'Load',
    title: 'Load userdata',
    guide: [
      [code('userdata'), ' フォルダを、ここにドラッグ & ドロップしてください。'],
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

  // 読み込みの画面と、書き出しの前の読み直しで共通の、userdata の落とし先
  userdataDropZone: {
    label: 'userdata の落とし先',
    loading: '読み込み中…',
    notAFolder: 'フォルダではないものがドロップされました。',
    gameFolder:
      'MoE のフォルダがドロップされました。中にある userdata フォルダをドロップしてください。',
    noCharacters: 'キャラのフォルダが見つかりませんでした。',
  },

  exportDialog: {
    open: 'Export',
    title: 'Export userdata',
    summary: (count: number) =>
      `変更があった ${count} キャラの keyconfig.ini を、ZIP にしてダウンロードします。`,
    characters: '変更があったキャラ',
    // 最後の読み込みから時間がたっていたら、書き出す前に聞く(D-045)
    askRecheck: (minutes: number) => `前回の userdata の読み込みは ${minutes} 分前です。`,
    askRecheckHint:
      '読み込んだ後にゲームで設定を変えていたら、このまま書き出すと、ゲームでの変更が消えます。',
    recheck: '編集中にゲームで変更されたか確かめる',
    skipRecheck: 'このまま書き出す',
    recheckGuide: [
      [code('userdata'), ' フォルダを、ここにドラッグ & ドロップしてください。'],
      ['ツールでの編集は残したまま、ゲームでの変更を取り込みます。'],
    ] satisfies readonly RichText[],
    conflicts: 'ゲームとツールの両方で、違うキーに変えた機能があります。どちらを使いますか?',
    conflictCharacter: 'キャラ',
    conflictAction: '機能',
    conflictGame: 'ゲーム',
    conflictTool: 'ツール',
    // 割り当てがない(枠がすべて空き、または行がない)ときの表示
    noKeys: '—',
    useTool: 'ツールの内容を使う',
    useGame: 'ゲームの内容を使う',
    updated: (names: string) => `ゲームでの変更を取り込みました(${names})。`,
    noUpdates: '読み込んだ後のゲームでの変更は見つかりませんでした。',
    // time は時:分
    backupTime: (time: string, minutes: number) =>
      `バックアップは ${time}(${minutes} 分前)に読み込んだ時点のものです。`,
    backupOnly: '変更がないので、全キャラのバックアップだけを書き出します。',
    backupChangedOnly: 'バックアップは編集したキャラのみ(外すと、全キャラのファイルを入れます)',
    backupUserDat: 'バックアップに user.dat(マクロ)も入れる',
    stepsTitle: 'ダウンロードした後の手順',
    steps: [
      ['ゲームを終了します。起動中のゲームが、展開したファイルを書き直すことがあるためです。'],
      [
        'ZIP を展開します。展開の仕方は、エクスプローラーの「すべて展開」でも 7-Zip などでもかまいません。',
      ],
      [
        '展開してできた ',
        code('userdata'),
        ' フォルダを、ゲームのフォルダ(元の ',
        code('userdata'),
        ' フォルダがある場所)にコピーし、上書きします。同じ名前のファイルは置き換えます。',
      ],
      [
        '展開した後に ',
        code('userdata'),
        ' フォルダをもう一度この画面に落とすと、表示が最新になります。それまでは、変更したキャラは変更済みのまま表示します。',
      ],
    ] satisfies readonly RichText[],
    restoreStep: [
      '元に戻すときは、展開してできた ',
      code('backup\\<日時>'),
      ' フォルダの中の ',
      code('userdata'),
      ' フォルダで、同じように上書きします。',
    ] satisfies RichText,
    download: 'ダウンロード',
    close: '閉じる',
  },

  tabBar: {
    tabs: 'タブ',
    // 足したタブの名前。number は何番目のタブか
    defaultName: (number: number) => `タブ ${number}`,
    sandbox: 'サンドボックス',
    aliases: 'エイリアス',
    nameInput: 'タブの名前',
    remove: (name: string) => `${name} を消す`,
    removeMark: '×',
    add: 'タブを足す',
    addMark: '+',
  },

  grid: {
    label: 'キー設定',
    corner: '機能',
    // 名前が空の架空のキャラの見出し。number はサンドボックスの左から何番目の列か
    unnamed: (number: number) => `設定${number}`,
    nameInput: '架空のキャラの名前',
    // 古い形式のファイルなどで、機能の行がファイルにないセル
    absent: '—',
    absentHint: 'ファイルにない(ゲームが次のログインで既定値を足す)',
    emptySlot: '空き',
    keyconfigMissing: 'keyconfig.ini がない',
    keyconfigUnreadable: (message: string) => `keyconfig.ini を読めない: ${message}`,
    keyconfigMalformed: 'keyconfig.ini の形式が違う',
    keyconfigDuplicate: (actionId: string) => `keyconfig.ini に同じ機能が2行ある: ${actionId}`,
  },

  statusLog: {
    label: 'ステータスログ',
    loaded: (count: number) => `${count} キャラを読み込みました`,
    loadedWithNew: (count: number, known: number, added: number) =>
      `${count} キャラを読み込みました(既存 ${known}、新規 ${added})`,
    macrosUnreadable: (count: number, names: string) =>
      `${count} キャラのマクロ(user.dat)を読めませんでした: ${names}`,
    duplicatedToSandbox: (count: number) => `${count} キャラをサンドボックスに複製しました`,
    savedLayoutMalformed: '記憶していたタブの構成が壊れていたので、既定の並びにしました。',
    savedLayoutUnsupported:
      '記憶していたタブの構成が、この版のツールでは読めない形式だったので、既定の並びにしました。',
    layoutNotSaved: (message: string) => `タブの構成を記憶できませんでした: ${message}`,
    savedWindowsMalformed:
      '記憶していたショートカットの窓の状態が読めなかったので、既定に戻しました。',
    windowsNotSaved: (message: string) =>
      `ショートカットの窓の状態を記憶できませんでした: ${message}`,
    savedAliasesMalformed: '記憶していたキーのエイリアスが読めなかったので、空にしました。',
    aliasesNotSaved: (message: string) => `キーのエイリアスを記憶できませんでした: ${message}`,
    savedThemeMalformed: '記憶していた画面の色が読めなかったので、OS の設定に合わせました。',
    themeNotSaved: (message: string) => `画面の色を記憶できませんでした: ${message}`,
    // row は 1 から数えた行の番号。別の行にあったキーを入れたときに出す(D-048)
    aliasSwapped: (key: string, row: number, exchanged: string) =>
      `${key} はエイリアスの表の ${row} 行目にあったので、${exchanged} と入れ替えました`,
    aliasMoved: (key: string, row: number) =>
      `${key} はエイリアスの表の ${row} 行目にあったので、こちらに移しました`,
    pasteMalformed: '貼り付けられるのは、この表からコピーしたセルだけです。',
    pasteUnknownKey: (key: string) =>
      `ゲームのキー設定に書けないキー名があるので、貼り付けませんでした: ${key}`,
  },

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
    table: 'キーのエイリアス',
    guide: [
      [
        'キーのエイリアスを設定すると、ツールバーの右の [キー名 | エイリアス] で [エイリアス] を選んでいるとき、キーを異なる名前・アイコンで表示できます。',
      ],
      ['キーの枠をクリックしてキーボードやマウスで入力すると、そのキーを記録します。'],
      [
        'この機能は多ボタンマウスを使っている場合に特におすすめです。設定前にマウスのプロファイルの自動切り替えを一時的に停止して、手動で MoE 用のプロファイルを選択しておくと良いでしょう。',
      ],
    ] satisfies readonly RichText[],
    keyColumn: 'キー',
    labelColumn: '表示',
    removeColumn: '消去',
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
