import type { Reservation } from '../reservation'
import email1 from './email-1.txt?raw'
import phone1 from './phone-1.txt?raw'
import phone2 from './phone-2.txt?raw'
import { blank, SYSTEM } from './system'

export type Message = {
  id: string
  kind: '電話メモ' | 'メール'
  text: string
  /** 読み取り結果。idが宿のシステムの予約と同じなら「変更」、なければ「新しい予約」。 */
  reading: Reservation
}

/** 届いた電話メモとメール。読み取り結果は用意したもので、AIはまだつないでいない。 */
export const INBOX: Message[] = [
  {
    id: 'phone-1',
    kind: '電話メモ',
    text: phone1,
    reading: {
      ...blank,
      id: 'phone-1',
      source: '電話',
      nights: 1,
      name: 'わたなべ',
      phone: '000-0000-0005',
      adults: 2,
      dinner: { served: true, time: '18:30' },
      breakfast: true,
      allergies: [{ food: '生の魚', count: 1, note: '火を通せばOK' }],
      arrival: '17:00',
      remarks: '到着は17時すぎ。結婚記念日',
    },
  },
  {
    id: 'phone-2',
    kind: '電話メモ',
    text: phone2,
    reading: { ...SYSTEM.find((r) => r.id === 'R-1001')!, arrival: '16:00' },
  },
  {
    id: 'email-1',
    kind: 'メール',
    text: email1,
    reading: {
      ...blank,
      id: 'email-1',
      source: 'メール',
      nights: 1,
      name: '伊藤 さやか',
      phone: '000-0000-0006',
      adults: 2,
      children: { adultMeal: 0, childMeal: 1, noMeal: 0 },
      dinner: { served: true, time: '' },
      breakfast: true,
      allergies: [{ food: 'そば', count: 1, note: '' }],
      arrival: '16:00',
      remarks: '車で来館。子どもは小学生',
      checks: [{ field: 'dinner', reason: '夕食の時間が書かれていません' }],
    },
  },
]
