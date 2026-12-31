#!/usr/bin/env python3
"""MOODBOX 앱 아이콘 — icon.svg 를 PNG(512·192·180)로 만든다."""
import os

os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/tmp/pw')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/tmp/pwlibs/usr/lib/x86_64-linux-gnu:/workspace/tmp/syslibs')

from playwright.sync_api import sync_playwright
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'icons')
os.makedirs(OUT, exist_ok=True)
SVG = os.path.join(HERE, 'icon.svg')

html = (
    '<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}'
    'svg{display:block;width:512px;height:512px}</style></head><body>'
    + open(SVG, encoding='utf-8').read()
    + '</body></html>'
)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
    pg.set_content(html)
    pg.wait_for_timeout(400)
    pg.screenshot(path=os.path.join(OUT, 'icon-512.png'), omit_background=True)
    b.close()

img = Image.open(os.path.join(OUT, 'icon-512.png')).convert('RGBA')
# 둥근 모서리 바깥은 투명하게 유지하면서 RGB 저장
img.save(os.path.join(OUT, 'icon-512.png'), 'PNG', optimize=True)
img.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'), 'PNG', optimize=True)
# iOS 홈 화면 아이콘은 불투명이어야 검은 테두리가 생기지 않음 → 짙은 먹색 위에 합치기
flat = Image.new('RGBA', img.size, (20, 20, 22, 255))
flat.alpha_composite(img)
flat.resize((180, 180), Image.LANCZOS).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'), 'PNG', optimize=True)
print('saved icons ->', OUT)
