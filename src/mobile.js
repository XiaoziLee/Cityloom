// The CSS viewport and simulation clock stay fixed. Adjust the drawing
// buffer only after sustained pressure, and ease back much more slowly.
export function mobileResolution(dpr,width,height){
  let level=0,slow=0,fast=0,last=-1
  const ceiling=Math.min(dpr,1.65,Math.max(1,Math.sqrt(940000/(width*height))))
  const scale=()=>Math.min(ceiling,Math.max(1,ceiling*[1,.808,.65,.56][level]))
  function sample(ms){
    const dt=ms-last,was=last
    last=ms
    if(was<0||dt>280||dt<=0){
      slow=fast=0
      return scale()
    }
    slow=dt>43?slow+1:Math.max(0,slow-2)
    fast=dt<37?fast+1:Math.max(0,fast-6)
    if(slow>=18&&level<3&&scale()>1){
      level++;slow=fast=0
    }else if(fast>=165&&level>0){
      level--;slow=fast=0
    }
    return scale()
  }
  return {scale,sample}
}
