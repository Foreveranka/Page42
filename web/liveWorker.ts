import { capture, reconcile, type Capture } from '../src/live.ts'
let snapshot: Capture | undefined
self.onmessage = async ({ data }) => {
  try {
    if (data.refresh) {
      snapshot = undefined
      snapshot = await capture(data.query, fetch.bind(globalThis), (progress) => postMessage({ progress }))
    }
    if (!snapshot) throw Error('Fetch a new window.')
    const result = reconcile(snapshot, data.scope, data.mode, data.input)
    postMessage({ result })
  } catch (e) {
    postMessage({ problem: e instanceof Error ? e.message : 'No verified result.' })
  }
}
