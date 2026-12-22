import { useEffect, useState } from 'react'

const SCREENS = ['ホーム', '予約の取り込み', '宿泊台帳', '今日の帳票'] as const
type Screen = (typeof SCREENS)[number]

export default function App() {
  const [screen, setScreen] = useState<Screen>('ホーム')
  const [api, setApi] = useState<'確認中' | 'つながっています' | 'つながりません'>('確認中')

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setApi(r.ok ? 'つながっています' : 'つながりません'))
      .catch(() => setApi('つながりません'))
  }, [])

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
        <p className="inn">みどり屋</p>
        <h1>{screen}</h1>
        {screen === 'ホーム' ? (
          <>
            <p>2027年1月16日（土）</p>
            <p>サーバー：{api}</p>
          </>
        ) : (
          <p>準備中</p>
        )}
      </main>
    </div>
  )
}
