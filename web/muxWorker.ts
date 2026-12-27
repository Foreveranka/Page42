import raw from '../fixtures/differential/muxed.json?raw'
import { runHorizonless } from '../src/horizonless.ts'
self.onmessage = () => {
  try {
    postMessage({ result: runHorizonless(raw) })
  } catch (e) {
    postMessage({ problem: e instanceof Error ? e.message : 'Conversion failed' })
  }
}
