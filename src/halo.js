// A glow quad is larger than its source. Depth testing its corners alone
// leaves a detached crescent on the side of a vehicle hiding the bulb.
// Attenuate the entire quad from a segment test at that bulb's position.
const sat=x=>Math.max(0,Math.min(1,x))
function coverage(x,y,z,dx,dy,dz,w,h,l,len){
  const a=1/(Math.abs(dx)<1e-7?1e-7:dx),b=1/(Math.abs(dy)<1e-7?1e-7:dy),c=1/(Math.abs(dz)<1e-7?1e-7:dz)
  const u=w*Math.abs(a),v=h*Math.abs(b),s=l*Math.abs(c)
  const start=Math.max(0,-x*a-u,-y*b-v,-z*c-s)
  const end=Math.min(1,-x*a+u,-y*b+v,-z*c+s)
  if(end<=start)return 0
  // A grazing segment parallel to a panel can be long even when it only
  // touches the silhouette. Include penetration as well as chord length.
  const t=(start+end)*.5
  const depth=Math.min(w-Math.abs(x+dx*t),h-Math.abs(y+dy*t),l-Math.abs(z+dz*t))
  return sat(Math.min((end-start)*len*14,depth*61))
}
export function bulbVisibility(actors,count,own,eye,x,y,z,indices=null,base=0,receiver=0){
  const dx=eye.x-x,dy=eye.y-y,dz=eye.z-z,horizontal=dx*dx+dz*dz
  const length=Math.sqrt(horizontal+dy*dy),scale=1/Math.max(.00001,horizontal)
  let max=0
  for(let k=0;k<count;k++){
    const o=actors[indices?indices[base+k]:k]
    if(o===own||o.opacity<=max||receiver&&o.id===receiver)continue
    const ax=x-o.x,ay=y-o.y,az=z-o.z
    const u=sat(-(dx*ax+dz*az)*scale)
    const rx=ax+u*dx,rz=az+u*dz
    if(rx*rx+rz*rz>(o.radius+.026)**2)continue
    let dim=0
    if(o.human){
      const h=(ay+u*dy)/o.scale
      if(h<-.025||h>.424)continue
      const blend=sat((.218-h)*4.75)
      const l=rx+blend*(o.x-o.lx),r=rx+blend*(o.x-o.rx)
      const f=rz+blend*(o.z-o.lz),b=rz+blend*(o.z-o.rz)
      const dist=Math.sqrt(Math.min(l*l+f*f,r*r+b*b))/o.scale
      dim=sat(((h>.329?.056:.084)-.036*blend-dist)*25)*sat((.424-h)*25)
    }else{
      const c=ax*o.tz-az*o.tx,d=ax*o.tx+az*o.tz
      const e=dx*o.tz-dz*o.tx,f=dx*o.tx+dz*o.tz
      const h=ay-d*(o.rise-o.nod),v=dy-f*(o.rise-o.nod)
      if(o.bus)dim=coverage(c,h-.52*o.height,d,e,v,f,o.width,.46*o.height,o.half,length)
      else{
        const a=o.half/.542
        dim=coverage(c,h-.135*a,d,e,v,f,o.width,.099*a,o.half,length)
        if(dim<1){
          const roof=(o.height-.22*a)*.5
          dim=Math.max(dim,.83*coverage(c,h-o.height+roof,d+.073*a,e,v,f,.196*a,roof,(o.wagon?.306:.258)*a,length))
        }
      }
    }
    max=Math.max(max,dim*o.opacity)
    if(max>=.999)return 0
  }
  return 1-max
}
