// Rock Paper Scissors tiebreaker: two teams that buzz within TIE_MS can settle who answers.
export const TIE_MS=300;
export const CHOICES=Object.fromEntries(['rock','paper','scissors'].map(c=>[c,new URL(`./rps-${c}.png`,import.meta.url).href]));
const hand=c=>`<img src="${CHOICES[c]}" alt="${c}">`;
const BEATS={rock:'scissors',paper:'rock',scissors:'paper'};
// The two fastest teams, if the second was within TIE_MS of the first. Entries are {id,team,reaction}.
export function closeTie(entries){const sorted=[...(entries||[])].sort((a,b)=>a.reaction-b.reaction),first=sorted[0],second=sorted.find(e=>first&&e.team!==first.team);return second&&second.reaction-first.reaction<=TIE_MS?[first.id,second.id]:null;}
// 0 or 1 for whoever is nearer the Game Master's number, null when they are equally close.
export function closest(secret,a,b){const x=Math.abs(a-secret),y=Math.abs(b-secret);return x===y?null:x<y?0:1;}
// 0 or 1 for the winning throw, null for a tie.
export function beats(a,b){if(!BEATS[a]||!BEATS[b])throw Error('Choose rock, paper or scissors');return a===b?null:BEATS[a]===b?0:1;}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const backSrc=c=>new URL(`./rps-${c}-back.png`,import.meta.url).href;
// Both hands lie sideways, thumb on top: the left one shows its back, the right one its front.
// The open-hand drawings have the thumb on the other side from the rest, so paper is mirrored.
function sideHand(side,choice){const left=side==='left';
 return `<img src="${left?backSrc(choice):CHOICES[choice]}" alt="${choice}" style="transform:rotate(${left?90:-90}deg)${choice==='paper'?' scaleX(-1)':''}">`;}

// The player's card: photo or initial, name and team, edged in the team colour.
function card(rps,id){const c=rps.cards?.[id]||{},name=rps.names[id]||'',color=/^#[0-9a-f]{3,8}$/i.test(c.color)?c.color:'#a78bfa',photo=/^(data:image\/|https:\/\/)/.test(c.photo)?c.photo:'';
 const result=rps.done?(rps.winner===id?' won':' lost'):'';
 return `<div class="rps-card${result}" style="--team:${color}">${photo?`<img src="${esc(photo)}" alt="">`:`<i>${esc([...name][0]||'?')}</i>`}<div><b>${esc(name)}</b><small>${esc(c.team)}</small></div></div>`;}

let seenDone='',doneAt=0;
function put(node,html){if(node.dataset.sig!==html){node.dataset.sig=html;node.innerHTML=html;}}
// Full-screen overlay for the TV and phones. mine = player ids this phone holds (empty on the TV).
export function rpsOverlay({rps,now,mine=[],onPick}){let el=document.getElementById('rps');
 if(rps?.done&&seenDone!==rps.id){seenDone=rps.id;doneAt=Date.now();}
 const hold=rps?.done&&mine.includes(rps.winner)?1800:6000;
 if(!rps||(rps.done&&Date.now()-doneAt>hold)){el?.remove();return;}
 if(!el){Object.keys(CHOICES).forEach(c=>{new Image().src=CHOICES[c];new Image().src=backSrc(c);});el=document.createElement('div');el.id='rps';el.innerHTML='<div class="rps-bg" aria-hidden="true"></div><div class="rps-head"></div><div class="rps-stage"></div><div class="rps-foot"></div>';document.body.append(el);el.addEventListener('click',e=>{const b=e.target.closest('button[data-choice]');if(b){el.querySelectorAll('button[data-choice]').forEach(x=>x.disabled=true);el.querySelector('.rps-foot').dataset.sig='';onPick?.(b.dataset.player,b.dataset.choice);}});}
 const [bg,head,stage,foot]=el.children,name=id=>esc(rps.names[id]),ms=rps.shootAt-now,left=Math.ceil(ms/1000),me=rps.players.find(id=>mine.includes(id)&&!rps.picked.includes(id));
 const num=rps.kind==='number';
 // After a tie the throws stay up for a moment before the fists start again.
 const tie=!rps.done&&rps.last&&ms>3000,shown=rps.done?rps.reveal:tie?rps.last:null,picking=!rps.done&&left<=0&&!!me;
 const title=rps.done?`${name(rps.winner)} wins!`:num?(left>0?`Get ready… ${left}`:'Pick 1–10!'):rps.tied&&ms>3000?'Tie! Rock, paper, scissors!':tie?'Tie! Go again.':left>2?'Rock…':left>1?'Paper…':left>0?'Scissors…':'SHOOT!';
 // Background cards light on the beat: rock, paper, scissors, shoot. They fade back for a tie or the result.
 el.classList.toggle('number',num);
 const beat=num||shown?-1:left>2?0:left>1?1:left>0?2:3;
 el.classList.toggle('counting',beat>=0);
 put(bg,['Rock','Paper','Scissors','Shoot!'].map((w,i)=>`<span class="${i===beat?'lit':i<beat?'past':''}">${w}</span>`).join(''));
 put(head,`<h2>${title}</h2>`);
 stage.hidden=picking;
 // The stage is only rebuilt when the throws change, so the shake is never restarted mid-swing.
 put(stage,rps.players.map((id,i)=>{const side=i?'right':'left';return `<div class="rps-side ${side}">${num?`<div class="rps-num">${rps.done?esc(rps.reveal[id]):rps.picked.includes(id)?'✓':'?'}</div>`:`<div class="rps-arm ${shown?'still':'shake'}">${sideHand(side,shown?shown[id]:'rock')}</div>`}${card(rps,id)}</div>`;}).join(''));
 put(foot,rps.done?(num?`<p>The number was <b>${esc(rps.number)}</b></p>`:''):picking?`<p class="rps-pass">${mine[0]===me?'Pick yours':'📱 Pass the phone to '+name(me)}</p><div class="rps-picks${num?' numbers':''}">${num?Array.from({length:10},(_,i)=>i+1).map(n=>`<button type="button" data-choice="${n}" data-player="${me}">${n}</button>`).join(''):Object.keys(CHOICES).map(c=>`<button type="button" data-choice="${c}" data-player="${me}">${hand(c)}${c}</button>`).join('')}</div>`:`<p>${rps.tied&&ms>3000?`The number was ${esc(rps.tied.number)}. You were both just as close.`:left<=0?rps.players.map(id=>`<span>${name(id)} ${rps.picked.includes(id)?'✓ locked in':'is choosing…'}</span>`).join('<i>·</i>'):'Get ready'}</p>`);}
