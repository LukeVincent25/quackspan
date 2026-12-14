import type { ArtSpec, Outfit, Scene } from '@shared/types'
import { getEnemy } from '@shared/enemies'

export function FullBleedArt({ art, title, spellId }: { art: ArtSpec; title: string; spellId?: string }) {
  const gid = `g${art.seed}${spellId ? 's' : 'd'}`
  return (
    <svg viewBox="0 0 240 340" className="full-art" role="img" aria-label={title} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${gid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop(art)} />
          <stop offset="55%" stopColor={art.sky} />
          <stop offset="100%" stopColor={art.water} />
        </linearGradient>
        <radialGradient id={`${gid}-vig`} cx="50%" cy="42%" r="70%">
          <stop offset="55%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.38)" />
        </radialGradient>
        <linearGradient id={`${gid}-duck`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={art.belly} />
          <stop offset="42%" stopColor={art.body} />
          <stop offset="100%" stopColor={art.wing} />
        </linearGradient>
      </defs>
      <rect width="240" height="340" fill={`url(#${gid}-sky)`} />
      <Scene art={art} />
      {spellId ? <SpellGlyph id={spellId} art={art} /> : <DuckHero art={art} gid={gid} />}
      <SceneFront art={art} />
      <rect width="240" height="340" fill={`url(#${gid}-vig)`} />
    </svg>
  )
}

function skyTop(art: ArtSpec): string {
  switch (art.scene) {
    case 'cosmic':
    case 'wizard':
    case 'night':
      return '#070714'
    case 'storm':
      return '#1b2438'
    case 'jazz':
      return '#140818'
    case 'samurai':
      return '#1a1030'
    case 'aurora':
      return '#071828'
    case 'sunset':
    case 'pirate':
      return '#f2a15a'
    case 'bath':
      return '#d7eef8'
    case 'tea':
      return '#f6e2c4'
    case 'royal':
      return '#f8e7c8'
    default:
      return art.sky
  }
}

function Scene({ art }: { art: ArtSpec }) {
  const scene = art.scene
  return (
    <g>
      {scene === 'cosmic' && <Cosmic art={art} />}
      {scene === 'wizard' && <WizardScene art={art} />}
      {scene === 'pirate' && <PirateScene art={art} />}
      {scene === 'knight' && <KnightScene art={art} />}
      {scene === 'jazz' && <JazzScene art={art} />}
      {scene === 'bath' && <BathScene />}
      {scene === 'samurai' && <SamuraiScene art={art} />}
      {scene === 'mushroom' && <MushroomScene art={art} />}
      {scene === 'tea' && <TeaScene art={art} />}
      {scene === 'storm' && <StormScene />}
      {scene === 'royal' && <RoyalScene art={art} />}
      {scene === 'picnic' && <PicnicScene />}
      {scene === 'forest' && <ForestScene art={art} />}
      {scene === 'arctic' && <ArcticScene />}
      {scene === 'aurora' && <AuroraScene />}
      {scene === 'coast' && <CoastScene art={art} />}
      {scene === 'rapids' && <RapidsScene />}
      {scene === 'sunset' && <SunsetScene art={art} />}
      {scene === 'night' && <NightScene art={art} />}
      {scene === 'marsh' && <MarshScene art={art} />}
      {scene === 'pond' && <PondScene art={art} />}
      <Stars art={art} count={scene === 'cosmic' || scene === 'wizard' || scene === 'night' ? 18 : scene === 'aurora' ? 10 : 0} />
    </g>
  )
}

function SceneFront({ art }: { art: ArtSpec }) {
  if (art.scene === 'storm') {
    return (
      <g stroke="rgba(230,240,255,0.35)" strokeWidth="1">
        {Array.from({ length: 14 }, (_, i) => (
          <line key={i} x1={12 + ((art.seed * 13 + i * 17) % 220)} y1={20 + (i % 5) * 8} x2={8 + ((art.seed * 9 + i * 17) % 220)} y2={70 + (i % 5) * 12} />
        ))}
      </g>
    )
  }
  if (art.scene === 'jazz') {
    return (
      <g fill={art.accent} opacity="0.85">
        <text x="28" y="78" fontSize="16" fontFamily="Georgia, serif">♫</text>
        <text x="188" y="96" fontSize="18" fontFamily="Georgia, serif">♩</text>
        <text x="46" y="120" fontSize="12" fontFamily="Georgia, serif">♪</text>
      </g>
    )
  }
  if (art.scene === 'bath') {
    return (
      <g fill="rgba(255,255,255,0.55)">
        <circle cx="40" cy="210" r="7" />
        <circle cx="196" cy="188" r="5" />
        <circle cx="58" cy="168" r="4" />
        <circle cx="180" cy="230" r="8" />
      </g>
    )
  }
  return null
}

function Stars({ art, count }: { art: ArtSpec; count: number }) {
  if (count === 0) return null
  let s = art.seed * 97 + 11
  const dots = []
  for (let i = 0; i < count; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const x = (s % 220) + 8
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const y = (s % 150) + 8
    dots.push(<circle key={i} cx={x} cy={y} r={(s % 3) * 0.45 + 0.6} fill="#fff8e0" opacity={0.75} />)
  }
  return <g>{dots}</g>
}

function Cosmic({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#070714" />
      <ellipse cx="60" cy="80" rx="70" ry="36" fill="#5a2a88" opacity="0.55" />
      <ellipse cx="170" cy="120" rx="80" ry="30" fill="#1e4d8a" opacity="0.45" />
      <circle cx="178" cy="58" r="22" fill="#f4e2b0" />
      <circle cx="188" cy="54" r="18" fill="#070714" />
      <ellipse cx="70" cy="250" rx="46" ry="14" fill="#2a2418" />
      <ellipse cx="70" cy="246" rx="28" ry="6" fill={art.accent} opacity="0.7" />
    </g>
  )
}

function WizardScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#120c28" />
      <circle cx="180" cy="54" r="26" fill="#f3e6b4" />
      <path d="M150 340 L168 150 L188 340 Z" fill="#24183a" />
      <rect x="160" y="168" width="16" height="22" fill="#f2d27a" opacity="0.85" />
      <circle cx="120" cy="230" r="54" fill="none" stroke={art.accent} strokeWidth="2" opacity="0.8" />
      <circle cx="120" cy="230" r="36" fill="none" stroke="#f2d27a" strokeWidth="1.4" opacity="0.7" />
      <path d="M120 176 l4 18 h-8 z M86 230 l18 -4 v8 z M154 230 l-18 -4 v8 z" fill={art.accent} />
    </g>
  )
}

function PirateScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="150" fill="#f08a3c" />
      <path d="M0 140 Q60 120 120 146 T240 130 V190 H0 Z" fill="#1d6a8a" />
      <path d="M0 168 Q80 150 240 172 V210 H0 Z" fill="#134e68" />
      <path d="M0 210 H240 V340 H0 Z" fill="#6b3d22" />
      <path d="M0 228 H240 M0 252 H240 M0 276 H240" stroke="#4a2816" strokeWidth="3" />
      <path d="M36 210 V120 h8 v90" fill="#3a2416" stroke="#3a2416" />
      <path d="M44 126 L92 148 L44 168 Z" fill={art.accent} />
      <circle cx="188" cy="48" r="16" fill="#ffe1a8" />
    </g>
  )
}

function KnightScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#9eb0c4" />
      <path d="M0 180 H240 V340 H0 Z" fill="#6d7c6a" />
      <path d="M20 180 V70 H150 V180" fill="#c5ccd4" stroke="#6a7380" />
      <path d="M150 70 L190 110 V180 H150 Z" fill="#aeb6c0" />
      <rect x="48" y="96" width="22" height="34" fill="#f4e2a8" />
      <path d="M168 40 V180" stroke={art.accent} strokeWidth="4" />
      <path d="M168 48 h28 l-6 16 h-22 z" fill={art.accent} />
      <path d="M0 220 Q120 200 240 226 V250 H0 Z" fill="#2f6d62" />
    </g>
  )
}

function JazzScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#140814" />
      <path d="M90 0 L150 0 L190 340 H50 Z" fill={art.accent} opacity="0.28" />
      <rect x="0" y="230" width="240" height="110" fill="#2a1218" />
      <ellipse cx="78" cy="248" rx="28" ry="10" fill="#1a1a1a" />
      <ellipse cx="78" cy="248" rx="10" ry="10" fill="#c43a4a" />
      <rect x="150" y="200" width="46" height="30" rx="4" fill="#1c1c1c" />
      <rect x="156" y="206" width="34" height="8" fill="#d8d2c4" />
    </g>
  )
}

function BathScene() {
  return (
    <g>
      <rect width="240" height="340" fill="#e7f6fb" />
      {Array.from({ length: 8 }, (_, row) =>
        Array.from({ length: 5 }, (_, col) => (
          <rect key={`${row}-${col}`} x={col * 48} y={row * 42} width="46" height="40" fill={((row + col) % 2) ? '#d3eef8' : '#f7fcff'} stroke="#b7d7e6" />
        )),
      )}
      <path d="M18 250 Q120 210 222 250 V320 Q120 300 18 320 Z" fill="#8fd4ea" />
      <path d="M30 248 Q120 220 210 248" fill="none" stroke="#ffffff" strokeWidth="4" opacity="0.7" />
      <rect x="186" y="70" width="16" height="70" rx="4" fill="#d0d6dc" />
      <path d="M194 140 q24 10 8 28" fill="none" stroke="#c5d0d8" strokeWidth="6" />
    </g>
  )
}

function SamuraiScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="200" fill="#1c1030" />
      <circle cx="170" cy="58" r="22" fill="#f6edd4" />
      <rect x="16" y="120" width="208" height="150" fill="#f3e6cf" stroke="#cbb892" />
      <path d="M120 120 V270" stroke="#e4d2ae" strokeWidth="3" />
      <path d="M16 190 H224" stroke="#e4d2ae" strokeWidth="3" />
      <circle cx="40" cy="70" r="6" fill={art.accent} opacity="0.8" />
      <circle cx="58" cy="48" r="4" fill="#f4b6c8" />
      <circle cx="30" cy="96" r="5" fill="#f4b6c8" />
      <path d="M0 300 Q120 270 240 304 V340 H0 Z" fill="#2c3a32" />
    </g>
  )
}

function MushroomScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#1e3a28" />
      <path d="M0 0 H240 V120 Q180 160 120 110 T0 140 Z" fill="#163224" />
      <g>
        <path d="M30 210 q30 -70 60 0 z" fill="#c4473a" />
        <rect x="52" y="200" width="16" height="40" fill="#f3e6c8" />
        <circle cx="48" cy="186" r="4" fill="#f7f1de" />
        <circle cx="70" cy="178" r="3" fill="#f7f1de" />
        <path d="M150 230 q24 -60 48 0 z" fill={art.accent} />
        <rect x="166" y="220" width="14" height="36" fill="#f3e6c8" />
      </g>
      <path d="M0 250 Q120 230 240 258 V340 H0 Z" fill="#2f5a34" />
    </g>
  )
}

function TeaScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="180" fill="#f6e7c4" />
      <circle cx="40" cy="40" r="18" fill="#ffe29a" />
      <path d="M0 150 Q80 120 240 156 V200 H0 Z" fill="#7d9a62" />
      <path d="M0 210 H240 V340 H0 Z" fill="#f7f1e4" />
      <path d="M0 210 H240" stroke="#e7b8c8" strokeWidth="10" />
      <path d="M150 188 v-28 h28 q16 14 0 28 z" fill="#f4f7fb" stroke="#c5ccd4" />
      <rect x="158" y="168" width="16" height="12" fill={art.accent} />
      <ellipse cx="70" cy="230" rx="18" ry="6" fill="#f2d2a2" />
    </g>
  )
}

function StormScene() {
  return (
    <g>
      <rect width="240" height="340" fill="#243044" />
      <path d="M0 40 Q40 10 80 36 T160 30 T240 50 V90 H0 Z" fill="#151c2c" />
      <path d="M20 70 Q70 40 110 78 T200 60" fill="#0e1422" opacity="0.8" />
      <path d="M150 78 L132 150 H158 L140 210 L176 128 H152 Z" fill="#f4f0c8" />
      <path d="M0 230 Q120 250 240 220 V340 H0 Z" fill="#16343e" />
    </g>
  )
}

function RoyalScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="160" fill="#f8e7c8" />
      <path d="M0 80 H240 V160 H0 Z" fill="#e7d3a4" />
      <path d="M20 160 V70 H70 V160 M170 160 V70 H220 V160" fill="#f7f1e2" stroke="#c6a56a" />
      <path d="M0 200 Q120 170 240 206 V250 H0 Z" fill={art.water} />
      <circle cx="120" cy="46" r="10" fill="#e7b423" />
      <path d="M108 56 h24 l-4 10 h-16 z" fill="#e7b423" />
    </g>
  )
}

function PicnicScene() {
  return (
    <g>
      <rect width="240" height="340" fill="#cfe8c4" />
      <circle cx="190" cy="46" r="20" fill="#ffe29a" />
      <path d="M0 120 Q40 90 70 120 T140 110 T240 130 V180 H0 Z" fill="#8fbf72" />
      <g transform="translate(18 188)">
        {Array.from({ length: 6 }, (_, i) => (
          <rect key={i} x={i * 34} width="34" height="120" fill={i % 2 ? '#f4f1e6' : '#d4534a'} />
        ))}
      </g>
      <circle cx="70" cy="230" r="7" fill="#e6c07a" />
      <circle cx="88" cy="242" r="5" fill="#e6c07a" />
      <circle cx="60" cy="246" r="4" fill="#f0d59a" />
    </g>
  )
}

function ForestScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#d7ead0" />
      <circle cx="40" cy="30" r="16" fill="#fff2c4" opacity="0.8" />
      <path d="M0 90 L40 20 L80 100 Z" fill="#1f6a3c" />
      <path d="M50 110 L100 10 L150 120 Z" fill="#174f2e" />
      <path d="M120 100 L170 16 L230 120 Z" fill="#2a7a48" />
      <path d="M0 200 Q120 170 240 210 V340 H0 Z" fill={art.water} />
      <path d="M-10 150 Q30 80 20 200" stroke="#6b4428" strokeWidth="6" fill="none" />
    </g>
  )
}

function ArcticScene() {
  return (
    <g>
      <rect width="240" height="180" fill="#e7f2f8" />
      <circle cx="170" cy="48" r="18" fill="#fff" />
      <path d="M0 150 L40 90 L80 160 L130 70 L190 160 L240 100 V200 H0 Z" fill="#f7fbfe" />
      <path d="M0 200 Q120 180 240 210 V340 H0 Z" fill="#8ec4d8" />
      <path d="M20 230 h50 l-8 16 h-36 z" fill="#f4fbff" opacity="0.9" />
    </g>
  )
}

function AuroraScene() {
  return (
    <g>
      <rect width="240" height="340" fill="#071422" />
      <path d="M20 40 Q60 120 40 200" stroke="#5dffa8" strokeWidth="16" fill="none" opacity="0.45" />
      <path d="M80 20 Q120 140 90 230" stroke="#7aa6ff" strokeWidth="18" fill="none" opacity="0.4" />
      <path d="M150 30 Q190 130 170 240" stroke="#d7a6ff" strokeWidth="14" fill="none" opacity="0.4" />
      <path d="M0 230 Q120 200 240 236 V340 H0 Z" fill="#123246" />
    </g>
  )
}

function CoastScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="150" fill="#f6e2b8" />
      <circle cx="48" cy="48" r="18" fill="#ffe7a8" />
      <path d="M160 150 L200 70 L240 150 Z" fill="#d8c4a0" />
      <path d="M0 160 Q40 140 80 162 T160 150 T240 166 V200 H0 Z" fill={art.water} />
      <path d="M0 190 Q60 170 120 194 T240 180 V250 H0 Z" fill="#155a72" />
      <path d="M0 250 H240 V340 H0 Z" fill="#e6d3a4" />
    </g>
  )
}

function RapidsScene() {
  return (
    <g>
      <rect width="240" height="340" fill="#c5dcea" />
      <path d="M0 80 L50 40 L90 100 L150 30 L210 110 L240 60 V140 H0 Z" fill="#8aa0a8" />
      <path d="M0 180 Q40 150 80 186 T160 160 T240 190 V250 H0 Z" fill="#1d6e8c" />
      <path d="M10 200 Q40 180 70 206" stroke="#f7fbff" strokeWidth="4" fill="none" />
      <path d="M120 214 Q160 188 200 220" stroke="#f7fbff" strokeWidth="4" fill="none" />
      <ellipse cx="60" cy="260" rx="28" ry="12" fill="#6d7880" />
      <ellipse cx="170" cy="280" rx="34" ry="14" fill="#5c6870" />
    </g>
  )
}

function SunsetScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#f2a15a" />
      <circle cx="120" cy="120" r="36" fill="#ffe1a0" />
      <path d="M0 150 H240 V190 H0 Z" fill="#e07a6a" opacity="0.35" />
      <path d="M0 190 Q120 160 240 196 V340 H0 Z" fill={art.water} />
      <path d="M0 230 Q30 210 50 240 T90 230 T130 250 V280 H0 Z" fill="#16342e" opacity="0.55" />
    </g>
  )
}

function NightScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="340" fill="#0d1a2c" />
      <circle cx="170" cy="54" r="20" fill="#f6edd0" />
      <circle cx="178" cy="50" r="16" fill="#0d1a2c" />
      <path d="M0 200 Q120 170 240 208 V340 H0 Z" fill="#12343c" />
      <circle cx="40" cy="230" r="2" fill="#d6f5a8" />
      <circle cx="70" cy="250" r="1.6" fill="#d6f5a8" />
      <circle cx="196" cy="240" r="2" fill="#d6f5a8" />
      <path d="M16 250 Q20 210 24 250" stroke="#1d4a32" strokeWidth="3" fill="none" />
      <path d="M210 260 Q214 214 218 260" stroke="#1d4a32" strokeWidth="3" fill="none" />
      <circle cx={40 + (art.seed % 20)} cy="120" r="1.2" fill="#fff" />
    </g>
  )
}

function MarshScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="160" fill="#f3e2b0" />
      <circle cx="180" cy="50" r="16" fill="#ffe3a4" />
      <path d="M0 170 Q120 140 240 176 V340 H0 Z" fill={art.water} />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <path d={`M${18 + i * 28} 300 Q${22 + i * 28} 180 ${14 + i * 28} 150`} stroke="#2c6a38" strokeWidth="3" fill="none" />
          <ellipse cx={14 + i * 28} cy="148" rx="4" ry="10" fill="#6b4428" />
        </g>
      ))}
    </g>
  )
}

function PondScene({ art }: { art: ArtSpec }) {
  return (
    <g>
      <rect width="240" height="150" fill="#d5f0ea" />
      <circle cx="48" cy="46" r="16" fill="#fff4c8" />
      <path d="M0 160 Q120 130 240 166 V340 H0 Z" fill={art.water} />
      <path d="M0 210 Q80 190 140 214 T240 200 V240 H0 Z" fill="#0e4c52" opacity="0.25" />
      <g transform="translate(36 200)">
        <path d="M0 20 a22 22 0 1 1 40 4 L20 24 Z" fill="#2f8a45" />
      </g>
      <g transform="translate(160 230)">
        <path d="M0 16 a16 16 0 1 1 30 2 L16 18 Z" fill="#257a3c" />
        <circle cx="18" cy="6" r="3" fill="#f4d0e0" />
      </g>
    </g>
  )
}

function DuckHero({ art, gid }: { art: ArtSpec; gid: string }) {
  const bob = art.pose === 'dive' ? 18 : art.pose === 'flap' ? -8 : 0
  const x = art.scene === 'cosmic' ? 150 : 118
  return (
    <g transform={`translate(${x} ${168 + bob})`}>
      <ellipse cx="0" cy="62" rx="46" ry="8" fill="#04181c" opacity="0.28" />
      <ellipse cx="-6" cy="18" rx="52" ry="28" fill={`url(#${gid}-duck)`} />
      <ellipse cx="-16" cy="10" rx="26" ry="14" fill={art.wing} />
      <PatternMark art={art} />
      <ellipse cx="6" cy="26" rx="22" ry="10" fill={art.belly} />
      <path d="M-48 16 q-16 6 -4 14 q14 -2 10 -12 z" fill={art.body} />
      {art.pose === 'stand' || art.pose === 'preen' ? (
        <g stroke="#e09a3a" strokeWidth="3" fill="none">
          <path d="M-8 42 v16" />
          <path d="M10 44 v14" />
        </g>
      ) : null}
      {art.pose === 'flap' && <path d="M-20 0 q-36 -28 4 -18 q-8 12 -2 20 z" fill={art.wing} />}
      <circle cx="40" cy="-8" r="20" fill={art.head} />
      {art.crest && <path d="M28 -24 q10 -22 22 -6 q-10 2 -16 12 z" fill={art.head} />}
      {art.tuft && <path d="M34 -26 l8 -16 l2 14 z" fill={art.accent} />}
      {art.eyeRing && <circle cx="48" cy="-10" r="5.5" fill={art.accent} />}
      <circle cx="48" cy="-10" r="3.1" fill="#f7f4ea" />
      <circle cx="49.2" cy="-10" r="1.5" fill="#1b140e" />
      <circle cx="47.6" cy="-11.2" r="0.8" fill="#fff" />
      <Bill art={art} />
      <Outfit art={art} />
    </g>
  )
}

function PatternMark({ art }: { art: ArtSpec }) {
  if (art.pattern === 'speckle') {
    return (
      <g fill={art.accent}>
        <circle cx="-22" cy="6" r="2" />
        <circle cx="-12" cy="12" r="1.6" />
        <circle cx="-4" cy="4" r="1.8" />
        <circle cx="-18" cy="16" r="1.4" />
      </g>
    )
  }
  if (art.pattern === 'stripe') return <path d="M-34 2 l28 18 M-30 -6 l28 18 M-38 10 l28 18" stroke={art.belly} strokeWidth="2" />
  if (art.pattern === 'bar') return <path d="M-36 4 h24 M-34 12 h20 M-32 20 h16" stroke={art.accent} strokeWidth="2" />
  if (art.pattern === 'patch' || art.pattern === 'iridescent') return <ellipse cx="-8" cy="8" rx="12" ry="8" fill={art.accent} opacity="0.75" />
  if (art.pattern === 'collar') return <path d="M22 8 q14 10 26 0" stroke={art.accent} strokeWidth="3" fill="none" />
  if (art.pattern === 'mask') return <path d="M28 -14 h16 v8 h-16 z" fill={art.accent} opacity="0.85" />
  return null
}

function Bill({ art }: { art: ArtSpec }) {
  const fill = art.bill
  if (art.billShape === 'spoon') return <path d="M56 -6 q22 2 24 10 q-10 8 -26 2 z" fill={fill} />
  if (art.billShape === 'hook') return <path d="M56 -8 l20 2 l-2 8 l-10 4 z" fill={fill} />
  if (art.billShape === 'narrow') return <path d="M56 -6 l22 2 l-18 5 z" fill={fill} />
  if (art.billShape === 'small') return <path d="M56 -4 l12 2 l-10 4 z" fill={fill} />
  return <path d="M56 -6 l20 1 v6 l-20 3 z" fill={fill} />
}

function Outfit({ art }: { art: ArtSpec }) {
  const outfit: Outfit = art.outfit
  if (outfit === 'wizard') {
    return (
      <g>
        <path d="M28 -28 L48 -62 L68 -26 Z" fill="#2a2150" />
        <rect x="30" y="-30" width="36" height="6" fill="#2a2150" />
        <circle cx="48" cy="-40" r="3" fill="#f2d15a" />
        <path d="M-20 20 l-30 36" stroke="#c9a46a" strokeWidth="3" />
        <circle cx="-50" cy="58" r="5" fill={art.accent} />
      </g>
    )
  }
  if (outfit === 'pirate') {
    return (
      <g>
        <path d="M24 -30 h40 l-4 10 h-32 z" fill="#1c1c1c" />
        <path d="M22 -22 h44 v6 h-44 z" fill="#f4f1e6" />
        <path d="M40 -12 h12 v8 h-8 z" fill="#111" />
        <path d="M18 8 q20 16 36 0" stroke="#c4473a" strokeWidth="4" fill="none" />
      </g>
    )
  }
  if (outfit === 'knight') {
    return (
      <g>
        <path d="M26 -30 h36 v16 h-36 z" fill="#d5dbe2" stroke="#8a939e" />
        <path d="M40 -46 h12 l-2 16 h-8 z" fill={art.accent} />
        <path d="M-46 8 h22 v26 h-22 z" fill="#e8eef4" stroke="#8a939e" />
        <path d="M-40 16 h10" stroke={art.accent} strokeWidth="3" />
      </g>
    )
  }
  if (outfit === 'dj') {
    return (
      <g>
        <path d="M24 -18 q24 -20 40 2" fill="none" stroke="#1c1c1c" strokeWidth="4" />
        <circle cx="24" cy="-16" r="6" fill="#222" />
        <circle cx="64" cy="-12" r="6" fill="#222" />
        <path d="M36 -8 h16 v6 h-16 z" fill="#111" opacity="0.85" />
      </g>
    )
  }
  if (outfit === 'samurai') {
    return (
      <g>
        <path d="M24 -32 h36 l4 14 h-44 z" fill="#1e2430" />
        <path d="M30 -32 l12 -16 l12 16" fill={art.accent} />
        <path d="M16 4 l34 8" stroke="#c9ccd4" strokeWidth="3" />
        <path d="M18 2 l28 6" stroke="#d8d2c4" strokeWidth="2" />
      </g>
    )
  }
  if (outfit === 'crown') {
    return <path d="M28 -30 l6 -12 l8 8 l8 -14 l8 14 l6 -8 l6 12 z" fill="#e7b423" stroke="#a87410" />
  }
  if (outfit === 'scarf') {
    return <path d="M30 4 q16 12 8 22 q-14 -4 -8 -22 z" fill={art.accent} />
  }
  if (outfit === 'goggles') {
    return (
      <g fill="none" stroke="#e8eef2" strokeWidth="2">
        <circle cx="42" cy="-10" r="6" />
        <circle cx="56" cy="-10" r="6" />
        <path d="M48 -10 h2" />
      </g>
    )
  }
  return null
}

function SpellGlyph({ id, art }: { id: string; art: ArtSpec }) {
  return (
    <g transform="translate(120 168)">
      <circle r="54" fill="rgba(255,255,255,0.18)" />
      <circle r="40" fill="rgba(255,248,230,0.82)" stroke={art.head} strokeWidth="3" />
      <g fill={art.head} stroke={art.accent} strokeWidth="1.6">
        {spellMotif(id)}
      </g>
    </g>
  )
}

function spellMotif(id: string) {
  switch (id) {
    case 'breadcrumb-frenzy':
      return (
        <g stroke="none">
          <circle cx="-10" cy="-4" r="5" />
          <circle cx="8" cy="-8" r="4" />
          <circle cx="2" cy="8" r="6" />
        </g>
      )
    case 'tidal-splash':
      return <path d="M-22 8 q10 -20 22 0 q10 -20 22 0" fill="none" strokeWidth="4" />
    case 'feather-shield':
      return <path d="M0 -22 q16 14 0 36 q-16 -22 0 -36 z" stroke="none" />
    case 'quack-echo':
      return (
        <g fill="none" strokeWidth="3">
          <circle r="8" />
          <circle r="16" />
          <circle r="24" />
        </g>
      )
    case 'migration-gust':
      return <path d="M-24 -8 h28 M-18 2 h34 M-24 12 h22" fill="none" strokeWidth="4" />
    case 'muddy-waters':
      return <ellipse cy="6" rx="22" ry="12" stroke="none" />
    case 'golden-egg':
      return <ellipse cy="2" rx="14" ry="20" fill="#e7b12a" stroke="none" />
    case 'dive-bomb':
      return <path d="M0 -24 l12 36 h-24 z" stroke="none" />
    case 'pond-fog':
      return (
        <g fill="none" strokeWidth="4">
          <path d="M-22 -8 h44" />
          <path d="M-16 4 h32" />
          <path d="M-22 16 h44" />
        </g>
      )
    case 'synchronized-swim':
      return (
        <g stroke="none">
          <ellipse cx="-12" rx="8" ry="5" />
          <ellipse cx="12" rx="8" ry="5" />
        </g>
      )
    case 'reeds-ambush':
      return (
        <g fill="none" strokeWidth="4">
          <path d="M-12 20 V-22" />
          <path d="M0 22 V-28" />
          <path d="M12 20 V-18" />
        </g>
      )
    case 'lily-pad-launch':
      return <path d="M-18 6 a18 18 0 1 1 36 0 z" />
    case 'downy-molt':
      return <path d="M-8 -16 q14 8 0 28 q-16 -12 0 -28 z" stroke="none" />
    case 'nest-egg-cache':
      return (
        <g>
          <path d="M-20 10 q20 16 40 0" fill="none" strokeWidth="4" />
          <ellipse cy="-4" rx="8" ry="12" fill="#e7b12a" stroke="none" />
        </g>
      )
    case 'alarm-quack':
      return <path d="M-12 -16 h14 v28 h-14 z M6 -8 h14 M6 0 h16 M6 8 h12" fill="none" strokeWidth="4" />
    case 'current-snatch':
      return <path d="M-24 0 q12 -14 24 0 q12 14 24 0" fill="none" strokeWidth="4" />
    case 'dewdrop-draught':
      return <path d="M0 -20 q14 16 0 34 q-14 -18 0 -34 z" stroke="none" />
    case 'cattail-barricade':
      return (
        <g>
          <rect x="-24" y="-4" width="48" height="8" stroke="none" />
          <path d="M-14 6 v18 M0 6 v22 M14 6 v18" fill="none" strokeWidth="4" />
        </g>
      )
    case 'bill-drill':
      return <path d="M-6 -22 h12 l-3 36 h-6 z" stroke="none" />
    case 'eclipse-veil':
      return (
        <g stroke="none">
          <circle r="16" />
          <circle cx="8" r="14" fill="#f7f1de" />
        </g>
      )
    case 'brood-call':
      return (
        <g stroke="none">
          <circle cx="-10" cy="4" r="7" />
          <circle cx="10" cy="6" r="5" />
          <circle cy="-8" r="4" />
        </g>
      )
    default:
      return <circle r="10" stroke="none" />
  }
}

export function EnemyArt({ defId }: { defId: string }) {
  const enemy = getEnemy(defId)
  return (
    <svg viewBox="0 0 120 86" className="enemy-art" role="img" aria-label={enemy.name}>
      <ellipse cx="60" cy="74" rx="36" ry="6" fill="#08343c" opacity="0.35" />
      <g fill={enemy.body} stroke={enemy.accent} strokeWidth="2">
        {silhouette(defId)}
      </g>
    </svg>
  )
}

function silhouette(id: string) {
  switch (id) {
    case 'minnow-school':
      return (
        <g stroke="none">
          <ellipse cx="40" cy="48" rx="14" ry="5" />
          <ellipse cx="70" cy="40" rx="16" ry="6" />
          <ellipse cx="58" cy="56" rx="12" ry="4" />
        </g>
      )
    case 'stray-alley-cat':
      return (
        <g>
          <ellipse cx="62" cy="52" rx="24" ry="14" />
          <circle cx="84" cy="36" r="12" />
          <path d="M74 28 l-4 -12 l8 8 M94 28 l4 -12 l-8 8" />
        </g>
      )
    case 'bullfrog':
      return (
        <g>
          <ellipse cx="60" cy="52" rx="26" ry="16" />
          <circle cx="46" cy="34" r="8" />
          <circle cx="74" cy="34" r="8" />
        </g>
      )
    case 'weasel':
      return (
        <g>
          <ellipse cx="64" cy="50" rx="30" ry="10" />
          <circle cx="92" cy="42" r="8" />
        </g>
      )
    case 'snapping-turtle':
      return (
        <g>
          <ellipse cx="60" cy="50" rx="28" ry="16" />
          <circle cx="90" cy="48" r="8" />
        </g>
      )
    case 'raccoon':
      return (
        <g>
          <ellipse cx="58" cy="52" rx="22" ry="14" />
          <circle cx="82" cy="40" r="12" />
          <path d="M74 36 h16" stroke="#111" />
        </g>
      )
    case 'northern-pike':
      return <path d="M20 48 l50 -12 l22 12 l-22 12 z M92 48 l16 -8 v16 z" />
    case 'mink':
      return (
        <g>
          <ellipse cx="62" cy="50" rx="26" ry="11" />
          <circle cx="90" cy="42" r="8" />
        </g>
      )
    case 'great-blue-heron':
      return (
        <g>
          <ellipse cx="58" cy="40" rx="16" ry="10" />
          <circle cx="78" cy="32" r="7" />
          <path d="M84 32 l16 2" fill="none" />
          <path d="M52 50 v24 M64 50 v26" fill="none" />
        </g>
      )
    case 'red-fox':
      return (
        <g>
          <ellipse cx="58" cy="52" rx="22" ry="13" />
          <circle cx="82" cy="38" r="11" />
          <path d="M74 30 l-2 -12 l10 8 M92 30 l2 -12 l-10 8" />
        </g>
      )
    case 'red-tailed-hawk':
      return (
        <g>
          <path d="M48 46 q-30 -20 -36 4 q20 -4 36 4 M72 46 q30 -20 36 4 q-20 -4 -36 4" />
          <ellipse cx="60" cy="48" rx="12" ry="10" />
        </g>
      )
    case 'largemouth-bass':
      return <path d="M18 50 q30 -28 62 0 q-20 20 -62 0 z M80 50 l18 -10 v20 z" />
    case 'barn-owl':
      return (
        <g>
          <ellipse cx="60" cy="46" rx="18" ry="20" />
          <circle cx="52" cy="44" r="6" fill="#f4efe2" />
          <circle cx="68" cy="44" r="6" fill="#f4efe2" />
        </g>
      )
    case 'osprey':
      return (
        <g>
          <path d="M50 44 q-34 -8 -40 8 q22 0 40 2 M70 44 q34 -8 40 8 q-22 0 -40 2" />
          <ellipse cx="60" cy="46" rx="10" ry="12" />
        </g>
      )
    case 'coyote':
      return (
        <g>
          <ellipse cx="56" cy="52" rx="24" ry="13" />
          <circle cx="84" cy="38" r="11" />
          <path d="M76 30 l0 -12 l8 8 M94 30 l2 -12 l-8 8" />
        </g>
      )
    case 'alligator':
      return (
        <g>
          <ellipse cx="58" cy="52" rx="34" ry="10" />
          <path d="M78 48 h28 l-4 8 h-24 z" />
        </g>
      )
    default:
      return (
        <g>
          <path d="M16 58 q24 -40 70 -8 q10 20 -20 16 q-30 10 -50 -8 z" />
          <circle cx="78" cy="36" r="7" />
        </g>
      )
  }
}
