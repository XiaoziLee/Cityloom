import {item,road,random,conflict,PI} from './plan.js'

export const empty=()=>({version:1,name:'新城',objects:[]})
export function harbor(){
  const objects=[],rng=random(1783)
  const place=o=>{o.id=objects.length+1;objects.push(o)}
  const lot=(k,x,z,opts={})=>place(item(k,x,z,opts))
  const block=(k,x,z,w,d,floors,color,roof='flat',yaw=0,step=30)=>lot(k,x,z,{w,d,floors,color,roof,yaw,step})
  const route=(...a)=>place(road(...a))
  // North bank, garden suburb and the central bridge.
  for(let x of [-51,-35,-19,-3,13,29]){
    route(x===13?'main':'street',x,x===13?-53:-35,x,x===13||x===-35?47:10)
  }
  for(let z of [-35,-19,-3,10])route(z===-3?'main':'street',-51,z,29,z)
  route('street',-51,-19,-74,-5,-4)
  route('lane',-74,-5,-51,10,-3)
  route('street',-52,36,35,36)
  route('street',-35,47,13,47)
  route('lane',-3,36,-3,47)
  route('foot',29,10,36,-17,3)
  route('street',29,-19,69,-19)
  objects.at(-1).bridge='cable'
  route('street',69,-19,78,1,3)
  route('lane',13,47,35,36,3)
  // Skyline setbacks leave a low foreground along the promenade.
  block('steps',-11.4,-11.35,7.6,7.6,24,0,'mast',0,42)
  block('shop',-6.15,-11.6,2.65,8,3,2,'garden')
  block('glass',3.5,-11.5,6.5,7.8,16,3,'garden')
  block('shop',8.75,-12,2.85,7.5,5,1,'solar')
  block('round',-26,-11.5,7,8,16,4,'mast',0,0)
  block('home',-31.1,-12,2.85,7.5,7,1)
  block('twin',-11,-27,10.3,7,15,4,'garden')
  block('round',4.6,-27,8,8,24,0,'garden',0,60)
  block('steps',21.7,-26.5,8.2,7,12,2,'solar')
  block('home',21.8,-12,9.4,6.7,7,0,'garden')
  block('home',-27,-27,9.7,8,11,2,'solar')
  lot('hall',-26.6,3.75)
  lot('fountain',-12,3.8)
  block('shop',-7.65,3.45,4.6,7,3,2,'garden')
  block('shop',1.5,3.5,4.65,7,4,0,'gable')
  block('home',7.25,3.5,5.9,7,6,1,'garden')
  lot('wheel',21.4,4.5,{yaw:-.06})
  lot('beacon',36.7,7)
  lot('kiosk',-15,6.25,{yaw:PI/2})
  lot('court',-11,41.5)
  lot('park',3.8,41.4,{w:9,d:6.5})
  lot('park',-43,-27,{w:10,d:9})
  lot('spire',-43,-27+16)
  lot('park',-26,41.5,{w:8,d:6.5})
  block('shop',-43,3.65,9,6.5,3,5,'gable')
  for(let x of [-46,-39,-30,-23,-16,-9,-2,5,22,29]){
    let q=item('home',x,-41.5,{w:5.75,d:6.2,floors:4+Math.floor(rng()*10),color:Math.floor(rng()*5),roof:rng()>.4?'garden':'flat'})
    if(!conflict({...q,id:-1},objects))place(q)
  }
  for(let x of [-44,-30,-23,-16,-9,-2,5,21,28]){
    const q=item('shop',x,51.8,{roof:x%2?'flat':'gable',w:5.5,d:4.3,floors:2+Math.floor(rng()*4),color:Math.floor(rng()*5)})
    if(!conflict({...q,id:-1},objects))place(q)
  }
  for(let x of [-31,-25,-17,-6,5,21,29]) {
    const q=item('kiosk',x,32.7,{yaw:PI})
    if(!conflict({...q,id:-1},objects))place(q)
  }
  const add=(k,x,z,yaw=0)=>{let q=item(k,x,z,{yaw});if(!conflict({...q,id:-1},objects))place(q)}
  for(let x of [-26,-15,4,25])add('stop',x,12.38,PI)
  for(let x of [-32,-28,-23,-16,-13,-7,-2,3,8,17,20,23,29,32,35]) {
    add('bench',x,13.6);add('light',x+.85,13.55)
  }
  for(let x=-48;x<39;x+=1.95)for(let z of [14.9,30.7,34.2])add(rng()>.83?'bloom':'tree',x,z+.48*rng())
  for(let [x,z] of [[-15.5,1.6],[-13.6,1.1],[-11.4,1.5],[-11,6.7],[17,1.1],[19,.65],[21,1.1],[23,.8],[25.4,1],[25.6,6.8],[17,7],[-15,-8],[8.9,-16]])add(rng()>.5?'tree':'bloom',x,z)
  for(let x of [-30,-28,-26,-24,-13,-11,-9,1,3,5,7,20,22,24])add('car',x,-7.1,PI/2)
  for(let o of objects)if(o.bays)o.bays=[85,115,100,95,110][o.id%5]
  return {version:1,name:'晴川港',objects}
}
