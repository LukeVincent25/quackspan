import { MYTHIC_LIST, recipeLabel } from '@shared/mythic'
import { CardFace } from './cards'

export function FusionCodex({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" role="presentation" onClick={onClose}>
      <div className="modal codex" data-testid="fusion-codex-modal" role="dialog" aria-labelledby="codex-title" onClick={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <h2 id="codex-title">Fusion Codex</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            Close
          </button>
        </header>
        <p>Mythical ducks are never sold. During Play, fuse two ducks on your pond whose flocks match a recipe. They merge into the mythical, which lands on the pond at once.</p>
        <div className="codex-grid">
          {MYTHIC_LIST.map((card) => (
            <article key={card.id} className="codex-row" data-testid="codex-recipe">
              <CardFace cardId={card.id} size="market" />
              <div>
                <strong>{card.name}</strong>
                <div className="codex-recipe">{recipeLabel(card)}</div>
                <p>{card.abilityText}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
