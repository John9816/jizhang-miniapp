#!/usr/bin/env python3
"""壁纸上传 Cloudflare R2 并生成 manifest.json。

桶 duckmusic-apk（自定义域名 dl.751152.xyz 已绑），壁纸放 wallpaper/ 前缀：
  wallpaper/manifest.json
  wallpaper/bizhi/<YYYY-MM-DD>/01.jpg ... 09.jpg   公众号每日9张贴图原图
  wallpaper/thumb/bizhi/<YYYY-MM-DD>/01.jpg ...    瀑布流缩略图（宽540）
  wallpaper/local/<cat>-<n>.jpg                     小程序包内示例图的远程副本

用法：
  python3 scripts/upload-wallpaper.py                 # 全量：示例图 + bizhi 全部9张系列
  python3 scripts/upload-wallpaper.py --date 2026-12-30 --cat cat --title "冬日橘猫·第4期｜xxx"
                                                      # 只传某一天并刷新 manifest（日更同步用）

token 读 ~/.config/cloudflare/token（mode 600），不写进仓库。
新系列日期不在 SERIES 表里时，用 --cat/--title 传入，并把该行补进 SERIES 再提交。
"""
import argparse, io, json, os, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path

BUCKET = "duckmusic-apk"
BASE = "https://dl.751152.xyz/wallpaper"
TOKEN_FILE = Path.home() / ".config/cloudflare/token"
ADMIN_KEY_FILE = Path.home() / ".config/wallpaper-api/admin-key"
WALLPAPER_API = "https://dl.751152.xyz/wallpaper-api/admin/import"
REPO = Path(__file__).resolve().parent.parent
BIZHI_ROOT = Path.home() / "workspace/goals/3000/files"
THUMB_CACHE = Path("/tmp/wallpaper-thumbs")

# 日期 -> (分类, 系列标题)；与公众号已发贴图清单一致
SERIES = {
    "2026-12-19": ("song", "宋式冬至·第1期｜雪落人间"),
    "2026-12-20": ("song", "宋式冬至·第2期｜围炉听雪"),
    "2026-12-21": ("song", "宋式冬至·第3期｜雪后清晨"),
    "2026-12-22": ("song", "宋式冬至·第4期｜冬至夜话"),
    "2026-12-23": ("song", "宋式冬至·第5期｜岁末红梅"),
    "2026-12-24": ("song", "宋式冬至·第6期｜雪夜灯火"),
    "2026-12-25": ("song", "宋式冬至·第7期｜岁末守岁"),
    "2026-12-26": ("cat", "冬日橘猫·第1期｜雪地围巾猫"),
    "2026-12-27": ("cat", "冬日橘猫·第2期｜抱梅花的猫"),
    "2026-12-28": ("cat", "冬日橘猫·第3期｜围炉烤橘"),
    "2026-12-29": ("pet", "冬日柯基·第1期｜雪地短腿"),
    "2026-12-30": ("pet", "冬日柯基·第2期｜跳起来接雪球"),
}
CATS = [
    {"id": "all", "name": "全部"},
    {"id": "cat", "name": "橘猫"},
    {"id": "pet", "name": "萌宠"},
    {"id": "song", "name": "宋式"},
]
SAMPLE_TITLES = {"song": "宋式冬至", "cat": "冬日橘猫", "scene": "冬日风景"}


def api(token, method, path, data=None, ctype=None):
    req = urllib.request.Request(
        "https://api.cloudflare.com/client/v4" + path, data=data, method=method,
        headers={"Authorization": "Bearer " + token, **({"Content-Type": ctype} if ctype else {})})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def account_id(token):
    d = api(token, "GET", "/accounts")
    if not d.get("success") or not d.get("result"):
        raise SystemExit("取 account 失败: %s" % d.get("errors"))
    return d["result"][0]["id"]


def put(token, acct, key, data, ctype):
    d = api(token, "PUT", f"/accounts/{acct}/r2/buckets/{BUCKET}/objects/{key}", data, ctype)
    if not d.get("success"):
        raise SystemExit(f"上传失败 {key}: {d.get('errors')}")
    return key


def thumb_bytes(src: Path) -> bytes:
    cache = THUMB_CACHE / (src.parent.name + "-" + src.name)
    if cache.exists() and cache.stat().st_mtime >= src.stat().st_mtime:
        return cache.read_bytes()
    from PIL import Image
    im = Image.open(src).convert("RGB")
    if im.width > 540:
        im = im.resize((540, round(im.height * 540 / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=80)
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_bytes(buf.getvalue())
    return buf.getvalue()


def bizhi_items():
    items = []
    for date in sorted(SERIES, reverse=True):  # 最新在前
        cat, title = SERIES[date]
        d = BIZHI_ROOT / f"bizhi-{date}"
        for i in range(1, 10):
            f = d / f"{i:02d}.jpg"
            if not f.exists():
                print(f"缺图跳过 {f}", file=sys.stderr)
                continue
            items.append({
                "id": f"bizhi-{date}-{i:02d}", "cat": cat, "date": date,
                "title": f"{title} · {i}", "series": title,
                "thumb": f"{BASE}/thumb/bizhi/{date}/{i:02d}.jpg",
                "full": f"{BASE}/bizhi/{date}/{i:02d}.jpg",
                "_file": f,
            })
    return items


def sample_items():
    items = []
    for cat in ("song", "cat", "scene"):
        for i in range(1, 5):
            f = REPO / "images/wallpaper" / f"{cat}-{i}.jpg"
            items.append({
                "id": f"{cat}-{i}", "cat": cat, "date": "",
                "title": f"{SAMPLE_TITLES[cat]} · {i}", "series": SAMPLE_TITLES[cat],
                "thumb": f"{BASE}/local/{cat}-{i}.jpg",
                "full": f"{BASE}/local/{cat}-{i}.jpg",
                "_file": f,
            })
    return items


def album_id(item):
    import re
    match = re.search(r"第\s*(\d+)\s*期", item.get("series", "") or item.get("title", ""))
    return "%s-%s%s" % (item.get("date", ""), item.get("cat", ""), "-" + str(int(match.group(1))) if match else "")


def sync_d1(items):
    try:
        key = ADMIN_KEY_FILE.read_text().strip()
    except OSError:
        print("警告：找不到 D1 管理密钥，跳过 D1 同步")
        return
    if not key:
        print("警告：D1 管理密钥为空，跳过 D1 同步")
        return
    req = urllib.request.Request(WALLPAPER_API, data=json.dumps({"items": items}, ensure_ascii=False).encode(), method="POST",
        headers={"Content-Type": "application/json", "x-admin-key": key})
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            result = json.load(res)
        if result.get("code") != 0:
            print("警告：D1 同步失败：%s" % result)
        else:
            print("D1 已同步：%s 张" % result.get("data", {}).get("imported", len(items)))
    except Exception as exc:
        print("警告：D1 同步失败：%s" % exc)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", help="只传这一天的 bizhi-YYYY-MM-DD")
    ap.add_argument("--cat", help="指定目标图片分类 id")
    ap.add_argument("--title", help="新日期的系列标题")
    ap.add_argument("--type", choices=("wallpaper", "chat-bg", "avatar", "emoji", "pendant", "pair"))
    ap.add_argument("--pair-group", help="情侣图组 ID")
    ap.add_argument("--featured", type=int, help="精选权重")
    ap.add_argument("--tags", help="逗号分隔标签；空字符串清空")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    if args.date and args.date not in SERIES:
        if not (args.cat and args.title):
            raise SystemExit(f"{args.date} 不在 SERIES 表里，需 --cat 和 --title，并补进脚本 SERIES")
        SERIES[args.date] = (args.cat, args.title)

    items, samples = bizhi_items(), sample_items()
    todo = [it for it in items if not args.date or it["date"] == args.date]
    metadata = {key: value for key, value in {
        "cat": args.cat, "type": args.type, "pair_group": args.pair_group,
        "featured": args.featured, "tags": [tag.strip() for tag in args.tags.replace("，", ",").split(",") if tag.strip()] if args.tags is not None else None,
    }.items() if value is not None}
    for item in todo:
        item.update(metadata)
    if not args.date:
        todo += samples
    print(f"待传 {len(todo)} 张（清单共 {len(items)} 张贴图 + {len(samples)} 张示例）")
    if args.dry_run:
        d1_items = [it for it in items if not args.date or it["date"] == args.date]
        print(f"将同步 D1：{len(d1_items)} 张")
        target = d1_items if args.date else items
        if target:
            latest = sorted(target, key=lambda it: (it.get("date", ""), it.get("series", "")), reverse=True)[0]
            aid = album_id(latest)
            print(f"专辑 albumId：{aid}")
            print(f"深链：pages/album/album?id={aid}")
        return

    token = TOKEN_FILE.read_text().strip()
    acct = account_id(token)
    for n, it in enumerate(todo, 1):
        f = it["_file"]
        put(token, acct, "wallpaper/" + it["full"].split("/wallpaper/", 1)[1],
            f.read_bytes(), "image/jpeg")
        if "/thumb/" in it["thumb"]:
            put(token, acct, "wallpaper/" + it["thumb"].split("/wallpaper/", 1)[1],
                thumb_bytes(f), "image/jpeg")
        if n % 20 == 0 or n == len(todo):
            print(f"  {n}/{len(todo)}")

    manifest = {
        "version": 1,
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "base": BASE,
        "categories": CATS,
        "items": [{k: v for k, v in it.items() if not k.startswith("_")} for it in items],
        "samples": [{k: v for k, v in it.items() if not k.startswith("_")} for it in samples],
    }
    put(token, acct, "wallpaper/manifest.json",
        json.dumps(manifest, ensure_ascii=False, indent=1).encode(), "application/json")
    print(f"manifest 已更新：{BASE}/manifest.json（{len(items)} 张）")
    d1_items = [{k: v for k, v in it.items() if not k.startswith("_")} for it in items if not args.date or it["date"] == args.date]
    sync_d1(d1_items)
    if d1_items:
        target = sorted(d1_items, key=lambda it: (it.get("date", ""), it.get("series", "")), reverse=True)[0]
        aid = album_id(target)
        print(f"专辑 albumId：{aid}")
        print(f"深链：pages/album/album?id={aid}")


if __name__ == "__main__":
    main()
