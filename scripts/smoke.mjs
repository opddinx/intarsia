import {_electron as electron} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
const server=createServer(async(_q,res)=>{res.setHeader('Content-Type','text/html');res.end(await readFile('tests/fixtures/article.html'))}).listen(0,'127.0.0.1');
await new Promise(r=>server.on('listening',r));
let app;
try{
 app=await electron.launch({args:['.',...process.argv.slice(2)]});const page=await app.firstWindow();
 page.on('console',m=>{if(m.type()==='error')console.log('renderer:',m.text())});
 await page.getByRole('button',{name:'PDFを開く',exact:true}).waitFor();
 await mkdir('docs/evidence',{recursive:true});await page.screenshot({path:'docs/evidence/p0-initial.png'});
 await page.getByRole('textbox',{name:'URL',exact:true}).fill(`http://127.0.0.1:${server.address().port}`);
 await page.locator('nav form button').click();
 for(let i=0;i<50;i++){if(await app.evaluate(({webContents})=>webContents.getAllWebContents().some(w=>w.getURL().startsWith('http://127.0.0.1:'))))break;await new Promise(r=>setTimeout(r,100));}
 await app.evaluate(async({webContents})=>{const w=webContents.getAllWebContents().find(w=>w.getURL().startsWith('http://127.0.0.1:'));if(!w)throw Error('Missing native view');await w.executeJavaScript(`(()=>{const text=document.querySelector('p').firstChild;const range=document.createRange();range.setStart(text,2);range.setEnd(text,3);getSelection().removeAllRanges();getSelection().addRange(range);dispatchEvent(new MouseEvent('mouseup'));})()`)});
 await page.getByRole('textbox',{name:'メモ',exact:true}).waitFor();
 await page.screenshot({path:'docs/evidence/p0-web-selection.png'});
 await page.getByRole('button',{name:'ペインを閉じる'}).click();
 await app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[process.cwd()+'/tests/fixtures/projection.pdf']})});
 await page.getByRole('button',{name:'開く',exact:true}).first().click();
 if(!process.argv.includes('--headless-pdf'))await page.waitForFunction(()=>!!document.querySelector('embedpdf-container'));
 await new Promise(r=>setTimeout(r,3000));
 await page.screenshot({path:process.argv.includes('--headless-pdf')?'docs/evidence/p0-pdf-headless.png':'docs/evidence/p0-pdf.png'});
 console.log('PASS: Electron launch, native WebContentsView, second J selection, Dockview pane');
}finally{await app?.close();server.close();}
