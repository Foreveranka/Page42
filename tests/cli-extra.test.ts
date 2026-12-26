import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, onTestFinished } from 'vitest'
import { adaptReader, exampleReader } from '../examples/adapter.ts'
import { verifyProcessor } from '../src/sdk.ts'

function run(...args: string[]) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/cli.ts', ...args], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    encoding: 'utf8',
    timeout: 15000,
  })
  expect(result.error).toBeUndefined()
  expect(result.status, result.stderr).not.toBeNull()
  return result
}

describe('offline integration', () => {
  it('checks the pinned reference and both exports', () => {
    const result = run('doctor', '--offline', '--json')
    expect(result.status).toBe(0)
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'PASS',
      node: process.versions.node,
      matched: 1535,
      check: 'Reference, canonical export and Horizon operations',
    })
  }, 20000)

  it('retains the failing verdict, emits aggregate Markdown and refuses overwrite', () => {
    const dir = mkdtempSync(join(tmpdir(), 'page42-demo-'))
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    const json = join(dir, 'gate.json')
    const md = join(dir, 'gate.md')
    const result = run('demo', '--offline', '--output', json, '--markdown', md)
    expect(result.status).toBe(1)
    expect(result.stdout).toContain('test --processor fixed')
    const report = JSON.parse(readFileSync(json, 'utf8'))
    expect(report).toMatchObject({ status: 'FAIL', expected: 1535, actual: 1050 })
    expect(report.issues).toHaveLength(485)
    expect(report.issues[0]).toMatchObject({ code: 'MISSING_PAYMENT', actual: 'absent' })
    const summary = readFileSync(md, 'utf8')
    expect(result.stdout).toContain(report.issues[0].key)
    expect(summary).toContain('npm run --silent cli -- demo')
    expect(summary).toContain('| 1535 | 1050 | 1050 | 1 |')
    expect(summary).toContain('| `MISSING_PAYMENT` | 485 |')
    expect(summary).not.toMatch(/[a-f0-9]{64}|[GM][A-Z2-7]{55}/)
    expect(run('test', '--markdown', md, '--json').status).toBe(4)
    expect(readFileSync(md, 'utf8')).toBe(summary)
  }, 35000)

  it.each([
    ['clean', 'PASS', 0],
    ['broken', 'INCONCLUSIVE', 2],
  ] as const)(
    'keeps %s scenario JSON, Markdown and exit in sync',
    (fixture, status, code) => {
      const dir = mkdtempSync(join(tmpdir(), 'page42-fixture-'))
      onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
      const md = join(dir, 'gate.md')
      const result = run('test', '--fixture', fixture, '--json', '--markdown', md)
      expect(result.status).toBe(code)
      expect(JSON.parse(result.stdout).status).toBe(status)
      expect(readFileSync(md, 'utf8')).toContain(`Testnet · ${status}`)
    },
    20000,
  )

  it('gates the application adapter and rejects colliding output paths', () => {
    const dir = mkdtempSync(join(tmpdir(), 'page42-adapter-'))
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    const md = join(dir, 'report.md')
    expect(run('test', '--markdown', md, '--output', md).status).toBe(4)
    const result = run('test', '--processor', 'adapter', '--markdown', md, '--quiet')
    expect(result.status).toBe(0)
    expect(result.stdout).toBe('')
    expect(readFileSync(md, 'utf8')).toContain('Testnet · PASS')
  }, 35000)

  it('converts all application credits and exposes a one-stroop discrepancy', async () => {
    const clean = await verifyProcessor({ processor: adaptReader(exampleReader) })
    expect(clean).toMatchObject({ status: 'PASS', matched: 1535 })
    const changed = await verifyProcessor({
      processor: adaptReader(async (operations) => {
        const rows = await exampleReader(operations)
        rows[0].stroops += 1n
        return rows
      }),
    })
    expect(changed.status).toBe('FAIL')
    expect(changed.issues).toHaveLength(1)
    expect(changed.issues[0]).toMatchObject({
      code: 'INCORRECT_AMOUNT',
      field: 'amount',
      expected: '20000000',
      actual: '20000001',
    })
  })
})
