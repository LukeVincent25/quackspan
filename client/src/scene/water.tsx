import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { PondPulse } from '../water'

/**
 * Gentle pond water. Normals stay close to upright so reflections cannot
 * flip into black smears. Concentric ripples are drawn as bright rings.
 */
const VERT = /* glsl */ `
uniform float uTime;
uniform float uRipple[32];
uniform float uChop;
uniform float uWave;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;
varying vec2 vLocal;

float rings(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < 8; i++) {
    float amp = uRipple[i * 4 + 3];
    if (amp < 0.001) continue;
    vec2 c = vec2(uRipple[i * 4], uRipple[i * 4 + 1]);
    float age = uRipple[i * 4 + 2];
    float d = distance(p, c);
    float radius = age * 0.55;
    h += exp(-pow((d - radius) * 14.0, 2.0)) * exp(-age * 0.4) * amp;
  }
  return h;
}

float sea(vec2 p) {
  float w = sin(p.x * uWave + uTime * 0.7);
  w += sin(p.y * uWave * 0.85 - uTime * 0.55) * 0.65;
  return w * uChop;
}

void main() {
  vec2 p = position.xy;
  float swell = sea(p);
  float rip = rings(p);
  float h = swell + rip * 0.028;
  float e = 0.08;
  float dx = sea(p + vec2(e, 0.0)) - sea(p - vec2(e, 0.0));
  float dy = sea(p + vec2(0.0, e)) - sea(p - vec2(0.0, e));
  vec3 pos = position + vec3(0.0, 0.0, h);
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  vHeight = h;
  vLocal = p;
  vec3 localN = normalize(vec3(-dx * 0.35, -dy * 0.35, e * 4.0));
  vNormal = normalize(mat3(modelMatrix) * localN);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const FRAG = /* glsl */ `
uniform float uTime;
uniform float uRipple[32];
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSun;
uniform float uRadius;
uniform float uClear;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;
varying vec2 vLocal;

void main() {
  vec3 n = normalize(vNormal);
  if (n.y < 0.0) n = -n;
  n = normalize(vec3(n.x * 0.45, 1.0, n.z * 0.45));
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 lightDir = normalize(uSun);
  float fres = pow(1.0 - clamp(dot(normalize(vec3(0.0, 1.0, 0.0)), viewDir), 0.0, 1.0), 3.2);
  vec3 sky = vec3(0.62, 0.78, 0.86);
  float along = length(vWorld.xz) / max(uRadius, 0.001);
  vec3 water = mix(uDeep, uShallow, smoothstep(0.25, 0.95, along));
  vec3 col = mix(water, sky, fres * 0.22);
  float spec = pow(max(dot(n, normalize(lightDir + viewDir)), 0.0), 90.0);
  col += vec3(1.0, 0.96, 0.86) * spec * 0.35;
  float rings = 0.0;
  for (int i = 0; i < 8; i++) {
    float amp = uRipple[i * 4 + 3];
    if (amp < 0.001) continue;
    vec2 c = vec2(uRipple[i * 4], uRipple[i * 4 + 1]);
    float age = uRipple[i * 4 + 2];
    float d = distance(vLocal, c);
    float radius = age * 0.55;
    rings += exp(-pow((d - radius) * 28.0, 2.0)) * exp(-age * 0.4) * amp;
  }
  col += vec3(0.45, 0.78, 0.74) * rings * 0.55;
  float foam = smoothstep(0.9, 1.0, along) * (1.0 - uClear);
  col = mix(col, vec3(0.86, 0.93, 0.88), foam * 0.45);
  float alpha = mix(1.0, mix(0.78, 0.42, smoothstep(0.2, 0.95, along)), uClear);
  gl_FragColor = vec4(col, alpha);
}
`

function makeMaterial(deep: string, shallow: string, chop: number, wave: number, radius: number, clear: boolean) {
  return new THREE.ShaderMaterial({
    transparent: clear,
    depthWrite: !clear,
    uniforms: {
      uTime: { value: 0 },
      uRipple: { value: new Float32Array(32) },
      uChop: { value: chop },
      uWave: { value: wave },
      uRadius: { value: radius },
      uClear: { value: clear ? 1 : 0 },
      uDeep: { value: new THREE.Color(deep) },
      uShallow: { value: new THREE.Color(shallow) },
      uSun: { value: new THREE.Vector3(0.45, 0.82, 0.28) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  })
}

export function WaterSurface({
  pulses,
  radius,
  position,
  segments,
  chop,
  wave,
  deep,
  shallow,
  anchors = [],
  clear = false,
}: {
  pulses: PondPulse[]
  radius: number
  position: [number, number, number]
  segments: number
  chop: number
  wave: number
  deep: string
  shallow: string
  anchors?: [number, number][]
  clear?: boolean
}) {
  const mat = useMemo(() => makeMaterial(deep, shallow, chop, wave, radius, clear), [deep, shallow, chop, wave, radius, clear])
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    const data = mat.uniforms.uRipple.value as Float32Array
    data.fill(0)
    const now = performance.now()
    let slot = 0
    for (const [x, z] of anchors) {
      if (slot >= 8) break
      data[slot * 4] = x
      data[slot * 4 + 1] = z
      data[slot * 4 + 2] = (clock.elapsedTime * 0.7 + slot * 0.4) % 2.6
      data[slot * 4 + 3] = 0.55
      slot += 1
    }
    const recent = pulses.filter((pulse) => now - pulse.born < 4500).slice(-(8 - slot))
    for (const pulse of recent) {
      if (slot >= 8) break
      data[slot * 4] = (pulse.x - 0.5) * radius * 0.7
      data[slot * 4 + 1] = (0.5 - pulse.y) * radius * 0.7
      data[slot * 4 + 2] = (now - pulse.born) / 1000
      data[slot * 4 + 3] = pulse.kind === 'slam' ? 1.15 : 1
      slot += 1
    }
  })
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={clear ? 2 : 1}>
      <circleGeometry args={[radius, segments]} />
      <primitive object={mat} attach="material" />
    </mesh>
  )
}
