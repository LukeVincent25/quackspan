export type PondMode = 'online' | 'offline'

export function configuredServer(): string | 'offline' | null {
  const params = new URLSearchParams(location.search)
  if (params.has('server')) {
    const value = (params.get('server') ?? '').trim()
    if (!value || value === 'offline' || value === 'none') return 'offline'
    return value
  }
  const env = import.meta.env.VITE_SERVER_URL?.trim()
  if (env) return env
  return null
}

export function onlineServerUrl(): string | undefined {
  const configured = configuredServer()
  if (!configured || configured === 'offline') return undefined
  return configured
}

async function probe(base: string, signal: AbortSignal): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 1800)
  const onAbort = () => ctrl.abort()
  signal.addEventListener('abort', onAbort)
  try {
    const url = new URL('/health', base.endsWith('/') ? base : `${base}/`)
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return false
    const body = (await res.json()) as { ok?: boolean; game?: string }
    return body.ok === true && body.game === 'quackspan'
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
  }
}

export function prefersOffline(opts: { configured: string | 'offline' | null; hostname: string; assetBase: string }): boolean {
  if (opts.configured === 'offline') return true
  if (opts.configured) return false
  if (opts.hostname.endsWith('github.io')) return true
  return opts.assetBase.replace(/\/$/, '') === '/quackspan'
}

export async function resolvePondMode(signal: AbortSignal): Promise<{ mode: PondMode; notice?: string }> {
  const configured = configuredServer()
  if (prefersOffline({ configured, hostname: location.hostname, assetBase: import.meta.env.VITE_BASE ?? '' })) {
    return { mode: 'offline' }
  }
  const base = configured ?? location.origin
  const reachable = await probe(base, signal)
  if (signal.aborted) return { mode: 'offline' }
  if (reachable) return { mode: 'online' }
  if (configured) return { mode: 'offline', notice: 'That pond server is unreachable. This browser will run the game instead.' }
  return { mode: 'offline' }
}
