import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.test',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const errors=[]
async function test(mobile){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:854},isMobile:mobile,hasTouch:mobile})
  page.setDefaultTimeout(65000)
  const click=sel=>mobile?page.tap(sel):page.click(sel)
  const shoot=async name=>{await page.evaluate(()=>Promise.allSettled(document.getAnimations().map(a=>a.finished)));return page.screenshot({path:'.test/'+(mobile?'m-':'')+name+'.jpg',quality:95})}
  const where=(x,z,y=0)=>page.evaluate(([x,z,y])=>city.w.screen({x,z},y),[x,z,y])
  const hit=async(x,z)=>{
    const p=await where(x,z)
    if(mobile)await page.touchscreen.tap(p.x,p.y)
    else await page.mouse.click(p.x,p.y)
  }
  const read=()=>page.evaluate(()=>city.object())
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('外部请求 '+r.url().slice(0,90))})
  await page.goto(new URL('../index.html?check',import.meta.url).href)
  await page.waitForFunction(()=>window.city)
  await click('[data-tool=build]')
  await shoot('palette')
  assert(await page.locator('.choice .model').first().evaluate(s=>getComputedStyle(s).backgroundImage.startsWith('url("data:image/png')))
  await click('[data-tool=select]')
  if(mobile)await click('#blueprint')
  else await page.keyboard.press('b')
  assert(await page.evaluate(()=>city.w.cam.isOrthographicCamera))
  await shoot('overhead')
  const ground=await where(4.6,-27),roof=await where(4.6,-27,24)
  assert(Math.hypot(ground.x-roof.x,ground.y-roof.y)<.01)
  // Test object access through the same screen pixels for every elevation.
  const focus=mobile?[7.25,3.5]:[3.5,-11.5]
  await hit(...focus)
  assert.equal((await read())?.kind,mobile?'home':'glass')
  await shoot('overhead-lot')
  await click('[data-prop=kind][data-value=round]')
  await page.locator('input[data-key=step]').focus()
  await page.keyboard.press('End')
  assert.equal((await read())?.step,65)
  await click('#blueprint')
  assert(await page.evaluate(()=>city.w.cam.isPerspectiveCamera))
  await shoot('twist')
  await click('[data-cmd=close]')
  if(!mobile){
    await click('#blueprint')
    await hit(13,21)
    assert.equal((await read())?.kind,'main')
    await click('[data-prop=bridge][data-value=cable]')
    assert.equal((await read()).bridge,'cable')
    await click('[data-prop=bridge][data-value=simple]')
    assert.equal((await read()).bridge,'simple')
    await click('#undo')
    assert.equal(await page.evaluate(()=>city.db.list.find(o=>o.kind==='main'&&o.x===13)?.bridge),'cable')
    await click('#blueprint')
    await page.evaluate(()=>{
      const {w}=city
      w.target.set(13,3.8,22);w.radius=34;w.pitch=.27;w.yaw=-.98
      w.camera();w.lighting(1);w.draw(6,true);document.body.classList.add('clean')
    })
    await shoot('cable')
  }else{
    await click('#plans');await click('#empty');await click('#modal .primary')
    await page.waitForFunction(()=>!city.db.list.length)
    await click('#blueprint');await click('[data-tool=road]');await click('[data-kind=street]')
    const session=await page.context().newCDPSession(page)
    const touch=(type,pts)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:pts})
    await touch('touchStart',[{x:83,y:301,id:1}])
    await touch('touchMove',[{x:317,y:411,id:1}])
    await touch('touchEnd',[])
    assert.equal((await read())?.kind,'street')
    await click('[data-tool=build]')
    const r=await page.evaluate(()=>city.db.list[0])
    const a=Math.atan2(r.v-r.z,r.u-r.x)
    await hit((r.x+r.u)/2-Math.sin(a)*4.8,(r.z+r.v)/2+Math.cos(a)*4.8)
    const home=await read()
    assert.equal(home?.kind,'home')
    assert(Math.abs(Math.sin(home.yaw+a))<1e-5,'tap should align a building to the street')
    await shoot('snap')
  }
  await page.close()
  console.log(mobile?'手机俯视规划、触摸铺路、路边吸附通过':'俯视拾取、透视恢复、连续换桥和撤销通过')
}
try{await test(false);await test(true);assert.deepEqual(errors,[])}finally{await browser.close()}
