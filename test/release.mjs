import {launchBrowser} from './browser.mjs'
import {readFile,mkdir} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {maps} from '../src/city.js'

const release=JSON.parse(await readFile('package.json','utf8')).version
const root=new URL('../',import.meta.url)
const makeArt=process.argv.includes('--art')
await mkdir('.test',{recursive:true})
const browser=await launchBrowser()
const errors=[]
try{
  for(const mobile of [false,true]){
    const p=await browser.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1580,height:900}})
    p.setDefaultTimeout(105000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    const tag=mobile?'phone':'desktop'
    const tap=sel=>mobile?p.tap(sel):p.click(sel)
    const open=async file=>{
      await p.goto(new URL(file+'?check',root).href)
      await p.waitForFunction(()=>!!window.city)
      assert.equal(await p.locator('meta[name=version]').getAttribute('content'),release)
      assert.deepEqual(await p.evaluate(()=>city.db.plan),maps.city.load())
      assert.equal(await p.evaluate(()=>city.w.renderer.getContext().getError()),0)
      const phase=file==='city.html'?'night':'day'
      assert.equal(await p.evaluate(()=>city.w.mood),phase==='day'?0:2)
      await p.screenshot({path:'.test/'+tag+'-'+phase+'.jpg',quality:94})
      if(makeArt&&!mobile){
        await p.evaluate(()=>{document.body.classList.add('clean');city.draw(6)})
        await p.screenshot({path:'docs/brand/metropolis-'+phase+'.jpg',quality:93})
        await p.evaluate(()=>document.body.classList.remove('clean'))
      }
    }
    await open('city.html')
    await open('index.html')
    const old={version:1,name:'原始进度',objects:[]}
    await p.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[maps.classic.plan,old])
    await p.reload()
    await p.waitForFunction(()=>!!window.city)
    assert.deepEqual(await p.evaluate(()=>city.db.plan),maps.city.load())
    await p.evaluate(()=>city.select(7))
    await p.locator('[data-key=floors]').press('ArrowRight')
    await p.waitForFunction(()=>city.db.object(7).floors===25)
    await tap('#plans')
    await p.selectOption('#workspace','classic')
    await p.waitForFunction(()=>window.city?.db.plan.name==='原始进度')
    assert.deepEqual(await p.evaluate(()=>city.db.plan),old)
    await tap('#plans')
    await p.selectOption('#workspace','city')
    await p.waitForFunction(()=>window.city?.db.object(7)?.floors===25)
    await tap('#plans');await tap('#empty');await tap('#modal .primary')
    await p.waitForFunction(()=>city.db.list.length===0)
    await tap('#plans');await tap('#metropolis')
    await p.waitForFunction(()=>city.db.list.length===615)
    assert.deepEqual(await p.evaluate(()=>city.db.plan),maps.city.load())
    assert.deepEqual(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),maps.classic.plan),old)
    assert.deepEqual(errors,[])
    console.log(tag,'日夜入口、恢复旧存档、编辑持久化和完整城市重载通过')
    await p.close()
  }
}finally{await browser.close()}
