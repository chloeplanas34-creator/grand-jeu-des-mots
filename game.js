/* Le Grand Jeu des Mots — déroulement de l'émission, accueil et résultats */
(function(){
'use strict';
const {$,$$,esc,shuffle,pick,clamp,Snd,EP}=G;
const panel=()=>$('#panel');
const LV=['Débutant','Facile','Intermédiaire','Difficile','Expert'];
const AVATARS=['🦊','🐼','🦁','🐙','🦄','🐸','🐵','🐯','🦉','🐧','🐲','🦋'];
const FINAL={icon:'🔥',n:'Le Grand Final',blurb:'Huit questions éclair, tous les genres d\'épreuves mélangés.',rules:['Huit questions éclair, toutes les épreuves mélangées, avec très peu de temps.','Tous les points sont DOUBLÉS.','La dernière question compte TRIPLE : tout peut encore basculer !','En cas d\'égalité, une question de mort subite départage les équipes.']};
let EPS=[];

const lvlFor=i=>clamp(Math.round(G.prof.level+(i-2.5)*.45),1,5);
const waitClick=(id)=>new Promise(res=>{const b=$('#'+id);let done=false;const go=()=>{if(done)return;done=true;document.removeEventListener('keydown',kd);Snd.init();res()};const kd=e=>{if(e.key==='Enter'&&document.activeElement&&document.activeElement.tagName!=='INPUT')go()};b.onclick=go;document.addEventListener('keydown',kd);if(G.AUTO)G.later(go,600)});

function pickEpisode(){
  const pool=shuffle(G.EPORDER),out=[];let last=null;
  while(out.length<5){let i=pool.findIndex(id=>EP[id].group!==last);if(i<0)i=0;const id=pool.splice(i,1)[0];out.push(id);last=EP[id].group}
  return out}

/* ---------- accueil ---------- */
function setScores(){$('#scA').textContent=G.T[0].score;$('#scB').textContent=G.T[1].score}
function showHome(){
  $('#stage').classList.remove('final');$('#mancheLbl').textContent='Plateau';G.setTimer(null);
  if(!G.P||G.T[0].score||G.T[1].score||G.S){G.buildTeams();}
  G.P.name=G.prof.pseudo||'Candidat';G.P.av=G.prof.avatar;G.renderDesks();setScores();G.S=null;G.M=null;
  const p=G.prof,rk=G.rankOf(p.xp);
  panel().innerHTML=`
  <div class="grid2">
   <div class="card">
    <h2>🎤 Votre candidature</h2>
    <label class="f" for="pseudo">Votre pseudo</label>
    <input type="text" id="pseudo" maxlength="14" placeholder="Candidat" value="${esc(p.pseudo)}" autocomplete="off">
    <label class="f">Votre avatar</label>
    <div class="avs" id="avs">${AVATARS.map(a=>`<button data-a="${a}" class="${a===p.avatar?'sel':''}">${a}</button>`).join('')}</div>
    <label class="f">Niveau de l'émission</label>
    <div class="lvls" id="lvls">${LV.map((l,i)=>`<button data-l="${i+1}" class="${p.level===i+1?'sel':''}">${l}</button>`).join('')}</div>
    <p class="muted" style="font-size:13px">Vous jouez avec un partenaire virtuel contre une équipe adverse. Plus le niveau est élevé, plus les mots sont rares et les adversaires affûtés.</p>
    <div style="text-align:center;margin-top:10px"><button class="btn big" id="start">▶ Commencer l'émission</button></div>
   </div>
   <div class="card">
    <h2>🏅 Votre carnet</h2>
    <div class="rank"><div class="ri">${rk.ic}</div><div style="flex:1"><b>${rk.name}</b><div class="bar"><i style="width:${Math.round(rk.pct*100)}%"></i></div><span class="muted" style="font-size:12px">${p.xp} XP${rk.to?' · prochain grade à '+rk.to+' XP':' · grade maximum !'}</span></div></div>
    <div class="recs">
     <div class="rec"><b>${p.played}</b><span>émissions</span></div>
     <div class="rec"><b>${p.wins}</b><span>victoires</span></div>
     <div class="rec"><b>${p.rec.bestScore||'–'}</b><span>meilleur score</span></div>
     <div class="rec"><b>${p.rec.bestAvg!=null?p.rec.bestAvg.toFixed(1)+' s':'–'}</b><span>meilleur temps moyen</span></div>
     <div class="rec"><b>${p.rec.bestStreak}</b><span>série de victoires</span></div>
     <div class="rec"><b>${p.rec.bestWords||'–'}</b><span>mots en Rapidité</span></div>
    </div>
    <div class="badges">${G.BADGES.map(b=>`<span class="badge ${p.badges[b.id]?'on':'off'}" title="${esc(b.d)}">${b.ic} ${b.n}</span>`).join('')}</div>
   </div>
  </div>
  <div class="card">
   <h2>📺 Au programme</h2>
   <p class="muted" style="margin-top:0">Chaque émission compte <b>6 manches</b> : 5 épreuves tirées au sort parmi les 10 ci-dessous, puis <b>le Grand Final</b> aux points doublés. Les épreuves alternent rapidité, vocabulaire, associations et lettres.</p>
   <div class="eps">${G.EPORDER.map(id=>{const e=EP[id];return `<div class="ep"><div class="ic">${e.icon}</div><b>${e.n}</b><span>${e.blurb}</span></div>`}).join('')}
   <div class="ep" style="border-color:var(--gold)"><div class="ic">🔥</div><b>Le Grand Final</b><span>8 questions éclair, points doublés, dernière question triple.</span></div></div>
  </div>`;
  const ps=$('#pseudo');ps.oninput=()=>{p.pseudo=ps.value.trim().slice(0,14);G.P.name=p.pseudo||'Candidat';G.saveProf();const n=$('#dk-me .nm');if(n)n.textContent=G.P.name};
  $('#avs').onclick=e=>{const b=e.target.closest('button');if(!b)return;p.avatar=b.dataset.a;G.P.av=p.avatar;G.saveProf();$$('#avs button').forEach(x=>x.classList.toggle('sel',x===b));const a=$('#dk-me .av');if(a)a.textContent=p.avatar;Snd.init();Snd.play('blip')};
  $('#lvls').onclick=e=>{const b=e.target.closest('button');if(!b)return;p.level=+b.dataset.l;G.saveProf();$$('#lvls button').forEach(x=>x.classList.toggle('sel',x===b))};
  $('#start').onclick=()=>{Snd.init();p.pseudo=ps.value.trim().slice(0,14);G.saveProf();startShow()};
  G.say(G.phrase('welcome'));
}

/* ---------- l'émission ---------- */
async function startShow(){
  G.buildTeams();G.S=G.newStats();G.renderDesks();setScores();
  EPS=pickEpisode();
  await G.curtain('Ce soir sur le plateau','📺','Le Grand Jeu des Mots','Niveau '+LV[G.prof.level-1],1200);
  const [t0,t1]=G.T,P=G.P,mate=t0.members[1];
  panel().innerHTML=`<div class="card"><h2>🎬 Les équipes</h2><div class="vs">
   <div class="vsb a"><div class="muted">Votre équipe</div><b style="font-size:24px">${esc(t0.name)}</b>${t0.members.map(m=>`<div>${m.av} ${esc(m.name)} <span class="muted">· ${m.isP?'vous':'niveau '+levelWord(m.skill)}</span></div>`).join('')}</div>
   <div class="vsb b"><div class="muted">Équipe adverse</div><b style="font-size:24px">${esc(t1.name)}</b>${t1.members.map(m=>`<div>${m.av} ${esc(m.name)} <span class="muted">· niveau ${levelWord(m.skill)}</span></div>`).join('')}</div></div>
   <p class="muted">6 manches au programme. À la fin, l'équipe qui a le plus de points gagne l'émission.</p>
   <div style="text-align:center"><button class="btn big" id="ready">C'est parti !</button></div></div>`;
  await G.say(G.phrase('showStart',{n:P.name,p:mate.name,o1:t1.members[0].name,o2:t1.members[1].name}),true);
  await waitClick('ready');
  for(let i=0;i<5;i++)await playManche(i,EP[EPS[i]]);
  await playFinal();
  await showResults();
}
const levelWord=s=>s>.72?'très fort':s>.6?'bon':s>.5?'moyen':'débutant';

async function rules(ep,title,sayIntro){
  panel().innerHTML=`<div class="card"><h2>${ep.icon} ${esc(title||ep.n)}</h2><p class="muted" style="margin-top:0">${esc(ep.blurb)}</p><h3>Les règles</h3><ul class="rules">${ep.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ul><div style="text-align:center;margin-top:14px"><button class="btn big" id="ready">Je suis prêt·e !</button></div></div>`;
  await G.say(sayIntro,true);
  await G.say(ep.rules[0],true);
  G.say(G.phrase('rulesGo'));
  await waitClick('ready');
}

async function playManche(i,ep){
  const lvl=lvlFor(i);G.M={i,ep:ep.id,pts:[0,0],q:0,pOk:0};
  $('#mancheLbl').textContent=`Manche ${i+1} sur 6`;
  await G.curtain(`Manche ${i+1} sur 6`,ep.icon,ep.n,ep.blurb,1300);
  await rules(ep,ep.n,G.phrase('mancheIntro',{i:i+1,ep:ep.n}));
  const items=ep.pick(lvl,ep.rounds);
  for(let k=0;k<items.length;k++){await ep.q({item:items[k],n:k+1,tot:items.length,mult:1,durMul:1,lvl})}
  if(G.M.q>=3&&G.M.pOk===G.M.q)G.S.perfect=true;
  await recap(i);
}

async function recap(i){
  const [a,b]=[G.T[0].score,G.T[1].score],[ma,mb]=G.M.pts;
  const lead=a>b?0:b>a?1:-1;
  panel().innerHTML=`<div class="card"><h2>📊 Classement provisoire</h2><p class="muted" style="margin-top:0">Après la manche ${i+1} sur 6</p>
   <div class="vs"><div class="vsb a ${lead===0?'lead':''}"><div>${lead===0?'🥇 ':lead===1?'🥈 ':''}${esc(G.T[0].name)}</div><b>${a}</b><span class="muted">+${ma} sur cette manche</span></div>
   <div class="vsb b ${lead===1?'lead':''}"><div>${lead===1?'🥇 ':lead===0?'🥈 ':''}${esc(G.T[1].name)}</div><b>${b}</b><span class="muted">+${mb} sur cette manche</span></div></div>
   <div style="text-align:center;margin-top:10px"><button class="btn big" id="ready">${i===4?'🔥 Vers le Grand Final':'Manche suivante →'}</button></div></div>`;
  const v={a,b,k:i+1};
  await G.say(lead===0?G.phrase('recapLead',v):lead===1?G.phrase('recapBehind',v):G.phrase('recapTie',v),true);
  await waitClick('ready');
}

async function playFinal(){
  G.M={i:5,ep:'final',pts:[0,0],q:0,pOk:0};
  const L=clamp(G.prof.level+1,1,5);
  $('#mancheLbl').textContent='Manche 6 sur 6 · FINALE';$('#stage').classList.add('final');
  await G.curtain('Manche finale','🔥','LE GRAND FINAL','Points doublés · le dernier compte triple',1500);
  Snd.play('final');
  await rules(FINAL,'Le Grand Final',G.phrase('finalIntro'));
  const types=shuffle(['communs','intrus','synant','defs','exprs','manquant','assoc','lettres']);
  for(let k=0;k<8;k++){
    const ep=EP[types[k]];const last=k===7;if(last){G.sayK('finalLast');Snd.play('final')}
    const lvl=types[k]==='lettres'?Math.min(L,3):L;
    await ep.q({item:ep.pick(lvl,1)[0],n:k+1,tot:8,mult:last?3:2,durMul:.65,lvl});
  }
  let tries=0;
  while(G.T[0].score===G.T[1].score&&tries<3){tries++;G.sayK('sudden');await G.curtain('Égalité !','⚔️','MORT SUBITE','Une question pour tout gagner',1000);
    const ep=EP.communs;await ep.q({item:ep.pick(L,1)[0],n:tries,tot:3,mult:3,durMul:.8,lvl:L})}
  if(G.T[0].score===G.T[1].score){const w=Math.random()<.5?0:1;G.T[w].score+=1;setScores();$('#sc'+(w?'B':'A')).textContent=G.T[w].score}
}

/* ---------- résultats ---------- */
async function showResults(){
  const [A,B]=G.T,a=A.score,b=B.score,win=a>b,S=G.S,p=G.prof,P=G.P;
  $('#stage').classList.remove('final');$('#mancheLbl').textContent='Émission terminée';G.setTimer(null);
  const times=S.times,avg=times.length?times.reduce((x,y)=>x+y,0)/times.length:null;
  const acc=S.attempts?S.correct/S.attempts:0;
  // records
  const nr=[];const R=p.rec;
  if(a>R.bestScore){R.bestScore=a;nr.push('score')}
  if(times.length>=4&&(R.bestAvg==null||avg<R.bestAvg)){R.bestAvg=avg;nr.push('avg')}
  p.streak=win?p.streak+1:0;if(p.streak>R.bestStreak){R.bestStreak=p.streak;nr.push('streak')}
  if(S.attempts>=10&&acc>R.bestAcc){R.bestAcc=acc;nr.push('acc')}
  if(S.words>R.bestWords){R.bestWords=S.words;nr.push('words')}
  p.words+=S.words;p.played++;if(win)p.wins++;
  // badges
  const got=[];const give=id=>{if(!p.badges[id]){p.badges[id]=1;got.push(G.BADGES.find(x=>x.id===id))}};
  give('first');if(win)give('win');if(S.fast)give('eclair');if(S.perfect)give('perfect');if(p.streak>=3)give('streak3');
  if(win&&p.level===5)give('expert');if(p.words>=60)give('mots60');if(win&&a-b<=3)give('finish');if(p.played>=10)give('marathon');
  // xp
  const oldRank=G.rankOf(p.xp);const gain=Math.round(a*3+P.pts*2+(win?60:15)+p.level*10);p.xp+=gain;const nrk=G.rankOf(p.xp);
  G.saveProf();
  const rows=EPS.map(id=>{const e=EP[id],st=S.ep[id]||{ok:0,tot:0,pts:0,t:[],words:0};
    const perf=id==='rapid'?`${st.words} mot${st.words>1?'s':''}`:`${st.ok}/${st.tot}`;
    const pc=id==='rapid'?clamp(st.words/10,0,1):(st.tot?st.ok/st.tot:0);
    const at=st.t.length?(st.t.reduce((x,y)=>x+y,0)/st.t.length).toFixed(1)+' s':'–';
    return `<tr><td>${e.icon} ${e.n}</td><td>${perf}</td><td style="width:90px"><div class="meter"><i style="width:${Math.round(pc*100)}%"></i></div></td><td>${st.pts||st.words||0}</td><td>${at}</td></tr>`}).join('');
  const fe=S.ep;const finalRow='';
  panel().innerHTML=`
  <div class="card win"><div class="trophy">${win?'🏆':'🎭'}</div>
   <h2>${win?'Victoire de l\'équipe '+esc(A.name)+' !':'L\'équipe '+esc(B.name)+' l\'emporte'}</h2>
   <div class="vs"><div class="vsb a ${win?'lead':''}"><div>${esc(A.name)}</div><b>${a}</b></div><div class="vsb b ${win?'':'lead'}"><div>${esc(B.name)}</div><b>${b}</b></div></div>
   <p class="muted">${win?'Bravo '+esc(P.name)+' et '+esc(A.members[1].name)+' !':'Vous avez fait un beau parcours, la revanche vous attend.'}</p></div>
  <div class="card"><h2>📈 Vos statistiques</h2>
   <div class="stats">
    <div class="stat"><b>${S.correct}/${S.attempts}</b><span>bonnes réponses${nr.includes('acc')?' <span class="new">🏅 record</span>':''}</span></div>
    <div class="stat"><b>${avg!=null?avg.toFixed(1)+' s':'–'}</b><span>temps de réponse moyen${nr.includes('avg')?' <span class="new">🏅 record</span>':''}</span></div>
    <div class="stat"><b>${P.pts}</b><span>points apportés</span></div>
    <div class="stat"><b>${S.words}</b><span>mots en Rapidité${nr.includes('words')?' <span class="new">🏅 record</span>':''}</span></div>
   </div>
   <table class="tbl"><tr><th>Épreuve</th><th>Réussite</th><th></th><th>Points</th><th>Temps moyen</th></tr>${rows}</table>
  </div>
  <div class="card"><h2>🎖️ Progression</h2>
   <div class="rank"><div class="ri">${nrk.ic}</div><div style="flex:1"><b>${nrk.name}</b> <span class="new">+${gain} XP</span>${nrk.i>oldRank.i?' <span class="new">· Nouveau grade !</span>':''}<div class="bar"><i style="width:${Math.round(nrk.pct*100)}%"></i></div><span class="muted" style="font-size:12px">${p.xp} XP</span></div></div>
   ${nr.length?`<p class="new">🏅 Records battus : ${nr.map(r=>({score:'meilleur score ('+a+')',avg:'temps moyen',streak:'série de victoires',acc:'précision',words:'mots en Rapidité'}[r])).join(', ')}</p>`:''}
   ${got.length?`<h3>Nouvelles récompenses</h3><div class="badges">${got.map(g=>`<span class="badge on">${g.ic} ${g.n} — ${esc(g.d)}</span>`).join('')}</div>`:''}
  </div>
  <div style="text-align:center;margin:14px 0"><button class="btn big" id="again">🔁 Rejouer une émission</button> <button class="btn ghost" id="home">Accueil</button></div>`;
  if(win){Snd.play('fanfare');G.confetti();G.sayK('win',{t:A.name})}else{Snd.play('sad');G.sayK('lose')}
  $('#again').onclick=()=>{G.buildTeams();G.S=G.newStats();G.renderDesks();setScores();window.scrollTo(0,0);startShow()};
  $('#home').onclick=()=>{G.buildTeams();showHome();window.scrollTo(0,0)};
  G.result={win,a,b,correct:S.correct,attempts:S.attempts,avg,words:S.words,xp:gain,badges:got.map(x=>x.id),eps:EPS.slice()};
  const out=document.createElement('pre');out.id='testout';out.hidden=true;out.textContent=JSON.stringify({result:G.result,errs:G.errs});document.body.appendChild(out);
}

/* ---------- démarrage ---------- */
G.buildTeams();
if(G.AUTO){const m=location.search.match(/lvl=(\d)/);G.prof=G.loadProf();G.prof.pseudo='Testeur';G.prof.level=m?+m[1]:3;G.prof.seen={};G.saveProf=()=>{}}
Snd.on=G.prof.sound!==false;
const bs=$('#btnSound');bs.textContent=Snd.on?'🔊':'🔇';
bs.onclick=()=>{Snd.init();Snd.on=!Snd.on;G.prof.sound=Snd.on;G.saveProf();bs.textContent=Snd.on?'🔊':'🔇';if(Snd.on)Snd.play('ok')};
showHome();
if(G.AUTO)setTimeout(()=>$('#start').click(),300);
})();
