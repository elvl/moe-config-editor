// 想定内の失敗(ファイル形式が違う、など)を返すときの形。バグは throw する(architecture.md の 5)
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }
