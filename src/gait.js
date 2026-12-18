import {clamp,TAU} from './plan.js'

// Local distances in the pedestrian's model frame. During stance, the
// planted ankle moves backwards exactly as far as the pelvis moves forward.
export const cycleLength=.367,stance=.55,thigh=.103,shin=.103
export function legPose(phase,weight,hipY,length=cycleLength){
  const f=phase-Math.floor(phase),u=Math.max(0,(f-stance)/(1-stance))
  const z=length*(stance*.5-f+u*u*(3-2*u))*weight
  const y=.024+weight*.053*Math.sin(Math.PI*u)**2
  const down=hipY-y,reach=Math.hypot(down,z)
  const a=Math.atan2(z,down)
  const knee=Math.acos(clamp(reach/(thigh+shin),0,1))
  return {upper:a+knee,lower:a-knee}
}

export function gaitAt(person,t,i){
  const weight=person.motion
  // Shorter strides for slower walkers. Use the same length to compute
  // the phase and the planted ankle, including when walking in a queue.
  const length=cycleLength*(1-.087*clamp((.72-(person.speed??.72))/.29,0,1))
  const phase=(person.walk/(length*person.scale)+i*.317)%1
  const phi=phase*TAU
  const rise=.0194*(1-weight)-.0115*weight*Math.cos(2*phi-.32)
  const left=legPose(phase,weight,.21+rise,length)
  const right=legPose(phase+.5,weight,.21+rise,length)
  const glance=.085*Math.sin(t*1.23+i*3.29)+
    (1-weight)*(.38*Math.sin(t*1.97+i)+person.side*.37)
  return {left,right,phase,weight,rise,glance}
}

// One skinned mesh per road. The CPU solves both leg chains once per person,
// never per vertex. Hybrid roles are shared with the low-detail geometry.
export const articulate=`
    if(gait.x>=.999){
      float phase=(gait.x-1.)*6.2831853,weight=gait.y;
      float swing=cos(phase-.15)*weight;
      float side=position.x<0.?-1.:1.;
      bool thigh=kind==-3.||kind==-4.;
      bool shin=kind==159.||kind==160.;
      bool shoe=kind==161.||kind==162.;
      bool arm=kind==-5.||kind==-6.;
      bool forearm=kind==163.||kind==164.;
      float sway=.008*weight*sin(phase)+.004*(1.-weight)*sin(seasonTime*1.4+actorId);
      if(thigh||shin||shoe){
        bool left=kind==-3.||kind==159.||kind==161.;
        vec2 leg=left?stride.xy:stride.zw;
        vec2 hip=vec2(.21+gait.z,0.);
        vec2 upper=vec2(-cos(leg.x),sin(leg.x));
        vec2 lower=vec2(-cos(leg.y),sin(leg.y));
        vec2 knee=hip+.103*upper;
        vec2 ankle=knee+.103*lower;
        vec2 axis=thigh?upper:lower;
        if(shoe){
          float f=fract(gait.x+(left?0.:.5));
          float lift=max(0.,(f-.55)/.45);
          float tilt=.25*weight*sin(lift*6.2831853)*sin(lift*3.141593);
          transformed.yz=ankle+mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*(position.yz-vec2(.024,0.));
        }else{
          float len=(thigh?.21:.107)-position.y;
          transformed.yz=(thigh?hip:knee)+len*axis+vec2(axis.y,-axis.x)*position.z;
        }
        transformed.x+=sway*smoothstep(.024,.21,position.y);
      }else{
        if(arm||forearm){
          float a=.41*side*swing-.105;
          float b=a+.19+.155*weight+.1*side*swing;
          vec2 dir=vec2(-cos(a),sin(a));
          vec2 origin=vec2(.333,0.);
          if(forearm){origin+=.073*dir;dir=vec2(-cos(b),sin(b));}
          transformed.yz=origin+((arm?.333:.260)-position.y)*dir+vec2(dir.y,-dir.x)*position.z;
        }
        float yaw=-.124*swing;
        if(position.y>.358)yaw+=gait.w;
        transformed.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*transformed.xz;
        transformed.z+=.011*weight*max(0.,position.y-.21)/.18;
        transformed.y+=gait.z+.0017*(1.-weight)*sin(seasonTime*2.7+actorId);
        transformed.x+=sway;
      }
    }`

