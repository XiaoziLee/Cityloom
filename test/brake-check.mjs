// Measure only complete pulses. A lamp already lit when measurement begins
// may have been on for an entire red cycle.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const prior=process.argv[2]==='before7'
const {createStreets}=await import(prior?'../.test/previous-06/src/roads.js':'../src/roads.js')
const map=JSON.parse(readFileSync(new URL('../maps/云津市.json',import.meta.url)))
const {traffic}=createStreets(map.objects,null)[0].userData
const fleet=traffic.cars
const since=new Int32Array(fleet.length).fill(-1)
const moving=new Uint8Array(fleet.length)
let pulses=0,brief=0,stops=0,shortest=Infinity
for(let i=0;i<3600;i++){
  traffic.tick(i/30)
  for(const [k,c] of fleet.entries()){
    if(c.brake&&since[k]===-1)since[k]=i
    if(!c.brake&&since[k]!==-1){
      if(since[k]>0){
        pulses++
        shortest=Math.min(shortest,i-since[k])
        if(i-since[k]<5)brief++
      }
      since[k]=-1
    }
    if(moving[k]&&!c.speed)stops++
    moving[k]=Number(c.speed>0)
  }
}
console.log({city:map.name,seconds:120,hz:30,pulses,brief,stops,shortest})
if(!prior){
  assert(pulses>800&&stops>350)
  assert.equal(brief,0)
}
