import { planDamage } from '@shared/engine'
import { legalFusions } from '@shared/fusion'
import { needsRival } from '@shared/fusion'
import { LAST_HIT_SHORT } from '@shared/rules'
import type { ClientSnap, GameEvent, PublicPlayer } from '@shared/types'
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { getCard } from '@shared/cards'
import { playCrunch, playLastHit, playMythicChord, playPlop, playQuack, playShimmer, playSplash, playThump, playVictory, playWhoosh } from './audio'
import { CardFace } from './cards'
import { FusionCodex } from './codex'
import { CommanderBadge } from './commanders-view'
import { TableScene, type CameraView } from './scene/TableScene'
import type { PondPulse } from './water'

type Visual = 'bottom' | 'left' | 'top' | 'right'

function visualOf(seat: number, activeSeat: number): Visual {
  const delta = (seat - activeSeat + 4) % 4
  return (['bottom', 'left', 'top', 'right'] as const)[delta]!
}

function bankPoint(visual: Visual): { x: number; y: number } {
  if (visual === 'bottom') return { x: 0.5, y: 0.74 }
  if (visual === 'left') return { x: 0.16, y: 0.5 }
  if (visual === 'top') return { x: 0.5, y: 0.24 }
  return { x: 0.84, y: 0.5 }
}

export function GameTable({
  snap,
  muted,
  onAction,
  onHowTo,
  onMute,
  onRematch,
}: {
  snap: ClientSnap
  muted: boolean
  onAction: (action: { type: string; [key: string]: unknown }) => void
  onHowTo: () => void
  onMute: () => void
  onRematch: () => void
}) {
  const game = snap.game!
  const [pulses, setPulses] = useState<PondPulse[]>([])
  const [floaters, setFloaters] = useState<Floater[]>([])
  const [flyers, setFlyers] = useState<Flyer[]>([])
  const [shakeClass, setShakeClass] = useState('')
  const [recoil, setRecoil] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [strike, setStrike] = useState<{ uid: string; amount: number } | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [inspect, setInspect] = useState<{ name: string; cards: { uid: string; cardId: string }[]; kind: string } | null>(null)
  const [bubbles, setBubbles] = useState<{ id: number; playerId: string }[]>([])
  const [pendingRival, setPendingRival] = useState<string | null>(null)
  const [fuseOpen, setFuseOpen] = useState(false)
  const [codexOpen, setCodexOpen] = useState(false)
  const [view, setView] = useState<CameraView>('seat')
  const [viewNonce, setViewNonce] = useState(0)
  const seen = useRef(0)
  const myTurn = game.activePlayerId === snap.youId && game.phase !== 'gameover'
  const you = game.you
  const fusionOffers = legalFusions(you.flock)
  const fusionMenu = fusionOffers.filter((offer, index) => fusionOffers.findIndex((item) => item.mythicId === offer.mythicId) === index)

  useEffect(() => {
    if (snap.rev === seen.current) return
    seen.current = snap.rev
    const next: PondPulse[] = []
    const bornFloaters: Floater[] = []
    const bornFlyers: Flyer[] = []
    let slam: Slam = 'none'
    let hitUid: string | null = null
    for (const event of snap.events) {
      const staged = stageEvent(event, game.turnSeat, setBubbles)
      next.push(...staged.pulses)
      bornFloaters.push(...staged.floaters)
      bornFlyers.push(...staged.flyers)
      if (staged.slam === 'hard') slam = 'hard'
      else if (staged.slam === 'soft' && slam !== 'hard') slam = 'soft'
      if (staged.recoil) hitUid = staged.recoil
    }
    if (next.length) {
      window.__quackRippleCount = (window.__quackRippleCount ?? 0) + next.length
      setPulses((current) => [...current, ...next].slice(-30))
    }
    if (bornFloaters.length) {
      window.__quackFloatCount = (window.__quackFloatCount ?? 0) + bornFloaters.length
      setFloaters((current) => [...current, ...bornFloaters].slice(-16))
      window.setTimeout(() => setFloaters((current) => current.filter((item) => !bornFloaters.includes(item))), 700)
    }
    if (bornFlyers.length) {
      setFlyers((current) => [...current, ...bornFlyers].slice(-12))
      window.setTimeout(() => setFlyers((current) => current.filter((item) => !bornFlyers.includes(item))), 720)
    }
    if (slam !== 'none') {
      window.__quackShakeCount = (window.__quackShakeCount ?? 0) + 1
      setShakeClass('')
      requestAnimationFrame(() => setShakeClass(slam === 'hard' ? 'shake shake-hard' : 'shake'))
      window.setTimeout(() => setShakeClass(''), 680)
    }
    if (hitUid) {
      setRecoil(hitUid)
      window.setTimeout(() => setRecoil(null), 420)
    }
  }, [snap, game.turnSeat])

  const players = [...game.players].sort((a, b) => a.seat - b.seat)
  const byVisual = Object.fromEntries(players.map((player) => [visualOf(player.seat, game.turnSeat), player])) as Record<Visual, PublicPlayer>
  const enemy = strike ? game.enemies.find((slot) => slot.uid === strike.uid) : undefined
  const plan = enemy ? planDamage(you.profile, enemy, strike!.amount, 'strike') : null

  function advance() {
    if (game.phase === 'attack' && you.attackRemaining > 0 && !confirmLeave) {
      setConfirmLeave(true)
      return
    }
    setConfirmLeave(false)
    setStrike(null)
    onAction({ type: 'advance' })
  }

  return (
    <div className="table">
      <header className="table-bar">
        <strong className="wordmark" style={{ fontSize: 22 }}>
          Quack<span>span</span>
        </strong>
        <span>
          Round {game.round}/{game.maxRounds}
        </span>
        <div className="phases">
          {(['play', 'attack', 'buy'] as const).map((phase) => (
            <span key={phase} className={game.phase === phase ? 'on' : ''}>
              {phase === 'play' ? 'Play' : phase === 'attack' ? 'Hunt' : 'Market'}
            </span>
          ))}
        </div>
        <div className="rule-chip" data-testid="last-hit-banner">
          {LAST_HIT_SHORT}
        </div>
        <div className="you-stats">
          <span>
            Gold <b data-testid="your-gold">{you.gold}</b>
          </span>
          <span>
            Eggs <b>{you.vp}</b>
          </span>
          <span>
            Shield <b>{you.shield}</b>
          </span>
          <span data-testid="your-attack">
            Atk <b>{you.attackRemaining}</b>
          </span>
        </div>
        <button className="btn ghost" type="button" onClick={onHowTo} data-testid="how-to-play">
          How to play
        </button>
        <button className="btn ghost" type="button" onClick={onMute} data-testid="mute">
          {muted ? 'Sound off' : 'Sound on'}
        </button>
        <button className="btn" type="button" data-testid="quack" onClick={() => onAction({ type: 'emote', emote: 'quack' })}>
          Quack!
        </button>
        <div className="view-picks">
          <button className="btn ghost" type="button" data-testid="view-seat" onClick={() => { setView('seat'); setViewNonce((n) => n + 1) }}>
            Seat
          </button>
          <button className="btn ghost" type="button" data-testid="view-wide" onClick={() => { setView('wide'); setViewNonce((n) => n + 1) }}>
            Wide
          </button>
          <button className="btn ghost" type="button" data-testid="view-pond" onClick={() => { setView('pond'); setViewNonce((n) => n + 1) }}>
            Pond
          </button>
          <button className="btn ghost" type="button" data-testid="reset-view" onClick={() => { setView('seat'); setViewNonce((n) => n + 1) }}>
            Reset view
          </button>
        </div>
      </header>
      <div className="scene-wrap">
        <TableScene
          you={you}
          seats={byVisual}
          enemies={game.enemies}
          market={game.market}
          synergies={game.synergies}
          pulses={pulses}
          floaters={floaters.map((floater) => ({ id: floater.id, text: floater.text, kind: floater.kind }))}
          shake={shakeClass.includes('hard') ? 1 : shakeClass ? 0.6 : 0}
          recoil={recoil}
          view={view}
          viewNonce={viewNonce}
          myTurn={myTurn}
          phase={game.phase}
          gold={you.gold}
          buys={you.buys}
          picking={pendingRival !== null}
          quacks={bubbles.map((bubble) => bubble.playerId)}
          onPreview={setPreview}
          onBuy={(index) => onAction({ type: 'buy', marketIndex: index })}
          onEnemy={(uid) => {
            if (!myTurn || game.phase !== 'attack' || you.attackRemaining < 1) return
            setStrike({ uid, amount: 1 })
            setConfirmLeave(false)
          }}
          onRival={(id) => {
            if (!pendingRival) return
            onAction({ type: 'play', uid: pendingRival, targetId: id })
            setPendingRival(null)
          }}
          onInspect={setInspect}
        />
        <div className="hand-fan">
          {you.hand.map((card, index) => (
            <button
              key={card.uid}
              type="button"
              className="hand-card"
              data-testid="hand-card"
              style={{ transform: `rotate(${(index - (you.hand.length - 1) / 2) * 7}deg) translateY(${Math.abs(index - (you.hand.length - 1) / 2) * 10}px)` }}
              disabled={!myTurn || game.phase !== 'play'}
              onMouseEnter={() => setPreview(card.cardId)}
              onMouseLeave={() => setPreview(null)}
              onClick={() => {
                setPreview(null)
                if (needsRival(getCard(card.cardId).ability)) {
                  setPendingRival(card.uid)
                  setFuseOpen(false)
                  return
                }
                setPendingRival(null)
                onAction({ type: 'play', uid: card.uid, x: 0.5, y: 0.7 })
              }}
            >
              <CardFace cardId={card.cardId} size="hand" />
            </button>
          ))}
        </div>
        <div className="seat-you bank you" data-testid="bank-bottom">
          <div className="bank-main">
            <header>
              <CommanderBadge id={you.commanderId} />
              <strong>{you.name}</strong>
              <em>You</em>
            </header>
            <div className="res">
              <span>{you.gold}g</span>
              <span>{you.vp} eggs</span>
              <span>
                {you.shield}/{you.maxShield}
              </span>
            </div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn gold" type="button" data-testid="advance" onClick={advance} disabled={!myTurn}>
            {game.phase === 'play' ? 'To the Hunt' : game.phase === 'attack' ? 'To the Market' : 'End Turn'}
          </button>
          {myTurn && game.phase === 'play' && fusionMenu.length > 0 && (
            <button className="btn gold fuse-glow" type="button" data-testid="fuse-mythical" onClick={() => setFuseOpen((open) => !open)}>
              Fuse Mythical
            </button>
          )}
          <button className="btn ghost" type="button" data-testid="fusion-codex" onClick={() => setCodexOpen(true)}>
            Fusion Codex
          </button>
          {confirmLeave && (
            <button className="btn" type="button" data-testid="confirm-advance" onClick={advance}>
              Leave the hunt — leftover attack pays nothing
            </button>
          )}
          <div className="hud-note">
            {game.phase === 'attack' ? 'Gold pays only if you finish the enemy.' : game.phase === 'buy' ? `Buys left: ${you.buys}` : 'Unplayed cards discard at end of turn.'}
          </div>
          {fuseOpen && fusionMenu.length > 0 && (
            <div className="fuse-menu" data-testid="fuse-menu">
              {fusionMenu.map((offer) => (
                <button
                  key={offer.mythicId}
                  className="btn gold"
                  type="button"
                  data-testid={`fuse-${offer.mythicId}`}
                  onClick={() => {
                    setFuseOpen(false)
                    onAction({ type: 'fuse', uidA: offer.uidA, uidB: offer.uidB })
                  }}
                >
                  Fuse into {offer.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="log" data-testid="log">
        {game.log.slice(-2).join('  ·  ')}
      </div>
      {pendingRival && (
        <div className="rival-banner" data-testid="rival-banner">
          Choose a rival — click their bank
          <button type="button" className="btn ghost" onClick={() => setPendingRival(null)}>
            Cancel
          </button>
        </div>
      )}
      {codexOpen && <FusionCodex onClose={() => setCodexOpen(false)} />}
      {preview && (
        <div className="preview-float">
          <CardFace cardId={preview} size="preview" />
        </div>
      )}
      {strike && enemy && plan && (
        <div className="modal-back" onClick={() => setStrike(null)}>
          <div className="modal strike-modal" data-testid="strike-modal" onClick={(event) => event.stopPropagation()}>
            <div className="strike-head">
              <h3>Strike {enemy.name}</h3>
              <button type="button" className="btn ghost" onClick={() => setStrike(null)}>
                Cancel
              </button>
            </div>
            <p>
              Commit attack. You have {you.attackRemaining}. HP {enemy.hp}/{enemy.maxHp}. Bounty {enemy.bounty} gold, only on the kill.
            </p>
            <input
              data-testid="strike-amount"
              type="range"
              min={1}
              max={Math.max(1, you.attackRemaining)}
              value={Math.min(strike.amount, you.attackRemaining)}
              onChange={(event) => setStrike({ uid: enemy.uid, amount: Number(event.target.value) })}
            />
            <p className={`strike-note ${plan.killed ? 'kill' : 'chip'}`} data-testid="strike-note">
              {plan.note}
            </p>
            <p>
              Damage {plan.damage}. Retaliation {plan.retaliation}, blocked {plan.blocked}, shield damage {plan.overflow}.
            </p>
            <button
              className="btn gold"
              type="button"
              data-testid="strike-confirm"
              onClick={() => {
                onAction({ type: 'strike', enemyUid: enemy.uid, amount: strike.amount })
                setStrike(null)
              }}
            >
              Strike
            </button>
          </div>
        </div>
      )}
      {inspect && (
        <div className="modal-back" onClick={() => setInspect(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <h2>
                {inspect.name} — {inspect.kind}
              </h2>
              <button type="button" className="btn ghost" onClick={() => setInspect(null)}>
                Close
              </button>
            </div>
            {inspect.cards.length === 0 ? <p>Nothing here.</p> : null}
            <div className="inspect-grid">
              {inspect.cards.map((card) => (
                <CardFace key={card.uid} cardId={card.cardId} size="inspect" />
              ))}
            </div>
          </div>
        </div>
      )}
      {game.phase === 'gameover' && (
        <div className="modal-back">
          <div className="modal victory">
            <h2>The pond is settled</h2>
            <ol>
              {[...game.players]
                .sort((a, b) => b.vp - a.vp || b.gold - a.gold)
                .map((player) => (
                  <li key={player.id}>
                    {player.name}: {player.vp} eggs, {player.gold} gold
                    {game.winnerIds.includes(player.id) ? ' — wins' : ''}
                  </li>
                ))}
            </ol>
            {snap.youId === snap.hostId && (
              <button className="btn gold" type="button" data-testid="rematch" onClick={onRematch}>
                Return to the bank
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

type Floater = { id: number; x: number; y: number; text: string; kind: 'dmg' | 'gold' | 'shield' }
type Flyer = { id: number; x: number; y: number; from: Visual; cardId?: string; big: boolean; kind: 'play' | 'buy' | 'draw' | 'sweep' }
type Slam = 'none' | 'soft' | 'hard'

function cardImpact(cardId?: string): 'small' | 'big' | 'spell' {
  if (!cardId) return 'small'
  try {
    const card = getCard(cardId)
    if (card.type === 'spell') return card.cost >= 4 ? 'big' : 'spell'
    if (card.attack >= 4 || card.cost >= 4 || card.defense >= 4) return 'big'
    return 'small'
  } catch {
    return 'small'
  }
}

function stageEvent(
  event: GameEvent,
  activeSeat: number,
  setBubbles: Dispatch<SetStateAction<{ id: number; playerId: string }[]>>,
): { pulses: PondPulse[]; floaters: Floater[]; flyers: Flyer[]; slam: Slam; recoil?: string } {
  const id = Date.now() + Math.random()
  const born = performance.now()
  const pulses: PondPulse[] = []
  const floaters: Floater[] = []
  const flyers: Flyer[] = []
  let slam: Slam = 'none'
  let recoil: string | undefined
  const seat = event.seat ?? activeSeat
  const from = visualOf(seat, activeSeat)
  const point = bankPoint(from)
  if (event.type === 'play' && event.cardId) {
    const impact = cardImpact(event.cardId)
    const spell = impact === 'spell' || impact === 'big' && getCard(event.cardId).type === 'spell'
    playWhoosh()
    if (getCard(event.cardId).type === 'spell') playShimmer()
    else playQuack(impact === 'big' ? 'big' : 'small')
    playPlop(impact === 'big' ? 2.6 : 1)
    if (impact === 'big') {
      playThump()
      playSplash(2.2)
      slam = 'soft'
    }
    pulses.push({ id, x: point.x, y: point.y, born, kind: impact === 'big' ? 'slam' : 'ripple', splash: impact === 'big', power: impact === 'big' ? 2 : 1 })
    for (let i = 0; i < (impact === 'big' ? 5 : 3); i++) {
      pulses.push({
        id: id + i + 1,
        x: point.x + ((i % 3) - 1) * 0.03,
        y: point.y,
        born,
        kind: spell ? 'sparkle' : 'feather',
      })
    }
    flyers.push({ id, x: point.x, y: point.y, from, cardId: event.cardId, big: impact === 'big', kind: 'play' })
  }
  if (event.type === 'chip' || event.type === 'kill') {
    const hard = event.type === 'kill' && ((event.gold ?? 0) >= 8 || (event.enemyName ?? '').includes('Leviathan'))
    pulses.push({ id, x: event.x ?? 0.5, y: event.y ?? 0.46, born, splash: true, kind: event.type === 'kill' ? 'slam' : 'splash', power: hard ? 2.4 : 1.3 })
    playCrunch()
    playSplash(hard ? 2.4 : 1.2)
    recoil = event.enemyUid
    if (event.type === 'kill') {
      slam = hard ? 'hard' : 'soft'
      playLastHit()
      if (hard) playVictory()
      floaters.push({ id, x: event.x ?? 0.5, y: Math.max(0.1, (event.y ?? 0.4) - 0.18), text: `+${event.gold ?? 0} LAST HIT`, kind: 'gold' })
      for (let i = 0; i < 6; i++) pulses.push({ id: id + 20 + i, x: (event.x ?? 0.5) + (i - 3) * 0.02, y: event.y ?? 0.46, born, kind: 'coin' })
    } else {
      floaters.push({ id, x: event.x ?? 0.5, y: Math.max(0.1, (event.y ?? 0.4) - 0.18), text: `−${event.damage ?? 0}`, kind: 'dmg' })
      floaters.push({ id: id + 0.1, x: 0.5, y: 0.14, text: '0 gold', kind: 'shield' })
    }
  }
  if (event.type === 'retaliation' && (event.overflow ?? 0) > 0) {
    floaters.push({ id, x: 0.5, y: 0.16, text: `−${event.overflow} shield`, kind: 'shield' })
  }
  if (event.type === 'buy' && event.cardId) {
    playWhoosh()
    flyers.push({ id, x: 0.5, y: 0.78, from, cardId: event.cardId, big: false, kind: 'buy' })
  }
  if (event.type === 'draw') {
    playWhoosh()
    flyers.push({ id, x: point.x, y: point.y, from, big: false, kind: 'draw' })
  }
  if (event.type === 'sweep' || event.type === 'shuffle') {
    flyers.push({ id, x: point.x, y: point.y, from, big: false, kind: 'sweep' })
  }
  if (event.type === 'fuse' && event.cardId) {
    playMythicChord()
    playSplash(2.4)
    playThump()
    slam = 'hard'
    pulses.push({ id, x: event.x ?? 0.5, y: event.y ?? 0.42, born, kind: 'slam', splash: true, power: 2.4 })
    for (let i = 0; i < 8; i++) {
      pulses.push({ id: id + 30 + i, x: 0.5 + (i - 4) * 0.04, y: 0.42, born, kind: 'sparkle' })
    }
    floaters.push({ id, x: event.x ?? 0.5, y: 0.36, text: event.text ?? 'MYTHIC', kind: 'gold' })
    flyers.push({ id, x: event.x ?? 0.5, y: event.y ?? 0.42, from, cardId: event.cardId, big: true, kind: 'play' })
  }
  if (event.type === 'disrupt') {
    playCrunch()
    playSplash(1.3)
    const at = bankPoint(visualOf(event.seat ?? activeSeat, activeSeat))
    pulses.push({ id, x: at.x, y: at.y, born, kind: 'splash', splash: true, power: 1.4 })
    floaters.push({ id, x: at.x, y: at.y, text: event.text ?? 'Disrupted', kind: 'dmg' })
  }
  if (event.type === 'synergy' && event.text) {
    floaters.push({ id, x: 0.5, y: 0.4, text: event.text, kind: 'gold' })
  }
  if (event.type === 'gameover') playVictory()
  if (event.type === 'emote' && event.playerId) {
    playQuack('proud')
    const bubble = { id, playerId: event.playerId }
    setBubbles((current) => [...current, bubble])
    window.setTimeout(() => setBubbles((current) => current.filter((item) => item !== bubble)), 1600)
  }
  return { pulses, floaters, flyers, slam, recoil }
}
