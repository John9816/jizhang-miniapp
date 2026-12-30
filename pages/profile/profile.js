const wallpaper = require('../../utils/wallpaper-data')
const auth = require('../../utils/auth')

const PROFILE_KEY = 'wallpaper_profile_v1'
const DEFAULT_NAME = '早一步壁纸'
const BRAND_AVATAR = '/design/icon-144.png'
const LINKS = {
  favorites: '/pages/favorites/favorites',
  history: '/pages/save-history/save-history',
  works: '/pages/my-works/my-works',
  tools: '/pages/tools/tools'
}

Page({
  data: {
    headerTop: 80, avatar: BRAND_AVATAR, nickname: DEFAULT_NAME, loggedIn: false, loggingIn: false, savingProfile: false,
    stats: [
      { id: 'favorites', title: '我的收藏', count: 0 },
      { id: 'history', title: '保存历史', count: 0 },
      { id: 'works', title: '我的作品', count: 0 }
    ],
    menus: [
      { id: 'favorites', title: '我的喜欢', icon: '♡' },
      { id: 'history', title: '保存历史', icon: '◷' },
      { id: 'works', title: '我的作品', icon: '▧' },
      { id: 'tools', title: '实用工具', icon: '♧' }
    ]
  },

  onLoad() {
    const menu = wx.getMenuButtonBoundingClientRect()
    if (menu.bottom) this.setData({ headerTop: menu.bottom + 12 })
    try { this.profile = wx.getStorageSync(PROFILE_KEY) || {} } catch (error) { this.profile = {} }
    this.refresh()
  },

  onShow() {
    const tab = this.getTabBar && this.getTabBar()
    if (tab) tab.setData({ selected: 3 })
    this.refresh()
    if (auth.session()) auth.sync().then(() => this.refresh())
  },

  refresh() {
    const current = auth.session()
    const profile = current ? current.user : this.profile || {}
    const counts = { favorites: wallpaper.favoriteCount(), history: wallpaper.history().length, works: wallpaper.works().length }
    this.setData({ loggedIn: !!current, avatar: profile.avatar || BRAND_AVATAR, nickname: profile.nickname || DEFAULT_NAME, counts, stats: this.data.stats.map(item => ({ ...item, count: counts[item.id] })) })
  },

  async onLogin() {
    if (this.data.loggingIn) return
    this.setData({ loggingIn: true })
    try {
      const result = await auth.login()
      if (result.mode === 'online' && !result.synced) wx.showToast({ title: '已登录，数据稍后同步', icon: 'none' })
      this.refresh()
    } finally { this.setData({ loggingIn: false }) }
  },

  onLogout() {
    if (this.data.savingProfile) return
    auth.logout()
    this.refresh()
  },

  async updateAccount(patch) {
    try { await auth.updateProfile(patch) }
    catch (error) { wx.showToast({ title: '资料同步失败，请重试', icon: 'none' }) }
    finally { this.refresh() }
  },

  updateProfile(patch) {
    const profile = { ...this.profile, ...patch }
    try { wx.setStorageSync(PROFILE_KEY, profile) } catch (error) {
      wx.showToast({ title: '资料未保存，请重试', icon: 'none' })
      return false
    }
    this.profile = profile
    this.setData({ avatar: profile.avatar || BRAND_AVATAR, nickname: profile.nickname || DEFAULT_NAME })
    return true
  },

  async onChooseAvatar(event) {
    const path = event.detail.avatarUrl
    if (!path || this.data.savingAvatar || this.data.savingProfile) return
    const fs = wx.getFileSystemManager()
    if (auth.session()) {
      this.setData({ savingProfile: true })
      try {
        let source = path
        if (wx.compressImage) source = await new Promise(resolve => wx.compressImage({ src: path, quality: 65, compressedWidth: 320, compressedHeight: 320, success: result => resolve(result.tempFilePath), fail: () => resolve(path) }))
        const bytes = await new Promise((resolve, reject) => fs.readFile({ filePath: source, encoding: 'base64', success: result => resolve(result.data), fail: reject }))
        if (bytes.length > 179900) throw new Error('Avatar too large')
        const format = bytes.startsWith('iVBOR') ? 'png' : bytes.startsWith('UklGR') ? 'webp' : 'jpeg'
        await this.updateAccount({ avatar: `data:image/${format};base64,${bytes}` })
      } catch (error) { wx.showToast({ title: '头像无法同步，请换一张试试', icon: 'none' }) }
      finally { this.setData({ savingProfile: false }) }
      return
    }
    this.setData({ savingAvatar: true })
    fs.saveFile({
      tempFilePath: path,
      success: result => {
        const previous = this.profile.avatar
        if (this.updateProfile({ avatar: result.savedFilePath })) {
          if (previous && previous !== result.savedFilePath) fs.removeSavedFile({ filePath: previous })
        } else fs.removeSavedFile({ filePath: result.savedFilePath })
      },
      fail: () => wx.showToast({ title: '头像保存失败，请重试', icon: 'none' }),
      complete: () => this.setData({ savingAvatar: false })
    })
  },

  async onNickname(event) {
    const nickname = (event.detail.value || '').trim().slice(0, 24) || DEFAULT_NAME
    if (auth.session()) {
      if (this.data.savingProfile || nickname === this.data.nickname) return
      this.setData({ savingProfile: true })
      try { await this.updateAccount({ nickname }) }
      finally { this.setData({ savingProfile: false }) }
      return
    }
    if (!this.updateProfile({ nickname })) this.setData({ nickname: this.profile.nickname || DEFAULT_NAME })
  },

  onNavigate(event) {
    const url = LINKS[event.currentTarget.dataset.id]
    if (url) wx.navigateTo({ url })
  },

  onAbout() {
    wx.showModal({ title: DEFAULT_NAME, content: '修图照片仅在本机处理。微信登录后同步头像、昵称、收藏、保存记录及作品信息，不上传作品图片。', showCancel: false })
  },

  onCopyMp() {
    wx.setClipboardData({ data: '早一步信息差', success: () => wx.showToast({ title: '已复制，去微信搜公众号', icon: 'none' }) })
  },

  onShareAppMessage() { return { title: '早一步壁纸｜每天9张新图', path: '/pages/wallpaper/wallpaper' } },
  onShareTimeline() { return { title: '早一步壁纸｜每天9张新图' } }
})
