import {brandName,settingsText,type Photo} from './photo'
import {opticalLogoScale} from './logos'
import type {Options} from './render'

export const buildLayouts = {
  watermark_right_logo:'经典 · 右侧 Logo',watermark_left_logo:'经典 · 左侧 Logo',
  dark_watermark_right_logo:'黑红 · 右侧 Logo',dark_watermark_left_logo:'黑红 · 左侧 Logo',
  custom_watermark:'自定义双栏',simple:'Shot on 简洁',square:'1:1 方框',
  background_blur:'柔焦背景',background_blur_with_white_border:'柔焦背景与白框',pure_white_margin:'纯色边框'
} as const
export const fields={LensModel:'镜头型号',Model:'相机型号',Make:'厂商',Param:'拍摄参数',Datetime:'拍摄时间',Date:'日期',Filename:'文件名',Date_Filename:'日期与文件名',Datetime_Filename:'时间与文件名',LensMake_LensModel:'镜头厂商与型号',CameraModel_LensModel:'相机与镜头',CameraMake_CameraModel:'厂商与相机',TotalPixel:'总像素',Custom:'自定义文字',None:'留空'} as const
export const slots={leftTop:'左上',leftBottom:'左下',rightTop:'右上',rightBottom:'右下'} as const
export type Slot=keyof typeof slots
export type Field=keyof typeof fields
export function isBuildLayout(id:string):id is keyof typeof buildLayouts{return Object.hasOwn(buildLayouts,id)}
export function hasFooterLogo(id:string){return id.includes('watermark')||id.startsWith('standard')||id==='center_logo'}
export function buildGeometry(w:number,h:number,o:Options){
  const t=o.template,mark=t.includes('watermark'),square=t==='square'
  const shadow=o.shadow&&!square?Math.floor(Math.max(w,h)/512):0
  const iw=w+4*shadow,ih=h+4*shadow,short=Math.min(iw,ih)
  const blur=t==='background_blur'||t==='background_blur_with_white_border'
  const margin=mark||t==='pure_white_margin'?Math.floor(short*o.margin/100):t==='background_blur_with_white_border'?Math.floor(short*o.margin/256):0
  const band=mark?Math.max(1,Math.round(iw*(w>=h ? .08 : .13)*o.border/12)):t==='simple'?Math.max(1,Math.round(ih*(w>=h ? .16 : .1))):0
  const frameW=iw+2*margin,frameH=ih+margin*(mark?1:2)+band
  const innerW=square?Math.max(w,h):Math.floor(frameW*(blur?1.18:1))
  const innerH=square?innerW:Math.floor(frameH*(blur?1.18:1))
  const W=o.keepRatio&&!square?Math.max(innerW,Math.round(innerH*w/h)):innerW
  const H=o.keepRatio&&!square?Math.max(innerH,Math.round(innerW*h/w)):innerH
  const ox=Math.floor((W-innerW)/2),oy=Math.floor((H-innerH)/2)
  const x=ox+Math.floor((innerW-frameW)/2)+margin+shadow
  const y=oy+Math.floor((innerH-frameH)/2)+margin+shadow
  return {W,H,x,y,ox,oy,innerW,innerH,margin,band,blur,shadow,frame:margin,footer:!!band}
}
// Sample the separable Gaussian with clamped edges, as Pillow does at the frame boundary.
function soften(canvas:HTMLCanvasElement,sigma:number){
  const ctx=canvas.getContext('2d')!
  const {width:w,height:h}=canvas
  const pixels=ctx.getImageData(0,0,w,h)
  const radius=Math.ceil(3*sigma)
  const weights=Array.from({length:radius*2+1},(_,i)=>Math.exp(-.5*((i-radius)/sigma)**2))
  const sum=weights.reduce((total,v)=>total+v,0)
  const tmp=new Uint8ClampedArray(pixels.data.length)
  for(const horizontal of [true,false]){
    const step=horizontal?4:w*4,limit=horizontal?w:h
    const src=horizontal?pixels.data:tmp,dest=horizontal?tmp:pixels.data
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x),pos=horizontal?x:y
      let red=0,green=0,blue=0
      for(let k=-radius;k<=radius;k++){
        const j=i+(Math.max(0,Math.min(limit-1,pos+k))-pos)*step,weight=weights[k+radius]
        red+=src[j]*weight;green+=src[j+1]*weight;blue+=src[j+2]*weight
      }
      dest[i]=red/sum;dest[i+1]=green/sum;dest[i+2]=blue/sum;dest[i+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
}

export function paintBuild(c:CanvasRenderingContext2D,img:CanvasImageSource,p:Photo,o:Options,logo?:HTMLImageElement,originalFonts=false){
  const w=p.width,h=p.height,t=o.template,g=buildGeometry(w,h,o)
  const dark=t.startsWith('dark_'),bg=dark?'#212121':o.background
  c.fillStyle=bg;c.fillRect(0,0,g.W,g.H)
  const r=g.shadow,sw=w+4*r,sh=h+4*r
  const fx=g.x-r,fy=g.y-r
  // The desktop shadow is a blurred gray rectangle on a white plate. The photo
  // sits one radius above and to the left of that rectangle.
  let plate:HTMLCanvasElement|undefined
  if(r){
    plate=document.createElement('canvas')
    const scale=Math.min(1,1024/Math.max(sw,sh))
    plate.width=Math.max(1,Math.round(sw*scale));plate.height=Math.max(1,Math.round(sh*scale))
    const ctx=plate.getContext('2d')!
    ctx.fillStyle='white';ctx.fillRect(0,0,plate.width,plate.height)
    ctx.fillStyle='#6B696A';ctx.fillRect(2*r*scale,2*r*scale,w*scale,h*scale)
    soften(plate,r*scale)
  }
  if(g.blur){
    const whiteBorder=t==='background_blur_with_white_border'
    const withShadow=!!plate && !whiteBorder
    const bw=withShadow?sw:w,bh=withShadow?sh:h
    // Blur at about 3 samples per sigma to bound memory on large originals.
    const scale=Math.min(3/35,Math.abs(c.getTransform().a))
    const thumb=document.createElement('canvas')
    thumb.width=Math.max(1,Math.round(bw*scale));thumb.height=Math.max(1,Math.round(bh*scale))
    const ctx=thumb.getContext('2d')!
    ctx.fillStyle='white';ctx.fillRect(0,0,thumb.width,thumb.height)
    ctx.scale(thumb.width/bw,thumb.height/bh)
    if(withShadow)ctx.drawImage(plate!,0,0,sw,sh)
    ctx.drawImage(img,withShadow?r:0,withShadow?r:0,w,h)
    soften(thumb,35*scale)
    c.drawImage(thumb,g.ox,g.oy,g.innerW,g.innerH)
    c.fillStyle='rgba(255,255,255,.1)';c.fillRect(g.ox,g.oy,g.innerW,g.innerH)
    if(whiteBorder){
      c.fillStyle='white';c.fillRect(fx-g.margin,fy-g.margin,sw+2*g.margin,sh+2*g.margin)
    }
  }
  if(plate)c.drawImage(plate,fx,fy,sw,sh)
  c.drawImage(img,g.x,g.y,w,h)
  if(!g.band)return
  const m=p.metadata,make=brandName(o.brandText||m.make),model=m.model||'—',lens=m.lensModel||'—'
  const date=m.dateTimeOriginal.slice(0,16)||'—',filename=p.file.name.replace(/\.[^.]+$/,'')
  const param=settingsText(m,o.equivalent).replaceAll('   ','  ').replace('ISO ','ISO')
  const family=originalFonts?'SemiPuHui, system-ui, sans-serif':'system-ui, sans-serif'
  const text=(s:string,x:number,y:number,max:number,bold:boolean,color:string,align:CanvasTextAlign='left')=>{
    c.font=(bold?'600 ':'400 ')+Math.max(1,Math.min(g.band*.29,w*.037)*o.size/100)+'px '+family
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y,max)
  }
  const top=g.y+h+3*g.shadow,mid=top+g.band/2
  if(t==='simple'){
    const face=originalFonts?'SemiRoboto, system-ui, sans-serif':'system-ui, sans-serif'
    const runs=o.caption?[[o.caption,'400','#212121']]:[
      ['Shot on','400','#212121'],[model.replace(/[_/]/g,' '),'500','#D32F2F'],[make.split(/\s+/)[0],'500','#212121']
    ].filter(([value])=>value)
    function measure(value:string,weight:string){
      const em=weight==='500'?260:240
      const font=weight+' '+em+'px '+face
      c.font=font;c.textBaseline='alphabetic'
      const metrics=c.measureText(value)
      const ascent=metrics.fontBoundingBoxAscent || em
      return {value,font,width:metrics.width,height:ascent+metrics.actualBoundingBoxDescent,ascent}
    }
    const title=runs.map(([value,weight,color])=>({...measure(value,weight),color}))
    const detail=measure(param,'400'),gap=100
    const titleWidth=title.reduce((sum,run)=>sum+run.width,0)+gap*(title.length-1)
    const titleHeight=Math.max(...title.map(run=>run.height))
    const blockHeight=titleHeight+gap+detail.height
    const scale=Math.min(g.band*.5/blockHeight*o.size/100,w*.91/Math.max(1,titleWidth,detail.width))
    c.save();c.translate(g.W/2,mid-blockHeight*scale/2);c.scale(scale,scale)
    c.textAlign='left'
    let x=-titleWidth/2
    for(const run of title){
      c.font=run.font;c.fillStyle=run.color
      c.fillText(run.value,x,titleHeight-run.height+run.ascent)
      x+=run.width+gap
    }
    c.font=detail.font;c.fillStyle='#9E9E9E';c.textAlign='center'
    c.fillText(param,0,titleHeight+gap+detail.ascent)
    c.restore();return
  }
  const values:Record<Field,string>={LensModel:lens,Model:model,Make:make||'—',Param:param,Datetime:date,Date:date.slice(0,10),Filename:filename,Date_Filename:date.slice(0,10)+' '+filename,Datetime_Filename:date+' '+filename,LensMake_LensModel:[m.lensMake,lens].filter(Boolean).join(' '),CameraModel_LensModel:model+' '+lens,CameraMake_CameraModel:[make,model].filter(Boolean).join(' '),TotalPixel:(w*h/1e6).toFixed(1)+' MP',Custom:o.caption,None:''}
  const left=t.endsWith('left_logo')||(t==='custom_watermark'&&o.logoLeft),show=o.brand&&!!(logo||make)
  // Measure in the release renderer's 1000-unit footer coordinate system.
  const padding=w>=h ? .44 : .62
  function row(key:Slot){
    const slot=o.cells[key],upper=key.endsWith('Top'),custom=t==='custom_watermark'
    const bold=custom?slot.bold:upper
    const value=slot.field==='Custom'?slot.value:values[slot.field]
    const em=bold?260:240
    const font=(bold?'700 ':'300 ')+em+'px '+family
    c.font=font;c.textBaseline='alphabetic'
    const metrics=c.measureText(value||'   ')
    // Original FreeType ascender is 1.06 em. Pillow getsize includes the
    // ascent and the ink's lower extent, so glyph shapes affect both rows.
    const ascent=Math.ceil(em*1.06)
    return {value,font,width:metrics.width,ascent,height:ascent+metrics.actualBoundingBoxDescent,
      color:custom?slot.color:dark?(upper?'#d32f2f':'#d4d1cc'):(upper?o.color:'#424242')}
  }
  const a=row('leftTop'),b=row('leftBottom'),d=row('rightTop'),e=row('rightBottom')
  const blockHeight=Math.max(a.height+100+b.height,d.height+100+e.height)
  const scale=g.band/(blockHeight*(1+2*padding))*o.size/100
  const gap=g.band*.2
  const logoH=g.band/(1+2*padding)
  const logoW=logo?logoH*logo.naturalWidth/logo.naturalHeight:0
  const ruleH=g.band/(1+2*.8*padding),ruleW=Math.max(1,ruleH*.02)
  const labelW=show&&!logo?Math.min(w*.14,g.band*1.8):0
  const brandW=logoW||labelW
  const rightEdge=g.x+w-gap
  const leftEdge=g.x+gap+(left&&show?brandW+gap:0)
  const middleGap=gap*(show&&!left?3:1)+(show&&!left?brandW+ruleW:0)
  const leftWidth=Math.max(a.width,b.width),rightWidth=Math.max(d.width,e.width)
  // Long custom text shares the available space without distorting the glyphs.
  const fit=Math.max(0,Math.min(scale,(rightEdge-leftEdge-middleGap)/Math.max(1,leftWidth+rightWidth)))
  const rightStart=rightEdge-rightWidth*fit
  const ruleX=rightStart-gap-ruleW
  if(show){
    const x=left?g.x+gap:ruleX-gap-brandW
    if(logo){
      const factor=opticalLogoScale(o.logo,o.brandText||m.make)
      c.drawImage(logo,x+(1-factor)*logoW/2,mid-logoH*factor/2,logoW*factor,logoH*factor)
    }
    else text(make,x,mid,labelW,true,dark?'#fff':o.color)
    if(!left&&logo){c.fillStyle='#CBCBC9';c.fillRect(Math.round(ruleX),mid-ruleH/2,ruleW,ruleH)}
  }
  const bodyY=mid-blockHeight*fit/2
  function paintColumn(x:number,first:ReturnType<typeof row>,second:ReturnType<typeof row>){
    c.save();c.translate(x,bodyY);c.scale(fit,fit);c.textBaseline='alphabetic';c.textAlign='left'
    c.font=first.font;c.fillStyle=first.color;c.fillText(first.value,0,first.ascent)
    c.font=second.font;c.fillStyle=second.color;c.fillText(second.value,0,first.height+100+second.ascent)
    c.restore()
  }
  paintColumn(leftEdge,a,b)
  paintColumn(rightStart,d,e)
}
