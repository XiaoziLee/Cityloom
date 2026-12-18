import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { along,conflict,parsePlan,road,distanceLot,isRoad } from '../src/plan.js'
import { network,deck,signalColor,signalPost } from '../src/network.js'
import { beginWalk,walkPose,stepWalk } from '../src/walk.js'
import { Session } from '../src/session.js'
import { districts,summary } from './layout.mjs'
import { createStreets } from '../src/roads.js'
import { remove } from '../src/geo.js'

const city=JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url),'utf8'))
const routes=network(city.objects)
test('从一条跨江大道分区建设，可复现游戏内导出的云津市，没有地块冲突',()=>{
  assert.deepEqual(districts().plan,city)
  for(const o of city.objects)assert.equal(conflict(o,city.objects),'')
  const {kinds,...stats}=summary(city)
  assert.deepEqual(stats,{objects:323,buildings:128,roads:26,length:1649,bridges:6,junctions:46})
  assert(kinds.park>=5&&kinds.stop>=10)
})
test('两个离线入口共用浏览器时仍可分别保存、刷新和撤销',()=>{
  const map=new Map(),data={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}
  const harbor=()=>new Session(data)
  const metro=()=>new Session(data,()=>parsePlan(city),'cityloom.plan.yunjin.v1')
  const a=harbor(),b=metro()
  a.apply({...a.plan,name:'港口'})
  b.apply({...b.plan,name:'新城'})
  assert.equal(harbor().plan.name,'港口')
  assert.equal(metro().plan.name,'新城')
  assert(b.travel(false))
  assert.deepEqual(metro().plan,city)
  assert.equal(harbor().plan.name,'港口')
})
test('全城道路双侧步行镜头跟随桥面高度，在常规街段避开树干和行车道',()=>{
  for(const r of routes){
    const walk=beginWalk(r,along(r.pts,r.len*.23))
    assert(Math.abs(walk.s-r.len*.23)<.002)
    for(let s=.25;s<r.len-.25;s+=.21){
      walk.s=s
      const p=along(r.pts,s)
      for(const side of [-1,1]){
        walk.side=side
        const {eye:[x,h,z],aim}=walkPose(walk)
        assert(aim.every(Number.isFinite))
        const d=side*((x-p.x)*p.tz-(z-p.z)*p.tx),height=h-deck(r,s)
        assert(height>=.561&&height<.618)
        if(r.o.kind==='foot')assert(d>0&&d<r.width/2)
        else {
          assert(d>r.lane/2+.1)
          if(!walk.crossings.some(j=>Math.abs(s-j.s)<j.half+.64)){
            assert(d<r.width/2-.12)
            if(r.o.kind!=='lane')assert(r.width/2-.176-d>.09)
          }
        }
      }
    }
  }
})
test('漫步两方向都在红灯和绿灯余时不足时等候，有足够时间再沿斑马线通过',()=>{
  const r=routes[0]
  for(const sign of [-1,1]){
    const a=beginWalk(r,r.pts[0]),j=a.crossings[0]
    a.sign=sign
    a.s=j.s-sign*(j.half+.095)
    a.playing=true
    for(const t of [13,17.8,5.99,7.4]){
      stepWalk(a,.04,t)
      assert(a.waiting&&a.playing)
      assert(Math.abs(a.s-j.s+sign*(j.half+.085))<1e-5)
    }
    let t=18
    while((a.s-j.s)*sign<j.half-.12){
      assert.equal(signalColor(t,j.phase),'green')
      stepWalk(a,.091,t)
      assert(!a.waiting)
      const [x,,z]=walkPose(a).eye,p=along(r.pts,a.s)
      if(Math.abs(a.s-j.s)<j.half-.12)assert(Math.abs(Math.hypot(x-p.x,z-p.z)-(r.width/2+.42))<.23)
      t+=.1
    }
    stepWalk(a,300)
    assert.equal(a.playing,false)
    assert.equal(a.s,sign===1?r.len-.25:.25)
  }
})
test('正反向的路面和人行道朝上，防止阴影偏移引起的条纹',()=>{
  const o={...road('main',35,-23,-20,-23),id:1}
  const [root]=createStreets([o],null,true)
  let count=0
  root.traverse(m=>{
    if(!m.geometry)return
    const {normal,kind}=m.geometry.attributes
    for(let i=0;i<kind.count;i++)if([13,15].includes(kind.getX(i))){
      assert(normal.getY(i)>.9)
      count++
    }
  })
  assert(count>100)
  remove(root)
})

test('云津市全路网漫步采样，与建筑地块和信号杆保持净距',()=>{
  const poles=routes.flatMap(r=>r.stops.filter(j=>j.signal).map(j=>signalPost(r,j)))
  const lots=city.objects.filter(o=>!isRoad(o))
  let clearance=Infinity,pole=Infinity
  for(const r of routes){
    const a=beginWalk(r,r.pts[0])
    for(const side of [-1,1]){
      a.side=side
      for(a.s=.25;a.s<r.len-.25;a.s+=.045){
        const [x,,z]=walkPose(a).eye
        for(const o of lots){
          if(Math.abs(o.x-x)+Math.abs(o.z-z)>(o.w+o.d)+2)continue
          clearance=Math.min(clearance,distanceLot({x,z},o))
        }
        for(const o of poles)if(Math.abs(x-o.x)<1&&Math.abs(z-o.z)<1)
          pole=Math.min(pole,Math.hypot(x-o.x,z-o.z))
      }
    }
  }
  assert(clearance>.1,'地块净距 '+clearance)
  assert(pole>.09,'信号杆净距 '+pole)
})
