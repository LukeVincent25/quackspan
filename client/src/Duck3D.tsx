import type { ArtSpec } from '@shared/types'

export function Duck3D({ art, mythic = false }: { art: ArtSpec; mythic?: boolean }) {
  return (
    <div className={`duck3d${mythic ? ' mythic' : ''}`} data-testid="duck-3d" aria-hidden>
      <div className="duck3d-shadow" />
      <div className="duck3d-spin">
        <div className="duck3d-body" style={{ background: art.body }}>
          <div className="duck3d-wing" style={{ background: art.wing }} />
          <div className="duck3d-belly" style={{ background: art.belly }} />
        </div>
        <div className="duck3d-head" style={{ background: art.head }}>
          <div className="duck3d-eye" />
          <div className="duck3d-bill" style={{ background: art.bill }} />
        </div>
      </div>
    </div>
  )
}
