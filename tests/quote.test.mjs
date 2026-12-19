import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveQuote} from '../packages/reader-web/quote.mjs';
test('insertion relocates the original quotation',()=>{
 assert.equal(resolveQuote('inserted before J after',{exact:'J',prefix:'before ',suffix:' after'},{start:7}).start,16);
});
test('duplicated context remains ambiguous even at the old offset',()=>{
 assert.equal(resolveQuote('before J after before J after',{exact:'J',prefix:'before ',suffix:' after'},{start:7}).status,'ambiguous');
});
test('removed quote remains missing',()=>{
 assert.equal(resolveQuote('before after',{exact:'J',prefix:'before ',suffix:' after'}).status,'missing');
});
test('UTF-16 offsets match DOM text offsets',()=>{
 assert.equal(resolveQuote('😀J',{exact:'J',prefix:'😀',suffix:''}).start,2);
});
