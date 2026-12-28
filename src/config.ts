export const API_BASE: string =
  (import.meta.env.VITE_API_BASE as string | undefined) ?? "https://captcha-trap-api.onrender.com"

// Public by design (embedded in the page, domain-locked at google.com/recaptcha/admin).
export const RECAPTCHA_SITE_KEY: string =
  (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined) ?? ""