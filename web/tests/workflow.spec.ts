import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
test('local JPEG → seven previews → JPEG, PNG and ZIP',async({page,context})=>{
  const outbound:string[]=[]
  page.on('request',r=>{if(/^https?:/.test(r.url())&&(!r.url().startsWith('http://127.0.0.1:4174/')||r.method()!=='GET'))outbound.push(r.url())})
  await page.goto('/')
  await page.getByRole('combobox',{name:'模板',exact:true}).selectOption('standard1')
  const file={name:'旅行.jpg',mimeType:'image/jpeg',buffer:await readFile('tests/fixtures/canon.jpg')}
  await page.locator('input[type=file]').first().setInputFiles([file,file,{...file,name:'bad.jpg',buffer:Buffer.from('bad')}])
  await expect(page.locator('canvas')).toHaveAttribute('height','448')
  await expect(page.getByText('请选择 JPEG、PNG 或 WebP 照片')).toBeVisible()
  for(const name of ['standard2','normal1','normal2','center_logo','blur','nikon_blur','standard1']){
    await page.getByRole('combobox',{name:'模板',exact:true}).selectOption(name)
    await page.waitForTimeout(180)
    expect(await page.locator('canvas').evaluate(c=>c.toDataURL().length)).toBeGreaterThan(500)
  }
  const before=await page.locator('canvas').evaluate(c=>c.toDataURL())
  await page.getByLabel('自定义文字').fill('水印 テスト')
  await expect.poll(()=>page.locator('canvas').evaluate(c=>c.toDataURL())).not.toBe(before)
  for(const mime of ['image/jpeg','image/png']){
    await page.getByLabel('文件格式').selectOption(mime)
    const pending=page.waitForEvent('download');await page.getByText('导出当前照片',{exact:true}).click()
    const bytes=await readFile((await (await pending).path())!)
    expect(bytes[0]).toBe(mime==='image/jpeg'?255:137)
  }
  const pending=page.waitForEvent('download');await page.getByText('批量下载 ZIP').click()
  expect(Object.keys(unzipSync(await readFile((await (await pending).path())!)))).toEqual(['旅行_watermarked.png','旅行_watermarked_2.png'])
  expect(outbound).toEqual([])
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await context.setOffline(true);await page.reload();await page.getByRole('combobox',{name:'模板',exact:true}).selectOption('standard1');await page.locator('input[type=file]').first().setInputFiles(file)
  await expect(page.locator('canvas')).toHaveAttribute('height','448')
  const offline=page.waitForEvent('download');await page.getByText('导出当前照片',{exact:true}).click();expect((await offline).suggestedFilename()).toMatch(/jpg$/)
})
