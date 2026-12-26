// Limit decoded bytes before accumulating the response, even when length is absent.
export async function readProvider(res: Response, limit = 32 * 1024 * 1024): Promise<string> {
  if (!res.body) throw Error('Empty provider response')
  const stream = res.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  let size = 0
  try {
    for (;;) {
      const part = await stream.read()
      if (part.done) return text + decoder.decode()
      size += part.value.byteLength
      if (size > limit) throw Error('Oversized provider response')
      text += decoder.decode(part.value, { stream: true })
    }
  } catch (error) {
    void stream.cancel().catch(() => {})
    throw error
  } finally {
    stream.releaseLock()
  }
}
