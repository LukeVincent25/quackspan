import { getCard } from '@shared/cards'
import type { ArtSpec, EnemyPublic, PublicCard, PublicPlayer } from '@shared/types'
import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { CardFace } from '../cards'
import { CommanderBadge } from '../commanders-view'
import type { PondPulse } from '../water'
import { DuckModel } from './DuckModel'
import { WaterSurface } from './water'

export type CameraView = 'seat' | 'wide' | 'pond'
type Visual = 'bottom' | 'left' | 'top' | 'right'

const VIEWS: Record<CameraView, { pos: [number, number, number]; target: [number, number, number] }> = {
  seat: { pos: [0, 1.88, 1.38], target: [0, 0.58, -0.22] },
  wide: { pos: [7.2, 5.4, 8.4], target: [0, 0.35, -1.1] },
  pond: { pos: [0.08, 1.42, 0.82], target: [0, 0.8, -0.04] },
}

const STARTER_ART: ArtSpec = {
  seed: 1,
  body: '#f2c84b',
  head: '#f6de6a',
  bill: '#e0903a',
  wing: '#e0b050',
  belly: '#fff4c4',
  accent: '#e7b423',
  water: '#1a6d74',
  sky: '#d7ecf2',
  pattern: 'solid',
  billShape: 'flat',
  pose: 'swim',
  crest: false,
  tuft: false,
  eyeRing: false,
  scene: 'pond',
  outfit: 'none',
}

function woodTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.Texture()
  ctx.fillStyle = '#6d4126'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = `rgba(42, 18, 8, ${0.05 + (i % 5) * 0.03})`
    ctx.lineWidth = 1 + (i % 3)
    ctx.beginPath()
    const y = (i * 37) % 512
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(140, y + 10, 300, y - 14, 512, y + 4)
    ctx.stroke()
  }
  for (let x = 40; x < 512; x += 90) {
    ctx.strokeStyle = 'rgba(90, 50, 24, 0.18)'
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 8, 512)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.repeat.set(1.4, 1.4)
  return tex
}

function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          varying vec3 vPos;
          void main() {
            vec3 dir = normalize(vPos);
            vec3 top = vec3(0.33, 0.55, 0.82);
            vec3 mid = vec3(0.62, 0.78, 0.86);
            vec3 hor = vec3(0.99, 0.74, 0.46);
            float h = dir.y;
            vec3 col = mix(hor, mid, smoothstep(-0.02, 0.22, h));
            col = mix(col, top, smoothstep(0.08, 0.72, h));
            float sun = pow(max(dot(dir, normalize(vec3(0.62, 0.32, 0.28))), 0.0), 80.0);
            col += vec3(1.0, 0.82, 0.48) * sun * 1.15;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  )
  return (
    <mesh frustumCulled={false}>
      <sphereGeometry args={[46, 28, 18]} />
      <primitive object={mat} attach="material" />
    </mesh>
  )
}

function Broadleaf({ position, scale }: { position: [number, number, number]; scale: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 1.4, 6]} />
        <meshStandardMaterial color="#6a4630" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.7, 0]} castShadow>
        <sphereGeometry args={[0.72, 12, 10]} />
        <meshStandardMaterial color="#2f7a3a" roughness={0.82} />
      </mesh>
      <mesh position={[0.35, 1.45, 0.2]} castShadow>
        <sphereGeometry args={[0.42, 10, 8]} />
        <meshStandardMaterial color="#3d8c48" roughness={0.8} />
      </mesh>
    </group>
  )
}

function Tree({ position, scale, tint }: { position: [number, number, number]; scale: number; tint: string }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.14, 1.5, 6]} />
        <meshStandardMaterial color="#5c3b24" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.7, 0]} castShadow>
        <coneGeometry args={[0.62, 1.15, 7]} />
        <meshStandardMaterial color="#1d4a2c" roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.25, 0]} castShadow>
        <coneGeometry args={[0.48, 0.95, 7]} />
        <meshStandardMaterial color={tint} roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.7, 0]} castShadow>
        <coneGeometry args={[0.28, 0.62, 6]} />
        <meshStandardMaterial color="#6eaa62" roughness={0.74} />
      </mesh>
    </group>
  )
}

function Grove({ count }: { count: number }) {
  const trees = useMemo(() => {
    const list: { position: [number, number, number]; scale: number; tint: string }[] = []
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.15
      const z = Math.sin(angle)
      if (z > 0.35) continue
      const radius = 4.7 + (i % 5) * 0.72
      list.push({
        position: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius],
        scale: 0.95 + (i % 4) * 0.22,
        tint: i % 3 === 0 ? '#3f8a4c' : i % 3 === 1 ? '#245c32' : '#4e9a58',
      })
    }
    return list
  }, [count])
  return (
    <group>
      {trees.map((tree, index) => (
        <Tree key={index} {...tree} />
      ))}
    </group>
  )
}

function CameraRig({ view, nonce, shake }: { view: CameraView; nonce: number; shake: number }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as { target: THREE.Vector3; update: () => void } | null
  const blend = useRef(1)
  useEffect(() => {
    blend.current = 0
  }, [view, nonce])
  useFrame((_, delta) => {
    const goal = VIEWS[view]
    if (blend.current < 1) {
      blend.current = Math.min(1, blend.current + delta * 1.6)
      const k = 1 - Math.pow(1 - blend.current, 3)
      camera.position.lerp(new THREE.Vector3(...goal.pos), k * 0.35 + 0.02)
      controls?.target.lerp(new THREE.Vector3(...goal.target), k * 0.35 + 0.02)
    }
    controls?.update()
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const perspective = camera as THREE.PerspectiveCamera
      const goalFov = view === 'wide' ? 64 : view === 'pond' ? 40 : 50
      perspective.fov += (goalFov - perspective.fov) * 0.12
      perspective.updateProjectionMatrix()
    }
    if (shake > 0) {
      const wobble = shake * 0.03
      camera.position.x += Math.sin(performance.now() * 0.05) * wobble
      camera.position.y += Math.cos(performance.now() * 0.07) * wobble * 0.35
    }
  })
  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={1.05}
      maxDistance={16}
      minPolarAngle={0.42}
      maxPolarAngle={1.38}
      target={VIEWS.seat.target}
    />
  )
}

function CardPiece({
  cardId,
  size,
  mythicMark,
  testId,
  played,
  cost,
  disabled,
  onClick,
  onPreview,
}: {
  cardId: string
  size: 'hand' | 'market' | 'mini'
  mythicMark?: boolean
  testId?: string
  played?: boolean
  cost?: number
  disabled?: boolean
  onClick?: () => void
  onPreview?: (id: string | null) => void
}) {
  const def = getCard(cardId)
  return (
    <button
      type="button"
      className={`table-piece ${played ? 'played-piece' : ''}`}
      data-testid={testId}
      data-played-card={played ? 'yes' : undefined}
      data-cost={cost}
      data-card-id={cardId}
      disabled={disabled}
      onMouseEnter={() => onPreview?.(cardId)}
      onMouseLeave={() => onPreview?.(null)}
      onClick={onClick}
    >
      {played && <span className={`duck3d${mythicMark || def.mythic ? ' mythic' : ''}`} data-testid="duck-3d" />}
      <CardFace cardId={cardId} size={size} />
    </button>
  )
}

function SeatPlaque({
  player,
  visual,
  picking,
  onRival,
  onInspect,
  quack,
}: {
  player: PublicPlayer
  visual: Visual
  picking: boolean
  onRival: (id: string) => void
  onInspect: (value: { name: string; cards: { uid: string; cardId: string }[]; kind: string } | null) => void
  quack: boolean
}) {
  const rival = picking && !player.isYou
  return (
    <div
      className={`seat-plaque ${player.isYou ? 'you' : ''} ${player.isActive ? 'active' : ''} ${rival ? 'rival-target' : ''}`}
      data-testid={`bank-${visual}`}
      onClick={() => rival && onRival(player.id)}
    >
      {quack && <div className="bubble">Quack!</div>}
      <div className="bank-main">
        <header>
          <CommanderBadge id={player.commanderId} />
          <strong>{player.name}</strong>
          {player.isYou && <em>You</em>}
          {player.isBot && <em>Bot</em>}
        </header>
        <div className="res">
          <span>{player.gold}g</span>
          <span>{player.vp} eggs</span>
          <span>
            {player.shield}/{player.maxShield}
          </span>
        </div>
      </div>
      <div className="seat-piles">
        <button
          type="button"
          className="btn ghost pile-btn"
          data-testid={player.isYou ? 'open-deck' : undefined}
          onClick={(event) => {
            event.stopPropagation()
            onInspect({ name: player.name, cards: [], kind: `deck of ${player.deckCount}, face down` })
          }}
        >
          Deck {player.deckCount}
        </button>
        <button
          type="button"
          className="btn ghost pile-btn"
          data-testid={player.isYou ? 'open-discard' : undefined}
          onClick={(event) => {
            event.stopPropagation()
            onInspect({ name: player.name, cards: player.discard, kind: 'discard' })
          }}
        >
          Discard {player.discard.length}
        </button>
      </div>
    </div>
  )
}

function Swimmers() {
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const node = group.current
    if (!node) return
    node.rotation.y = clock.elapsedTime * 0.12
  })
  return (
    <group ref={group}>
      {[0, 2.1, 4.2].map((angle) => (
        <group key={angle} position={[Math.cos(angle) * 7.2, 0.06, Math.sin(angle) * 7.2]} rotation={[0, -angle + Math.PI / 2, 0]}>
          <DuckModel art={STARTER_ART} scale={1.8} swim />
        </group>
      ))}
    </group>
  )
}

export function TableScene({
  you,
  seats,
  enemies,
  market,
  synergies,
  pulses,
  floaters,
  shake,
  recoil,
  view,
  viewNonce,
  myTurn,
  phase,
  gold,
  buys,
  picking,
  quacks,
  onPreview,
  onBuy,
  onEnemy,
  onRival,
  onInspect,
}: {
  you: PublicPlayer & { hand: PublicCard[] }
  seats: Record<Visual, PublicPlayer>
  enemies: EnemyPublic[]
  market: PublicCard[]
  synergies: { id: string; label: string }[]
  pulses: PondPulse[]
  floaters: { id: number; text: string; kind: string }[]
  shake: number
  recoil: string | null
  view: CameraView
  viewNonce: number
  myTurn: boolean
  phase: string
  gold: number
  buys: number
  picking: boolean
  quacks: string[]
  onPreview: (id: string | null) => void
  onBuy: (index: number) => void
  onEnemy: (uid: string) => void
  onRival: (id: string) => void
  onInspect: (value: { name: string; cards: { uid: string; cardId: string }[]; kind: string } | null) => void
}) {
  const wood = useMemo(() => woodTexture(), [])
  const [quality, setQuality] = useState<'high' | 'low'>('high')
  const segments = quality === 'high' ? 72 : 36
  const treeCount = quality === 'high' ? 18 : 10
  return (
    <div className="scene-stage" data-testid="table-scene" data-quality={quality}>
      <SceneCanvas
        onQuality={setQuality}
        quality={quality}
        wood={wood}
        segments={segments}
        treeCount={treeCount}
        you={you}
        seats={seats}
        enemies={enemies}
        market={market}
        synergies={synergies}
        pulses={pulses}
        floaters={floaters}
        shake={shake}
        recoil={recoil}
        view={view}
        viewNonce={viewNonce}
        myTurn={myTurn}
        phase={phase}
        gold={gold}
        buys={buys}
        picking={picking}
        quacks={quacks}
        onPreview={onPreview}
        onBuy={onBuy}
        onEnemy={onEnemy}
        onRival={onRival}
        onInspect={onInspect}
      />
    </div>
  )
}

function SceneCanvas(props: {
  wood: THREE.Texture
  segments: number
  treeCount: number
  quality: 'high' | 'low'
  onQuality: (quality: 'high' | 'low') => void
  you: PublicPlayer & { hand: PublicCard[] }
  seats: Record<Visual, PublicPlayer>
  enemies: EnemyPublic[]
  market: PublicCard[]
  synergies: { id: string; label: string }[]
  pulses: PondPulse[]
  floaters: { id: number; text: string; kind: string }[]
  shake: number
  recoil: string | null
  view: CameraView
  viewNonce: number
  myTurn: boolean
  phase: string
  gold: number
  buys: number
  picking: boolean
  quacks: string[]
  onPreview: (id: string | null) => void
  onBuy: (index: number) => void
  onEnemy: (uid: string) => void
  onRival: (id: string) => void
  onInspect: (value: { name: string; cards: { uid: string; cardId: string }[]; kind: string } | null) => void
}) {
  const {
    wood,
    segments,
    treeCount,
    quality,
    you,
    seats,
    enemies,
    market,
    synergies,
    pulses,
    floaters,
    shake,
    recoil,
    view,
    viewNonce,
    myTurn,
    phase,
    gold,
    buys,
    picking,
    quacks,
    onPreview,
    onBuy,
    onEnemy,
    onRival,
    onInspect,
    onQuality,
  } = props
  return (
    <R3F
      onQuality={onQuality}
      quality={quality}
      view={view}
      viewNonce={viewNonce}
      shake={shake}
      wood={wood}
      segments={segments}
      treeCount={treeCount}
      pulses={pulses}
      seats={seats}
      you={you}
      enemies={enemies}
      market={market}
      synergies={synergies}
      floaters={floaters}
      recoil={recoil}
      myTurn={myTurn}
      phase={phase}
      gold={gold}
      buys={buys}
      picking={picking}
      quacks={quacks}
      onPreview={onPreview}
      onBuy={onBuy}
      onEnemy={onEnemy}
      onRival={onRival}
      onInspect={onInspect}
    />
  )
}

function R3F(props: {
  quality: 'high' | 'low'
  view: CameraView
  viewNonce: number
  shake: number
  wood: THREE.Texture
  segments: number
  treeCount: number
  pulses: PondPulse[]
  seats: Record<Visual, PublicPlayer>
  you: PublicPlayer & { hand: PublicCard[] }
  enemies: EnemyPublic[]
  market: PublicCard[]
  synergies: { id: string; label: string }[]
  floaters: { id: number; text: string; kind: string }[]
  recoil: string | null
  myTurn: boolean
  phase: string
  gold: number
  buys: number
  picking: boolean
  quacks: string[]
  onQuality: (quality: 'high' | 'low') => void
  onPreview: (id: string | null) => void
  onBuy: (index: number) => void
  onEnemy: (uid: string) => void
  onRival: (id: string) => void
  onInspect: (value: { name: string; cards: { uid: string; cardId: string }[]; kind: string } | null) => void
}) {
  const pebbles = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    if (!ctx) return new THREE.Texture()
    ctx.fillStyle = '#c6a56e'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#8a6844' : i % 3 === 1 ? '#d8c090' : '#6e7a72'
      ctx.beginPath()
      ctx.arc((i * 47) % 256, (i * 89) % 256, 3 + (i % 5), 0, Math.PI * 2)
      ctx.fill()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    return tex
  }, [])
  return (
    <Canvas
      className="pond-gl"
      shadows
      dpr={props.quality === 'high' ? [1, 1.5] : [1, 1.25]}
      camera={{ position: VIEWS.seat.pos, fov: 50, near: 0.06, far: 80 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance', alpha: false }}
      onCreated={({ gl }) => {
        gl.domElement.dataset.testid = 'water-canvas'
        gl.setClearColor('#8eb4c9')
        const ext = gl.getContext().getExtension('WEBGL_debug_renderer_info')
        const name = ext ? String(gl.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
        if (/swiftshader|llvmpipe|softpipe|software/i.test(name)) props.onQuality('low')
      }}
    >
      <color attach="background" args={['#8eb4c9']} />
      <fog attach="fog" args={['#e7d3b0', 38, 72]} />
      <hemisphereLight args={['#f2e2c2', '#3d6a48', 0.72]} />
      <directionalLight
        position={[8, 11, 5]}
        intensity={1.45}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={40}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <SkyDome />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <circleGeometry args={[40, 40]} />
        <meshStandardMaterial color="#2f5a34" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} receiveShadow>
        <ringGeometry args={[4.15, 6.4, 64]} />
        <meshStandardMaterial color="#cbb98a" roughness={0.95} />
      </mesh>
      <WaterSurface
        pulses={props.pulses}
        radius={4.2}
        position={[0, 0.03, 0]}
        segments={props.quality === 'high' ? 96 : 64}
        chop={0.07}
        wave={1.35}
        deep="#08343c"
        shallow="#1a6a62"
        anchors={[
          [1.02, -0.62],
          [-1.02, -0.62],
          [1.02, 0.42],
          [-1.02, 0.42],
        ]}
      />
      <Grove count={props.treeCount} />
      <Broadleaf position={[-3.4, 0, -4.6]} scale={1.25} />
      <Broadleaf position={[3.6, 0, -5.1]} scale={1.45} />
      <Broadleaf position={[0.2, 0, -5.6]} scale={1.15} />
      <Tree position={[-4.8, 0, -3.2]} scale={1.15} tint="#2a6a38" />
      <Tree position={[5.1, 0, -2.6]} scale={1.25} tint="#3f8a4c" />
      <Tree position={[-5.4, 0, -5.2]} scale={1.35} tint="#245c32" />
      <Tree position={[4.4, 0, -5.8]} scale={1.2} tint="#4e9a58" />
      <ShoreRocks />
      <OuterPads />
      <ShoreReeds />
      <Swimmers />
      {props.quality === 'high' && <Fireflies />}
      <DriftingLeaves />
      <group position={[0, 0.8, 0]}>
        <TableTop wood={props.wood} />
        <mesh position={[0, 0.03, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.48, 24]} />
          <meshStandardMaterial map={pebbles} roughness={1} />
        </mesh>
        <WaterSurface
          pulses={props.pulses}
          radius={0.48}
          position={[0, 0.055, -0.02]}
          segments={64}
          chop={0.004}
          wave={8}
          deep="#0c4a52"
          shallow="#3a9a88"
          clear
        />
        <mesh position={[0, 0.055, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.58, 40]} />
          <meshStandardMaterial color="#b7a48c" roughness={0.72} />
        </mesh>
        <Cattails position={[-0.55, 0, -0.42]} />
        <Cattails position={[0.58, 0, -0.38]} />
        <Cattails position={[0.08, 0, -0.62]} />
        {props.enemies.map((enemy, index) => (
          <EnemyToken
            key={enemy.uid}
            enemy={enemy}
            index={index}
            recoil={props.recoil === enemy.uid}
            onEnemy={() => props.onEnemy(enemy.uid)}
          />
        ))}
        <MarketRow
          market={props.market}
          myTurn={props.myTurn}
          phase={props.phase}
          gold={props.gold}
          buys={props.buys}
          onBuy={props.onBuy}
          onPreview={props.onPreview}
        />
        <PlayedStrip player={props.seats.bottom} position={[0, 0.1, 0.42]} rotationY={0} onPreview={props.onPreview} />
        <PlayedStrip player={props.seats.top} position={[0, 0.08, -0.62]} rotationY={Math.PI} onPreview={props.onPreview} />
        <PlayedStrip player={props.seats.left} position={[-0.98, 0.08, 0]} rotationY={Math.PI / 2} onPreview={props.onPreview} />
        <PlayedStrip player={props.seats.right} position={[0.98, 0.08, 0]} rotationY={-Math.PI / 2} onPreview={props.onPreview} />
        <SeatAnchor visual="top" position={[0, 0.22, -1.05]} player={props.seats.top} picking={props.picking} quacks={props.quacks} onRival={props.onRival} onInspect={props.onInspect} />
        <SeatAnchor visual="left" position={[-1.15, 0.16, 0.15]} player={props.seats.left} picking={props.picking} quacks={props.quacks} onRival={props.onRival} onInspect={props.onInspect} />
        <SeatAnchor visual="right" position={[1.15, 0.16, 0.15]} player={props.seats.right} picking={props.picking} quacks={props.quacks} onRival={props.onRival} onInspect={props.onInspect} />
        <group position={[-0.15, 0.62, 0.22]}>
          {props.synergies.map((synergy) => (
            <Html key={synergy.id} center distanceFactor={0.8} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
              <span className="synergy-chip" data-testid="synergy-chip">
                {synergy.label}
              </span>
            </Html>
          ))}
          {props.floaters.map((floater) => (
            <Html key={floater.id} center distanceFactor={0.8} position={[0, 0.15, 0]} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
              <div className={`floater ${floater.kind}`}>{floater.text}</div>
            </Html>
          ))}
        </group>
      </group>
      <CameraRig view={props.view} nonce={props.viewNonce} shake={props.shake} />
    </Canvas>
  )
}

function TableTop({ wood }: { wood: THREE.Texture }) {
  const geom = useMemo(() => {
    const shape = new THREE.Shape()
    const w = 1.22
    const h = 0.82
    const r = 0.1
    shape.moveTo(-w + r, -h)
    shape.lineTo(w - r, -h)
    shape.quadraticCurveTo(w, -h, w, -h + r)
    shape.lineTo(w, h - r)
    shape.quadraticCurveTo(w, h, w - r, h)
    shape.lineTo(-w + r, h)
    shape.quadraticCurveTo(-w, h, -w, h - r)
    shape.lineTo(-w, -h + r)
    shape.quadraticCurveTo(-w, -h, -w + r, -h)
    const hole = new THREE.Path()
    const steps = 28
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const x = Math.cos(a) * 0.5
      const y = Math.sin(a) * 0.32 - 0.02
      if (i === 0) hole.moveTo(x, y)
      else hole.lineTo(x, y)
    }
    shape.holes.push(hole)
    return new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 8 })
  }, [])
  return (
    <group>
      <mesh geometry={geom} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={wood} roughness={0.78} metalness={0.02} />
      </mesh>
      {[
        [-1.02, -0.42],
        [1.02, -0.42],
        [-1.02, 0.62],
        [1.02, 0.62],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x!, -0.32, z!]} castShadow>
          <cylinderGeometry args={[0.06, 0.07, 0.78, 8]} />
          <meshStandardMaterial color="#4a2c18" roughness={0.86} />
        </mesh>
      ))}
    </group>
  )
}

function LilyPads() {
  const pads = [
    [-0.22, 0.08],
    [0.18, -0.06],
    [0.05, 0.14],
  ]
  return (
    <group position={[0, 0.055, -0.02]}>
      {pads.map(([x, z], index) => (
        <mesh key={index} position={[x!, 0, z!]} rotation={[-Math.PI / 2, 0, index]} scale={[0.16, 0.1, 1]}>
          <circleGeometry args={[1, 12]} />
          <meshStandardMaterial color={index === 1 ? '#2f8f4a' : '#3ea85a'} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function Cattails({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0, 0.045, -0.04].map((dx, index) => (
        <group key={dx} position={[dx, 0, (index - 1) * 0.03]} rotation={[0, 0, (index - 1) * 0.18]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.006, 0.01, 0.32, 5]} />
            <meshStandardMaterial color="#2f6b3c" />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <sphereGeometry args={[0.016, 6, 5]} />
            <meshStandardMaterial color="#8d6230" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function ShoreRocks() {
  const rocks: [number, number, number][] = [
    [-2.4, 0.08, -2.2],
    [2.6, 0.1, -2.5],
    [-3.1, 0.06, 0.4],
    [3.2, 0.07, -0.6],
    [0.4, 0.05, -3.3],
    [-1.2, 0.06, -3.1],
  ]
  return (
    <group>
      {rocks.map(([x, y, z], index) => (
        <mesh key={index} position={[x, y, z]} rotation={[0.2, index, 0.4]} scale={[0.28 + (index % 3) * 0.08, 0.16, 0.22]} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={index % 2 ? '#8d8578' : '#6e675c'} roughness={0.92} />
        </mesh>
      ))}
    </group>
  )
}

function OuterPads() {
  const pads: [number, number][] = [
    [-1.8, 1.4],
    [1.6, 1.7],
    [-2.2, -1.1],
    [2.1, -0.8],
    [0.4, 2.2],
    [-0.6, -2.4],
  ]
  return (
    <group>
      {pads.map(([x, z], index) => (
        <mesh key={index} position={[x, 0.045, z]} rotation={[-Math.PI / 2, 0, index]} scale={[0.28, 0.2, 1]}>
          <circleGeometry args={[1, 10]} />
          <meshStandardMaterial color={index % 2 ? '#2f8a42' : '#3e9a55'} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function ShoreReeds() {
  const clumps = [-2.6, -1.2, 1.4, 2.7]
  return (
    <group>
      {clumps.map((x, index) => (
        <group key={x} position={[x, 0, -2.55 - (index % 2) * 0.35]}>
          {[0, 0.08, -0.06].map((dx, stalk) => (
            <mesh key={stalk} position={[dx, 0.35, 0]} castShadow>
              <cylinderGeometry args={[0.015, 0.02, 0.7, 4]} />
              <meshStandardMaterial color="#1d6a34" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function EnemyToken({ enemy, index, recoil, onEnemy }: { enemy: EnemyPublic; index: number; recoil: boolean; onEnemy: () => void }) {
  const toward = index === 0 ? 0.34 : -0.34
  return (
    <group position={[index === 0 ? -0.78 : 0.78, 0.12, 0.02]}>
      <mesh position={[toward, -0.02, -0.06]} scale={recoil ? 0.9 : 1} castShadow>
        <sphereGeometry args={[0.045, 16, 12]} />
        <meshStandardMaterial color={enemy.body || '#3a6a40'} roughness={0.45} />
      </mesh>
      <mesh position={[0.04, 0.075, 0.015]}>
        <sphereGeometry args={[0.028, 12, 10]} />
        <meshStandardMaterial color={enemy.accent || '#d7e6c8'} />
      </mesh>
      <Html position={[0, 0.28, 0.16]} center distanceFactor={1.15} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <button type="button" className={`enemy-token ${enemy.wounded ? 'wounded' : ''}`} data-testid="enemy" data-uid={enemy.uid} data-hp={enemy.hp} data-max-hp={enemy.maxHp} data-bounty={enemy.bounty} data-wounded={enemy.wounded ? 'yes' : 'no'} onClick={onEnemy}>
          <h3>{enemy.name}</h3>
          <div className="hpbar" aria-hidden>
            <span style={{ width: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%` }} />
          </div>
          <div className="hptext" data-testid="enemy-hp">
            {enemy.hp} / {enemy.maxHp} HP
          </div>
          <div className="bounty-flag" data-testid="bounty">
            <span>Last hit</span>
            <strong>{enemy.bounty} gold</strong>
            <em>
              {enemy.vp} {enemy.vp === 1 ? 'egg' : 'eggs'}
            </em>
          </div>
          {enemy.wounded && (
            <div className="wounded-tag" data-testid="wounded">
              Wounded
            </div>
          )}
          <div>Retaliation {Math.max(0, enemy.attack - enemy.atkPenalty)}</div>
        </button>
      </Html>
    </group>
  )
}

function MarketRow({
  market,
  myTurn,
  phase,
  gold,
  buys,
  onBuy,
  onPreview,
}: {
  market: PublicCard[]
  myTurn: boolean
  phase: string
  gold: number
  buys: number
  onBuy: (index: number) => void
  onPreview: (id: string | null) => void
}) {
  const span = 0.34
  const start = -((market.length - 1) * span) / 2
  return (
    <group position={[0, 0.12, 0.7]}>
      <Html position={[0, 0.16, 0.16]} center distanceFactor={1.35} zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
        <div className="market-heading">POND MARKET</div>
      </Html>
      <group>
        {market.map((card, index) => {
          const cost = getCard(card.cardId).cost
          const affordable = myTurn && phase === 'buy' && gold >= cost && buys > 0
          return (
            <group key={card.uid} position={[start + index * span, 0, 0]} rotation={[-0.7, 0, 0]}>
              <Html center distanceFactor={1.2} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
                <div className="market-tray" data-testid={index === 0 ? 'market-tray' : undefined}>
                  <CardPiece
                    cardId={card.cardId}
                    size="market"
                    testId="market-card"
                    cost={cost}
                    disabled={!affordable}
                    onPreview={onPreview}
                    onClick={() => affordable && onBuy(index)}
                  />
                </div>
              </Html>
            </group>
          )
        })}
      </group>
    </group>
  )
}

function PlayedStrip({
  player,
  position,
  rotationY,
  onPreview,
}: {
  player: PublicPlayer
  position: [number, number, number]
  rotationY: number
  onPreview: (id: string | null) => void
}) {
  const cards = player.flock
  const span = 0.32
  const start = -((Math.max(cards.length, 1) - 1) * span) / 2
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {cards.map((card, index) => {
        const def = getCard(card.cardId)
        return (
          <group key={card.uid} position={[start + index * span, 0, 0]}>
            <group position={[0, 0.16, 0]}>
              <DuckModel art={def.art} mythic={Boolean(def.mythic)} scale={def.mythic ? 0.62 : 0.46} />
            </group>
            <group rotation={[-0.62, 0, 0]}>
              <Html center distanceFactor={1.05} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
                <div className="played-row" data-testid={player.isYou && index === 0 ? 'played-flock' : undefined}>
                  <CardPiece cardId={card.cardId} size="hand" played mythicMark={Boolean(def.mythic)} onPreview={onPreview} />
                </div>
              </Html>
            </group>
          </group>
        )
      })}
    </group>
  )
}

function SeatAnchor({
  visual,
  position,
  player,
  picking,
  quacks,
  onRival,
  onInspect,
}: {
  visual: Visual
  position: [number, number, number]
  player: PublicPlayer
  picking: boolean
  quacks: string[]
  onRival: (id: string) => void
  onInspect: (value: { name: string; cards: { uid: string; cardId: string }[]; kind: string } | null) => void
}) {
  if (player.isYou) return null
  return (
    <group position={position}>
      <mesh position={[-0.12, 0.02, 0]}>
        <boxGeometry args={[0.12, 0.015, 0.16]} />
        <meshStandardMaterial color="#1d6b62" />
      </mesh>
      <Html center distanceFactor={1.05} zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
        <SeatPlaque player={player} visual={visual} picking={picking} onRival={onRival} onInspect={onInspect} quack={quacks.includes(player.id)} />
      </Html>
    </group>
  )
}

function Fireflies() {
  const positions = useMemo(() => {
    const count = 28
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 11 + Math.random() * 10
      arr[i * 3] = Math.cos(a) * r
      arr[i * 3 + 1] = 0.5 + Math.random() * 2.4
      arr[i * 3 + 2] = Math.sin(a) * r
    }
    return arr
  }, [])
  const ref = useRef<THREE.Points>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * 0.7) * 0.06
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#e8f7a4" size={0.07} transparent opacity={0.9} depthWrite={false} sizeAttenuation />
    </points>
  )
}

function DriftingLeaves() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.05
  })
  const leaves = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        position: [Math.cos(i) * (6 + (i % 3)), 1.2 + (i % 4) * 0.3, Math.sin(i * 1.7) * (6 + (i % 3))] as [number, number, number],
      })),
    [],
  )
  return (
    <group ref={ref}>
      {leaves.map((leaf, index) => (
        <mesh key={index} position={leaf.position} rotation={[0.4, index, 0.2]}>
          <planeGeometry args={[0.16, 0.08]} />
          <meshStandardMaterial color={index % 2 ? '#c46a32' : '#d7a24a'} side={THREE.DoubleSide} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}
