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
export function HeadlessPdf({src}:{src:string}){
 const {engine,error}=usePdfiumEngine({wasmUrl,worker:false,fontFallback:null});
 const plugins=useMemo(()=>[
  plugin(DocumentManagerPluginPackage,{initialDocuments:[{url:src,documentId:'reader'}]}),
  plugin(ViewportPluginPackage),plugin(ScrollPluginPackage),plugin(RenderPluginPackage),
  plugin(InteractionManagerPluginPackage),plugin(SelectionPluginPackage)
 ],[src]);
 if(error)return <p role="alert">{error.message}</p>;if(!engine)return null;
 return <EmbedPDF engine={engine} plugins={plugins}><DocumentContent documentId="reader">{({isLoaded,isError})=>isError?<p role="alert">PDFを開けません</p>:isLoaded?<Viewport documentId="reader" style={{height:'100%',overflow:'auto'}}><Scroller documentId="reader" renderPage={({pageIndex,width,height})=><div style={{position:'relative',width,height,background:'white'}}><RenderLayer documentId="reader" pageIndex={pageIndex}/><SelectionLayer documentId="reader" pageIndex={pageIndex}/></div>}/></Viewport>:null}</DocumentContent></EmbedPDF>;
}
