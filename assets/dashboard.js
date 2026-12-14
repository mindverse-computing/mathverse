/* All data comes from links and labels in the generated page. */
(() => {
  'use strict';
  const $ = (selector, root=document) => root.querySelector(selector);
  const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
  const setIcon = (button, name) => $('use',button).setAttribute('href','#i-'+name);
  const menu = $('#menu'), navigation = $('#navigation'), theme = $('#theme');

  function menuOpen(open) {
    navigation.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    setIcon(menu,open?'close':'menu');
    if (open) $('a',navigation).focus();
  }
  menu.addEventListener('click',()=>menuOpen(!navigation.classList.contains('open')));
  document.addEventListener('click',e=>{
    if (!menu.contains(e.target) && navigation.classList.contains('open')) menuOpen(false);
  });
  function setTheme(dark) {
    document.documentElement.classList.toggle('dark',dark);
    theme.setAttribute('aria-pressed',String(dark));
    setIcon(theme,dark?'sun':'moon');
    theme.title=dark?'Switch to light mode':'Switch to dark mode';
  }
  try { setTheme(localStorage.getItem('mathverse.dark')==='true'); } catch {}
  theme.addEventListener('click',()=>{
    const dark=!document.documentElement.classList.contains('dark');
    setTheme(dark);
    try { localStorage.setItem('mathverse.dark',String(dark)); } catch {}
  });
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) $('kbd').textContent='Ctrl K';

  // Directory and proof index use the same order and source links as the tree.
  const cards=$$('.subject-card'), groups=$$('.subject-group'), filters=$$('[data-branch]');
  const search=$('#subject-search'), sort=$('#sort');
  const clean = value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()
    .replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const words = value=>clean(value).split(' ');
  const matches = (terms,query)=>query.every(q=>terms.some(term=>term.startsWith(q)));
  const subjects=cards.map(card=>{
    const branch=card.closest('.subject-group');
    const name=card.dataset.title, title=$('h2',branch).textContent;
    return {
      name, title, card, row:card.closest('article'), grid:card.closest('.subject-grid'),
      url:card.getAttribute('href'), kind:'subject', terms:words(card.dataset.search),
      detail:'Atlas '+card.dataset.order.padStart(2,'0')+' · '+title, symbol:$('.symbol',branch)
    };
  });
  const proofs=subjects.flatMap(subject=>$$('[data-proof-id]',subject.card.closest('article')).map(link=>{
    const name=$('b',link).textContent;
    const id=link.dataset.proofId;
    return {
      name, url:link.getAttribute('href'), kind:'proof', detail:[id,subject.name,link.dataset.level].join(' · '),
      terms:words([name,id,link.dataset.level,link.dataset.indexTitle,subject.title,subject.name].join(' ')), symbol:subject.symbol
    };
  }));
  const library=[...subjects,...proofs];
  const alphabetical=$('#alphabetical');
  const byTitle=[...subjects].sort((a,b)=>a.name.localeCompare(b.name));
  let branch='all';
  function filterDirectory(){
    const query=words(search.value);
    // Move the same rows between the branch grids and a single A–Z list.
    // Disclosure state and proof links survive changes to the listing order.
    const sorted=sort.value==='alphabetical';
    if(sorted && alphabetical.hidden) alphabetical.append(...byTitle.map(s=>s.row));
    if(!sorted && !alphabetical.hidden) for(const {grid,row} of subjects)grid.append(row);
    alphabetical.hidden=!sorted;
    let count=0;
    for (const {card,row,terms} of subjects) {
      row.hidden=!(branch==='all'||card.dataset.category===branch)||!matches(terms,query);
      if (!row.hidden) count++;
    }
    for (const group of groups) {
      const n=group.querySelectorAll('.subject-row:not([hidden])').length;
      group.hidden=n===0;
      $('.group-count',group).textContent=n+' subject'+(n===1?'':'s');
    }
    for (const link of filters) link.setAttribute('aria-current',String(link.dataset.branch===branch));
    $('#result-count').textContent=count+' of '+subjects.length+' subjects';
    $('#clear').hidden=!search.value&&branch==='all'&&sort.value==='curriculum';
    $('#empty').hidden=count!==0;
  }
  search.addEventListener('input',filterDirectory);
  sort.addEventListener('change',filterDirectory);
  function clearDirectory(){
    sort.value='curriculum';
    goTo('subjects');
    search.focus({preventScroll:true});
  }
  $('#clear').addEventListener('click',clearDirectory);
  $('#empty-clear').addEventListener('click',clearDirectory);

  // Search subject names, regions, theorem titles and project IDs.
  const dialog=$('#search'), query=$('#query'), results=$('#results');
  let scope='all';
  function fillResults(){
    const keys=words(query.value), exact=clean(query.value);
    const list=library.filter(item=>(scope==='all'||item.kind===scope)&&matches(item.terms,keys));
    if(exact){
      const rank=item=>clean(item.name)===exact?0:clean(item.name).startsWith(exact)?1:clean(item.name).includes(exact)?2:3;
      list.sort((a,b)=>rank(a)-rank(b));
    }
    for (const button of $$('[data-scope]')) button.setAttribute('aria-pressed',String(button.dataset.scope===scope));
    $('#matches').textContent=list.length+' result'+(list.length===1?'':'s');
    results.replaceChildren();
    for (const item of list){
      const link=document.createElement('a'),label=document.createElement('span'),detail=document.createElement('small');
      link.className='result';
      link.href=item.url;
      label.textContent=item.name;
      detail.textContent=item.detail;
      label.append(detail);
      link.append(item.symbol.cloneNode(true),label,$('.subject-card .icon').cloneNode(true));
      results.append(link);
    }
    if(!list.length){
      const empty=document.createElement('p');
      empty.className='no-match';
      empty.textContent='No results. Try a subject or theorem name, or switch to All.';
      results.append(empty);
    }
    results.scrollTop=0;
  }
  function openSearch(nextScope){
    if (dialog.open) return;
    if(navigation.classList.contains('open')){menuOpen(false);menu.focus();}
    scope=nextScope;
    query.value='';
    fillResults();
    dialog.showModal();
    query.focus();
  }
  for (const button of $$('[data-action]')) button.addEventListener('click',()=>{
    if(button.dataset.action==='random'){
      location.href=proofs[Math.floor(Math.random()*proofs.length)].url;
    } else openSearch(button.dataset.action==='search'?'all':'proof');
  });
  query.addEventListener('input',fillResults);
  for(const button of $$('[data-scope]'))button.addEventListener('click',()=>{
    scope=button.dataset.scope;
    fillResults();
    query.focus();
  });
  $('#close-search').addEventListener('click',()=>dialog.close());
  results.addEventListener('click',event=>{if(event.target.closest('a')) dialog.close();});
  dialog.addEventListener('click',e=>{
    const rect=dialog.getBoundingClientRect();
    if (e.target===dialog&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)) dialog.close();
  });
  dialog.addEventListener('keydown',e=>{
    if (e.key==='Enter'&&e.target===query){
      e.preventDefault();
      $('.result',results)?.click();
    }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      const links=$$('.result',results);
      const index=links.indexOf(document.activeElement);
      (links[index+(e.key==='ArrowDown'?1:-1)]||query).focus();
    }
  });

  // Branch highlighting, map mode, zoom and pan. Links work without JS too.
  const map=$('.map'),frame=$('.map-scroll'),tree=$('.tree'),expand=$('#expand');
  const groupLinks=$$('[data-group]'),modes=$$('[data-mode]');
  function highlight(target){
    const key=target?.closest?.('[data-group]')?.dataset.group;
    for(const el of groupLinks) el.classList.toggle('lit',key===el.dataset.group);
  }
  const explore=$('#explore');
  explore.addEventListener('pointerover',e=>highlight(e.target));
  explore.addEventListener('pointerleave',()=>highlight(document.activeElement));
  explore.addEventListener('focusin',e=>highlight(e.target));
  explore.addEventListener('focusout',e=>highlight(e.relatedTarget));

  // On narrow screens the tree uses numbered leaves with a named preview below.
  const leaves=$$('.leaf',tree),preview=$('.leaf-preview a');
  let selected=0;
  function selectLeaf(index){
    leaves[selected].classList.remove('selected');
    selected=(index+leaves.length)%leaves.length;
    const leaf=leaves[selected];
    leaf.classList.add('selected');
    preview.href=leaf.getAttribute('href');
    $('small',preview).textContent=$('.number',leaf).textContent;
    $('span',preview).textContent=map.classList.contains('proofs')?leaf.dataset.proofName:leaf.dataset.name;
    preview.className=leaf.parentElement.classList.value.split(' ').find(name=>/^b\d+$/.test(name));
  }
  for(const btn of $$('[data-step]')) btn.addEventListener('click',()=>{
    selectLeaf(selected+Number(btn.dataset.step));
  });
  tree.addEventListener('click',e=>{
    const leaf=e.target.closest('.leaf');
    if(!leaf||!tree.classList.contains('compact')||!e.detail||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    selectLeaf(leaves.indexOf(leaf));
    preview.scrollIntoView({block:'nearest'});
  });
  function setMode(mode,index=selected){
    const proof=mode==='proofs';
    map.classList.toggle('proofs',proof);
    for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    for(const leaf of leaves){
      const label=proof?leaf.dataset.theorem:leaf.dataset.title;
      leaf.setAttribute('href',proof?leaf.dataset.proof:leaf.dataset.subject);
      leaf.setAttribute('aria-label',label);
      $('title',leaf).textContent=label;
    }
    selectLeaf(index);
    $('#tree-desc').textContent='Select a branch symbol to browse its subjects. The numbered leaves open '+
      (proof?'one featured theorem per subject.':'subject atlases.')+' The center returns home.';
  }
  for(const button of modes)button.addEventListener('click',()=>{
    setMode(button.dataset.mode);
    history.replaceState({...history.state,mode:button.dataset.mode},'');
  });

  let level=0, drag=null;
  function resize(){
    const width=frame.clientWidth,height=frame.clientHeight,size=Math.min(width,height);
    const compact=!level&&width<580;
    tree.classList.toggle('compact',compact);
    tree.setAttribute('viewBox',compact?'-299 -299 598 598':'-447 -442 894 884');
    const dimension=Math.max(size*(1+.45*level),790+(level-1)*165);
    tree.style.width=level?Math.max(dimension,width)+'px':'100%';
    tree.style.height=level?Math.max(dimension,height)+'px':'100%';
    frame.classList.toggle('zoomed',!!level);
    frame.scrollTo((frame.scrollWidth-width)/2,(frame.scrollHeight-height)/2);
    $('[data-zoom="-1"]').disabled=level===0;
    $('[data-zoom="1"]').disabled=level===4;
  }
  new ResizeObserver(resize).observe(frame);
  for(const btn of $$('[data-zoom]'))btn.addEventListener('click',()=>{
    level+=Number(btn.dataset.zoom);
    resize();
  });
  frame.addEventListener('pointerdown',e=>{
    if(level&&e.button===0&&e.pointerType==='mouse'){
      drag={x:e.clientX,y:e.clientY,left:frame.scrollLeft,top:frame.scrollTop};
    }
  });
  frame.addEventListener('dragstart',e=>{if(level)e.preventDefault();});
  frame.addEventListener('pointermove',e=>{
    if(!drag||!e.buttons)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!frame.hasPointerCapture(e.pointerId)){
      if(Math.hypot(dx,dy)<5)return;
      frame.setPointerCapture(e.pointerId);
    }
    frame.scrollTo(drag.left-dx,drag.top-dy);
  });
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,()=>{drag=null;});
  function setExpanded(active){
    map.classList.toggle('expanded',active);
    for(const el of $$('.skip,.site-header,.opening,.branch-key,#subjects,#how-to-read,.site-footer')) el.inert=active;
    expand.setAttribute('aria-pressed',String(active));
    expand.title=active?'Close tree':'Expand tree';
    expand.setAttribute('aria-label',expand.title);
    setIcon(expand,active?'close':'expand');
    level=0;
    resize();
    expand.focus({preventScroll:true});
  }
  expand.addEventListener('click',()=>setExpanded(!map.classList.contains('expanded')));
  document.addEventListener('keydown',e=>{
    if(dialog.open)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();openSearch('all');
    }
    if(e.key==='Escape'){
      if(map.classList.contains('expanded'))setExpanded(false);
      else if(navigation.classList.contains('open')){menuOpen(false);menu.focus();}
    }
  });

  // Preserve legacy branch links and native back/forward navigation.
  function showSection(hash,move){
    const category=groups.find(group=>group.id===hash);
    const section=category?'subjects':hash||'home';
    if(!['home','subjects','how-to-read'].includes(section))return;
    if(map.classList.contains('expanded')) setExpanded(false);
    if(section==='subjects'||section==='home'){
      branch=category?.id||'all';
      search.value='';
      filterDirectory();
    }
    if(section==='home'){
      level=0;
      resize();
      setMode(history.state?.mode||'subjects',0);
    }
    for(const el of $$('#navigation a')){
      if(el.hash==='#'+section)el.setAttribute('aria-current','location');
      else el.removeAttribute('aria-current');
    }
    if(move){
      const target=document.getElementById(section);
      target.focus({preventScroll:true});
      target.scrollIntoView();
      const current=$('.branch-nav [aria-current=true]');
      if(current)current.parentElement.scrollLeft=current.offsetLeft-current.parentElement.offsetLeft-12;
    }
  }
  function goTo(hash){
    if(location.hash==='#'+hash)history.replaceState(null,'','#'+hash);
    else history.pushState(null,'','#'+hash);
    showSection(hash,true);
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a');
    const href=link?.getAttribute('href');
    if(!href?.startsWith('#')||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    goTo(href.slice(1));
  });
  window.addEventListener('hashchange',()=>showSection(location.hash.slice(1),true));
  window.addEventListener('pageshow',e=>{
    if(e.persisted&&dialog.open)dialog.close();
  });
  if(location.hash&&location.hash!=='#home'){
    resize();
    setMode(history.state?.mode||'subjects');
  }
  showSection(location.hash.slice(1),Boolean(location.hash));
})();
