# Quackspan

A four-player online deck-building game about ducks. You sit at a wooden table in a real pond, with trees around the shore and water in the middle of the table. Cards stay flat artwork. You spend their **Attack** to hunt predators, and spend the **gold from a killing blow** in the pond market. Chip damage pays nothing: a wounded enemy keeps its HP, and the next hunter can steal the whole bounty.

## Play locally

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173. Create a room, share the code or the `?room=` link, or press **Fill with ducks & start** to seat duck bots in the empty banks.

Production, one process (the server also serves the built client):

```bash
npm run build
npm start
```

`npm start` listens on `PORT` (default `3001`). Open http://127.0.0.1:3001.

## Rules, short version

1. **Play** any number of ducks and spells. Ducks join your flock. Spells resolve immediately.
2. **Hunt** by committing Attack to a pond enemy. Defense blocks that enemy's retaliation. Overflow hits your pond shield and can knock a duck out.
3. **Market.** Spend gold. Bought cards go to your discard. Then the hand and flock (except ducks that hold the pond) are discarded and you draw five. An empty draw pile reshuffles the discard.
4. **Last hit only.** Enemy gold and Golden Eggs are paid only when your hit drops an enemy to 0 HP. Wounded enemies stay wounded, at that HP, until someone finishes them.
5. **Commander.** Before the season starts, each hunter picks one of ten Commander Ducks. That passive lasts the whole game: extra kill gold, a discount at the market, splash on strikes, a bigger opening hand, and the rest. Bots take a commander that is still free when they sit down.
6. **Flock synergies.** Matching flocks on your pond chain attack, defense, ambush, gold, or spellweave. A badge names the combo when it pops.
7. **Mythical fusions.** Twelve mythical ducks are never sold. Fuse two ordinary ducks on your pond when their flocks match a Fusion Codex recipe. They merge into the mythical, which lands on the pond immediately.
8. **Rival mischief.** Some cards force a discard, raid a shield, pilfer gold, muddy a next attack, fog a buy, or clog a discard with a Soggy Breadcrumb. Click the rival’s bank.
9. The season ends when the Pond Leviathan takes a killing blow, or after 10 rounds. Most Golden Eggs wins. Ties break on gold, then shield.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API on port 3001 and the Vite client on 5173 |
| `npm test` | Card catalog, last-hit gold, fusions, synergies, rival mischief, commanders, and a 4-player socket match |
| `npm run build` | Typecheck and build the client |
| `npm start` | Serve the built game |
| `npm run test:visual` | Headless Playwright pass over the lobby and a live hunt (run `npm run build` first) |

`BOT_DELAY_MS` paces duck bots (default 650).

## Play on GitHub Pages

https://lukevincent25.github.io/quackspan/ is the static client. Pages cannot run the Socket.IO server, so the lobby plays offline in the browser: one hunter and three duck bots, with the same 100 cards, commanders, fusions, synergies, disruption, and last-hit gold rule. **Play vs 3 ducks** starts that match.

If this page can reach a Quackspan server at `/health`, it uses online multiplayer instead. Point it at a hosted server with either of these:

- Open `https://lukevincent25.github.io/quackspan/?server=https://YOUR-SERVICE.onrender.com`
- Or build the client with `VITE_SERVER_URL=https://YOUR-SERVICE.onrender.com`

`?server=offline` forces the in-browser game. The Pages workflow builds with `VITE_BASE=/quackspan/` so the assets load under that path.

## Host the multiplayer server

`render.yaml` describes a Render web service on the free plan. In the Render dashboard, choose **New → Blueprint**, select this repo, and apply the blueprint. Render runs `npm install && npm run build`, then `npm start`. The service listens on `PORT` and answers `/health`.

Copy the service URL into the Pages link above. The server allows any browser origin, so the GitHub Pages client can open rooms on it. Rooms stay in memory: a redeploy clears them. One instance is enough. More than one needs sticky sessions for Socket.IO.

## Deploy the client elsewhere

Build the client, then run `npm start` on any Node 20+ host. The process serves HTTP and Socket.IO on one port. Set `PORT` to whatever the platform gives you.

GitHub Pages deploys on every push to `main` through `.github/workflows/pages.yml`. That workflow builds the client with `VITE_BASE=/quackspan/` and publishes the static files to the `gh-pages` branch, which is the Pages source.
