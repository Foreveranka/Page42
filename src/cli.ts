import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { broken } from '../examples/broken.ts'
import { fixed } from '../examples/fixed.ts'
import { parseRecords } from './import.ts'
import { scenario, scenarios } from './scenarios.ts'
import { loadFixture, verifyPayments, verifyProcessor, type Report } from './sdk.ts'

const help = `PAGE42   Stellar payment verification · Testnet

npm run cli -- <command> [options]
  doctor                             Check Node, reference and both offline exports
  demo                               Show a real deduplication bug (expected exit 1)
  test [--processor <name>]          Run fixed (default), broken or adapter
  test --fixture <id>                Run an injected scenario
  fixtures                           List scenarios and ledger range
  verify <file>                      Compare JSON, CSV or Horizon records
  inspect <transaction-hash>         Inspect a transaction in the local archive

  --json              Machine-readable stdout (use npm run --silent cli -- ...)
  --output <path>     Save complete JSON to a new file
  --markdown <path>   Save a new aggregate summary for doctor, demo, test or verify
  --quiet             Suppress normal stdout
  --verbose           Print every issue with record details
  --offline           Local only (always enabled)
  --no-color          Plain text (default)
  --help, --version

Exit  0 PASS · 1 FAIL · 2 INCONCLUSIVE · 3 UNSUPPORTED · 4 input · 5 internal
Only run trusted local code. JSON and verbose reports may include payment details.`

const exits = { PASS: 0, FAIL: 1, INCONCLUSIVE: 2, UNSUPPORTED: 3, ERROR: 4 } as const
class InputError extends Error {}

function options() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        processor: { type: 'string' },
        fixture: { type: 'string' },
        output: { type: 'string' },
        markdown: { type: 'string' },
        json: { type: 'boolean' },
        quiet: { type: 'boolean' },
        verbose: { type: 'boolean' },
        offline: { type: 'boolean' },
        'no-color': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    })
  } catch {
    throw new InputError('Invalid options. Use --help for usage.')
  }
}

function readPayments(path: string) {
  let text: string
  try {
    const info = statSync(path)
    if (!info.isFile() || info.size > 16 * 1024 * 1024) {
      throw new InputError('Expected a regular file up to 16 MiB.')
    }
    text = readFileSync(path, 'utf8')
  } catch (error) {
    if (error instanceof InputError) throw error
    throw new InputError('Cannot read the payment file. Check its path and permissions.')
  }
  try {
    return parseRecords(text)
  } catch (error) {
    // The importer generates safe diagnostics without echoing the input.
    throw new InputError(error instanceof Error ? error.message : 'Invalid payment input.')
  }
}

function doctor() {
  const node = process.versions.node
  if (Number(node.split('.')[0]) < 24) throw new InputError('Use Node.js 24 or newer.')
  const ref = loadFixture()
  const snapshot = parseRecords(readFileSync(new URL('../public/actual.json', import.meta.url), 'utf8'))
  const first = verifyPayments(ref, snapshot)
  if (first.status !== 'PASS') return { ...first, node, check: 'Canonical export' }
  const records = JSON.parse(readFileSync(new URL('../fixtures/horizon.json', import.meta.url), 'utf8'))
  const operations = parseRecords(JSON.stringify({ _embedded: { records } }))
  const second = verifyPayments(ref, operations)
  return {
    ...second,
    node,
    check:
      second.status === 'PASS'
        ? 'Reference, canonical export and Horizon operations'
        : 'Horizon operations',
  }
}

function issueCounts(report: Report) {
  const counts = new Map<string, number>()
  for (const { code } of report.issues) counts.set(code, (counts.get(code) ?? 0) + 1)
  return Array.from(counts)
}

function summarize(report: Report, verbose: boolean, tip: string) {
  const lines = [
    `PAGE42   Testnet · ${report.status}`,
    `Expected ${report.expected}   Actual ${report.actual}   Matched ${report.matched}`,
    ...issueCounts(report).map(([code, count]) => `${code}  ${count}`),
  ]
  if (verbose) {
    for (const issue of report.issues) lines.push(JSON.stringify(issue))
  } else if (report.issues.length) {
    lines.push('Use --verbose for issue details and suggested fixes.')
  }
  if (tip) lines.push(tip)
  return lines.join('\n')
}

// Keep payment values, file paths and processor-controlled text out of CI summaries.
function markdown(report: Report, tip: string, replay: string) {
  const lines = [
    `## Page42 · Testnet · ${report.status}`,
    '',
    '| Expected | Actual | Matched | Exit |',
    '| ---: | ---: | ---: | ---: |',
    `| ${report.expected} | ${report.actual} | ${report.matched} | ${exits[report.status]} |`,
  ]
  if (report.issues.length) {
    lines.push('', '| Issue | Count |', '| --- | ---: |')
    for (const [code, count] of issueCounts(report)) lines.push(`| \`${code}\` | ${count} |`)
  }
  if (tip) lines.push('', tip)
  if (replay) lines.push('', `Reproduce with \`npm run --silent cli -- ${replay}\`.`)
  return lines.join('\n')
}

function save(path: string, text: string) {
  try {
    writeFileSync(path, `${text}\n`, { flag: 'wx', mode: 0o600 })
  } catch {
    throw new InputError('Cannot create report. Choose a new writable file path.')
  }
}

async function main() {
  const { values, positionals } = options()
  const [command, arg] = positionals
  function emit(data: unknown, human: string) {
    const json = JSON.stringify(data)
    if (values.output !== undefined) save(values.output, json)
    if (!values.quiet) console.log(values.json ? json : human)
  }

  if (
    values.markdown !== undefined &&
    (values.help || values.version || !['doctor', 'demo', 'test', 'verify'].includes(command))
  ) {
    throw new InputError('Use --markdown with doctor, demo, test or verify.')
  }
  if (
    values.markdown !== undefined &&
    values.output !== undefined &&
    (resolve(values.markdown) === resolve(values.output) || existsSync(values.output))
  ) {
    throw new InputError('Use distinct, new paths for the JSON and Markdown reports.')
  }
  if (values.version) {
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    return emit({ version }, version)
  }
  if (values.help || process.argv.length === 2) return emit({ help }, help)
  if (positionals.length !== (command === 'verify' || command === 'inspect' ? 2 : 1)) {
    throw new InputError('Wrong number of arguments. Use --help for usage.')
  }
  if (
    [values.processor, values.fixture].filter((x) => x !== undefined).length > (command === 'test' ? 1 : 0)
  ) {
    throw new InputError('Only test accepts --processor or --fixture. Choose one.')
  }

  let report: Report
  let tip = ''
  let replay = ''
  switch (command) {
    case 'doctor': {
      replay = 'doctor'
      const result = doctor()
      report = result
      tip = `Node ${result.node} · ${result.check} · ${result.status}`
      break
    }
    case 'demo':
      replay = 'demo'
      report = await verifyProcessor({ processor: broken })
      break
    case 'fixtures': {
      const { network, start, end } = loadFixture()
      return emit(
        { network, start, end, scenarios },
        [
          `PAGE42   ${network} · ledgers [${start}, ${end})`,
          ...scenarios.map((s) => `${s.id.padEnd(20)} ${s.name} — ${s.description}`),
        ].join('\n'),
      )
    }
    case 'inspect': {
      if (!/^[a-f0-9]{64}$/i.test(arg)) throw new InputError('Expected a 64-digit hex transaction hash.')
      const { inspectTransaction } = await import('./reference.ts')
      const result = await inspectTransaction(arg.toLowerCase())
      if (!result) throw new InputError('Transaction not found in the fixture.')
      return emit(result, JSON.stringify(result, null, 2))
    }
    case 'verify':
      report = verifyPayments(loadFixture(), readPayments(arg))
      break
    case 'test': {
      if (values.fixture !== undefined) {
        if (!scenarios.some((s) => s.id === values.fixture))
          throw new InputError('Unknown scenario. See fixtures.')
        const rows = JSON.parse(readFileSync(new URL('../public/actual.json', import.meta.url), 'utf8'))
        replay = `test --fixture ${values.fixture}`
        const input = scenario(values.fixture, loadFixture(), rows)
        report = verifyPayments(input.ref, input.rows)
      } else if (values.processor === 'adapter') {
        replay = 'test --processor adapter'
        const { adaptReader, exampleReader } = await import('../examples/adapter.ts')
        report = await verifyProcessor({ processor: adaptReader(exampleReader) })
      } else {
        const name = values.processor ?? 'fixed'
        if (name !== 'fixed' && name !== 'broken') throw new InputError('Choose fixed, broken or adapter.')
        replay = `test --processor ${name}`
        report = await verifyProcessor({ processor: name === 'fixed' ? fixed : broken })
      }
      break
    }
    default:
      throw new InputError('Unknown command. Use --help for usage.')
  }
  if (report.status === 'INCONCLUSIVE') {
    tip =
      values.fixture === 'broken'
        ? 'This scenario truncates the reference in memory. Check the original files with npm run cli -- doctor.'
        : 'Restore the original Testnet reference and run npm run rebuild before retrying.'
  } else if ((command === 'demo' || values.processor === 'broken') && report.status === 'FAIL') {
    tip =
      'The broken processor keeps only one payment per transaction. Include the operation index in the key. Retry with npm run cli -- test --processor fixed.'
  } else if (!tip && report.issues.length) {
    tip = 'Review issue keys, expected and actual values, and fixes in the private JSON report.'
  }
  if (values.markdown !== undefined) save(values.markdown, markdown(report, tip, replay))
  let human = summarize(report, !!values.verbose, tip)
  if (command === 'demo' && !values.verbose && report.status === 'FAIL') {
    const first = report.issues.find((issue) => issue.code === 'MISSING_PAYMENT')
    if (first) {
      human += `\nExample ${first.key}\nExpected ${first.expected}\nReceived ${first.actual}`
    }
  }
  emit(report, human)
  process.exitCode = exits[report.status] ?? 5
}

main().catch((error) => {
  const input = error instanceof InputError
  process.exitCode = input ? 4 : 5
  const message = input ? error.message : 'Internal verification error. Check the bundled files.'
  if (process.argv.slice(2).includes('--json')) {
    console.log(JSON.stringify({ status: 'ERROR', message, exitCode: process.exitCode }))
  } else {
    console.error(`PAGE42   ERROR · ${message}`)
  }
})
