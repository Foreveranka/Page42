import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const directory = process.argv[2]
assert.ok(directory, 'Usage: node scripts/check-ci.mjs <fresh report directory>')

// Independently identify every payment after the first in each reference transaction.
function siblingKeys() {
  const { rows } = JSON.parse(readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'))
  const seen = new Set()
  const siblings = new Set()
  for (const { key } of rows) {
    const [tx] = key.split('/')
    if (seen.has(tx)) siblings.add(key)
    seen.add(tx)
  }
  assert.equal(siblings.size, 485)
  return siblings
}

function check(processor, exit, verdict, count) {
  const base = join(directory, `page42-${processor}`)
  // A crash can also exit 1. Never accept evidence left by a previous run.
  assert.ok(!existsSync(`${base}.json`) && !existsSync(`${base}.md`), 'Use a fresh report directory')
  const cli = ['--import', 'tsx', 'src/cli.ts', 'test', '--processor', processor, '--offline']
  const args = [...cli, '--output', `${base}.json`, '--markdown', `${base}.md`]
  console.log(`\n${processor} processor (expect ${verdict}, exit ${exit})`)
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  assert.equal(result.signal, null)
  assert.equal(result.status, exit)
  assert.ok(readFileSync(`${base}.md`, 'utf8').trim(), 'Missing summary')

  const report = JSON.parse(readFileSync(`${base}.json`, 'utf8'))
  assert.equal(report.status, verdict)
  assert.equal(report.expected, 1535)
  assert.equal(report.actual, count)
  assert.equal(report.matched, count)
  assert.equal(report.truncated, undefined)
  assert.equal(report.totalIssues, undefined)
  assert.ok(Array.isArray(report.issues))
  assert.equal(report.issues.length, 1535 - count)
  if (processor === 'broken') {
    const missing = siblingKeys()
    for (const issue of report.issues) {
      assert.equal(issue.code, 'MISSING_PAYMENT')
      assert.equal(issue.actual, 'absent')
      assert.ok(missing.delete(issue.key), `Unexpected or repeated missing key: ${issue.key}`)
    }
    assert.equal(missing.size, 0)
  }
}

// Always try both examples. An unexpected result from either one fails the comparison.
for (const control of [
  ['broken', 1, 'FAIL', 1050],
  ['fixed', 0, 'PASS', 1535],
]) {
  try {
    check(...control)
  } catch (error) {
    console.error(`${control[0]} processor check failed`, error)
    process.exitCode = 1
  }
}
