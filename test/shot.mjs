import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
await mkdir('.test',{recursive:true})
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
const page=await b.newPage({viewport:{width:1440,height:930},deviceScaleFactor:1})
page.on('pageerror',e=>console.error(e)); page.on('console',msg=>{if(msg.type()!=='warning'||!msg.text().includes('GPU stall'))console.log(msg.type(),msg.text().slice(0,1700))})
console.time('load')
await page.goto(new URL('../index.html?check',import.meta.url).href)
await page.waitForFunction(()=>!!window.city,null,{timeout:15000})
console.timeEnd('load')
for(let opts of process.argv.slice(2).length?process.argv.slice(2):['{"file":"start"}']){
  let {file,width,height,...conf}=JSON.parse(opts)
  if(width)await page.setViewportSize({width,height})
  console.time(file)
  console.log(await page.evaluate(o=>{
    const {w}=city
    if(o.target)w.target.fromArray(o.target)
    if(o.yaw!=null)w.yaw=o.yaw
    if(o.pitch)w.pitch=o.pitch
    if(o.r)w.radius=o.r
    if(o.mood!=null)w.lighting(o.mood)
    if(o.clean)document.body.classList.add('clean')
    w.resize();w.updateSun();w.draw(4,true)
    return w.renderer.info.render
  },conf))
  await page.screenshot({path:'.test/'+file+'.jpg',quality:93})
  console.timeEnd(file)
}
}finally{await b.close()}
