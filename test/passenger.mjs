import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const args=process.argv.slice(2)
const tag=args[0]||'seat'
const phone=args.includes('--phone')
await mkdir('.test',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const size=phone?{width:390,height:844}:{width:1144,height:715}
  const page=await browser.newPage({viewport:size,isMobile:phone,hasTouch:phone,deviceScaleFactor:1,reducedMotion:'reduce'})
  page.setDefaultTimeout(180000)
  const errors=[]
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,500))}})
  const click=key=>phone?page.tap(key):page.click(key)
  await page.goto(new URL('../街景观察.html#cab-in',import.meta.url).href)
  await page.locator('#boot').waitFor({state:'hidden'})
  const snap=async (key,u)=>{
    if(u!==undefined)await page.locator('#seek').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},u)
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('header,footer')).every(el=>el.scrollWidth<=el.clientWidth)),true)
    await page.screenshot({path:'.test/'+tag+'-'+key+'.jpg',quality:97})
    if(args.includes('--clean')){
      await page.screenshot({path:'.test/'+tag+'-'+key+'-clean.jpg',style:'header,footer{visibility:hidden!important}',quality:97})
    }
    console.log(key,await page.textContent('#elapsed'),await page.textContent('#passenger'))
    assert.deepEqual(errors,[])
  }
  assert.equal(await page.getAttribute('#passenger','aria-pressed'),'true')
  await snap('bridge',.421)
  if(!args.includes('--quick')){
    await snap('mid',.612)
    await snap('end',.928)
    await page.mouse.move(size.width*.15,size.height*.42)
    await page.mouse.down()
    await page.mouse.move(size.width*.15+Math.min(size.width,size.height)*.316,size.height*.4)
    await page.mouse.up()
    await snap('driver')
  }
  await click('[data-scene="lights"]');await snap('follow',.114)
  assert.match(page.url(),/#lights-in$/)
  if(!args.includes('--quick'))await snap('start',.536)
  const t=await page.inputValue('#seek')
  await click('#passenger');assert.equal(await page.inputValue('#seek'),t)
  assert.match(page.url(),/#lights$/)
  await snap('outside')
  await click('[data-scene="left"]')
  await click('#passenger');await snap('left',.484)
  await click('[data-scene="nightbus"]')
  assert(await page.isHidden('#passenger'))
  assert.deepEqual(errors,[])
  console.log('ok')
}finally{await browser.close()}
