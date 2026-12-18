import {Geo,canopy,tuft,lamp,stripes,mix,shade} from './geo.js'
import {PI,TAU,random,clamp} from './plan.js'
const snow='#fff6dc',iron='#314958',red='#ec5c44',teal='#288782',stone='#dedac8'
import {auto} from './vehicles.js'
function seat(g,x,y,z,a=0){
  const d=(u,h,v,w,t,l,c)=>g.box(x+Math.cos(a)*u+Math.sin(a)*v,y+h,z+Math.cos(a)*v-Math.sin(a)*u,w,t,l,c,a)
  for(let i of [-1,1])d(.383*i,0,0,.052,.148,.212,iron)
  for(let i of [-1,0,1])d(0,.14,i*.083,1.11,.032,.075,'#ac704c')
  for(let i of [0,1])d(0,.194+.071*i,-.11,1.11,.06,.032,'#b9794e')
  for(let i of [-1,1])d(i*.38,.103,-.119,.025,.198,.026,iron)
}
function fountain(g){
  for(const [r,y,col] of [[1.49,.05,stone],[1.23,.18,'#a4957c'],[1.16,.26,snow],[1.03,.277,'#4ec7cb']])
    g.cyl(0,y-.05,0,r,.056,col,28)
  g.cyl(0,.24,0,1.2,.013,snow,30)
  g.cyl(0,.2,0,1.17,.033,'#a9c6c7',30)
  g.cyl(0,.285,0,.22,.76,'#b4dfdf',12,.07)
  for(let i=0;i<8;i++){
    let a=TAU*i/8
    const p=t=>[Math.sin(a)*t*.83, .3+.68*(1-t)+2.1*t*(1-t),Math.cos(a)*t*.83]
    for(let j=0;j<6;j++)g.beam(p(j/6),p((j+1)/6),.031,'#d3ffff',1)
    g.gem(...p(1),.125,.095,.125,'#efffff')
  }
}
function wheel(g,root,mat){
  const R=4.35,Y=5.52
  g.box(0,0,0,8.6,.145,4.26,stone)
  for(let s of [-1,1]){
    for(let t of [-1,1]){
      let x=t*2.28
      g.box(x,.12,1.51*s,.69,.44,.86,iron)
      g.beam([x,.47,1.51*s],[0,Y,.92*s],.29,red)
      g.beam([x,.47,1.2*s],[0,Y,.78*s],.12,snow)
    }
    g.box(0,.39,s*1.54,4.6,.21,.22,red)
  }
  g.beam([0,Y,-1.19],[0,Y,1.19],.45,iron)
  const h=new Geo()
  const pos=(t,r,z)=>[r*Math.cos(t*TAU),r*Math.sin(t*TAU),z]
  for(let i=0;i<20;i++){
    let t=i/20,u=t+1/20,m=(t+u)/2
    for(let s of [-1,1]){
      const z=s*.4
      h.beam(pos(t,R,z),pos(u,R,z),.105,red)
      h.beam(pos(t,R-.36,z),pos(u,R-.36,z),.083,snow,3)
      h.beam(pos(t,R,z),pos(m,R-.36,z),.045,snow)
      h.beam(pos(u,R,z),pos(m,R-.36,z),.045,snow)
      h.beam([0,0,.52*s],pos(t,R,z),.044,snow)
      if(i%2===0)h.beam([0,0,.5*s],pos(t,R-.33,z),.065,red)
    }
    for(let s of [-1,1])g.glow(R*Math.cos(t*TAU),Y+R*Math.sin(t*TAU),s*.47,.48,i%2+1)
    h.beam(pos(t,R,.48),pos(t,R,-.48),.072,iron)
  }
  h.gem(0,0,0,.53,.53,1.15,red)
  const rotor=h.mesh(mat)
  rotor.position.y=Y
  root.add(rotor)
  let gondolas=[]
  for(let i=0;i<20;i++){
    let g=new Geo(),color=[red,'#ffbb40',teal,'#fff1d2'][i%4]
    g.box(0,-.81,0,.58,.264,.68,color)
    g.box(0,-.55,0,.51,.369,.62,'#416589',0,2)
    g.box(0,-.18,0,.586,.092,.68,color)
    g.box(0,-.14,0,.066,.15,.088,iron)
    for(let s of [-1,1]){
      g.box(0,-.558,s*.321,.519,.034,.028,snow)
      g.box(0,-.54,s*.316,.023,.355,.022,iron)
      g.box(s*.262,-.54,0,.019,.355,.04,iron)
    }
    let m=g.mesh(mat,false);m.position.fromArray(pos(i/20,R,0))
    gondolas.push(m);rotor.add(m)
  }
  root.userData.tick=t=>{rotor.rotation.z=-t*.079;for(let m of gondolas)m.rotation.z=t*.079}
}
function spire(g) {
  g.cyl(0,.01,0,2.42,.22,stone,24)
  g.cyl(0,.23,0,1.5,2,iron,16,1)
  g.cyl(0,1,0,.73,12,red,14,.33)
  for(let i=0;i<6;i++){
    const v=t=>[Math.sin(TAU*t/6)*1.95,.15,Math.cos(TAU*t/6)*1.95]
    g.beam(v(i),[0,11,0],.24,snow)
  }
  for(let [y,h,r,u,c] of [[9,.75,1.05,2.16,snow],[9.75,.33,2.16,2.05,red],[10.08,1.28,2.05,2.28,'#4d819b'],[11.36,.38,2.42,2.42,snow],[11.74,.28,2.42,1.28,red],[12,.93,1.3,.47,snow]])
    g.cyl(0,y,0,r,h,c,30,u,c==='#4d819b'?2:0)
  for(let i=0;i<7;i++)g.cyl(0,12.9+i*.57,0,.265-i*.034,.575,i%2===0?red:snow)
  g.gem(0,16.91,0,.12,.15,.12,red,4)
}
function hall(g){
  g.box(0,.01,0,8,.17,6,stone)
  g.box(0,.18,0,7.3,.15,5.58,'#ffefd2')
  g.box(0,.33,0,6.7,1.73,5.2,'#327795',0,1)
  for(let i=-9;i<=9;i++)g.box(i*.36,.34,0,.061,1.82,5.3,snow)
  for(let row=0;row<3;row++){
    const x=(row-1)*2.35
    const p=(u,v)=>[x+u*1.2,2.06+(4*v*(1-v))*(2.7-.45*Math.abs(row-1))*(1-.39*Math.abs(u))+.26*u,v*5.7-2.85]
    for(let i=0;i<14;i++){
      let t=i/14,j=(i+1)/14
      for(let side of [-1,1]){
        let a=p(0,t),b=p(side,t),c=p(side,j),d=p(0,j)
        g.face(a,b,c,d,i%2?snow:'#edead9')
        g.beam(b,c,.09,teal)
        if(row!==1)g.face([b[0],2,b[2]],b,c,[c[0],2,c[2]],'#8cb7bc',1)
      }
    }
  }
}
function basketball(g){
  g.box(0,0,0,6,.058,4,'#619383',0,24)
  g.box(0,.058,0,5.47,.028,3.58,'#c66342',0,24)
  const stripe=(x,z,w,d)=>g.box(x,.094,z,w,.004,d,snow)
  for(const i of [-1,1]){
    g.box(i*1.91,.086,0,1.24,.005,1.09,'#dc9958',0,24)
    stripe(i*2.53,0,.021,3.21)
    stripe(0,i*1.6,5.07,.021)
    stripe(i*1.29,0,.02,1.1)
    for(const s of [-1,1]){
      stripe(i*1.91,s*.54,1.24,.018)
      stripe(i*2.246,s*1.44,.566,.018)
    }
    g.ring(i*1.29,.097,0,.408,.389,snow,32)
    const arc=(j,r)=>[i*(1.965-r*Math.sin(j*PI/36)),.096,r*Math.cos(j*PI/36)]
    for(let j=0;j<36;j++)g.face(arc(j,1.45),arc(j+1,1.45),arc(j+1,1.431),arc(j,1.431),snow)
    // Keep the stanchion outside the baseline. A braced arm carries the
    // board, rim, and two opposing sets of strings tapered toward the floor.
    g.box(i*2.81,.058,0,.088,.997,.079,iron,0,23)
    g.box(i*2.81,.058,0,.133,.446,.133,'#2d4956',0,24)
    g.beam([i*2.8,.682,0],[i*2.48,.982,0],.039,iron,23)
    g.box(i*2.625,.98,0,.39,.058,.058,iron,0,23)
    g.box(i*2.43,.855,0,.048,.347,.58,iron)
    g.box(i*2.401,.87,0,.014,.316,.55,snow)
    for(const s of [-1,1]){
      g.box(i*2.392,.955,s*.112,.008,.164,.014,red)
      g.box(i*2.392,1.029+s*.079,0,.008,.014,.234,red)
    }
    g.box(i*2.37,.92,0,.08,.022,.122,red)
    const knot=(j,r,h)=>[i*2.248+r*Math.cos(j*TAU/10),h,r*Math.sin(j*TAU/10)]
    for(let j=0;j<10;j++){
      g.tube(knot(j,.095,.94),knot(j+1,.095,.94),.009,red,5)
      for(const s of [-1,1])g.beam(knot(j,.095,.936),knot(j+s*1.45,.057,.783),.004,snow)
    }
  }
  stripe(0,0,.019,3.22)
  g.ring(0,.099,0,.405,.386,snow,32)
}
export function prop(g,o,root,mat) {
  const rng=random(o.id*5199),w=o.w,d=o.d
  switch(o.kind){
    case 'tree':case 'bloom':case 'pine':canopy(g,0,0,0,o.kind,rng);break
    case 'bench':seat(g,0,.02,0);break
    case 'light':lamp(g,0,.02,0);break
    case 'car':{
      for(let s of [-1,1])stripes(g,0,.018,s*.485,1.79,.038,stone)
      // Turn the parking bay to match the editable footprint.
      const k=new Geo();auto(k,o.id)
      let m=k.mesh(mat);m.userData.parked={wagon:o.id%2===0};m.rotation.y=PI/2;m.position.y=.016;root.add(m)
      for(let s of [-1,1])stripes(g,s*.94,.019,0,.035,.99,stone)
      break
    }
    case 'stop':{
      g.emit('store',0,1.24,.011,0,1,1.07,4)
      g.glow(0,1.24,.48,.62,2);g.glow(0,.14,.36,1.46,0)
      g.box(0,.01,0,2.4,.12,1,stone)
      // A single surface per pane keeps the shelter readable from both sides.
      const glass=new Geo()
      glass.face([-1.12,.157,-.33],[1.12,.157,-.33],[1.12,1.31,-.33],[-1.12,1.31,-.33],snow)
      for(const s of [-1,1]){
        const x=s*1.12
        glass.face([x,.157,-.33],[x,.157,.355],[x,1.31,.355],[x,1.31,-.33],snow)
        g.box(x,.135,0,.03,.031,.734,iron)
        g.box(x,1.264,0,.03,.047,.734,iron)
        g.box(x,.704,0,.015,.012,.716,teal)
        for(let k=-3;k<=3;k++)g.box(x,.759,k*.092,.054,.047,.013,teal)
        g.box(x,.914,0,.036,.218,.513,teal)
        const edge=x+s*.02
        g.face([edge,.925,s*.244],[edge,.925,-s*.244],[edge,1.121,-s*.244],[edge,1.121,s*.244],snow,81)
      }
      const panes=glass.mesh(mat?.userData?.shelter||mat,false)
      panes.userData.shelter=true
      root.add(panes)
      for(let i=0;i<4;i++)g.box(.78,.394+i*.101,-.203,.26,.041,.048,iron)
      // The shore sees the rear face of the shelter. Use a framed harbour
      // poster and an outer timetable there as well as the one for passengers.
      for(const x of [-1.08,-.28,.49,1.08])g.box(x,.128,-.381,.047,1.182,.052,iron)
      g.box(0,.184,-.383,2.21,.059,.052,iron)
      g.box(0,1.204,-.383,2.21,.079,.052,iron)
      for(const s of [-1,1]){
        g.box(s*1.122,.151,.357,.046,1.16,.041,iron)
        g.box(s*1.122,.764,0,.052,.036,.756,snow)
      }
      for(const [x,w,map] of [[-.675,.681,95],[.097,.643,150]]){
        g.box(x,.287,-.391,w+.053,.838,.063,iron)
        g.face([x+w/2,.317,-.426],[x-w/2,.317,-.426],[x-w/2,1.104,-.426],[x+w/2,1.104,-.426],snow,map)
      }
      g.box(.784,.652,-.39,.49,.024,.032,snow)
      g.box(.784,.698,-.39,.49,.046,.032,'#f3b54d')
      g.box(.71,1.44,0,.52,.27,.146,iron)
      g.box(.71,1.72,0,.59,.035,.16,teal)
      seat(g,-.28,.12,-.04)
      for(let x of [-1,.56,1])g.box(x,.12,-.28,.066,1.2,.1,iron)
      g.box(0,1.31,0,2.46,.097,1,teal)
      g.box(.71,1.404,0,.49,.041,.084,iron)
      for(const x of [-.832,-.32,.192])stripes(g,x,1.41,0,.489,.797,snow,0,83)
      g.box(.77,.36,-.25,.35,.73,.05,snow)
      g.face([.59,.36,-.215],[.95,.36,-.215],[.95,1.09,-.215],[.59,1.09,-.215],snow,150)
      for(const side of [-1,1]){
        const z=side*.083
        g.face([.71-side*.25,1.44,z],[.71+side*.25,1.44,z],[.71+side*.25,1.707,z],[.71-side*.25,1.707,z],snow,81)
      }
      g.box(0,1.27,.44,2.32,.069,.097,'#fffbd7',0,3);break
    }
    case 'kiosk':{
      const awning=[red,'#2b9386','#df9b38','#cd573f','#436590'][o.id%5]
      g.emit('store',0,.97,.914,0,1,.79,3)
      g.glow(0,1.05,.97,.59);g.glow(0,.04,1.3,1.86,0)
      g.box(0,.01,0,2.3,.1,1.9,stone)
      g.box(0,.11,0,1.81,1.23,1.56,'#d49357')
      g.box(0,.67,.72,1.51,.54,.174,iron)
      g.box(0,.61,.8,1.68,.095,.46,snow,0,20)
      g.face([-.717,.698,.812],[.717,.698,.812],[.717,1.174,.812],[-.717,1.174,.812],iron,113)
      g.box(0,1.102,.845,1.48,.034,.029,snow,0,3)
      for(let i=0;i<6;i++)g.box((i-2.5)*.267,.131,.782,.012,.453,.01,'#935738')
      for(let i=-4;i<=4;i++){
        g.box(i*.226,1.3,0,.226,.11,2,i%2?snow:awning)
        g.box(i*.226,1.16,.96,.226,.16,.07,i%2?snow:awning)
      }
      g.box(0,1.4,0,.86,.35,.12,awning)
      for(const z of [-.065,.065]){
        g.box(-.085,1.478,z,.24,.16,.018,snow)
        g.box(.072,1.526,z,.096,.079,.018,snow)
        g.box(-.078,1.448,z,.42,.034,.02,snow)
      }
      g.box(0,.268,-.798,1.32,.79,.049,iron)
      g.box(0,.317,-.84,1.21,.68,.048,'#386c77',0,1)
      g.face([.592,.323,-.867],[-.592,.323,-.867],[-.592,.98,-.867],[.592,.98,-.867],iron,113)
      for(let b of [-1,1])g.box(b*.199,.31,-.88,.031,.71,.071,snow)
      g.box(0,.237,-.902,1.56,.093,.228,snow)
      for(let s of [-1,1]){
        g.box(s*.913,.31,0,.041,.81,1.17,iron)
        g.box(s*.938,.38,0,.023,.66,1.025,'#4b8087',0,1)
        const v=s*.956
        g.face([v,.389,s*.502],[v,.389,-s*.502],[v,1.028,-s*.502],[v,1.028,s*.502],iron,113)
        g.box(s*.95,.38,0,.024,.66,.04,snow)
        g.box(s*.75,.68,.85,.061,.55,.063,snow)
        g.cyl(s*.54,.7,.91,.093,.131,snow,9,.117)
      }
      g.box(0,.72,.838,.48,.264,.096,'#5c5848')
      g.box(0,.77,.893,.37,.093,.03,snow,0,3)
      break
    }
    case 'park':case 'lawn':
      g.box(0,.01,0,w,.065,d,stone)
      g.box(0,.075,0,w-.17,.065,d-.17,'#9cc363',0,-2)
      if(o.kind==='park'){
        stripes(g,0,.144,0,.64,d,'#efe0b6')
        stripes(g,0,.145,0,w,.62,'#efe0b6')
        for(let i of [-1,1])for(let j of [-1,1])canopy(g,i*w*.285,.139,j*d*.31,rng()<.27?'bloom':'tree',rng,clamp(Math.min(w,d)/5,.4,1.3))
        if(w>4&&d>4)seat(g,-1.17,.143,-.61)
      }
      for(let i=0;i<w*d*1.4;i++){
        let x=(rng()-.5)*(w-.4),z=(rng()-.5)*(d-.4)
        if(o.kind==='park'&&(Math.abs(x)<.39||Math.abs(z)<.39))continue
        tuft(g,x,.14,z,.184+.051*Math.cos(i),x*9+z,i%2+(rng()<.3?2:0))
      }break
    case 'court':basketball(g);break
    case 'wheel':wheel(g,root,mat);break
    case 'spire':spire(g);break
    case 'hall':hall(g);break
    case 'fountain':fountain(g);break
    case 'beacon':
      g.glow(0,4.86,.45,1.85);g.glow(0,4.86,-.45,1.85)
      g.cyl(0,.006,0,1.44,.25,stone,16)
      for(let i=0;i<5;i++)g.cyl(0,.25+.79*i,0,1-i*.092,.792,i%2?red:snow,12,.91-i*.092)
      // Lantern walk, guard rails, slit windows and the keeper's entrance.
      for(let i=0;i<16;i++){
        const p=(j,y)=>[.741*Math.sin(j*PI/8),y,.741*Math.cos(j*PI/8)]
        g.beam(p(i,4.38),p(i,4.669),.022,iron)
        for(const y of [4.522,4.666])g.beam(p(i,y),p(i+1,y),.023,iron)
      }
      for(let i=1;i<5;i++){
        const a=i*PI*.5,r=1.014-i*.092,u=Math.sin(a)*r,v=Math.cos(a)*r
        g.box(u,.437+.79*i,v,.131,.246,.067,iron,a)
        g.box(u*1.049,.461+.79*i,v*1.049,.083,.198,.012,'#ffc763',a,3)
      }
      g.box(0,.253,1.003,.396,.682,.071,iron)
      g.box(0,.256,1.043,.32,.604,.032,'#93513c',0,20)
      g.box(0,.845,1.091,.47,.067,.202,iron)
      g.cyl(0,4.2,0,.8,.19,iron,16)
      g.cyl(0,4.39,0,.48,.88,'#ffcd63',10,.48,3)
      g.cyl(0,5.27,0,.72,.56,red,12,.06)
      g.cyl(0,5.8,0,.052,.38,iron,8)
      for(let i=0;i<8;i++)g.cyl(.49*Math.sin(i*PI/4),4.36,.49*Math.cos(i*PI/4),.035,.92,iron,6)
      break
  }
}
