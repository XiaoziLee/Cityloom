// Sample the working game entities, not a separate traffic model. An oriented
// body box excludes bumpers and mirrors; vehicles below 20% opacity at road ends
// are skipped. This is a regression check, not a continuous collision solver.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createStreets} from '../src/roads.js'
import {remove} from '../src/geo.js'
import {vehiclePose} from '../src/traffic.js'
import {harbor} from '../src/district.js'
import {along} from '../src/plan.js'

const duration=Number(process.argv[2]||420),hz=12
assert(Number.isFinite(duration)&&duration>=1)
function check(plan){
  const roots=createStreets(plan.objects,null)
  const sim=roots[0].userData.traffic
  const cars=sim.cars
  const conflicts=new Map()
  let left=0,right=0,longestStop=0
  const still=new Float64Array(cars.length)
  const completed=new Map()
  for(let step=0;step<duration*hz;step++){
    const t=step/hz
    sim.tick(t)
    const pos=cars.map(c=>vehiclePose(c,t))
    const humans=[]
    for(const {userData:{crowd,route}} of roots){
      if(!crowd)continue
      for(const p of crowd.people){
        const a=along(route.pts,p.side===1?p.d:route.len-p.d)
        humans.push({x:a.x+a.tz*p.side*p.offset,z:a.z-a.tx*p.side*p.offset,id:route.o.id})
      }
    }
    function radius(i,axis){
      const a=pos[i],c=cars[i]
      return a.size*(Math.abs(axis.tx*a.tx+axis.tz*a.tz)*(c.half-.036)+Math.abs(axis.tx*a.tz-axis.tz*a.tx)*(c.bus?.286:.221))
    }
    function collision(key,p){
      if(!conflicts.has(key))conflicts.set(key,{t,x:p.x,z:p.z,key})
    }
    for(const [i,p] of pos.entries()){
      const c=cars[i]
      if(!Number.isFinite(p.x+p.y+p.z+p.tx+p.tz+p.left+p.right+p.opacity))
        assert.fail(plan.name+' '+t+' 秒，车辆 '+c.id+' 的位置、朝向或轮角无效')
      still[i]=c.speed<.01?still[i]+1:0
      longestStop=Math.max(longestStop,still[i])
      if(c.crossings>(completed.get(c)||0)){
        if(c.lastTurn>0)right++
        else left++
        completed.set(c,c.crossings)
      }
      if(p.opacity<.2)continue
      for(let j=i+1;j<pos.length;j++){
        const q=pos[j],dx=p.x-q.x,dz=p.z-q.z
        if(Math.abs(dx)>2.4||Math.abs(dz)>2.4||q.opacity<.2)continue
        const axes=[p,q,{tx:p.tz,tz:-p.tx},{tx:q.tz,tz:-q.tx}]
        if(axes.every(a=>Math.abs(dx*a.tx+dz*a.tz)<radius(i,a)+radius(j,a)))collision('cars/'+c.id+'/'+cars[j].id,p)
      }
      for(const {x,z,id} of humans){
        const dx=x-p.x,dz=z-p.z
        if(Math.abs(dx)>1.2||Math.abs(dz)>1.2)continue
        if(Math.abs(dx*p.tx+dz*p.tz)<c.half*p.size+.035&&Math.abs(dx*p.tz-dz*p.tx)<(c.bus?.3:.233)*p.size+.035){
          collision('pedestrian/'+c.id+'/road/'+id,p)
        }
      }
    }
  }
  console.log(plan.name,{duration,hz,cars:cars.length,left,right,longestStopSeconds:+(longestStop/hz).toFixed(2),overlaps:conflicts.size})
  roots.forEach(remove)
  if(duration>=60)assert(left>0&&right>0)
  assert.deepEqual([...conflicts.values()].slice(0,6),[])
  assert(longestStop/hz<120,'车辆连续停滞超过两分钟')
}
check(JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url))))
check(harbor())
