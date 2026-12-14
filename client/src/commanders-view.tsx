import { COMMANDERS, getCommander, type CommanderDef } from '@shared/commanders'
import type { ArtSpec } from '@shared/types'
import { FullBleedArt } from './art'

export function commanderArt(commander: CommanderDef): ArtSpec {
  return {
    seed: 300 + COMMANDERS.findIndex((item) => item.id === commander.id),
    body: commander.body,
    head: commander.head,
    bill: commander.bill,
    wing: commander.wing,
    belly: commander.belly,
    accent: commander.accent,
    water: '#1a6d74',
    sky: '#d7ecf2',
    pattern: 'iridescent',
    billShape: 'flat',
    pose: 'stand',
    crest: commander.outfit === 'wizard' || commander.outfit === 'crown',
    tuft: commander.outfit === 'samurai',
    eyeRing: commander.outfit === 'goggles',
    scene: commander.scene,
    outfit: commander.outfit,
  }
}

export function CommanderBadge({ id }: { id: string }) {
  const commander = getCommander(id)
  return (
    <div className="commander-badge" data-testid="commander-badge" title={`${commander.name}: ${commander.passive}`}>
      <FullBleedArt art={commanderArt(commander)} title={commander.name} />
    </div>
  )
}

export function CommanderPicker({ selected, onPick }: { selected: string | null; onPick: (id: string) => void }) {
  const chosen = getCommander(selected ?? undefined)
  return (
    <div>
      <div className="commander-row" data-testid="commander-pick">
        {COMMANDERS.map((commander) => (
          <button
            key={commander.id}
            type="button"
            className={`commander-pick ${selected === commander.id ? 'on' : ''}`}
            data-commander={commander.id}
            title={commander.passive}
            onClick={() => onPick(commander.id)}
          >
            <FullBleedArt art={commanderArt(commander)} title={commander.name} />
            <strong>{commander.name}</strong>
            <em>{commander.blurb}</em>
          </button>
        ))}
      </div>
      <div className="commander-banner" data-testid="commander-banner">
        <CommanderBadge id={chosen.id} />
        <div>
          <strong>{chosen.name}</strong>
          <p>{chosen.passive}</p>
        </div>
      </div>
    </div>
  )
}
