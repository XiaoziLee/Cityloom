import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {network,signalColor,pavementHeight,sidewalkGrade} from '../src/network.js'
import {cycleLength,stance,shin,thigh,gaitAt} from '../src/gait.js'
import {roadGraph,vehiclePose,lanePose,arcPose,compatible} from '../src/traffic.js'
import {createStreets} from '../src/roads.js'
import {Geo,canopy,remove} from '../src/geo.js'
import {random,item} from '../src/plan.js'
import {building} from '../src/building.js'

const objects=JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url))).objects
const routes=network(objects)
const close=(a,b,d=1e-6)=>assert(Math.abs(a-b)<d,`${a} ≠ ${b}`)

test('支撑期脚底锁定，迈步屈膝抬脚，停下后双脚回落',()=>{
  const ankle=(leg,rise)=>({
    y:.21+rise-thigh*Math.cos(leg.upper)-shin*Math.cos(leg.lower),
    z:thigh*Math.sin(leg.upper)+shin*Math.sin(leg.lower)
  })
  for(const scale of [.87,1,1.1]){
    let lift=0
    for(let i=0;i<=200;i++){
      const f=i/200,walk=f*cycleLength*scale
      const {left,rise}=gaitAt({motion:1,walk,side:1,scale},0,0)
      const {y,z}=ankle(left,rise)
      assert(left.upper>=left.lower)
      if(f<=stance){
        close(z*scale+walk,cycleLength*scale*stance*.5)
        close(y,.024)
      }
      lift=Math.max(lift,y)
      assert(y>=.02399)
      const stop=gaitAt({motion:0,walk,side:1,scale},0,0)
      for(const foot of [stop.left,stop.right]){
        close(ankle(foot,stop.rise).y,.024)
        close(ankle(foot,stop.rise).z,0)
      }
    }
    assert(lift>.074)
  }
})
test('人行道接平路缘，过街处缓降，脚底与坡道插值相同',()=>{
  const r=routes.find(r=>r.o.id===2)
  let ramps=0
  for(let i=1;i<r.pts.length;i++){
    const a=r.pts[i-1].s,b=r.pts[i].s,h=sidewalkGrade(r,a),k=sidewalkGrade(r,b)
    if(Math.max(h,k)>.16&&Math.abs(h-k)>.002){
      close(pavementHeight(r,(a+b)*.5),(h+k)*.5)
      ramps++
    }
  }
  assert(ramps>2)
})
test('云津市的每条转向弧线在两端与各自车道位置、标高、行驶方向连续',()=>{
  const graph=roadGraph(routes),counts=[0,0]
  for(const lane of graph.lanes)for(const node of lane.nodes)for(const path of node.turns){
    counts[Number(path.dir===1)]++
    assert(node.j.signal&&!node.j.complex)
    assert.notEqual(path.out.r,lane.r)
    for(const [a,b] of [[arcPose(path,0),lanePose(lane,path.entry)],[arcPose(path,path.len),lanePose(path.out,path.exit)]]){
      for(const key of ['x','y','z','tx','tz'])close(a[key],b[key])
    }
    let prev=arcPose(path,0)
    for(let i=1;i<=60;i++){
      const p=arcPose(path,path.len*i/60)
      close(Math.hypot(p.x-prev.x,p.z-prev.z)*60/path.len,1,.008)
      close(Math.hypot(p.tx,p.tz),1)
      prev=p
    }
  }
  assert(counts.every(n=>n>50))
})
test('同一路口左右转均由绿灯放行，车轮及车身连续驶入新路，跨周期拖回可重现',()=>{
  const roots=createStreets(objects,null)
  const traffic=roots[0].userData.traffic
  const signature=t=>traffic.cars.map(c=>{
    const p=vehiclePose(c,t)
    return [c.id,c.lane.r.o.id,c.crossings,p.x,p.z,p.steer,p.blink,c.mileage]
  })
  traffic.tick(0)
  for(const [id,start,end,dir] of [[44,9,13,-1],[30,13,16.5,1]]){
    const car=traffic.cars.find(c=>c.id===id)
    let turning=false,blink=false,steering=false,previous=null,meters=0
    for(let i=start*30;i<=end*30;i++){
      const t=i/30
      traffic.tick(t)
      const pose=vehiclePose(car,t)
      if(previous){
        const ds=car.mileage-meters
        assert(ds>=0&&ds<.128)
        close(Math.hypot(pose.x-previous.x,pose.z-previous.z),ds,.0008)
        assert(Math.abs(pose.steer-previous.steer)<.17)
      }else assert.equal(car.lane.r.o.id,2)
      if(car.path){
        turning=true
        assert.equal(car.path.dir,dir)
        assert.equal(signalColor(car.pass.time,car.node.j.phase),'green')
        assert(car.path.out.merges.has(car.pass))
        steering||=pose.steer*dir>.19
      }
      blink||=pose.blink===dir
      previous=pose;meters=car.mileage
    }
    assert(turning&&steering&&blink)
    assert.equal(car.lane.r.o.id,11)
    assert.equal(car.lastTurn,dir)
  }
  traffic.tick(32.86)
  const before=signature(32.86)
  traffic.tick(36)
  traffic.tick(30.86)
  traffic.tick(32.86)
  assert.deepEqual(signature(32.86),before)
  roots.forEach(remove)
})
test('同一条长街的远端可以同时并入，优先轮次仍须避让横向车流，倒带清除旧信号',()=>{
  const roots=createStreets(objects,null)
  const {traffic}=roots[0].userData
  let simultaneous=0,priority=0,parallel=0
  for(let n=0;n<=240;n++){
    const t=n/2
    traffic.tick(t)
    for(const lane of traffic.graph.lanes){
      const turns=[...lane.merges]
      for(const [i,a] of turns.entries())for(const b of turns.slice(i+1)){
        assert(Math.abs(a.exit-b.exit)>=8)
        simultaneous++
      }
    }
    for(const hub of traffic.graph.hubs){
      for(const [i,a] of hub.active.entries())for(const b of hub.active.slice(i+1)){
        assert.equal(a.source.r,b.source.r)
        if(a.turning||b.turning){
          assert(compatible(a.source,a.route,a.car.bus,b))
          assert(compatible(b.source,b.route,b.car.bus,a))
          assert(!a.car.bus&&!b.car.bus)
          assert(!a.route||a.route.dir===1)
          assert(!b.route||b.route.dir===1)
          assert(a.source.side!==b.source.side||a.source.index!==b.source.index)
          parallel++
        }
      }
      if(hub.first&&hub.deadline>t){
        const c=hub.first,j=c.node.j
        assert(c.waitSince!=null&&t-c.waitSince>=17)
        if(c.turn){
          assert(j.holdUntil>t)
          assert.equal(j.holdSide,-c.lane.side*c.turn.dir)
          priority++
        }
      }
    }
  }
  assert(simultaneous>0&&priority>0&&parallel>0)
  traffic.tick(0)
  for(const m of roots)for(const j of m.userData.route.joins)assert.equal(j.holdUntil,undefined)
  roots.forEach(remove)
})
test('商铺门扇、玻璃、柜台、灯具与后墙有实体间距，窄面不溢出',()=>{
  for(const kind of ['shop','glass','home','steps','twin','round']){
    const g=new Geo()
    building(g,item(kind,0,0,{w:5,d:4,id:15}))
    const zs=role=>g.f.flatMap((k,i)=>Math.floor(k)===role?[g.p[3*i+2]]:[])
    const glass=g.glass
    assert.equal(glass.i.length,18)
    const depths=glass.p.filter((v,i)=>i%3===2)
    assert(Math.max(...depths)-Math.min(...depths)>.22)
    assert(glass.n.every((v,i)=>i%3!==2||v>.99))
    assert(Math.min(...depths)-Math.max(...zs(251))>1.2)
    assert(zs(249).length&&zs(248).length&&zs(250).length)
    assert(g.p.every(Number.isFinite))
  }
  const small=new Geo()
  building(small,item('shop',0,0,{w:2,d:2,id:7}))
  assert.equal(small.glass,undefined)
})
test('树冠由多层枝叶组成，种子相同可重建，不同种子改变轮廓',()=>{
  const render=seed=>{
    const g=new Geo()
    canopy(g,0,0,0,'tree',random(seed))
    return g
  }
  const g=render(11)
  assert.deepEqual(g.p,render(11).p)
  assert.notDeepEqual(g.p,render(22).p)
  assert(g.p.every(Number.isFinite)&&g.n.every(Number.isFinite))
  assert(g.f.includes(-8)&&new Set(g.f.filter(x=>x<=-10)).size>=6)
  const tops=g.f.flatMap((v,i)=>v<=-10?[g.p[3*i+1]]:[])
  assert(Math.max(...tops)-Math.min(...tops)>.9)
})
