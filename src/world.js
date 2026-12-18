import * as T from 'three'
import {WATER,sky,bay,ferry} from './bay.js'
import {surfaces} from './materials.js'
import {Geo,canopy,tuft,shade,mix} from './geo.js'
import {PI,TAU,random,islands,land,south,north,isRoad,catalog,path,nearest,distanceLot} from './plan.js'

export const clock={value:0},lights={value:0},haze={value:new T.Color('#bfe1e9')}
export const cityMat=phone=>surfaces(clock,lights,phone)
// Index tiles reference shared positions, colours and normals. The normal
// frustum test can then cull entire coast sections and stands of trees.
function tile(g,mat,ids,cast){
  const geometry=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(g.attributes))geometry.setAttribute(name,attr)
  geometry.setIndex(ids)
  const box=new T.Box3(),v=new T.Vector3()
  for(const id of ids)box.expandByPoint(v.fromBufferAttribute(g.attributes.position,id))
  geometry.boundingBox=box.expandByScalar(.085)
  geometry.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const mesh=new T.Mesh(geometry,mat)
  mesh.castShadow=cast;mesh.receiveShadow=true
  if(cast&&mat?.userData?.depth)mesh.customDepthMaterial=mat.userData.depth
  return mesh
}
export function ground(mat){
  const g=new Geo(),rng=random(9)
  for(let poly of islands){
    let V=poly.map(([x,z])=>new T.Vector2(x,z))
    for(let tri of T.ShapeUtils.triangulateShape(V,[])){
      let [a,b,c]=tri.map(i=>[poly[i][0],0,poly[i][1]])
      g.tri(a,c,b,'#9dc771',-2)
    }
    for(let i=0;i<poly.length;i++){
      let a=poly[i],b=poly[(i+1)%poly.length]
      let p=(u,y)=>[a[0]+(b[0]-a[0])*u,y,a[1]+(b[1]-a[1])*u]
      let l=Math.hypot(a[0]-b[0],a[1]-b[1]),count=Math.ceil(l/2)
      g.face(p(0,-1.72),p(1,-1.72),p(1,.01),p(0,.01),'#958e80',28,.22)
      for(let j=0;j<count;j++){
        const q=p(j/count,0)
        g.beam(p(j/count,-.042),p((j+1)/count,-.042),.39,'#e4d6b5',0,.125)
        g.beam(p(j/count,-.37),p((j+1)/count,-.37),.081,'#afa999',0,.13)
        g.cyl(q[0],-1.55,q[2],.095,1.52,'#bcb399',6)
        if(j%2===0&&i%2===0)g.cyl(q[0],0,q[2],.078,.17,'#525b55',7)
      }
    }
  }
  const sectors=new Map(),coast=g.i.length
  hills(g)
  const base=g.geometry(true),root=new T.Group()
  for(let i=0;i<g.i.length;i+=3){
    const j=g.i[i],x=g.p[j*3],z=g.p[j*3+2]
    const key=i>=coast?('hill'+Math.floor(Math.atan2(z,x)*2)):
      g.f[j]===-2?'land':Math.floor(x/52)+','+Math.floor(z/52)
    if(!sectors.has(key))sectors.set(key,[])
    sectors.get(key).push(j,g.i[i+1],g.i[i+2])
  }
  for(const indices of sectors.values())root.add(tile(base,mat,indices,false))
  return root
}
export function grove(mat){
  const rng=random(1199),g=new Geo()
  const plots=[]
  let offset=0
  const plot=(x,z,r)=>{
    plots.push({x,z,r,offset,count:g.i.length-offset})
    offset=g.i.length
  }
  // Reserve the central city for planting by hand. Hide wild trees where the player builds.
  for(let i=0;i<1950;i++){
    let x=rng()*190-93,z=rng()*148-65
    if(!land(x,z))continue
    if(x>-54&&x<31&&z>-45&&z<53)continue
    if(x>28&&x<39&&z>-24&&z<12&&rng()<.72)continue
    if(Math.cos(x*.49+z*.35)+Math.sin(z*.36)*.5+rng()<.28)continue
    const s=.54+rng()*.96
    canopy(g,x,.005,z,rng()<.33?'pine':'tree',rng,s,true)
    plot(x,z,1.05)
  }
  meadow(g,rng,plot)
  return vegetation(g,plots,mat)
}
export const makeSky=mat=>sky(haze,lights,clock,mat.userData)
export const ocean=mat=>bay(haze,lights,clock,mat.userData)
export const boat=ferry
// Reflect only above-water geometry into a half-resolution texture. The oblique
// clipping plane keeps the sea bed and submerged camera side out of the image.
export function reflection(renderer,scene,cam,sea,sky,phone=false) {
  const eye=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(phone?384:720,phone?256:480,{depthBuffer:true})
  const u=sea.material.uniforms
  const plane=new T.Plane(new T.Vector3(0,1,0),-WATER)
  const clip=new T.Vector4(),q=new T.Vector4()
  const direction=new T.Vector3(),p=new T.Plane()
  return function(fine){
    const long=phone?(fine?576:384):(fine?1080:720)
    // Match portrait and landscape orientation without reallocating during
    // small viewport changes such as a mobile browser toolbar sliding away.
    const short=long*2/3
    target.setSize(cam.aspect<1?short:long,cam.aspect<1?long:short)
    eye.position.copy(cam.position);eye.position.y=2*WATER-eye.position.y
    // A passenger may be looking out the side window or around a bend.
    // Reflect the live camera basis, including pitch and roll.
    cam.getWorldDirection(direction);direction.y*=-1
    eye.up.setFromMatrixColumn(cam.matrixWorld,1);eye.up.y*=-1
    eye.lookAt(direction.add(eye.position))
    eye.updateMatrixWorld();eye.projectionMatrix.copy(cam.projectionMatrix)
    p.copy(plane).applyMatrix4(eye.matrixWorldInverse)
    clip.set(p.normal.x,p.normal.y,p.normal.z,p.constant)
    const a=eye.projectionMatrix.elements
    q.set((Math.sign(clip.x)+a[8])/a[0],(Math.sign(clip.y)+a[9])/a[5],-1,(1+a[10])/a[14])
    clip.multiplyScalar(2/clip.dot(q))
    a[2]=clip.x;a[6]=clip.y;a[10]=clip.z+1;a[14]=clip.w
    u.projection.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    u.mirror.value=target.texture;u.reflecting.value=1
    sea.visible=false
    renderer.setRenderTarget(target)
    sky.position.copy(eye.position);renderer.render(scene,eye)
    renderer.setRenderTarget(null);sea.visible=true;sky.position.copy(cam.position)
  }
}
// A coastal mountain range outside the building area. Its crest and shoreline
// are shared by adjacent triangles, including where a ridge descends to the bay.
function hills(g){
  const rng=random(234)
  for(let j=0;j<2;j++){
    let lines=[]
    for(let i=0;i<344;i++){
      const a=TAU*i/344
      let s=Math.sin(a),c=Math.cos(a)
      const radius=152+j*48+7*Math.sin(7*a)+5*Math.cos(15*a)+2*Math.cos(33*a)
      const elevation=(.58+.19*Math.cos(a*9)+.16*Math.sin(a*17)+.07*Math.sin(a*35)+.05*Math.cos(a*47)+rng()*.116)*(j?37:17)
      const row=[]
      for(let k=0;k<9;k++){
        let r=radius-17+k*5+rng()*1.8
        const y=-2.1+Math.pow(Math.sin(PI*k/8),1.4)*elevation*(.93+rng()*.15)
        row.push([s*r,y,c*r])
      }
      lines.push(row)
    }
    for(let i=0;i<lines.length;i++){
      const a=lines[i],b=lines[(i+1)%lines.length]
      for(let k=0;k<8;k++){
        const fill=mix(j?'#68878a':'#407866',j?'#abbac2':'#90b07c',Math.min(1,k/6+rng()*.16))
        g.tri(a[k],b[k],b[k+1],fill,27);g.tri(a[k],b[k+1],a[k+1],fill,27)
      }
    }
  }
}

function meadow(g,rng,plot){
  for(let i=0;i<205;i++){
    const x=rng()*95-54,z=rng()*85-39
    const v=Math.sin(x*.26+z*.29)*Math.cos(z*.17)
    if(!land(x,z)||v<.04)continue
    for(let j=0;j<3;j++){
      const u=x+2.3*(rng()-.5),b=z+2.3*(rng()-.5)
      if(!land(u,b))continue
      if(j===0||v>.5)canopy(g,u,.01,b,rng()>.74?'pine':'tree',rng,.71+rng()*.74,true)
      else g.gem(u,.37,b,.7,.48,.75,'#78a546',-1)
    }
    plot(x,z,1.84)
  }
  for(let i=0;i<1320;i++){
    const x=rng()*102-56,z=rng()*84-43
    if(!land(x,z))continue
    const bloom=rng()<.24
    for(let j=0;j<7;j++){
      const u=x+(rng()-.5)*.93,v=z+(rng()-.5)*.61,h=.08+rng()*.15
      if(j%2===0)tuft(g,u,.002,v,h*1.52,x+v*19,(i+j/2)%2+(bloom&&j<3?2:0))
    }
    plot(x,z,.37)
  }
}

// Keep immutable vertex buffers. Only a changed footprint is tested again.
// A draw range over the filtered index buffer restores the same meadow on undo.
function vegetation(g,plots,mat){
  const forest=new T.Group(),base=g.geometry(true,false),parts=new Map()
  // Plot offsets are in construction order, before detail grouping.
  const indices=base.index.array,cache=new Map()
  plots.forEach(({x,z,offset,count},i)=>{
    const key=Math.floor(x/38)+','+Math.floor(z/38)
    if(!parts.has(key))parts.set(key,{ids:[],plots:[]})
    const part=parts.get(key)
    part.plots.push(i)
    for(let j=offset;j<offset+count;j++)part.ids.push(indices[j])
  })
  for(const part of parts.values()){
    const mesh=tile(base,mat,part.ids,true)
    part.geometry=mesh.geometry
    part.mask=new Uint8Array(part.plots.length).fill(255)
    part.geometry.index.setUsage(T.DynamicDrawUsage)
    forest.add(mesh)
    delete part.ids
  }
  forest.userData.refresh=list=>{
    const blocked=new Uint8Array(plots.length)
    const ids=new Set()
    for(const o of list){
      ids.add(o.id)
      const key=[o.kind,o.w,o.d,o.x,o.z,o.u,o.v,o.bend,o.yaw].join('|')
      let entry=cache.get(o.id)
      if(entry?.key!==key){
        const overlaps=[]
        const route=isRoad(o)?path(o,1.6):null
        const w=route?catalog[o.kind][2]*.5:Math.hypot(o.w,o.d)*.5
        const padding=route?Math.abs(o.bend)+w:w
        const x1=Math.min(o.x,o.u??o.x)-padding,x2=Math.max(o.x,o.u??o.x)+padding
        const z1=Math.min(o.z,o.v??o.z)-padding,z2=Math.max(o.z,o.v??o.z)+padding
        for(let i=0;i<plots.length;i++){
          const p=plots[i]
          if(p.x<x1-p.r||p.x>x2+p.r||p.z<z1-p.r||p.z>z2+p.r)continue
          if(route?nearest(p,route).dist<p.r+w:distanceLot(p,o)<p.r)overlaps.push(i)
        }
        entry={overlaps,key};cache.set(o.id,entry)
      }
      for(let i of entry.overlaps)blocked[i]=1
    }
    for(let i of cache.keys())if(!ids.has(i))cache.delete(i)
    for(const {geometry,plots:group,mask} of parts.values()){
      if(!group.some((index,j)=>blocked[index]!==mask[j]))continue
      let cursor=0
      for(let j=0;j<group.length;j++){
        const i=group[j]
        mask[j]=blocked[i]
        if(blocked[i])continue
        const {offset,count}=plots[i]
        geometry.index.array.set(indices.subarray(offset,offset+count),cursor)
        cursor+=count
      }
      geometry.setDrawRange(0,cursor)
      geometry.index.needsUpdate=true
    }
  }
  return forest
}
