import type { AppData } from './types'
import { formatMonthLabel, toISODate } from './date'

/** 帳本上的一列：手動存入／拿出，或從每月分配算出來的存入（auto） */
export interface FundRow {
  id: string
  type: 'in' | 'out'
  amount: number
  note: string
  date: string
  auto: boolean
}

/**
 * 獨立帳本（出國基金）。
 * - 每月分配打勾的錢＝存入，**只算 ledgerSince 之後打勾的**：開帳本那天輸入的起始金額已經包含之前存的。
 *   取消打勾就自動消失，不用另外記。
 * - 拿出來用、額外存入記在 data.fund，不進日常記錄，所以不扣每日零用錢、也不進統計。
 */
export function fundRows(d: AppData, accountId: string): FundRow[] {
  const acc = d.accounts.find((a) => a.id === accountId)
  if (!acc?.ledgerSince) return []
  const rows: FundRow[] = (d.fund ?? [])
    .filter((e) => e.accountId === accountId)
    .map((e) => ({ id: e.id, type: e.type, amount: e.amount, note: e.note, date: e.date, auto: false }))
  for (const p of Object.values(d.plans)) {
    for (const al of p.allocations) {
      if (al.accountId !== accountId || !al.done || !(al.amount > 0) || !al.doneAt) continue
      if (al.doneAt < acc.ledgerSince) continue
      rows.push({
        id: `auto-${p.month}`,
        type: 'in',
        amount: al.amount,
        note: `${formatMonthLabel(p.month)}分配`,
        date: toISODate(new Date(al.doneAt)),
        auto: true,
      })
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || (a.auto === b.auto ? 0 : a.auto ? 1 : -1))
}

export function fundTotals(rows: FundRow[]) {
  let saved = 0
  let used = 0
  for (const r of rows) {
    if (r.type === 'in') saved += r.amount
    else used += r.amount
  }
  return { saved, used, left: saved - used }
}
