# Wallpaper API

Cloudflare Worker + D1 API for the mini-program. `DB` is the D1 binding. Success responses use `{ "code": 0, "data": ... }`; errors use `{ "code": status, "message": ... }` or a machine-readable `error` field.

## Endpoints

- `GET /wallpaper-api/health`: health check.
- `GET /wallpaper-api/home`: banner, `entries` with actual counts by type, announcement, latest albums, featured wallpapers, and total.
- `GET /wallpaper-api/list?tab=featured|latest|albums|pair|lockscreen&page=1&size=30`: returns `{items,total,page,pageSize,hasMore,album?}`. `pageSize` is accepted as an alias for `size` (maximum 60). Optional filters: `entry` (wallpaper type), `cat`, `tag`, and `album`. `featured` prioritizes positive weights, then views; unweighted items use a deterministic order within score bands. `albums` returns `type: "album"` cards with `id`, `cover`, `count`, `title` and `date`. `pair` returns one card per `pairGroup` with up to two members in `items`.
- `GET /wallpaper-api/search?q=...`: returns matching `items` and `albums`, plus `hotTags` and `categories` counted from stored relationships. Empty `q` returns discovery data without matches.
- `GET /wallpaper-api/detail?id=...`: returns `{item,related}`; `item` includes `tags` (names), `albumId`, `type`, `pairGroup` and `pairMate` (or `null`).
- `POST /wallpaper-api/stats` with `{ "id": "...", "event": "view|fav|save" }`: increment public counters.
- `POST /wallpaper-api/admin/import` with `{ "items": [...] }`: idempotent by wallpaper ID. Send `x-admin-key` matching `ADMIN_KEY`. Each item requires `id`, `cat`, `date`, `title`, `thumb`, and `full`; optional fields include `series`, `type` (`wallpaper`, `chat-bg`, `avatar`, `emoji`, `pendant`, or `pair`), `pair_group`, `featured`, and `tags` (array or comma-separated string). An explicit empty tag array clears tags; omitted metadata preserves existing values. Album IDs use `<date>-<cat>-<issue>` when a series contains `第X期`, otherwise `<date>-<cat>`.
- `POST /wallpaper-api/auth/login` with `{code,avatar?,nickname?}`: exchanges the WeChat login code and returns `{token,user:{nickname,avatar},expiresAt}` (`expiresAt` is Unix milliseconds). Missing `WX_APP_SECRET` returns HTTP 503 with `error: "WX_APP_SECRET_NOT_CONFIGURED"`.
- `POST /wallpaper-api/auth/profile` updates `avatar` or `nickname` and returns `{user}`. `POST /wallpaper-api/auth/logout` revokes the current session.
- `GET /wallpaper-api/sync` returns `{favs,saves,works}`. `POST` merges the same object and returns the merged collection. Items use `id` for favorites and works, `logId` for saves; conflicting updates are resolved by `updatedAt` or `time` in Unix milliseconds. Favorite and work removals use `deleted: true`. Work images and local filesystem paths are not synced.

## Deploy

1. Use the existing database configured in `wrangler.toml`, or create a D1 database named `wallpaper` and set its ID under `[[d1_databases]]`.
2. For a new remote database, run `wrangler d1 execute wallpaper --remote --file=schema.sql` from this directory. An existing database gets the missing columns and account tables automatically on the first data request; existing albums, wallpapers and tag relationships are preserved.
3. Run `wrangler secret put ADMIN_KEY` for imports and `wrangler secret put WX_APP_SECRET` using the secret for mini-program `wx92b3263b1f46227e`. Do not place these values in `wrangler.toml` or mini-program code. Sessions use random tokens (stored as hashes in D1) with a seven-day lifetime; no `SESSION_SECRET` is required.
4. Deploy with `wrangler deploy` and configure the route if needed. Add the Worker and image domains to the corresponding WeChat `request` and `downloadFile` allowlists.

The worker also accepts the same paths without the `/wallpaper-api` prefix for local tests. Public catalog reads are cacheable for 60 seconds. Profile, logout and sync require `Authorization: Bearer <token>` and return HTTP 401 on missing, expired or invalid tokens; account responses are not cacheable.

## Import example

```sh
python3 scripts/upload-wallpaper.py --date 2026-12-30 --cat cute \
  --title '清新可爱·第1期' --type pair --pair-group cute-01 \
  --featured 10 --tags '清新可爱,情侣'
```

Run the script from the repository root. The new flags apply to the selected import batch; for different pair IDs in one manifest, set `pair_group` per item when calling the import endpoint.

## Privacy disclosure

Disclose use of the WeChat account identifier for sign-in (only its SHA-256 hash is stored), user-selected avatars and nicknames, and synchronization of favorites, save history and work metadata. Explain the purpose of photo selection and album write permissions. Editing is local; neither source photos nor exported work images are uploaded. A copy of an avatar is uploaded only when the signed-in user chooses it as their account avatar.
