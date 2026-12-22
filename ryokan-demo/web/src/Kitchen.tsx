import { TODAY } from './data/inn'
import { adultMeals, childMeals, mealsOf } from './meals'
import { allergyText, dinnerPlace, formatDate, type Reservation } from './reservation'

type Props = { bookings: Reservation[]; waiting: number }

export default function Kitchen({ bookings, waiting }: Props) {
  const meals = mealsOf(bookings, TODAY)
  const care = meals.dinner.filter((r) => r.allergies?.length)

  return (
    <>
      {waiting > 0 && <p className="alert">確認していない電話・メールが{waiting}件あります。この表にはまだ入っていません。</p>}

      <p>{formatDate(TODAY)}の夕食</p>
      <p className="figure-number">
        {meals.dinnerAdults + meals.dinnerChildren}
        <small>人分</small>
      </p>
      <p className="sub">
        大人の料理{meals.dinnerAdults}・お子様料理{meals.dinnerChildren}　／　翌朝の朝食
        {meals.breakfastAdults + meals.breakfastChildren}人分
      </p>

      <div className="actions">
        <button type="button" className="button" onClick={() => window.print()}>
          印刷する
        </button>
      </div>

      <h2>アレルギー・苦手のあるお客様</h2>
      <ul className="care">
        {care.map((r) => (
          <li key={r.id}>
            <strong>{allergyText(r)}</strong>
            {r.name} 様　{r.dinner.time || '時間未定'}　{r.room || '部屋未定'}
          </li>
        ))}
      </ul>

      <h2>夕食の一覧</h2>
      <div className="sheet" role="region" aria-label="夕食の一覧表" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {['時間', '代表者', '部屋', '場所', '大人の料理', 'お子様料理', 'アレルギー・苦手'].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {meals.dinner.map((r) => (
              <tr key={r.id}>
                <td className={r.dinner.time ? undefined : 'check'}>{r.dinner.time || '未定'}</td>
                <td>{r.name}</td>
                <td>{r.room || '未定'}</td>
                <td>{dinnerPlace(r)}</td>
                <td className="number">{adultMeals(r)}</td>
                <td className="number">{childMeals(r)}</td>
                <td>{allergyText(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
