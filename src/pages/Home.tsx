import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { summarize, txnsInPeriod } from '../lib/budget'
import { addDays, currentPeriod, formatHomeDate, parseISODate, today } from '../lib/date'
import { money } from '../lib/format'
import { Ring, budgetColor } from '../components/Ring'
import { TxnRow } from '../components/TxnRow'
import { useDeleteTxn } from '../lib/useDeleteTxn'
import { IconGear } from '../components/icons'
import { push } from '../router'
import { BackupChip, BackupPanel } from '../components/BackupBanner'
import { FundCards } from './Fund'

export function Home({ onEditTxn }: { onEditTxn: (id: string) => void }) {
  const removeTxn = useDeleteTxn()
  const { data } = useStore()
  const sym = data.settings.currencySymbol
  const month = currentPeriod(data.settings.monthStartDay)
  const s = useMemo(() => summarize(data, month), [data, month])
  const t = today()
  const { md, weekday } = formatHomeDate(t)
  const [backupOpen, setBackupOpen] = useState(false)

  const todayTxns = useMemo(
    () => txnsInPeriod(data, month).filter((x) => x.date === t),
    [data, month, t],
  )

  const hasBudget = s.dailyAllowance > 0
  const over = s.todayRemaining < 0

  /**
   * 2026-12-11 Benson：大字改成「這個月還能花」。原本大字是今天的額度，rollover 下前幾天花快了
   * 就變成紅色「累積超支 $2,764」，下面卻寫剩餘可用 $3,047，一眼看過去像錢不夠了。
   * 今天的額度降成第二排小字。環＝本月零用錢用掉多少，顏色看有沒有花得比日子過得快。
   */
  const monthOver = s.allowanceLeft < 0
  const usedShare = s.allowanceTotal > 0 ? Math.max(0, s.allowanceTotal - s.allowanceLeft) / s.allowanceTotal : 0
  const timeShare = s.totalDays > 0 ? s.dayIndex / s.totalDays : 1
  const pace = timeShare > 0 ? usedShare / timeShare : 0
  const monthColor = monthOver || pace > 1.2 ? 'var(--bad)' : pace > 1 ? 'var(--warn)' : 'var(--ok)'

  /** 這週（週一到今天）花了多少：今天還沒記帳時，首頁那格改顯示這個 */
  const week = useMemo(() => {
    const dow = (parseISODate(t).getDay() + 6) % 7 // 週一＝0
    const from = addDays(t, -dow)
    const list = data.txns.filter((x) => x.type === 'expense' && x.date >= from && x.date <= t)
    return { total: list.reduce((n, x) => n + x.amount, 0), count: list.length }
  }, [data.txns, t])

  /**
   * How much of today's allowance is used up, for the ring's colour.
   *
   * Not simply spentToday / todayBudget: with rollover on, an earlier
   * overspend makes todayBudget itself negative, and then today's zero
   * spending divides out to 0% and paints the ring green while the number
   * inside it reads 今天超支. Once the budget is gone the day starts over the
   * line regardless of what has been spent since.
   */
  const progress = !hasBudget
    ? 0
    : s.todayBudget > 0
      ? s.spentToday / s.todayBudget
      : over
        ? 1.4
        : 1
  const color = hasBudget ? budgetColor(progress) : 'var(--brand)'

  return (
    <div className="px-4 pb-6 space-y-4">
      {/* 頂列：日期＋備份 chip 合成一行，取代原本「首頁」＋日期兩行。 */}
      <div className="flex items-center gap-2 pt-3 pb-1 min-h-11">
        <div className="flex-1 text-[17px] font-bold">
          {md} <span className="text-muted font-semibold">{weekday}</span>
        </div>
        <BackupChip onOpen={() => setBackupOpen(true)} />
        {/* 設定從分頁列移到這裡（2026-10-01，分頁列讓位給「分配」），iPhone App 常見的位置 */}
        <button
          onClick={() => push('/settings')}
          aria-label="設定"
          className="w-11 h-11 -mr-2 shrink-0 grid place-items-center rounded-full text-muted active:bg-surface2"
        >
          <IconGear className="w-6 h-6" />
        </button>
      </div>
      <BackupPanel open={backupOpen} onClose={() => setBackupOpen(false)} />

      {/* 今日卡：大字＝這個月還能花（2026-12-11 改），第二排＝今天的額度與本月零用錢 */}
      <div className={`rounded-[22px] transition-colors ${hasBudget && monthOver ? 'bg-tint-bad' : 'bg-surface'}`}>
        <div className="flex items-center gap-3 px-4 pt-4 pb-3.5">
          <div className="flex-1 min-w-0">
            {hasBudget ? (
              <>
                <div className="text-[13px] text-muted font-semibold">
                  {monthOver ? '這個月超支' : '這個月還能花'}
                </div>
                <div
                  className="text-[44px] font-extrabold leading-none tnum mt-0.5"
                  style={{ color: monthOver ? 'var(--bad)' : undefined }}
                >
                  {money(Math.abs(s.allowanceLeft), sym)}
                </div>
                <div className="text-xs text-muted mt-2 tnum">
                  {s.daysLeft > 0 ? (
                    <>
                      剩 {s.daysLeft} 天 · 每天 <b className="text-ink font-bold">{money(s.suggestedDaily, sym)}</b>
                    </>
                  ) : (
                    <>本期結束</>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-[13px] text-muted font-semibold">今天已花</div>
                <div className="text-[44px] font-extrabold leading-none tnum mt-0.5">
                  {money(s.spentToday, sym)}
                </div>
                <div className="text-xs text-faint mt-2">尚未設定額度</div>
              </>
            )}
          </div>
          <Ring progress={hasBudget ? usedShare : 0} color={hasBudget ? monthColor : color} size={62} stroke={6}>
            <span className="text-[12px] font-bold tnum">{hasBudget ? `${Math.round(usedShare * 100)}%` : '💳'}</span>
          </Ring>
        </div>

        {hasBudget && (
          <>
            <div className="h-px bg-line mx-4" />
            <div className="flex items-end gap-3 px-4 pt-3 pb-3.5 tnum">
              <div className="flex-1 min-w-0">
                <div className="text-[11.5px] text-muted">{over ? (s.spentToday > 0 ? '今天超支' : '前幾天多花了') : '今天還能花'}</div>
                <div className={`text-[21px] font-extrabold leading-tight mt-0.5 ${over ? 'text-bad' : ''}`}>
                  {money(Math.abs(s.todayRemaining), sym)}
                </div>
              </div>
              <div className="shrink-0 text-right text-xs text-muted leading-[1.7]">
                <div>
                  今天已花 <b className="text-ink font-bold">{money(s.spentToday, sym)}</b>
                </div>
                <div>
                  本月零用錢 <b className="text-ink font-bold">{money(s.allowanceTotal, sym)}</b>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 出國基金（2026-12-11 Benson：放首頁）：剩多少，點進去記存入／拿出 */}
      <FundCards />

      {/* today's records */}
      <div className="bg-surface rounded-3xl p-2">
        <div className="flex items-center justify-between px-2 pt-2 pb-1">
          <span className="font-semibold text-sm">今天的記錄</span>
          <span className="text-xs text-muted tnum">
            {todayTxns.length > 0 ? `${todayTxns.length} 筆` : ''}
          </span>
        </div>
        {todayTxns.length === 0 ? (
          // 2026-12-11 Benson：空的時候改顯示這週花了多少
          <div className="flex items-baseline justify-between px-2 pt-1 pb-3 tnum">
            <span className="text-sm text-muted">這週花了 · {week.count} 筆</span>
            <span className="text-xl font-extrabold">{money(week.total, sym)}</span>
          </div>
        ) : (
          <div>
            {todayTxns.map((x) => (
              <TxnRow
                  key={x.id}
                  txn={x}
                  data={data}
                  onClick={() => onEditTxn(x.id)}
                  onDelete={() => removeTxn(x.id)}
                />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
