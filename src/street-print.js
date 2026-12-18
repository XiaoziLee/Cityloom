// Two rows of shop artwork and two rows for glazing, displays and transport.
// All eight businesses' doorways and signs share the colour of their tenant.
export function streetPrint({tile,box,disk,line,glyph,fade,pots,tenants}){
  const cream='#fbedd4',bronze='#b88e59',metal='#303b41'
  const slogans=['今日新书','手冲咖啡','今日花束','新鲜出炉','夏日特调','山野清茶','今日食单','开放展览']
  const drinks=['BOOKS','COFFEE','FLOWERS','BAKERY','JUICE','TEA','LUNCH','GALLERY']
  const stains=['#d0a473','#964736','#618667','#eea252','#60b399','#84ae7c','#bd5539','#edbd6d']
  for(let kind=0;kind<8;kind++){
    const [name,,tone,ink]=tenants[kind]
    tile(kind,r=>{
      const bg=kind===4?'#146459':tone
      box(-6,-6,268,268,bg)
      for(let i=0;i<750;i++)box(r()*256,r()*256,2,2,'#ffffff13')
      glyph(slogans[kind],128,36,32,cream,209)
      line(20,63,236,63,cream,1.9)
      const paper=kind===4?'#ebd9b6':cream
      if(kind===0||kind===7){
        for(const x of [65,129]){
          box(x,93,63,64,bronze);box(x+4,87,56,62,paper)
          for(let j=0;j<4;j++)box(x+11,97+j*10,40-r()*15,4,bg)
        }
      }else if(kind===2){
        for(let j=0;j<17;j++){
          const x=62+r()*130,y=81+r()*32
          line(x,y,128,167,'#9cb882',3)
          disk(x,y,9,9,[cream,'#e9a694','#ffcf69'][j%3])
        }
        box(119,142,21,6,bronze)
      }else if(kind===3||kind===6){
        disk(128,140,77,22,cream)
        for(let j=0;j<3;j++){
          const x=88+j*40
          disk(x,126,28,19,'#cf8c48',-.53)
          for(let t=-1;t<=1;t++)line(x+10*t-5,124-4*t,x+10*t,112-4*t,'#ffe5ac',5)
        }
      }else{
        disk(170,129,25,16,paper);disk(172,129,15,9,bg)
        box(81,110,90,34,paper);disk(126,143,45,14,paper)
        disk(126,109,45,11,'#f1dcb6');disk(126,110,37,7,stains[kind])
        for(let j=0;j<3;j++)line(107+j*19,91,114+j*19,79,cream,3)
      }
      glyph(drinks[kind],128,192,25,cream,186)
      glyph('09:00  –  21:00',128,226,18,kind===4?paper:ink)
    })
    tile(8+kind,r=>{
      // The entrance looks through to an aisle. The display windows on the
      // same facade use the shelf tiles in the main atlas instead.
      box(-5,-5,266,266,'#745747')
      for(let i=0;i<21;i++)box(0,154+5*i,256,4,i%2?'#b28357':'#aa7b52')
      for(let i=-5;i<=5;i++)line(128,122,128+i*63,260,'#674636',1.6)
      box(55,47,146,119,'#c8a478')
      box(98,76,64,92,metal);box(103,82,54,83,'#385257')
      box(116,91,29,37,cream);box(121,96,19,26,stains[kind])
      box(58,53,140,16,kind===4?'#5a4034':tone);glyph(name,128,61,13,cream,128)
      for(let s of [-1,1]){
        const x=s<0?0:186
        box(x,61,70,131,'#382b26')
        for(let j=0;j<5;j++){
          for(let i=1;i<67;i+=9){
            const h=9+12*r()
            box(x+i,84+j*23-h,7,h,[cream,stains[kind],bronze,'#713f36'][Math.floor(r()*4)])
          }
          box(x,84+j*23,70,3,'#dbb57c')
        }
        box(x,178,70,25,'#614536')
        pots(x+32,218,.81,r)
      }
      for(const y of [31,66]){
        disk(128,y,16,3,cream);fade(128,y,55,.74)
      }
      box(-4,0,264,256,'#351e190e')
    })
  }
  // Vehicle interiors are drawn separately from their view-dependent
  // reflections. Roof rails, seats and passenger silhouettes remain visible.
  for(let i=0;i<8;i++)tile(16+i,r=>{
    const transit=i<4,front=i===1||i===4
    box(-4,-4,264,264,transit?'#577078':'#3c4852')
    box(0,0,256,42,'#27343a');box(0,180,256,84,'#1a2532')
    for(let x of [22,122,225])box(x,41,9,143,'#3e5260')
    if(transit&&!front){
      box(32,43,6,156,'#dcb458');box(208,29,6,172,'#ddad48')
      box(0,39,256,6,'#d8ac58')
      for(let x of [75,164]){
        box(x,41,4,24,'#322c2b')
        disk(x+2,72,13,14,'#f3dfbc');disk(x+2,73,8,9,'#4c5d60')
      }
    }
    if(front){
      // Viewed head-on the driver's left is the right half of the pane.
      // A dashboard and steering rim overlap the seat and driver in depth.
      const x=transit?192:183,y=transit?138:121
      const seat='#192634',skin='#ac7d63',hair='#23202a'
      box(0,25,256,106,'#465867')
      box(13,33,230,76,'#354b59')
      for(const u of [32,74,127,191,226])box(u,28,7,82,'#24343d')
      if(transit){
        for(let j=0;j<6;j++){
          line(12+17*j,12,28+14*j,107,'#e2a445',2)
          disk(22+15*j,87,7,15,'#213138')
          box(11+15*j,98,21,67,'#2c3943')
        }
        box(109,9,5,202,'#d49c50')
        box(151,42,69,5,'#bfc6ba')
      }
      for(const u of transit?[x]:[67,x]){
        for(const k of [-1,1])box(u+k*13,98,4,65,'#60707a')
        disk(u,86,31,27,seat);box(u-30,84,60,21,seat)
        disk(u,150,43,30,seat);box(u-43,150,86,79,seat)
        line(u-37,154,u-37,204,'#456077',3)
      }
      // The car windshield is almost three times as wide as it is high.
      const w=transit?1.16:1
      disk(x,y+70,42,57,'#293c49')
      box(x-9,y+19,18,31,skin)
      disk(x,y+36,10,11,'#936b5a')
      disk(x,y-9,18*w,transit?22:44,hair)
      disk(x-1,y,16*w,transit?21:38,skin)
      disk(x-1,y-24/w,17*w,transit?10:19,hair,-.2)
      disk(x-12,y-14,6,transit?10:19,hair,.11)
      disk(x+14,y-9,4,17,hair,-.1)
      for(const u of [-7,6]){
        line(x+u-4,y-7,x+u+2,y-8,'#533736',2.5)
        disk(x+u,y,1.7,2.2,hair)
      }
      line(x-5,y+15/w,x+3,y+15/w,'#653f32',2)
      line(x+36,y+18,x-16,214,'#151f2a',7)
      for(const k of [-1,1]){
        line(x+k*36,y+61,x+k*24,y+69,'#304755',13)
        disk(x+23*k,y+61,6,11,skin)
      }
      for(let j=0;j<24;j++){
        const a=Math.PI*j/24,b=Math.PI*(j+1)/24
        line(x+26*Math.cos(a),y+92-47*Math.sin(a),x+26*Math.cos(b),y+92-47*Math.sin(b),'#141e23',5)
      }
      box(0,203,256,56,'#192932')
      box(0,204,256,5,'#3c4f5b')
      for(let j=0;j<4;j++)box(97+7*j,216,4,2,'#88baaa')
      box(0,0,256,17,seat);box(126,9,5,26,seat)
      box(107,26,43,14,'#16252b')
      return
    }
    if(i===5||i===7){
      // A side window is four to six times wider than it is high. Keep
      // profiles narrow in the square atlas and face the windscreen.
      box(0,0,256,256,'#202e3a')
      box(15,24,228,141,'#3b505e')
      box(106,21,10,151,'#233442')
      box(223,21,20,155,'#253746')
      for(const u of [43,161]){
        box(u-7,113,24,90,'#18242e')
        disk(u+5,117,12,16,'#1b2a35')
        box(u+2,93,2,24,'#526976')
        disk(u+2,86,7,24,'#17242f')
        if(i===7||u===43)continue
        disk(u+19,162,15,48,'#253947')
        box(u+14,103,8,35,'#815c4a')
        disk(u+20,90,10,38,'#272333')
        disk(u+22,94,8,30,'#9d7462')
        disk(u+18,74,11,24,'#25202a')
        disk(u+15,90,6,20,'#25202a')
        disk(u+29,99,3,5,'#b48065')
        disk(u+27,90,1,3,'#28212a')
        line(u+22,143,u+47,158,'#314452',9)
        line(u+51,122,u+40,192,'#1a2328',4)
        disk(u+47,153,4,9,'#966d56')
        line(u+11,129,u+26,200,'#17242e',4)
      }
      box(0,191,256,65,'#182531')
      return
    }
    for(const x of [63,187]){
      const y=transit?142:121
      box(x-38,y+3,76,97,transit?'#253f50':'#1d2935')
      disk(x,y+6,38,14,'#20303b')
      if(i===6||i===3||transit&&r()<.32)continue
      const offset=transit?(x===63?10:-6):0
      const shade=transit&&i===2?'#404855':'#2d3948'
      disk(x,y+31+offset,42,31,shade)
      disk(x,y-7+offset,transit?21:18,33,'#6b514b')
      disk(x-4,y-24+offset,22,22,'#232834')
      disk(x-11,y-8+offset,13,26,'#232834')
      disk(x+18,y-2+offset,4,6,'#806054')
      if(transit)line(x-30,y+12+offset,x-38,181,'#677779',2)
    }
    if(transit){
      box(2,12,252,9,'#f0dfad')
      box(2,21,252,10,'#f5e9b83b')
      for(const x of [35,207])box(x,39,3,135,'#e0b764')
    }
  })
  for(const [i,[number,name]] of [['18','晴川港'],['26','市民广场'],['32','海棠路'],['61','美术馆']].entries()){
    tile(24+i,()=>{
      box(-5,-5,266,266,'#161e26')
      glyph(number+'  '+name,127,124,135,'#ffbe4e',233)
      box(12,221,232,4,'#d88b33')
      for(let x=0;x<256;x+=5)box(x,0,1,256,'#080e1727')
    })
  }
  tile(28,()=>{
    box(-5,-5,266,266,'#155557')
    box(7,9,242,238,cream);box(13,15,230,226,'#205055')
    glyph('营业中',128,88,63,cream)
    glyph('OPEN',128,182,54,'#f8d499')
  })
  tile(29,()=>{
    box(-5,-5,266,266,'#182125')
    for(let j=0;j<6;j++){
      box(0,j*43,256,5,'#818688')
      for(let i=0;i<15;i++)box(i*17+2,j*43,4,44,'#515a5d')
    }
  })
  tile(30,()=>{
    box(-4,-4,264,264,'#e4dece')
    box(0,0,256,61,'#165761')
    glyph('城市公交',128,31,34,'#fffce1',210)
    for(const [i,v] of ['18   晴川港','26   市民广场','32   海棠路','61   美术馆'].entries()){
      const y=82+i*46
      glyph(v,124,y,24,'#22484b',210)
      const col=['#cc6d39','#488ca4','#449466','#bf646c'][i]
      box(20,y+19,214,3,col)
      for(let j=0;j<7;j++)disk(21+j*35,y+21,5,5,col)
    }
  })
  tile(31,()=>{
    box(-4,-4,264,264,'#4c595a')
    for(let i=0;i<13;i++)disk(128,128,124-8*i,124-8*i,i%2?'#445254':'#697172')
    disk(128,128,68,68,'#414e50')
    for(let i=-2;i<=2;i++)box(84,128+i*11,88,4,'#647274')
    for(let x of [32,224])disk(x,128,7,7,'#1c252a')
  })
}
