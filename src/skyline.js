import * as T from 'three'
import {isBlock,paint,floorH,height} from './plan.js'

// Top-down height + facade colour at half a map unit per texel. The glass
// shader traces against this plan instead of a fixed skyline. No cube cameras.
const W=512,H=448
export class Skyline{
  constructor(){
    this.bytes=new Uint8Array(W*H*4)
    this.texture=new T.DataTexture(this.bytes,W,H)
    this.texture.needsUpdate=true
    // Ground shading changes with the plan only. Store the falloff separately
    // from the unfiltered height/colour atlas used for window reflections.
    this.shade=new T.DataTexture(new Uint8Array(W*H),W,H,T.RedFormat)
    this.shade.minFilter=this.shade.magFilter=T.LinearFilter
    this.shade.needsUpdate=true
    this.key=null
  }
  sync(list){
    const blocks=list.filter(o=>isBlock(o)||['hall','spire','beacon'].includes(o.kind))
    const key=JSON.stringify(blocks)
    if(this.key===key)return false
    this.key=key
    this.bytes.fill(0)
    this.shade.image.data.fill(0)
    for(const o of blocks)this.stamp(o)
    this.shade.needsUpdate=true
    this.texture.needsUpdate=true
    return true
  }
  stamp(o){
    const a=Math.cos(o.yaw),b=Math.sin(o.yaw),h=height(o)
    const r=Math.ceil(Math.hypot(o.w,o.d))+7,x0=Math.floor(W*.5+o.x*2),z0=Math.floor(H*.5+o.z*2)
    const rgb=new T.Color(paint[o.color]||'#d7d5cc').convertLinearToSRGB().toArray().map(v=>Math.round(v*255))
    const w=o.w-.42,d=o.d-.42
    const shade=this.shade.image.data,weight=.58+.42*Math.min(1,h/6)
    for(let z=Math.max(0,z0-r);z<Math.min(H,z0+r+1);z++){
      for(let x=Math.max(0,x0-r);x<Math.min(W,x0+r+1);x++){
        const dx=(x+.5-W*.5)*.5-o.x,dz=(z+.5-H*.5)*.5-o.z
        const X=dx*a-dz*b,Z=dx*b+dz*a
        const edgeX=Math.max(0,Math.abs(X)-w*.5),edgeZ=Math.max(0,Math.abs(Z)-d*.5)
        const dist2=edgeX*edgeX+edgeZ*edgeZ
        if(dist2>=10.24)continue
        const reach=1-Math.sqrt(dist2)/3.2,k=z*W+x
        // A narrow band at the foundation and a broad penumbra. Opposite
        // facades in a narrow alley both contribute. Clamp at 45% occlusion.
        shade[k]=Math.min(115,shade[k]+Math.round(weight*reach*reach*(42+50*reach**5)))
        const u=2*X/w,v=2*Z/d
        const radius=Math.max(Math.abs(u),Math.abs(v))
        if(radius>1)continue
        let top=h
        if(o.kind==='round'){
          if(Math.hypot(u,v)>.88)top=h*.14
        }else if(o.kind==='steps'||o.kind==='glass'){
          const count=o.kind==='steps'?Math.min(4,1+Math.floor(o.floors/4)):2
          top=h*.14
          for(let i=0;i<count;i++){
            const trim=.86*(1-i/Math.max(1,count-1)*o.step*.01*(o.kind==='steps'?1:.48))
            if(radius<=trim)top=h*(.14+.86*(i+1)/count)
          }
        }else if(o.kind==='twin'){
          if(Math.abs(u)<.1||Math.abs(u)>.9||Math.abs(v)>.78)top=h*.14
          else if(u>0)top=h*(1-.86*o.step/115)
        }else if(o.kind==='spire'&&radius>.65)top=2*floorH
        const i=(z*W+x)*4
        if(this.bytes[i+3]>=top*5)continue
        this.bytes[i]=rgb[0];this.bytes[i+1]=rgb[1];this.bytes[i+2]=rgb[2];this.bytes[i+3]=Math.max(1,Math.round(top*5))
      }
    }
  }
}
