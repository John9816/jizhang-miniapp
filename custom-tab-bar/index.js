const tabs = [
  { path: '/pages/wallpaper/wallpaper', name: '精选', icon: 'home' },
  { path: '/pages/wallpaper-search/wallpaper-search', name: '搜索', icon: 'search' },
  { path: '/pages/photo-home/photo-home', name: '修图', icon: 'magic' },
  { path: '/pages/profile/profile', name: '我的', icon: 'profile' }
]

Component({
  data: { tabs, selected: 0, hidden: false },
  methods: {
    onTab(event) {
      const index = Number(event.currentTarget.dataset.index)
      const tab = tabs[index]
      if (!tab || this._navigating || index === this.data.selected) return
      this._navigating = true
      wx.switchTab({ url: tab.path, complete: () => { this._navigating = false } })
    }
  }
})
