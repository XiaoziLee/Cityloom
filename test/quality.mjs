import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

await mkdir('.test',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
  page.setDefaultTimeout(150000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,420))}})
  await page.addInitScript(()=>window.addEventListener('error',()=>{window.failedInit=true}))
  await page.goto(new URL('../index.html?check',import.meta.url).href)
  const ready=()=>page.waitForFunction(()=>!!window.city||window.failedInit)
  await ready()
  assert.deepEqual(errors,[])
  const info=()=>page.evaluate(()=>{
    const {w,db}=city,c=w.renderer.domElement
    return {mode:w.quality,ratio:w.renderer.getPixelRatio(),pixel:[c.width,c.height],rect:[c.clientWidth,c.clientHeight],
      active:document.querySelector('[data-quality][aria-pressed=true]').dataset.quality,
      saved:localStorage.getItem('cityloom.quality.v1'),error:w.renderer.getContext().getError(),
      state:[JSON.stringify(db.plan),db.past.length,db.future.length,w.cam.matrixWorld.toArray(),w.cam.projectionMatrix.toArray()]}
  })
  const initial=await info()
  assert.equal(initial.mode,'auto')
  await page.locator('#plans').tap()
  await page.screenshot({path:'.test/quality-menu.png',scale:'css'})
  for(const [mode,ratio] of [['speed',1],['fine',2],['auto',1.65],['speed',1]]){
    await page.locator('[data-quality='+mode+']').tap()
    const o=await info()
    assert.equal(o.mode,mode);assert.equal(o.saved,mode);assert.equal(o.active,mode)
    assert.equal(o.ratio,ratio)
    assert.deepEqual(o.rect,[390,844])
    assert.deepEqual(o.pixel,o.rect.map(n=>Math.floor(n*ratio)))
    assert.deepEqual(o.state,initial.state)
    assert.equal(o.error,0)
    console.log(mode,o.pixel)
  }
  await page.reload()
  await ready()
  assert.equal((await info()).mode,'speed')
  await page.setViewportSize({width:844,height:390})
  await page.locator('#plans').tap()
  await page.locator('[data-quality=auto]').tap()
  await page.locator('#fileMenu').evaluate(menu=>Promise.all(menu.getAnimations({subtree:true}).map(a=>a.finished)))
  await page.screenshot({path:'.test/quality-landscape.png',scale:'css'})
  assert.deepEqual((await info()).rect,[844,390])
  const menu=await page.locator('#fileMenu').evaluate(m=>[m.clientHeight,m.scrollHeight])
  assert.equal(menu[0],menu[1])
  await page.locator('#plans').tap()

  // Give WebGL time to publish the previous query between renders. Neither
  // a same-task readPixels nor a busy wait is a valid visibility test.
  const view=async lookDown=>{
    await page.evaluate(lookDown=>{
      const {w}=city
      w.cam.position.set(0,4,0)
      if(lookDown){
        // Point at the interior of the island, away from the bay.
        w.cam.position.set(0,3,-12);w.cam.lookAt(0,0,-12.1)
      }else{
        // River channel between the two quays, west of the red bridge.
        w.cam.position.set(1,5,24);w.cam.lookAt(4,-1.17,20)
      }
      w.cam.updateMatrixWorld()
      w.dirty=true
      w.draw(0)
    },lookDown)
    await page.waitForFunction(wanted=>{
      const {w}=city
      w.draw(0)
      return !!w.sea.material.uniforms.reflecting.value===wanted
    },!lookDown,{polling:200,timeout:55000})
    return page.evaluate(()=>{
      const {w}=city
      let reflected=0
      const reflect=w.reflect
      w.reflect=(...args)=>{reflected++;reflect(...args)}
      w.frame+=40
      w.draw(0)
      w.reflect=reflect
      const {mirror,reflecting}=w.sea.material.uniforms
      return [reflecting.value,reflected,mirror.value.image.width,mirror.value.image.height,w.renderer.getContext().getError()]
    })
  }
  const street=await view(true),sea=await view(false)
  console.log('inland',street,'coast',sea)
  assert.deepEqual(street.slice(0,2),[0,0])
  assert.deepEqual(sea,[1,1,384,256,0])
  assert.equal(street[4],0)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
