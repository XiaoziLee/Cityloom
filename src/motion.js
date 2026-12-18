import {clamp} from './plan.js'

// Small rotations about the sprung mass. The axles remain on the road.
// Both springs run at the simulation rate, including when seeking or paused.
export function resetRide(c){
  c.lastSpeed=c.speed
  c.nod=c.lean=c.nodRate=c.leanRate=c.brakeHold=0
}
export function suspension(c,dt,curvature){
  const accel=clamp((c.speed-c.lastSpeed)/dt,-3.7,2.3)
  const lateral=clamp(curvature*c.speed*c.speed,-2.8,2.8)
  c.lastSpeed=c.speed
  // A sub-frame correction to headway shouldn't flash the stop lights.
  const braking=c.speed<.09||accel<-.65
  if(braking&&!c.brake)c.brakeHold=.19
  c.brake=Number(braking||c.brakeHold>0)
  c.brakeHold=Math.max(0,c.brakeHold-dt)
  const pitch=accel*(c.bus?.0034:.0062),roll=lateral*(c.bus?.012:.009)
  const spring=c.bus?111:172,damping=c.bus?13:16
  c.nodRate+=dt*(spring*(pitch-c.nod)-damping*c.nodRate)
  c.leanRate+=dt*(spring*(roll-c.lean)-damping*c.leanRate)
  c.nod+=dt*c.nodRate;c.lean+=dt*c.leanRate
}

const carKeys=['x','y','z','tx','tz','pitch','opacity','steer','left','right','mileage','nod','lean','gaze','speed']
const walkKeys=['d','offset','angle','walk','motion']
function walkerState(p){
  const {d,offset,angle=0,walk,motion}=p
  return {d,offset,angle,walk,motion}
}
function interpolate(out,keys,from,to,f){
  for(const key of keys)out[key]=from[key]+(to[key]-from[key])*f
}

// Read two adjacent fixed steps. This is independent of display refresh rate,
// playback speed and the number of roads. Do not modify positions inside the
// solver, or interpolate from a road end across the map to a new inlet.
export function presentation(cars,walkers,tick,pose,dt){
  const people=[...walkers.values()].flatMap(crowd=>crowd.people)
  let segment=null,shown=null
  function snapshot(key,time){
    for(const c of cars){
      const p=pose(c,time)
      p.nod=c.nod;p.lean=c.lean;p.mileage=c.mileage;p.brake=c.brake
      c[key]=p
    }
    for(const p of people)p[key]=walkerState(p)
  }
  return t=>{
    if(t===shown)return
    const frame=Math.floor(t/dt+1e-6)
    if(frame!==segment){
      tick(frame*dt)
      if(segment!==null&&frame===segment+1){
        for(const c of cars)c.fromFrame=c.toFrame
        for(const p of people)p.fromFrame=p.toFrame
      }else snapshot('fromFrame',frame*dt)
      tick((frame+1)*dt);snapshot('toFrame',(frame+1)*dt)
      segment=frame
    }
    const f=clamp(t/dt-frame,0,1)
    for(const c of cars){
      const {fromFrame:a,toFrame:b}=c
      const out=c.visual??={}
      const wrap=Math.abs(a.x-b.x)>.25||Math.abs(a.z-b.z)>.25
      interpolate(out,carKeys,a,b,wrap?0:f)
      const norm=Math.hypot(out.tx,out.tz)||1
      out.tx/=norm;out.tz/=norm
      out.size=a.size;out.blink=a.blink;out.brake=a.brake
      if(wrap)out.opacity*=1-f
    }
    for(const p of people){
      const {fromFrame:a,toFrame:b}=p
      const out=p.visual??={speed:p.speed,scale:p.scale,side:p.side,span:p.span,entry:p.entry}
      interpolate(out,walkKeys,a,b,b.d<a.d?0:f)
    }
    shown=t
  }
}
