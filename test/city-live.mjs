// Exercise the ordinary standalone page with a running clock and no debug hooks.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.test',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:810,height:500}})
  const errors=[]
  p.setDefaultTimeout(90000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await p.goto(new URL('../云津市.html',import.meta.url).href)
  await p.locator('#intro').waitFor({state:'hidden'})
  assert.equal(await p.locator('#cityName').innerText(),'云津市')
  assert.match(await p.locator('#stat').textContent(),/128.*1649/)
  assert.equal(await p.evaluate(()=>typeof window.city),'undefined')
  await p.screenshot({path:'.test/real-open.jpg',quality:94})
  await p.mouse.click(555,331)
  await p.locator('[data-cmd=walk]').click()
  const first=Number(await p.locator('#walkTrack').inputValue())
  await p.locator('#walkPlay').click()
  await p.waitForFunction(u=>document.querySelector('#walkTrack').valueAsNumber>u+18,first)
  await p.locator('#walkPlay').click()
  const second=Number(await p.locator('#walkTrack').inputValue())
  assert(second>first)
  await p.screenshot({path:'.test/real-walk.jpg',quality:96})
  await p.locator('#walkLight').click()
  assert.equal(await p.locator('#walkLight').innerText(),'黄昏')
  assert.equal(Number(await p.locator('#walkTrack').inputValue()),second)
  await p.locator('#exit').click()
  await p.locator('#walkPanel').waitFor({state:'hidden'})
  assert.equal(await p.locator('#day').textContent(),'黄昏')
  assert.deepEqual(errors,[])
  console.log('云津市普通离线入口、红桥步行、暂停、黄昏及返回建造通过',first,second)
}finally{await browser.close()}
