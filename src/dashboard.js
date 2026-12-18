import * as T from 'three'
import {Geo} from './geo.js'
import {north,south} from './plan.js'
import {lanePose,arcPose} from './traffic.js'

// Only the occupied car gets this draw. A single small atlas contains
// the navigator, two instruments, and an approximate rear-window view.
const width=384,height=192
const trim='#617787',hide='#253444',panel='#141f2b',rubber='#0c1119'
function fittings(){
  const g=new Geo()
  function screen(x,y,z,w,h,u,v,du,dv,kind=1){
    const p=(a,b)=>[x-a*w*.5,y+h*b,z]
    const s=(i,j)=>[(u+.5+i*(du-1))/width,1-(v+.5+j*(dv-1))/height]
    g.face(p(-1,0),p(1,0),p(1,1),p(-1,1),'#ffffff',kind,1,[...s(0,1),...s(1,1),...s(1,0),...s(0,0)])
  }
  screen(0,.245,.1912,.068,.028,0,0,256,104)
  g.box(.095,.218,.172,.118,.046,.011,rubber)
  g.box(.095,.263,.184,.122,.0028,.043,hide)
  screen(.095,.223,.166,.111,.038,0,106,232,84)
  screen(0,.328,.1136,.065,.014,256,0,128,28,2)
  // The upper dash, brushed trim strip, vents, switches and footwell.
  g.box(0,.141,.19,.399,.084,.046,hide)
  g.box(0,.206,.167,.396,.0029,.007,trim)
  g.box(0,.204,.166,.395,.0011,.007,'#4ebbc1',0,3)
  g.box(0,.148,.176,.094,.073,.038,panel)
  g.box(-.107,.169,.165,.11,.026,.005,'#324354')
  g.box(-.106,.191,.161,.042,.003,.006,trim)
  for(const [x,w] of [[-.157,.045],[-.021,.033],[.021,.033],[.173,.032]]){
    g.box(x,.215,.174,w,.015,.01,rubber)
    for(let j=0;j<4;j++)g.box(x,.216+j*.0037,.168,w,.001,.003,'#62717a')
    g.box(x,.221,.165,w*.24,.0025,.004,'#a6b9bd')
  }
  g.tri([.0033,.218,.166],[-.0033,.218,.166],[0,.224,.166],'#f15a48',3)
  for(let i=-2;i<=2;i++)g.box(i*.014,.194,.156,.011,.003,.004,'#639199',0,3)
  for(const s of [-1,1]){
    g.box(s*.2,.129,-.026,.015,.108,.452,panel)
    g.box(s*.193,.215,.065,.009,.018,.201,hide)
    g.box(s*.19,.213,.068,.004,.001,.195,'#52979d',0,3)
    g.box(s*.19,.21,.11,.005,.006,.046,trim)
    const center=[s*.026,.18,.15]
    g.tube(center,[s*.026,.18,.158],.009,trim,12)
    g.tube([s*.026,.18,.149],[s*.026,.18,.154],.007,hide,12)
    g.box(s*.026,.184,.148,.001,.003,.002,'#e8d5a1',0,3)
    g.tube([.095+s*.023,.166,.017],[.095+s*.027,.179,.141],.024,'#202c3e',8)
    g.gem(.095+s*.027,.179,.144,.022,.023,.026,'#263448')
  }
  g.box(0,.13,.075,.048,.04,.191,hide)
  g.box(0,.17,.109,.042,.002,.071,trim)
  g.box(0,.172,.109,.038,.002,.065,rubber)
  g.cyl(0,.174,.117,.018,.012,hide,12,.007)
  g.cyl(0,.186,.117,.006,.008,trim,10)
  g.cyl(0,.193,.117,.007,.006,hide,12,.011,0,1.38)
  g.cyl(0,.199,.117,.011,.005,panel,12,.01,0,1.38)
  g.cyl(0,.204,.117,.01,.001,trim,12,.008,0,1.27)
  g.cyl(0,.205,.117,.008,.001,rubber,12,.008,0,1.27)
  for(const s of [-1,1])g.box(.004*s,.206,.117,.0008,.0005,.009,trim)
  g.box(0,.206,.117,.009,.0005,.0007,trim)
  return g.geometry()
}

function navigator(objects){
  const map=new Path2D(),avenues=new Path2D(),water=new Path2D(),lots=new Path2D()
  const rect=new Path2D();rect.rect(-.45,-.45,.9,.9)
  for(const m of objects.values()){
    const size=m.userData.footprint
    if(size){
      const matrix=new DOMMatrix().translate(m.position.x,m.position.z)
        .rotate(-m.rotation.y*180/Math.PI).scale(size.w,size.d)
      lots.addPath(rect,matrix)
    }
    const r=m.userData.route
    if(!r||r.o.kind==='foot')continue
    const road=r.o.kind==='main'?avenues:map
    road.moveTo(r.pts[0].x,r.pts[0].z)
    for(const p of r.pts)road.lineTo(p.x,p.z)
  }
  for(let x=-140;x<=140;x+=2)water.lineTo(x,north(x))
  for(let x=140;x>=-140;x-=2)water.lineTo(x,south(x))
  water.closePath()
  return (ctx,c,p)=>{
    ctx.save()
    ctx.beginPath();ctx.rect(0,0,256,104);ctx.clip()
    ctx.fillStyle='#122638';ctx.fillRect(0,0,256,104)
    // Project world X,Z along right and forward in the same convention
    // as the simulation. Highlight only the route already chosen by it.
    ctx.translate(122,78)
    ctx.transform(-7*p.tz,-7*p.tx,7*p.tx,-7*p.tz,0,0)
    ctx.translate(-p.x,-p.z)
    ctx.fillStyle='#2c4455';ctx.fill(lots)
    ctx.fillStyle='#144f68';ctx.fill(water)
    ctx.lineJoin=ctx.lineCap='round'
    ctx.strokeStyle='#3b6476';ctx.lineWidth=.8;ctx.stroke(map)
    ctx.strokeStyle='#54707e';ctx.lineWidth=1.52;ctx.stroke(avenues)
    const turn=c.path||c.turn
    ctx.beginPath();ctx.moveTo(p.x,p.z)
    for(let i=1;i<=38;i++){
      const d=i*.39,u=turn?(c.path?c.u:c.d-turn.entry)+d:-1
      let a
      if(u<0){
        if(c.d+d>c.lane.end)break
        a=lanePose(c.lane,c.d+d)
      }else if(u<=turn.len)a=arcPose(turn,u)
      else{
        const at=turn.exit+u-turn.len
        if(at>turn.out.end)break
        a=lanePose(turn.out,at)
      }
      ctx.lineTo(a.x,a.z)
    }
    ctx.lineWidth=1.38;ctx.strokeStyle='#103545';ctx.stroke()
    ctx.lineWidth=.92;ctx.strokeStyle='#42efd0';ctx.stroke()
    ctx.restore()
    ctx.fillStyle='#ffbd4b';ctx.strokeStyle='#fff6da';ctx.lineWidth=2.5
    ctx.beginPath();ctx.moveTo(122,63);ctx.lineTo(132,87);ctx.lineTo(122,83);ctx.lineTo(112,87);ctx.closePath()
    ctx.fill();ctx.stroke()
    ctx.fillStyle='#061823';ctx.beginPath();ctx.roundRect(6,6,54,54,12);ctx.fill()
    const turnSign=turn&&(c.path||turn.entry-c.d<9)?turn.dir:0
    ctx.save();ctx.translate(33,33);ctx.scale(turnSign||1,1)
    ctx.beginPath()
    if(turnSign){
      ctx.moveTo(-8,16);ctx.lineTo(-8,-2);ctx.lineTo(14,-2)
      ctx.moveTo(4,-12);ctx.lineTo(14,-2);ctx.lineTo(4,8)
    }else{
      ctx.moveTo(0,15);ctx.lineTo(0,-14);ctx.moveTo(-11,-3);ctx.lineTo(0,-14);ctx.lineTo(11,-3)
    }
    ctx.lineWidth=5;ctx.lineJoin='round';ctx.strokeStyle='#87ffdc';ctx.stroke();ctx.restore()
    ctx.fillStyle='#081a2b';ctx.beginPath();ctx.roundRect(185,6,65,68,11);ctx.fill()
    ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.font='bold 37px sans-serif'
    ctx.fillText(speed(p),218,44)
    ctx.fillStyle='#b0d1e1';ctx.font='600 17px sans-serif';ctx.fillText('km/h',218,65)
    ctx.textAlign='left';ctx.fillStyle='#d2e7f2';ctx.font='700 12px sans-serif';ctx.fillText('CITYLOOM',181,97)
  }
}

// A 1.1-unit car represents a ~4.6 m sedan. This is a scale readout.
const speed=p=>Math.round(p.speed*4.2*3.6)
function dials(ctx,p){
  ctx.fillStyle='#0b1623';ctx.fillRect(0,105,233,87)
  const kmh=speed(p)
  for(const s of [-1,1]){
    ctx.save();ctx.translate(116+74*s,148)
    const arc=(r,angle,colour,w)=>{
      ctx.beginPath();ctx.arc(0,0,r,2.46,2.46+angle)
      ctx.strokeStyle=colour;ctx.lineWidth=w;ctx.stroke()
    }
    const fraction=s<0?kmh/90:.11+kmh/134
    arc(33,4.5,'#365266',3);arc(33,4.5*fraction,s<0?'#6aeedc':'#f4be67',4)
    for(let i=0;i<=20;i++){
      const a=2.46+4.5*i/20,u=Math.cos(a),v=Math.sin(a)
      ctx.beginPath();ctx.moveTo(29*u,29*v);ctx.lineTo((i%5?26:22)*u,(i%5?26:22)*v)
      ctx.strokeStyle='#b7dce4';ctx.lineWidth=i%5?1:2;ctx.stroke()
    }
    ctx.rotate(2.46+fraction*4.5);ctx.fillStyle='#ff8257';ctx.fillRect(-4,-1.5,30,3);ctx.restore()
  }
  ctx.textAlign='center';ctx.fillStyle='#effffb';ctx.font='bold 32px sans-serif';ctx.fillText(kmh,116,155)
  ctx.font='11px sans-serif';ctx.fillText('km/h',116,171);ctx.textAlign='left'
  if(p.blink){
    ctx.save();ctx.translate(116+p.blink*20,118);ctx.scale(p.blink,1)
    ctx.fillStyle='#45f696';ctx.fillRect(-7,-2,9,4)
    ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(0,-6);ctx.lineTo(0,6);ctx.fill();ctx.restore()
  }
}

// A low-cost mirror cue. Project following vehicles into the narrow
// opening between the rear headrests without re-rendering the city.
function rear(ctx,c,p,traffic,night){
  ctx.save();ctx.translate(256,0);ctx.beginPath();ctx.rect(0,0,128,28);ctx.clip()
  ctx.fillStyle=night?'#182639':'#8faaba';ctx.fillRect(0,0,128,28)
  ctx.fillStyle=night?'#232b37':'#61727a';ctx.fillRect(0,12,128,16)
  for(const other of traffic.cars){
    if(other===c)continue
    const q=other.visual,dx=q.x-p.x,dz=q.z-p.z,d=-dx*p.tx-dz*p.tz
    if(q.opacity<.5||d<.8||d>10||Math.abs(q.y-p.y)>.6)continue
    const x=64-104*(dx*p.tz-dz*p.tx)/d,y=10+11/d,r=22/d
    if(x< -r||x>128+r||q.tx*p.tx+q.tz*p.tz<.4)continue
    ctx.fillStyle='#394759';ctx.fillRect(x-r,y-r*.46,r*2,r*.94)
    ctx.fillStyle='#142334';ctx.fillRect(x-r*.72,y-r*.38,r*1.44,r*.43)
    ctx.fillStyle=night?'#ffefbf':'#c8dbdf'
    for(const s of [-1,1])ctx.fillRect(x+s*r*.69-r*.15,y+r*.12,r*.3,r*.19)
  }
  ctx.fillStyle='#131f2b'
  for(const x of [1,96]){ctx.beginPath();ctx.roundRect(x,13,31,25,5);ctx.fill()}
  ctx.fillRect(0,24,128,4);ctx.restore()
}
export function dashboard(objects,traffic,phone,ridingLight){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d'),map=navigator(objects)
  const screen=new T.CanvasTexture(canvas)
  screen.colorSpace=T.SRGBColorSpace
  screen.generateMipmaps=false;screen.minFilter=T.LinearFilter
  const uniforms={ridingLight,screen:{value:screen},high:{value:0},night:{value:0}}
  const material=new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      attribute float kind;
      varying vec2 uv0;varying float display;varying vec3 tint;
      uniform float high,night;
      uniform vec3 ridingLight;
      void main(){
        vec3 p=position;
        if(kind==2.)p.y+=high;
        display=kind==1.||kind==2.?1.:0.;
        tint=color*(kind==3.?.86:mix(.84,.32,night)*(.81+.16*normal.y-.21*normal.z));
        if(kind==0.)tint+=color*night*ridingLight*(.27+.46*max(normal.y,0.));
        uv0=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D screen;
      varying vec2 uv0;varying float display;varying vec3 tint;
      void main(){
        gl_FragColor=vec4(display>.5?texture2D(screen,uv0).rgb:tint,1.);
        #include <colorspace_fragment>
      }`})
  const mesh=new T.Mesh(fittings(),material)
  mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.raycast=()=>{}
  let frame=-1,lastCar=null,mood=-1,blink
  function update(car,t,light){
    const step=Math.floor(t*(phone?10:16))
    const p=car.visual
    if(lastCar===car&&frame===step&&light===mood&&blink===p.blink)return
    frame=step;lastCar=car;mood=light;blink=p.blink
    uniforms.high.value=car.wagon?.037:0
    uniforms.night.value=light===2?1:light===1?.43:0
    map(ctx,car,p);dials(ctx,p);rear(ctx,car,p,traffic,light===2)
    screen.needsUpdate=true
  }
  return {mesh,update,dispose(){mesh.removeFromParent();mesh.geometry.dispose();material.dispose();screen.dispose()}}
}
