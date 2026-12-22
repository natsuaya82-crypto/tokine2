import { useState } from 'react'
import { TODAY } from './data/inn'
import EditDialog from './EditDialog'
import { childCount, dinnerPlace, duplicateIds, formatDate, type Field, type Reservation } from './reservation'

type Props = {
  ledger: Reservation[]
  onChange: (next: Reservation[]) => void
}

/** 表の列。fields のどれかに要確認があれば、そのマスを黄色にする。 */
type Column = {
  label: string
  fields: Field[]
  text: (r: Reservation) => string
  number?: boolean
}

const yesNo = (value: boolean | null) => (value === null ? '' : value ? 'あり' : 'なし')

function allergyText({ allergies }: Reservation): string {
  if (!allergies) return ''
  if (allergies.length === 0) return 'なし'
  return allergies
    .map((a) => a.food + (a.count ? `（${a.count}名）` : '') + (a.note ? ` ${a.note}` : ''))
    .join('、')
}

const DATE_COLUMN: Column = { label: '宿泊日', fields: ['stayDate'], text: (r) => formatDate(r.stayDate) }

const COLUMNS: Column[] = [
  { label: '大人', fields: ['adults'], text: (r) => String(r.adults ?? ''), number: true },
  { label: '子ども', fields: ['children'], text: (r) => String(childCount(r)), number: true },
  { label: '到着', fields: ['arrival'], text: (r) => r.arrival },
  { label: '夕食', fields: ['dinner'], text: (r) => (r.dinner.served && r.dinner.time) || yesNo(r.dinner.served) },
  { label: '夕食の場所', fields: [], text: dinnerPlace },
  { label: '朝食', fields: ['breakfast'], text: (r) => yesNo(r.breakfast) },
  { label: 'アレルギー・苦手', fields: ['allergies'], text: allergyText },
  { label: '経路', fields: ['source'], text: (r) => r.source },
]

/** 表に列がない項目の要確認は、代表者のマスに出す。 */
const SHOWN = new Set<Field>(['room', 'name', ...[DATE_COLUMN, ...COLUMNS].flatMap((c) => c.fields)])

export default function Ledger({ ledger, onChange }: Props) {
  const [date, setDate] = useState(TODAY) // 空は「すべての日」
  const [editing, setEditing] = useState<Reservation | null>(null)
  const [message, setMessage] = useState('')

  const rows = ledger.filter((r) => !date || r.stayDate === date)
  const duplicates = duplicateIds(ledger)
  const columns = date ? COLUMNS : [DATE_COLUMN, ...COLUMNS]

  function changeDate(next: string) {
    setDate(next)
    setMessage('')
  }

  function save(next: Reservation) {
    onChange(ledger.map((r) => (r.id === next.id ? next : r)))
    setEditing(null)
    const moved = date && next.stayDate !== date
    setMessage(moved ? `保存しました。この予約は${formatDate(next.stayDate)}に移りました。` : '保存しました。')
  }

  return (
    <>
      <div className="filter">
        <label>
          宿泊日
          <input type="date" value={date} onChange={(e) => changeDate(e.target.value)} />
        </label>
        <button type="button" className="button" onClick={() => changeDate(date ? '' : TODAY)}>
          {date ? 'すべての日' : '今日だけ'}
        </button>
      </div>

      <p className="sub" role="status">
        {date ? formatDate(date) : 'すべての日'}　{rows.length}件{message && `　${message}`}
      </p>

      {rows.length === 0 ? (
        <p>この日の予約はありません。</p>
      ) : (
        <>
          <div className="sheet" role="region" aria-label="宿泊台帳の表" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">部屋</th>
                  <th scope="col">代表者</th>
                  {columns.map((c) => (
                    <th key={c.label} scope="col">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const flagged = (fields: Field[]) => r.checks.some((c) => fields.includes(c.field))
                  const nameFlagged = r.checks.some((c) => c.field === 'name' || !SHOWN.has(c.field))
                  const duplicate = duplicates.has(r.id)
                  return (
                    <tr key={r.id} className={duplicate ? 'duplicate' : undefined} onClick={() => setEditing(r)}>
                      <td className={flagged(['room']) ? 'check' : undefined}>
                        {r.room || (flagged(['room']) && '要確認')}
                      </td>
                      <td className={nameFlagged ? 'check' : undefined}>
                        <button type="button" className="row-button">
                          {r.name || '（名前なし）'}
                        </button>
                        {duplicate && <strong className="duplicate-note">重複かもしれません</strong>}
                      </td>
                      {columns.map((c) => {
                        const check = flagged(c.fields)
                        const className = [check && 'check', c.number && 'number'].filter(Boolean).join(' ')
                        return (
                          <td key={c.label} className={className || undefined}>
                            {c.text(r) || (check && '要確認')}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="sub">行を押すと、中身を直せます。</p>
        </>
      )}

      {editing && (
        <EditDialog key={editing.id} reservation={editing} onSave={save} onClose={() => setEditing(null)} />
      )}
    </>
  )
}
