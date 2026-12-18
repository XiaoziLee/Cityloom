import {cabBatches} from './cabs.js'
import * as T from 'three'
import {WATER} from './bay.js'
import {remove,uploadInstances} from './geo.js'

// The solver owns a fixed row for every actor, even after a car turns onto
// another road. The two draw lists below only contain actors in the view.
// A passenger's clothes, car's plate and bus's route must survive compaction.
const actors=['gait','stride','driving','rolling']
function drawList(template,count,mat){
  const geo=new T.BufferGeometry()
  geo.setIndex(template.index.clone())
  for(const key of ['position','normal','color','kind','uv'])geo.setAttribute(key,template.attributes[key].clone())
  for(const key of actors){
    const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
    if(key==='driving')for(let i=0;i<count;i++)a.setZ(i,1)
    geo.setAttribute(key,a.setUsage(T.DynamicDrawUsage))
  }
  // brake, stable index in the original row, original plate prefix
  geo.setAttribute('braking',new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage))
  const mesh=new T.InstancedMesh(geo,mat,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.count=0
  mesh.raycast=()=>{}
  return mesh
}
export function trafficView(objects,mat){
  const groups=new Map(),root=new T.Group()
  function add(road,m,row){
    const car=row?.[0]
    const long=!!car?.bus
    const style=!car?'people':long?'bus'+road.userData.id%2:car.wagon?'wagon':'car'
    if(!groups.has(style))groups.set(style,{rows:[],length:0,radius:long?1.22:car?.688:.32,h:long?.41:car?.2:.236})
    const g=groups.get(style)
    const prefix=2*road.userData.id+Number(long||car?.wagon===true)
    g.rows.push({road,m,row,prefix,near:new Uint8Array(m.count)})
    g.length+=m.count
    m.visible=false
  }
  for(const road of objects.values()){
    for(const {m,row} of road.userData.fleet||[])add(road,m,row)
    if(road.userData.walkers)add(road,road.userData.walkers,null)
  }
  if(!groups.size)return null
  const phone=mat?.userData.cabin?.phone
  const cabs=mat?.userData.cabin?cabBatches(mat.userData.cabin):null
  if(cabs)root.add(cabs.root)
  for(const [style,g] of groups){
    g.style=style==='people'?-1:style==='car'?0:style==='wagon'?1:2
    const sample=g.rows[0].m
    g.channels=sample.geometry.hasAttribute('stride')?['gait','stride']:['driving','rolling']
    g.meshes=sample.userData.levels.map(geo=>{
      const m=drawList(geo,g.length,mat)
      if(sample.instanceColor)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(g.length*3),3).setUsage(T.DynamicDrawUsage)
      root.add(m)
      return m
    })
  }
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere()
  const copy=(target,source,i,j,n)=>{
    for(let k=0;k<n;k++)target.array[j*n+k]=source.array[i*n+k]
  }
  function update(camera,px,mirror=true){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const ortho=camera.isOrthographicCamera,scale=px*.5*camera.projectionMatrix.elements[5]
    cabs?.begin()
    for(const {meshes,rows,radius,h,channels,style} of groups.values()){
      for(const m of meshes)m.count=0
      bounds.radius=radius
      for(const {road,m,row,prefix,near} of rows){
        if(!road.visible)continue
        const a=m.instanceMatrix.array,src=m.geometry.attributes
        for(let i=0;i<m.count;i++){
          const k=16*i,x=a[k+12],y=a[k+13]+h,z=a[k+14]
          if(src.driving&&src.driving.getZ(i)<=0)continue
          // Include objects visible only in the reflection of the water.
          bounds.center.set(x,y,z)
          const inView=frustum.intersectsSphere(bounds)
          if(!inView){
            bounds.center.y=2*WATER-y
            if(!mirror||ortho||!frustum.intersectsSphere(bounds))continue
            bounds.center.y=y
          }
          const size=ortho?scale:scale/Math.max(.1,bounds.center.distanceTo(camera.position))
          const threshold=phone?(style<0?34:style===2?32:43):29
          near[i]=Number(size>(near[i]?threshold*.86:threshold))
          const list=meshes[1-near[i]],j=list.count++,dst=list.geometry.attributes
          copy(list.instanceMatrix,m.instanceMatrix,i,j,16)
          if(m.instanceColor)copy(list.instanceColor,m.instanceColor,i,j,3)
          dst.braking.setXYZ(j,src.braking?.getX(i)||0,i,prefix)
          for(const key of channels)copy(dst[key],src[key],i,j,4)
          if(cabs&&near[i]&&style>=0)cabs.offer(style,list,j,!ortho&&inView?size:0,row[i].visual)
        }
      }
      for(const m of meshes){
        m.visible=m.count>0
        if(!m.count)continue
        uploadInstances(m.instanceMatrix,m.count)
        if(m.instanceColor)uploadInstances(m.instanceColor,m.count)
        const a=m.geometry.attributes
        uploadInstances(a.braking,m.count)
        if(cabs&&style>=0&&m===meshes[0])uploadInstances(a.gait,m.count)
        for(const key of channels)uploadInstances(a[key],m.count)
      }
    }
    cabs?.finish()
  }
  function dispose(){
    cabs?.dispose()
    for(const {rows} of groups.values())for(const {m} of rows)m.visible=true
    remove(root)
  }
  return {root,update,dispose,cabs}
}
