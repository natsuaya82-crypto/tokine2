import type { Reservation } from './reservation'

export const adultMeals = (r: Reservation) => (r.adults ?? 0) + r.children.adultMeal
export const childMeals = (r: Reservation) => r.children.childMeal

const sum = (list: Reservation[], count: (r: Reservation) => number) => list.reduce((n, r) => n + count(r), 0)

/** その日の宿泊分の食事。夕食は時間の早い順で、時間未定は最後。 */
export function mealsOf(bookings: Reservation[], date: string) {
  const guests = bookings.filter((r) => r.stayDate === date)
  const dinner = guests
    .filter((r) => r.dinner.served)
    .sort((a, b) => (a.dinner.time || '99').localeCompare(b.dinner.time || '99'))
  const breakfast = guests.filter((r) => r.breakfast)
  return {
    dinner,
    dinnerAdults: sum(dinner, adultMeals),
    dinnerChildren: sum(dinner, childMeals),
    breakfastAdults: sum(breakfast, adultMeals),
    breakfastChildren: sum(breakfast, childMeals),
  }
}
