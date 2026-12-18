import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createStreets} from '../src/roads.js'
import {remove} from '../src/geo.js'
import {resetRide,suspension} from '../src/motion.js'
import {trafficView} from '../src/traffic-view.js'
import {streetSun,shadowUniforms} from '../src/street-sun.js'
import {headlights} from '../src/lighting.js'
import {road} from '../src/plan.js'

const city=JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url)))
const close=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+' vs '+b)
const block=()=>createStreets([
  {...road('main',-64,-24,64,-24),id:1},
  {...road('street',-44,-48,-44,8),id:2}
],null)
const lights=()=>({value:0})

test('制动俯仰、起步回弹和左右侧倾有阻尼，停车后回正且松刹后及时熄灯',()=>{
  for(const bus of [true,false]){
    const c={bus,speed:2.1,brake:0}
    resetRide(c)
    for(let i=0;i<21;i++){c.speed-=.1;suspension(c,1/30,0)}
    assert(c.nod<-.007&&c.nod>-.03)
    assert.equal(c.brake,1)
    c.speed=0
    for(let i=0;i<60;i++)suspension(c,1/30,0)
    close(c.nod,0)
    for(let i=0;i<20;i++){c.speed+=.07;suspension(c,1/30,.95)}
    assert.equal(c.brake,0)
    assert(c.nod>.005&&c.lean>.006)
    for(let i=0;i<22;i++)suspension(c,1/30,-.95)
    assert(c.lean<-.009&&c.lean>-.032)
    c.speed-=.08;suspension(c,1/30,0)
    for(let i=0;i<4;i++){suspension(c,1/30,0);assert.equal(c.brake,1)}
  }
})

test('四分之一速观察时车轮、车身和行人都有中间帧，跨灯期回放位置一致',()=>{
  const roads=createStreets(city.objects,null),sim=roads[0].userData.traffic
  const shot=t=>{
    sim.present(t)
    const p=sim.cars[37].visual
    return [p.x,p.y,p.z,p.mileage,p.nod,p.lean,p.left,p.right,p.tx,p.tz]
  }
  const frames=Array.from({length:9},(_,i)=>shot(11.8+i/240))
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i]
    assert(b.every(Number.isFinite))
    close(Math.hypot(b[8],b[9]),1)
    assert(b[3]>a[3]&&b[3]-a[3]<.009)
    close(Math.hypot(b[0]-a[0],b[2]-a[2]),b[3]-a[3],.00002)
  }
  assert(Math.abs(frames[4][5])>.001)
  const walker=roads.find(m=>m.userData.id===1).userData.crowd.people[16]
  let last=null
  for(let i=0;i<9;i++){
    sim.present(56+i/240)
    const p=walker.visual
    if(last)assert(p.d>last&&p.d-last<.004)
    last=p.d
  }
  assert.deepEqual(shot(11.8+4/240),frames[4])
  roads.forEach(remove)
})

test('日影朝向跟随太阳，夜间与高空停用，不改写建筑阴影刷新请求',()=>{
  const roots=block(),objects=new Map(roots.map(o=>[o.userData.id,o]))
  const shader=shadowUniforms(),sun=streetSun(objects,shader,lights(),true)
  const cam=new T.PerspectiveCamera(58,1.55,.04,650)
  const aim=new T.Vector3(-44,.48,-24),axis=new T.Vector3(-51,42,-19).normalize()
  cam.position.set(-49,.92,-23);cam.lookAt(aim);cam.updateMatrixWorld()
  for(const root of roots)root.userData.tick(8.3)
  const old={},renderer={
    target:old,shadowMap:{needsUpdate:true},
    getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
    render(scene){
      assert(this.target.depthTexture)
      assert(scene.children.length<=4)
      assert.equal(this.shadowMap.needsUpdate,false)
      const active=scene.children.filter(m=>m.count)
      assert(active.some(m=>m.geometry.attributes.gait.getX(0)>=1))
      assert(active.some(m=>m.geometry.attributes.rolling.getW(0)>0))
    }
  }
  sun.render(renderer,cam,aim,axis,0)
  assert(sun.count>0&&shader.trafficGain.value>.9)
  assert.equal(renderer.target,old)
  assert(renderer.shadowMap.needsUpdate)
  const xy=v=>v.applyMatrix4(shader.trafficVP.value)
  const a=xy(aim.clone()),b=xy(aim.clone().add(axis))
  close(a.x,b.x);close(a.y,b.y);assert(a.z>b.z)
  sun.update(cam,aim,axis,1)
  assert.equal(sun.count,0)
  cam.position.y=91
  sun.update(cam,aim,axis,0)
  assert.equal(shader.trafficGain.value,0)
  sun.dispose();assert.equal(shader.trafficDepth.value,null)
  roots.forEach(remove)
})

test('分批绘制只保留可见对象，跨远近层次保留车牌、衣着、轮角和信号',()=>{
  const roots=block(),objects=new Map(roots.map(o=>[o.userData.id,o]))
  const mat=new T.MeshBasicMaterial(),view=trafficView(objects,mat)
  const glow=headlights(objects,lights())
  const cam=new T.PerspectiveCamera(56,1.55,.04,650)
  cam.position.set(-52,.96,-23);cam.lookAt(-43,.31,-23);cam.updateMatrixWorld()
  const all=[]
  for(const r of roots){
    r.userData.tick(4)
    for(const m of r.children.filter(m=>m.isInstancedMesh)){
      assert(!m.visible)
      for(let i=0;i<m.count;i++)all.push({m,i,id:r.userData.id})
    }
  }
  glow.userData.tick()
  const check=px=>{
    view.update(cam,px)
    const ids=new Set()
    for(const batch of view.root.children){
      const attrs=batch.geometry.attributes
      for(let j=0;j<batch.count;j++){
        const who=attrs.braking.getY(j),road=Math.floor(attrs.braking.getZ(j)/2)
        const crowd=attrs.gait.getX(j)>=1
        const id=attrs.rolling.getW(j)
        const source=all.find(({m,i,id:r})=>r===road&&i===who&&
          (crowd?m.geometry.hasAttribute('stride'):m.geometry.attributes.rolling?.getW(i)===id))
        assert(source)
        const {m,i}=source
        for(let n=0;n<16;n++)close(batch.instanceMatrix.array[16*j+n],m.instanceMatrix.array[16*i+n])
        if(m.instanceColor)close(batch.instanceColor.getY(j),m.instanceColor.getY(i))
        if(!crowd){
          close(attrs.driving.getY(j),m.geometry.attributes.driving.getY(i))
          close(attrs.braking.getX(j),m.geometry.attributes.braking.getX(i))
        }
        ids.add(crowd?'p/'+road+'/'+who:'v/'+id)
      }
    }
    assert(ids.size>0&&ids.size<all.length)
    return ids
  }
  assert.deepEqual(check(140),check(2100))
  assert(view.root.children.length<=10)
  const road=roots[0]
  road.visible=false;view.update(cam,440)
  for(const m of view.root.children)for(let i=0;i<m.count;i++)assert.notEqual(Math.floor(m.geometry.attributes.braking.getZ(i)/2),road.userData.id)
  view.dispose()
  assert(all.every(({m})=>m.visible))
  glow.material.dispose();remove(glow)
  mat.dispose();roots.forEach(remove)
})
