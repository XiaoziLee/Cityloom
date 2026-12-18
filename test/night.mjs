import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const walk=process.argv.includes('--walk')
const [tag='night',...names]=process.argv.slice(2).filter(arg=>arg!=='--walk')
// All views use the saved city's street coordinates, traffic and light cycle.
const views=[
  ['云津市', {
    sidewalk:[[-45.76,.78,-22.03],[-43.67,.36,-20.82],56.61,2,43],
    curb:[[-45.41,.539,-21.78],[-43.91,.382,-20.89],57.07,2,47],
    path:[[-45.55,.862,-22.75],[-44.01,.399,-21.19],57.32,2,44],
    passers:[[-45.55,.862,-22.75],[-44.01,.399,-21.19],57.96,2,44],
    arc:[[12.26,.757,6.95],[9.87,.38,7.64],14.92,2,52],
    arch:[[10.81,.545,5.55],[8.96,.38,7.92],15.1,2,53],
    oncoming:[[10.52,.61,6.18],[8.96,.44,8.42],14.97,2,53],
    turn:[[10.52,.61,6.18],[8.69,.49,8.72],14.38,2,51],
    train:[[-52.21,.694,-23.48],[-47.94,.381,-23.25],55.1,2,54],
    stop:[[-51.19,.607,-23.22],[-47.53,.45,-23.43],53.95,2,52],
    head:[[-39.96,.535,-24.84],[-45.2,.407,-24.78],51.2,2,48],
    taxi:[[-48.51,.554,-24.91],[-42.75,.487,-24.11],54.1,2,54],
    walk:[[-45.99,1.03,-20.76],[-43.91,.38,-21.23],57,2,55],
    line:[[-51.75,.73,-23.17],[-47.38,.395,-23.25],53.95,2,55],
    ride:[[8,.618,11.51],[7.7,.944,3.69],10.8,2,64],
    bus:[[6.63,.79,-53.46],[9.15,.481,-53.71],10.13,2,56],
    shop:[[4.23,.566,5.74],[-1,.96,4.44],4,2,72],
    cars:[[8,.633,-11.3],[8,1.24,-22.2],4,2,59],
    rushNight:[[-40.57,.655,-22.0],[-45,.72,-24],54.7,2,67],
    bank:[[5.92,.61,-36.43],[8.4,.75,-40.55],43.5,2,67],
    east:[[24.89,2.9,-35.3],[26.32,.14,-40.18],10.5,2,62],
    quay:[[23.42,.61,36.04],[27.28,.67,38.9],3.5,2,69],
    south:[[5.82,.62,41.66],[8.08,.66,37.0],10,2,70],
    north:[[12.91,3.6,-25.33],[7.77,.29,-23.79],40,2,63],
    market:[[-23.18,2.78,36.93],[-26.62,.23,38.26],50.5,2,65],
    island:[[88.83,2.78,-41.88],[92.18,.44,-43.46],10.25,2,67],
    diamond:[[38.92,4.9,55.72],[44.09,.24,52.12],15.25,2,72],
    corner:[[-46.5,.656,-4.49],[-43.59,.82,-8.55],35.75,2,65],
    hotel:[[-62.01,.58,-19.66],[-59.6,.76,-24.58],44.25,2,66],
    dock:[[10.13,.601,49.57],[7.64,.83,52.7],31.35,2,65],
    right:[[12.75,1.49,9.35],[9.95,.48,8.18],10.8,2,48]
  }],
  ['index',{
    bayNight:[[15.04,.62,-30.87],[12.8,.67,-35.6],21.85,2,65],
    joint:[[27.76,3.39,-13.72],[29,.27,-19],11.25,2,62],
    bend:[[-49.85,3.28,-13.76],[-51.27,.22,-19.15],6.75,2,67],
    round:[[-38.39,.658,34.48],[-35.01,.73,36.32],20.25,2,66],
    carriage:[[17.67,.66,-.88],[12.83,.806,-3.49],11.83,2,65]
  }]
]
for(const name of names)assert(views.some(([,group])=>Object.hasOwn(group,name)),'无此街景 '+name)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
await mkdir('.test',{recursive:true})
try{
 for(const [file,viewsByName] of views){
  const shots=Object.entries(viewsByName).filter(([name])=>!names.length||names.includes(name))
  if(!shots.length)continue
  const errors=[],page=await browser.newPage({viewport:{width:1008,height:630}})
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))})
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  const dir=tag==='before8'?'.test/previous-07/':''
  await page.goto(new URL('../'+dir+file+'.html?check',import.meta.url).href)
  await page.waitForFunction(()=>window.city)
  for(const [name,pose] of shots){
    await page.evaluate(([eye,aim,t,light,fov])=>{
      document.body.classList.add('clean')
      const {w}=city
      w.cam.position.fromArray(eye);w.target.fromArray(aim);w.radius=29
      w.cam.near=.045;w.cam.fov=fov;w.cam.updateProjectionMatrix()
      w.cam.lookAt(w.target);w.cam.updateMatrixWorld()
      w.sky.position.copy(w.cam.position)
      w.lighting(light)
      const sim=[...w.objects.values()].find(m=>m.userData.traffic).userData.traffic
      sim.tick(0)
      for(let s=18;s<t;s+=18)sim.tick(s)
      w.draw(t,true)
    },pose)
    assert.deepEqual(errors,[])
    await page.screenshot({path:'.test/'+tag+'-'+name+'.jpg',quality:95})
    console.log(file,name,await page.evaluate(()=>{const {calls,triangles}=city.w.renderer.info.render;return [calls,triangles]}))
  }
  if(walk&&file==='云津市'&&!dir){
    // Visit live walking mode, including the nighttime button and changing
    // sidewalks. The browser context is temporary and contains no user saves.
    await page.evaluate(()=>document.body.classList.remove('clean'))
    for(const [id,position,t] of [[1,23,52.2],[2,60,14.95],[3,26.5,57]]){
      await page.evaluate(id=>city.select(id),id)
      await page.locator('[data-cmd=walk]').click()
      const button=page.locator('#walkLight')
      for(let j=0;j<3&&await button.textContent()!=='夜景';j++)await button.click()
      assert.equal(await button.textContent(),'夜景')
      const seek=page.locator('#walkTrack')
      await seek.evaluate((el,[id,s])=>{
        el.value=(s-.25)/(city.w.objects.get(id).userData.route.len-.5)*10000
        el.dispatchEvent(new Event('input'))
      },[id,position])
      for(let side=0;side<2;side++){
        if(side)await page.locator('#swapWalk').click()
        // Finish the pending camera redraw before setting a fixed traffic time.
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
        const data=await page.evaluate(t=>{
          const {w}=city
          w.draw(t,true)
          return [w.cam.position.toArray(),w.nightField.count,w.renderer.getContext().getError()]
        },t)
        assert(data[1]>0&&data[0][1]<1.45&&data[2]===0)
        await page.screenshot({path:'.test/'+tag+'-walk-'+id+'-'+side+'.jpg',quality:94})
        console.log('路段',id,'侧',side,data[0].map(n=>+n.toFixed(2)))
      }
      await page.locator('#exit').click()
    }
    const state=await page.evaluate(t=>{
      const {w,db}=city
      w.cam.position.set(-45.33,.71,-22.13)
      w.cam.lookAt(-43.65,.41,-21)
      w.cam.updateMatrixWorld()
      w.draw(t,true)
      const first=w.nightField.count
      w.sync([]);w.draw(t,true)
      const empty=w.nightField.count
      w.sync(db.list);w.draw(t,true)
      const restored=w.nightField.count
      w.lighting(0);w.draw(t,true)
      return {first,empty,restored,day:w.nightField.count,gl:w.renderer.getContext().getError()}
    },57.17)
    assert(state.first>0&&state.first===state.restored&&state.empty===0&&state.day===0&&state.gl===0)
    assert.deepEqual(errors,[])
    console.log('近景灯光',state)
  }
  await page.close()
 }
}finally{await browser.close()}
