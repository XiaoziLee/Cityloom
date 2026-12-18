import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {item,road,height,land} from '../src/plan.js'
import {footTraffic,network,signalColor} from '../src/network.js'
import {Geo,remove} from '../src/geo.js'
import {createStreets} from '../src/roads.js'
import {Skyline} from '../src/skyline.js'
import {auto,bus} from '../src/vehicles.js'
import {bay,ferry,WATER} from '../src/bay.js'

test('反射高度图跟随楼高、颜色、旋转、移动和拆除，非建筑操作不刷新纹理',()=>{
  const map=new Skyline()
  const {width,height:h}=map.texture.image
  const pixel=(x,z)=>{
    const i=4*((Math.floor(2*z)+h/2)*width+width/2+Math.floor(2*x))
    return [...map.bytes.slice(i,i+4)]
  }
  const home=item('home',4,-14,{w:8,d:3,id:1}),tree=item('tree',-4,-12,{id:2})
  assert.equal(map.sync([home]),true)
  const first=pixel(4,-14)
  assert.equal(first[3],Math.round(height(home)*5))
  assert.equal(map.sync([home,tree]),false)
  assert.equal(pixel(4,-11)[3],0)
  assert(pixel(7,-14)[3]>0)
  const changed={...home,yaw:Math.PI*.5,color:3,floors:26}
  assert(map.sync([changed]))
  assert.equal(pixel(7,-14)[3],0)
  assert(pixel(4,-11)[3]>first[3])
  assert.notDeepEqual(pixel(4,-14).slice(0,3),first.slice(0,3))
  assert(map.sync([{...changed,x:-8}]))
  assert.equal(pixel(4,-14)[3],0)
  assert(pixel(-8,-14)[3]>0)
  map.sync([]);assert.equal(map.bytes.some(n=>n!==0),false)
  map.texture.dispose()
})

const crossing=()=>[{...road('street',-20,-16,20,-16),id:1},{...road('main',0,-36,0,4),id:2}]
test('双向行人红灯前驻足，沿斑马线过街，垂直车道放行前离开路面',()=>{
  for(const route of network(crossing())){
    const [j]=route.joins
    const people=[{phase:8,speed:.58,side:1},{phase:5,speed:.45,side:-1}]
    const walk=footTraffic(route,people)
    const crossed=new Set(),waited=new Set()
    for(let i=0;i<24*130;i++){
      const time=i/24
      walk(time)
      for(const p of people){
        const distance=Math.abs((p.side===1?p.d:route.len-p.d)-j.s)
        if(distance<j.half){
          assert.equal(p.rest,0)
          assert.equal(signalColor(time,1-j.phase),'red')
          assert(Math.abs(p.offset-route.width*.5-.42)<1e-5)
          crossed.add(p.side)
        }
        if(p.rest){
          assert(distance>=j.half)
          if(signalColor(time,j.phase)==='red')waited.add(p.side)
        }
      }
    }
    assert.equal(crossed.size,2);assert.equal(waited.size,2)
  }
})

test('切换近远模型保留位置、步态和刹车数据，删除道路释放两套几何',()=>{
  const mat=new T.MeshBasicMaterial(),roads=createStreets(crossing(),mat)
  const cam=new T.PerspectiveCamera(35,1,.2,650)
  for(const r of roads){
    const list=r.children.filter(m=>m.isInstancedMesh)
    const {tick,detail}=r.userData
    tick(1)
    cam.position.set(0,105,-16);detail(cam,780)
    let disposed=0
    for(const m of list){
      const [near,far]=m.userData.levels
      assert.equal(m.geometry,far)
      assert(far.index.count<near.index.count*.4)
      const key=m===r.userData.walkers?'stride':'braking'
      assert.equal(near.attributes[key],far.attributes[key])
      for(const g of [near,far])g.addEventListener('dispose',()=>disposed++)
    }
    tick(1.25)
    const positions=list.map(m=>m.instanceMatrix.array.slice())
    cam.position.set(0,4,-16);detail(cam,780)
    list.forEach((m,i)=>{
      assert.equal(m.geometry,m.userData.levels[0])
      assert.deepEqual(m.instanceMatrix.array,positions[i])
    })
    remove(r);assert.equal(disposed,list.length*2)
  }
  mat.dispose()
})

test('轿车、旅行车、公交车的轮胎落地，面片、法线与 UV 一致',()=>{
  for(const style of [0,1,2]){
    const g=new Geo()
    if(style===2)bus(g,2)
    else auto(g,0,true,style===1)
    const geo=g.geometry(),{attributes:a}=geo
    for(const attr of Object.values(a)){
      assert.equal(attr.count,a.position.count)
      assert(attr.array.every(Number.isFinite))
    }
    geo.computeBoundingBox()
    const {min,max}=geo.boundingBox
    assert(Math.abs(min.y)<1e-6)
    assert(max.y<(style===2?.86:.44))
    assert(max.z<(style===2?1.06:.567))
    assert(a.kind.array.includes(18)) // glazing
    assert(a.kind.array.includes(253)) // high stop lamp
    if(style===2)assert(a.kind.array.includes(4))
    else{
      // The two bumper reflectors have no brake filament. Both actual
      // rear lamps wrap around the corners and carry their own lens UVs.
      assert(!a.kind.array.includes(4))
      for(const role of [254,255,256]){
        const x=Array.from(a.kind.array,(k,i)=>k===role?a.position.getX(i):0)
        assert(Math.min(...x)<-.08&&Math.max(...x)>.08)
      }
    }
    geo.dispose()
  }
})

test('渡船全程沿水道相向航行，尾流起点、方向与船体同步',()=>{
  const water=bay({}, {}, {}, {noise:{},sun:{}})
  const ships=[0,1].map(i=>ferry(null,i,water))
  const wakes=water.material.uniforms.ferries.value
  for(let i=0;i<1800;i++){
    ships.forEach((boat,k)=>{
      boat.userData.tick(i*.05)
      const {x,y,z}=boat.position
      const wake=wakes[k]
      const bow=new T.Vector3(1,0,0).applyQuaternion(boat.quaternion)
      assert(Math.abs(y-WATER)<.024)
      assert(!land(x,z))
      assert.equal(x,wake.x);assert.equal(z,wake.y)
      assert(bow.x*wake.z+bow.z*wake.w>.999)
    })
    assert(wakes[0].z*wakes[1].z<0)
    assert(ships[0].position.distanceTo(ships[1].position)>2.8)
  }
  for(const boat of ships)remove(boat)
  remove(water);water.material.dispose()
})
