import { DINING_ROOMS, IN_ROOM_ROOMS } from './data/inn'

export type Allergy = {
  food: string
  count: number | null
  note: string
}

/** 予約1件。空文字と null は「まだ分からない」。 */
export type Reservation = {
  id: string
  reservationNo: string
  source: string
  stayDate: string // YYYY-MM-DD
  nights: number | null
  name: string
  kana: string
  phone: string
  prefecture: string
  room: string
  adults: number | null
  children: { adultMeal: number; childMeal: number; noMeal: number }
  dinner: { served: boolean | null; time: string }
  breakfast: boolean | null
  allergies: Allergy[] | null // [] は「なし」、null は「未記入」
  arrival: string
  total: number | null
  remarks: string
  checks: Check[]
}

export type Field = Exclude<keyof Reservation, 'id' | 'checks'>
export type Check = { field: Field; reason: string }

export const FIELD_LABELS: Record<Field, string> = {
  reservationNo: '予約番号',
  source: '経路',
  stayDate: '宿泊日',
  nights: '泊数',
  name: '代表者氏名',
  kana: 'フリガナ',
  phone: '電話',
  prefecture: '都道府県',
  room: '部屋',
  adults: '大人',
  children: '子ども',
  dinner: '夕食',
  breakfast: '朝食',
  allergies: 'アレルギー・苦手',
  arrival: '到着予定時刻',
  total: '合計金額',
  remarks: '備考',
}

export function childCount({ children: c }: Reservation): number {
  return c.adultMeal + c.childMeal + c.noMeal
}

/** 夕食の場所は部屋で決まるので、保存せず毎回ここで求める。 */
export function dinnerPlace(r: Reservation): '' | '部屋食' | '食事処' | '未定' {
  if (!r.dinner.served) return ''
  if (IN_ROOM_ROOMS.includes(r.room)) return '部屋食'
  if (DINING_ROOMS.includes(r.room)) return '食事処'
  return '未定'
}

function isFilled(r: Reservation, field: Field): boolean {
  if (field === 'dinner') return r.dinner.served === false || (r.dinner.served === true && r.dinner.time !== '')
  if (field === 'allergies') return r.allergies !== null && r.allergies.every((a) => a.food.trim() !== '')
  const value = r[field]
  return typeof value === 'string' ? value.trim() !== '' : value !== null
}

/** 直して埋まった項目を除いた、まだ残っている要確認。 */
export function remainingChecks(before: Reservation, after: Reservation): Check[] {
  return before.checks.filter(({ field }) => {
    const changed = JSON.stringify(before[field]) !== JSON.stringify(after[field])
    return !(changed && isFilled(after, field))
  })
}

/** 同じ宿泊日・同じ名前の予約のid。名前の空白と全角半角の違いは無視する。 */
export function duplicateIds(list: Reservation[]): Set<string> {
  const groups = new Map<string, string[]>()
  for (const r of list) {
    const name = r.name.normalize('NFKC').replace(/\s/g, '')
    if (!name) continue
    const key = `${r.stayDate} ${name}`
    groups.set(key, [...(groups.get(key) ?? []), r.id])
  }
  return new Set([...groups.values()].filter((ids) => ids.length > 1).flat())
}

export const yesNo = (value: boolean | null) => (value === null ? '' : value ? 'あり' : 'なし')

export function allergyText({ allergies }: Reservation): string {
  if (!allergies) return ''
  if (allergies.length === 0) return 'なし'
  return allergies
    .map((a) => a.food + (a.count ? `（${a.count}名）` : '') + (a.note ? ` ${a.note}` : ''))
    .join('、')
}

export function childrenText({ children: c }: Reservation): string {
  const parts = [
    c.adultMeal && `${c.adultMeal}名（大人と同じ料理）`,
    c.childMeal && `${c.childMeal}名（お子様料理）`,
    c.noMeal && `${c.noMeal}名（食事なし）`,
  ].filter(Boolean)
  return parts.join('、') || 'なし'
}

export function dinnerText({ dinner }: Reservation): string {
  return dinner.served ? `あり　${dinner.time || '時間未定'}` : yesNo(dinner.served)
}

export function formatDate(date: string, withYear = false): string {
  const [y, m, d] = date.split('-').map(Number)
  const weekday = '日月火水木金土'[new Date(y, m - 1, d).getDay()]
  return `${withYear ? `${y}年` : ''}${m}月${d}日（${weekday}）`
}
