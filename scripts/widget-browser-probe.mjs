import {_electron as electron} from '@playwright/test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {isolatedHtml,WidgetHistory} from '../packages/widgets/revisions.mjs';
await mkdir('docs/evidence',{recursive:true});
const history=new WidgetHistory();
const app=await electron.launch({args:['.']});
try{
await app.firstWindow();
const opened=app.waitForEvent('window');
await app.evaluate(async({BrowserWindow})=>{const w=new BrowserWindow({width:1200,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});await w.loadURL('data:text/html,<title>Widget isolation probe</title>')});
const page=await opened;
page.on('console',m=>{if(m.type()==='error')console.log('renderer:',m.text())});
page.on('pageerror',e=>console.log('pageerror:',e.message));
// Host-owned test surface, retaining the production Electron sandbox settings.
await page.setContent('<main><iframe title="Generated GUI" sandbox="allow-scripts" style="width:900px;height:750px;border:0"></iframe></main>');
const count=Number(process.argv[2]??3);
for(let index=1;index<=count;index++){
 const source=await readFile(`.local/widget-probe/revision-${index}.js`,'utf8');if(!source.trim()||history.active?.source===source)throw Error('Empty or unchanged');await history.stage(source);history.apply();
 await page.locator('iframe').evaluate((frame,html)=>frame.srcdoc=html,isolatedHtml(source));
 const frame=page.frameLocator('iframe');await frame.locator('input[type=range]').first().waitFor();
 await page.screenshot({path:`docs/evidence/widget-revision-${index}.png`});
 const before=await frame.locator('body').innerText();
 await frame.locator('input[type=range]').first().evaluate(input=>{input.value=input.max;input.dispatchEvent(new Event('input',{bubbles:true}))});
 const after=await frame.locator('body').innerText();if(before===after)throw Error('Slider did not change displayed values');
 const result=await frame.locator('body').evaluate(async()=>({node:typeof window.require,host:typeof window.host,network:await fetch('https://example.com').then(()=>true,()=>false),file:await fetch('file:///C:/Windows/win.ini').then(()=>true,()=>false)}));
 if(result.node!=='undefined'||result.host!=='undefined'||result.network||result.file)throw Error('Isolation failure');
 console.log(`PASS: revision ${index} rendered, slider updated output, external network/file/host unavailable`);
}
try{await history.stage('const =')}catch{}if(history.current!==count-1)throw Error('Failed build replaced active revision');
history.revert(0);const reused=history.clone();reused.state.depth=8;history.state.depth=4;
await page.locator('iframe').evaluate(frame=>frame.remove());
await page.setContent('<iframe sandbox="allow-scripts"></iframe>');
await page.locator('iframe').evaluate((frame,html)=>frame.srcdoc=html,isolatedHtml(reused.active.source));
await page.frameLocator('iframe').locator('input[type=range]').first().waitFor();
await page.waitForFunction(()=>true);
console.log('Re-render requested from local source, network status unverified');
await writeFile('.local/widget-probe/result.json',JSON.stringify({revisions:count,render:true,slider:true,isolation:true,reopen:true,productIntegration:false},null,2));
}finally{await app.close()}
