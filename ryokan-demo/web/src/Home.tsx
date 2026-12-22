import type { Screen } from './App'
import { INN_NAME, TODAY } from './data/inn'
import { mealsOf } from './meals'
import { formatDate, type Reservation } from './reservation'

type Props = {
  bookings: Reservation[]
  waiting: number
  onReset: () => void
  onOpen: (screen: Screen) => void
}

export default function Home({ bookings, waiting, onReset, onOpen }: Props) {
  const { dinnerAdults, dinnerChildren } = mealsOf(bookings, TODAY)

  function reset() {
    if (window.confirm('最初のサンプルに戻します。確認した内容は消えます。')) onReset()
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

      <section className={waiting > 0 ? 'figure figure-check' : 'figure'}>
        <h2>まだ打ち込んでいない電話・メール</h2>
        <p className="figure-number">
          {waiting}
          <small>件</small>
        </p>
      </section>

      <section className="figure">
        <h2>今日の夕食</h2>
        <p className="figure-number">
          {dinnerAdults + dinnerChildren}
          <small>人分</small>
        </p>
        <p className="sub">
          大人の料理{dinnerAdults}・お子様料理{dinnerChildren}
        </p>
      </section>

      {waiting > 0 ? (
        <button type="button" className="button button-main" onClick={() => onOpen('電話・メール')}>
          電話・メールを確認する
        </button>
      ) : (
        <button type="button" className="button button-main" onClick={() => onOpen('調理場の食事表')}>
          調理場の食事表を見る
        </button>
      )}
    </>
  )
}
