// Look along both sides of the crossing and keep a common reference for
// the queue, the walk cycle and the street lighting.
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [tag='street',...names]=process.argv.slice(2)
const queue=[[-51.75,.73,-23.17],[-47.38,.395,-23.25]]
const zebra=[[-47.03,.68,-27.94],[-45.77,.343,-25.54]]
const cuts={
  crossing:[...zebra,50,0,51],
  line:[...queue,50,0,55],
  red:[...queue,53.95,2,55],
  green:[...queue,55.2,2,55],
  tail:[[-49.43,.525,-21.98],[-47.24,.39,-23.1],50,0,52],
  wait:[[-43.52,.58,-21.07],[-41.75,.424,-21.94],53.4,0,51],
  crowd:[[-44.64,.78,-20.02],[-42.54,.395,-21.04],55.6,0,55],
  pass:[[-45.99,1.47,-20.76],[-43.91,.31,-21.23],57,0,55],
  corner:[[10.48,1.05,7.87],[8.08,.346,6.88],11.02,0,51],
  turn:[[13.46,1.82,6.43],[10.59,.299,7.58],15.012,0,45],
  bus:[[6.63,.79,-53.46],[9.15,.481,-53.71],10.13,0,56],
  wheels:[[8.45,.476,-55.21],[9.23,.365,-54.39],10.27,0,64],
  dusk:[[22.52,.69,37.12],[25.07,.555,38.1],4.27,1,61],
  lowNight:[[-50.27,.47,-21.96],[-47.18,.42,-23.8],50,2,58]
}
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
await mkdir('.test',{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1080,height:648}})
 const errors=[]
 page.setDefaultTimeout(120000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1500))}})
 page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
 const dir=tag==='before7'?'.test/previous-06/':''
 await page.goto(new URL('../'+dir+'云津市.html?check',import.meta.url).href)
 await page.waitForFunction(()=>window.city)
 for(const name of names.length?names:Object.keys(cuts)){
   assert(cuts[name])
   const stats=await page.evaluate(([eye,aim,t,light,fov])=>{
     document.body.classList.add('clean')
     const {w}=city
     w.cam.position.fromArray(eye);w.target.fromArray(aim);w.radius=29
     w.cam.near=.04;w.cam.fov=fov;w.cam.updateProjectionMatrix()
     w.cam.lookAt(w.target);w.cam.updateMatrixWorld()
     w.sky.position.copy(w.cam.position)
     w.lighting(light);w.draw(t,true)
     const {calls,triangles}=w.renderer.info.render
     return {calls,triangles,casters:w.streetSun?.count??0}
   },cuts[name])
   const jpeg=await page.screenshot({path:'.test/'+tag+'-'+name+'.jpg',quality:95})
   assert(jpeg.length>35000)
   assert.deepEqual(errors,[])
   console.log(name,stats)
 }
 // Rebuild the roads in memory only. The map in local storage stays untouched.
 if(!dir){
   const result=await page.evaluate(([eye,aim,t,light,fov])=>{
     const {w,db}=city,gl=w.renderer.getContext()
     w.cam.position.fromArray(eye);w.target.fromArray(aim);w.cam.fov=fov
     w.cam.updateProjectionMatrix();w.cam.lookAt(w.target);w.cam.updateMatrixWorld()
     w.sky.position.copy(w.cam.position);w.lighting(light);w.draw(t,true)
     const old=w.trafficView.root,lights=w.headlamps
     const sample=()=>({
       batches:w.trafficView.root.children.length,
       visible:w.trafficView.root.children.reduce((sum,m)=>sum+m.count,0),
       shadows:w.streetSun.count,lights:!!w.headlamps
     })
     const before=sample()
     w.sync([]);w.draw(t,true)
     const empty=!old.parent&&!lights.parent&&!w.trafficView&&!w.streetSun&&!w.streetShade&&!w.headlamps
     w.sync(db.list);w.draw(t,true)
     return {empty,before,after:sample(),gl:gl.getError()}
   },cuts.pass)
   assert(result.empty)
   assert(result.before.visible>0&&result.before.shadows>0&&result.before.lights)
   assert.deepEqual(result.before,result.after)
   assert.equal(result.gl,0)
   assert.deepEqual(errors,[])
   console.log('清空再载入',result.after)
 }
}finally{await browser.close()}
