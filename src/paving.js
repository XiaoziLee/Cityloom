import {Geo} from './geo.js'
import {isRoad,isBlock,point,land,nearest,distanceLot,north,south} from './plan.js'
import {routeShape} from './network.js'

const hardscape=new Set(['hall','spire','wheel','fountain','kiosk','stop','court','park','beacon'])
const attractsWalk=new Set(['bench','kiosk','light','stop','wheel','beacon'])
const beach=new Set(['tree','bloom','pine','bench','light','stop'])
const stone='#dfd6c1',edge='#c6b994'
const nearby=(p,r,d)=>p.x>=r.box[0]-d&&p.z>=r.box[1]-d&&p.x<=r.box[2]+d&&p.z<=r.box[3]+d

// Paving is derived geometry. It never takes a slot on the plan or captures a click.
export function paving(list,mat){
  const routes=list.filter(isRoad).map(routeShape),lots=list.filter(o=>!isRoad(o))
  const g=new Geo(),masks=[]
  function paved(a,b,c,d,h,col=stone,fx=13){
    const corners=[a,b,c,d]
    if(corners.some(p=>!land(p.x,p.z)))return
    g.face(...corners.map(p=>[p.x,h,p.z]),col,fx)
  }
  for(const o of lots){
    const b=isBlock(o),car=o.kind==='car'
    if(!b&&!car&&!hardscape.has(o.kind))continue
    const extra=car?0:o.kind==='wheel'||o.kind==='fountain'?.73:.29
    const w=o.w*.5+extra,d=o.d*.5+extra
    const p=(u,v)=>point(o,w*u,d*v)
    if(o.kind!=='park')paved(p(-1,1),p(1,1),p(1,-1),p(-1,-1),.009+(o.id%7)*.00084,car?'#879192':stone,car?0:13)
    if(car)continue
    for(let [i,j] of [[0,1],[1,0],[-1,0],[0,-1]]){
      let mid=p(i,j),target=null,reach=i===0&&j===1?4.45:2.9
      for(const route of routes){
        if(!nearby(mid,route,reach+route.width/2))continue
        const q=nearest(mid,route.pts),dist=q.dist-route.width*.5
        const project=(q.x-mid.x)*(mid.x-o.x)+(q.z-mid.z)*(mid.z-o.z)
        if(dist>=reach||project<.73*q.dist*Math.hypot(mid.x-o.x,mid.z-o.z))continue
        target=q;reach=dist
      }
      if(!target||reach<.01)continue
      const {x,z,dist}=target,dx=(x-mid.x)/dist,dz=(z-mid.z)/dist
      const frontage=b&&reach<1.76
      const half=frontage?(i?d:w)-.239:Math.min((i?d:w)*.79,b&&j===1?1.26:.82)
      const center=(reach-extra)*.5
      masks.push({kind:'lawn',id:'entry-'+o.id+'-'+i+'-'+j,x:mid.x+dx*center,z:mid.z+dz*center,
        w:half*2,d:reach+extra+.43,yaw:Math.atan2(dx,dz)})
      const local=(s,k)=>({x:mid.x+dx*s-dz*k*half,z:mid.z+dz*s+dx*k*half})
      if(frontage){
        // A continuous apron leads from the entrance to the back edge
        // of the public sidewalk. Clip the lower ends at angled streets.
        const p0=local(-extra-.061,-1),p1=local(-extra-.061,1)
        const q0=local(reach+.128,-1),q1=local(reach+.128,1)
        const y=.108+o.id%7*.00089
        paved(p0,p1,q1,q0,y,'#d6cebd')
        for(const [a,b] of [[p0,q0],[q1,p1]])g.face([a.x,.009,a.z],[b.x,.009,b.z],[b.x,y,b.z],[a.x,y,a.z],'#988f7f',24)
      }else paved(local(-extra-.32,-1),local(-extra-.32,1),local(reach+.23,1),local(reach+.23,-1),.017+o.id%5*.0011,'#ded2b9')
    }
  }
  // Build a waterside walk only where the player installed amenities.
  // The shore rails end at every bridge and never cross a building footprint.
  for(const [bank,sign,from,to] of [[north,-1,-97,39],[south,1,-95,83]]){
    const nodes=lots.filter(o=>attractsWalk.has(o.kind)&&Math.abs(o.z-bank(o.x))<5.3)
    if(!nodes.length)continue
    const solids=lots.filter(o=>!beach.has(o.kind)&&Math.abs(o.z-bank(o.x))<14)
    const pos=(x,v,h)=>[x,h,bank(x)+sign*v]
    for(let x=from;x<to;x+=1){
      const m=x+.5,p={x:m,z:bank(m)}
      if(!nodes.some(o=>Math.abs(o.x-m)<5.3))continue
      const inner={x:m,z:p.z+sign*1.33}
      let depth=2.32
      if(solids.some(o=>distanceLot(inner,o)<1.38))depth=.67
      masks.push({kind:'lawn',id:'pier-'+sign+'-'+x,x:m,z:p.z+sign*depth*.5,w:1,d:depth,yaw:0})
      g.face(pos(x,.19,.024),pos(x+1,.19,.024),pos(x+1,depth,.024),pos(x,depth,.024),stone,13)
      for(let v of [.22,depth-.065])
        g.face(pos(x,v,.027),pos(x+1,v,.027),pos(x+1,v+.062,.027),pos(x,v+.062,.027),edge)
      if(routes.some(r=>nearby(p,r,4.1)&&nearest(p,r.pts).dist<r.width/2+.73))continue
      if(solids.some(o=>Math.abs(o.x-m)<11&&distanceLot(p,o)<.48))continue
      g.beam(pos(x,.12,.48),pos(x+1,.12,.48),.054,'#795c45')
      g.beam(pos(x,.12,.266),pos(x+1,.12,.266),.026,'#4d6968')
      g.beam(pos(x,.12,0),pos(x,.12,.48),.073,'#48605d')
      g.beam(pos(x+1,.12,0),pos(x+1,.12,.48),.072,'#48605d')
      if(x%5===0){
        g.cyl(x,.018,bank(x)+sign*.14,.102,.64,'#3c5d5e',7)
        g.cyl(x,.66,bank(x)+sign*.14,.103,.102,'#fff1bc',7,.103,3)
      }
    }
  }
  if(!g.i.length)return null
  const mesh=g.mesh(mat,false)
  mesh.userData.masks=masks
  return mesh
}
