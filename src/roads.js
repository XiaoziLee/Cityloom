import {gaitAt} from './gait.js'
import {Geo,canopy,lamp} from './geo.js'
import {auto,bus,fleet,distantVehicle} from './vehicles.js'
import {PI,random,clamp,along} from './plan.js'
import * as T from 'three'
const asphalt='#565a5d',walk='#ccc8b8',white='#f2ede1',steel='#415861',orange='#ed5940'
import {trafficSystem,vehiclePose,roadGraph} from './traffic.js'
import {network,deck,bridgeSlope,footTraffic,sidewalkLimits,sidewalkGrade,pavementHeight} from './network.js'
import {corners,laneMouths,forkMarks,crossingLamp,directions,bindDisplays} from './junction.js'
const offset=(p,w,y)=>[p.x+p.tz*w,y,p.z-p.tx*w]
const loc=(p,d)=>({x:p.x+p.tz*d,z:p.z-p.tx*d})
export function createStreets(list,mat,preview=false,previous=null){
  const routes=network(list,preview).map(r=>{
    const prev=previous?.get(r.o.id)?.userData.route
    return prev?.signature===r.signature?prev:r
  })
  const byId=new Map(routes.map(r=>[r.o.id,r]))
  const graph=preview?null:roadGraph(routes)
  const roots=routes.map(r=>{
    const saved=previous?.get(r.o.id)
    if(saved?.userData.route?.signature===r.signature)return saved
    const index=r.o.id-1
    const root=new T.Group(),g=new Geo(),rng=random(179*r.o.id)
    const {o,pts,len,lane,width,joins,spans}=r,k=o.kind
    const foot=k==='foot',narrow=foot||k==='lane',main=k==='main',roadColor=foot?'#c3a27c':asphalt
    const off=(index%11)*.00072
    root.userData.bases=[]
    const base=(q,w,level=.142+off)=>root.userData.bases.push({...q,w,d:w,level,yaw:0,kind:'light'})
    const pos=(s,w,y)=>offset(along(pts,s),w,y+deck(r,s)+off)
    const band=(a,b,u,v,h,c,fx=22)=>{
      const repeat=main?4:narrow?1:2
      // A back-facing strip gets the shadow receiver's normal bias pointing
      // into the road. Wind all bands upwards, even on reverse approaches.
      if((v-u)*(b-a)>0)[u,v]=[v,u]
      const uv=fx===15?[0,a,0,b,repeat,b,repeat,a]:null
      g.face(pos(a,v,h),pos(b,v,h),pos(b,u,h),pos(a,u,h),c,fx,1,uv)
    }
    const busy=(s,m=0)=>joins.some(j=>Math.abs(j.s-s)<j.half+m)
    const bridge=s=>spans.some(([a,b])=>s>a-.16&&s<b+.16)
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i].s,b=pts[i+1].s,s=(a+b)*.5
      band(a,b,-width/2,width/2,.116,walk,13)
      band(a,b,-lane/2,lane/2,foot?.13:.141,roadColor,foot?20:busy(s)?19:15)
      const ha=sidewalkGrade(r,a),hb=sidewalkGrade(r,b)
      for(let sign of [-1,1]){
        const w=sign*width/2,l=sign*lane/2
        g.face(pos(a,w,-.01),pos(b,w,-.01),pos(b,w,.115),pos(a,w,.115),'#acaca0')
        if(!foot&&Math.max(ha,hb)>.116){
          const edge=l+sign*.071,c=i%3?'#c1baac':'#adaeaa'
          const outer=w-sign*.136
          // A continuous top, bevel on the lot side and a curb ramp at each end.
          // Use distance along the bend and distance from the pavement
          // edge as texture coordinates. Keep joints continuous across spans.
          const slope=(u,v,h0,h1,h2,h3,color,role)=>{
            const quad=[pos(a,u,h0),pos(b,u,h1),pos(b,v,h2),pos(a,v,h3)]
            const x=sign*(u-l),y=sign*(v-l)
            const uv=sign<0?[a,y,b,y,b,x,a,x]:[a,x,b,x,b,y,a,y]
            if(sign<0)quad.reverse()
            g.face(...quad,color,role+.25,1,uv)
          }
          slope(l,edge,ha+.002,hb+.002,hb,ha,c,24)
          slope(edge,outer,ha,hb,hb,ha,walk,13)
          slope(outer,w,ha,hb,.116,.116,walk,13)
          g.face(pos(a,l,.116),pos(b,l,.116),pos(b,l,hb+.002),pos(a,l,ha+.002),'#818789',24.25,.72,
            [a,-.05,b,-.05,b,0,a,0])
          if(!narrow&&!bridge(s)&&!busy(s,2.2)&&i%21===5){
            const d=l-sign*.154
            band(s-.152,s+.152,d-.079,d+.079,.147,'#f3f2ec',149)
          }
        }
        if(!busy(s,1.32)){
          band(a,b,l-sign*.083,l-sign*.039,.153,foot?'#f8e1c1':white)
          if(main)band(a,b,l*.47,l*.47+sign*.04,.154,white)
        }
      }
      if(!busy(s,1.32)){
        if(foot&&i%2===0)band(a,a+.045,-lane/2,lane/2,.155,'#896d59')
        if(!narrow&&(i%3===0||main)){
          let m=main?.054:0
          band(a,b,m-.028,m+.028,.154,main?'#ffcc5b':white)
          if(main)band(a,b,-m-.028,-m+.028,.154,'#ffcc5b')
        }
        if(!foot&&!bridge(s)&&!busy(s,2.6)&&i%29===16){
          const d=(i%2?1:-1)*lane*.218,v=pos(s,d,.147)
          g.cyl(v[0],v[1]-.005,v[2],.104,.009,'#393e3e',14)
          band(s-.106,s+.106,d-.106,d+.106,.154,'#dbdedb',151)
        }
      }
    }
    for(let s of [0,len]){
      let p=along(pts,s)
      g.cyl(p.x,.013,p.z,width/2,.101+off,walk,18)
      g.cyl(p.x,.116,p.z,lane/2,(foot?.014:.023)+off,roadColor,18,lane/2,foot?20:19)
    }
    corners(g,r,byId,off)
    forkMarks(g,r,byId,band)
    laneMouths(g,r,byId,pos)
    root.userData.panels=[]
    for(const stop of r.stops){
      const {s,side,signal}=stop
      const n=Math.round(lane/.23)
      for(let i=0;i<n;i++){
        const u=((i+.5)/n-.5)*(lane-.18)
        band(s-.23,s+.23,u-.064,u+.064,.151,'#fffbe8')
      }
      // Keep the line and arrows on the approach side of each crossing.
      band(s-side*.46,s-side*.37,-side*.043,-side*(lane/2-.092),.153,white)
      const at=s-side*1.44
      directions(g,r,graph?.byRoad.get(o.id),stop,pos,at,
        at>.7&&at<len-.7&&!busy(at,1.2)&&!bridge(at))
      for(const edge of [-1,1]){
        const u=edge*lane*.5,v=u+edge*.282
        const ramp=[pos(s-.251,u,.143),pos(s+.251,u,.143),pos(s+.251,v,.12),pos(s-.251,v,.12)]
        if(edge<0)ramp.reverse()
        g.face(...ramp,'#c7c4b6',24)
        const pad=[pos(s-.215,u+edge*.04,.144),pos(s+.215,u+edge*.04,.144),
          pos(s+.215,u+edge*.22,.13),pos(s-.215,u+edge*.22,.13)]
        if(edge<0)pad.reverse()
        g.face(...pad,'#e7bc53',26)
      }
      if(signal)crossingLamp(g,r,stop,base,root.userData.panels)
    }
    for(let s=2.35;s<len-1;s+=main?3.3:3.65){
      if(bridge(s)||busy(s,1.52)||narrow)continue
      let p=along(pts,s)
      for(let sign of [-1,1]){
        let q=loc(p,sign*(width/2-.176))
        const top=pavementHeight(r,s)+off
        base(q,.67,top+.025)
        if((Math.floor(s/3.3)+sign*2+index)%3===0){
          lamp(g,q.x,top,q.z,Math.atan2(-p.tz*sign,p.tx*sign),1.04)
        }else{
          g.cyl(q.x,top+.002,q.z,.167,.017,'#75634d',8)
          const grating=g.i.length
          g.ring(q.x,top+.021,q.z,.169,.098,'#445057',12,23)
          for(let j=0;j<8;j++){
            const a=j*PI*.25
            const point=(r,da)=>[q.x+r*Math.cos(a+da),top+.023,q.z+r*Math.sin(a+da)]
            g.face(point(.101,-.11),point(.16,-.08),point(.16,.08),point(.101,.11),'#222a31')
          }
          g.detail(grating,1)
          canopy(g,q.x,top+.012,q.z,'tree',rng,main?.94:.73)
        }
      }
    }
    for(let [a,b] of spans){
      const m=Math.ceil((b-a)/.58),rise=clamp((b-a)*.32,1.35,5.4)
      const style=narrow||b-a<4?'simple':o.bridge||'arch'
      if(b-a<.1)continue
      for(let side of [-1,1]){
        let v=(width/2-.055)*side
        if(style==='arch')for(const u of [a,b]){
          const p=along(pts,u),yaw=Math.atan2(p.tx,p.tz)
          g.box(...pos(u,v,-.49),.486,.642,.573,'#a19887',yaw,24)
          g.box(...pos(u,v,.144),.527,.077,.642,'#d9d2c4',yaw,24)
          g.box(...pos(u,v,.22),.319,.081,.471,steel,yaw,23)
          g.box(...pos(u,v,.295),.279,.102,.325,'#b04431',yaw,23)
          for(let k of [-1,1])g.cyl(...pos(u+k*.171,v+side*.102,.298),.024,.037,'#b5afa1',6)
        }
        for(let i=0;i<m;i++){
          const s=a+i/m*(b-a),t=a+(i+1)/m*(b-a)
          const arch=j=>.24+rise*Math.sin(j/m*PI)
          g.face(pos(s,v,-.38),pos(t,v,-.38),pos(t,v,.13),pos(s,v,.13),style==='arch'?orange:steel)
          g.beam(pos(s,v,.48),pos(t,v,.48),.084,white)
          g.beam(pos(s,v,.25),pos(t,v,.25),.05,steel)
          g.beam(pos(s,v,.1),pos(s,v,.46),.053,steel)
          if(i%4===0){
            const light=pos(s,v,.54)
            g.gem(...light,.08,.09,.08,'#fff0c0',3)
            g.glow(...light,.63)
          }
          if(style==='arch'){
            const girder=main?.237:.161
            g.beam(pos(s,v,arch(i)),pos(t,v,arch(i+1)),girder,orange,23)
            // Outside flange, hanger plates and paired lateral braces.
            const edge=v+side*(girder*.5+.008)
            g.face(pos(s,edge,arch(i)-.059),pos(t,edge,arch(i+1)-.059),pos(t,edge,arch(i+1)-.029),pos(s,edge,arch(i)-.029),'#a33424',23)
            if(i%2===1){
              g.beam(pos(s,v,.154),pos(s,v,.351),.124,steel,23)
              g.beam(pos(s,v,arch(i)-.167),pos(s,v,arch(i)-.041),.115,'#ad4029',23)
            }
            if(side===1&&i%3===0&&i+3<m&&Math.min(arch(i),arch(i+3))>2.48){
              const next=a+(i+3)/m*(b-a)
              for(const n of [-1,1])g.beam(pos(s,n*v,arch(i)),pos(next,-n*v,arch(i+3)),.063,'#ba4935',23)
            }
            if(i%2===1){
              g.glow(...pos(s,v,arch(i)+.11),.49)
              g.beam(pos(s,v,arch(i)+.119),pos(t,v,arch(i+1)+.119),.041,white,3)
            }
            if(i%2===1)g.beam(pos(s,v,.13),pos(s,v,arch(i)),.045,white,23)
            if(i%3===0&&arch(i)>2.36&&side===1)g.beam(pos(s,v,arch(i)),pos(s,-v,arch(i)),.122,orange)
          }
          if(side===1)band(s,t,-v,v,-.37,steel)
        }
        if(style==='cable'){
          const mid=(a+b)*.5,h=rise*1.44
          const tip=pos(mid,v*.69,h)
          const foot=pos(mid,v,.08)
          g.beam(foot,tip,.325,white)
          g.beam(pos(mid,v,.14),pos(mid,v*.69,h-.15),.141,'#60979e',5)
          if(side===1)g.beam(pos(mid,-v*.69,h-.25),pos(mid,v*.69,h-.25),.245,white)
          for(let i=1;i<=6;i++)for(let dir of [-1,1]){
            let t=mid+dir*(b-a)*.076*i
            const f=.59+.061*i
            g.beam(pos(mid,v*(1-.31*f),h*f),pos(t,v,.21),.047,'#fff8dc',3)
          }
          g.gem(...tip,.133,.158,.133,orange,4)
          g.glow(...tip,.92)
          g.cyl(foot[0],-1.65,foot[2],.407,foot[1]+1.65,steel,10,.31)
        }
        for(let s of [a,b]){
          let p=pos(s,v*.8,0)
          g.cyl(p[0],-1.65,p[2],.31,1.8,'#bec0b3',8)
        }
      }
    }
    root.add(g.mesh(mat))
    if(!foot&&!preview&&len>7)root.userData.drive=motorTraffic(root,r,mat,rng)
    if((main||k==='street'||foot)&&!preview&&len>7&&sidewalkLimits(r).span>.5)root.userData.walk=pedestrians(root,r,mat,rng)
    for(const m of root.children){
      if(!m.isInstancedMesh)continue
      m.boundingSphere=root.children[0].geometry.boundingSphere.clone()
      m.boundingSphere.radius+=1.3
      m.frustumCulled=true
    }
    const moving=root.children.filter(m=>m.userData.levels)
    if(moving.length){
      const [x1,z1,x2,z2]=r.box
      let far=false
      root.userData.detail=(camera,px)=>{
        const {x,y,z}=camera.position
        let d=Math.hypot(Math.max(x1-x,x-x2,0),Math.max(z1-z,z-z2,0),Math.max(0,y-1.5))
        if(root.userData.fleet)for(const {m} of root.userData.fleet){
          const a=m.instanceMatrix.array
          for(let i=12;i<a.length;i+=16)d=Math.min(d,Math.hypot(x-a[i],y-a[i+1],z-a[i+2]))
        }
        const scale=camera.isOrthographicCamera?px/(camera.top-camera.bottom):px*.5*camera.projectionMatrix.elements[5]/Math.max(d,1)
        // Hysteresis prevents toggling while orbiting the same street.
        const next=scale<(far?29:24)
        if(next===far)return
        far=next
        for(const m of moving)m.geometry=m.userData.levels[Number(far)]
      }
    }
    root.userData.route=r
    root.userData.id=o.id
    return root
  })
  if(!preview){
    const fleet=[],walkers=new Map()
    for(const root of roots){
      const {cars,crowd,id}=root.userData
      if(cars)fleet.push(...cars)
      if(crowd)walkers.set(id,crowd)
    }
    // One clock and one set of intersection reservations for all streets.
    // Geometry can be reused after editing a road but its exits may change.
    const traffic=trafficSystem(routes,fleet,walkers,graph)
    for(const root of roots){
      const info=root.userData
      info.traffic=traffic
      const displays=bindDisplays(root,byId)
      info.tick=t=>{traffic.present(t);displays?.(t);info.drive?.(t);info.walk?.(t)}
    }
  }
  return roots
}

// Tiny pedestrians use one instanced mesh per street. Opposite arms and legs
// swing together in the vertex shader, with a separate phase per walker.
function pedestrians(root,r,mat,rng){
  const g=new Geo()
  const skin='#d29c77',shoe='#302b32',denim='#263444'
  // A pedestrian is just under half a unit high (seven to eight heads).
  g.cyl(0,.199,0,.058,.117,0xffffff,8,.065,6,.68)
  g.cyl(0,.316,0,.065,.035,0xffffff,8,.043,6,.69)
  g.cyl(0,.34,0,.018,.043,skin,7,.017,155)
  g.gem(0,.392,.006,.031,.039,.033,skin,155)
  g.gem(0,.413,-.001,.035,.023,.039,'#372625',156)
  g.gem(0,.394,-.019,.032,.028,.021,'#392e29',156)
  g.gem(.003,.405,-.047,.023,.021,.024,'#49312a',165)
  g.gem(0,.377,-.022,.035,.038,.024,'#48372b',166)
  g.cyl(0,.344,0,.037,.015,'#b4573a',10,.039,167,.84)
  g.cyl(0,.345,0,.036,.009,'#ede7d4',9,.027,0,.76)
  g.gem(0,.389,.036,.005,.007,.007,skin,155)
  g.box(0,.379,.036,.012,.0016,.002,'#854732')
  for(const s of [-1,1]){
    const x=.011*s
    g.gem(x,.395,.036,.0034,.004,.003,'#32282a')
    g.beam([x-.005,.402,.035],[x+.005,.402,.035],.0018,'#583b2c')
    g.gem(.029*s,.392,.004,.005,.008,.006,skin,155)
    g.beam([.039*s,.321,-.049],[.039*s,.343,.003],.01,'#384456',152)
    g.beam([.039*s,.343,.003],[.039*s,.321,.034],.01,'#384456',152)
    g.beam([.039*s,.321,.034],[.039*s,.244,.036],.01,'#384456',152)
    g.beam([.039*s,.244,.036],[.052*s,.232,-.038],.01,'#384456',152)
  }
  g.box(0,.22,-.049,.088,.112,.06,'#30404d',0,152)
  g.box(0,.237,-.079,.074,.046,.015,'#575f5e',0,152)
  g.box(0,.269,-.088,.048,.006,.003,'#c3a879',0,152)
  g.gem(0,.426,0,.036,.017,.044,'#f3d18d',153)
  g.box(0,.419,.032,.063,.006,.05,'#f3d18d',0,153)
  g.cyl(0,.189,0,.052,.023,denim,8,.051,158,.76)
  for(let i of [-1,1]){
    const leg=i<0?-3:-4,arm=i<0?-5:-6,calf=i<0?159:160,boot=i<0?161:162,sleeve=i<0?163:164
    g.cyl(i*.026,.103,0,.019,.11,denim,8,.025,leg)
    g.cyl(i*.026,-.003,0,.013,.114,denim,7,.02,calf)
    g.gem(i*.026,.107,0,.019,.018,.019,denim,calf)
    g.box(i*.026,.004,.003,.035,.021,.047,shoe,0,boot)
    g.cyl(i*.026,.016,-.002,.017,.015,shoe,8,.015,boot)
    g.gem(i*.026,.014,.028,.018,.012,.016,shoe,boot)
    g.box(i*.026,.026,.014,.022,.002,.013,'#afa89d',0,boot)
    g.box(i*.026,.001,.007,.035,.005,.054,'#bbb7af',0,boot)
    g.gem(i*.026,.005,.03,.018,.005,.014,'#bbb7af',boot)
    g.cyl(i*.063,.255,0,.016,.078,'#dec6ae',8,.023,arm)
    g.gem(i*.059,.324,0,.026,.021,.023,'#dcb592',arm)
    g.cyl(i*.063,.251,0,.0178,.009,0xffffff,8,.0175,arm)
    g.gem(i*.064,.257,0,.013,.012,.013,skin,sleeve)
    g.cyl(i*.065,.19,0,.01,.07,skin,7,.013,sleeve)
    g.gem(i*.065,.186,.003,.012,.02,.014,skin,sleeve)
  }
  const count=Math.min(25,Math.ceil(r.len/6.5))
  let mesh=new T.InstancedMesh(g.geometry(),mat,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.raycast=()=>{}
  mesh.receiveShadow=true
  root.add(mesh);root.userData.walkers=mesh
  const styles=['#d66243','#f3e7c9','#eaba62','#428cac','#aba1a1','#922a2a','#569c86']
  let persons=Array.from({length:count},(_,i)=>{
    mesh.setColorAt(i,new T.Color(styles[(i+r.o.id)%styles.length]))
    return {phase:rng()*r.len,side:i%2?1:-1,speed:.43+rng()*.29,scale:.87+rng()*.23}
  })
  const transform=new T.Object3D(),advance=footTraffic(r,persons)
  root.userData.crowd={people:persons,tick:advance}
  const stride=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const gait=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  for(const a of [stride,gait])a.setUsage(T.DynamicDrawUsage)
  const tiny=new Geo()
  tiny.box(0,.197,0,.136,.15,.078,0xffffff,0,6)
  tiny.box(0,.348,0,.068,.066,.068,skin)
  tiny.box(0,.408,0,.079,.039,.079,'#392e29')
  for(const i of [-1,1]){
    tiny.box(i*.026,.105,0,.044,.105,.045,denim,0,i<0?-3:-4)
    tiny.box(i*.026,.006,0,.035,.104,.036,denim,0,i<0?159:160)
  }
  mesh.userData.levels=[mesh.geometry,tiny.geometry()]
  for(const level of mesh.userData.levels)level.setAttribute('stride',stride).setAttribute('gait',gait)
  return t=>{
    for(let i=0;i<count;i++){
      const person=persons[i].visual||persons[i]
      const {side,d:u,scale,offset:d,angle}=person
      const s=side===1?u:r.len-u,p=along(r.pts,s)
      const {left,right,phase,weight,rise,glance}=gaitAt(person,t,i)
      stride.setXYZW(i,left.upper,left.lower,right.upper,right.lower)
      gait.setXYZW(i,phase+1,weight,rise,glance)
      const pavement=pavementHeight(r,s)+.003
      transform.position.fromArray(offset(p,side*d,deck(r,s)+pavement+(r.o.id-1)%11*.00072))
      transform.rotation.set(-bridgeSlope(r,s)*side,Math.atan2(p.tx*side,p.tz*side)+(angle||0),0,'YXZ')
      transform.scale.setScalar(scale*clamp(Math.min(u-persons[i].entry,persons[i].span+persons[i].entry-u),0,1))
      transform.updateMatrix()
      mesh.setMatrixAt(i,transform.matrix)
    }
    stride.needsUpdate=true;gait.needsUpdate=true
    mesh.instanceMatrix.needsUpdate=true
  }
}

function motorTraffic(root,r,mat,rng){
  const {o,lane,len,pts}=r,main=o.kind==='main'
  const cars=[],batches=[],transform=new T.Object3D()
  const count=Math.ceil(len/(main?12:18))
  for(let side of [-1,1]){
    for(let i=0;i<count;i++){
      const bus=main&&i%6===3
      cars.push({bus,road:o.id,paint:Math.floor(rng()*fleet.length),side,wagon:(i+o.id+(side>0?1:0))%3===0,half:bus?1.06:.567,
        phase:(i+.25+rng()*.44)*len/count,l:lane*(main?(i%2?.363:.123):.246)})
    }
  }
  for(let style of [0,1,2]){
    const long=style===2, row=cars.filter(c=>(c.bus?2:Number(c.wagon))===style)
    if(!row.length)continue
    const g=new Geo()
    if(long)bus(g,o.id);else auto(g,o.id,true,style===1)
    const brakes=new T.InstancedBufferAttribute(new Float32Array(row.length),1)
    const rotation=new T.InstancedBufferAttribute(new Float32Array(row.length*4),4)
    const driving=new T.InstancedBufferAttribute(new Float32Array(row.length*4),4)
    driving.setUsage(T.DynamicDrawUsage)
    rotation.setUsage(T.DynamicDrawUsage)
    brakes.setUsage(T.DynamicDrawUsage)
    const m=new T.InstancedMesh(g.geometry(),mat,row.length)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const tiny=new Geo()
    distantVehicle(tiny,o.id,style)
    m.userData.levels=[m.geometry,tiny.geometry()]
    for(const level of m.userData.levels)level.setAttribute('braking',brakes).setAttribute('rolling',rotation).setAttribute('driving',driving)
    if(!long)row.forEach((car,i)=>m.setColorAt(i,new T.Color(fleet[car.paint])))
    m.raycast=()=>{};m.receiveShadow=true
    root.add(m);batches.push({row,m})
  }
  root.userData.fleet=batches
  root.userData.cars=cars
  return t=>{
    for(const {row,m} of batches){
      for(let i=0;i<row.length;i++){
        const c=row[i],p=c.visual||vehiclePose(c,t)
        transform.scale.setScalar(p.size)
        transform.position.set(p.x,p.y,p.z)
        transform.rotation.set(-p.pitch,Math.atan2(p.tx,p.tz),0,'YXZ')
        transform.updateMatrix()
        m.setMatrixAt(i,transform.matrix)
        m.geometry.attributes.rolling.setXYZW(i,(p.mileage??c.mileage)/(c.bus?.118:.089),p.nod||0,p.lean||0,c.id)
        m.geometry.attributes.braking.setX(i,p.brake??c.brake)
        m.geometry.attributes.driving.setXYZW(i,p.blink,p.left,p.opacity,p.right)
      }
      // Cars remain in their original paint batch across road boundaries.
      m.computeBoundingSphere()
      m.geometry.attributes.driving.needsUpdate=true
      m.geometry.attributes.braking.needsUpdate=true
      m.geometry.attributes.rolling.needsUpdate=true
      m.instanceMatrix.needsUpdate=true
    }
  }
}
