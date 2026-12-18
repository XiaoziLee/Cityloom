import {bulbVisibility} from './halo.js'
import * as T from 'three'
import {signalColor} from './network.js'

// Each uint packs a 10-bit light row and 22 bits for blockers relevant
// to that cell. Zero ends a list. Light rows refer to a shared tail of
// actor records, so all eight lights can sample the very same moving feet.
const stride=9,slots=8,maxCasters=22
const mode={lamp:1,store:2,signal:3,head:4,tail:5}
const ranges=[0,4.75,2.45,3.35,3.72,1.27]
function dataTexture(width,height,integer=false){
  const map=integer?new T.DataTexture(new Uint32Array(width*height*4),width,height,T.RGBAIntegerFormat,T.UnsignedIntType):
    new T.DataTexture(new Float32Array(width*height*4),width,height,T.RGBAFormat,T.FloatType)
  map.generateMipmaps=false
  map.magFilter=map.minFilter=T.NearestFilter
  map.needsUpdate=true
  return map
}
const {smoothstep}=T.MathUtils
export function nightField(phone=false){
  const side=phone?34:50,capacity=phone?384:768
  const tiles=dataTexture(side*2,side,true)
  // Three consecutive texels per blocker, three records per row.
  let rows=dataTexture(stride,capacity+1+Math.ceil(capacity/3)),data=rows.image.data
  const grid=tiles.image.data,scores=new Float32Array(grid.length)
  const reach=new T.Vector4()
  const uniforms={lightTiles:{value:tiles},lightRows:{value:rows},lightReach:{value:reach},actorBase:{value:capacity+1}}
  const halos=new WeakMap()
  const lamps=[],batches=[],actors=[],parked=[]
  const nearest=new Int32Array(maxCasters),ranks=new Float32Array(maxCasters)
  const relX=new Float32Array(maxCasters),relZ=new Float32Array(maxCasters),radii=new Float32Array(maxCasters)
  const pitch=Math.ceil((side+12)/4),span=pitch*2,buckets=new Int32Array(pitch*pitch)
  const frustum=new T.Frustum(),clip=new T.Matrix4(),ball=new T.Sphere()
  let passenger=0,eye,cull=false,n=0,count=0,peak=0
  function sync(objects){
    lamps.length=0;batches.length=parked.length=0
    reach.w=0;count=n=0
    const p=new T.Vector3(),d=new T.Vector3()
    for(const root of objects.values()){
      root.updateMatrixWorld()
      root.traverse(m=>{
        if(m.userData.parked){
          const a=m.matrixWorld.elements
          parked.push({root,x:a[12],y:a[13],z:a[14],tx:a[8],tz:a[10],height:m.userData.parked.wagon?.392:.355,
            half:.544,width:.232,radius:.61,wagon:m.userData.parked.wagon,opacity:1,nod:0,rise:0})
        }
        for(const e of m.userData.emitters||[]){
          p.set(e.x,e.y,e.z).applyMatrix4(m.matrixWorld)
          d.set(e.tx,0,e.tz).transformDirection(m.matrixWorld)
          lamps.push({root,...e,x:p.x,y:p.y,z:p.z,tx:d.x,tz:d.z})
        }
      })
      const {walkers,fleet}=root.userData
      if(walkers)batches.push({root,m:walkers,human:true})
      for(const {m,row} of fleet||[]){
        if(!halos.has(m))halos.set(m,new Float32Array(4*m.instanceMatrix.count).fill(1))
        batches.push({root,m,bus:row[0].bus,wagon:row[0].wagon,glare:halos.get(m)})
      }
    }
    const needed=capacity+1+Math.ceil((batches.reduce((total,b)=>total+b.m.instanceMatrix.count,0)+parked.length)/3)
    if(needed>rows.image.height){
      rows.dispose()
      uniforms.lightRows.value=rows=dataTexture(stride,needed)
      data=rows.image.data
    }
  }
  function packActors(){
    n=0;buckets.fill(-1)
    for(const {root,m,human,bus,wagon,glare} of batches){
      if(glare)glare.fill(1)
      if(!root.visible)continue
      const a=m.instanceMatrix.array,attrs=m.geometry.attributes
      for(let i=0;i<m.count;i++){
        const k=i*16,x=a[k+12],y=a[k+13],z=a[k+14]
        if(Math.max(Math.abs(x-reach.x),Math.abs(z-reach.y))>side*.5+5)continue
        const scale=Math.sqrt(a[k+8]**2+a[k+10]**2)
        const opacity=human?1:attrs.driving.getZ(i)
        if(scale<.12||opacity<.01)continue
        const o=actors[n]||={}
        n++
        o.x=x;o.y=y;o.z=z;o.tx=a[k+8]/scale;o.tz=a[k+10]/scale
        o.id=human?0:attrs.rolling.getW(i);o.static=false;o.human=human;o.scale=scale;o.opacity=opacity
        if(human){
          const s=attrs.stride.array,j=i*4
          const l=.103*(Math.sin(s[j])+Math.sin(s[j+1]))
          const r=.103*(Math.sin(s[j+2])+Math.sin(s[j+3]))
          o.lx=x+l*a[k+8]-.026*a[k];o.lz=z+l*a[k+10]-.026*a[k+2]
          o.rx=x+r*a[k+8]+.026*a[k];o.rz=z+r*a[k+10]+.026*a[k+2]
          o.radius=Math.max(.106*scale,Math.abs(l)*scale+.06,Math.abs(r)*scale+.06)
        }else{
          o.glare=glare;o.offset=i*4;o.roll=attrs.rolling.getZ(i)
          o.bus=bus;o.wagon=wagon;o.radius=(bus?1.105:.61)*scale
          o.height=(bus?.725:wagon?.392:.355)*scale
          o.half=(bus?1.028:.542)*scale
          o.width=(bus?.287:.229)*scale
          o.rise=a[k+9]/scale
          o.brake=attrs.braking.getX(i);o.blink=attrs.driving.getX(i)
          o.tone=attrs.rolling.getW(i)%3*.5
          o.nod=attrs.rolling.getY(i)
        }
        register(o,n-1)
      }
    }
    for(const parkedCar of parked){
      if(!parkedCar.root.visible||Math.max(Math.abs(parkedCar.x-reach.x),Math.abs(parkedCar.z-reach.y))>side*.5+5)continue
      const o=actors[n]||={}
      Object.assign(o,parkedCar,{id:0,human:false,bus:false,static:true})
      register(o,n++)
    }
  }
  // A record is shared by all lights and cells. Buckets are local to this
  // camera, but the coordinates in each record stay in the world frame.
  function register(o,k){
    const {x,y,z,human}=o,base=(capacity+1)*stride*4+k*12
    data[base]=x;data[base+1]=y;data[base+2]=z
    data[base+3]=human?-o.scale:o.height
    data[base+4]=human?o.lx:o.tx;data[base+5]=human?o.lz:o.tz
    data[base+6]=human?o.rx:o.width;data[base+7]=human?o.rz:o.half
    data[base+8]=o.opacity;data[base+9]=human?0:o.rise-o.nod
    data[base+10]=human?-1:o.bus?2:o.wagon?1:0
    data[base+11]=o.radius
    const tile=Math.floor((x-reach.x+span)/4)+pitch*Math.floor((z-reach.y+span)/4)
    o.next=buckets[tile];buckets[tile]=k
  }
  function candidates(ptr,x,y,z,tx,tz,range,width,kind,owner){
    const beam=kind>=4,store=kind===2,r=store?range+width:range
    const cx=x-reach.x+span,cz=z-reach.y+span,q=r+1.15
    const x0=Math.max(0,Math.floor((cx-q)/4)),x1=Math.min(pitch-1,Math.floor((cx+q)/4))
    const z0=Math.max(0,Math.floor((cz-q)/4)),z1=Math.min(pitch-1,Math.floor((cz+q)/4))
    let total=0
    for(let row=z0;row<=z1;row++)for(let col=x0;col<=x1;col++){
      for(let k=buckets[row*pitch+col];k!==-1;k=actors[k].next){
        const o=actors[k]
        if(o===owner||o.opacity<.02)continue
        const dx=o.x-x,dz=o.z-z,d2=dx*dx+dz*dz
        if(d2>(r+o.radius)**2||Math.abs(y-o.y)>(beam?.91:2.72))continue
        const along=dx*tx+dz*tz,across=Math.abs(dx*tz-dz*tx)
        if(beam&&(along< -o.radius||across>width+.21+Math.max(0,along)*(kind===4?.38:.47)+o.radius))continue
        if(store&&(along< -o.radius||across>width+range+o.radius))continue
        // The high bits are visited first in the shader. In an extremely
        // full cell, prefer actors in the beam over those at its edge.
        const value=d2+(beam?2*across*across:0)
        let i=total
        if(i===maxCasters){
          if(value>=ranks[0])continue
          for(let a=1;a<i;a++){ranks[a-1]=ranks[a];nearest[a-1]=nearest[a]}
          i--
        }else total++
        while(i>0&&value>ranks[i-1]){ranks[i]=ranks[i-1];nearest[i]=nearest[i-1];i--}
        nearest[i]=k;ranks[i]=value
      }
    }
    for(let j=0;j<total;j++){
      const k=nearest[j],o=actors[k]
      data[ptr+j]=k
      relX[j]=o.x-x;relZ[j]=o.z-z
      // The source may move across a storefront or the pair of headlights.
      radii[j]=o.radius+(store||beam?width:0)+.045
    }
    if(total>peak)peak=total
    return total
  }
  // Reject only if every segment from the light to every point of the
  // tile misses. A half-diagonal bounds the receiver, radii include the
  // whole emitting aperture. Neighbouring tiles agree at their shared edge.
  function tileMask(total,dx,dz){
    let mask=0
    const inv=1/Math.max(.00001,dx*dx+dz*dz)
    for(let m=0;m<total;m++){
      const u=Math.max(0,Math.min(1,(relX[m]*dx+relZ[m]*dz)*inv))
      const ex=relX[m]-u*dx,ez=relZ[m]-u*dz
      const reach=radii[m]+.708
      if(ex*ex+ez*ez<=reach*reach)mask|=1<<m
    }
    return mask
  }
  function add(x,y,z,tx,tz,kind,width,state,turn=0,slope=0,power=1,owner=null){
    const range=ranges[kind],r=range+(kind===mode.store?width:0)
    const cx=x-reach.x+side*.5,cz=z-reach.y+side*.5
    if(cx< -r||cz< -r||cx>=side+r||cz>=side+r||count>=capacity)return
    if((cx-side*.5)**2+(cz-side*.5)**2>(.94*side*.5+r)**2)return
    if(cull){
      ball.center.set(x,1.45,z);ball.radius=Math.sqrt(r*r+3.7)
      if(!frustum.intersectsSphere(ball))return
    }
    if(owner&&cull){
      const dx=eye.x-x,dz=eye.z-z
      const d2=dx*dx+dz*dz
      if(d2<reach.z*reach.z&&dx*tx+dz*tz>-.16*Math.sqrt(d2)){
        const k=owner.offset+(kind===mode.head?0:2)
        const a=width*owner.tz,b=width*owner.tx,h=width*owner.roll
        const fade=1-smoothstep(Math.sqrt(d2),reach.z*.7,reach.z)
        owner.glare[k]=1-fade*(1-bulbVisibility(actors,n,owner,eye,x+a,y-h,z-b,null,0,passenger))
        owner.glare[k+1]=1-fade*(1-bulbVisibility(actors,n,owner,eye,x-a,y+h,z+b,null,0,passenger))
      }
    }
    const idx=++count,p=idx*stride*4
    data[p]=x;data[p+1]=y;data[p+2]=z;data[p+3]=kind
    data[p+4]=tx;data[p+5]=tz;data[p+6]=width;data[p+7]=state
    data[p+8]=turn;data[p+9]=slope;data[p+10]=power
    const total=data[p+11]=kind===mode.signal?0:candidates(p+12,x,y,z,tx,tz,range,width,kind,owner)
    const top=Math.min(side-1,Math.floor(cz+r)),end=Math.min(side-1,Math.floor(cx+r))
    for(let j=Math.max(0,Math.floor(cz-r));j<=top;j++){
      const dz=j+.5-cz
      for(let i=Math.max(0,Math.floor(cx-r));i<=end;i++){
        const dx=i+.5-cx
        const along=dx*tx+dz*tz,across=Math.abs(dx*tz-dz*tx)
        if(kind>=mode.head&&(along<-.71||across>1.1+Math.max(0,along)*(kind===mode.head?.43:.76)))continue
        if(kind===mode.store&&along<-.94)continue
        const lateral=kind===mode.store?Math.max(0,across-width):across
        const d2=along*along+lateral*lateral
        if(d2>(range+.71)**2)continue
        // A distant source at the edge of its falloff must not evict a
        // much closer beam when several lanes share one cell.
        const start=(j*side+i)*slots
        let k=start+slots-1
        const priority=kind===3?.15:kind===1?.72:kind===5?1.08:1
        const score=priority*power*(1-d2/(range+.72)**2)/(.46+d2+(kind>=4?lateral*lateral*4:0))
        if(scores[k]>=score)continue
        while(k>start&&scores[k-1]<score){scores[k]=scores[k-1];grid[k]=grid[k-1];k--}
        scores[k]=score;grid[k]=idx|(total?tileMask(total,dx,dz)<<10:0)
      }
    }
  }
  // The window is a point receiver, not a tiled screen fragment. Visit
  // nearby light records directly: the 8th/9th source swapping rank across
  // a tile edge must not change the driver's face. Reuse each light's
  // packed candidate list and omit the receiving car from shadow tests.
  const windowPoint=new T.Vector3()
  function cabinLight(x,y,z,out,receiver=0){
    out.set(.111,.082,.074)
    if(!count)return
    windowPoint.set(x,y,z)
    for(let i=1;i<=count;i++){
      const p=i*stride*4,kind=data[p+3]
      if(kind===3)continue
      const dx=x-data[p],dz=z-data[p+2],h=y-data[p+1]
      const along=dx*data[p+4]+dz*data[p+5],lateral=dx*data[p+5]-dz*data[p+4]
      const u=Math.abs(lateral),w=data[p+6],type=data[p+7]
      let e=0,r=1,g=.68,b=.39,shift=0
      if(kind===1){
        const d2=dx*dx+dz*dz
        if(d2>21)continue
        e=.5*(1-smoothstep(d2,.15,21))/(1+.13*h*h+.23*d2)
      }else if(kind===2){
        if(along<=0||along>2.45||u>w+2.45)continue
        shift=Math.max(-w,Math.min(w,lateral))
        e=.169*smoothstep(along,0,.37)*(1-smoothstep(along*along+(lateral-shift)**2,0,6))
        if(type===4||type===7){r=.51;g=.79;b=1}
      }else{
        const max=kind===5?1.27:2.95
        if(along<=0||along>=max||Math.abs(h)>.51||u>.48+.28*along)continue
        shift=Math.max(-w,Math.min(w,lateral))
        e=data[p+10]*smoothstep(along,0,.24)*(1-smoothstep(along,.26,max))
          *(1-smoothstep(u,.19,.48+.28*along))*(1-smoothstep(Math.abs(h),.13,.51))
        if(kind===5){e*=.112+.315*type;g=.062;b=.021}
        else {e*=.186;g=.96-.17*type;b=1.13-.52*type}
      }
      if(e<.0001)continue
      if(data[p+11]>0){
        e*=bulbVisibility(actors,data[p+11],null,windowPoint,
          data[p]+shift*data[p+5],data[p+1],data[p+2]-shift*data[p+4],data,p+12,receiver)
      }
      out.x+=r*e;out.y+=g*e;out.z+=b*e
    }
  }
  function update(camera,t,night,rideId=0){
    passenger=rideId
    count=peak=0
    const pos=eye=camera.position
    reach.set(Math.round(pos.x),Math.round(pos.z),side*.5,night>0&&!camera.isOrthographicCamera?1-smoothstep(pos.y,8,20):0)
    if(!reach.w)return
    cull=!!camera.projectionMatrix&&!!camera.matrixWorldInverse
    if(cull)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    grid.fill(0);scores.fill(0)
    packActors()
    for(let i=0;i<n;i++){
      const o=actors[i]
      if(o.human||o.static)continue
      const {x,y,z,tx,tz,bus,scale,rise,nod,blink,brake,opacity,tone}=o
      const l=(bus?1.054:.561)*scale,w=(bus?.184:.151)*scale
      const h=y+(bus?.218:.174)*scale
      add(x+l*tx,h+l*(rise-nod),z+l*tz,tx,tz,4,w,tone,blink,rise-nod,opacity,o)
      add(x-l*tx,h-l*(rise-nod),z-l*tz,-tx,-tz,5,w,brake,-blink,nod-rise,opacity,o)
    }
    for(const light of lamps){
      if(!light.root.visible)continue
      const {kind,x,y,z,tx,tz,width,phase}=light
      if(kind==='signal'){
        const color=signalColor(t,phase)
        const state=color==='green'?0:color==='amber'?1:2
        const shift=width?(1-state)*.155:0
        add(x+tz*shift,y+(width?0:(state-1)*.145),z-tx*shift,tx,tz,3,0,state)
      }else add(x,y,z,tx,tz,mode[kind],width,phase)
    }
    if(!count)reach.w=0
    tiles.needsUpdate=rows.needsUpdate=true
  }
  return {sync,update,uniforms,cabinLight,glareFor:m=>reach.w?halos.get(m):null,get maxBlockers(){return peak},dispose(){tiles.dispose();rows.dispose()},get count(){return count}}
}
