// Pair two measured phone runs into one portable HTML file. All pixels
// are from the game. No renderer or network connection is needed to view it.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'

const [before='before',after='after']=process.argv.slice(2)
const read=async tag=>JSON.parse(await readFile('.test/'+tag+'.json','utf8'))
const picture=async path=>'data:image/'+path.split('.').at(-1)+';base64,'+(await readFile(path)).toString('base64')
const icon=await picture('docs/brand/cityloom.webp')
const old=await read(before),current=await read(after)
const median=times=>[...times].sort((a,b)=>a-b)[Math.floor(times.length/2)]
const views=[
  ['skyline','河湾全景','沿红拱桥看向扭转塔','看塔楼玻璃的明暗、岸边的水面倒影和远处的窗框。拉远后，店内陈设和枝梢减少，建筑的外轮廓保留。'],
  ['store','沿街商铺','低头看店门前的铺装','比较路缘石的拼缝、人行道的砖边和沥青颗粒。橱窗内的吊灯、柜台和盆栽仍按近景绘制。'],
  ['queue','夜间车队','沿车流望向夜色里的塔楼','从近处的车漆、刹车灯和路面反光，看到远处的玻璃幕墙。实墙后方和镜头外的街段可以跳过。']
]
const entries=[]
for(const [key,label,title,text] of views){
  const a=old[key],b=current[key]
  for(const record of [a,b]){
    assert.deepEqual(record.pixel,[390,844])
    assert.equal(record.gl,0)
    assert.equal(record.timings.length,5)
  }
  const raster=tag=>picture('.test/'+tag+'-'+key+'.png')
  const metrics=r=>[r.triangles,r.calls,r.geometryBytes/1e6,median(r.timings)]
  entries.push({key,label,title,text,images:[await raster(before),await raster(after)],a:metrics(a),b:metrics(b)})
}
const page=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>城屿 Cityloom · 云津市画质对比</title>
<style>
*{box-sizing:border-box}
:root{font:16px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#163934;--teal:#076658;--dim:#506f69;--line:#cedfd7}
body{margin:0;background:linear-gradient(132deg,#fffaf0,#eff5ef 55%,#d4ebe5);min-height:100svh;display:grid;align-items:center}
main{width:min(100% - 68px,964px);margin:30px auto;display:grid;grid-template-columns:minmax(390px,1fr) auto;column-gap:clamp(32px,6vw,94px);align-items:center}
header{align-self:end}
.brand{display:flex;gap:14px;align-items:center;color:var(--teal);font-weight:730;letter-spacing:.8px}
.brand img{width:53px;height:53px;border-radius:14px}
.brand span{margin-left:auto;font-weight:600;font-size:13px;letter-spacing:0}
h1{font-size:clamp(28px,3.2vw,40px);letter-spacing:-.6px;margin:22px 0 16px;line-height:1.28}
button{font:inherit;border:0;background:none;cursor:pointer;font-size:14px;font-weight:600;color:var(--dim);padding:9px 0;border-radius:11px}
button:focus-visible,figure:focus-visible{outline:3px solid #da8e34;outline-offset:3px}
nav{display:flex;gap:4px;background:#dfeae3;padding:4px;border-radius:15px}
nav button{flex:1}button[aria-pressed=true]{background:var(--teal);color:white}
aside{grid-column:2;grid-row:1/3;width:clamp(274px,calc(46.21svh - 56px),390px)}
figure{margin:0;width:100%;aspect-ratio:390/844;position:relative;border-radius:21px;overflow:hidden;cursor:ew-resize;touch-action:pan-y;user-select:none;box-shadow:0 16px 42px #0b463e27}
figure img{display:block;width:100%;height:100%;position:absolute;inset:0;pointer-events:none}
#old{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#line{position:absolute;top:0;bottom:0;left:var(--split);width:2px;transform:translateX(-50%);background:#fff;box-shadow:0 0 4px #10232361}
#line:after{content:"‹  ›";position:absolute;top:54%;left:50%;transform:translate(-50%,-50%);font:700 22px/39px sans-serif;text-align:center;width:39px;height:39px;background:#fffef9;color:var(--teal);border-radius:50%;box-shadow:0 2px 9px #0019193d}
figure[data-end=true] #line{display:none}
.choice{display:flex;justify-content:space-between;align-items:center;gap:5px;margin-top:10px}
.choice button{padding:5px 9px;font-size:13px;border-radius:8px}
.choice button:hover{background:#cfe6dc;color:#174e46}
section{align-self:start}
h2{margin:22px 0 6px;font-size:21px}
p{color:var(--dim);margin:0;font-size:15px}
table{width:100%;border-collapse:collapse;font-size:15px;font-variant-numeric:tabular-nums;margin:18px 0 14px;white-space:nowrap}
td,th{border-bottom:1px solid var(--line);text-align:right;padding:10px 0}
th{font-size:13px;color:var(--dim);font-weight:500}
td:first-child,th:first-child{text-align:left}
td:last-child{color:var(--teal);font-weight:700}
details{font-size:13px;color:var(--dim);line-height:1.76}
summary{cursor:pointer;font-weight:650}details p{font-size:13px;margin-top:5px}
@media(max-width:790px){
  main{display:flex;flex-direction:column;width:min(100% - 32px,480px);margin:16px auto 32px}
  header,section{width:100%}.brand img{width:38px;height:38px;border-radius:10px}.brand{font-size:14px;gap:8px}.brand span{font-size:12px}
  h1{font-size:25px;margin:12px 0}nav button{padding:7px 2px;font-size:13px}
  aside{width:min(100%,max(230px,28svh));margin-top:15px}
  h2{margin:14px 0 4px}table{font-size:13px}th{font-size:12px}.choice button{padding:5px 3px;font-size:12px}p{font-size:14px}
}
</style>
<main>
<header>
<div class="brand"><img src="${icon}" alt="">城屿 Cityloom<span>v0.10 → v0.11</span></div>
<h1>云津市画质对比</h1>
<nav aria-label="选择机位"></nav>
</header>
<aside>
<figure tabindex="0" role="slider" aria-label="左右拖动比较，左侧为旧版，右侧为新版" aria-valuemin="0" aria-valuemax="100">
  <img id="new" alt="新版"><img id="old" alt="旧版"><div id="line"></div>
</figure>
<div class="choice"><button data-part="100">旧版</button><button data-part="50">拖动对比</button><button data-part="0">新版</button></div>
</aside>
<section aria-live="polite">
<h2></h2><p id="caption"></p>
<table><thead><tr><th>同机位实测</th><th>旧版</th><th>新版</th><th>降幅</th></tr></thead><tbody></tbody></table>
<details><summary>怎么测的 · 390 × 844 触屏视口</summary>
<p>两次均使用 Playwright 后台 Chromium 和软件 WebGL，依次打开相同机位、光照和时间。主画面绘制调用与三角形数量单独统计，未计入额外的水面倒影与动态投影。</p>
<p>几何数组按场景内去重的顶点和索引缓冲区计算，单位为 MB，不含贴图和其他内存。预热后连续绘制 5 帧，每帧同步读取一个像素，取耗时中位数。耗时包含当帧实际执行的额外绘制，仅供本机对比，手机帧率需在实机上测量。</p>
</details>
</section></main>
<script>
const data=${JSON.stringify(entries)}
const find=s=>document.querySelector(s),fig=find('figure')
const names=['三角形','绘制调用','几何数组 MB','单帧耗时 ms']
let pos=50
function split(v){
  pos=Math.max(0,Math.min(100,Math.round(v)))
  fig.style.setProperty('--split',pos+'%')
  fig.setAttribute('aria-valuenow',pos)
  fig.setAttribute('aria-valuetext','旧版占 '+pos+'%')
  fig.dataset.end=pos===0||pos===100
}
function show(i){
  const t=data[i]
  document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  find('#old').src=t.images[0];find('#new').src=t.images[1]
  find('h2').textContent=t.title;find('#caption').textContent=t.text
  find('tbody').replaceChildren()
  names.forEach((n,k)=>{
    const tr=find('tbody').insertRow()
    const value=x=>x.toLocaleString('zh-CN',{maximumFractionDigits:k<2?0:1})
    for(const v of [n,value(t.a[k]),value(t.b[k]),((1-t.b[k]/t.a[k])*100).toFixed(1)+'%'])tr.insertCell().textContent=v
  })
  split(50)
}
data.forEach(({label},i)=>{
  const b=document.createElement('button')
  b.textContent=label;b.onclick=()=>show(i);find('nav').append(b)
})
document.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>split(+b.dataset.part))
function move(e){
  const rect=fig.getBoundingClientRect()
  split(100*(e.clientX-rect.left)/rect.width)
}
fig.onpointerdown=e=>{fig.setPointerCapture(e.pointerId);move(e)}
fig.onpointermove=e=>{if(fig.hasPointerCapture(e.pointerId))move(e)}
fig.onkeydown=e=>{
  const values={ArrowLeft:pos-5,ArrowRight:pos+5,Home:0,End:100}
  if(e.key in values){e.preventDefault();split(values[e.key])}
}
show(0)
</script></html>`
await writeFile('.test/画质对比.html',page)
console.log('.test/画质对比.html')
