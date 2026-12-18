import {articulate} from './gait.js'

// Share the wheel pivots, leg and arm articulation and the optional
// accessories between the visible model and its sun silhouette.
export const deformActor=`
    bool tyre=kind==-7.||kind==-9.||kind==30.||kind==31.;
    if(rolling.w>.5&&!tyre){
      vec3 r=position-vec3(0.,.17,0.);
      transformed+=vec3(r.y*rolling.z,r.z*rolling.y-r.x*rolling.z,-r.y*rolling.y);
    }
    if(tyre&&position.z>.15){
      bool isBus=kind==-9.||kind==31.;
      vec2 hub=vec2(sign(position.x)*(isBus?.266:.207),isBus?.617:.345);
      float a=position.x>0.?driving.y:driving.w;
      transformed.xz=hub+mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xz-hub);
    }

    ${articulate}
    if(kind==152.&&variety!=1.&&variety!=4.)transformed=vec3(0.);
    if(kind==153.&&variety!=2.)transformed=vec3(0.);
    if(kind==165.&&variety!=3.)transformed=vec3(0.);
    if(kind==166.&&variety!=0.)transformed=vec3(0.);
    if(kind==167.&&variety!=1.)transformed=vec3(0.);
`
