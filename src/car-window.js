// The opaque vehicle pass and the near glass agree on the transition
// endpoint. At these sizes two skyline probes suffice. A wide ray march
// on a 10-pixel window costs more than the objects visible inside it.
export const cabinSky=`
  vec3 cabinSky(vec3 worldP,vec3 R){
    float sky=smoothstep(-.24,.6,R.y);
    vec3 env=mix(vec3(.061,.101,.15),vec3(.41,.67,.92),sky)*(1.-night*.835);
    for(int i=0;i<2;i++){
      float d=i==0?4.8:11.6;
      vec3 p=worldP+R*d;
      vec4 lot=textureLod(roofMap,p.xz/vec2(256.,224.)+.5,0.);
      if(p.y>.22&&lot.a*51.>p.y){
        vec2 q=fract(vec2(p.x+p.z,p.y)*1.39);
        float pane=smoothstep(.12,.27,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));
        env=vec3(.052,.086,.118)*(1.-night*.81)+pane*mix(vec3(.073,.103,.112),vec3(.15,.091,.036),night);
        break;
      }
    }
    return env+vec3(.89,.7,.42)*pow(max(0.,dot(R,sunRay)),126.)*(1.-night);
  }
  vec3 carWindow(float slot,vec2 edge,vec2 car,vec3 N,vec3 V,vec3 env){
    vec3 right=normalize(vec3(N.z,.0001,-N.x));
    vec2 uv=clamp(edge-vec2(dot(V,right),-V.y)*(slot>=140.?.106:.064),.003,.997);
    float tile=slot-120.;
    if(slot==141.&&car.x>0.)uv.x=1.-uv.x;
    // Empty, parked cars have no actor identity.
    if(car.y<.5&&(slot==140.||slot==141.))tile+=2.;
    vec2 cell=vec2(mod(tile,8.),floor(tile/8.));
    vec3 inside=texture2D(details,(cell+.021+.958*uv)/vec2(8.,4.)).rgb;
    if(slot==140.||slot==141.){
      float warm=smoothstep(.014,.152,inside.r-inside.b);
      inside*=1.-warm*(.25+.094*mod(car.y,4.));
    }
    float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float rim=min(min(edge.x,1.-edge.x),min(edge.y,1.-edge.y));
    float band=slot==140.||slot==137.?1.-smoothstep(.03,.45,uv.y):0.;
    vec3 glass=inside*(.57+night*.52)+env*(.147+fres*.29);
    glass+=vec3(.014,.029,.044)*(.31+band);
    return glass*(.21+.79*smoothstep(.014,.039,rim));
  }`
