export const scenes=[
  {key:'right',label:'右转',caption:'看银灰色旅行车的转向灯、前轮和出弯方向',start:13.31,duration:3.04,speed:.5,car:30,passenger:30},
  {key:'left',label:'左转',caption:'看深绿轿车从内侧车道转进书店前的街道',start:9.06,duration:3.95,speed:.5,car:44,passenger:44},
  {key:'rush',label:'高峰',caption:'看海棠路的行人倒计时、转弯车和下一轮放行',start:41.7,duration:18,speed:1},
  {key:'cross',label:'过街',caption:'看面包店前的行人等灯，再看脚步和影子一起穿过斑马线',start:53.22,duration:7.34,speed:.5},
  {key:'lights',passenger:106,label:'车灯',caption:'看双黄线旁的车队，起步时后窗刹车灯熄灭，车后红光变淡',start:52.8,duration:7.44,speed:.5,light:2},
  {key:'night',label:'夜行',caption:'看面包店前的斑马线，行人走过车灯时，脚边的光影也在动',start:55.06,duration:4.66,speed:.5,light:2},
  {key:'arch',label:'桥头',caption:'从红拱桥看向银灰色旅行车，跟着车头看灯光如何扫过弯道',start:13.68,duration:2.81,speed:.5,light:2,car:30,passenger:30},
  {key:'cab',label:'座舱',caption:'先看手握方向盘的位置，再从侧窗看驾驶员转头和回正',start:13.96,duration:2.18,speed:.5,light:2,seat:30,passenger:30},
  {key:'nightbus',label:'夜班',caption:'跟着 32 路公交车左转，看司机的视线和双手怎么变',start:9.54,duration:3.57,speed:.5,light:2,seat:38},
  {key:'bus',label:'公交',caption:'留意公交车前轮的转角，再看后轮从哪里驶过斑马线',start:9.06,duration:5.6,speed:.5,car:38},
  {key:'fork',label:'急弯',caption:'看黄车在斜岔口绕过内侧路缘，转入右侧车道',start:90.13,duration:4.92,speed:.5,car:70,passenger:70},
  {key:'walk',label:'行人',caption:'跟着红衣行人，看脚底着地和双臂的交替摆动',start:3.22,duration:2.76,speed:.5},
  {key:'leaves',label:'树冠',caption:'看树杈之间的空隙，以及迎风的叶梢',start:1.9,duration:7.15,speed:1},
  {key:'books',label:'橱窗',caption:'沿书店横移，看门框、展台和后墙书架的相对位置',start:1.4,duration:6.4,speed:1,light:1}
]

export function trackingView(shot,{x,y,z},blend,aspect){
  const portrait=aspect<.95
  let eye,aim,fov
  if(shot.key==='arch'){
    eye=[10.53+.35*blend,.661+.16*blend,(portrait?5.61:5.84)-.15*blend]
    aim=[x+.045,y+.135,z+.04]
    fov=portrait?79:49
  }else if(shot.key==='bus'||shot.key==='fork'){
    const bus=shot.key==='bus'
    eye=bus?[6.1+.31*blend,1.31+.79*blend,-52.49]:[-59.54,2.05+.38*blend,-34.52]
    const k=portrait?1:bus?.84:.97
    aim=[x*k+(bus?8.21:-61.25)*(1-k),y+(bus?.41:portrait?.243:.13),z*k+(bus?-55.65:-37.66)*(1-k)]
    fov=portrait?(bus?78:71):(bus?46:52)
  }else{
    const right=shot.key==='right'
    // Track the simulated car. The intersection stays readable on a phone
    // without zooming in on the driving lane's vanishing point.
    eye=right?[13.46,1.82,6.43]:[8.82+.35*blend,portrait?1.19:1.42+.06*blend,10.14]
    const k=portrait?1:right?1:.84
    aim=[(right?9.89:8.71)*(1-k)+k*x,y+(right&&!portrait?.105:.28),(right?8.24:6.98)*(1-k)+k*z]
    fov=right?(portrait?74:48):(portrait?69:44)
  }
  // Hold a constant lens throughout each turn. On narrow screens the
  // horizontal field must also include the full vehicle at closest pass.
  const halfWidth=shot.key==='bus'?(portrait?.41:.63):.333
  fov=Math.max(fov,360/Math.PI*Math.atan(halfWidth/aspect))
  return {eye,aim,fov}
}

export function cabinView(shot,pose,u,aspect){
  const {x,y,z,tx,tz,size}=pose
  const world=(a,h,b)=>[x+(a*tz+b*tx)*size,y+h*size,z+(b*tz-a*tx)*size]
  const bus=shot.key==='nightbus'
  const port=aspect<.95
  if(bus){
    // Keep the full route number above the cab even in a narrow portrait.
    const distance=.958-.107*u
    const fov=Math.max(34,360/Math.PI*Math.atan(.255/(distance*aspect)))
    return {eye:world(.214-.401*u,.586-.042*u,1.013+distance),
      aim:world(.018,.491,1.013),fov}
  }
  // Begin directly in front, pass the A pillar, then look through the
  // driver's side as the rim straightens. Hold the eye at seated height.
  const sweep=Math.min(1,Math.max(0,(u-.34)/.62))
  const angle=-.21+.47*u+1.29*sweep*sweep*(3-2*sweep)
  const radius=1.086-.49*u
  return {eye:world(.095+radius*Math.sin(angle),.407-.053*u,.055+radius*Math.cos(angle)),
    aim:world((port?.09:.031)+u*(port?.006:.068),.292,.08),
    fov:(port?40:24)+6*u}
}
