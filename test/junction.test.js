import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {scenes,trackingView} from '../src/study-shots.js'
import assert from 'node:assert/strict'
import {road,nearest} from '../src/plan.js'
import {network,signalColor,hasCrossing,canCross,minimumCrossingTime} from '../src/network.js'
import {roadGraph,arcPose,lanePose,vehiclePose,frontWheels} from '../src/traffic.js'
import {pedestrianDisplay} from '../src/junction.js'
import {createStreets} from '../src/roads.js'
import {beginWalk,stepWalk} from '../src/walk.js'
import {harbor} from '../src/district.js'
import {remove} from '../src/geo.js'
import {readFileSync} from 'node:fs'
const city=JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url)))

function intersection(type){
  return [['street',-40,-48,-40,-16],['street',-56,-32,-40,-32],[type,-40,-32,-24,-32]]
    .map((args,i)=>({...road(...args),id:i+1}))
}
test('步行桥接到丁字口后只保留有斑马线的一边，车辆仍可双向转入主街',()=>{
  const routes=network(intersection('foot'))
  const j=routes[0].joins[0]
  assert.equal(routes[0].joins.length,1)
  assert(!j.complex&&j.signal)
  assert(hasCrossing(j,-1)&&!hasCrossing(j,1))
  const graph=roadGraph(routes)
  assert.equal(graph.hubs.length,1)
  assert(!graph.byRoad.has(3))
  const side=graph.byRoad.get(2).find(l=>l.side===1)
  const [n]=side.nodes
  assert(n.terminal)
  assert.deepEqual(n.turns.map(t=>t.dir).sort(),[-1,1])
  const walk=beginWalk(routes[0],routes[0].pts[0])
  for(const sign of [-1,1]){
    walk.side=sign;walk.s=j.s-j.half-.09
    stepWalk(walk,.05,0)
    assert.equal(walk.waiting,sign===-1)
  }
})
test('拼接道路共享四个进口及同一个路口，直行、左右转与对侧放行一致',()=>{
  const routes=network(intersection('street'))
  const graph=roadGraph(routes)
  assert.equal(graph.hubs.length,1)
  assert.equal(graph.lanes.flatMap(l=>l.nodes).length,4)
  for(const id of [2,3]){
    const [node]=graph.byRoad.get(id).flatMap(l=>l.nodes)
    assert.equal(node.j.phase,1-routes[0].joins[0].phase)
    assert.deepEqual(node.turns.map(t=>t.dir).sort(),[-1,0,1])
    const through=node.turns.find(p=>!p.dir)
    assert.equal(through.out.r.o.id,5-id)
    assert(through.bend<1e-6)
    for(const p of through.pts)assert(Math.abs(p.z-through.pts[0].z)<1e-6)
  }
})
test('晴川港西侧斜岔口的侧街有可用出口，弯道前后直段和车道相切',()=>{
  const g=roadGraph(network(harbor().objects))
  const [n]=g.byRoad.get(8).find(l=>l.side===-1).nodes.filter(n=>n.j.group&&n.terminal)
  assert(n&&n.turns.length>=2)
  for(const turn of n.turns){
    assert(turn.bend<=1.72)
    for(let i=0;i<=100;i++){
      const a=arcPose(turn,turn.len*i/100)
      assert([a.x,a.y,a.z,a.tx,a.tz,a.curvature].every(Number.isFinite))
      assert(Math.abs(Math.hypot(a.tx,a.tz)-1)<1e-6)
    }
  }
})
test('人行灯按真实相位倒计时，行人清空、转弯保护和重建路口时显示同步',()=>{
  const objects=intersection('foot'),roots=createStreets(objects,null)
  const j=roots[0].userData.route.joins[0]
  const {first,side}=roots[1].userData.panels[0]
  const attr=roots[1].children[0].geometry.attributes.kind
  for(const t of [0,9,10,13,16,18,5,9]){
    roots[1].userData.tick(t)
    const code=pedestrianDisplay(t,j,side)
    for(let k=0;k<4;k++)assert.equal(attr.getX(first+k),code)
    if(t===9)assert.equal(code,279)
    if(t===10)assert.equal(code,278)
    if(t===16)assert.equal(code,282)
    if(code>=270&&code<280){
      assert(canCross(t,j.phase,minimumCrossingTime(j)))
      assert.equal(signalColor(t,1-j.phase),'red')
    }
  }
  j.holdSide=side;j.holdUntil=15.2
  assert.equal(pedestrianDisplay(9,j,side),260)
  assert.equal(pedestrianDisplay(16,j,side),260)
  assert.equal(pedestrianDisplay(27,j,side),279)
  const next=createStreets(objects,null,false,new Map(roots.map(m=>[m.userData.id,m])))
  assert.equal(next[1],roots[1])
  next[1].userData.tick(9)
  assert.equal(attr.getX(first),279)
  next.forEach(remove)
})
test('从道路边界进入时车身大小不变，尾端离开人行横道再显现',()=>{
  const lane=roadGraph(network(intersection('street'))).byRoad.get(2).find(l=>l.side===-1)
  const car={lane,half:.567,id:1,d:lane.start+.45}
  const a=vehiclePose(car,0)
  car.d+=.8
  const b=vehiclePose(car,.5)
  assert.equal(a.size,1);assert.equal(a.size,b.size)
  assert.equal(a.opacity,0);assert(b.opacity>0&&b.opacity<1)
  car.arrived=true
  assert.equal(vehiclePose(car,.5).opacity,1)
})

test('转向内轮角度更大，公交车和轿车左右前轮延长线落在同一瞬心',()=>{
  for(const bus of [false,true])for(const k of [-.73,-.32,0,.32,.73]){
    const {left,right,steer}=frontWheels(k,bus)
    if(!k){assert.equal(Math.abs(left)+Math.abs(right)+Math.abs(steer),0);continue}
    const L=bus?1.293:.692,track=bus?.266:.207
    assert(Math.abs(L/Math.tan(left)-track-1/k)<1e-8)
    assert(Math.abs(L/Math.tan(right)+track-1/k)<1e-8)
    assert(left<steer&&steer<right)
  }
})
test('两城转弯轨迹的内外轮保持在路面，公交可达的终点均有足够宽的转向',()=>{
  for(const plan of [city,harbor()]){
    const graph=roadGraph(network(plan.objects))
    const reachable=new Set(graph.lanes.filter(l=>l.r.o.kind==='main'&&l.index===1))
    let cars=0,buses=0
    function check(l,p,bus){
      const axles=bus?[-.676,.617]:[-.347,.345]
      const half=bus?.295:.239
      const y0=lanePose(l,p.entry).y,y1=lanePose(p.out,p.exit).y
      for(let i=0;i<=50;i++){
        const a=arcPose(p,i*p.len/50)
        assert(Math.abs(a.y-(y0+(y1-y0)*i/50))<1e-8,plan.name+' 转弯轨迹高度与路面不符')
        for(const d of axles)for(const s of [-half,half]){
          const pt={x:a.x+d*a.tx+s*a.tz,z:a.z+d*a.tz-s*a.tx}
          const margin=r=>r.lane*.5-nearest(pt,r.pts).dist
          assert(Math.max(margin(l.r),margin(p.out.r))>0,
            plan.name+' '+l.r.o.id+' → '+p.out.r.o.id+' 转向轮越过路缘')
        }
      }
    }
    for(const l of graph.lanes)for(const n of l.nodes)for(const p of n.turns){cars++;check(l,p,false)}
    for(const l of reachable)for(const n of l.nodes)if(n.terminal){
      assert(n.busTurns.length)
      for(const p of n.busTurns){
        buses++;check(l,p,true);reachable.add(p.out)
      }
    }
    assert(cars>150&&buses>=10)
  }
})
test('公交与急弯观察镜头追踪实际车辆，倒带后保持车轮转向和车身位置',()=>{
  const roots=createStreets(city.objects,null),sim=roots[0].userData.traffic
  for(const [id,t,from,to,sign] of [[38,11.85,2,8,-1],[70,92.64,12,4,1]]){
    if(t>60)sim.tick(36)
    sim.tick(t)
    const c=sim.cars[id-1],p=vehiclePose(c,t)
    assert.equal(c.lane.r.o.id,from)
    assert.equal(c.path.out.r.o.id,to)
    assert.equal(c.path.dir,sign)
    assert(p.steer*sign>.18)
    assert.equal(c.bus,id===38)
    const snapshot=[p.x,p.y,p.z,p.left,p.right]
    assert(snapshot.every(Number.isFinite))
    sim.tick(t+1);sim.tick(t>60?36:0);sim.tick(t)
    const q=vehiclePose(c,t)
    assert.deepEqual([q.x,q.y,q.z,q.left,q.right],snapshot)
  }
  roots.forEach(remove)
})
test('临近地图边界的斑马线保持通畅，出口不继承上一次放行状态',()=>{
  const roots=createStreets(city.objects,null),sim=roots[0].userData.traffic
  const exits=sim.graph.lanes.filter(l=>l.openExit)
  assert(exits.length>=2)
  let cleared=0
  for(let step=0;step<=1200;step++){
    sim.tick(step/10)
    for(const lane of exits)for(const car of lane.cars){
      if(car.d>lane.end-1.05&&car.d<lane.end-.08){
        assert(car.speed>0)
        cleared++
      }
      if(car.pass&&car.pass.source===lane)assert(car.d+car.half>=car.pass.node.line-.05)
    }
  }
  assert(cleared>0)
  roots.forEach(remove)
})

test('跟车镜头在竖屏、方屏和宽屏全程容纳车身，轮胎不被下方播放条遮挡',()=>{
  const roots=createStreets(city.objects,null),sim=roots[0].userData.traffic
  const cam=new PerspectiveCamera(45,1,.036,650),corner=new Vector3()
  for(const shot of scenes.filter(s=>s.car)){
    if(shot.start>60)sim.tick(36)
    const frames=Math.ceil(shot.duration*60)
    for(let frame=0;frame<=frames;frame++){
      const progress=frame/frames,t=shot.start+shot.duration*progress
      sim.tick(t)
      const c=sim.cars[shot.car-1],pose=vehiclePose(c,t),{x,y,z,tx,tz}=pose
      for(const aspect of [390/844,9/16,1,1072/690,16/9]){
        const blend=.5-.5*Math.cos(Math.PI*progress)
        const {eye,aim,fov}=trackingView(shot,pose,blend,aspect)
        cam.fov=fov;cam.aspect=aspect;cam.updateProjectionMatrix()
        cam.position.fromArray(eye);cam.lookAt(...aim);cam.updateMatrixWorld()
        const width=c.bus?.31:.25
        for(const w of [-width,width])for(const l of [-c.half,c.half])for(const h of [0,c.bus?.79:.45]){
          corner.set(x+tx*l+tz*w,y+h,z+tz*l-tx*w).project(cam)
          assert(Math.abs(corner.x)<.94&&corner.y>-.56&&corner.y<.8&&Math.abs(corner.z)<1,
            shot.label+' '+t+' 秒，画幅 '+aspect+' 车身超出可见区域')
        }
      }
    }
  }
  roots.forEach(remove)
})
