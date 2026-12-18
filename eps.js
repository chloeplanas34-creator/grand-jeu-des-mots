/* Le Grand Jeu des Mots — les 10 épreuves */
(function(){
'use strict';
const {$,esc,norm,key,same,matches,shuffle,pick,rnd,ri,clamp,Snd,sleep}=G;
const EP=G.EP={};
const panel=()=>$('#panel');

function frame(ep,o,inner){
  const ptsTxt=o.ptsInit!=null?ptsLabel(o.ptsInit,o.mult):'';
  panel().innerHTML=`<div class="card"><div class="qhead"><div><span class="t">${ep.icon} ${ep.n}</span> <span class="n">· ${o.n}/${o.tot}${o.mult>1?' · points ×'+o.mult:''}</span></div><span class="pts" id="ptsB">${ptsTxt}</span></div>${inner}<div id="vd"></div></div>`;
}
const ptsLabel=(p,m)=>p?`${p*m} pt${p*m>1?'s':''}`:'';
const setPts=(p,m)=>{const e=$('#ptsB');if(e)e.textContent=ptsLabel(p,m)};
const shakeEl=el=>{el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake')};

/* saisie libre commune */
function typed(r,accepted,P){
  const inp=$('#inp'),go=$('#go'),msg=$('#msg');let lock=0;
  const submit=()=>{
    if(r.over||performance.now()<lock)return;const v=inp.value.trim();if(!v)return;
    if(matches(v,accepted())){r.end({who:P,said:v})}
    else{Snd.play('ko');shakeEl(inp);msg.textContent='Non, ce n\'est pas « '+v+' »…';inp.select();lock=performance.now()+600}
  };
  go.onclick=submit;inp.onkeydown=e=>{if(e.key==='Enter')submit()};
  r.auto=()=>{inp.value=accepted()[0];submit()};
  setTimeout(()=>{try{inp.focus()}catch(e){}},60);
}
const inputHtml=ph=>`<div class="answer"><input type="text" id="inp" placeholder="${ph||'Votre réponse…'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="btn" id="go">Valider</button></div><div class="msg" id="msg"></div>`;

/* ================= 1. Les mots en commun ================= */
EP.communs={id:'communs',n:'Les mots en commun',icon:'🧩',group:'speed',rounds:4,blurb:'Des indices, un seul mot. Plus vous trouvez tôt, plus vous marquez.',
 rules:['Un mot mystère se cache derrière 4 indices, qui apparaissent un à un.','Écrivez la réponse et validez : plus il y a d\'indices à l\'écran, moins vous marquez.','Avec 1 indice : 4 points. Avec 2 : 3. Avec 3 : 2. Avec 4 : 1.','Les candidats peuvent trouver avant vous !'],
 pick:(lvl,n)=>G.draw('communs',lvl,n),
 async q(o){
  const [lv,ans,alts,clues]=o.item;const dur=24*o.durMul,step=dur/4,P=G.P;
  const stage=t=>clamp(1+Math.floor(t/step),1,4);
  o.ptsInit=4;
  frame(this,o,`<div class="prompt">Quel mot se cache derrière ces indices ?</div><div class="clues">${clues.map((c,i)=>`<div class="clue lock" id="cl${i}">🔒 Indice ${i+1}</div>`).join('')}</div>${inputHtml()}`);
  let shown=0;const reveal=()=>{const i=shown++;const e=$('#cl'+i);e.className='clue';e.innerHTML=`<b>${i+1}.</b> ${esc(clues[i])}`;setPts(5-shown,o.mult);if(i)Snd.play('clue')};
  reveal();
  const res=await G.round(dur,{bots:G.plan(lv,dur),tick:t=>{while(shown<stage(t))reveal()},setup:r=>typed(r,()=>[ans,...alts],P)});
  const pts=res.who?5-stage(res.t):0;
  await G.settle(res,{ep:'communs',ans,pts,mult:o.mult,show:`Réponse : <b>${esc(ans)}</b>`});
 }};

/* ================= 2. Les lettres mélangées ================= */
EP.lettres={id:'lettres',n:'Les lettres mélangées',icon:'🔤',group:'letters',rounds:4,blurb:'Remettez les lettres dans l\'ordre pour former un mot.',
 rules:['Des lettres sont mélangées : reconstituez le mot en les plaçant dans les cases.','Touchez une lettre pour la placer, touchez une case pour la retirer. Vous pouvez aussi taper au clavier.','Un indice (le thème) apparaît au bout de quelques secondes.','Plus le mot est long, plus il rapporte : de 2 à 5 points.'],
 pick:(lvl,n)=>G.draw('lettresList',lvl,n),
 async q(o){
  const [lv,word,theme]=o.item;const L=norm(word).replace(/ /g,'').toUpperCase(),n=L.length,P=G.P;
  const dur=(20+n*3)*o.durMul,pts=Math.ceil(n/2);o.ptsInit=pts;
  let order;do{order=shuffle([...L].map((c,i)=>i))}while(n>1&&order.map(i=>L[i]).join('')===L);
  const tiles=order.map(i=>({c:L[i],used:false}));const slots=Array(n).fill(null);let busy=false;
  frame(this,o,`<div class="prompt">Remettez les lettres dans l'ordre !</div><div class="slots" id="slots"></div><div class="tiles" id="tiles"></div><div class="msg" id="hint">&nbsp;</div><div style="text-align:center"><button class="btn ghost sm" id="mix">🔀 Mélanger</button> <button class="btn ghost sm" id="clr">↩ Effacer</button></div>`);
  const render=()=>{$('#slots').innerHTML=slots.map((t,i)=>`<div class="slot ${t!=null?'f':''}" data-i="${i}">${t!=null?tiles[t].c:''}</div>`).join('');
    $('#tiles').innerHTML=tiles.map((t,i)=>`<button class="tile ${t.used?'used':''}" data-t="${i}">${t.c}</button>`).join('')};
  render();
  const place=ti=>{const s=slots.indexOf(null);if(s<0||tiles[ti].used||busy)return;slots[ti>=0?s:s]=ti;tiles[ti].used=true;Snd.play('tick');render();if(slots.every(x=>x!=null))check()};
  const unplace=s=>{if(busy||slots[s]==null)return;tiles[slots[s]].used=false;slots[s]=null;render()};
  const clear=()=>{for(let i=0;i<n;i++)if(slots[i]!=null){tiles[slots[i]].used=false;slots[i]=null}render()};
  let rr=null;
  const check=()=>{const g=slots.map(t=>tiles[t].c).join('').toLowerCase();
    if(G.anagramOK(g)){rr.end({who:P,said:g})}
    else{busy=true;Snd.play('ko');$$('#slots .slot').forEach(e=>e.classList.add('ko'));shakeEl($('#slots'));G.later(()=>{busy=false;if(!rr.over)clear()},650)}};
  const $$=G.$$;
  const res=await G.round(dur,{bots:G.plan(lv,dur,{bonus:-.02*(n-5)}),
   tick:t=>{if(t>dur*.3){const h=$('#hint');if(h&&h.dataset.s!=='1'){h.dataset.s='1';h.innerHTML='💡 Thème : <b>'+esc(theme)+'</b>'}}},
   setup:r=>{rr=r;
    $('#tiles').onclick=e=>{const b=e.target.closest('.tile');if(b)place(+b.dataset.t)};
    $('#slots').onclick=e=>{const b=e.target.closest('.slot');if(b)unplace(+b.dataset.i)};
    $('#clr').onclick=clear;$('#mix').onclick=()=>{if(busy)return;const free=tiles.map((t,i)=>i).filter(i=>!tiles[i].used);const cs=shuffle(free.map(i=>tiles[i].c));free.forEach((i,k)=>tiles[i].c=cs[k]);render()};
    const kd=e=>{if(r.over||e.ctrlKey||e.metaKey)return;if(e.key==='Backspace'){const s=slots.map((x,i)=>x!=null?i:-1).filter(i=>i>=0).pop();if(s!=null)unplace(s);e.preventDefault();return}
      if(e.key.length===1){const c=norm(e.key).toUpperCase();const ti=tiles.findIndex(t=>!t.used&&t.c===c);if(ti>=0)place(ti)}};
    document.addEventListener('keydown',kd);r.cleanup=()=>document.removeEventListener('keydown',kd);
    r.auto=()=>{clear();[...L].forEach(c=>{const ti=tiles.findIndex(t=>!t.used&&t.c===c);if(ti>=0)place(ti)})};
   }});
  await G.settle(res,{ep:'lettres',ans:word,pts:res.who?pts:0,mult:o.mult,show:`Le mot était : <b>${esc(word)}</b> (${esc(theme)})`});
 }};

/* ================= 3. Le mot manquant ================= */
EP.manquant={id:'manquant',n:'Le mot manquant',icon:'✏️',group:'letters',rounds:4,blurb:'Retrouvez le mot qui manque dans la phrase.',
 rules:['Une phrase est incomplète : retrouvez le mot manquant.','Le nombre de lettres et la première lettre sont donnés.','Des lettres supplémentaires apparaissent avec le temps, mais la réponse rapporte moins.','3 points avant le premier indice, 2 après, 1 à la fin.'],
 pick:(lvl,n)=>G.draw('manquant',lvl,n),
 async q(o){
  const [lv,sentence,ans,alts]=o.item;const dur=22*o.durMul,P=G.P;const chars=[...ans];const rev=chars.map((c,i)=>i===0||!/[a-zA-ZÀ-ÿœ]/.test(c));
  const stage=t=>t<dur/3?0:t<dur*2/3?1:2;o.ptsInit=3;
  const parts=sentence.split('___');
  const boxes=()=>chars.map((c,i)=>/[a-zA-ZÀ-ÿœ]/.test(c)?`<span class="slot ${rev[i]?'hint':''}" style="display:inline-grid;width:30px;height:40px;margin:0 2px;vertical-align:middle;font-size:20px">${rev[i]?esc(c.toUpperCase()):''}</span>`:`<b>${esc(c)}</b>`).join('');
  frame(this,o,`<div class="prompt">Quel est le mot manquant ?</div><div class="expr" id="sent">${esc(parts[0])}<span id="bx">${boxes()}</span>${esc(parts[1]||'')}</div>${inputHtml()}`);
  let st=0;
  const res=await G.round(dur,{bots:G.plan(lv,dur),tick:t=>{const s=stage(t);while(st<s){st++;const hid=chars.map((c,i)=>i).filter(i=>!rev[i]);shuffle(hid).slice(0,Math.ceil(hid.length*.35)).forEach(i=>rev[i]=true);$('#bx').innerHTML=boxes();setPts(3-st,o.mult);Snd.play('clue')}},
    setup:r=>typed(r,()=>[ans,...alts],P)});
  const pts=res.who?3-stage(res.t):0;
  await G.settle(res,{ep:'manquant',ans,pts,mult:o.mult,show:`${esc(parts[0])}<b>${esc(ans)}</b>${esc(parts[1]||'')}`});
 }};

/* ===== question à choix générique (synonymes, définitions, intrus) ===== */
async function choiceQ(ep,o,c){
  const dur=c.dur*o.durMul,P=G.P;const opts=shuffle(c.options);o.ptsInit=c.ptsAt(0,dur);
  frame(ep,o,`${c.prompt}<div class="choices" id="ch">${opts.map((x,i)=>`<button class="choice ${c.cls||''}" data-i="${i}">${esc(x.text)}</button>`).join('')}</div><div class="msg" id="msg"></div>`);
  let locked=false;const btns=G.$$('#ch .choice');
  const res=await G.round(dur,{bots:G.plan(c.lvl,dur),locked:()=>locked,tick:t=>setPts(c.ptsAt(t,dur),o.mult),
   setup:r=>{
    $('#ch').onclick=e=>{const b=e.target.closest('.choice');if(!b||r.over||locked)return;const x=opts[+b.dataset.i];
      if(x.ok)r.end({who:P});else{locked=true;b.classList.add('ko');btns.forEach(z=>z.disabled=true);Snd.play('ko');$('#msg').textContent='Raté ! Les autres candidats peuvent encore répondre…';G.sayK('wrongP')}};
    r.auto=()=>{const wrong=Math.random()<.25;const i=opts.findIndex(x=>x.ok===!wrong);btns[i>=0?i:0].click()};
   }});
  btns.forEach((b,i)=>{b.disabled=true;if(opts[i].ok)b.classList.add('ok');else if(!b.classList.contains('ko'))b.classList.add('dim')});
  await G.settle(res,{ep:ep.id,ans:c.ans,pts:res.who?c.ptsAt(res.t,dur):0,mult:o.mult,show:c.show});
}

/* ================= 4. Synonymes et antonymes ================= */
EP.synant={id:'synant',n:'Synonymes et antonymes',icon:'↔️',group:'speed',rounds:5,blurb:'Le mot de même sens, ou son contraire, parmi plusieurs propositions.',
 rules:['Un mot s\'affiche, avec la consigne : trouvez un SYNONYME ou un CONTRAIRE.','Touchez la bonne proposition le plus vite possible.','3 points si vous répondez très vite, 2 puis 1 ensuite.','Une erreur vous élimine de la question : les adversaires peuvent encore marquer.'],
 pick:(lvl,n)=>G.draw('synant',lvl,n),
 async q(o){const [lv,type,w,good,bad]=o.item;
  return choiceQ(this,o,{lvl:lv,dur:14,cls:'',ans:good,
   prompt:`<div class="prompt">Trouvez un <b style="color:var(--gold)">${type==='s'?'SYNONYME':'CONTRAIRE'}</b> de</div><div class="bigword">${esc(w)}</div>`,
   options:[{text:good,ok:true},...bad.map(b=>({text:b,ok:false}))],ptsAt:(t,d)=>t<d*.36?3:t<d*.7?2:1,
   show:`${type==='s'?'Synonyme':'Contraire'} de « ${esc(w)} » : <b>${esc(good)}</b>`});}};

/* ================= 5. Les associations ================= */
EP.assoc={id:'assoc',n:'Les associations de mots',icon:'🔗',group:'think',rounds:4,blurb:'Trouvez le mot qui relie, ou qui complète, l\'ensemble.',
 rules:['Plusieurs expressions ont un mot en commun : trouvez-le ! Parfois, il faut compléter une analogie (« A est à B ce que C est à ? »).','Écrivez le mot qui convient à toutes les lignes.','Au bout d\'un moment, le nombre de lettres puis la première lettre sont dévoilés.','3 points au début, 2 puis 1 avec les indices.'],
 pick:(lvl,n)=>G.draw('assoc',lvl,n),
 async q(o){
  const [lv,type,ans,alts,lines,why]=o.item;const dur=28*o.durMul,P=G.P;const stage=t=>t<dur*.38?0:t<dur*.7?1:2;o.ptsInit=3;
  frame(this,o,`<div class="prompt">${type==='c'?'Un même mot complète chacune de ces expressions':'Complétez l\'analogie'}</div><div class="clues">${lines.map(l=>`<div class="clue" style="border-left-color:var(--b);font-weight:700">${esc(l).replace('___','<span class="chip g">&nbsp;?&nbsp;</span>').replace(/___/g,'<span class="chip g">&nbsp;?&nbsp;</span>')}</div>`).join('')}</div><div class="msg" id="hintA">&nbsp;</div>${inputHtml()}`);
  let st=0;const a1=[ans,...alts];
  const res=await G.round(dur,{bots:G.plan(lv,dur),tick:t=>{const s=stage(t);while(st<s){st++;$('#hintA').innerHTML=st===1?`💡 Le mot a <b>${[...ans].length} lettres</b>`:`💡 ${[...ans].length} lettres, commence par <b>${esc(ans[0].toUpperCase())}</b>`;setPts(3-st,o.mult);Snd.play('clue')}},
   setup:r=>typed(r,()=>a1,P)});
  await G.settle(res,{ep:'assoc',ans,pts:res.who?3-stage(res.t):0,mult:o.mult,show:`Réponse : <b>${esc(ans)}</b><br>${esc(why)}`});
 }};

/* ================= 6. La bonne définition ================= */
EP.defs={id:'defs',n:'La bonne définition',icon:'📖',group:'think',rounds:4,blurb:'Un mot rare, trois définitions : laquelle est la bonne ?',
 rules:['Un mot parfois peu connu s\'affiche, avec plusieurs définitions.','Choisissez la bonne avant les autres candidats.','3 points si vous êtes très rapide, puis 2, puis 1.','Une erreur vous élimine de la question.'],
 pick:(lvl,n)=>G.draw('defs',lvl,n),
 async q(o){const [lv,w,good,bad]=o.item;
  return choiceQ(this,o,{lvl:lv,dur:20,cls:'def',ans:good,
   prompt:`<div class="prompt">Que signifie…</div><div class="bigword">${esc(w)}</div>`,
   options:[{text:good,ok:true},...bad.map(b=>({text:b,ok:false}))],ptsAt:(t,d)=>t<d*.35?3:t<d*.7?2:1,
   show:`<b>${esc(w)}</b> : ${esc(good)}`});}};

/* ================= 7. Les expressions ================= */
EP.exprs={id:'exprs',n:'Les expressions',icon:'💬',group:'letters',rounds:4,blurb:'Complétez les expressions et proverbes avec les bons mots.',
 rules:['Une expression française est incomplète.','Touchez les mots de la réserve pour remplir les trous, dans l\'ordre. Touchez un trou pour le vider.','Attention aux faux amis : certains mots sont des leurres !','3 points si c\'est rapide, puis 2, puis 1.'],
 pick:(lvl,n)=>G.draw('exprs',lvl,n),
 async q(o){
  const [lv,text,answers,decoys]=o.item;const dur=22*o.durMul,P=G.P;const parts=text.split('___');const nb=answers.length;
  const tiles=shuffle([...answers,...decoys]).map(w=>({w,used:false}));const fill=Array(nb).fill(null);let busy=false,rr=null;
  const pts=t=>t<dur*.36?3:t<dur*.7?2:1;o.ptsInit=3;
  frame(this,o,`<div class="prompt">Complétez l'expression</div><div class="expr" id="ex"></div><div class="tiles" id="tl"></div><div class="msg" id="msg"></div>`);
  const render=()=>{$('#ex').innerHTML=parts.map((p,i)=>esc(p)+(i<nb?`<span class="slot wide ${fill[i]!=null?'f':''}" data-i="${i}">${fill[i]!=null?esc(tiles[fill[i]].w):'&nbsp;&nbsp;&nbsp;'}</span>`:'')).join('');
    $('#tl').innerHTML=tiles.map((t,i)=>`<button class="tile wide ${t.used?'used':''}" data-t="${i}">${esc(t.w)}</button>`).join('')};
  render();
  const check=()=>{const ok=fill.every((t,i)=>same(tiles[t].w,answers[i]));
    if(ok)rr.end({who:P});else{busy=true;Snd.play('ko');G.$$('#ex .slot').forEach(e=>e.classList.add('ko'));shakeEl($('#ex'));$('#msg').textContent='Ce n\'est pas ça, essayez encore !';G.later(()=>{busy=false;if(rr.over)return;fill.forEach((t,i)=>{if(t!=null)tiles[t].used=false;fill[i]=null});render()},700)}};
  const res=await G.round(dur,{bots:G.plan(lv,dur),tick:t=>setPts(pts(t),o.mult),setup:r=>{rr=r;
    $('#tl').onclick=e=>{const b=e.target.closest('.tile');if(!b||busy)return;const ti=+b.dataset.t;const s=fill.indexOf(null);if(s<0||tiles[ti].used)return;fill[s]=ti;tiles[ti].used=true;Snd.play('tick');render();if(fill.every(x=>x!=null))check()};
    $('#ex').onclick=e=>{const b=e.target.closest('.slot');if(!b||busy)return;const i=+b.dataset.i;if(fill[i]!=null){tiles[fill[i]].used=false;fill[i]=null;render()}};
    r.auto=()=>{fill.forEach((t,i)=>{if(t!=null)tiles[t].used=false;fill[i]=null});answers.forEach((a,i)=>{const ti=tiles.findIndex(t=>!t.used&&t.w===a);fill[i]=ti;tiles[ti].used=true});render();check()};
  }});
  const full=parts.map((p,i)=>esc(p)+(i<nb?`<b>${esc(answers[i])}</b>`:'')).join('');
  await G.settle(res,{ep:'exprs',ans:answers.join(' … '),pts:res.who?pts(res.t):0,mult:o.mult,show:full});
 }};

/* ================= 8. La rapidité ================= */
EP.rapid={id:'rapid',n:'La rapidité',icon:'⚡',group:'speed',rounds:1,blurb:'Une catégorie, un chrono : tapez un maximum de mots !',
 rules:['Une catégorie s\'affiche (parfois avec une lettre imposée).','Tapez un maximum de mots qui correspondent, un par un, en validant avec Entrée.','Chaque mot valide rapporte 1 point à votre équipe, mais un mot ne compte qu\'une fois.','Votre partenaire et les adversaires cherchent aussi : chaque mot compte en direct !'],
 pick:(lvl,n)=>{const seen=new Set(G.prof.seen.rapid||[]);let idx=D.rapid.map((c,i)=>i).filter(i=>!seen.has(i));if(idx.length<n){idx=D.rapid.map((c,i)=>i);G.prof.seen.rapid=[]}
   const ch=shuffle(idx).slice(0,n);G.prof.seen.rapid=[...(G.prof.seen.rapid||[]),...ch];G.saveProf();return ch.map(i=>Object.assign([lvl],{cat:D.rapid[i]}))},
 async q(o){
  const cat=o.item.cat,lvl=o.lvl,P=G.P,dur=45*o.durMul,mult=o.mult;
  const sing=x=>x.replace(/[sx]$/,'');
  const dict=new Map();cat.mots.split(/\s+/).forEach(w=>{const k=sing(key(w.replace(/-/g,' ')));if(k)dict.set(k,w.replace(/-/g,' '))});
  let letter=null;if(lvl>=2){const cnt={};[...dict.keys()].forEach(k=>cnt[k[0]]=(cnt[k[0]]||0)+1);const ok=Object.keys(cnt).filter(l=>cnt[l]>=5);if(ok.length)letter=pick(ok)}
  const pool=[...dict.keys()].filter(k=>!letter||k[0]===letter);
  const found=[new Set(),new Set()];const words=[0,0];o.ptsInit=null;
  frame(this,o,`<div class="prompt">${esc(cat.nom)}${letter?` commençant par <span class="chip g" style="font-size:20px">${letter.toUpperCase()}</span>`:''}</div>${inputHtml('Un mot, puis Entrée…')}<div class="counts"><div style="color:var(--a)">${esc(G.T[0].name)}<br><b id="cn0">0</b></div><div style="color:var(--b)">${esc(G.T[1].name)}<br><b id="cn1">0</b></div></div><div class="found" id="fd"></div>`);
  const add=(m,k)=>{const t=m.team;found[t].add(k);words[t]++;$('#cn'+t).textContent=words[t];G.award(m,mult);G.buzz(m);
    const s=document.createElement('span');s.className=m.isP?'me':(t===0?'bot':'bot');s.style.opacity=t===0?1:.55;s.textContent=(t===0?'':'· ')+dict.get(k);if(t===0)$('#fd').prepend(s)};
  // planning des mots des candidats
  const sched=[];
  for(const m of G.allBots()){const eff=clamp(m.skill-.06*(lvl-1)+(m.team===1?.02*(G.prof.level-1):0),.1,.9);let n=Math.round(dur*eff*.17*(letter?.8:1)*rnd(.8,1.15));n=Math.min(n,Math.max(1,pool.length-3));
    for(let i=0;i<n;i++)sched.push({m,t:rnd(2.5,dur-1.5)/m.speed*Math.min(1,m.speed)})}
  sched.sort((a,b)=>a.t-b.t);
  const res=await G.round(dur,{tick:t=>{while(sched.length&&sched[0].t<=t){const b=sched.shift();const av=pool.filter(k=>!found[b.m.team].has(k));if(av.length)add(b.m,pick(av))}},
   setup:r=>{const inp=$('#inp'),msg=$('#msg');
    const submit=()=>{if(r.over)return;const v=inp.value.trim();if(!v)return;const k=sing(key(v.replace(/-/g,' ')));inp.value='';
      if(!dict.has(k)){Snd.play('ko');shakeEl(inp);msg.textContent='« '+v+' » : mot non reconnu dans ma liste.';return}
      if(letter&&k[0]!==letter){Snd.play('ko');shakeEl(inp);msg.textContent='Le mot doit commencer par '+letter.toUpperCase()+' !';return}
      if(found[0].has(k)){msg.textContent='Déjà trouvé par votre équipe !';return}
      msg.textContent='';G.S.words++;G.statEp('rapid').words++;add(P,k);Snd.play('ok')};
    $('#go').onclick=submit;inp.onkeydown=e=>{if(e.key==='Enter')submit()};setTimeout(()=>{try{inp.focus()}catch(e){}},60);
    r.cleanup=()=>clearInterval(r.autoIv);
    if(G.AUTO)r.autoIv=setInterval(()=>{const av=pool.filter(k=>!found[0].has(k));if(av.length&&!r.over){inp.value=dict.get(pick(av));submit()}},700);
   }});
  const E=G.statEp('rapid');E.tot++;E.ok+=words[0]?1:0;G.S.attempts++;E.pts+=0;
  const w0=words[0]+0;
  const vd=$('#vd');vd.innerHTML=`<div class="verdict ${words[0]>=words[1]?'ok':'ko'}">Temps écoulé ! ${esc(G.T[0].name)} : <b>${words[0]}</b> mot(s) · ${esc(G.T[1].name)} : <b>${words[1]}</b> mot(s)<small>Quelques mots possibles : ${esc(shuffle([...dict.values()].filter(w=>!letter||key(w)[0]===letter)).slice(0,6).join(', '))}…</small></div>`;
  G.say(words[0]>words[1]?'Quelle bataille ! Votre équipe a été plus rapide sur ce coup-là.':words[0]===words[1]?'Égalité parfaite sur cette épreuve !':'Les adversaires ont été plus prolifiques cette fois !');
  await G.pause(3200);
 }};

/* ================= 9. Le mot interdit ================= */
function hitForbidden(v,word,forb){
  const toks=norm(v).split(' ').filter(Boolean);
  for(const f of [word,...forb]){const nf=norm(f);if(!nf)continue;
    for(const t of toks){if(t===nf)return f;if(nf.length>=4&&t.length>=4&&(t.startsWith(nf)||nf.startsWith(t)))return f}
    if(nf.includes(' ')&&(' '+norm(v)+' ').includes(' '+nf+' '))return f}
  return null}
function assocCount(clues,assoc){
  const txt=' '+clues.map(norm).join(' ')+' ';const toks=txt.split(' ').filter(Boolean);let m=0;
  for(const a of assoc){const na=norm(a);if(!na)continue;if(txt.includes(' '+na+' ')){m++;continue}
    if(na.length>=4&&toks.some(t=>t.length>=4&&(t.startsWith(na)||na.startsWith(t)))){m++}}
  return m}
EP.interdit={id:'interdit',n:'Le mot interdit',icon:'🚫',group:'think',rounds:3,blurb:'Faites deviner un mot à votre partenaire sans prononcer les mots interdits.',
 rules:['Un mot secret s\'affiche pour vous seul. Votre partenaire doit le deviner grâce à vos indices.','Écrivez un indice (une phrase courte). Attention : le mot lui-même et les mots interdits sont défendus !','Vous avez 3 indices maximum. Trouvé dès le 1er : 3 points, au 2e : 2, au 3e : 1.','Plus votre indice évoque le mot avec des idées précises, plus votre partenaire a de chances de trouver. Les adversaires jouent la même carte.'],
 pick:(lvl,n)=>G.draw('interdit',lvl,n),
 async q(o){
  const [lv,word,forb,assoc,fake]=o.item;const dur=50*o.durMul,P=G.P,mate=G.T[0].members[1],mult=o.mult;
  const avg=G.T[1].members.reduce((s,m)=>s+m.skill,0)/2;let oppK=0;for(let k=1;k<=3&&!oppK;k++){if(Math.random()<clamp(avg*.5-.06*(lv-1)+.08*k,.08,.8))oppK=k}
  o.ptsInit=3;let used=0,busy=false,rr=null;const valid=[];
  frame(this,o,`<div class="prompt">Faites deviner ce mot à <b>${esc(mate.name)}</b></div><div class="bigword">${esc(word.toUpperCase())}</div><div style="text-align:center">Interdit de dire : ${forb.map(f=>`<span class="chip">${esc(f)}</span>`).join('')}<span class="chip">le mot lui-même</span></div>${inputHtml('Votre indice (une phrase courte)…')}<div class="muted" style="text-align:center;font-size:13px" id="cnt">Indice 1 sur 3</div><div class="talk" id="talk"></div>`);
  const log=h=>{const t=$('#talk');t.insertAdjacentHTML('beforeend','<div>'+h+'</div>');t.scrollTop=t.scrollHeight};
  const res=await G.round(dur,{setup:r=>{rr=r;const inp=$('#inp'),msg=$('#msg');
    const submit=()=>{if(r.over||busy)return;const v=inp.value.trim().slice(0,90);if(v.length<2)return;
      const bad=hitForbidden(v,word,forb);used++;inp.value='';
      if(bad){Snd.play('buzz');shakeEl(inp);G.say('Aïe ! « '+bad+' » est interdit ! Cet indice est perdu.');log(`🚫 <b>Mot interdit : ${esc(bad)}</b> — indice perdu`);msg.textContent='';
        if(used>=3){r.end({timeout:true,exhausted:true})}else{$('#cnt').textContent='Indice '+(used+1)+' sur 3'}return}
      valid.push(v);log('🗣 <b>Vous :</b> '+esc(v));busy=true;inp.disabled=true;$('#go').disabled=true;log(`💭 ${esc(mate.name)} réfléchit…`);Snd.play('clue');
      G.later(()=>{if(r.over)return;const m=assocCount(valid,assoc);const p=m>=2?.92:clamp(.1+.42*m+(mate.skill-.5)*.3-.04*(lv-1),.06,.9);
        if(Math.random()<p){log(`✔ <b>${esc(mate.name)} :</b> « ${esc(word)} » !`);G.buzz(mate);r.end({who:mate,k:used})}
        else{log(`✖ <b>${esc(mate.name)} :</b> « ${esc(pick(fake))} » ? …`);G.bubble(mate,pick(['Hmm…','Je sèche !','Peut-être…']));busy=false;inp.disabled=false;$('#go').disabled=false;
          if(used>=3)r.end({timeout:true,exhausted:true});else{$('#cnt').textContent='Indice '+(used+1)+' sur 3';inp.focus()}}},rnd(1100,2100))};
    $('#go').onclick=submit;inp.onkeydown=e=>{if(e.key==='Enter')submit()};setTimeout(()=>{try{inp.focus()}catch(e){}},60);
    r.auto=()=>{const ok=assoc.filter(a=>!hitForbidden(a,word,forb));inp.value='C\'est '+ok[0]+' et '+ok[1];submit();r.auto2=G.later(()=>{if(!r.over&&!busy){inp.value=ok[2];submit()}},1500)};
  }});
  let show='';let pts=0;
  if(oppK){const om=pick(G.T[1].members);G.award(om,(4-oppK)*mult);show=`L'équipe adverse a aussi trouvé, en ${oppK} indice${oppK>1?'s':''} (+${(4-oppK)*mult}).`}
  else show='L\'équipe adverse n\'a pas trouvé.';
  if(res.who)pts=4-res.k;
  await G.settle(res,{ep:'interdit',ans:word,pts,mult,show:`Le mot était : <b>${esc(word)}</b>.<br>${show}`});
 }};

/* ================= 10. L'intrus ================= */
EP.intrus={id:'intrus',n:'L\'intrus',icon:'🕵️',group:'speed',rounds:5,blurb:'Un seul mot n\'appartient pas à la famille : démasquez-le.',
 rules:['Cinq mots s\'affichent : quatre ont un point commun, un seul est l\'intrus.','Touchez l\'intrus avant les autres candidats.','2 points si vous êtes rapide, 1 sinon.','Une erreur vous élimine de la question.'],
 pick:(lvl,n)=>G.draw('intrus',lvl,n),
 async q(o){const [lv,cat,four,intr,why]=o.item;
  return choiceQ(this,o,{lvl:lv,dur:14,cls:'',ans:intr,
   prompt:`<div class="prompt">Quel est l'<b style="color:var(--gold)">INTRUS</b> ?</div>`,
   options:[...four.map(w=>({text:w,ok:false})),{text:intr,ok:true}],ptsAt:(t,d)=>t<d*.45?2:1,
   show:`Les autres sont ${esc(cat)}. <b>${esc(intr)}</b> : ${esc(why)}`});}};

G.EPORDER=['communs','lettres','manquant','synant','assoc','defs','exprs','rapid','interdit','intrus'];
})();
