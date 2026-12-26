export const logoLabels = {
  apple: 'Apple', canon: 'Canon', dji: 'DJI', fujifilm: 'Fujifilm',
  hasselblad: 'Hasselblad', leica_logo: 'Leica', nikon: 'Nikon',
  olympus_blue_gold: 'Olympus · 白底', olympus_white_gold: 'Olympus · 蓝底',
  panasonic: 'Lumix', panasonic2: 'Panasonic', pentax: 'Pentax', ricoh: 'Ricoh',
  sony: 'Sony · 白底', sony_dark: 'Sony · 黑底', xmage: 'Huawei XMAGE'
} as const
type LogoId = keyof typeof logoLabels
export type LogoChoice = 'auto' | LogoId
export function isLogoId(value: unknown): value is LogoId {
  return typeof value === 'string' && Object.hasOwn(logoLabels, value)
}
const aliases = new Map<string, LogoId>([
  ['apple','apple'], ['apple inc.','apple'], ['canon','canon'], ['canon inc.','canon'],
  ['dji','dji'], ['fujifilm','fujifilm'], ['fujifilm corporation','fujifilm'],
  ['hasselblad','hasselblad'], ['victor hasselblad ab','hasselblad'],
  ['leica','leica_logo'], ['leica camera ag','leica_logo'], ['nikon','nikon'], ['nikon corporation','nikon'],
  ['olympus','olympus_blue_gold'], ['olympus corporation','olympus_blue_gold'], ['olympus imaging corp.','olympus_blue_gold'],
  ['panasonic','panasonic'], ['panasonic corporation','panasonic'], ['lumix','panasonic'],
  ['pentax','pentax'], ['pentax corporation','pentax'], ['ricoh','ricoh'], ['ricoh imaging company, ltd.','ricoh'],
  ['sony','sony'], ['sony corporation','sony'], ['huawei','xmage'], ['xmage','xmage']
])
export function selectLogo(choice: LogoChoice, make: string) {
  return choice === 'auto' ? aliases.get(make.trim().toLowerCase()) : choice
}
export function opticalLogoScale(choice:LogoChoice, make:string){
  return selectLogo(choice,make)==='apple' ? 0.65 : 1
}
const urls = import.meta.glob<string>('./assets/logos/*.png', {eager:true, query:'?url', import:'default'})
const cache = new Map<LogoId, Promise<HTMLImageElement | undefined>>()
export function loadLogo(id?: LogoId) {
  if (!id) return
  const cached = cache.get(id)
  if (cached) return cached
  const image = new Image()
  image.src = urls['./assets/logos/' + id + '.png']
  const pending = image.decode().then(() => image).catch(() => {
    cache.delete(id)
    return undefined
  })
  cache.set(id, pending)
  return pending
}
