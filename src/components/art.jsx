// Dekorativ SVG rasmlar (bannerlar uchun). Tashqi rasm fayllari kerak emas — yuklanish tez.
let n = 0
const useId = (p) => `${p}${++n}`

export function StethoArt({ className }) {
  const a = useId('st')
  return (
    <svg className={className} viewBox="0 0 240 190" aria-hidden="true">
      <defs>
        <linearGradient id={`${a}p`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f8ff" /><stop offset="1" stopColor="#bcd3f6" /></linearGradient>
        <radialGradient id={`${a}m`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#c9d4e4" /><stop offset="1" stopColor="#6c7e99" /></radialGradient>
        <filter id={`${a}g`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <path d="M0 120 H52 L64 92 L82 148 L100 70 L118 132 L130 112 H240" fill="none" stroke="#34c3ff" strokeWidth="2.5" strokeLinejoin="round" opacity=".55" filter={`url(#${a}g)`} />
      <path d="M0 120 H52 L64 92 L82 148 L100 70 L118 132 L130 112 H240" fill="none" stroke="#6fd6ff" strokeWidth="1.6" strokeLinejoin="round" opacity=".8" />
      <g transform="rotate(10 160 100)">
        <rect x="108" y="30" width="108" height="140" rx="12" fill={`url(#${a}p)`} stroke="#fff" strokeOpacity=".7" />
        <rect x="140" y="22" width="44" height="18" rx="7" fill="#7f9bc7" /><rect x="152" y="17" width="20" height="10" rx="5" fill="#506a96" />
        {[62, 78, 94, 110, 126, 142].map((y, i) => <rect key={y} x="124" y={y} width={i % 3 === 2 ? 46 : 76} height="5" rx="2.5" fill="#8fb0e4" opacity=".7" />)}
        <rect x="124" y="62" width="14" height="14" rx="3" fill="#4a8ae8" opacity=".35" />
      </g>
      <path d="M62 22 C 36 52, 44 108, 94 124 C 128 134, 150 118, 156 96" fill="none" stroke="#14315f" strokeWidth="7" strokeLinecap="round" />
      <path d="M62 22 C 36 52, 44 108, 94 124 C 128 134, 150 118, 156 96" fill="none" stroke="#3b6bb8" strokeWidth="2" strokeLinecap="round" opacity=".7" />
      <path d="M62 22 L50 8 M62 22 L78 12" stroke="#8d9db8" strokeWidth="5" strokeLinecap="round" />
      <circle cx="158" cy="108" r="22" fill={`url(#${a}m)`} stroke="#5a6d8a" strokeWidth="2" />
      <circle cx="158" cy="108" r="13" fill="#e6edf7" stroke="#8697b2" strokeWidth="2" />
      <ellipse cx="152" cy="101" rx="6" ry="4" fill="#fff" opacity=".85" />
    </svg>
  )
}

export function LungsArt({ className }) {
  const a = useId('lg')
  return (
    <svg className={className} viewBox="0 0 220 200" aria-hidden="true">
      <defs>
        <linearGradient id={`${a}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2a6fe0" stopOpacity=".55" /><stop offset="1" stopColor="#0a2a7a" stopOpacity=".15" /></linearGradient>
        <linearGradient id={`${a}l`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9a8f" /><stop offset=".6" stopColor="#ef4d5a" /><stop offset="1" stopColor="#b3202f" /></linearGradient>
        <filter id={`${a}g`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      <path d="M20 200 C22 150, 46 118, 82 106 L 96 96 H124 L138 106 C174 118, 198 150, 200 200 Z" fill={`url(#${a}b)`} stroke="#6aa6ff" strokeOpacity=".5" />
      <g filter={`url(#${a}g)`} opacity=".7"><path d="M100 52 C 66 56, 44 96, 46 140 C 48 160, 70 162, 86 150 C 98 142, 100 110, 100 52Z" fill="#ff5a63" /><path d="M120 52 C 154 56, 176 96, 174 140 C 172 160, 150 162, 134 150 C 122 142, 120 110, 120 52Z" fill="#ff5a63" /></g>
      <path d="M102 54 C 68 58, 46 98, 48 140 C 50 160, 72 162, 88 150 C 100 142, 102 110, 102 54Z" fill={`url(#${a}l)`} />
      <path d="M118 54 C 152 58, 174 98, 172 140 C 170 160, 148 162, 132 150 C 120 142, 118 110, 118 54Z" fill={`url(#${a}l)`} />
      <rect x="104" y="14" width="12" height="52" rx="6" fill="#bfd6ff" opacity=".9" />
      {[[110, 66, 84, 96], [110, 66, 136, 96], [88, 92, 70, 118], [132, 92, 150, 118], [86, 96, 94, 124], [134, 96, 126, 124]].map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffd0cc" strokeOpacity=".85" strokeWidth="2.2" strokeLinecap="round" />)}
      <ellipse cx="74" cy="104" rx="10" ry="22" fill="#fff" opacity=".22" transform="rotate(14 74 104)" />
      <ellipse cx="146" cy="104" rx="10" ry="22" fill="#fff" opacity=".22" transform="rotate(-14 146 104)" />
    </svg>
  )
}

export function TugArt({ className }) {
  const a = useId('tg')
  return (
    <svg className={className} viewBox="0 0 300 170" aria-hidden="true">
      <defs>
        <linearGradient id={`${a}b`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2f7bff" /><stop offset="1" stopColor="#1646c9" /></linearGradient>
        <linearGradient id={`${a}r`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ff4b5c" /><stop offset="1" stopColor="#c4123a" /></linearGradient>
        <linearGradient id={`${a}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2c36b" /><stop offset="1" stopColor="#b9822e" /></linearGradient>
        <filter id={`${a}g`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
      </defs>
      <ellipse cx="150" cy="70" rx="46" ry="26" fill="#7a4dff" opacity=".55" filter={`url(#${a}g)`} />
      <line x1="62" y1="16" x2="62" y2="150" stroke="#c9d7f0" strokeWidth="4" strokeLinecap="round" />
      <path d="M64 20 H122 Q112 38 122 58 H64Z" fill={`url(#${a}b)`} />
      <circle cx="92" cy="39" r="11" fill="#fff" opacity=".95" /><path d="M92 31 V47 M86 36 H98" stroke="#1646c9" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="238" y1="16" x2="238" y2="150" stroke="#c9d7f0" strokeWidth="4" strokeLinecap="round" />
      <path d="M236 20 H178 Q188 38 178 58 H236Z" fill={`url(#${a}r)`} />
      <rect x="203" y="29" width="22" height="22" rx="4" fill="#fff" opacity=".95" /><path d="M214 33 V47 M207 40 H221" stroke="#c4123a" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M8 118 Q 78 100 150 110 T 292 108" fill="none" stroke={`url(#${a}w)`} strokeWidth="13" strokeLinecap="round" />
      <path d="M8 118 Q 78 100 150 110 T 292 108" fill="none" stroke="#7a521b" strokeWidth="13" strokeLinecap="round" strokeDasharray="2 9" opacity=".4" />
      <g transform="translate(150 112)"><path d="M-8 -8 L8 -8 L10 22 L0 16 L-10 22 Z" fill="#e0243b" /><rect x="-10" y="-14" width="20" height="14" rx="4" fill="#ff4155" /></g>
      <text x="150" y="82" textAnchor="middle" fontSize="38" fontWeight="900" fontStyle="italic" fill="#fff" stroke="#8a5cff" strokeWidth="1.5" style={{ filter: 'drop-shadow(0 0 10px #8a5cff)' }}>VS</text>
    </svg>
  )
}

export function HeartArt({ className }) {
  const a = useId('ht')
  return (
    <svg className={className} viewBox="0 0 220 220" aria-hidden="true">
      <defs>
        <radialGradient id={`${a}h`} cx=".38" cy=".3" r=".85"><stop offset="0" stopColor="#ff8d7e" /><stop offset=".5" stopColor="#e63a47" /><stop offset="1" stopColor="#8e1428" /></radialGradient>
        <filter id={`${a}g`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
      <ellipse cx="110" cy="130" rx="74" ry="62" fill="#ff3a55" opacity=".5" filter={`url(#${a}g)`} />
      <path d="M96 66 C 94 30, 130 14, 150 38" fill="none" stroke="#c71f2f" strokeWidth="17" strokeLinecap="round" />
      <path d="M124 74 C 138 40, 176 40, 182 76" fill="none" stroke="#2d6be0" strokeWidth="13" strokeLinecap="round" />
      <path d="M84 70 C 70 40, 36 44, 32 76" fill="none" stroke="#2d6be0" strokeWidth="13" strokeLinecap="round" />
      <path d="M110 200 C 42 156, 26 104, 52 76 C 72 56, 102 64, 110 88 C 120 62, 156 52, 176 76 C 200 104, 180 156, 110 200 Z" fill={`url(#${a}h)`} />
      <path d="M110 92 C 106 130, 112 160, 112 190" fill="none" stroke="#7d0f22" strokeOpacity=".5" strokeWidth="3" />
      <path d="M84 108 C 80 128, 90 152, 98 168 M138 104 C 150 124, 142 152, 126 172" fill="none" stroke="#2a5fd0" strokeWidth="3.4" strokeLinecap="round" opacity=".8" />
      <path d="M66 96 C 60 110, 64 130, 74 146" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
}

export function CrownArt({ className }) {
  const a = useId('cr')
  return (
    <svg className={className} viewBox="0 0 170 150" aria-hidden="true">
      <defs>
        <linearGradient id={`${a}c`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe27a" /><stop offset=".55" stopColor="#ffb61e" /><stop offset="1" stopColor="#d77f06" /></linearGradient>
        <linearGradient id={`${a}p`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f8bff" /><stop offset="1" stopColor="#0c3aa8" /></linearGradient>
        <filter id={`${a}g`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8" /></filter>
      </defs>
      <ellipse cx="85" cy="128" rx="66" ry="14" fill="#2c7dff" opacity=".7" filter={`url(#${a}g)`} />
      <ellipse cx="85" cy="122" rx="58" ry="14" fill={`url(#${a}p)`} /><ellipse cx="85" cy="116" rx="58" ry="14" fill="#5da3ff" />
      <path d="M34 98 L24 44 L60 68 L85 26 L110 68 L146 44 L136 98 Z" fill={`url(#${a}c)`} stroke="#b36d05" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="34" y="94" width="102" height="14" rx="5" fill="#f5a31a" stroke="#b36d05" />
      {[[24, 44], [85, 26], [146, 44]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#ffe9a6" stroke="#d98e0e" />)}
      <circle cx="85" cy="82" r="8" fill="#2fb4ff" stroke="#fff" strokeOpacity=".7" /><circle cx="56" cy="88" r="5" fill="#ff5a6b" /><circle cx="114" cy="88" r="5" fill="#ff5a6b" />
      <path d="M44 62 L52 84" stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function BooksArt({ className }) {
  const a = useId('bk')
  return (
    <svg className={className} viewBox="0 0 240 170" aria-hidden="true">
      <defs>
        <linearGradient id={`${a}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3d86ff" /><stop offset="1" stopColor="#0f3fb0" /></linearGradient>
        <radialGradient id={`${a}m`} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#c9d4e4" /><stop offset="1" stopColor="#6c7e99" /></radialGradient>
      </defs>
      <g transform="translate(88 100)"><rect width="140" height="22" rx="4" fill={`url(#${a}b)`} /><rect x="6" y="3" width="128" height="16" rx="2" fill="#e8f0ff" opacity=".9" /><rect y="24" width="140" height="22" rx="4" fill="#1c55d6" /><rect x="6" y="27" width="128" height="16" rx="2" fill="#dbe8ff" opacity=".9" /></g>
      <g transform="translate(100 78) rotate(-4)"><rect width="120" height="22" rx="4" fill="#2a6bef" /><rect x="6" y="3" width="108" height="16" rx="2" fill="#e8f0ff" opacity=".9" /></g>
      <path d="M52 10 C 22 44, 34 100, 80 112 C 116 120, 134 104, 140 84" fill="none" stroke="#14315f" strokeWidth="6" strokeLinecap="round" />
      <path d="M52 10 L42 0 M52 10 L66 2" stroke="#8d9db8" strokeWidth="5" strokeLinecap="round" />
      <circle cx="142" cy="96" r="17" fill={`url(#${a}m)`} stroke="#5a6d8a" strokeWidth="2" /><circle cx="142" cy="96" r="9" fill="#e6edf7" stroke="#8697b2" strokeWidth="1.5" />
    </svg>
  )
}

// Reyting ro'yxati uchun toj (oltin/kumush/bronza)
export function MiniCrown({ rank }) {
  const fill = ['#ffc533', '#b9c6dc', '#d98a4e'][rank - 1] || '#b9c6dc'
  return (
    <svg className="mini-crown" viewBox="0 0 40 30" aria-hidden="true">
      <path d="M4 24 L1 7 L12 14 L20 3 L28 14 L39 7 L36 24 Z" fill={fill} stroke="rgba(0,0,0,.18)" strokeWidth="1" strokeLinejoin="round" />
      <text x="20" y="21" textAnchor="middle" fontSize="9" fontWeight="800" fill="rgba(0,0,0,.55)">{rank}</text>
    </svg>
  )
}
