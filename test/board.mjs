import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

await mkdir('.test',{recursive:true})
const args=process.argv.slice(2),phone=args.includes('--phone'),live=args.includes('--live')
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const size=phone?{width:390,height:844}:{width:810,height:500}
  const p=await browser.newPage({viewport:size,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1})
  p.setDefaultTimeout(180000)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,400));errors.push(m.text().slice(0,250))}})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  const click=key=>phone?p.tap(key):p.click(key)
  const snap=async tag=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    await p.screenshot({path:'.test/board-'+(args.includes('--port')?'port-':'')+(live?'live-':phone?'phone-':'')+tag+'.jpg',quality:95})
    assert.deepEqual(errors,[])
    console.log(tag)
  }
  const camera=()=>p.evaluate(()=>{
    const {w}=city
    return [w.cam.near,w.cam.fov,...w.cam.position.toArray(),w.radius,w.pitch,w.yaw,...w.target.toArray(),w.flat]
  })
  const current=()=>p.evaluate(()=>city.w.trafficView.cabs.riding.value)
  const file=args.includes('--port')?'index.html':'云津市.html'
  await p.goto(new URL('../'+file+(live?'':'?check'),import.meta.url).href)
  await p.locator('#intro').waitFor({state:'hidden'})
  if(live){
    assert.equal(await p.evaluate(()=>typeof window.city),'undefined')
    await p.mouse.click(555,331)
    await click('[data-cmd=passenger]')
    await p.locator('#carPanel').waitFor()
    await click('#carPlay')
    assert.equal(await p.textContent('#carPlay'),'继续')
    await snap('paused')
    await click('#carPlay')
    await p.waitForTimeout(600)
    await click('#carPlay')
    await snap('moved')
    await click('#exit')
    assert(await p.locator('#inspector').isVisible())
    assert.deepEqual(errors,[])
  }else{
    await p.evaluate(()=>{
      const road=city.db.list.find(o=>o.kind==='main')
      city.select(road.id)
      city.w.lighting(2)
    })
    const store=()=>p.evaluate(()=>JSON.stringify(city.db.list))
    const before=await store()
    const saved=await camera()
    await snap('street')
    assert(await p.locator('#inspector').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight))
    await click('[data-cmd=passenger]')
    await p.locator('#carPanel').waitFor()
    const first=await current()
    assert(first>0)
    const stats=()=>p.evaluate(()=>{
      const {w}=city,r=w.renderer,cabs=w.trafficView.cabs,id=cabs.riding.value
      const visible=cabs.root.children.filter(m=>m.visible&&Array.from({length:m.count},(_,i)=>m.geometry.attributes.controls.getW(i)).includes(id))
      const gl=r.getContext()
      return {passes:visible.length,cabs:cabs.count,error:gl.getError(),active:!gl.isContextLost(),textures:r.info.memory.textures,geometry:r.info.memory.geometries}
    })
    const shot=await camera()
    await snap('forward')
    const s=await stats()
    assert.equal(s.passes,2);assert(s.cabs<=(phone?5:12));assert.equal(s.error,0);assert(s.active)
    console.log(s)
    await click('#carPlay')
    assert.equal(await p.textContent('#carPlay'),'继续')
    if(phone){
      const session=await p.context().newCDPSession(p)
      const touch=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:384,id:1}]:[]})
      await touch('touchStart',80);await touch('touchMove',215);await touch('touchEnd')
    }else{
      await p.mouse.move(100,240);await p.mouse.down();await p.mouse.move(295,238);await p.mouse.up()
    }
    const view=()=>p.evaluate(()=>city.w.cam.quaternion.toArray())
    const dragged=await view()
    await snap('look')
    await click('#carReset')
    await p.waitForFunction(q=>JSON.stringify(city.w.cam.quaternion.toArray())!==JSON.stringify(q),dragged)
    assert.deepEqual(await camera(),shot)
    await click('#carNext')
    await p.waitForFunction(id=>city.w.trafficView.cabs.riding.value!==id,first)
    assert(await current()>0)
    await click('#carLight')
    assert.equal(await p.textContent('#carLight'),'晴昼')
    await snap('next')
    assert(await p.locator('#carPanel').evaluate(el=>el.scrollWidth<=el.clientWidth))
    if(phone){
      await p.setViewportSize({width:844,height:390})
      await snap('landscape')
      assert.equal((await stats()).passes,2)
      await p.setViewportSize(size)
    }
    await click('#exit')
    assert.equal(await current(),-1)
    assert.deepEqual(await camera(),saved)
    assert.equal(await store(),before)
    assert(await p.locator('#inspector').isVisible())
    // Re-enter from the plan view and check that both projections restore.
    await click('#blueprint')
    await p.evaluate(()=>{city.w.yaw=.27;city.w.camera()})
    const plan=await camera()
    assert.equal(plan.at(-1),true)
    await click('[data-cmd=passenger]')
    await p.waitForFunction(()=>city.w.trafficView.cabs.riding.value>0)
    await p.keyboard.press('Escape')
    assert.deepEqual(await camera(),plan)
    assert.equal(await current(),-1)
    assert.equal(await store(),before)
    assert.deepEqual(errors,[])
    console.log('camera and plan restored')
  }
}finally{await browser.close()}
