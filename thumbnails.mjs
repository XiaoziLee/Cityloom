import {crc32,deflateSync} from 'node:zlib'
import * as T from 'three'
import {item,road,catalog,isRoad,isBlock} from './src/plan.js'
import {createStreets} from './src/roads.js'
import {model} from './src/view.js'
import {remove} from './src/geo.js'

// Rasterize the real game models once during the build. The palette works
// offline and doesn't need another WebGL context or a second render loop.
const size=88,ss=2,N=size*ss,cols=6,rows=Math.ceil(Object.keys(catalog).length/cols)
const mat=new T.MeshBasicMaterial()
function prototype(kind){
  const o=item(kind,0,0,{id:4})
  if(isRoad(o)){
    const p={...road(kind,0,-4,0,4,kind==='street'?.85:0),id:2}
    return createStreets([p],mat,true)[0]
  }
  if(isBlock(o)){
    if(kind==='round')o.step=65
    if(kind==='home')o.roof='garden'
    if(kind==='steps')o.step=51
    if(kind==='twin')o.step=42
    if(kind==='shop')o.roof='gable'
    if(kind==='glass')o.roof='mast'
  }
  if(kind==='light')o.yaw=-1.25
  return model(o,mat)
}
function render(root){
  const buffer=new Uint8ClampedArray(N*N*4),depth=new Float32Array(N*N).fill(-Infinity)
  const eye=new T.OrthographicCamera()
  eye.position.set(-4,3.88,7)
  eye.lookAt(0,0,0)
  eye.updateMatrixWorld()
  root.updateMatrixWorld()
  const box=new T.Box3(),sun=new T.Vector3(-.57,.67,.48).normalize()
  const meshes=[]
  root.traverse(child=>{
    if(!child.isMesh)return
    const g=child.geometry.clone().applyMatrix4(child.matrixWorld)
    const {color,normal,position:p}=g.attributes
    const c=new T.Color(),v=new T.Vector3()
    for(let i=0;i<p.count;i++){
      const f=.66+.53*sun.dot(v.fromBufferAttribute(normal,i))
      c.fromBufferAttribute(color,i).multiplyScalar(Math.max(.36,f)).convertLinearToSRGB()
      color.setXYZ(i,c.r,c.g,c.b)
    }
    g.applyMatrix4(eye.matrixWorldInverse)
    box.union(new T.Box3().setFromBufferAttribute(p))
    meshes.push(g)
  })
  const ctr=box.getCenter(new T.Vector3()),span=box.getSize(new T.Vector3())
  const scale=(N-7)/Math.max(span.x,span.y)
  for(const g of meshes){
    const {position:p,color}=g.attributes
    const projected=Array.from({length:p.count},(_,i)=>({
      x:(p.getX(i)-ctr.x)*scale+N/2-.5,y:N/2-.5-(p.getY(i)-ctr.y)*scale,z:p.getZ(i)
    }))
    const ids=g.index.array
    for(let i=0;i<ids.length;i+=3){
      if(g.attributes.kind.getX(ids[i])< -9)continue
      const a=projected[ids[i]],b=projected[ids[i+1]],c=projected[ids[i+2]]
      const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y
      const det=dx*ey-ex*dy
      if(Math.abs(det)<1e-6)continue
      const x0=Math.ceil(Math.min(a.x,b.x,c.x)),x1=Math.floor(Math.max(a.x,b.x,c.x))
      const y0=Math.ceil(Math.min(a.y,b.y,c.y)),y1=Math.floor(Math.max(a.y,b.y,c.y))
      const cr=color.getX(ids[i]),cg=color.getY(ids[i]),cb=color.getZ(ids[i])
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=((x-a.x)*ey-(y-a.y)*ex)/det
        const v=(dx*(y-a.y)-dy*(x-a.x))/det
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const z=a.z+u*(b.z-a.z)+v*(c.z-a.z)
        const k=y*N+x
        if(z<depth[k])continue
        depth[k]=z
        buffer[k*4]=cr*255;buffer[k*4+1]=cg*255;buffer[k*4+2]=cb*255;buffer[k*4+3]=255
      }
    }
    g.dispose()
  }
  return buffer
}
function packPNG(width,height,data){
  const chunk=(type,input)=>{
    const out=Buffer.alloc(input.length+12)
    out.writeUInt32BE(input.length);out.write(type,4);input.copy(out,8)
    out.writeUInt32BE(crc32(out.subarray(4,-4)),input.length+8)
    return out
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(data,{level:9})),chunk('IEND',Buffer.alloc(0))])
}
export function thumbnailCSS(){
  const stride=cols*size*4+1,data=Buffer.alloc(stride*rows*size),positions=[]
  Object.keys(catalog).forEach((kind,i)=>{
    const obj=prototype(kind),pixels=render(obj),cx=i%cols,cy=Math.floor(i/cols)
    remove(obj)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const k=1+(y+cy*size)*stride+(x+cx*size)*4
      let r=0,g=0,b=0,n=0
      for(let h=0;h<ss;h++)for(let w=0;w<ss;w++){
        const j=((y*ss+h)*N+x*ss+w)*4
        if(pixels[j+3]){r+=pixels[j];g+=pixels[j+1];b+=pixels[j+2];n++}
      }
      if(n){
        data[k]=r/n;data[k+1]=g/n;data[k+2]=b/n;data[k+3]=255*n/(ss*ss)
      }
    }
    positions.push('[data-kind='+kind+'] .model{background-position:'+100*cx/(cols-1)+'% '+100*cy/(rows-1)+'%}')
  })
  return '.model{background-image:url(data:image/png;base64,'+packPNG(cols*size,rows*size,data).toString('base64')+');background-size:'+cols*100+'% '+rows*100+'%}'+positions.join('')
}
