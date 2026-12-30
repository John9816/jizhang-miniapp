const wallpaper = require('./wallpaper-data')
const apiBase = (require('../config').wallpaper || {}).apiBase
const KEY = 'wallpaper_session_v1'
const LOCAL_MESSAGE = '登录暂未开通，已使用本地模式'
let revision = 0
let pendingSync
let pendingLogin

function session() {
  try {
    const value = wx.getStorageSync(KEY)
    if (value && value.token && value.expiresAt > Date.now()) return value
  } catch (error) {}
  return null
}

function request(path, method, data, token) {
  return new Promise((resolve, reject) => wx.request({
    url: apiBase + path, method, data, timeout: 10000,
    header: { 'content-type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    success(result) {
      if (result.statusCode === 401 && token && session()?.token === token) wx.removeStorageSync(KEY)
      if (result.statusCode >= 200 && result.statusCode < 300 && result.data && result.data.code === 0) resolve(result.data.data)
      else reject(new Error(result.data?.error || 'Request failed'))
    },
    fail: reject
  }))
}

function sync() {
  const current = session()
  if (!current) return Promise.resolve(false)
  if (pendingSync?.token === current.token) return pendingSync.promise
  const job = { token: current.token }
  job.promise = (async () => {
    do {
      const sentRevision = revision
      const result = await request('/sync', 'POST', wallpaper.syncSnapshot(), job.token)
      if (session()?.token !== job.token) return false
      if (sentRevision === revision) { wallpaper.applySync(result); return true }
    } while (true)
  })().catch(() => false).finally(() => { if (pendingSync === job) pendingSync = null })
  pendingSync = job
  return job.promise
}

function login() {
  if (pendingLogin) return pendingLogin
  pendingLogin = (async () => {
    try {
      const { code } = await new Promise((resolve, reject) => wx.login({ success: resolve, fail: reject }))
      if (!code) throw new Error('No login code')
      const result = await request('/auth/login', 'POST', { code })
      if (!result?.token || !result.user || !result.expiresAt) throw new Error('Invalid session')
      wx.setStorageSync(KEY, result)
      const synced = await sync()
      if (!session()) throw new Error('Inactive session')
      return { mode: 'online', user: result.user, synced }
    } catch (error) {
      wx.showToast({ title: LOCAL_MESSAGE, icon: 'none' })
      return { mode: 'local' }
    }
  })().finally(() => { pendingLogin = null })
  return pendingLogin
}

async function updateProfile(patch) {
  const current = session()
  if (!current) return null
  const { user } = await request('/auth/profile', 'POST', patch, current.token)
  if (session()?.token !== current.token) return null
  wx.setStorageSync(KEY, { ...current, user })
  return user
}

function logout() {
  const current = session()
  wx.removeStorageSync(KEY)
  if (current) return request('/auth/logout', 'POST', {}, current.token).catch(() => {})
  return Promise.resolve()
}

wallpaper.onSyncChange(() => { revision++; sync() })

module.exports = { login, session, sync, updateProfile, logout, LOCAL_MESSAGE }
