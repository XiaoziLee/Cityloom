import {Geo,tuft} from './geo.js'
import {PI,random} from './plan.js'

// The front shop occupies a real recess in the ground floor. The glass
// and door share one translucent layer, while shelves, pendant lamps and
// the back wall are part of the building's opaque geometry.
const brass='#c18b56',cream='#f8edda',coal='#27363c'
const spines=['#9e4f35','#e8c078','#27444a','#6a8672','#f0ddd0','#644b45','#587489']
export function storefront(g,pt,width,bays,depth,tenant,tint){
  const wood=tenant===2?'#8c6945':tenant===0?'#76503b':'#995e39'
  const rand=random(Math.round(width*713)+tenant*419)
  const box=(x,y,z,w,h,d,c,role=248)=>g.box(...pt(x,y,z),w,h,d,c,0,role)
  const panel=(x,y,z,w,h,color,slot)=>g.face(pt(x-w/2,y,z),pt(x+w/2,y,z),
    pt(x+w/2,y+h,z),pt(x-w/2,y+h,z),color,slot,.91)
  const pane=(a,b,y,h,z)=>{
    if(b-a<.01)return
    g.glass??=new Geo()
    g.glass.face(pt(a,y,z),pt(b,y,z),pt(b,h,z),pt(a,h,z),cream)
  }
  const span=width*.5-.06,back=-depth+.024,bw=(width-.22)/bays
  box(0,.006,(-depth+.05)/2,width-.098,.02,depth+.054,'#be9266',250)
  box(0,.739,(-depth+.04)/2,width-.094,.093,depth+.05,'#ecd4af')
  box(0,.71,.011,width,.068,.084,tint)
  box(0,.011,.015,width-.12,.044,.057,coal)
  box(0,.011,.163,1.008,.018,.291,'#c09d78',250)
  for(const sign of [-1,1]){
    const jamb=sign*.529
    box(jamb,0,.143,.066,.773,.296,coal)
    box(jamb,.03,.211,.069,.679,.017,brass)
    box(sign*(span-.019),.023,.012,.071,.71,.077,coal)
    pane(sign>0?.555:-span,sign>0?span:-.555,.044,.73,.036)
  }
  pane(-.503,.503,.026,.738,.269)
  box(0,.708,.148,1.075,.071,.291,coal)
  for(let i=1;i<bays;i++){
    const x=(i-bays/2)*bw
    if(Math.abs(x)>.62)box(x,.029,.03,.03,.704,.044,coal)
  }
  // Keep the passage visible through both door leaves.
  const n=Math.max(2,Math.round(width/.89)),pitch=span*2/n
  for(let i=0;i<n;i++){
    const x=-span+(i+.5)*pitch
    panel(x,.028,back,pitch-.022,.694,cream,240+tenant)
    box(x-pitch*.5,.029,back+.019,.025,.674,.042,wood)
    box(x,.664,back+.029,pitch,.018,.047,cream,249)
    if(tenant===0||tenant===3||tenant===5){
      for(const y of [.211,.307,.401,.49])box(x,y,back+.019,pitch,.013,.058,wood)
    }
  }
  const contents=g.i.length
  // A lit inner doorway draws the eye beyond the two displays.
  const far=back+.06
  box(0,.024,far,.61,.636,.051,tint)
  panel(0,.035,far+.028,.51,.522,cream,251+tenant/16)
  box(0,.557,far+.043,.57,.037,.082,wood)
  box(0,.549,far+.077,.407,.009,.018,cream,249)
  if(width>3.05&&depth>1.08){
    // Stagger the checkout behind one window. The other half of the
    // floor remains a clear line of sight through the entrance.
    const side=tenant%2===0?1:-1
    const x=side*Math.min(.846,width*.212),z=back+.38
    box(x,.026,z,.68,.194,.245,wood)
    box(x,.218,z,.72,.026,.274,'#edc995')
    for(const i of [-1,0,1])box(x+.175*i,.048,z+.124,.154,.147,.012,tint)
    box(x,.24,z,.083,.076,.059,coal)
    box(x,.287,z,.181,.119,.032,coal)
    panel(x,.298,z+.017,.15,.084,'#72969a',248)
    for(let k=0;k<3;k++)box(x-side*.202,.244+k*.024,z,.137,.02,.12,spines[(k+3*tenant)%7])
  }
  for(const s of [-1,1])box(s*.26,.028,far+.049,.017,.595,.025,brass)
  g.detail(contents,1)
  const front=-Math.min(.3,depth*.26)
  const display=(x,w,sign)=>{
    const furniture=g.i.length
    let ornaments
    if(tenant===0||tenant===3||tenant===4||tenant===2){
      box(x,.03,front,w*.93,.171,.27,wood)
      box(x,.188,front,w,.025,.296,'#dab996')
      box(x,.178,front+.146,w,.012,.012,cream,249)
      g.detail(furniture,1)
      ornaments=g.i.length
      if(tenant===3){
        for(const j of [-1,0,1])for(const row of [-1,1]){
          g.gem(...pt(x+j*w*.272,.247,front+row*.061),.078,.039,.05,'#c87b3b',248)
          for(const lead of [-1,1])
            g.beam(pt(x+j*w*.272+.029*lead,.275,front+row*.061-.022),
              pt(x+j*w*.272+.015*lead,.278,front+row*.061+.024),.008,cream,248)
        }
        for(const end of [-1,1])box(x+end*(w*.5-.014),.207,front,.014,.164,.268,brass)
        box(x,.366,front,w,.013,.272,wood)
        box(x,.354,front+.129,w,.012,.011,cream,249)
      }else if(tenant===0){
        for(let j=-1;j<=1;j++){
          const u=x+w*.28*j
          const c=spines[(j+2+(sign+1)*2)%7]
          box(u,.214,front-.032,.114,.154,.025,c)
          panel(u,.3,front-.017,.084,.037,cream,248)
          for(let k=0;k<3;k++)box(u,.214+k*.021,front+.063,.138,.018,.074,spines[(j+2+k)%7])
        }
      }else{
        for(let j=-1;j<=1;j++){
          const u=x+w*.276*j
          g.cyl(...pt(u,.212,front),.047,.083,j===0?cream:brass,7,.058,248)
          tuft(g,...pt(u,.286,front),.159+rand()*.073,rand()*PI,tenant===2?3:0)
        }
      }
    }else{
      // A table and chairs seen in silhouette from the pavement.
      const tone=tenant===1?'#914933':'#476260'
      box(x,.024,front,.047,.205,.045,coal)
      box(x,.228,front,w*.66,.022,.264,wood)
      for(const s of [-1,1]){
        const u=x+s*.372*w
        box(u,.024,front,.043,.11,.075,coal)
        box(u,.133,front,.132,.026,.133,tone)
        box(u+s*.052,.145,front,.021,.137,.133,tone)
      }
      g.detail(furniture,1)
      ornaments=g.i.length
      for(const s of [-1,1])g.cyl(...pt(x+s*.132,.25,front),.028,.054,cream,8,.032,248)
    }
    const shade=tenant===0||tenant===5?'#446355':brass
    for(const s of [-1,1]){
      const u=x+w*.276*s,z=front-.047
      box(u,.554,z,.008,.192,.008,coal)
      g.cyl(...pt(u,.524,z),.082,.062,shade,9,.032,248)
      g.cyl(...pt(u,.517,z),.068,.011,cream,9,.072,249)
    }
    g.detail(ornaments)
  }
  for(const sign of [-1,1]){
    const usable=span-.657
    if(usable<.51)continue
    const count=Math.min(3,Math.max(1,Math.round(usable/1.34)))
    for(let i=0;i<count;i++){
      const u=.63+usable*(i+.5)/count
      display(sign*u,Math.min(.94,.91*usable/count),sign)
    }
  }
}
