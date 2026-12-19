import {spawn} from 'node:child_process';
import {Readable,Writable} from 'node:stream';
import {client,ndJsonStream} from '@agentclientprotocol/sdk';
import {mkdir} from 'node:fs/promises';
await mkdir('.local/probe',{recursive:true});
const child=spawn(process.execPath,['node_modules/@agentclientprotocol/codex-acp/dist/index.js'],{env:{...process.env,INITIAL_AGENT_MODE:'read-only',NO_BROWSER:'1'},stdio:['pipe','pipe','pipe'],windowsHide:true});
child.stderr.resume();
const timer=setTimeout(()=>{console.log('BLOCKED: ACP timeout');child.kill();process.exitCode=1},45000);
let connection;
try{
 const app=client({name:'intarsia-probe',version:'0.1.0'}).onRequest('session/request_permission',()=>({outcome:{outcome:'cancelled'}}));
 connection=app.connect(ndJsonStream(Writable.toWeb(child.stdin),Readable.toWeb(child.stdout)));
 const init=await connection.agent.request('initialize',{protocolVersion:1,clientCapabilities:{},clientInfo:{name:'Intarsia',version:'0.1.0'}});
 console.log('PASS: ACP initialize',JSON.stringify({agentInfo:init.agentInfo,agentCapabilities:init.agentCapabilities}));
 const session=await connection.agent.request('session/new',{cwd:process.cwd()+'/.local/probe',mcpServers:[]});
 console.log('PASS: ACP session creation');
 const response=await connection.agent.request('session/prompt',{sessionId:session.sessionId,prompt:[{type:'text',text:'Reply only with OK. Do not use tools or read files.'}]});
 console.log('PASS: real agent prompt',response.stopReason);
}catch(e){console.log('BLOCKED:',e.message);process.exitCode=1}finally{clearTimeout(timer);connection?.close();child.kill();}
