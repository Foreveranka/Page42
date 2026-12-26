import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { fileURLToPath } from 'node:url'
import { verifyPayments } from '../src/core.ts'
import { parseRecords } from '../src/import.ts'
import type { Payment, Reference } from '../src/types.ts'

const runs = 5
const cap=process.env.PAGE42_CAP?Number(process.env.PAGE42_CAP):undefined
const sizes = ['real', '100', '1000', '5000', '10000', '50000', '100000']
const read = (file: string) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8')
const median = (values: number[]) =>
  Number(values.sort((a, b) => a - b)[Math.floor(values.length / 2)].toFixed(3))

function measure(size: string) {
  const ref: Reference = JSON.parse(read('reference.json'))
  const original = read('actual.json')
  const source: Payment[] = JSON.parse(original)
  const n = size === 'real' ? source.length : Number(size)
  // Keep the trusted reference fixed. Model truncation or a processor appending
  // unrelated payments, each with a distinct synthetic outer transaction hash.
  const input =
    size === 'real'
      ? original
      : JSON.stringify(
          Array.from({ length: n }, (_, i) => {
            if (i < source.length) return source[i]
            return { ...source[i % source.length], key: `${i.toString(16).padStart(64, '0')}/0` }
          }),
        )
  const parse: number[] = [],
    verify: number[] = [],
    serialize: number[] = []
  let issues = 0,
    transactions = 0,
    reportBytes = 0
  for (let run = 0; run <= runs; run++) {
    const start = performance.now()
    const actual = parseRecords(input)
    const normalized = performance.now()
    const result = verifyPayments(ref, actual,{maxIssues:cap})
    const verified = performance.now()
    const output = JSON.stringify(result)
    const end = performance.now()
    assert.equal(actual.length, n)
    assert.equal(result.status, n === ref.rows.length ? 'PASS' : 'FAIL')
    assert.equal(result.matched, Math.min(n, ref.rows.length))
    if (!run) {
      transactions = new Set(actual.map((r) => r.key.slice(0, 64))).size
      issues = result.totalIssues??result.issues.length
      reportBytes = Buffer.byteLength(output)
      const missing = new Set(ref.rows.map((r) => r.key.slice(0, 64)))
      for (const r of actual) missing.delete(r.key.slice(0, 64))
      assert.equal(issues, Math.abs(n - ref.rows.length) + missing.size)
    } else {
      assert.equal(result.totalIssues??result.issues.length, issues)
      parse.push(normalized - start)
      verify.push(verified - normalized)
      serialize.push(end - verified)
    }
  }
  return {
    cap,
    workload: size === 'real' ? 'real' : n < source.length ? 'truncated' : 'synthetic extras',
    records: n,
    transactions,
    inputBytes: Buffer.byteLength(input),
    referenceRecords: ref.rows.length,
    parseMs: median(parse),
    verifyMs: median(verify),
    serializeMs: median(serialize),
    peakRssMiB: Number((process.resourceUsage().maxRSS / 1024).toFixed(1)),
    issues,
    reportBytes,
  }
}

// Isolate process high-water marks, including Node, tsx and workload setup.
const size = process.argv[2]
if (size) {
  assert.ok(sizes.includes(size))
  console.log(JSON.stringify(measure(size)))
} else {
  console.log(
    JSON.stringify({
      node: process.version,
      platform: process.platform,
      cpu: cpus()[0]?.model,
      runs,
      warmups: 1,
      statistic: 'median',
      apiRequests: 0,
      referenceGeneration: 'precomputed',
    }),
  )
  for (const workload of sizes) {
    const child = spawnSync(
      process.execPath,
      ['--import', 'tsx', fileURLToPath(import.meta.url), workload],
      {
        encoding: 'utf8',
      },
    )
    if (child.error) throw child.error
    if (child.status !== 0) throw Error(child.stderr || String(child.signal))
    process.stdout.write(child.stdout)
  }
}
