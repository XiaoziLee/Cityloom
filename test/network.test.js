import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {network,signalColor,laneTraffic,deck,bridgeSlope} from '../src/network.js'
import {road,item,point,path,bridgeSpans,land,along,parsePlan,conflict} from '../src/plan.js'
import {createStreets} from '../src/roads.js'
import {Geo,remove} from '../src/geo.js'
import {prop} from '../src/props.js'
import {draw,drag,bendLimit} from '../src/session.js'
const street=(id,...coords)=>({...road('street',...coords),id})

test('同一对曲线的两处交叉独立配对，红绿两方向留清空时间',()=>{
  const [a,b]=network([street(1,-15,-20,15,-20,10),street(2,-15,-14,15,-14,-4)])
  for(let r of [a,b]){
    assert.equal(r.joins.length,2)
    assert.equal(r.stops.length,4)
    assert(r.stops.every(s=>s.signal))
    assert.deepEqual(r.stops.map(s=>s.side),[-1,1,-1,1])
  }
  for(let i=0;i<2;i++){
    const p=along(a.pts,a.joins[i].s),q=along(b.pts,b.joins[i].s)
    assert(Math.hypot(p.x-q.x,p.z-q.z)<.001)
    assert.notEqual(a.joins[i].phase,b.joins[i].phase)
  }
  for(let i=-360;i<360;i++){
    const colors=[0,1].map(phase=>signalColor(i/10,phase))
    assert(colors.includes('red'))
  }
  assert.equal(signalColor(6.63,0),'amber')
  assert.equal(signalColor(7.6,0),'red')
  assert.equal(signalColor(7.6,1),'red')
})
test('红灯排队、同车道最小间距、绿灯起步、时间回退',()=>{
  const [r]=network([street(1,-16,-16,16,-16),street(2,0,-28,0,-4)])
  const line=r.stops.find(s=>s.side===1)
  const row=[0,9,18,24].map((phase,i)=>({phase,l:1,side:1,half:i===1?1.06:.49}))
  const tick=laneTraffic(r,row)
  let stopped=false,moved=false
  for(let i=0;i<4*18*24;i++){
    const t=i/24
    tick(t)
    const sorted=[...row].sort((a,b)=>a.d-b.d)
    for(let j=0;j<sorted.length;j++){
      const a=sorted[j],b=sorted[(j+1)%sorted.length]
      const gap=(b.d-a.d+r.len)%r.len-a.half-b.half
      assert(gap>=.3699)
      if(a.speed<.01&&Math.abs(a.d+a.half+.55-line.s)<.001&&signalColor(t,line.phase)==='red')stopped=true
      if(stopped&&a.speed>1&&Math.abs(a.d-line.s)<.14&&signalColor(t,line.phase)==='green')moved=true
    }
  }
  assert(stopped&&moved)
  tick(1.65)
  const d=row.map(c=>c.d)
  tick(26);tick(1.65)
  assert.deepEqual(row.map(c=>c.d),d)
})
test('移动一条支路只重建受影响的路段，撤回后恢复交叉口',()=>{
  const list=[street(1,-20,-25,20,-25),street(2,0,-33,0,-14),street(3,-20,-40,20,-40)]
  const mat=new T.MeshBasicMaterial()
  const a=createStreets(list,mat),map=new Map(a.map(m=>[m.userData.id,m]))
  const b=createStreets([list[0],street(2,0,-21,0,-14),list[2]],mat,false,map)
  assert.notEqual(a[0],b[0]);assert.notEqual(a[1],b[1]);assert.equal(a[2],b[2])
  assert.equal(a[0].userData.route.joins.length,1)
  assert.equal(b[0].userData.route.joins.length,0)
  const c=createStreets(list,mat,false,new Map(b.map(m=>[m.userData.id,m])))
  assert.deepEqual(a[0].userData.route.stops,c[0].userData.route.stops)
  for(const m of new Set([...a,...b,...c]))remove(m)
  mat.dispose()
})
test('桥台贴合两岸，三种桥型可保存，坡度连续且车辆变换矩阵有效',()=>{
  for(let bridge of ['arch','cable','simple']){
    const r={...street(4,4,7,14,41,4),bridge}
    const [route]=network([r])
    const [a,b]=route.spans[0]
    assert.equal(deck(route,a),0);assert.equal(deck(route,b),0)
    const before=along(route.pts,a-.002),after=along(route.pts,a+.002)
    assert(land(before.x,before.z)&&!land(after.x,after.z))
    assert(bridgeSlope(route,a+.43)>0&&bridgeSlope(route,b-.43)<0)
    assert.equal(parsePlan({version:1,objects:[r]}).objects[0].bridge,bridge)
    const mat=new T.MeshBasicMaterial(),root=createStreets([r],mat)[0]
    for(const t of [0,1,10,20,80]){
      root.userData.tick(t)
      root.traverse(m=>{
        if(m.isInstancedMesh)assert(m.instanceMatrix.array.every(Number.isFinite))
        if(m.geometry)assert(m.geometry.attributes.position.array.every(Number.isFinite))
      })
    }
    remove(root);mat.dispose()
  }
  const straight=street(1,13,1,13,48)
  const [[a,b]]=bridgeSpans(path(straight,.2)),[[c,d]]=bridgeSpans(path(straight,1.61))
  assert(Math.abs(a-c)+Math.abs(b-d)<.001)
  assert(bendLimit(street(2,0,0,3,0))<=.6)
})
test('点放楼房朝向斜街，精调保留角度，单边调整固定对侧',()=>{
  const line=street(1,-10,-10,10,10),v={x:-3.35,z:3.35}
  const q=draw(v,v,'home',2,[line],null,false,true)
  assert(Math.abs(q.yaw)>1)
  assert.equal(conflict(q,[line]),'')
  assert.equal(draw(v,v,'home',2,[line],null,true,true).yaw,0)
  for(let grip of ['w','d']){
    const proposed=drag(q,grip,q,point(q,1,1),0,1,[line])
    const anchor=o=>grip==='w'?point(o,-o.w/2,0):point(o,0,-o.d/2)
    const a=anchor(proposed),b=anchor(q)
    assert.equal(proposed[grip],q[grip]+1)
    assert(Math.hypot(a.x-b.x,a.z-b.z)<1e-8)
  }
})
test('摩天轮在完整一圈内轿厢保持竖直，最低点高于地台',()=>{
  const root=new T.Group(),mat=new T.MeshBasicMaterial(),g=new Geo()
  prop(g,item('wheel',0,0,{id:3}),root,mat)
  const rotor=root.children[0],q=new T.Quaternion()
  const bounds=new T.Box3()
  for(let i=0;i<=48;i++){
    root.userData.tick(i*Math.PI*2/48/.079)
    root.updateMatrixWorld()
    for(let m of rotor.children){
      assert(m.getWorldQuaternion(q).angleTo(new T.Quaternion())<1e-6)
      assert(bounds.setFromObject(m).min.y>.145)
    }
  }
  remove(root);mat.dispose()
})

test('穿行镜头沿曲线走，双向经过桥下时保持净空，终点回望城区',async()=>{
  const {pose,itinerary}=await import('../src/ride.js')
  const [r]=network([{...road('main',13,-53,13,66,3),id:1}])
  for(const camera of [{x:13,z:70},{x:13,z:-55}]){
    const track=itinerary(r,camera)
    let last
    assert(track.lookBack)
    for(let i=0;i<=240;i++){
      const {s,eye,target}=pose(track,i/240)
      assert([...eye,...target].every(Number.isFinite))
      if(i)assert((s-last)*track.sign>0)
      const p=along(r.pts,s)
      assert(Math.hypot(p.x-eye[0],p.z-eye[2])<1e-6)
      if(r.spans.some(([a,b])=>a<=s&&s<=b)){
        const y=eye[1]-deck(r,s)
        assert(y>1.27&&y<2.02)
      }
      last=s
    }
    const {eye,target}=pose(track,1)
    assert(eye[1]>20&&(eye[2]-target[2])*track.sign>0)
  }
})
