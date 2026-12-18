import {passengerView} from './passenger.js'
import {scenes,trackingView,cabinView} from './study-shots.js'
import {World,mood} from './view.js'
import {parsePlan,clamp} from './plan.js'
import city from '../maps/云津市.json'

// A read-only view of the shipped map. No editor saves, scripted car paths
// or image sequences. Reuse the same traffic, gait, wind, glass and lighting.
const $=key=>document.getElementById(key)
const canvas=document.querySelector('canvas')
let w
try{
  w=new World(canvas)
  w.sync(parsePlan(city).objects)
}catch(error){
  $('boot').textContent='请在支持 WebGL 2 的浏览器中开启硬件加速后重试'
  throw error
}
const street=w.objects.get(11).userData
const traffic=street.traffic
const buttons=scenes.map(scene=>{
  const b=document.createElement('button')
  b.textContent=scene.label;b.dataset.scene=scene.key
  b.onclick=()=>{
    choose(scene,!!passenger&&!!scene.passenger)
  }
  document.querySelector('nav').append(b)
  return b
})
let shot,elapsed=0,rate,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let yaw=0,pitch=0,drag=null,dirty=true,changed=true,prev=0
let passenger=null
function setPassenger(active){
  if(active&&!passenger)passenger=passengerView(w,traffic)
  if(!active&&passenger){passenger.dispose();passenger=null}
  const b=$('passenger')
  b.hidden=!shot.passenger;b.setAttribute('aria-pressed',String(active))
  b.textContent=active?'回到车外':'坐进副驾'
  $('caption').textContent=active?(shot.key==='lights'?'看前车松开刹车，再看车队起步，拖动画面可环顾':'看路口和方向盘，向右拖动画面看驾驶员'):shot.caption
  const hash='#'+shot.key+(active?'-in':'')
  if(location.hash!==hash)history.replaceState(null,'',hash)
  yaw=pitch=0;prev=0;dirty=changed=true
}
$('passenger').onclick=()=>setPassenger(!passenger)
function choose(scene,active=false){
  shot=scene;elapsed=0;yaw=pitch=0;prev=0
  rate=shot.speed;w.lighting(shot.light||0)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(shot===scenes[i])))
  setPassenger(active)
  changed=true;update()
}
function update(){
  $('speed').textContent=rate+'×'
  $('play').textContent=playing?'暂停':'播放'
  $('mood').textContent=mood[w.mood][0]
  dirty=true
}
let lastTime=null
function frame(){
  const f=elapsed/shot.duration,t=shot.start+elapsed
  // Re-enter the opening minute before a backwards seek on a late shot.
  if(t>60&&(lastTime===null||lastTime>t||t-lastTime>60))traffic.tick(36)
  traffic.present(t);lastTime=t
  const portrait=w.cam.aspect<.95,blend=.5-.5*Math.cos(Math.PI*f)
  let eye,aim,fov
  if(passenger){
    passenger.update(traffic.cars[shot.passenger-1],t,yaw,pitch)
  }else if(shot.seat){
    const view=cabinView(shot,traffic.cars[shot.seat-1].visual,blend,w.cam.aspect)
    eye=view.eye;aim=view.aim;fov=view.fov
  }else if(shot.car){
    const pose=traffic.cars[shot.car-1].visual
    const view=trackingView(shot,pose,blend,w.cam.aspect)
    eye=view.eye;aim=view.aim;fov=view.fov
  }else if(shot.key==='rush'){
    eye=[-42.98-.61*blend,1.69+.64*blend,-18.68-.15*blend]
    aim=[portrait?-43.55:-44.18,.46,-24.05]
    fov=portrait?85:63
  }else if(shot.key==='lights'){
    eye=[-52.43+.14*blend,portrait?.835:.769,-23.67-.052*blend]
    aim=[-47.39+.44*blend,portrait?.484:.212,portrait?-23.43:-23.18]
    fov=portrait?79:59
  }else if(shot.key==='night'){
    // Leave the crossing in view after the leader passes the first beam.
    eye=portrait?[-45.62-1.23*blend,.735+.22*blend,-22.15-.54*blend]:
      [-45.18-.88*blend,.66+.247*blend,-22.09-.64*blend]
    aim=[-43.05-1.34*blend,portrait?.385:.271,portrait?-20.98:-21.095]
    fov=portrait?76:47
  }else if(shot.key==='cross'){
    const block=w.objects.get(1).userData
    block.walk(t)
    const a=block.walkers.instanceMatrix.array,base=16*16
    const x=a[base+12],z=a[base+14]
    eye=portrait?[-45.02-1.35*blend,.967+.41*blend,-19.55]:
      [-44.48-1.86*blend,.804+.569*blend,-19.82]
    aim=[x+.23,a[base+13]+(portrait?.26:.22),z-.14]
    fov=portrait?71:53
  }else if(shot.key==='walk'){
    const pose=street.walkers
    // The instanced mesh follows the same clock as all of the other streets.
    street.walk(t)
    const a=pose.instanceMatrix.array,base=3*16
    const x=a[base+12],z=a[base+14],y=a[base+13]
    eye=[x+.38,y+.28,z+.939]
    aim=[x-(portrait?.06:.16),y+.173,z]
    fov=portrait?56:43
  }else if(shot.key==='leaves'){
    eye=[-22.08+.68*blend,.85+.24*blend,52.29-.17*blend]
    aim=[-19.52,1.39,portrait?51.55:51.73]
    fov=portrait?74:54
  }else{
    eye=[3.72-3.63*blend,.575,5.93-.08*blend]
    aim=[1.65+.35*Math.sin(f*Math.PI),.621,3.54]
    fov=portrait?79:53
  }
  if(!passenger){
    const cam=w.cam
    w.radius=30
    cam.position.fromArray(eye);w.target.fromArray(aim)
    cam.near=.036;cam.fov=fov;cam.updateProjectionMatrix()
    cam.lookAt(w.target);cam.rotateY(yaw);cam.rotateX(pitch);cam.updateMatrixWorld()
    w.sky.position.copy(cam.position)
  }
  if(changed)w.updateSun()
  w.draw(t)
  $('seek').value=f
  $('elapsed').value=elapsed.toFixed(1)+' 秒'
  dirty=false;changed=false
}
$('play').onclick=()=>{playing=!playing;prev=0;update()}
$('reset').onclick=()=>{elapsed=0;yaw=pitch=0;prev=0;update()}
$('seek').oninput=()=>{
  playing=false;elapsed=shot.duration*$('seek').valueAsNumber;update()
}
$('speed').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;update()}
$('mood').onclick=()=>{w.lighting((w.mood+1)%mood.length);update()}
canvas.onpointerdown=e=>{
  if(!e.isPrimary)return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,yaw,pitch}
}
canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  const s=passenger?2.62/Math.min(innerWidth,innerHeight):1.26/Math.max(320,innerHeight)
  yaw=drag.yaw+(e.clientX-drag.x)*s;pitch=clamp(drag.pitch+(e.clientY-drag.y)*s,-1.12,1.12)
  if(passenger){yaw=clamp(yaw,-1.66,1.27);pitch=clamp(pitch,-.52,.38)}
  dirty=true
}
canvas.onlostpointercapture=()=>{drag=null}
window.addEventListener('keydown',e=>{
  if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)$('play').click()}
  if(e.key==='Escape'){yaw=pitch=0;dirty=true}
})
window.addEventListener('resize',()=>{w.resize();dirty=changed=true})
document.addEventListener('visibilitychange',()=>{prev=0;dirty=true})
window.addEventListener('pageshow',()=>{dirty=true})
function loop(now){
  if(!document.hidden&&(dirty||playing&&now-prev>=31)){
    if(playing&&prev){
      elapsed+=Math.min(.1,(now-prev)*.001)*rate
      if(elapsed>shot.duration)elapsed=0
    }
    frame();prev=now
  }
  requestAnimationFrame(loop)
}
function openScene(){
  const key=location.hash.slice(1).replace(/-in$/,'')
  const scene=scenes.find(s=>s.key===key)||scenes[0]
  choose(scene,!!scene.passenger&&location.hash.endsWith('-in'))
}
window.addEventListener('hashchange',openScene)
openScene()
frame()
$('boot').hidden=true
requestAnimationFrame(loop)
