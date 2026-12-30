# Wallpaper API

Cloudflare Worker + D1 API for the mini-program. `DB` is the D1 binding and `ADMIN_KEY` is a Worker secret. All normal responses use `{ "code": 0, "data": ... }`; errors use `{ "code": status, "message": ... }`.

## Endpoints

- `GET /wallpaper-api/health`: health check.
- `GET /wallpaper-api/home`: banner, entry counts, announcement, latest albums, featured wallpapers, and total.
- `GET /wallpaper-api/list?tab=featured|latest|albums|pair|lockscreen&page=1&pageSize=30`: paginated wallpapers; optional `cat`, `tag`, and `album` filters.
- `GET /wallpaper-api/search?q=...`: wallpapers, matching albums, hot tags, and non-empty categories.
- `GET /wallpaper-api/detail?id=...`: wallpaper, tags, album metadata, and related wallpapers.
- `POST /wallpaper-api/stats` with `{ "id": "...", "event": "view|fav|save" }`: increment public counters.
- `POST /wallpaper-api/admin/import` with `{ "items": [...] }`: idempotent manifest import. Send `x-admin-key` matching the `ADMIN_KEY` secret. Album IDs use `<date>-<cat>-<issue>` when a series contains `第X期`, otherwise `<date>-<cat>`.

## Deploy

1. Create a D1 database named `wallpaper` and replace `REPLACE_WITH_D1_ID` in `wrangler.toml`.
2. Initialize the schema with `wrangler d1 execute wallpaper --file=schema.sql`.
3. Set the secret: `wrangler secret put ADMIN_KEY`.
4. Deploy from this directory with `wrangler deploy` and configure the listed route.

The worker also accepts the same paths without the `/wallpaper-api` prefix for local tests. Reads are cached for 60 seconds; CORS allows GET and POST.
