import {presentation,resetRide,suspension} from './motion.js'
import {along,clamp} from './plan.js'
import {deck,bridgeSlope,signalColor,hasCrossing} from './network.js'

const mod=(n,d)=>(n%d+d)%d
const toD=(lane,s)=>lane.side>0?s:lane.r.len-s
const gap=.36
const lanesOf=r=>r.o.kind==='main'?[.123,.363]:[.246]

// Positive d follows the direction of travel. On either carriageway
// (-tz,tx) points to the driver's right.
export function lanePose(lane,d){
  const {r,side,l}=lane,s=toD(lane,d),p=along(r.pts,s)
  const norm=Math.hypot(p.tx,p.tz)||1
  const tx=p.tx*side/norm,tz=p.tz*side/norm
  return {x:p.x-tz*l,z:p.z+tx*l,tx,tz,
    y:deck(r,s)+.145+(r.o.id-1)%11*.00072,pitch:bridgeSlope(r,s)*side}
}

// Two lane tangents determine a cubic fillet. Reparameterize by integrated
// arc length so speed and wheel rotation do not depend on the curve parameter.
function connector(start,end,lead=1,trail=lead){
  const det=start.tx*end.tz-start.tz*end.tx
  const dot=start.tx*end.tx+start.tz*end.tz
  const continuation=dot>.71
  if(!continuation&&Math.abs(det)<.715)return null
  const dx=end.x-start.x,dz=end.z-start.z
  let a,b,k
  if(continuation){
    const distance=Math.hypot(dx,dz)
    if(dx*start.tx+dz*start.tz<.65*distance||dx*end.tx+dz*end.tz<.65*distance)return null
    a=b=distance;k=1/3
  }else{
    a=(dx*end.tz-dz*end.tx)/det;b=(start.tx*dz-start.tz*dx)/det
    if(a<.52||b<.52||Math.max(a,b)>9)return null
    if(Math.max(a,b)>2.5*Math.min(a,b)){
      // One arm can have a much deeper setback at a skew fork. Match
      // tangents with a circular corner and extend its straight approach
      // instead of dragging the curve through the opposite sidewalk.
      const radius=Math.min(a,b),inset=a-radius,outset=b-radius
      const step=(p,d)=>({...p,x:p.x+d*p.tx,z:p.z+d*p.tz})
      const fillet=connector(step(start,inset),step(end,-outset))
      if(!fillet)return null
      const {pts}=fillet
      for(const p of pts)p.s+=inset
      fillet.len+=inset+outset
      if(inset>0)pts.unshift({...start,s:0,curvature:0})
      if(outset>0)pts.push({...end,s:fillet.len,curvature:0})
      return fillet
    }
    const angle=Math.acos(clamp(dot,-1,1))
    k=4/3*Math.tan(angle*.25)/Math.tan(angle*.5)
  }
  const x1=start.x+lead*k*a*start.tx,z1=start.z+lead*k*a*start.tz
  const x2=end.x-trail*k*b*end.tx,z2=end.z-trail*k*b*end.tz
  let x=start.x,z=start.z,len=0,bend=0
  const pts=[]
  for(let i=0;i<=40;i++){
    const t=i/40,u=1-t
    const evalAt=(a,b,c,d)=>u*u*u*a+3*t*u*u*b+3*t*t*u*c+t*t*t*d
    const derivative=(a,b,c,d)=>3*(u*u*(b-a)+2*u*t*(c-b)+t*t*(d-c))
    const px=evalAt(start.x,x1,x2,end.x),pz=evalAt(start.z,z1,z2,end.z)
    const vx=derivative(start.x,x1,x2,end.x),vz=derivative(start.z,z1,z2,end.z)
    const speed=Math.hypot(vx,vz)
    if(speed<.04)return null
    const ax=6*(u*(x2-2*x1+start.x)+t*(end.x-2*x2+x1))
    const az=6*(u*(z2-2*z1+start.z)+t*(end.z-2*z2+z1))
    const curvature=(vx*az-vz*ax)/(speed**3)
    bend=Math.max(bend,Math.abs(curvature))
    len+=Math.hypot(px-x,pz-z)
    pts.push({x:px,z:pz,tx:vx/speed,tz:vz/speed,s:len,curvature})
    x=px;z=pz
  }
  if(bend>1.72)return null
  return {len,pts,bend,y0:start.y,y1:end.y,dir:continuation?0:Math.sign(det)}
}

export function arcPose(path,d){
  const {pts,len,y0,y1}=path
  d=clamp(d,0,len)
  let lo=0,hi=pts.length-1
  while(hi-lo>1){
    const j=(lo+hi)>>1
    if(pts[j].s<d)lo=j
    else hi=j
  }
  const a=pts[lo],b=pts[hi],f=(d-a.s)/(b.s-a.s)
  const mix=k=>a[k]+f*(b[k]-a[k])
  const tx=mix('tx'),tz=mix('tz'),l=Math.hypot(tx,tz)
  return {x:mix('x'),z:mix('z'),tx:tx/l,tz:tz/l,curvature:mix('curvature'),y:y0+(y1-y0)*d/len,pitch:0}
}

// A centreline can be smooth while the inside wheels run over the kerb.
// Check the swept footprint against the two actual asphalt ribbons.
function containsWheel(r,x,z,pad){
  const width=r.lane*.5-pad
  for(const {a,dx,dz,box} of r.edges){
    if(x<box[0]-width||x>box[2]+width||z<box[1]-width||z>box[3]+width)continue
    const u=x-a.x,v=z-a.z,t=clamp((u*dx+v*dz)/(dx*dx+dz*dz||1),0,1)
    if((u-dx*t)**2+(v-dz*t)**2<=width*width)return true
  }
  return false
}
function clearsCorner(path,r,q){
  for(const p of path.pts)for(const s of [-.253,.253])for(const d of [-.36,0,.36]){
    const x=p.x+p.tx*d+p.tz*s,z=p.z+p.tz*d-p.tx*s
    if(!containsWheel(r,x,z,.01)&&!containsWheel(q,x,z,.01))return false
  }
  return true
}
function fitCorner(start,end,r,q){
  const base=connector(start,end)
  if(!base||clearsCorner(base,r,q))return base
  // Keep the end positions and headings. Lengthening either tangent
  // moves the turn toward the middle of the intersection.
  for(const [lead,trail] of [[1.12,1.12],[1.24,1.24],[1.45,.95],[.95,1.45],[1.66,.84],[.84,1.66],[1.82,.91],[.91,1.82],[1.42,1.42],[1.5,1.33],[1.33,1.5],[1.24,.7],[.7,1.24]]){
    const path=connector(start,end,lead,trail)
    if(path&&clearsCorner(path,r,q))return path
  }
  return null
}
function busPath(path,r){
  const q=path.out.r
  if(path.bend>1.08)return null
  const fits=p=>p&&p.bend<=1&&p.pts.every(v=>{
    for(const s of [-.299,.299])for(const d of [-.965,-.676,0,.617,.965]){
      const x=v.x+v.tx*d+v.tz*s,z=v.z+v.tz*d-v.tx*s
      if(!containsWheel(r,x,z,.01)&&!containsWheel(q,x,z,.01))return false
    }
    return true
  })
  if(fits(path))return path
  // Sample points carry plan coordinates only. Preserve both road elevations
  // when refitting a wider arc for the bus and its tracking camera.
  const start={...path.pts[0],y:path.y0},end={...path.pts.at(-1),y:path.y1}
  for(const [a,b] of [[1.1,1.05],[1.25,1.25],[1.2,.95],[.95,1.2]]){
    const alt=connector(start,end,a,b)
    if(fits(alt))return {...path,...alt}
  }
  return null
}
export function roadGraph(routes){
  const lanes=[],byRoad=new Map(),hubs=new Map()
  for(const r of routes){
    if(r.o.kind==='foot'||r.len<=7)continue
    const row=[]
    for(const side of [-1,1])for(const [index,track] of lanesOf(r).entries()){
      const lane={r,side,index,l:r.lane*track,nodes:[],cars:[],speed:r.o.kind==='main'?3.7:2.55}
      row.push(lane);lanes.push(lane)
    }
    byRoad.set(r.o.id,row)
  }
  for(const lane of lanes){
    const {r}=lane
    for(const j of r.joins){
      if(!j.signal)continue
      const center=toD(lane,j.s),line=center-j.half-.97
      if(line<0||!r.stops.some(s=>s.side===lane.side&&Math.abs(toD(lane,s.s)-line-.55)<.01))continue
      const tag=r.o.id<j.peer?[r.o.id,j.peer,j.s]:[j.peer,r.o.id,j.other]
      const key=j.group||tag.join('/')
      if(!hubs.has(key))hubs.set(key,{key,active:[]})
      const hub=hubs.get(key)
      const node={j,hub,line,center,clear:center+j.half+.9,turns:[],terminal:center+j.half+.8>r.len}
      lane.nodes.push(node)
      if(j.complex||!j.links&&j.sin<.83)continue
      const entry=center-j.half-.06,start=lanePose(lane,entry)
      if(deck(r,toD(lane,entry))>.001)continue
      for(const {peer,other} of j.links||[j]){
        const others=byRoad.get(peer)
        if(!others)continue
        const match=others[0].r.joins.find(v=>v.signal&&!v.complex&&
          (j.group?v.group===j.group:v.peer===r.o.id)&&Math.abs(v.s-other)<.15)
        if(!match)continue
        for(const out of others){
          const exit=toD(out,match.s)+match.half+.06
          if(exit+2.9>out.r.len||deck(out.r,toD(out,exit))>.001)continue
          const end=lanePose(out,exit)
          const right=start.tx*end.tz-start.tz*end.tx>0
          // Use the outer lane for a right turn, the median lane for a left.
          if(out.index!==Number(right&&out.r.o.kind==='main'))continue
          if(!node.terminal&&r.o.kind==='main'&&lane.index!==Number(right))continue
          const path=fitCorner(start,end,r,out.r)
          if(path)node.turns.push({out,entry,exit,match,...path})
        }
      }
    }
    for(const n of lane.nodes){
      // Prefer a wider path for a bus. Track the front axle and the
      // rear overhang even after the vehicle has left an avenue.
      n.busTurns=n.terminal?n.turns.map(p=>busPath(p,r)).filter(Boolean):[]
    }
    lane.nodes.sort((a,b)=>a.line-b.line)
    lane.start=0;lane.end=r.len
    for(const j of r.joins){
      if(j.foot)continue
      const d=toD(lane,j.s)
      if(d<j.half+.28)lane.start=Math.max(lane.start,d+j.half+.39)
      if(d>r.len-j.half-.8&&!lane.nodes.some(n=>n.j===j&&n.turns.length))
        lane.end=Math.min(lane.end,d-j.half-.38)
    }
    lane.span=lane.end-lane.start
    lane.nodes=lane.nodes.filter(n=>n.line>lane.start&&n.center<lane.end+.01)
    lane.openExit=lane.nodes.some(n=>!n.terminal&&n.clear+2.5>lane.end)
  }
  for(const l of lanes)for(const n of l.nodes)for(const turn of n.turns){
    if(turn.exit<turn.out.start+.1)turn.out.fed=true
  }
  return {byRoad,lanes,hubs:[...hubs.values()]}
}


// Choose a route upstream. Only a long standstill with a blocked exit
// can trigger a new choice, before a protected signal, never on the arc.
function planNext(c){
  const lane=c.lane
  c.waitSince=null
  c.node=lane.nodes.find(j=>j.line>=c.d-.001)
  c.turn=null
  const node=c.node
  if(!node?.turns.length)return
  const hash=mod(73*c.id+41*node.j.peer+17*c.visits+Math.floor(node.j.s*11),101)
  // Avoid funnelling an entire block into its final, compulsory turn.
  // A crowded inbound street offers more drivers an earlier side exit.
  const pressure=lane.nodes.at(-1).terminal&&lane.cars.length>lane.population+2
  if(!node.terminal&&(c.bus||hash>=(pressure?88:43)))return
  const choices=c.bus&&node.busTurns.length?node.busTurns:node.turns
  // Prefer an outlet without a queue backing up to the intersection.
  for(let i=0;i<choices.length;i++){
    const path=choices[(hash+i)%choices.length]
    const out=path.out
    const capacity=out.nodes.at(-1)?.terminal?out.population+2:out.span/5.4
    if(out.span>0&&out.cars.length<Math.max(2,capacity)){
      c.turn=path;return
    }
  }
  if(node.terminal||pressure){
    // At a compulsory junction prefer the escape with room close to the merge.
    let best=Infinity
    for(const path of choices){
      const out=path.out
      if(!node.terminal&&out.cars.length>out.span/5)continue
      const cost=out.cars.length/Math.max(1,out.population)+
        out.cars.filter(v=>v.d>path.exit-2&&v.d<path.exit+6).length
      if(cost<best){c.turn=path;best=cost}
    }
  }
}
function receive(c,lane,d){
  c.lane=lane;c.d=d;c.visits++
  c.arrived=!!c.path;c.path=null;c.u=0
  planNext(c)
  lane.cars.push(c)
}

function crossingFree(c,walkers,time){
  const {node,turn,lane}=c
  // The exit zebra is used by pedestrians from the incoming road.
  // Check the whole swept width, including a pedestrian about to step off.
  if(!turn.dir)return true
  const crowd=walkers.get(lane.r.o.id)
  if(!crowd)return true
  const side=-lane.side*turn.dir
  if(!hasCrossing(node.j,side))return true
  const {s,half}=node.j
  for(const p of crowd.people){
    if(p.side!==side)continue
    const ahead=(s-(p.side===1?p.d:lane.r.len-p.d))*p.side
    if(node.hub.first===c&&time<node.j.holdUntil&&ahead>=half+.04)continue
    if(ahead> -half-.12&&ahead<half+1.95&&!p.rest)return false
  }
  return true
}

export function compatible(lane,turn,bus,other){
  if(lane.r!==other.source.r)return false
  if(!turn&&!other.route)return true
  if(bus||other.car.bus||other.node.j.group||other.node.j.sin<.994)return false
  if(turn&&turn.dir!==1||other.route&&other.route.dir!==1)return false
  if(lane.side!==other.source.side)return true
  return lane.index!==other.source.index&&!!turn!==!!other.route
}

function canEnter(c,time,walkers){
  const {node,turn,lane}=c
  const f=mod(time+9*node.j.phase,18)
  if(signalColor(time,node.j.phase)!=='green')return false
  if(node.hub.first&&node.hub.first!==c&&time<node.hub.deadline)return false
  // Leave time to clear the exit zebra before the other walk signal.
  const toClear=turn?turn.entry-node.line+turn.len+.6:node.clear-node.line
  const limit=turn?bendSpeed(turn,c):lane.speed
  const run=Math.max(0,limit-c.speed)
  if(f+(toClear+2*c.half+run*run/4.3)/limit>8.86)return false
  for(const other of node.hub.active){
    if(other.source.r!==lane.r)return false
    if(!other.turning&&!turn)continue
    // The outside lane peels away from the inner lane. Its right turns
    // can run beside through traffic or an opposing right turn. Protect
    // left turns, long vehicles and skew junctions as a single movement.
    if(!compatible(lane,turn,c.bus,other))return false
  }
  if(!turn){
    for(const v of lane.cars){
      if(v.d<=c.d)continue
      if(v.d-v.half+v.speed*v.speed/6.9<node.clear+2*c.half+gap)return false
    }
    return true
  }
  return freeExit(turn,c)&&crossingFree(c,walkers,time)
}
function freeExit(turn,c){
  // Reserve just the merge zone. Independent junctions on the same
  // long street can feed it during the same green phase.
  for(const other of turn.out.merges)if(Math.abs(other.exit-turn.exit)<8)return false
  // Reserve room beyond the arc for this vehicle's full length. A vehicle
  // on the receiving road still passing the merge has priority.
  for(const v of turn.out.cars){
    if(v.d>turn.exit-2.1-v.half&&v.d<turn.exit+2*c.half+v.half+gap+.82)return false
  }
  // Keep the last space on the block for the queue in the through lane.
  // Otherwise a terminal turn can refill the block at every red, indefinitely.
  for(const v of turn.out.cars){
    if(!v.node||v.node.j!==turn.match||v.turn||v.waitSince==null)continue
    if(turn.out.cars.some(q=>q.d>turn.exit&&q.d<turn.exit+4.6))return false
  }
  return true
}
const bendSpeed=(path,c)=>Math.min(c.bus?1.62:2.12,Math.sqrt(2.28/Math.max(.2,path.bend)))
const timestep=1/30
export function trafficSystem(routes,fleet,walkers=new Map(),graph=roadGraph(routes)){
  const cars=fleet.map((c,i)=>{
    const initial=graph.byRoad.get(c.road).find(l=>l.side===c.side&&Math.abs(l.l-c.l)<1e-5)
    return Object.assign(c,{initial,id:i+1})
  })
  // At disconnected boundaries the car has faded out. Recycle displaced
  // cars into free upstream slots instead of trapping them on a short spur.
  const recycle=[]
  for(const l of graph.lanes)l.population=0
  for(const c of cars)c.initial.population++
  const entries=graph.lanes.filter(l=>!l.fed&&l.start<.001)
  function redistribute(){
    let pending=0
    for(const c of recycle){
      const open=l=>l.span>5&&!l.merges.size&&!l.cars.some(v=>
        Math.min(v.d-l.start,l.end-v.d)<v.half+c.half+gap+.23)
      const home=c.initial
      let target=!home.fed&&home.cars.length<home.population&&open(home)?home:null
      if(!target){
        // Feed an open boundary before replenishing streets that already
        // receive real traffic from the neighbouring intersection.
        let best=Infinity
        for(const l of entries){
          if(l.r.o.kind!==home.r.o.kind&&(c.bus||home.r.o.kind==='lane'||l.r.o.kind==='lane'))continue
          if(l.cars.length>=Math.max(2,l.span/5.5)||!open(l))continue
          const demand=l.cars.length/Math.max(1,l.population)
          if(demand<best){target=l;best=demand}
        }
      }
      if(!target)target=graph.lanes.find(l=>l.r.o.kind===home.r.o.kind&&l.cars.length<l.population&&open(l))
      if(!target&&c.lane.openExit){
        if(open(c.lane))target=c.lane
        else {recycle[pending++]=c;continue}
      }
      if(!target)target=c.lane
      c.speed=Math.min(c.speed,target.speed)
      receive(c,target,target.start)
    }
    recycle.length=pending
  }
  function reset(t){
    recycle.length=0
    for(const hub of graph.hubs){hub.active.length=0;hub.first=null}
    for(const r of routes)for(const j of r.joins){delete j.holdUntil;delete j.holdSide}
    for(const l of graph.lanes){l.cars.length=0;l.merges=new Set()}
    for(const c of cars){
      c.speed=c.initial.speed;c.visits=0;c.pass=null;c.mileage=c.phase;c.brake=0
      resetRide(c)
      c.crossings=0;c.lastTurn=0
      c.enteredAt=null;c.path=null
      const l=c.initial
      receive(c,l,l.start+c.phase/l.r.len*Math.max(0,l.span))
    }
    for(const crowd of walkers.values())crowd.tick(t)
  }
  function release(){
    for(const hub of graph.hubs){
      for(let i=hub.active.length-1;i>=0;i--){
        const pass=hub.active[i],c=pass.car
        if(c.mileage<pass.until)continue
        pass.target?.merges.delete(pass)
        hub.active.splice(i,1)
        if(c.pass===pass)c.pass=null
      }
    }
  }
  function authorize(c,time){
    const {lane,node,turn}=c
    const distance=turn?turn.entry+turn.len+.76:node.clear
    c.pass={car:c,source:lane,node,route:turn,turning:!!turn,until:c.mileage+distance+c.half-c.d,time}
    if(turn){c.pass.target=turn.out;c.pass.exit=turn.exit;turn.out.merges.add(c.pass)}
    node.hub.active.push(c.pass)
    if(node.hub.first===c)node.hub.first=null
  }
  // If a whole cycle goes by without an opening, give the oldest
  // waiting driver a protected start to its next green. Only the conflicting
  // crossing waits. Anyone already on the zebra finishes normally.
  function priority(green){
    const waiting=cars.filter(c=>!c.path&&!c.pass&&c.waitSince!=null&&
      green-c.waitSince>=18&&mod(green+9*c.node.j.phase,18)===0)
    waiting.sort((a,b)=>a.waitSince-b.waitSince)
    for(const c of waiting){
      const {node:{j,hub},lane}=c
      if(hub.first&&hub.deadline>green)continue
      if(c.turn&&!freeExit(c.turn,c)){
        // The driver is stationary at a red light. At a T junction a
        // second outlet may have cleared since approaching the queue.
        const paths=c.bus&&c.node.busTurns.length?c.node.busTurns:c.node.turns
        const open=paths.find(turn=>freeExit(turn,c))
        if(!open){
          // A shared through lane can continue ahead at the next green
          // instead of queuing into an already blocked side street.
          if(!c.node.terminal)c.turn=null
          continue
        }
        c.turn=open
      }
      hub.first=c;hub.deadline=green+1.4
      if(c.turn){
        j.holdSide=-lane.side*c.turn.dir
        j.holdUntil=green+6.2
      }
    }
  }
  function advance(time){
    const dt=timestep
    const tick=Math.round(time/dt)
    if((tick+18)%270===0)priority((tick+18)/30)
    for(const crowd of walkers.values())crowd.tick(time)
    release()
    for(const lane of graph.lanes){
      const row=lane.cars
      if(!row.length)continue
      row.sort((a,b)=>b.d-a.d)
      // Wrap only at a disconnected boundary. Keep the headway across
      // that seam so a vehicle cannot reappear on top of the queue.
      // At a junction bordering the edge of the world, the last
      // zebra must drain independently of a queue at the other end.
      let ahead=lane.openExit?Infinity:row.at(-1).d+lane.span-row.at(-1).half
      for(let i=0;i<row.length;i++){
        const c=row[i],j=c.node,turn=c.turn
        let room=ahead-c.d-c.half-gap,limit=lane.speed
        if(lane.merges.size)for(const merge of lane.merges){
          if(merge.car!==c&&merge.exit-lane.start<6)room=Math.min(room,lane.end-c.d-.001)
        }
        if(j){
          const toLine=j.line-c.d-c.half
          if(!c.pass&&toLine<.01)c.waitSince??=time
          if(turn){
            limit=Math.min(limit,Math.sqrt(bendSpeed(turn,c)**2+5.7*Math.max(0,turn.entry-c.d-.14)))
          }
          if(!c.pass&&toLine<4.4){
            const allowed=canEnter(c,time,walkers)
            if(!allowed)room=Math.min(room,toLine)
            else if(toLine<=Math.max(.003,(c.speed+dt*2.15)*dt)&&room>=toLine){
              authorize(c,time)
            }
          }
        }
        const speed=Math.min(c.speed+dt*2.15,limit,Math.sqrt(6.9*Math.max(0,room)))
        const ds=Math.min(speed*dt,Math.max(0,room))
        c.speed=speed;c.d+=ds;c.mileage+=ds
        ahead=c.d-c.half
        if(j&&c.pass&&turn&&c.d>=turn.entry){
          c.path=turn;c.u=c.d-turn.entry;c.enteredAt=time
          row.splice(i--,1)
          continue
        }
        if(j&&c.d>j.clear+c.half){
          c.visits++;planNext(c)
        }
        if(c.d>=lane.end&&lane.span>0){
          // Passing a stop line close to the map edge can leave the
          // rear bumper outside the map. Never carry that reservation
          // into a new road or into the next trip on the same lane.
          if(c.pass){
            c.pass.until=c.mileage
            c.pass=null
          }
          if(lane.openExit||lane.fed||lane.cars.length>lane.population||c.initial!==lane){
            row.splice(i--,1);recycle.push(c)
          }else{
            c.d=lane.start;c.arrived=false;c.visits++;planNext(c)
          }
        }
      }
    }
    redistribute()
    for(const c of cars){
      const path=c.path
      if(!path)continue
      // First step already accounted for by the approach update above.
      if(c.enteredAt!==time){
        c.speed=Math.min(c.speed+dt*2.15,bendSpeed(path,c))
        c.u+=dt*c.speed;c.mileage+=dt*c.speed
      }
      if(c.u>=path.len){
        if(path.dir)c.crossings++
        c.lastTurn=path.dir
        receive(c,path.out,path.exit+c.u-path.len)
      }
    }
    for(const c of cars){
      const bend=c.path?arcPose(c.path,c.u).curvature:streetBend(c.lane,c.d)
      suspension(c,dt,bend)
    }
  }
  let frame=null
  function tick(t){
    const target=Math.floor(t/timestep+1e-6)
    if(frame===target)return
    if(frame==null||target<frame||target-frame>30*60){
      // Scrubbing within the opening minute must reproduce the same
      // queue and the same turns, even when seeking across a light cycle.
      frame=target>=0&&target<=30*60?-18*30:Math.floor(target/(18*30))*18*30-18*30
      reset(frame*timestep)
    }
    while(frame<target)advance(++frame*timestep)
  }
  return {graph,cars,tick,present:presentation(cars,walkers,tick,vehiclePose,timestep)}
}

// The wheelbase and track are measured between the modelled axle centres.
// On a bend the inner front tyre follows a smaller circle than the outer.
export function frontWheels(curvature,bus){
  const L=bus?1.293:.692,halfTrack=bus?.266:.207
  const k=clamp(curvature,bus?-.93:-1.6,bus?.93:1.6)
  return {steer:Math.atan(L*k),left:Math.atan2(L*k,1+k*halfTrack),
          right:Math.atan2(L*k,1-k*halfTrack)}
}
function streetBend(lane,d){
  if(!lane.r.o.bend)return 0
  const a=lanePose(lane,d-.16),b=lanePose(lane,d+.16)
  return (a.tx*b.tz-a.tz*b.tx)/Math.max(.05,Math.hypot(b.x-a.x,b.z-a.z))
}
function steeringBend(c){
  const look=c.bus?.615:.349
  const last=c.pass?.route
  const leaving=last&&last.out===c.lane&&c.d-last.exit<look
  const p=leaving?last:c.turn
  if(!p)return streetBend(c.lane,c.d)
  const u=leaving?p.len+c.d-p.exit:c.path?c.u:c.d-p.entry
  if(u< -look)return streetBend(c.lane,c.d)
  // Integrate the change of heading across the wheelbase. A long
  // straight lead-in at an oblique junction must leave the tyres straight.
  const a=u<look?lanePose(leaving?c.pass.source:c.lane,p.entry+u-look):arcPose(p,u-look)
  const b=u+look>p.len?lanePose(p.out,p.exit+u+look-p.len):arcPose(p,u+look)
  return Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz)/(2*look)
}
// Look along the actual connector before cranking the wheel. Sample
// ahead by distance so an oblique exit's straight lead-in is respected.
function gaze(c,pose,bend){
  const turn=c.path||c.turn
  if(!turn)return Math.atan(bend*.57)
  const u=c.path?c.u:c.d-turn.entry
  const distance=(c.bus?.99:.71)+Math.min(c.speed,2.5)*.246
  if(u+distance<=0)return Math.atan(bend*.57)
  const a=arcPose(turn,u+distance)
  const yaw=Math.atan2(pose.tx*a.tz-pose.tz*a.tx,pose.tx*a.tx+pose.tz*a.tz)
  return .59*Math.tanh(yaw*1.23)+.12*Math.atan(bend*.69)
}
export function vehiclePose(c,t){
  const {path,lane,turn,d}=c
  const pose=path?arcPose(path,c.u):lanePose(lane,d)
  const curvature=steeringBend(c)
  const approaching=turn&&turn.entry-d<4.9
  const blink=(path||approaching)&&mod(t*1.48+c.id*.07,1)<.52?turn.dir:0
  // At an artificial inlet wait until the rear bumper has cleared the
  // zebra. Vehicles already on the network keep their real dimensions.
  const size=lane.r.o.kind==='lane'?.8:1
  const start=c.arrived?1:d-lane.start-(lane.start>0?c.half+.34:0)
  const end=turn?1:lane.end-d-(lane.end<lane.r.len?c.half+.34:0)
  const opacity=path?1:clamp(Math.min(start,end),0,1)
  return {...pose,size,opacity,blink,gaze:gaze(c,pose,curvature),speed:c.speed,...frontWheels(curvature,c.bus)}
}
