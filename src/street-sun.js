import * as T from 'three'
import {uploadInstances} from './geo.js'
import {deformActor} from './actor.js'

// Buildings use a cached sun map. Only the actors around the current camera
// need to be redrawn every frame. Their depth occludes direct sunlight, so a
// car under a building's shadow won't darken the same patch of road twice.
export function shadowUniforms(){
  return {trafficDepth:{value:null},trafficVP:{value:new T.Matrix4()},trafficGain:{value:0}}
}
export const shadowReceiver=`
  uniform highp sampler2DShadow trafficDepth;
  uniform mat4 trafficVP;
  uniform float trafficGain;
  float streetVisibility(vec3 p){
    if(trafficGain<=0.||p.y>1.94||p.y<-.1)return 1.;
    vec3 s=(trafficVP*vec4(p,1.)).xyz;
    float d=max(abs(s.x),abs(s.y));
    if(d>=1.||abs(s.z)>=1.)return 1.;
    s=s*.5+.5;
    s.z-=.00016;
    vec2 h=.68/vec2(textureSize(trafficDepth,0));
    float vis=.25*(texture(trafficDepth,s+vec3( h.x, h.y,0.))+
                   texture(trafficDepth,s+vec3( h.y,-h.x,0.))+
                   texture(trafficDepth,s+vec3(-h.x,-h.y,0.))+
                   texture(trafficDepth,s+vec3(-h.y, h.x,0.)));
    return 1.-trafficGain*(1.-vis)*(1.-smoothstep(.74,1.,d));
  }
`
function casterMaterial(time){
  const mat=new T.ShaderMaterial({
    colorWrite:false,side:T.DoubleSide,uniforms:{seasonTime:time},
    vertexShader:`
      uniform float seasonTime;
      attribute float kind,actorId;
      attribute vec4 gait,stride,driving,rolling;
      varying float alpha;
      void main(){
        vec3 transformed=position;
        float variety=mod(actorId,5.);
        ${deformActor}
        alpha=gait.x>=.999?1.:driving.z;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(transformed,1.);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        if(alpha<1.&&alpha<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
        gl_FragColor=vec4(1.);
      }`
  })
  return mat
}

// Compact instances by silhouette instead of submitting one draw per street.
// Only four meshes, independent of how often the user divides or joins roads.
export function streetSun(objects,uniforms,time,phone=false){
  const groups=new Map(),scene=new T.Scene()
  function collect(name,root,m){
    if(!groups.has(name))groups.set(name,{sources:[],max:0})
    const g=groups.get(name)
    g.sources.push({root,m});g.max+=m.count
  }
  for(const root of objects.values()){
    for(const {row,m} of root.userData.fleet||[]){
      const c=row[0]
      collect(c.bus?'bus':c.wagon?'wagon':'sedan',root,m)
    }
    if(root.userData.walkers)collect('walker',root,root.userData.walkers)
  }
  if(!groups.size)return null
  const mat=casterMaterial(time)
  for(const [name,g] of groups){
    const original=g.sources[0].m.userData.levels[0],geo=new T.BufferGeometry()
    geo.setIndex(original.index.clone())
    for(const k of ['position','kind'])geo.setAttribute(k,original.attributes[k].clone())
    g.attrs=name==='walker'?['stride','gait']:['driving','rolling']
    for(const key of [...g.attrs,'actorId']){
      const n=key==='actorId'?1:4
      geo.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(g.max*n),n).setUsage(T.DynamicDrawUsage))
    }
    // Make unused channels explicit. Generic vertex attribute values are
    // global state, so switching VAOs must never hide the next group.
    for(const key of ['gait','stride','driving','rolling'])if(!geo.hasAttribute(key)){
      const attr=new T.InstancedBufferAttribute(new Float32Array(g.max*4),4)
      if(key==='driving')for(let j=0;j<g.max;j++)attr.setZ(j,1)
      geo.setAttribute(key,attr)
    }
    const m=new T.InstancedMesh(geo,mat,g.max)
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    g.mesh=m;scene.add(m)
  }
  const size=phone?768:1536
  const depth=new T.DepthTexture(size,size)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthTexture:depth})
  const eye=new T.OrthographicCamera(-1,1,1,-1,.1,88)
  const center=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3()
  const {trafficGain,trafficVP,trafficDepth}=uniforms
  let count=0
  function update(cam,aim,sun,night){
    count=0;trafficGain.value=0
    const distance=cam.position.distanceTo(aim)
    if(night>=1||distance>=57||cam.isOrthographicCamera)return
    const half=T.MathUtils.clamp(8+.49*distance,9,26)
    center.set(aim.x,.46,aim.z)
    u.crossVectors(eye.up,sun).normalize()
    v.crossVectors(sun,u).normalize()
    // Keep the projection anchored to texel centres while the camera pans.
    const pitch=2*half/size
    for(const axis of [u,v]){
      const coord=center.dot(axis)
      center.addScaledVector(axis,Math.round(coord/pitch)*pitch-coord)
    }
    Object.assign(eye,{left:-half,right:half,top:half,bottom:-half})
    eye.position.copy(center).addScaledVector(sun,44)
    eye.lookAt(center);eye.updateProjectionMatrix();eye.updateMatrixWorld()
    trafficVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
    for(const {sources,mesh,attrs} of groups.values()){
      const dst=mesh.geometry.attributes
      let n=0
      for(const {root,m} of sources){
        if(!root.visible)continue
        const a=m.instanceMatrix.array,src=m.geometry.attributes
        for(let i=0;i<m.count;i++){
          const k=16*i,x=a[k+12]-center.x,y=a[k+13]-center.y,z=a[k+14]-center.z
          if(Math.abs(u.x*x+u.z*z)>half+1.4||Math.abs(v.x*x+v.y*y+v.z*z)>half+1.4)continue
          if(src.driving&&src.driving.getZ(i)<.002)continue
          mesh.instanceMatrix.array.set(a.subarray(k,k+16),16*n)
          dst.actorId.setX(n,i)
          for(const key of attrs)dst[key].array.set(src[key].array.subarray(i*4,i*4+4),n*4)
          n++
        }
      }
      mesh.count=n;mesh.visible=n>0;count+=n
      if(!n)continue
      uploadInstances(mesh.instanceMatrix,n)
      uploadInstances(dst.actorId,n)
      for(const key of attrs)uploadInstances(dst[key],n)
    }
    if(count)trafficGain.value=.94*(1-T.MathUtils.smoothstep(distance,29,57))
  }
  function render(renderer,cam,aim,sun,night){
    update(cam,aim,sun,night)
    if(!count)return
    const previous=renderer.getRenderTarget(),refresh=renderer.shadowMap.needsUpdate
    try{
      renderer.shadowMap.needsUpdate=false
      renderer.setRenderTarget(target)
      renderer.render(scene,eye)
      trafficDepth.value=depth
    }finally{
      renderer.setRenderTarget(previous)
      renderer.shadowMap.needsUpdate=refresh
    }
  }
  function dispose(){
    trafficGain.value=0;trafficDepth.value=null
    target.dispose();mat.dispose()
    for(const {mesh} of groups.values()){mesh.geometry.dispose();mesh.dispose()}
  }
  return {render,update,dispose,get count(){return count}}
}
