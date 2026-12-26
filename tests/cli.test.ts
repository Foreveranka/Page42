import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { fixed } from '../examples/fixed.ts'
import { loadFixture, verifyProcessor, verifyPayments } from '../src/sdk.ts'

function cli(...args: string[]) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/cli.ts', ...args], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    encoding: 'utf8',
    timeout: 15000,
  })
  expect(result.error).toBeUndefined()
  expect(result.status, result.stderr).not.toBeNull()
  return result
}

describe('local SDK', () => {
  it('passes only raw operations and isolates each run', async () => {
    const report = await verifyProcessor({
      processor: async (...args) => {
        expect(args).toHaveLength(1)
        const [ops] = args
        expect(ops[0]).toMatchObject({ type: 'payment', transaction_successful: true })
        expect(ops[0]).not.toHaveProperty('key')
        ops.pop()
        return fixed(ops)
      },
    })
    expect(report.status).toBe('FAIL')
    expect(await verifyProcessor({ processor: fixed })).toMatchObject({
      status: 'PASS',
      matched: 1535,
    })
  })

  it('keeps the reference anchored and reloads from disk', () => {
    const changed = loadFixture()
    changed.rows.pop()
    expect(verifyPayments(changed, changed.rows).status).toBe('INCONCLUSIVE')
    expect(loadFixture().rows).toHaveLength(1535)
  })

  it('propagates callback errors', async () => {
    await expect(
      verifyProcessor({
        processor: () => {
          throw new Error('processor failed')
        },
      }),
    ).rejects.toThrow('processor failed')
  })
})

describe('CLI process', () => {
  it('fails for transaction-level deduplication', () => {
    const result = cli('test', '--processor', 'broken', '--json')
    expect(result.status).toBe(1)
    const report = JSON.parse(result.stdout)
    expect(report).toMatchObject({ status: 'FAIL', actual: 1050, expected: 1535 })
    expect(report.issues.filter((i: { code: string }) => i.code === 'MISSING_PAYMENT')).toHaveLength(485)
  })

  it('passes the fixed processor offline', () => {
    const result = cli('test', '--processor', 'fixed', '--offline', '--no-color')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('PASS')
  })

  it('imports a canonical export', () => {
    const result = cli('verify', 'public/actual.json', '--json')
    expect(result.status).toBe(0)
    expect(JSON.parse(result.stdout)).toMatchObject({ status: 'PASS', matched: 1535 })
  })

  it('keeps an incomplete reference distinct from payment failures', () => {
    const result = cli('test', '--fixture', 'broken', '--quiet')
    expect(result.status).toBe(2)
    expect(result.stdout).toBe('')
  })

  it('does not fall back to a passing test on bad input', () => {
    const result = cli('test', '--fixture', 'typo', '--json')
    expect(result.status).toBe(4)
    expect(JSON.parse(result.stdout).status).toBe('ERROR')
  })
})
