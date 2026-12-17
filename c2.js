function render(){
 svg.innerHTML='';
 const d=D();
 let currentPrefix='',parentDoc=state.doc;
 (state.editPath||[]).forEach(parentId=>{const parent=parentDoc.nodes.find(n=>n.id===parentId);if(parent){currentPrefix+=parent.name+'.';parentDoc=parent.sub||{nodes:[]};}});
 // Size the SVG to the model bounds; the surrounding viewport provides native x/y scrolling.
 let minX=0,minY=0,maxX=1000,maxY=700;
 d.nodes.forEach(n=>{const px=n.type==='process'?100:(n.type==='subsystem'?52:(n.boundary?72:70));const py=n.type==='process'?60:(n.type==='subsystem'?52:52);minX=Math.min(minX,n.x-px);maxX=Math.max(maxX,n.x+px);minY=Math.min(minY,n.y-py);maxY=Math.max(maxY,n.y+py);});
 d.texts.forEach(x=>{minX=Math.min(minX,x.x-20);maxX=Math.max(maxX,x.x+260);minY=Math.min(minY,x.y-30);maxY=Math.max(maxY,x.y+40);});
 canvasOffsetX=90-minX*ui.zoom;canvasOffsetY=70-minY*ui.zoom;
 const viewport=svg.parentElement;
 const diagramWidth=Math.max(1200,viewport?viewport.clientWidth:0,maxX*ui.zoom+canvasOffsetX+100);
 const diagramHeight=Math.max(800,viewport?viewport.clientHeight:0,maxY*ui.zoom+canvasOffsetY+100);
 svg.style.setProperty('--diagram-width',Math.ceil(diagramWidth)+'px');svg.style.setProperty('--diagram-height',Math.ceil(diagramHeight)+'px');
 const defs=el('defs',{});
 if(ui.grid){const pat=el('pattern',{id:'gridp',width:'20',height:'20',patternUnits:'userSpaceOnUse'});pat.appendChild(el('path',{d:'M20 0H0V20',fill:'none',stroke:'#e8e8e8','stroke-width':'1'}));defs.appendChild(pat);}
 const marker=el('marker',{id:'arrow',viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'6',markerHeight:'6',orient:'auto'});marker.appendChild(el('path',{d:'M0,0 L10,5 L0,10 z',fill:'#333'}));defs.appendChild(marker);svg.appendChild(defs);
 const world=el('g',{transform:'translate('+canvasOffsetX+','+canvasOffsetY+') scale('+ui.zoom+')'});
 if(ui.grid)world.appendChild(el('rect',{x:0,y:0,width:'10000',height:'10000',fill:'url(#gridp)'}));
 const internal=d.nodes.filter(n=>!(n.type==='stock'&&n.boundary));
 let bx0=Infinity,by0=Infinity,bx1=-Infinity,by1=-Infinity;
 internal.forEach(n=>{const px=n.type==='process'?100:(n.type==='subsystem'?52:70),py=n.type==='process'?60:(n.type==='subsystem'?52:52);bx0=Math.min(bx0,n.x-px);by0=Math.min(by0,n.y-py);bx1=Math.max(bx1,n.x+px);by1=Math.max(by1,n.y+py);});
 if(internal.length){
  world.appendChild(el('rect',{x:bx0,y:by0,width:bx1-bx0,height:by1-by0,fill:'none',stroke:'#888','stroke-dasharray':'6 4','stroke-width':1.5}));
  const bt=el('text',{x:bx0+6,y:by0+14,'font-size':'12',fill:'#555'});bt.textContent=esc(state.modelName)+' \u2014 '+curP();world.appendChild(bt);
  let sumImp=0,sumExp=0,sumD=0;
  d.flows.forEach(f=>{const k=flowKind(f);const v=flowValue(f,state.activeLayer);if(k==='import')sumImp+=v;if(k==='export')sumExp+=v;});
  d.nodes.filter(n=>n.type==='stock'&&!n.boundary).forEach(n=>{const ld=n.pd[curP()][state.activeLayer];if(ld)sumD+=(ld.end.value||0)-(ld.start.value||0);});
  const layer=state.layers.find(l=>l.id===state.activeLayer);
  const sf=scaleFactor();
  const leg=el('text',{x:bx0+6,y:by1-6,'font-size':'11',fill:'#555'});
  leg.textContent='\u03a3 imports: '+(+(sumImp/sf).toFixed(4))+' | \u03a3 exports: '+(+(sumExp/sf).toFixed(4))+' | \u03a3 stock change: '+(+(sumD/sf).toFixed(4))+(sf!==1?' (scaled by '+esc(state.scaling.unit||'basis')+' / '+sf+')':'');
  world.appendChild(leg);
  const lg=el('text',{x:bx0+6,y:by1-22,'font-size':'11',fill:'#777'});
  lg.textContent='Layer: '+esc(layer?layer.name:'')+' ('+esc(layer?layer.unit:'')+') \u2014 '+(ui.displayMode==='calculated'?'calculated':'entered')+' values'+(ui.unitMode==='display'&&layer?' \u2014 display unit '+esc(layer.dispUnit||''):'')+(state.scaling&&state.scaling.mode!=='none'?' \u2014 scaling: '+esc(state.scaling.unit||'')+' \u00f7 '+sf:'');
  world.appendChild(lg);
 }
 const GRID=20;
 const snapRoute=v=>Math.round(v/GRID)*GRID;
 const compactPoints=points=>points.filter((p,i)=>i===0||p.x!==points[i-1].x||p.y!==points[i-1].y);
 const routePoints=(p1,p2,routing)=>{
  const aligned=Math.abs(p1.x-p2.x)<0.001||Math.abs(p1.y-p2.y)<0.001;
  if(routing==='straight'&&aligned)return [p1,p2];
  if(Math.abs(p2.x-p1.x)>=Math.abs(p2.y-p1.y)){
   const elbowX=snapRoute((p1.x+p2.x)/2);
   return compactPoints([p1,{x:elbowX,y:p1.y},{x:elbowX,y:p2.y},p2]);
  }
  const elbowY=snapRoute((p1.y+p2.y)/2);
  return compactPoints([p1,{x:p1.x,y:elbowY},{x:p2.x,y:elbowY},p2]);
 };
 d.flows.forEach(f=>{
  const a=getNode(f.from),b=getNode(f.to);if(!a||!b)return;
  const p1=anchorPt(a,b),p2=anchorPt(b,a),points=routePoints(p1,p2,f.routing||'straight');
  const kind=flowKind(f);
  const col=isSelected('flow',f.id)?'#e67e22':(kind==='import'?'#2563eb':kind==='export'?'#16a34a':'#333');
  const pointString=points.map(p=>p.x+','+p.y).join(' ');
  const shape=el('polyline',{points:pointString,fill:'none',stroke:col,'stroke-width':2,'stroke-linecap':'square','stroke-linejoin':'miter','marker-end':'url(#arrow)',class:'flow'});
  shape.addEventListener('click',e=>{e.stopPropagation();select({kind:'flow',id:f.id},e.ctrlKey||e.metaKey);});
  world.appendChild(shape);
  const dd=f.pd[curP()][state.activeLayer],vn=vname(f,state.activeLayer);
  const rawValue=dd?((ui.displayMode==='calculated'&&state.lastResult&&state.lastResult.variables_value&&state.lastResult.variables_value[vn]!==undefined)?state.lastResult.variables_value[vn]:dd.value):null;
  const valueLabel=rawValue==null?'?':Number(rawValue).toLocaleString('de-AT',{maximumFractionDigits:1});
  const code=(f.name.match(/^F\d+/)||[f.name])[0],mx=(p1.x+p2.x)/2+(f.lx||0),my=(p1.y+p2.y)/2+(f.ly||0);
  const mid=el('g',{class:'flowlabel'}),flowTitle=el('title',{});flowTitle.textContent=f.name+(dd?' — '+valueLabel+' '+(dd.unit||''):'');mid.appendChild(flowTitle);
  const nameText=el('text',{x:mx,y:my-13,'font-size':'10','font-family':'Arial, sans-serif','font-weight':'600','text-anchor':'middle',fill:'#111'});nameText.textContent=code;mid.appendChild(nameText);
  const rx=Math.max(15,valueLabel.length*3.5);mid.appendChild(el('ellipse',{cx:mx,cy:my,rx,ry:9.5,fill:'#fff',stroke:'#222','stroke-width':0.8}));
  const valueText=el('text',{x:mx,y:my+3.5,'font-size':'10','font-family':'Arial, sans-serif','text-anchor':'middle',fill:'#111'});valueText.textContent=valueLabel;mid.appendChild(valueText);
  mid.addEventListener('click',e=>{e.stopPropagation();select({kind:'flow',id:f.id},e.ctrlKey||e.metaKey);});
  mid.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation();const start=toWorld(e),baseX=f.lx||0,baseY=f.ly||0;const mv=ev=>{const w=toWorld(ev);f.lx=baseX+(w.x-start.x);f.ly=baseY+(w.y-start.y);render();};const up=()=>{window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up);save();};window.addEventListener('mousemove',mv);window.addEventListener('mouseup',up);});world.appendChild(mid);
 });
 const wrapLabel=(value,limit)=>{const words=String(value||'').split(/\s+/),lines=[];let line='';words.forEach(word=>{if(!line)line=word;else if((line+' '+word).length<=limit)line+=' '+word;else{lines.push(line);line=word;}});if(line)lines.push(line);return lines.slice(0,3);};
 const addLabel=(parent,value,limit,yTop,fontSize,lineHeight)=>{const lines=wrapLabel(value,limit),tx=el('text',{'text-anchor':'middle','font-size':fontSize,'font-family':'Arial, sans-serif',fill:'#111'});lines.forEach((line,i)=>{const span=el('tspan',{x:0,y:yTop+i*lineHeight});span.textContent=line;tx.appendChild(span);});parent.appendChild(tx);return tx;};
 d.nodes.forEach(n=>{
  const g=el('g',{class:'node'+(isSelected('node',n.id)?' selected':''),transform:'translate('+n.x+','+n.y+')'});
  if(n.type==='process'){
   g.appendChild(el('rect',{x:-80,y:-40,width:160,height:80,fill:'#fff',stroke:'#222','stroke-width':1.5,class:'node-shape'}));
   addLabel(g,(n.noBalance?'['+captionOf(n)+']':captionOf(n)),23,-5,11,14);
  }else if(n.type==='subsystem'){
   g.appendChild(el('rect',{x:-40,y:-40,width:80,height:80,rx:2,fill:'#fff',stroke:'#1d4ed8','stroke-width':1.7,class:'node-shape'}));addLabel(g,captionOf(n),13,-3,10,12);
  }else if(n.boundary){
   g.appendChild(el('circle',{r:20,fill:'#fff',stroke:'#222','stroke-width':1.4,class:'node-shape'}));
   const isImport=d.flows.some(f=>f.from===n.id&&flowKind(f)==='import');
   const marker=el('text',{'text-anchor':'middle',dy:'4','font-size':'11','font-family':'Arial, sans-serif','font-weight':'700',fill:'#111'});marker.textContent=isImport?'I':'E';g.appendChild(marker);addLabel(g,captionOf(n),17,34,10,11);
  }else{
   g.appendChild(el('rect',{x:-60,y:-40,width:120,height:80,fill:'#fff',stroke:'#222','stroke-width':1.5,class:'node-shape'}));
   g.appendChild(el('line',{x1:-60,y1:8,x2:60,y2:8,stroke:'#222','stroke-width':0.9,class:'node-detail'}));addLabel(g,captionOf(n),18,-15,9.5,11);
   const layer=state.layers.find(l=>l.id===state.activeLayer);
   const stockKey=currentPrefix+n.name+'_end__'+state.activeLayer+'__'+curP();
   const stockResults=state.lastResult&&state.lastResult.variables_value;
   const solvedStock=stockResults&&stockResults[stockKey]!==undefined?stockResults[stockKey]:null;
   const stockUnit=layer?(layer.dispUnit||String(layer.unit||'').replace(/\\/a$/,'')):'';
   const stockText=solvedStock===null?'Lager':Number(solvedStock).toLocaleString('de-AT',{maximumFractionDigits:2})+(stockUnit?' '+stockUnit:'');
   const stockLabel=el('text',{x:0,y:31,'text-anchor':'middle','font-size':'10','font-family':'Arial, sans-serif',fill:'#222'});stockLabel.textContent=stockText;g.appendChild(stockLabel);
  }
  if((n.type==='process'||n.type==='subsystem')&&!n.noBalance){
   let coarse=0;
   d.flows.forEach(f=>{if(f.to===n.id){const dd=f.pd[curP()][state.activeLayer];if(dd&&(dd.type==='measured'||dd.type==='fixed'))coarse+=(+dd.value||0);}});
   d.flows.forEach(f=>{if(f.from===n.id){const dd=f.pd[curP()][state.activeLayer];if(dd&&(dd.type==='measured'||dd.type==='fixed'))coarse-=(+dd.value||0);}});
   if(Math.abs(coarse)>1e-9){const ct=el('text',{x:0,y:43,'text-anchor':'middle','font-size':'9','font-family':'Arial, sans-serif',fill:'#b91c1c'});ct.textContent='Δ '+(+coarse.toFixed(2));g.appendChild(ct);}
  }
  g.addEventListener('dblclick',e=>{e.preventDefault();if(n.type==='subsystem')enterSubsystem(n.id);});
  g.addEventListener('mousedown',e=>{
   e.preventDefault();e.stopPropagation();
   if(state.mode==='connect'){if(!state.connectFrom){state.connectFrom=n.id;}else{addFlow(state.connectFrom,n.id);state.connectFrom=null;state.mode='select';setModeButtons();}return;}
   if(!isSelected('node',n.id))select({kind:'node',id:n.id},e.ctrlKey||e.metaKey);
   else if(e.ctrlKey||e.metaKey)select({kind:'node',id:n.id},true);
   const snapshot=JSON.stringify(state.doc);
   const start=toWorld(e);const offs=state.sel.filter(s=>s.kind==='node').map(s=>{const nn=getNode(s.id);return {id:s.id,dx:start.x-nn.x,dy:start.y-nn.y};});
   const move=ev=>{const w=toWorld(ev);offs.forEach(o=>{const nn=getNode(o.id);if(nn){nn.x=w.x-o.dx;nn.y=w.y-o.dy;}});render();};
   const up=()=>{window.removeEventListener('mousemove',move);window.removeEventListener('mouseup',up);
    if(ui.snap){state.sel.filter(s=>s.kind==='node').forEach(s=>{const nn=getNode(s.id);if(nn){nn.x=Math.round(nn.x/20)*20;nn.y=Math.round(nn.y/20)*20;}});}
    state.undoStack.push(snapshot);state.redoStack=[];save();renderAll();};
   window.addEventListener('mousemove',move);window.addEventListener('mouseup',up);
  });
  world.appendChild(g);
 });
 d.texts.forEach(x=>{
  const g=el('g',{class:'node'+(isSelected('text',x.id)?' selected':''),transform:'translate('+x.x+','+x.y+')'});
  const tx=el('text',{'font-size':'13',fill:'#333'});tx.textContent=esc(x.text);g.appendChild(tx);
  g.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation();select({kind:'text',id:x.id});const start=toWorld(e);const ox=x.x-start.x,oy=x.y-start.y;const mv=ev=>{const w=toWorld(ev);x.x=w.x+ox;x.y=w.y+oy;render();};const up=()=>{window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up);save();};window.addEventListener('mousemove',mv);window.addEventListener('mouseup',up);});
  world.appendChild(g);
 });
 svg.appendChild(world);
 renderCrumb();
}
function exportSvg(){
 const s=new XMLSerializer().serializeToString(svg);
 const doc='<?xml version="1.0" encoding="UTF-8"?>\n'+s;
 download((state.modelName||'diagram').replace(/\W+/g,'_')+'.svg',doc,'image/svg+xml');
 traceMsg('info','Diagram exported as SVG.');
}
function exportPng(){
 const s=new XMLSerializer().serializeToString(svg);
 const img=new Image();
 img.onload=()=>{
  const cv=document.createElement('canvas');
  cv.width=svg.clientWidth*2;cv.height=svg.clientHeight*2;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
  ctx.drawImage(img,0,0,cv.width,cv.height);
  cv.toBlob(blob=>{
   const a=document.createElement('a');
   a.href=URL.createObjectURL(blob);
   a.download=(state.modelName||'diagram').replace(/\W+/g,'_')+'.png';
   a.click();
   traceMsg('info','Diagram exported as PNG.');
  },'image/png');
 };
 img.onerror=()=>{traceMsg('warning','PNG export failed (SVG-to-image conversion not supported). Use SVG export instead.');};
 img.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(s)));
}
function renderCrumb(){
 const c=document.getElementById('crumb');
 if(!state.editPath.length){c.style.display='none';c.innerHTML='';return;}
 let d=state.doc;const names=['System'];
 state.editPath.forEach(id=>{const n=d.nodes.find(x=>x.id===id);names.push(n?n.name:'?');if(n&&n.sub)d=n.sub;});
 c.style.display='block';
 c.innerHTML='<button id="crumbBack">\u25c0 Back</button>'+names.map(n=>esc(n)).join(' / ');
 document.getElementById('crumbBack').onclick=exitSubsystem;
}
function renderExplorer(){
 const ex=document.getElementById('explorer');const d=D();
 let h='<div class="row'+(state.sel.length?'':' sel')+'"><b>'+esc(state.modelName)+'</b></div>';
 d.nodes.forEach(n=>{
  const ins=d.flows.filter(f=>f.to===n.id),outs=d.flows.filter(f=>f.from===n.id);
  const open=state.expanded[n.id];
  h+='<div class="row'+(isSelected('node',n.id)?' sel':'')+'" data-x="node" data-id="'+n.id+'"><span class="arr" data-a="'+n.id+'">'+(open?'\u25be':'\u25b8')+'</span>'+esc(n.name)+' <small>('+n.type+')</small>'+(n.type==='subsystem'?' <span class="arr" data-e="'+n.id+'" title="Edit subsystem">\u2198</span>':'')+'</div>';
  if(open){ins.forEach(f=>{h+='<div class="row sub'+(isSelected('flow',f.id)?' sel':'')+'" data-x="flow" data-id="'+f.id+'">\u2190 '+esc(f.name)+'</div>';});outs.forEach(f=>{h+='<div class="row sub'+(isSelected('flow',f.id)?' sel':'')+'" data-x="flow" data-id="'+f.id+'">\u2192 '+esc(f.name)+'</div>';});}
 });
 d.texts.forEach(x=>{h+='<div class="row'+(isSelected('text',x.id)?' sel':'')+'" data-x="text" data-id="'+x.id+'">\ud83d\udcdd '+esc(x.text)+'</div>';});
 ex.innerHTML=h;
 ex.querySelectorAll('.row').forEach(r=>{
  r.onclick=ev=>{
   const enter=ev.target.dataset.e;
   if(enter){enterSubsystem(enter);return;}
   const arr=ev.target.dataset.a;
   if(arr){state.expanded[arr]=!state.expanded[arr];renderExplorer();return;}
   if(r.dataset.x==='node')select({kind:'node',id:r.dataset.id},ev.ctrlKey||ev.metaKey);
   else if(r.dataset.x==='flow')select({kind:'flow',id:r.dataset.id},ev.ctrlKey||ev.metaKey);
   else if(r.dataset.x==='text')select({kind:'text',id:r.dataset.id});
   else select(null);
  };
 });
}
function renderStatic(){
 document.querySelectorAll('[data-i18n]').forEach(e=>{e.textContent=t(e.dataset.i18n);});
 const ls=document.getElementById('layerSelect');ls.innerHTML=state.layers.map(l=>'<option value="'+l.id+'"'+(l.id===state.activeLayer?' selected':'')+'>'+esc(l.name)+(l.calc===false?' (no calc)':'')+'</option>').join('');
 const ps=document.getElementById('periodSelect');if(ps)ps.innerHTML=periodList().map(p=>'<option value="'+p+'"'+(p===state.activePeriod?' selected':'')+'>'+p+'</option>').join('');
 document.getElementById('tbDisplay').textContent=t(ui.displayMode==='entered'?'entered':'calculated');
 document.getElementById('tbUnitsMode').textContent='Units: '+(ui.unitMode==='entered'?'entered':'display');
 document.getElementById('tbGrid').style.fontWeight=ui.grid?'bold':'normal';
 document.getElementById('tbSnap').style.fontWeight=ui.snap?'bold':'normal';
 document.getElementById('miCaption').textContent='Caption: '+ui.captionType;
 document.getElementById('miSubgoods').textContent='Use subgood layers: '+(state.subgoods?'on':'off');
}
