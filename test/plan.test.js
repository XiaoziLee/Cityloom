import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {harbor,empty} from '../src/district.js'
import {catalog,item,road,conflict,land,path,bridgeSpans,touches,point,parsePlan,infill,isRoad,PI,isBlock,magnet} from '../src/plan.js'
import {Session,draw,drag,stroke} from '../src/session.js'
import {Geo} from '../src/geo.js'
import {building} from '../src/building.js'
import {prop} from '../src/props.js'
import {createStreets} from '../src/roads.js'
import * as T from 'three'

test('示例地图可无损导入，每个地块通过朝向、岸线及占地检查',()=>{
  const scene=harbor()
  assert.deepEqual(scene,harbor())
  assert.deepEqual(parsePlan(scene),scene)
  for(let o of scene.objects)assert.equal(conflict(o,scene.objects),'',o.kind+' '+o.id)
  assert.equal(scene.objects.filter(isRoad).flatMap(o=>bridgeSpans(path(o,.62))).length,3)
})
test('跨水识别、道路吸附和双向重复线',()=>{
  const q=draw({x:7,z:6},{x:7,z:38},'street',1,[])
  const a=path(q,.62)
  const spans=bridgeSpans(a)
  assert.equal(q.id,1)
  assert.equal(spans.length,1);assert(spans[0][1]>spans[0][0]+8)
  assert(!land(7,22))
  assert.deepEqual(magnet({x:7.32,z:6.49},[q]),{x:7,z:6})
  assert(conflict({...road('street',7,38,7,6),id:2},[q]))
  assert(conflict({...q,v:22},[]))
})
test('旋转地块分离轴、伸缩、旋转和冲突回退',()=>{
  const a=item('home',0,0,{id:1,w:4,d:8})
  const b=item('home',4.2,0,{id:2,w:4,d:9})
  assert(!touches(a,b))
  const turned=drag(b,'turn',{x:4.2,z:1},{x:5.2,z:0},0,8,[])
  assert(touches(turned,a))
  assert(conflict(turned,[a]))
  assert.equal(b.yaw,0)
  assert.equal(drag(a,'up',a,a,-10000,1,[]).floors,45)
  assert.equal(drag(a,'w',a,{x:100,z:1},0,1,[]).w,16)
  assert.equal(drag(a,'d',a,{x:1,z:-100},0,1,[]).d,2.5)
})
test('沿街建楼与批量种植可复现，弯路、已有房屋和水面均须让开',()=>{
  let r={...road('main',-40,0,26,-6,7.5),id:1}
  let others=[r,{...road('street',0,-12,0,31),id:2},item('tree',-17,9,{id:3})]
  let lots=infill(r,others,4)
  assert(lots.length>6)
  assert.deepEqual(lots,infill(r,others,4))
  let trees=stroke(item('pine',-30,-16,{id:40}),{x:20,z:-16},[...others,...lots])
  assert(trees.length>=8)
  for(let o of [...lots,...trees])assert.equal(conflict(o,[...others,...lots,...trees]),'')
})
test('本机存档、批量撤销、分支重做与损坏数据',()=>{
  let data={}
  const disk={setItem:(k,v)=>data[k]=v,getItem:k=>data[k]}
  const session=new Session(disk)
  session.apply(empty())
  let r={...road('main',-35,-8,18,-8),id:session.next}
  session.change([r]);session.change(infill(r,[r],session.next))
  assert(session.list.length>8)
  assert.deepEqual(new Session(disk).plan,session.plan)
  session.travel(false)
  assert.deepEqual(session.list,[r])
  session.travel(true);assert(session.list.length>8);session.travel(false)
  session.change([item('tree',-4,4,{id:2})]);assert(!session.travel(true))
  for(let objects of [[r,r],[{...r,bend:1e99}],[{...r,kind:'fake'}],[{...r,id:NaN}],[{...r,x:NaN}]])assert.throws(()=>parsePlan({version:1,objects}))
  assert(new Session({getItem:()=>'{'}).problem)
})
test('所有模型和极端层高的顶点、索引、法线都有限',()=>{
  const mat=new T.MeshBasicMaterial()
  function verify(geometry){
    const {position,normal}=geometry.attributes
    assert(position.count>0&&position.count===normal.count)
    assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
    assert(geometry.index.array.every(i=>i<position.count))
    geometry.dispose()
  }
  for(let k of Object.keys(catalog)){
    let o=item(k,0,0,{id:18})
    if(isRoad(o)){
      let q={...road(k,0,-10,0,35,8),id:2}
      createStreets([q],mat)[0].traverse(m=>{if(m.isMesh)verify(m.geometry)})
    }else if(isBlock(o)){
      for(const floors of [1,2,11,45]){
        let g=new Geo();building(g,{...o,floors,step:65,bays:150,roof:floors===45?'gable':'garden'})
        verify(g.geometry())
      }
    }else{
      let g=new Geo(),root=new T.Group()
      prop(g,o,root,mat);verify(g.geometry())
      root.traverse(m=>{if(m.isMesh)verify(m.geometry)})
    }
  }
  mat.dispose()
})

test('植被只隐藏在新地块下面，撤销后原位还原',async()=>{
  const {grove}=await import('../src/world.js')
  const material=new T.MeshBasicMaterial()
  const mesh=grove(material)
  const get=list=>{
    mesh.userData.refresh(list)
    return Uint32Array.from(mesh.children.flatMap(({geometry:g})=>Array.from(g.index.array.subarray(0,g.drawRange.count))))
  }
  const a=get([])
  const b=get(harbor().objects)
  assert(b.length<a.length)
  const c=get([])
  assert.deepEqual(c,a)
  for(const m of mesh.children)m.geometry.dispose()
  material.dispose()
})

test('三片大街区的沿街建筑占地与城市存档往返',()=>{
  const objects=[]
  const add=o=>{o.id=objects.length+1;objects.push(o)}
  for(let z of [-56,-36,-16,4,36,56,76])add(road('street',-76,z,34,z))
  for(let x of [-72,-52,-32,-12,8,28])add(road('main',x,-60,x,82))
  for(let r of objects.filter(isRoad))objects.push(...infill(r,objects,objects.length+1))
  assert(objects.filter(isBlock).length>=180)
  let town={version:1,name:'大地图布局测试',objects}
  assert.deepEqual(parsePlan(JSON.parse(JSON.stringify(town))),town)
  for(let o of objects)assert.equal(conflict(o,objects),'',o.kind+' '+o.id)
})
