import {routeShape} from './network.js'
import {harbor} from './district.js'
import {withinBudget,catalog,item,road,parsePlan,clamp,round,conflict,isRoad,isBlock,magnet,group,stretch,sizes,length,PI,nearest,along,point} from './plan.js'

const key='cityloom.plan.v1'
export class Session {
  constructor(storage,initial=harbor,slot=key){
    this.slot=slot
    this.storage=storage
    this.past=[];this.future=[];this.problem=''
    try{
      const v=this.storage?.getItem(slot)
      if(v)this.plan=parsePlan(JSON.parse(v))
    }catch{this.problem='上次存档无法读取，已打开示例城市'}
    this.plan??=initial()
  }
  get list(){return this.plan.objects}
  get next(){return this.list.reduce((n,o)=>Math.max(o.id+1,n),1)}
  object(id){return this.list.find(x=>x.id===id)}
  save(){
    this.problem=''
    try{
      if(!this.storage)throw Error()
      this.storage.setItem(this.slot,JSON.stringify(this.plan))
    }catch{this.problem='浏览器无法自动保存，请用地图菜单导出'}
  }
  apply(plan){
    if(JSON.stringify(this.plan)===JSON.stringify(plan))return false
    this.past.push(this.plan);if(this.past.length>70)this.past.shift()
    this.future.length=0;this.plan=plan;this.save();return true
  }
  change(items){
    const edits=new Map(items.map(o=>[o.id,o]))
    const objects=this.list.map(o=>{if(!edits.has(o.id))return o
      const next=edits.get(o.id);edits.delete(o.id);return next})
    objects.push(...edits.values())
    if(!withinBudget(objects)){this.problem='当前城市太密集，请缩减楼层或删减对象';return false}
    return this.apply({...this.plan,objects})
  }
  erase(id){return this.apply({...this.plan,objects:this.list.filter(o=>o.id!==id)})}
  travel(forward){
    const [src,dest]=forward?[this.future,this.past]:[this.past,this.future]
    if(src.length){dest.push(this.plan);this.plan=src.pop();this.save();return true}
    return false
  }
}
// Angle zero faces the waterfront. Both the grips and the numeric inspector use these bounds.
export const deg=(o)=>Math.round(o.yaw*180/PI)
export const bendLimit=o=>{
  const l=Math.hypot(o.u-o.x,o.v-o.z),r=catalog[o.kind][2]*.5+.2
  return Math.floor(Math.min(55,l*.53,l*l/(8*r))*4)/4
}
export const snap=(p,fine=false)=>({x:round(p.x,fine?.05:.25),z:round(p.z,fine?.05:.25)})
// Align a fresh click to a nearby curb. A hand-drawn footprint, a copied
// building or a move keeps its original shape and orientation.
export function frontDoor(o,city){
  if(!isBlock(o)&&!['stop','bench','kiosk','car'].includes(o.kind))return o
  let best=o,score=1.36
  for(const r of city){
    if(!isRoad(r))continue
    const route=routeShape(r),gap=route.width/2+o.d/2+(isBlock(o)?.62:.22)
    const reach=gap+score
    if(o.x<route.box[0]-reach||o.z<route.box[1]-reach||o.x>route.box[2]+reach||o.z>route.box[3]+reach)continue
    const q=nearest(o,route.pts)
    if(Math.abs(q.dist-gap)>=score||q.s<o.w*.44||route.len-q.s<o.w*.44)continue
    const p=along(route.pts,q.s),side=Math.sign((o.x-q.x)*p.tz-(o.z-q.z)*p.tx)||1
    const yaw=Math.atan2(-p.tz*side,p.tx*side)
    const proposed={...o,x:q.x+p.tz*side*gap,z:q.z-p.tx*side*gap,yaw}
    if(!conflict(proposed,city)){best=proposed;score=Math.abs(q.dist-gap)}
  }
  return best
}
export function draw(start,p,kind,id,city,copy=null,fine=false,isTap=false){
  let a=snap(start,fine),b=snap(p,fine)
  if(group(kind)==='road'){
    if(!fine){a=magnet(a,city);b=magnet(b,city)}
    return {...road(kind,a.x,a.z,b.x,b.z,0),id}
  }
  const o=copy?{...copy,...b,id}:item(kind,b.x,b.z,{id})
  if(!copy&&!isTap&&stretch(o)){
    const [mw,md]=sizes(o)
    o.w=clamp(Math.abs(a.x-b.x),mw,16);o.d=clamp(Math.abs(a.z-b.z),md,16)
    o.x=a.x+Math.sign(b.x-a.x||1)*o.w/2;o.z=a.z+Math.sign(b.z-a.z||1)*o.d/2
  }
  return isTap&&!copy&&!fine?frontDoor(o,city):o
}
export function drag(o,grip,a,b,dy,unit,city,fine=false){
  const q={...o},dx=b.x-a.x,dz=b.z-a.z
  if(grip==='up')q.floors=clamp(o.floors-Math.round(dy/Math.max(3,unit)),1,45)
  if(grip==='turn'){
    const delta=(Math.atan2(b.x-o.x,b.z-o.z)-Math.atan2(a.x-o.x,a.z-o.z))
    const angle=round(o.yaw+delta,fine?PI/180:PI/36)
    q.yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
  }
  if(grip==='w'||grip==='d'){
    const change=grip==='w'?dx*Math.cos(o.yaw)-dz*Math.sin(o.yaw):dx*Math.sin(o.yaw)+dz*Math.cos(o.yaw)
    q[grip]=clamp(round(o[grip]+change,fine?.05:.25),sizes(o)[grip==='w'?0:1],16)
    const shift=(q[grip]-o[grip])*.5
    Object.assign(q,point(o,grip==='w'?shift:0,grip==='d'?shift:0))
  }
  if(grip==='move'){
    const pos=snap({x:o.x+dx,z:o.z+dz},fine)
    if(isRoad(o)){q.u+=pos.x-o.x;q.v+=pos.z-o.z}
    Object.assign(q,pos)
  }
  if(grip==='start'||grip==='end'){
    const h=grip==='start',x=h?o.x:o.u,z=h?o.z:o.v
    let p=snap({x:x+dx,z:z+dz},fine)
    if(!fine)p=magnet(p,city,o.id)
    if(h)Object.assign(q,p);else{q.u=p.x;q.v=p.z}
    q.bend=clamp(q.bend,-bendLimit(q),bendLimit(q))
  }
  if(grip==='bend'){
    const u=o.u-o.x,v=o.v-o.z
    let delta=(-dx*v+dz*u)/(Math.hypot(u,v)||1)
    q.bend=clamp(round(o.bend+delta,fine?.05:.25),-bendLimit(q),bendLimit(q))
  }
  return q
}
export function stroke(o,p,list){
  let len=length(o,p),space=['light','bench'].includes(o.kind)?3.4:Math.max(o.w,o.d)*1.56
  if(!Number.isFinite(len)||len>340)return []
  let count=Math.max(1,Math.floor(len/space)),items=[]
  for(let j=0;j<=count;j++){
    const x=o.x+(p.x-o.x)*j/count,z=o.z+(p.z-o.z)*j/count
    let obj={...o,id:o.id+items.length,x,z}
    if(!conflict(obj,list)&&!conflict(obj,items))items.push(obj)
  }
  return items
}
