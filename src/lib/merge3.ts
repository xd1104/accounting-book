import type { MonthFile, Meta } from './mdstore'

/**
 * 兩台裝置改了同一個檔（2026-12-17 起取代「留哪份」的衝突畫面）。
 *
 * 用三方合併：base＝這台上次同步時的版本（`shas['<path>#local']`），
 * 跟 local／remote 各自比，誰動了就用誰的；兩邊都動了同一筆才比 updatedAt（沒有就本機贏）。
 * 三份都從檔案文字 parse 出來再比，避免記憶體物件和檔案格式的小差異被誤判成「有改」。
 */

/** key 排序後的 JSON，比較內容用。 */
function canon(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : val,
  )
}

function stamp(v: unknown): string {
  const u = (v as { updatedAt?: unknown } | null)?.updatedAt
  return typeof u === 'string' ? u : ''
}

/** 單一值的三方合併。兩邊都改了：updatedAt 新的贏，一樣或沒有就本機贏。 */
export function pick3<T>(base: T | undefined, local: T, remote: T): T {
  const l = canon(local)
  const r = canon(remote)
  if (l === r) return local
  const b = base === undefined ? undefined : canon(base)
  if (b !== undefined && l === b) return remote
  if (b !== undefined && r === b) return local
  return stamp(remote) > stamp(local) ? remote : local
}

/** 有 id 的清單逐筆三方合併：新增、修改、刪除都各自保留。 */
export function mergeById<T extends { id: string }>(base: T[], local: T[], remote: T[]): T[] {
  const B = new Map(base.map((x) => [x.id, x]))
  const L = new Map(local.map((x) => [x.id, x]))
  const R = new Map(remote.map((x) => [x.id, x]))
  const ids = [...L.keys(), ...[...R.keys()].filter((id) => !L.has(id))]
  const out: T[] = []
  for (const id of ids) {
    const b = B.get(id)
    const l = L.get(id)
    const r = R.get(id)
    if (l && r) out.push(pick3(b, l, r))
    else if (l) {
      // 雲端沒有：base 有而且本機沒改＝別台刪了；否則是本機新增或本機有改，留著。
      if (!(b && canon(b) === canon(l))) out.push(l)
    } else if (r) {
      if (!(b && canon(b) === canon(r))) out.push(r)
    }
  }
  return out
}

export function mergeMonth(base: MonthFile | null, local: MonthFile, remote: MonthFile | null): MonthFile {
  const r = remote ?? { month: local.month, plan: null, txns: [] }
  return {
    month: local.month,
    plan: pick3(base ? base.plan : undefined, local.plan, r.plan),
    txns: mergeById(base?.txns ?? [], local.txns, r.txns),
  }
}

export function mergeMeta(base: Meta | null, local: Meta, remote: Meta): Meta {
  return {
    settings: pick3(base?.settings, local.settings, remote.settings),
    wallets: mergeById(base?.wallets ?? [], local.wallets, remote.wallets),
    accounts: mergeById(base?.accounts ?? [], local.accounts, remote.accounts),
    categories: mergeById(base?.categories ?? [], local.categories, remote.categories),
    fund: mergeById(base?.fund ?? [], local.fund, remote.fund),
    updatedAt: local.updatedAt,
  }
}
