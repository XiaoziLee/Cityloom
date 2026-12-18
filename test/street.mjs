import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [tag='current',...selected]=process.argv.slice(2)
await mkdir('.test',{recursive:true})
const locations={
  walker0:[[-.04,.417,6.37],[-.34,.343,5.67],0,4,48],
  walker1:[[-.04,.417,6.37],[-.34,.343,5.67],0,4.17,48],
  walker2:[[-.04,.417,6.37],[-.34,.343,5.67],0,4.35,48],
  walker3:[[-.04,.417,6.37],[-.34,.343,5.67],0,4.57,48],
  walker4:[[-.04,.417,6.37],[-.34,.343,5.67],0,4.8,48],
  tr0:[[12.5,2.6,10.94],[8.6,.34,8],0,9.4,52],
  tr1:[[12.5,2.6,10.94],[8.6,.34,8],0,10.25,52],
  tr2:[[12.5,2.6,10.94],[8.6,.34,8],0,10.8,52],
  tr3:[[12.5,2.6,10.94],[8.6,.34,8],0,11.38,52],
  tr4:[[12.5,2.6,10.94],[8.6,.34,8],0,12,52],
  left0:[[9.86,3.4,12.83],[7.21,.4,7.17],0,31.18,52],
  left1:[[9.86,3.4,12.83],[7.21,.4,7.17],0,32.07,52],
  left2:[[9.86,3.4,12.83],[7.21,.4,7.17],0,32.89,52],
  left3:[[9.86,3.4,12.83],[7.21,.4,7.17],0,33.64,52],
  left4:[[9.86,3.4,12.83],[7.21,.4,7.17],0,34.37,52],
  turning:[[12.75,1.49,9.35],[9.95,.48,8.18],0,10.8,48],
  turnStart:[[12.75,1.49,9.35],[9.95,.48,8.18],0,9.55,48],
  turnEnd:[[12.75,1.49,9.35],[9.95,.48,8.18],0,11.57,48],
  crown:[[-21.84,.84,52.18],[-19.1,1.5,51.61],0,4.48,58],
  tree:[[2.42,.6,6.63],[4.69,1.32,5.51],0,4,67],
  aisle:[[.98,.567,5.26],[1.55,.55,3.9],0,4,62],
  oak:[[1.35,.57,7.2],[5.22,1.49,5.65],0,4,62],
  exhibit:[[-21.18,.59,51.85],[-18.79,.55,49.92],0,4,60],
  books:[[2.63,.59,5.99],[1.42,.58,3.91],1,4,62],
  join:[[13.6,3.61,12.43],[7.9,.26,6.9],0,4,57],
  shops:[[27.85,.584,54.3],[32,1.17,55.53],0,3.7,70],
  walk:[[4.23,.566,5.74],[-1,.96,4.44],0,4,72],
  traffic:[[9.99,.57,-19],[7.86,1.55,-26],0,6,65],
  homes:[[-22.1,.594,51.68],[-17.21,1.3,50],0,4,64],
  cars:[[8,.618,11.51],[7.7,.944,3.69],0,10.8,64],
  west:[[-44,.594,50.1],[-44.7,.685,56.27],1,4,72],
  bus:[[6.01,.57,4.03],[4.43,.818,.54],0,2,66],
  market:[[4.38,.62,5.77],[-.11,.912,4.19],2,15,70],
  bridge:[[8,.703,31],[8,1.43,18],1,4,66],
  night:[[8,.633,-11.3],[8,1.74,-22.2],2,4,64],
  tower:[[8,.7,-17.46],[4.6,8.33,-28],0,0,76],
  court:[[-20.28,.55,-49.74],[-16.37,.79,-47.98],0,2,76],
  port:[[-43,35.6,71],[0,6,-3],0,6,41],
  town:[[61,52.8,103],[3,6,-1],1,6,40],
  center:[[31,17.8,36],[2,4,-6],1,5,47]
}
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1116,height:680}})
 const errors=[]
 p.setDefaultTimeout(90000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600))}})
 p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
 await p.goto(new URL(tag==='before5'?'../.test/previous-04/index.html?check':tag==='old'?'../.test/previous-03/index.html?check':'../index.html?check',import.meta.url).href)
 await p.waitForFunction(()=>!!window.city)
 await p.locator('#loadfile').setInputFiles('maps/云津市.json')
 await p.click('#modal .primary')
 await p.waitForFunction(()=>city.db.plan.name==='云津市')
 for(const key of selected.length?selected:Object.keys(locations).slice(-15)){
   const info=await p.evaluate(([eye,aim,light,time,fov])=>{
     const {w}=city
     document.body.classList.add('clean')
     w.cam.position.fromArray(eye);w.target.fromArray(aim)
     w.radius=eye[1]>10?91:33
     w.cam.near=eye[1]>10?.2:.051
     w.cam.fov=fov;w.cam.updateProjectionMatrix()
     w.cam.lookAt(w.target);w.cam.updateMatrixWorld()
     w.sky.position.copy(w.cam.position)
     w.lighting(light);w.draw(time,true)
     const {calls,triangles}=w.renderer.info.render
     return [calls,triangles]
   },locations[key])
   await p.screenshot({path:'.test/'+tag+'-'+key+'.jpg',quality:96})
   console.log(key,info)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
