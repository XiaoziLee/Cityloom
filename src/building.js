import {storefront} from './interior.js'
import {tenants} from './textures.js'
import {paint,floorH as F,random,PI,TAU,clamp} from './plan.js'
import {shade,mix,canopy,stripes,tuft} from './geo.js'
const cream='#fff4dc', trim='#f3efe0',metal='#42596a', windowBlue='#43839a'
function facade(g,rng,x,y,z,w,d,n,col,style,ground,offset=0,density=100){
  if(n<=0)return
  let glass=style==='glass'||style==='steps',store=style==='shop'
  const H=n*F, baseGlass=glass?mix('#377994',col,.16):'#325872'
  const depth=ground&&w>2&&d>1.25?Math.min(1.42,d*.69):0
  const wall=glass?shade(baseGlass,.7):col
  // The recess stops at a solid back wall. Only that solid volume can
  // occlude neighbouring lots, never the glass, canopy or tower setback.
  if(ground)g.core={x,z:z-depth*.5,w,d:d-depth,top:y+H}
  if(depth){
    g.box(x,y,z-depth*.5,w,F,d-depth,wall,0,glass?0:14,.68)
    if(H>F)g.box(x,y+F,z,w,H-F,d,wall,0,glass?0:14,.68)
    for(const sign of [-1,1])g.box(x+sign*(w*.5-.031),y,z+(d-depth)*.5,.062,F,depth,wall,0,glass?0:14,.68)
  }else g.box(x,y,z,w,H,d,wall,0,glass?0:14,.68)
  for(let face=0;face<4;face++){
    const a=face*PI/2,cs=Math.cos(a),sn=Math.sin(a),W=face%2?d:w,D=face%2?w:d
    const pt=(u,h,v)=>[x+cs*u+sn*(D/2+v),y+h,z-sn*u+cs*(D/2+v)]
    const strip=(u,h,v,width,height,depth,k,fx=0)=>g.box(...pt(u,h,v),width,height,depth,k,a,fx)
    const panel=(u,h,v,width,height,color,fx=0,l=.79)=>{
      g.face(pt(u-width/2,h,v),pt(u+width/2,h,v),pt(u+width/2,h+height,v),pt(u-width/2,h+height,v),color,fx,l)
    }
    const bays=Math.max(2,Math.round(density*.01*(W-.22)/(glass?.76:store?1.04:1.15))),bw=(W-.22)/bays
    const hasBalcony=(!glass&&!store&&(face===0||face===2)),parity=Math.floor(rng()*3)
    const tenancy=Math.floor(rng()*8),shopTint=tenants[tenancy][2]
    for(let j=0;j<n;j++){
      let shop=ground&&j===0,h=F*j
      const ledge=store||(!glass&&(j+offset)%3===2)
      if(ledge||shop||style==='steps'&&j%4===3)strip(0,h+F-.07,.055,W+.1,.082,.17,shop?trim:mix(col,cream,.49))
      if(glass&&!shop)panel(0,h+.016,.008,W,.054,shade(col,.75))
      for(let i=0;i<bays;i++){
        let u=(i+.5-bays/2)*bw, awning=shop&&(store||face%2===0)&&(face!==0||Math.abs(u)>.66), balcony=hasBalcony&&!shop&&(i+parity)%3===0
        let wd=bw*(glass||shop?.954:balcony?.85:store?.73:.61),hi=F*(glass?.86:shop?.81:balcony?.81:.57)
        let sill=shop?.02:h+F-hi-.128
        if(glass&&!shop)sill=h+.082
        if(!glass&&!shop){
          panel(u,sill-.045,.012,wd+.1,hi+.1,mix(col,metal,.52))
          if(!balcony){
            const sides=g.i.length
            const l=u-wd*.5-.032,r=u+wd*.5+.032
            const top=sill+.006
            g.face(pt(l,top,.106),pt(r,top,.106),pt(r,top,.008),pt(l,top,.008),cream)
            panel(u,sill-.036,.106,wd+.064,.042,trim)
            for(const t of [l,r])g.face(pt(t,top-.042,.008),pt(t,top-.042,.106),pt(t,top,.106),pt(t,top,.008),trim)
            g.detail(sides,1)
          }
        }
        const tint=(j+offset)/24*.25+rng()*.205+(glass?.03:0)
        const pane=mix(baseGlass,'#bce0e3',tint)
        const lit=rng()<(shop?.95:glass?.43:.36)
        const display=(i+face)%3===1?[4,5,2,3,0,1,3,4][tenancy]:tenancy
        const suite=shop?16+display:(glass?8:0)+(i*7+j*5+parity+face*2)%8
        // Carry a constant per-suite variation in the fractional part of
        // the window role. Adjacent panes of the same office share a tone.
        const suiteTone=((j*13+Math.floor(i/3)*7+parity*3+face)%17)*.02
        if(!(shop&&face===0&&depth)){
          panel(u,sill,.031,wd,hi,pane,32+suite+(lit?64:0)+suiteTone,glass?.58:.45)
          if(!glass||shop){
            const bar=g.i.length
            panel(u,sill,.035,.034,hi,shade(trim,.75))
            g.detail(bar,1)
          }
        }
        if(!glass&&!shop&&!balcony&&rng()<.24)panel(u,sill+hi*.65,.036,wd,.35*hi,'#dfd5c5')
        if(balcony){
          const half=bw*.459,cap=h+.398
          strip(u,h+.064,.177,bw,.064,.382,trim)
          const bars=g.i.length
          strip(u,h+.054,.165,bw*.94,.018,.368,shade(col,.56))
          panel(u,h+.147,.343,half*2,.021,metal,23)
          const rails=Math.max(4,Math.round(half*2/.111))
          for(let k=1;k<rails;k++)panel(u+half*(2*k/rails-1),h+.159,.343,.014,.219,metal,23)
          g.detail(bars)
          strip(u,cap-.025,.343,bw*.951,.026,.038,metal,23)
          const sides=g.i.length
          for(let sign of [-1,1]){
            const x=u+half*sign
            for(let v of [.089,.18,.271])
              g.face(pt(x,h+.144,v),pt(x,h+.144,v+.014),pt(x,cap-.017,v+.014),pt(x,cap-.017,v),metal,23)
            g.face(pt(x,h+.147,.038),pt(x,h+.147,.343),pt(x,h+.168,.343),pt(x,h+.168,.038),metal,23)
            strip(x,cap-.025,.184,.027,.026,.336,metal,23)
            strip(x,h+.128,.343,.028,.258,.03,metal,23)
          }
          g.detail(sides,1)
          const decor=g.i.length
          panel(u,h+.132,.346,.019,.249,metal,23)
          if(rng()>.62||(j+parity*2)%4===1){
            const l=u+((j+i)%2?1:-1)*half*.53
            strip(l,h+.129,.192,.24,.132,.173,'#b8704a')
            strip(l,h+.251,.192,.256,.033,.188,'#e0aa7d')
            for(const k of [-1,1]){
              const [x0,y0,z0]=pt(l,h+.243,.197)
              const dx=.133*Math.cos(a+.34*k),dz=-.133*Math.sin(a+.34*k)
              g.face([x0-dx,y0,z0-dz],[x0+dx,y0,z0+dz],[x0+dx,y0+.259,z0+dz],[x0-dx,y0+.259,z0-dz],0xffffff,-39-(j+i)%2,.6)
            }
          }
          g.detail(decor,1)
        } else if(awning){
          const hue=shopTint
          const band=bw/5
          for(let j=-2;j<=2;j++){
            const l=u+(j-.5)*band,r=l+band,t=(j%2&&store)?cream:hue
            g.face(pt(l,.58,.412),pt(r,.58,.412),pt(r,.763,.053),pt(l,.763,.053),t,29)
            panel(u+j*band,.524,.413,band,.058,t,29)
            const seam=g.i.length
            const hem=k=>pt(l+band*k,.524-.028*Math.sin(k*PI),.413)
            for(let k=0;k<3;k++)g.tri(pt((l+r)*.5,.526,.413),hem(k/3),hem((k+1)/3),t,29)
            g.detail(seam)
          }
          if(face===0||store&&i%2===0){
            const brace=g.i.length
            const v=u-band*2.39
            g.beam(pt(v,.448,.042),pt(v,.578,.405),.014,metal,23)
            g.beam(pt(v,.445,.051),pt(v,.712,.051),.021,metal,23)
            g.detail(brace,1)
          }
          if(face===0&&depth)panel(u,.034,.047,wd,.047,metal)
          else{
            panel(u,.04,.047,wd,.11,metal)
            panel(u,.19,.043,wd*.86,.047,'#efb467',3)
          }
        }
      }
    }
    if(glass){
      const rib=style==='steps'?1:3
      for(let i=0;i<=bays;i+=rib){
        const u=(i-bays/2)*bw
        strip(u,0,.05,style==='steps'?.103:.066,H+.08,.115,style==='steps'?col:mix(col,trim,.48))
      }
    }else for(let sign of [-1,1])strip((W*.5-.09)*sign,0,.026,.115,H,.09,mix(col,trim,.43))
    if(ground){
      if(face===0&&depth)g.glow(...pt(0,.68,.14),.56,1)
      // A continuous strip follows the frontage, including rotated corner shops.
      const pieces=Math.ceil(W/3.7)
      for(let k=0;k<pieces;k++)
        g.emit('store',...pt(W*((k+.5)/pieces-.5),.47,.097),sn,cs,.45*W/pieces,tenancy)
      g.glow(...pt(0,-.12,.75),2.57,0)
    }
    if(ground&&face===0&&W>2){
      if(depth)storefront(g,pt,W,bays,depth,tenancy,shopTint)
      else strip(0,0,.15,1.14,.83,.22,metal)
      // Recess the entrance behind a metal frame. Both the step and
      // planters bear on a continuous plinth beyond the edge of the slab.
      const aw=Math.min(1.62,W*.73)
      strip(0,-.137,.285,aw,.14,.534,shade(trim,.73),24)
      strip(0,-.116,.589,aw+.04,.063,.152,shade(trim,.77),24)
      strip(0,.004,.401,.897,.008,.207,'#473e35',20)
      if(!depth)panel(0,.02,.268,1.033,.714,'#41565c',128+tenancy)
      strip(0,.033,.273,1.061,.047,.037,metal,23)
      strip(0,.594,.28,1.043,.021,.038,metal,23)
      for(const u of [-.51,.51])strip(u,.017,.278,.028,.706,.045,'#c0ad88',23)
      strip(0,.732,.661,1.24,.026,.063,'#fff4de',3)
      panel(.265,.317,.299,.206,.112,cream,148)
      for(let sign of [-1,1])g.beam(pt(.265,.503,.298),pt(.265+sign*.085,.429,.299),.0045,metal)
      const c=Math.min(.565,W*.5-.26)
      for(let s of [-1,1])strip(c*s,.03,.265,.028,.711,.064,metal,23)
      strip(0,.01,.28,.045,.73,.04,trim)
      strip(0,.77,.34,1.46,.09,.8,trim)
      strip(0,.631,.728,1.37,.215,.042,shopTint)
      panel(0,.633,.754,1.36,.209,cream,56+tenancy)
      const landing=g.i.length
      for(let s of [-1,1]){
        strip(s*.059,.213,.32,.014,.191,.019,cream,23)
        for(const h of [.22,.39])strip(s*.059,h,.293,.014,.013,.049,metal,23)
        if(W>=3.57&&(s>0||W>5.21)){
          const u=s*.977
          strip(u,-.141,.295,.351,.145,.363,'#c9bda7',24)
          const fill=tenancy%2?'#a86244':'#627a76'
          g.cyl(...pt(u,.003,.31),.106,.182,fill,9,.136,24)
          g.cyl(...pt(u,.178,.31),.145,.035,shade(fill,1.29),9,.145,24)
          g.cyl(...pt(u,.211,.31),.128,.005,'#392922',8)
          const [px,py,pz]=pt(u,.207,.31)
          tuft(g,px,py,pz,.325,a+.75,2+(tenancy%2))
          tuft(g,px,py,pz,.254,a+.2,1)
          for(let dir of [-1,1]){
            const lo=(v,h)=>pt(u+v,h,.313+dir*v*.34)
            g.face(lo(-.137,.215),lo(.137,.215),lo(.137,.443),lo(-.137,.443),'#72914d',-12-tenancy%4,.62)
          }
        }
      }
      if(W>3.42){
        // A two-sided folding menu on the raised shop landing.
        const u=W>5.21?-1.447:-.973
        strip(u,-.127,.331,.358,.13,.418,'#c7bba7',24)
        const leg=(s,k,h)=>pt(u+s*.131,h,.354+k*(.112-.215*h))
        for(const k of [-1,1]){
          for(const s of [-1,1])g.beam(leg(s,k,.005),leg(s,k,.488),.021,'#925931',20)
          g.face(leg(-k,k,.084),leg(k,k,.084),leg(k,k,.452),leg(-k,k,.452),cream,120+tenancy)
          for(const h of [.084,.453])g.beam(leg(1,k,h),leg(-1,k,h),.018,'#b78052',20)
        }
      }
      g.detail(landing,1)
      if(store&&n>1){
        const h=Math.min(1.3,H-.99)
        const u=W*.422
        strip(u,.937,.18,.397,h,.263,'#463f34')
        panel(u,.955,.322,.363,h-.036,cream,72+tenancy)
        for(const s of [-1,1]){
          const edge=(v,y)=>pt(u+s*.201,y,.181+s*v)
          g.face(edge(.112,.976),edge(-.112,.976),edge(-.112,.899+h),edge(.112,.899+h),cream,72+tenancy)
        }
        strip(u,.92,.187,.431,.036,.279,metal)
        strip(u,.94+h,.187,.431,.036,.279,metal)
      }
    }
  }
}
function terrace(g,rng,x,y,z,w,d,roof,wall){
  const e=Math.min(w,d)
  g.box(x,y,z,w+.18,.092,d+.18,trim,0,5)
  g.box(x,y+.09,z,w-.12,.046,d-.12,shade(wall,.52),0,-9)
  for(let s of [-1,1]){
    g.box(x+s*w/2,y+.08,z,.09,.15,d,trim)
    g.box(x,y+.08,z+s*d/2,w+.08,.15,.095,trim)
  }
  y+=.14
  if(roof==='gable'){
    const peak=clamp(d*.29,.74,2.36)
    const red='#b95739',ridge=[x-w*.42,y+peak,z],end=[x+w*.42,y+peak,z]
    for(let sign of [-1,1]){
      const angle=sign<0?0:1
      const a=[x-w*.52,y,z+sign*d*.52], b=[x+w*.52,y,z+sign*d*.52]
      g.face(a,b,end,ridge,angle?red:'#d77d4d',25)
      for(let j=1;j<9;j++){
        const u=j/9
        g.beam([a[0]+u*w*.1,y+u*peak,z+sign*d*.52*(1-u)],[b[0]-u*w*.1,y+u*peak,z+sign*d*.52*(1-u)],.039,'#bc6340')
      }
      g.tri([x+sign*w*.52,y,z-d*.52],[x+sign*w*.52,y,z+d*.52],sign<0?ridge:end,'#cc724a')
    }
    g.beam(ridge,end,.09,red)
    g.box(x+w*.22,y+peak*.29,z-.25*d,.35,peak*.55,.39,cream)
    g.box(x+w*.22,y+peak*.83,z-.25*d,.43,.135,.47,red)
    return
  }
  if(roof==='garden'){
    g.box(x,y,z,w-.32,.05,d-.32,'#9fbd66',0,-2)
    if(e<2.1){
      canopy(g,x,y+.05,z,'tree',rng,.32)
      return
    }
    // A clear path, a shaded seating area and a planted edge. Keep all
    // three inside the parapet, including the compact twin towers.
    const flip=rng()>.5?1:-1
    const cx=x-w*.21*flip
    g.box(cx,y+.05,z,w*.31,.06,d*.77,'#c69a6d')
    for(let i=0;i<10;i++)stripes(g,cx,y+.112,z+d*.077*(i-4.5),w*.312,.023,'#916954')
    const count=clamp(Math.floor(d/1.55),1,6)
    for(let i=0;i<count;i++){
      const v=z+d*.69*((i+.5)/count-.5)
      const u=x+w*(.19+.09*rng())*flip
      g.cyl(u,y+.04,v,.28,.12,trim,8)
      canopy(g,u,y+.155,v,'tree',rng,Math.min(.39+rng()*.26,w*.19,d*.21))
    }
    for(let s of [-1,1])for(let j of [-1,1])g.box(cx+s*w*.12,y+.09,z+d*.17*j,.043,.61,.047,metal)
    for(let j=-3;j<=3;j++)g.box(cx,y+.69,z+d*.058*j,w*.295,.064,d*.042,cream)
    for(let s of [-1,1]){
      g.box(cx+w*.089*s,y+.122,z,w*.044,.154,d*.255,'#eacc91')
      g.box(cx+w*.089*s,y+.272,z,w*.061,.05,d*.271,cream)
      g.box(cx+w*.11*s,y+.286,z,w*.019,.121,d*.26,'#d5ba82')
    }
    if(e>3.5){
      g.box(x+w*.019*flip,y+.052,z,.49,.04,d*.86,'#dcd9bf')
      g.box(x+w*.18*flip,y+.055,z+d*.37,w*.23,.136,d*.068,trim)
      for(let i=0;i<6;i++)g.gem(x+w*(.09+.038*i)*flip,y+.21,z+d*.37,.14,.148,.148,i%2?'#69954f':'#ec935c',-1)
    }
    return
  }
  if(roof==='solar'){
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      let u=x+(i-1)*w*.28,v=z+(j-1)*d*.28
      g.box(u,y,v,w*.265,.18,d*.245,'#284767')
      stripes(g,u,y+.19,v,w*.253,d*.234,trim,0,83)
      stripes(g,u,y+.2,v,.034,d*.23,'#9ccecf')
    }
    return
  }
  let a=roof==='mast'
  g.box(x,y,z,w*.48,a?.8:.46,d*.38,mix(wall,'#98988d',.37))
  g.box(x,y+(a?.8:.46),z,w*.5,.07,d*.4,trim)
  if(e>1.75)for(const side of [-1,1]){
    const h=a?.8:.46
    const vent=(u,v)=>[x+side*w*u,y+h*v,z+d*.19*side+side*.008]
    g.face(vent(-.186,.13),vent(.186,.13),vent(.186,.83),vent(-.186,.83),trim,85)
  }
  if(a){
    g.cyl(x,y+.8,z,.23,1.25,metal,8,.12)
    g.cyl(x,y+2,z,.079,1.53,cream,8,.04)
    g.glow(x,y+3.58,z,.82,1)
    g.cyl(x,y+3.51,z,.071,.12,'#ff5321',6,.08,4)
    for(let j of [-1,1])g.beam([x+j*w*.22,y+.6,z],[x,y+1.96,z],.08,cream)
  }else for(let i=0;i<Math.min(4,Math.floor(w));i++){
    const units=Math.min(4,Math.floor(w))
    const xx=x+(i+.5-units*.5)*Math.min(.68,(w-.3)/units),v=z+d*.33
    const dx=Math.min(.57,(w-.3)/units*.91),dz=Math.min(.54,d*.237)
    g.box(xx,y,v,dx,.265,dz,'#cbcbbb')
    stripes(g,xx,y+.269,v,dx*.82,dz*.91,trim,0,84)
    g.face([xx-dx*.39,y+.048,v+dz*.5+.004],[xx+dx*.39,y+.048,v+dz*.5+.004],[xx+dx*.39,y+.206,v+dz*.5+.004],[xx-dx*.39,y+.206,v+dz*.5+.004],trim,85)
  }
}
// Rings share their corner coordinates, so the glass and the spiral ribs
// stay joined even for a very narrow footprint and a single storey.
function oval(g,rng,o,y,w,d,n,col){
  const sides=clamp(Math.ceil((w+d)*o.bays/200)*4,16,56)
  const twist=Math.min(o.step*PI/72,n*.195)
  const strength=clamp(twist,0,1)
  const lip=Math.min(.14,w*.037,d*.037)
  const pt=(i,t,over=0)=>{
    const angle=i*TAU/sides,turn=twist*t/n
    const a=Math.sin(angle),b=Math.cos(angle)*(1-strength*.31)
    const u=a*Math.cos(turn)+b*Math.sin(turn)
    const v=b*Math.cos(turn)-a*Math.sin(turn)
    const scale=1-.106*strength*Math.sin(t*PI/n)
    return [u*(w*.5*scale+over),y+t*F,v*(d*.5*scale+over)]
  }
  const colour=mix('#176181',col,.115)
  for(let j=0;j<n;j++){
    const edge=j%4===0||j===n-1,ext=edge?lip:lip*.45
    for(let i=0;i<sides;i++){
      const wall=(lo,hi,out,c,role=0,ao=1)=>{
        const a=pt(i,lo,out),b=pt(i+1,lo,out),v=pt(i+1,hi,out),u=pt(i,hi,out)
        g.face(a,b,v,u,c,role,ao)
      }
      const shade=mix(colour,'#bfe6e5',.044+.39*j/n+rng()*.188)
      wall(j,j+.123,ext,edge?trim:col,edge?5:0,.71)
      g.face(pt(i,j+.123,ext),pt(i+1,j+.123,ext),pt(i+1,j+.123),pt(i,j+.123),cream)
      g.face(pt(i,j,ext),pt(i,j),pt(i+1,j),pt(i+1,j,ext),metal)
      // On a twisted storey an inset quad cuts its non-planar backing.
      // Share the ring corners and draw the mullion on the glazing itself.
      wall(j+.123,j+1,0,shade,168+(i*5+j*3)%8+(rng()<.31?64:0)+(j*7+Math.floor(i/3)*11)%17*.02,.57)
      if(i%(sides/4)===0&&strength>.1){
        g.beam(pt(i,j,lip*.74),pt(i,j+1,lip*.74),lip*1.41,cream)
        g.beam(pt(i,j,lip*1.4),pt(i,j+1,lip*1.4),lip*.37,'#e6efdf',5)
      }
    }
  }
  y+=n*F
  g.cyl(0,y,0,w*.5+lip,.16,cream,sides,w*.5+lip,0,(d+2*lip)/(w+2*lip))
  terrace(g,rng,0,y+.16,0,w*.62,d*.62,o.roof,col)
}
export function building(g,o){
  const rng=random(o.id*193+42),c=paint[o.color],W=o.w-.52,D=o.d-.52
  const n=o.floors, high=o.kind==='steps',glass=o.kind==='glass'
  g.box(0,.012,0,o.w,.105,o.d,'#b4b3a3')
  g.box(0,.103,0,o.w-.05,.058,o.d-.05,'#ded9c7')
  const start=.16
  let base=['steps','glass','round','twin'].includes(o.kind)?Math.min(n-1,Math.max(1,Math.floor(n*.135))):0
  if(base) {
    facade(g,rng,0,start,0,W,D,base,c,'shop',true,0,o.bays)
    g.box(0,start+base*F,0,W+.19,.12,D+.19,trim)
    g.box(0,start+base*F+.11,0,W,.04,D,'#a3ae8d')
  }
  let y=start+base*F+(base?.155:0),height=n-base
  if(o.kind==='round'){oval(g,rng,o,y,W*.9,D*.9,height,c);return}
  if(o.kind==='twin'){
    for(let i of [-1,1]){
      const h=i<0?height:Math.max(1,Math.round(height*(1-o.step/115)))
      const w=W*.395,d=D*.75, x=i*W*.255,z=i*D*.06
      facade(g,rng,x,y,z,w,d,h,c,'glass',false,base,o.bays)
      terrace(g,rng,x,y+h*F,z,w,d,o.roof,c)
    }
    if(height>5){
      g.box(0,y+Math.floor(height*.35)*F,0,W*.145,.55,D*.22,'#8ba9ab')
      g.box(0,y+Math.floor(height*.35)*F+.54,0,W*.16,.085,D*.24,trim)
    }
    return
  }
  const count=high?Math.min(4,1+Math.floor(height/4)):glass&&height>7?2:1
  const each=Math.ceil(height/count)
  for(let j=0;j<count;j++){
    const t=count===1?0:j/(count-1)
    const f=(base?.86:1)*(1-t*o.step*.01*(high?1:.48)),w=Math.max(1.35,W*f),d=Math.max(1.35,D*f)
    const floors=j===count-1?height:Math.min(height,each)
    const x=glass?-t*(W-w)*.27:0
    facade(g,rng,x,y,0,w,d,floors,c,o.kind,j===0&&!base,n-height,o.bays)
    y+=F*floors;height-=floors
    if(j<count-1){
      g.box(x,y,0,w+.16,.125,d+.16,trim,0,5)
      g.box(x,y+.123,0,w,.035,d,mix(c,metal,.38));y+=.16
    }else terrace(g,rng,x,y,0,w,d,o.roof,c)
  }
}
