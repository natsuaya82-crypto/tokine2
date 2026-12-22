import { useState } from 'react'
import { INN_NAME } from './data/inn'
import { SYSTEM } from './data/system'
import Handover from './Handover'
import Home from './Home'
import Inbox from './Inbox'
import Kitchen from './Kitchen'
import { INITIAL, loadEntries, saveEntries, type Entry } from './storage'

const SCREENS = ['ホーム', '電話・メール', '調理場の食事表', 'システムへ渡す'] as const
export type Screen = (typeof SCREENS)[number]

export default function App() {
  const [screen, setScreen] = useState<Screen>('ホーム')
  const [entries, setEntries] = useState(loadEntries)
  const [saveFailed, setSaveFailed] = useState(false)

  function update(next: Entry[]) {
    setEntries(next)
    setSaveFailed(!saveEntries(next))
  }

  // 宿のシステムの予約に、確認が済んだ変更と新しい予約を重ねる
  const confirmed = entries.filter((e) => e.done).map((e) => e.reading)
  const bookings = [
    ...SYSTEM.map((r) => confirmed.find((c) => c.id === r.id) ?? r),
    ...confirmed.filter((c) => !SYSTEM.some((r) => r.id === c.id)),
  ]
  const waiting = entries.length - confirmed.length

  function open(next: Screen) {
    setScreen(next)
    window.scrollTo(0, 0)
  }

  return (
    <div className="app">
      <nav className="nav">
        {SCREENS.map((name) => (
          <button
            key={name}
            type="button"
            aria-current={name === screen ? 'page' : undefined}
            onClick={() => open(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      <main className="main">
        {saveFailed && <p className="alert">このブラウザに保存できませんでした。閉じると確認した内容が消えます。</p>}
        {screen === 'ホーム' ? (
          <Home bookings={bookings} waiting={waiting} onReset={() => update(INITIAL)} onOpen={open} />
        ) : (
          <>
            <p className="inn">{INN_NAME}</p>
            <h1>{screen}</h1>
            {screen === '電話・メール' && (
              <Inbox entries={entries} bookings={bookings} onChange={update} onOpen={open} />
            )}
            {screen === '調理場の食事表' && <Kitchen bookings={bookings} waiting={waiting} />}
            {screen === 'システムへ渡す' && <Handover entries={entries} onChange={update} />}
          </>
        )}
      </main>
    </div>
  )
}
