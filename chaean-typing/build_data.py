#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""채안이의 신문 타자 연습 — 신문독해 데이터(data.js) 만들기.

채안이 뉴스 앱(work/chaean-news/index.html)의 DATA 에서 주제별
핵심 낱말(words)과 본문 문장(body)을 뽑아 data.js 로 저장한다.
새 주제가 추가되면 이 폴더에서:

    python3 build_data.py                    # ../chaean-news/index.html 을 읽어 data.js 갱신
    python3 build_data.py /경로/index.html    # 다른 파일에서 읽기

"""
import json
import os
import re
import sys
from datetime import date
from pathlib import Path

os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/tmp/pw')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/tmp/pwlibs/usr/lib/x86_64-linux-gnu:/workspace/tmp/syslibs')

from playwright.sync_api import sync_playwright  # noqa: E402

HERE = Path(__file__).resolve().parent
DEFAULT_SRC = HERE.parent.parent / 'chaean-news' / 'index.html'
OUT = HERE / 'data.js'

EXTRACT_JS = r"""
() => {
  const clean = (h) => String(h)
    .replace(/<button[^>]*data-word="([^"]*)"[^>]*>([^<]*)<\/button>/g, (m, a, b) => b)
    .replace(/<[^>]+>/g, '');
  return DATA.map(t => ({
    id: t.id,
    menu: t.menu,
    badge: t.badge || '',
    title: t.title,
    summary: t.summary || '',
    body: (t.body || []).map(x => typeof x === 'string'
      ? { sub: null, text: clean(x) }
      : { sub: x.sub || null, text: clean(x.p || '') }),
    vocab: (t.vocab || []).map(v => ({
      word: v.word,
      hanja: v.hanja || '',
      meaning: v.meaning || '',
    })),
  }));
}
"""


def split_sentences(paragraph):
    """한 문단을 문장 단위로 나눈다. (마침표·물음표·느낌표 뒤 공백에서 자름)"""
    out = []
    for piece in re.split(r'(?<=[.!?])\s+', paragraph.strip()):
        piece = piece.strip()
        if piece:
            out.append(piece)
    return out


def main():
    src = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_SRC.resolve()
    if not src.exists():
        sys.exit(f'원본을 찾을 수 없어요: {src}')
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(src.as_uri())
        pg.wait_for_timeout(150)
        raw = pg.evaluate(EXTRACT_JS)
        b.close()

    topics = []
    for i, t in enumerate(raw, 1):
        label = t['menu'].split(' - ')[0].strip() if t.get('menu') else f'주제 {i:02d}'
        sentences = []
        for para in t['body']:
            for s in split_sentences(para['text']):
                sentences.append({'sub': para['sub'], 'text': s})
        topics.append({
            'id': t['id'],
            'label': label,
            'badge': t['badge'],
            'menu': t['menu'],
            'title': t['title'],
            'summary': t['summary'],
            'words': t['vocab'],
            'sentences': sentences,
        })

    data = {
        'source': "채안's 문해력 쑥쑥 뉴스",
        'updated': date.today().isoformat(),
        'topics': topics,
    }
    header = (
        '/* 채안이의 신문 타자 연습 · 신문독해 데이터 (자동 생성 파일)\n'
        ' * 원본: work/chaean-news/index.html → DATA (채안\'s 문해력 쑥쑥 뉴스)\n'
        ' * 새 주제가 생기면 이 폴더에서 `python3 build_data.py` 를 실행해 갱신하세요.\n'
        ' * 직접 고치지 말고 build_data.py 로 다시 만들어 주세요.\n'
        ' */\n'
    )
    body = json.dumps(data, ensure_ascii=False, indent=2)
    OUT.write_text(header + 'window.CHAEAN_TYPING_DATA = ' + body + ';\n', encoding='utf-8')
    print(f'data.js 저장 → {OUT}')
    for t in topics:
        print(f"  {t['label']} | {t['id']} | 낱말 {len(t['words'])}개 | 문장 {len(t['sentences'])}개 | {t['title']}")


if __name__ == '__main__':
    main()
