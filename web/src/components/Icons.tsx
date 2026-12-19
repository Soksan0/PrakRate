type P = { className?: string }
const base = (d: React.ReactNode, cls = 'size-5') => ({ className }: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
    className={className ?? cls} aria-hidden="true">{d}</svg>)
export const SwapIcon = base(<><path d="M7 16V4M3 8l4-4 4 4" /><path d="M17 8v12m4-4-4 4-4-4" /></>)
export const ArrowLeft = base(<path d="M19 12H5m7-7-7 7 7 7" />)
export const ArrowRight = base(<path d="M5 12h14m-7-7 7 7-7 7" />)
export const MapPin = base(<><path d="M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></>)
export const Clock = base(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
export const Globe = base(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>)
export const Info = base(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>)
export const Check = base(<path d="m5 12 5 5 9-10" />)
export const Alert = base(<><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17h.01" /></>)
export const Bank = base(<><path d="M3 10 12 4l9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18" /></>)
export const Store = base(<><path d="M4 9h16l-1-5H5L4 9Zm0 0v11h16V9M9 20v-6h6v6" /></>)
export const External = base(<><path d="M14 4h6v6M20 4l-9 9" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></>)
export const Trophy = base(<><path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4v1a4 4 0 0 0 4 4m8-5h4v1a4 4 0 0 1-4 4M12 13v4m-4 3h8" /></>)
export const Table = base(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16" /></>)
export const Chart = base(<path d="M3 20h18M5 16l4-5 4 3 6-8" />)
