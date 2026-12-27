Component({
  data: { selected: 0, hidden: false },
  methods: {
    onTab(e) {
      var path = e.currentTarget.dataset.path
      var selected = { '/pages/wallpaper/wallpaper': 0, '/pages/tools/tools': 1, '/pages/favorites/favorites': 2, '/pages/profile/profile': 3 }
      if (this._navigating || selected[path] === this.data.selected || selected[path] === undefined) return
      this._navigating = true
      wx.switchTab({ url: path, complete: () => { this._navigating = false } })
    }
  }
})
