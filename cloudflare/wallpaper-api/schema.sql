CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY,name TEXT NOT NULL,sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS albums(id TEXT PRIMARY KEY,title TEXT,cat TEXT,date TEXT,cover_thumb TEXT);
CREATE TABLE IF NOT EXISTS tags(id TEXT PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS wallpapers(id TEXT PRIMARY KEY,cat TEXT,album_id TEXT,date TEXT,title TEXT,series TEXT,thumb TEXT,full TEXT,seq INTEGER,is_lockscreen INTEGER,type TEXT DEFAULT 'wallpaper',pair_group TEXT,featured INTEGER DEFAULT 0,views INTEGER DEFAULT 0,favs INTEGER DEFAULT 0,saves INTEGER DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS wallpaper_tags(wallpaper_id TEXT,tag_id TEXT,PRIMARY KEY(wallpaper_id,tag_id));
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,openid_hash TEXT NOT NULL UNIQUE,avatar TEXT NOT NULL DEFAULT '',nickname TEXT NOT NULL DEFAULT '',created_at TEXT DEFAULT CURRENT_TIMESTAMP,last_login_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS user_items(openid_hash TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('fav','save','work')),item_id TEXT NOT NULL,payload TEXT NOT NULL,updated_at INTEGER NOT NULL,UNIQUE(openid_hash,kind,item_id));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,openid_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

-- Existing D1: the Worker inspects PRAGMA table_info(wallpapers) and runs only missing ALTERs:
-- ALTER TABLE wallpapers ADD COLUMN type TEXT DEFAULT 'wallpaper';
-- ALTER TABLE wallpapers ADD COLUMN pair_group TEXT;
-- ALTER TABLE wallpapers ADD COLUMN featured INTEGER DEFAULT 0;
-- Existing tags and wallpaper_tags are reused; no backfill is needed for wallpaper types.
