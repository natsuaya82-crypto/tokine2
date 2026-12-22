import { useState } from 'react'
import type { Screen } from './App'
import { INBOX } from './data/inbox'
import { SYSTEM } from './data/system'
import EditDialog from './EditDialog'
import {
  allergyText,
  childrenText,
  dinnerText,
  duplicateIds,
  FIELD_LABELS,
  formatDate,
  yesNo,
  type Field,
  type Reservation,
} from './reservation'
import type { Entry } from './storage'

type Props = {
  entries: Entry[]
  bookings: Reservation[]
  onChange: (next: Entry[]) => void
  onOpen: (screen: Screen) => void
}

const ROWS: [Field, (r: Reservation) => string][] = [
  ['name', (r) => r.name],
  ['stayDate', (r) => formatDate(r.stayDate) + (r.nights ? `　${r.nights}泊` : '')],
  ['adults', (r) => (r.adults === null ? '' : `${r.adults}名`)],
  ['children', childrenText],
  ['arrival', (r) => r.arrival],
  ['dinner', dinnerText],
  ['breakfast', (r) => yesNo(r.breakfast)],
  ['allergies', allergyText],
  ['room', (r) => r.room],
  ['phone', (r) => r.phone],
  ['remarks', (r) => r.remarks],
]

export default function Inbox({ entries, bookings, onChange, onOpen }: Props) {
  const [editing, setEditing] = useState(false)
  const index = entries.findIndex((e) => !e.done)
  const entry = entries[index]
  const message = INBOX.find((m) => m.id === entry?.id)

  if (!entry || !message) {
    return (
      <>
        <p>届いた{entries.length}件は、すべて確認しました。</p>
        <div className="actions">
          <button type="button" className="button button-main" onClick={() => onOpen('調理場の食事表')}>
            調理場の食事表を見る
          </button>
          <button type="button" className="button" onClick={() => onOpen('システムへ渡す')}>
            システムへ渡す
          </button>
        </div>
      </>
    )
  }

  const reading = entry.reading
  const before = SYSTEM.find((r) => r.id === reading.id)
  // 変更のときは、変わった項目だけを見せる
  const rows = before
    ? ROWS.filter(([, text]) => text(before) !== text(reading))
    : ROWS.filter(([field, text]) => text(reading) || reading.checks.some((c) => c.field === field))
  const duplicate = !before && duplicateIds([...bookings, reading]).has(reading.id)

  const replace = (patch: Partial<Entry>) =>
    onChange(entries.map((e) => (e.id === entry.id ? { ...e, ...patch } : e)))

  return (
    <>
      <p className="sub">
        {entries.length}件のうち{index + 1}件目
      </p>

      <div className="reading">
        <section>
          <h2>届いた{message.kind}</h2>
          <p className="original">{message.text.trim()}</p>
        </section>

        <section>
          <h2>{before ? `${before.name} 様の予約の変更` : '読み取った新しい予約'}</h2>
          {duplicate && <p className="alert">重複かもしれません。同じ日に同じ名前の予約があります。</p>}
          <dl className="result">
            {rows.map(([field, text]) => {
              const check = reading.checks.find((c) => c.field === field)
              return (
                <div key={field} className={check ? 'check' : undefined}>
                  <dt>{FIELD_LABELS[field]}</dt>
                  <dd>
                    {before ? (
                      <span className="change">
                        {text(before) || '未記入'} → {text(reading) || '未記入'}
                      </span>
                    ) : (
                      text(reading)
                    )}
                    {check && <p className="reason">要確認：{check.reason}</p>}
                  </dd>
                </div>
              )
            })}
          </dl>
          <div className="actions">
            <button
              type="button"
              className="button button-main"
              onClick={() => {
                replace({ done: true })
                window.scrollTo(0, 0)
              }}
            >
              この内容でよい
            </button>
            <button type="button" className="button" onClick={() => setEditing(true)}>
              直す
            </button>
          </div>
        </section>
      </div>
      <p className="sub">このデモの読み取り結果は、あらかじめ用意したものです。</p>

      {editing && (
        <EditDialog
          reservation={reading}
          onSave={(next) => {
            replace({ reading: next })
            setEditing(false)
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  )
}
