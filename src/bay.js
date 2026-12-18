import * as T from 'three'
import {Geo} from './geo.js'
import {PI,north,south} from './plan.js'

export const WATER=-1.17
export function sky(haze,lights,time,{noise,sun}){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{mist:haze,dusk:lights,time,field:noise,sun},
    vertexShader:`varying vec3 wp;
      void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 wp;
      uniform vec3 mist,sun;
      uniform float dusk,time;
      uniform sampler2D field;
      float cumulus(vec2 p){
        vec3 tex=texture2D(field,p).rgb;
        return .62*tex.g+.2*tex.b+.125*texture2D(field,p*3.1).g+.055*texture2D(field,p*8.5).g;
      }
      void main(){
        vec3 d=normalize(wp);
        float golden=smoothstep(0.,.36,dusk)*(1.-smoothstep(.44,1.,dusk));
        float night=smoothstep(.4,1.,dusk);
        float sunDot=clamp(dot(d,sun),0.,1.);
        float fade=smoothstep(-.03,.17,d.y);
        float sky=smoothstep(.0,.68,pow(max(.0,d.y),.73));
        vec3 high=mix(vec3(.055,.283,.654),vec3(.168,.286,.53),golden);
        high=mix(high,vec3(.002,.005,.024),night);
        vec3 c=mix(mist,high,sky);
        vec2 p=d.xz/max(.09,d.y+.056)*vec2(.085,.116)+vec2(time*.00082,0.);
        float vapor=cumulus(p);
        float clouds=smoothstep(.485,.645,vapor)*fade;
        vec3 cloud=mix(vec3(.62,.733,.846),vec3(1.,.98,.927),smoothstep(.54,.72,vapor));
        cloud=mix(cloud,vec3(1.,.677,.429),golden*.84);
        cloud=mix(cloud,vec3(.038,.052,.11),night);
        vec2 uv=d.xz/max(.067,d.y+.19)*53.;
        float seed=fract(sin(dot(floor(uv),vec2(17.37,87.16)))*9217.);
        float skyglow=night*exp(-max(d.y,.0)*7.);
        c+=vec3(.079,.036,.007)*skyglow;
        // Keep distant stars dim in the haze and smooth at subpixel size.
        vec2 star=(fract(uv)-.5)/max(fwidth(uv),vec2(.021));
        c+=exp(-dot(star,star)*2.7)*step(.988,seed)*night*fade*.27*(1.-skyglow);
        c=mix(c,cloud,clouds*.82);
        vec3 warmth=mix(vec3(1.,.87,.61),vec3(1.,.53,.21),golden);
        c+=warmth*(.22*pow(sunDot,7.)+.53*pow(sunDot,140.)+.88*smoothstep(.99945,.99987,sunDot))*(1.-night);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const globe=new T.Mesh(new T.SphereGeometry(460,20,12),mat)
  globe.frustumCulled=false;globe.renderOrder=20
  return globe
}

export function bay(haze,lights,time,{noise,sun}){
  const ferries={value:[new T.Vector4(),new T.Vector4()]}
  const m=new T.ShaderMaterial({uniforms:{time,dusk:lights,mist:haze,field:noise,sun,ferries,mirror:{value:null},projection:{value:new T.Matrix4()},reflecting:{value:0}},
    vertexShader:`varying vec3 wp;varying vec4 clip;uniform mat4 projection;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        clip=projection*vec4(wp,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`varying vec3 wp;varying vec4 clip;
    uniform float time,dusk,reflecting;
    uniform vec4 ferries[2];
    uniform vec3 mist,sun;
    uniform sampler2D mirror,field;
    float trail(vec4 boat,vec2 p,float chop){
      vec2 rel=p-boat.xy;
      float along=-dot(rel,boat.zw);
      float crossWave=abs(dot(rel,vec2(-boat.w,boat.z)));
      float dist=abs(crossWave-.445-(along-.65)*.201-.19*(chop-.5));
      float foam=(1.-smoothstep(.02,.21,dist))*smoothstep(-1.1,.64,along);
      foam+=.57*(1.-smoothstep(.13,.59,crossWave))*smoothstep(.84,1.37,along);
      return foam*(1.-smoothstep(1.5,6.5,along))*smoothstep(.18,.78,chop);
    }
    void main(){
      vec2 p=wp.xz;
      vec2 a=vec2(.893*p.x+.45*p.y,.893*p.y-.45*p.x);
      vec3 swell=texture2D(field,a*vec2(.041,.105)+time*vec2(.008,.035)).rgb;
      vec3 crossSea=texture2D(field,p*vec2(.056,.22)+time*vec2(.013,-.041)).rgb;
      vec3 chop=texture2D(field,p*vec2(.18,.71)+time*vec2(.053,.081)).rgb;
      float shoal=texture2D(field,p*.011).g;
      vec2 slope=vec2(swell.b+crossSea.g-1.,swell.g+crossSea.b-1.)*.32+(chop.gb-.5)*.19;
      vec3 N=normalize(vec3(slope.x,1.,slope.y));
      vec3 V=normalize(cameraPosition-wp);
      float f=clamp(1.-dot(N,V),0.,1.);
      float fresnel=.18+.73*pow(f,3.4);
      float golden=smoothstep(0.,.36,dusk)*(1.-smoothstep(.48,1.,dusk));
      vec3 deep=mix(vec3(.009,.135,.183),vec3(.029,.318,.309),smoothstep(.22,.79,shoal));
      deep*=vec3(1.,.96,1.)*(.89+.23*swell.g+.17*slope.y);
      deep=mix(deep,deep*vec3(.17,.19,.32),dusk);
      vec3 R=reflect(-V,N);
      vec3 sky=mix(mist,vec3(.182,.41,.582),smoothstep(.0,.7,R.y));
      sky=mix(sky,vec3(.028,.041,.116),dusk);
      vec2 pos=clip.xy/max(.001,clip.w)*.5+.5+slope*vec2(.092,.224);
      if(reflecting>.5&&clip.w>.001&&all(greaterThan(pos,vec2(.001)))&&all(lessThan(pos,vec2(.999)))){
        vec2 edge=min(pos,1.-pos);
        float fade=smoothstep(.001,.043,min(edge.x,edge.y));
        vec3 scene=texture2D(mirror,pos).rgb;
        sky=mix(sky,scene,.94*fade);
        fresnel=min(.87,fresnel+.167*fade);
      }
      float spark=clamp(dot(R,sun),0.,1.);
      vec3 c=mix(deep,sky,fresnel);
      c+=mix(vec3(1.,.94,.783),vec3(1.,.62,.3),golden)*(pow(spark,88.)*.24+pow(spark,968.)*2.3)*(1.-dusk);
      c+=vec3(.076,.092,.107)*smoothstep(.635,.82,chop.b)*smoothstep(.54,.81,swell.b)*(1.-dusk);
      float foam=trail(ferries[0],p,chop.b)+trail(ferries[1],p,chop.b);
      c=mix(c,mix(vec3(.74,.9,.88),vec3(.15,.24,.36),dusk),clamp(foam,0.,.89));
      c=mix(c,mist,smoothstep(105.,282.,length(cameraPosition-wp))*.82);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })
  const sea=new T.Mesh(new T.PlaneGeometry(860,860),m)
  sea.rotation.x=-PI/2;sea.position.y=WATER
  sea.renderOrder=19 // opaque city first, then water, then the sky
  return sea
}

export function ferry(mat,i,water){
  const g=new Geo(),body=i?'#24576c':'#bc4933',ivory='#f3eddf',iron='#435463'
  const hull=[[-1.29,-.344],[-1.12,-.468],[.82,-.475],[1.19,-.311],[1.49,0],[1.19,.311],[.82,.475],[-1.12,.468],[-1.29,.344]]
  const p=(j,y,k=1)=>[hull[j][0]*k,y,hull[j][1]*k]
  for(let j=0;j<hull.length;j++){
    const n=(j+1)%hull.length
    g.face(p(j,-.18,.82),p(n,-.18,.82),p(n,.218),p(j,.218),body,23,.54)
    g.beam(p(j,.218),p(n,.218),.044,iron)
    g.beam(p(j,.25),p(n,.25),.045,ivory)
    g.tri([0,.257,0],p(n,.257),p(j,.257),ivory)
    g.beam(p(j,.402,.96),p(n,.402,.96),.022,ivory,23)
    g.beam(p(j,.248,.96),p(j,.402,.96),.023,ivory)
  }
  g.box(-.11,.25,0,1.84,.16,.798,ivory)
  g.box(-.096,.409,0,1.79,.218,.779,iron,0,18)
  g.box(-.108,.621,0,1.943,.056,.859,ivory)
  for(let j=0;j<7;j++)g.box(-.952+j*.289,.394,0,.034,.23,.786,ivory)
  for(let sign of [-1,1]){
    g.box(.798,.416,.214*sign,.027,.212,.032,ivory)
    g.box(.683,.686,.328*sign,.103,.044,.055,sign>0?'#de4141':'#45a884',0,sign>0?4:3)
    for(let j=0;j<3;j++)g.tube([-.88+j*.74,.216,sign*.457],[-.88+j*.74,.216,sign*.512],.098,'#2c353a',10)
  }
  g.box(-.52,.684,0,.52,.075,.56,'#cdbea6')
  g.cyl(.157,.667,0,.024,.255,iron,7,.016)
  g.box(.157,.894,0,.048,.041,.387,ivory)
  g.cyl(.157,.934,0,.027,.057,'#f8edb6',8,.027,3)
  const ship=g.mesh(mat,false)
  ship.userData.tick=t=>{
    const dir=i?-1:1
    const x=dir*((t*(i?2.09:2.53)+i*56+93)%160-80),delta=i?-1.85:1.85
    const z=a=>(north(a)+south(a))*.5+delta
    const theta=Math.atan((z(x+.1)-z(x-.1))*5)
    ship.position.set(x,WATER+.008+.014*Math.sin(t*1.6+i),z(x))
    ship.rotation.set(.016*Math.sin(t*2.24+i),-theta+(i?PI:0),.008*Math.cos(t*1.52),'YXZ')
    water.material.uniforms.ferries.value[i].set(x,z(x),Math.cos(theta)*dir,Math.sin(theta)*dir)
  }
  return ship
}

// Reuse the water draw as the visibility test. Never wait for the GPU or
// read back the framebuffer. Reflections fall back to normal scheduling
// when a context doesn't expose queries.
export function waterVisibility(renderer,sea){
  const gl=renderer.getContext()
  if(!gl.createQuery)return ()=>true
  const target=gl.ANY_SAMPLES_PASSED
  let query,active=false,pending=false,visible=true,request=true
  function reset(){
    query=null
    active=pending=false
    visible=request=true
  }
  renderer.domElement.addEventListener('webglcontextrestored',reset)
  sea.onBeforeRender=()=>{
    if(!request||pending)return
    query??=gl.createQuery()
    if(!query)return
    gl.beginQuery(target,query)
    request=false
    active=true
  }
  sea.onAfterRender=()=>{
    if(!active)return
    gl.endQuery(target)
    active=false
    pending=true
  }
  return function check(changed){
    if(pending&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
      visible=Boolean(gl.getQueryParameter(query,gl.QUERY_RESULT))
      pending=false
    }
    if(changed)request=true
    return visible
  }
}
