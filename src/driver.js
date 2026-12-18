// All coordinates are in the car's rest frame. Both hands stay on the
// same inclined circle as the rim. Solve once per visible driver, not
// once per vertex. +X is the driver's left and +Z is forward.
export const seatX=.095, headY=.305, headZ=.047, wheelY=.244, wheelZ=.153
export const busOffset=[.038,.164,.703]
export const tilt=.324, upright=Math.sqrt(1-tilt*tilt)
export const upper=.076, lower=.071
export function onWheel(x,y,z=0){
  return [seatX+x,wheelY+y*upright-z*tilt,wheelZ+y*tilt+z*upright]
}
export const shoulder=s=>[seatX+s*.043,.246,.026]
export function wrist(s,angle){
  const c=Math.cos(angle),k=Math.sin(angle)
  return onWheel(s*.043*c-.011*k,s*.043*k+.011*c,-.014)
}
// Intersect spheres about the shoulder and wrist. Project a down-and-out
// pole into the plane of that circle to select a stable elbow location.
export function elbow(s,angle,out){
  const c=Math.cos(angle),k=Math.sin(angle)
  const gripY=s*.043*k+.011*c
  const x=s*.043*(c-1)-.011*k
  const y=wheelY+gripY*upright+.014*tilt-.246
  const z=wheelZ+gripY*tilt-.014*upright-.026
  const d2=x*x+y*y+z*z
  const along=.5*(1+(upper*upper-lower*lower)/d2)
  const projection=(s*.48*x-y-.12*z)/d2
  const a=s*.48-projection*x,b=-1-projection*y,h=-.12-projection*z
  const r=Math.sqrt(Math.max(0,upper*upper-along*along*d2)/(a*a+b*b+h*h))
  out[0]=seatX+s*.043+along*x+r*a
  out[1]=.246+along*y+r*b
  out[2]=.026+along*z+r*h
  return out
}
export function steering(left,right){
  return Math.tanh((left+right)*1.275)*.91
}
