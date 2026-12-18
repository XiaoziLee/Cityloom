// A reproducible set of building operations, starting with the empty map.
// The first avenue is drawn in the browser. All later parcels use the same
// placement, planting and infill rules as the editor.
import {item,conflict,infill,isBlock,isRoad,road,PI,random,north,south,parsePlan,withinBudget} from '../src/plan.js'
import {stroke} from '../src/session.js'
import {network} from '../src/network.js'
import assert from 'node:assert/strict'

export const firstRoad={...road('main',-72,-24,92,-24),id:1,bridge:'cable'}
export function districts(first=firstRoad){
  assert.deepEqual(first,firstRoad)
  const objects=[first],steps={},roads={},rng=random(48025)
  let cursor=1
  const finish=label=>{steps[label]=objects.slice(cursor);cursor=objects.length}
  function place(o,required=false){
    const q={...o,id:objects.length+1}
    const error=conflict(q,objects)
    if(error&&required)throw Error(JSON.stringify(o)+' '+error)
    if(error)return
    objects.push(q);return q
  }
  const route=(name,k,x,z,u,v,bend=0,b='arch')=>{
    const r=road(k,x,z,u,v,bend)
    if(b!=='arch')r.bridge=b
    roads[name]=place(r,true)
  }
  const lot=(k,x,z,yaw=0,opts={})=>place(item(k,x,z,{yaw,...opts}))
  const block=(k,x,z,w,d,floors,color,roof='flat',yaw=0,step=30,bays=100)=>place(item(k,x,z,{w,d,floors,color,roof,yaw,step,bays}),true)
  const green=(x,z,w,d)=>lot('park',x,z,0,{w,d})
  const row=(k,x,z,u,v,yaw=0)=>{
    const a=item(k,x,z,{id:objects.length+1,yaw})
    objects.push(...stroke(a,{x:u,z:v},objects))
  }
  route('central','main',8,-56,8,68)
  route('western','street',-44,-56,-44,68,0,'simple')
  route('west','street',-60,-40,-60,7)
  route('school','street',-27,-56,-27,7)
  route('garden','street',-9,-56,-9,7)
  route('ferry','street',26,-56,26,7)
  route('north','street',-44,-56,26,-56)
  route('cinema','street',-60,-40,26,-40)
  route('market','street',-60,-8,26,-8)
  route('quay','street',-60,7,26,7)
  route('ring','street',-60,-40,-60,7,17)
  route('schoolway','foot',-27,7,-27,38,2)
  route('shore','street',-60,38,59,38)
  route('south','street',-44,53,44,53)
  route('southedge','lane',-44,68,26,68)
  route('plaza','street',-26,38,-26,68)
  route('museum','street',-9,38,-9,68)
  route('resort','street',26,38,26,68)
  route('boatclub','lane',44,53,59,38,3)
  route('greenway','foot',26,7,26,38,-3)
  route('hills','street',74,-43,74,-6)
  route('east','street',92,-43,92,-6,3)
  route('beach','street',74,-6,92,-6)
  route('bluff','street',74,-43,92,-43)
  route('trail','foot',26,-40,74,-43,-5)
  finish('roads')
  // Leave sight lines from the parks to the river. Face the attractions
  // and transit shelters toward the street or the central square.
  lot('wheel',17.1,.12,-.23);lot('beacon',33.9,5.75)
  lot('fountain',-17.8,-.6)
  lot('hall',-.5,45.7,PI)
  lot('spire',-35.6,-31.7)
  lot('court',-17.5,-48)
  lot('court',-35.4,60,PI/2)
  for(const args of [[-17.6,-32,10.9,9.2],[17,-48.2,11,9],[17,46.1,11,8.7],[-34.3,46,10.5,9],[-51.9,-16,9,10],[82.4,-14.8,7.6,9.5],[-34.4,.15,9,8]])green(...args)
  for(let x of [-52,-34,-17,1,17,34])lot('stop',x,-20.87,PI)
  for(let x of [-52,-17,1,17])lot('stop',x,9.49,PI)
  for(let z of [-46,-31,-14,1,45,61])lot('stop',4.86,z,PI/2)
  for(let [x,z] of [[-15,4],[-21,4],[13,3.8],[20,3.8],[-4.6,49.8],[3.5,49.8],[-42,13.9],[-36,12.2],[12,12.1],[20,11.4]])lot('kiosk',x,z)
  for(let x=-55;x<33;x+=3.7){
    lot('bench',x,north(x)-1.01);lot('light',x+1.49,north(x+1.49)-.83)
  }
  for(let x=-51;x<52;x+=5.45){
    lot('bench',x,south(x)+1.1,PI);lot('light',x+1.68,south(x+1.68)+.92)
    lot('kiosk',x,south(x)+3.35,PI)
  }
  finish('civic')
  // Taller western ridge steps down toward the water. The main axis has a
  // tower pair to frame the approach from the south, and occupied corners.
  block('round',-.63,-32,9.1,9.7,37,3,'mast',0,62,100)
  block('steps',17,-32,10.4,9.8,28,0,'garden',PI,50,90)
  block('glass',-.86,-15.7,8.6,8.45,22,4,'solar',PI/2,28,95)
  block('twin',17.4,-15.6,10.35,9,27,4,'mast',PI,42,105)
  block('glass',-17.62,-15.94,10.4,8,16,3,'garden',0,26,95)
  block('steps',-.55,-48.2,9.7,10,29,7,'mast',0,43,100)
  block('twin',-35.65,-48.03,10.1,9.66,17,0,'garden',0,38,90)
  block('shop',-4,-.76,5.04,8.5,3,2,'gable')
  block('home',1.46,-.44,5.43,8.8,7,1,'garden',0,25,115)
  block('shop',-13.65,-.9,6.6,3.78,4,0,'flat',PI/2)
  block('shop',-22.6,-.83,6.4,3.85,5,2,'gable',-PI/2)
  block('round',35.1,-14.4,7.32,8.55,19,3,'garden',-PI/2,29,90)
  block('glass',34.45,-31.63,8.98,7.55,16,0,'solar',0,14,90)
  finish('centre')
  function fill(key,style){
    const route=key==='axis'?first:roads[key]
    const candidates=infill(route,objects,objects.length+1)
    for(const o of candidates){
      const h=rng()
      if(style==='residential'){
        o.kind=h<.56?'home':'shop'
        o.roof=h<.42?'gable':h<.7?'garden':'flat'
        o.floors=2+Math.floor(rng()*(o.kind==='home'?6:3))
        o.color=[0,1,2,0,5][Math.floor(rng()*5)]
      }
      if(style==='port'){
        o.floors=Math.min(o.floors,4+Math.floor(rng()*4))
        o.roof=h>.76?'gable':o.roof
      }
      if(style==='office')o.floors=Math.min(18,o.floors+Math.floor(rng()*5))
      o.bays=75+Math.floor(rng()*9)*5
      place(o,true)
    }
  }
  fill('quay','port');fill('market','port')
  fill('west','residential');fill('ring','residential')
  fill('cinema','office');fill('north','residential')
  finish('north')
  fill('shore','port');fill('south','residential');fill('resort','residential')
  fill('axis','office');fill('southedge','residential');fill('garden','office');fill('ferry','office');fill('central','office');fill('western','residential');fill('hills','residential');fill('east','port');fill('bluff','residential')
  finish('banks')
  row('car',-39.5,-28,-31,-28,PI/2);row('car',-22.5,-4.7,-13,-4.7,PI/2)
  row('car',-3.8,41.22,3,41.22,PI/2)
  row('car',-21.77,-51.98,-12.9,-51.98,PI/2)
  row('bloom',-56,12,-38,12);row('tree',-33,10.9,2.1,10.9)
  row('bloom',11,14.32,20.1,13.11);row('tree',28,-7,28,5)
  row('pine',-21.1,-43,-13.75,-43);row('bloom',-39,42,-30,42)
  for(const x of [-18,-1,17])row('tree',x-5,33.3,x+6,33.3)
  for(const x of [-14,-20,13,21,-4,3])for(const z of [2.4,-4.9,42.2,49.22])lot('tree',x,z)
  for(let i=0;i<19;i++)lot('tree',-65+8*Math.sin(i*.33),-21+13*Math.cos(i*.33))
  finish('finish')
  const plan={name:'云津市',version:1,objects}
  assert(withinBudget(objects))
  assert.deepEqual(parsePlan(plan),plan)
  return {plan,steps}
}
export function summary(plan){
  const objects=plan.objects,roads=network(objects)
  return {objects:objects.length,buildings:objects.filter(isBlock).length,roads:objects.filter(isRoad).length,
    length:Math.round(roads.reduce((n,r)=>n+r.len,0)),bridges:roads.reduce((n,r)=>n+r.spans.length,0),
    junctions:roads.reduce((n,r)=>n+r.joins.filter(j=>j.signal).length,0)/2,
    kinds:Object.fromEntries([...new Set(objects.map(o=>o.kind))].map(k=>[k,objects.filter(o=>o.kind===k).length]))}
}
