import { HABITAT_LABEL, getCard } from '@shared/cards'
import { FullBleedArt } from './art'

export function CardFace({ cardId, size = 'hand' }: { cardId: string; size?: 'hand' | 'market' | 'mini' | 'preview' | 'inspect' }) {
  const card = getCard(cardId)
  const showCopy = size !== 'mini'
  return (
    <article className={`qcard size-${size} type-${card.type} scene-${card.art.scene}${card.mythic ? ' mythic' : ''}${card.token ? ' token' : ''}`} data-card-id={card.id} data-mythic={card.mythic ? 'yes' : 'no'}>
      <div className="qcard-bleed">
        <FullBleedArt art={card.art} title={card.name} spellId={card.type === 'spell' ? card.id : undefined} />
      </div>
      <div className="qcard-coin" title="Gold cost">
        <span>{card.mythic ? '✦' : card.cost}</span>
      </div>
      <div className="qcard-pills">
        {card.type === 'duck' ? (
          <>
            <span className="pill atk" title="Attack">
              <b>{card.attack}</b>
              <i>ATK</i>
            </span>
            <span className="pill def" title="Defense">
              <b>{card.defense}</b>
              <i>DEF</i>
            </span>
          </>
        ) : (
          <span className="pill spell" title="Spell">
            <b>✦</b>
            <i>SPELL</i>
          </span>
        )}
      </div>
      {showCopy && (
        <div className="qcard-copy">
          <h3>{card.name}</h3>
          {size === 'preview' || size === 'inspect' ? <p className="latin">{card.latin}</p> : null}
          <p className="ability">{card.abilityText}</p>
          {size === 'preview' || size === 'inspect' ? <p className="flavor">{card.flavor}</p> : null}
          <span className="habitat">{card.mythic ? `Mythic · ${HABITAT_LABEL[card.habitat]}` : card.token ? 'Junk' : HABITAT_LABEL[card.habitat]}</span>
        </div>
      )}
    </article>
  )
}
