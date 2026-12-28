import { RECAPTCHA_SITE_KEY } from "../config"

interface RecaptchaApi {
  render(container: Element, opts: { sitekey: string; callback: () => void }): number
}

declare global {
  interface Window {
    grecaptcha?: RecaptchaApi
  }
}

let scriptPromise: Promise<void> | null = null

// The game's only external script — loaded on demand, ORIGINAL mode only.
export function ensureRecaptcha(): Promise<void> {
  if (window.grecaptcha) return Promise.resolve()
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script")
    s.src = "https://www.google.com/recaptcha/api.js?render=explicit"
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      scriptPromise = null
      reject(new Error("reCAPTCHA script failed to load"))
    }
    document.head.append(s)
  })
  return scriptPromise
}

export function renderRecaptcha(container: Element, onPassed: () => void): void {
  window.grecaptcha!.render(container, { sitekey: RECAPTCHA_SITE_KEY, callback: onPassed })
}