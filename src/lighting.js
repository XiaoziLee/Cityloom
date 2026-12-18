import * as T from 'three'
import {localRange} from './night-shading.js'

// Single draw call for night lighting. Pools lie on the road surface and the
// small highlights always face the viewer, sharing one set of lamp positions.
export function illuminate(objects,night,clock={value:0},lightReach={value:new T.Vector4()}){
  const vertices=[],attrs=[],indices=[],orient=[]
  const world=new T.Vector3()
  function glow(x,y,z,radius,flavor,tx,tz){
    const v=vertices.length/3
    for(const [u,w] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      vertices.push(x,y,z);attrs.push(u,w,radius,flavor);orient.push(tx,tz)
    }
    indices.push(v,v+1,v+2,v,v+2,v+3)
  }
  for(let obj of objects.values()){
    obj.updateMatrixWorld()
    obj.traverse(m=>{
      for(let [x,y,z,r,t,tx=0,tz=0] of m.userData.lights||[]){
        world.set(x,y,z).applyMatrix4(m.matrixWorld)
        glow(world.x,world.y,world.z,r,t,tx,tz)
      }
    })
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('facing',new T.Float32BufferAttribute(orient,2))
  geo.setAttribute('light',new T.Float32BufferAttribute(attrs,4))
  geo.setIndex(indices)
  const mat=new T.ShaderMaterial({uniforms:{night,clock,lightReach},depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`${localRange}
    attribute vec2 facing;
    uniform float clock;
    attribute vec4 light; varying vec2 coords;varying float flavor,power;
    void main(){
      coords=light.xy;flavor=light.w;
      vec4 p=modelViewMatrix*vec4(position,1.);
      power=1.;
      if(flavor<.5){
        power=1.-localWeight(position.xz);
        p=modelViewMatrix*vec4(position+vec3(coords.x,0.,coords.y)*light.z,1.);
      }else{
        if(flavor>6.5){
          float f=mod(clock+(flavor>9.5?9.:0.),18.);
          float lit=f<6.4?0.:f<7.35?1.:2.;
          vec3 axis=mat3(viewMatrix)*vec3(facing.x,0.,facing.y);
          power=smoothstep(.095,.66,dot(axis,-normalize(p.xyz)));
          if(abs(mod(flavor-7.,3.)-lit)>.5||power==0.){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
        }
        p.xy+=coords*light.z;p.z+=flavor>6.5?.023:.085;
      }
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`uniform float night;varying vec2 coords;varying float flavor,power;
    void main(){
      float d=length(coords);
      float a=pow(max(1.-d,0.),2.);
      if(flavor>.5)a*=.75+2.5*exp(-d*21.);
      else a*=.39;
      vec3 shade=mix(vec3(1.,.71,.28),vec3(.26,.79,1.),step(1.5,flavor));
      if(flavor>6.5){
        float lens=mod(flavor-7.,3.);
        shade=lens<.5?vec3(.042,1.,.62):lens<1.5?vec3(1.,.54,.023):vec3(1.,.077,.016);
        a=(.47*exp(-d*5.1)+.18*exp(-d*d*31.))*(1.-smoothstep(.4,1.,d));
      }
      gl_FragColor=vec4(shade,a*night*power);
    }`
  })
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.renderOrder=5
  return mesh
}

// Share a single additive pass for road illumination and head/tail lights.
// Its per-car matrices come directly from the instanced vehicle batches.
export function headlights(objects,night,lightReach={value:new T.Vector4()},field=null){
  const groups=[]
  let count=0
  for(let root of objects.values()){
    for(const {m,row} of root.userData.fleet||[]){
      groups.push({root,m,first:count,bus:row[0].bus})
      count+=row.length
    }
  }
  if(!count)return null
  const geo=new T.BufferGeometry(),positions=[],indices=[]
  for(let k=0;k<7;k++){
    const j=k*4
    positions.push(-1,-1,k,1,-1,k,1,1,k,-1,1,k)
    indices.push(j,j+1,j+2,j,j+2,j+3)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const hood=new T.InstancedBufferAttribute(new Float32Array(count),1)
  for(const {first,bus,m} of groups)for(let j=0;j<m.count;j++)hood.setX(first+j,bus?1.045:.548)
  const power=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  const glare=new T.InstancedBufferAttribute(new Float32Array(count*4).fill(1),4).setUsage(T.DynamicDrawUsage)
  const tilt=new T.InstancedBufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('glare',glare);geo.setAttribute('tilt',tilt)
  geo.setAttribute('power',power)
  geo.setAttribute('hood',hood)
  const mat=new T.ShaderMaterial({uniforms:{night,lightReach},depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`${localRange}attribute float hood;attribute vec4 power,glare;attribute vec2 tilt;varying vec4 state;
      varying vec2 coord; varying float mode,angle;
      void main(){
        coord=position.xy;
        state=power;mode=position.z;
        mat4 mv=modelViewMatrix*instanceMatrix;
        vec4 p;
        float sc=length(mv[2].xyz);
        if(mode>4.5){
          // Low glow on the lane behind each tail light, aligned to the
          // same pitch as the chassis so it follows a rising bridge.
          float d=(coord.y+1.)*.5;
          float side=mod(mode,2.)*2.-1.;
          p=mv*vec4(side*(hood>.7?.19:.154)+coord.x*(.158+d*.2),.027,-hood+.043-d*.756,1.);
          angle=1.;
        }else if(mode<.5){
          float f=(coord.y+1.)*.5;
          p=mv*vec4(coord.x*(.28+f*.43),.034,hood+f*2.,1.);
          angle=1.;
        }else{
          float dir=mode>2.5?-1.:1.;
          float side=mod(mode,2.)*2.-1.;
          float x=side*(hood>.7?.184:.151),z=dir*(hood>.7?1.054:.561);
          float y=(hood>.7?.218:.174)+tilt.x*z-tilt.y*x;
          p=mv*vec4(x,y,z,1.);
          state.x*=glare[int(mode)-1];
          angle=sc<.001?0.:smoothstep(-.12,.6,dot(normalize(mv[2].xyz)*dir,-normalize(p.xyz)));
          p.xy+=coord*sc*(dir>0.?.337:.247)*mix(.65,1.,smoothstep(1.,4.,-p.z));
          p.z+=.043*sc;
        }
        if(mode<.5||mode>4.5)state.x*=1.-localWeight(instanceMatrix[3].xz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float night; varying vec2 coord; varying vec4 state; varying float mode,angle;
      void main(){
        float a;
        bool rear=mode>2.5;
        float blink=step(.5,-(mod(mode,2.)*2.-1.)*state.z);
        vec3 beam=mix(vec3(1.,.765,.45),vec3(.76,.89,1.),state.w);
        vec3 rgb=rear?vec3(1.,.044,.008):beam;
        if(mode>4.5){
          float d=(coord.y+1.)*.5;
          float taper=smoothstep(0.,.134,d)*pow(1.-d,2.1);
          a=(.096+.31*state.y)*taper*exp(-coord.x*coord.x*3.7);
          rgb=mix(rgb,vec3(1.,.36,.01),blink*.49);
        }else if(mode<.5){
          float d=(coord.y+1.)*.5;
          float beamOffset=(abs(coord.x)-.46+.25*d)*2.39;
          a=.39*(1.-d)*(.43+.75*exp(-beamOffset*beamOffset));
          a*=smoothstep(.0,.208,d)*(1.-smoothstep(.61,1.,abs(coord.x)));
        }else{
          float fade=pow(max(0.,1.-length(coord)),3.);
          a=angle*fade*(rear?.41+state.y*.69:.83);
          rgb=mix(rgb,vec3(1.,.38,.013),.64*blink);
        }
        gl_FragColor=vec4(rgb,a*night*state.x);
      }`
  })
  mat.forceSinglePass=true
  const pass=new T.InstancedMesh(geo,mat,count)
  pass.frustumCulled=false;pass.renderOrder=6
  pass.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pass.userData.tick=()=>{
    for(const {root,m,first} of groups){
      const {driving,braking,rolling}=m.geometry.attributes
      for(let i=0;i<m.count;i++)power.setXYZW(first+i,driving.getZ(i),braking.getX(i),driving.getX(i),rolling.getW(i)%3/2)
      const mask=field?.glareFor(m)
      if(mask)glare.array.set(mask,first*4)
      else glare.array.fill(1,first*4,(first+m.count)*4)
      for(let i=0;i<m.count;i++)tilt.setXY(first+i,rolling.getY(i),rolling.getZ(i))
      if(root.visible)pass.instanceMatrix.array.set(m.instanceMatrix.array,first*16)
      else pass.instanceMatrix.array.fill(0,first*16,(first+m.count)*16)
    }
    pass.instanceMatrix.needsUpdate=true
    glare.needsUpdate=tilt.needsUpdate=power.needsUpdate=true
  }
  return pass
}

// Single soft contact pass for moving objects. Copy the source transformations
// after the traffic update so shadows also track banking, slopes and stops.
export function streetShadows(objects){
  const batches=[]
  let n=0
  for(const root of objects.values()){
    const r=root.userData.route
    if(!r)continue
    for(const batch of root.userData.fleet||[]){
      const {m,row}=batch
      batches.push({root,m,first:n,size:row[0].bus?[.433,1.34]:[.34,.692]})
      n+=m.count
    }
    const m=root.userData.walkers
    if(m){
      batches.push({root,m,first:n,size:[.163,.18]});n+=m.count
    }
  }
  if(!n)return null
  const geo=new T.PlaneGeometry(2,2)
  const joints=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('joints',joints)
  const shape=new T.InstancedBufferAttribute(new Float32Array(n*2),2)
  for(const {m,size,first} of batches)for(let i=0;i<m.count;i++)shape.setXY(first+i,...size)
  geo.setAttribute('footprint',shape)
  const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,side:T.DoubleSide,
    vertexShader:`attribute vec2 footprint;attribute vec4 joints;
      varying vec4 feet;
      varying vec2 coord;varying float human,weight;
      void main(){
        coord=position.xy;
        human=1.-step(.2,footprint.x);
        weight=human>.5?1.:joints.x;
        vec2 q=coord*footprint;
        // Project the left/right ankle positions in model space. Height
        // relative to the planted foot controls contact and penumbra.
        feet=vec4(.103*(sin(joints.xz)+sin(joints.yw))+.009,
                  .103*(cos(joints.xz)+cos(joints.yw)));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q.x,.009,q.y,1.);
      }`,
    fragmentShader:`varying vec2 coord;varying float human,weight;varying vec4 feet;
      void main(){
        vec2 p=abs(coord);
        float d=mix(pow(pow(p.x,4.)+pow(p.y,4.),.25),length(p),human);
        float shade=(1.-smoothstep(.43,1.,d))*.78;
        if(human>.5){
          vec2 q=coord*vec2(.163,.18);
          vec2 z=vec2(q.y)-feet.xy;
          vec2 x=q.x+vec2(.026,-.026);
          vec2 fade=smoothstep(vec2(.137),vec2(.18),feet.zw);
          vec2 distanceToSole=sqrt(x*x+z*z*.405);
          vec2 occlusion=(1.-smoothstep(vec2(.008),vec2(.046),distanceToSole))*fade;
          shade=.295*(1.-smoothstep(.04,1.,d))+.61*max(occlusion.x,occlusion.y);
        }
        gl_FragColor=vec4(.017,.028,.036,shade*weight);
      }`
  })
  mat.forceSinglePass=true
  const pass=new T.InstancedMesh(geo,mat,n)
  pass.frustumCulled=false;pass.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pass.userData.tick=()=>{
    for(const {root,m,first} of batches){
      const stride=m.geometry.attributes.stride
      if(stride)joints.array.set(stride.array,first*4)
      else for(let i=0;i<m.count;i++)joints.setX(first+i,m.geometry.attributes.driving.getZ(i))
      if(root.visible)pass.instanceMatrix.array.set(m.instanceMatrix.array,first*16)
      else pass.instanceMatrix.array.fill(0,first*16,(first+m.count)*16)
    }
    joints.needsUpdate=true
    pass.instanceMatrix.needsUpdate=true
  }
  return pass
}
