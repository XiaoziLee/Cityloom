import {cabinSky} from './car-window.js'
import * as T from 'three'
import {cabModel} from './cab-model.js'
import {seatX,headY,headZ,wheelY,wheelZ,busOffset,tilt,upright,shoulder,wrist,elbow,steering} from './driver.js'

// Both passes follow the same suspension as the body. No extra lights,
// per-driver skeletons or render targets. Only the near list gets these.
const vertex=`
  attribute vec4 controls,exposure,leftArm,rightArm;
  uniform float riding;
  varying vec2 glazing;
  attribute float kind;
  varying vec3 tint,worldN,worldP;
  varying vec2 edge;
  uniform float seasonTime,night;
  uniform vec3 sunRay;
  // Minimal rotation mapping a rest bone onto its posed direction.
  vec3 alignBone(vec3 v,vec3 axis,float gain){
    vec3 t=cross(axis,v);
    return v+t+gain*cross(axis,t);
  }
  void main(){
    vec3 p=position,n=normal;
    vec3 paint=color;
    float id=controls.w;
    float turn=controls.x;
    #ifdef CAB_GLASS
      tint=vec3(kind,sign(position.x),id);
      glazing=vec2(float(abs(riding-id)<.5),rightArm.w);
    #endif
    #ifndef CAB_GLASS
      vec3 origin=exposure.w>1.5?vec3(${busOffset.join(",")}):vec3(0.);
      p-=origin;
      float variety=fract(id*.61803399+.21);
      if((kind>=1.&&kind<=5.)||kind==12.){
        vec3 neck=vec3(${seatX},${headY-.022},${headZ-.005});
        if(kind==5.&&mod(id,4.)!=1.)p=neck;
        if(kind==12.&&mod(id,5.)!=3.)p=neck;
        if(mod(id,7.)==0.&&kind==2.)paint=vec3(.167,.154,.149);
        if(mod(id,3.)==0.&&kind==2.)p.y-=max(0.,p.y-.319)*.26;
        p.x=neck.x+(p.x-neck.x)*(.94+.13*variety);
        if(kind==4.){
          float blink=abs(fract(seasonTime*.247+variety)-.5);
          p.y=${headY}+(p.y-${headY})*(.06+.94*smoothstep(.002,.019,blink));
        }
        float turnHead=leftArm.w+.027*sin(seasonTime*1.19+id)+.012*sin(seasonTime*2.3+id);
        if(kind==4.&&color.r<.08)p.x-=.0017*turnHead;
        float bob=controls.y*2.+.012*sin(seasonTime*1.46+id);
        mat2 nod=mat2(cos(bob),sin(bob),-sin(bob),cos(bob));
        p.yz=neck.yz+nod*(p.yz-neck.yz);
        n.yz=nod*n.yz;
        mat2 yaw=mat2(cos(turnHead),sin(turnHead),-sin(turnHead),cos(turnHead));
        p.xz=neck.xz+yaw*(p.xz-neck.xz);
        n.xz=yaw*n.xz;
        p.y+=(variety-.5)*.006+.001*cos(seasonTime*1.94+id);
        if(kind==2.||kind==5.)paint*=.37+1.1*mod(id,5.)*.44;
      }
      if(kind==8.||kind==9.||kind==10.){
        vec3 pivot=vec3(${seatX},${wheelY},${wheelZ});
        mat2 tilt=mat2(${upright},-${tilt},${tilt},${upright});
        mat2 steer=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
        if(uv.x<-.5){
          float s=kind==8.?1.:-1.;
          vec3 a=vec3(${shoulder(1).join(',')});
          vec3 b=vec3(${elbow(1,0,[]).join(',')});
          vec3 c=vec3(${wrist(1,0).join(',')});
          a.x=${seatX}+s*(a.x-${seatX});b.x=${seatX}+s*(b.x-${seatX});c.x=a.x;
          vec3 joint=s>0.?leftArm.xyz:rightArm.xyz;
          vec3 hand=c-pivot;
          hand.yz=tilt*hand.yz;
          hand.xy=steer*hand.xy;
          hand.yz=transpose(tilt)*hand.yz;
          bool forearm=uv.x< -1.5;
          vec3 u=normalize(forearm?c-b:a-b);
          vec3 v=normalize(forearm?pivot+hand-joint:a-joint);
          vec3 axis=cross(u,v);
          float gain=1./max(.001,1.+dot(u,v));
          p=joint+alignBone(p-b,axis,gain);
          n=alignBone(n,axis,gain);
        }else{
          p-=pivot;
          p.yz=tilt*p.yz;n.yz=tilt*n.yz;
          p.xy=steer*p.xy;n.xy=steer*n.xy;
          p.yz=transpose(tilt)*p.yz;n.yz=transpose(tilt)*n.yz;
          p+=pivot;
        }
      }
      if(kind==7.||((kind==8.||kind==9.)&&color.b>color.r)){
        float shade=mod(id,5.);
        if(shade==0.)paint*=vec3(.48,.68,.77);
        if(shade==1.)paint*=vec3(1.39,.52,.29);
        if(shade==2.)paint*=vec3(.43,1.2,.71);
        if(shade==3.)paint*=vec3(2.6,1.9,1.36);
      }else if(kind==1.||kind==6.||kind==8.||kind==9.){
        paint*=mix(vec3(.48,.33,.31),vec3(1.1,1.08,1.02),fract(id*.723));
      }
      p+=origin;
    #endif
    vec3 v=p-vec3(0.,.17,0.);
    p+=vec3(v.y*controls.z,v.z*controls.y-v.x*controls.z,-v.y*controls.y);
    vec4 wp=instanceMatrix*vec4(p,1.);
    vec3 N=normalize(mat3(instanceMatrix)*n);
    worldN=N;worldP=wp.xyz;edge=uv;
    #ifndef CAB_GLASS
      float fill=clamp(.52+.44*n.y+.16*n.z,.18,1.);
      float sun=max(0.,dot(N,sunRay));
      float face=clamp(.54+.51*dot(n,vec3(.55,.28,.77)),.07,1.);
      vec3 day=vec3(.46,.61,.78)*fill+vec3(.32,.27,.23)*face+sun*vec3(.27,.22,.154);
      vec3 key=exposure.rgb*(.21+.86*face);
      vec3 dash=vec3(.079,.188,.247)*max(0.,.9*n.z-.56*n.y+.16);
      vec3 ambient=vec3(.102,.135,.211)*fill+key+dash;
      tint=paint*mix(day,ambient,night);
      if(kind==11.)tint=paint*(.56+night*.91);
    #endif
    gl_Position=projectionMatrix*viewMatrix*wp;
  }`
const body=`
  varying vec3 tint;
  void main(){
    gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
  }`
const glass=`
  varying vec2 glazing;
  varying vec3 worldP,worldN;
  varying vec2 edge;
  uniform float night;
  uniform sampler2D roofMap,details;
  varying vec3 tint;
  uniform vec3 sunRay;
  ${cabinSky}
  void main(){
    vec3 V=normalize(cameraPosition-worldP);
    vec3 N=normalize(worldN);
    if(glazing.x>.5){
      // A thin solar tint at the top and a ceramic frit along the seal.
      // Skip exterior reflection lookups on the full-screen inner pane.
      float frame=min(min(edge.x,edge.y),min(1.-edge.x,1.-edge.y));
      float blue=1.-smoothstep(.025,.185,edge.y);
      gl_FragColor=vec4(.019,.067,.105,min(.95,.032+.15*blue+.87*(1.-smoothstep(.005,.02,frame))));
      return;
    }
    vec3 R=reflect(-V,N);
    float fres=pow(1.-abs(dot(N,V)),3.);
    float border=min(min(edge.x,edge.y),min(1.-edge.x,1.-edge.y));
    float rim=1.-smoothstep(.008,.028,border);
    vec3 env=cabinSky(worldP,R);
    float band=smoothstep(.54,.966,1.-edge.y);
    vec3 reflection=env+vec3(.059,.105,.15)*band;
    float alpha=clamp(.134+.17*band+.43*fres+.57*rim,0.,.91);
    if(!gl_FrontFacing){alpha=.762;reflection=vec3(.019,.032,.047)*(1.-night*.68);}
    vec3 pane=mix(reflection,vec3(.006,.012,.017),rim);
    if(glazing.y<.999&&gl_FrontFacing){
      // The opaque window and the transparent pass share no depth layer.
      // Interpolate premultiplied values so the driver never doubles up.
      vec3 printed=tint.x>0.?carWindow(tint.x,edge,tint.yz,N,V,env):env*.26;
      float weight=glazing.y*alpha,proxy=1.-glazing.y;
      alpha=proxy+weight;
      pane=(printed*proxy+pane*weight)/alpha;
    }
    gl_FragColor=vec4(pane,alpha);
    #include <colorspace_fragment>
  }`

export function cabBatches({seasonTime,night,sunRay,roofMap,details={value:null},field,phone}){
  const root=new T.Group(),groups=[]
  const riding={value:-1},ridingLight={value:new T.Vector3()},uniforms={seasonTime,night,sunRay,roofMap,details,riding}
  const mats=[body,glass].map((fragmentShader,i)=>{
    const m=new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,transparent:!!i,depthWrite:!i,
      defines:i?{CAB_GLASS:1}:{},vertexShader:vertex,fragmentShader})
    m.forceSinglePass=true
    return m
  })
  const max=phone?5:12
  const slots=Array.from({length:max},()=>({}))
  const buffer=()=>new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage)
  function batch(style){
    const controls=buffer(),exposure=buffer(),leftArm=buffer(),rightArm=buffer()
    const meshes=cabModel(style).map((g,i)=>{
      g.setAttribute('leftArm',leftArm);g.setAttribute('rightArm',rightArm)
      g.setAttribute('controls',controls);g.setAttribute('exposure',exposure)
      const m=new T.InstancedMesh(g,mats[i],max)
      m.frustumCulled=false;m.raycast=()=>{}
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.count=0;m.visible=false
      root.add(m)
      return m
    })
    return {controls,exposure,leftArm,rightArm,meshes}
  }
  // The next candidate just outside the budget sets a second, continuous
  // cutoff. When the last two swap rank both already show the same proxy.
  const cutoff=phone?97:84
  let count=0,rejected=0
  function begin(){
    for(const g of groups)if(g)for(const m of g.meshes){m.count=0;m.visible=false}
    count=0;rejected=0
  }
  function offer(style,list,j,size,pose){
    const attr=list.geometry.attributes
    attr.gait.setW(j,0)
    if(size<cutoff||attr.driving.getZ(j)<.99)return
    const id=attr.rolling.getW(j)
    const score=id===riding.value?Infinity:size
    if(count===max){
      const last=slots[count-1].score
      rejected=Math.max(rejected,Math.min(last,score))
      if(score<=last)return
    }
    let k=Math.min(count,max-1)
    const o=slots[k]
    while(k>0&&score>slots[k-1].score){slots[k]=slots[k-1];k--}
    slots[k]=o;o.style=style;o.list=list;o.j=j;o.score=score;o.id=id;o.pose=pose
    count=Math.min(max,count+1)
  }
  const light=new T.Vector3(),joint=new Float32Array(3)
  function finish(){
    const start=Math.max(cutoff,rejected),end=Math.max(cutoff+42,start*1.22)
    for(let i=0;i<count;i++){
      const {list,j,style,id,pose}=slots[i],base=list.instanceMatrix.array,k=j*16
      const {gait,driving,rolling}=list.geometry.attributes
      const group=groups[style]??=batch(style)
      const n=group.meshes[0].count
      // Only open windows that are backed by a matching interior.
      gait.setW(j,style===2?2:1);gait.needsUpdate=true
      const detail=T.MathUtils.smoothstep(slots[i].score,start,end)
      const angle=steering(driving.getY(j),driving.getW(j))
      group.controls.setXYZW(n,angle,rolling.getY(j),rolling.getZ(j),id)
      elbow(1,angle,joint)
      group.leftArm.setXYZW(n,joint[0],joint[1],joint[2],pose?.gaze??angle*.56)
      elbow(-1,angle,joint)
      group.rightArm.setXYZW(n,joint[0],joint[1],joint[2],detail)
      light.set(.29,.189,.098)
      if(night.value>0&&field.cabinLight){
        const x=style===2?.133:.095,y=style===2?.469:.305,z=style===2?.75:.047
        field.cabinLight(base[k+12]+x*base[k]+y*base[k+4]+z*base[k+8],base[k+13]+y*base[k+5]+z*base[k+9],
          base[k+14]+x*base[k+2]+y*base[k+6]+z*base[k+10],light,id)
      }
      if(id===riding.value)ridingLight.value.copy(light)
      group.exposure.setXYZW(n,light.x,light.y,light.z,style)
      for(const m of group.meshes){
        for(let u=0;u<16;u++)m.instanceMatrix.array[n*16+u]=base[k+u]
        m.count++;m.visible=true
      }
    }
    for(const g of groups)if(g&&g.meshes[0].visible){
      g.controls.needsUpdate=g.exposure.needsUpdate=g.leftArm.needsUpdate=g.rightArm.needsUpdate=true
      for(const m of g.meshes)m.instanceMatrix.needsUpdate=true
    }
  }
  return {root,begin,offer,finish,riding,ridingLight,get count(){return count},dispose(){for(const m of mats)m.dispose()}}
}
