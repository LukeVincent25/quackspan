/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SERVER_URL?: string
  readonly VITE_BASE?: string
}

interface Window {
  __quackRippleCount?: number
  __quackShakeCount?: number
  __quackFloatCount?: number
}
