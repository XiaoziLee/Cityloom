import {Geo} from './geo.js'
import {TAU} from './plan.js'

import {seatX,headY,headZ,wheelY,wheelZ,busOffset,elbow,shoulder,wrist,onWheel} from './driver.js'
export {seatX,headY,headZ,wheelY,wheelZ,busOffset} from './driver.js'
const hide='#202735',piping='#52616d',dark='#111924',chrome='#818d92'
const skin='#ecac83',lip='#a05546',hair='#382621',cloth='#6789a9'

// Ends of trim rods, sleeves and collars terminate inside another solid.
// Omit those caps from both the vertex and the index buffers.
class CabinGeo extends Geo{
  beam(a,b,r,col,fx=0,depth=r){
    super.beam(a,b,r,col,fx,depth,r>.006&&fx!==10)
  }
}

// A small loft with shared shading normals, including a narrower chin and
// different depth at the forehead and the base of the skull.
function loft(g,x,y,z,rows,colour,role,n=10){
  const vertex=(i,j)=>{
    const [h,w,d,dz=0]=rows[i],a=j*TAU/n
    return [x+w*Math.sin(a),y+h,z+dz+d*Math.cos(a)]
  }
  for(let i=1;i<rows.length;i++){
    for(let j=0;j<n;j++){
      const a=vertex(i-1,j),b=vertex(i-1,j+1),c=vertex(i,j+1),d=vertex(i,j)
      let k=g.n.length
      g.face(a,b,c,d,colour,role,.97)
      for(const [r,s] of [[i-1,j],[i-1,j+1],[i,j+1],[i,j]]){
        const u=vertex(Math.max(0,r-1),s),v=vertex(Math.min(rows.length-1,r+1),s)
        const sn=Math.sin(s*TAU/n),cs=Math.cos(s*TAU/n),h=v[1]-u[1]
        const slope=-((v[0]-u[0])*sn+(v[2]-u[2])*cs)/h
        const len=Math.hypot(1,slope)
        g.n[k++]=sn/len;g.n[k++]=slope/len;g.n[k++]=cs/len
      }
    }
  }
}
// Weld the shading of small ellipsoids without increasing triangle count.
function rounded(g,[x,y,z],w,h,d,c,kind){
  const first=g.p.length
  g.gem(x,y,z,w,h,d,c,kind)
  for(let i=first;i<g.p.length;i+=3){
    const a=(g.p[i]-x)/(w*w),b=(g.p[i+1]-y)/(h*h),f=(g.p[i+2]-z)/(d*d)
    const k=1/Math.hypot(a,b,f)
    g.n[i]=a*k;g.n[i+1]=b*k;g.n[i+2]=f*k
  }
}
function arm(g,s){
  const role=s===1?8:9
  const start=shoulder(s),mid=elbow(s,0,[]),end=wrist(s,0)
  // UV.x labels rigid segments. The hand is in wheel space and shares
  // its transform with the spokes. No interpolated elbow or rubber wrist.
  const label=(first,part)=>{for(let i=first;i<g.uv.length;i+=2)g.uv[i]=part}
  let first=g.uv.length
  g.tube(start,mid,.0165,cloth,8,role,.013,false)
  rounded(g,start,.0166,.0165,.017,cloth,role)
  rounded(g,mid,.0136,.0136,.0136,cloth,role)
  label(first,-1)
  first=g.uv.length
  g.tube(mid,end,.013,cloth,8,role,.0096,false)
  const cuff=end.map((v,i)=>v+(mid[i]-v)*.075)
  g.tube(cuff,end,.0104,'#a0b4c4',7,role,.0098)
  label(first,-2)
  const grip=(x,y,z)=>onWheel(s*x,y,z)
  rounded(g,grip(.042,.012,-.009),.009,.011,.011,skin,role)
  rounded(g,grip(.045,.013,-.0025),.007,.011,.008,skin,role)
  // Fingertips curl around the forward edge. The thumb lies on the near
  // side, crossing the index finger on the inside of the rim.
  for(let j=0;j<4;j++){
    const y=.005+j*.0049,x=Math.sqrt(.0415**2-y*y)
    rounded(g,grip(x+.0014,y,.0021),.0064,.003,.0045,skin,role)
  }
  rounded(g,grip(.035,.017,-.0065),.0053,.008,.005,skin,role)
}
function steeringWheel(g){
  const rim=(a,r,z)=>onWheel(r*Math.cos(a),r*Math.sin(a),z)
  const ring=(i,j)=>rim(i*TAU/22,.0416+.0039*Math.cos(j*TAU/5),-.002+.0039*Math.sin(j*TAU/5))
  for(let i=0;i<22;i++)for(let j=0;j<5;j++){
    let k=g.n.length
    g.face(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1),'#242e39',10)
    for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]){
      const p=ring(a,b),q=rim(a*TAU/22,.0416,-.002)
      for(let m=0;m<3;m++)g.n[k++]=(p[m]-q[m])/.0039
    }
  }
  for(const a of [.14,Math.PI-.14,-Math.PI/2]){
    g.beam(rim(a,.006,-.002),rim(a,.041,-.002),.008,hide,10)
    g.beam(rim(a,.016,-.006),rim(a,.036,-.006),.0025,chrome,10)
  }
  rounded(g,onWheel(0,0,-.004),.022,.015,.009,'#303d48',10)
  g.box(seatX,wheelY+.003,wheelZ-.0135,.009,.002,.002,chrome,0,10)
  g.tube([seatX,wheelY,wheelZ],[seatX,.227,.225],.011,dark,7)
}
function occupant(g){
  const x=seatX,y=headY,z=headZ
  const ball=(dx,dy,dz,w,h,d,c,f=1)=>rounded(g,[x+dx,y+dy,z+dz],w,h,d,c,f)
  // Roles 1..5 turn together. Eye whites, irises and lids close around
  // the same pivot so a blink stays in place as the head rotates.
  loft(g,x,y,z,[
    [-.031,.0002,.0002,.014],[-.029,.011,.011,.012],[-.02,.0185,.019,.005],
    [-.008,.0235,.024,.003],[.005,.023,.025,.001],[.016,.022,.024],
    [.023,.014,.015],[.026,.003,.004]
  ],skin,1,12)
  loft(g,x,y,z,[
    [-.014,.019,.013,-.014],[-.003,.025,.018,-.011],[.012,.026,.026,-.003],
    [.021,.025,.027],[.03,.018,.022,-.001],[.035,.0001,.0001,-.004]
  ],hair,2,12)
  ball(-.007,.019,.016,.023,.011,.014,hair,2)
  ball(.008,.018,.022,.016,.008,.008,'#4b3226',2)
  ball(.004,-.009,-.027,.021,.025,.016,hair,5)
  for(const s of [-1,1]){
    ball(.021*s,-.016,-.01,.007,.022,.013,hair,5)
    const lens=(a)=>[x+s*(.01+.0095*Math.cos(a)),y+.006*Math.sin(a),z+.03-(.01+.0095*Math.cos(a))*.214]
    for(let i=0;i<12;i++){
      const edge=(j,h)=>{
        const a=j*TAU/12,p=lens(a)
        return [p[0]+s*h*Math.cos(a),p[1]+h*Math.sin(a),p[2]]
      }
      g.face(edge(i,.0007),edge(i+1,.0007),edge(i+1,-.0007),edge(i,-.0007),dark,12)
    }
    g.beam(lens(0),[x+s*.024,y+.001,z],.0013,dark,12)
  }
  g.beam([x-.003,y+.002,z+.03],[x+.003,y+.002,z+.03],.0015,hide,12)
  loft(g,x,y,z,[
    [-.012,.0018,.001,.025],[-.01,.0043,.0028,.026],[-.008,.0036,.0037,.0264],
    [.002,.0026,.0018,.0249]
  ],'#eaa57d',1,8)
  for(const s of [-1,1]){
    g.beam([x,y-.017,z+.02498],[x+.0058*s,y-.0164,z+.02375],.00125,lip,3)
  }
  ball(0,-.018,.024,.0047,.0015,.0012,'#d58e72')
  for(const s of [-1,1]){
    ball(.023*s,-.006,0,.004,.007,.005,skin)
    ball(.022*s,.004,.009,.0035,.008,.007,hair,2)
    ball(.0095*s,.0001,.0242,.0058,.00242,.00166,'#ede2d3',4)
    ball(.009*s,.00014,.02536,.00216,.0023,.00108,'#38231c',4)
    ball(.009*s-.0006,.00092,.02624,.00055,.00053,.00044,'#fff7e5',4)
    g.beam([x+s*.005,y+.005,z+.0255],[x+s*.014,y+.006,z+.0228],.00175,hair,3)
    g.beam([x+s*.005,y+.0016,z+.026],[x+s*.014,y+.0016,z+.0235],.0011,'#643c30',4)
  }
  loft(g,x,.248,.042,[[0,.017,.016,-.004],[.019,.014,.013,-.003],[.045,.013,.014]],'#c48664',6,10)
  loft(g,x,.26,.039,[[0,.023,.018],[.01,.018,.015]],'#bac5cd',7,10)
  loft(g,x,0,.028,[[.154,.04,.024],[.226,.053,.032],[.248,.054,.029],
    [.261,.047,.026],[.27,.017,.02]],cloth,7,9)
  g.beam([x,.264,.055],[x,.203,.058],.004,'#d1dae2',0)
  for(const s of [-1,1]){
    arm(g,s)
    g.beam([x+s*.016,.266,.047],[x+s*.007,.25,.059],.007,'#adbecb')
  }
  // The shoulder belt runs from the outboard B pillar to the inner buckle.
  g.beam([.199,.302,-.064],[.143,.26,.029],.012,dark,0,.002)
  g.beam([.143,.26,.029],[.131,.249,.053],.012,dark,0,.002)
  g.beam([.131,.249,.053],[.106,.227,.061],.003,hide,0,.012)
  g.beam([.106,.227,.061],[.058,.193,.058],.003,hide,0,.012)
  steeringWheel(g)
}
function seat(g,x,z){
  g.box(x,.155,z,.126,.11,.037,hide)
  g.box(x,.228,z,.11,.041,.044,'#334150')
  for(const s of [-1,1]){
    g.cyl(x+s*.019,.259,z,.0028,.035,chrome,5)
    g.beam([x+s*.049,.19,z+.02],[x+s*.049,.256,z+.024],.006,piping)
  }
  loft(g,x,.299,z-.004,[[-.02,.029,.012],[-.015,.037,.018],[.01,.037,.017],[.02,.029,.014],[.021,.001,.001]],hide,0,8)
}
export function cabModel(style){
  const g=new CabinGeo(),pane=new Geo(),bus=style===2,wagon=style===1
  occupant(g)
  seat(g,seatX,-.018)
  if(bus){
    for(let j=0;j<g.p.length;j++)g.p[j]+=busOffset[j%3]
    // Driver's partition, grab rails, the fare box and the route unit.
    g.box(0,.336,.535,.563,.279,.012,'#313e48')
    for(let i=-1;i<=1;i++){
      g.box(.16*i,.418,.544,.144,.146,.006,'#48575d')
      g.cyl(.16*i-.078,.35,.557,.005,.24,'#ffc461',6)
    }
    // Shoulder reel and the frame it attaches to, just behind the seat.
    g.box(.237,.341,.639,.016,.257,.016,hide)
    g.box(.237,.453,.641,.022,.024,.02,piping)
    g.box(0,.573,.557,.538,.008,.016,'#bbc1ba')
    g.box(0,.576,.569,.48,.005,.006,'#dfcda7',0,11)
    for(let i=0;i<3;i++){
      const x=-.208+.08*i
      g.beam([x,.571,.562],[x,.548,.562],.003,hide)
      g.beam([x,.548,.562],[x-.011,.529,.562],.003,'#eabb5d')
      g.beam([x,.548,.562],[x+.011,.529,.562],.003,'#eabb5d')
      g.beam([x-.011,.529,.562],[x+.011,.529,.562],.004,'#eabb5d')
    }
    g.box(.14,.344,.948,.237,.049,.107,dark)
    g.box(.129,.384,.979,.151,.02,.013,hide)
    g.box(.129,.391,.986,.136,.005,.002,piping)
    g.box(-.07,.383,.943,.039,.025,.007,dark)
    g.box(-.07,.391,.947,.027,.011,.003,'#438d81',0,11)
    g.box(-.07,.334,.901,.062,.121,.076,piping)
    g.box(-.07,.451,.901,.062,.004,.074,dark)
    g.box(-.07,.454,.901,.042,.001,.041,'#51bbab',0,11)
    g.cyl(-.018,.334,.856,.005,.28,'#e89c39',8)
    g.box(.13,.388,.926,.112,.004,.009,'#55c9ba',0,11)
    g.box(0,.59,.977,.446,.095,.026,dark)
    pane.face([-.232,.334,1.037],[.232,.334,1.037],[.223,.688,.997],[-.223,.688,.997],0xffffff,137)
    pane.face([.297,.337,.93],[.297,.337,.531],[.289,.686,.531],[.289,.686,.93],0xffffff,138)
  }else{
    seat(g,-seatX,-.018)
    const high=wagon?.392:.355,back=wagon?-.445:-.404,top=wagon?-.384:-.239
    g.box(0,.119,-.039,.42,.016,.649,hide)
    g.box(0,.138,.229,.402,.105,.105,'#343f4c')
    g.box(.095,.23,.195,.121,.023,.048,hide)
    g.box(0,.242,.2,.075,.034,.012,hide)
    g.box(0,.245,.193,.068,.028,.003,'#274552',0,11)
    for(let s of [-1,1]){
      g.box(.095+s*.028,.242,.1708,.028,.007,.001,'#65999f',0,11)
      g.box(s*.086,.246,-.228,.083,.031,.044,hide)
      g.box(s*.201,.137,-.064,.015,.112,.519,hide)
      g.box(s*.195,.215,-.063,.006,.012,.508,'#405061')
      g.box(s*.089,high-.008,.099,.139,.007,.038,'#43505d')
      pane.face([.219*s,.249,s>0?.244:back+.05],[.219*s,.249,s>0?back+.05:.244],
        [.184*s,high,s>0?top+.039:.089],[.184*s,high,s>0?.089:top+.039],0xffffff,141)
    }
    g.box(0,.194,-.217,.345,.059,.048,hide)
    g.box(0,high-.003,-.044,.337,.002,.324,'#414b54')
    g.beam([0,high-.003,.12],[0,high-.026,.121],.006,dark)
    g.box(0,high-.029,.121,.071,.019,.01,dark)
    g.box(0,high-.027,.115,.065,.014,.002,piping)
    pane.face([.169,.249,.294],[.219,.249,.244],[.184,high,.089],[.145,high,.128])
    pane.face([-.219,.249,.244],[-.169,.249,.294],[-.145,high,.128],[-.184,high,.089])
    pane.face([-.169,.249,.294],[.169,.249,.294],[.145,high,.128],[-.145,high,.128],0xffffff,140)
    pane.face([.169,.249,back],[-.169,.249,back],[-.145,high,top],[.145,high,top],0xffffff,142)
  }
  return [g.geometry(),pane.geometry()]
}
