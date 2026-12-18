import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.test',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const sizes=process.argv.includes('desktop')?[false]:process.argv.includes('phone')?[true]:[false,true]
  for(const phone of sizes){
    const viewport=phone?{width:390,height:844}:{width:1072,height:690}
    const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,500))}})
    await page.goto(new URL('../街景观察.html#rush',import.meta.url).href,{timeout:120000})
    await page.locator('#boot').waitFor({state:'hidden'})
    const click=key=>phone?page.tap(key):page.click(key)
    const time=()=>page.inputValue('#seek')
    assert.equal(await page.locator('#play').textContent(),'播放')
    assert.equal(await page.locator('header a').getAttribute('href'),'云津市.html')
    assert.equal(await page.locator('nav button').count(),14)
    assert.equal(await page.getAttribute('[data-scene="rush"]','aria-pressed'),'true')
    const [r,g,b,a=1]=await page.locator('#mood').evaluate(el=>
      getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number))
    assert(Math.max(r,g,b)<100&&a>.8)
    // Verify the actual composited frame, including when seeking on a
    // paused software-rendered canvas. The DOM may update a frame earlier.
    const capture=async name=>{
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      const data=await page.screenshot({path:'.test/'+name+'.jpg',quality:94})
      const rendered=await page.evaluate(async bytes=>{
        const img=await createImageBitmap(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:'image/jpeg'}))
        const canvas=new OffscreenCanvas(32,24),ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0,32,24);img.close()
        return ctx.getImageData(0,4,32,13).data.filter((v,i)=>i%4!==3&&v>18).length
      },data.toString('base64'))
      assert(rendered>120,name+' 场景未显示')
    }
    for(const [key,u] of [['cab',.397],['nightbus',.461],['night',.467],['arch',.466],['cross',.343],['lights',.132],['right',.56],['left',.49],['rush',.48],['bus',.5],['fork',.51],['walk',.39],['leaves',.58],['books',.63]]){
      if(process.argv.includes('cab')&&!['cab','nightbus'].includes(key))continue
      if(process.argv.includes('night')&&!['night','arch','lights','books'].includes(key))continue
      const selector='[data-scene="'+key+'"]'
      await click(selector)
      assert.equal(await page.getAttribute(selector,'aria-pressed'),'true')
      await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},u)
      await page.waitForFunction(()=>parseFloat(document.querySelector('output').value)>.5)
      assert.equal(await page.evaluate(()=>document.querySelector('footer').scrollWidth<=document.querySelector('footer').clientWidth),true)
      await capture('study-'+(phone?'mobile-':'')+key)
      if(key==='night'||key==='arch'||key==='cab'||key==='nightbus'){
        for(const u of (key==='cab'?[.08,.52,.62,.71,.91]:[.08,.91])){
          await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},u)
          await capture('study-'+(phone?'mobile-':'')+key+'-'+u)
        }
      }
      if(key==='lights'||key==='cross'){
        const late=key==='lights'?.298:.75
        await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},late)
        await capture('study-'+(phone?'mobile-':'')+key+'-late')
      }
      if(!phone&&['left','bus','fork'].includes(key))for(const fraction of [.12,.84]){
        await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},fraction)
        await capture('study-'+key+'-'+fraction)
      }
      if(phone&&['bus','fork'].includes(key)){
        const u=key==='bus'?.034:.94
        await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},u)
        await capture('study-mobile-'+key+'-edge')
      }
      console.log(phone?'手机':'桌面',key,await time())
    }
    await click('#mood')
    assert.equal(await page.textContent('#mood'),process.argv.includes('cab')?'晴昼':'夜景')
    await click('#speed')
    assert.equal(await page.textContent('#speed'),process.argv.includes('cab')?'0.25×':'0.5×')
    await click('#reset')
    await page.waitForFunction(()=>document.querySelector('#seek').valueAsNumber===0)
    await click('#play')
    await page.waitForFunction(()=>document.querySelector('#seek').valueAsNumber>.01)
    await click('#play')
    const before=await time()
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    assert.equal(await time(),before)
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('cityloom.')).length),0)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
