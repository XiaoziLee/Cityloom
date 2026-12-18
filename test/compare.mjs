import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const city=process.argv.includes('city')
const cab=process.argv.includes('cab')
const night=process.argv.includes('night')
const traffic=process.argv.includes('traffic')
const patrol=cab||night||traffic||process.argv.includes('patrol')
const count=city||patrol?6:5
const doc=patrol?'../docs/patrol/index.html'+(cab?'':traffic?'#pass':night?'#path':'#rush'):city?'../docs/yunjin/index.html':'../docs/compare.html'
await mkdir('.test',{recursive:true})
const browser=await chromium.launch()
try{
  const errors=[]
  for(const mobile of [false,true]){
    const viewport=mobile?{width:390,height:844}:{width:1250,height:868}
    const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('requestfailed',r=>errors.push(r.url()))
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    await p.goto(new URL(doc,import.meta.url).href)
    assert.equal(await p.locator('nav button').count(),count)
    const box=await p.locator('figure').boundingBox()
    const x=t=>Math.round(box.x+box.width*t),y=Math.round(box.y+box.height*.38)
    for(let i=0;i<count;i++){
      const b=p.locator('nav button').nth(i)
      if(mobile)await b.tap()
      else await b.click()
      assert.equal(await b.getAttribute('aria-pressed'),'true')
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
      const shape=traffic?[1080,648]:patrol?[1008,630]:city?[1116,680]:[1230,790]
      assert(await p.evaluate(([w,h])=>Array.from(document.images).every(m=>m.naturalWidth===w&&m.naturalHeight===h),shape))
      if(patrol)assert.equal(await p.locator('#map').getAttribute('href'),(night?i>=4:!cab&&!traffic&&[1,2,4].includes(i))?'../../index.html':'../../云津市.html')
      if(cab){
        const shot=['cab','cab','nightbus','night','night','lights'][i]
        assert.equal(await p.getAttribute('header a','href'),'../../街景观察.html#'+shot)
      }
      const fraction=.18+.16*i
      if(mobile)await p.touchscreen.tap(x(fraction),y)
      else{
        await p.mouse.move(x(.3),y);await p.mouse.down();await p.mouse.move(x(fraction),y,{steps:3});await p.mouse.up()
      }
      assert(Math.abs((await p.locator('input').inputValue())/100-fraction)<.01)
      if(i===1)await p.screenshot({path:'.test/'+(cab?'cab-':night?'night-':patrol?'patrol-':city?'city-':'')+'compare-'+(mobile?'mobile':'desktop')+'.jpg',quality:93})
    }
    if(!mobile){
      await p.keyboard.press('Home')
      assert.equal(await p.locator('input').inputValue(),'0')
      await p.keyboard.press('End')
      assert.equal(await p.locator('input').inputValue(),'100')
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.equal(await p.locator(patrol?'header a':'a').getAttribute('href'),cab?'../../街景观察.html#lights':night?'../../街景观察.html#night':traffic?'../../街景观察.html#lights':patrol?'../../街景观察.html#rush':city?'../../云津市.html':'../index.html')
    if(patrol){
      const switcher=p.locator('.switch button').nth(traffic?3:cab?1:2)
      if(mobile)await switcher.tap()
      else await switcher.click()
      await p.waitForFunction(version=>document.querySelector('mark').textContent===version,traffic?'v0.5':cab?'v0.7':'v0.6')
      await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
      assert.equal(await p.locator('mark').first().textContent(),traffic?'v0.5':cab?'v0.7':'v0.6')
      assert.equal(await p.locator('nav button').count(),6)
    }
    if(city){
      await p.locator('#build').click()
      assert.equal(await p.locator('nav button').count(),7)
      for(let i=0;i<7;i++){
        const el=p.locator('nav button').nth(i)
        if(mobile)await el.tap()
        else await el.click()
        assert.equal(await p.locator('input').isVisible(),false)
        const size=await p.locator('#after').evaluate(async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight]})
        assert.deepEqual(size,i===6?[1116,680]:[1220,732])
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.click('#compare')
      assert(await p.locator('input').isVisible())
    }
    await p.close()
  }
  assert.deepEqual(errors,[])
  console.log(count+' 组同机位截图、触摸及鼠标对比、键盘和离线加载通过')
}finally{await browser.close()}
