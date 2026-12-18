// Node microbenchmark of the shared CPU paths. No GPU time or phone FPS.
import fs from 'node:fs'
import * as T from 'three'
import {createStreets} from '../src/roads.js'
import {remove} from '../src/geo.js'
import {model} from '../src/view.js'
import {isRoad} from '../src/plan.js'
import {nightField} from '../src/night-lights.js'
import {trafficView} from '../src/traffic-view.js'
const plan=JSON.parse(fs.readFileSync('maps/云津市.json')).objects
const roots=createStreets(plan.filter(isRoad),null)
const objects=new Map(roots.map(m=>[m.userData.id,m]))
for(const o of plan.filter(o=>!isRoad(o)))objects.set(o.id,model(o,null))
const camera=new T.PerspectiveCamera(62,.52,.045,650)
camera.position.set(-51.75,.73,-23.17)
camera.lookAt(-47.38,.395,-23.25)
camera.updateMatrixWorld()
const versions=[{name:'current',nightField,trafficView}]
if(process.argv.includes('--v09')){
  const dir='../.test/previous-09/src/'
  versions.unshift({name:'v0.9',...(await import(dir+'night-lights.js')),...(await import(dir+'traffic-view.js'))})
}
if(process.argv.includes('--old')){
  const dir='../.test/previous-08/src/'
  versions.unshift({name:'v0.8',...(await import(dir+'night-lights.js')),...(await import(dir+'traffic-view.js'))})
}
for(const phone of [true,false]){
 const jobs=versions.map(v=>{
   const field=v.nightField(phone)
   field.sync(objects)
   const mat=new T.MeshBasicMaterial()
   mat.userData.cabin={field,phone,night:{value:1},seasonTime:{value:54},sunRay:{value:new T.Vector3()},roofMap:{value:null}}
   return {name:v.name,field,mat,view:v.trafficView(objects,mat),measure:[],cabs:0,peak:0,lights:0}
 })
 const frames=240
 for(let i=-40;i<frames;i++){
   const t=51+i/30
   for(const r of roots)r.userData.tick(t)
   for(const job of jobs){
     const {field,view}=job
     const start=performance.now()
     field.update(camera,t,1)
     view.update(camera,phone?1160:836)
     if(i>=0)job.measure.push(performance.now()-start)
     job.cabs=Math.max(job.cabs,view.cabs?.count||0)
     job.peak=Math.max(job.peak,field.maxBlockers||0)
     job.lights=Math.max(job.lights,field.count)
   }
 }
 for(const {name,field,view,mat,measure,cabs,peak,lights} of jobs){
   measure.sort((a,b)=>a-b)
   console.log(name,phone?'phone':'desktop',{frames,lights,cabs,peak,median:+measure[frames/2].toFixed(3),p95:+measure[frames*.95].toFixed(3)})
   field.dispose();view.dispose();mat.dispose()
 }
}
objects.forEach(remove)
