import {passengerView,chooseCar} from './passenger.js'
import {maps,activeMap,landmarkView} from './city.js'
import {beginWalk,stepWalk,frameWalk} from './walk.js'
import {itinerary,frameRide} from './ride.js'
import {World,model,mood} from './view.js'
import {harbor,empty} from './district.js'
import {Session,draw,stroke,drag,snap,bendLimit} from './session.js'
import {infill,parsePlan,title,height,clamp,isRoad,isBlock,brush,stretch,PI,conflict,path,pathPoint,group,sizes} from './plan.js'
import {initArt,$,toolbox,controls,first,inspect,grips,say,lightLabel,dialog,help} from './ui.js'
import {remove} from './geo.js'

initArt()
const canvas=$('world')
let w,storage
try{storage=localStorage}catch{}
try{w=new World(canvas)}catch(err){
  $('progress').textContent='请用支持 WebGL 2 的浏览器，并开启硬件加速。'
  throw err
}
const query=new URLSearchParams(location.search)
const workspace=activeMap(query.get('map'),document.body.dataset.city)
const night=document.body.dataset.city==='night'&&workspace==='city'
const slot=maps[workspace]
const db=new Session(storage,slot.load,slot.plan)
const picker=$('workspace')
picker.value=workspace
try{
  if(workspace!=='city'||storage?.getItem(maps.classic.plan)||storage?.getItem(maps.district.plan)){
    picker.hidden=false;$('workspaceLabel').hidden=true
  }
}catch{}
picker.onchange=()=>{
  const url=new URL(location.href)
  url.searchParams.set('map',picker.value)
  location.assign(url)
}
let pickedRoad=null
let tool='select',kind=null,selected=null,copy=null,orbit=false,space=false,pointer=null,pinch=null,flight=false
let ghost=null,invalid='',previewRow=[],params={},hover=null,active=new Map(),cacheTool={}
let update=true,t=0,exitTimer,now=performance.now(),lastRender=0
const manual=new URLSearchParams(location.search).has('check')
const cameraKey=night?'cityloom.view.night.v1':slot.view
let cameraTimer
function storeView(){
  if(manual||flight||w.flat)return
  try{
    storage?.setItem(cameraKey,JSON.stringify([w.target.x,w.target.y,w.target.z,w.radius,w.yaw,w.pitch,w.mood]))
  }catch{}
}
function restoreView(){
  if(manual)return
  try{
    let v=JSON.parse(storage?.getItem(cameraKey))
    if(!Array.isArray(v)||v.length!==7||!v.every(Number.isFinite)||!Number.isInteger(v[6])||v[6]<0||v[6]>2)return
    w.target.fromArray(v);w.radius=v[3];w.yaw=v[4];w.pitch=v[5];w.camera()
    w.lighting(v[6]);lightLabel(v[6])
  }catch{}
}
window.addEventListener('pagehide',storeView)
function dirty(){update=true}
function object(){return db.object(selected)}
function viewUpdate(){
  $('compass').firstElementChild.style.transform='rotate('+(-w.yaw)+'rad)'
  if(!flight&&!manual){clearTimeout(cameraTimer);cameraTimer=setTimeout(storeView,300)}
  if(selected)grips(w,ghost||object())
  dirty()
}
w.onCamera=viewUpdate
function refresh(){
  $('cityName').textContent=db.plan.name
  $('undo').disabled=!db.past.length;$('redo').disabled=!db.future.length
  $('saved').textContent=db.problem?'请导出保存':'本机自动保存'
  toolbox(tool,kind,object(),copy,db.list)
  inspect(object());grips(w,object());w.outline(object())
  canvas.className=tool==='select'?'':'drawing'
  $('orbit').classList.toggle('on',orbit)
  dirty()
}
function eraseGhost(){
  ghost=null;invalid='';w.guides.visible=false
  w.preview(null);w.outline(object());$('measure').hidden=true
  previewRow.forEach(remove);previewRow=[]
  if(object())showValues(object())
  grips(w,object());dirty()
}
function setTool(key,next=cacheTool[key]||first(key),id=null){
  eraseGhost();orbit=false;tool=key;kind=next;selected=id;copy=null
  cacheTool[key]=kind
  refresh()
}
function sync(id=null,keep=false){
  eraseGhost()
  w.sync(db.list)
  if(!keep)setTool('select',null,id)
  else refresh()
  if(db.problem)say(db.problem)
}
function commit(items,keep=false){
  if(!items?.length)return
  if(db.list.length+items.filter(i=>!db.object(i.id)).length>1500){eraseGhost();say('当前地图最多放置 1500 个对象');return}
  const fresh=items.filter(o=>isBlock(o)&&!db.object(o.id))
  if(!db.change(items)){eraseGhost();refresh();if(db.problem)say(db.problem);return}
  sync(keep?null:items[0].id,keep)
  if(!manual&&fresh.length)w.grow(fresh,t)
  if(!keep)reveal(items[0])
}
function reveal(o){
  const p=isRoad(o)?pathPoint(o,.5):o
  if(w.flat){
    const a=w.screen(p)
    if(innerWidth<651&&innerHeight>innerWidth){
      if(a.y>innerHeight*.435||a.y<93||a.x<58||a.x>innerWidth-62){
        w.target.set(p.x,0,p.z)
        w.target.x+=Math.sin(w.yaw)*w.radius*.14;w.target.z+=Math.cos(w.yaw)*w.radius*.14
        w.camera()
      }
    }else if(a.x<288||a.x>innerWidth-89||a.y>innerHeight-133||a.y<91){
      w.target.set(p.x,0,p.z);w.camera()
    }
    return
  }
  const q=w.screen(p),top=w.screen(p,isRoad(o)?0:height(o))
  if(innerWidth<651&&innerHeight>innerWidth){
    if(q.y>innerHeight*.465||top.y<79||q.x<50||q.x>innerWidth-50){
      const high=isRoad(o)?0:height(o)
      w.radius=Math.max(w.radius,(high+3)*3.45)
      w.target.set(p.x,high*.51,p.z)
      const offset=w.radius*.154/Math.max(.43,Math.sin(w.pitch))
      w.target.x+=Math.sin(w.yaw)*offset
      w.target.z+=Math.cos(w.yaw)*offset
      w.camera()
    }
  }else if(q.x<288||q.x>innerWidth-86||q.y>innerHeight-119||top.y<42){
    if(!isRoad(o))w.radius=Math.max(w.radius,(height(o)+2)*2.22)
    w.target.set(p.x,isRoad(o)?1:height(o)*.47,p.z)
    w.camera()
  }
}
function patch(props){
  const o=object()
  if(!o)return
  const q={...o,...props}
  if(isBlock(q)){
    const [a,b]=sizes(q)
    q.w=Math.max(q.w,a);q.d=Math.max(q.d,b)
  }
  if(isRoad(q))q.bend=clamp(q.bend,-bendLimit(q),bendLimit(q))
  const err=conflict(q,db.list)
  if(err){eraseGhost();say(err);refresh();return}
  commit([q])
}
function history(forward){
  if(db.travel(forward)){sync();say(forward?'已重做':'已撤销')}
}
function erase(id){
  if(db.erase(id))sync(null,tool==='erase')
}
function action(cmd){
  const o=object()
  if(!o)return
  switch(cmd){
    case 'trash':erase(o.id);break
    case 'close':setTool('select');break
    case 'rotate':if(!isRoad(o))patch({yaw:Math.atan2(Math.sin(o.yaw+PI/2),Math.cos(o.yaw+PI/2))});break
    case 'walk':if(isRoad(o))tour(true,o,true);break
    case 'ride':if(isRoad(o))tour(true,o);break
    case 'passenger':if(isRoad(o))board(o);break
    case 'infill':{
      const lots=infill(o,db.list,db.next)
      if(!lots.length){say('道路两侧没有足够的空地');return}
      if(db.list.length+lots.length>1500){say('地图容量不足');return}
      if(!db.change(lots)){say(db.problem);return}
      sync(o.id);if(!manual)w.grow(lots,t)
      say('新建 '+lots.length+' 栋 · 可逐栋改造或一次撤销')
      break
    }
    case 'bend':patch({bend:0});break
    case 'clone':if(!isRoad(o)){setTool(group(o.kind),o.kind);copy=o;refresh()}break
    case 'focus':{
      let pos=isRoad(o)?pathPoint(o,.5):o
      let h=isRoad(o)?0:height(o)
      w.target.set(pos.x,h*.44,pos.z)
      const size=isRoad(o)?Math.hypot(o.x-o.u,o.z-o.v):Math.max(o.w*1.36,o.d*1.36,w.flat?0:h)
      w.radius=clamp(size*2.52,14,174)
      w.pitch=Math.max(.43,w.pitch)
      w.camera();reveal(o);break
    }
  }
}
function describe(q){
  if(isRoad(q))return title(q.kind)+' · '+Math.round(path(q).at(-1).s)+' 格'
  return title(q.kind)+(stretch(q)?'  '+q.w+' × '+q.d:'')+(isBlock(q)?'  ·  '+q.floors+' 层':'')
}
function preview(o,x,y,row=null){
  invalid=conflict(o,db.list)
  ghost=o
  if(row?.length){
    invalid=''
    if(JSON.stringify(params.row)!==JSON.stringify(row)||!previewRow.length){
      previewRow.forEach(remove)
      previewRow=row.slice(1).map(q=>{const m=model(q,w.mat);w.scene.add(m);return m})
      params.row=row
    }
    ghost=row[0]
  }else{previewRow.forEach(remove);previewRow=[]}
  w.preview(ghost,!!invalid)
  w.outline(ghost,!!invalid)
  if(selected){
    grips(w,ghost)
    if(pointer)showValues(ghost)
  }
  if(x!=null){
    const el=$('measure')
    el.textContent=invalid||(row?.length?title(o.kind)+' × '+row.length:describe(ghost))
    el.className=invalid?'error':''
    el.hidden=false
    el.style.left=clamp(x+16,10,innerWidth-el.offsetWidth-8)+'px'
    el.style.top=clamp(y-54,60,innerHeight-70)+'px'
  }
  dirty()
}
function showValues(o){
  for(const el of $('inspector').querySelectorAll('input[data-key]')){
    const key=el.dataset.key
    if(!(key in o))continue
    const value=Math.round(o[key]*(key==='yaw'?180/PI:1)*100)/100
    el.value=value
    el.style.setProperty('--pos',(value-el.min)*100/(el.max-el.min||1)+'%')
    $('v-'+key).textContent=value+el.dataset.unit
  }
}
function displayGrid(p){
  w.guides.visible=true
  w.guides.position.set(Math.round(p.x),.029,Math.round(p.z))
}
function inspectorClick(e){
  let el=e.target.closest('button')
  if(!el)return
  if(el.dataset.cmd)action(el.dataset.cmd)
  if(el.dataset.prop){
    let {prop,value}=el.dataset
    patch({[prop]:prop==='color'?Number(value):value})
  }
}
$('inspector').onclick=inspectorClick
const readSlider=el=>({[el.dataset.key]:Number(el.value)*(el.dataset.key==='yaw'?PI/180:1)})
$('inspector').oninput=e=>{
  let el=e.target
  if(!el.dataset.key)return
  el.style.setProperty('--pos',(el.value-el.min)*100/(el.max-el.min||1)+'%')
  $('v-'+el.dataset.key).textContent=el.value+el.dataset.unit
  preview({...object(),...readSlider(el)})
}
$('inspector').onchange=e=>{if(e.target.dataset.key)patch(readSlider(e.target))}
$('tools').onclick=e=>{let k=e.target.closest('[data-tool]')?.dataset.tool;if(k)setTool(k)}
$('choices').onclick=e=>{let k=e.target.closest('[data-kind]')?.dataset.kind;if(k)setTool(group(k),k)}
function resetMotion(){
  pointer=null;pinch=null;active.clear();eraseGhost()
  canvas.className=tool==='select'?'':'drawing'
}
function two(){
  const [a,b]=[...active.values()]
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,dist:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)),angle:Math.atan2(b.y-a.y,b.x-a.x)}
}
function down(e){
  if(e.button>2||flight)return
  hover=null
  let x=e.clientX,y=e.clientY,p=w.at(x,y),handle=e.target.closest('[data-grip]')?.dataset.grip
  active.set(e.pointerId,{x,y})
  e.currentTarget.setPointerCapture(e.pointerId)
  if(active.size>=2){
    if(!pinch)pinch={...two(),radius:w.radius,yaw:w.yaw,pitch:w.pitch}
    pointer=null;eraseGhost();return
  }
  let mode,hit
  if(handle)mode=handle
  else if(e.button===2||orbit&&!space||e.ctrlKey)mode='orbit'
  else if(e.button===1||space)mode='pan'
  else if(tool==='select'||tool==='erase'){
    hit=w.pick(x,y)
    mode=tool==='erase'?'erase':hit&&hit.id===selected?'move':'pan'
  }else mode='create'
  if((!p||Math.hypot(p.x,p.z)>185)&&!['orbit','pan','up'].includes(mode)){
    active.clear();eraseGhost();say('请在地图范围内操作');return
  }
  const base=object(),unit=w.flat?8:base?Math.abs(w.screen(base,.86).y-w.screen(base,0).y):0
  pointer={x,y,p,id:e.pointerId,mode,hit,base,unit,moved:false,yaw:w.yaw,pitch:w.pitch,target:w.target.clone(),elev:hit?.hit.y||0}
  if(mode==='create'||mode==='move'||handle){if(p)displayGrid(p)}
  if(mode==='pan'||mode==='orbit')canvas.className='grabbing'
  dirty()
}
function lengthLimit(a,b){return Math.hypot(a.x-b.x,a.z-b.z)>340}
function move(e){
  let x=e.clientX,y=e.clientY
  if(active.has(e.pointerId))active.set(e.pointerId,{x,y})
  if(pinch){
    if(active.size<2)return
    let h=two()
    w.radius=pinch.radius*pinch.dist/h.dist
    w.yaw=pinch.yaw+(h.angle-pinch.angle)
    w.pitch=pinch.pitch+(h.y-pinch.y)*.004
    w.camera()
    return
  }
  const a=pointer
  if(!a||e.pointerId!==a.id){
    if(e.pointerType==='mouse'&&e.target===canvas&&!active.size&&!flight){
      hover={x,y,fine:e.altKey}
      if(manual)hoverFrame()
    }
    return
  }
  let dx=x-a.x,dy=y-a.y
  if(!a.moved&&Math.hypot(dx,dy)<(e.pointerType==='touch'?7:4))return
  a.moved=true
  if(a.mode==='orbit'){
    w.yaw=a.yaw-dx*.006;w.pitch=a.pitch+dy*.005;w.camera();return
  }
  if(a.mode==='pan'){
    let dx1=-dx*w.radius*.636/innerHeight,dz1=-dy*w.radius*.636/innerHeight/Math.max(.25,Math.sin(w.pitch))
    w.target.copy(a.target);w.target.x+=dx1*Math.cos(w.yaw)+dz1*Math.sin(w.yaw)
    w.target.z+=-dx1*Math.sin(w.yaw)+dz1*Math.cos(w.yaw)
    w.camera();return
  }
  if(a.mode==='erase')return
  let p=w.at(x,y)
  if(a.mode==='up')p=a.p||a.base
  if(!p||!a.p&&a.mode!=='up'||Math.hypot(p.x,p.z)>185){
    eraseGhost();invalid='已超出地图范围';return
  }
  if(a.mode==='create'){
    let q=draw(a.p,p,kind,db.next,db.list,copy,e.altKey)
    a.row=null
    if(brush(kind)&&!copy){
      const start=draw(a.p,a.p,kind,db.next,db.list,null,true,true)
      a.row=stroke(start,snap(p),db.list)
    }
    preview(q,x,y,a.row)
  }else{
    const u=a.mode==='move'&&a.hit?a.elev:0
    let start=u?w.at(a.x,a.y,u):a.p
    let end=u?w.at(x,y,u):p
    if(a.mode!=='up'&&(!start||!end||lengthLimit(start,end))){
      eraseGhost();invalid='已超出地图范围';return
    }
    if(a.mode==='up'||start&&end)preview(drag(a.base,a.mode,start||a.base,end||a.base,dy,a.unit,db.list,e.altKey),x,y)
  }
}
function up(e){
  active.delete(e.pointerId)
  if(!active.size)pinch=null
  const a=pointer
  if(!a||a.id!==e.pointerId)return
  pointer=null
  canvas.className=tool==='select'?'':'drawing'
  w.guides.visible=false
  if(a.mode==='create'&&!a.moved){
    if(tool==='road'){eraseGhost();say('按下并拖动，松开确定终点');return}
    const q=draw(a.p,a.p,kind,db.next,db.list,copy,e.altKey,true)
    preview(q)
  }
  if(a.mode==='create'||a.moved&&!['pan','orbit','erase'].includes(a.mode)){
    if(invalid||!ghost){
      if(invalid)say(invalid)
      eraseGhost();return
    }
    const stay=a.mode==='create'&&(e.shiftKey||brush(kind)&&!copy)
    commit(a.row?.length?a.row:[ghost],stay)
    return
  }
  if(!a.moved&&!space&&!orbit){
    if(a.mode==='erase'&&a.hit)erase(a.hit.id)
    else if(a.mode==='pan'&&e.button===0){
      pickedRoad=a.hit
      setTool('select',null,a.hit?.id||null)
      if(object())reveal(object())
    }
  }
  dirty()
}
function hoverFrame(){
  if(!hover||pointer||pinch||flight)return
  const {x,y,fine}=hover;hover=null
  if(tool==='select')return
  if(tool==='erase'){
    const hit=w.pick(x,y);w.outline(hit?db.object(hit.id):null,true);dirty();return
  }
  let p=w.at(x,y)
  if(!p||Math.hypot(p.x,p.z)>160){eraseGhost();return}
  displayGrid(p)
  if(tool!=='road')preview(draw(p,p,kind,db.next,db.list,copy,fine,true),x,y)
  dirty()
}
for(let target of [canvas,$('handles')]){
  target.onpointerdown=down
  target.onpointermove=move
  target.onpointerup=up
  target.onpointercancel=resetMotion
  target.oncontextmenu=e=>e.preventDefault()
}
canvas.onpointerleave=()=>{hover=null;if(!pointer&&!pinch&&(tool!=='select'||ghost))eraseGhost()}
canvas.ondblclick=e=>{
  if(tool!=='select'||flight)return
  const hit=w.pick(e.clientX,e.clientY)
  if(hit){setTool('select',null,hit.id);action('focus')}
}
function zoomBy(scale,x,y){
  if(ghost&&!pointer&&!object())eraseGhost()
  const mark=x==null?null:w.at(x,y)
  w.radius*=scale
  w.camera()
  if(mark&&Math.hypot(mark.x,mark.z)<150){
    const q=w.at(x,y)
    if(q){w.target.x+=mark.x-q.x;w.target.z+=mark.z-q.z;w.camera()}
  }
}
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(pointer||flight)return
  if(e.shiftKey){w.yaw+=e.deltaY*.004;w.camera()}
  else zoomBy(Math.exp(clamp(e.deltaY*(e.deltaMode?.04:.0012),-.35,.35)),e.clientX,e.clientY)
},{passive:false})
$('orbit').onclick=()=>{orbit=!orbit;$('orbit').classList.toggle('on',orbit);say(orbit?'拖动画面旋转视角':'已恢复平移与建造')}
$('plus').onclick=()=>zoomBy(.8)
$('minus').onclick=()=>zoomBy(1.25)
function planView(on,refocus=true){
  if(on===w.flat)return
  resetMotion();w.overhead(on)
  $('blueprint').classList.toggle('on',on)
  $('blueprint').setAttribute('aria-pressed',String(on))
  $('blueprint').title=on?'返回立体视角  B':'切换俯视规划  B'
  if(refocus&&object())reveal(object())
  refresh()
}
$('blueprint').onclick=()=>{planView(!w.flat);say(w.flat?'俯视规划 · 可直接拖建和改造':'已返回立体视角')}
$('home').onclick=()=>{fitScene();w.updateSun()}
$('compass').onclick=()=>{w.yaw=0;w.camera()}
$('time').onclick=()=>{w.lighting((w.mood+1)%3);lightLabel(w.mood);storeView();dirty()}
$('undo').onclick=()=>history(false)
$('redo').onclick=()=>history(true)
function menu(on){
  $('fileMenu').hidden=!on;$('plans').setAttribute('aria-expanded',String(on))
}
$('plans').onclick=()=>menu($('fileMenu').hidden)
document.addEventListener('pointerdown',e=>{
  if(!$('toast').hidden)say('')
  if(!e.target.closest('#plans,#fileMenu'))menu(false)
},true)
function showQuality(){
  for(const button of document.querySelectorAll('[data-quality]')){
    button.setAttribute('aria-pressed',String(w.quality===button.dataset.quality))
  }
  $('qualityInfo').textContent={
    speed:'降低绘制负担，适合大城市',
    auto:'根据流畅度自动调节清晰度',
    fine:'优先保留细节和水面倒影'
  }[w.quality]
}
showQuality()
$('fileMenu').addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(button?.dataset.quality){
    w.setQuality(button.dataset.quality)
    showQuality();dirty()
  }else if(button)menu(false)
})
function fitScene(){
  planView(false)
  w.home(!db.list.length)
  const view=landmarkView(db,w.cam.aspect<.88)
  if(view){
    w.target.fromArray(view.target)
    w.yaw=view.yaw;w.radius=view.radius;w.pitch=view.pitch
    w.camera();w.updateSun()
    return
  }
  if(!db.list.length||db.plan.name==='晴川港')return
  let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity,h=0
  for(const o of db.list){
    const corners=isRoad(o)?path(o,3):[{x:o.x-o.w/2,z:o.z-o.d/2},{x:o.x+o.w/2,z:o.z+o.d/2}]
    for(let p of corners){
      x1=Math.min(x1,p.x);x2=Math.max(x2,p.x)
      z1=Math.min(z1,p.z);z2=Math.max(z2,p.z)
    }
    if(!isRoad(o))h=Math.max(h,height(o))
  }
  w.target.set((x1+x2)*.5,h*.36,(z1+z2)*.5)
  const extent=Math.hypot(x2-x1,z2-z1)
  w.radius=clamp(Math.max(extent*1.53/Math.min(1,w.cam.aspect),h*2.43),34,218)
  w.camera()
}
function replace(plan){
  const apply=()=>{
    db.apply(plan);sync();fitScene();w.updateSun()
    say('已打开'+db.plan.name+' · 可撤销')
  }
  if(!db.list.length)return apply()
  dialog('切换地图','当前城市的自动存档会被替换。可以在本次打开期间撤销，想长期保留请先导出地图。','切换地图',apply)
}
$('empty').onclick=()=>replace(empty())
$('sample').onclick=()=>replace(harbor())
$('metropolis').onclick=()=>replace(maps.city.load())
$('yunjin').onclick=()=>replace(maps.district.load())
$('rename').onclick=()=>{
  dialog('重命名城市','<input placeholder="我的城市" aria-label="城市名" maxlength="16" id="cityInput">','保存',()=>{
    const name=$('cityInput').value.trim()
    if(name){db.apply({...db.plan,name});refresh()}
  })
  $('cityInput').value=db.plan.name;$('cityInput').select()
}
$('open').onclick=()=>$('loadfile').click()
$('loadfile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  try{
    if(f.size>2000000)throw Error('地图文件过大')
    replace(parsePlan(JSON.parse(await f.text())))
  }catch(err){say(err instanceof SyntaxError?'请选择城屿导出的 JSON 文件':err.message)}
  e.target.value=''
}
function download(blob,name){
  let a=document.createElement('a')
  const url=URL.createObjectURL(blob)
  a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),12000)
}
$('save').onclick=()=>download(new Blob([JSON.stringify(db.plan,null,2)],{type:'application/json'}),'城屿－'+db.plan.name+'.json')
$('photo').onclick=()=>{
  eraseGhost();w.outline(null);if(w.phone)w.draw(t,true)
  const hd=!w.phone
  const pixelRatio=w.renderer.getPixelRatio(),oldFov=w.cam.fov
  const width=innerWidth>=innerHeight?3840:2160,height=width===3840?2160:3840
  try{
    if(hd){
      const a=width/height
      const s=Math.max(1,w.cam.aspect/a)
      if(w.flat)w.mapBounds(a,s)
      else{
        w.cam.fov=Math.atan(Math.tan(oldFov*PI/360)*s)*360/PI
        w.cam.aspect=a;w.cam.updateProjectionMatrix()
      }
      w.renderer.setDrawingBufferSize(width,height,1)
      w.draw(t,true)
    }
    canvas.toBlob(blob=>{if(blob){
      download(blob,'城屿－'+db.plan.name+'.png');say(hd?'已生成 4K 照片':'已生成无界面照片')
    }else say('当前设备无法生成照片')},'image/png')
  }finally{
    if(hd){if(!w.flat)w.cam.fov=oldFov;w.renderer.setDrawingBufferSize(innerWidth,innerHeight,pixelRatio);w.resize()}
  }
  w.outline(object());dirty()
}
$('help').onclick=$('question').onclick=help
function showExit(){
  $('exitwrap').classList.remove('idle')
  clearTimeout(exitTimer)
  if(flight&&!walk&&!passenger)exitTimer=setTimeout(()=>$('exitwrap').classList.add('idle'),1800)
}
let ride=null,walk=null,looking=null,passenger=null
function board(o){
  const traffic=w.objects.get(o.id).userData.traffic
  traffic.present(t)
  const point=pickedRoad?.id===o.id?pickedRoad.hit:pathPoint(o,.5)
  const car=chooseCar(traffic.cars,o.id,point)
  if(!car){say('这段路上暂时没有可乘坐的小汽车');return}
  tour(true,o,false,{traffic,car,look:0,tilt:0,playing:true})
}
function carStatus(hint='拖动环顾'){
  if(!passenger)return
  $('carPlay').textContent=passenger.playing?'暂停':'继续'
  $('carLight').textContent=mood[w.mood][0]
  $('carHint').textContent=hint
  dirty()
}
$('carPlay').onclick=()=>{
  if(!passenger)return
  passenger.playing=!passenger.playing
  carStatus()
}
$('carLight').onclick=()=>{if(passenger){$('time').click();carStatus()}}
$('carReset').onclick=()=>{
  if(!passenger)return
  passenger.look=passenger.tilt=0;carStatus()
}
$('carNext').onclick=()=>{
  if(!passenger)return
  const {traffic,car}=passenger
  const next=chooseCar(traffic.cars,car.lane.r.o.id,car.visual,car)
  if(!next){carStatus('附近暂无车');return}
  passenger.car=next;passenger.look=passenger.tilt=0
  carStatus(next.wagon?'旅行车':'轿车')
}
function frameCar(){
  const {car,traffic,view,look,tilt}=passenger
  traffic.present(t)
  if(!view.update(car,t,look,tilt)){
    tour(false);say('车辆驶离路网，已返回建造')
  }
}
const walkKeys=new Set()
function streetUpdate(){
  if(!walk)return
  const u=(walk.s-.25)/(walk.route.len-.5)
  $('walkTrack').value=(walk.sign===1?u:1-u)*10000
  const label=walk.playing?'暂停':'前进'
  const hint=walk.playing&&walk.waiting?'等绿灯 · 可拖动画面环顾':'拖动画面环顾 · 滑动进度条移动'
  if($('walkHint').textContent!==hint)$('walkHint').textContent=hint
  if($('walkPlay').textContent!==label)$('walkPlay').textContent=label
  $('walkLight').textContent=mood[w.mood][0]
  frameWalk(w,walk)
  dirty()
}
$('walkPlay').onclick=()=>{
  if(!walk)return
  if(!walk.playing&&$('walkTrack').valueAsNumber===10000)walk.sign*=-1
  walk.playing=!walk.playing;streetUpdate()
}
$('walkTrack').oninput=e=>{
  if(!walk)return
  const f=e.target.valueAsNumber/10000
  walk.s=.25+(walk.route.len-.5)*(walk.sign===1?f:1-f)
  walk.playing=false;streetUpdate()
}
$('swapWalk').onclick=()=>{if(walk){walk.side*=-1;streetUpdate()}}
$('reverseWalk').onclick=()=>{if(walk){walk.sign*=-1;walk.waiting=false;walk.look=0;walk.tilt=.084;streetUpdate()}}
$('walkLight').onclick=()=>{if(walk){$('time').click();streetUpdate()}}
canvas.addEventListener('pointerdown',e=>{
  const active=walk||passenger
  if(!active||!e.isPrimary)return
  looking={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:active.look,tilt:active.tilt}
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove',e=>{
  if(looking?.id!==e.pointerId)return
  if(passenger){
    const s=2.62/Math.min(innerWidth,innerHeight)
    passenger.look=clamp(looking.yaw+(e.clientX-looking.x)*s,-1.66,1.27)
    passenger.tilt=clamp(looking.tilt+(e.clientY-looking.y)*s,-.52,.38)
    dirty();return
  }
  if(!walk)return
  const sens=Math.min(.009,3.7/innerHeight)
  walk.look=looking.yaw+(e.clientX-looking.x)*sens
  walk.tilt=clamp(looking.tilt+(e.clientY-looking.y)*sens,-1.18,1.28)
  streetUpdate()
})
canvas.addEventListener('lostpointercapture',()=>{looking=null})
canvas.addEventListener('wheel',e=>{
  if(!walk)return
  walk.playing=false;stepWalk(walk,clamp(-e.deltaY*.007,-2,2));streetUpdate()
},{passive:true})
function tour(on,o=null,walking=false,occupant=null){
  // A temporary tour should not re-centre the selected street when
  // switching projections. Preserve even a manually rotated plan view.
  const planYaw=w.flat?w.yaw:null
  if(on)planView(false,!o)
  flight=on;resetMotion()
  document.body.classList.toggle('clean',on)
  $('exitwrap').hidden=!on;showExit()
  w.outline(on?null:object())
  if(on&&o){
    const track=itinerary(w.objects.get(o.id).userData.route,w.cam.position)
    const view={radius:w.radius,yaw:w.yaw,pitch:w.pitch,near:w.cam.near,fov:w.cam.fov,target:w.target.clone(),planYaw}
    ride={track,view,elapsed:0}
    if(occupant){
      passenger=occupant
      passenger.view=passengerView(w,passenger.traffic)
      $('carPanel').hidden=false;showExit()
      carStatus();frameCar();w.updateSun()
    }else if(walking){
      walk=beginWalk(track.route,pickedRoad?.id===o.id?pickedRoad.hit:view.target)
      w.radius=29
      $('walkPanel').hidden=false;showExit()
      streetUpdate();w.updateSun()
    }else{
      w.radius=40
      frameRide(w,track,0)
    }
  }else if(!on&&ride){
    const {view}=ride
    passenger?.view.dispose()
    passenger=null;$('carPanel').hidden=true
    ride=null;walk=null;looking=null;walkKeys.clear()
    $('walkPanel').hidden=true
    w.cam.near=view.near
    w.radius=view.radius;w.yaw=view.yaw;w.pitch=view.pitch;w.target.copy(view.target)
    w.cam.fov=view.fov;w.cam.updateProjectionMatrix()
    w.camera();w.updateSun()
    if(view.planYaw!==null){
      planView(true,false)
      w.yaw=view.planYaw;w.camera()
    }
  }
  dirty()
}
$('exit').onclick=()=>tour(false)
$('tour').onclick=()=>tour(true)
document.addEventListener('pointermove',()=>{if(flight)showExit()})
canvas.addEventListener('pointerdown',()=>{if(flight)showExit()})
window.onkeydown=e=>{
  if($('modal').open||e.target.tagName==='INPUT'&&e.target.type!=='range')return
  const k=e.key.toLowerCase()
  if(k==='escape'){
    if(flight)tour(false)
    else if(!$('fileMenu').hidden)menu(false)
    else {resetMotion();setTool('select');orbit=false;$('orbit').classList.remove('on')}
    return
  }
  if(k==='f'){tour(!flight);return}
  if(passenger){
    if(k==='l')$('carLight').click()
    if(k===' '){e.preventDefault();if(!e.repeat)$('carPlay').click()}
    return
  }
  if(walk){
    if(k==='l')$('walkLight').click()
    if(k===' '){e.preventDefault();if(!e.repeat)$('walkPlay').click()}
    if(['w','s','arrowup','arrowdown'].includes(k)){
      e.preventDefault();walk.playing=false
      walkKeys.add(k)
    }
    return
  }
  if(flight||pointer)return
  if(k==='g')action('walk')
  if(k==='j'&&!e.ctrlKey&&!e.metaKey)action('passenger')
  if(e.ctrlKey||e.metaKey){
    if(k==='z'||k==='y'){e.preventDefault();history(e.shiftKey||k==='y')}
    return
  }
  if(k===' '){e.preventDefault();space=true;eraseGhost()}
  if(k==='delete'||k==='backspace'){e.preventDefault();action('trash')}
  if(k==='r')action('rotate')
  if(k==='h')$('home').click()
  if(k==='b')$('blueprint').click()
  if(k==='l')$('time').click()
  if(k==='p')$('photo').click()
  if(k==='?')help()
  if(controls[+k-1])setTool(controls[+k-1])
}
window.addEventListener('keyup',e=>{walkKeys.delete(e.key.toLowerCase());if(e.key===' ')space=false})
window.addEventListener('blur',()=>{looking=null;walkKeys.clear();space=false;if(pointer||pinch)resetMotion()})
window.addEventListener('resize',()=>{
  w.resize()
  if(passenger)frameCar()
  else if(walk)streetUpdate()
  else if(ride)frameRide(w,ride.track,ride.elapsed/ride.track.duration)
  dirty()
})
function loop(ms){
  let dt=Math.min(.1,(ms-now)/1000);now=ms
  if(!document.hidden){
    hoverFrame()
    const running=!manual&&(!passenger||passenger.playing)
    if(running)t+=dt
    if(passenger){
      if(update||running&&ms-lastRender>32)frameCar()
    }else if(walk){
      const forward=walkKeys.has('w')||walkKeys.has('arrowup')
      const back=walkKeys.has('s')||walkKeys.has('arrowdown')
      if(walk.playing||forward||back){
        stepWalk(walk,dt*(walk.playing?.91:1.47*(Number(forward)-Number(back))),walk.playing&&!manual?t:null)
        streetUpdate()
      }
    }else if(ride){
      if(!manual){
        ride.elapsed+=dt
        if(ride.elapsed>ride.track.duration+.66)tour(false)
        else {frameRide(w,ride.track,ride.elapsed/ride.track.duration);dirty()}
      }
    }else if(flight){w.yaw+=dt*.115;w.camera()}
    if(update||running&&ms-lastRender>32){w.draw(t);lastRender=ms;update=false}
  }
  requestAnimationFrame(loop)
}
w.sync(db.list)
fitScene()
restoreView()
if(night){w.lighting(2);lightLabel(2)}
refresh()
w.draw(t,true)
update=false;lastRender=performance.now()
$('intro').hidden=true
if(db.problem)say(db.problem)
if(manual)window.city={w,db,object,rideAt:u=>{ride.elapsed=u*ride.track.duration;frameRide(w,ride.track,u);w.draw(ride.elapsed,true)},tool:()=>tool,show:refresh,draw:t=>w.draw(t,true),select:id=>setTool('select',null,id)}
requestAnimationFrame(loop)
