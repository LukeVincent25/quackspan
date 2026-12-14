import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type * as THREE from 'three'
import type { ArtSpec } from '@shared/types'

export function DuckModel({
  art,
  mythic = false,
  scale = 1,
  swim = false,
}: {
  art: ArtSpec
  mythic?: boolean
  scale?: number
  swim?: boolean
}) {
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const node = group.current
    if (!node) return
    const t = clock.elapsedTime
    node.position.y = Math.sin(t * (swim ? 1.4 : 2.2) + scale * 4) * (swim ? 0.015 : 0.025)
    if (!swim) node.rotation.y = Math.sin(t * 0.7 + scale) * 0.55
  })
  return (
    <group ref={group} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.09, 16]} />
        <meshBasicMaterial color="#041014" transparent opacity={0.28} />
      </mesh>
      <mesh position={[0, 0.07, 0]} castShadow>
        <sphereGeometry args={[0.075, 18, 14]} />
        <meshStandardMaterial color={art.body} roughness={0.48} metalness={mythic ? 0.2 : 0.04} emissive={mythic ? '#c9a24a' : '#000'} emissiveIntensity={mythic ? 0.12 : 0} />
      </mesh>
      <mesh position={[0.01, 0.055, 0.04]}>
        <sphereGeometry args={[0.04, 12, 10]} />
        <meshStandardMaterial color={art.belly} roughness={0.6} />
      </mesh>
      <mesh position={[0.07, 0.1, 0]} castShadow>
        <sphereGeometry args={[0.04, 14, 12]} />
        <meshStandardMaterial color={art.head} roughness={0.45} />
      </mesh>
      <mesh position={[0.105, 0.098, 0]} rotation={[0, 0, -0.2]}>
        <boxGeometry args={[0.045, 0.012, 0.02]} />
        <meshStandardMaterial color={art.bill} roughness={0.4} />
      </mesh>
      <mesh position={[0.112, 0.112, 0.012]}>
        <sphereGeometry args={[0.008, 8, 8]} />
        <meshStandardMaterial color="#1b140e" />
      </mesh>
      <mesh position={[-0.01, 0.08, 0.05]} rotation={[0.4, 0.2, 0.4]}>
        <sphereGeometry args={[0.03, 10, 8]} />
        <meshStandardMaterial color={art.wing} roughness={0.55} />
      </mesh>
      {mythic && <pointLight color="#ffe08a" intensity={0.18} distance={0.45} />}
    </group>
  )
}
