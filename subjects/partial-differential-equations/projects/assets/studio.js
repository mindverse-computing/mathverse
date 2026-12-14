/* Mathverse proof studio. All 17 subjects use the same reader and their own
   local HTML and MathML data. */
'use strict';
const DATA=window.META_MATH;
const $=selector=>document.querySelector(selector);
const escapeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const projectById=new Map(DATA.projects.map(p=>[p.id,p]));
const list=items=>`<ul>${items.map(x=>`<li>${x}</li>`).join('')}</ul>`;
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
let current=null, nodeIndex=0, view='agents';

function projectLink(id){
  return `<a href="#${id}">${id} · ${escapeText(projectById.get(id).title)}</a>`;
}
function overview(){
  window.renderTheoremOverview(DATA);
  $('#imports').innerHTML=DATA.links.map(l=>`<div class="transfer">
    <b>${projectLink(l.source)} → ${projectLink(l.target)}</b>
    <p><strong>${escapeText(l.label)}</strong></p><p>${escapeText(l.detail)}</p></div>`).join('');
  renderCards($('#search').value);
}
function renderCards(query){
  const terms=norm(query).split(' ');
  const projects=DATA.projects.filter(p=>{
    const text=norm([p.id,p.title,p.indexTitle,p.level,p.idea.replace(/<[^>]+>/g,' ')].join(' '));
    return terms.every(t=>text.includes(t));
  });
  $('#project-cards').innerHTML=projects.map(p=>`<a class="project-card" href="#${p.id}">
    <span class="eyebrow">${p.id} / ${escapeText(p.level)}</span>
    <h3>${escapeText(p.title)}</h3><div class="card-desc">${p.idea}</div>
    <div class="card-meta"><span>${p.nodes.length} agents · ${p.edges.length} proof transfer${p.edges.length===1?'':'s'}</span>
    <span>Enter proof →</span></div></a>`).join('');
  $('#no-results').hidden=projects.length>0;
}
function loadProject(p){
  current=p;
  $('#project-id').textContent=[p.id,DATA.subject,p.level].join(' / ');
  $('#project-title').textContent=p.title;
  $('#project-idea').innerHTML=p.idea+(p.indexTitle?`<p class="index-title">Listed in the problem bank as “${escapeText(p.indexTitle)}”.</p>`:'');
  $('#target').innerHTML=p.target;
  const imports=DATA.links.filter(l=>l.target===p.id).map(l=>`<a class="import-link" href="#${l.source}">↖ ${l.source} · ${escapeText(projectById.get(l.source).title)}<br><span>${escapeText(l.detail)}</span></a>`).join('');
  $('#project-imports').innerHTML=list(p.imports)+imports;
  $('#edge-ledger').hidden=!p.edges.length;
  document.querySelectorAll('#studio details').forEach(el=>el.open=false);
  $('#local-transfers').innerHTML=p.edges.map(e=>{
    const producer=p.nodes.find(n=>n.id===e.source);
    const alias=e.studioId?`<small>Studio transfer ${e.studioId} · ${escapeText(e.studioActivity)}</small>`:'';
    return `<div class="transfer"><b>${e.id} · <a href="#${p.id}/${e.source}/agents">${e.source}/${e.export}</a> → <a href="#${p.id}/${e.target}/agents">${escapeText(e.activity)}</a></b>
      ${alias}${producer.export}<p><strong>Compatibility gate</strong></p>${e.gate}</div>`;
  }).join('');
  $('#tab-proof').innerHTML=`<p class="eyebrow">${p.id} / Continuous mathematical proof</p>
    <h2>${escapeText(p.title)}</h2><div class="contract">${p.target}</div>
    <h3>Declared imports</h3>${list(p.imports)}${imports}
    <h3>Proof</h3><div class="proof-section">${p.proof}</div>
    ${p.references?`<section class="proof-references"><h3>Reading references</h3>${p.references}</section>`:''}`;
  $('#tab-example').innerHTML=`<p class="eyebrow">${p.id} / Worked example</p>
    <h2>Follow the mathematics</h2>${p.example}
    <h3>Boundary &amp; hypothesis checks</h3>${list(p.boundary)}`;
  $('#tab-repair').innerHTML=`<p class="eyebrow">${p.id} / Diagnostic trace</p>
    <h2>When an argument needs repair</h2>
    <p>This example shows how a correction affects later steps. Feedback requests a change without serving as a premise of the proof.</p>
    ${p.repair.map((r,i)=>`<div class="repair-step"><span class="number">${i+1}</span><div><h3>${escapeText(r.label)}</h3>${r.html}</div></div>`).join('')}`;
}
function wrapTitle(s,max){
  const lines=[];
  let line='';
  for(const word of s.split(/\s+/)){
    if(line&&(line+' '+word).length>max){lines.push(line);line='';}
    line+=(line?' ':'')+word;
  }
  lines.push(line);
  return lines;
}
function localGraph(){
  const p=current,x=78,w=296,h=119,gap=36;
  const indices=new Map(p.nodes.map((node,i)=>[node.id,i]));
  const top=i=>5+i*(h+gap);
  let svg=`<svg viewBox="0 0 397 ${top(p.nodes.length)-gap+6}" aria-label="${escapeText(p.title)} local proof graph">
    <defs><marker id="agent-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#00529b"/></marker></defs>`;
  let lane=0;
  for(const e of p.edges){
    const a=indices.get(e.source),b=indices.get(e.target);
    const incident=a===nodeIndex||b===nodeIndex;
    const y1=top(a)+h,y2=top(b);
    let d,labelX,labelY=(y1+y2)/2+4;
    if(b===a+1){
      d=`M${x+w/2} ${y1}L${x+w/2} ${y2}`;
      labelX=x+w/2+10;
    }else{
      const off=10+lane++*12;
      const start=y1-h/2+(b-a-2)*9, end=y2+h/2-(b-a-2)*9;
      d=`M${x} ${start}H${off}V${end}H${x}`;
      labelX=off+4;
      labelY=start+30+(b-a-2)*9;
    }
    svg+=`<path class="edge ${incident?'incident':'dim'}" d="${d}" marker-end="url(#agent-arrow)">
      <title>${e.id} · ${e.source}/${e.export} to ${escapeText(e.activity)}</title></path>
      ${incident?`<text x="${labelX}" y="${labelY}" class="edge-label">${e.id}</text>`:''}`;
  }
  p.nodes.forEach((n,i)=>{
    const y=top(i);
    svg+=`<g role="button" tabindex="0" class="local-node ${i===nodeIndex?'selected':''}" data-node="${i}" aria-pressed="${i===nodeIndex}" aria-label="${n.id} · ${escapeText(n.title)}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>
      <text x="${x+17}" y="${y+23}" class="id">${n.id} / V1 · ${n.exportId}</text>
      ${wrapTitle(n.title,30).map((line,j)=>`<text x="${x+17}" y="${y+48+j*17}" class="name">${escapeText(line)}</text>`).join('')}
      <text x="${x+17}" y="${y+105}" class="components-summary">${n.activities.length} ACTIVITIES · 5 COMPONENTS</text></g>`;
  });
  $('#local-graph').innerHTML=svg+'</svg>';
  document.querySelectorAll('[data-node]').forEach(el=>{
    el.onclick=()=>selectNode(Number(el.dataset.node),true);
    el.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        selectNode(Number(el.dataset.node),true);
        $(`[data-node="${nodeIndex}"]`).focus({preventScroll:true});
      }
    };
  });
}
function selectNode(i,updateHash=false){
  nodeIndex=Math.max(0,Math.min(i,current.nodes.length-1));
  const n=current.nodes[nodeIndex];
  localGraph();
  $('#step-status').textContent=`Agent ${nodeIndex+1} of ${current.nodes.length}`;
  $('#previous').disabled=nodeIndex===0;
  $('#next').disabled=nodeIndex===current.nodes.length-1;
  $('#node-detail').innerHTML=`<div class="node-kicker"><span>${current.id}.${n.id} / V1</span><span>Authored local obligation</span></div>
    <h2>${escapeText(n.title)}</h2><div class="role">${n.role}</div>
    <p class="field-title">Inputs &amp; assumptions</p><div class="node-input">${n.inputs}</div>
    <div class="component-rail">${Object.entries(n.components).map(([k,v])=>`<section class="component" data-initial="${k[0]}"><b>${k}</b>${v}</section>`).join('')}</div>
    <p class="rail-caption">The five components describe responsibilities within one agent and can be used in any order.</p>
    <p class="field-title">Mathematical activities</p>
    <ol class="activities">${n.activities.map((a,j)=>`<li><small>${n.id}.${j+1}</small> ${a}</li>`).join('')}</ol>
    ${n.studioActivities?`<details class="studio-summary"><summary>Studio summary · ${escapeText(n.studioTitle)}</summary><ol>${n.studioActivities.map(a=>`<li>${a}</li>`).join('')}</ol></details>`:''}
    <div class="export"><p class="field-title">Export ${n.exportId} / v1</p>${n.export}</div>
    <p class="field-title">Acceptance gate</p><div class="gate">${n.gate}</div>
    <details class="local-repair"><summary>Targeted repair &amp; affected consumers</summary>${n.repair}</details>`;
  if(updateHash)saveRoute();
}
function saveRoute(){
  history.replaceState(null,'',`#${current.id}/${current.nodes[nodeIndex].id}/${view}`);
}
function setTab(tab,updateHash=true){
  view=['agents','proof','example','repair'].includes(tab)?tab:'agents';
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===view)));
  document.querySelectorAll('.tab-panel').forEach(panel=>panel.hidden=panel.id!=='tab-'+view);
  if(updateHash)saveRoute();
}
function route(){
  const [id,nid,tab]=location.hash.slice(1).split('/');
  const project=projectById.get(id);
  $('#overview').hidden=!!project;
  $('#studio').hidden=!project;
  if(project){
    const same=current===project;
    if(!same)loadProject(project);
    selectNode(project.nodes.findIndex(n=>n.id===nid));
    setTab(tab,false);
    document.title=project.title+' · Mathverse';
    if(same&&nid&&view==='agents'){
      $('#node-detail').scrollIntoView({block:'start'});
      return;
    }
  }else{
    current=null;
    document.title=DATA.subject+' · Mathverse Proof Studio';
  }
  window.scrollTo(0,0);
}
$('#search').addEventListener('input',e=>renderCards(e.target.value));
$('#previous').onclick=()=>selectNode(nodeIndex-1,true);
$('#next').onclick=()=>selectNode(nodeIndex+1,true);
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
window.addEventListener('hashchange',route);
overview();
route();
