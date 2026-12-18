import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createStreets} from '../src/roads.js'
import {road} from '../src/plan.js'
import {Geo,remove} from '../src/geo.js'
import {signalColor} from '../src/network.js'
import {bulbVisibility} from '../src/halo.js'
import {nightField} from '../src/night-lights.js'

const city=JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url)))
const frame=(x,z,y=.64)=>({position:{x,y,z}})
function list(field){
  const {data,width}=field.uniforms.lightRows.value.image
  const rows=[]
  for(let i=1;i<=field.count;i++)rows.push(data.subarray(i*width*4,(i+1)*width*4))
  return rows
}
function caster(field,row,i){
  const {data,width}=field.uniforms.lightRows.value.image
  const ptr=field.uniforms.actorBase.value*width*4+row[12+i]*12
  return data.subarray(ptr,ptr+12)
}
const close=(a,b,eps=.0001)=>assert(Math.abs(a-b)<eps,a+' / '+b)
const rootsAt=roads=>new Map(createStreets(roads,null).map(r=>[r.userData.id,r]))
const single=()=>rootsAt([{...road('main',-21,-19,22,-19),id:1}])

test('商店灯带随建筑旋转，白天和高空关闭近景光照，移除建筑后旧灯失效',()=>{
  const g=new Geo()
  g.emit('store',.7,.6,2,0,1,1.45,3)
  const shop=g.mesh(null),field=nightField(),cam=frame(5,-8)
  shop.position.set(3,0,-8);shop.rotation.y=Math.PI/2
  field.sync([shop]);field.update(cam,0,1)
  const [row]=list(field)
  for(const [k,v] of [5,.6,-8.7,2,1,0,1.45,3].entries())close(row[k],v)
  assert(field.uniforms.lightTiles.value.image.data.some(x=>x===1))
  field.update(cam,0,0);assert.equal(field.count,0)
  field.update(frame(5,-8,14),0,1)
  assert(field.uniforms.lightReach.value.w>0&&field.uniforms.lightReach.value.w<1)
  for(const camera of [frame(5,-8,27),{...cam,isOrthographicCamera:true},frame(-91,32)]){
    field.update(camera,0,1);assert.equal(field.uniforms.lightReach.value.w,0)
  }
  field.sync([]);field.update(cam,0,1)
  assert.equal(field.count,0)
  assert(field.uniforms.lightTiles.value.image.data.every(x=>x===0))
  remove(shop);field.dispose()
})

test('横向、竖向信号灯的投光位置和颜色与当下点亮的灯珠一致',()=>{
  const roots=rootsAt([{...road('main',-21,-19,22,-19),id:1},{...road('street',0,-38,0,1),id:2}])
  const field=nightField(true)
  field.sync(roots)
  const colors=['green','amber','red']
  const bulbs=[...roots.values()].flatMap(r=>r.children[0].userData.lights.filter(a=>a[4]>=7&&a[4]<=12))
  assert(bulbs.length>=12)
  for(const t of [0,6.39,6.4,7.35,9,15.4,16.36,18]){
    field.update(frame(0,-19),t,1)
    const lit=bulbs.filter(a=>colors[(a[4]-7)%3]===signalColor(t,Number(a[4]>9)))
    const rows=list(field).filter(a=>a[3]===3)
    assert.equal(rows.length,lit.length)
    for(const [x,y,z,,code,dx,dz] of lit){
      const src=rows.find(a=>Math.hypot(a[0]-x,a[1]-y,a[2]-z)<.004)
      assert(src)
      close(src[4],dx);close(src[5],dz);close(src[7],(code-7)%3)
    }
  }
  roots.forEach(remove);field.dispose()
})

test('前后灯跟随车身和路坡，前车遮光，隐藏或跨高度的车辆不挡光',()=>{
  const roots=single(),r=roots.get(1),field=nightField()
  r.userData.tick(0)
  for(const {m} of r.userData.fleet)m.count=0
  r.userData.walkers.count=0
  const {m}=r.userData.fleet[0],a=m.geometry.attributes
  m.count=2
  const car=new T.Object3D()
  car.position.set(-1,.145,-19);car.rotation.set(-.05,Math.PI/2,0,'YXZ')
  car.updateMatrix();m.setMatrixAt(0,car.matrix)
  a.rolling.setXYZW(0,0,.004,0,5)
  a.braking.setX(0,1);a.driving.setXYZW(0,-1,0,1,0)
  a.driving.setXYZW(1,0,0,1,0)
  const cam=frame(0,-19)
  field.sync(roots)
  function place(h){
    car.position.set(.5,h,-19);car.updateMatrix();m.setMatrixAt(1,car.matrix)
    field.update(cam,0,1)
    return list(field).filter(a=>a[3]>=4)
  }
  const [front,back]=place(.145)
  assert.equal(front[3],4);assert.equal(back[3],5)
  close(front[4],1);close(back[4],-1)
  assert(front[1]>back[1])
  assert.equal(front[8],-1);assert.equal(back[8],1)
  assert.equal(back[7],1)
  assert.equal(front[11],1);close(caster(field,front,0)[0],.5)
  assert.equal(back[11],0)
  assert.equal(place(1.54)[0][11],0)
  r.visible=false
  assert.equal(place(.145).length,0)
  roots.forEach(remove);field.dispose()
})

test('海棠路过街人群在斑马线内错开，阴影跟随两脚，倒带重建相同的灯光',()=>{
  const roots=rootsAt(city.objects),field=nightField(true),cam=frame(-45.62,-22.24)
  field.sync(roots)
  const at=t=>{
    for(const r of roots.values())r.userData.tick(t)
    field.update(cam,t,1)
    const heads=list(field).filter(a=>a[3]===4)
    return heads.find(a=>Math.hypot(a[0]+43.42,a[2]+20.62)<.05)
  }
  const first=at(57.32)
  assert(first)
  const crowd=roots.get(1).userData.crowd.people
  const z=[0,2,6,16].map(i=>crowd[i].offset)
  assert(Math.max(...z)-Math.min(...z)>.05)
  assert(z.every(v=>Math.abs(v-roots.get(1).userData.route.width*.5-.42)<.115))
  const feet=a=>{
    const values=[]
    for(let i=0;i<a[11];i++){
      const shape=caster(field,a,i)
      if(shape[3]<0)values.push(...shape.slice(4,8))
    }
    return values
  }
  const pose=feet(first)
  assert(pose.length>=4&&pose.every(Number.isFinite))
  const image=field.uniforms.lightTiles.value.image.data.slice()
  assert(image.every(x=>(x&1023)<=field.count))
  assert(image.some(x=>(x>>>10)>0))
  assert.notDeepEqual(feet(at(57.46)),pose)
  assert.deepEqual(feet(at(57.32)),pose)
  assert.deepEqual(field.uniforms.lightTiles.value.image.data,image)
  roots.forEach(remove);field.dispose()
})

test('同一盏路灯容纳多个方向的车辆，投影按地面格子分离，最高位仍可寻址',()=>{
  const g=new Geo()
  g.emit('lamp',0,1.3,0,0,1,0,0)
  const root=g.mesh(null),field=nightField(true)
  // Real parked car transforms on opposite sides, plus a ring around a lamp.
  for(let i=0;i<22;i++){
    const a=i*Math.PI/11,r=i%2?3.25:2
    const m=new T.Object3D()
    m.userData.parked={wagon:i%2===0}
    m.position.set(Math.cos(a)*r,.02,Math.sin(a)*r)
    m.rotation.y=-a
    root.add(m)
  }
  field.sync([root]);field.update(frame(0,0),0,1)
  const [source]=list(field),grid=field.uniforms.lightTiles.value.image
  assert.equal(source[11],22)
  assert.equal(field.count,1)
  assert.equal(new Set(source.slice(12,34)).size,22)
  assert(grid.data.some(v=>v>>>31))
  const side=grid.height,mid=side/2
  for(const sign of [-1,1]){
    const value=grid.data[((mid+sign*3)+mid*side)*8]
    assert.equal(value&1023,1)
    let includesNearest=false
    for(let k=0;k<22;k++){
      const record=caster(field,source,k),x=record[0]
      const enabled=(value>>>(10+k))&1
      if(sign*x< -1.6)assert.equal(enabled,0)
      if(sign*x>1.85&&Math.abs(record[2])<.01){
        assert.equal(enabled,1);includesNearest=true
      }
    }
    assert(includesNearest)
  }
  root.visible=false;field.update(frame(0,0),1,1)
  assert.equal(field.count,0)
  field.dispose();remove(root)
})

test('超过三辆车或三位行人仍能进入同一对车灯的遮挡范围，桥上车辆不占下层名额',()=>{
  const roots=single(),r=roots.get(1),field=nightField(true)
  r.userData.tick(0)
  for(const {m} of r.userData.fleet)m.count=0
  const {m}=r.userData.fleet[0],ped=r.userData.walkers
  const transform=new T.Matrix4()
  m.count=1;m.setMatrixAt(0,transform.makeTranslation(0,.145,-19))
  m.geometry.attributes.driving.setZ(0,1)
  assert(ped.instanceMatrix.count>=6)
  ped.count=6
  for(let i=0;i<6;i++)ped.setMatrixAt(i,transform.makeTranslation(i%2?.16:-.16,i===5?1.86:.145,-18+i*.39))
  field.sync(roots);field.update(frame(0,-19),0,1)
  const rows=list(field),index=rows.findIndex(a=>a[3]===4)
  const head=rows[index]
  assert.equal(head[11],5)
  assert(field.uniforms.lightTiles.value.image.data.some(code=>(code&1023)===index+1&&code>>>10===31))
  for(let i=0;i<5;i++)assert(caster(field,head,i)[3]<0)
  field.dispose();roots.forEach(remove)
})

test('车灯光晕逐灯检查视线，半挡、桥上、淡出和镜头后方的物体不会遮住两盏灯',()=>{
  const eye={x:0,y:.31,z:4}
  const owner={},front={x:-.218,y:.022,z:1.5,width:.211,half:.542,height:.36,tx:0,tz:1,rise:0,nod:0,radius:.6,opacity:1}
  const lens=x=>bulbVisibility([front,owner],2,owner,eye,x,.167,0)
  assert.equal(lens(-.151),0);assert.equal(lens(.151),1)
  front.opacity=.37;close(lens(-.151),.63)
  front.opacity=1;front.y=1.65;assert.equal(lens(-.151),1)
  front.y=.022;front.z=5;assert.equal(lens(-.151),1)
  front.z=-1;assert.equal(lens(-.151),1)
})

test('从前车两侧观察能分别挡住左灯和右灯，移除挡车或切到白天后不保留光晕遮挡',()=>{
  const roots=single(),r=roots.get(1),field=nightField(true)
  r.userData.tick(0)
  r.userData.walkers.count=0
  for(const {m} of r.userData.fleet)m.count=0
  const {m}=r.userData.fleet[0]
  m.count=2
  const transform=new T.Matrix4()
  for(let i=0;i<2;i++)m.geometry.attributes.driving.setZ(i,1)
  m.setMatrixAt(0,transform.makeTranslation(0,.145,-19))
  m.setMatrixAt(1,transform.makeTranslation(0,.145,-17))
  const camera=new T.PerspectiveCamera(54,.55,.035,650)
  field.sync(roots)
  function look(x,light=1){
    camera.position.set(x,.38,-15);camera.lookAt(0,.32,-19);camera.updateMatrixWorld()
    field.update(camera,12,light)
    return field.glareFor(m)
  }
  // Facing the car, the lamp at +X (slot zero) is on our right.
  const left=look(-.61).slice()
  assert(left[1]>.94&&left[0]<.05)
  const right=look(.61)
  assert(right[1]<.05&&right[0]>.94)
  m.count=1
  assert(look(0).every(f=>f===1))
  assert.equal(look(0,0),null)
  field.dispose();roots.forEach(remove)
})
