import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {maps,activeMap,landmarkView} from '../src/city.js'
import {isRoad,isBlock,conflict,bridgeSpans,path} from '../src/plan.js'
import {Session} from '../src/session.js'

test('首屏城市与可导入地图一致，岸线和地块无冲突',()=>{
  const plan=maps.city.load(),lots=plan.objects,roads=lots.filter(isRoad)
  assert.deepEqual(plan,JSON.parse(readFileSync(new URL('../maps/city.json',import.meta.url))))
  assert.equal(lots.filter(isBlock).length,464)
  assert.equal(roads.length,37)
  assert.equal(roads.flatMap(o=>bridgeSpans(path(o,.55))).length,8)
  const placed=[]
  for(const o of lots){
    assert.equal(conflict(o,placed),'','地块 '+o.id)
    placed.push(o)
  }
})
test('切换新旧地图不覆盖上版两份进度，改名后仍能回到红桥',()=>{
  const data=new Map(),store={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)}
  const open=name=>new Session(store,maps[name].load,maps[name].plan)
  const legacy=['classic','district']
  for(const key of legacy)open(key).apply({version:1,name:'留存 '+key,objects:[]})
  const backup=[...data]
  assert.equal(activeMap(null),'city')
  assert.equal(activeMap(null,'night'),'city')
  assert.equal(activeMap(null,'yunjin'),'district')
  assert.equal(activeMap('classic','night'),'classic')
  assert.equal(activeMap('constructor'),'city')
  const city=open('city')
  city.apply({...city.plan,name:'新存档'})
  assert(landmarkView(city,true)&&landmarkView(city,false))
  city.change([{...city.object(7),floors:25}])
  assert.equal(open('city').object(7).floors,25)
  assert.equal(maps.city.load().objects[6].floors,24)
  assert.deepEqual([...data].slice(0,2),backup)
  for(const key of legacy)assert.equal(open(key).plan.name,'留存 '+key)
  assert.equal(new Set(Object.values(maps).map(m=>m.view)).size,3)
})
