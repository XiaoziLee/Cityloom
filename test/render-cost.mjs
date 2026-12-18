import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const [tag='now',...flags]=process.argv.slice(2),mobile=!flags.includes('--desktop')
const shots={
  skyline:[0,4.1],
  sunset:[1,4.1],
  evening:[2,4.1],
  waterfront:[0,13.9,[6.5,3.2,16.4],[-.5,2.86,4],52],
  store:[0,14.51,[-.04,.417,6.37],[-.34,.343,5.67],48],
  queue:[2,54.1,[-51.75,.73,-23.17],[-47.38,.395,-23.25],55],
  crossing:[2,57.32,[-45.55,.862,-22.75],[-44.01,.399,-21.19],44]
}
const viewport=mobile?{width:390,height:844}:{width:1104,height:690}
const site=flags.includes('--port')?'index.html':'云津市.html'
const prefix=flags.find(s=>s.startsWith('--from='))?.slice(7)??'.'
const target=new URL('../'+prefix+'/'+site+'?check',import.meta.url)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const marks={}
await mkdir('.test',{recursive:true})
try{
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:flags.includes('--retina')?2:1})
  page.setDefaultTimeout(210000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1200));errors.push(m.text().slice(0,135))}})
  await page.goto(target.href)
  await page.waitForFunction(()=>!!window.city)
  await page.evaluate(()=>document.body.classList.add('clean'))
  console.log(tag,viewport,site)
  const filter=flags.filter(s=>s in shots)
  for(const key of filter.length?filter:Object.keys(shots)){
    const a=await page.evaluate(([[mood,t,eye,target,fov],times])=>{
      const {w,db}=city,r=w.renderer,gl=r.getContext(),cam=w.cam,groups={}
      if(eye){
        w.radius=29;cam.position.fromArray(eye);w.target.fromArray(target)
        cam.near=.035;cam.fov=w.phone?fov*1.78:fov;cam.updateProjectionMatrix()
        cam.lookAt(w.target);cam.updateMatrixWorld();w.sky.position.copy(cam.position)
      }
      w.lighting(mood)
      const sync=()=>{const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)}
      let draws=[]
      const render=r.render
      r.info.autoReset=false
      r.render=function(scene,camera){
        const stats=r.info.render
        const last=[stats.calls,stats.triangles]
        render.call(r,scene,camera)
        draws.push([scene===w.scene?(camera===cam?'main':'reflection'):'moving',stats.calls-last[0],stats.triangles-last[1]])
      }
      w.draw(t,true);sync()
      draws=[]
      r.info.reset()
      w.draw(t,true);sync()
      const passes=draws
      const pixel=[gl.drawingBufferWidth,gl.drawingBufferHeight]
      let geometryBytes=0
      const attrs=new Set()
      w.scene.traverse(m=>{
        const g=m.geometry
        if(!g)return
        for(const a of [g.index,...Object.values(g.attributes)])if(a&&!attrs.has(a)){
          attrs.add(a);geometryBytes+=a.array.byteLength
        }
      })
      const timings=[],steady=[]
      for(let i=1;i<=times;i++){
        const start=performance.now()
        r.info.reset();draws=[]
        w.draw(t+i/30);sync()
        timings.push(+(performance.now()-start).toFixed(2))
        steady.push(draws)
      }
      r.render=render;r.info.autoReset=true
      const names=new Map(db.list.map(o=>[w.objects.get(o.id),o.kind]))
      const callbacks=[]
      w.scene.traverse(m=>{
        if(!m.geometry)return
        let root=m
        while(root.parent!==w.scene&&root.parent)root=root.parent
        const name=m.userData.storeGlass?'glazing':names.get(root)||(root===w.trafficView.root?'traffic':root===w.forest?'grove':'other')
        const orig=m.onBeforeRender
        callbacks.push(()=>m.onBeforeRender=orig)
        m.onBeforeRender=function(...args){
          orig.apply(m,args)
          if(args[2]!==cam)return
          const g=args[3],gcount=g.index?.count||g.attributes.position.count
          const k=groups[name]??={calls:0,tri:0}
          k.calls++
          k.tri+=Math.round(Math.min(gcount,g.drawRange.count)*(m.isInstancedMesh?m.count:1)/3)
        }
      })
      w.draw(t,true);sync()
      const {calls,triangles}=r.info.render
      callbacks.forEach(fn=>fn())
      return {pixel,gl:gl.getError(),calls,triangles,geometryBytes,passes,timings,steady,groups}
    },[shots[key],flags.includes('--time')?5:0])
    console.log(key,a.pixel,a.calls,a.triangles,a.geometryBytes,a.passes,a.timings)
    assert.equal(a.gl,0)
    assert.deepEqual(errors,[])
    marks[key]=a
    await page.screenshot({path:'.test/'+tag+'-'+key+'.png'})
    await writeFile('.test/'+tag+'.json',JSON.stringify(marks,null,2))
  }
}finally{await browser.close()}
