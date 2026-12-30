const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { createWorker, code2session } = require('../cloudflare/wallpaper-api/worker.js')
const photo = require('../utils/photo-editor')

function database(legacy = false) {
  const sqlite = new DatabaseSync(':memory:')
  let schema = fs.readFileSync(path.join(__dirname, '../cloudflare/wallpaper-api/schema.sql'), 'utf8')
  if (legacy) schema = schema.split('CREATE TABLE IF NOT EXISTS users')[0].replace("type TEXT DEFAULT 'wallpaper',pair_group TEXT,featured INTEGER DEFAULT 0,", '')
  sqlite.exec(schema)
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => ({ meta: sqlite.prepare(sql).run(...args) })
  })
  return { sqlite, db: { prepare, batch: async statements => Promise.all(statements.map(statement => statement.run())) } }
}

async function call(worker, env, route, options = {}) {
  const headers = { ...options.headers }
  if (options.token) headers.authorization = 'Bearer ' + options.token
  const response = await worker.fetch(new Request('https://example.test/wallpaper-api' + route, {
    method: options.method || (options.payload ? 'POST' : 'GET'), headers,
    body: options.payload ? JSON.stringify(options.payload) : undefined
  }), env)
  return { status: response.status, cache: response.headers.get('cache-control'), ...(await response.json()) }
}

function image(id, fields = {}) {
  return { id, cat: 'scene', date: '2026-12-30', title: id, series: '风景 · 第2期', thumb: `/t/${id}.jpg`, full: `/f/${id}.jpg`, ...fields }
}

test('legacy D1 migration, list tabs, real entry counts, search and pair detail', async () => {
  const { sqlite, db } = database(true)
  sqlite.exec("INSERT INTO wallpapers (id,date) VALUES ('legacy','2026-01-01')")
  const env = { DB: db, ADMIN_KEY: 'test' }
  const worker = createWorker()
  const wallpapers = [
    image('scenery-01', { featured: 4, date: '2026-12-28', tags: ['晚霞', '山川'] }),
    image('scenery-03', { featured: 4, date: '2026-12-28', tags: ['晚霞'] }),
    image('car-03', { cat: 'car', type: 'chat-bg', tags: ['名车'] }),
    image('avatar-04', { cat: 'cute', type: 'avatar' }),
    image('love-05', { cat: 'creative', type: 'pair', pair_group: 'heart' }),
    image('love-06', { cat: 'creative', type: 'pair', pair_group: 'heart' }),
    image('solo-07', { type: 'pair', pair_group: ' ' }),
    image('message-09', { cat: 'text' })
  ]
  assert.equal((await call(worker, env, '/admin/import', { payload: { items: wallpapers } })).status, 401)
  const imported = await call(worker, env, '/admin/import', { headers: {'x-admin-key': 'test'}, payload: { items: wallpapers } })
  assert.equal(imported.data?.total, 9, JSON.stringify(imported))
  const request = route => call(worker, env, route).then(result => {
    assert.equal(result.status, 200, JSON.stringify(result)); return result.data
  })
  sqlite.exec("UPDATE wallpapers SET views=300 WHERE id='scenery-03'")
  assert.equal((await request('/detail?id=legacy')).item.type, 'wallpaper')
  assert.deepEqual((await request('/home')).entries.map(entry => entry.count), [1,1,0,0])
  assert.deepEqual((await request('/list?entry=chat-bg&size=1')).items.map(item => item.id), ['car-03'])
  assert.equal((await request('/list?entry=emoji')).total, 0)
  const featured = await request('/list?tab=featured')
  assert.deepEqual(featured.items.slice(0, 2).map(item => item.id), ['scenery-03','scenery-01'])
  assert.notDeepEqual(featured.items.map(item => item.id), (await request('/list?tab=latest')).items.map(item => item.id))
  assert.equal((await request('/list?page=2&size=1')).items[0].id, 'scenery-01')
  const { items: [album] } = await request('/list?tab=albums&cat=scene&size=1')
  assert.deepEqual([album.type, album.cover, album.count, album.title, album.date], ['album','/t/solo-07.jpg',1,'风景 · 第2期','2026-12-30'])
  assert.equal((await request('/list?album=2026-12-28-scene-2')).album.cover, '/t/scenery-01.jpg')
  const pairs = await request('/list?tab=pair&size=1')
  assert.equal(pairs.total, 1)
  assert.equal(pairs.items[0].pairGroup, 'heart')
  assert.deepEqual(pairs.items[0].items.map(item => item.id), ['love-05','love-06'])
  assert.equal((await request('/detail?id=love-06')).item.pairMate.id, 'love-05')
  assert.deepEqual((await request('/detail?id=scenery-01')).item.tags, ['山川','晚霞'])
  assert.equal((await request('/list?tab=lockscreen')).items[0].id, 'message-09')
  assert.equal((await request('/list?tag=' + encodeURIComponent('晚霞'))).total, 2)
  assert.equal((await request('/search?q=' + encodeURIComponent('晚霞 山川'))).items[0].id, 'scenery-01')
  assert.equal((await request('/search?q=' + encodeURIComponent('文字控'))).items[0].id, 'message-09')
  const suggestions = await request('/search')
  assert.equal(suggestions.hotTags.find(tag => tag.name === '晚霞').count, 2)
  assert.deepEqual(suggestions.categories.map(category => category.name).sort(), ['创意','名车','文字控','清新可爱','风景'].sort())
  sqlite.close()
})

test('WeChat exchange mock, expiring sessions, profile and idempotent user-scoped sync', async () => {
  const { sqlite, db } = database()
  const env = { DB: db }
  const worker = createWorker((code, secret) => code2session(code, secret, async url => {
    assert.equal(url.hostname, 'api.weixin.qq.com')
    assert.equal(url.searchParams.get('appid'), 'wx92b3263b1f46227e')
    assert.equal(url.searchParams.get('secret'), 'test-secret')
    return { ok: true, json: async () => ({ openid: 'mock-' + url.searchParams.get('js_code') }) }
  }))
  const request = (route, options) => call(worker, env, route, options)
  assert.equal((await request('/auth/login', {payload:{code:'first'}})).error, 'WX_APP_SECRET_NOT_CONFIGURED')
  assert.equal((await request('/sync')).status, 401)
  env.WX_APP_SECRET = 'test-secret'
  const result = await request('/auth/login', {payload:{code:'first', nickname:'用户'}})
  assert.equal(result.cache, 'no-store')
  const { token, user, expiresAt } = result.data
  assert.deepEqual(user, { nickname: '用户', avatar: '' })
  assert.ok(expiresAt - Date.now() > 6 * 86400000)
  assert.match(sqlite.prepare('SELECT openid_hash FROM users').get().openid_hash, /^[a-f0-9]{64}$/)
  assert.notEqual(sqlite.prepare('SELECT token_hash FROM sessions').get().token_hash, token)
  const avatar = 'data:image/png;base64,aGVsbG8='
  assert.deepEqual((await request('/auth/profile', { token, payload: { avatar, nickname:'新昵称' } })).data.user, { avatar, nickname:'新昵称' })
  const payload = { favs:['old', {id:'fav', updatedAt:20}], saves:[{logId:'save-1',time:1}], works:[{id:'work-1',title:'作品',time:5}] }
  const original = await request('/sync', { token, payload })
  assert.deepEqual(original.data, (await request('/sync', {token,payload})).data)
  assert.equal((await request('/sync', {token,payload:{works:[{id:'private', path:'/local/file'}]}})).status, 400)
  await request('/sync', { token, payload: { favs:[{id:'fav',deleted:true,updatedAt:21},'new'] } })
  await request('/sync', { token, payload })
  assert.equal((await request('/sync', {token})).data.favs[0].deleted, true)
  const other = (await request('/auth/login', {payload:{code:'other'}})).data.token
  assert.deepEqual((await request('/sync', {token:other})).data, {favs:[],saves:[],works:[]})
  await request('/auth/logout', {token:other,payload:{}})
  assert.equal((await request('/sync', {token:other})).status, 401)
  sqlite.exec('UPDATE sessions SET expires_at=0')
  assert.equal((await request('/sync', {token})).status, 401)
  sqlite.close()
})

test('auth client falls back locally and merges local history, favorites and work metadata', async () => {
  const storage = new Map([
    ['wallpaper_favs', ['phone-fav']], ['wallpaper_save_history_v1', [{logId:'phone-save'}]],
    ['wallpaper_my_works_v1', [{id:'phone-work',path:'/local/private.jpg',title:'本机作品'}]]
  ])
  const toasts = []
  let configured = false
  global.wx = {
    getStorageSync: key => structuredClone(storage.get(key)), setStorageSync: (key, value) => storage.set(key, structuredClone(value)),
    removeStorageSync: key => storage.delete(key), login: ({success}) => success({code:'mock-code'}), showToast: ({title}) => toasts.push(title),
    request({url, data, header, success}) {
      if (url.endsWith('/auth/login')) {
        assert.equal(data.code, 'mock-code')
        return success(configured ? { statusCode:200,data:{code:0,data:{token:'mock-token', user:{nickname:'用户'}, expiresAt:Date.now()+60000}} } : {statusCode:503,data:{code:503,error:'WX_APP_SECRET_NOT_CONFIGURED'}})
      }
      assert.equal(header.Authorization, 'Bearer mock-token')
      if (url.endsWith('/sync')) {
        assert.deepEqual(data.favs, [{id:'phone-fav'}])
        assert.equal(data.works[0].path, undefined)
        return success({ statusCode:200,data:{code:0,data:{ favs:[...data.favs,'cloud-fav'],saves:[...data.saves,{logId:'cloud-save'}],works:[...data.works,{id:'cloud-work'}] }} })
      }
      success({statusCode:200,data:{code:0,data:{}}})
    }
  }
  const auth = require('../utils/auth')
  assert.deepEqual(await auth.login(), {mode:'local'})
  assert.deepEqual(toasts, ['登录暂未开通，已使用本地模式'])
  assert.equal(auth.session(), null)
  configured = true
  assert.equal((await auth.login()).synced, true)
  assert.deepEqual(storage.get('wallpaper_favs'), ['phone-fav','cloud-fav'])
  assert.equal(storage.get('wallpaper_save_history_v1').length, 2)
  assert.equal(storage.get('wallpaper_my_works_v1')[0].path, '/local/private.jpg')
  assert.equal(storage.get('wallpaper_my_works_v1')[1].id, 'cloud-work')
  await auth.logout()
  assert.equal(auth.session(), null)
  assert.equal(storage.get('wallpaper_favs').length, 2)
  delete global.wx
})

test('photo presets, bounded crop, spaced layout, replacement and real Canvas frames', () => {
  assert.deepEqual(photo.TOOL_PRESETS.quick, {ratio:'wallpaper',filter:'fresh',panel:'crop'})
  assert.equal(photo.TOOL_PRESETS.frame.frame, 'flowers')
  assert.equal(photo.TOOL_PRESETS.chat.ratio, 'chat')
  const { count, gap, radius } = photo.TOOL_PRESETS.collage
  const [left, right] = photo.getCollageLayout(count, 200, 200, gap, radius)
  assert.equal(right.x - left.x - left.width, 6)
  assert.equal(right.radius, 6)
  const source = ['first', 'second']
  assert.deepEqual(photo.replaceCollageImage(source, 0, 'new', count), ['new','second'])
  assert.deepEqual(source, ['first','second'])
  assert.deepEqual(photo.getCrop(400,200,100,100,{zoom:2,x:1,y:0}), {x:300,y:0,width:100,height:100})
  const effects = new Set()
  for (const { id } of photo.FRAMES.filter(frame => frame.id !== 'none')) {
    const operations = []
    const ctx = new Proxy({}, { get: (_, method) => (...args) => operations.push([method,...args]) })
    assert.equal(photo.drawFrame(ctx, id, 100, 200), true)
    assert.ok(operations.some(([op]) => op === 'stroke' || op === 'fill'))
    effects.add(JSON.stringify(operations))
  }
  assert.ok(effects.size >= 8)
})
