import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {Geo,remove} from '../src/geo.js'
import {shoulder,elbow,wrist,upper,lower,steering} from '../src/driver.js'
import {carMatrix,chooseCar} from '../src/passenger.js'
import {scenes} from '../src/study-shots.js'
import {createStreets} from '../src/roads.js'
import {cabBatches} from '../src/cabs.js'
import {nightField} from '../src/night-lights.js'
import {bulbVisibility} from '../src/halo.js'

const close=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' / '+b)
const city=JSON.parse(readFileSync('maps/云津市.json'))
const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]))

test('方向盘从左极限转到右极限，肘部连续，双臂长度不随转角伸缩',()=>{
  for(const side of [-1,1]){
    let last=null
    for(let k=-180;k<=180;k++){
      const a=.91*k/180
      const e=elbow(side,a,[])
      close(distance(shoulder(side),e),upper)
      close(distance(e,wrist(side,a)),lower)
      assert(e[1]<.247&&e[0]>0&&e[0]<.198)
      if(last)assert(distance(e,last)<.0004)
      last=e
    }
  }
  close(steering(.3,.4),-steering(-.4,-.3))
})

test('桥头入弯先转头再转轮，出弯回正，倒带也能恢复眼神与手肘',()=>{
  const roots=createStreets(city.objects,null),sim=roots[0].userData.traffic
  const pose=(id,t)=>{
    sim.present(t)
    const {gaze,left,right,speed}=sim.cars[id-1].visual
    const wheel=steering(left,right)
    return {gaze,wheel,speed,arm:elbow(1,wheel,[])}
  }
  const bus=pose(38,10.06)
  assert(bus.gaze<-.18&&Math.abs(bus.wheel)<.08)
  const entry=pose(30,14.16)
  assert(entry.gaze>.25&&Math.abs(entry.wheel)<.001)
  const mid=pose(30,14.94)
  assert(mid.wheel>.66&&mid.gaze>.37)
  const exit=pose(30,16.02)
  assert(Math.abs(exit.wheel)+Math.abs(exit.gaze)<.002)
  assert.deepEqual(pose(30,14.16),entry)
  assert.deepEqual(pose(30,14.94),mid)
  roots.forEach(remove)
})

test('副驾切换只选择可见的汽车，车载仪表与车身在桥坡、点头和侧倾时重合',()=>{
  const roots=createStreets(city.objects,null),sim=roots[0].userData.traffic
  sim.present(0)
  const first=chooseCar(sim.cars,1,{x:10,z:-24})
  const next=chooseCar(sim.cars,1,first.visual,first)
  assert(first!==next&&!next.bus&&next.lane.r.o.id===1)
  assert.equal(chooseCar([first,{...next,bus:true}],1,first.visual,first),null)
  assert.equal(chooseCar([{...first,visual:{...first.visual,opacity:.71}}],1,first.visual),null)
  const v=new T.Vector3(.11,.27,.186)
  for(const p of [{...first.visual,pitch:.24,nod:.012,lean:.023,size:.8},
    {...next.visual,pitch:-.167,nod:-.025,lean:-.036,size:1}]){
    const q=v.clone(),h=v.y-.17
    q.x+=h*p.lean;q.y+=v.z*p.nod-v.x*p.lean;q.z-=h*p.nod
    q.multiplyScalar(p.size).applyEuler(new T.Euler(-p.pitch,Math.atan2(p.tx,p.tz),0,'YXZ'))
    q.add(new T.Vector3(p.x,p.y,p.z))
    close(v.clone().applyMatrix4(carMatrix(p)).distanceTo(q),0)
  }
  roots.forEach(remove)
})

test('所有可切换街景在整段时间内都有可乘坐的车辆，连续回放不会跳到路网入口',()=>{
  const roots=createStreets(city.objects,null),sim=roots[0].userData.traffic
  const views=scenes.filter(s=>s.passenger)
  assert.equal(views.length,6)
  for(const shot of views){
    if(shot.start>60)sim.tick(36)
    let prev=null
    for(let i=0;i<=100;i++){
      sim.present(shot.start+shot.duration*i/100)
      const c=sim.cars[shot.passenger-1],p=c.visual
      assert(!c.bus&&p.opacity>=.99&&Number.isFinite(p.speed)&&Number.isFinite(p.gaze))
      const a=[p.x,p.y,p.z]
      if(prev)assert(distance(prev,a)<.32)
      prev=a
    }
  }
  roots.forEach(remove)
})

test('第 5 和第 6 辆车交替远近时平滑交接，乘坐车辆始终保留完整模型',()=>{
  const cabs=cabBatches({phone:true,night:{value:0},field:{}})
  const list=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial(),6)
  for(const name of ['driving','rolling','gait'])list.geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(24),4))
  const {driving,rolling}=list.geometry.attributes
  for(let i=0;i<6;i++){driving.setZ(i,1);rolling.setW(i,i+1)}
  function sample(last,other=0){
    cabs.begin()
    const sizes=[600,520,440,360,last,other]
    for(let i=0;i<6;i++)cabs.offer(0,list,i,sizes[i])
    cabs.finish()
    assert(cabs.count<=5)
    const m=cabs.root.children[0],a=m.geometry.attributes
    return new Map(Array.from({length:m.count},(_,j)=>[a.controls.getW(j),a.rightArm.getW(j)]))
  }
  let prev=0
  for(let x=91;x<161;x++){
    const weight=sample(x).get(5)||0
    assert(weight>=prev&&weight-prev<.04)
    prev=weight
  }
  close(prev,1)
  assert(sample(201,200).get(5)<.01)
  assert(sample(199,200).get(6)<.01)
  cabs.riding.value=6
  close(sample(350,110).get(6),1)
  cabs.dispose();remove(cabs.root);list.material.dispose();remove(list)
})

test('车内跨过光照分区没有阶跃，挡车能遮住窗外光源，自身车窗不遮住前车灯',()=>{
  const g=new Geo(),field=nightField(true)
  // More than eight active sources at a shared tile edge.
  for(let j=0;j<12;j++)g.emit('store',j%2?.6:-.6,.28,-1.4,0,1,1.05,j%3?4:2)
  const root=g.mesh(null)
  const cam={position:{x:0,y:.42,z:0}}
  function lit(x){
    const light=new T.Vector3()
    field.cabinLight(x,.28,0,light,18)
    return light
  }
  field.sync([root]);field.update(cam,0,1)
  assert.equal(field.count,12)
  assert(lit(-.0001).distanceTo(lit(.0001))<.001)
  const full=lit(0)
  const m=new T.Object3D()
  m.userData.parked={wagon:true};m.position.set(0,0,-.74);root.add(m)
  field.sync([root]);field.update(cam,0,1)
  assert(lit(0).length()<full.length()*.5)
  const actor={id:18,x:0,y:0,z:0,tx:0,tz:1,height:.36,width:.22,half:.55,radius:.61,opacity:1,rise:0,nod:0}
  const pass=id=>bulbVisibility([actor],1,null,{x:0,y:.3,z:0},0,.18,1.75,null,0,id)
  close(pass(18),1);assert(pass(19)<.2)
  field.dispose();remove(root)
})
