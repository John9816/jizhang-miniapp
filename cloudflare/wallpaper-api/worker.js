const prefix = '/wallpaper-api'
const names = { cat: '橘猫', pet: '萌宠', song: '宋式', scene: '风景' }
export function parseSeq(item) { const id = String(item.id || '').match(/(\d{2})$/); const title = String(item.title || '').match(/(\d+)\s*$/); return Number(id ? id[1] : title ? title[1] : 0) }
export function albumId(item) { const match = String(item.series || item.title || '').match(/第\s*(\d+)\s*期/); return String(item.date || '') + '-' + String(item.cat || '') + (match ? '-' + Number(match[1]) : '') }
export function extractTags(item) { const text = [names[item.cat] || item.cat, item.series || '', item.title || ''].join(' '); const words = ['冬日','橘猫','柯基','宋式','冬至','雪','梅花','围炉']; return Array.from(new Set([names[item.cat] || item.cat].concat(words.filter(x => text.includes(x))))) }
const response = (data, status=200, cache=false) => new Response(JSON.stringify(status === 200 ? {code:0,data} : {code:status,message:data}), {status,headers:{'content-type':'application/json; charset=utf-8','access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,x-admin-key',...(cache?{'cache-control':'public, max-age=60'}:{})}})
async function rows(db, sql, ...args) { return (await db.prepare(sql).bind(...args).all()).results || [] }
const entryTypes = [['chat-bg', '聊天背景', '💬'], ['avatar', '头像', '🙂'], ['emoji', '表情', '😀'], ['pendant', '头像挂件', '🎈']]

async function home(db) {
  const [featured, [latest], albums, counts, [total]] = await Promise.all([
    rows(db, 'SELECT * FROM wallpapers ORDER BY views+favs*3+saves*5 DESC,date DESC,seq ASC LIMIT 30'),
    rows(db, 'SELECT id,title,thumb,date FROM wallpapers ORDER BY date DESC,seq ASC,id ASC LIMIT 1'),
    rows(db, 'SELECT a.*,COUNT(w.id) count FROM albums a JOIN wallpapers w ON w.album_id=a.id GROUP BY a.id ORDER BY a.date DESC,a.id DESC LIMIT 10'),
    rows(db, 'SELECT c.id,COUNT(w.id) count FROM categories c LEFT JOIN wallpapers w ON w.cat=c.id WHERE c.id IN (?,?,?,?) GROUP BY c.id', ...entryTypes.map(([id]) => id)),
    rows(db, 'SELECT COUNT(*) count FROM wallpapers')
  ])
  const todayAlbum = albums[0] || null
  const entryCounts = new Map(counts.map(({ id, count }) => [id, count]))
  return response({
    banner: latest ? { ...latest, subtitle: '今日壁纸 · 每天9张新图' } : null,
    entries: entryTypes.map(([id, name, icon]) => ({ id, name, icon, count: entryCounts.get(id) || 0 })),
    announcement: todayAlbum ? { text: todayAlbum.title, date: todayAlbum.date } : { text: '每天9张新壁纸，记得来看看', date: '' },
    todayAlbum, albums, featured, total: total.count
  }, 200, true)
}

async function search(db, query) {
  const tokens = [...new Set(query.toLowerCase().replace(/第\s*(\d+)\s*期/g, ' 第$1期 ').match(/第\d+期|[^\s·｜，。！？、,!?]+/g) || [])]
  if (tokens.length > 16) return response('搜索词过多，请缩短关键词', 400)
  let items = [], foundAlbums = []
  if (tokens.length) {
    const match = column => `instr(replace(lower(coalesce(${column},'')), ' ', ''), ?) > 0`
    const itemMatch = `(${['w.title', 'w.series', 'a.title', 'c.name'].map(match).join(' OR ')} OR EXISTS (
      SELECT 1 FROM wallpaper_tags wt JOIN tags t ON t.id=wt.tag_id WHERE wt.wallpaper_id=w.id AND ${match('t.name')}
    ))`
    const albumMatch = `(${match('a.title')} OR ${match('a.id')})`
    ;[items, foundAlbums] = await Promise.all([
      rows(db, `SELECT w.* FROM wallpapers w LEFT JOIN categories c ON c.id=w.cat LEFT JOIN albums a ON a.id=w.album_id
        WHERE ${tokens.map(() => itemMatch).join(' AND ')} ORDER BY w.date DESC,w.seq ASC,w.id ASC LIMIT 100`,
      ...tokens.flatMap(token => Array(5).fill(token))),
      rows(db, `SELECT a.id,a.title,a.date,a.cat,COUNT(w.id) count,a.cover_thumb cover FROM albums a JOIN wallpapers w ON w.album_id=a.id
        WHERE ${tokens.map(() => albumMatch).join(' AND ')} GROUP BY a.id ORDER BY a.date DESC,a.id DESC`,
      ...tokens.flatMap(token => [token, token]))
    ])
  }
  const [hotTags, categories] = await Promise.all([
    rows(db, 'SELECT t.id,t.name,COUNT(wt.wallpaper_id) count,(SELECT w.thumb FROM wallpapers w JOIN wallpaper_tags x ON x.wallpaper_id=w.id WHERE x.tag_id=t.id LIMIT 1) thumb FROM tags t JOIN wallpaper_tags wt ON wt.tag_id=t.id GROUP BY t.id HAVING count>0 ORDER BY count DESC LIMIT 12'),
    rows(db, 'SELECT c.id,c.name,COUNT(w.id) count,MIN(w.thumb) thumb FROM categories c JOIN wallpapers w ON w.cat=c.id GROUP BY c.id HAVING count>0')
  ])
  return response({ items, albums: foundAlbums, hotTags, categories }, 200, true)
}

async function importWallpapers(db, items) {
  if (!Array.isArray(items)) return response('items 必须是数组', 400)
  const albumIds = new Set()
  for (const it of items) {
    const catName = names[it.cat] || it.cat, seq = parseSeq(it), album = albumId(it)
    await db.prepare('INSERT INTO categories(id,name,sort) VALUES(?,?,0) ON CONFLICT(id) DO UPDATE SET name=excluded.name').bind(it.cat, catName).run()
    await db.prepare('INSERT INTO albums(id,title,cat,date,cover_thumb) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,cover_thumb=COALESCE(excluded.cover_thumb,albums.cover_thumb)').bind(album, it.series || it.title, it.cat, it.date, seq === 1 ? it.thumb : null).run()
    await db.prepare('INSERT INTO wallpapers(id,cat,album_id,date,title,series,thumb,full,seq,is_lockscreen) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cat=excluded.cat,album_id=excluded.album_id,date=excluded.date,title=excluded.title,series=excluded.series,thumb=excluded.thumb,full=excluded.full,seq=excluded.seq,is_lockscreen=excluded.is_lockscreen').bind(it.id, it.cat, album, it.date, it.title, it.series || '', it.thumb, it.full, seq, seq === 9 ? 1 : 0).run()
    for (const name of extractTags(it)) {
      await db.prepare('INSERT OR IGNORE INTO tags(id,name) VALUES(?,?)').bind(name, name).run()
      await db.prepare('INSERT OR IGNORE INTO wallpaper_tags(wallpaper_id,tag_id) VALUES(?,?)').bind(it.id, name).run()
    }
    albumIds.add(album)
  }
  const [total] = await rows(db, 'SELECT COUNT(*) count FROM wallpapers')
  return response({ imported: items.length, total: total.count, albumIds: [...albumIds] })
}
export default { async fetch(request, env) { if (request.method === 'OPTIONS') return new Response(null,{headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type,x-admin-key'}}); const url=new URL(request.url); let path=url.pathname.replace(prefix,'') || '/'; const db=env.DB
 try {
  if(path==='/health') return response({ok:true})
  if(path==='/home') return await home(db)
  if(path==='/list') { const tab=url.searchParams.get('tab')||'featured',page=Math.max(1,Number(url.searchParams.get('page'))||1),size=Math.max(1,Math.min(60,Number(url.searchParams.get('pageSize'))||30)); let where=[],args=[]; for(const key of ['cat','album']) { const val=url.searchParams.get(key);if(val){where.push((key==='cat'?'cat':'album_id')+'=?');args.push(val)} } const tag=url.searchParams.get('tag');if(tag){where.push('id IN (SELECT wt.wallpaper_id FROM wallpaper_tags wt JOIN tags t ON t.id=wt.tag_id WHERE t.name=?)');args.push(tag)} if(tab==='pair')where.push("pair_group IS NOT NULL AND pair_group!=''");if(tab==='lockscreen')where.push('is_lockscreen=1'); const condition=where.length?' WHERE '+where.join(' AND '):''; const order=tab==='featured'?'views+favs*3+saves*5 DESC,date DESC,seq ASC':tab==='latest'?'date DESC,seq ASC':'date DESC,seq ASC'; const count=await rows(db,'SELECT COUNT(*) count FROM wallpapers'+condition,...args);const items=await rows(db,'SELECT * FROM wallpapers'+condition+' ORDER BY '+order+' LIMIT ? OFFSET ?',...args,size,(page-1)*size);return response({items,total:count[0].count,page,pageSize:size,hasMore:page*size<count[0].count},200,true) }
  if(path==='/search') return await search(db, url.searchParams.get('q') || '')
  if(path==='/detail') {const id=url.searchParams.get('id');const found=await rows(db,'SELECT w.*,c.name catName,a.title albumTitle FROM wallpapers w LEFT JOIN categories c ON c.id=w.cat LEFT JOIN albums a ON a.id=w.album_id WHERE w.id=?',id);if(!found.length)return response('Not found',404);const tags=await rows(db,'SELECT t.id,t.name FROM tags t JOIN wallpaper_tags x ON x.tag_id=t.id WHERE x.wallpaper_id=?',id);const related=await rows(db,'SELECT * FROM wallpapers WHERE id!=? AND (album_id=? OR cat=?) ORDER BY CASE WHEN album_id=? THEN 0 ELSE 1 END,date DESC LIMIT 9',id,found[0].album_id,found[0].cat,found[0].album_id);return response({item:{...found[0],tags},related},200,true)}
  if(path==='/stats'&&request.method==='POST'){const {id,event}=await request.json();if(!id||!['view','fav','save'].includes(event))return response('Invalid input',400);const col={view:'views',fav:'favs',save:'saves'}[event];const r=await db.prepare(`UPDATE wallpapers SET ${col}=${col}+1 WHERE id=?`).bind(id).run();if(!r.meta.changes)return response('Wallpaper not found',400);const got=await rows(db,'SELECT views,favs,saves FROM wallpapers WHERE id=?',id);return response(got[0])}
  if(path==='/admin/import'&&request.method==='POST'){
    if(!env.ADMIN_KEY||request.headers.get('x-admin-key')!==env.ADMIN_KEY)return response('Unauthorized',401)
    const body = await request.json()
    return await importWallpapers(db, body.items || [])
  }
  return response('Not found',404)
 } catch(e) { return response(e.message||'Internal error',500) }
} }
