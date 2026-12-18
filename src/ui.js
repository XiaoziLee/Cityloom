import {svg,artwork,logo} from './icons.js'
import {PI,catalog,group,title,isRoad,isBlock,stretch,paint,height,pathPoint,path,point,sizes,clamp,brush} from './plan.js'
import {routeShape,deck} from './network.js'
import {deg,bendLimit} from './session.js'
import {mood} from './view.js'
export const $=id=>document.getElementById(id)
const labels={select:'选择',build:'建筑',road:'道路',green:'绿地',street:'街景',icon:'地标',erase:'拆除'}

const names=['瓷白','杏橙','陶红','湖绿','天蓝','琥珀','丁香','墨蓝']
const roofs={flat:'设备',garden:'花园',solar:'光伏',mast:'尖顶',gable:'坡顶'}
const kinds=k=>Object.keys(catalog).filter(t=>group(t)===k)
const mobile=()=>innerWidth<651&&innerHeight>innerWidth
export const controls=Object.keys(labels)
export const first=k=>kinds(k)[0]
export function initArt(){
  document.querySelectorAll('.emblem').forEach(el=>el.innerHTML=logo)
  document.querySelectorAll('[data-icon]').forEach(el=>{
    el.innerHTML=svg(el.dataset.icon)
    if(el.title)el.setAttribute('aria-label',el.title)
  })
  $('tools').innerHTML=controls.map((k,i)=>((i===1||i===6)?'<i></i>':'')+'<button class="tool" data-tool="'+k+'" title="'+labels[k]+' · '+(i+1)+'">'+artwork(k)+labels[k]+'</button>').join('')
}
const notes={
  select:'点选建筑改造 · 拖动空地平移 · 右键旋转',
  build:'拖出地基 · 沿街点按自动对齐路边',
  road:'拖出道路 · 两岸之间自动架桥 · 选中可拉弯',
  green:'点按种植 · 拖动铺出一排',
  street:'点按放置街景 · 选中后可移动和旋转',
  icon:'点按空地放置地标',
  erase:'点选要拆除的对象 · 撤销可恢复'
}
export function toolbox(tool,kind,sel,copy,stats){
  document.querySelectorAll('[data-tool]').forEach(b=>{
    b.classList.toggle('on',b.dataset.tool===tool)
    b.setAttribute('aria-pressed',b.dataset.tool===tool?'true':'false')
  })
  document.body.classList.toggle('edit',!!sel)
  const opts=kinds(tool),row=$('choices')
  row.hidden=!opts.length||!!copy
  row.innerHTML=opts.map(k=>'<button class="choice '+(k===kind?'on':'')+'" data-kind="'+k+'" aria-pressed="'+(k===kind)+'"><span class="model" aria-hidden="true"></span>'+title(k)+'</button>').join('')
  const active=row.querySelector('.on')
  if(active)row.scrollLeft=active.offsetLeft+active.offsetWidth/2-row.clientWidth/2
  const hint=sel?(isRoad(sel)?'拖动两端改走向 · 中点拉弯':isBlock(sel)?'拖橙色箭头改层数 · 拖楼身移动 · 侧边拉宽':'拖动位置 · 用圆箭头旋转'):
    copy?'点按空地放置副本':brush(kind)?'点按放置 · 拖出一排'+title(kind):tool==='green'&&stretch({kind})?'点按放置 · 拖动改变绿地大小':
    tool==='select'&&stats.length===0?'选「道路」铺路，或选「建筑」拖出第一栋楼':
    tool==='select'&&mobile()?'点选改造 · 单指平移 · 双指缩放和旋转':notes[tool]
  $('hint').textContent=hint
  let counts=stats.filter(isBlock).length, dist=Math.round(stats.filter(isRoad).reduce((s,o)=>s+path(o).at(-1).s,0))
  $('stat').innerHTML=svg('city')+counts+' 栋<i></i>'+dist+' 格道路'
}
const pillset=(prop,opts,current,names)=>'<div class="pills '+(opts.length===4?'four':opts.length===5?'five':'')+'">'+opts.map(k=>'<button class="'+(current===k?'on':'')+'" data-prop="'+prop+'" data-value="'+k+'">'+(names?names[k]:title(k))+'</button>').join('')+'</div>'
const range=(key,label,value,min,max,step,unit='')=>'<label><span class="row">'+label+'<output id="v-'+key+'">'+value+unit+'</output></span><input aria-label="'+label+'" type="range" class="range" style="--pos:'+(value-min)*100/(max-min||1)+'%" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-key="'+key+'" data-unit="'+unit+'"></label>'
export function inspect(o){
  const el=$('inspector')
  el.hidden=!o
  if(!o){el.innerHTML='';$('handles').innerHTML='';return}
  let html='<div class="title">'+title(o.kind)+'<small>'+(isRoad(o)?Math.round(path(o).at(-1).s)+' 格':'')+'</small><button data-cmd="close" title="取消选择">'+svg('close')+'</button></div>'
  if(isBlock(o)||isRoad(o))html+=pillset('kind',kinds(group(o.kind)),o.kind)
  html+='<div class="sheet">'
  if(isBlock(o))html+=range('floors','楼层',o.floors,1,45,1,' 层')
  if(isRoad(o))html+=range('bend','弯曲',Math.round(o.bend*100)/100,-bendLimit(o),bendLimit(o),.25)
  else{
    if(stretch(o)){
      html+=range('w','面宽',o.w,sizes(o)[0],16,.25)+range('d','进深',o.d,sizes(o)[1],16,.25)
    }
    html+=range('yaw','旋转',deg(o),-180,180,1,'°')
    if(isBlock(o))html+=range('bays','窗格密度',o.bays,65,150,5,'%')
    if(['twin','glass','steps','round'].includes(o.kind))html+=range('step',o.kind==='twin'?'高低差':o.kind==='round'?'扭转幅度':'退台比例',o.step,0,65,1,'%')
  }
  html+='</div>'
  if(isBlock(o)){
    html+='<div class="colors">'+paint.map((v,i)=>'<button class="chip '+(o.color===i?'on':'')+'" data-prop="color" data-value="'+i+'" title="'+names[i]+'" style="--chip:'+v+'"></button>').join('')+'</div>'
    html+=pillset('roof',Object.keys(roofs),o.roof,roofs)
  }
  if(isRoad(o)&&['main','street'].includes(o.kind)&&routeShape(o).spans.some(([a,b])=>b-a>=4))
    html+=pillset('bridge',['arch','cable','simple'],o.bridge||'arch',{arch:'拱桥',cable:'斜拉桥',simple:'平桥'})
  if(isRoad(o)){
    const tools=[['infill','city','沿街建楼'],['ride','play','沿路穿行'],['walk','walk','街头漫步','G']]
    if(o.kind!=='foot'&&path(o).at(-1).s>7)tools.push(['passenger','car','坐进副驾','J'])
    html+='<div class="route-tools">'+tools.map(([cmd,icon,name,key])=>
      '<button class="fill-street" data-cmd="'+cmd+'" title="'+name+(key?' · '+key:'')+'">'+svg(icon)+name+'</button>').join('')+'</div>'
  }
  const actions=isRoad(o)?[['focus','聚焦'],['bend','拉直'],['trash','拆除']]:[['focus','聚焦'],['rotate','旋转 90°'],['clone','复制'],['trash','拆除']]
  el.innerHTML=html+'<div class="mini">'+actions.map(([k,t])=>'<button data-cmd="'+k+'" title="'+t+'" aria-label="'+t+'" class="'+(k==='trash'?'red':'')+'">'+svg(k)+'</button>').join('')+'</div>'
  let grips=isRoad(o)?[['start','move','起点'],['end','move','终点'],['bend','bend','拉弯']]:[['turn','rotate','旋转']]
  if(stretch(o))grips.push(['w','width','面宽'],['d','width','进深'])
  if(isBlock(o))grips.push(['up','height','楼层'])
  $('handles').innerHTML=grips.map(([g,k,t])=>'<button title="拖动改变'+t+'" class="handle" data-grip="'+g+'">'+svg(k)+'</button>').join('')
}
export function grips(w,o) {
  if(!o)return
  const pos=isRoad(o)?{start:[o,.15],end:[{x:o.u,z:o.v},.15],bend:[pathPoint(o,.5),deck(routeShape(o),routeShape(o).len*.5)+.23]}:
    {turn:[point(o,-o.w*.5,-o.d*.5),.17],w:[point(o,o.w*.5,0),.21],d:[point(o,0,o.d*.5),.21],up:[o,height(o)+.66]}
  const used=[]
  $('handles').querySelectorAll('[data-grip]').forEach(b=>{
    const k=b.dataset.grip
    if(!pos[k])return
    const q=w.screen(...pos[k])
    const centre=w.screen(isRoad(o)?pathPoint(o,.5):o,.21)
    if(k==='up'){
      q.y-=w.flat?Math.max(48,Math.hypot(o.w,o.d)*.56*innerHeight/(w.radius*.63)+13):12
      if(w.flat)q.y=Math.max(92,q.y)
      b.dataset.floors=o.floors+' 层'
    }
    if(k==='turn'||k==='w'||k==='d'){
      const dx=q.x-centre.x,dy=q.y-centre.y,dist=Math.hypot(dx,dy)||1
      if(k!=='turn')b.firstChild.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
      const extra=Math.max(14,45-dist)
      q.x+=dx/dist*extra;q.y+=dy/dist*extra
    }
    for(let p of used)if(Math.hypot(p.x-q.x,p.y-q.y)<32)q.y=p.y-36
    used.push(q)
    b.hidden=q.hidden
    b.style.left=q.x+'px';b.style.top=q.y+'px'
  })
}
let timer
export function say(text){
  clearTimeout(timer);$('toast').hidden=!text;$('toast').textContent=text
  if(text)timer=setTimeout(()=>$('toast').hidden=true,2700)
}
export function lightLabel(idx){
  $('day').textContent=mood[idx][0]
  $('time').firstChild.innerHTML=svg(['sun','evening','moon'][idx])
}
export function dialog(title,content,ok='确定',cb=null){
  const box=$('modal')
  box.querySelector('h2').textContent=title
  $('copy').innerHTML=content
  box.querySelector('.primary').textContent=ok
  box.querySelector('.dialogactions [value=cancel]').hidden=!cb
  box.returnValue=''
  box.onclose=()=>{if(box.returnValue==='ok')cb?.()}
  box.showModal()
}
export function help(){
  dialog('怎样建一座城？',`<p><b>从空地开始</b>　点左上角城市名，选择「从空地开始」。地图自动保存在本机，还能导出文件。</p>
  <p><b>建筑</b>　点选楼型，拖出地基，或沿街点按自动对齐路边。选中楼房，拖动橙色箭头增减楼层。拖侧边只移动这一边，面板滑杆从中心伸缩。圆箭头旋转，拖楼身搬家。</p>
  <p><b>道路</b>　从起点拖到终点，在两岸之间自动架桥。选中道路后，拖中点弯曲，拖两端改走向，跨水的街道和大道还可以换桥型。「沿街建楼」会自动避开已有地块。「沿路穿行」从靠近镜头的一端出发，结束后回到原视角。</p>
  <p><b>坐进副驾</b>　选中有小汽车的道路后按 J，或点「坐进副驾」。跟着车流过路口，拖动环顾，点「回正」看向前方。「换车」会优先选同路的车。空格暂停或继续，L 切换光照，Esc 下车。车辆驶离路网时自动返回建造。</p>
  <p><b>街头漫步</b>　点选道路后按 G 或点「街头漫步」，从选中的位置进入人行道。拖动画面环顾，滑动进度条、滚动滚轮或按 W 和 S 移动。点「前进」沿路步行，空格暂停，Esc 返回建造。</p>
  <p><b>视角</b>　拖动空地平移，右键环绕，滚轮缩放。点右侧格子按钮或按 B 进入俯视规划，在密集高楼间选中地块。手机双指旋转、捏合缩放。建造时按住空格拖动画面，按 Alt 精调并关闭吸附。</p>
  <p><b>快捷键</b>　1 至 7 切换工具，R 旋转，Delete 拆除，Ctrl / ⌘ Z 撤销，H 回到全景，L 切光照，P 拍照，F 漫游，Esc 退出。</p>`,'开始建造')
}
