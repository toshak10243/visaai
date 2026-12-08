// frontend/src/components/logo.tsx
// Usage: <Logo /> | <Logo size={32} textColor="white" /> | <Logo hideText />

interface LogoProps {
  size?: number          // icon size in px (default 36)
  hideText?: boolean     // show only icon
  textColor?: string     // 'white' | 'dark' (default: auto by bg)
  className?: string
}

export function LogoIcon({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" rx="16" fill="url(#abroadLogoGrad)"/>
      {/* Stylized 'A' with passport / globe swoosh */}
      <path d="M32 14 L18 50 H27 L32 37 L37 37 L42 50 H51 L37 14 H32Z"
            fill="white"/>
      <path d="M28.5 32 H35.5" stroke="#C9A84C" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="32" cy="18" r="3" fill="#C9A84C"/>
      <defs>
        <linearGradient id="abroadLogoGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B3A6B"/>
          <stop offset="100%" stopColor="#0F2744"/>
        </linearGradient>
      </defs>
    </svg>
  )
}

export function Logo({ size = 36, hideText = false, textColor = 'dark', className = '' }: LogoProps) {
  const titleColor = textColor === 'white' ? '#ffffff' : '#111827'
  const osColor = '#C9A84C'

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoIcon size={size} />
      {!hideText && (
        <span
          style={{
            fontFamily: 'Instrument Sans, system-ui, -apple-system, sans-serif',
            fontSize: size * 0.58,
            fontWeight: 800,
            letterSpacing: '-0.4px',
            color: titleColor,
            lineHeight: 1,
          }}
        >
          Abroad<span style={{ color: osColor }}>OS</span>
        </span>
      )}
    </div>
  )
}