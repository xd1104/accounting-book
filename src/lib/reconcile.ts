import type { AppData, Txn } from './types'
import { getPlan } from './budget'
import { today } from './date'

/** 對帳補的那筆的說明。常用按鈕會略過它。 */
export const RECONCILE_NOTE = '對帳差額'

/**
 * 錢包對帳（2026-12-11）：他輸入錢包裡實際有多少，App 算的比實際多＝有錢花掉沒記，補一筆支出；
 * 比實際少＝多出來的，補一筆收入。都算在這個月的零用錢上、付款處是這個錢包，分類用「其他」。
 * 他以前都手動記「差額」「與錢包差異」，8～11 月約 9 次。
 */
export function reconcileTxn(
  data: AppData,
  month: string,
  walletId: string,
  appLeft: number,
  actual: number,
): Omit<Txn, 'id' | 'createdAt' | 'updatedAt'> | null {
  const diff = Math.round(appLeft - actual)
  if (diff === 0) return null
  const type = diff > 0 ? 'expense' : 'income'
  const cats = data.categories.filter((c) => c.type === type && !c.archived).sort((a, b) => a.order - b.order)
  const cat = cats.find((c) => c.name === '其他') ?? cats[cats.length - 1]
  if (!cat) return null
  return {
    type,
    amount: Math.abs(diff),
    categoryId: cat.id,
    accountId: getPlan(data, month)?.allowanceAccountId ?? null,
    walletId,
    note: RECONCILE_NOTE,
    photos: [],
    date: today(),
  }
}
