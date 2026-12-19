import { useId } from 'react'

/** A faint engraved line pattern, the kind printed behind banknote figures. Sits behind a relative, overflow-hidden parent. */
export default function Guilloche() {
  const id = useId()
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[.07]">
      <defs>
        <pattern id={id} width="56" height="28" patternUnits="userSpaceOnUse">
          <path d="M0 14c14-14 28 14 42 0s14 0 14 0M0 7c14-14 28 14 42 0s14 0 14 0M0 21c14-14 28 14 42 0s14 0 14 0" fill="none" stroke="white" strokeWidth=".8" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
