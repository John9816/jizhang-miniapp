const prefix = '/wallpaper-api'
const names = { cat: '橘猫', pet: '萌宠', song: '宋式', scene: '风景', text: '文字控', cute: '清新可爱', creative: '创意', car: '名车' }
export function parseSeq(item) { const id = String(item.id || '').match(/(\d{2})$/); const title = String(item.title || '').match(/(\d+)\s*$/); return Number(id ? id[1] : title ? title[1] : 0) }
export function albumId(item) { const match = String(item.series || item.title || '').match(/第\s*(\d+)\s*期/); return String(item.date || '') + '-' + String(item.cat || '') + (match ? '-' + Number(match[1]) : '') }
export function extractTags(item) {
  const category = categoryName(item.cat)
  const text = [category, item.series, item.title].join(' ')
  const words = ['冬日','橘猫','柯基','宋式','冬至','雪','梅花','围炉','风景','文字控','清新可爱','创意','名车','山川','海边','日落','星空','复古','治愈','极简','花卉','情侣','动漫']
  const tags = Array.isArray(item.tags) ? item.tags : typeof item.tags === 'string' ? item.tags.split(/[,，]/) : [category, ...words.filter(word => text.includes(word))]
  return [...new Set(tags.map(tag => typeof tag === 'string' ? tag : tag?.name).filter(tag => typeof tag === 'string').map(tag => tag.trim().slice(0, 48)).filter(Boolean))].slice(0, 40)
}
function categoryName(id) { return Object.hasOwn(names, id) ? names[id] : id }
const cors = {'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,x-admin-key,authorization'}
const response = (data, status=200, cache=false) => new Response(JSON.stringify(status === 200 ? {code:0,data} : {code:status,...(typeof data === 'string' ? {message:data} : data)}), {status,headers:{...cors,'content-type':'application/json; charset=utf-8','cache-control':cache?'public, max-age=60':'no-store'}})
async function rows(db, sql, ...args) { return (await db.prepare(sql).bind(...args).all()).results || [] }
const entryTypes = [['chat-bg', '聊天背景', '💬'], ['avatar', '头像', '🙂'], ['emoji', '表情', '😀'], ['pendant', '头像挂件', '🎈']]
const wallpaperTypes = ['wallpaper', 'pair', ...entryTypes.map(([id]) => id)]
const migrations = new WeakMap()
function migrate(db) {
  if (!migrations.has(db)) migrations.set(db, (async () => {
    const columns = async () => (await rows(db, 'PRAGMA table_info(wallpapers)')).map(column => column.name)
    const existing = await columns()
    for (const [name, type] of Object.entries({type:"TEXT DEFAULT 'wallpaper'",pair_group:'TEXT',featured:'INTEGER DEFAULT 0'})) {
      if (existing.includes(name)) continue
      try { await db.prepare(`ALTER TABLE wallpapers ADD COLUMN ${name} ${type}`).run() }
      catch (error) { if (!(await columns()).includes(name)) throw error }
    }
    await db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,openid_hash TEXT NOT NULL UNIQUE,avatar TEXT NOT NULL DEFAULT '',nickname TEXT NOT NULL DEFAULT '',created_at TEXT DEFAULT CURRENT_TIMESTAMP,last_login_at TEXT DEFAULT CURRENT_TIMESTAMP)"),
      db.prepare("CREATE TABLE IF NOT EXISTS user_items(openid_hash TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('fav','save','work')),item_id TEXT NOT NULL,payload TEXT NOT NULL,updated_at INTEGER NOT NULL,UNIQUE(openid_hash,kind,item_id))"),
      db.prepare('CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,openid_hash TEXT NOT NULL,expires_at INTEGER NOT NULL)'),
      db.prepare('CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at)')
    ])
  })().catch(error => { migrations.delete(db); throw error }))
  return migrations.get(db)
}

const latestOrder = 'date DESC, seq ASC, id ASC'
const score = '(COALESCE(views,0)+COALESCE(favs,0)*3+COALESCE(saves,0)*5)'
const band = `CAST(${score}/20 AS INTEGER)`
const mixed = "((COALESCE(unicode(substr(id,-1,1)),0)*131 + COALESCE(unicode(substr(id,-2,1)),0)*17 + COALESCE(unicode(substr(id,-3,1)),0)*7 + COALESCE(seq,0)*53) % 97)"
const featuredOrder = `CASE WHEN featured>0 THEN featured ELSE 0 END DESC, CASE WHEN featured>0 THEN views END DESC, ${band} DESC, ${mixed} ASC, ${score} DESC, ${latestOrder}`
function publicItem(item) { return { ...item, albumId: item.album_id, pairGroup: item.pair_group, type: item.type || 'wallpaper' } }
const albumSelect = "SELECT a.*, 'album' type, COUNT(w.id) count, COALESCE(a.cover_thumb, MIN(w.thumb)) cover FROM albums a JOIN wallpapers w ON w.album_id=a.id"

async function list(db, params) {
  const tab = params.get('tab') || 'featured'
  const page = Math.min(1000000, Math.max(1, Math.floor(Number(params.get('page')) || 1)))
  const size = Math.max(1, Math.min(60, Math.floor(Number(params.get('size') || params.get('pageSize')) || 30)))
  const offset = (page - 1) * size
  const where = [], args = []
  for (const [key, column] of [['cat','cat'], ['album','album_id'], ['entry','type']]) {
    if (params.get(key)) { where.push(`w.${column}=?`); args.push(params.get(key)) }
  }
  if (params.get('tag')) {
    where.push('EXISTS (SELECT 1 FROM wallpaper_tags wt JOIN tags t ON t.id=wt.tag_id WHERE wt.wallpaper_id=w.id AND t.name=?)')
    args.push(params.get('tag'))
  }
  if (tab === 'pair') where.push("trim(w.pair_group)!=''")
  if (tab === 'lockscreen') where.push('w.is_lockscreen=1')
  const condition = where.length ? ' WHERE ' + where.join(' AND ') : ''
  let items, total
  if (tab === 'albums' && !params.get('album')) {
    const grouped = albumSelect + condition + ' GROUP BY a.id'
    ;[items, [{count: total}]] = await Promise.all([
      rows(db, grouped + ' ORDER BY a.date DESC,a.id DESC LIMIT ? OFFSET ?', ...args, size, offset),
      rows(db, `SELECT COUNT(*) count FROM (${grouped})`, ...args)
    ])
  } else if (tab === 'pair') {
    const grouped = 'SELECT w.pair_group, MAX(w.date) date FROM wallpapers w' + condition + ' GROUP BY w.pair_group'
    const [groups, [count]] = await Promise.all([
      rows(db, grouped + ' ORDER BY date DESC,pair_group LIMIT ? OFFSET ?', ...args, size, offset),
      rows(db, `SELECT COUNT(*) count FROM (${grouped})`, ...args)
    ])
    total = count.count
    const members = groups.length ? await rows(db, `SELECT * FROM (SELECT w.*,ROW_NUMBER() OVER (PARTITION BY pair_group ORDER BY ${latestOrder}) member_number FROM wallpapers w WHERE pair_group IN (${groups.map(() => '?').join(',')})) WHERE member_number<=2 ORDER BY member_number`, ...groups.map(group => group.pair_group)) : []
    items = groups.map(group => {
      const pair = members.filter(item => item.pair_group === group.pair_group).map(({member_number, ...item}) => publicItem(item))
      return {id:group.pair_group, type:'pair', pairGroup:group.pair_group, title:pair[0].series || pair[0].title, date:group.date, items:pair}
    })
  } else {
    const [found, [count]] = await Promise.all([
      rows(db, 'SELECT w.* FROM wallpapers w' + condition + ' ORDER BY ' + (tab === 'featured' ? featuredOrder : latestOrder) + ' LIMIT ? OFFSET ?', ...args, size, offset),
      rows(db, 'SELECT COUNT(*) count FROM wallpapers w' + condition, ...args)
    ])
    items = found.map(publicItem)
    total = count.count
  }
  const album = params.get('album') ? (await rows(db, albumSelect + ' WHERE a.id=? GROUP BY a.id', params.get('album')))[0] : null
  return response({items,total,page,pageSize:size,hasMore:page*size<total,...(album ? {album} : {})},200,true)
}

async function home(db) {
  const [featured, [latest], albums, counts, [total]] = await Promise.all([
    rows(db, `SELECT * FROM wallpapers ORDER BY ${featuredOrder} LIMIT 30`),
    rows(db, `SELECT id,title,thumb,date FROM wallpapers WHERE type='wallpaper' ORDER BY ${latestOrder} LIMIT 1`),
    rows(db, albumSelect + ' GROUP BY a.id ORDER BY a.date DESC,a.id DESC LIMIT 10'),
    rows(db, 'SELECT type id,COUNT(*) count FROM wallpapers WHERE type IN (?,?,?,?) GROUP BY type', ...entryTypes.map(([id]) => id)),
    rows(db, 'SELECT COUNT(*) count FROM wallpapers')
  ])
  const todayAlbum = albums[0] || null
  const entryCounts = new Map(counts.map(({ id, count }) => [id, count]))
  return response({
    banner: latest ? { ...latest, subtitle: '今日壁纸 · 每天9张新图' } : null,
    entries: entryTypes.map(([id, name, icon]) => ({ id, name, icon, count: entryCounts.get(id) || 0 })),
    announcement: todayAlbum ? { text: todayAlbum.title, date: todayAlbum.date } : { text: '每天9张新壁纸，记得来看看', date: '' },
    todayAlbum, albums, featured: featured.map(publicItem), total: total.count
  }, 200, true)
}

async function search(db, query) {
  const tokens = [...new Set(query.toLowerCase().replace(/第\s*(\d+)\s*期/g, ' 第$1期 ').match(/第\d+期|[^\s·｜，。！？、,!?]+/g) || [])]
  if (tokens.length > 16) return response('搜索词过多，请缩短关键词', 400)
  let items = [], foundAlbums = []
  if (tokens.length) {
    const match = column => `instr(replace(lower(coalesce(${column},'')), ' ', ''), ?) > 0`
    const itemMatch = `(${['w.title', 'w.series', 'a.title', 'c.name', 'w.cat'].map(match).join(' OR ')} OR EXISTS (
      SELECT 1 FROM wallpaper_tags wt JOIN tags t ON t.id=wt.tag_id WHERE wt.wallpaper_id=w.id AND ${match('t.name')}
    ))`
    const albumMatch = `(${match('a.title')} OR ${match('a.id')})`
    ;[items, foundAlbums] = await Promise.all([
      rows(db, `SELECT w.* FROM wallpapers w LEFT JOIN categories c ON c.id=w.cat LEFT JOIN albums a ON a.id=w.album_id
        WHERE ${tokens.map(() => itemMatch).join(' AND ')} ORDER BY w.date DESC,w.seq ASC,w.id ASC LIMIT 100`,
      ...tokens.flatMap(token => Array(6).fill(token))),
      rows(db, `SELECT a.id,a.title,a.date,a.cat,COUNT(w.id) count,a.cover_thumb cover FROM albums a JOIN wallpapers w ON w.album_id=a.id
        WHERE ${tokens.map(() => albumMatch).join(' AND ')} GROUP BY a.id ORDER BY a.date DESC,a.id DESC`,
      ...tokens.flatMap(token => [token, token]))
    ])
  }
  const [hotTags, categories] = await Promise.all([
    rows(db, 'SELECT t.id,t.name,COUNT(w.id) count,MIN(w.thumb) thumb FROM tags t JOIN wallpaper_tags wt ON wt.tag_id=t.id JOIN wallpapers w ON w.id=wt.wallpaper_id GROUP BY t.id ORDER BY count DESC,t.name LIMIT 24'),
    rows(db, 'SELECT c.id,c.name,COUNT(w.id) count,MIN(w.thumb) thumb FROM categories c JOIN wallpapers w ON w.cat=c.id GROUP BY c.id HAVING count>0')
  ])
  return response({ items: items.map(publicItem), albums: foundAlbums, hotTags, categories }, 200, true)
}

async function importWallpapers(db, items) {
  if (!Array.isArray(items)) return response('items 必须是数组', 400)
  if (items.some(item => !item || !['id','cat','date','title','thumb','full'].every(key => typeof item[key] === 'string') || (item.type != null && !wallpaperTypes.includes(item.type)))) return response('无效的图片数据或类型', 400)
  const albumIds = new Set()
  for (const it of items) {
    const seq = parseSeq(it), album = albumId(it)
    const metadata = [it.type || null, typeof it.pair_group === 'string' ? it.pair_group.trim() : null,
      it.featured == null ? null : Math.max(0, Math.min(1000000, Math.floor(Number(it.featured) || 0)))]
    const statements = [
      db.prepare('INSERT INTO categories(id,name,sort) VALUES(?,?,0) ON CONFLICT(id) DO UPDATE SET name=excluded.name').bind(it.cat, categoryName(it.cat)),
      db.prepare('INSERT INTO albums(id,title,cat,date,cover_thumb) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,cover_thumb=COALESCE(excluded.cover_thumb,albums.cover_thumb)').bind(album, it.series || it.title, it.cat, it.date, seq === 1 ? it.thumb : null),
      db.prepare(`INSERT INTO wallpapers(id,cat,album_id,date,title,series,thumb,full,seq,is_lockscreen,type,pair_group,featured)
        VALUES(?,?,?,?,?,?,?,?,?,?,COALESCE(?,'wallpaper'),?,COALESCE(?,0)) ON CONFLICT(id) DO UPDATE SET
        cat=excluded.cat,album_id=excluded.album_id,date=excluded.date,title=excluded.title,series=excluded.series,thumb=excluded.thumb,full=excluded.full,seq=excluded.seq,is_lockscreen=excluded.is_lockscreen,
        type=COALESCE(?,wallpapers.type),pair_group=COALESCE(?,wallpapers.pair_group),featured=COALESCE(?,wallpapers.featured)`)
        .bind(it.id,it.cat,album,it.date,it.title,it.series || '',it.thumb,it.full,seq,it.is_lockscreen == null ? +(seq === 9) : +Boolean(it.is_lockscreen), ...metadata, ...metadata)
    ]
    if (it.tags != null) statements.push(db.prepare('DELETE FROM wallpaper_tags WHERE wallpaper_id=?').bind(it.id))
    const [existing] = it.tags == null ? await rows(db, 'SELECT id FROM wallpapers WHERE id=?', it.id) : []
    for (const name of existing ? [] : extractTags(it)) {
      statements.push(db.prepare('INSERT OR IGNORE INTO tags(id,name) VALUES(?,?)').bind(name, name),
        db.prepare('INSERT OR IGNORE INTO wallpaper_tags(wallpaper_id,tag_id) VALUES(?,?)').bind(it.id, name))
    }
    await db.batch(statements)
    albumIds.add(album)
  }
  const [total] = await rows(db, 'SELECT COUNT(*) count FROM wallpapers')
  return response({ imported: items.length, total: total.count, albumIds: [...albumIds] })
}

async function detail(db, id) {
  const [item] = await rows(db, 'SELECT w.*,c.name catName,a.title albumTitle FROM wallpapers w LEFT JOIN categories c ON c.id=w.cat LEFT JOIN albums a ON a.id=w.album_id WHERE w.id=?', id)
  if (!item) return response('Not found', 404)
  const [tags, related, [mate]] = await Promise.all([
    rows(db, 'SELECT t.name FROM tags t JOIN wallpaper_tags x ON x.tag_id=t.id WHERE x.wallpaper_id=? ORDER BY t.name', id),
    rows(db, 'SELECT * FROM wallpapers WHERE id!=? AND (album_id=? OR cat=?) ORDER BY CASE WHEN album_id=? THEN 0 ELSE 1 END,date DESC LIMIT 9', id,item.album_id,item.cat,item.album_id),
    item.pair_group && item.pair_group.trim() ? rows(db, `SELECT * FROM wallpapers WHERE pair_group=? AND id!=? ORDER BY ${latestOrder} LIMIT 1`, item.pair_group,id) : []
  ])
  const pairMate = mate ? publicItem(mate) : null
  return response({item:{...publicItem(item),tags:tags.map(tag => tag.name),pairMate},related:related.map(publicItem)},200,true)
}

export async function code2session(code, secret, fetcher = fetch) {
  const url = new URL('https://api.weixin.qq.com/sns/jscode2session')
  url.search = new URLSearchParams({ appid:'wx92b3263b1f46227e', secret, js_code:code, grant_type:'authorization_code' })
  const result = await fetcher(url)
  if (!result.ok) throw new Error('WeChat unavailable')
  return result.json()
}
async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}
function profileFields(body) {
  const avatar = typeof body.avatar === 'string' && (body.avatar === '' || /^https:\/\/[^\s]+$/i.test(body.avatar) && body.avatar.length <= 2048 || body.avatar.length <= 180000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.avatar)) ? body.avatar : null
  return [avatar, typeof body.nickname === 'string' ? body.nickname.trim().slice(0, 24) : null]
}
async function login(request, env, exchange) {
  if (!env.WX_APP_SECRET) return response({error:'WX_APP_SECRET_NOT_CONFIGURED'},503)
  const body = await request.json()
  if (typeof body?.code !== 'string' || !body.code.trim() || body.code.length > 256) return response('Invalid login code',400)
  let session
  try { session = await exchange(body.code, env.WX_APP_SECRET) }
  catch { return response({error:'WECHAT_UNAVAILABLE'},502) }
  if (typeof session?.openid !== 'string' || !session.openid) return response({error:'WECHAT_LOGIN_FAILED'},401)
  const db = env.DB
  await migrate(db)
  const openidHash = await hash(session.openid)
  const [avatar, nickname] = profileFields(body)
  const token = crypto.randomUUID() + crypto.randomUUID()
  const now = Date.now(), expiresAt = now + 7 * 86400000
  await db.batch([
    db.prepare(`INSERT INTO users(openid_hash,avatar,nickname) VALUES(?,COALESCE(?,''),COALESCE(?,'')) ON CONFLICT(openid_hash) DO UPDATE SET
      last_login_at=CURRENT_TIMESTAMP, avatar=COALESCE(?,avatar), nickname=COALESCE(?,nickname)`).bind(openidHash,avatar,nickname,avatar,nickname),
    db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
    db.prepare('INSERT INTO sessions(token_hash,openid_hash,expires_at) VALUES(?,?,?)').bind(await hash(token),openidHash,expiresAt)
  ])
  const [user] = await rows(db,'SELECT nickname,avatar FROM users WHERE openid_hash=?',openidHash)
  return response({token,user,expiresAt})
}
async function authenticate(request, db) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([a-f0-9-]{72})$/i)?.[1]
  if (!token) return null
  await migrate(db)
  const tokenHash = await hash(token)
  const [session] = await rows(db, 'SELECT openid_hash FROM sessions WHERE token_hash=? AND expires_at>?', tokenHash,Date.now())
  return session ? {...session,tokenHash} : null
}
const syncKinds = { favs:'fav', saves:'save', works:'work' }
export function syncEntries(body, now = Date.now()) {
  const entries = []
  for (const [key, kind] of Object.entries(syncKinds)) {
    if (body[key] === undefined) continue
    if (!Array.isArray(body[key]) || body[key].length > 2000) return null
    for (const value of body[key]) {
      const item = typeof value === 'string' && kind === 'fav' ? {id:value} : value
      const id = kind === 'save' ? item?.logId : item?.id
      if (typeof id !== 'string' || !id || id.length > 200) return null
      if (kind === 'work' && Object.hasOwn(item, 'path')) return null
      const payload = JSON.stringify(value)
      if (payload.length > 4096) return null
      const timestamp = Number(item.updatedAt ?? item.time) || 0
      entries.push([kind,id,payload,Math.min(now,Math.max(0,Math.floor(timestamp)))])
    }
  }
  return entries
}
async function sync(request, db, openidHash) {
  if (request.method === 'POST') {
    const body = await request.json()
    const entries = body && typeof body === 'object' && !Array.isArray(body) && syncEntries(body)
    if (!entries) return response('Invalid sync data',400)
    const statement = db.prepare(`INSERT INTO user_items(openid_hash,kind,item_id,payload,updated_at) VALUES(?,?,?,?,?)
      ON CONFLICT(openid_hash,kind,item_id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at
      WHERE excluded.updated_at>=user_items.updated_at`)
    for (let index = 0; index < entries.length; index += 75) await db.batch(entries.slice(index,index+75).map(entry => statement.bind(openidHash,...entry)))
  }
  const items = await rows(db,'SELECT kind,payload FROM user_items WHERE openid_hash=? ORDER BY updated_at DESC,item_id',openidHash)
  const result = {favs:[],saves:[],works:[]}
  for (const [key, kind] of Object.entries(syncKinds)) result[key] = items.filter(item => item.kind === kind).map(item => JSON.parse(item.payload))
  return response(result)
}

export function createWorker(exchange = code2session) { return { async fetch(request, env) { if (request.method === 'OPTIONS') return new Response(null,{headers:cors}); const url=new URL(request.url); const path=(url.pathname.startsWith(prefix+'/') ? url.pathname.slice(prefix.length) : url.pathname) || '/'; const db=env.DB
 try {
  if(path==='/health') return response({ok:true})
  if(path==='/auth/login'&&request.method==='POST') return await login(request, env, exchange)
  if ((path === '/sync' && ['GET','POST'].includes(request.method)) || (['/auth/profile','/auth/logout'].includes(path) && request.method === 'POST')) {
    const session = await authenticate(request, db)
    if (!session) return response('Unauthorized',401)
    if (path === '/sync') return await sync(request,db,session.openid_hash)
    if (path === '/auth/logout') {
      await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(session.tokenHash).run()
      return response({ok:true})
    }
    const body = await request.json()
    const [avatar, nickname] = profileFields(body || {})
    if (avatar === null && nickname === null) return response('Invalid profile',400)
    await db.prepare('UPDATE users SET avatar=COALESCE(?,avatar),nickname=COALESCE(?,nickname) WHERE openid_hash=?').bind(avatar,nickname,session.openid_hash).run()
    const [user] = await rows(db,'SELECT nickname,avatar FROM users WHERE openid_hash=?',session.openid_hash)
    return response({user})
  }
  if (path === '/admin/import' && request.method === 'POST' && (!env.ADMIN_KEY || request.headers.get('x-admin-key') !== env.ADMIN_KEY)) return response('Unauthorized',401)
  if (['/home','/list','/search','/detail','/stats','/admin/import'].includes(path)) await migrate(db)
  if(path==='/home') return await home(db)
  if(path==='/list') return await list(db, url.searchParams)
  if(path==='/search') return await search(db, url.searchParams.get('q') || '')
  if(path==='/detail') return await detail(db, url.searchParams.get('id'))
  if(path==='/stats'&&request.method==='POST'){const {id,event}=await request.json();if(!id||!['view','fav','save'].includes(event))return response('Invalid input',400);const col={view:'views',fav:'favs',save:'saves'}[event];const r=await db.prepare(`UPDATE wallpapers SET ${col}=${col}+1 WHERE id=?`).bind(id).run();if(!r.meta.changes)return response('Wallpaper not found',400);const got=await rows(db,'SELECT views,favs,saves FROM wallpapers WHERE id=?',id);return response(got[0])}
  if(path==='/admin/import'&&request.method==='POST'){
    const body = await request.json()
    return await importWallpapers(db, body?.items)
  }
  return response('Not found',404)
 } catch(error) { return error instanceof SyntaxError ? response('Invalid JSON',400) : response('Internal error',500) }
} } }
export default createWorker()
