const { FILTERS, FRAMES, composeFilter, filterCss } = require('../../utils/photo-editor')

Page({
  data: {
    navHeight: 84,
    tools: [
      { id: 'quick', title: '一键修图', subtitle: '一键清新，好看不费力', icon: '🪄', theme: 'green' },
      { id: 'frame', title: '头像挂件', subtitle: '给头像加点可爱', icon: '🌸', theme: 'pink' },
      { id: 'collage', title: '拼图', subtitle: '把喜欢的瞬间拼在一起', icon: '▦', theme: 'purple' },
      { id: 'chat', title: '聊天背景', subtitle: '换一张专属聊天背景', icon: '◫', theme: 'blue' }
    ],
    filters: FILTERS.filter(item => item.id !== 'original').map(item => ({
      ...item, style: filterCss(composeFilter(item.id))
    })),
    frames: FRAMES.filter(item => item.id !== 'none')
  },

  onLoad() {
    const menu = wx.getMenuButtonBoundingClientRect()
    if (menu.bottom) this.setData({ navHeight: menu.bottom + 8 })
  },

  onShow() {
    const tab = this.getTabBar && this.getTabBar()
    if (tab) tab.setData({ selected: 2 })
  },

  onTool(event) {
    const presets = {
      quick: { filter: 'fresh', panel: 'filter' },
      frame: { ratio: 'square', panel: 'frame' },
      collage: { ratio: 'square', panel: 'collage' },
      chat: { ratio: 'chat', panel: 'crop' }
    }
    this.choose(presets[event.currentTarget.dataset.id])
  },

  onFilter(event) {
    this.choose({ filter: event.currentTarget.dataset.id, panel: 'filter' })
  },

  onFrame(event) {
    this.choose({ frame: event.currentTarget.dataset.id, ratio: 'square', panel: 'frame' })
  },

  choose(preset) {
    if (!preset || this._choosing) return
    this._choosing = true
    if (preset.panel === 'collage') {
      wx.navigateTo({
        url: '/pages/photo-editor/photo-editor?panel=collage&ratio=square',
        complete: () => { this._choosing = false }
      })
      return
    }
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: result => {
        const file = result.tempFiles[0]
        if (!file) return
        const params = { ...preset, src: file.tempFilePath }
        const query = Object.keys(params).map(key => `${key}=${encodeURIComponent(params[key])}`).join('&')
        wx.navigateTo({ url: '/pages/photo-editor/photo-editor?' + query })
      },
      fail: error => {
        if (!/cancel/i.test(error.errMsg || '')) wx.showToast({ title: '无法选图，请检查权限', icon: 'none' })
      },
      complete: () => { this._choosing = false }
    })
  }
})
