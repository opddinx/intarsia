import React,{useEffect,useRef,useState} from 'react';
import {HeadlessPdf} from './HeadlessPdf';
import {createRoot} from 'react-dom/client';
import {PDFViewer as Viewer} from '@embedpdf/react-pdf-viewer';
import wasmUrl from '@embedpdf/pdfium/pdfium.wasm?url';
const PDFViewer=(props:React.ComponentProps<typeof Viewer>)=>location.hash==='#headless'?<HeadlessPdf src={props.config?.src??''}/>:<Viewer {...props} config={{...props.config,wasmUrl,worker:false,fontFallback:null,fonts:{ui:null,signature:null}}}/>;
import {DockviewReact as Dockview,themeLight} from 'dockview-react';
const DockviewReact=(props:React.ComponentProps<typeof Dockview>)=><Dockview {...props} theme={themeLight}/>;
import 'dockview/dist/styles/dockview.css';
import './style.css';
declare global {interface Window {host:any}}
function App(){
 const [doc,setDoc]=useState<{name:string;src:string}|null>(null),[url,setUrl]=useState(''),[web,setWeb]=useState(false),[selection,setSelection]=useState<any>(null),[error,setError]=useState('');
 const area=useRef<HTMLDivElement>(null);
 useEffect(()=>window.host.onSelection(setSelection),[]);
 useEffect(()=>{const update=()=>{const b=area.current?.getBoundingClientRect();window.host.bounds(web&&b?{x:b.x,y:b.y,width:b.width,height:b.height}:null)};const observer=new ResizeObserver(update);if(area.current)observer.observe(area.current);update();return()=>observer.disconnect()},[web]);
 async function openPdf(){try{const p=await window.host.openPdf();if(!p)return;if(doc)URL.revokeObjectURL(doc.src);setDoc({name:p.name,src:URL.createObjectURL(new Blob([p.data],{type:'application/pdf'}))});setWeb(false);setError('')}catch(e){setError(String(e))}}
 async function openWeb(e:React.FormEvent){e.preventDefault();try{await window.host.openWeb(url);setWeb(true);setError('')}catch(e){setError(String(e))}}
 return <><header><button onClick={openPdf}>開く</button><span className="tab">{web?url:doc?.name}</span><button onClick={()=>setSelection(null)}>ペインを閉じる</button></header>
 <nav><button onClick={()=>window.host.navigate('back')}>戻る</button><button onClick={()=>window.host.navigate('forward')}>進む</button><button onClick={()=>window.host.navigate('reload')}>再読込</button><form onSubmit={openWeb}><input aria-label="URL" placeholder="URL" value={url} onChange={e=>setUrl(e.target.value)}/><button>開く</button></form></nav>
 {error&&<div role="alert">{error}</div>}<main><div className="reader" ref={area}>{!web&&(doc?<PDFViewer key={doc.src} config={{src:doc.src,theme:{preference:'light'}}}/>:<div className="empty"><button onClick={openPdf}>PDFを開く</button><form onSubmit={openWeb}><input aria-label="開くURL" placeholder="https://" value={url} onChange={e=>setUrl(e.target.value)}/><button>開く</button></form></div>)}</div>
 {selection&&<aside className="dockview-theme-light"><DockviewReact components={{selection:()=> <section><p>{selection.url}</p><blockquote>{selection.exact}</blockquote><textarea aria-label="メモ" placeholder="メモ"/></section>}} onReady={({api})=>api.addPanel({id:'selection',component:'selection',title:'選択'})}/></aside>}</main></>
}
createRoot(document.getElementById('root')!).render(<App/>);
