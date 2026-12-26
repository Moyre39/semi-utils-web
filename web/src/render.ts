import {opticalLogoScale,isLogoId,type LogoChoice} from './logos'
import {brandName,settingsText,type Photo} from './photo'
import {buildLayouts,buildGeometry,paintBuild,isBuildLayout,fields,slots,type Slot,type Field} from './build1521'
export const templates={...buildLayouts,standard1:'经典双栏',standard2:'悬浮相框',normal1:'右下角参数',normal2:'目录与日期',center_logo:'居中品牌',blur:'背景模糊',nikon_blur:'尼康模糊'} as const
export type Template=keyof typeof templates
const initialCells:Record<Slot,{field:Field;value:string;color:string;bold:boolean}>={
  leftTop:{field:'LensModel',value:'',color:'#212121',bold:true},leftBottom:{field:'Model',value:'',color:'#757575',bold:false},
  rightTop:{field:'Param',value:'',color:'#212121',bold:true},rightBottom:{field:'Datetime',value:'Photo by NONE',color:'#757575',bold:false}
}
export const defaults={cells:initialCells,margin:3,shadow:false,keepRatio:false,logoLeft:true,equivalent:false,version:2,template:'watermark_right_logo' as Template,border:12,size:100,color:'#252924',brand:true,logo:'auto' as LogoChoice,brandText:'',caption:'',folder:'',position:'bottom',background:'#ffffff',quality:100}
export type Options=typeof defaults
export function validate(raw:Partial<Options>|null):Options{
  const r=raw||{},o=structuredClone(defaults)
  if(r.template && Object.hasOwn(templates,r.template)) o.template=r.template
  for(const [key,min,max] of [['border',3,30],['size',50,150],['quality',15,100],['margin',0,30]] as const){
    const v=r[key];if(typeof v==='number'&&Number.isFinite(v))o[key]=Math.max(min,Math.min(max,v))
  }
  for(const key of ['caption','folder','brandText'] as const) if(typeof r[key]==='string') o[key]=r[key].slice(0,120)
  for(const key of ['color','background'] as const) if(/^#[0-9a-f]{6}$/i.test(r[key]||''))o[key]=r[key]!
  o.position=r.position==='top'?'top':'bottom'
  o.logo=isLogoId(r.logo)?r.logo:'auto'
  o.brand=r.brand!==false
  for(const k of ['shadow','keepRatio','logoLeft','equivalent'] as const)if(typeof r[k]==='boolean')o[k]=r[k]
  for(const key of Object.keys(slots) as Slot[]){
    const src=r.cells?.[key],cell=o.cells[key]
    if(!src)continue
    if(Object.hasOwn(fields,src.field))cell.field=src.field
    if(typeof src.value==='string')cell.value=src.value.slice(0,120)
    if(/^#[0-9a-f]{6}$/i.test(src.color))cell.color=src.color
    if(typeof src.bold==='boolean')cell.bold=src.bold
  }
  if(r.version===1 && o.template.includes('watermark') && o.template!=='custom_watermark' && o.caption){
    Object.assign(o.cells.leftTop,{field:'Custom',value:o.caption})
  }
  return o
}
export function layout(w:number,h:number,o:Options){
  if(isBuildLayout(o.template))return buildGeometry(w,h,o)
  const blur=o.template.endsWith('blur'),footer=['standard1','standard2','center_logo'].includes(o.template)
  const frame=o.template==='standard2'?Math.round(Math.min(w,h)*0.035):0
  const band=footer?Math.max(1,Math.floor(h*o.border/100)):0
  const W=blur?Math.round(w*1.35):w+frame*2,H=blur?Math.round(h*1.35):h+band+frame*2
  const x=blur?(W-w)/2:frame,y=blur?(H-h)*0.22:frame+(o.position==='top'?band:0)
  return {W,H,x,y,band,frame,blur,footer}
}
export function draw(canvas:HTMLCanvasElement,img:CanvasImageSource,p:Photo,o:Options,limit=Infinity,jpeg=false,logo?:HTMLImageElement,originalFonts=false){
  const w=p.width,h=p.height,{W,H,x,y,band,blur,footer}=layout(w,h,o)
  const scale=Math.min(1,limit/Math.max(W,H))
  canvas.width=Math.max(1,Math.round(W*scale));canvas.height=Math.max(1,Math.round(H*scale))
  const c=canvas.getContext('2d');if(!c)throw Error('无法创建画布')
  c.scale(canvas.width/W,canvas.height/H)
  if(isBuildLayout(o.template)){paintBuild(c,img,p,o,logo,originalFonts);return}
  if(jpeg||footer){c.fillStyle=o.background;c.fillRect(0,0,W,H)}
  if(blur){
    // Downsampling the backdrop also softens it on engines without canvas filters.
    const b=document.createElement('canvas');b.width=32;b.height=Math.max(2,Math.round(32*H/W))
    c.save();b.getContext('2d')!.drawImage(img,0,0,b.width,b.height);c.filter='blur('+Math.max(1,Math.round(h*.025*scale))+'px)'
    c.drawImage(b,-W*.1,-H*.1,W*1.2,H*1.2);c.restore()
    c.fillStyle='rgba(0,0,0,.28)';c.fillRect(0,0,W,H)
  }
  c.save()
  if(blur||o.template==='standard2'){
    const radius=Math.min(w,h)*.02
    c.beginPath();c.roundRect(x,y,w,h,radius);c.shadowColor='#0006';c.shadowBlur=h*.018*scale;c.fillStyle=o.background;c.fill();c.shadowBlur=0;c.clip()
  }
  c.drawImage(img,x,y,w,h);c.restore()
  const m=p.metadata, title=o.caption||m.model||'—', brand=brandName(o.brandText||m.make)
  const params=settingsText(m),date=m.dateTimeOriginal.slice(0,16)||'—'
  const family=originalFonts?'SemiPuHui, system-ui, sans-serif':'system-ui, sans-serif'
  const line=(s:string,X:number,Y:number,size:number,max:number,align:CanvasTextAlign='left',bold=false,color=o.color)=>{
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=(bold?'700 ':'300 ')+Math.max(1,size)+'px '+family
    c.fillText(s,X,Y,Math.max(1,max))
  }
  if(footer){
    const start=o.position==='top'?0:y+h
    const pad=W*.025,fs=Math.min(band*.29,w*.033)*o.size/100
    function paintLogo(image:HTMLImageElement,centerX:number,centerY:number,width:number,height:number){
      const ratio=Math.min(width/image.naturalWidth,height/image.naturalHeight)*opticalLogoScale(o.logo,o.brandText||m.make)
      const lw=image.naturalWidth*ratio,lh=image.naturalHeight*ratio
      c!.drawImage(image,centerX-lw/2,centerY-lh/2,lw,lh)
    }
    if(o.template==='center_logo'){
      if(o.brand && logo){
        paintLogo(logo,W/2,start+band*(o.caption ? .36 : .5),W*.8,band*(o.caption ? .62 : .88))
        if(o.caption)line(o.caption,W/2,start+band*.83,fs*.72,W*.85,'center')
      }else line(o.caption||(o.brand?brand:''),W/2,start+band*.5,fs*1.4,W*.8,'center',true)
      return
    }
    line(title,pad,start+band*.34,fs,w*.37,'left',true)
    line(m.lensModel||'—',pad,start+band*.7,fs*.83,w*.37)
    if(o.brand && (brand||logo)){
      if(logo)paintLogo(logo,W*.483,start+band*.5,W*.148,band*.82)
      else line(brand,W*.55,start+band*.52,fs,W*.14,'right',true)
      c.fillStyle='#c2c6c2';c.fillRect(W*.57,start+band*.23,Math.max(1,W*.0015),band*.53)}
    line(params,W*.60,start+band*.34,fs*.89,W*.375,'left',true)
    line(date,W*.60,start+band*.7,fs*.8,W*.375)
  }else{
    const color=o.color===defaults.color?(o.template==='normal2'?'#e88d34':'#ffffff'):o.color
    const fs=Math.min(h*.036,w*.055)*o.size/100
    c.shadowColor='#0009';c.shadowBlur=fs*.12*scale
    if(blur){
      line(title,W/2,y+h+(H-y-h)*.31,fs*1.15,w*.9,'center',true,color)
      line(params,W/2,y+h+(H-y-h)*.64,fs,w*.92,'center',false,color)
      if(o.template==='nikon_blur' && /Z/i.test(title)){
        const before=title.slice(0,title.search(/Z/i));c.font='700 '+fs*1.15+'px '+family
        const span=c.measureText(title).width,part=c.measureText(before).width
        if(span<w*.9)line('Z',(W-span)/2+part,y+h+(H-y-h)*.31,fs*1.15,w,'left',true,'#f04242')
      }
    }else line(o.caption||(o.template==='normal2'?(o.folder||p.folder||'—')+'    '+date:params),w*.95,o.position==='top'?h*.06:h*.94,fs,w*.9,'right',true,color)
  }
}

