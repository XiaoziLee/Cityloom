// Direct light, running lights, brake and blinker all use the same housing.
// The face UV goes from grille to fender independently of the side.
export const lenses=`
  vec3 exteriorLamp(vec2 uv,vec3 light,bool front,float style,float blink,float brake){
    vec2 p=uv-.5;
    float aa=clamp(fwidth(p.y)*.58,.012,.16);
    float edge=max(abs(p.x)*2.,abs(p.y)*2.);
    vec3 base=light*.04+vec3(.008,.011,.015);
    float gap=1.-smoothstep(.86-aa,.912+aa,edge);
    float bar=1.-smoothstep(.042,.076+aa,abs(uv.y-.248));
    float amber=step(.748,uv.x)*step(.18,uv.y)*step(uv.y,.764);
    float stripe=.81+.19*smoothstep(.16,.26,abs(fract(uv.x*19.)-.5));
    vec3 lens;
    if(front){
      float reflector=length(vec2((uv.x-.317)*2.34,uv.y-.567));
      float bulb=1.-smoothstep(.104,.16+aa,reflector);
      float ring=1.-smoothstep(.014,.048+aa,abs(reflector-.19));
      float led=bar+step(1.,style)*step(.4,uv.x)*step(uv.x,.727)*
        (1.-smoothstep(.082,.128+aa,abs(uv.y-.57)))*stripe;
      lens=light*(.24+.34*ring)+vec3(.69,.81,.93)*(.42*ring+bulb+led*.74)*(1.05+night*1.48);
    }else{
      float pipe=bar;
      if(style<.5){
        float r=length(vec2((mod(uv.x,.336)-.181)*2.55,uv.y-.5));
        pipe=step(uv.x,.685)*(1.-smoothstep(.043,.068+aa,abs(r-.207)));
      }else if(style<1.5){
        pipe=max(bar,1.-smoothstep(.045,.082+aa,abs(uv.y-.613)));
        pipe*=.78+.22*stripe;
      }else{
        float band=abs(uv.y-.437-.13*cos(uv.x*4.5));
        pipe=max(1.-smoothstep(.088,.116+aa,band),step(.64,uv.x)*step(uv.x,.702)*step(.29,uv.y)*step(uv.y,.73));
      }
      float reverse=(1.-step(.63,uv.x))*step(.766,uv.y);
      lens=vec3(.125,.006,.003)*(.5+light.r*.7)+vec3(1.,.028,.009)*(.084*stripe+pipe*(.32+.29*night+1.7*brake));
      lens=mix(lens,light*.43+vec3(.032,.045,.052),reverse);
    }
    lens=mix(lens,vec3(.1,.033,.004)+vec3(3.5,1.06,.022)*blink*stripe,amber);
    return mix(base,lens,gap)+light*.09*step(edge,.946)*step(.865,edge);
  }
`

export const rim=`
    vec2 uv=2.*panelUV-1.;
    float r=length(uv);
    float phase=atan(uv.y,uv.x)+wheel;
    bool bus=slot==31.;
    float arms=bus?10.:masonry.x<.5?5.:masonry.x<1.5?7.:6.;
    float beam=cos(phase*arms);
    if(!bus&&masonry.x>1.5)beam=1.-abs(beam-.58)*2.1;
    float fade=smoothstep(.06,.34,fwidth(uv.x)+fwidth(uv.y));
    float spoke=mix(smoothstep(.16,.42,beam),.46,fade);
    float web=smoothstep(.27,.36,r)*(1.-smoothstep(.78,.87,r));
    float holes=length(vec2(r-.634,.58*sin(phase*5.)));
    float opening=bus?1.-smoothstep(.113,.174,holes):web*(1.-spoke);
    float bolt=length(vec2(r-.208,.204*sin(phase*2.5)));
    vec3 metal=outgoingLight*.74+vec3(.167,.184,.199)*(1.-night*.81);
    if(!bus&&masonry.x>1.5)metal*=.61;
    outgoingLight=mix(metal*(.84+.16*uv.y),vec3(.026,.033,.041)*(1.-night*.68),opening);
    outgoingLight+=vec3(.085)*(1.-night)*spoke*web;
    outgoingLight*=.49+.51*smoothstep(.115,.17,r);
    outgoingLight*=1.-.78*(1.-smoothstep(.024,.053,bolt))*(1.-fade);
    outgoingLight+=vec3(.22)*(1.-night)*(1.-smoothstep(.0,.07,abs(r-.904)));
`
