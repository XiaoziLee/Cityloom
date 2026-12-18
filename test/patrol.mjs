import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [tag='patrol',...names]=process.argv.slice(2)
// All views use the saved city's street coordinates, traffic and light cycle.
const views=[
  ['云津市', {
    rush:[[-42.71,2.16,-19.12],[-44.38,.36,-24],50,0,63],
    queue:[[-42.64,.57,-20.1],[-45.3,.68,-24.7],49.35,0,67],
    rushNight:[[-40.57,.655,-22.0],[-45,.72,-24],54.7,2,67],
    bank:[[5.92,.61,-36.43],[8.4,.75,-40.55],43.5,0,67],
    east:[[24.89,2.9,-35.3],[26.32,.14,-40.18],10.5,0,62],
    quay:[[23.42,.61,36.04],[27.28,.67,38.9],3.5,1,69],
    wharf:[[22.7,4.68,41.78],[26,.18,38],3.5,0,64],
    west:[[-54.3,3.51,-39.23],[-60.55,.15,-40],27,0,68],
    south:[[5.82,.62,41.66],[8.08,.66,37.0],10,0,70],
    north:[[12.91,3.6,-25.33],[7.77,.29,-23.79],40,0,63],
    market:[[-23.18,2.78,36.93],[-26.62,.23,38.26],50.5,0,65],
    island:[[88.83,2.78,-41.88],[92.18,.44,-43.46],10.25,0,67],
    diamond:[[38.92,4.9,55.72],[44.09,.24,52.12],15.25,0,72],
    corner:[[-46.5,.656,-4.49],[-43.59,.82,-8.55],35.75,1,65],
    hotel:[[-62.01,.58,-19.66],[-59.6,.76,-24.58],44.25,0,66],
    dock:[[10.13,.601,49.57],[7.64,.83,52.7],31.35,1,65],
    right:[[12.75,1.49,9.35],[9.95,.48,8.18],10.8,0,48]
  }],
  ['index',{
    express:[[14.38,2.62,-30.1],[13,.18,-35],20.25,0,64],
    bay:[[15.04,.62,-30.87],[12.8,.67,-35.6],20.25,1,65],
    bayNight:[[15.04,.62,-30.87],[12.8,.67,-35.6],21.85,2,65],
    joint:[[27.76,3.39,-13.72],[29,.27,-19],11.25,0,62],
    bend:[[-49.85,3.28,-13.76],[-51.27,.22,-19.15],6.75,0,67],
    round:[[-38.39,.658,34.48],[-35.01,.73,36.32],20.25,1,66],
    fork:[[8.02,3.55,46.27],[13,.18,47],30.25,0,63],
    carriage:[[17.67,.66,-.88],[12.83,.806,-3.49],11.83,0,65]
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
  const dir=process.env.CITYLOOM_BASE?process.env.CITYLOOM_BASE+'/':''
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
    console.log(file,name)
  }
  await page.close()
 }
}finally{await browser.close()}
