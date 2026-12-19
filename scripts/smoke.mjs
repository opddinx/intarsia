import {resolve} from 'node:path'
import {_electron as electron} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
const server=createServer(async(_q,res)=>{res.setHeader('Content-Type','text/html');res.end(await readFile('tests/fixtures/article.html'))}).listen(0,'127.0.0.1');
await new Promise(r=>server.on('listening',r));
let app;
try{
 app=await electron.launch({args:['.','--user-data-dir='+resolve('.local/test-'+Date.now()),...process.argv.slice(2)]});const page=await app.firstWindow();
 page.on('pageerror',e=>console.log(e.message));page.setDefaultTimeout(5000);page.on('console',m=>{if(m.type()==='error')console.log('renderer:',m.text())});
 await page.getByRole('button',{name:'PDFを開く',exact:true}).waitFor();
 await mkdir('docs/evidence',{recursive:true});await page.screenshot({path:'.local/p1-initial.png'});
 await page.getByRole('textbox',{name:'URL',exact:true}).fill(`http://127.0.0.1:${server.address().port}`);
 await page.locator('form button').click();
 for(let i=0;i<50;i++){if(await app.evaluate(({webContents})=>webContents.getAllWebContents().some(w=>w.getURL().startsWith('http://127.0.0.1:'))))break;await new Promise(r=>setTimeout(r,100));}
 await app.evaluate(async({webContents})=>{const w=webContents.getAllWebContents().find(w=>w.getURL().startsWith('http://127.0.0.1:'));if(!w)throw Error('Missing native view');await w.executeJavaScript(`(()=>{const text=document.querySelector('p').firstChild;const range=document.createRange();range.setStart(text,2);range.setEnd(text,3);getSelection().removeAllRanges();getSelection().addRange(range);dispatchEvent(new MouseEvent('mouseup'));})()`)});
 if(process.argv.includes('--live')){
 await page.getByText('訳す').click()
 await page.getByText('Codexに送信').click()
 await page.locator('article').waitFor({timeout:45000})
 console.log('ACP',await page.locator('article p').innerText())
 }
 await page.getByText('新規メモ').click()
 await page.locator('textarea[aria-label=メモ]').fill('検証用メモ')
 await page.getByText('保存済み').waitFor()
 await page.screenshot({path:'.local/p1-web-selection.png'});
 await page.getByRole('button',{name:'ペインを閉じる'}).click();
 await app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[process.cwd()+'/tests/fixtures/projection.pdf']})});
 await page.getByText('＋').click();await page.getByText('PDFを開く').click();
 const img=page.locator('[data-page="1"] img').first()
 await img.waitFor({timeout:5000})
 const b=await img.boundingBox()
 await page.waitForTimeout(500)
 await page.mouse.move(b.x+51,b.y+132);await page.mouse.down();await page.mouse.move(b.x+57,b.y+132,{steps:8});await page.mouse.up()
 await page.screenshot({path:'.local/check.png'});await page.locator('blockquote').waitFor({timeout:3000})
 if((await page.locator('blockquote').innerText()).trim()!=='J')throw Error('wrong glyph')
 await page.getByText('選択を追加').click()
 await page.getByText('保存済み').waitFor()
 await page.reload()
 await page.getByText('メモ',{exact:true}).click()
 await page.getByText('検証用メモ',{exact:true}).first().click()
 if(await page.locator('textarea[aria-label=メモ]').inputValue()!=='検証用メモ')throw Error('restore')
 await page.screenshot({path:process.argv.includes('--headless-pdf')?'.local/p1-pdf-headless.png':'.local/p1-pdf.png'});
 console.log('PASS: Electron launch, native WebContentsView, second J selection, PDF drag and note reload');
}finally{await app?.close();server.close();}
