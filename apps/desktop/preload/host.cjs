const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('host',{
 openPdf:()=>ipcRenderer.invoke('pdf:open'),openWeb:url=>ipcRenderer.invoke('web:open',url),bounds:b=>ipcRenderer.send('web:bounds',b),navigate:action=>ipcRenderer.invoke('web:navigate',action),
 onSelection:callback=>{const handler=(_e,s)=>callback(s);ipcRenderer.on('selection',handler);return()=>ipcRenderer.removeListener('selection',handler);}
});
