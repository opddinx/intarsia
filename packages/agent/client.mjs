import {spawn} from 'node:child_process';
import {Readable,Writable} from 'node:stream';
import {client,ndJsonStream} from '@agentclientprotocol/sdk';
import {mkdir} from 'node:fs/promises';
export async function connectAgent(cwd,onText=()=>{}){
 await mkdir(cwd,{recursive:true});
 const child=spawn(process.execPath,['node_modules/@agentclientprotocol/codex-acp/dist/index.js'],{env:{...process.env,INITIAL_AGENT_MODE:'read-only',NO_BROWSER:'1'},stdio:['pipe','pipe','pipe'],windowsHide:true});
 child.stderr.resume();let output='';
 const api=client({name:'intarsia',version:'0.1.0'})
 .onRequest('session/request_permission',()=>({outcome:{outcome:'cancelled'}}))
 .onNotification('session/update',({params})=>{const u=params.update;if(u.sessionUpdate==='agent_message_chunk'&&u.content.type==='text'){output+=u.content.text;onText(u.content.text)}});
 const connection=api.connect(ndJsonStream(Writable.toWeb(child.stdin),Readable.toWeb(child.stdout)));
 const timeout=setTimeout(()=>{connection.close();child.kill()},180000);
 try{
  const capabilities=await connection.agent.request('initialize',{protocolVersion:1,clientCapabilities:{},clientInfo:{name:'Intarsia',version:'0.1.0'}});
  const session=await connection.agent.request('session/new',{cwd,mcpServers:[]});
  return {capabilities,async prompt(text){output='';await connection.agent.request('session/prompt',{sessionId:session.sessionId,prompt:[{type:'text',text}]});return output},cancel:()=>connection.agent.notify('session/cancel',{sessionId:session.sessionId}),close(){clearTimeout(timeout);connection.close();child.kill()}};
 }catch(e){clearTimeout(timeout);connection.close();child.kill();throw e}
}
