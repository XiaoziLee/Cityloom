import metropolis from '../maps/city.json' with {type:'json'}
import district from '../maps/云津市.json' with {type:'json'}
import {parsePlan} from './plan.js'
import {harbor} from './district.js'

// Old progress and its camera pose stay paired. Never use another map's
// localStorage slot as a fallback, even if browser storage is unavailable.
export const maps={
  city:{plan:'cityloom.plan.city.v1',view:'cityloom.view.city.v1',load:()=>parsePlan(metropolis)},
  classic:{plan:'cityloom.plan.v1',view:'cityloom.view.v1',load:harbor},
  district:{plan:'cityloom.plan.yunjin.v1',view:'cityloom.view.yunjin.v1',load:()=>parsePlan(district)}
}
export function activeMap(requested,entry){
  if(Object.hasOwn(maps,requested))return requested
  return entry==='yunjin'?'district':'city'
}

export function landmarkView(db,portrait){
  // Test landmarks instead of the editable save name. An unrelated import
  // should always fall back to framing its own bounds.
  const bridge=db.object(1)
  if(bridge?.kind==='main'&&bridge.x===13&&bridge.z===-27&&bridge.v===41&&
     db.object(19)?.bridge==='cable'&&db.object(69)?.kind==='wheel'&&db.object(70)?.z===-32){
    return portrait
      ?{target:[5,5.5,11],yaw:.55,pitch:.56,radius:104}
      :{target:[5,5.5,11],yaw:.55,pitch:.56,radius:96}
  }
  if(db.list.length===district.objects.length&&bridge?.u===92&&bridge?.x===district.objects[0].x){
    return portrait
      ?{target:[4,6,1],yaw:.32,pitch:.57,radius:141}
      :{target:[-3,6,-2],yaw:-.51,pitch:.455,radius:125}
  }
  return null
}
