/** A shared day in Japan. No network or device location is needed. */
export function todayInJapan(now = Date.now()) {
  const date = new Date(now + 9 * 60 * 60 * 1000)
  const year = date.getUTCFullYear(), month = date.getUTCMonth() + 1, day = date.getUTCDate()
  return {
    label: month + '月' + day + '日',
    seed: year * 10000 + month * 100 + day,
  }
}
