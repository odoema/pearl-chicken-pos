// Local preview only. No ERP connection or credentials.
export function previewJournals(groups,mapping,seen){
 const result={ready:0,duplicate:0,rejected:0,issues:[]}
 for(const rows of groups){
  const id=rows[0]?.id,first=rows[0]
  const fail=reason=>{result.rejected++;result.issues.push((id||'Unknown')+' · '+reason)}
  if(!id||!mapping?.dimension?.trim()||rows.some(x=>x.id!==id||x.date!==first.date||!x.date||!mapping['gl'+x.a]?.trim())){fail('Missing or inconsistent mapping');continue}
  if(rows.some(x=>!Number.isSafeInteger(x.v))||!rows.some(x=>x.v>0)||rows.reduce((n,x)=>n+x.v,0)!==0){fail('Check journal balance');continue}
  const signature=JSON.stringify([mapping.dimension,first.date,rows.map(x=>[x.a,mapping['gl'+x.a],x.v]).sort()])
  if(!seen.has(id)){seen.set(id,signature);result.ready++}
  else if(seen.get(id)===signature)result.duplicate++
  else fail('Conflicting document ID')
 }
 return result
}