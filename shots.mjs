/* Dev-only visual capture: drives the locally installed Chrome against the
   dev server and writes screenshots to .shots/. Not part of the app bundle. */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE || 'http://localhost:5173'
const OUT = '.shots'
mkdirSync(OUT, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  args: ['--force-device-scale-factor=1', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'],
})

const page = await browser.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 200)))
page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url().slice(0, 90)))

await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 60000 })
await sleep(1400)
await page.screenshot({ path: '.shots/splash.jpg', type: 'jpeg', quality: 72 })
await sleep(3400) // let the splash finish

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 72 })
  console.log('shot', name)
}

// Home: scroll through every section
const H = await page.evaluate(() => document.body.scrollHeight)
const stops = [0, 0.09, 0.2, 0.31, 0.45, 0.58, 0.72, 0.88]
for (let i = 0; i < stops.length; i++) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(H * stops[i]))
  await sleep(1500)
  await shot(`home-${i}`)
}

// Inner pages
const nav = async (label) => {
  await page.evaluate((l) => {
    const b = [...document.querySelectorAll('header button')].find((x) => x.textContent.trim() === l)
    b?.click()
  }, label)
  await sleep(2600)
}
for (const [label, file] of [
  ['Live Map', 'live'],
  ['PNR & Booking', 'pnr'],
  ['eCatering', 'food'],
  ['Emergency SOS', 'sos'],
  ['AR Navigator', 'ar'],
  ['Ops Command', 'admin'],
]) {
  await nav(label)
  await page.evaluate(() => window.scrollTo(0, 0))
  await sleep(700)
  await shot(file)
}

// Layout audit at three widths
const audit = {}
for (const w of [1440, 1024, 390]) {
  await page.setViewport({ width: w, height: 860 })
  await sleep(1200)
  audit[w] = await page.evaluate(() => {
    const bad = []
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect()
      if (r.width > 30 && r.right > innerWidth + 1) {
        let p = el.parentElement, clipped = false
        while (p) {
          const o = getComputedStyle(p).overflowX
          if (o === 'hidden' || o === 'auto' || o === 'scroll') { clipped = true; break }
          p = p.parentElement
        }
        if (!clipped) bad.push((el.className?.toString() || el.tagName).slice(0, 46))
      }
    })
    return { overflow: bad.slice(0, 4), imgs: [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth > 0).length }
  })
}

console.log(JSON.stringify({ audit, errors: [...new Set(errors)].slice(0, 8) }, null, 1))
await browser.close()
