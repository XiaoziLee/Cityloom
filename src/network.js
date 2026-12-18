import {along,bridgeSpans,catalog,isRoad,nearest,path} from './plan.js'

const pavement={main:3.63,street:2.37,lane:1.59,foot:1.35}
const memo=new WeakMap()
const bounds=(a,b)=>[Math.min(a.x,b.x),Math.min(a.z,b.z),Math.max(a.x,b.x),Math.max(a.z,b.z)]
const disjoint=(a,b,pad=.13)=>a[0]>b[2]+pad||b[0]>a[2]+pad||a[1]>b[3]+pad||b[1]>a[3]+pad

// Plan objects are immutable. Their centres, normals, lengths and bridge spans
// are shared by the renderer, handles, vehicles and hit testing.
export function routeShape(o){
  const key=JSON.stringify(o)
  if(memo.get(o)?.key===key)return memo.get(o)
  const pts=path(o,.62),len=pts.at(-1).s,spans=bridgeSpans(pts)
  const width=catalog[o.kind][2],lane=pavement[o.kind]
  const box=bounds(pts[0],pts.at(-1)),edges=[]
  for(let i=1;i<pts.length;i++){
    const p=pts[i]
    box[0]=Math.min(box[0],p.x);box[1]=Math.min(box[1],p.z)
    box[2]=Math.max(box[2],p.x);box[3]=Math.max(box[3],p.z)
    if(o.bend||i===pts.length-1){
      const a=o.bend?pts[i-1]:pts[0]
      edges.push({a,b:p,box:bounds(a,p),dx:p.x-a.x,dz:p.z-a.z})
    }
  }
  const r={o,key,pts,len,width,lane,spans,edges,box}
  memo.set(o,r)
  return r
}
export function deck(r,s){
  for(let [a,b] of r.spans)if(s>a&&s<b){
    return Math.min((b-a)*.046,.89)*Math.sin(Math.PI*(s-a)/(b-a))
  }
  return 0
}
// Sample the actual pavement strip at its mesh vertices. The kerb ramps
// down before a crossing. Walkers use the identical linear interpolation.
export function sidewalkGrade(r,s){
  let factor=1
  for(const j of r.joins)factor=Math.min(factor,Math.max(0,(Math.abs(s-j.s)-j.half-.69)/.75))
  return .116+.055*factor
}
export function pavementHeight(r,s){
  if(r.o.kind==='foot')return .13
  let a=0,b=r.pts.length-1
  while(b-a>1){
    const mid=(a+b)>>1
    if(r.pts[mid].s<s)a=mid
    else b=mid
  }
  const u=r.pts[a].s,v=r.pts[b].s,f=(s-u)/Math.max(1e-8,v-u)
  const pavement=sidewalkGrade(r,u)*(1-f)+sidewalkGrade(r,v)*f
  let road=0
  for(const j of r.joins)if(!j.foot)road=Math.max(road,Math.min(1,(j.half-Math.abs(s-j.s)-.19)*4))
  return Math.max(pavement,.116+.038*road)
}
export function bridgeSlope(r,s){
  return Math.atan2(deck(r,s+.22)-deck(r,s-.22),.44)
}
// A pair of bent roads can intersect more than once. Work with the two
// arc lengths of each event rather than the closest pair of sampled vertices.
function crossings(r,q){
  const hits=[]
  function add(a,b){
    if(hits.some(p=>Math.abs(p.a-a)<.28&&Math.abs(p.b-b)<.28))return
    const u=along(r.pts,a),v=along(q.pts,b)
    const sin=Math.abs(u.tx*v.tz-u.tz*v.tx),cos=Math.abs(u.tx*v.tx+u.tz*v.tz)
    hits.push({a,b,sin,cos})
  }
  for(let e of r.edges){
    if(disjoint(e.box,q.box))continue
    for(let f of q.edges){
      if(disjoint(e.box,f.box))continue
      const det=e.dx*f.dz-e.dz*f.dx
      if(Math.abs(det)<1e-7)continue
      const dx=f.a.x-e.a.x,dz=f.a.z-e.a.z
      const t=(dx*f.dz-dz*f.dx)/det, u=(dx*e.dz-dz*e.dx)/det
      if(t>=-1e-6&&u>=-1e-6&&t<=1.000001&&u<=1.000001){
        add(e.a.s+t*(e.b.s-e.a.s),f.a.s+u*(f.b.s-f.a.s))
      }
    }
  }
  for(let p of [r.pts[0],r.pts.at(-1)]){
    const v=nearest(p,q.pts);if(v.dist<.13)add(p.s,v.s)
  }
  for(let p of [q.pts[0],q.pts.at(-1)]){
    const v=nearest(p,r.pts);if(v.dist<.13)add(v.s,p.s)
  }
  return hits
}
const isMajor=r=>['main','street'].includes(r.o.kind)
function addEvent(r,q,s,other,angle,phase){
  const {sin,cos}=angle
  const foot=q.o.kind==='foot'
  // A path meeting a street end-on is a sidewalk connection. It should
  // neither consume a full street block nor push back its signal lines.
  const endJoin=(s<.18||s>r.len-.18)&&(other<.18||other>q.len-.18)
  const a=along(r.pts,s),b=along(q.pts,other)
  const opposite=endJoin&&(a.tx*b.tx+a.tz*b.tz)*(s<.18?1:-1)*(other<.18?1:-1)<-.42
  const aligned=opposite||endJoin&&sin<.5&&(foot||r.o.kind==='foot')
  const half=aligned?(foot?.31:q.width*.5):Math.min(8,(q.width*.5+cos*r.width*.5)/Math.max(.26,sin))
  const signal=sin>.52&&isMajor(q)&&isMajor(r)&&!r.spans.some(([a,b])=>s>=a-.5&&s<=b+.5)
  r.joins.push({s,half,foot,signal,sin,phase,peer:q.o.id,other})
}
export function network(list,preview=false){
  const routes=list.filter(isRoad).map(o=>({...routeShape(o),joins:[]}))
  if(!preview)for(let i=0;i<routes.length;i++){
    const r=routes[i]
    for(let j=i+1;j<routes.length;j++){
      const q=routes[j]
      if(disjoint(r.box,q.box))continue
      for(let hit of crossings(r,q)){
        const rt=along(r.pts,hit.a),qt=along(q.pts,hit.b)
        const first=Math.abs(rt.tx)>Math.abs(qt.tx)
        addEvent(r,q,hit.a,hit.b,hit,first?0:1)
        addEvent(q,r,hit.b,hit.a,hit,first?1:0)
      }
    }
  }
  const byId=new Map(routes.map(r=>[r.o.id,r]))
  for(let r of routes){
    // Gather coincident approaches before combining nearby stop zones.
    // One node may include two halves of a continuous road, a side street
    // and a pedestrian bridge. Preserve motor connections individually.
    const raw=r.joins
    r.joins=[]
    for(const j of raw){
      const cluster=raw.filter(k=>Math.abs(k.s-j.s)<.15&&isMajor(byId.get(k.peer)))
      const best=cluster.filter(k=>k.signal).sort((a,b)=>b.sin-a.sin||a.peer-b.peer)[0]
      if(!best){r.joins.push(j);continue}
      if(j!==best)continue
      const extras=cluster.filter(k=>k!==best)
      if(extras.length){
        const p=along(r.pts,j.s)
        j.half=Math.max(...cluster.map(k=>k.half))
        j.links=cluster.map(({peer,other})=>({peer,other}))
        j.group=[r.o.id,...cluster.map(k=>k.peer)].sort((a,b)=>a-b).join('-')+'@'+
          Math.round(p.x*2)+','+Math.round(p.z*2)
        const thru=cluster.find(k=>k.other>.25&&k.other<byId.get(k.peer).len-.25)
        if(thru){
          const main=along(byId.get(thru.peer).pts,thru.other)
          j.phase=Number(Math.abs(main.tx)>=Math.abs(main.tz))
        }else j.phase=Number(Math.abs(p.tx)<Math.abs(p.tz))
      }
      r.joins.push(j)
    }
    r.joins.sort((a,b)=>a.s-b.s)
    const groups=[]
    for(let j of r.joins){
      if(j.foot&&r.joins.some(a=>a.signal&&Math.abs(a.s-j.s)<a.half+.12))continue
      const end=groups.at(-1)
      if(end&&end.s+end.half>=j.s-j.half-.92){
        const l=Math.min(end.s-end.half,j.s-j.half),h=Math.max(end.s+end.half,j.s+j.half)
        if(j.signal&&!end.signal)end.phase=j.phase
        Object.assign(end,{complex:true,s:(l+h)/2,half:(h-l)/2,sin:Math.max(j.sin,end.sin),foot:end.foot&&j.foot,signal:end.signal||j.signal})
      }else groups.push({...j})
    }
    r.joins=groups
    r.stops=[]
    if(isMajor(r))for(const j of r.joins){
      if(j.foot||j.sin<=.35)continue
      for(let side of [-1,1]){
        const s=j.s-side*(j.half+.42)
        if(s<.55||s>r.len-.55||r.spans.some(([a,b])=>s>=a-.12&&s<=b+.12))continue
        r.stops.push({s,side,center:j.s,signal:j.signal,phase:j.phase})
      }
    }
  }
  for(const r of routes){
    for(const j of r.joins){
      if(!j.signal||j.complex)continue
      const p=along(r.pts,j.s)
      j.crossSides=[]
      for(const {peer,other} of j.links||[j]){
        const q=byId.get(peer)
        for(const stop of q.stops){
          if(!stop.signal||stop.phase===j.phase||Math.abs(stop.s-other)>j.half+r.width*.5+1.9)continue
          const v=along(q.pts,stop.s)
          const dir=Math.sign((v.x-p.x)*p.tz-(v.z-p.z)*p.tx)
          if(dir&&!j.crossSides.includes(dir))j.crossSides.push(dir)
          if(dir&&Math.abs(stop.center-other)<.15&&j.sin>.76&&j.s>j.half+.3&&j.s<r.len-j.half-.3)
            stop.walk={peer:r.o.id,s:j.s,side:dir}
        }
      }
    }
  }
  for(const r of routes){
    const peers=r.joins.flatMap(j=>(j.links||[j]).map(k=>byId.get(k.peer).key))
    r.signature=r.key+JSON.stringify([r.joins,r.stops,peers])
  }
  return routes
}
// Signals have a common clock. Leave a clearance interval between directions.
export function signalColor(t,phase){
  const f=((t+9*phase)%18+18)%18
  return f<6.4?'green':f<7.35?'amber':'red'
}
// Lane-local simulation, distance measured from that lane's entrance.
// A car that has already passed its line clears the intersection.
export function laneTraffic(r,cars){
  const cruise=r.o.kind==='main'?3.7:2.55
  const lanes=new Map()
  for(const car of cars){
    let key=car.side*car.l
    if(!lanes.has(key))lanes.set(key,{cars:[],stops:r.stops.filter(q=>q.signal&&q.side===car.side).map(q=>({...q,d:car.side>0?q.s:r.len-q.s}))})
    car.d=car.phase;car.speed=cruise
    lanes.get(key).cars.push(car)
  }
  function step(dt,t){
    for(const lane of lanes.values()){
      const row=lane.cars
      row.sort((a,b)=>b.d-a.d)
      let ahead=row.at(-1).d+r.len,tail=row.at(-1).half
      for(const car of row){
        let room=ahead-tail-car.d-car.half-.37
        for(const stop of lane.stops){
          const gap=stop.d-.55-car.d-car.half
          if(gap>=-.01&&signalColor(t,stop.phase)!=='green')room=Math.min(room,gap)
        }
        const desired=Math.min(cruise,Math.sqrt(7.4*Math.max(0,room)))
        car.speed=Math.min(car.speed+dt*2.15,desired)
        car.d+=Math.max(0,Math.min(room,car.speed*dt))
        ahead=car.d;tail=car.half
        if(car.d>=r.len)car.d-=r.len
      }
    }
  }
  let prev=null
  return t=>{
    if(prev===null||t<prev||t-prev>3){
      for(let car of cars){car.d=car.phase;car.speed=cruise}
      // Start one cycle earlier so that the first displayed frame
      // already has queues at red lights, including after loading a plan.
      prev=t-18
    }
    while(t-prev>1e-6){
      const dt=Math.min(1/24,t-prev)
      prev+=dt;step(dt,prev)
    }
  }
}

// Walkers on a through street follow the zebra crossing on the intersecting
// road. They only leave the curb if enough time remains for the full crossing.
export function signalPost(r,stop){
  // Keep the pole between the stop line and the street edge, clear of
  // both the painted crossing and the approach of the other sidewalk.
  const {s,side}=stop,p=along(r.pts,s-side*.38)
  const d=-side*(r.width/2-.078)
  return {x:p.x+p.tz*d,z:p.z-p.tx*d,tx:p.tx,tz:p.tz}
}
export function walkCrossings(r){
  return r.joins.filter(j=>j.signal&&j.sin>.76&&j.s>j.half+.3&&j.s<r.len-j.half-.3)
}
// Do not start across a broad junction on the last green flash.
export const hasCrossing=(j,side)=>!j.crossSides||j.crossSides.includes(side)
export const crossingSpeed=j=>Math.max(.675,(2*j.half+.25)/7.18)
// The fastest pedestrian at the very front of a queue sets the last
// possible start. Those further back require more time to cross.
export const minimumCrossingTime=j=>2*(j.half+.064)/crossingSpeed(j)
export function canCross(t,phase,duration){
  const f=((t+phase*9)%18+18)%18
  return f<=6.15&&f+duration<=8.65
}
// A dead-end footway stops on the apron. Extending it to the center of
// the intersecting road would spawn pedestrians in a live lane.
export function sidewalkLimits(r){
  let start=0,end=r.len
  for(const j of r.joins){
    if(j.foot)continue
    if(j.s<j.half+.3)start=Math.max(start,j.s+j.half+.18)
    if(j.s>r.len-j.half-.3)end=Math.min(end,j.s-j.half-.18)
  }
  return {start,end,span:Math.max(0,end-start)}
}
export function footTraffic(r,people){
  const {start,end,span}=sidewalkLimits(r)
  const entry=p=>p.side>0?start:r.len-end
  if(span<.5){people.length=0;return ()=>{}}
  const normal=r.lane*.5+.144
  const zones=walkCrossings(r)
  const approaches=zones.map(j=>({...j,signalState:j,wait:j.half+.064,speed:crossingSpeed(j)}))
  for(const [i,p] of people.entries()){
    p.track=normal+.032*Math.sin(2.41*i+.87*r.o.id)
    p.rest=0;p.walk=0;p.motion=1;p.stagger=.055*((i*13)%6);p.entry=entry(p);p.span=span
  }
  let prev=null
  const queues=[-1,1].map(side=>people.filter(p=>p.side===side))
  // A queue opens out on the crossing and merges back onto the curb.
  // Stay inside the 0.46-wide zebra, with room for arms and a backpack.
  // The longitudinal speed and last possible release time stay unchanged.
  for(const row of queues)for(const [i,p] of row.entries()){
    p.spread=row.length===1?0:.094*Math.sin(i*2.413+r.o.id*.89)
  }
  function step(p,dt,t,room){
    const s=p.side===1?p.d:r.len-p.d
    let d=dt*p.speed,stretch=1,crossing=false
    for(const z of approaches){
      if(!hasCrossing(z,p.side))continue
      const left=(z.s-s)*p.side
      if(Math.abs(left)>z.wait+.625)continue
      // Project walking speed onto the street axis at the corner. The
      // feet advance by distance along the sidewalk, including sideways travel.
      const q=clamp01((z.wait+.598-Math.abs(left))/.598)
      stretch=Math.hypot(1,6*(r.width*.5+.42-p.track)*q*(1-q)/.598)
      d/=stretch
      if(left< -z.wait)break
      const edge=z.wait+p.stagger
      const clear=(edge+z.wait)/z.speed
      if(left>=edge-.0001){
        const held=z.signalState.holdSide===p.side&&t<z.signalState.holdUntil
        if(held||!canCross(t,z.phase,clear))d=Math.min(Math.max(0,left-edge),d)
      }else{
        crossing=true;d=z.speed*dt
        const u=clamp01((z.wait-Math.abs(left))/.73)
        if(u>0&&u<1)stretch=Math.hypot(1,p.spread*6*u*(1-u)/.73)
      }
      break
    }
    if(!crossing)d=Math.min(d,Math.max(0,room))
    p.rest=Number(d<1e-5)
    p.motion+=(1-p.rest-p.motion)*(1-Math.exp(-dt*15))
    p.walk+=d*stretch
    p.d=p.entry+(p.d-p.entry+d)%span
  }
  return t=>{
    if(!approaches.length){
      for(const p of people){
        p.d=p.entry+((p.phase+p.speed*t)%span+span)%span
        p.offset=r.o.kind==='foot'?.29:p.track
        p.walk=p.phase+t*p.speed
      }
      return
    }
    if(prev==null||t<prev||t-prev>3){
      for(const p of people){p.d=p.entry+p.phase%span;p.walk=p.phase;p.motion=1}
      prev=t-18
    }
    while(prev<t-1e-6){
      const dt=Math.min(t-prev,.085)
      prev+=dt
      for(const row of queues){
        if(!row.length)continue
        row.sort((a,b)=>b.d-a.d)
        let ahead=row.at(-1).d+span
        for(const p of row){
          step(p,dt,prev,ahead-p.d-.208)
          ahead=p.d
        }
      }
    }
    for(const p of people){
      const s=p.side===1?p.d:r.len-p.d
      p.offset=p.track;p.angle=0
      for(const z of approaches){
        if(!hasCrossing(z,p.side))continue
        const distance=Math.abs(s-z.s),q=clamp01((z.wait+.598-distance)/.598)
        if(q<=0)continue
        const k=r.width*.5+.42-p.track
        const u=clamp01((z.wait-distance)/.73)
        p.offset+=k*q*q*(3-2*q)+p.spread*u*u*(3-2*u)
        const slope=6*k*q*(1-q)/.598+6*p.spread*u*(1-u)/.73
        p.angle=p.side*Math.atan(slope*Math.sign(z.s-s))
        break
      }
    }
  }
}
const clamp01=x=>Math.min(1,Math.max(0,x))
