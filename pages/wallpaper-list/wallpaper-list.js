const data = require('../../utils/wallpaper-data')

Page({
  data: { title: '壁纸', params: {}, items: [], loading: true, hasMore: true, page: 1 },
  onLoad(query = {}) {
    const params = { tab: query.tab || 'latest' }
    for (const key of ['entry', 'cat', 'tag', 'album']) if (query[key]) params[key] = decodeURIComponent(query[key])
    const title = query.title ? decodeURIComponent(query.title) : data.catName(params.cat) || params.tag || ({ albums: '主题套图', pair: '天生一对' }[params.tab]) || '壁纸'
    this.setData({ title, params })
    wx.setNavigationBarTitle({ title })
    this.load()
  },
  load() {
    if (this.loading || !this.data.hasMore) return
    this.loading = true
    const { params, page } = this.data
    this.setData({ loading: true })
    data.apiList({ ...params, page, size: 30 }, result => {
      this.loading = false
      this.setData({ items: this.data.items.concat(result.items), page: page + 1, hasMore: result.hasMore, loading: false })
    })
  },
  onReachBottom() { this.load() },
  onTap(event) { wx.navigateTo({ url: '/pages/wallpaper-detail/wallpaper-detail?id=' + encodeURIComponent(event.currentTarget.dataset.id) }) },
  onAlbum(event) { wx.navigateTo({ url: '/pages/album/album?id=' + encodeURIComponent(event.currentTarget.dataset.id) }) },
  onShareAppMessage() {
    const params = { ...this.data.params, title: this.data.title }
    const query = Object.keys(params).map(key => key + '=' + encodeURIComponent(params[key])).join('&')
    return { title: this.data.title + '｜早一步壁纸', path: '/pages/wallpaper-list/wallpaper-list?' + query }
  }
})
