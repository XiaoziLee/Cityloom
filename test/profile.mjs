import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
await mkdir('.test',{recursive:true})
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const tag=process.argv[2]==='before'?'before':'after'
try{
 const p=await b.newPage({viewport:{width:1240,height:800}})
 p.on('pageerror',console.error); p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await p.goto(new URL(tag==='before'?'../.test/v01/index.html?check':'../index.html?check',import.meta.url).href)
 await p.waitForFunction(()=>!!window.city)
 const result=await p.evaluate(()=>{
  const {w,db}=city, list=db.list
  const report={}
  const profile=(name,n,run)=>{
    const times=[]
    for(let i=0;i<n;i++){let t=performance.now();run(i);times.push(performance.now()-t)}
    times.sort((a,b)=>a-b)
    report[name]={median:+times[n>>1].toFixed(2),p90:+times[Math.floor(n*.9)].toFixed(2)}
  }
  const {calls,triangles}=w.renderer.info.render
  report.mainPass={calls,triangles}
  const old=list.find(o=>o.kind==='steps')
  const tower={...old,w:10,d:9,floors:41,bays:135}
  profile('move-preview',49,i=>w.preview({...tower,x:i/4,z:8+i*.1,yaw:.01*i}))
  w.preview(null)
  const ids=list.filter(o=>'u' in o).map(o=>o.id)
  const sample=ids.at(-1)
  let same=0
  profile('move-road',9,i=>{
    let old=new Map(w.objects)
    w.sync(list.map(o=>o.id===sample?{...o,bend:o.bend+.1*i}:o))
    same=ids.filter(id=>old.get(id)===w.objects.get(id)).length
  })
  report.retainedRoads=same+'/'+ids.length
  w.sync(list)
  profile('pick',100,i=>w.pick(200+i*7,400))
  w.draw(4,true)
  const first={target:w.target.clone(),radius:w.radius,pitch:w.pitch,yaw:w.yaw}
  w.target.set(8,1.5,10);w.radius=19;w.pitch=.24;w.yaw=-.8
  w.camera();w.draw(4,true)
  report.streetPass={calls:w.renderer.info.render.calls,triangles:w.renderer.info.render.triangles}
  Object.assign(w,first)
  w.camera();w.draw(4,true)
  return report
 })
 console.log(tag,JSON.stringify(result))
 await writeFile('.test/'+tag+'.json', JSON.stringify(result,null,2))
 await p.mouse.click(...await p.evaluate(()=>{const {x,y}=city.w.screen({x:7.25,z:3.5},5.4);return [x,y]}))
 await p.screenshot({path:'.test/'+tag+'-select.jpg',quality:94})
 await p.keyboard.press('Escape')
 for(const [name,cfg] of Object.entries({quay:[9,2.4,8,27,-.66,.28],junction:[13,1.35,10,23,-.29,.89],city:[1,5.9,2,82,-.595,.473]})){
   await p.evaluate(([x,y,z,r,a,b])=>{const {w}=city;w.target.set(x,y,z);w.radius=r;w.yaw=a;w.pitch=b;w.camera();w.updateSun();w.draw(4,true);document.body.classList.add('clean')},cfg)
   await p.screenshot({path:'.test/'+tag+'-'+name+'.jpg',quality:95})
 }
}finally{await b.close()}
