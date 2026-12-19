import {PagePointerProvider,GlobalPointerProvider} from '@embedpdf/plugin-interaction-manager/react'
import React,{useMemo} from 'react';
import {createPluginRegistration as plugin} from '@embedpdf/core';
import {EmbedPDF} from '@embedpdf/core/react';
import {usePdfiumEngine} from '@embedpdf/engines/react';
import {DocumentManagerPluginPackage,DocumentContent} from '@embedpdf/plugin-document-manager/react';
import {ViewportPluginPackage,Viewport} from '@embedpdf/plugin-viewport/react';
import {ScrollPluginPackage,Scroller} from '@embedpdf/plugin-scroll/react';
import {RenderPluginPackage,RenderLayer} from '@embedpdf/plugin-render/react';
import {InteractionManagerPluginPackage} from '@embedpdf/plugin-interaction-manager/react';
import {SelectionPluginPackage,SelectionLayer} from '@embedpdf/plugin-selection/react';
import wasmUrl from '@embedpdf/pdfium/pdfium.wasm?url';
export function HeadlessPdf({src,zoom,select}:{src:string,zoom:number,select:(s:object)=>void}){
 const {engine,error}=usePdfiumEngine({wasmUrl,worker:false,fontFallback:null});
 const plugins=useMemo(()=>[
  plugin(DocumentManagerPluginPackage,{initialDocuments:[{scale:zoom,url:src,documentId:'reader'}]}),
  plugin(ViewportPluginPackage),plugin(ScrollPluginPackage),plugin(RenderPluginPackage),
  plugin(InteractionManagerPluginPackage),plugin(SelectionPluginPackage)
 ],[src,zoom]);
 if(error)return <p role="alert">{error.message}</p>;if(!engine)return null;
 return <EmbedPDF onInitialized={async registry=>{
 const cap=registry.getPlugin('selection')?.provides?.()
 cap.enableForMode('pointerMode',{enableSelection:true})
 cap.onSelectionChange(async({selection}:any)=>{
 if(!selection)return
 const scope=cap.forDocument('reader')
 const rects=scope.getHighlightRects()
 const exact=(await cap.getSelectedText('reader').toPromise()).join('\n')
 if(exact)select({exact,rects,page:Number(Object.keys(rects)[0])+1})
 })
 }} engine={engine} plugins={plugins}><DocumentContent documentId="reader">{({isLoaded,isError})=>isError?<p role="alert">PDFを開けません</p>:isLoaded?<GlobalPointerProvider documentId="reader" style={{height:'100%'}}><Viewport documentId="reader" style={{height:'100%',overflow:'auto'}}><Scroller documentId="reader" renderPage={({pageIndex,width,height})=><PagePointerProvider data-page={pageIndex+1} documentId="reader" pageIndex={pageIndex} style={{position:'relative',width,height,background:'white'}}><RenderLayer documentId="reader" pageIndex={pageIndex}/><SelectionLayer documentId="reader" pageIndex={pageIndex}/></PagePointerProvider>}/></Viewport></GlobalPointerProvider>:null}</DocumentContent></EmbedPDF>;
}
