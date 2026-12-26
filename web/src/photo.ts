import {parse} from 'exifr'

export interface PhotoMetadata {
  make: string; lensMake?: string; model: string; lensModel: string; dateTimeOriginal: string
  focalLength?: number; focalLength35mm?: number; aperture?: number; shutterSpeed?: number
  iso?: number; orientation?: number; exposureCompensation?: number
}
export interface Photo {
  id: string; file: File; folder: string; width: number; height: number; format: string
  metadata: PhotoMetadata; thumbnail: string; status: string; error?: string
}
export function normalize(t: Record<string, unknown> = {}): PhotoMetadata {
  function num(key: string) {
    const v=t[key]
    if(typeof v==='number' && Number.isFinite(v)) return v
    if(typeof v==='string' && v.trim() && Number.isFinite(Number(v))) return Number(v)
  }
  const str=(key:string)=>typeof t[key]==='string'?String(t[key]).trim().slice(0,160):''
  return { make:str('Make'),lensMake:str('LensMake'),model:str('Model'),lensModel:str('LensModel'),dateTimeOriginal:str('DateTimeOriginal').replace(/^(\d{4}):(\d{2}):(\d{2})/,'$1-$2-$3').slice(0,19),
    focalLength:num('FocalLength'),focalLength35mm:num('FocalLengthIn35mmFormat'),aperture:num('FNumber'),shutterSpeed:num('ExposureTime'),iso:num('ISO'),orientation:num('Orientation'),exposureCompensation:num('ExposureCompensation') }
}
const digits=(v:number)=>String(Number(v.toFixed(2)))
export const focalText=(value?:number)=>value && value>0?digits(value)+'mm':'—'
export function exposureText(m:PhotoMetadata){
  const s=m.shutterSpeed
  const exposure=s && s>0?(s<0.5?'1/'+Math.round(1/s):digits(s))+'s':'—'
  return [m.aperture?'f/'+digits(m.aperture):'—',exposure,m.iso?'ISO '+Math.round(m.iso):'—'].join('   ')
}
export function settingsText(m:PhotoMetadata,equivalent=true){
  const focal=equivalent && (m.focalLength35mm??0)>0?m.focalLength35mm:m.focalLength
  return focalText(focal)+'   '+exposureText(m)
}
export function brandName(make:string){
  const brands:Record<string,string>={'canon':'Canon','canon inc.':'Canon','nikon corporation':'Nikon','nikon':'Nikon','sony':'Sony','sony corporation':'Sony','apple':'Apple','fujifilm':'Fujifilm','dji':'DJI'}
  return brands[make.trim().toLowerCase()] || make.trim()
}
export function signature(b:Uint8Array){
  const at=(offset:number,n:number)=>String.fromCharCode(...b.slice(offset,offset+n))
  if(b[0]===255 && b[1]===216 && b[2]===255) return 'JPEG'
  if(at(0,8)==='\x89PNG\r\n\x1a\n') return 'PNG'
  if(at(0,4)==='RIFF' && at(8,4)==='WEBP') return 'WebP'
  throw Error('请选择 JPEG、PNG 或 WebP 照片')
}
export async function decode(file:File){
  const url=URL.createObjectURL(file)
  const img=new Image()
  try{img.src=url; await img.decode()
    if(img.naturalWidth*img.naturalHeight>60_000_000) throw Error('照片超过 6000 万像素')
    return img
  }finally{URL.revokeObjectURL(url)}
}
export async function inspect(file:File):Promise<Omit<Photo,'id'|'status'|'file'|'folder'>>{
  if(file.size>120*1024*1024) throw Error('文件超过 120 MiB')
  const format=signature(new Uint8Array(await file.slice(0,16).arrayBuffer()))
  const img=await decode(file)
  const width=img.naturalWidth,height=img.naturalHeight
  const c=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(width,height))
  c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale))
  c.getContext('2d')!.drawImage(img,0,0,c.width,c.height)
  const blob=await encode(c,'image/png',1)
  c.width=c.height=1
  let tags
  try{tags=await parse(file,{gps:false,reviveValues:false,translateValues:false})}catch{/* Metadata is optional for decodable files. */}
  return {format,width,height,thumbnail:URL.createObjectURL(blob),metadata:normalize(tags)}
}
export function encode(c:HTMLCanvasElement,mime:string,quality:number):Promise<Blob>{
  return new Promise((resolve,reject)=>c.toBlob(b=>b && b.type===mime?resolve(b):reject(Error('浏览器不支持该编码或画布尺寸')),mime,quality))
}
export function outputName(name:string,extension:string,used:Set<string>){
  const stem=(name.replace(/\.[^.]+$/,'').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')||'photo')+'_watermarked'
  let n=1,result=stem+'.'+extension
  while(used.has(result.toLowerCase())) result=stem+'_'+(++n)+'.'+extension
  used.add(result.toLowerCase());return result
}
