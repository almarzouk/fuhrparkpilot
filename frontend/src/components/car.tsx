
/** Shapes seen from above, front at the top. Drawn once per page and reused with <use>. */
export function CarShapes() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        <linearGradient id="car-round" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.42" />
          <stop offset="0.16" stopColor="#000" stopOpacity="0.06" />
          <stop offset="0.34" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="0.66" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.86" stopColor="#000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0.46" />
        </linearGradient>
        <linearGradient id="car-glass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#5b7386" />
          <stop offset="0.45" stopColor="#1a2630" />
          <stop offset="1" stopColor="#0c1319" />
        </linearGradient>
        <linearGradient id="car-roof" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <symbol id="car-pkw" viewBox="0 0 48 100">
        <rect x="7" y="9" width="40" height="89" rx="13" fill="#000" opacity="0.38" />
        <path d="M6.6 35.5 2.6 37.4c-1 .6-1.1 4.2.4 4.6l3.4.2zM41.4 35.5l4 1.9c1 .6 1.1 4.2-.4 4.6l-3.4.2z" fill="currentColor" />
        <path id="car-pkw-body" d="M24 3.5c8.6 0 14.8 2.4 16.2 10.4.9 5 1.4 12 1.6 20.100.4 14 .4 30-.1 44C41.300 89 37 96 24 96S6.700 89 6.300 78C5.800 64 5.800 48 6.200 34c.2-8.100.7-15.100 1.600-20.100C9.200 5.900 15.400 3.500 24 3.500Z" fill="currentColor" />
        <path d="M24 3.5c8.6 0 14.800 2.400 16.200 10.400.9 5 1.400 12 1.600 20.100.4 14 .4 30-.1 44C41.300 89 37 96 24 96S6.700 89 6.300 78C5.800 64 5.800 48 6.200 34c.2-8.100.7-15.100 1.600-20.100C9.200 5.900 15.400 3.500 24 3.500Z" fill="url(#car-round)" />
        <path d="M13.500 11c1.700 8 1.400 15-.9 21.500M34.500 11c-1.700 8-1.400 15 .9 21.500" fill="none" stroke="#000" strokeOpacity="0.22" />
        <path d="M10.400 36.500c4.200-5.600 23-5.600 27.200 0L34.700 47c-5.300-2.300-16.100-2.300-21.400 0Z" fill="url(#car-glass)" />
        <path d="M9.200 41.500 12 50v19.500l-2.900 7C8.200 65 8.200 52 9.200 41.500ZM38.800 41.500 36 50v19.500l2.900 7c.9-11.500.9-24.500-.1-35Z" fill="url(#car-glass)" />
        <path d="M13.200 74.500c5.200 2 16.400 2 21.600 0l2 8.300c-5.600 3.600-20 3.600-25.600 0Z" fill="url(#car-glass)" />
        <path d="M13.600 48.500c5.200-2 15.600-2 20.800 0v24c-5.200 1.800-15.600 1.800-20.800 0Z" fill="url(#car-roof)" />
        <path d="M9 13.500C10 9.500 13 7.200 17 6.300l-1.400 4.200c-2.800.6-4.500 2-5.500 4.600ZM39 13.500c-1-4-4-6.300-8-7.200l1.400 4.200c2.800.6 4.500 2 5.500 4.600Z" fill="#f2faff" />
        <path d="M8.300 88.500c1.800 3.600 4.700 5.300 8.400 6.200l-.7-3c-3-.6-5.200-1.900-7-4.500ZM39.700 88.500c-1.800 3.600-4.700 5.300-8.400 6.200l.7-3c3-.6 5.200-1.900 7-4.500Z" fill="#ff3b2f" />
      </symbol>

      <symbol id="car-transporter" viewBox="0 0 48 100">
        <rect x="7" y="7" width="40" height="92" rx="7" fill="#000" opacity="0.38" />
        <path d="M6 24 1.800 25.500c-.8.500-.8 5.500.4 6L6 32ZM42 24l4.200 1.500c.8.500.8 5.500-.4 6L42 32Z" fill="#2a3138" />
        <path d="M24 2.500c9 0 14.600 1.400 15.800 6.500C41 14 42 20 42 26v66c0 3.400-1.600 5-5 5H11c-3.400 0-5-1.600-5-5V26c0-6 1-12 2.200-17C9.400 3.900 15 2.500 24 2.500Z" fill="currentColor" />
        <path d="M24 2.500c9 0 14.600 1.400 15.800 6.500C41 14 42 20 42 26v66c0 3.400-1.600 5-5 5H11c-3.400 0-5-1.600-5-5V26c0-6 1-12 2.200-17C9.400 3.900 15 2.500 24 2.500Z" fill="url(#car-round)" />
        <path d="M9 17.500c5-4.600 25-4.600 30 0l-1.600 10c-6-2-20.800-2-26.800 0Z" fill="url(#car-glass)" />
        <path d="M7.200 24.500 9.600 31v9l-2.300 1.500ZM40.800 24.500 38.400 31v9l2.300 1.500Z" fill="url(#car-glass)" />
        <path d="M11 46h26M11 57h26M11 68h26M11 79h26M11 90h26" stroke="#000" strokeOpacity="0.16" strokeWidth="1.600" />
        <path d="M9.500 9c1-3 4-4 7.500-4.500l-1 3.300c-2.500.4-4.300 1.300-5.300 3.200ZM38.500 9c-1-3-4-4-7.500-4.500l1 3.300c2.500.4 4.300 1.300 5.300 3.200Z" fill="#f2faff" />
        <path d="M7.500 91.500h3v4.300c-2 0-3-1.500-3-4.300ZM40.500 91.500h-3v4.300c2 0 3-1.500 3-4.300Z" fill="#ff3b2f" />
      </symbol>

      <symbol id="car-lkw" viewBox="0 0 48 100">
        <rect x="6" y="5" width="42" height="94" rx="4" fill="#000" opacity="0.38" />
        <path d="M6.500 9 2 10.500v7l4.500.5ZM41.500 9l4.500 1.500v7l-4.500.5Z" fill="#2a3138" />
        <rect x="6" y="2.500" width="36" height="20" rx="4" fill="currentColor" />
        <rect x="6" y="2.500" width="36" height="20" rx="4" fill="url(#car-round)" />
        <path d="M8.500 6.500c5-2.500 26-2.500 31 0l-1 6.500c-6-1.600-23-1.600-29 0Z" fill="url(#car-glass)" />
        <rect x="14" y="22" width="20" height="6" fill="#11161b" />
        <rect x="4.500" y="26" width="39" height="71" rx="2.500" fill="#eef1f3" />
        <rect x="4.500" y="26" width="39" height="71" rx="2.500" fill="url(#car-round)" />
        <rect x="4.500" y="26" width="39" height="9" fill="currentColor" />
        <path d="M8 47h32M8 59h32M8 71h32M8 83h32" stroke="#000" strokeOpacity="0.14" strokeWidth="1.600" />
      </symbol>
    </svg>
  );
}

export function Car({ type = 'pkw', color = '#eef2f4', className, style }: { type?: string; color?: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 48 100" className={className} style={{ color, ...style }} aria-hidden focusable="false">
      <use href={`#car-${type === 'transporter' || type === 'lkw' ? type : 'pkw'}`} />
    </svg>
  );
}

/** A licence number drawn as the plate it is. */
export function Plate({ children, className }: { children: string; className?: string }) {
  return (
    <span className={className ? `plate ${className}` : 'plate'}>
      <span>{children}</span>
    </span>
  );
}
