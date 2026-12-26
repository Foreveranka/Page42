import assert from 'node:assert/strict'
import {loadFixture,verifyPayments,verifyProcessor} from '../src/sdk.ts'
import {fixed} from '../examples/fixed.ts'
import {broken} from '../examples/broken.ts'
import {readFileSync} from 'node:fs'
import {parseRecords} from '../src/import.ts'
import {scenario} from '../src/scenarios.ts'
const source=parseRecords(readFileSync('public/actual.json','utf8'))
for(let run=1;run<=3;run++){
 const ref=loadFixture()
 for(const [id,expected] of Object.entries({'clean':'PASS','transaction':'FAIL','siblings':'FAIL','muxed':'FAIL','broken':'INCONCLUSIVE'})){
 const sample=scenario(id,ref,source)
 const report=verifyPayments(sample.ref,sample.rows)
 assert.equal(report.status,expected)
 if(id==='transaction'){
 const known=new Set(sample.rows.map(r=>r.key.split('/')[0]))
 const blind=ref.rows.filter(r=>known.has(r.key.split('/')[0]))
 assert.deepEqual(blind.map(x=>x.key).sort(),sample.rows.map(x=>x.key).sort())
 assert.equal(report.issues.filter(i=>i.code==='MISSING_PAYMENT').length,3)
 console.log('Hash-only control falsely accepts',blind.length,'of',ref.rows.length)
 }
 console.log(run,id,report.status,report.issues.map(x=>x.code).join(' '))
 }
 assert.equal((await verifyProcessor({processor:fixed})).status,'PASS')
 assert.equal((await verifyProcessor({processor:broken})).issues.filter(i=>i.code==='MISSING_PAYMENT').length,485)
}
