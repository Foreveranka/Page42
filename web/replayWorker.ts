import { replay37 } from '../src/case37.ts'

async function load(file: string) {
  const res = await fetch(`/evidence/${file}`, { credentials: 'omit', mode: 'same-origin' })
  if (!res.ok) throw Error('Could not load the recorded Testnet data.')
  return new Uint8Array(await res.arrayBuffer())
}
self.onmessage = async () => {
  try {
    const [tape, pages] = await Promise.all([load('stellar-6463816.bin'), load('wallet.json')])
    postMessage({ result: await replay37(tape, pages) })
  } catch (err) {
    postMessage({ problem: err instanceof Error ? err.message : 'Could not verify this recording.' })
  }
}
