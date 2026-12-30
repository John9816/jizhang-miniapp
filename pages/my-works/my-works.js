const data = require('../../utils/wallpaper-data')

Page({
  data: { items: [], savingId: '' },

  onShow() { this.refresh() },

  refresh() { this.setData({ items: data.works() }) },

  onPreview(event) {
    const current = event.currentTarget.dataset.path
    if (current) wx.previewImage({ current, urls: this.data.items.map(item => item.path).filter(Boolean) })
  },

  onRemove(event) {
    const id = event.currentTarget.dataset.id
    if (this.data.savingId === id) return
    wx.showModal({
      title: '删除作品？', content: '只删除小程序里的作品，不影响已保存到相册的图片。', confirmText: '删除',
      success: result => {
        if (!result.confirm) return
        try { data.removeWork(id); this.refresh() } catch (error) {
          wx.showToast({ title: '删除失败，请重试', icon: 'none' })
        }
      }
    })
  },

  onSave(event) {
    if (this.data.savingId) return
    const item = this.data.items.find(work => work.id === event.currentTarget.dataset.id)
    if (!item || !item.path) return
    this.setData({ savingId: item.id })
    wx.saveImageToPhotosAlbum({
      filePath: item.path,
      success: () => {
        let logged = true
        try { data.recordSaved({ type: 'work', title: item.title || '修图作品', workId: item.id }) } catch (error) { logged = false }
        wx.showToast({ title: logged ? '已保存到相册' : '已保存，历史记录失败', icon: logged ? 'success' : 'none' })
      },
      fail: error => {
        const message = error.errMsg || ''
        if (/cancel/i.test(message)) return
        if (/auth|permission/i.test(message)) {
          wx.showModal({ title: '需要相册权限', content: '请在设置中允许保存到相册，再返回重试。', confirmText: '去设置', success: result => { if (result.confirm) wx.openSetting() } })
        } else wx.showToast({ title: '保存失败，请重试', icon: 'none' })
      },
      complete: () => this.setData({ savingId: '' })
    })
  },

  goRetouch() { wx.switchTab({ url: '/pages/photo-home/photo-home' }) }
})
