import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('docs',{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1560,height:980}})
  page.setDefaultTimeout(65000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message); console.error(e)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())})
  await page.goto(new URL('../index.html',import.meta.url).href)
  await page.locator('#intro').waitFor({state:'hidden'})
  await page.screenshot({path:'docs/harbor.jpg',quality:96})
  console.log('普通离线入口首屏',await page.locator('#stat').innerText())
  await page.locator('#time').click()
  await page.locator('#time').click()
  assert.equal(await page.locator('#day').textContent(),'夜景')
  await page.locator('#tour').click()
  await page.locator('#exitwrap.idle').waitFor()
  await page.screenshot({path:'docs/night.jpg',quality:95})
  await page.keyboard.press('Escape')
  await page.reload()
  await page.locator('#intro').waitFor({state:'hidden'})
  assert.equal(await page.locator('#day').textContent(),'夜景')
  assert.deepEqual(errors,[])
  console.log('漫游、隐藏界面、自动恢复光照和无外部请求通过')
}finally{await browser.close()}
