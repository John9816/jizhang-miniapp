const data = require('../../utils/wallpaper-data')

function localPath(src) {
  if (!/^https?:/.test(src)) return Promise.resolve(src)
  return new Promise((resolve, reject) => wx.downloadFile({ url: src, success: result => {
    if (result.statusCode === 200 && result.tempFilePath) resolve(result.tempFilePath)
    else reject(new Error('Download failed'))
  }, fail: reject }))
}

Page({
  data: { id: '', title: '专辑', date: '', cover: '', items: [], loading: true, hasMore: false, saving: false, progress: 0, total: 0 },
  onLoad(query = {}) {
    this.setData({ id: decodeURIComponent(query.id || '') })
    this.load()
  },
  onUnload() { this.closed = true },
  async load() {
    if (!this.data.id) return this.setData({ loading: false })
    let page = 1, more = false, items = [], album
    do {
      const result = await new Promise(resolve => data.apiList({ album: this.data.id, tab: 'latest', page, size: 60 }, resolve))
      if (this.closed) return
      items = items.concat(result.items)
      album = album || result.album
      more = result.hasMore && result.items.length > 0
      page++
    } while (more)
    const first = items[0] || {}
    const title = album?.title || first.series || first.title || '专辑'
    this.setData({ items, title, cover: album?.cover || first.thumb || '', date: album?.date || first.date || '', total: items.length, loading: false })
    wx.setNavigationBarTitle({ title })
  },
  onTap(event) { wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + encodeURIComponent(event.currentTarget.dataset.id) }) },
  async onSaveAll() {
    const { items, saving } = this.data
    if (saving || !items.length) return
    this.setData({ saving: true, progress: 0 })
    let saved = 0, failed = 0
    try {
      for (const item of items) {
        if (this.closed) return
        try {
          const filePath = await localPath(item.full)
          if (this.closed) return
          await new Promise((resolve, reject) => wx.saveImageToPhotosAlbum({ filePath, success: resolve, fail: reject }))
          saved++
          try { data.recordSaved({ type: 'wallpaper', id: item.id, title: item.title }) } catch (error) {}
          data.reportStat(item.id, 'save')
        } catch (error) {
          const message = String(error.errMsg || '')
          if (/cancel/i.test(message)) break
          if (/auth|permission/i.test(message)) {
            wx.showModal({ title: '需要相册权限', content: `已保存 ${saved} 张。请允许保存到相册后重试。`, confirmText: '去设置', success: result => { if (result.confirm) wx.openSetting({}) } })
            return
          }
          failed++
        }
        if (!this.closed) this.setData({ progress: saved + failed })
      }
      if (!this.closed) wx.showToast({ title: `已保存 ${saved} 张${failed ? '，失败 ' + failed + ' 张' : ''}`, icon: saved === items.length ? 'success' : 'none' })
    } finally { if (!this.closed) this.setData({ saving: false }) }
  },
  onShareAppMessage() { return { title: this.data.title + '｜早一步壁纸', path: '/pages/album/album?id=' + encodeURIComponent(this.data.id), imageUrl: this.data.cover } },
  onShareTimeline() { return { title: this.data.title + '｜早一步壁纸', query: 'id=' + encodeURIComponent(this.data.id), imageUrl: this.data.cover } }
})
