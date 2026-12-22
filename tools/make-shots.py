#!/usr/bin/env python3
"""Render the four deterministic ?shot= poses at 1280x480 with headless
Chromium, then palette-quantize each PNG so it stays under 256 KiB.
Usage: python3 tools/make-shots.py [chrome-binary]"""
import glob
import hashlib
import os
import subprocess
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSES = [
    ("cover", "01-cover.png"),
    ("uv", "02-uv-keypad.png"),
    ("prisma", "03-prisma-dial.png"),
    ("victory", "04-victory.png"),
]
CAP = 262144


def find_chrome():
    if len(sys.argv) > 1:
        return sys.argv[1]
    hits = sorted(glob.glob(os.path.expanduser(
        "~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome")))
    if not hits:
        raise SystemExit("no chromium found; pass its path as argv[1]")
    return hits[-1]


def main():
    chrome = find_chrome()
    out_dir = os.path.join(ROOT, "screenshots")
    os.makedirs(out_dir, exist_ok=True)
    seen = {}
    for pose, name in POSES:
        raw = os.path.join(out_dir, ".raw-" + name)
        url = "file://" + os.path.join(ROOT, "game", "index.html") + "?shot=" + pose
        subprocess.run(
            [chrome, "--headless", "--no-sandbox", "--disable-gpu",
             "--hide-scrollbars", "--window-size=1280,800",
             "--virtual-time-budget=3000", "--screenshot=" + raw, url],
            check=True, capture_output=True)
        img = Image.open(raw).convert("RGB")
        assert img.size == (1280, 800), (name, img.size)
        final = os.path.join(out_dir, name)
        for colors in (256, 192, 128, 96, 64):
            img.quantize(colors=colors, method=Image.MEDIANCUT).save(
                final, optimize=True)
            if os.path.getsize(final) <= CAP:
                break
        os.remove(raw)
        size = os.path.getsize(final)
        digest = hashlib.sha256(open(final, "rb").read()).hexdigest()
        assert size <= CAP, (name, size)
        assert digest not in seen, ("duplicate shot", name, seen.get(digest))
        seen[digest] = name
        print(f"{name} pose={pose} size={size} sha256={digest[:16]}")
    print(f"shots={len(POSES)} distinct={len(seen)} cap={CAP} ok")


if __name__ == "__main__":
    main()
