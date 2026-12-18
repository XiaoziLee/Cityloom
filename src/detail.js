import * as T from 'three'

// Keep a single draw per street. Each detail level is sorted into consecutive
// spatial cells once at construction. A bend can expose several disjoint
// cells. Draw the interval between the first and last so no part is lost.
export function roadSlices(g){
  if(g.userData.slices||g.index.count<2400)return
  const boxes=g.boundingBox
  const dx=boxes.max.x-boxes.min.x,dz=boxes.max.z-boxes.min.z
  const axis=dx>dz?0:2,base=axis?boxes.min.z:boxes.min.x
  const n=Math.ceil(Math.max(dx,dz)/9)
  if(n<2)return
  const p=g.attributes.position.array,src=g.index.array
  const ends=g.userData.ends||[src.length,src.length,src.length]
  const slices=Array.from({length:n},()=>({box:new T.Box3(),sizes:[0,0,0],start:[]}))
  const which=new Uint8Array(src.length/3),q=new T.Vector3()
  for(let i=0;i<src.length;i+=3){
    const x=p[3*src[i]+axis]+p[3*src[i+1]+axis]+p[3*src[i+2]+axis]
    const bin=Math.max(0,Math.min(n-1,Math.floor((x/3-base)/9)))
    which[i/3]=bin
    const {box,sizes}=slices[bin]
    for(let l=2;l>=0&&i<ends[l];l--)sizes[l]+=3
    for(let j=0;j<3;j++)box.expandByPoint(q.fromArray(p,3*src[i+j]))
  }
  const total=ends.reduce((v,k,l)=>v+(k===ends[l+1]?0:k),0)
  const result=new src.constructor(total)
  let offset=0
  for(let l=2;l>=0;l--){
    const heads=[]
    for(const cell of slices){
      if(l===2)cell.box.expandByScalar(.12)
      if(ends[l]===ends[l+1])cell.start[l]=cell.start[l+1]
      else{
        heads.push(offset)
        cell.start[l]=offset
        offset+=cell.sizes[l]
      }
    }
    if(!heads.length)continue
    for(let i=0;i<ends[l];i+=3){
      const bin=which[i/3],k=heads[bin]
      result[k]=src[i];result[k+1]=src[i+1];result[k+2]=src[i+2]
      heads[bin]=k+3
    }
  }
  g.setIndex(new T.BufferAttribute(result,1))
  g.setDrawRange(0,src.length)
  g.userData.slices=slices.filter(s=>!s.box.isEmpty())
}

// Pixels per map unit. Use the closest point of the occupied box, not the
// building's centre, and different thresholds going in and coming out.
export function detailLevel(px,prior){
  if(px>=(prior===2?24:29))return 2
  if(px>=(prior>=1?12:15))return 1
  return 0
}

// A rectangle cut out of the front of the opaque shop core. The four side
// planes pass through the eye and its edges. A box may be rejected only if
// ALL its corners are strictly inside, behind the wall, including its base.
function wall(){
  const planes=Array.from({length:5},()=>new T.Plane())
  const point=new T.Vector3(),corners=Array.from({length:4},()=>new T.Vector3())
  function project(record,eye,near){
    const {root,core}=record
    const {x,z,w,d,top}=core
    const local=point.copy(eye).sub(root.position).applyQuaternion(record.inverse)
    const dx=local.x-x,dz=local.z-z
    const across=Math.abs(dx)*d>Math.abs(dz)*w
    const sign=Math.sign(across?dx:dz)
    const dist=across?Math.abs(dx)-w*.5:Math.abs(dz)-d*.5
    if(dist<.1||dist>24)return false
    for(let i=0;i<4;i++){
      const side=i===0||i===3?-1:1
      const c=corners[i].set(x+(across?sign:side)*(w*.5-.025),i<2?.04:top-.025,z+(across?side:sign)*(d*.5-.025))
      c.applyMatrix4(root.matrixWorld)
      if(near.distanceToPoint(c)<.01)return false
    }
    point.lerpVectors(corners[0],corners[2],.5)
    for(let i=0;i<4;i++){
      const p=planes[i].setFromCoplanarPoints(eye,corners[i],corners[(i+1)%4])
      if(p.distanceToPoint(point)<0)p.negate()
    }
    const face=planes[4].setFromCoplanarPoints(corners[0],corners[1],corners[2])
    if(face.distanceToPoint(eye)>0)face.negate()
    return true
  }
  function covers({min,max}){
    for(let i=4;i>=0;i--){
      const {normal:n,constant:k}=planes[i]
      if(k+n.x*(n.x>0?min.x:max.x)+n.y*(n.y>0?min.y:max.y)+n.z*(n.z>0?min.z:max.z)<.02)return false
    }
    return true
  }
  return {project,covers}
}

// World matrices and sun shadows use the complete mesh. Change only the
// submitted ranges, separately for the reflected camera and the main view.
export function staticView(world){
  const frustum=new T.Frustum(),vp=new T.Matrix4()
  const list=[],walls=[],hidden=[]
  const nearest=new T.Vector3()
  let wallCount=0
  function visible(box){
    if(!frustum.intersectsBox(box))return false
    for(let i=0;i<wallCount;i++)if(walls[i].covers(box))return false
    return true
  }
  function resetRange(){
    const g=this.geometry
    g.setDrawRange(0,g.userData.full)
  }
  function drawPart(){
    const g=this.geometry
    g.setDrawRange(g.userData.first,g.userData.length)
  }
  function sync(objects){
    list.length=0
    for(const root of objects.values()){
      const {bounds,route,core}=root.userData
      const mesh=root.children[0],g=mesh?.geometry
      if(!bounds||!g||(!route&&root.userData.tick))continue
      if(route)roadSlices(g)
      const {slices,ends}=g.userData
      g.userData.full=ends?.[2]??g.drawRange.count
      if(slices||ends){
        mesh.onBeforeRender=drawPart
        mesh.onAfterRender=resetRange
      }
      const pane=root.children.find(c=>c.userData.storeGlass)
      const inverse=core?root.quaternion.clone().invert():null
      list.push({root,bounds,core,inverse,pane,g,slices,ends,level:undefined})
    }
  }
  function hide(obj){hidden.push(obj);obj.visible=false}
  function begin(renderer,scene,cam){
    const mirror=cam!==world.cam,eye=cam.position
    const pixels=mirror?renderer.getRenderTarget().height:renderer.domElement.height
    const bias=world.quality==='fine'?1.28:world.quality==='speed'?.81:1
    const scale=.5*pixels*cam.projectionMatrix.elements[5]*bias
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    // Hidden shadow casters still have to be included on a sun-map refresh.
    const cull=!renderer.shadowMap.needsUpdate
    wallCount=0
    if(!mirror&&!cam.isOrthographicCamera&&eye.y<11){
      for(const entry of list){
        if(!entry.core||!entry.root.visible||entry.root.scale.y<.9999||!frustum.intersectsBox(entry.bounds))continue
        if(entry.bounds.distanceToPoint(eye)>24)continue
        const w=walls[wallCount]??=wall()
        if(w.project(entry,eye,frustum.planes[5]))wallCount++
      }
    }
    for(const item of list){
      const {root,g,bounds,ends,slices,pane}=item
      if(!root.visible)continue
      if(!visible(bounds)){
        if(cull)hide(root)
        else {g.userData.first=0;g.userData.length=g.userData.full}
        continue
      }
      let first,last
      if(slices){
        for(const s of slices)if(visible(s.box)){
          first??=s;last=s
        }
        if(!first&&cull){hide(root);continue}
      }
      const size=cam.isOrthographicCamera?scale:scale/Math.max(.1,bounds.distanceToPoint(eye))
      const level=detailLevel(size,mirror?undefined:item.level)
      if(!mirror)item.level=level
      if(pane?.visible&&item.core){
        // Opaque rear walls block the storefront from the back. Store glass
        // faces local +Z, even on buildings rotated along curved streets.
        if(cam.isOrthographicCamera||nearest.copy(eye).sub(root.position).applyQuaternion(item.inverse).z<item.core.z)hide(pane)
      }
      if(!slices&&!ends)continue
      const start=first?first.start[level]:0
      g.userData.first=start
      g.userData.length=last?last.start[level]+last.sizes[level]-start:slices?g.userData.full:ends[level]
    }
  }
  function end(){
    for(const obj of hidden)obj.visible=true
    hidden.length=0
  }
  world.scene.onBeforeRender=begin
  world.scene.onAfterRender=end
  return {sync}
}
