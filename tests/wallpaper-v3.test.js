const assert = require('node:assert/strict')
const test = require('node:test')

const date = '2026-12-30'
const issueTwo = Array.from({ length: 9 }, (_, index) => {
  const seq = index + 1
  return {
    id: `pet-2-${String(seq).padStart(2, '0')}`, seq, date, cat: 'pet',
    series: '冬日柯基写真 · 第2期', title: `柯基雪地写真 ${seq}`, thumb: `/mock/pet-2-${seq}.jpg`,
    tags: [{ name: '雪' }, '柯基']
  }
})
const earlier = { id: 'pet-1-01', date: '2026-12-29', cat: 'pet', seq: 1, series: '冬日柯基写真 · 第1期', title: '草地小狗', tags: ['草地'] }
const cat = { id: 'cat-01', date: '2026-12-28', cat: 'cat', seq: 1, title: '冬日橘猫', tags: ['雪'] }
const items = [earlier, cat, ...issueTwo.slice().reverse()]
const storage = new Map([['wallpaper_manifest_v1', { items }]])
const files = new Set()
const removed = []
const requests = []

global.wx = {
  env: { USER_DATA_PATH: '/local' },
  getStorageSync: key => structuredClone(storage.get(key)),
  setStorageSync: (key, value) => storage.set(key, structuredClone(value)),
  request({ url, fail }) {
    requests.push(url)
    fail({ errMsg: 'request:fail offline' })
  },
  getFileSystemManager() {
    return {
      saveFile({ filePath, success }) {
        assert.match(filePath, /^\/local\/wallpaper-work-.*\.jpg$/)
        files.add(filePath)
        success({ savedFilePath: filePath })
      },
      unlink({ filePath }) {
        files.delete(filePath)
        removed.push(filePath)
      }
    }
  }
}

const wallpaper = require('../utils/wallpaper-data')
const photo = require('../utils/photo-editor')

test('filterItems filters all five tabs, category, tag, album and page', () => {
  const sorted = [...issueTwo, earlier, cat]
  for (const tab of ['featured', 'latest', 'albums']) {
    assert.deepEqual(wallpaper.filterItems(items, { tab }), sorted)
  }
  assert.deepEqual(wallpaper.filterItems(items, { tab: 'pair' }), [])
  assert.deepEqual(wallpaper.filterItems(items, { tab: 'lockscreen' }), [issueTwo[8]])
  assert.deepEqual(wallpaper.filterItems(items, { cat: 'pet', tag: '雪' }), issueTwo)
  assert.deepEqual(wallpaper.filterItems(items, { cat: 'cat', tag: '雪' }), [cat])
  assert.deepEqual(wallpaper.filterItems(items, { album: `${date}-pet-2`, page: 2, pageSize: 3 }), issueTwo.slice(3, 6))
  assert.equal(items[0], earlier)
})

test('searchItems matches title, series, category and both tag shapes', () => {
  assert.deepEqual(wallpaper.searchItems(items, '  草地小狗  '), [earlier])
  assert.deepEqual(wallpaper.searchItems(items, '第1期'), [earlier])
  assert.deepEqual(wallpaper.searchItems(items, '橘猫'), [cat])
  assert.equal(wallpaper.searchItems(items, '萌宠').length, 10)
  assert.equal(wallpaper.searchItems(items, '雪').length, 10)
  assert.deepEqual(wallpaper.searchItems(items, '   '), [])
  assert.deepEqual(wallpaper.searchItems(items, '无匹配内容'), [])
})

test('albumIdOf normalizes issue numbers and falls back to date/category', () => {
  assert.equal(wallpaper.albumIdOf(issueTwo[0]), `${date}-pet-2`)
  assert.equal(wallpaper.albumIdOf({ date, cat: 'pet', title: '柯基 第 02 期' }), `${date}-pet-2`)
  assert.equal(wallpaper.albumIdOf(cat), '2026-12-28-cat')
})

test('offline search for 柯基第2期 finds one album with nine wallpapers and the first cover', async () => {
  const result = await new Promise(resolve => wallpaper.apiSearch('柯基第2期', resolve))
  assert.equal(result.albums.length, 1)
  const [album] = result.albums
  assert.equal(album.id, `${date}-pet-2`)
  assert.equal(album.title, issueTwo[0].series)
  assert.equal(album.count, 9)
  assert.equal(album.cover, issueTwo[0].thumb)
  assert.deepEqual(wallpaper.filterItems(items, { album: album.id }), issueTwo)
})

test('toggleFav persists both states; apiList falls back with pagination and favorites', async () => {
  const id = issueTwo[0].id
  assert.equal(wallpaper.toggleFav(id), true)
  assert.equal(wallpaper.favoriteCount(), 1)
  try {
    const requestCount = requests.length
    const result = await new Promise(resolve => wallpaper.apiList({ cat: 'pet', tag: '雪', pageSize: 2 }, resolve))
    assert.equal(requests.length, requestCount + 1)
    assert.equal(new URL(requests.at(-1)).searchParams.get('tag'), '雪')
    assert.equal(result.total, 9)
    assert.equal(result.page, 1)
    assert.equal(result.pageSize, 2)
    assert.equal(result.hasMore, true)
    assert.deepEqual(result.items.map(item => [item.id, item.fav]), [[id, true], [issueTwo[1].id, false]])
  } finally {
    assert.equal(wallpaper.toggleFav(id), false)
  }
  assert.equal(wallpaper.favoriteCount(), 0)
})

test('works and save history persist separately, enforce their caps and clean up files', async () => {
  const initial = await wallpaper.persistWork('/tmp/work.jpg', { title: '测试作品', filter: 'fresh', ratio: 'square' })
  assert.deepEqual(wallpaper.works(), [initial])
  assert.equal(initial.filter, 'fresh')
  assert.equal(initial.ratio, 'square')
  assert.equal(files.has(initial.path), true)
  wallpaper.recordSaved({ type: 'work', workId: initial.id, title: initial.title })
  wallpaper.recordSaved({ id: cat.id, title: cat.title })
  assert.equal(wallpaper.savedCount(), 2)
  assert.deepEqual(wallpaper.history().map(entry => [entry.type, entry.id || entry.workId]), [['wallpaper', cat.id], ['work', initial.id]])
  assert.ok(wallpaper.history().every(entry => entry.time > 0 && entry.logId))

  for (let index = 0; index < 50; index++) await wallpaper.persistWork(`/tmp/work-${index}.jpg`, { title: `作品 ${index}` })
  assert.equal(wallpaper.works().length, 50)
  assert.equal(files.size, 50)
  assert.deepEqual(removed, [initial.path])
  const latest = wallpaper.works()[0]
  assert.deepEqual(wallpaper.removeWork(latest.id), latest)
  assert.equal(wallpaper.works().length, 49)
  assert.equal(files.has(latest.path), false)
  assert.equal(wallpaper.history()[1].workId, initial.id)

  for (let index = 0; index < 100; index++) wallpaper.addHistory({ type: 'wallpaper', id: String(index) })
  const history = wallpaper.history()
  assert.equal(history.length, 100)
  assert.equal(history[0].id, '99')
  assert.equal(history.at(-1).id, '0')
  assert.equal(new Set(history.map(entry => entry.logId)).size, 100)
})

test('photo editor composes filter presets, bounded adjustments and pixel fallback', () => {
  const fresh = photo.composeFilter('fresh', { brightness: -80, contrast: 10, saturate: 80 })
  assert.equal(photo.filterCss(fresh), 'brightness(0.58) contrast(1.04) saturate(1.65) sepia(0) grayscale(0)')
  assert.ok(photo.composeFilter('warm').sepia > 0)
  assert.equal(photo.composeFilter('mono').grayscale, 1)
  assert.deepEqual(photo.composeFilter('unknown'), photo.composeFilter('original'))
  const bytes = photo.applyPixelFilter(new Uint8ClampedArray([255, 0, 0, 128]), photo.composeFilter('mono'))
  assert.equal(bytes[0], bytes[1])
  assert.equal(bytes[1], bytes[2])
  assert.equal(bytes[3], 128)
})

test('collage layouts cover the canvas without overlap for 2, 3, 4 and 9 images', () => {
  const width = 1080
  const height = 2340
  for (const count of [2, 3, 4, 9]) {
    const cells = photo.getCollageLayout(count, width, height)
    assert.equal(cells.length, count)
    assert.equal(cells.reduce((area, cell) => area + cell.width * cell.height, 0), width * height)
    cells.forEach((cell, index) => {
      assert.ok(cell.width > 0 && cell.height > 0 && cell.x >= 0 && cell.y >= 0)
      assert.ok(cell.x + cell.width <= width && cell.y + cell.height <= height)
      for (const other of cells.slice(index + 1)) {
        assert.ok(cell.x + cell.width <= other.x || other.x + other.width <= cell.x ||
          cell.y + cell.height <= other.y || other.y + other.height <= cell.y)
      }
    })
  }
})

test('photo export sizes and centered crop handle landscape and portrait', () => {
  assert.deepEqual(photo.getExportSize('wallpaper', 400, 200), { width: 1080, height: 2340 })
  assert.deepEqual(photo.getExportSize('square', 400, 200), { width: 1080, height: 1080 })
  assert.deepEqual(photo.getExportSize('chat', 400, 200), { width: 1080, height: 1920 })
  assert.deepEqual(photo.getExportSize('original', 4000, 2000), { width: 2048, height: 1024 })
  assert.deepEqual(photo.getExportSize('original', 300, 500), { width: 300, height: 500 })
  assert.deepEqual(photo.getCenteredCrop(400, 200, 100, 100), { x: 100, y: 0, width: 200, height: 200 })
  assert.deepEqual(photo.getCenteredCrop(200, 400, 100, 100), { x: 0, y: 100, width: 200, height: 200 })
  assert.equal(photo.getCenteredCrop(0, 400, 100, 100), null)
})

test('Worker pure helpers parse sequence, extract unique tags and match local album IDs', async () => {
  const worker = await import('../cloudflare/wallpaper-api/worker.js')
  assert.equal(worker.parseSeq({ id: 'pet-2-09', title: '柯基 1' }), 9)
  assert.equal(worker.parseSeq({ id: 'legacy', title: '柯基 7' }), 7)
  assert.equal(worker.parseSeq({}), 0)
  assert.deepEqual(worker.extractTags(issueTwo[0]), ['雪', '柯基'])
  assert.deepEqual(worker.extractTags({ ...cat, tags: undefined }), ['橘猫', '冬日'])
  for (const item of [issueTwo[0], earlier, cat]) assert.equal(worker.albumId(item), wallpaper.albumIdOf(item))
})
