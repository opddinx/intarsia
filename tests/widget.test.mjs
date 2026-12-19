import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WidgetHistory,isolatedHtml} from '../packages/widgets/revisions.mjs';
test('failed build preserves the active source and state',async()=>{const w=new WidgetHistory();await w.stage('document.body.textContent="original"');w.apply();w.state={depth:8};await assert.rejects(()=>w.stage('const ='));assert.match(w.active.source,/original/);assert.equal(w.state.depth,8)});
test('revert and reuse preserve independent histories and inputs',async()=>{const w=new WidgetHistory();await w.stage('let a=1');w.apply();await w.stage('let a=2');w.apply();w.revert(0);w.state={depth:4};const copy=w.clone();copy.state.depth=8;copy.revert(1);assert.equal(w.state.depth,4);assert.equal(w.current,0);assert.equal(copy.current,1)});
test('inline source cannot terminate its script element',()=>assert.ok(isolatedHtml('const s="</script>"').includes('<\\/script>')));
test('failed staging discards an earlier unapplied preview',async()=>{const w=new WidgetHistory();await w.stage('let a=1');await assert.rejects(()=>w.stage('const ='));assert.throws(()=>w.apply(),/NO_PREVIEW/)});
