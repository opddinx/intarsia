// Offsets use UTF-16 code units, like DOM Range text offsets.
export function resolveQuote(text, quote, position) {
  if (!quote.exact) return {status:'missing',candidates:[]};
  const candidates=[];
  for(let start=text.indexOf(quote.exact);start!==-1;start=text.indexOf(quote.exact,start+1)){
    const end=start+quote.exact.length;
    if((!quote.prefix||text.slice(Math.max(0,start-quote.prefix.length),start)===quote.prefix)&&(!quote.suffix||text.slice(end,end+quote.suffix.length)===quote.suffix))candidates.push({start,end});
  }
  // A matching offset never disambiguates changed or duplicated content.
  if(candidates.length!==1)return {status:candidates.length?'ambiguous':'missing',candidates};
  return {status:'resolved',...candidates[0],unchanged:position?.start===candidates[0].start};
}
