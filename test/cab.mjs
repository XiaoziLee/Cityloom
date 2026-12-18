import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const args=process.argv.slice(2),phone=args.includes('--phone')
const [tag='cab',...only]=args.filter(x=>!x.startsWith('--'))
const old=args.includes('--old')
const tour={
  // Fixed shots in vehicle coordinates, then fixed viewpoints on both sides of the crossing.
  wind:[30,14.98,2,[.216,.414,1.133],[.044,.3,.059],25],
  daylight:[30,14.98,0,[.312,.406,1.05],[.014,.302,.063],24],
  profile:[30,15.34,2,[.803,.373,.335],[.107,.301,.056],25],
  elbow:[30,15.64,0,[.72,.375,-.072],[.106,.297,.057],27],
  sedan:[118,56.12,2,[.34,.389,.957],[.068,.291,.071],26],
  driver:[38,10.06,2,[.382,.592,1.932],[.086,.473,.824],31],
  back:[117,54.3,2,[.4,.407,-1.02],[0,.27,-.16],32],
  turn:[30,14.97,2,[.63,.57,1.47],[0,.244,.2],48],
  path:[0,57.32,2,[-45.55,.862,-22.75],[-44.01,.399,-21.19],44],
  pass:[0,57.89,2,[-45.2,.803,-22.52],[-44.025,.314,-21.12],43],
  queue:[0,54.1,2,[-51.75,.73,-23.17],[-47.38,.395,-23.25],55],
  gap:[0,53.65,2,[-50.55,.922,-22.012],[-47.525,.383,-23.109],49],
  overhead:[0,54.22,2,[-49,3.9,-21.75],[-49,.21,-23.47],53],
  street:[0,55.12,2,[-52.21,.694,-23.48],[-47.94,.381,-23.25],54],
  coast:[0,21.85,2,[15.04,.62,-30.87],[12.8,.67,-35.6],65],
  park:[0,15.1,2,[10.81,.545,5.55],[8.96,.38,7.92],53]
}
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
await mkdir('.test',{recursive:true})
try{
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1008,height:630},isMobile:phone,hasTouch:phone,deviceScaleFactor:args.includes('--resize')?2:1})
  page.setDefaultTimeout(180000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1100));errors.push(m.text().slice(0,200))}})
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await page.goto(new URL('../'+(old?'.test/previous-08/':args.includes('--v09')?'.test/previous-09/':'')+((only[0]==='coast')?'index.html?check':'云津市.html?check'),import.meta.url).href)
  await page.waitForFunction(()=>window.city)
  assert.deepEqual(errors,[])
  const results={}
  for(const key of only.length?only:Object.keys(tour).filter(key=>key!=='coast')){
    assert(tour[key],key)
    const data=await page.evaluate(([id,t,light,eye,aim,fov])=>{
      const {w}=city
      document.body.classList.add('clean')
      const sim=[...w.objects.values()].find(m=>m.userData.traffic).userData.traffic
      sim.tick(0);sim.present(t)
      const toWorld=([x,y,z])=>{
        if(!id)return [x,y,z]
        const p=sim.cars[id-1].visual
        return [p.x+p.size*(x*p.tz+z*p.tx),p.y+y*p.size,p.z+p.size*(z*p.tz-x*p.tx)]
      }
      w.cam.position.fromArray(toWorld(eye));w.target.fromArray(toWorld(aim));w.radius=29
      w.cam.near=.035;w.cam.fov=w.phone?fov*1.78:fov;w.cam.updateProjectionMatrix()
      w.cam.lookAt(w.target);w.cam.updateMatrixWorld();w.sky.position.copy(w.cam.position)
      w.lighting(light);w.draw(t,true)
      const r=w.renderer,gl=r.getContext()
      const {calls,triangles}=r.info.render
      return {calls,triangles,lights:w.nightField.count,cabs:w.trafficView.cabs?.count,gl:gl.getError(),phone:w.phone}
    },tour[key])
    assert.deepEqual(errors,[])
    assert.equal(data.gl,0)
    assert.equal(data.phone,phone)
    if(!old&&tour[key][0])assert(data.cabs>0,key)
    if(args.includes('--mask')&&tour[key][2]===2){
      // Render the exact same frame three ways: full blockers, nearest
      // three, none. Read the framebuffer before the browser swaps it.
      const measured=await page.evaluate(()=>{
        const {w}=city,r=w.renderer,gl=r.getContext(),field=w.nightField
        const {lightTiles,lightRows}=field.uniforms
        const tex=lightTiles.value,grid=tex.image.data
        const source=grid.slice(),rows=lightRows.value.image
        const shot=()=>{
          tex.needsUpdate=true
          r.render(w.scene,w.cam)
          const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return pixels
        }
        const full=shot()
        for(let i=0;i<grid.length;i++){
          const id=grid[i]&1023
          const count=rows.data[id*rows.width*4+11]
          if(count>3)grid[i]&=1023|(7<<(count+7))
        }
        const three=shot()
        for(let i=0;i<grid.length;i++)grid[i]&=1023
        const none=shot()
        grid.set(source);shot()
        let shadow=0,extra=0,err=0
        for(let j=0;j<full.length;j+=4){
          const delta=(base)=>base[j]+base[j+1]+base[j+2]-full[j]-full[j+1]-full[j+2]
          if(delta(none)>9)shadow++
          if(delta(three)>9)extra++
          if(delta(none)<-9)err++
        }
        return {peak:field.maxBlockers,shadow,extra,err}
      })
      assert.equal(measured.err,0)
      assert(measured.shadow>0)
      Object.assign(data,measured)
    }
    results[key]=data
    await page.screenshot({path:'.test/'+tag+'-'+key+'.jpg',quality:96})
    console.log(key,JSON.stringify(data))
  }
  if(phone&&args.includes('--resize')){
    // Exercise the device-pixel-ratio changes against a real WebGL canvas,
    // independently of the speed of the Chromium software rasterizer.
    const quality=await page.evaluate(t=>{
      const {w,db}=city,canvas=w.renderer.domElement
      const read=()=>[canvas.width,canvas.height,canvas.clientWidth,canvas.clientHeight,w.trafficView?.cabs?.count||0,w.nightField.count]
      const normal=read()
      const original=w.resolution.sample
      let ms=0
      function advance(n,dt){for(let k=0;k<n;k++)original(ms+=dt)}
      w.resolution.sample=()=>w.resolution.scale()
      advance(65,60)
      w.draw(t)
      const low=read()
      advance(520,33)
      w.draw(t)
      const recovered=read()
      w.resolution.sample=original
      w.sync([]);w.draw(t)
      const empty=read()
      w.sync(db.list);w.draw(t)
      const restored=read()
      const gl=w.renderer.getContext()
      return {normal,low,recovered,empty,restored,error:gl.getError(),lost:gl.isContextLost()}
    },tour[Object.keys(results).at(-1)][1])
    const {normal,low,recovered,empty,restored,error,lost}=quality
    assert.deepEqual(normal.slice(0,4),recovered.slice(0,4))
    assert(low[0]<normal[0]&&low[1]<normal[1])
    assert.deepEqual(low.slice(2,4),normal.slice(2,4))
    assert.deepEqual(empty.slice(-2),[0,0])
    assert(restored[4]>0&&restored[5]>0)
    assert(!lost&&error===0)
    console.log('adaptive',quality)
  }
  assert.deepEqual(errors,[])
  if(args.includes('--mask'))assert(Object.values(results).some(s=>s.extra>0),'未检测到第 4 个或后续遮挡物的有效投影')
  await writeFile('.test/'+tag+'.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
