// Urban plan coordinates are on the XZ plane. A positive yaw follows Three.js.
export const PI = Math.PI, TAU=2*PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const round=(v,g=.25)=>Math.round(v/g)*g
export const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function random(seed){
  let v=seed>>>0
  return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296}
}
export const paint=['#f8edd8','#e3a47e','#d4715a','#7eb7b3','#6592b6','#e8be61','#aaa2be','#465974']
export const categories={
  build:'建筑',road:'道路',green:'绿地',street:'街景',icon:'地标'
}
export const catalog={
  home:['公寓','build',5,5,6,0], shop:['商铺','build',5,4,3,2],
  glass:['写字楼','build',6,6,14,3], steps:['退台塔楼','build',7,6,19,0],
  round:['环形塔','build',6,6,12,4], twin:['双子楼','build',9,6,13,1],
  main:['林荫大道','road',4.8], street:['双向街道','road',3.4],
  lane:['小巷','road',2.15], foot:['步行道','road',1.65],
  park:['口袋公园','green',5,5], tree:['阔叶树','green',1.1,1.1],
  pine:['松树','green',1,1], bloom:['花树','green',1.3,1.3],
  lawn:['草坪','green',4,3], court:['篮球场','green',6,4],
  stop:['公交站','street',2.5,1], light:['路灯','street',.38,.38],
  bench:['长椅','street',1.4,.6], kiosk:['咖啡亭','street',2.4,2],
  car:['停车位','street',1.95,1.05], fountain:['喷泉','street',3,3],
  wheel:['摩天轮','icon',9,4.6], beacon:['灯塔','icon',3,3],
  spire:['观光塔','icon',5,5], hall:['艺术馆','icon',8,6]
}
export const group=k=>catalog[k][1]
export const title=k=>catalog[k][0]
export const isRoad=o=>!!o&&group(o.kind)==='road', isBlock=o=>!!o&&group(o.kind)==='build'
export const stretch=o=>isBlock(o)||['lawn','park'].includes(o.kind)
export const brush=k=>['tree','pine','bloom','bench','light','car'].includes(k)
export const floorH=.86
export const sizes=o=>isBlock(o)?(o.kind==='twin'?[6,4]:[2.5,2.5]):[2,2]
export function item(kind,x,z,opts={}) {
  const [,,w,d,floors,color]=catalog[kind]
  return {kind,x,z,w,d,yaw:0,...(floors?{floors,color,roof:'flat',step:30,bays:100}:{}),...opts}
}
export const road=(kind,x,z,u,v,bend=0)=>({kind,x,z,u,v,bend})
export function point(o,a,b){
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw)
  return {x:o.x+c*a+s*b,z:o.z-s*a+c*b}
}
export const height=o=>isBlock(o)?o.floors*floorH+.42:({wheel:10,spire:17,hall:5,beacon:6,tree:2,bloom:2,pine:2.5,lawn:.2,light:2.3}[o.kind]||1.6)
export function pathPoint(o,t) {
  let dx=o.u-o.x,dz=o.v-o.z, l=Math.hypot(dx,dz)||1
  const f=4*o.bend*t*(1-t)/l, df=4*o.bend*(1-2*t)/l
  const vx=dx-dz*df,vz=dz+dx*df, len=Math.hypot(vx,vz)||1
  return {x:o.x+dx*t-dz*f,z:o.z+dz*t+dx*f,tx:vx/len,tz:vz/len,t}
}
export function path(o,spacing=1.25){
  let n=Math.max(2,Math.ceil((Math.hypot(o.u-o.x,o.v-o.z)+2*Math.abs(o.bend))/spacing))
  let points=[],s=0
  for(let i=0;i<=n;i++){
    let p=pathPoint(o,i/n)
    if(i)s+=length(p,points[i-1])
    points.push({...p,s})
  }
  return points
}
export function along(points,s) {
  let hi=points.length-1,lo=0
  s=clamp(s,0,points[hi].s)
  while(hi-lo>1){let j=(hi+lo)>>1;if(points[j].s<s)lo=j;else hi=j}
  let p=points[lo],q=points[hi],t=(s-p.s)/(q.s-p.s||1)
  const f=k=>p[k]+t*(q[k]-p[k])
  return {x:f('x'),z:f('z'),tx:f('tx'),tz:f('tz'),s}
}
export function nearest(p,points){
  let best={dist:Infinity}
  for(let i=1;i<points.length;i++){
    let a=points[i-1], b=points[i],dx=b.x-a.x,dz=b.z-a.z
    let f=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1)
    let x=a.x+dx*f,z=a.z+dz*f, dist=Math.hypot(p.x-x,p.z-z)
    if(dist<best.dist)best={x,z,dist,s:a.s+(b.s-a.s)*f}
  }
  return best
}
export function magnet(p,list,id) {
  let best=1.25,found=p
  for(let o of list) if(isRoad(o)&&id!==o.id){
    const q=nearest(p,path(o))
    if(q.dist<best){
      best=q.dist
      found=q.s<1.25?{x:o.x,z:o.z}:length(q,{x:o.u,z:o.v})<1.25?{x:o.u,z:o.v}:{x:q.x,z:q.z}
    }
  }
  return found
}
// Sample the same quay outlines for rendering, lot tests and automatic bridges.
export const north=x=>14+1.3*Math.cos(.087*x)-.06*x+2.5*Math.sin(.1*x)
export const south=x=>27+2*Math.cos(.091*x)-.035*x+2.2*Math.sin(.098*x)
const rim=(x0,x1,top,bottom,ext=0)=>{
  const a=[]
  for(let x=x0;x<=x1;x+=2)a.push([x,top(x)])
  for(let x=x1;x>=x0;x-=2)a.push([x,bottom(x)])
  if(ext)a.push(...ext)
  return a
}
export const islands=[
  rim(-98,40,x=>-78+5*Math.cos(x*.12),north),
  rim(-96,84,south,x=>95+5*Math.sin(.13*x)),
  rim(62,110,x=>-70+Math.sin(x*.2)*8,x=>7+Math.sin(x*.18)*6)
]
function inside(poly,x,z){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    let [xi,zi]=poly[i], [xj,zj]=poly[j]
    if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)hit=!hit
  }
  return hit
}
export const land=(x,z)=>islands.some(poly=>inside(poly,x,z))
export function bridgeSpans(pts){
  let spans=[],start=null
  let dry=land(pts[0].x,pts[0].z)
  if(!dry)start=0
  for(let i=1;i<pts.length;i++){
    const p=pts[i],wet=!land(p.x,p.z)
    if(wet!==dry)continue
    const a=pts[i-1]
    let lo=0,hi=1
    // Compute the two abutments in arc length, independent of sample spacing.
    for(let j=0;j<12;j++){
      const u=(lo+hi)*.5
      if(land(a.x+(p.x-a.x)*u,a.z+(p.z-a.z)*u)===dry)lo=u
      else hi=u
    }
    const s=a.s+(p.s-a.s)*(lo+hi)*.5
    if(wet)start=s
    else {spans.push([start,s]);start=null}
    dry=!wet
  }
  if(start!==null)spans.push([start,pts.at(-1).s])
  return spans
}
export function touches(a,b,margin=.06) {
  const dx=b.x-a.x,dz=b.z-a.z
  if(Math.hypot(dx,dz)>(Math.hypot(a.w,a.d)+Math.hypot(b.w,b.d))*.5+margin)return false
  const c=Math.abs(Math.cos(a.yaw-b.yaw)),s=Math.abs(Math.sin(a.yaw-b.yaw))
  return [[a,b],[b,a]].every(([p,q])=>{
    const C=Math.cos(p.yaw),S=Math.sin(p.yaw)
    return Math.abs(dx*C-dz*S)<(p.w+q.w*c+q.d*s)*.5+margin &&
      Math.abs(dz*C+dx*S)<(p.d+q.w*s+q.d*c)*.5+margin
  })
}
export function distanceLot(p,b){
  let dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-b.w/2),Math.max(0,Math.abs(dx*s+dz*c)-b.d/2))
}
export function onRoad(pts,width,b){
  return pts.some(p=>distanceLot(p,b)<width/2+.04)
}
export function conflict(o,list){
  if(isRoad(o)){
    if(Math.hypot(o.u-o.x,o.v-o.z)<1.6)return '再拖长一点，画出一段道路'
    if(!land(o.x,o.z)||!land(o.u,o.v))return '从陆地起笔，跨过水面后在对岸松开'
    const pts=path(o,.55)
    for(let b of list)if(b.id!==o.id){
      if(!isRoad(b)&&onRoad(pts,catalog[o.kind][2],b))return '道路经过了'+title(b.kind)+'，请绕开'
      if(isRoad(b)&&(
        Math.abs(o.bend-b.bend)<.15&&length(o,b)<.4&&Math.hypot(o.u-b.u,o.v-b.v)<.4||
        Math.abs(o.bend+b.bend)<.15&&Math.hypot(o.x-b.u,o.z-b.v)<.4&&Math.hypot(o.u-b.x,o.v-b.z)<.4))return '这里已有道路'
    }
  } else {
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const p=point(o,i*o.w*.5,j*o.d*.5)
      if(!land(p.x,p.z))return '请把整个地块放在陆地上'
    }
    for(let b of list)if(b.id!==o.id){
      if(isRoad(b)?onRoad(corridor(b),catalog[b.kind][2],o):touches(o,b))
        return '和'+title(b.kind)+'重叠了，稍微挪一挪'
    }
  }
  return ''
}
const weight=o=>isRoad(o)?Math.hypot(o.u-o.x,o.v-o.z)/7:isBlock(o)?o.floors*(o.w+o.d)/100:1
export const withinBudget=objects=>objects.length<=1500&&objects.reduce((s,o)=>s+weight(o),0)<=4100
export function parsePlan(raw){
  if(raw?.version!==1 || !Array.isArray(raw.objects)||raw.objects.length>1500)throw Error('地图格式不正确或超过 1500 个对象')
  let ids=new Set(),cost=0
  function num(x,min=-140,max=140){if(!Number.isFinite(x)||x<min||x>max)throw Error('地图参数超过范围');return x}
  const objects=raw.objects.map(s=>{
    if(!s||!Object.hasOwn(catalog,s.kind)||!Number.isSafeInteger(s.id)||s.id<=0||s.id>=1e12||ids.has(s.id))throw Error('地图对象无效')
    ids.add(s.id)
    let o=isRoad(s)?road(s.kind,num(s.x),num(s.z),num(s.u),num(s.v),num(s.bend,-55,55)):item(s.kind,num(s.x),num(s.z),{yaw:num(s.yaw,-1024,1024)})
    if(isRoad(o)&&['arch','cable','simple'].includes(s.bridge))o.bridge=s.bridge
    if(stretch(o)){o.w=num(s.w,sizes(o)[0],16);o.d=num(s.d,sizes(o)[1],16)}
    if(isBlock(s)){
      o.floors=Math.round(num(s.floors,1,45));o.color=Math.round(num(s.color,0,paint.length-1))
      o.bays=num(s.bays??100,65,150)
      o.roof=['flat','garden','mast','solar','gable'].includes(s.roof)?s.roof:'flat'
      o.step=num(s.step,0,65)
    }
    o.id=s.id
    cost+=weight(o)
    if(cost>4100)throw Error('地图过大')
    if(conflict(o,[]))throw Error('地图中有地块超出岸线')
    return o
  })
  return {version:1,name:String(raw.name||'我的城市').slice(0,16),objects}
}

// Reuse the sampled streets while dragging lots and infilling both verges.
const cache=new WeakMap()
function corridor(o){
  const key=[o.x,o.z,o.u,o.v,o.bend].join(',')
  let entry=cache.get(o)
  if(!entry||entry.key!==key){
    entry={key,pts:path(o,.55)}
    cache.set(o,entry)
  }
  return entry.pts
}
export function infill(route,list,id){
  const rng=random(route.id*1423+85),pts=corridor(route),len=pts.at(-1).s
  const result=[],buildings=list.slice()
  const kinds=route.kind==='main'?['shop','glass','steps','home','round','twin','glass','home']:['home','shop','home','home','glass','shop']
  const max=route.kind==='main'?18:10
  for(const side of [-1,1]){
    let s=1.2
    while(s<len-3.5&&result.length<48){
      const k=kinds[Math.floor(rng()*kinds.length)]
      const [mw,md]=sizes({kind:k})
      const width=Math.min(len-s-.3,Math.max(mw,round(3.75+3.2*rng())))
      const depth=Math.max(md,round(3.5+2.25*rng()))
      if(width<mw)break
      const p=along(pts,s+width/2),offset=side*(catalog[route.kind][2]/2+depth/2+.67)
      const facing=Math.atan2(-p.tz*side,p.tx*side)||0
      let q=item(k,p.x+p.tz*offset,p.z-p.tx*offset,{
        w:width,d:depth,yaw:facing,id:id+result.length,
        floors:k==='shop'?2+Math.floor(3*rng()):4+Math.floor(max*rng()),
        roof:['flat','garden','solar','flat'][Math.floor(rng()*4)],color:Math.floor(rng()*7),
        step:Math.round(15+rng()*32)
      })
      if(!conflict(q,buildings)){
        result.push(q);buildings.push(q)
        s+=width+.4+rng()*.55
      }else s+=1.3
    }
  }
  return result
}
