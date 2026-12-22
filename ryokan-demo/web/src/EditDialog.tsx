import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DINING_ROOMS, DINNER_TIMES, IN_ROOM_ROOMS } from './data/inn'
import { dinnerPlace, FIELD_LABELS, remainingChecks, yesNo, type Allergy, type Field, type Reservation } from './reservation'

type Props = {
  reservation: Reservation
  onSave: (next: Reservation) => void
  onClose: () => void
}

const CHILD_KINDS = [
  ['adultMeal', '大人と同じ料理'],
  ['childMeal', 'お子様料理'],
  ['noMeal', '食事なし'],
] as const

/** ふだんは畳んでおく項目。 */
const MORE_FIELDS = ['kana', 'phone', 'prefecture', 'source', 'reservationNo', 'total'] as const

const toNumber = (text: string) => (text === '' ? null : Number(text))
const fromYesNo = (text: string) => (text === '' ? null : text === 'あり')

function YesNoOptions() {
  return (
    <>
      <option value="">未記入</option>
      <option>あり</option>
      <option>なし</option>
    </>
  )
}

export default function EditDialog({ reservation, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(reservation)
  const checks = remainingChecks(reservation, draft)
  const [moreOpen] = useState(() => checks.some((c) => MORE_FIELDS.some((f) => f === c.field)))

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  const set = (patch: Partial<Reservation>) => setDraft((d) => ({ ...d, ...patch }))

  /** 見出しつきの1項目。要確認なら黄色にして理由を添える。 */
  function field(name: Field, input: ReactNode) {
    // 夕食が「あり」のときは、隣の「夕食の時間」のほうに出す
    const check = checks.find((c) => c.field === name && !(name === 'dinner' && draft.dinner.served))
    return (
      <div className={`field${check ? ' field-check' : ''}`}>
        <label>
          <span>{FIELD_LABELS[name]}</span>
          {input}
        </label>
        {check && <p className="reason">要確認：{check.reason}</p>}
      </div>
    )
  }

  function setAllergy(index: number, patch: Partial<Allergy>) {
    set({ allergies: (draft.allergies ?? []).map((a, i) => (i === index ? { ...a, ...patch } : a)) })
  }

  const newAllergy: Allergy = { food: '', count: null, note: '' }
  const place = dinnerPlace(draft)
  const dinnerCheck = checks.find((c) => c.field === 'dinner')
  const childrenCheck = checks.find((c) => c.field === 'children')

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="edit-title" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave({ ...draft, checks })
        }}
      >
        <h2 id="edit-title">{reservation.name || '名前なし'} 様の予約</h2>

        <div className="dialog-body">
          <section>
            <h3>宿泊</h3>
            <div className="fields">
              {field('name', <input value={draft.name} onChange={(e) => set({ name: e.target.value })} />)}
              {field(
                'room',
                <select value={draft.room} onChange={(e) => set({ room: e.target.value })}>
                  <option value="">未定</option>
                  <optgroup label="1階">
                    {DINING_ROOMS.map((room) => (
                      <option key={room}>{room}</option>
                    ))}
                  </optgroup>
                  <optgroup label="2階">
                    {IN_ROOM_ROOMS.map((room) => (
                      <option key={room}>{room}</option>
                    ))}
                  </optgroup>
                </select>,
              )}
              {field(
                'stayDate',
                <input type="date" required value={draft.stayDate} onChange={(e) => set({ stayDate: e.target.value })} />,
              )}
              {field(
                'nights',
                <input
                  type="number"
                  min={1}
                  value={draft.nights ?? ''}
                  onChange={(e) => set({ nights: toNumber(e.target.value) })}
                />,
              )}
              {field(
                'arrival',
                <input type="time" value={draft.arrival} onChange={(e) => set({ arrival: e.target.value })} />,
              )}
              {field(
                'adults',
                <input
                  type="number"
                  min={0}
                  value={draft.adults ?? ''}
                  onChange={(e) => set({ adults: toNumber(e.target.value) })}
                />,
              )}
            </div>
          </section>

          <section className={childrenCheck ? 'field-check' : undefined}>
            <h3>子どもの人数</h3>
            {childrenCheck && <p className="reason">要確認：{childrenCheck.reason}</p>}
            <div className="fields fields-3">
              {CHILD_KINDS.map(([kind, label]) => (
                <div className="field" key={kind}>
                  <label>
                    <span>{label}</span>
                    <input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={draft.children[kind] || ''}
                      onChange={(e) => set({ children: { ...draft.children, [kind]: Number(e.target.value) } })}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3>食事</h3>
            <div className="fields">
              {field(
                'dinner',
                <select
                  value={yesNo(draft.dinner.served)}
                  onChange={(e) => {
                    const served = fromYesNo(e.target.value)
                    set({ dinner: { served, time: served ? draft.dinner.time : '' } })
                  }}
                >
                  <YesNoOptions />
                </select>,
              )}
              {draft.dinner.served && (
                <div className={dinnerCheck ? 'field field-check' : 'field'}>
                  <label>
                    <span>夕食の時間</span>
                    <select
                      value={draft.dinner.time}
                      onChange={(e) => set({ dinner: { served: true, time: e.target.value } })}
                    >
                      <option value="">未定</option>
                      {DINNER_TIMES.map((time) => (
                        <option key={time}>{time}</option>
                      ))}
                    </select>
                  </label>
                  {dinnerCheck && <p className="reason">要確認：{dinnerCheck.reason}</p>}
                  <p className="sub">場所：{place}</p>
                </div>
              )}
              {field(
                'breakfast',
                <select
                  value={yesNo(draft.breakfast)}
                  onChange={(e) => set({ breakfast: fromYesNo(e.target.value) })}
                >
                  <YesNoOptions />
                </select>,
              )}
              {field(
                'allergies',
                <select
                  value={yesNo(draft.allergies && draft.allergies.length > 0)}
                  onChange={(e) => {
                    const has = fromYesNo(e.target.value)
                    set({ allergies: has === null ? null : has ? [newAllergy] : [] })
                  }}
                >
                  <YesNoOptions />
                </select>,
              )}
            </div>

            {draft.allergies?.map((allergy, i) => (
              <div className="allergy" key={i}>
                <label>
                  <span>食材</span>
                  <input required value={allergy.food} onChange={(e) => setAllergy(i, { food: e.target.value })} />
                </label>
                <label>
                  <span>何人</span>
                  <input
                    type="number"
                    min={1}
                    value={allergy.count ?? ''}
                    onChange={(e) => setAllergy(i, { count: toNumber(e.target.value) })}
                  />
                </label>
                <label className="allergy-note">
                  <span>内容</span>
                  <input value={allergy.note} onChange={(e) => setAllergy(i, { note: e.target.value })} />
                </label>
                <button
                  type="button"
                  className="button"
                  onClick={() => set({ allergies: (draft.allergies ?? []).filter((_, j) => j !== i) })}
                >
                  消す
                </button>
              </div>
            ))}
            {!!draft.allergies?.length && (
              <button
                type="button"
                className="button"
                onClick={() => set({ allergies: [...(draft.allergies ?? []), newAllergy] })}
              >
                もう1件足す
              </button>
            )}
          </section>

          <section>
            {field(
              'remarks',
              <textarea rows={2} value={draft.remarks} onChange={(e) => set({ remarks: e.target.value })} />,
            )}
          </section>

          <details open={moreOpen}>
            <summary>連絡先・予約番号・金額</summary>
            <div className="fields">
              {MORE_FIELDS.map((name) => (
                <div key={name}>
                  {field(
                    name,
                    name === 'total' ? (
                      <input
                        inputMode="numeric"
                        value={draft.total ?? ''}
                        onChange={(e) =>
                          set({ total: toNumber(e.target.value.normalize('NFKC').replace(/\D/g, '')) })
                        }
                      />
                    ) : (
                      <input value={draft[name]} onChange={(e) => set({ [name]: e.target.value })} />
                    ),
                  )}
                </div>
              ))}
            </div>
          </details>
        </div>

        <footer className="dialog-foot">
          <button type="button" className="button" onClick={onClose}>
            やめる
          </button>
          <button type="submit" className="button button-main">
            保存する
          </button>
        </footer>
      </form>
    </dialog>
  )
}
