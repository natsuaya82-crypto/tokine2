import { SEED } from './data/seed'
import type { Reservation } from './reservation'

const KEY = 'midoriya-ledger-v1'

export function loadLedger(): Reservation[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (Array.isArray(saved)) return saved
  } catch {
    // 読めないときは最初のサンプルから始める
  }
  return SEED
}

/** 保存できたら true。 */
export function saveLedger(ledger: Reservation[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(ledger))
    return true
  } catch {
    return false
  }
}
