#!/usr/bin/env python3
"""채안이의 꼬마 PPT 스튜디오 앱 아이콘 — icon.svg 를 PNG(512·192·180)로 만든다. `python3 make_icon.py` 로 실행."""
import os
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/tmp/pw')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/tmp/pwlibs/usr/lib/x86_64-linux-gnu:/workspace/tmp/syslibs')
from playwright.sync_api import sync_playwright
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'icons')
os.makedirs(OUT, exist_ok=True)
SVG = os.path.join(HERE, 'icon.svg')

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
    pg.goto('file://' + SVG)
    pg.wait_for_timeout(200)
    pg.screenshot(path=os.path.join(OUT, 'icon-512.png'), omit_background=True)
    b.close()

img = Image.open(os.path.join(OUT, 'icon-512.png')).convert('RGBA')
img.save(os.path.join(OUT, 'icon-512.png'), 'PNG', optimize=True)
img.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'), 'PNG', optimize=True)
img.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'), 'PNG', optimize=True)
print('saved icons ->', OUT)
