import {expect,test} from '@playwright/test'

test('watermark fonts require a new opt-in on every visit',async({page,context})=>{
  const requests:string[]=[]
  context.on('request',r=>{if(/\.(?:otf|ttf)$/.test(r.url()))requests.push(r.url())})
  await page.goto('/')
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
  const cachedFontCount=()=>page.evaluate(async()=>{
    const cache=await caches.open((await caches.keys()).find(k=>k.startsWith('semi-next:'))!)
    return (await cache.keys()).filter(r=>/\.(?:otf|ttf)$/.test(r.url)).length
  })
  const importPhoto=()=>page.locator('input[type=file]').first().setInputFiles('tests/fixtures/canon.jpg')
  await importPhoto()
  await page.getByLabel('文件格式').selectOption('image/png')
  await expect(page.locator('canvas')).toHaveAttribute('height','460')
  const pixels=()=>page.locator('canvas').evaluate(c=>c.toDataURL())
  const fallback=await pixels()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'导出当前照片'}).click()
  await download
  expect(requests).toEqual([])
  expect(await cachedFontCount()).toBe(0)
  await page.getByRole('button',{name:'下载并应用字体'}).click()
  await expect(page.getByRole('button',{name:'已应用原版字体'})).toBeVisible()
  await expect.poll(pixels).not.toBe(fallback)
  await expect.poll(cachedFontCount).toBe(4)
  await page.reload()
  await importPhoto()
  await page.getByLabel('文件格式').selectOption('image/png')
  await expect.poll(pixels).toBe(fallback)
  await expect(page.getByRole('button',{name:'下载并应用字体'})).toBeEnabled()
  expect(await page.evaluate(()=>document.fonts.size)).toBe(0)
})

test('classic fields are shared and Shot on uses a red model with a dark title',async({page})=>{
  await page.goto('/')
  await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/canon.jpg')
  await page.getByLabel('文件格式').selectOption('image/png')
  const template=page.getByRole('combobox',{name:'模板',exact:true})
  await page.getByText('四个文字位置',{exact:true}).click()
  const cell=page.locator('fieldset').first()
  await cell.getByLabel('内容').selectOption('Custom')
  await cell.getByLabel('文字',{exact:true}).fill('TEST')
  await template.selectOption('dark_watermark_left_logo')
  await expect(cell.getByLabel('文字',{exact:true})).toHaveValue('TEST')
  await template.selectOption('simple')
  await expect.poll(()=>page.locator('canvas').evaluate(c=>{
    if(c.height!==464)return false
    const row=c.getContext('2d')!.getImageData(0,400,600,32).data
    const dark:number[]=[],red:number[]=[]
    for(let i=0;i<row.length;i+=4){
      const x=(i/4)%600
      if(row[i]<110 && row[i+1]<110)dark.push(x)
      if(row[i]>145 && row[i+1]<100 && row[i+2]<100)red.push(x)
    }
    return red.length>5 && Math.min(...dark)<Math.min(...red) && Math.max(...dark)>Math.max(...red)
  })).toBe(true)
})

test.describe('font download retry',()=>{
  test.use({serviceWorkers:'block'})
  test('a failed font request keeps the photo usable and permits retry',async({page})=>{
    const fontFiles=/\.(?:ttf|otf)$/
    await page.route(fontFiles,route=>route.abort('failed'))
    await page.goto('/')
    await page.getByRole('button',{name:'下载并应用字体'}).click()
    await expect(page.getByRole('alert')).toContainText('下载失败')
    await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/canon.jpg')
    await expect(page.locator('canvas')).toHaveAttribute('height','460')
    expect(await page.evaluate(()=>document.fonts.size)).toBe(0)
    await page.unroute(fontFiles)
    await page.getByRole('button',{name:'下载并应用字体'}).click()
    await expect(page.getByRole('button',{name:'已应用原版字体'})).toBeVisible()
  })
})

test('Apple is centered at its optical size and the blur frame stays white',async({page})=>{
  await page.goto('/')
  await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/canon.jpg')
  await page.getByLabel('文件格式').selectOption('image/png')
  await page.getByText('更多水印设置',{exact:true}).click()
  await page.getByLabel('Logo 图案').selectOption('apple')
  const template=page.getByRole('combobox',{name:'模板',exact:true})
  await template.selectOption('center_logo')
  await expect.poll(()=>page.locator('canvas').evaluate(c=>{
    if(c.height!==448)return false
    const pixels=c.getContext('2d')!.getImageData(260,400,80,48).data,ys:number[]=[]
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]<160 && pixels[i+1]<160)ys.push(Math.floor(i/4/80))
    const min=Math.min(...ys),max=Math.max(...ys)
    return Math.abs((min+max)/2-23.5)<1.5 && max-min+1>=26 && max-min+1<=29
  })).toBe(true)
  await template.selectOption('background_blur_with_white_border')
  await page.getByLabel('照片阴影').check()
  await page.getByLabel('底色',{exact:true}).fill('#ff0000')
  await expect.poll(()=>page.locator('canvas').evaluate(c=>{
    if(c.width!==722 || c.height!==486)return false
    const ctx=c.getContext('2d')!
    const pixel=(x:number,y:number)=>Array.from(ctx.getImageData(x,y,1,1).data.slice(0,3))
    const frame=pixel(56,240),shadow=pixel(660,240)
    return frame.every(v=>v===255) && shadow[0]<245 && Math.max(...shadow)-Math.min(...shadow)<5
  })).toBe(true)
})

