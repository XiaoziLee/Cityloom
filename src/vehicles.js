import {TAU} from './plan.js'

export const fleet=['#e9af28','#e8e7e1','#ab3633','#244256','#b1c1c7','#b2a28f','#395852']
const rubber='#192029',silver='#b3bdc0',red='#e43a29',glass='#152636',white='#fbf4e4'

// A stacked octagonal section, +Z forward. Keep bodywork and glazing on
// different material roles so each instance may have its own paint.
function hull(g,long=false){
  let last
  return (y,w,rear,front,r,fill,fx=0)=>{
    const ring=[[-w+r,y,front],[w-r,y,front],[w,y,front-r],[w,y,rear+r],[w-r,y,rear],[-w+r,y,rear],[-w,y,rear+r],[-w,y,front-r]]
    if(last){
      for(let i=0;i<8;i++){
        const j=(i+1)%8
        if((i===2||i===6)&&y<=(long?.289:.202)){
          // Remove bodywork over the tyres. The front wheels turn into
          // a recessed liner instead of disappearing inside a solid side.
          const [a,b,c,d]=[last[i],last[j],ring[j],ring[i]]
          const sign=Math.sign(a[0])
          const at=(p,z)=>[p[0],p[1],z*sign]
          const gap=long?.144:.103
          const f=long?(sign>0?.617:.676):.346,bk=long?(sign>0?-.676:-.617):-.346
          g.face(a,at(a,f+gap),at(d,f+gap),d,fill,fx,.82)
          g.face(at(a,f-gap),at(a,bk+gap),at(d,bk+gap),at(d,f-gap),fill,fx,.82)
          g.face(at(b,bk-gap),b,c,at(c,bk-gap),fill,fx,.82)
          continue
        }
        let panel=fx
        if(fx===18){
          if(i%2===0)panel=i===0?140:i===4?142:141
          else if(!long&&(i===1||i===7))panel=257
        }
        g.face(last[i],last[j],ring[j],ring[i],fill,panel,.82)
      }
    }
    if(!last||y>.31){
      const cap=[0,y,(front+rear)*.5]
      for(let i=0;i<8;i++)g.tri(cap,ring[i],ring[(i+1)%8],fill,fx)
    }
    last=ring
    return ring
  }
}

function wheels(g,x,z,r,hubs=true){
  const n=hubs?16:20
  for(let side of [-1,1]){
    const point=(i,depth,k)=>[(x+depth*r)*side,r+Math.sin(i*TAU/n)*r*k,z+Math.cos(i*TAU/n)*r*k]
    const center=point(0,.072,0)
    for(let i=0;i<n;i++){
      const j=i+1
      g.face(point(i,-.72,1),point(j,-.72,1),point(j,0,1),point(i,0,1),rubber,hubs?-7:-9)
      g.face(point(i,0,1),point(j,0,1),point(j,.073,.876),point(i,.073,.876),'#23252b',hubs?-7:-9)
      g.face(point(i,.073,.876),point(j,.073,.876),point(j,.057,.681),point(i,.057,.681),'#30323a',hubs?-7:-9)
      g.face(point(i,.057,.681),point(j,.057,.681),point(j,.04,.642),point(i,.04,.642),'#abb2b8',hubs?-7:-9)
      const uv=q=>[.5+.5*Math.cos(q*TAU/n),.5+.5*Math.sin(q*TAU/n)]
      g.face(center,point(i,.04,.642),point(j,.04,.642),null,silver,hubs?30:31,1,[.5,.5,...uv(i),...uv(j)])
    }

  }
}
export function auto(g,i=1,paint=false,wagon=!paint&&i%2===0){
  const c=paint?0xffffff:fleet[i%fleet.length],body=paint?252:0
  const section=hull(g)
  section(.052,.208,-.479,.483,.06,rubber)
  section(.084,.225,-.535,.535,.056,'#2a2e34')
  section(.156,.236,-.552,.552,.054,c,body)
  section(.202,.233,-.526,.539,.065,c,body)
  section(.235,.22,-.478,.434,.058,c,body)
  const low=section(.249,.219,wagon?-.445:-.404,.294,.05,c,body)
  const high=section(wagon?.392:.355,.184,wagon?-.384:-.239,.128,.039,glass,18)
  section(wagon?.405:.368,.174,wagon?-.372:-.223,.112,.032,c,body)
  for(let j=0;j<8;j++){
    // The quarter light shares a narrow rubber seal with the door glass.
    const seal=j===2||j===7
    g.beam(low[j],high[j],seal?.004:j<=1?.012:.019,seal?rubber:c,seal?0:body)
  }
  // Fitted to the sloping glass, including the high-mounted stop bar.
  const pane=(x,t)=>[x,.249+t*(wagon?.143:.106),(wagon?-.445:-.404)+t*(wagon?.061:.165)-.003]
  for(let i=1;i<6;i++){
    const f=i/8
    g.face(pane(-.14,f),pane(.14,f),pane(.14,f+.011),pane(-.14,f+.011),'#5f6564',23)
  }
  g.face(pane(.069,.808),pane(-.069,.808),pane(-.069,.898),pane(.069,.898),red,253)
  if(wagon){
    g.box(0,.386,-.384,.338,.015,.052,c,0,body)
    g.beam(pane(-.065,.159),pane(.086,.265),.006,rubber)
  }
  // Recessed plate surround and boot lip, chrome sill and reflectors.
  g.box(0,.1,-.547,.153,.056,.022,'#242a31')
  g.box(0,.162,-.549,.172,.009,.014,silver,0,23)
  g.box(0,.171,-.542,.079,.008,.012,rubber)
  g.box(0,.074,-.536,.338,.017,.022,rubber)
  g.box(0,.196,-.532,.029,.013,.009,silver,0,23)
  for(let s of [-1,1]){
    for(const z of [-.347,.345]){
      const pt=(k,r)=>[s*.237,.089+r*Math.sin(Math.PI*k/12),z+r*Math.cos(Math.PI*k/12)]
      const lintel=k=>[s*.233,.202,pt(k,.103)[2]]
      const liner=k=>[s*.158,...pt(k,.091).slice(1)]
      g.face([s*.158,.052,z-.103],[s*.158,.052,z+.103],[s*.158,.2,z+.103],[s*.158,.2,z-.103],rubber)
      for(let k=0;k<12;k++){
        g.face(pt(k,.09),pt(k+1,.09),pt(k+1,.103),pt(k,.103),'#24282b',23)
        g.face(pt(k,.09),pt(k+1,.09),liner(k+1),liner(k),rubber)
        g.face(pt(k,.103),pt(k+1,.103),lintel(k+1),lintel(k),c,body)
      }
    }
    g.beam([s*.144,.256,.288],[s*.029,.264,.278],.006,rubber)
    g.box(s*.14,.095,-.536,.063,.011,.012,red,0,256)
    // Follow the stamped flank at each shoulder break. An embedded beam
    // intersects the vertical door joint in a floating black cross.
    const shoulder=y=>s*(.233-.013*(y-.202)/.033+.00045)
    g.face([shoulder(.222),.222,.232],[shoulder(.222),.222,-.407],[shoulder(.2234),.2234,-.407],[shoulder(.2234),.2234,.232],'#4a525a',23)
    g.box(s*.235,.102,-.017,.011,.008,.435,silver,0,23)
    const y=wagon?.398:.355
    g.beam([s*.22,.237,-.062],[s*.186,y,-.069],.022,rubber)
    g.beam([s*.215,.244,.199],[s*.25,.251,.184],.012,rubber)
    const mirror=(a,h,d)=>[s*(.251+.03*Math.cos(a)),.257+h*.015*Math.sin(a),d]
    for(let k=0;k<8;k++){
      const a=k*TAU/8,b=(k+1)*TAU/8
      const u=mirror(a,1,.167),v=mirror(b,1,.167)
      g.face(u,v,mirror(b,.9,.188),mirror(a,.9,.188),k<4?c:rubber,k<4?body:0)
      g.tri([s*.251,.257,.202],mirror(a,.9,.188),mirror(b,.9,.188),c,body)
      g.face(u,v,mirror(b,.75,.166),mirror(a,.75,.166),rubber)
      g.tri([s*.251,.257,.165],mirror(a,.75,.166),mirror(b,.75,.166),'#92abb9',18)
    }
    for(let z of [-.214,.018])g.box(s*.234,.197,z,.009,.013,.052,silver,0,23)
    // UV runs outwards on both sides. The rear lens wraps around
    // the quarter panel rather than hovering behind the rear bumper.
    const lamp=(sign,x0,x1,h0,h1,z0,z1,u,v)=>{
      const p=(x,h,z)=>[s*x,h,sign*z]
      const a=p(x0,h0,z0),b=p(x1,h0,z1)
      const rake=sign<0?.022:.01
      const e=p(x0,h1,z0-rake),f=p(x1,h1,z1-rake)
      const inset=([x,h,z])=>[x*.955,h,z-sign*.018]
      g.face(a,b,f,e,white,sign<0?254:255,1,[u,1,v,1,v,0,u,0])
      g.face(a,b,inset(b),inset(a),rubber)
      g.face(e,f,inset(f),inset(e),rubber)
      if(u===0)g.face(a,e,inset(e),inset(a),rubber)
      if(v===1)g.face(b,f,inset(f),inset(b),rubber)
    }
    lamp(1,.102,.18,.15,.194,.557,.557,0,.74)
    lamp(1,.18,.234,.15,.194,.557,.502,.74,1)
    lamp(-1,.086,.179,.151,.198,.557,.557,0,.73)
    lamp(-1,.179,.234,.151,.198,.557,.503,.73,1)
    g.box(s*.2365,.186,.241,.008,.013,.042,'#d18639',0,157)
    for(let z of [-.276,-.063,.237]){
      const edge=[[.126,.2324],[.156,.2366],[.202,.2336],[.235,.2206],[.248,.2196]]
      for(let j=1;j<edge.length;j++){
        const pt=(k,v)=>[s*edge[k][1],edge[k][0],z+.0015*v]
        g.face(pt(j-1,0),pt(j-1,1),pt(j,1),pt(j,0),'#333c43',23)
      }
    }
    g.box(s*.13,.121,.547,.054,.014,.015,rubber)
    if(wagon)g.box(s*.131,.401,-.13,.012,.022,.408,silver,0,23)
  }
  g.box(0,.104,.552,.201,.071,.009,rubber)
  for(const y of [.107,.128,.163])g.box(0,y,.558,.18,.005,.009,silver,0,23)
  for(let s of [-1,1]){
    // The integer part of each pair of UV cells identifies this fleet.
    const z=s*.565,u=2*((i%1000)*2+Number(wagon))
    g.face([-.063*s,.112,z],[.063*s,.112,z],[.063*s,.148,z],[-.063*s,.148,z],white,86,1,[u,1,u+1,1,u+1,0,u,0])
  }
  for(let z of [-.347,.345])wheels(g,.239,z,.089)
  if(!paint&&i%7===0)g.box(0,wagon?.403:.367,0,.172,.056,.09,'#ffce65')
}

export function bus(g,i){
  const c=i%2?'#117f79':'#da842d'
  const section=hull(g,true)
  section(.064,.274,-.978,.985,.07,rubber)
  section(.114,.29,-1.025,1.025,.059,'#374149')
  section(.289,.294,-1.034,1.034,.055,c)
  section(.334,.295,-1.032,1.032,.055,white)
  section(.693,.286,-1.018,.991,.061,glass,18)
  for(const side of [-1,1])for(const end of [-1,1])
    g.box(.216*side,.215,1.044*end,.055,.031,.012,'#f4952c',0,157)
  const display=144+(i-1)%4
  // Split the saloon at each post so its windows contain separate bays.
  const posts=[-.971,-.842,-.531,-.189,.174,.531,.817,.93]
  for(const sign of [-1,1]){
    const p=(z,h)=>[sign*(.297-h*.008),.337+h*.349,z]
    for(let j=1;j<posts.length;j++){
      const a=posts[j-1],b=posts[j]
      if(sign<0&&((a<-.2&&b>-.4)||a>.8))continue
      g.face(p(a,0),p(b,0),p(b,1),p(a,1),glass,136+(j%3===1?3:j%2*2))
    }
    g.box(sign*.298,.611,0,.009,.016,1.958,silver,0,23)
  }
  g.face([-.232,.334,1.037],[.232,.334,1.037],[.223,.688,.997],[-.223,.688,.997],glass,137)
  section(.748,.268,-.988,.952,.065,white)
  g.box(0,.744,-.14,.435,.068,.83,'#c5c9c1')
  for(let i=0;i<2;i++)g.face([-.153,.815,-.17-i*.35+.163],[.153,.815,-.17-i*.35+.163],[.153,.815,-.17-i*.35-.163],[-.153,.815,-.17-i*.35-.163],white,84)
  for(let z of [-.676,.617])wheels(g,.308,z,.118,false)
  for(let s of [-1,1]){
    for(let z of [-.842,-.531,-.189,.174,.531,.817])g.box(s*.295,.331,z,.013,.378,.023,rubber)
    g.box(s*.296,.618,0,.016,.024,1.93,silver,0,23)
    // Panel joints, service hatch and reflective belt stop at the wheel wells.
    for(const [z,len] of [[-.902,.127],[-.028,.99],[.865,.184]]){
      g.box(s*.296,.119,z,.009,.023,len,white)
      g.box(s*.295,.104,z,.009,.014,len,rubber)
    }
    for(const z of [-.824,-.529,-.369,.137,.484,.76])
      g.box(s*.296,.149,z,.004,.143,.006,'#574836')
    for(const z of [-.915,-.498,.44,.934])
      g.box(s*.301,.161,z,.006,.019,.039,'#ffc969',0,3)
    for(let k=0;k<5;k++)g.box(s*.298,.172+.021*k,-.898,.006,.008,.119,'#474e4d',0,23)
    // Same line number and destination as the front and rear panels.
    const sign=(u,y)=>[s*.307,y,.35-u*s]
    g.face(sign(-.172,.495),sign(.172,.495),sign(.172,.597),sign(-.172,.597),white,display)
    for(const z of [-.676,.617]){
      const arc=(k,r)=>[s*.306,.118+r*Math.sin(Math.PI*k/12),z+r*Math.cos(Math.PI*k/12)]
      const liner=k=>[s*.211,...arc(k,.126).slice(1)]
      const top=k=>[s*.294,.289,arc(k,.144)[2]]
      g.face([s*.211,.064,z-.144],[s*.211,.064,z+.144],[s*.211,.286,z+.144],[s*.211,.286,z-.144],rubber)
      for(let k=0;k<12;k++){
        g.face(arc(k,.126),arc(k+1,.126),arc(k+1,.144),arc(k,.144),'#2d3539',23)
        g.face(arc(k,.126),arc(k+1,.126),liner(k+1),liner(k),rubber)
        g.face(arc(k,.144),arc(k+1,.144),top(k+1),top(k),c)
      }
    }
    g.box(s*.297,.299,.259,.005,.012,1.25,'#779197',0,23)
    g.box(s*.297,.204,.256,.007,.011,.332,white)
    g.box(s*.297,.216,.105,.007,.04,.032,white)
    g.box(s*.297,.216,.16,.007,.058,.035,white)
    g.box(s*.297,.216,.212,.007,.026,.034,white)
    g.box(s*.297,.216,.262,.007,.045,.036,white)
    g.box(s*.174,.19,1.035,.132,.074,.017,rubber,0,23)
    g.box(s*.174,.207,1.041,.112,.021,.017,white,0,3)
    g.box(s*.226,.207,1.05,.016,.031,.007,'#fb923c',0,3)
    g.box(s*.184,.204,-1.033,.074,.091,.022,red,0,4)
    g.beam([s*.21,.668,.958],[s*.341,.637,1.031],.02,rubber)
    g.box(s*.341,.537,1.016,.046,.112,.057,rubber)
    g.box(s*.262,.474,.993,.031,.194,.035,rubber)
  }
  for(const z of [.825,-.184]){
    g.box(-.3,.105,z,.011,.539,.307,'#142735')
    for(let dir of [-1,1]){
      const c=z+dir*.072
      g.face([-.318,.16,c-.052],[-.318,.16,c+.052],[-.318,.625,c+.052],[-.318,.625,c-.052],glass,139)
      g.box(-.319,.391,c,.003,.018,.105,'#ffbb40')
    }
  }
  g.face([-.195,.587,1.013],[.195,.587,1.013],[.195,.69,1.013],[-.195,.69,1.013],white,display)
  g.face([.142,.52,-1.037],[-.142,.52,-1.037],[-.142,.624,-1.037],[.142,.624,-1.037],white,display)
  g.box(0,.674,-1.027,.19,.021,.012,red,0,253)
  g.box(0,.115,-1.042,.128,.052,.02,rubber)
  for(let j=0;j<4;j++)g.box(0,.167+.018*j,-1.036,.237,.009,.012,rubber)
  g.box(0,.132,1.04,.123,.047,.026,rubber)
  for(const s of [-1,1]){
    g.beam([s*.181,.362,1.036],[s*.064,.43,1.031],.009,rubber)
    g.beam([s*.17,.398,1.034],[s*.022,.439,1.03],.008,'#283037')
    for(let k=0;k<3;k++)g.box(s*.049,.208+k*.021,1.039,.092,.011,.01,rubber)
    const z=s*1.055,u=2*((i%1000)*2+1)
    const low=s<0?.124:.141
    g.face([-.053*s,low,z],[.053*s,low,z],[.053*s,low+.032,z],[-.053*s,low+.032,z],white,86,1,[u,1,u+1,1,u+1,0,u,0])
  }
}

// For small projected sizes keep the paint, two axles, glass rake and lights.
// The road owns the instance transforms and brake attributes at both levels.
export function distantVehicle(g,id,style){
  const long=style===2,wagon=style===1
  const w=long?.296:.233,l=long?1.028:.547,y=long?.325:.235,h=long?.73:wagon?.401:.367
  const c=long?(id%2?'#117f79':'#da842d'):0xffffff,body=long?0:252
  g.box(0,.061,0,2*w,y-.061,2*l-.056,c,0,body)
  const ring=(x,y,a,b)=>[[-x,y,a],[x,y,a],[x,y,b],[-x,y,b]]
  const low=ring(w*.97,y,long?1.01:.299,long?-1.021:wagon?-.442:-.399)
  const high=ring(w*(long?.94:.79),h,long?.951:.12,long?-.99:wagon?-.375:-.229)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    g.face(low[i],low[j],high[j],high[i],glass,18)
  }
  g.face(...high,long?white:c,body)
  if(long){
    g.box(0,h,-.116,.43,.063,.832,'#c5c9c1')
    for(const side of [-1,1])for(const z of [-.81,-.449,-.106,.242,.59,.857])
      g.face([w*side,y,z],[w*side,y,z+.029],[w*.957*side,h,z+.029],[w*.957*side,h,z],'#788888',23)
  }
  for(const sign of [-1,1]){
    const z=(l+.002)*sign,d=w*.68*sign,r=long?.117:.089
    const axis=l*.63*sign
    for(const k of [-1,1]){
      const p=j=>[(w+.006)*k,r+r*Math.sin(TAU*j/7),axis+r*Math.cos(TAU*j/7)]
      for(let j=0;j<7;j++)g.tri([(w+.006)*k,r,axis],p(j),p(j+1),rubber)
    }
    g.box(0,.047,axis,w*1.96,r,r*1.68,rubber)
    for(const x of [d,-d]){
      const u=sign*.05
      g.face([x-u,y-.088,z],[x+u,y-.088,z],[x+u,y-.041,z],[x-u,y-.041,z],sign>0?white:red,sign>0?3:4)
    }
  }
}
