import { _electron as electron } from "@playwright/test";
import {resolve} from "node:path"
import {mkdtemp} from "node:fs/promises"
import assert from "node:assert/strict"
const app=await electron.launch({args:[".","--user-data-dir="+await mkdtemp(resolve(".local/stress-"))]})
try{
const p=await app.firstWindow()
p.setDefaultTimeout(10000)
const click=name=>p.getByText(name,{exact:true}).first().click()
for(const file of ["tests/fixtures/projection.pdf",".local/citing.pdf",".local/numbered.pdf"]){
 await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]})},resolve(file))
 await click("PDFを開く")
 await p.locator("[data-page] img").first().waitFor()
 await click("＋")
}
const measure=async(fn,n)=>{
 const values=[]
 for(let i=0;i<n;i++){const start=performance.now();await fn(i);values.push(Math.round(performance.now()-start))}
 values.sort((a,b)=>a-b)
 return [(values[n/2-1]+values[n/2])/2,values[Math.ceil(n*.95)-1]]
}
console.log("tabs",await measure(async i=>{
 await click(["citing.pdf","numbered.pdf","projection.pdf"][i%3])
 await p.locator("[data-page] img").first().evaluate(img=>img.decode())
},12))
const img=p.locator("[data-page] img").first()
console.log("drags",await measure(async i=>{
 const b=await img.boundingBox()
 const left=i%2?51:41
 await p.mouse.move(b.x+left,b.y+132)
 await p.mouse.down()
 await p.mouse.move(b.x+left+4,b.y+132,{steps:4})
 await p.mouse.up()
 await p.waitForFunction(left=>Math.abs(document.querySelector("[data-anchor]")?.offsetLeft-left)<3,left,{timeout:3500})
},20))
await click("新規メモ")
const field=p.getByLabel("メモ",{exact:true})
const body="長文での選択と保存。".repeat(2000)
console.log("long",body.length,await measure(async i=>{
 await field.fill(body+i)
 await p.waitForFunction(async i=>(await window.host.read("notes"))[0]?.body===i,body+i)
},20))
assert.equal((await p.evaluate(()=>window.host.read("notes")))[0].body,body+19)
await p.screenshot({path:"docs/evidence/stress.png"})
console.log("stress PASS")
}finally{await app.close()}
