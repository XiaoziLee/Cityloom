// Close to the camera the opaque surfaces receive local, linear-space
// lighting. Far away the cheap road decals cross-fade at the same radius.
export const localRange=`
  uniform vec4 lightReach;
  float localWeight(vec2 p){
    float r=lightReach.z;
    return lightReach.w*(1.-smoothstep(.67*r,.94*r,length(p-cameraPosition.xz)));
  }
`
export const nightShading=localRange+`
  uniform highp usampler2D lightTiles;
  uniform highp sampler2D lightRows;
  vec4 lightData(int id,int col){return texelFetch(lightRows,ivec2(col,id),0);}

  uniform int actorBase;
  // Slab intersection in a car's own coordinates, clipped to the segment.
  // Keep wheel-level light, the bonnet and the smaller roof separate.
  float boxHit(vec3 ro,vec3 inv,vec3 bounds,float len){
    vec3 middle=-ro*inv;
    vec3 pad=abs(inv)*bounds;
    vec3 a=middle-pad,b=middle+pad;
    float enter=max(max(a.x,a.y),max(a.z,.0));
    float leave=min(min(b.x,b.y),min(b.z,1.-.012/len));
    float penumbra=.042+.088*(1.-clamp(leave,0.,1.));
    return smoothstep(.002,penumbra,(leave-enter)*len);
  }
  // Closest point on a finite light ray to a slanted ankle-to-hip
  // segment. Project each leg independently even at maximum stride.
  float legDist(vec3 d,vec3 ray,vec2 foot,float scale){
    vec2 a=d.xz-foot*(1.-d.y*(4.84/scale));
    vec2 b=ray.xz+foot*(ray.y*(4.84/scale));
    float u=clamp(-dot(a,b)/max(.000001,dot(b,b)),0.,1.);
    float y=(d.y+u*ray.y)/scale;
    return max(abs(y-.109)-.112,length(a+u*b)/scale-.021-.019*clamp(y*4.84,0.,1.));
  }
  float shadowOf(vec3 light,vec3 p,vec4 center,vec4 shape,vec4 info){
    vec3 ray=p-light,d=light-center.xyz;
    float u=clamp(-dot(d.xz,ray.xz)/max(.000001,dot(ray.xz,ray.xz)),0.,1.);
    vec3 q=d+u*ray;
    if(dot(q.xz,q.xz)>info.w*info.w)return 0.;
    float len=max(.002,length(ray));
    if(center.w<0.){
      float scale=-center.w,y=q.y/scale;
      float radius=mix(.064,.032,smoothstep(.299,.341,y));
      float torso=max(abs(y-.298)-.108,length(q.xz)/scale-radius);
      float legs=min(legDist(d,ray,shape.xy-center.xz,scale),legDist(d,ray,shape.zw-center.xz,scale));
      float blur=.009+.023*(1.-u);
      return (1.-smoothstep(-blur,blur,min(torso,legs)))*smoothstep(.008,.071,(1.-u)*len);
    }
    vec2 axis=shape.xy,side=vec2(axis.y,-axis.x);
    vec3 ro=vec3(dot(d.xz,side),d.y,dot(d.xz,axis));
    vec3 rd=vec3(dot(ray.xz,side),ray.y,dot(ray.xz,axis));
    ro.y-=ro.z*info.y;rd.y-=rd.z*info.y;
    vec3 inv=1./(rd+mix(vec3(-.00001),vec3(.00001),step(vec3(0.),rd)));
    float h=center.w;
    if(info.z>1.5)return boxHit(ro-vec3(0.,h*.523,0.),inv,vec3(shape.z,h*.46,shape.w),len);
    float s=shape.w/.542;
    float base=boxHit(ro-vec3(0.,.135*s,0.),inv,vec3(shape.z,.098*s,shape.w),len);
    if(base>.999||max(d.y,p.y-center.y)<.219*s)return base;
    float roof=.5*(h-.221*s);
    vec3 top=vec3(0.,h-roof,-.073*s);
    return max(base,boxHit(ro-top,inv,vec3(.194*s,roof,(info.z>.5?.304:.251)*s),len));
  }

  // Check the two physical lamp origins against one shared set of records.
  // WebGL 2 has no findMSB. Integer masks here have 22 bits, exactly
  // representable in highp float, so the exponent gives the top bit.
  vec2 visibility(vec3 light,vec3 arm,vec3 p,int id,uint bits,vec2 activePair){
    vec2 dim=vec2(0.);
    float u=clamp(dot(light.xz-p.xz,light.xz-p.xz),.00001,64.);
    for(int j=0;j<22;j++){
      if(bits==0u)break;
      int bit=(floatBitsToInt(float(bits))>>23)-127;
      bits^=1u<<uint(bit);
      int index=int(lightData(id,3+bit/4)[bit%4]);
      int row=actorBase+index/3,col=3*(index%3);
      vec4 center=lightData(row,col);
      vec2 a=center.xz-p.xz,b=light.xz-p.xz;
      vec2 diff=a-b*clamp(dot(a,b)/u,0.,1.);
      float bound=(center.w<0.?.205:center.w>.53?1.12:.62)+length(arm.xz);
      if(dot(diff,diff)>bound*bound)continue;
      vec4 shape=lightData(row,col+1),info=lightData(row,col+2);
      if(activePair.x>.001&&dim.x<.995)dim.x=max(dim.x,info.x*shadowOf(light+arm,p,center,shape,info));
      if(activePair.y>.001&&dim.y<.995)dim.y=max(dim.y,info.x*shadowOf(light-arm,p,center,shape,info));
      if((activePair.x<=.001||dim.x>.995)&&(activePair.y<=.001||dim.y>.995))break;
    }
    return 1.-.976*dim;
  }

  vec3 nightAt(vec3 p,vec3 N,vec3 V,vec3 albedo,float slot){
    bool asphalt=slot==15.||slot==16.||slot==17.||slot==19.;
    bool paint=slot==22.;
    bool path=slot==13.||slot==24.||slot==26.;
    bool ground=(asphalt||paint||path)&&N.y>.77;
    bool pane=(slot>=136.&&slot<=143.)||slot==18.;
    bool metal=pane||slot==23.||slot==252.||slot==30.||slot==31.;
    float grit=.5;
    vec3 lightSum=vec3(.0);
    // Diffuse bounce from the pavement, before the direct beam is masked.
    // This keeps the unlit side of a moving person readable in backlight.
    if(walker>.5)lightSum=albedo*vec3(.078,.075,.073);
    if(ground){
      vec3 tex=textureLod(noiseMap,p.xz*1.33,clamp(log2(length(fwidth(p.xz))*224.),0.,6.)).rgb;
      grit=clamp(.5+1.37*(tex.r-.5)+.85*(tex.b-.5),0.,1.);
      albedo*=.84+.28*grit;
    }
    vec3 surface=mix(albedo,vec3(.2),pane?.11:.0);
    ivec2 cell=ivec2(floor(p.xz-lightReach.xy+lightReach.z));
    if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(2.*lightReach.z))))return vec3(0.);
    ivec2 base=ivec2(cell.x*2,cell.y);
    uvec4 ids=texelFetch(lightTiles,base,0);
    vec2 view=V.xz*inversesqrt(max(.00001,dot(V.xz,V.xz)));
    for(int k=0;k<8;k++){
      if(k==4)ids=texelFetch(lightTiles,base+ivec2(1,0),0);
      int id=int(ids[k%4]&1023u);
      if(id<=0)break;
      vec4 src=lightData(id,0),beam=lightData(id,1),detail=lightData(id,2);
      int kind=int(src.w);
      vec3 light=src.xyz;
      vec2 forward=beam.xy,side=vec2(forward.y,-forward.x);
      vec3 v=p-light;
      float z=dot(v.xz,forward),x=dot(v.xz,side);
      float w=beam.z;
      float power=0.,wrap=.095,gloss=1.;
      vec3 tint;
      uint blockers=ids[k%4]>>10u;
      if(kind==1){
        // A downward lantern with a soft edge and a small backward spill.
        float d2=dot(v.xz,v.xz);
        if(d2>22.57||v.y>.17)continue;
        power=1.02*(1.-smoothstep(1.62,22.56,d2))*smoothstep(-.17,.89,-v.y)/(.73+.21*d2+.073*v.y*v.y);
        tint=vec3(1.,.675,.344);
        gloss=1.24;
      }else if(kind==2){
        // The closest point on an illuminated display window.
        if(z<-.2||z>=2.45)continue;
        light.xz+=clamp(x,-w,w)*side;
        v=p-light;
        float d2=dot(v,v);
        power=(1.-smoothstep(.14,6.,d2))*.41/(.57+1.13*d2);
        power*=smoothstep(-.18,.185,z);
        tint=beam.w==4.||beam.w==7.?vec3(.65,.85,1.):vec3(1.,.541,.229);
        wrap=.34;
      }else if(kind==3){
        if(z<-.12||z>3.35)continue;
        float d2=dot(v.xz,v.xz);
        power=.076*(1.-smoothstep(.38,11.21,d2))*smoothstep(-.12,.3,z);
        tint=beam.w<.5?vec3(.02,1.,.54):beam.w<1.5?vec3(1.,.49,.013):vec3(1.,.035,.012);
        gloss=2.6;
      }else{
        bool front=kind==4;
        float reach=front?3.72:1.27;
        if(z<.001||z>=reach)continue;
        float height=v.y-detail.y*z;
        float width=front?.083+.234*z:.127+.313*z;
        if(abs(x)>w+width*1.65)continue;
        float kick=.026*smoothstep(-.116,.25,x);
        if(walker>.5&&front){
          float bounce=detail.z*(1.-smoothstep(.3,2.52,z))*(1.-smoothstep(.12,width+.35,abs(x)));
          lightSum+=bounce*(.14*albedo+vec3(.006))*(1.-.45*N.y);
        }
        float cut=front?1.-.84*smoothstep(.027+.007*z+kick,.157+.01*z+kick,height)-.16*smoothstep(.16,.37,height):1.-smoothstep(.047,.268,height);
        cut*=smoothstep(-.31-z*.21,-.03-z*.095,height);
        float fall=1.-smoothstep(.08,reach,z);
        float bright=front?1.93:.244+.88*beam.w;
        power=cut*fall*detail.z*bright*smoothstep(.0,.121,z)/(.73+z*.78);
        if(power<.001)continue;
        tint=front?mix(vec3(1.,.69,.39),vec3(.635,.825,1.),beam.w):vec3(1.,.025,.007);
        vec2 beams=(x+vec2(-w,w))/width;
        vec2 pair=1.-smoothstep(vec2(.095),vec2(1.46),abs(beams));
        vec3 arm=vec3(side.x,0.,side.y)*w;
        if(blockers!=0u){
          pair*=visibility(light,arm,p,id,blockers,pair);
          blockers=0u;
        }
        vec2 pulse=step(vec2(.5),vec2(-detail.x,detail.x));
        vec3 amber=vec3(1.,.261,.008);
        tint=tint*(pair.x+pair.y)+dot(pair,pulse)*(amber-tint)*(front?.32:.75);
        power*=mix(.9,.59,smoothstep(.12,.62,z));
        wrap=front?.39:.45;
        // Pale paint has a softer return than lane markings. Suppress the
        // near hot spot on the boot of a car waiting one bumper ahead.
        if(!ground)power*=mix(.54,.97,smoothstep(.24,.92,z));
        gloss=front?1.56:1.78;
        light+=arm*clamp(x/w,-1.,1.);
      }
      if(power<.0006)continue;
      if(blockers!=0u)power*=visibility(light,vec3(0.),p,id,blockers,vec2(1.,0.)).x;
      vec3 L=normalize(light-p);
      float cosine=dot(N,L);
      float lambert=clamp((cosine+wrap)/(1.+wrap),0.,1.);
      float spec=0.;
      if(walker>.5){
        float edge=pow(1.-clamp(dot(N,V),0.,1.),2.7);
        lambert+=.105;
        spec=edge*.16*smoothstep(-.35,.59,cosine);
      }
      if(ground){
        // Broken, elongated highlights at grazing angles on aggregate.
        // Reversing the view moves the glint, not the pool of diffuse light.
        float angle=max(0.,-dot(view,normalize(L.xz+vec2(.00001))));
        float h=L.y-V.y;
        float broad=exp2((angle-1.)*(path?13.:32.));
        float narrow=exp2((angle-1.)*163.);
        float streak=(.026*broad+.093*narrow)*exp2(-h*h*3.7);
        spec=streak*(.25+1.43*grit)*gloss*(path?.48:paint?.62:1.)*(1.-smoothstep(.28,.88,V.y));
        if(paint)lambert*=.61;
      }else if(metal){
        vec3 H=normalize(L+V);
        float nh=max(0.,dot(N,H));
        spec=(.036*pow(nh,9.)+.39*pow(nh,84.))*smoothstep(-.03,.12,cosine);
        if(pane)spec*=1.53;
      }
      lightSum+=power*tint*(surface*lambert+spec);
    }
    return lightSum;
  }
`
export const receiveNight=`
  if(night>0.&&lightReach.w>0.&&localPos.y<3.36&&localPos.y>-.1){
    float weight=localWeight(localPos.xz)*(1.-smoothstep(2.21,3.36,localPos.y));
    bool emissive=(slot>=32.&&slot<136.&&slot!=86.)||(slot>=144.&&slot<152.)||
      (slot>=168.&&slot!=252.)||slot==2.||slot==3.||slot==4.||slot==5.||(slot>=7.&&slot<=12.);
    if(weight>.001&&!emissive){
      vec3 base=diffuseColor.rgb;
      if(slot==86.)base=outgoingLight*.98;
      if(slot==252.)base*=.72;
      if(slot==30.||slot==31.)base=outgoingLight*2.85;
      if(slot>=136.&&slot<144.)base*=.46;
      if(slot< -9.5)base=outgoingLight*2.2;
      vec3 addition=nightAt(localPos,N,V,base,slot);
      outgoingLight+=night*weight*addition;
    }
  }
`
