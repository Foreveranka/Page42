import { chromium } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
mkdirSync('assets', { recursive: true })
const fonts = ['geist', 'geist-mono']
  .map((font, i) => {
    const dir = `../node_modules/@fontsource-variable/${font}`
    copyFileSync(`${dir}/LICENSE`, `assets/${font}-OFL.txt`)
    return (
      '@font-face{font-family:F' +
      i +
      ';font-weight:100 900;src:url(data:font/woff2;base64,' +
      readFileSync(`${dir}/files/${font}-latin-wght-normal.woff2`, 'base64') +
      ') format("woff2")}'
    )
  })
  .join('')
const ink = '#191633',
  paper = '#f8f7ff',
  purple = '#6540ea',
  lilac = '#b2a3ff',
  coral = '#ff907b'
const rect = (x, y, w, h, fill, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`
const group = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`
const t = (x, y, size, str, c = ink, w = 660, mono = false) =>
  `<text x="${x}" y="${y}" font-family="F${mono ? 1 : 0},${mono ? 'monospace' : 'Arial,sans-serif'}" font-size="${size}" letter-spacing="${size * (mono ? 0.04 : -0.038)}" font-weight="${w}" fill="${c}">${str}</text>`
const label = (x, y, s, c = purple, size = 19) => t(x, y, size, s, c, 580, true)
const mark = (x, y, s) =>
  group(
    x,
    y,
    s,
    rect(0, 0, 100, 100, purple, 23) +
      group(
        0,
        -7,
        1,
        path('M13 35 50 16 87 35 50 54Z M13 46 50 65 87 46V58L50 77 13 58Z', paper) +
          path('M13 68 50 87 65 79V90L50 98 13 79Z', lilac) +
          path('M74 74 87 67V78L74 85Z', coral),
      ),
  )
const brand = (x, y, s, c = ink) => group(x, y, s, mark(0, 0, 0.65) + t(80, 51, 54, 'Page42', c, 730))
// Exploded ledger pages, with a single registration line for the absent layer.
function stack(x, y, s, dark = false) {
  const page = (y, face, edge, stamp) =>
    group(
      0,
      y,
      1,
      path('M0 100 200 0 400 100V119L200 219 0 119Z', edge) +
        path('M0 100 200 0 400 100 200 200Z', face) +
        path('M0 100 200 200V219L0 119Z', '#16065333') +
        (stamp
          ? `<g transform="matrix(1 .5 -1 .5 200 27)">${[0, 1, 2, 3].map((i) => rect(9, 15 + 30 * i, 18, 18, i === 1 ? coral : paper, 3) + rect(40, 15 + 30 * i, [90, 65, 100, 78][i], i ? lilac : paper, 3)).join('')}</g>`
          : ''),
    )
  return group(
    x,
    y,
    s,
    path('M-24 335 200 223 424 335 200 447Z', dark ? '#0c0923' : '#e4defc') +
      page(190, lilac, '#6348df', false) +
      page(146, '#ebe6ff', '#917af9', false) +
      `<path d="M0 100V246M400 100V246M200 200V346" fill="none" stroke="${dark ? paper : purple}" stroke-dasharray="4 8" stroke-width="2"/>
    <path d="M0 180 200 80 400 180 200 280Z" fill="${coral}25" stroke="${dark ? coral : '#e24a2e'}" stroke-dasharray="11 8" stroke-width="5"/>` +
      page(0, purple, '#4628b7', true),
  )
}
const browser = await chromium.launch({ channel: process.env.PAGE42_BROWSER || 'chrome' })
async function save(name, w, h, title, body, bg = paper) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${title}</title>${name === 'logo' ? '' : `<style>${fonts}</style>`}${bg ? rect(0, 0, w, h, bg) : ''}${body}</svg>`
  writeFileSync(`assets/${name}.svg`, svg)
  const p = await browser.newPage({ viewport: { width: w, height: h } })
  await p.setContent(`<style>body{margin:0}</style>${svg}`)
  await p.evaluate(() => document.fonts.ready)
  const overflow = await p.evaluate(() =>
    [...document.querySelectorAll('text')]
      .filter((e) => {
        const b = e.getBoundingClientRect()
        return b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight
      })
      .map((e) => e.textContent),
  )
  assert.deepEqual(overflow, [])
  await p.screenshot({ path: `assets/${name}.png`, omitBackground: true })
  await p.close()
  console.log(name, w, h)
}
try {
  await save('logo', 1024, 1024, 'Page42 • the missing ledger entry', mark(0, 0, 10.24), null)
  await save(
    'open-graph',
    1200,
    630,
    'Page42 • Find missing Stellar payments',
    brand(70, 62, 1) +
      label(72, 225, 'STELLAR TESTNET   /   READ ONLY') +
      t(65, 331, 88, 'Find the missing') +
      t(65, 424, 88, 'payment.', purple) +
      t(72, 555, 31, 'Compare your export with ledger data.', ink, 470) +
      stack(757, 90, 0.95),
  )
  await save(
    'social-banner',
    1500,
    500,
    'Page42 • Check every payment in a Stellar Testnet window',
    brand(275, 77, 1.04, paper) +
      t(270, 259, 79, 'Did every payment', paper) +
      t(270, 345, 79, 'make it through?', lilac) +
      label(276, 428, 'STELLAR TESTNET    /    PAYMENT VERIFICATION', paper, 20) +
      stack(1070, 52, 0.86, true),
    ink,
  )
  await save(
    'readme-cover',
    1600,
    560,
    'Page42 • Stellar Testnet payment verification',
    mark(79, 69, 0.94) +
      label(199, 127, 'STELLAR TESTNET   /   DEVELOPER TOOLS', purple, 24) +
      t(66, 351, 181, 'Page42', ink, 755) +
      t(82, 460, 43, 'Check payment exports against Stellar ledgers.', ink, 490) +
      stack(1075, 46, 1.04),
  )
  await save(
    'demo-thumbnail',
    1920,
    1080,
    'Page42 demo • One transaction is missing from the export',
    brand(106, 97, 1.6, paper) +
      label(110, 370, 'STELLAR TESTNET    /    LOCAL DEMO', lilac, 34) +
      t(97, 562, 142, 'One transaction', paper, 720) +
      t(97, 714, 142, 'is missing.', coral, 720) +
      t(110, 928, 52, 'Can you spot it in the export?', paper, 470) +
      stack(1245, 186, 1.43, true),
    ink,
  )
  const card = (x, y, w, tag, head, a, b, inv = false) =>
    group(
      x,
      y,
      1,
      rect(0, 0, w, 230, inv ? purple : '#fff', 24) +
        label(30, 47, tag, inv ? paper : purple, 18) +
        t(28, 106, 35, head, inv ? paper : ink) +
        t(30, 154, 24, a, inv ? paper : ink, 460) +
        t(30, 190, 24, b, inv ? paper : ink, 460),
    )
  const arrow = (d, x, y) =>
    `<path d="${d}" fill="none" stroke="${purple}" stroke-width="4"/>` +
    path(`M${x} ${y}l-16 -10v20Z`, purple)
  await save(
    'architecture',
    1600,
    900,
    'Bounded Stellar Testnet scan • reference and candidate data paths',
    brand(65, 53, 0.88) +
      label(1100, 92, 'FULL ORBIT    /    STELLAR TESTNET') +
      t(60, 202, 63, 'One ledger window, two views') +
      card(
        64,
        265,
        440,
        '01   /   REFERENCE',
        'RPC getLedgers',
        'Decode ledger close XDR.',
        'Select successful payments.',
      ) +
      card(
        64,
        539,
        440,
        '02   /   CANDIDATE',
        'Horizon or local file',
        'Use the same ledger range.',
        'Keep classic payments only.',
      ) +
      arrow('M504 380H555V654H504M555 517H605', 615, 517) +
      card(
        620,
        402,
        425,
        '03   /   COMPARE',
        'Match operations',
        'Outer hash + original index',
        'Compare all six fields.',
        true,
      ) +
      arrow('M1045 517H1135', 1145, 517) +
      card(
        1150,
        402,
        386,
        '04   /   REPORT',
        'Inspect differences',
        'Trace a missing row to',
        'its ledger and operation.',
      ) +
      label(66, 842, 'READ ONLY    /    DEMO OMISSIONS AFFECT THE LOCAL CANDIDATE ONLY', ink, 21),
    '#efedf9',
  )
} finally {
  await browser.close()
}
