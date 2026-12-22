import { useState } from 'react'
import { INN_NAME } from './data/inn'
import { SEED } from './data/seed'
import Home from './Home'
import Ledger from './Ledger'
import type { Reservation } from './reservation'
import { loadLedger, saveLedger } from './storage'

const SCREENS = ['ホーム', '予約の取り込み', '宿泊台帳', '今日の帳票'] as const
type Screen = (typeof SCREENS)[number]

export default function App() {
  const [screen, setScreen] = useState<Screen>('ホーム')
  const [ledger, setLedger] = useState(loadLedger)
  const [saveFailed, setSaveFailed] = useState(false)

  function update(next: Reservation[]) {
    setLedger(next)
    setSaveFailed(!saveLedger(next))
  }

  return (
    <div className="app">
      <nav className="nav">
        {SCREENS.map((name) => (
          <button
            key={name}
            type="button"
            aria-current={name === screen ? 'page' : undefined}
            onClick={() => setScreen(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      <main className="main">
        {saveFailed && <p className="alert">このブラウザに保存できませんでした。閉じると直した内容が消えます。</p>}
        {screen === 'ホーム' ? (
          <Home ledger={ledger} onReset={() => update(SEED)} onOpenLedger={() => setScreen('宿泊台帳')} />
        ) : (
          <>
            <p className="inn">{INN_NAME}</p>
            <h1>{screen}</h1>
            {screen === '宿泊台帳' ? <Ledger ledger={ledger} onChange={update} /> : <p>準備中</p>}
          </>
        )}
      </main>
    </div>
  )
}
