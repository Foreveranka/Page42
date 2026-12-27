import { capture } from './live.ts'

// Reconstruct the same read-only requests. Never fall back to a network call.
export async function readArchive(text: string) {
  const archive = JSON.parse(text)
  if (
    archive.version !== 1 ||
    !Number.isSafeInteger(archive.start) ||
    !Number.isSafeInteger(archive.end) ||
    !Number.isFinite(Date.parse(archive.retrieved))
  )
    throw Error('Unsupported recording')
  const data = await capture({ start: archive.start, end: archive.end }, async (url, init) => {
    const k = String(url) + (init?.body || '')
    if (!Object.hasOwn(archive.responses, k)) throw Error('Incomplete recording')
    return Response.json(archive.responses[k])
  })
  return { data, retrieved: archive.retrieved as string }
}
