// Pixel budgets apply to the colour buffer. Pointer coordinates, camera
// projection, traffic timing and the size of UI controls stay in CSS units.
export const qualityNames={auto:'自动',speed:'流畅',fine:'精细'}
export const qualityKey='cityloom.quality.v1'
export function qualitySetting(){
  try{
    const key=localStorage.getItem(qualityKey)
    if(Object.hasOwn(qualityNames,key))return key
  }catch{}
  return 'auto'
}
export function mobileResolution(dpr,width,height,mode='auto',touch=true){
  const fine=mode==='fine',speed=mode==='speed'
  const max=touch?(fine?2.15:speed?1:1.65):(fine?2.25:speed?1.1:1.8)
  const budget=touch?(fine?1580000:940000):(fine?6400000:speed?1800000:3840000)
  const ceiling=Math.min(dpr,max,Math.max(1,Math.sqrt(budget/(width*height))))
  const levels=[ceiling]
  if(!speed){
    const floor=fine?1.3:1
    for(const k of [.808,.65,.56,.44]){
      const s=Math.max(floor,k*ceiling)
      if(s<levels.at(-1)-.001)levels.push(s)
    }
  }
  let level=0,slow=0,fast=0,last=-1
  const scale=()=>levels[level]
  function sample(ms){
    const dt=ms-last,was=last
    last=ms
    if(was<0||dt>280||dt<=0){
      slow=fast=0
      return scale()
    }
    slow=dt>43?slow+1:Math.max(0,slow-2)
    fast=dt<37?fast+1:Math.max(0,fast-6)
    if(slow>=18&&level+1<levels.length){
      level++;slow=fast=0
    }else if(fast>=165&&level>0){
      level--;slow=fast=0
    }
    return scale()
  }
  return {scale,sample,width,height,dpr,mode}
}
