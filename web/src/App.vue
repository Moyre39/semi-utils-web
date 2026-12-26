<script setup lang="ts">
import {fields,slots,hasFooterLogo,isBuildLayout,buildLayouts} from './build1521'
import {computed,nextTick,ref,reactive,watch} from 'vue'
import {decode,inspect,normalize,encode,outputName,exposureText,focalText,type Photo} from './photo'
import {loadWatermarkFonts} from './fonts'
import {selectLogo,logoLabels,loadLogo} from './logos'
import {droppedFiles} from './directory'
import {validate,draw,layout,templates,type Options} from './render'
const photos=ref<Photo[]>([]),selected=ref(''),notice=ref(''),busy=ref(false),importing=ref(false)
const current=computed(()=>photos.value.find(p=>p.id===selected.value))
const canvas=ref<HTMLCanvasElement>(),files=ref<HTMLInputElement>(),folderInput=ref<HTMLInputElement>()
let initial=validate(null)
try{initial=validate(JSON.parse(localStorage.getItem('semi.next.settings.v1')||'null'))}catch{/* Use defaults in private browsing. */}
const opt=reactive({...initial}),format=ref('image/jpeg'),zoom=ref(false),drag=ref(false)
const webp=document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp')
const dims=computed(()=>current.value?.width?layout(current.value.width,current.value.height,opt):undefined)
const originalFonts=ref(false),loadingFonts=ref(false),fontError=ref('')
async function applyFonts(){
  if(loadingFonts.value || originalFonts.value)return
  loadingFonts.value=true
  fontError.value=''
  try{await loadWatermarkFonts();originalFonts.value=true}
  catch{fontError.value='下载失败，当前使用系统字体。请联网后重试。'}
  finally{loadingFonts.value=false}
}
let cancelled=false,revision=0
async function add(list:FileList|File[], folders=new Map<File,string>()){
  if(importing.value||busy.value)return
  notice.value=''
  importing.value=true
  try{for(const file of Array.from(list)){
    const p:Photo={id:crypto.randomUUID(),file,folder:folders.get(file)||file.webkitRelativePath.split('/').at(-2)||'',format:'',width:0,height:0,metadata:normalize(),thumbnail:'',status:'读取中'}
    photos.value.push(p)
    try{Object.assign(p,await inspect(file),{status:'就绪'});if(!selected.value)selected.value=p.id}
    catch(e){p.error=(e as Error).message;p.status='导入失败'}
    photos.value.splice(photos.value.findIndex(x=>x.id===p.id),1,{...p})
  }}finally{importing.value=false}
}
async function dropped(e:DragEvent){
  drag.value=false
  if(!e.dataTransfer||busy.value||importing.value)return
  try{const result=await droppedFiles(e.dataTransfer);await add(result.files,result.folders)}
  catch{notice.value='无法读取拖入的目录，请使用选目录按钮'}
}
function picked(e:Event){const el=e.target as HTMLInputElement;if(el.files)void add(Array.from(el.files));el.value=''}
function remove(id?:string){
  for(const p of photos.value.filter(p=>!id||p.id===id))if(p.thumbnail)URL.revokeObjectURL(p.thumbnail)
  photos.value=id?photos.value.filter(p=>p.id!==id):[]
  if(!photos.value.some(p=>p.id===selected.value))selected.value=photos.value.find(p=>p.width)?.id||''
}
async function footerAssets(p:Photo,options:Options){
  if(!options.brand || !hasFooterLogo(options.template))return
  return loadLogo(selectLogo(options.logo,options.brandText||p.metadata.make))
}
function save(){try{localStorage.setItem('semi.next.settings.v1',JSON.stringify(opt));notice.value='设置已保存在本机'}catch{notice.value='浏览器未允许保存设置'}}
watch([current,opt,format,originalFonts],(_,__,clean)=>{
  const seq=++revision
  const timer=setTimeout(async()=>{
    const p=current.value
    if(!p?.thumbnail)return
    try{const img=new Image();img.src=p.thumbnail;await img.decode();const logo=await footerAssets(p,opt);await nextTick()
      if(seq!==revision || !canvas.value)return
      const target=canvas.value
      draw(target,img,p,opt,1440,format.value==='image/jpeg',logo,originalFonts.value)
      if(format.value!=='image/png'){
        const blob=await encode(target,format.value,opt.quality/100)
        const url=URL.createObjectURL(blob)
        try{
          const compressed=new Image();compressed.src=url;await compressed.decode()
          if(seq!==revision)return
          const ctx=target.getContext('2d')!
          // The encoded preview is already in bitmap pixels. Replace the whole frame,
          // including transparent pixels, without the template's scale or shadows.
          target.width=compressed.naturalWidth
          ctx.drawImage(compressed,0,0)
        }finally{URL.revokeObjectURL(url)}
      }
    }catch(e){if(seq===revision)notice.value=(e as Error).message}
  },110)
  clean(()=>clearTimeout(timer))
},{deep:true,flush:'post',immediate:true})
function download(blob:Blob,name:string){
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function renderFile(p:Photo,options:Options,mime:string,useFonts:boolean){
  const d=layout(p.width,p.height,options)
  if(d.W*d.H>64_000_000||Math.max(d.W,d.H)>16384)throw Error('输出超过画布限制，请减少留白或换用原尺寸模板')
  const img=await decode(p.file),c=document.createElement('canvas')
  try{draw(c,img,p,options,Infinity,mime==='image/jpeg',await footerAssets(p,options),useFonts);return await encode(c,mime,options.quality/100)}finally{c.width=c.height=1}
}
async function exportPhotos(batch:boolean){
  if(busy.value||importing.value)return
  const queue=batch?photos.value.slice():current.value?[current.value]:[]
  if(!queue.length)return
  busy.value=true;cancelled=false
  const used=new Set<string>(),options=validate(opt),useFonts=originalFonts.value,mime=format.value,ext=mime==='image/jpeg'?'jpg':mime.split('/')[1]
  let ok=0,failed=0,part=1,bytes=0
  const chunks:ArrayBuffer[]=[]
  try{
    const zip=batch?await import('fflate'):null
    const archive=()=>zip?new zip.Zip((err,data)=>{if(err)throw err;chunks.push(new Uint8Array(data).buffer)}):null
    let writer=archive()
    function flush(){
      if(!bytes||!writer)return
      writer.end()
      download(new Blob(chunks,{type:'application/zip'}),'watermarks-'+part+'.zip')
      part++
      chunks.length=0
      bytes=0
    }
    for(const p of queue){
      if(cancelled)break
      notice.value='正在处理 '+p.file.name+' · '+(ok+failed+1)+' / '+queue.length
      if(!p.width){failed++;continue}
      try{
        const blob=await renderFile(p,options,mime,useFonts)
        if(cancelled)break
        const name=outputName(p.file.name,ext,used)
        if(zip && writer){
          if(bytes && bytes+blob.size>128*1024*1024){flush();writer=archive()!}
          const entry=new zip.ZipPassThrough(name);writer.add(entry);entry.push(new Uint8Array(await blob.arrayBuffer()),true);bytes+=blob.size
        }else download(blob,name)
        ok++;p.status='已导出';p.error=undefined
      }catch(e){failed++;p.error=(e as Error).message;p.status='导出失败'}
    }
    flush();notice.value=(cancelled?'已取消，':'')+'已导出 '+ok+' 张，失败 '+failed+' 张'
  }catch(e){notice.value=(e as Error).message}finally{busy.value=false}
}
</script>
<template>
<header><div class="mark" aria-hidden="true">◧</div><h1>Semi-Utils <span>照片水印</span></h1><div class="privacy">● 本机处理</div></header>
<main @dragover.prevent="drag=true" @dragleave.self="drag=false" @drop.prevent="dropped">
<aside class="library"><h2>照片列表 <small>{{ photos.length }}</small></h2>
<div class="buttons"><button :disabled="busy||importing" @click="files?.click()">添加照片</button><button v-if="folderInput && 'webkitdirectory' in folderInput" :disabled="busy||importing" @click="folderInput.click()">选目录</button></div>
<input ref="files" type="file" multiple accept="image/jpeg,image/png,image/webp" hidden @change="picked"><input ref="folderInput" type="file" webkitdirectory multiple hidden @change="picked">
<p v-if="!photos.length" class="muted">尚未添加照片</p>
<ul><li v-for="p in photos" :key="p.id" :class="{selected:p.id===selected}">
<button class="item" :disabled="!p.width" @click="selected=p.id"><img v-if="p.thumbnail" :src="p.thumbnail" alt=""><span><b>{{ p.file.name }}</b><small>{{ p.format }} {{ p.width || '—' }} × {{ p.height || '—' }} · {{ (p.file.size/1048576).toFixed(1) }} MB</small><small>{{ p.error||p.status }}</small></span></button>
<button class="remove" :aria-label="'移除 '+p.file.name" :disabled="busy||importing" @click="remove(p.id)">×</button></li></ul>
<button v-if="photos.length" :disabled="busy||importing" @click="remove()">清空列表</button></aside>
<section class="stage"><div class="stagebar"><h2>预览</h2><button v-if="current" @click="zoom=!zoom">{{zoom?'适合窗口':'查看预览原寸'}}</button></div>
<div class="board" :class="{drag,zoom}">
<div v-if="!current" class="drop"><span class="frame" aria-hidden="true">＋</span><h3>将照片拖到这里</h3><p>JPEG、PNG 或 WebP · 可一次添加多张</p><button class="primary" :disabled="busy||importing" @click="files?.click()">选择照片</button></div>
<canvas v-else ref="canvas" :aria-label="current.file.name+' 水印预览'"></canvas></div>
<div class="caption">{{current?.file.name || '照片和拍摄信息仅在此设备处理'}} <span v-if="dims">输出 {{dims.W}} × {{dims.H}} px · 预览已适配窗口</span></div>
</section>
<aside class="controls"><h2>水印设置</h2>
<label>模板<select v-model="opt.template"><optgroup label="1.1"><option v-for="(name,key) in buildLayouts" :key="key" :value="key">{{name}}</option></optgroup><optgroup label="1.0"><template v-for="(name,key) in templates" :key="key"><option v-if="!isBuildLayout(key)" :value="key">{{name}}</option></template></optgroup></select></label>
<button class="wide" :disabled="originalFonts||loadingFonts||busy" @click="applyFonts">{{originalFonts?'已应用原版字体':loadingFonts?'正在下载字体…':'下载并应用字体'}}</button>
<p v-if="fontError" role="alert">{{fontError}}</p>
<label v-if="!isBuildLayout(opt.template)||opt.template==='simple'">自定义文字<input v-model="opt.caption" maxlength="120" placeholder="使用照片信息"></label>
<label v-if="opt.template==='normal2'">文件夹名称<input v-model="opt.folder" maxlength="120" placeholder="使用目录名或手动输入"></label>
<label v-if="hasFooterLogo(opt.template)">{{isBuildLayout(opt.template)?'底栏缩放':'底栏高度'}} <output>{{isBuildLayout(opt.template)?Math.round(opt.border/12*100):opt.border}}%</output><input v-model.number="opt.border" type="range" min="3" max="30"></label>
<label v-if="!isBuildLayout(opt.template)||hasFooterLogo(opt.template)||opt.template==='simple'">字号 <output>{{opt.size}}%</output><input v-model.number="opt.size" type="range" min="50" max="150"></label>
<template v-if="isBuildLayout(opt.template)">
<label v-if="opt.template.includes('watermark')||opt.template.includes('white_')">边框宽度 <output>{{opt.template==='background_blur_with_white_border'?Number((opt.margin/2.56).toFixed(2)):opt.margin}}%</output><input type="range" min="0" max="30" v-model.number="opt.margin"></label>
<template v-if="opt.template!=='square'"><label><input type="checkbox" v-model="opt.shadow"> 照片阴影</label><label><input type="checkbox" v-model="opt.keepRatio"> 填充至原图比例</label></template>
<label v-if="hasFooterLogo(opt.template)||opt.template==='simple'"><input type="checkbox" v-model="opt.equivalent"> 优先使用 35 mm 等效焦距</label>
<details v-if="opt.template.includes('watermark')"><summary>四个文字位置</summary><p class="muted">这四个位置的内容在 1.1 双栏模板间共用。</p>
<label v-if="opt.template==='custom_watermark'"><input type="checkbox" v-model="opt.logoLeft"> Logo 放在左侧</label>
<fieldset v-for="(label,key) in slots" :key="key"><legend>{{label}}</legend><label>内容<select v-model="opt.cells[key].field"><option v-for="(name,id) in fields" :key="id" :value="id">{{name}}</option></select></label><label v-if="opt.cells[key].field==='Custom'">文字<input v-model="opt.cells[key].value" maxlength="120"></label><template v-if="opt.template==='custom_watermark'"><label>颜色<input v-model="opt.cells[key].color" type="color"></label><label><input v-model="opt.cells[key].bold" type="checkbox"> 粗体</label></template></fieldset></details>
</template><details><summary>更多水印设置</summary><label v-if="!isBuildLayout(opt.template)&&!opt.template.endsWith('blur')">位置<select v-model="opt.position"><option value="bottom">底部</option><option value="top">顶部</option></select></label>
<label v-if="!isBuildLayout(opt.template)||opt.template.startsWith('watermark_')">文字颜色<input type="color" v-model="opt.color"></label><label v-if="!opt.template.startsWith('dark_watermark')">底色<input type="color" v-model="opt.background"></label>
<template v-if="hasFooterLogo(opt.template)"><label><input type="checkbox" v-model="opt.brand"> 显示品牌 Logo</label><label v-if="opt.brand">Logo 图案<select v-model="opt.logo"><option value="auto">按相机厂商自动选择</option><option v-for="(label,id) in logoLabels" :key="id" :value="id">{{label}}</option></select></label><label>厂商名称<input v-model="opt.brandText" maxlength="120" placeholder="从 EXIF 读取"></label></template>
<div class="buttons"><button @click="save">保存预设</button><button @click="Object.assign(opt,validate(null))">重置</button></div></details>
<details v-if="current"><summary>拍摄信息</summary><p>{{current.metadata.model||current.metadata.make||'—'}}<br>{{current.metadata.lensModel||'—'}}<br>实际焦距 {{focalText(current.metadata.focalLength)}}<br>35 mm 等效焦距 {{focalText(current.metadata.focalLength35mm)}}<br>{{exposureText(current.metadata)}}<br>{{current.metadata.dateTimeOriginal||'—'}}</p></details>
<h2 class="exportTitle">导出</h2><label>文件格式<select v-model="format"><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option v-if="webp" value="image/webp">WebP</option></select></label>
<label v-if="format!=='image/png'">编码质量 <output>{{opt.quality}}%</output><input v-model.number="opt.quality" type="range" min="15" max="100"></label>
<p class="muted">按输出尺寸重新编码，移除原始 EXIF 和 GPS。色彩配置可能变化。</p>
<button class="primary wide" :disabled="!current||busy||importing" @click="exportPhotos(false)">导出当前照片</button>
<button class="wide" :disabled="!current||busy||importing" @click="exportPhotos(true)">批量下载 ZIP</button>
<button v-if="busy" @click="cancelled=true">取消剩余任务</button><p role="status">{{ importing?'正在读取照片…':notice }}</p></aside>
</main><footer>基于 leslievan 的 Semi-Utils <span>·</span> <a href="./licenses.html" target="_blank" rel="noopener">许可与署名</a></footer>
</template>
