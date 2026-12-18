import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {districts,summary,firstRoad} from './layout.mjs'
import {conflict} from '../src/plan.js'
await mkdir('.test',{recursive:true})
await mkdir('maps',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1220,height:732}})
  const errors=[]
  p.setDefaultTimeout(90000)
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await p.goto(new URL('../index.html?check',import.meta.url).href)
  await p.waitForFunction(()=>window.city)
  const shoot=name=>p.screenshot({path:'.test/build-'+name+'.jpg',quality:93})
  await p.click('#plans');await p.click('#empty');await p.click('#modal .primary')
  await p.waitForFunction(()=>!city.db.list.length)
  await p.click('#plans');await p.click('#rename')
  await p.fill('#cityInput','云津市');await p.click('#modal .primary')
  await p.click('#blueprint')
  await p.evaluate(()=>{
    const {w}=city;w.target.set(10,0,-24);w.radius=732/(12*Math.tan(35*Math.PI/360));w.camera();w.draw(0)
  })
  console.log('empty',await p.evaluate(()=>city.db.plan))
  await p.click('[data-tool=road]')
  await p.click('[data-kind=main]')
  await shoot('empty')
  await p.mouse.move(118,366);await p.mouse.down()
  await p.mouse.move(1102,366,{steps:3});await p.mouse.up()
  let first=await p.evaluate(()=>city.object())
  assert.deepEqual({...first,bridge:'cable'},firstRoad)
  await p.click('[data-prop=bridge][data-value=cable]')
  first=await p.evaluate(()=>city.object())
  const {plan,steps}=districts(first)
  console.log('first',first)
  await shoot('avenue')
  await p.keyboard.press('Escape')
  await p.click('#blueprint')
  await p.evaluate(()=>{const {w}=city;w.yaw=-.28;w.pitch=.982;w.radius=201;w.target.set(5,1,4);w.camera();w.updateSun()})
  for(const [label,items] of Object.entries(steps)){
    const n=await p.evaluate(batch=>{
      const {db,w}=city
      if(!db.change(batch))throw Error(db.problem||'batch rejected')
      w.sync(db.list)
      city.select(null)
      return db.list.length
    },items)
    console.log(label,n)
    if(['roads','centre','north','finish'].includes(label)){
      await p.evaluate(()=>city.w.draw(4,true));await shoot(label)
    }
  }
  for(const o of plan.objects)assert.equal(conflict(o,plan.objects),'')
  await p.click('#plans')
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
  assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),plan)
  assert.deepEqual(errors,[])
  await download.saveAs('maps/云津市.json')
  console.log(summary(plan))
}finally{await browser.close()}
