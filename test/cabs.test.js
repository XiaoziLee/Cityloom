import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {cabModel,seatX,headY,headZ,busOffset} from '../src/cab-model.js'
import {trafficView} from '../src/traffic-view.js'
import {nightField} from '../src/night-lights.js'
import {createStreets} from '../src/roads.js'
import {remove} from '../src/geo.js'
import {scenes,cabinView} from '../src/study-shots.js'
import {mobileResolution} from '../src/mobile.js'
const city=JSON.parse(readFileSync('maps/云津市.json'))

test('座舱位于车身内，司机、左右手、方向盘和玻璃是独立的立体部件',()=>{
  for(const style of [0,1,2]){
    const [g,glass]=cabModel(style)
    for(const geo of [g,glass]){
      geo.computeBoundingBox()
      const {min,max}=geo.boundingBox
      assert(min.y>.104&&max.y<=(style===2?.694:style?.394:.356))
      assert(max.z<(style===2?1.05:.32))
      assert(Math.abs(min.x)<.31&&max.x<.31)
      for(const attr of Object.values(geo.attributes))assert(attr.array.every(Number.isFinite))
    }
    const {kind,position}=g.attributes
    const bounds=Array.from({length:13},()=>new T.Box3())
    for(let i=0;i<kind.count;i++)bounds[kind.getX(i)].expandByPoint(new T.Vector3().fromBufferAttribute(position,i))
    assert(bounds[1].min.x>0)
    for(const id of [8,9])assert(bounds[id].intersectsBox(bounds[10]))
    assert(bounds[8].min.x>bounds[9].max.x)
    assert(bounds[1].max.z<bounds[10].min.z)
    assert(g.index.count/3<2350)
    g.dispose();glass.dispose()
  }
})

test('移动端限制座舱数量，转向、车牌身份和车窗一同切换，隐藏和拉远时无残留',()=>{
  const roads=createStreets(city.objects,null)
  const objects=new Map(roads.map(r=>[r.userData.id,r]))
  const field=nightField(true),mat=new T.MeshBasicMaterial()
  field.sync(objects)
  mat.userData.cabin={field,phone:true,night:{value:1},seasonTime:{value:0},sunRay:{value:new T.Vector3(0,1,0)},roofMap:{value:null}}
  const view=trafficView(objects,mat)
  const camera=new T.PerspectiveCamera(60,.75,.035,650)
  function update(t,x,y,z,a,b,c){
    camera.position.set(x,y,z);camera.lookAt(a,b,c);camera.updateMatrixWorld()
    for(const r of roads)r.userData.tick(t)
    field.update(camera,t,1);view.update(camera,1160)
    const visible=new Map(),cabins=new Map()
    for(const m of view.root.children)if(m.isInstancedMesh){
      const {gait,rolling,driving}=m.geometry.attributes
      for(let j=0;j<m.count;j++)if(gait.getX(j)<.5&&gait.getW(j)>.5){
        visible.set(rolling.getW(j),{steer:driving.getY(j)+driving.getW(j),pose:m.instanceMatrix.array.slice(j*16,j*16+16)})
      }
    }
    for(const m of view.cabs.root.children)if(m.visible){
      const {controls,exposure}=m.geometry.attributes
      for(let j=0;j<m.count;j++){
        const id=controls.getW(j),car=visible.get(id)
        assert(car)
        assert.equal(Math.sign(controls.getX(j)),Math.sign(car.steer))
        assert.deepEqual(m.instanceMatrix.array.slice(j*16,j*16+16),car.pose)
        assert(exposure.getY(j)>0)
        cabins.set(id,(cabins.get(id)||0)+1)
      }
    }
    assert.equal(visible.size,view.cabs.count)
    assert.equal(cabins.size,visible.size)
    for(const passes of cabins.values())assert.equal(passes,2)
    assert(view.cabs.count<=5)
    return visible
  }
  const line=update(54.3,-51.75,.73,-23.17,-47.38,.395,-23.25)
  assert.equal(line.size,5)
  const turning=update(14.97,10.52,.61,6.18,8.96,.44,8.42)
  assert(turning.get(30).steer>.1)
  const driver=update(11.16,8.49,.76,-56.94,9,.45,-55.36)
  assert(driver.get(38).steer<-.1)
  assert.equal(update(11.16,0,103,1,0,0,0).size,0)
  for(const r of roads)r.visible=false
  assert.equal(update(54.3,-51.75,.73,-23.17,-47.38,.395,-23.25).size,0)
  assert.equal(field.count,0)
  view.dispose();field.dispose();mat.dispose();roads.forEach(remove)
})

test('旅行车和公交的驾驶员在横竖屏始终处于画面中心区域',()=>{
  const roots=createStreets(city.objects,null)
  const sim=roots[0].userData.traffic
  const camera=new T.PerspectiveCamera(45,1,.036,650)
  const shots=scenes.filter(s=>s.seat)
  assert.equal(shots.length,2)
  for(const shot of shots){
    for(let k=0;k<=120;k++){
      const t=k/120,u=.5-.5*Math.cos(t*Math.PI)
      sim.present(shot.start+t*shot.duration)
      const c=sim.cars[shot.seat-1],pose=c.visual
      const {x,y,z,tx,tz}=pose
      const [a,b,d]=new T.Vector3(seatX,headY,headZ).add(new T.Vector3(...(c.bus?busOffset:[0,0,0]))).toArray()
      for(const aspect of [.45,.56,1,1.55,1.78]){
        const {eye,aim,fov}=cabinView(shot,pose,u,aspect)
        camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix()
        camera.position.fromArray(eye);camera.lookAt(...aim);camera.updateMatrixWorld()
        const p=new T.Vector3(x+tx*d+tz*a,y+b,z+tz*d-tx*a).project(camera)
        assert(Math.abs(p.x)<.75&&Math.abs(p.y)<.43&&Math.abs(p.z)<1)
        if(c.bus)for(const w of [-.194,.194]){
          const corner=new T.Vector3(x+tx*1.013+tz*w,y+.69,z+tz*1.013-tx*w).project(camera)
          assert(Math.abs(corner.x)<.972&&corner.y<.82)
        }
      }
    }
  }
  roots.forEach(remove)
})

test('手机持续慢帧才降分辨率，切到后台不误降，恢复有滞后且不低于原生 CSS 像素',()=>{
  const r=mobileResolution(3,390,844),hi=r.scale()
  let time=0
  function run(n,dt){for(let i=0;i<n;i++)r.sample(time+=dt)}
  run(12,60);run(1,1300);run(12,53)
  assert.equal(r.scale(),hi)
  run(10,55);const reduced=r.scale()
  assert(reduced<hi)
  run(100,33);assert.equal(r.scale(),reduced)
  run(75,33);assert.equal(r.scale(),hi)
  run(120,70);assert.equal(r.scale(),1)
  assert.equal(mobileResolution(1,390,844).scale(),1)
  assert(mobileResolution(3,720,960).scale()**2*720*960<=940001)
})
