import {connectAgent} from '../packages/agent/client.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {transform} from 'esbuild';
await mkdir('.local/widget-probe',{recursive:true});
const agent=await connectAgent(resolve('.local/widget-probe'));
try{
 let previous='';
 for(const [index,request] of [
 'Create an interactive browser GUI showing perspective projection x=f*X/z, y=f*Y/z, with depth and focal length sliders, a point cloud and a projected ellipse. At z=4, f=800, sigmaX=.2, sigmaY=.1, display standard deviations 40 and 20 pixels. At z=8 display 20 and 10. Use SVG and browser DOM only.',
 'Modify the previous GUI to display RMS difference between direct projection and first order approximation over the same fixed points with positive depth. Add a constant-depth checkbox so that RMS is zero for constant depth.',
 'Modify the GUI again: add a button to reflect all points across the X axis and display the count of points above the optical axis.'
 ].entries()){
 const result=await agent.prompt('Do not use tools, files, shell, or network. Return ONLY JavaScript source with no fences, using document.body to render the whole interactive GUI. No imports. '+request+'\nPrevious source:\n'+previous);
 const source=result.replace(/^```(?:javascript|js)?\s*/,'').replace(/\s*```$/,'');
 await transform(source,{loader:'js'});await writeFile(`.local/widget-probe/revision-${index+1}.js`,source);previous=source;
 console.log(`PASS: real ACP generated syntactically valid revision ${index+1} (${source.length} chars)`);
 }
}finally{agent.close()}
