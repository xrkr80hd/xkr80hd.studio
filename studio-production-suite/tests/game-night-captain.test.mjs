import assert from 'node:assert/strict';
import {actingId} from '../public/game-night-assets/engine.js';
globalThis.window={};
const {sendSafely}=await import('../public/game-night-assets/store.js');
const players=[{id:'trav',teamId:'blue'},{id:'mia',teamId:'blue'},{id:'jo',teamId:'blue'},{id:'sam',teamId:'gold'}];
const mates=['mia','jo'],v=extra=>({teamMode:true,players,answerers:{blue:{id:'trav'},gold:{id:'sam'}},...extra});
assert.equal(actingId(v(),'trav',mates),'trav','captain turn');
assert.equal(actingId(v({answerers:{blue:{id:'mia'}}}),'trav',mates),'mia','phoneless teammate turn');
assert.equal(actingId(v({answerers:{blue:{id:'mia'}}}),'trav',[]),'trav','a teammate with their own phone is not taken over');
assert.equal(actingId(v({winnerPlayer:'jo'}),'trav',mates),'jo','whoever holds the answer wins over rotation');
assert.equal(actingId(v({winnerPlayer:'sam',answerers:{blue:{id:'mia'}}}),'trav',mates),'mia','other team answering');
assert.equal(actingId(v({answerers:{gold:{id:'mia'}}}),'sam',mates),'sam','never crosses teams');
assert.equal(actingId(v({teamMode:false}),'trav',mates),'trav');

// Slow or dropped networks: retry only when no answer came back.
const net=()=>Object.assign(new TypeError('Failed to fetch'));
let n=0;assert.equal(await sendSafely(async()=>{if(++n<3)throw net();return 'ok';},0),'ok');assert.equal(n,3);
n=0;await assert.rejects(sendSafely(async()=>{n++;throw Error('Buzzers are locked');},0),/locked/);assert.equal(n,1,'a server refusal is final');
n=0;assert.equal(await sendSafely(async()=>{if(++n===1)throw Object.assign(Error('t'),{name:'TimeoutError'});throw Error('You already buzzed');},0),null,'first try landed');
n=0;await assert.rejects(sendSafely(async()=>{n++;throw net();},0));assert.equal(n,3,'gives up');
console.log('Captain checks passed.');
