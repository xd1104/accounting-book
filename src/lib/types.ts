export type TxnType = 'expense' | 'income'

/** 分配項目的類型。allowance 會被拿來推算每日零用錢，其餘為分類用途。 */
export type AccountKind = 'allowance' | 'fixed' | 'saving' | 'invest' | 'other'

export interface Category {
  id: string
  name: string
  emoji: string
  color: string
  type: TxnType
  order: number
  archived?: boolean
}

/** 錢實際放在哪：錢包現金，或某個銀行戶頭 */
export type WalletKind = 'cash' | 'bank'

export interface Wallet {
  id: string
  name: string
  emoji: string
  color: string
  kind: WalletKind
  order: number
  archived?: boolean
}

/** 分配項目 = 錢的用途（房貸、生活費、旅遊基金） */
export interface Account {
  id: string
  name: string
  emoji: string
  color: string
  kind: AccountKind
  /** 這個項目的錢平常放在哪個存放處 */
  walletId: string | null
  order: number
  archived?: boolean
  /**
   * 有值＝這個項目有自己的存入／拿出帳本（例如出國基金），從這個時間點開始算。
   * 之後每月分配打勾的錢自動算存入；拿出來用的錢記在 AppData.fund，不混進日常記錄。
   */
  ledgerSince?: string
}

/** 獨立帳本的一筆：手動存入或拿出。每月分配的存入是算出來的，不存在這裡。 */
export interface FundEntry {
  id: string
  accountId: string
  type: 'in' | 'out'
  amount: number
  note: string
  date: string // 'YYYY-MM-DD'
  createdAt: string
}

/** 一筆分配拆到多個存放處，例如零用錢一半現金一半在戶頭 */
export interface AllocationSplit {
  walletId: string
  amount: number
}

/** 這個月薪水撥給某個項目的一筆錢，done = 已經實際轉過去了 */
export interface Allocation {
  accountId: string
  amount: number
  done: boolean
  doneAt?: string
  /** 有值時取代 amount 的單一存放處，用來拆成現金／戶頭 */
  splits?: AllocationSplit[]
}

/** 本月收入的其中一項，例如薪水、獎金 */
export interface IncomeItem {
  id: string
  name: string
  amount: number
}

export interface MonthPlan {
  month: string // 'YYYY-MM'
  /** 收入合計。有 incomes 時永遠＝它們的加總，預算計算只看這個數字 */
  income: number
  /** 收入明細。舊資料沒有這欄、只有 income 一個總數——畫面上當成一項「收入」顯示 */
  incomes?: IncomeItem[]
  allocations: Allocation[]
  /** 哪個帳戶的錢是零用錢，每日額度由它推算 */
  allowanceAccountId: string | null
  /** 設了就直接用這個數字當每日額度，不再從帳戶推算 */
  dailyAllowanceOverride: number | null
  /** 沒花完的額度是否累積到之後的日子 */
  rollover: boolean
}

export interface Txn {
  id: string
  type: TxnType
  amount: number
  categoryId: string
  /** 這筆錢算在哪個分配項目上。只有零用錢項目才會扣每日額度 */
  accountId: string | null
  /** 實際從哪裡付的：錢包現金或某個戶頭 */
  walletId: string | null
  /** 說明：吃了什麼、買了什麼，可多行 */
  note: string
  /** 照片 id，實際影像存在 IndexedDB（localStorage 塞不下） */
  photos?: string[]
  date: string // 'YYYY-MM-DD'
  createdAt: string
  updatedAt: string
}

export interface Settings {
  currencySymbol: string
  /** 每月從幾號開始算（例如 5 號發薪水就設 5），1 = 自然月 */
  monthStartDay: number
  /** 最後一次匯出備份的時間，用來提醒該備份了 */
  lastBackupAt?: string
  /**
   * 月底沒花完的「現金」零用錢是否結轉到下個月。
   * 只結轉現金 — 留在戶頭裡的零用錢不動，那本來就還在戶頭裡。
   * undefined 視為開啟。
   */
  carryCash?: boolean
}

export interface AppData {
  version: number
  categories: Category[]
  wallets: Wallet[]
  accounts: Account[]
  /** key = 'YYYY-MM' */
  plans: Record<string, MonthPlan>
  txns: Txn[]
  /** 獨立帳本（出國基金等）的手動存入／拿出 */
  fund?: FundEntry[]
  settings: Settings
  updatedAt: string
}

export const DATA_VERSION = 2
