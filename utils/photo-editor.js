const RATIOS = [
  { id: 'wallpaper', name: '壁纸', label: '9:19.5', width: 1080, height: 2340 },
  { id: 'square', name: '头像', label: '1:1', width: 1080, height: 1080 },
  { id: 'chat', name: '聊天背景', label: '9:16', width: 1080, height: 1920 },
  { id: 'original', name: '原图', label: '不裁剪' }
]

const FILTERS = [
  { id: 'original', name: '原图', image: 'cat-1' },
  { id: 'fresh', name: '清新', image: 'scene-1', brightness: 1.08, contrast: 0.94, saturate: 1.15 },
  { id: 'warm', name: '暖阳', image: 'scene-2', brightness: 1.06, contrast: 1.02, saturate: 1.18, sepia: 0.25 },
  { id: 'film', name: '胶片', image: 'scene-3', brightness: 1.04, contrast: 0.86, saturate: 0.8, sepia: 0.18 },
  { id: 'mono', name: '黑白', image: 'cat-2', contrast: 1.12, grayscale: 1 },
  { id: 'song', name: '宋式', image: 'song-1', brightness: 1.03, contrast: 0.93, saturate: 0.7, sepia: 0.22 }
]

const FRAMES = [
  { id: 'none', name: '无', color: 'transparent', emoji: '' },
  { id: 'leaves', name: '绿叶环', color: '#80A56B', emoji: '🌿' },
  { id: 'flowers', name: '花环', color: '#F2B2C6', emoji: '🌸' },
  { id: 'gold', name: '金圈', color: '#DBAF59', emoji: '✨' },
  { id: 'pink', name: '粉圈', color: '#E995AF', emoji: '💗' }
]

const COLLAGE_COUNTS = [2, 3, 4, 9]

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function composeFilter(id, adjustments = {}) {
  const preset = FILTERS.find(filter => filter.id === id) || FILTERS[0]
  const amount = key => clamp(Number(adjustments[key]) || 0, -50, 50) / 100
  return {
    brightness: (preset.brightness || 1) + amount('brightness'),
    contrast: (preset.contrast || 1) + amount('contrast'),
    saturate: (preset.saturate || 1) + amount('saturate'),
    sepia: preset.sepia || 0,
    grayscale: preset.grayscale || 0
  }
}

function filterCss(filter) {
  return Object.keys(filter).map(key => `${key}(${Number(filter[key].toFixed(3))})`).join(' ')
}

function getExportSize(ratio, width, height) {
  const preset = RATIOS.find(item => item.id === ratio)
  if (preset && preset.width) return { width: preset.width, height: preset.height }
  if (!(width > 0 && height > 0)) return { width: 1080, height: 1080 }
  const scale = Math.min(1, 2048 / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function getCenteredCrop(width, height, targetWidth, targetHeight) {
  if (!(width > 0 && height > 0 && targetWidth > 0 && targetHeight > 0)) return null
  const scale = Math.min(width / targetWidth, height / targetHeight)
  const cropWidth = targetWidth * scale
  const cropHeight = targetHeight * scale
  return { x: (width - cropWidth) / 2, y: (height - cropHeight) / 2, width: cropWidth, height: cropHeight }
}

function getCollageLayout(count, width = 1, height = 1) {
  if (count === 1) return [{ x: 0, y: 0, width, height }]
  if (!COLLAGE_COUNTS.includes(count)) return []
  const rows = count === 2 ? [2] : count === 3 ? [1, 2] : count === 4 ? [2, 2] : [3, 3, 3]
  const cells = []
  rows.forEach((columns, row) => {
    const top = height * row / rows.length
    const bottom = height * (row + 1) / rows.length
    for (let column = 0; column < columns; column++) {
      const left = width * column / columns
      const right = width * (column + 1) / columns
      cells.push({ x: left, y: top, width: right - left, height: bottom - top })
    }
  })
  return cells
}

function getFrameDecorations() {
  return Array.from({ length: 8 }, (_, index) => {
    const angle = index * Math.PI / 4 - Math.PI / 2
    return { x: 0.5 + Math.cos(angle) * 0.405, y: 0.5 + Math.sin(angle) * 0.405 }
  })
}

function applyPixelFilter(pixels, filter) {
  const { brightness, contrast, saturate, sepia, grayscale } = filter
  const channel = value => clamp((clamp(value * brightness, 0, 255) - 127.5) * contrast + 127.5, 0, 255)
  const mix = (base, effect, amount) => clamp(base + (effect - base) * amount, 0, 255)
  for (let index = 0; index < pixels.length; index += 4) {
    let red = channel(pixels[index])
    let green = channel(pixels[index + 1])
    let blue = channel(pixels[index + 2])
    const luma = red * 0.213 + green * 0.715 + blue * 0.072
    red = mix(luma, red, saturate)
    green = mix(luma, green, saturate)
    blue = mix(luma, blue, saturate)
    const sepiaRed = mix(red, red * 0.393 + green * 0.769 + blue * 0.189, sepia)
    const sepiaGreen = mix(green, red * 0.349 + green * 0.686 + blue * 0.168, sepia)
    const sepiaBlue = mix(blue, red * 0.272 + green * 0.534 + blue * 0.131, sepia)
    const gray = sepiaRed * 0.2126 + sepiaGreen * 0.7152 + sepiaBlue * 0.0722
    pixels[index] = mix(sepiaRed, gray, grayscale)
    pixels[index + 1] = mix(sepiaGreen, gray, grayscale)
    pixels[index + 2] = mix(sepiaBlue, gray, grayscale)
  }
  return pixels
}

module.exports = {
  RATIOS, FILTERS, FRAMES, COLLAGE_COUNTS, clamp, composeFilter, filterCss,
  getExportSize, getCenteredCrop, getCollageLayout, getFrameDecorations, applyPixelFilter
}
