const wallpaper = require('../../utils/wallpaper-data')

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
    headerTop: 80, avatar: BRAND_AVATAR, nickname: DEFAULT_NAME,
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
    this.setData({ avatar: this.profile.avatar || BRAND_AVATAR, nickname: this.profile.nickname || DEFAULT_NAME })
  },

  onShow() {
    const tab = this.getTabBar && this.getTabBar()
    if (tab) tab.setData({ selected: 3 })
    const counts = { favorites: wallpaper.favoriteCount(), history: wallpaper.history().length, works: wallpaper.works().length }
    this.setData({ counts, stats: this.data.stats.map(item => ({ ...item, count: counts[item.id] })) })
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

  onChooseAvatar(event) {
    const path = event.detail.avatarUrl
    if (!path || this.data.savingAvatar) return
    const fs = wx.getFileSystemManager()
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

  onNickname(event) {
    const nickname = (event.detail.value || '').trim().slice(0, 24) || DEFAULT_NAME
    if (!this.updateProfile({ nickname })) this.setData({ nickname: this.profile.nickname || DEFAULT_NAME })
  },

  onNavigate(event) {
    const url = LINKS[event.currentTarget.dataset.id]
    if (url) wx.navigateTo({ url })
  },

  onAbout() {
    wx.showModal({ title: DEFAULT_NAME, content: '每天精选壁纸，发现更多美。修图与个人资料均保存在本机。', showCancel: false })
  },

  onCopyMp() {
    wx.setClipboardData({ data: '早一步信息差', success: () => wx.showToast({ title: '已复制，去微信搜公众号', icon: 'none' }) })
  },

  onShareAppMessage() { return { title: '早一步壁纸｜每天9张新图', path: '/pages/wallpaper/wallpaper' } },
  onShareTimeline() { return { title: '早一步壁纸｜每天9张新图' } }
})
