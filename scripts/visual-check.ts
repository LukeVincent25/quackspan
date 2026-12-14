import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { getCard } from '../shared/cards.ts'
import { createGameServer } from '../server/src/server.ts'

const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })
for (const extra of ['room', 'room-1280', 'table-1280', 'wounded', 'bought', 'howto']) {
  fs.rmSync(path.join(outDir, `quackspan-${extra}.png`), { force: true })
}

const errors: string[] = []
const server = createGameServer({ botDelayMs: 30000, showcase: true })
const port = await server.listen(0)
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
})

async function settle() {
  await page.mouse.move(8, 8)
  await page.waitForTimeout(750)
}

async function shot(name: string) {
  await settle()
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: false })
}

async function shotFresh(name: string) {
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: false })
}

async function assertFullyVisible(selector: string, label: string) {
  const box = await page.locator(selector).boundingBox()
  const vp = page.viewportSize()
  if (!box || !vp) throw new Error(`${label} is missing`)
  if (box.y < -1 || box.x < -1 || box.y + box.height > vp.height + 1 || box.x + box.width > vp.width + 1) {
    throw new Error(`${label} is clipped (${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} in ${vp.width}x${vp.height})`)
  }
}

async function assertScene() {
  const canvas = page.locator('[data-testid="water-canvas"]')
  await canvas.waitFor()
  const box = await canvas.boundingBox()
  if (!box || box.width < 400 || box.height < 300) throw new Error('3D table canvas is missing')
  if ((await page.getByTestId('enemy').count()) < 1) throw new Error('Pond enemies are missing')
  if ((await page.getByTestId('market-card').count()) < 1) throw new Error('Pond market is missing')
  await assertFullyVisible('[data-testid="bank-bottom"] .bank-main .res', 'Your seat stats')
}

async function setRange(value: number) {
  await page.locator('[data-testid="strike-amount"]').evaluate((el, next) => {
    const input = el as HTMLInputElement
    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
    proto?.set?.call(input, String(next))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

try {
  await page.goto(`http://127.0.0.1:${port}`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('player-name').fill('Hen')
  await shot('quackspan-lobby')
  await page.getByTestId('create-room').click()
  await page.getByTestId('room-code').waitFor()
  await assertFullyVisible('[data-testid="room-last-hit"]', 'Last hit callout')
  await page.setViewportSize({ width: 1280, height: 800 })
  await assertFullyVisible('[data-testid="room-last-hit"]', 'Last hit callout at 1280')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByTestId('fill-and-start').click()
  await page.getByTestId('water-canvas').waitFor()
  await page.getByTestId('enemy').first().waitFor()
  await page.waitForTimeout(600)
  await page.getByTestId('view-wide').click()
  await page.waitForTimeout(900)
  await shot('quackspan-wide')
  await page.getByTestId('view-seat').click()
  await page.waitForTimeout(700)
  await page.getByTestId('hand-card').first().waitFor()
  const card = page.locator('.qcard').first()
  const cardBox = await card.boundingBox()
  const artBox = await page.locator('.qcard .full-art').first().boundingBox()
  if (!cardBox || !artBox || artBox.width < cardBox.width * 0.9 || artBox.height < cardBox.height * 0.9) {
    throw new Error('Card art is not full-bleed')
  }
  const badges = await page.getByTestId('commander-badge').count()
  if (badges < 4) throw new Error(`expected 4 commanders, saw ${badges}`)
  await assertScene()
  const firstHand = page.getByTestId('hand-card').first()
  const handBox = await firstHand.boundingBox()
  const coinBox = await firstHand.locator('.qcard-coin').boundingBox()
  if (!handBox || !coinBox || coinBox.y < handBox.y - 1 || coinBox.y + coinBox.height > handBox.y + handBox.height + 2) {
    throw new Error('Hand card cost badge is clipped')
  }

  for (let i = 0; i < 3; i++) {
    const hand = page.getByTestId('hand-card')
    if ((await hand.count()) === 0) break
    await hand.first().click()
    await page.waitForTimeout(150)
  }
  const playedCard = page.getByTestId('played-flock').locator('.qcard').first()
  const playedBox = await playedCard.boundingBox()
  const duckBox = await page.getByTestId('played-flock').getByTestId('duck-3d').first().boundingBox()
  if (!playedBox || !duckBox || playedBox.height < 8) throw new Error('Played duck or hovering figure is missing')
  await page.getByTestId('view-seat').click()
  await page.waitForTimeout(900)
  await assertScene()
  await shot('quackspan-table')
  await page.getByTestId('view-pond').click()
  await page.waitForTimeout(1000)
  const rippleCard = page.getByTestId('hand-card')
  if ((await rippleCard.count()) > 0) await rippleCard.first().click()
  await shotFresh('quackspan-pond')
  await page.getByTestId('view-seat').click()
  await page.waitForTimeout(500)
  const mythicForSale = await page.locator('[data-testid="market-card"] .qcard[data-mythic="yes"]').count()
  if (mythicForSale > 0) throw new Error('A mythical duck appeared in the Pond Market')
  await page.getByTestId('fuse-mythical').click()
  await page.getByTestId('fuse-the-quacken').click()
  await page.locator('.qcard.mythic').first().waitFor()
  const mythicCard = await page.locator('.qcard.mythic').first().boundingBox()
  const mythicDuck = await page.locator('.duck3d.mythic').first().boundingBox()
  if (!mythicCard || !mythicDuck || mythicCard.height < 8) throw new Error('Fused mythical duck is missing from the table')
  await assertScene()
  await shot('quackspan-fusion')
  await page.getByTestId('fusion-codex').click()
  await page.getByTestId('fusion-codex-modal').waitFor()
  const recipes = await page.getByTestId('codex-recipe').count()
  if (recipes < 12) throw new Error(`Fusion Codex showed ${recipes} recipes`)
  await shot('quackspan-codex')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByTestId('fusion-codex-modal').waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 1280, height: 800 })
  const playedNarrow = await page.getByTestId('played-flock').locator('.qcard').first().boundingBox()
  const handNarrow = await page.getByTestId('hand-card').first().boundingBox()
  if (!playedNarrow || !handNarrow || handNarrow.height < 20) throw new Error('Played cards or hand missing at 1280')
  await assertScene()
  await page.setViewportSize({ width: 1440, height: 900 })

  for (let i = 0; i < 8; i++) {
    const hand = page.getByTestId('hand-card')
    if ((await hand.count()) === 0) break
    const id = await hand.first().locator('.qcard').getAttribute('data-card-id')
    await hand.first().click()
    if ((await page.getByTestId('rival-banner').count()) > 0) {
      await page.getByTestId('bank-left').click()
      if (id === 'muddy-waters') {
        await page.waitForFunction(() => (document.querySelector('[data-testid="log"]')?.textContent ?? '').toLowerCase().includes('mud'))
        await assertScene()
        await shot('quackspan-raid')
      }
    }
    await page.waitForTimeout(80)
  }
  await page.getByTestId('advance').click()
  await page.getByTestId('strike-modal').waitFor({ state: 'hidden', timeout: 1000 }).catch(() => {})
  const enemy = page.getByTestId('enemy').first()
  const hpBefore = Number(await enemy.getAttribute('data-hp'))
  const bounty = Number(await enemy.getAttribute('data-bounty'))
  await enemy.click()
  await page.getByTestId('strike-modal').waitFor()
  await setRange(1)
  const note = await page.getByTestId('strike-note').innerText()
  if (!/0 gold|Chip/i.test(note)) throw new Error(`Expected a chip preview, saw: ${note}`)
  await page.getByTestId('strike-confirm').click()
  await page.waitForFunction(
    (before) => {
      const node = document.querySelector('[data-testid="enemy"]')
      return node && Number(node.getAttribute('data-hp')) < before
    },
    hpBefore,
  )
  const goldAfterChip = Number(await page.getByTestId('your-gold').innerText())
  if (goldAfterChip !== 0) throw new Error(`Chip awarded gold: ${goldAfterChip}`)
  const wounded = await page.getByTestId('wounded').count()
  if (wounded < 1) throw new Error('Wounded enemy did not keep its HP bar')

  const ripples = await page.evaluate(() => window.__quackRippleCount ?? 0)
  if (ripples < 1) throw new Error('Playing a card did not start a pond ripple')
  const pixel = await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="water-canvas"]') as HTMLCanvasElement | null
    const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl')
    if (!canvas || !gl) return null
    const pixels = new Uint8Array(4)
    gl.readPixels(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    return [pixels[0], pixels[1], pixels[2], pixels[3]]
  })
  if (!pixel || pixel[3] === 0) throw new Error('3D pond has no pixels')

  await page.getByTestId('enemy').first().click()
  const max = Number(await page.getByTestId('strike-amount').getAttribute('max'))
  await setRange(max)
  await page.getByTestId('strike-confirm').click()
  await page.waitForFunction(() => Number(document.querySelector('[data-testid="your-gold"]')?.textContent) > 0)
  const gold = Number(await page.getByTestId('your-gold').innerText())
  if (gold < bounty) throw new Error(`Killing blow paid ${gold}, bounty was ${bounty}`)
  const juice = await page.evaluate(() => ({
    shake: window.__quackShakeCount ?? 0,
    floats: window.__quackFloatCount ?? 0,
  }))
  if (juice.shake < 1) throw new Error('killing blow did not shake the pond')
  if (juice.floats < 1) throw new Error('combat numbers did not float')
  await shot('quackspan-kill')

  await page.getByTestId('advance').click()
  await page.getByTestId('market-card').first().waitFor()
  const cards = page.getByTestId('market-card')
  const count = await cards.count()
  let bought = false
  for (let i = 0; i < count; i++) {
    const cost = Number(await cards.nth(i).getAttribute('data-cost'))
    const id = await cards.nth(i).getAttribute('data-card-id')
    if (id && getCard(id).cost <= gold && cost <= gold) {
      await cards.nth(i).click()
      bought = true
      break
    }
  }
  if (!bought) throw new Error('No affordable duck in the market')
  await page.waitForFunction((before) => Number(document.querySelector('[data-testid="your-gold"]')?.textContent) < before, gold)

  await page.getByTestId('how-to-play').click()
  const rule = await page.getByTestId('last-hit-rule').innerText()
  if (!/killing blow/i.test(rule)) throw new Error('How to play is missing the last-hit rule')

  if (errors.length) throw new Error(errors.join('\n'))
  console.log(JSON.stringify({ ok: true, port, gold, ripples, shots: fs.readdirSync(outDir) }, null, 2))
} finally {
  await browser.close()
  await server.close()
}
