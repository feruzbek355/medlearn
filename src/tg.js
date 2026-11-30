// Telegram WebApp yordamchilari (Telegram tashqarisida ham xatosiz ishlaydi)
export const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined
export const inTelegram = !!tg?.initData

let hapticOn = true
export const setHapticEnabled = (v) => { hapticOn = !!v }
export const haptic = (kind = 'light') => {
  if (!hapticOn || !tg?.HapticFeedback) return
  try {
    if (kind === 'success' || kind === 'error' || kind === 'warning') tg.HapticFeedback.notificationOccurred(kind)
    else tg.HapticFeedback.impactOccurred(kind)
  } catch { /* eski versiyalarda yo'q */ }
}

// Telegram "Orqaga" tugmasi uchun yig'ma (stack): eng oxirgi ochilgan oyna birinchi yopiladi
const backStack = []
const syncBack = () => {
  if (!tg?.BackButton) return
  if (backStack.length) tg.BackButton.show()
  else tg.BackButton.hide()
}
if (tg?.BackButton) {
  tg.BackButton.onClick(() => {
    const fn = backStack[backStack.length - 1]
    if (fn) fn()
  })
}
export function pushBack(fn) {
  backStack.push(fn)
  syncBack()
  return () => {
    const i = backStack.lastIndexOf(fn)
    if (i >= 0) backStack.splice(i, 1)
    syncBack()
  }
}

export const colorScheme = () => tg?.colorScheme || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

export function openLink(url) {
  if (tg?.openTelegramLink && /^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url)
  else if (tg?.openLink) tg.openLink(url)
  else window.open(url, '_blank', 'noopener')
}
