import { INN_NAME, TODAY } from './data/inn'
import { childCount, formatDate, type Reservation } from './reservation'

type Props = {
  ledger: Reservation[]
  onReset: () => void
  onOpenLedger: () => void
}

export default function Home({ ledger, onReset, onOpenLedger }: Props) {
  const arrivals = ledger.filter((r) => r.stayDate === TODAY)
  const adults = arrivals.reduce((sum, r) => sum + (r.adults ?? 0), 0)
  const children = arrivals.reduce((sum, r) => sum + childCount(r), 0)
  const unchecked = ledger.filter((r) => r.checks.length > 0).length

  function reset() {
    if (window.confirm('台帳を最初のサンプルに戻します。直した内容は消えます。')) onReset()
  }

  return (
    <>
      <header className="home-head">
        <div>
          <h1>{INN_NAME}</h1>
          <p>{formatDate(TODAY, true)}</p>
        </div>
        <button type="button" className="button" onClick={reset}>
          サンプルに戻す
        </button>
      </header>

      <section className="figure">
        <h2>今日の到着</h2>
        <p className="figure-number">
          {arrivals.length}
          <small>件</small> {adults + children}
          <small>人</small>
        </p>
        <p className="sub">
          大人{adults}人・子ども{children}人
        </p>
      </section>

      <section className={unchecked > 0 ? 'figure figure-check' : 'figure'}>
        <h2>要確認が残っている予約</h2>
        <p className="figure-number">
          {unchecked}
          <small>件</small>
        </p>
      </section>

      <button type="button" className="button button-main" onClick={onOpenLedger}>
        宿泊台帳を見る
      </button>
    </>
  )
}
