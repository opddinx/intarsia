const {ipcRenderer}=require('electron');
addEventListener('mouseup',()=>{
 const selection=getSelection(); if(!selection?.rangeCount||selection.isCollapsed)return;
 const range=selection.getRangeAt(0); const exact=selection.toString(); if(exact.length>16000)return;
 const before=range.cloneRange();before.selectNodeContents(document.body);before.setEnd(range.startContainer,range.startOffset);
 const after=range.cloneRange();after.selectNodeContents(document.body);after.setStart(range.endContainer,range.endOffset);
 ipcRenderer.send('web:selection',{exact,prefix:before.toString().slice(-64),suffix:after.toString().slice(0,64),start:before.toString().length,end:before.toString().length+exact.length,headingPath:[]});
});
