import {selectLogo,logoLabels,opticalLogoScale} from '../src/logos'
import {describe,expect,it} from 'vitest'
import {brandName,normalize,outputName,settingsText,signature} from '../src/photo'
import {defaults,layout,validate,templates} from '../src/render'
describe('metadata and import',()=>{
  it('preserves local camera time and orientation',()=>{const m=normalize({DateTimeOriginal:'2025:06:01 00:01:02',Orientation:6,ExposureTime:.004,FNumber:1.4,ISO:200,FocalLength:50});expect(m.orientation).toBe(6);expect(m.dateTimeOriginal).toBe('2025-06-01 00:01:02');expect(settingsText(m)).toBe('50mm   f/1.4   1/250s   ISO 200')})
  it('handles missing tags, invalid numbers and long exposure',()=>{expect(settingsText(normalize({ISO:NaN}))).toBe('—   —   —   —');expect(settingsText(normalize({ExposureTime:2}))).toContain('2s')})
  it('matches stable manufacturer aliases',()=>{expect(brandName('NIKON CORPORATION')).toBe('Nikon');expect(brandName('NotCanon')).toBe('NotCanon')})
  it('validates magic bytes',()=>{expect(signature(Uint8Array.of(255,216,255))).toBe('JPEG');expect(()=>signature(Uint8Array.of(1))).toThrow()})
  it('keeps names unique',()=>{const names=new Set<string>();expect(outputName('旅行.jpg','png',names)).toBe('旅行_watermarked.png');expect(outputName('旅行.jpg','png',names)).toBe('旅行_watermarked_2.png')})
})
describe('layout',()=>{
  it('has ten build1521 and seven inherited templates',()=>{expect(Object.keys(templates)).toHaveLength(17);expect(validate({quality:300,size:NaN}).quality).toBe(100);expect(validate({size:NaN}).size).toBe(100)})
  it('keeps original subject dimensions and scales footer',()=>{expect(layout(6000,4000,{...defaults,template:'standard1'})).toMatchObject({W:6000,H:4480});expect(layout(600,400,{...defaults,template:'standard1'}).H).toBe(448);expect(layout(600,400,{...defaults,template:'blur'}).W).toBe(810)})
})

it('matches camera logos, preserves overrides and falls back safely',()=>{
  expect(selectLogo('auto',' Canon ')).toBe('canon')
  expect(selectLogo('auto','NIKON CORPORATION')).toBe('nikon')
  expect(selectLogo('auto','Unknown Sony retailer')).toBeUndefined()
  expect(selectLogo('sony_dark','Canon')).toBe('sony_dark')
  expect(validate({}).logo).toBe('auto')
  expect(Object.keys(logoLabels)).toHaveLength(16)
})

it('calculates build1521 dimensions including margin, square and blur',()=>{
  expect(layout(600,400,defaults)).toMatchObject({W:624,H:460,x:12,y:12})
  expect(layout(600,400,{...defaults,template:'square'})).toMatchObject({W:600,H:600,x:0,y:100})
  expect(layout(600,400,{...defaults,template:'background_blur'})).toMatchObject({W:708,H:472})
  expect(layout(600,400,{...defaults,keepRatio:true})).toMatchObject({W:690,H:460})
})

it('selects actual and equivalent focal lengths independently',()=>{
  const tags=normalize({FocalLength:6.86,FocalLengthIn35mmFormat:24})
  expect(settingsText(tags,false)).toMatch(/^6\.86mm /)
  expect(settingsText(tags,true)).toMatch(/^24mm /)
  expect(settingsText({...tags,focalLength35mm:0},true)).toMatch(/^6\.86mm /)
  expect(settingsText({...tags,focalLength:undefined},false)).toMatch(/^— /)
})
it('scales Apple artwork with either logo selection',()=>{
  expect(opticalLogoScale('auto','Apple Inc.')).toBe(.65)
  expect(opticalLogoScale('apple','Canon')).toBe(.65)
  expect(opticalLogoScale('canon','Apple')).toBe(1)
})
it('keeps a saved classic caption editable in its original position',()=>{
  const opts=validate({version:1,template:'watermark_right_logo',caption:'旅行'})
  expect(opts.cells.leftTop).toMatchObject({field:'Custom',value:'旅行'})
  opts.cells.leftTop.field='Model'
  expect(validate(opts).cells.leftTop.field).toBe('Model')
})
