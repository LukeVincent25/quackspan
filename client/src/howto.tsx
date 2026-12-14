import { LAST_HIT_RULE } from '@shared/rules'

export function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" role="presentation" onClick={onClose}>
      <div className="modal sheet" role="dialog" aria-labelledby="howto-title" onClick={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <h2 id="howto-title">How to play Quackspan</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            Close
          </button>
        </header>
        <div className="howto-grid">
          <section>
            <h3>1. Play</h3>
            <p>Play any number of ducks and spells from your hand onto the pond. Ducks join your flock and add Attack and Defense. Spells happen at once.</p>
          </section>
          <section>
            <h3>2. Hunt</h3>
            <p>Spend your flock’s Attack to strike pond enemies. You choose how much Attack to commit. Defense blocks that enemy’s retaliation. Overflow hits your pond shield and can knock a duck out.</p>
          </section>
          <section>
            <h3>3. Market</h3>
            <p>Spend gold in the shared pond market. Bought cards go to your discard. At end of turn, your hand and flock (except ducks that hold the pond) are discarded, then you draw five.</p>
          </section>
          <section>
            <h3>4. Win</h3>
            <p>Gather the most Golden Eggs. The season ends when the Pond Leviathan takes a killing blow, or after 10 rounds — whichever comes first. Ties break on gold, then shield.</p>
          </section>
          <section>
            <h3>Flock synergies</h3>
            <p>Ducks of the same flock cheer each other on. Two Dabblers chain Attack, and three draw a card. Divers add Defense and pierce retaliation. Two Reedbed ducks ambush, so a killing strike draws no retaliation. Fancy ducks mint gold, and three of them lay an egg. Two Sky ducks spellweave: spells cost 1 less and your spells grant +2 Attack plus a draw.</p>
          </section>
          <section>
            <h3>Mythical fusions</h3>
            <p>Mythical ducks are never sold in the Pond Market. During Play, two ordinary ducks on your pond can fuse when their flocks match a recipe in the Fusion Codex. They are consumed. The mythical lands on the pond immediately, with its own iridescent frame, and then cycles through your deck like any other duck.</p>
          </section>
          <section>
            <h3>Rival mischief</h3>
            <p>Some ducks and spells pick a rival. Click their bank. You can force a discard, raid their pond shield, pilfer gold from the richest hunter, muddy their next attack, fog their next buy, or clog their discard with a Soggy Breadcrumb. The splash lands on their bank, and the log tells the whole table.</p>
          </section>
        </div>
        <aside className="last-hit-callout" data-testid="last-hit-rule">
          <strong>Last hit only.</strong>
          <p>{LAST_HIT_RULE}</p>
        </aside>
        <p className="howto-note">
          A wounded enemy keeps its missing HP until someone finishes it. Chip damage, even a huge chunk of the bar, pays 0 gold. The whole bounty — gold and Golden Eggs — goes to the hunter who lands the killing blow. Bots know this, and they will steal a finish if you leave one.
        </p>
        <p className="howto-note">Four seats. Empty seats can be filled with duck bots, so one hunter or a small flock can start immediately. Share the room code or the join link. Quack! is always legal.</p>
      </div>
    </div>
  )
}
