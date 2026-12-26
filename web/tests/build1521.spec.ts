import {expect,test} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test('exports each build1521 layout at its displayed dimensions',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'下载并应用字体'}).click()
  await expect(page.getByRole('button',{name:'已应用原版字体'})).toBeVisible()
  await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/canon.jpg')
  const template=page.getByRole('combobox',{name:'模板',exact:true})
  await expect(template).toHaveValue('watermark_right_logo')
  await page.getByRole('combobox',{name:'文件格式'}).selectOption('image/png')
  const expected:Record<string,[number,number]>={
    watermark_right_logo:[624,460],watermark_left_logo:[624,460],
    dark_watermark_right_logo:[624,460],dark_watermark_left_logo:[624,460],
    custom_watermark:[624,460],simple:[600,464],square:[600,600],
    background_blur:[708,472],background_blur_with_white_border:[717,481],
    pure_white_margin:[624,424]
  }
  for(const [id,[w,h]] of Object.entries(expected)){
    await template.selectOption(id)
    await expect(page.locator('canvas')).toHaveAttribute('height',String(h))
    const download=page.waitForEvent('download')
    await page.getByRole('button',{name:'导出当前照片'}).click()
    const png=await readFile((await(await download).path())!)
    expect([png.readUInt32BE(16),png.readUInt32BE(20)]).toEqual([w,h])
    if(id.includes('watermark')){
      expect(await page.evaluate(()=>[...document.fonts].filter(f=>f.family==='SemiPuHui'&&f.status==='loaded').map(f=>f.weight).sort())).toEqual(['300','700'])
      // Pillow reference for the 600 px fixture: rule x≈450, text x≈461–602. Scan before the
      // parameter column, inside the rule's vertical span and outside all text.
      await expect.poll(()=>page.evaluate(async ({data,idDefault})=>{
        const exported=await createImageBitmap(new Blob([Uint8Array.from(data)],{type:'image/png'}))
        const copy=document.createElement('canvas')
        copy.width=exported.width;copy.height=exported.height
        copy.getContext('2d')!.drawImage(exported,0,0);exported.close()
        return [document.querySelector('canvas')!,copy].map(canvas=>{
          const rgba=canvas.getContext('2d')!.getImageData(445,425,12,16).data
          let count=0
          for(let i=0;i<rgba.length;i+=4){
            if(rgba[i]===203 && rgba[i+1]===203 && rgba[i+2]===201)count++
          }
          if(idDefault){
            const row=canvas.getContext('2d')!.getImageData(455,416,163,22).data
            const xs=[]
            for(let i=0;i<row.length;i+=4)if(row[i]<145)xs.push(455+(i/4)%163)
            if(!xs.length || Math.abs(Math.min(...xs)-461)>4 || Math.abs(Math.max(...xs)-602)>3)return -1
          }
          return count
        })
      },{data:Array.from(png),idDefault:id==='watermark_right_logo'})).toEqual(id.endsWith('right_logo')?[16,16]:[0,0])
    }
  }
})
