/* Le Grand Jeu des Mots — noyau : utilitaires, son, profil, animateur, plateau, manches */
(function(){
'use strict';
const G=window.G={};
G.AUTO=/[?&]auto/.test(location.search);
const TH=+((location.search.match(/think=(\d+)/)||[])[1]||0);
const SPEED=G.SPEED=G.AUTO?12:1;
G.errs=[];
addEventListener('error',e=>G.errs.push(String(e.message)+' @'+String(e.filename||'').split('/').pop()+':'+e.lineno));
addEventListener('unhandledrejection',e=>G.errs.push('rej:'+String(e.reason&&e.reason.stack||e.reason)));

/* ---------- utilitaires ---------- */
const $=G.$=(s,r=document)=>r.querySelector(s);
G.$$=(s,r=document)=>[...r.querySelectorAll(s)];
const rnd=G.rnd=(a,b)=>a+Math.random()*(b-a);
const ri=G.ri=(a,b)=>Math.floor(rnd(a,b+1));
const pick=G.pick=a=>a[ri(0,a.length-1)];
const clamp=G.clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
G.shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=ri(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
G.now=()=>performance.now()*SPEED;
G.sleep=ms=>new Promise(r=>setTimeout(r,ms/SPEED));
G.later=(fn,ms)=>setTimeout(fn,ms/SPEED);
G.esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=G.norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/æ/g,'ae').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const key=G.key=s=>norm(s).replace(/^(le|la|les|l|un|une|des|du|de la|au|aux) /,'').replace(/ /g,'');
const sing=x=>x.replace(/[sx]$/,'');
G.same=(u,a)=>{const x=key(u),y=key(a);if(!x)return false;return x===y||sing(x)===sing(y)};
G.matches=(u,list)=>list.some(a=>G.same(u,a));
G.fmt=(s,v)=>String(s).replace(/\{(\w+)\}/g,(_,k)=>v&&v[k]!=null?v[k]:'');
G.byId=id=>document.getElementById(id);

/* ---------- niveaux de mots (lettres) ---------- */
const lenLvl=n=>n<=5?1:n===6?2:n===7?3:n===8?4:5;
D.lettresList=[];
D.lettresGroups={};
(function(){
  const addG=(w)=>{const k=norm(w).replace(/ /g,'').split('').sort().join('');(D.lettresGroups[k]=D.lettresGroups[k]||new Set()).add(norm(w).replace(/ /g,''));return k};
  const dup=new Set();
  for(const th in D.lettres){for(const w of D.lettres[th].split(/\s+/)){if(!w)continue;const pure=norm(w.replace(/-/g,'')).replace(/ /g,'');if(pure.length<4||dup.has(pure))continue;dup.add(pure);D.lettresList.push([lenLvl(pure.length),w.replace(/-/g,''),th]);addG(w.replace(/-/g,''))}}
  for(const w of D.lettresExtra.split(/\s+/))if(w)addG(w);
})();
G.anagramOK=(letters)=>{const k=letters.split('').sort().join('');const g=D.lettresGroups[k];return !!(g&&g.has(letters))};

/* ---------- son ---------- */
const Snd=G.Snd={ctx:null,on:true,
  init(){if(!this.ctx){try{this.ctx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume()},
  tone(f,d,type='sine',v=.12,at=0,f2){if(!this.on||!this.ctx||G.AUTO)return;const c=this.ctx,t=c.currentTime+at,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+.02)},
  play(n){if(!this.on)return;const T=this.tone.bind(this);
    switch(n){
      case'tick':T(880,.06,'square',.05);break;
      case'clue':T(520,.12,'triangle',.1);T(780,.14,'triangle',.1,.08);break;
      case'ok':T(660,.12,'triangle',.14);T(880,.12,'triangle',.14,.1);T(1320,.22,'triangle',.14,.2);break;
      case'ko':T(220,.28,'sawtooth',.1,0,110);break;
      case'buzz':T(140,.35,'square',.1);break;
      case'pts':T(990,.08,'square',.06);T(1480,.14,'square',.06,.07);break;
      case'whoosh':T(200,.5,'sawtooth',.05,0,1200);break;
      case'blip':T(rnd(300,420),.05,'square',.025);break;
      case'fanfare':[523,659,784,1046,784,1046,1318].forEach((f,i)=>T(f,.28,'triangle',.15,i*.13));break;
      case'sad':[392,370,330,262].forEach((f,i)=>T(f,.4,'sine',.14,i*.22));break;
      case'final':[196,196,247,196,294].forEach((f,i)=>T(f,.2,'sawtooth',.07,i*.16));break}}
};

/* ---------- profil ---------- */
const PKEY='ggdm_profil_v1';
const defProf=()=>({pseudo:'',avatar:'🦊',level:2,xp:0,played:0,wins:0,streak:0,words:0,sound:true,
  rec:{bestScore:0,bestAvg:null,bestStreak:0,bestAcc:0,bestWords:0},badges:{},seen:{}});
G.loadProf=()=>{try{const p=JSON.parse(localStorage.getItem(PKEY)||'null');if(p)return Object.assign(defProf(),p,{rec:Object.assign(defProf().rec,p.rec||{})})}catch(e){}return defProf()};
G.saveProf=()=>{try{localStorage.setItem(PKEY,JSON.stringify(G.prof))}catch(e){}};
G.prof=G.loadProf();
G.RANKS=[[0,'Novice','🌱'],[120,'Apprenti','📘'],[350,'Candidat','🎤'],[800,'Habitué du plateau','📺'],[1600,'Champion','🏅'],[3200,'Maître des mots','👑'],[6000,"Légende de l'émission",'🌟']];
G.rankOf=xp=>{let r=0;G.RANKS.forEach((x,i)=>{if(xp>=x[0])r=i});const cur=G.RANKS[r],nx=G.RANKS[r+1];return{i:r,name:cur[1],ic:cur[2],from:cur[0],to:nx?nx[0]:null,pct:nx?clamp((xp-cur[0])/(nx[0]-cur[0]),0,1):1}};
G.BADGES=[
 {id:'first',ic:'🎬',n:'Première émission',d:'Terminer une émission'},
 {id:'win',ic:'🏆',n:'Vainqueur',d:'Gagner une émission'},
 {id:'eclair',ic:'⚡',n:'Éclair',d:'Trouver une réponse en moins de 2,5 secondes'},
 {id:'perfect',ic:'💎',n:'Sans-faute',d:'Remporter tous les points d\'une manche'},
 {id:'streak3',ic:'🔥',n:'Série de 3',d:'Gagner 3 émissions de suite'},
 {id:'expert',ic:'🧠',n:'Cerveau d\'expert',d:'Gagner au niveau Expert'},
 {id:'mots60',ic:'⌨️',n:'Mitraillette',d:'Trouver 60 mots en Rapidité (cumul)'},
 {id:'finish',ic:'😅',n:'Au finish',d:'Gagner avec 3 points ou moins d\'écart'},
 {id:'marathon',ic:'🎖️',n:'Habitué',d:'Jouer 10 émissions'}];

/* ---------- animateur ---------- */
const H=G.H={
 welcome:["Bienvenue sur le plateau ! Choisissez votre pseudo et votre avatar, l'émission vous attend.","Mesdames et messieurs, le plateau est prêt, les projecteurs sont allumés !","Les mots n'ont qu'à bien se tenir ! Qui veut tenter sa chance ?"],
 showStart:["Bonsoir et bienvenue dans « Le Grand Jeu des Mots » ! Ce soir, {n} et {p} défient {o1} et {o2}.","Les lumières s'allument, le public s'impatiente : c'est parti pour une nouvelle émission !","Ce soir, six manches pour départager deux équipes. {n}, êtes-vous prêt·e ?"],
 mancheIntro:["Place à la manche {i} : {ep} !","Manche numéro {i}, et c'est « {ep} » !","On enchaîne avec la manche {i} : {ep}. Attention, ça va vite !","Voici la manche {i} ! Au programme : {ep}."],
 rulesGo:["Les règles sont claires ? Alors on y va !","À vos pupitres, candidats !","Concentration maximale… et c'est parti !","Top chrono dans un instant !"],
 goodP:["Bravo {n} !","Excellent, {n} !","Quelle rapidité, {n} !","Imparable, {n} !","Du grand art, {n} !","Les points pour vous, {n} !"],
 goodMate:["{m} trouve pour votre équipe, bravo !","Quel partenaire, {m} !","{m} vous sauve la mise !","Bien joué {m}, les points sont pour vous !"],
 goodOpp:["{m} prend les points pour l'équipe adverse.","Bien vu, {m} ! Les adversaires marquent.","{m} a été plus rapide cette fois.","Oh, {m} vous double sur la ligne !"],
 nobody:["Personne ne trouve… la réponse était « {ans} ».","Dommage ! Il fallait trouver « {ans} ».","Le temps est écoulé ! C'était « {ans} »."],
 wrongP:["Oh, pas tout à fait…","Ce n'est pas ça, retentez !","Raté, mais gardez confiance !","Aïe, non."],
 recapLead:["Après {k} manche(s), vous menez {a} à {b} !","Excellent ! {a} points contre {b}, vous êtes en tête.","Vous prenez l'avantage : {a} à {b} !"],
 recapBehind:["Les adversaires mènent {b} à {a}. À vous de réagir !","Pas de panique : {a} contre {b}, tout reste possible.","Ça se resserre ! {b} à {a} pour l'équipe adverse."],
 recapTie:["Égalité parfaite : {a} partout !","On ne peut pas les départager : {a} à {b} !"],
 finalIntro:["Mesdames et messieurs, voici LA manche décisive ! Les points sont doublés, le dernier compte triple !","C'est l'heure de la finale : huit questions éclair, points doublés. Tout peut basculer !"],
 finalLast:["DERNIÈRE QUESTION : elle compte TRIPLE !","Tout se joue maintenant : points triples !"],
 sudden:["Égalité ! Place à la mort subite : le premier qui trouve gagne !","Impossible de vous départager… une dernière question décisive !"],
 win:["C'est gagné ! Bravo à l'équipe {t} !","Victoire de l'équipe {t} ! Quelle émission !","Félicitations à {t}, vainqueurs de ce soir !"],
 lose:["Pas cette fois… mais quelle belle bataille ! Bravo aux adversaires.","L'équipe adverse l'emporte ce soir. Revenez prendre votre revanche !"],
 hurry:["Plus que quelques secondes !","Le temps file !","Dépêchez-vous !"]
};
const lastSay={};
G.phrase=(k,v)=>{const a=H[k];let t,tries=0;do{t=pick(a)}while(t===lastSay[k]&&a.length>1&&tries++<6);lastSay[k]=t;return G.fmt(t,v)};
let sayTok=0;
G.say=(text,hold)=>{const el=$('#sayTxt');if(!el)return Promise.resolve();el.textContent=text;const tok=++sayTok;const h=$('#host');h.classList.add('talking');const dur=clamp(text.length*45,600,3600);G.later(()=>{if(tok===sayTok)h.classList.remove('talking')},dur);Snd.play('blip');
  return hold?G.sleep(clamp(900+text.length*32,1400,5200)):Promise.resolve()};
G.sayK=(k,v,hold)=>G.say(G.phrase(k,v),hold);

/* ---------- plateau : équipes, pupitres, scores, chrono ---------- */
G.T=[{name:'Les Étincelles',score:0,members:[]},{name:'Les Cyclones',score:0,members:[]}];
G.NAMES=[['Léa','🦉'],['Noé','🐯'],['Inès','🦋'],['Théo','🐳'],['Manon','🦄'],['Hugo','🦁'],['Camille','🐙'],['Jules','🐺'],['Sarah','🦚'],['Ilan','🐲'],['Maëlle','🐱'],['Lucas','🦖'],['Zoé','🐧'],['Enzo','🦅']];
G.allBots=()=>G.T.flatMap(t=>t.members).filter(m=>!m.isP);
G.allMembers=()=>G.T.flatMap(t=>t.members);
G.buildTeams=()=>{
  const lv=G.prof.level,p=G.prof;
  const names=G.shuffle(G.NAMES);
  const mk=(i,t,skill,tag)=>({id:'m'+i,team:t,name:names[i][0],av:names[i][1],skill:clamp(skill,.2,.9),speed:rnd(.8,1.25),tag,pts:0,isP:false});
  const base=.5+.03*(lv-1);
  const me={id:'me',team:0,name:p.pseudo||'Candidat',av:p.avatar,skill:1,speed:1,tag:'Vous',pts:0,isP:true};
  const tn=G.shuffle([['Les Étincelles','Les Plumes d\'or','Les Vocables']])[0], tb=G.shuffle(['Les Cyclones','Les Lexicos','Les Éclairs']);
  G.T=[{name:pick(tn),score:0,members:[me,mk(0,0,rnd(.48,.68),'Partenaire')]},
       {name:tb[0],score:0,members:[mk(1,1,base+rnd(.06,.16),'Challenger'),mk(2,1,base-rnd(.04,.14),'Outsider')]}];
  G.P=me;
};
G.renderDesks=()=>{
  ['A','B'].forEach((L,i)=>{
    $('#side'+L).innerHTML=G.T[i].members.map(m=>`<div class="desk ${i?'b':'a'} ${m.isP?'me':''}" id="dk-${m.id}"><div class="bubble"></div><div class="av">${m.av}</div><div class="pup"><div class="nm">${G.esc(m.name)}</div><div class="lv">${m.tag}</div><div class="pt" id="pt-${m.id}">${m.pts}</div></div></div>`).join('');
    $('#tn'+L).textContent=G.T[i].name;$('#sc'+L).textContent=G.T[i].score});
};
G.award=(m,pts)=>{if(!pts)return;const t=G.T[m.team];t.score+=pts;m.pts+=pts;if(G.M)G.M.pts[m.team]+=pts;
  const L=m.team?'B':'A';const s=$('#sc'+L);s.textContent=t.score;s.classList.remove('pop');void s.offsetWidth;s.classList.add('pop');
  const pe=$('#pt-'+m.id);if(pe)pe.textContent=m.pts;
  const d=$('#dk-'+m.id);if(d){const f=document.createElement('div');f.className='float';f.textContent='+'+pts;d.appendChild(f);G.later(()=>f.remove(),1500)}
  Snd.play('pts')};
G.buzz=m=>{const d=$('#dk-'+m.id);if(!d)return;d.classList.remove('buzz');void d.offsetWidth;d.classList.add('buzz')};
G.bubble=(m,txt,ms=1700)=>{const d=$('#dk-'+m.id);if(!d)return;const b=$('.bubble',d);b.textContent=txt;b.classList.add('show');clearTimeout(b._t);b._t=G.later(()=>b.classList.remove('show'),ms)};
const C=2*Math.PI*19;
G.setTimer=(left,total)=>{const fg=$('#timerFg'),n=$('#timerN'),tm=$('#timer');if(left==null){n.textContent='--';fg.style.strokeDashoffset=0;tm.classList.remove('low');return}
  left=Math.max(0,left);n.textContent=Math.ceil(left);fg.style.strokeDashoffset=(C*(1-left/total)).toFixed(1);const low=left<=5&&total>8;tm.classList.toggle('low',low);
  const sec=Math.ceil(left);if(low&&sec!==G._lastSec&&left>0){Snd.play('tick')}G._lastSec=sec};
G.curtain=async(num,ico,title,sub,hold=1500)=>{$('#cNum').textContent=num;$('#cIco').textContent=ico;$('#cTit').textContent=title;$('#cSub').textContent=sub||'';const c=$('#curtain');c.classList.add('on');Snd.play('whoosh');await G.sleep(900+hold);c.classList.remove('on');await G.sleep(650)};
G.confetti=(ms=4500)=>{if(G.AUTO)return;const cv=$('#confetti'),x=cv.getContext('2d');cv.width=innerWidth;cv.height=innerHeight;const cols=['#ff3e9a','#ffc83d','#26d0ff','#3ddc84','#b27bff','#fff'];
  const ps=Array.from({length:170},()=>({x:rnd(0,cv.width),y:rnd(-cv.height,0),w:rnd(6,12),h:rnd(8,16),c:pick(cols),vy:rnd(2,6),vx:rnd(-1.5,1.5),r:rnd(0,6),vr:rnd(-.2,.2)}));const t0=performance.now();
  (function f(){const t=performance.now()-t0;x.clearRect(0,0,cv.width,cv.height);ps.forEach(p=>{p.y+=p.vy;p.x+=p.vx+Math.sin(p.y/30);p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()});if(t<ms)requestAnimationFrame(f);else x.clearRect(0,0,cv.width,cv.height)})()};

/* ---------- tirage des questions (sans répétition) ---------- */
G.draw=(pool,lvl,n,filter)=>{
  const arr=D[pool];const seen=new Set(G.prof.seen[pool]||[]);
  const all=arr.map((it,i)=>({it,i})).filter(x=>!filter||filter(x.it));
  const sc=x=>Math.abs(x.it[0]-lvl)*10+(seen.has(x.i)?100:0)+Math.random()*6;
  const picked=all.map(x=>({x,s:sc(x)})).sort((a,b)=>a.s-b.s).slice(0,n).map(o=>o.x);
  let list=[...seen];if(list.length>arr.length*.75)list=[];picked.forEach(x=>list.push(x.i));G.prof.seen[pool]=list;G.saveProf();
  return picked.map(x=>x.it)};

/* ---------- joueurs virtuels ---------- */
G.plan=(qlvl,dur,o={})=>{
  const out=[];
  for(const m of G.allBots()){
    const eff=clamp(m.skill-.075*(qlvl-1)+(o.bonus||0)+(m.team===1?.02*(G.prof.level-1):0),.07,.93);
    const ok=Math.random()<eff;const t=Math.max(2.2,dur*rnd(.2,.85)/m.speed);
    if(t<dur-.4)out.push({m,t,ok,silent:!ok&&Math.random()<.55});
  }
  return out};

/* ---------- manche / question ---------- */
G.M=null;
G.S=null;
G.newStats=()=>({correct:0,attempts:0,times:[],fast:0,words:0,perfect:false,ep:{}});
G.statEp=id=>G.S.ep[id]||(G.S.ep[id]={ok:0,tot:0,pts:0,t:[],words:0});

let CUR=null;G.cur=()=>CUR;
/* round(duree, {bots, tick, onBot, setup, locked}) -> promesse du résultat {who, t, timeout, ...} */
G.round=(duration,o={})=>new Promise(resolve=>{
  const r={t0:G.now(),over:false,dur:duration,auto:null};
  r.t=()=>(G.now()-r.t0)/1000;
  r.end=(res={})=>{if(r.over)return;r.over=true;clearInterval(r.iv);CUR=null;G.setTimer(null);if(r.cleanup)r.cleanup();resolve(Object.assign({timeout:false},res,{t:r.t()}))};
  CUR=r;
  const bots=(o.bots||[]).map(b=>Object.assign({fired:false},b));
  r.iv=setInterval(()=>{
    if(r.over)return;const t=r.t();G.setTimer(duration-t,duration);
    if(o.tick)o.tick(t,r);if(r.over)return;
    for(const b of bots){if(!b.fired&&t>=b.t){b.fired=true;botFire(b,r,o);if(r.over)return}}
    if(o.locked&&o.locked()&&bots.every(b=>b.fired))return r.end({timeout:true,lockedOut:true});
    if(t>=duration)r.end({timeout:true});
  },80);
  G.setTimer(duration,duration);
  if(o.setup)o.setup(r);
  if(G.AUTO&&r.auto)G.later(()=>{if(!r.over&&r.auto)r.auto()},TH?rnd(TH*600,TH*1500):rnd(2200,6500));
});
function botFire(b,r,o){
  if(o.onBot){const stop=o.onBot(b,r);if(stop)return}
  if(b.ok){G.buzz(b.m);r.end({who:b.m})}
  else if(!b.silent){G.buzz(b.m);G.bubble(b.m,pick(['Hmm… non !','Je dis… ah non !','Zut, raté !','Je sèche…']));Snd.play('ko')}
}
G.pause=async(ms)=>{const vd=$('#vd');let skip=false;const f=()=>{skip=true};if(vd)vd.addEventListener('click',f);const t0=performance.now();while(!skip&&(performance.now()-t0)*SPEED<ms)await new Promise(r=>setTimeout(r,60));if(vd)vd.removeEventListener('click',f)};

/* règlement d'une question : attribue les points, met à jour les stats, affiche le verdict */
G.settle=async(res,o)=>{
  const P=G.P,id=o.ep,mult=o.mult||1;const E=G.statEp(id);
  G.S.attempts++;E.tot++;if(G.M)G.M.q++;
  const w=res.who;let cls='neutral',head,pts=(o.pts||0)*mult;
  if(w){
    G.award(w,pts);
    if(w===P){G.S.correct++;E.ok++;E.pts+=pts;E.t.push(res.t);G.S.times.push(res.t);if(res.t<2.5)G.S.fast++;if(G.M)G.M.pOk++;cls='ok';head=`✔ Bien joué ${G.esc(P.name)} ! +${pts} pts`;Snd.play('ok');G.sayK('goodP',{n:P.name})}
    else if(w.team===0){cls='ok';head=`✔ ${G.esc(w.name)} trouve pour votre équipe ! +${pts} pts`;Snd.play('ok');G.sayK('goodMate',{m:w.name})}
    else{cls='ko';head=`✖ ${G.esc(w.name)} marque pour l'équipe adverse (+${pts})`;Snd.play('ko');G.sayK('goodOpp',{m:w.name})}
  }else{head='⌛ Personne n\'a trouvé';Snd.play('buzz');G.sayK('nobody',{ans:o.ans})}
  const vd=$('#vd');if(vd)vd.innerHTML=`<div class="verdict ${cls}">${head}<small>${o.show||''}</small></div>`;
  await G.pause(o.hold||2600);
};
})();
