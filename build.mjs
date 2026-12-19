import {thumbnailCSS} from './thumbnails.mjs'
import {build} from 'vite'
import {readFile,writeFile,copyFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
const dir=dirname(fileURLToPath(import.meta.url))
const read=path=>readFile(resolve(dir,path),'utf8')
const license=resolve(dirname(fileURLToPath(import.meta.resolve('three'))),'../LICENSE')
const notice='<!--\nThree.js\n'+await readFile(license,'utf8')+'-->\n</html>'

async function offline(template,entry){
  const {output}=(await build({
    configFile:false,root:dir,logLevel:'warn',
    build:{write:false,minify:true,lib:{entry:resolve(dir,'src',entry),name:'Cityloom',formats:['iife']}}
  }))[0]
  if(output.length!==1||!output[0].code)throw new Error('离线包不能依赖外部资源')
  return template
    .replace('<script type="module" src="'+entry+'"></script>',()=>'<script>\n'+output[0].code.replace(/<\/script/gi,'<\\/script')+'\n</script>')
    .replace('</html>',notice)
}
const template=(await read('src/index.html')).replace('<link rel="stylesheet" href="style.css">','<style>'+await read('src/style.css')+thumbnailCSS()+'</style>')
const version=JSON.parse(await read('package.json')).version
const release=markup=>markup.replace('</head>','<meta name="version" content="'+version+'">\n</head>')
const html=await offline(release(template),'main.js')
const night=html.replace('<body>','<body data-city="night">').replace('滨海造城</title>','城市夜景</title>')
const city=html.replace('<body>','<body data-city="yunjin">').replace('城屿 Cityloom · 滨海造城','城屿 Cityloom · 云津市').replace('正在铺设海岸线…','正在载入云津市…')
const study=await offline(release(await read('src/study.html')),'study.js')
for(const [name,content] of [['index.html',html],['city.html',night],['云津市.html',city],['街景观察.html',study]]){
  await writeFile(resolve(dir,name),content)
  console.log('城屿 · '+name+'  '+Math.ceil(Buffer.byteLength(content)/1024)+' KiB')
}
await copyFile(license,resolve(dir,'THREE-LICENSE.txt'))
