import * as T from 'three'
import {dashboard} from './dashboard.js'

// A camera and the detailed dash must use exactly the same sprung body
// transform as the shader. Follow bridge pitch, but stabilise the horizon
// against the small roll of the cabin.
const rotation=new T.Matrix4(),lean=new T.Matrix4()
export function carMatrix(p,out=new T.Matrix4()){
  const r=p.lean,h=p.nod,k=p.size
  lean.set(1,r,0,-.17*r, -r,1,h,0, 0,-h,1,.17*h, 0,0,0,1)
  rotation.makeRotationX(-p.pitch)
  out.makeRotationY(Math.atan2(p.tx,p.tz)).multiply(rotation).multiplyScalar(k)
  out.elements[15]=1
  // Apply the sprung transform in local space so the offset from the
  // suspension pivot survives the scale and translation of the chassis.
  return out.setPosition(p.x,p.y,p.z).multiply(lean)
}
function eligible(c){
  return !c.bus&&c.visual?.opacity>=.99
}
export function chooseCar(cars,road,point,except=null){
  let best=null,cost=Infinity
  for(const c of cars){
    if(c===except||!eligible(c))continue
    const p=c.visual
    const local=c.lane.r.o.id===road||c.path?.out.r.o.id===road
    if(!local&&!except)continue
    const d=Math.hypot(p.x-point.x,p.z-point.z)
    if(!local&&d>12)continue
    const score=d+(local?0:20)+(p.speed<.24?1.2:0)+(c.path||c.turn?.entry-c.d<4?-.72:0)
    if(score<cost){best=c;cost=score}
  }
  return best
}

export function passengerView(world,traffic){
  const cabs=world.trafficView.cabs
  const dial=dashboard(world.objects,traffic,world.phone,cabs.ridingLight)
  world.scene.add(dial.mesh)
  const cam=world.cam,eye=cam.position,aim=world.target
  function update(car,time,look=0,tilt=0){
    if(!eligible(car))return false
    cabs.riding.value=car.id
    const p=car.visual,m=carMatrix(p,dial.mesh.matrix)
    dial.mesh.matrixWorldNeedsUpdate=true
    dial.update(car,time,world.mood)
    const portrait=cam.aspect<.94
    const angle=(portrait?.208:.329)-p.gaze*(portrait?.085:.21)
    const x=portrait?-.023:-.067,y=car.wagon?.311:.303,z=portrait?-.001:.009
    eye.set(x,y,z).applyMatrix4(m)
    aim.set(x+Math.sin(angle),y-(portrait?.132:.101),z+Math.cos(angle)).applyMatrix4(m)
    const fov=portrait?Math.min(106,Math.max(76,360/Math.PI*Math.atan(.565/cam.aspect))):Math.max(52,Math.min(73,360/Math.PI*Math.atan(1.034/cam.aspect)))
    if(cam.fov!==fov||cam.near!==.014){
      cam.near=.014;cam.fov=fov;cam.updateProjectionMatrix()
    }
    cam.lookAt(aim);cam.rotateY(look);cam.rotateX(tilt);cam.updateMatrixWorld()
    world.sky.position.copy(eye)
    world.radius=29
    if(Math.hypot(world.sun.target.position.x-aim.x,world.sun.target.position.z-aim.z)>9)world.updateSun()
    world.dirty=true
    return true
  }
  return {update,dispose(){cabs.riding.value=-1;dial.dispose()}}
}
