import {test,expect} from '@playwright/test'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'
import type {AddressInfo} from 'node:net'

test('published subdirectory renders and exports the Canon logo',async({page})=>{
  const root=resolve('dist')
  const types:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url||'/','http://localhost')
    const path=resolve(root,url.pathname.slice('/photo/'.length)||'index.html')
    if(!url.pathname.startsWith('/photo/')||!path.startsWith(root+sep)){res.writeHead(404).end();return}
    try{const bytes=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'}).end(bytes)}
    catch{res.writeHead(404).end()}
  })
  await new Promise<void>(ok=>server.listen(0,'127.0.0.1',ok))
  try{
    await page.goto('http://127.0.0.1:'+(server.address() as AddressInfo).port+'/photo/')
  await page.getByRole('combobox',{name:'模板',exact:true}).selectOption('standard1')
    await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/canon.jpg')
    await page.getByRole('combobox',{name:'文件格式'}).selectOption('image/png')
    // The supplied Canon wordmark is red. Its footer region is white when disabled.
    const redPixels=()=>page.locator('canvas').evaluate(c=>{
      const pixels=c.getContext('2d')!.getImageData(241,400,92,48).data
      let red=0
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>170 && pixels[i+1]<90 && pixels[i+2]<90)red++
      return red
    })
    await expect.poll(redPixels).toBeGreaterThan(30)
    const pending=page.waitForEvent('download')
    await page.getByRole('button',{name:'导出当前照片'}).click()
    const bytes=await readFile((await (await pending).path())!)
    const count=await page.evaluate(async data=>{
      const img=await createImageBitmap(new Blob([Uint8Array.from(data)],{type:'image/png'}))
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height
      const ctx=c.getContext('2d')!;ctx.drawImage(img,0,0);img.close()
      return ctx.getImageData(241,400,92,48).data.filter((v,i,p)=>i%4===0 && v>170 && p[i+1]<90 && p[i+2]<90).length
    },Array.from(bytes))
    expect(count).toBeGreaterThan(30)
    await page.getByText('更多水印设置',{exact:true}).click()
    await page.getByLabel('显示品牌 Logo').uncheck()
    await expect.poll(redPixels).toBe(0)
  }finally{server.closeAllConnections();await new Promise<void>(ok=>server.close(()=>ok()))}
})
