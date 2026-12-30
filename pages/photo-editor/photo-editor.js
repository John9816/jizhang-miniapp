const photo = require('../../utils/photo-editor')
const wallpaper = require('../../utils/wallpaper-data')

const TOOLS = [
  { id: 'crop', name: '裁剪', icon: '⌗' },
  { id: 'filter', name: '滤镜', icon: '◈' },
  { id: 'adjust', name: '调节', icon: '☷' },
  { id: 'text', name: '文字', icon: 'T' },
  { id: 'sticker', name: '贴纸', icon: '☺' },
  { id: 'collage', name: '拼图', icon: '▦' }
]
const ADJUSTMENTS = [
  { id: 'brightness', name: '亮度' }, { id: 'contrast', name: '对比度' }, { id: 'saturate', name: '饱和度' }
]

function getImageInfo(src) {
  return new Promise((resolve, reject) => wx.getImageInfo({
    src, success: info => resolve({ src: info.path || src, width: info.width, height: info.height }), fail: reject
  }))
}

function loadCanvasImage(canvas, src) {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

function decode(value) {
  if (!value) return ''
  try { return decodeURIComponent(value) } catch (error) { return value }
}

function toast(title) {
  wx.showToast({ title, icon: 'none' })
}

Page({
  data: {
    navTop: 76,
    tools: TOOLS,
    ratios: photo.RATIOS,
    filters: photo.FILTERS.map(item => ({ ...item, style: photo.filterCss(photo.composeFilter(item.id)) })),
    frames: photo.FRAMES,
    controls: ADJUSTMENTS,
    colors: ['#ffffff', '#202721', '#4e8a5a', '#ffdf88', '#ef92a8', '#8cb8f1'],
    emojis: ['✨', '🌸', '🌿', '💗', '⭐', '🐱', '🎀', '☁️', '🍀', '🌙'],
    counts: photo.COLLAGE_COUNTS,
    panel: 'crop', ratio: 'original', filter: 'original', frame: photo.FRAMES[0],
    adjustments: { brightness: 0, contrast: 0, saturate: 0 },
    images: [], count: 1, cells: [], layers: [], selected: null,
    crop: photo.DEFAULT_CROP, gap: 0, radius: 0,
    previewWidth: 0, previewHeight: 0, unit: 0, filterStyle: '',
    picking: false, saving: false
  },

  onLoad(options) {
    const menu = wx.getMenuButtonBoundingClientRect()
    const panel = [...TOOLS.map(tool => tool.id), 'frame'].includes(options.panel) ? options.panel : 'crop'
    const ratio = photo.RATIOS.some(item => item.id === options.ratio) ? options.ratio : 'original'
    const filter = photo.FILTERS.some(item => item.id === options.filter) ? options.filter : 'original'
    const frame = photo.FRAMES.find(item => item.id === options.frame) || photo.FRAMES[0]
    this.title = decode(options.title) || '修图作品'
    const count = panel === 'collage' ? (photo.COLLAGE_COUNTS.includes(Number(options.count)) ? Number(options.count) : 2) : 1
    this.setData({ navTop: menu.bottom ? menu.bottom + 4 : 76, panel, ratio, filter, frame, count, gap: photo.clamp(Number(options.gap) || 0, 0, 8), radius: photo.clamp(Number(options.radius) || 0, 0, 15) })
    this.updateFilter()
    let sources = options.src ? [decode(options.src)] : []
    if (options.sources) {
      try { sources = JSON.parse(decode(options.sources)) } catch (error) {}
    }
    if (Array.isArray(sources) && sources.length) {
      this.setData({ picking: true })
      Promise.all(sources.slice(0, count).map(getImageInfo)).then(images => {
        this.setData({ images }, () => this.refreshPreview())
      }).catch(() => toast('图片无法读取，请重新选图')).finally(() => this.setData({ picking: false }))
    }
  },

  onReady() { this.refreshPreview() },
  onResize() { this.refreshPreview() },

  onBack() {
    if (this.data.saving) return
    if (getCurrentPages().length > 1) wx.navigateBack()
    else wx.switchTab({ url: '/pages/photo-home/photo-home' })
  },

  exportSize() {
    const first = this.data.images[0] || {}
    return photo.getExportSize(this.data.ratio, first.width, first.height)
  },

  refreshPreview() {
    this.createSelectorQuery().select('.stage').boundingClientRect(rect => {
      if (!rect || !rect.width || !rect.height) return
      const size = this.exportSize()
      const scale = Math.min(rect.width / size.width, rect.height / size.height)
      const previewWidth = size.width * scale
      const previewHeight = size.height * scale
      this.setData({ previewWidth, previewHeight, unit: Math.min(previewWidth, previewHeight) }, () => {
        this.updateCells()
        this.drawFramePreview()
      })
    }).exec()
  },

  updateCells() {
    const { previewWidth, previewHeight, images, count, gap, radius, crop } = this.data
    if (!previewWidth || !previewHeight) return
    const cells = photo.getCollageLayout(count, previewWidth, previewHeight, gap, radius).map((cell, index) => {
      const image = images[index]
      if (!image) return { ...cell, slot: index }
      const region = photo.getCrop(image.width, image.height, cell.width, cell.height, count === 1 ? crop : undefined)
      const scale = cell.width / region.width
      return { ...cell, slot: index, src: image.src, left: -region.x * scale, top: -region.y * scale, imageWidth: image.width * scale, imageHeight: image.height * scale }
    })
    this.setData({ cells })
  },

  drawFramePreview() {
    this.createSelectorQuery().select('#frame-canvas').fields({ node: true }).exec(result => {
      const canvas = result[0]?.node
      if (!canvas) return
      const { unit, frame } = this.data
      if (unit < 1) return
      canvas.width = canvas.height = Math.round(unit * 2)
      photo.drawFrame(canvas.getContext('2d'), frame.id, canvas.width, canvas.height)
    })
  },

  chooseImages(event) {
    if (this.data.picking || this.data.saving) return
    const { count, images } = this.data
    const slot = event?.currentTarget.dataset.slot
    const single = slot !== undefined
    if (single && (Number(slot) > images.length || Number(slot) >= count)) return
    this.setData({ picking: true })
    wx.chooseMedia({
      count: single ? 1 : count,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: result => {
        Promise.all(result.tempFiles.map(file => getImageInfo(file.tempFilePath))).then(selected => {
          if (selected.length) this.setData({ images: single ? photo.replaceCollageImage(images, Number(slot), selected[0], count) : selected, crop: photo.DEFAULT_CROP }, () => this.refreshPreview())
        }).catch(() => toast('图片无法读取，请重试')).finally(() => this.setData({ picking: false }))
      },
      fail: error => {
        this.setData({ picking: false })
        if (!/cancel/i.test(error.errMsg || '')) toast('无法选图，请检查权限')
      }
    })
  },

  onPanel(event) {
    const panel = event.currentTarget.dataset.id
    this.setData({ panel }, () => this.refreshPreview())
  },

  onRatio(event) {
    this.setData({ ratio: event.currentTarget.dataset.id, crop: photo.DEFAULT_CROP }, () => this.refreshPreview())
  },

  onCropZoom(event) {
    this.setData({ 'crop.zoom': Number(event.detail.value) / 100 }, () => this.updateCells())
  },

  startCrop(event) {
    const touch = event.touches[0], image = this.data.images[0]
    if (this.data.count !== 1 || this.data.panel !== 'crop' || !touch || !image) return
    const region = photo.getCrop(image.width, image.height, this.data.previewWidth, this.data.previewHeight, this.data.crop)
    if (region) this.cropDrag = { image, region, x: touch.clientX, y: touch.clientY }
  },

  moveCrop(event) {
    const touch = event.touches[0], drag = this.cropDrag
    if (!touch || !drag) return
    const { image, region } = drag
    const x = (region.x + region.width / 2 - (touch.clientX - drag.x) * region.width / this.data.previewWidth) / image.width
    const y = (region.y + region.height / 2 - (touch.clientY - drag.y) * region.height / this.data.previewHeight) / image.height
    this.setData({ 'crop.x': photo.clamp(x, region.width / (2 * image.width), 1 - region.width / (2 * image.width)), 'crop.y': photo.clamp(y, region.height / (2 * image.height), 1 - region.height / (2 * image.height)) }, () => this.updateCells())
  },

  endCrop() { this.cropDrag = null },

  onCell(event) { if (this.data.count > 1) this.chooseImages(event) },

  onCollageStyle(event) {
    this.setData({ [event.currentTarget.dataset.key]: Number(event.detail.value) }, () => this.updateCells())
  },

  onFilter(event) {
    this.setData({ filter: event.currentTarget.dataset.id })
    this.updateFilter()
  },

  onAdjust(event) {
    this.setData({ ['adjustments.' + event.currentTarget.dataset.id]: event.detail.value })
    this.updateFilter()
  },

  updateFilter() {
    this.setData({ filterStyle: photo.filterCss(photo.composeFilter(this.data.filter, this.data.adjustments)) })
  },

  onFrame(event) {
    const frame = photo.FRAMES.find(item => item.id === event.currentTarget.dataset.id)
    if (frame) this.setData({ frame }, () => this.drawFramePreview())
  },

  onCount(event) {
    const count = Number(event.currentTarget.dataset.count)
    this.setData({ count, images: this.data.images.slice(0, count), crop: photo.DEFAULT_CROP, ...(count === 1 ? { gap: 0, radius: 0 } : {}) }, () => this.refreshPreview())
  },

  addText() { this.addLayer('text', '输入文字', 8) },
  addSticker(event) { this.addLayer('sticker', event.currentTarget.dataset.emoji, 16) },

  addLayer(type, content, size) {
    const selected = { id: (this.layerId || 0) + 1, type, content, size, color: '#ffffff', left: 50, top: 50 }
    this.layerId = selected.id
    this.setData({ layers: this.data.layers.concat(selected), selected })
  },

  updateLayer(patch) {
    if (!this.data.selected) return
    const selected = { ...this.data.selected, ...patch }
    const index = this.data.layers.findIndex(item => item.id === selected.id)
    if (index >= 0) this.setData({ [`layers[${index}]`]: selected, selected })
  },

  onText(event) { this.updateLayer({ content: event.detail.value }) },
  onColor(event) { this.updateLayer({ color: event.currentTarget.dataset.color }) },
  onSize(event) { this.updateLayer({ size: event.detail.value }) },
  deleteLayer() {
    if (!this.data.selected) return
    this.setData({ layers: this.data.layers.filter(item => item.id !== this.data.selected.id), selected: null })
  },

  startDrag(event) {
    if (this.data.saving) return
    const selected = this.data.layers.find(item => item.id === Number(event.currentTarget.dataset.id))
    const touch = event.touches[0]
    if (!selected || !touch) return
    this.drag = { left: selected.left, top: selected.top, x: touch.clientX, y: touch.clientY }
    this.setData({ selected, panel: selected.type })
  },

  moveDrag(event) {
    const touch = event.touches[0]
    const drag = this.drag
    if (!drag || !touch || !this.data.previewWidth || !this.data.previewHeight) return
    this.updateLayer({
      left: photo.clamp(drag.left + (touch.clientX - drag.x) / this.data.previewWidth * 100, 0, 100),
      top: photo.clamp(drag.top + (touch.clientY - drag.y) / this.data.previewHeight * 100, 0, 100)
    })
  },

  endDrag() { this.drag = null },

  async onSave() {
    if (this.data.saving || this.data.picking) return
    if (this.data.images.length !== this.data.count) {
      toast(this.data.count === 1 ? '请先选择照片' : `请选择 ${this.data.count} 张照片`)
      return
    }
    this.setData({ saving: true })
    try {
      const path = await this.exportImage()
      try {
        await new Promise((resolve, reject) => wx.saveImageToPhotosAlbum({ filePath: path, success: resolve, fail: reject }))
      } catch (error) {
        this.handleAlbumError(error)
        return
      }
      const complete = await this.keepWork(path)
      if (complete) wx.showToast({ title: '已保存到相册', icon: 'success' })
      else toast('已保存到相册，本地作品记录未完成')
    } catch (error) {
      toast('图片导出失败，请重试')
    } finally {
      this.setData({ saving: false })
    }
  },

  handleAlbumError(error) {
    if (/cancel/i.test(error.errMsg || '')) return
    const guide = () => wx.showModal({
      title: '需要相册权限', content: '允许保存到相册后，请返回再点一次保存。', confirmText: '去设置',
      success: result => { if (result.confirm) wx.openSetting({}) }
    })
    if (/auth deny|auth denied|authorize.*fail|permission/i.test(error.errMsg || '')) return guide()
    wx.getSetting({
      success: result => result.authSetting['scope.writePhotosAlbum'] === false ? guide() : toast('保存到相册失败'),
      fail: () => toast('保存到相册失败')
    })
  },

  async keepWork(path) {
    const { filter, ratio } = this.data
    let work
    try {
      work = await wallpaper.persistWork(path, { title: this.title, filter, ratio })
    } catch (error) {}
    try {
      wallpaper.recordSaved({ type: 'work', title: this.title, workId: work ? work.id : '' })
      return Boolean(work)
    } catch (error) { return false }
  },

  async exportImage() {
    const canvas = await new Promise((resolve, reject) => this.createSelectorQuery().select('#export-canvas')
      .fields({ node: true }).exec(result => result[0] && result[0].node ? resolve(result[0].node) : reject(new Error('Canvas unavailable'))))
    const { images, filter, filterStyle, adjustments, frame, layers, count, gap, radius, crop } = this.data
    const { width, height } = this.exportSize()
    canvas.width = width
    canvas.height = height
    try {
      const context = canvas.getContext('2d')
      const loaded = await Promise.all(images.map(image => loadCanvasImage(canvas, image.src)))
      const activeFilter = filter !== 'original' || Object.values(adjustments).some(Boolean)
      let nativeFilter = false
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
      if (activeFilter && typeof context.filter === 'string') {
        try {
          context.filter = filterStyle
          nativeFilter = context.filter !== 'none'
        } catch (error) { nativeFilter = false }
      }
      photo.getCollageLayout(count, width, height, gap, radius).forEach((cell, index) => {
        const image = loaded[index]
        const region = photo.getCrop(image.width || images[index].width, image.height || images[index].height, cell.width, cell.height, count === 1 ? crop : undefined)
        context.save()
        if (cell.radius) { photo.roundedRect(context, cell); context.clip() }
        context.drawImage(image, region.x, region.y, region.width, region.height, cell.x, cell.y, cell.width, cell.height)
        context.restore()
      })
      if (nativeFilter) context.filter = 'none'
      if (activeFilter && !nativeFilter) {
        try {
          const settings = photo.composeFilter(filter, adjustments)
          photo.getCollageLayout(count, width, height, gap, radius).forEach(cell => {
            const left = Math.ceil(cell.x), top = Math.ceil(cell.y)
            const pixelWidth = Math.floor(cell.x + cell.width) - left, pixelHeight = Math.floor(cell.y + cell.height) - top
            if (pixelWidth <= 0 || pixelHeight <= 0) return
            const pixels = context.getImageData(left, top, pixelWidth, pixelHeight)
            photo.applyPixelFilter(pixels.data, settings)
            if (cell.radius) {
              for (let py = 0; py < pixels.height; py++) for (let px = 0; px < pixels.width; px++) {
                const dx = Math.max(0, cell.radius - Math.min(px + left - cell.x, cell.x + cell.width - px - left))
                const dy = Math.max(0, cell.radius - Math.min(py + top - cell.y, cell.y + cell.height - py - top))
                if (dx * dx + dy * dy >= cell.radius * cell.radius) pixels.data.fill(255, (py * pixels.width + px) * 4, (py * pixels.width + px) * 4 + 3)
              }
            }
            context.putImageData(pixels, left, top)
          })
        } catch (error) { throw new Error('Filter export unavailable') }
      }
      const unit = Math.min(width, height)
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      photo.drawFrame(context, frame.id, width, height)
      layers.forEach(layer => {
        if (!layer.content) return
        context.font = `${unit * layer.size / 100}px sans-serif`
        context.fillStyle = layer.color
        context.fillText(layer.content, width * layer.left / 100, height * layer.top / 100)
      })
      return await new Promise((resolve, reject) => wx.canvasToTempFilePath({
        canvas, fileType: 'jpg', quality: 0.94, destWidth: width, destHeight: height,
        success: result => resolve(result.tempFilePath), fail: reject
      }, this))
    } finally {
      canvas.width = 1
      canvas.height = 1
    }
  }
})
