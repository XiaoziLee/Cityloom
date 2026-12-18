import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Geo,uploadInstances} from '../src/geo.js'
import {item,road} from '../src/plan.js'
import {createStreets} from '../src/roads.js'
import {model} from '../src/view.js'
import {roadSlices,detailLevel,staticView} from '../src/detail.js'
import {Skyline} from '../src/skyline.js'
import {mobileResolution} from '../src/mobile.js'
import {reflection} from '../src/world.js'
import {waterVisibility,WATER} from '../src/bay.js'

test('远中近三级只改变三角形索引，保留顶点、发光强度和角色编号',()=>{
  const a=new Geo()
  for(let i=0;i<5;i++){
    const start=a.i.length
    a.box(i,.125,0,.3,.5,.27,[1.33,.002,.45],.37,160+i+.32)
    if(i===0||i===3)a.detail(start,2)
    if(i===2)a.detail(start,1)
  }
  const g=a.geometry(true)
  const {normal,uv,color,position,kind}=g.attributes
  assert.deepEqual(g.userData.ends,[72,108,180])
  assert.equal(g.index.getX(0),24)
  assert.equal(g.index.getX(72),48)
  assert.equal(g.index.getX(108),0)
  assert(normal.normalized&&normal.array instanceof Int16Array)
  assert(uv.isFloat16BufferAttribute&&color.isFloat16BufferAttribute)
  assert(Math.abs(color.getX(2)-1.33)<.001)
  assert(Math.abs(normal.getX(1)-a.n[3])<.00004)
  assert.deepEqual(kind.array,Float32Array.from(a.f))
  assert.deepEqual(position.array,Float32Array.from(a.p))
  assert.throws(()=>{a.detail(0);a.geometry(true)},/overlapping/)
})

test('细节切换留出缓冲区，细微推拉不会来回闪动',()=>{
  assert.deepEqual([7,13,16,26,30,27,23,13,11].reduce((levels,size)=>{
    levels.push(detailLevel(size,levels.at(-1)))
    return levels
  },[]),[0,0,1,1,2,2,1,1,0])
})

function prepare(...objects){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(52,1,.03,550)
  const renderer={domElement:{height:844},shadowMap:{needsUpdate:false}}
  const view=staticView({scene,cam,quality:'auto'})
  for(const obj of objects){
    scene.add(obj)
    obj.updateMatrixWorld()
    obj.userData.bounds=new T.Box3().setFromObject(obj.children[0]).expandByScalar(.07)
  }
  view.sync(objects)
  return {
    scene,cam,renderer,
    begin(eye,target){
      cam.position.fromArray(eye);cam.lookAt(...target)
      cam.updateMatrixWorld();scene.updateMatrixWorld()
      scene.onBeforeRender(renderer,scene,cam)
    },
    end(){scene.onAfterRender(renderer,scene,cam)}
  }
}

test('弯路分段保留每一级全部三角形，选取和日照仍用完整街道',()=>{
  const [root]=createStreets([{...road('main',-64,-24,64,-24,4),id:1}],new T.MeshBasicMaterial(),true)
  const mesh=root.children[0],g=mesh.geometry,original=g.index.array
  const v=prepare(root),{slices,ends}=g.userData
  assert(slices.length>5)
  const list=(a,start,count)=>{
    const ret=[]
    for(let i=start;i<start+count;i+=3)ret.push(a[i]+','+a[i+1]+','+a[i+2])
    return ret
  }
  for(let l=0;l<3;l++){
    const packed=slices.flatMap(s=>list(g.index.array,s.start[l],s.sizes[l]))
    assert.deepEqual(packed.sort(),list(original,0,ends[l]).sort())
  }
  const index=g.index
  roadSlices(g)
  assert.equal(g.index,index)
  v.begin([0,5,-19],[0,0,-20])
  assert(root.visible)
  mesh.onBeforeRender()
  assert(g.drawRange.count>0&&g.drawRange.count<original.length*.66)
  mesh.onAfterRender()
  assert.deepEqual(g.drawRange,{start:0,count:original.length})
  v.end()
})

test('只遮挡整栋落在实墙后面的对象，保留高楼、施工动画和影子',()=>{
  const house=model(item('home',0,0,{w:6,d:6,floors:8,id:2}),new T.MeshBasicMaterial())
  const back=model(item('home',0,-9,{w:3,d:3,floors:2,id:3}),new T.MeshBasicMaterial())
  const tower=model(item('glass',0,-16,{w:4,d:4,floors:36,id:4}),new T.MeshBasicMaterial())
  const view=prepare(house,back,tower)
  const begin=()=>view.begin([0,1.2,7],[0,1.2,0])
  begin()
  assert(house.visible&&!back.visible&&tower.visible)
  view.end()
  assert(back.visible)
  house.scale.y=.35
  begin();assert(back.visible);view.end()
  house.scale.y=1;view.renderer.shadowMap.needsUpdate=true
  begin();assert(back.visible);view.end()
  view.renderer.shadowMap.needsUpdate=false
  const pane=house.children.find(c=>c.userData.storeGlass)
  view.begin([0,1.2,-5],[0,1.2,0])
  assert.equal(pane.visible,false)
  view.end();assert(pane.visible)
})

test('建筑的接地阴影随距离平滑衰减，旋转后重算，拆除后清空',()=>{
  const map=new Skyline(),{data,width,height}=map.shade.image
  const at=(x,z)=>data[(height/2+z*2)*width+width/2+x*2]
  const o=item('home',0,0,{w:8,d:3,floors:9,id:2})
  map.sync([o])
  assert(at(4,0)>at(5,0)&&at(5,0)>at(6,0)&&at(6,0)>0)
  assert.equal(at(8,0),0)
  const ver=map.shade.version
  map.sync([o,item('tree',-8,2,{id:3})]);assert.equal(map.shade.version,ver)
  map.sync([{...o,yaw:Math.PI/2}]);assert(at(0,4)>at(4,0))
  map.sync([]);assert(!data.some(Boolean))
  map.shade.dispose();map.texture.dispose()
})

test('画质预算按屏幕尺寸与触控设备分档，精细也允许持续慢帧后降档',()=>{
  for(const phone of [true,false]){
    const at=mode=>mobileResolution(3,390,844,mode,phone)
    const slow=at('speed'),auto=at('auto'),fine=at('fine')
    assert(fine.scale()>auto.scale()&&auto.scale()>slow.scale())
    for(let i=1;i<150;i++)fine.sample(i*56)
    assert.equal(fine.scale(),1.3)
    const wide=mobileResolution(3,1600,1000,'auto',false)
    assert(1600000*wide.scale()**2<=3840001)
    assert.equal(mobileResolution(1,1600,1000,'fine',phone).scale(),1)
  }
})

test('水面遮挡查询不等待 GPU，上一笔返回后才可再次查询',()=>{
  const sea={},trace=[]
  let available=false,seen=false
  const gl={ANY_SAMPLES_PASSED:1,QUERY_RESULT_AVAILABLE:2,QUERY_RESULT:3,
    createQuery:()=>({}),beginQuery:()=>trace.push('begin'),endQuery:()=>trace.push('end'),
    getQueryParameter(q,k){if(k===2)return available;assert(available);return seen}}
  const check=waterVisibility({getContext:()=>gl,domElement:new EventTarget()},sea)
  const submit=()=>{sea.onBeforeRender();sea.onAfterRender()}
  assert(check(true));submit()
  assert(check(true));submit()
  assert.equal(trace.length,2)
  available=true
  assert(!check(false));submit()
  seen=true
  assert(check(false))
  assert.deepEqual(trace,['begin','end','begin','end'])
})

test('转头、俯仰和侧倾后，水面相机仍镜像当前朝向和上方向',()=>{
  const camera=new T.PerspectiveCamera(49,390/844,.05,550)
  camera.position.set(5,3,14)
  camera.lookAt(-2,1.1,1)
  camera.rotateY(.645);camera.rotateX(-.12);camera.rotateZ(.19)
  camera.updateMatrixWorld()
  const scene=new T.Scene(),sky=new T.Object3D()
  const sea={visible:true,material:{uniforms:{projection:{value:new T.Matrix4()},reflecting:{},mirror:{}}}}
  const flip=new T.Vector3(1,-1,1)
  let target=null,draws=0
  const renderer={
    setRenderTarget(t){target=t},
    render(s,eye){
      assert.equal(s,scene);assert(!sea.visible)
      assert.equal(eye.position.y,2*WATER-camera.position.y)
      assert(eye.position.equals(sky.position))
      for(const axis of [1,2]){
        const expected=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,axis).multiply(flip)
        assert(new T.Vector3().setFromMatrixColumn(eye.matrixWorld,axis).distanceTo(expected)<1e-6)
      }
      assert.deepEqual([target.width,target.height],draws++===0?[256,384]:[576,384])
    }
  }
  const reflect=reflection(renderer,scene,camera,sea,sky,true)
  reflect(false)
  camera.aspect=844/390;camera.updateProjectionMatrix()
  reflect(true)
  assert.equal(draws,2)
  assert(sea.visible&&sky.position.equals(camera.position))
  assert.equal(target,null)
})

test('少量可见车辆只上传打包后的实例数据，不累积上帧的上传范围',()=>{
  const attr=new T.InstancedBufferAttribute(new Float32Array(512*16),16)
  uploadInstances(attr,128)
  uploadInstances(attr,7)
  assert.deepEqual(attr.updateRanges,[{start:0,count:7*16}])
})
