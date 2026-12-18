import {streetPrint} from './street-print.js'
import * as T from 'three'
import {random,TAU} from './plan.js'

// One padded atlas, shared by every building, tree and vehicle. Tile coordinates
// are top-down, like Canvas 2D. All type and brush work is drawn locally.
export const tenants=[
  ['潮汐书店','TIDE BOOKS','#204942','#f6e6bc'],
  ['午后咖啡','CAFÉ 17','#723b2d','#ffefcd'],
  ['花序','FLORA','#3c5c43','#f2d8bb'],
  ['海盐面包','BAKERY','#be693a','#fff1d2'],
  ['岸线','SHORE','#eee1bc','#14373b'],
  ['松间茶室','TEA HOUSE','#285055','#eed398'],
  ['青禾食堂','DINER','#a43f2d','#ffe3b3'],
  ['湾区设计','STUDIO','#2c404d','#fff4e6']
]
const paper='#ffeecf',umber='#69442d',dark='#232934'
export function makeAtlas(){
  const surface=document.createElement('canvas')
  surface.width=surface.height=2048
  let c=surface.getContext('2d')
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const disk=(x,y,w,h,col,tilt=0)=>{
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,tilt,0,TAU);c.fill()
  }
  const line=(x,y,u,v,color,width=1)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  const glyph=(s,x,y,size,col,w=232)=>{
    c.font='bold '+size+'px "PingFang SC", "Microsoft YaHei", Arial, sans-serif'
    c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,w)
  }
  const fade=(x,y,r,a)=>{
    const t=c.createRadialGradient(x,y,0,x,y,r)
    t.addColorStop(0,'rgba(255,228,157,'+a+')');t.addColorStop(1,'rgba(254,182,95,0)')
    box(x-r,y-r,2*r,2*r,t)
  }
  const pots=(x,y,s,rng)=>{
    for(let k=0;k<10;k++){
      const a=rng()*2-1
      disk(x+s*a*18,y-(27+rng()*27)*s,s*5,(10+rng()*20)*s,['#365335','#768047','#3c6e48'][k%3],a*.78)
    }
    box(x-s*13,y-s*25,s*26,s*25,'#bf774a')
    box(x-s*15,y-s*27,s*30,s*5,'#e6a366')
  }
  const tile=(id,paint)=>{
    c.save()
    c.translate(id%8*256+4,Math.floor(id/8)*256+4)
    c.scale(248/256,248/256)
    c.beginPath();c.rect(-4,-4,264,264);c.clip()
    paint(random(1981+id*877))
    c.restore()
  }
  for(let k=0;k<24;k++)tile(k,rng=>{
    const office=k>=8&&k<16,shop=k>=16
    const wood=['#946245','#764936','#977858','#766454'][k%4]
    box(-6,-6,268,268,office?'#c4ccd1':'#dbc4a4')
    box(-3,0,262,36,office?'#8a989c':'#897866')
    box(0,202,256,60,wood)
    box(0,201,256,9,'#523e37')
    for(let b=0;b<6;b++)line(b*54-10,257,b*38+20,204,'#5e4c3f',2)
    if(shop){
      box(0,30,256,143,'#483832')
      for(let row=0;row<4;row++){
        const y=62+row*33
        for(let x=5;x<249;){
          const w=k%4===0?4+rng()*6:8+rng()*12,h=11+rng()*16
          const col=['#d6b680','#eae4c8','#708c7e','#a24c39','#c89956','#9c795e'][Math.floor(rng()*6)]
          if(k%4===0)box(x,y-h,w-1,h,col)
          else if(k%4===2)disk(x+w*.5,y-6,w*.5,7,rng()>.54?'#8c9d52':'#d38d6b')
          else{box(x,y-h,w*.76,h,col);box(x+w*.2,y-h-3,w*.36,5,paper);box(x,y-h*.53,w*.76,4,paper)}
          x+=w+1.5
        }
        box(0,y,256,4,wood)
        box(0,y+4,256,1.7,'#ffd98c')
      }
      box(6,169,245,44,wood)
      for(let x=7;x<255;x+=8)box(x,169,2,44,umber)
      box(1,165,252,6,'#f5d4a4')
      box(44,151,37,16,'#313131')
      pots(192,165,.86,rng)
      if(k%2===0)pots(41,250,1.05,rng)
      if(k===20||k===23){
        // Side bay with a reading or waiting area behind the glazing.
        box(-2,29,260,176,'#c4b59e')
        box(22,55,93,82,wood);box(27,61,82,70,paper)
        box(35,68,66,54,'#83a9a6');disk(54,87,11,11,'#f3d397')
        box(38,154,136,53,k===20?'#455d53':'#906b55')
        box(47,164,43,28,'#d1cdb7')
        box(114,180,5,56,umber);box(76,179,83,7,umber)
        pots(209,232,2.17,rng)
      }else if(k===18){
        for(let x=12;x<256;x+=39)pots(x,182,1.1+rng(),rng)
        for(let x=5;x<256;x+=22)for(let j=0;j<5;j++)
          disk(x+rng()*16,132-rng()*51,4+rng()*4,6,[paper,'#ce6460','#ffc776'][j%3])
      }else if(k===17||k===21||k===22){
        const chairs=k===17?'#8e4539':'#305952'
        if(k===21){
          box(4,35,248,133,'#958977')
          for(let i=0;i<4;i++)pots(15+i*64,172,1.15+rng(),rng)
        }
        for(let x of [59,188]){
          box(x-2,173,5,72,umber);box(x-34,164,68,9,'#d8c1a3')
          box(x+4,150,13,14,paper)
          for(let side of [-1,1]){
            const u=x+side*40
            box(u-3,205,6,48,umber);box(u-15,181,30,33,chairs)
          }
        }
      }else if(k===19){
        box(8,52,240,148,'#b59568')
        for(let shelf of [85,120,155,190]){
          box(14,shelf-31,228,31,'#412a21')
          for(let x=33;x<=231;x+=38){
            const loaf=shelf===120||shelf===190
            disk(x,shelf-7,17,5,'#361a14')
            disk(x,shelf-13,loaf?16:11,10,loaf?'#c7823c':'#d59654',-.18)
            for(let k=-1;k<=1;k++)line(x-5+7*k,shelf-12,x+7*k,shelf-20,'#f5ce8f',3)
          }
          box(14,shelf-1,228,2,'#ffd595');box(99,shelf-2,21,6,paper)
        }
      }
    }else{
      if(k%3===0)c.translate(5,16)
      if(k%4===0){box(108,42,116,85,'#537383');box(114,48,103,73,'#315678')}else if(k%4===1){box(65,74,94,47,'#27343b');box(73,80,78,32,'#536575')}else{
      box(98,67,84,65,umber)
      box(102,71,76,57,paper)
      box(111,81,57,37,['#7da198','#c88156','#7090a2'][k%3])
      disk(150,92,9,9,paper)}
      if(k%3===0)c.translate(-5,-16)
      box(12,66,39,136,wood)
      for(let j=0;j<5;j++){
        box(16,70+j*26,31,21,'#553e2d')
        for(let i=0;i<4;i++)box(17+7*i,74+j*26,6,rng()*4+12,[paper,'#a57351','#5e8e8c','#b65339'][i])
      }
      if(office){
        for(let x of [52,172]){
          box(x+15,135,54,39,'#30383b');box(x+20,139,44,29,'#adcdd6')
          box(x+38,172,5,9,'#514840');box(x,179,81,5,'#664634')
          box(x+6,184,3,42,'#443a36');box(x+78,184,3,42,'#443a36')
          box(x+20,161,32,42,'#37383c');box(x+33,200,4,27,'#37383c')
        }
        if(k===10||k===14){
          box(9,34,238,193,'#afaaa2')
          box(54,52,147,81,'#495869');box(60,57,135,70,k===10?'#627887':'#39506a')
          for(let j=0;j<6;j++)box(72+j*19,109-j*7,12,13+j*7,'#b7d3d6')
          for(const x of [25,104,178]){
            box(x,155,53,47,'#514d4a');box(x+24,195,5,31,dark)
          }
          box(16,171,223,9,'#895e42')
        }else if(k===11||k===13){
          box(29,42,198,185,'#76848e')
          for(const x of [31,98,165]){
            box(x,44,59,180,'#d6ccb9')
            for(let j=0;j<5;j++)box(x+9,57+j*25,41,6,'#a29581')
            box(x+44,149,6,17,dark)
          }
          pots(65,228,1.9,rng)
        }
      }else{
        const sofa=['#836559','#718983','#947150','#8d746c'][k%4]
        box(67,151,139,63,sofa);box(77,157,53,33,'#efd2ad')
        box(154,164,45,29,'#ac825f');box(66,187,143,9,'#8c6952')
        box(132,204,58,7,'#643f2e');box(137,210,4,26,umber);box(181,210,4,26,umber)
      }
      pots(216,227,1.03,rng)
      const drape=k%3===0?47:19
      for(let x=0;x<drape;x++)for(let a of [x,255-x]){
        const gray=Math.round(193+32*Math.sin(x*.54))
        box(a,27,1,213,'rgb('+gray+','+(gray-6)+','+(gray-21)+')')
      }
      if(k%3===1){
        const h=48+rng()*75
        for(let y=29;y<h;y+=6){box(0,y,256,4,'#e4ddd0');box(0,y+4,256,2,'#655d54')}
      }
    }
    for(let j=0;j<(shop?3:1);j++){
      let x=shop?41+j*86:76+rng()*103
      const y=shop?58:52
      line(x,0,x,y,dark,2);disk(x,y,13,7,umber);box(x-12,y,24,5,'#fffcdd')
      fade(x,y+9,shop?61:79,.74)
    }
    const occlusion=c.createLinearGradient(0,0,0,256)
    occlusion.addColorStop(0,'#241920b0');occlusion.addColorStop(.34,'#261e2108');occlusion.addColorStop(1,'#150d16a0')
    box(-4,-4,264,264,occlusion)
  })
  tenants.forEach(([name,english,bg,ink],i)=>{
    tile(24+i,()=>{
      box(-4,-4,264,264,bg)
      box(9,16,238,5,ink);box(9,236,238,5,ink)
      glyph(english,128,135,151,ink,200)
    })
    tile(40+i,()=>{
      box(-4,-4,264,264,bg)
      c.save();c.translate(128,0);c.scale(3.15,1)
      for(let j=0;j<name.length;j++)glyph(name[j],0,26+(204/name.length)*(j+.5),46,ink,53)
      c.restore()
      box(12,10,232,4,ink);box(12,242,232,4,ink)
    })
  })
  for(let i=0;i<8;i++)tile(32+i,rng=>{
    // A fan of small branchlets. Keep gaps between their tips, with
    // translucent, pale upper faces and a darker fold along the midrib.
    const leaf=(x,y,a,size)=>{
      c.save();c.translate(x,y);c.rotate(a)
      const fill=gray=>'rgb('+gray+','+(gray+4)+','+(gray-8)+')'
      const v=Math.floor(111+rng()*94+(185-y)*.16)
      const w=size*(.225+rng()*.184)
      for(const side of [-1,1]){
        c.beginPath();c.moveTo(0,0)
        c.bezierCurveTo(side*w*.89,-size*.08,side*w*1.31,-size*.59,.04*size,-size)
        c.lineTo(0,0);c.fillStyle=fill(v+side*17);c.fill()
      }
      line(0,0,.025*size,-size*.71,fill(v+24),.67)
      c.restore()
    }
    for(let j=0;j<10;j++){
      const a=(j/9-.5)*2.39+(rng()-.5)*.22
      const len=(j===0||j===9?92:120+rng()*49)
      let x=128,y=211
      for(let k=0;k<7;k++){
        const t=(k+1)/7
        const u=128+Math.sin(a)*len*t*(1.36-.51*t)+(rng()-.5)*7
        const v=211-Math.cos(a*.84)*len*t+(rng()-.5)*11
        line(x,y,u,v,'#92816c',3.4-2.5*t)
        if(k>0||j%3===0)for(const s of [-1,1]){
          const axis=a*.49+s*(.43+rng()*.97),r=8+rng()*14
          const bx=u+r*Math.sin(axis),by=v-r*Math.cos(axis)
          line(u,v,bx,by,'#8e8363',1.5)
          for(let n=0;n<(i<4?3:2);n++)
            leaf(bx,by,axis+(n-1)*.85+(rng()-.5)*.67,10+rng()*12)
        }
        x=u;y=v
      }
      leaf(x,y,a,21)
    }
    for(let k=0;k<30;k++)leaf(128+(rng()-.5)*105,190+rng()*34,rng()*4-2,13+12*rng())
  })
  tile(48,()=>{
    box(-5,-5,266,266,'#263039');glyph('18   晴川港',128,113,143,'#ffba48',229)
    box(7,211,242,4,'#b67e32')
  })
  tile(49,()=>{
    box(-5,-5,266,266,'#13474b');glyph('公交站',128,100,76,paper,214);glyph('CITY BUS',128,186,39,paper,213)
    box(12,21,232,4,paper);box(12,234,232,4,paper)
  })
  tile(50,rng=>{
    box(-5,-5,266,266,'#f2e8c9');box(0,0,256,44,'#245755');glyph('18   公交站',128,23,25,paper)
    for(let j=0;j<5;j++){
      let y=72+28*j;box(16,y,218,5,['#c6674a','#29859e','#8d9965','#bb8747','#8a6d81'][j])
      for(let i=0;i<8;i++)disk(19+i*30,y+2,5,5,'#263842')
    }
    for(let i=0;i<9;i++)box(19,206+5*i,116+rng()*104,2,'#595652')
  })
  tile(51,()=>{
    box(-5,-5,266,266,'#263744')
    for(let j=0;j<8;j++)for(let i=0;i<6;i++){
      box(i*42.7+1,j*32+1,40.7,30,'#385c7b')
      for(let q=0;q<4;q++)box(i*42.7+4+q*10,j*32+1,1,30,'#638299')
    }
    for(let i=0;i<=6;i++)box(i*42.7,0,1,256,'#ddeaf4')
    for(let i=0;i<=8;i++)box(0,i*32,256,1,'#adc6ce')
  })
  tile(52,()=>{
    box(-5,-5,266,266,'#1d2e3a')
    for(let i=0;i<16;i++)disk(128,128,119-i*6,119-i*6,i%2?'#3c4745':'#80898a')
    for(let i=0;i<13;i++)line(128,128,128+Math.sin(i*TAU/13)*120,128+Math.cos(i*TAU/13)*120,'#262c30',5)
    disk(128,128,28,28,'#bcc0ba')
  })
  tile(53,()=>{
    box(-5,-5,266,266,'#30363b')
    for(let i=0;i<13;i++)box(12,9+i*19,232,6,'#7d817e')
    for(let j=0;j<5;j++)box(7+j*58,5,6,246,'#888986')
  })
  tile(54,()=>{
    box(-5,-5,266,266,'#e6e2d1')
    for(let i=0;i<12;i++)glyph('0123456789C·'[i],32+64*(i%4),43+85*Math.floor(i/4),62,'#172d3f',50)
  })
  const roads=[['海棠路','HAITANG RD'],['滨河路','BINHE RD'],['云帆路','YUNFAN RD'],['望江路','WANGJIANG RD']]
  roads.forEach(([name,latin],i)=>tile(55+i,()=>{
    box(-5,-5,266,266,'#2c465e');box(0,0,256,14,paper);box(0,242,256,14,paper)
    glyph(name,127,90,90,'#fffef7');glyph(latin,128,190,55,'#e4efe7',198)
  }))
  // Four tuft silhouettes, including two varieties of wildflower.
  for(let i=0;i<4;i++)tile(59+i,rng=>{
    for(let j=0;j<55;j++){
      const x=43+rng()*174,dx=(x-128)*.43+57*(rng()-.5)
      const y=241-rng()*(183-Math.abs(dx)*.68)
      const width=3.5+rng()*6
      c.fillStyle=['#6c843e','#a8b960','#728e47','#cad66a','#507044'][j%5]
      c.beginPath()
      c.moveTo(x-width,259);c.quadraticCurveTo(x,y+30,x+dx,y)
      c.quadraticCurveTo(x+5,y+44,x+width,259)
      c.closePath();c.fill()
    }
    if(i>1)for(let j=0;j<6;j++){
      const x=33+185*rng(),y=25+rng()*82
      line(x,y,x+(128-x)*.33,250,'#628142',3)
      for(let k=0;k<5;k++){
        const a=k*TAU/5
        disk(x+9*Math.cos(a),y+9*Math.sin(a),7,4,i===2?'#fff3e2':'#ffb043',a)
      }
      disk(x,y,6,6,i===2?'#ffc535':'#df6952')
    }
  })
  tile(63,()=>{
    box(-5,-5,266,266,'#e9dcb9')
    disk(184,85,46,46,'#da7844')
    for(let i=0;i<3;i++){
      const col=['#98b4ac','#568681','#2c5562'][i]
      for(let j=-1;j<=13;j++){
        let h=94+32*i+Math.sin(j*.78+i*5)*19
        box(20*j,h,21,263-h,col)
      }
    }
    glyph('晴川港',78,41,30,'#264d58',122)
    glyph('QINGCHUAN',78,66,12,'#264d58',121)
    for(let j=0;j<15;j++)box((j*69)%233,187+(j*21)%65,7+j*1.7,2,'#a0beba')
  })
  const tex=new T.CanvasTexture(surface)
  tex.colorSpace=T.SRGBColorSpace;tex.flipY=false
  tex.anisotropy=4
  const layer=document.createElement('canvas')
  layer.width=2048;layer.height=1024
  c=layer.getContext('2d')
  streetPrint({tile,box,disk,line,glyph,fade,pots,tenants})
  const detail=new T.CanvasTexture(layer)
  detail.colorSpace=T.SRGBColorSpace;detail.flipY=false;detail.anisotropy=4
  return {tex,detail}
}

// Periodic multi-scale noise. The three channels separate aggregate, worn
// patches and directional variation. Mipmaps filter distant asphalt and lawns.
export function surfaceNoise(){
  const n=256,data=new Uint8Array(n*n*4),rng=random(10149)
  const f=k=>{
    const lut=Float32Array.from({length:k*k},rng)
    const tap=(x,y)=>lut[(x%k)+(y%k)*k]
    const smooth=x=>x*x*(3-2*x)
    return (x,y)=>{
      x=x*k/n;y=y*k/n
      const u=x|0,v=y|0,a=smooth(x-u),b=smooth(y-v)
      return (tap(u,v)*(1-a)+a*tap(u+1,v))*(1-b)+(tap(u,v+1)*(1-a)+a*tap(u+1,v+1))*b
    }
  }
  const scales=[f(4),f(8),f(16),f(32),f(64)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let i=(x+y*n)*4
    data[i]=255*rng()
    data[i+1]=255*(.44*scales[0](x,y)+.27*scales[1](x,y)+.16*scales[2](x,y)+.08*scales[3](x,y)+.05*scales[4](x,y))
    data[i+2]=255*(.47*scales[2](x,y)+.28*scales[3](x,y)+.25*scales[4](x,y))
    data[i+3]=255
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
