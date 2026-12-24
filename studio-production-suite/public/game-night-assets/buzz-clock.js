// Keeps a phone's clock lined up with the server, so every buzzer opens at the same moment.
// The quickest round trip gives the best estimate; slow or lopsided replies are ignored.
export function createClock(keep=40){
 const samples=[];
 return {offset:0,sync(sentAt,serverTime,receivedAt=Date.now()){
  if(!Number.isFinite(serverTime))return;
  samples.push({trip:receivedAt-sentAt,offset:serverTime-(sentAt+receivedAt)/2});
  if(samples.length>keep)samples.shift();
  this.offset=samples.reduce((best,s)=>s.trip<best.trip?s:best).offset;
 }};
}
// Reaction is measured from the shared opening moment. The server treats anything under 100 ms as
// unbelievable and swaps in the slower arrival time, so a very fast tap is reported as 100.
export const buzzReaction=(opensAt,now)=>opensAt?Math.max(100,Math.round(now-opensAt)):null;
