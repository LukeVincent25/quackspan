import { useEffect, useRef } from 'react'

export interface PondPulse {
  id: number
  x: number
  y: number
  born: number
  splash?: boolean
  kind?: 'ripple' | 'splash' | 'feather' | 'sparkle' | 'coin' | 'slam'
  power?: number
}

export function WaterCanvas({ pulses }: { pulses: PondPulse[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pulsesRef = useRef(pulses)
  const ambientRef = useRef<PondPulse[]>([])
  pulsesRef.current = pulses

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let raf = 0
    const draw = (time: number) => {
      const parent = canvas.parentElement
      if (!parent) {
        raf = requestAnimationFrame(draw)
        return
      }
      const w = Math.max(1, parent.clientWidth)
      const h = Math.max(1, parent.clientHeight)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.floor(w * dpr)
      const ph = Math.floor(h * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const sky = ctx.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#d5efe8')
      sky.addColorStop(0.18, '#7ec8c4')
      sky.addColorStop(0.45, '#1f8b8a')
      sky.addColorStop(1, '#0c3c48')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)

      ctx.fillStyle = 'rgba(255, 236, 180, 0.55)'
      ctx.beginPath()
      ctx.ellipse(w * 0.72, h * 0.12, 26, 26, 0, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = 'rgba(255, 244, 210, 0.18)'
      ctx.beginPath()
      ctx.ellipse(w * 0.72, h * 0.34 + Math.sin(time / 900) * 2, 18, 48, 0, 0, Math.PI * 2)
      ctx.fill()

      for (let band = 0; band < 7; band++) {
        ctx.beginPath()
        const y = h * (0.28 + band * 0.09)
        for (let x = 0; x <= w; x += 12) {
          const wave = Math.sin(x / 70 + time / 700 + band) * (4 + band * 0.4)
          if (x === 0) ctx.moveTo(x, y + wave)
          else ctx.lineTo(x, y + wave)
        }
        ctx.strokeStyle = `rgba(223, 255, 248, ${0.08 + band * 0.015})`
        ctx.lineWidth = 2
        ctx.stroke()
      }

      for (let i = 0; i < 10; i++) {
        const cx = ((i * 97 + time / 40) % (w + 40)) - 20
        const cy = h * (0.4 + (i % 5) * 0.1) + Math.sin(time / 500 + i) * 4
        ctx.fillStyle = `rgba(190, 255, 240, ${0.05 + (i % 3) * 0.03})`
        ctx.beginPath()
        ctx.ellipse(cx, cy, 30 + (i % 4) * 8, 8, 0, 0, Math.PI * 2)
        ctx.fill()
      }

      lily(ctx, w * 0.18, h * 0.62, 28, 0.4, time)
      lily(ctx, w * 0.3, h * 0.74, 22, 1.2, time)
      lily(ctx, w * 0.78, h * 0.68, 26, 2.1, time)
      reeds(ctx, w, h, time, 'left')
      reeds(ctx, w, h, time, 'right')

      for (let i = 0; i < 14; i++) {
        const gx = ((Math.sin(time / 1600 + i * 1.7) * 0.5 + 0.5) * 0.7 + 0.15) * w
        const gy = h * (0.32 + (i % 5) * 0.1) + Math.sin(time / 400 + i) * 3
        ctx.fillStyle = `rgba(255,255,255,${0.12 + 0.18 * Math.abs(Math.sin(time / 280 + i))})`
        ctx.fillRect(gx, gy, 8, 1.4)
      }
      if (ambientRef.current.length < 4 && Math.random() < 0.01) {
        ambientRef.current.push({
          id: time,
          x: 0.18 + Math.random() * 0.64,
          y: 0.34 + Math.random() * 0.36,
          born: time,
          kind: 'ripple',
          power: 0.4,
        })
      }
      ambientRef.current = ambientRef.current.filter((pulse) => time - pulse.born < 1800)
      const now = time
      for (const pulse of [...ambientRef.current, ...pulsesRef.current]) {
        const life = pulse.kind === 'coin' || pulse.kind === 'sparkle' || pulse.kind === 'feather' ? 900 : pulse.splash || pulse.kind === 'slam' ? 1200 : 1600
        const age = (now - pulse.born) / life
        if (age < 0 || age > 1) continue
        const x = pulse.x * w
        const y = pulse.y * h
        const power = pulse.power ?? (pulse.splash ? 1.4 : 1)
        if (pulse.kind === 'feather') {
          ctx.save()
          ctx.translate(x + Math.sin(age * 6) * 10, y - age * 36)
          ctx.rotate(age * 2)
          ctx.fillStyle = `rgba(246,241,228,${1 - age})`
          ctx.beginPath()
          ctx.ellipse(0, 0, 5, 2.2, 0.4, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
          continue
        }
        if (pulse.kind === 'sparkle') {
          ctx.save()
          ctx.translate(x, y - age * 28)
          ctx.strokeStyle = `rgba(255,236,170,${1 - age})`
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(-6, 0)
          ctx.lineTo(6, 0)
          ctx.moveTo(0, -6)
          ctx.lineTo(0, 6)
          ctx.stroke()
          ctx.restore()
          continue
        }
        if (pulse.kind === 'coin') {
          ctx.save()
          ctx.translate(x + Math.sin(age * 8) * 8, y - age * 42)
          ctx.fillStyle = `rgba(231,180,35,${1 - age})`
          ctx.beginPath()
          ctx.ellipse(0, 0, 6, 6 * (0.4 + Math.abs(Math.sin(age * 10)) * 0.6), 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
          continue
        }
        const rings = pulse.kind === 'slam' || power > 1.5 ? 5 : 3
        for (let ring = 0; ring < rings; ring++) {
          const progress = Math.min(1, age * 0.92 + ring * 0.1)
          ctx.beginPath()
          ctx.ellipse(x, y, (8 + power * 6) + progress * (34 + ring * 18) * power, (5 + power * 2) + progress * (10 + ring * 5) * power, 0, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(255,255,255,${(1 - progress) * (pulse.splash || pulse.kind === 'slam' ? 0.8 : 0.5)})`
          ctx.lineWidth = pulse.kind === 'slam' ? 3 : 1.8
          ctx.stroke()
        }
        if (pulse.splash || pulse.kind === 'slam') {
          const drops = pulse.kind === 'slam' ? 10 : 6
          for (let drop = 0; drop < drops; drop++) {
            const ang = (drop / drops) * Math.PI * 2 + pulse.id
            const dist = age * (22 + drop * 4) * power
            ctx.fillStyle = `rgba(255,255,255,${1 - age})`
            ctx.beginPath()
            ctx.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist * 0.55 - age * 14, 2 + power, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  return <canvas ref={canvasRef} className="water-canvas" data-testid="water-canvas" />
}

function lily(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, time: number) {
  ctx.save()
  ctx.translate(x, y + Math.sin(time / 650 + rot) * 3)
  ctx.rotate(Math.sin(time / 900 + rot) * 0.08)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, r, 0.45, Math.PI * 2 + 0.15)
  ctx.closePath()
  ctx.fillStyle = '#2f8a45'
  ctx.fill()
  ctx.strokeStyle = '#1d5c30'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.stroke()
  if (r > 24) {
    ctx.fillStyle = '#f4e2ef'
    ctx.beginPath()
    ctx.ellipse(r * 0.2, -r * 0.15, 4, 3, 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function reeds(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, side: 'left' | 'right') {
  const origin = side === 'left' ? 0 : w
  const dir = side === 'left' ? 1 : -1
  for (let i = 0; i < 9; i++) {
    const x = origin + dir * (6 + i * 7)
    const sway = Math.sin(time / 800 + i + (side === 'left' ? 0 : 2)) * 6
    ctx.beginPath()
    ctx.moveTo(x, h + 4)
    ctx.quadraticCurveTo(x + sway, h * 0.62, x + sway * 1.3, h * (0.18 + (i % 3) * 0.06))
    ctx.strokeStyle = i % 2 === 0 ? '#245c34' : '#3d7a45'
    ctx.lineWidth = 2
    ctx.stroke()
    if (i % 2 === 0) {
      ctx.fillStyle = '#6a4a28'
      ctx.beginPath()
      ctx.ellipse(x + sway * 1.3, h * (0.18 + (i % 3) * 0.06), 3, 8, sway / 30, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
