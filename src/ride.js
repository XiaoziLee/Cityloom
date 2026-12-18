import {along,clamp,PI} from './plan.js'
import {deck} from './network.js'

const ease=t=>{const u=clamp(t,0,1);return u*u*(3-2*u)}
export function itinerary(route,camera){
  const cost=p=>Math.hypot(camera.x-p.x,camera.z-p.z)
  const sign=cost(route.pts[0])<cost(route.pts.at(-1))?1:-1
  const exit=route.spans.reduce((d,[a,b])=>Math.min(d,sign>0?route.len-b:a),route.len)
  const lookBack=route.len>=35&&exit>route.len*.18
  const end=route.pts.at(sign===1?-1:0)
  const mid=along(route.pts,route.len*.48)
  const yaw=Math.atan2(end.tx*sign,end.tz*sign)
  const turn=Math.atan2(mid.x-end.x,mid.z-end.z)-yaw
  const angle=Math.abs(Math.sin(turn))<.025?PI:Math.atan2(Math.sin(turn),Math.cos(turn))
  return {route,sign,lookBack,angle,duration:clamp(route.len/5.4+1.6,4.5,47)+(lookBack?2:0)}
}

// The centreline is the dolly track. Travel by arc length, using the same
// deck elevation as the wheels. Settle below cross beams at each abutment.
export function pose({route:r,sign,lookBack,angle},time){
  const u=clamp(time,0,1)
  const ramp=.12
  const eased=u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp*.5
  const margin=Math.min(.76,r.len*.12)
  const traveled=margin+(r.len-margin*2)*eased/(1-ramp)
  const s=sign>0?traveled:r.len-traveled,p=along(r.pts,s)
  let clear=12
  for(const [a,b] of r.spans)clear=Math.min(clear,Math.max(0,a-s,s-b))
  const zoom=ease(clear/9)
  const rise=.45*zoom+zoom*(1.68*ease(1-traveled/14)+4.7*ease(1-(r.len-traveled)/21))
  const finish=lookBack?ease((u-.68)/.32):0
  const altitude=Math.min(27,r.len*.28)
  const y=1.48+deck(r,s)+rise+finish*zoom*altitude
  const ahead=along(r.pts,s+sign*3.5)
  let dx=(ahead.x-p.x)*.45+p.tx*sign*2.4,dz=(ahead.z-p.z)*.45+p.tz*sign*2.4
  const len=Math.hypot(dx,dz)||1
  const aimY=(deck(r,s+sign*3.5)-deck(r,s-sign*1.5))*.76+.17-rise*.69
  const eye=[p.x,y,p.z]
  const tilt=finish*zoom,turn=finish*angle
  const a=dx/len,b=dz/len
  const target=[p.x+(a*Math.cos(turn)+b*Math.sin(turn))*6,
    y+aimY*(1-tilt)-tilt*3.68,p.z+(b*Math.cos(turn)-a*Math.sin(turn))*6]
  return {eye,target,s,tilt}
}
export function frameRide(world,track,u){
  const {eye,target,tilt}=pose(track,u)
  const {cam,sun}=world
  cam.position.fromArray(eye)
  world.target.fromArray(target)
  const fov=cam.aspect<1?77-tilt*13:60-tilt*6
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  cam.lookAt(world.target);cam.updateMatrixWorld()
  world.sky.position.copy(cam.position)
  if(Math.hypot(sun.target.position.x-world.target.x,sun.target.position.z-world.target.z)>9||Math.abs(sun.shadow.camera.right-world.radius*.69)>2)
    world.updateSun()
  world.dirty=true
}
