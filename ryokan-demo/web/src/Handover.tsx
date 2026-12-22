import { useState } from 'react'
import { TODAY } from './data/inn'
import { SYSTEM } from './data/system'
import EditDialog from './EditDialog'
import { allergyText, childCount, childrenText, dinnerText, formatDate, yesNo, type Reservation } from './reservation'
import type { Entry } from './storage'

type Props = { entries: Entry[]; onChange: (next: Entry[]) => void }

const isChange = (r: Reservation) => SYSTEM.some((s) => s.id === r.id)

/** 宿のシステムに項目がないことが多い食事とアレルギーは、備考にまとめる。 */
function remarks(r: Reservation): string {
  return [
    r.dinner.served !== null && `夕食：${dinnerText(r)}`,
    r.breakfast !== null && `朝食：${yesNo(r.breakfast)}`,
    childCount(r) > 0 && `子ども：${childrenText(r)}`,
    !!r.allergies?.length && `アレルギー・苦手：${allergyText(r)}`,
    r.remarks,
    ...r.checks.map((c) => `要確認：${c.reason}`),
  ]
    .filter(Boolean)
    .join('／')
}

const CSV_COLUMNS: [string, (r: Reservation) => string | number | null][] = [
  ['区分', (r) => (isChange(r) ? '変更' : '新規')],
  ['予約番号', (r) => r.reservationNo],
  ['経路', (r) => r.source],
  ['宿泊日', (r) => r.stayDate],
  ['泊数', (r) => r.nights],
  ['代表者氏名', (r) => r.name],
  ['フリガナ', (r) => r.kana],
  ['電話番号', (r) => r.phone],
  ['都道府県', (r) => r.prefecture],
  ['部屋', (r) => r.room],
  ['大人', (r) => r.adults],
  ['子供', childCount],
  ['合計金額', (r) => r.total],
  ['到着予定時刻', (r) => r.arrival],
  ['備考', remarks],
]

function download(list: Reservation[]) {
  const quote = (value: string | number | null) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const lines = [
    CSV_COLUMNS.map(([label]) => quote(label)),
    ...list.map((r) => CSV_COLUMNS.map(([, value]) => quote(value(r)))),
  ]
  // 先頭の印は、Excelで開いたときの文字化けを防ぐ
  const blob = new Blob(['\uFEFF' + lines.map((l) => l.join(',')).join('\r\n') + '\r\n'], { type: 'text/csv' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `予約の追加と変更_${TODAY}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function Handover({ entries, onChange }: Props) {
  const [editing, setEditing] = useState<Entry | null>(null)
  const done = entries.filter((e) => e.done)

  if (done.length === 0) return <p>まだありません。電話・メールを確認すると、ここに並びます。</p>

  return (
    <>
      <p>確認が済んだ{done.length}件を、今お使いのシステムに渡します。</p>

      <div className="sheet" role="region" aria-label="システムへ渡す予約の表" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {['区分', '代表者', '宿泊日', '大人', '子ども', '到着', '備考に入る内容'].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {done.map((entry) => {
              const r = entry.reading
              return (
                <tr key={entry.id}>
                  <td>{isChange(r) ? '変更' : '新規'}</td>
                  <td>
                    <button type="button" className="row-button" onClick={() => setEditing(entry)}>
                      {r.name || '（名前なし）'}
                    </button>
                  </td>
                  <td>{formatDate(r.stayDate)}</td>
                  <td className="number">{r.adults}</td>
                  <td className="number">{childCount(r)}</td>
                  <td>{r.arrival}</td>
                  <td className={r.checks.length > 0 ? 'long check' : 'long'}>{remarks(r)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="sub">名前を押すと、中身を直せます。</p>

      <div className="actions">
        <button type="button" className="button button-main" onClick={() => download(done.map((e) => e.reading))}>
          CSVで書き出す
        </button>
      </div>
      <p className="sub">列の名前や並びは、お使いのシステムに合わせて変えます。</p>

      {editing && (
        <EditDialog
          key={editing.id}
          reservation={editing.reading}
          onSave={(next) => {
            onChange(entries.map((e) => (e.id === editing.id ? { ...e, reading: next } : e)))
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
