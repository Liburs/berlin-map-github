// Directed round-trip costs. Index 0 is the fixed start and end.
function bestCircuit(cost){
 const n=cost.length-1;
 const original=Array.from({length:n},(_,i)=>i+1);
 function total(order){
  let sum=0,last=0;
  for(const next of order){sum+=cost[last][next];last=next}
  return sum+cost[last][0]
 }
 let best=original,score=total(best);
 function keep(order){
  const value=total(order);
  if(value+1e-6<score){best=order.slice();score=value}
 }
 if(n<=15){
  // Held–Karp: one minimum for every visited set and last stop.
  const size=1<<n,dp=new Float64Array(size*n).fill(Infinity),prev=new Int8Array(size*n).fill(-1);
  for(let j=0;j<n;j++)dp[(1<<j)*n+j]=cost[0][j+1];
  for(let mask=1;mask<size;mask++){
   for(let j=0;j<n;j++){
    if(!(mask&(1<<j)))continue;
    const value=dp[mask*n+j];
    if(!Number.isFinite(value))continue;
    for(let k=0;k<n;k++){
     if(mask&(1<<k))continue;
     const ix=(mask|(1<<k))*n+k,v=value+cost[j+1][k+1];
     if(v<dp[ix]){dp[ix]=v;prev[ix]=j}
    }
   }
  }
  for(let j=0;j<n;j++){
   let mask=size-1,last=j;
   if(!Number.isFinite(dp[mask*n+last]+cost[last+1][0]))continue;
   const order=[];
   while(mask){order.push(last+1);const prior=prev[mask*n+last];mask^=1<<last;last=prior}
   keep(order.reverse())
  }
 }else{
  // Start from multiple first stops and improve by reversing subsequences.
  for(const first of original.slice(0,24)){
   const remaining=new Set(original),order=[first];remaining.delete(first);
   while(remaining.size){
    let next,dist=Infinity;
    for(const j of remaining){const v=cost[order.at(-1)][j];if(v<dist){next=j;dist=v}}
    if(next===undefined)break;
    remaining.delete(next);order.push(next);
   }
   if(order.length===n)keep(order)
  }
  for(let round=0;round<10;round++){
   const before=score;
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    keep([...best.slice(0,i),...best.slice(i,j+1).reverse(),...best.slice(j+1)])
   }
   if(before===score)break;
  }
 }
 return {order:best,score,original:total(original),exact:n<=15};
}
