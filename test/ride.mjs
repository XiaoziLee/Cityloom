import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.test',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1270,height:750}})
  const errors=[]
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
  await p.goto(new URL('../index.html?check',import.meta.url).href)
  await p.waitForFunction(()=>window.city)
  const redBridge=await p.evaluate(()=>city.w.screen({x:13,z:22},.75))
  await p.mouse.click(redBridge.x,redBridge.y)
  assert.equal(await p.evaluate(()=>city.object()?.kind),'main')
  const camera=()=>p.evaluate(()=>{const {w}=city;return [w.pitch,w.yaw,w.radius,...w.cam.position.toArray(),w.cam.fov]})
  const saved=await camera()
  await p.click('button[data-cmd=ride]')
  await p.waitForFunction(()=>document.getElementById('exitwrap').classList.contains('idle'))
  for(const [u,name,mood] of [[.14,'approach',0],[.25,'under',0],[.39,'entrance',1],[.53,'street',2],[.95,'above',0],[.235,'arch-night',2]]){
    if(name==='arch-night')await p.setViewportSize({width:446,height:822})
    const coords=await p.evaluate(({u,mood})=>{city.w.lighting(mood);city.rideAt(u);return city.w.cam.position.toArray()},{u,mood})
    console.log(name,coords)
    await p.screenshot({path:'.test/ride-'+name+'.jpg',quality:95})
  }
  await p.keyboard.press('Escape')
  assert.deepEqual(await camera(),saved)
  assert(await p.locator('#inspector').isVisible())
  assert.deepEqual(errors,[])
  console.log('道路穿行和退出后相机恢复通过')
}finally{await browser.close()}
