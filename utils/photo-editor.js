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
  { id: 'pink', name: '爱心', color: '#E995AF', emoji: '💗' },
  { id: 'cat', name: '猫耳', color: '#B5778B', emoji: '🐱' },
  { id: 'bow', name: '蝴蝶结', color: '#DE729D', emoji: '🎀' },
  { id: 'stars', name: '星星', color: '#E7AC45', emoji: '⭐' },
  { id: 'pearls', name: '珍珠', color: '#C4B3D5', emoji: '⚪' },
  { id: 'rainbow', name: '彩虹', color: '#8CB8F1', emoji: '🌈' }
]

const TOOL_PRESETS = {
  quick: { ratio: 'wallpaper', filter: 'fresh', panel: 'crop' },
  frame: { ratio: 'square', frame: 'flowers', panel: 'frame' },
  collage: { ratio: 'square', panel: 'collage', count: 2, gap: 3, radius: 3 },
  chat: { ratio: 'chat', panel: 'crop' }
}
const DEFAULT_CROP = { zoom: 1, x: 0.5, y: 0.5 }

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

function getCrop(width, height, targetWidth, targetHeight, pan = DEFAULT_CROP) {
  const base = getCenteredCrop(width, height, targetWidth, targetHeight)
  if (!base) return null
  const zoom = clamp(Number(pan.zoom) || 1, 1, 4)
  const cropWidth = base.width / zoom, cropHeight = base.height / zoom
  return {
    x: clamp(width * pan.x - cropWidth / 2, 0, width - cropWidth),
    y: clamp(height * pan.y - cropHeight / 2, 0, height - cropHeight),
    width: cropWidth, height: cropHeight
  }
}

function replaceCollageImage(images, slot, image, count) {
  if (!Number.isInteger(slot) || slot < 0 || slot > images.length || slot >= count || !image) return images
  const next = images.slice()
  next[slot] = image
  return next
}

function getCollageLayout(count, width = 1, height = 1, gap = 0, radius = 0) {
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
  if (!gap && !radius) return cells
  const unit = Math.min(width, height)
  return cells.map(cell => {
    const spacing = Math.min(unit * clamp(gap, 0, 8) / 100, Math.min(cell.width, cell.height) / 4)
    const innerWidth = cell.width - spacing, innerHeight = cell.height - spacing
    return { x: cell.x + spacing / 2, y: cell.y + spacing / 2, width: innerWidth, height: innerHeight, radius: Math.min(unit * clamp(radius, 0, 15) / 100, innerWidth / 2, innerHeight / 2) }
  })
}

function roundedRect(context, cell) {
  const { x, y, width, height, radius } = cell
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
}

function getFrameDecorations() {
  return Array.from({ length: 8 }, (_, index) => {
    const angle = index * Math.PI / 4 - Math.PI / 2
    return { x: 0.5 + Math.cos(angle) * 0.405, y: 0.5 + Math.sin(angle) * 0.405 }
  })
}

function circle(context, x, y, radius, color) {
  context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2)
  context.fillStyle = color; context.fill()
}
function polygon(context, points, color) {
  context.beginPath(); context.moveTo(...points[0])
  points.slice(1).forEach(point => context.lineTo(...point))
  context.closePath(); context.fillStyle = color; context.fill()
}
function ring(context, color, radius = 0.405, width = 0.026) {
  context.beginPath(); context.arc(0.5, 0.5, radius, 0, Math.PI * 2)
  context.strokeStyle = color; context.lineWidth = width; context.stroke()
}
const frameDrawers = {
  gold(context, color) { ring(context, color); ring(context, '#fff1c7', 0.405, 0.008) },
  leaves(context, color) {
    ring(context, color)
    getFrameDecorations().forEach(({x,y}, index) => {
      context.save(); context.translate(x,y); context.rotate(index * Math.PI / 4)
      context.beginPath(); context.ellipse(0, 0, 0.062, 0.029, -0.5, 0, Math.PI * 2)
      context.fillStyle = index % 2 ? '#a6c888' : color; context.fill(); context.restore()
    })
  },
  flowers(context, color) {
    ring(context, '#8cb58f', 0.405, 0.012)
    getFrameDecorations().forEach(({x,y}) => {
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * 2 / 5
        circle(context, x + Math.cos(angle) * 0.027, y + Math.sin(angle) * 0.027, 0.023, color)
      }
      circle(context, x, y, 0.016, '#ffedac')
    })
  },
  cat(context, color) {
    polygon(context, [[0.16,0.29],[0.16,0.05],[0.36,0.15]], color)
    polygon(context, [[0.84,0.29],[0.84,0.05],[0.64,0.15]], color)
    polygon(context, [[0.19,0.24],[0.19,0.10],[0.31,0.16]], '#f8bfd3')
    polygon(context, [[0.81,0.24],[0.81,0.10],[0.69,0.16]], '#f8bfd3'); ring(context, color)
  },
  bow(context, color) {
    ring(context, color)
    polygon(context, [[0.5,0.13],[0.36,0.20],[0.36,0.04],[0.5,0.10],[0.64,0.04],[0.64,0.20]], color)
    circle(context, 0.5, 0.12, 0.037, '#f8bfd3')
  },
  stars(context, color) {
    ring(context, '#fff2c1', 0.405, 0.015)
    getFrameDecorations().forEach(({x,y}) => polygon(context, Array.from({length:10}, (_, index) => {
      const angle = index * Math.PI / 5 - Math.PI / 2, radius = index % 2 ? 0.022 : 0.055
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]
    }), color))
  },
  pearls(context, color) {
    for (let index = 0; index < 32; index++) {
      const angle = index * Math.PI / 16, x = 0.5 + Math.cos(angle) * 0.405, y = 0.5 + Math.sin(angle) * 0.405
      circle(context,x,y,0.033,color); circle(context,x,y,0.026,'#fff7f5'); circle(context,x-0.007,y-0.01,0.009,'#fff')
    }
  },
  rainbow(context) { ['#e88091','#f5af76','#ffe399','#9fd7a3','#8cb8f1','#b9a1e6'].forEach((color,index) => ring(context,color,0.435-index*0.014,0.014)) },
  pink(context, color) {
    ring(context, color, 0.405, 0.012)
    getFrameDecorations().forEach(({x,y}) => {
      context.beginPath(); context.moveTo(x,y+0.047)
      context.bezierCurveTo(x-0.105,y-0.023,x-0.035,y-0.067,x,y-0.021)
      context.bezierCurveTo(x+0.035,y-0.067,x+0.105,y-0.023,x,y+0.047)
      context.fillStyle = color; context.fill()
    })
  }
}

function drawFrame(context, id, width, height) {
  const draw = frameDrawers[id]
  if (!Object.prototype.hasOwnProperty.call(frameDrawers, id) || !draw) return false
  const unit = Math.min(width, height)
  context.save()
  context.translate((width - unit) / 2, (height - unit) / 2)
  context.scale(unit, unit)
  draw(context, FRAMES.find(frame => frame.id === id).color)
  context.restore()
  return true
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
  TOOL_PRESETS, DEFAULT_CROP, getExportSize, getCenteredCrop, getCrop, getCollageLayout,
  replaceCollageImage, roundedRect, drawFrame, applyPixelFilter
}
