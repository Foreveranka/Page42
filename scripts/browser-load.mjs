import {chromium} from 'playwright'
import {preview} from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const host=await preview({preview:{host:'127.0.0.1',port:4250,strictPort:true}})
const b=await chromium.launch({channel:process.env.PAGE42_BROWSER||'chrome'})
try{
 const p=await b.newPage()
 const base=JSON.parse(fs.readFileSync('public/actual.json'))
 const metrics=[]
 await p.goto('http://127.0.0.1:4250/#Playground',{waitUntil:'networkidle'})
 await p.context().setOffline(true)
 for(const n of [100,1000,1535,5000,10000,50000]){
  const buffer=Buffer.from(JSON.stringify(Array.from({length:n},(_,i)=>base[i%base.length])))
  await p.getByText('Import',{exact:true}).click()
  await p.locator('input[type=file]').setInputFiles({name:'payments.json',mimeType:'application/json',buffer})
  await p.locator('input[type=checkbox]').check()
  await p.waitForFunction(n=>document.querySelector('textarea').value.length===n,buffer.length)
  const t=performance.now()
  await p.getByText('Load candidate').click()
  await p.locator('dialog').waitFor({state:'detached'})
  const imported=performance.now()
  await p.getByText('Run verification').click()
  await p.getByText(n===1535?'PASS':'FAIL',{exact:true}).waitFor()
  assert.equal(await p.locator('button.tr').count(),10)
  metrics.push({records:n,bytes:buffer.length,loadClickToCloseMs:Math.round(imported-t),verifyClickToResultMs:Math.round(performance.now()-imported)})
  console.log(metrics.at(-1))
 }
 fs.mkdirSync('.research/full-orbit', {recursive:true})
  fs.writeFileSync('.research/full-orbit/browser-load.json',JSON.stringify(metrics,null,2))
}finally{await b.close();host.httpServer.close()}
