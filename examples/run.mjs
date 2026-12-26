import { verifyProcessor } from '../src/sdk.ts'
import { adaptReader, exampleReader } from './adapter.ts'

try {
  const report = await verifyProcessor({ processor: adaptReader(exampleReader) })
  console.log(JSON.stringify(report))
  process.exitCode = { PASS: 0, FAIL: 1, INCONCLUSIVE: 2, UNSUPPORTED: 3, ERROR: 4 }[report.status] ?? 5
} catch {
  console.error('Cannot run the local reader. Check the callback and bundled files.')
  process.exitCode = 5
}
