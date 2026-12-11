import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { fundRows, fundTotals } from '../lib/fund'
import { money } from '../lib/format'
import { formatDateLabel, today } from '../lib/date'
import { Sheet } from '../components/Sheet'
import { SwipeRow } from '../components/SwipeRow'
import { showUndo } from '../lib/undo'
import { IconChevronR } from '../components/icons'
import { push } from '../router'

/** 首頁上的入口卡：每個有獨立帳本的項目一列，顯示剩多少，點進去看明細。 */
export function FundCards() {
  const { data } = useStore()
  const list = data.accounts.filter((a) => a.ledgerSince && !a.archived)
  if (!list.length) return null
  return (
    <div className="bg-surface rounded-3xl p-2">
      {list.map((a) => {
        const left = fundTotals(fundRows(data, a.id)).left
        return (
          <button
            key={a.id}
            onClick={() => push(`/fund/${a.id}`)}
            className="w-full flex items-center gap-3 p-3 rounded-2xl text-left active:bg-surface2"
          >
            <span
              className="w-10 h-10 grid place-items-center rounded-full text-lg"
              style={{ background: `${a.color}22` }}
            >
              {a.emoji}
            </span>
            <span className="flex-1 font-medium truncate">{a.name}</span>
            <span className={`tnum font-semibold ${left < 0 ? 'text-bad' : ''}`}>
              {money(left, data.settings.currencySymbol)}
            </span>
            <IconChevronR className="w-4 h-4 text-faint" />
          </button>
        )
      })}
    </div>
  )
}

/**
 * 獨立帳本（出國基金）：已存／已用／剩下＋每一筆進出。
 * Benson（2026-12-11）：拿出來用的錢不要跟日常花費記在一起——所以這裡的「拿出」只存在 data.fund，
 * 不是 Txn，不扣每日零用錢、不進明細與統計。每月分配打勾自動算存入（見 lib/fund.ts）。
 */
export function Fund({ accountId }: { accountId: string }) {
  const { data, addFund, deleteFund, restoreFund } = useStore()
  const sym = data.settings.currencySymbol
  const acc = data.accounts.find((a) => a.id === accountId)
  const rows = useMemo(() => fundRows(data, accountId), [data, accountId])
  const t = fundTotals(rows)

  const [mode, setMode] = useState<'in' | 'out' | null>(null)
  const [amt, setAmt] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const amount = Number(amt.replace(/[^\d]/g, '')) || 0

  const open = (m: 'in' | 'out') => {
    setMode(m)
    setAmt('')
    setNote('')
    setDate(today())
  }
  const save = () => {
    if (!mode || amount <= 0) return
    addFund({ accountId, type: mode, amount, note: note.trim(), date })
    setMode(null)
  }
  const remove = (id: string) => {
    const e = data.fund?.find((x) => x.id === id)
    if (!e) return
    deleteFund(id)
    showUndo({ label: '已刪除', undo: () => restoreFund(e) })
  }

  if (!acc?.ledgerSince) return <div className="px-4 pt-6 text-center text-muted">找不到這個帳本</div>

  return (
    <div className="px-4 pb-6 space-y-3">
      <div className="bg-surface rounded-[22px] p-5 text-center">
        <div className="text-sm text-muted">剩下</div>
        <div className={`text-4xl font-bold tnum mt-1 ${t.left < 0 ? 'text-bad' : ''}`}>{money(t.left, sym)}</div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <div className="bg-surface2 rounded-2xl py-2.5">
            <div className="text-[11px] text-muted">已存</div>
            <div className="font-semibold tnum">{money(t.saved, sym)}</div>
          </div>
          <div className="bg-surface2 rounded-2xl py-2.5">
            <div className="text-[11px] text-muted">已用</div>
            <div className="font-semibold tnum">{money(t.used, sym)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => open('in')}
          className="h-12 rounded-2xl bg-brand text-on-brand font-semibold active:scale-[0.98] transition"
        >
          存入
        </button>
        <button
          onClick={() => open('out')}
          className="h-12 rounded-2xl bg-surface text-ink font-semibold active:scale-[0.98] transition"
        >
          拿出
        </button>
      </div>

      {rows.length > 0 && (
        <div className="bg-surface rounded-[22px] p-2">
          <div className="divide-y divide-line">
            {rows.map((r) => {
              const line = (
                <div className="flex items-center gap-3 px-3 py-3">
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium truncate">
                      {r.note || (r.type === 'in' ? '存入' : '拿出')}
                    </span>
                    <span className="block text-[11px] text-muted">{formatDateLabel(r.date)}</span>
                  </span>
                  <span className={`tnum font-semibold ${r.type === 'in' ? 'text-ok-ink' : ''}`}>
                    {r.type === 'in' ? '+' : '−'}
                    {money(r.amount, sym)}
                  </span>
                </div>
              )
              return r.auto ? (
                <div key={r.id}>{line}</div>
              ) : (
                <SwipeRow key={r.id} onDelete={() => remove(r.id)}>
                  {line}
                </SwipeRow>
              )
            })}
          </div>
        </div>
      )}

      <Sheet
        open={mode != null}
        onClose={() => setMode(null)}
        title={mode === 'out' ? '拿出' : '存入'}
        footer={
          <button
            onClick={save}
            disabled={amount <= 0}
            className="w-full h-12 rounded-2xl bg-brand text-on-brand font-semibold disabled:bg-surface2 disabled:text-muted active:scale-[0.98] transition"
          >
            {amount > 0 ? `${mode === 'out' ? '拿出' : '存入'} ${money(amount, sym)}` : '儲存'}
          </button>
        }
      >
        <div className="space-y-2 pb-2">
          <input
            value={amount ? amount.toLocaleString('en-US') : ''}
            onChange={(e) => setAmt(e.target.value)}
            inputMode="numeric"
            placeholder="金額"
            className="w-full h-14 px-4 rounded-2xl bg-surface2 text-2xl font-semibold tnum outline-none placeholder:text-faint placeholder:font-normal placeholder:text-base"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="說明"
            className="w-full h-12 px-4 rounded-2xl bg-surface2 outline-none placeholder:text-faint"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="w-full h-12 px-4 rounded-2xl bg-surface2 text-ink outline-none"
          />
        </div>
      </Sheet>
    </div>
  )
}
