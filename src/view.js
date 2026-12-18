import {staticView} from './detail.js'
import {waterVisibility} from './bay.js'
import {mobileResolution,qualityNames,qualitySetting,qualityKey} from './mobile.js'
import {trafficView} from './traffic-view.js'
import {streetSun} from './street-sun.js'
import {paving} from './paving.js'
import {illuminate,headlights,streetShadows} from './lighting.js'
import * as T from 'three'
import {Geo,remove} from './geo.js'
import {building} from './building.js'
import {prop} from './props.js'
import {ground,grove,makeSky,ocean,cityMat,lights,haze,clock,reflection,boat} from './world.js'
import {routeShape,deck} from './network.js'
import {createStreets} from './roads.js'
import {isRoad,isBlock,PI,point,clamp} from './plan.js'

export const mood=[
  ['晴昼','#cee6ee','#ffdfb1',3.97,'#d0e8ff','#dfd4ce',1.186,0,[-51,42,-19]],
  ['黄昏','#ffe0ba','#ffb361',2.99,'#ffd7d1','#dfbbbb',1.53,.36,[-55,26,10]],
  ['夜景','#465477','#acc7ff',.52,'#89a9ed','#907caa',.73,1,[-29,42,36]]
]
const vec=(p,h=0)=>new T.Vector3(p.x,h,p.z)
function softContact(){
  const cvs=document.createElement('canvas');cvs.width=cvs.height=128
  const ctx=cvs.getContext('2d'),r=ctx.createRadialGradient(64,64,0,64,64,64)
  r.addColorStop(0,'rgba(26,42,35,.67)');r.addColorStop(.48,'rgba(33,50,56,.43)');r.addColorStop(1,'rgba(41,55,49,0)')
  ctx.fillStyle=r;ctx.fillRect(0,0,128,128)
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(cvs),transparent:true,opacity:.84,depthWrite:false})
}
export function model(o,mat){
  const root=new T.Group()
  root.position.set(o.x,0,o.z);root.rotation.y=o.yaw
  root.userData.id=o.id
  let g=new Geo()
  if(isBlock(o)){building(g,o);root.userData.footprint={w:o.w,d:o.d}}
  else prop(g,o,root,mat)
  if(g.core)root.userData.core=g.core
  root.add(g.mesh(mat))
  if(g.glass){
    const pane=g.glass.mesh(mat?.userData?.storeGlass||mat,false)
    pane.userData.storeGlass=true
    root.add(pane)
  }
  return root
}
export class World{
  constructor(canvas){
    const phone=window.matchMedia('(pointer:coarse)').matches
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
    const r=this.renderer
    this.quality=qualitySetting()
    r.shadowMap.enabled=true
    r.shadowMap.type=T.PCFShadowMap
    r.shadowMap.autoUpdate=false
    this.phone=phone
    this.scene=new T.Scene()
    this.staticView=staticView(this)
    this.scene.fog=new T.FogExp2(0xd3edf1,.0034)
    this.cam=new T.PerspectiveCamera(35,1,.2,650)
    this.perspective=this.cam
    this.mapCam=new T.OrthographicCamera(-1,1,1,-1,.1,280)
    this.flat=false
    this.target=new T.Vector3()
    this.mat=cityMat(phone);this.nightField=this.mat.userData.nightField;this.contact=softContact()
    this.ghost=new T.MeshBasicMaterial({color:'#e15c45',transparent:true,opacity:.54,side:T.DoubleSide,depthWrite:false})
    this.sun=new T.DirectionalLight()
    this.hemi=new T.HemisphereLight()
    const sun=this.sun
    sun.castShadow=true;sun.shadow.mapSize.setScalar(phone?1536:3072)
    Object.assign(sun.shadow.camera,{left:-56,right:56,top:56,bottom:-56,near:.5,far:200})
    sun.shadow.bias=-.00024;sun.shadow.normalBias=.027;sun.shadow.radius=2.45
    this.sky=makeSky(this.mat);this.sea=ocean(this.mat)
    this.scene.add(this.sun,this.sun.target,this.hemi,this.sky,this.sea,ground(this.mat))
    this.boats=[boat(this.mat,0,this.sea),boat(this.mat,1,this.sea)]
    this.scene.add(...this.boats)
    this.objects=new Map()
    this.badge=new T.Group()
    this.scene.add(this.badge)
    this.accent=new T.MeshBasicMaterial({color:'#23ebbb',depthTest:true,depthWrite:false,transparent:true,opacity:.92,side:T.DoubleSide})
    this.danger=new T.MeshBasicMaterial({color:'#ff6248',depthTest:false,transparent:true,opacity:.95,side:T.DoubleSide})
    this.guides=new T.GridHelper(40,40,'#eaffdf','#f7fffb')
    this.guides.material.transparent=true;this.guides.material.opacity=.29;this.guides.material.depthWrite=false
    this.guides.visible=false
    this.scene.add(this.guides)
    this.reflect=reflection(r,this.scene,this.cam,this.sea,this.sky,phone)
    this.waterVisible=waterVisibility(r,this.sea)
    this.lastPose=new T.Matrix4()
    this.lastMirror=-Infinity
    this.ray=new T.Raycaster()
    this.home();this.lighting(0);this.resize()
    this.frame=0
  }
  home(empty=false){
    const portrait=innerWidth/innerHeight<.88
    this.target.set(empty?0:portrait?10:1,empty?0:portrait?5:5.9,empty?4:portrait?4:2)
    this.yaw=portrait&&!empty?.405:-.595
    this.pitch=empty?.84:portrait?.56:.473
    this.radius=empty?62:portrait?102:82
    this.camera()
  }
  lighting(idx){
    const [,sky,sun,intensity,l1,l2,skyI,windows,dir]=mood[idx]
    this.mood=idx
    haze.value.set(sky);this.scene.fog.color.copy(haze.value)
    this.scene.fog.density=[.00235,.0027,.00305][idx]
    this.sun.color.set(sun);this.sun.intensity=intensity
    this.hemi.color.set(l1);this.hemi.groundColor.set(l2);this.hemi.intensity=skyI
    lights.value=windows
    this.dir=new T.Vector3(...dir).normalize().multiplyScalar(99)
    this.mat.userData.sun.value.copy(this.dir).normalize()
    this.updateSun()
  }
  updateSun(){
    if(!this.dir)return
    const scale=clamp(this.radius*.69,18,92)
    const cam=this.sun.shadow.camera
    Object.assign(cam,{left:-scale,right:scale,top:scale,bottom:-scale})
    cam.updateProjectionMatrix()
    this.sun.target.position.set(this.target.x,0,this.target.z)
    this.sun.position.copy(this.sun.target.position).add(this.dir)
    this.renderer.shadowMap.needsUpdate=true
    this.dirty=true
  }
  setQuality(mode){
    if(!Object.hasOwn(qualityNames,mode)||mode===this.quality)return
    this.quality=mode
    try{localStorage.setItem(qualityKey,mode)}catch{}
    this.resizeBuffer()
    this.refreshMirror=true
  }
  resizeBuffer(){
    const prev=this.resolution
    if(!prev||prev.width!==innerWidth||prev.height!==innerHeight||prev.dpr!==devicePixelRatio||prev.mode!==this.quality){
      this.resolution=mobileResolution(devicePixelRatio,innerWidth,innerHeight,this.quality,this.phone)
    }
    this.renderer.setDrawingBufferSize(innerWidth,innerHeight,this.resolution.scale())
  }
  resize(){
    this.resizeBuffer()
    this.cam.aspect=innerWidth/innerHeight;this.cam.updateProjectionMatrix()
    this.camera()
  }
  overhead(flat){
    if(this.flat===flat)return
    if(flat){
      this.saved={yaw:this.yaw,pitch:this.pitch,height:this.target.y}
      this.yaw=0;this.pitch=PI/2;this.target.y=0
      this.cam=this.mapCam
    }else{
      this.yaw=this.saved.yaw;this.pitch=this.saved.pitch;this.target.y=this.saved.height
      this.cam=this.perspective
    }
    this.flat=flat
    this.resize();this.updateSun()
  }
  mapBounds(aspect,extra=1){
    const y=this.radius*Math.tan(35*PI/360)*extra
    Object.assign(this.cam,{left:-y*aspect,right:y*aspect,top:y,bottom:-y,aspect})
    this.cam.updateProjectionMatrix()
  }
  camera(){
    this.pitch=this.flat?PI/2:clamp(this.pitch,.135,1.49);this.radius=clamp(this.radius,8,224)
    const h=this.radius*Math.cos(this.pitch),v=this.radius*Math.sin(this.pitch)
    this.target.x=clamp(this.target.x,-96,107)
    this.target.z=clamp(this.target.z,-77,94)
    this.target.y=clamp(this.target.y,0,32)
    if(this.flat){
      this.mapBounds(innerWidth/innerHeight)
      this.target.y=0
      this.cam.position.set(this.target.x,73,this.target.z)
      this.cam.up.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw))
    }else this.cam.position.set(h*Math.sin(this.yaw),v,h*Math.cos(this.yaw)).add(this.target)
    this.cam.lookAt(this.target);this.cam.updateMatrixWorld();this.sky.position.copy(this.cam.position)
    if(Math.hypot(this.sun.target.position.x-this.target.x,this.sun.target.position.z-this.target.z)>Math.max(10,this.radius*.23)||Math.abs(this.sun.shadow.camera.right-clamp(this.radius*.69,18,92))>Math.max(3,this.radius*.17))this.updateSun()
    this.dirty=true
    this.onCamera?.()
  }
  screen(o,y=0){
    let p=vec(o,y).project(this.cam)
    return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,hidden:p.z>1||p.z< -1}
  }
  setRay(x,y){
    this.ray.setFromCamera({x:x*2/innerWidth-1,y:1-2*y/innerHeight},this.cam)
    return this.ray
  }
  at(x,y,h=0){
    const ray=this.setRay(x,y).ray
    if(ray.direction.y>=-.001)return null
    let p=ray.at((h-ray.origin.y)/ray.direction.y,new T.Vector3())
    return {x:p.x,z:p.z}
  }
  pick(x,y){
    const ray=this.setRay(x,y)
    const hits=[],near=new T.Vector3(),queue=[]
    for(const root of this.objects.values()){
      const bounds=root.userData.bounds
      if(!ray.ray.intersectBox(bounds,near))continue
      queue.push({root,d:bounds.containsPoint(ray.ray.origin)?0:near.distanceTo(ray.ray.origin)})
    }
    queue.sort((a,b)=>a.d-b.d)
    let best=null
    for(const {root,d} of queue){
      if(best&&best.distance<=d)break
      hits.length=0
      ray.intersectObject(root,true,hits)
      if(hits.length&&(!best||hits[0].distance<best.distance))
        best={id:root.userData.id,hit:hits[0].point,distance:hits[0].distance}
    }
    return best
  }
  sync(list){
    if(this.newBuildings){
      for(const {mesh} of this.newBuildings)mesh.scale.y=1
      this.newBuildings=[]
    }
    this.preview(null)
    this.mat.userData.skyline.sync(list)
    const prev=this.objects
    const roads=list.filter(isRoad)
    let signature=JSON.stringify(roads),newRoads=signature!==this.roadKey
    let ways=newRoads?new Map(createStreets(roads,this.mat,false,prev).map(m=>[m.userData.id,m])):null
    this.roadKey=signature
    let next=new Map()
    for(let o of list){
      let key=JSON.stringify(o),old=prev.get(o.id)
      let m=isRoad(o)?(newRoads?ways.get(o.id):old):old?.userData.key===key?old:model(o,this.mat)
      m.userData.key=key;next.set(o.id,m)
      if(old!==m){
        this.scene.add(m)
        m.updateMatrixWorld()
        // Only static road geometry is selectable. Never include moving buses
        // or walkers in the bounds, otherwise they steal nearby clicks.
        m.userData.bounds=new T.Box3().setFromObject(isRoad(o)?m.children[0]:m).expandByScalar(.07)
        m.traverse(c=>{if(c.geometry&&!c.geometry.boundingBox)c.geometry.computeBoundingBox()})
      }
    }
    for(let [id,m] of prev)if(next.get(id)!==m)remove(m)
    this.objects=next
    this.staticView.sync(next)
    if(newRoads){
      if(this.headlamps){this.headlamps.material.dispose();remove(this.headlamps)}
      if(this.streetShade){this.streetShade.material.dispose();remove(this.streetShade)}
      this.trafficView?.dispose()
      this.trafficView=trafficView(next,this.mat)
      if(this.trafficView)this.scene.add(this.trafficView.root)
      this.streetSun?.dispose()
      this.streetSun=streetSun(next,this.mat.userData.streetSun,clock,this.phone)
      this.streetShade=streetShadows(next)
      if(this.streetShade)this.scene.add(this.streetShade)
      this.headlamps=headlights(next,lights,this.nightField.uniforms.lightReach,this.nightField)
      if(this.headlamps)this.scene.add(this.headlamps)
    }
    const sites=list.filter(o=>!isRoad(o))
    for(const o of roads)sites.push(...(next.get(o.id).userData.bases||[]))
    if(this.contacts)this.contacts.count=0
    if(sites.length){
      if(!this.contacts||this.contacts.instanceMatrix.count<sites.length){
        if(this.contacts)remove(this.contacts)
        this.contacts=new T.InstancedMesh(new T.PlaneGeometry(1,1),this.contact,Math.max(128,sites.length*2))
        this.contacts.frustumCulled=false;this.contacts.raycast=()=>{}
        this.scene.add(this.contacts)
      }
      const transform=new T.Object3D()
      this.contacts.count=sites.length
      sites.forEach((o,i)=>{
        const a=isBlock(o)?1.73:2
        transform.position.set(o.x,o.level||.031,o.z)
        transform.rotation.set(-PI/2,o.yaw,0,'YXZ')
        transform.scale.set(o.w*a,o.d*a,1)
        transform.updateMatrix()
        this.contacts.setMatrixAt(i,transform.matrix)
      })
      this.contacts.instanceMatrix.needsUpdate=true
    }
    if(this.glow){this.glow.material.dispose();remove(this.glow)}
    this.nightField.sync(next)
    this.glow=illuminate(next,lights,clock,this.nightField.uniforms.lightReach);this.scene.add(this.glow)
    const wild=list
    let key=JSON.stringify(wild.map(o=>[o.kind,o.x,o.z,o.u,o.v,o.bend,o.w,o.d,o.yaw]))
    if(this.wildKey!==key){
      if(!this.forest){this.forest=grove(this.mat);this.scene.add(this.forest)}
      this.wildKey=key
      if(this.paths)remove(this.paths)
      this.paths=paving(wild,this.mat)
      if(this.paths)this.scene.add(this.paths)
      this.forest.userData.refresh(this.paths?wild.concat(this.paths.userData.masks):wild)
    }
    this.renderer.shadowMap.needsUpdate=true;this.dirty=true
  }
  preview(o,bad=false){
    const key=JSON.stringify(o)+bad
    if(key===this.lastPreview)return
    this.lastPreview=key
    const reuse=o&&!isRoad(o)?JSON.stringify({...o,x:0,z:0,yaw:0}):null
    if(reuse&&this.shapeKey===reuse&&this.candidate){
      const m=this.candidate
      m.position.set(o.x,0,o.z);m.rotation.y=o.yaw
      if(bad!==this.wasBad)m.traverse(c=>{if(c.material)c.material=bad?this.ghost:c.userData.shelter?this.mat.userData.shelter:c.userData.storeGlass?this.mat.userData.storeGlass:this.mat})
      this.wasBad=bad
      return
    }
    this.shapeKey=reuse
    this.wasBad=bad
    if(this.candidate){
      let m=this.objects.get(this.candidate.userData.id);if(m)m.visible=true
      remove(this.candidate);this.candidate=null
    }
    if(o){
      let m=this.objects.get(o.id);if(m)m.visible=false
      const material=bad?this.ghost:this.mat
      this.candidate=isRoad(o)?createStreets([o],material,true)[0]:model(o,material)
      this.scene.add(this.candidate)
    }
  }
  outline(o,error=false){
    const key=JSON.stringify(o)+error
    if(key===this.outlineKey)return
    this.outlineKey=key
    for(let c of [...this.badge.children])remove(c)
    if(!o)return
    const g=new Geo()
    if(isRoad(o)){
      const route=routeShape(o),pts=route.pts,w=route.width/2
      for(let s of [-1,1]){
        const p=q=>[q.x+q.tz*s*w,.19+deck(route,q.s),q.z-q.tx*s*w]
        for(let i=1;i<pts.length;i++)g.beam(p(pts[i-1]),p(pts[i]),.09)
      }
    }else{
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
        const q=point(o,a*(o.w*.5+.12),b*(o.d*.5+.12));return [q.x,.19,q.z]
      })
      for(let i=0;i<4;i++){
        g.beam(corners[i],corners[(i+1)%4],.117)
        const [x,y,z]=corners[i]
        g.cyl(x,y-.035,z,.138,.1,'#ffffff',8)
      }
    }
    const line=g.mesh(error?this.danger:this.accent,false)
    line.renderOrder=15;this.badge.add(line)
  }
  grow(lots,t){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    this.newBuildings=lots.map((o,i)=>({mesh:this.objects.get(o.id),start:t+.064*i}))
  }
  updateReflection(force){
    const moved=!this.lastPose.equals(this.cam.matrixWorld)
    const changed=this.dirty||moved
    this.lastPose.copy(this.cam.matrixWorld)
    if(changed)this.refreshMirror=true
    const reflecting=this.sea.material.uniforms.reflecting
    const water=this.waterVisible(changed||this.frame%32===0)
    const fine=this.quality==='fine'
    const interval=this.phone?(fine?4:9):(fine?2:3)
    const age=this.frame-this.lastMirror
    if(this.flat||(!force&&(!water||this.quality==='speed'))){
      reflecting.value=0
      return false
    }
    return force||!reflecting.value||this.refreshMirror&&(!moved||age>=interval)||age>=(fine?18:36)
  }
  draw(t,force=false){
    if(this.newBuildings?.length){
      let done=true
      for(let {mesh,start} of this.newBuildings){
        const progress=clamp((t-start)/.42,0,1)
        mesh.scale.y=.018+.982*(1-(1-progress)**3)
        if(progress<1)done=false
      }
      if(done){this.newBuildings=[];this.renderer.shadowMap.needsUpdate=true}
      else if(this.frame%5===0)this.renderer.shadowMap.needsUpdate=true
    }
    this.glow.visible=this.mood!==0
    clock.value=t
    if(!force&&!document.hidden){
      const scale=this.resolution.sample(performance.now())
      if(scale!==this.renderer.getPixelRatio())this.renderer.setPixelRatio(scale)
    }
    const height=this.renderer.domElement.height
    for(let obj of this.objects.values()){
      obj.userData.tick?.(t)
      if(!this.trafficView)obj.userData.detail?.(this.cam,height)
    }
    this.nightField.update(this.cam,t,lights.value,this.trafficView?.cabs?.riding.value)
    const redrawWater=this.updateReflection(force)
    this.trafficView?.update(this.cam,height,redrawWater)
    this.streetSun?.render(this.renderer,this.cam,this.target,this.mat.userData.sun.value,lights.value)
    this.streetShade?.userData.tick()
    for(let boat of this.boats)boat.userData.tick(t)
    if(this.headlamps){
      this.headlamps.visible=this.mood!==0
      if(this.headlamps.visible)this.headlamps.userData.tick()
    }
    if(redrawWater){
      this.refreshMirror=false
      this.lastMirror=this.frame
      const badge=this.badge.visible
      this.badge.visible=false
      this.reflect(this.quality==='fine')
      this.badge.visible=badge
    }
    this.dirty=false
    this.renderer.render(this.scene,this.cam)
    this.frame++
  }
}
