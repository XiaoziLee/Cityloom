import {along,nearest,clamp} from './plan.js'
import {deck,walkCrossings,canCross,hasCrossing,minimumCrossingTime} from './network.js'

// Stay on the sidewalk between the kerb and the row of lamps. Arc length
// rather than the road parameter makes the walking speed stable on bends.
export function beginWalk(route,anchor){
  const s=clamp(nearest(anchor,route.pts).s,.25,route.len-.25)
  const sign=s>route.len*.5?-1:1
  return {route,sign,s,side:-sign,look:0,tilt:.084,playing:false,waiting:false,
    crossings:walkCrossings(route)}
}
export function walkPose(walk){
  const {route:r,s,sign,side,look,tilt}=walk
  const p=along(r.pts,s)
  const foot=r.o.kind==='foot',bridge=clamp(deck(r,s)*3,0,1)
  const path=foot?.155:r.lane*.5+Math.min(.25,(r.width-r.lane)*.233)
  // Follow the painted zebra instead of walking through the turning lane.
  // Keep to the inside of the tree line and clear of people by the kerb.
  let cross=0
  for(const j of walk.crossings){
    if(!hasCrossing(j,side))continue
    const f=clamp((j.half+.64-Math.abs(s-j.s))/.76,0,1)
    cross=Math.max(cross,f*f*(3-2*f))
  }
  const lateral=path+(r.width*.5+.557-path)*cross
  const height=deck(r,s)+.562+cross*.046+(r.o.id-1)%11*.00072
  const x=p.x+p.tz*lateral*side,z=p.z-p.tx*lateral*side
  const yaw=Math.atan2(p.tx*sign,p.tz*sign)+look-(foot?0:side*sign*(.142+.066*bridge))
  const slope=Math.atan2(deck(r,s+sign*.64)-deck(r,s-sign*.64),1.28)
  const pitch=clamp(tilt+slope*Math.cos(look),-1.18,1.28)
  return {eye:[x,height,z],aim:[x+Math.sin(yaw)*Math.cos(pitch)*5,
    height+Math.sin(pitch)*5,z+Math.cos(yaw)*Math.cos(pitch)*5]}
}
export function stepWalk(state,ds,t=null){
  state.waiting=false
  // Automatic walking observes the same clock as pedestrians and traffic.
  // Seeking or moving manually remains available for scene inspection.
  if(t!=null&&ds>0)for(const j of state.crossings){
    if(!hasCrossing(j,state.side))continue
    const left=(j.s-state.s)*state.sign,edge=j.half+.085
    if(left< -edge||left>edge+ds)continue
    const seconds=Math.min(7.18,2*edge/.91)
    const held=j.holdSide===state.side&&t<j.holdUntil
    if(left>=edge-.0001&&(held||!canCross(t,j.phase,Math.max(seconds,minimumCrossingTime(j))))){
      ds=Math.max(0,left-edge)
      state.waiting=true
    }else ds*=2*edge/(.91*seconds)
    break
  }
  state.s=clamp(state.s+ds*state.sign,.25,state.route.len-.25)
  if(state.s===.25||state.s===state.route.len-.25)state.playing=false
}
export function frameWalk(w,state){
  const {eye,aim}=walkPose(state)
  w.target.fromArray(aim)
  const cam=w.cam
  cam.position.fromArray(eye)
  cam.near=.047
  cam.fov=cam.aspect<1?82:66
  cam.updateProjectionMatrix()
  cam.lookAt(w.target);cam.updateMatrixWorld()
  w.sky.position.copy(cam.position)
  if(w.sun.target.position.distanceTo(w.target)>6||Math.abs(w.sun.shadow.camera.right-w.radius*.69)>2)w.updateSun()
  w.dirty=true
}
