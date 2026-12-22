import { INBOX } from './data/inbox'
import type { Reservation } from './reservation'

const KEY = 'midoriya-demo-v2'

/** 届いた1件ごとの、読み取り結果（直した後）と確認が済んだか。 */
export type Entry = { id: string; reading: Reservation; done: boolean }

export const INITIAL: Entry[] = INBOX.map(({ id, reading }) => ({ id, reading, done: false }))

export function loadEntries(): Entry[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (Array.isArray(saved)) return saved
  } catch {
    // 読めないときは最初のサンプルから始める
  }
  return INITIAL
}

/** 保存できたら true。 */
export function saveEntries(entries: Entry[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries))
    return true
  } catch {
    return false
  }
}
