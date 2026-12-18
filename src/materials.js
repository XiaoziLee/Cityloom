import {cabinSky} from './car-window.js'
import {nightField} from './night-lights.js'
import {nightShading,receiveNight} from './night-shading.js'
import {rim,lenses} from './vehicle-paint.js'
import {deformActor} from './actor.js'
import {shadowUniforms,shadowReceiver} from './street-sun.js'
import * as T from 'three'
import {makeAtlas,surfaceNoise} from './textures.js'
import {Skyline} from './skyline.js'

// The geometry generator assigns material roles per face. All surfaces share
// one opaque material, including atlas windows, lamp lenses and leaf clusters.
const vary=`varying float walker;varying float role;varying float stopped;varying float wheel;varying float nearEye;
  varying vec3 localPos;
  varying vec2 masonry;
  varying vec2 panelUV;
  uniform float seasonTime;`
const vertex=`
  role=kind==257.?18.:kind; walker=step(.999,gait.x);panelUV=uv;nearEye=0.;stopped=braking.x;wheel=rolling.x;
  masonry=vec2(abs(normal.x)>.5?position.z:position.x,position.y);
  if(kind>=168.&&kind<240.)masonry=modelMatrix[3].xz;
  if(kind==250.)masonry=position.xz;
  if(kind==140.||kind==141.)masonry=vec2(sign(position.x),rolling.w);
  if(kind==30.||kind==31.||kind==254.||kind==255.)
    masonry=vec2(mod(rolling.w,3.),step(.5,-sign(position.x)*driving.x));
  if(kind==86.){
    masonry.x=floor(uv.x*.5);
    panelUV.x-=2.*masonry.x;
    #ifdef USE_INSTANCING
      masonry.x=braking.z>.5?braking.z+braking.y*97.:masonry.x+float(gl_InstanceID)*97.;
    #endif
    masonry.x=mod(masonry.x*193.+3827.,10000.);
  }
  #ifdef USE_INSTANCING
    float actorId=braking.z>.5?braking.y:float(gl_InstanceID),variety=mod(actorId,5.);
    if(gait.x>=.999){
      vec3 chest=(modelMatrix*instanceMatrix*vec4(0.,.34,0.,1.)).xyz;
      nearEye=1.-smoothstep(.22,.36,length(chest-cameraPosition));
    }
    nearEye=max(nearEye,1.-driving.z);
    if(kind==157.)stopped=step(.5,-sign(position.x)*driving.x);
    ${deformActor}
    if(gait.x<.5&&gait.w>.5){
      // Remove the printed window only for selected, fully opaque cars.
      // On buses the front and driver's bay are separate from the saloon.
      bool passenger=gait.w<1.5;
      bool cabSide=position.x>0.&&(kind==141.||(kind>=136.&&kind<=139.&&position.z>.52));
      if(kind==140.||(passenger?(kind==141.||kind==142.||kind==257.):(kind==137.||cabSide)))transformed=vec3(0.);
    }
    if(kind>=144.&&kind<148.)role=144.+mod((braking.z>.5?floor(braking.z*.5)-1.:kind-144.)+actorId,4.);
    #ifdef USE_INSTANCING_COLOR
      if(kind!=6.&&kind!=252.)vColor.rgb=vec3(color);
      if(kind==-5.||kind==-6.)vColor.rgb=instanceColor.rgb*(position.y<.256?.69:.94);
      if(kind==158.||kind==-3.||kind==-4.||kind==159.||kind==160.){
        if(variety==1.)vColor.rgb*=vec3(4.22,2.31,.98);
        if(variety==2.)vColor.rgb*=vec3(2.36,2.68,2.58);
        if(variety==4.)vColor.rgb*=vec3(.98,.82,.68);
      }
      if(kind==155.||kind==163.||kind==164.)vColor.rgb*=.83+.089*variety;
      if(kind==156.||kind==165.||kind==166.)vColor.rgb*=.6+.38*variety;
    #endif
    localPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  #else
    localPos=(modelMatrix*vec4(position,1.)).xyz;
  #endif
  if((kind<-.5 && kind>-1.5)||kind< -9.5){
    float air=sin(localPos.x*.45+localPos.z*.37+seasonTime*1.67)
      +.44*sin(seasonTime*2.9+localPos.z*1.04)+.23*cos(seasonTime*5.1+localPos.x*2.4);
    float flutter=kind< -9.5?(1.-uv.y)*.012*sin(seasonTime*6.+localPos.x*8.2+localPos.z*3.9):0.;
    float gust=.55+.45*sin(.83*seasonTime+dot(localPos.xz,vec2(.43,.18)));
    float flex=kind< -36.5?pow(1.-uv.y,1.35):kind< -9.5?.26+.74*(1.-uv.y):1.;
    transformed.x+=(.036*air+flutter*(.51+gust))*flex;
    transformed.z+=(.014*air-.43*flutter)*flex;
    transformed.y+=.008*flex*air*gust;
  }`
const atlas=`
  uniform sampler2D cityAtlas;
  vec4 swatch(float slot,vec2 uv0){
    vec2 p=vec2(mod(slot,8.),floor(slot/8.));
    return texture2D(cityAtlas,(p+.021+.958*clamp(uv0,0.,1.))*.125);
  }`
const functions=`
  uniform float night;
  uniform vec3 sunRay;
  uniform sampler2D noiseMap,roofMap,groundShade,details;
  ${cabinSky}
  ${lenses}
  float strokeDist(vec2 p,vec2 a,vec2 b){
    vec2 v=b-a;
    return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
  }
  vec3 walkLED(float code,vec2 uv){
    float aa=clamp(fwidth(uv.x)*.52,.007,.13);
    bool wait=code<270.,flash=code>=280.;
    float d=wait?0.:1.;
    vec2 p=vec2(uv.x*1.38-(wait?.69:.415),uv.y);
    float dist=length(p-vec2(.04*d,.186))-.082;
    dist=min(dist,strokeDist(p,vec2(.028*d,.33),vec2(0.,.554))-.062);
    for(int i=-1;i<=1;i+=2){
      float k=float(i);
      dist=min(dist,strokeDist(p,vec2(k*.052,.54),vec2(k*(.072+d*.124),.847))-.039);
      dist=min(dist,strokeDist(p,vec2(k*.066,.343),vec2(k*(.143+d*.093),.536-k*d*.104))-.035);
    }
    if(!wait){
      // Standard seven-segment masks, starting at the top and going clockwise.
      int digit=int(mod(code,10.));
      int masks[10]=int[10](63,6,91,79,102,109,125,7,127,111);
      int mask=masks[digit];
      vec2 v=vec2(uv.x*1.38-1.013,uv.y-.5);
      int bar=abs(v.y)<.16?6:v.y<0.?0:3;
      float y=bar==6?0.:bar==0?-.32:.32;
      if((mask&(1<<bar))!=0)dist=min(dist,length(vec2(max(0.,abs(v.x)-.115),v.y-y))-.035);
      int leg=v.x<0.?(v.y<0.?5:4):(v.y<0.?1:2);
      if((mask&(1<<leg))!=0)dist=min(dist,length(vec2(abs(v.x)-.149,max(0.,abs(abs(v.y)-.16)-.107)))-.035);
    }
    vec3 ink=wait?vec3(1.64,.066,.018):flash?vec3(1.8,.69,.026):vec3(.055,1.8,.67);
    float pulse=flash?.69+.31*sin(seasonTime*12.566):1.;
    return vec3(.009,.016,.017)+ink*pulse*(1.-smoothstep(-aa,aa,dist));
  }
  vec3 detailAt(float slot,vec2 uv){
    vec2 cell=vec2(mod(slot,8.),floor(slot/8.));
    return texture2D(details,(cell+.021+.958*clamp(uv,0.,1.))/vec2(8.,4.)).rgb;
  }
  float hash21(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  vec4 roofAt(vec2 p){
    return textureLod(roofMap,p/vec2(256.,224.)+.5,0.);
  }
  float shadeAt(vec3 p){
    float dim=texture2D(groundShade,p.xz/vec2(256.,224.)+.5).r;
    return 1.-dim*(1.-smoothstep(.25,2.7,p.y));
  }
  vec3 reflectedCity(vec3 P,vec3 R,vec3 N){
    float horizon=smoothstep(-.12,.65,R.y);
    vec3 skyColor=mix(vec3(.68,.79,.86),vec3(.165,.461,.715),horizon);
    float cloud=textureLod(noiseMap,R.xz/(max(R.y,0.)+.31)*.41,1.5).g;
    skyColor+=.36*smoothstep(.47,.69,cloud)*horizon;
    skyColor=mix(skyColor,vec3(.99,.6,.29),min(1.,night*2.55)*(1.-smoothstep(.42,.93,night))*.57);
    skyColor=mix(skyColor,vec3(.025,.052,.112),night);
    vec3 backdrop=mix(mix(vec3(.115,.143,.128),vec3(.009,.017,.032),night),skyColor,smoothstep(-.26,.14,R.y));
    float spec=pow(max(0.,dot(R,sunRay)),80.);
    backdrop+=spec*vec3(1.8,1.47,.97)*(1.-night);
    vec3 origin=P+N*.36;
    // A twisted tower narrows above its podium. The planar height texture
    // still contains the core behind the glass, so ignore that first volume.
    vec4 core=role>=168.&&role<240.?roofAt(masonry):vec4(-1.);
    bool insideCore=role>=168.&&role<240.;
    float dist=.68;
    for(int i=0;i<14;i++){
      vec3 p=origin+dist*R;
      if(p.y<0.||p.y>46.)break;
      vec4 sampleLot=roofAt(p.xz);
      float height=sampleLot.a*51.;
      insideCore=insideCore&&all(equal(sampleLot,core));
      if(height>p.y+.08&&!insideCore){
        vec2 q=vec2((p.x+p.z)*1.36,p.y*1.16);
        float frame=max(abs(fract(q.x)-.5),abs(fract(q.y)-.5));
        float windowMask=1.-smoothstep(.32,.445,frame);
        vec3 masonryColor=.054+sampleLot.rgb*sampleLot.rgb*.324;
        vec3 panes=mix(vec3(.045,.107,.165),vec3(.173,.295,.397),min(1.,p.y/25.));
        vec3 block=mix(masonryColor,panes,windowMask*.82);
        block*=1.-night*.91;
        block+=vec3(.84,.48,.127)*step(.76,hash21(floor(q)))*windowMask*night;
        return mix(block,backdrop,smoothstep(18.,55.,dist)*.72);
      }
      dist+=.82+float(i)*.304;
    }
    return backdrop;
  }
  // Cast a view ray through the aperture into a unit room. The back
  // texture stays attached to the wall as the viewer moves past the pane.
  vec3 roomInterior(float idx,vec2 uv,vec2 ray,bool retail,bool office){
    vec2 origin=(uv-.5)*vec2(.82,.8)+.5;
    vec2 wall=step(vec2(0.),ray);
    vec2 hit=abs(wall-origin)/max(abs(ray),vec2(.0001));
    float depth=retail?.54:(office?.66:.61);
    float travel=min(depth,min(hit.x,hit.y));
    vec2 surface=origin+ray*travel;
    float z=travel/depth;
    vec3 room;
    if(z>=.9999){
      room=swatch(idx,surface).rgb;
      vec2 margin=min(surface,1.-surface);
      room*=.64+.36*smoothstep(0.,.12,min(margin.x,margin.y));
    }else if(hit.x<hit.y){
      vec2 uvSide=vec2(mix(1.-z,z,wall.x),surface.y);
      vec3 wallpaper=swatch(idx,uvSide).rgb;
      room=wallpaper*vec3(.44,.42,.4)+vec3(.102,.076,.054);
    }else if(wall.y<.5){
      vec2 joint=fract(vec2(surface.x*9.,z*3.));
      room=vec3(.25,.145,.075)*(.74+.26*smoothstep(.005,.052,min(joint.x,joint.y)));
    }else{
      vec2 light=vec2((surface.x-.5)*1.25,z-.61);
      room=vec3(.36,.32,.274)+vec3(.84,.7,.54)*exp(-32.*dot(light,light));
    }
    return room*(.7+.3*smoothstep(0.,.25,z));
  }
  vec3 windowPane(vec3 litBase,vec3 N,vec3 V){
    float idx=mod(floor(role+.5)-32.,64.);
    bool retail=idx>=16.;
    bool office=idx>=8. && !retail;
    bool curved=role>=168.;
    float lit=step(95.5,curved?role-128.:role);
    float facing=clamp(dot(N,V),0.,1.);
    vec3 right=normalize(vec3(N.z,.0001,-N.x));
    vec2 ray=vec2(-dot(V,right)*.64,V.y)/max(.15,facing);
    float farRoom=smoothstep(12.,32.,distance(cameraPosition,localPos));
    vec3 room=swatch(idx,(panelUV-.5)*.8+.5).rgb;
    if(farRoom<1.)room=mix(roomInterior(idx,panelUV,ray,retail,office),room,farRoom);
    vec3 env=reflectedCity(localPos,reflect(-V,N),N);
    float fresnel=.09+.73*pow(1.-facing,3.);
    // Integrate the two edges of a frame over the pixel footprint. A pane
    // smaller than a pixel should retain a steady average border.
    vec2 footprint=max(fwidth(panelUV),vec2(.001));
    vec2 margin=min(panelUV,1.-panelUV);
    vec2 coverage=clamp((margin-.031)/max(footprint,vec2(.045))+.5,0.,1.);
    coverage=mix(coverage,vec2(.938),smoothstep(vec2(.22),vec2(.93),footprint));
    float centre=coverage.x*coverage.y;
    float edge=.64+.36*centre;
    float visibility=retail?.85:(office?.105:.41);
    vec3 reflection=env*mix(vec3(.38,.62,.73),vec3(.45,.69,.81),smoothstep(.1,12.,localPos.y));
    float heightSky=smoothstep(1.,17.,localPos.y);
    vec3 paneColor=litBase*(office?.44:.33)+reflection*(office?.43+.25*heightSky:.24)+vec3(.005,.011,.016);
    vec3 inside=room*visibility*(.21+.26*lit+.36*float(retail))*(1.-night);
    float tone=clamp((role-floor(role+.5))*3.,0.,1.);
    vec3 bulb=office?mix(vec3(1.24,.94,.65),vec3(.81,1.08,1.31),tone):
      mix(vec3(1.77,.96,.49),vec3(1.42,1.27,1.04),tone);
    float power=retail?1.11:.68+.52*fract(tone*3.9+idx*.61);
    inside+=room*bulb*power*(night+.085)*lit;
    vec3 result=mix(paneColor+inside,reflection+litBase*.19,fresnel);
    result*=edge;
    if(curved)result=mix(litBase*.48+vec3(.009,.014,.019),result,centre);
    // Recessed lintel and a thin catchlight on the lower glazing bead.
    float closeGlass=(1.-smoothstep(.045,.23,footprint.y))*centre;
    float shade=smoothstep(.78,.985,1.-panelUV.y);
    result*=1.-closeGlass*shade*.19;
    result+=vec3(.078,.097,.108)*(1.-night*.86)*closeGlass*(1.-smoothstep(.027,.094,1.-panelUV.y));
    return result;
  }
`
const paint=`
  float pixel=length(fwidth(localPos));
  if(nearEye>0.&&nearEye>hash21(floor(gl_FragCoord.xy)))discard;
  float closeUp=1.-smoothstep(.046,.265,pixel);
  float slot=floor(role+.5);
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  if(role < -9.5){
    vec4 foliage=swatch(32.+floor(-role-9.5),panelUV);
    if(foliage.a<(role< -36.5?.36:.315))discard;
    float light=clamp(dot(N,sunRay),0.,1.);
    float rim=pow(max(0.,dot(-sunRay,V)),4.);
    outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.9+light*.31)*(1.-night*.8),.47);
    if(role< -36.5)outgoingLight*=foliage.rgb*(.97+.35*(1.-panelUV.y));
    else{
      float leaf=foliage.g;
      float bounce=.38+.39*(1.-panelUV.y)+.17*light;
      outgoingLight*=bounce*(.42+foliage.rgb*1.45);
      outgoingLight+=diffuseColor.rgb*vec3(.52,.4,.126)*leaf*max(0.,-dot(N,sunRay))*(1.-night);
    }
    outgoingLight+=diffuseColor.rgb*(.26+rim)*foliage.g*(1.-night)*vec3(1.08,.94,.49);
  }else if(slot==30.||slot==31.){
    ${rim}
  }else if(slot==254.||slot==255.){
    outgoingLight=exteriorLamp(panelUV,outgoingLight,slot==255.,masonry.x,masonry.y,stopped);
  }else if(slot>=120.&&slot<152.){
    float tileID=slot-120.;
    if(slot>=136.&&slot<144.){
      outgoingLight=carWindow(slot,panelUV,masonry,N,V,cabinSky(localPos,reflect(-V,N)));
    }else if(slot>=128.&&slot<136.){
      vec3 R=reflect(-V,N);
      float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
      vec3 env=reflectedCity(localPos,R,N);
      vec3 right=normalize(vec3(N.z,.0001,-N.x));
      vec2 uv=panelUV-clamp(vec2(dot(V,right),-V.y),vec2(-1.),vec2(1.))*.17;
      vec3 inside=detailAt(tileID,uv);
      outgoingLight=mix(inside*(.68+night*1.21)+env*.17,env*.79+outgoingLight*.17,.14+.62*fres);
    }else{
      vec3 ink=detailAt(tileID,panelUV);
      if(slot>=144.&&slot<148.)outgoingLight=ink*(1.35+night*.62);
      else if(slot==150.||slot==148.)outgoingLight=ink*(.64+night*.77)+ink*outgoingLight*.41;
      else outgoingLight=ink*(.15+outgoingLight*.83);
    }
  }else if(slot==157.){
    outgoingLight=outgoingLight*.29+vec3(2.35,.62,.028)*stopped;
  }else if(slot==86.){
    // Four independent digits from one atlas cell, stable across frames.
    vec2 q=vec2(clamp(panelUV.x*6.6-.3,0.,5.999),panelUV.y);
    float col=floor(q.x);
    float digit=col<2.?10.+col:mod(floor((masonry.x+.25)/pow(10.,5.-col)),10.);
    vec2 tile=vec2(mod(digit,4.),floor(digit*.25));
    vec2 uv=(tile+vec2(fract(q.x),q.y))/vec2(4.,3.);
    outgoingLight=swatch(54.,uv).rgb*(.38+outgoingLight*.78);
  }else if(slot==252.){
    vec3 R=reflect(-V,N);
    float f=pow(1.-clamp(dot(V,N),0.,1.),3.);
    vec3 env=mix(vec3(.067,.085,.086),vec3(.46,.64,.83),smoothstep(-.15,.5,R.y))*(1.-.9*night);
    if(length(cameraPosition-localPos)<10.)env=reflectedCity(localPos,R,N);
    // The clear coat diffuses sharp lit-window cutouts on dark bodywork.
    env=mix(env,env/(1.+3.65*env),night);
    float sweep=pow(max(0.,1.-abs(R.y-.156)),15.);
    outgoingLight+=night*vec3(.016,.023,.032)*sweep;
    float coat=smoothstep(-.38,1.,N.y);
    outgoingLight=outgoingLight*(.875+.13*coat)+env*(.109+.387*f);
    outgoingLight+=vec3(.138,.161,.163)*pow(max(0.,1.-abs(R.y-.19)),19.)*(1.-night);
    outgoingLight+=vec3(.96,.81,.52)*pow(max(0.,dot(R,sunRay)),110.)*(1.-night);
  }else if(slot==256.){
    // Reflectors sit in the bumper. They don't switch on with the brake.
    outgoingLight*=vec3(.83,.37,.21);
    outgoingLight+=vec3(.068,.002,.001)*night;
  }else if(slot==253.){
    outgoingLight=vec3(.074,.009,.004)+vec3(2.24,.069,.012)*stopped;
  }else if(slot>=260.){
    outgoingLight=walkLED(slot,panelUV);
  }else if(slot>=240.){
    if(slot<248.)outgoingLight=swatch(16.+slot-240.,panelUV).rgb*vec3(.78,.703,.62)*(1.+.96*night);
    else if(slot==251.)outgoingLight=detailAt(8.+floor((role-251.)*16.+.5),vec2(panelUV.x,.27+.73*panelUV.y))*vec3(.81,.71,.62)*(1.+night);
    else if(slot==249.)outgoingLight=vec3(1.65,1.2,.55)*(1.+night);
    else{
      outgoingLight=outgoingLight*.48+diffuseColor.rgb*vec3(.49,.416,.345)*(.86+night*1.8);
      if(slot==250.){
        vec2 joint=fract(vec2(masonry.x*5.,masonry.y*1.42+.5*floor(masonry.x*5.)));
        outgoingLight*=.72+.28*smoothstep(.008,.046,min(joint.x,joint.y));
      }
    }
  }else if(slot>=168.){
    outgoingLight=windowPane(outgoingLight,N,V);
  }else if(slot>=32.&&slot<120.){
    if((slot<56.)||slot>=96.)outgoingLight=windowPane(outgoingLight,N,V);
    else{
      float id=slot-32.;
      vec3 ink=swatch(id,panelUV).rgb;
      vec3 printed=ink*(.38+outgoingLight*.78);
      if(id<51.||(id>=55.&&id<59.))printed+=ink*(.09+night*1.16);
      outgoingLight=printed;
    }
  }else if(slot==-9.){
    // Rain-stained roof membranes and the contact band under the parapet.
    vec2 p=localPos.xz;
    vec3 stone=texture2D(noiseMap,p*.72).rgb;
    vec2 rim=min(panelUV,1.-panelUV);
    float border=smoothstep(.0,.074,min(rim.x,rim.y));
    outgoingLight*=(.69+.31*border)*(.86+.25*stone.g+.21*(stone.r-.5));
  }else if(slot==-8.){
    vec2 barkUV=vec2(localPos.x+localPos.z*1.34,localPos.y);
    float ridge=texture2D(noiseMap,barkUV*vec2(5.2,.46)).r;
    float grain=texture2D(noiseMap,barkUV*vec2(14.4,2.1)).b;
    outgoingLight*=.61+.57*ridge+.25*grain;
    outgoingLight*=.72+.28*smoothstep(.11,.4,localPos.y);
  }else if(slot==-1.){
    vec3 noise=texture2D(noiseMap,vec2(localPos.x*.73+localPos.z,localPos.y)*.66).rgb;
    outgoingLight*=.54+noise.g*.9+noise.r*.135;
  }else if(slot==-2.){
    vec2 p=localPos.xz;
    vec3 grass=texture2D(noiseMap,p*.265).rgb;
    vec3 low=texture2D(noiseMap,p*.016).rgb;
    float blade=grass.g*.23+grass.r*.21+grass.b*.37;
    vec3 hue=mix(vec3(.58,.82,.71),vec3(1.24,1.12,.94),smoothstep(.21,.82,low.g));
    outgoingLight*=hue*(.5+blade+low.b*.22)*shadeAt(localPos);
  }else if(slot==13.||slot==14.||slot==25.){
    bool brick=slot==14.,roof=slot==25.;
    vec2 pavement=role>13.1?panelUV:localPos.xz;
    vec2 tile=brick?masonry*vec2(5.,12.):roof?masonry*vec2(3.7,5.):pavement*vec2(1.94,2.75);
    vec2 footprint=max(fwidth(tile),vec2(.001));
    vec3 grain=texture2D(noiseMap,tile*(brick?.074:.173)).rgb;
    tile.x+=mod(floor(tile.y),2.)*.5;
    vec2 uv=fract(tile);
    vec2 f=min(uv,1.-uv);
    float variation=hash21(floor(tile));
    float resolution=1.-smoothstep(.23,.99,max(footprint.x,footprint.y));
    vec2 halfGap=brick?vec2(.014,.035):vec2(.012,.017);
    vec2 mortar=clamp((halfGap-f)/footprint+.5,0.,1.)*min(vec2(1.),2.*halfGap/footprint);
    float seam=max(mortar.x,mortar.y);
    vec2 bevel=1.-smoothstep(halfGap,halfGap*2.45+footprint,f);
    float lip=dot(bevel*sign(uv-.5),vec2(.083,.057))*(1.-seam);
    outgoingLight*=1.+resolution*((variation-.5)*.179-seam*.33+lip+(grain.r-.5)*.178)+(grain.b-.5)*.16;
    if(brick){
      float course=fract((localPos.y-.16)/.86);
      float overhang=1.-smoothstep(.0,.165,1.-course);
      outgoingLight*=(.74+.26*smoothstep(.13,2.1,localPos.y))*(1.-.172*overhang*closeUp);
    }else if(!roof)outgoingLight*=shadeAt(localPos);
  }else if((slot>=15.&&slot<=17.)||slot==19.){
    vec2 road=localPos.xz;
    vec3 stain=texture2D(noiseMap,mat2(.059,.032,-.032,.059)*road).rgb;
    vec3 grain=texture2D(noiseMap,road*1.19+.27*stain.gb).rgb;
    float track=abs(fract(panelUV.x)-.5);
    float rubber=(1.-smoothstep(.036,.154,abs(track-.225)))*(.81+.38*stain.b);
    float grit=smoothstep(.37,.499,track);
    if(slot==19.){rubber=0.;grit=0.;}
    float frost=pow(1.-clamp(dot(V,N),0.,1.),4.);
    float wear=(.58*(grain.r-.5)+.35*(grain.b-.5))*(1.+.36*grit);
    outgoingLight*=.876+wear+(stain.g-.5)*.40+(stain.b-.5)*.15-.14*rubber+.064*grit;
    outgoingLight+=vec3(.055,.084,.106)*frost*(.88+.27*rubber)*(1.-night*.9);
    outgoingLight*=shadeAt(localPos);
  }else if(slot==18.||slot==1.||slot==2.){
    vec3 R=reflect(-V,N);
    vec3 tint=mix(vec3(.055,.107,.179),vec3(.42,.59,.66),smoothstep(-.1,.74,R.y));
    outgoingLight=outgoingLight*.65+tint*(.14+.28*pow(1.-max(0.,dot(N,V)),3.))*(1.-.85*night);
    if(slot==2.)outgoingLight+=vec3(.92,.56,.25)*night;
  }else if(slot==20.||slot==21.||slot==24.){
    vec2 p=vec2(localPos.x+localPos.z,localPos.y+.5*localPos.z);
    vec3 grain=texture2D(noiseMap,p*(slot==20.?vec2(.47,5.6):vec2(.51))).rgb;
    outgoingLight*=.81+grain.g*.22+grain.b*.13+(grain.r-.5)*closeUp*.23;
    if(role>24.1){
      float u=panelUV.x*1.42;
      float fw=max(.001,fwidth(u));
      float gap=.5-abs(fract(u)-.5);
      float joint=clamp((.006-gap)/fw+.5,0.,1.)*min(1.,.012/fw);
      float bevel=1.-smoothstep(.001,.012,abs(panelUV.y));
      outgoingLight*=1.+closeUp*(.13*bevel-.39*joint+.14*(hash21(vec2(floor(u),7.5))-.5));
    }
  }else if(slot==29.){
    vec2 weave=texture2D(noiseMap,(masonry+vec2(localPos.z*.85,localPos.z*.07))*2.18).rg;
    outgoingLight*=.9+.14*weave.y+.083*(weave.x-.5);
  }else if(slot==26.){
    vec2 uv=fract(panelUV*vec2(9.,4.))-.5;
    float dotR=length(uv);
    float dome=1.-smoothstep(.23,.34,dotR);
    outgoingLight*=.81+(.23+uv.x*.52+uv.y*.78)*dome-.14*smoothstep(.33,.42,dotR)*smoothstep(.12,.33,uv.y);
  }else if(slot==27.){
    vec2 uv=vec2(localPos.x+.32*localPos.y,localPos.z+localPos.y);
    vec3 terrain=texture2D(noiseMap,uv*.024).rgb;
    vec3 brush=texture2D(noiseMap,uv*.142).rgb;
    float rim=smoothstep(3.,24.,localPos.y+.9+7.*(terrain.b-.5));
    vec3 woods=mix(vec3(.045,.138,.094),vec3(.163,.244,.182),terrain.g);
    float slope=smoothstep(.12,.8,N.y);
    vec3 canopy=mix(woods,vec3(.198,.237,.235),rim*.74);
    float variation=.21*terrain.g+.26*terrain.b+.21*brush.b+.31*brush.r;
    vec3 distant=mix(vec3(.465,.665,.796),vec3(.053,.095,.171),night);
    float haze=smoothstep(76.,280.,length(cameraPosition-localPos));
    outgoingLight=mix((canopy*(.44+variation+.19*slope)+outgoingLight*.18)*(1.-.86*night),distant,.155+haze*.61);
  }else if(slot==28.){
    vec2 wall=vec2(localPos.x+localPos.z,localPos.y);
    vec3 weather=texture2D(noiseMap,wall*vec2(.46,.075)).rgb;
    float tide=smoothstep(-1.14,-.75,localPos.y+(weather.b-.5)*.36);
    float panel=1.-.32*step(.967,fract(wall.y*2.8));
    outgoingLight*=mix(vec3(.37,.47,.34),vec3(1.),tide)*(.58+weather.g*.64+weather.r*.12)*panel;
  }else if(slot==22.){
    vec2 dry=texture2D(noiseMap,localPos.xz*1.38).rb;
    vec2 dist=min(panelUV,1.-panelUV)/max(vec2(.001),fwidth(panelUV));
    float fringe=1.-smoothstep(.18,1.9,min(dist.x,dist.y));
    float wear=smoothstep(.51,.71,dry.y*.72+dry.x*.28+fringe*.092*closeUp);
    outgoingLight*=.96-.56*wear+.24*(dry.x-.5);
  }else if(slot==6.||slot==23.){
    vec3 R=reflect(-V,N);
    outgoingLight+=vec3(.57,.5,.42)*(1.-night*.78)*pow(max(0.,dot(R,sunRay)),32.);
    outgoingLight+=vec3(.16,.25,.33)*pow(1.-clamp(dot(N,V),0.,1.),4.)*(1.-night);
  }else if(slot==5.)outgoingLight+=vec3(.12,.51,.78)*night;
  else if(slot==3.||slot==4.)outgoingLight+=mix(vec3(1.,.66,.21),vec3(1.,.12,.02),step(3.5,role))*(.15+night*1.36+step(3.5,role)*stopped*1.28);
  else if(role>6.5 && role<12.5){
    float tt=mod(seasonTime+(slot>9.5?9.:0.),18.);
    float lit=tt<6.4?0.:tt<7.35?1.:2.;
    float activeLens=1.-step(.4,abs(mod(slot-7.,3.)-lit));
    vec2 q=panelUV-.5;
    float res=1.-smoothstep(.022,.095,fwidth(q.x)+fwidth(q.y));
    vec2 cell=fract(panelUV*11.)-.5;
    float dots=1.-smoothstep(.27,.49,length(cell));
    float rim=smoothstep(.345,.502,length(q));
    float led=(1.+res*(dots-.47)*.87)*(1.-.53*rim);
    vec3 tint=diffuseColor.rgb;
    outgoingLight=tint*(.014+.012*led)+vec3(.004,.007,.009);
    outgoingLight+=activeLens*tint*(1.57+night*.72)*led;
    outgoingLight+=vec3(.039,.047,.052)*res*(1.-smoothstep(.012,.11,length(q-vec2(-.18,.25))));
  }
  ${receiveNight}
  #include <opaque_fragment>`

const glazing=`
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
  vec3 R=reflect(-V,N);
  vec3 env=reflectedCity(localPos,R,N);
  outgoingLight=env*.93+outgoingLight*.24+vec3(.022,.052,.064)*(1.-night);
  float edge=min(min(panelUV.x,1.-panelUV.x),min(panelUV.y,1.-panelUV.y));
  float band=R.y+.26*R.x-.17*R.z;
  float glint=smoothstep(.07,.115,band)*(1.-smoothstep(.117,.25,band));
  outgoingLight+=vec3(.19,.29,.36)*glint*(1.-night);
  diffuseColor.a=.158+.56*fres+.13*(1.-smoothstep(.003,.019,edge));
  #include <opaque_fragment>`

export function surfaces(clock,lights,phone=false){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const sky=new Skyline(),sun={value:new T.Vector3(-.6,.7,-.4)}
  const {tex,detail}=makeAtlas()
  const uniforms={seasonTime:clock,night:lights,sunRay:sun,details:{value:detail},cityAtlas:{value:tex},noiseMap:{value:surfaceNoise()},roofMap:{value:sky.texture},groundShade:{value:sky.shade}}
  m.userData.streetSun=shadowUniforms()
  m.userData.nightField=nightField(phone)
  Object.assign(uniforms,m.userData.streetSun,m.userData.nightField.uniforms)
  m.userData.cabin={seasonTime:clock,night:lights,sunRay:sun,roofMap:uniforms.roofMap,details:uniforms.details,field:m.userData.nightField,phone}
  m.userData.sun=sun;m.userData.skyline=sky;m.userData.noise=uniforms.noiseMap
  m.defaultAttributeValues={braking:[0,0,0],stride:[0,0,0,0],gait:[0,0,0,0],rolling:[0,0,0,0],driving:[0,0,1,0]}
  m.shadowSide=T.DoubleSide
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='attribute float kind; attribute vec3 braking; attribute vec4 stride; attribute vec4 gait; attribute vec4 rolling; attribute vec4 driving; '+vary+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
    s.fragmentShader=vary+atlas+functions+shadowReceiver+nightShading+s.fragmentShader
      .replace('#include <lights_fragment_end>',chunk=>s.instancing?chunk:chunk+'\n reflectedLight.directDiffuse*=streetVisibility(localPos);')
      .replace('#include <opaque_fragment>',paint)
  }
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.onBeforeCompile=s=>{
    s.uniforms.cityAtlas=uniforms.cityAtlas
    s.vertexShader='attribute float kind; varying vec3 shadowUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshadowUV=vec3(uv,kind);')
    s.fragmentShader='varying vec3 shadowUV;'+atlas+'\n'+s.fragmentShader.replace('#include <alphatest_fragment>','if(shadowUV.z< -9.5&&swatch(32.+floor(-shadowUV.z-9.5),shadowUV.xy).a<.47)discard;')
  }
  const shelter=new T.MeshPhongMaterial({color:0x8fcbd0,transparent:true,opacity:.25,side:T.DoubleSide,
    depthWrite:false,specular:0xdaeeff,shininess:66})
  shelter.forceSinglePass=true
  m.userData.shelter=shelter
  const glass=new T.MeshPhongMaterial({color:0x97c5d1,emissive:0x14252c,transparent:true,
    opacity:.13,depthWrite:false,specular:0xd8f7ff,shininess:70})
  glass.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=vary+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=(modelMatrix*vec4(position,1.)).xyz;role=0.;walker=0.;nearEye=0.;masonry=vec2(0.);panelUV=uv;')
    s.fragmentShader=vary+atlas+functions+s.fragmentShader.replace('#include <opaque_fragment>',glazing)
  }
  m.userData.storeGlass=glass
  m.userData.depth=depth
  return m
}
