import { GAME_TAGLINE } from '@shared/rules'
import type { ClientSnap } from '@shared/types'
import { CommanderPicker } from './commanders-view'
import { WaterCanvas } from './water'

export function Lobby({
  name,
  setName,
  code,
  setCode,
  snap,
  onCreate,
  onJoin,
  onReady,
  onAddBot,
  onFill,
  onStart,
  onHowTo,
  onCommander,
  offline,
  onPlayOffline,
}: {
  name: string
  setName: (value: string) => void
  code: string
  setCode: (value: string) => void
  snap: ClientSnap | null
  onCreate: () => void
  onJoin: () => void
  onReady: () => void
  onAddBot: () => void
  onFill: () => void
  onStart: () => void
  onHowTo: () => void
  onCommander: (id: string) => void
  offline?: boolean
  onPlayOffline?: () => void
}) {
  const host = snap?.youId === snap?.hostId
  const me = snap?.seats.find((seat) => seat.isYou)
  return (
    <div className={`lobby${snap ? ' in-room' : ''}`}>
      <section className="hero">
        <WaterCanvas pulses={[]} />
        <div className="hero-copy">
          <h1>Quack<span>span</span></h1>
          <p>{GAME_TAGLINE}</p>
        </div>
      </section>
      {!snap && offline && (
        <div className="lobby-grid solo">
          <form
            className="panel"
            onSubmit={(event) => {
              event.preventDefault()
              onPlayOffline?.()
            }}
          >
            <h2>Play at this table</h2>
            <p className="mode-note">No pond server is reachable, so this browser runs the full game: you and three duck bots. Every card, commander, fusion, and last-hit rule is in play.</p>
            <label>
              Your name
              <input data-testid="player-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={18} />
            </label>
            <div className="row">
              <button className="btn gold" type="submit" data-testid="play-offline">
                Play vs 3 ducks
              </button>
              <button className="btn" type="button" data-testid="create-room" onClick={onCreate}>
                Choose a commander first
              </button>
            </div>
          </form>
        </div>
      )}
      {!snap && !offline && (
        <div className="lobby-grid">
          <form
            className="panel"
            onSubmit={(event) => {
              event.preventDefault()
              onCreate()
            }}
          >
            <h2>Open a pond</h2>
            <label>
              Your name
              <input data-testid="player-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={18} />
            </label>
            <button className="btn gold" type="submit" data-testid="create-room">
              Create room
            </button>
          </form>
          <form
            className="panel"
            onSubmit={(event) => {
              event.preventDefault()
              onJoin()
            }}
          >
            <h2>Join with a code</h2>
            <label>
              Room code
              <input data-testid="room-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={6} />
            </label>
            <button className="btn" type="submit" data-testid="join-room">
              Join pond
            </button>
          </form>
        </div>
      )}
      {snap && (
        <div className="panel room-panel">
          <p className="room-code" data-testid="room-code">
            {snap.code}
          </p>
          <div className="row">
            <button className="btn ghost" type="button" onClick={() => void navigator.clipboard?.writeText(`${location.origin}${location.pathname}?room=${snap.code}`)}>
              Copy join link
            </button>
            <button className="btn ghost" type="button" onClick={onHowTo} data-testid="how-to-play">
              How to play
            </button>
          </div>
          {offline && <p className="mode-note">Offline pond. Three duck bots share this browser with you.</p>}
          <h2>Choose your commander</h2>
          <p>A game-long passive. Bots pick a different duck if they can.</p>
          <CommanderPicker selected={me?.commanderId ?? null} onPick={onCommander} />
          <div className="seat-grid">
            {snap.seats.map((seat) => (
              <div key={seat.seat} className={`seat ${seat.playerId ? 'filled' : ''} ${seat.isYou ? 'you' : ''}`}>
                <strong>{seat.name ?? 'Empty bank'}</strong>
                <div>{seat.isBot ? 'Duck bot' : seat.playerId ? (seat.ready ? 'Ready' : 'Not ready') : 'Waiting'}</div>
              </div>
            ))}
          </div>
          <div className="row room-actions">
            <button className="btn" type="button" data-testid="ready" onClick={onReady}>
              {me?.ready ? 'Unready' : 'Ready'}
            </button>
            {host && (
              <>
                <button className="btn" type="button" data-testid="add-bot" onClick={onAddBot}>
                  Add bot
                </button>
                <button className="btn gold" type="button" data-testid="fill-and-start" onClick={onFill}>
                  Fill with ducks & start
                </button>
                <button className="btn" type="button" data-testid="start-game" onClick={onStart}>
                  Start
                </button>
              </>
            )}
          </div>
          <div className="callout" data-testid="room-last-hit">
            <strong>Last hit only.</strong> Chip damage leaves a wounded enemy on the table and pays nothing. The next hunter can finish it and take the whole bounty.
          </div>
        </div>
      )}
    </div>
  )
}
