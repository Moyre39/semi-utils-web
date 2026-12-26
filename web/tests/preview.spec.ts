import {test, expect} from '@playwright/test'

test('compressed portrait preview paints exactly once at bitmap size', async ({page}) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (...args: Parameters<typeof original>) {
      original.apply(this, args)
      const source = args[0]
      if (this.canvas.isConnected && source instanceof HTMLImageElement &&
          source.naturalWidth === this.canvas.width && source.naturalHeight === this.canvas.height) {
        this.canvas.dataset.compressedPaints = String(Number(this.canvas.dataset.compressedPaints || 0) + 1)
      }
    }
  })
  await page.goto('/')
  await page.getByRole('combobox',{name:'模板',exact:true}).selectOption('standard1')
  const input = await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 3456
    c.height = 5184
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#206040'
    ctx.fillRect(0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg').split(',')[1]
  })
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'portrait.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(input,'base64')
  })
  const preview = page.locator('canvas')
  await expect(preview).toHaveAttribute('height', '1440')
  const formats = page.getByRole('combobox', {name:'文件格式'})
  const webp = await formats.locator('option[value="image/webp"]').count()
  for (const mime of webp ? ['image/jpeg','image/webp'] : ['image/jpeg']) {
    if (mime === 'image/webp') {
      const paints = await preview.getAttribute('data-compressed-paints')
      await formats.selectOption(mime)
      await expect.poll(() => preview.getAttribute('data-compressed-paints')).not.toBe(paints)
    }
    await expect(preview).toHaveAttribute('data-compressed-paints', /^[1-9]\d*$/)
    const pixel = await preview.evaluate(c => {
      // A second 0.248x draw puts a miniature white footer at this photo coordinate.
      return [...c.getContext('2d')!.getImageData(100, 340, 1, 1).data]
    })
    expect(Math.abs(pixel[0] - 32)).toBeLessThan(8)
    expect(Math.abs(pixel[1] - 96)).toBeLessThan(8)
    expect(Math.abs(pixel[2] - 64)).toBeLessThan(8)
  }
})
