import { _electron as electron } from '@playwright/test'
import {cp,mkdtemp,readdir,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const source=resolve(process.argv[2])
const profile=await mkdtemp(resolve('.local/offline-'))
for(const name of await readdir(source))if(/^(reader\.sqlite|[0-9a-f]{64}\.pdf)$/.test(name))await cp(resolve(source,name),resolve(profile,name))
const launch=()=>electron.launch({args:['.','--user-data-dir='+profile,'--host-resolver-rules=MAP * ~NOTFOUND']})
let app=await launch()
try{
 const p=await app.firstWindow()
 p.setDefaultTimeout(7000)
 await p.getByText('メモ',{exact:true}).click()
 await p.getByText("検証用メモ",{exact:true}).first().click()
 const read=id=>p.evaluate(id=>window.host.read(id),id)
 const [clone,original]=await read('widgets')
 assert.equal(clone.input,'(fx/z, fy/z)')
 assert.notEqual(clone.id,original.id)
 assert.notEqual(clone.input,original.input)
 assert.equal(original.index,0)
 assert.equal(new Set(original.versions).size,3)
 await p.locator('summary').click()
 const show=async name=>{
 const event=app.waitForEvent('window',{timeout:8000})
 await p.getByText(name,{exact:true}).click()
 const w=await event
 const frame=w.frameLocator('iframe')
 await frame.locator('#z').waitFor({timeout:4000})
 return frame
 }
 const f=await show('図 1')
 await f.locator('#z').evaluate(el=>{el.value='8';el.dispatchEvent(new Event('input'))})
 assert.equal(Number(await f.locator('#sx').textContent()),20)
 const old=await show('図 2')
 assert.equal(Number(await old.locator('#sx').textContent()),40)
 console.log('T07 offline PASS')
}finally{await app.close()}
