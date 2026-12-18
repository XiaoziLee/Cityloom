import * as T from 'three'
import {TAU,PI,clamp,random} from './plan.js'
const colors=new Map()
export function rgb(c){
  if(Array.isArray(c))return c
  if(!colors.has(c))colors.set(c,new T.Color(c).toArray())
  return colors.get(c)
}
export const shade=(c,s)=>rgb(c).map(x=>x*s)
export const mix=(a,b,v)=>rgb(a).map((x,i)=>x+(rgb(b)[i]-x)*v)
const B=new T.Vector3(), A=new T.Vector3(), C=new T.Vector3()
const gemForm=new T.IcosahedronGeometry(1,0).getAttribute('position')
const rounded=new T.IcosahedronGeometry(1,1).getAttribute('position')
export class Geo {
  constructor(){
    this.p=[];this.uv=[];this.col=[];this.n=[];this.f=[];this.i=[];this.lights=[];this.emitters=[]
  }
  // Each face owns its normal. The last float selects glass, emissive trim or foliage.
  face(a,b,c,d,col=0xffffff,fx=0,lower=1,uv=null) {
    A.fromArray(a);B.fromArray(b).sub(A);C.fromArray(c).sub(A)
    B.cross(C).normalize()
    let idx=this.p.length/3
    const [r,g,e]=rgb(col)
    const push=(v,t)=>{
      this.p.push(v[0],v[1],v[2]);this.n.push(B.x,B.y,B.z)
      this.col.push(r*t,g*t,e*t);this.f.push(fx)
    }
    if(uv)this.uv.push(...uv)
    else if(d)this.uv.push(0,1,1,1,1,0,0,0)
    else this.uv.push(0,1,1,1,.5,0)
    if(fx<=-10)this.leaves=true
    push(a,lower);push(b,lower);push(c,1)
    this.i.push(idx,idx+1,idx+2)
    if(d){push(d,1);this.i.push(idx,idx+2,idx+3)}
  }
  tri(a,b,c,col,fx=0){this.face(a,b,c,null,col,fx)}
  // x,y,z denote bottom centre here and throughout the model library.
  box(x,y,z,w,h,d,col,yaw=0,fx=0,ao=.88){
    const u=Math.cos(yaw)*.5,v=Math.sin(yaw)*.5,R=w*u,S=-w*v,P=d*v,Q=d*u
    const a=[x-R+P,y,z-S+Q],b=[x+R+P,y,z+S+Q],c=[x+R-P,y,z+S-Q],l=[x-R-P,y,z-S-Q]
    const up=q=>[q[0],y+h,q[2]]
    const e=up(a),f=up(b),g=up(c),j=up(l)
    this.face(a,b,f,e,col,fx,ao);this.face(b,c,g,f,col,fx,ao)
    this.face(c,l,j,g,col,fx,ao);this.face(l,a,e,j,col,fx,ao)
    this.face(e,f,g,j,col,fx);this.face(a,l,c,b,col,fx)
  }
  cyl(x,y,z,r,h,col,n=12,t=r,fx=0,rz=1) {
    const p=[x,y+h,z],q=[x,y,z]
    let a=[x,y,z+r*rz],b=[x,y+h,z+t*rz]
    for(let i=1;i<=n;i++){
      let c=Math.sin(i*TAU/n),s=Math.cos(i*TAU/n)*rz
      const m=[x+c*r,y,z+s*r],l=[x+c*t,y+h,z+s*t]
      this.face(a,m,l,b,col,fx,.78)
      if(t>.0001)this.tri(p,b,l,col,fx)
      if(r>.0001)this.tri(q,m,a,col,fx)
      a=m;b=l
    }
  }
  beam(a,b,r,col,fx=0,depth=r,caps=true){
    const axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const h=Math.abs(axis.y)>.98?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
    const u=axis.clone().cross(h).normalize().multiplyScalar(r/2)
    const v=axis.clone().cross(u).normalize().multiplyScalar(depth/2)
    const ends=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[p[0]+i*u.x+j*v.x,p[1]+i*u.y+j*v.y,p[2]+i*u.z+j*v.z])
    const w=ends(a),z=ends(b)
    for(let i=0;i<4;i++){let j=(i+1)%4;this.face(w[i],w[j],z[j],z[i],col,fx)}
    if(caps){this.face(...z,col,fx);this.face(w[3],w[2],w[1],w[0],col,fx)}
  }
  tube(a,b,r,col,n=9,fx=0,t=r,caps=true){
    const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const ref=Math.abs(dir.y)>.97?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
    const u=dir.clone().cross(ref).normalize(),v=dir.clone().cross(u)
    const pt=(p,j,r)=>{
      const c=r*Math.cos(j*TAU/n),s=r*Math.sin(j*TAU/n)
      return [p[0]+u.x*c+v.x*s,p[1]+u.y*c+v.y*s,p[2]+u.z*c+v.z*s]
    }
    let A=pt(a,0,r),B=pt(b,0,t)
    for(let i=1;i<=n;i++){
      const C=pt(a,i,r),D=pt(b,i,t)
      this.face(A,C,D,B,col,fx,.88)
      if(caps){this.tri(a,C,A,col,fx);this.tri(b,B,D,col,fx)}
      A=C;B=D
    }
  }
  gem(x,y,z,rx,ry,rz,col,fx=0,angle=0){
    const ball=fx>=153&&fx<=166&&rx>.021?rounded:gemForm
    const c=Math.cos(angle),s=Math.sin(angle)
    const pt=i=>[x+rx*(c*ball.getX(i)+s*ball.getZ(i)),y+ry*ball.getY(i),z+rz*(c*ball.getZ(i)-s*ball.getX(i))]
    for(let i=0;i<ball.count;i+=3){
      const a=pt(i),b=pt(i+1),d=pt(i+2)
      this.tri(a,b,d,shade(col,clamp(.93+((a[1]+b[1]+d[1])/3-y)/ry*.38,.5,1.25)),fx)
      if(fx===-1||fx===18||fx===155||fx===156||fx===153||fx===165||fx===166){
        let index=this.n.length-9
        for(let v of [a,b,d]){
          const u=(v[0]-x)/rx,h=(v[1]-y)/ry,w=(v[2]-z)/rz,k=1/(Math.hypot(u,h,w)||1)
          this.n[index++]=u*k;this.n[index++]=h*k;this.n[index++]=w*k
        }
      }
    }
  }
  ring(x,y,z,r,inner,col,n=30,fx=0){
    const p=(a,v)=>[x+v*Math.sin(a*TAU/n),y,z+v*Math.cos(a*TAU/n)]
    for(let i=0;i<n;i++)this.face(p(i,r),p(i+1,r),p(i+1,inner),p(i,inner),col,fx)
  }
  glow(x,y,z,r=1,t=1,tx=0,tz=0){this.lights.push([x,y,z,r,t,tx,tz])}
  emit(kind,x,y,z,tx,tz,width=0,phase=0){this.emitters.push({kind,x,y,z,tx,tz,width,phase})}
  // Retain the original vertices and their IDs (crossing displays update
  // them in place). Only the order of the index buffer changes at upload.
  detail(start,level=2){
    if(start===this.i.length)return
    this.extras??=[]
    this.extras.push({start,end:this.i.length,level})
  }
  geometry(compact=false,groupDetails=compact){
    let g=new T.BufferGeometry()
    const attr=(name,data,n=3)=>g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    attr('position',this.p);attr('kind',this.f,1)
    if(compact){
      // Vertex colours are linear and can exceed one. Keep the high end and
      // the subtle dark tones with half floats. Positions and roles stay f32.
      const normals=new Int16Array(this.n.length)
      for(let i=0;i<normals.length;i++)normals[i]=Math.round(this.n[i]*32767)
      g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
      const half=(name,src,size)=>{
        const data=new T.Float16BufferAttribute(src.length,size)
        const write=T.DataUtils.toHalfFloat
        for(let i=0;i<src.length;i++)data.array[i]=write(src[i])
        g.setAttribute(name,data)
      }
      half('color',this.col,3)
      if(this.uv.every(v=>v>=0&&v<=1))half('uv',this.uv,2)
      else attr('uv',this.uv,2)
    }else{
      attr('normal',this.n);attr('color',this.col);attr('uv',this.uv,2)
    }
    if(this.extras&&groupDetails){
      // All levels are prefixes. Near detail is always the full mesh.
      const counts=[this.i.length,0,0]
      for(const {start,end,level} of this.extras){
        counts[0]-=end-start;counts[level]+=end-start
      }
      const ids=this.p.length/3>=65535?new Uint32Array(this.i.length):new Uint16Array(this.i.length)
      const cursor=[0,counts[0],counts[0]+counts[1]]
      let i=0
      for(const {start,end,level} of this.extras){
        if(start<i)throw new Error('overlapping detail ranges')
        while(i<start)ids[cursor[0]++]=this.i[i++]
        while(i<end)ids[cursor[level]++]=this.i[i++]
      }
      while(i<this.i.length)ids[cursor[0]++]=this.i[i++]
      g.setIndex(new T.BufferAttribute(ids,1))
      g.userData.ends=cursor
    }else g.setIndex(this.i)
    g.computeBoundingSphere()
    return g
  }
  mesh(mat,cast=true){
    let m=new T.Mesh(this.geometry(true),mat)
    if(this.leaves&&mat?.userData?.depth)m.customDepthMaterial=mat.userData.depth
    m.userData.emitters=this.emitters;m.userData.lights=this.lights;m.castShadow=cast;m.receiveShadow=true;return m
  }
}
// Upload only the packed prefix used in this frame. A culled mesh may
// retain a previous dirty range until it reaches the renderer again.
export function uploadInstances(attribute,count){
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}
export function remove(obj){
  obj.removeFromParent()
  obj.traverse(m=>{
    if(m.userData.levels)for(const level of m.userData.levels)level.dispose()
    else m.geometry?.dispose()
    if(m.isInstancedMesh)m.dispose()
  })
}
const barkColor=type=>type==='bloom'?'#6d4b3c':type==='pine'?'#554a3a':'#72573e'
export function canopy(g,x,y,z,type,rng,s=1,wild=false){
  const bloom=type==='bloom',fir=type==='pine'
  const tone=bloom?(rng()<.5?'#ecada8':'#f4c6bc'):
    fir?'#3f7356':['#749747','#649348','#417754','#96ae48','#669343','#4d8144'][Math.floor(rng()*6)]
  const h=s*(.87+rng()*.34),seed=random(Math.floor(1e9*rng()))
  const bark=barkColor(type),phase=seed()*TAU
  const shoot=(a,elevation,cx,cy,cz,width,height,color)=>{
    const sn=Math.sin(a),cs=Math.cos(a),u=width*.5,v=height*.5
    const pt=(i,k)=>[cx+i*u*cs-k*v*sn*Math.sin(elevation),cy+k*v*Math.cos(elevation),cz-i*u*sn-k*v*cs*Math.sin(elevation)]
    const tile=-10-Math.floor(seed()*8)
    if(wild||fir){
      g.face(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),color,tile,.61)
      return
    }
    // Camber the sprays across the central twig. The two wings meet at
    // the same UV and wind weight, even when viewed almost edge-on.
    const branch=(i,k)=>{
      const p=pt(i,k),sag=Math.abs(i)*height*.119
      p[0]-=sag*sn*Math.cos(elevation)
      p[1]-=sag*Math.sin(elevation)
      p[2]-=sag*cs*Math.cos(elevation)
      return p
    }
    for(const left of [-1,0]){
      const right=left+1,u=right*.5
      g.face(branch(left,-1),branch(right,-1),branch(right,1),branch(left,1),
        color,tile,.61,[u,1,u+.5,1,u+.5,0,u,0])
    }
  }
  if(wild||fir)g.cyl(x,y,z,.067*s,1.21*h,bark,wild?5:7,.035*s,-8)
  if(fir){
    g.cyl(x,y+.49*h,z,.51*s,1.84*h,'#224f44',wild?5:8,.026,-1)
    for(let layer=0;layer<5;layer++){
      const r=(.51-layer*.082)*s
      const sprays=wild?4:6
      for(let j=0;j<sprays;j++){
        const a=j*TAU/sprays+layer*2.3+phase,xx=x+r*Math.sin(a)*.81,zz=z+r*Math.cos(a)*.81
        shoot(a,1.09,xx,y+(.72+layer*.358)*h,zz,r*1.65,r*1.18+.26*s,shade(tone,.82+.13*layer+seed()*.17))
      }
    }
  }else{
    const habit=seed(),spreading=habit<.34||bloom
    const wide=s*(spreading?1.03:habit>.76?.761:.913)*(.91+seed()*.16)
    const crown=(bloom?1.51:spreading?1.55:1.72)*h
    const ry=h*((spreading?.515:habit>.76?.848:.675)+seed()*.1)
    if(wild)g.gem(x,y+crown,z,.49*wide,ry*.789,.49*wide,shade(tone,.64),-1,phase)
    else{
      // Tapered, forked scaffold. Each branch carries its own cluster
      // instead of wrapping all leaf cards round a common sphere.
      const fork=[x+Math.sin(phase)*.043*s,y+.84*h,z+Math.cos(phase)*.043*s]
      g.tube([x,y,z],fork,.064*s,bark,8,-8,.044*s)
      g.tube(fork,[x,y+crown+.24*ry,z],.046*s,bark,6,-8,.017*s)
      const roots=g.i.length
      if(s>.59)for(let k=0;k<4;k++){
        const a=phase+k*1.57
        g.tube([x,y+.15*h,z],[x+.111*s*Math.sin(a),y+.007,z+.111*s*Math.cos(a)],.036*s,bark,4,-8,.013*s)
      }
      g.detail(roots)
      const count=spreading?7:6
      for(let j=0;j<count;j++){
        const a=j*2.4+phase+(seed()-.5)*.47,dx=Math.sin(a)*wide,dz=Math.cos(a)*wide
        const r=.346+seed()*.272,level=(j/count-.58)*1.04
        const lift=crown+(level+seed()*.21)*ry
        const mid=[x+dx*r*.47,y+lift*.77,z+dz*r*.47]
        const tip=[x+dx*r,y+lift,z+dz*r]
        const lateral=[tip[0]*.77+x*.23-.24*dz,tip[1]+.15*ry,tip[2]*.77+z*.23+.24*dx]
        const stems=g.i.length
        g.tube(fork,mid,.031*s,bark,5,-8,.022*s)
        g.detail(stems,1)
        const twigs=g.i.length
        g.tube(mid,tip,.022*s,bark,4,-8,.008*s)
        g.tube(mid,lateral,.017*s,bark,4,-8,.006*s)
        g.detail(twigs)
        const warmth=seed(),color=bloom?tone:mix(tone,'#b5c863',.15*warmth)
        for(let k=0;k<6;k++){
          const p=k<2?lateral:tip
          const elevation=(seed()-.5)*1.83,b=a+k*1.97
          const extent=(.463+seed()*.215)*wide
          const hue=shade(color,(.597+level*.53+.412*seed())*(k===5?1.36:1))
          const leaves=g.i.length
          shoot(b,elevation,p[0]+.09*wide*Math.sin(b),p[1]+(.04+.29*seed())*ry,p[2]+.09*wide*Math.cos(b),
            extent,extent*(.97+.32*seed()),hue)
          if(k===2||k===3||k===4)g.detail(leaves,1)
        }
      }
      for(let k=0;k<9;k++){
        const a=k*2.4+phase
        shoot(a,(seed()-.5)*1.32,x+Math.sin(a)*.184*wide,y+crown+ry*(k%3-.96)*.34,z+Math.cos(a)*.184*wide,
          wide*.873,ry*1.24,shade(tone,.57+.22*seed()))
      }
    }
    // Independent branch planes wrap the crown; none turns to face the camera.
    for(let layer=0;layer<4;layer++){
      const count=(wild?[5,5,4,3]:[2,3,5,5])[layer],e=[-.43,.14,.67,1.02][layer]
      for(let j=0;j<count;j++){
        const a=phase+j*TAU/count+layer*1.38+(seed()-.5)*.35
        const r=[.49,.56,.419,.167][layer]*wide*(.72+seed()*.49)
        const cy=y+crown+([-.464,.065,.524,.733][layer]+(seed()-.5)*.23)*ry
        const color=shade(tone,(.72+.19*layer)*(.83+seed()*.36))
        shoot(a,e+(seed()-.5)*.52,x+Math.sin(a)*r,cy,z+Math.cos(a)*r,
          wide*((wild?.827:.66)+seed()*.245),(.864+seed()*.31)*ry,color)
      }
    }
  }
}
export function tuft(g,x,y,z,size,angle,variant){
  for(const turn of [angle,angle+PI*.5]){
    const dx=Math.cos(turn)*size*.57,dz=Math.sin(turn)*size*.57
    g.face([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+size,z+dz],[x-dx,y+size,z-dz],0xffffff,-37-variant,.5)
  }
}
export function lamp(g,x,y,z,yaw=0,s=1){
  let q='#40555a'
  const l=2.02*s,b=.32*s
  g.cyl(x,y,z,.064*s,.17*s,q,8,.055*s,23)
  g.cyl(x,y+.156*s,z,.048*s,.14*s,'#4d595a',8,.041*s,23)
  g.cyl(x,y+.243*s,z,.034*s,l-.244*s,q,8,.021*s,23)
  let dir=[Math.sin(yaw),Math.cos(yaw)]
  g.beam([x,y+l-.263*s,z],[x+.286*s*dir[0],y+l+.025*s,z+.286*s*dir[1]],.026*s,q,23)
  g.box(x+b*dir[0]*.56,y+l-.02,z+b*dir[1]*.56,.114*s,.068*s,b*1.7,q,yaw,23)
  g.glow(x+b*dir[0],y+l-.07,z+b*dir[1],.79*s)
  g.emit('lamp',x+b*dir[0],y+l-.088,z+b*dir[1],...dir)
  g.glow(x+b*dir[0]*1.8,Math.max(.04,y+.078),z+b*dir[1]*1.8,2.14*s,0)
  g.box(x+b*dir[0],y+l-.07,z+b*dir[1],.14*s,.06*s,b*.8,'#fff1ac',yaw,3)
}
export function stripes(g,x,y,z,w,d,col,yaw=0,fx=0){
  let c=Math.cos(yaw),s=Math.sin(yaw)
  let p=(u,v)=>[x+c*u+s*v,y,z-s*u+c*v]
  g.face(p(-w/2,d/2),p(w/2,d/2),p(w/2,-d/2),p(-w/2,-d/2),col,fx)
}
