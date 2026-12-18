import {along,nearest} from './plan.js'
import {signalPost,canCross,minimumCrossingTime} from './network.js'
import {arcPose} from './traffic.js'

const steel='#405460',edge='#bab9af',white='#f6f0e1'
// Road normals always point left in the direction of increasing station.
// Mirroring a corner or an arrow must not invert its top-face normal.
function pave(g,points,color,role){
  const [a,b,c]=points
  if((b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2]))points.reverse()
  if(points.length===3)g.tri(...points,color,role)
  else g.face(...points,color,role)
}

// Find the meeting point of the *offset* kerbs, which may be curved.
// The central intersection alone does not locate an acute corner.
function kerbFrame(r,q,j,other,dir,side,det,A,B,off){
  const sign=Math.sign(det),travel=side*sign
  let a=0,b=0,e,f
  for(let i=0;i<6;i++){
    const p=along(r.pts,j.s+dir*a),v=along(q.pts,other+travel*b)
    e={x:p.x+p.tz*side*B,z:p.z-p.tx*side*B,u:p.tx*dir,w:p.tz*dir}
    f={x:v.x-v.tz*dir*sign*A,z:v.z+v.tx*dir*sign*A,u:v.tx*travel,w:v.tz*travel}
    const cross=e.u*f.w-e.w*f.u
    if(Math.abs(cross)<.6)return
    const x=f.x-e.x,z=f.z-e.z
    if(Math.hypot(x,z)<.003)break
    a+=(x*f.w-z*f.u)/cross
    b+=(x*e.w-z*e.u)/cross
  }
  const match=q.joins.find(k=>Math.abs(k.s-other)<.15&&!k.complex)
  if(!match||a<.2||b<.2||Math.hypot(e.x-f.x,e.z-f.z)>.01)return
  const radius=Math.min(.91,j.half+.06-a,match.half+.06-b)
  if(radius<.28)return
  const point=(u,v,y)=>[e.x+e.u*(u-A)+f.u*(v-B),y+off,e.z+e.w*(u-A)+f.w*(v-B)]
  return {point,radius}
}

// A quarter circle tangent to both kerb lines, with a recessed gutter
// and a splayed landing on the lot side of the two dropped crossings.
export function corners(g,r,byId,off){
  for(const j of r.joins){
    if(!j.signal||j.complex)continue
    const p=along(r.pts,j.s)
    for(const {peer,other} of j.links||[j]){
      if(peer<r.o.id)continue
      const q=byId.get(peer),v=along(q.pts,other)
      const det=p.tz*v.tx-p.tx*v.tz
      if(Math.abs(det)<.72)continue
      const A=q.lane*.5,B=r.lane*.5,a0=q.width*.5,b0=r.width*.5
      for(const dir of [-1,1])for(const side of [-1,1]){
        const s=j.s+dir*(a0+.48),t=other+side*Math.sign(det)*(b0+.48)
        if(s<0||s>r.len||t<0||t>q.len)continue
        const skew=Math.abs(det)<.998
        const frame=skew&&kerbFrame(r,q,j,other,dir,side,det,A,B,off)
        if(skew&&!frame)continue
        const P=frame?frame.point:(a,b,y)=>[p.x+p.tx*dir*a+p.tz*side*b,y+off,p.z+p.tz*dir*a-p.tx*side*b]
        const radius=frame?frame.radius:Math.min(a0-A,b0-B)+.127
        const arc=(i,w,h)=>P(A+radius-(radius-w)*Math.cos(i*Math.PI/16),
          B+radius-(radius-w)*Math.sin(i*Math.PI/16),h)
        // Taper the kerb flush at both tactile ramps. Slope the paving
        // back to the landing, closing the void behind the stone.
        const stone=(i,w)=>arc(i,w,.146+.024*Math.sin(Math.PI*i/8)-w*.041)
        const landing=P(A+radius,B+radius,.118)
        for(let i=0;i<8;i++){
          const k=i+1
          pave(g,[P(A-.018,B-.018,.146),arc(i,0,.146),arc(k,0,.146)],'#55595c',19)
          pave(g,[arc(i,-.064,.147),arc(k,-.064,.147),arc(k,0,.147),arc(i,0,.147)],'#45494a',24)
          g.face(arc(i,0,.139),arc(k,0,.139),stone(k,0),stone(i,0),'#73787a',24)
          pave(g,[stone(i,0),stone(k,0),stone(k,.063),stone(i,.063)],i%3?edge:'#a6a699',24)
          pave(g,[landing,stone(i,.063),stone(k,.063)],'#ccc8b8',13)
        }
        for(const i of [0,8]){
          const foot=stone(i,.063)
          const toe=i===0?P(A+.12,B+radius+.092,.119):P(A+radius+.092,B+.12,.119)
          pave(g,[foot,landing,toe],'#cbc8b8',13)
        }
        // An obtuse wedge already has continuous pavement behind the
        // turn. Only extend the landing between diverging walkways.
        if(skew&&dir*side*Math.sign(det)*(p.tx*v.tx+p.tz*v.tz)<0)continue
        const L=(a,b,y=.114)=>P(a0+a,b0+b,y)
        const extent=Math.min(2.45,(dir<0?j.s:r.len-j.s)-a0,(side*det<0?other:q.len-other)-b0)
        const apron=Array.from({length:11},(_,i)=>[extent*(1-Math.cos(i*Math.PI/20))-.012,extent*(1-Math.sin(i*Math.PI/20))-.012])
        for(let k=1;k<apron.length;k++){
          const a=apron[k-1],b=apron[k]
          pave(g,[L(-.025,-.025),L(...a),L(...b)],'#ccc8b8',13)
          g.face(L(...a,0),L(...b,0),L(...b),L(...a),'#aba99f',24)
        }
      }
    }
  }
}

// Smooth the change of width where a service lane meets a broader road.
// End caps on their own leave a scallop at the change in kerb radius.
export function laneMouths(g,r,byId,pos){
  if(r.o.kind!=='lane')return
  for(const j of r.joins){
    const q=byId.get(j.peer)
    if(j.foot||q.lane<=r.lane||Math.min(j.s,r.len-j.s)>.15)continue
    const dir=j.s<.15?1:-1
    const start=j.sin>.8?q.lane*.5-.32:.035
    const end=Math.min(r.len*.38,j.half+.55)
    if(end<start+.36)continue
    for(const side of [-1,1]){
      const vertex=(i,w,h)=>{
        const f=i/10,s=j.s+dir*(start+(end-start)*f)
        const spread=(1-f)**2
        const inner=r.lane*.5+Math.min(.53,(q.lane-r.lane)*.5)*spread
        const outer=r.width*.5+Math.min(.77,(q.width-r.width)*.5)*spread
        return pos(s,side*(inner+w*(outer-inner)),h)
      }
      for(let i=0;i<10;i++){
        const j1=i+1,s0=j.s+dir*(start+(end-start)*i/10),s1=j.s+dir*(start+(end-start)*j1/10)
        pave(g,[pos(s0,side*(r.lane*.5-.018),.147),pos(s1,side*(r.lane*.5-.018),.147),
          vertex(j1,0,.147),vertex(i,0,.147)],'#565a5d',19)
        pave(g,[vertex(i,0,.121),vertex(j1,0,.121),vertex(j1,1,.121),vertex(i,1,.121)],'#ccc8b8',13)
        g.face(vertex(i,1,0),vertex(j1,1,0),vertex(j1,1,.121),vertex(i,1,.121),'#aaa89e',24)
      }
    }
  }
}

// Separate shallow forks with a taper between the two carriageways.
// Sample the actual bent branch. Stop hatching before the pavement splits.
export function forkMarks(g,r,byId,band){
  for(const j of r.joins){
    if(!j.group||j.half<r.width*1.35||j.complex)continue
    const start=r.width*.64
    for(const dir of [-1,1]){
      if(j.s+dir*j.half<0||j.s+dir*j.half>r.len)continue
      for(let d=start;d<j.half-.15;d+=.63){
        const s=j.s+dir*d
        band(s,s+dir*Math.min(.34,j.half-d),-.021,.021,.155,'#ebe6d8')
      }
    }
    if(j.s<j.half||j.s>r.len-j.half)continue
    const p=along(r.pts,j.s)
    for(const {peer,other} of j.links){
      const q=byId.get(peer),v=along(q.pts,other)
      const dot=p.tx*v.tx+p.tz*v.tz
      if(Math.abs(dot)<.72)continue
      const dir=Math.sign(dot)*(other<q.len*.5?1:-1)
      const point=(d,w)=>{
        const a=along(r.pts,j.s+dir*d),b=nearest(a,q.pts)
        const h=r.lane*.5-.217,k=b.dist-q.lane*.5+.217
        if(k<h||k>r.lane*.5+.238)return
        const t=(h+(k-h)*w)/b.dist
        return [a.x+t*(b.x-a.x),.154,a.z+t*(b.z-a.z)]
      }
      for(let d=start;d<j.half;d+=.035){
        for(const w of [0,1]){
          const edge=[point(d,w),point(d+.035,w),point(d+.035,w?.907:.093),point(d,w?.907:.093)]
          if(edge.every(Boolean))pave(g,edge,white,22)
        }
      }
      for(let d=start;d<j.half;d+=.174){
        const stripe=[point(d,0),point(d+.05,0),point(d+.24,1),point(d+.19,1)]
        if(stripe.every(Boolean))pave(g,stripe,white,22)
      }
    }
  }
}

// Arrows, curved guide stripes and the cars share exactly the same exits.
export function directions(g,r,lanes,stop,pos,at,show){
  const {s,side}=stop
  for(const lane of lanes||[]){
    if(lane.side!==side)continue
    const node=lane.nodes.find(n=>Math.abs((side===1?s:r.len-s)-n.line-.55)<.01)
    if(!node)continue
    const dirs=new Set(node.turns.map(turn=>turn.dir))
    if(!node.terminal)dirs.add(0)
    if(!dirs.size)continue
    const v=-side*lane.l
    const point=(a,b)=>pos(at+side*a,v-side*b,.154)
    const shape=(...coords)=>pave(g,coords.map(([a,b])=>point(a,b)),white,22)
    if(show){
      const tip=dirs.has(0)?.19:.006
      shape([-.47,-.039],[tip,-.039],[tip,.039],[-.47,.039])
      if(dirs.has(0))shape([.49,0],[.136,.133],[.136,-.133])
      for(const d of [-1,1])if(dirs.has(d)){
        const y=dirs.has(0)?-.11:.054
        shape([y-.225,0],[y-.075,0],[y+.036,d*.135],[y-.04,d*.135])
        shape([y-.04,d*.12],[y+.036,d*.12],[y+.036,d*.223],[y-.04,d*.223])
        shape([y-.115,d*.168],[y+.108,d*.168],[y,d*.352])
      }
    }
    if(r.o.kind!=='main'||node.j.sin<.99||lane.index!==0)continue
    const turn=node.turns.find(a=>a.dir===-1)
    if(!turn)continue
    // Set the guide just to the left of the inside tyre, never over the zebra.
    const strip=(d,w)=>{
      const p=arcPose(turn,d)
      return [p.x+p.tz*w,.156,p.z-p.tx*w]
    }
    const n=Math.max(2,Math.floor((turn.len-.82)/.46))
    for(let i=0;i<n;i++){
      const d=.41+(turn.len-.82)*(i+.5)/n
      pave(g,[strip(d-.105,.364),strip(d+.105,.364),strip(d+.105,.398),strip(d-.105,.398)],'#d7d5c8',22)
    }
  }
}

export function crossingLamp(g,r,stop,base,panels){
  const {side,phase}=stop
  const q=signalPost(r,stop),yaw=Math.atan2(q.tx,q.tz)
  const head=(y,x,z)=>[q.x+q.tz*x-q.tx*side*z,y,q.z-q.tx*x-q.tz*side*z]
  const main=r.o.kind==='main',arm=side*(r.width*.5-.078-r.lane*.253)
  base(q,.31)
  g.cyl(q.x,.116,q.z,.064,.18,steel,8,.046,23)
  g.cyl(q.x,.285,q.z,.032,main?1.752:1.24,steel,8,.024,23)
  for(const h of [.289,.77,1.321])g.cyl(q.x,h,q.z,.036,.022,'#a9b2b0',8,.036,23)
  function housing(x,y,horizontal){
    const w=horizontal?.512:.18,h=horizontal?.19:.478
    g.box(...head(y-h*.5,x,0),w,h,.116,'#202c36',yaw,23)
    g.box(...head(y-h*.46,x,-.062),w-.027,h*.92,.013,'#40505a',yaw,23)
    for(let i=0;i<3;i++){
      const dx=x+(horizontal?side*(i-1)*.155:0),dy=y+(horizontal?0:(i-1)*.145)
      const lens=(j,r,z)=>head(dy+r*Math.sin(j*Math.PI/6),dx+side*r*Math.cos(j*Math.PI/6),z)
      const col=['#37fd96','#ffb435','#ff442d'][i]
      const role=7+phase*3+i
      g.glow(...head(dy,dx,.078),.35,role,-q.tx*side,-q.tz*side)
      if(i===1)g.emit('signal',...head(dy,dx,.08),-q.tx*side,-q.tz*side,Number(horizontal),phase)
      for(let j=0;j<12;j++){
        const a=lens(j,.056,.072),b=lens(j+1,.056,.072)
        g.face(lens(j,.066,.058),lens(j+1,.066,.058),b,a,'#0c141b')
        const uv=k=>[.5+.5*Math.cos(k*Math.PI/6),.5+.5*Math.sin(k*Math.PI/6)]
        g.face(head(dy,dx,.076),a,b,null,col,role,1,[.5,.5,...uv(j),...uv(j+1)])
        if(j<6)g.face(lens(j,.066,.059),lens(j+1,.066,.059),lens(j+1,.066,.125),lens(j,.066,.125),'#18272e',23)
      }
    }
  }
  housing(0,1.55,false)
  if(main){
    g.beam(head(1.88,0,0),head(1.88,arm+side*.29,0),.045,steel,23)
    g.beam(head(2.008,0,0),head(1.88,arm*.65,0),.021,'#677b83',23)
    g.beam(head(1.88,arm,0),head(1.784,arm,0),.041,steel,23)
    housing(arm,1.738,true)
    if(side>0){
      const plate=(u,h,v)=>head(h,-side*u,.041*v)
      const street=87+(r.o.id-1)%4
      g.box(...head(1.053,0,0),.73,.249,.077,'#d3d8d8',yaw,23)
      for(const v of [-1,1])g.face(plate(-.358*v,1.059,v),plate(.358*v,1.059,v),plate(.358*v,1.296,v),plate(-.358*v,1.296,v),white,street)
    }
  }
  if(!stop.walk)return
  // The crossing display faces across the road, perpendicular to the cars.
  g.box(...head(.81,side*.041,0),.103,.209,.27,'#202e34',yaw,23)
  g.box(...head(1.019,side*.071,0),.172,.014,.288,steel,yaw,23)
  g.box(...head(.55,side*.019,0),.078,.139,.084,'#f3b63b',yaw,23)
  g.box(...head(.579,side*.06,0),.012,.061,.057,'#263744',yaw,23)
  const screen=(x,y)=>head(y,side*.094,x)
  panels.push({first:g.f.length,...stop.walk})
  g.face(screen(-.119,.83),screen(.119,.83),screen(.119,1.002),screen(-.119,1.002),white,260)
}

// One integer per screen vertex. Only changed screens update the GPU buffer.
// The clock, approach and protected-turn hold come from the pedestrians.
export function pedestrianDisplay(t,j,side){
  const duration=minimumCrossingTime(j)
  const f=((t+9*j.phase)%18+18)%18
  const held=j.holdSide===side&&t-f<j.holdUntil
  if(!held&&canCross(t,j.phase,duration))return 270+Math.ceil(8.65-f)
  if(!held&&f<8.65)return 280+Math.ceil(8.65-f)
  return 260
}
export function bindDisplays(root,byId){
  const displays=root.userData.panels?.map(({peer,s,side,first})=>{
    const j=byId.get(peer).joins.find(a=>Math.abs(a.s-s)<.001)
    return {j,side,first}
  })
  if(!displays?.length)return
  const kind=root.children[0].geometry.attributes.kind
  return t=>{
    for(const {first,j,side} of displays){
      const code=pedestrianDisplay(t,j,side)
      if(kind.getX(first)===code)continue
      kind.array.fill(code,first,first+4)
      kind.addUpdateRange(first,4)
      kind.needsUpdate=true
    }
  }
}
