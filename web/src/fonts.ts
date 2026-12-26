import light from './assets/fonts/AlibabaPuHuiTi-2-45-Light.otf?url'
import bold from './assets/fonts/AlibabaPuHuiTi-2-85-Bold.otf?url'
import regular from './assets/fonts/Roboto-Regular.ttf?url'
import medium from './assets/fonts/Roboto-Medium.ttf?url'

export async function loadWatermarkFonts() {
  const faces = [
    new FontFace('SemiPuHui', `url("${light}")`, {weight:'300'}),
    new FontFace('SemiPuHui', `url("${bold}")`, {weight:'700'}),
    new FontFace('SemiRoboto', `url("${regular}")`, {weight:'400'}),
    new FontFace('SemiRoboto', `url("${medium}")`, {weight:'500'})
  ]
  const loaded = await Promise.all(faces.map(face => face.load()))
  for (const face of loaded) document.fonts.add(face)
}
