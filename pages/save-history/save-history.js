const data = require('../../utils/wallpaper-data')

function formatTime(time) {
  const date = new Date(Number(time))
  if (!time || Number.isNaN(date.getTime())) return ''
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

Page({
  data: { items: [] },

  onShow() {
    const works = new Map(data.works().map(work => [work.id, work]))
    const items = data.history().map((record, index) => {
      const isWallpaper = record.type === 'wallpaper'
      const wallpaper = isWallpaper && record.id ? data.byId(record.id) : null
      const work = !isWallpaper && works.get(record.workId)
      return {
        key: record.logId || `history-${index}`,
        wallpaperId: isWallpaper ? record.id : '',
        type: isWallpaper ? '壁纸' : '修图作品',
        title: record.title || (isWallpaper ? '壁纸' : '修图作品'),
        thumb: isWallpaper ? record.thumb || (wallpaper && wallpaper.thumb) || '' : (work && work.path) || '',
        time: formatTime(record.time)
      }
    })
    this.setData({ items })
  },

  onOpenWallpaper(event) {
    const id = event.currentTarget.dataset.id
    if (id) wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + encodeURIComponent(id) })
  },

  goFeatured() { wx.switchTab({ url: '/pages/wallpaper/wallpaper' }) }
})
