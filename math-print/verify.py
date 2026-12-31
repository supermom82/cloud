#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""하루 한 장 연산 학습지 자동 검증.

1) 수학 정확성: 13개 단원 × 100개 시드 = 1,300장(26,000문제)을 페이지의 생성 엔진에서 뽑아
   Python(Fraction/Decimal)으로 독립 재검산 — NaN/float 오류/음수 뺄셈/0 나눗셈/약분 누락/중복 문제 확인.
2) DOM·레이아웃: 13개 단원 × 문제 수 10/16/20/24 = 52개 조합에서 문제 수·정답 수·세로셈·분수선·점선 작업칸·
   넘침(클리핑) 여부를 실제 렌더링 rect로 확인.
3) 조작: 새 문제 뽑기 · 정답 보기/숨기기 · 학년/단원/문제 수/세로·가로 전환.
4) 인쇄: 13개 단원 × 4가지 문제 수 = 52개 PDF가 정확히 2쪽(문제지 1쪽 + 정답지 1쪽)인지,
   정답지만 인쇄는 1쪽인지 확인. 대표 2종은 PNG로 변환해 downloads/ 에 저장.
5) 산출물: downloads/math-print-desktop.png · math-print-a4-4th.png · math-print-a4-6th.png.
"""
import os, sys, re, json, math, time, argparse
from fractions import Fraction
from decimal import Decimal
from collections import Counter

os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/tmp/pw')
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/tmp/pwlibs/usr/lib/x86_64-linux-gnu:/workspace/tmp/syslibs')

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, 'index.html')
URL = 'file://' + APP
WS_ROOT = '/workspace'
DL = os.path.join(WS_ROOT, 'downloads')
TMP = os.path.join(WS_ROOT, 'tmp', 'math-print')

UNITS = ['add3', 'sub3', 'mix3', 'mul', 'div', 'frac4', 'dec4', 'mixed4', 'fdiv', 'ddiv', 'ratio', 'prop', 'eq6']
GRADE_OF = dict(add3=4, sub3=4, mix3=4, mul=4, div=4, frac4=4, dec4=4, mixed4=4, fdiv=6, ddiv=6, ratio=6, prop=6, eq6=6)
VERTICAL_UNITS = {'add3', 'sub3', 'mix3', 'mul'}
COUNTS = [10, 16, 20, 24]
ALLOWED = {
    'add3': {'add'}, 'sub3': {'sub'}, 'mix3': {'add', 'sub'}, 'mul': {'mul'},
    'div': {'div'}, 'frac4': {'frac'}, 'dec4': {'dec'}, 'mixed4': {'calc', 'box'},
    'fdiv': {'fdiv'}, 'ddiv': {'ddiv'},
    'ratio': {'ratioFrac', 'ratioDec', 'percent', 'percentOf', 'baseOf'},
    'prop': {'simpRatio', 'propEq', 'propShare'}, 'eq6': {'eq', 'calc'},
}
# 실명 금지어(이스케이프로만 보관해 저장소 파일에는 이름이 남지 않게 함)
FORBIDDEN = ['\uc0c8\uc544', '\ucc44\uc548', '\ucc44\uc6d0', '\uc8fc\ud76c', '\uc601\ucca0', '\u0053aea', 'Chae\u0061n']
ARTIFACT = re.compile(r'NaN|undefined|Infinity|null')
DEC_RE = re.compile(r'^\d+(\.\d{1,2})?$')
DEC13_RE = re.compile(r'^\d+(\.\d{1,3})?$')

FAILS = []
CHECKS = [0]


def ok(cond, msg, bucket=None):
    CHECKS[0] += 1
    if not cond:
        FAILS.append(msg)
        if bucket is not None and len(bucket) < 40:
            bucket.append(msg)


def isint(x):
    return isinstance(x, int) and not isinstance(x, bool)


# ---------------------------------------------------------------- exact helpers
def frac_val(m):
    return Fraction(m['w'] * m['d'] + m['n'], m['d'])


def canon_mixed(m):
    if not isinstance(m, dict):
        return False
    w, n, d = m.get('w'), m.get('n'), m.get('d')
    if not (isint(w) and isint(n) and isint(d)):
        return False
    if w < 0 or d < 1 or n < 0 or n >= d:
        return False
    if n == 0:
        return d == 1
    return d >= 2 and math.gcd(n, d) == 1


def frac_text(m):
    if m['n'] == 0:
        return str(m['w'])
    s = '%d/%d' % (m['n'], m['d'])
    return ('%d %s' % (m['w'], s)) if m['w'] else s


def carries(a, b):
    c = carry = 0
    while a > 0 or b > 0:
        s = a % 10 + b % 10 + carry
        if s >= 10:
            c += 1
            carry = 1
        else:
            carry = 0
        a //= 10
        b //= 10
    return c


def borrows(a, b):
    c = borrow = 0
    while a > 0 or b > 0:
        d = a % 10 - borrow - b % 10
        if d < 0:
            c += 1
            borrow = 1
        else:
            borrow = 0
        a //= 10
        b //= 10
    return c


class ExprError(Exception):
    pass


def eval_expr(expr):
    s = expr.replace(' ', '').replace('\u00d7', '*').replace('\u00f7', '/').replace('\u2212', '-')
    pos = [0]

    def primary():
        if pos[0] < len(s) and s[pos[0]] == '(':
            pos[0] += 1
            v = e_add()
            if pos[0] >= len(s) or s[pos[0]] != ')':
                raise ExprError('paren')
            pos[0] += 1
            return v
        st = pos[0]
        while pos[0] < len(s) and s[pos[0]].isdigit():
            pos[0] += 1
        if st == pos[0]:
            raise ExprError('num')
        return int(s[st:pos[0]])

    def term():
        v = primary()
        while pos[0] < len(s) and s[pos[0]] in '*/':
            op = s[pos[0]]
            pos[0] += 1
            r = primary()
            if op == '*':
                v = v * r
            else:
                if r == 0 or v % r != 0:
                    raise ExprError('div')
                v //= r
        return v

    def e_add():
        v = term()
        while pos[0] < len(s) and s[pos[0]] in '+-':
            op = s[pos[0]]
            pos[0] += 1
            r = term()
            v = v + r if op == '+' else v - r
            if v < 0:
                raise ExprError('neg')
        return v

    out = e_add()
    if pos[0] != len(s):
        raise ExprError('tail')
    return out


def josa_ro(n):
    return '\uc73c\ub85c' if (abs(n) % 10) in (0, 3, 6) else '\ub85c'   # 으로 / 로


def verify_eq(d):
    form, x, a, b, c = d.get('form'), d.get('x'), d.get('a'), d.get('b'), d.get('c')
    if not (isint(x) and x > 0 and isint(a) and a > 0 and isint(c) and c >= 0):
        return False
    if form == 'x+a':
        return x + a == c
    if form == 'x-a':
        return x - a == c
    if form == 'a-x':
        return a - x == c
    if form == 'ax':
        return a * x == c
    if form == 'x/a':
        return x == a * c
    if form == 'a/x':
        return a == c * x
    if form == 'ax+b':
        return isint(b) and a * x + b == c
    if form == 'ax-b':
        return isint(b) and a * x - b == c
    return False


# ---------------------------------------------------------------- one problem
def check_problem(unit, p):
    errs = []
    d = p.get('d')
    if not isinstance(d, dict) or not d.get('kind'):
        return ['missing data']
    k = d['kind']
    if k not in ALLOWED[unit]:
        errs.append('kind %s not allowed for %s' % (k, unit))
    for f in ('mt', 'at', 'mh', 'ah'):
        v = p.get(f)
        if not isinstance(v, str) or not v.strip():
            errs.append('%s empty' % f)
        elif ARTIFACT.search(v):
            errs.append('%s artifact: %r' % (f, v))
    if errs:
        return errs

    def E(m):
        errs.append(m)

    if k == 'add':
        a, b, ans = d['a'], d['b'], d['ans']
        if not (isint(a) and isint(b) and 100 <= a <= 999 and 100 <= b <= 999):
            E('add operands not 3-digit: %r %r' % (a, b))
        if not (isint(ans) and a + b == ans):
            E('add answer wrong: %r + %r = %r' % (a, b, ans))
        if p['at'] != str(ans):
            E('add ansText')
        if not p['v']:
            E('add vertical html missing')
        if p['mt'] != '%d + %d =' % (a, b):
            E('add mainText: %r' % p['mt'])
        if ('<span class="vn">%d</span>' % a) not in p['vh'] or ('<span class="vn">%d</span>' % b) not in p['vh'] or '<span class="vo">+</span>' not in p['vh']:
            E('add vertical html operands')
    elif k == 'sub':
        a, b, ans = d['a'], d['b'], d['ans']
        if not (isint(a) and isint(b) and 100 <= a <= 999 and 100 <= b <= 999):
            E('sub operands not 3-digit: %r %r' % (a, b))
        if not (a > b and isint(ans) and a - b == ans and ans > 0):
            E('sub not positive/exact: %r - %r = %r' % (a, b, ans))
        if p['at'] != str(ans):
            E('sub ansText')
        if not p['v']:
            E('sub vertical html missing')
        if p['mt'] != '%d \u2212 %d =' % (a, b):
            E('sub mainText: %r' % p['mt'])
        if ('<span class="vn">%d</span>' % a) not in p['vh'] or ('<span class="vn">%d</span>' % b) not in p['vh'] or '<span class="vo">\u2212</span>' not in p['vh']:
            E('sub vertical html operands')
    elif k == 'mul':
        a, b, ans, sub = d['a'], d['b'], d['ans'], d.get('sub')
        if not (isint(a) and isint(b) and a * b == ans and isint(ans) and ans > 0):
            E('mul wrong: %r * %r = %r' % (a, b, ans))
        if p['at'] != str(ans):
            E('mul ansText')
        if not p['v']:
            E('mul vertical html missing')
        if p['mt'] != '%d \u00d7 %d =' % (a, b):
            E('mul mainText: %r' % p['mt'])
        if ('<span class="vn">%d</span>' % a) not in p['vh'] or ('<span class="vn">%d</span>' % b) not in p['vh'] or '<span class="vo">\u00d7</span>' not in p['vh']:
            E('mul vertical html operands')
        if sub == 'A':
            if not (20 <= a <= 90 and 20 <= b <= 90 and a % 10 == 0 and b % 10 == 0):
                E('mul A form: %d x %d' % (a, b))
        elif sub == 'B':
            if not (a % 100 == 0 and 200 <= a <= 900 and 2 <= b <= 9):
                E('mul B form: %d x %d' % (a, b))
        elif sub == 'C':
            if not (100 <= a <= 999 and 2 <= b <= 9):
                E('mul C form: %d x %d' % (a, b))
        elif sub == 'D':
            if not (100 <= a <= 999 and 10 <= b <= 99):
                E('mul D form: %d x %d' % (a, b))
        else:
            E('mul unknown sub')
    elif k == 'div':
        dv, ds, q, r = d['dividend'], d['divisor'], d['q'], d['r']
        if not (isint(dv) and isint(ds) and isint(q) and isint(r) and ds > 0):
            E('div types')
        else:
            if not (q * ds + r == dv and 0 <= r < ds and q >= 1 and dv > ds):
                E('div relation: %d / %d -> q=%d r=%d' % (dv, ds, q, r))
            exp = str(q) if r == 0 else '%d \u2026 %d' % (q, r)
            if p['at'] != exp:
                E('div ansText %r vs %r' % (p['at'], exp))
            if p['mt'] != '%d \u00f7 %d =' % (dv, ds):
                E('div mainText')
            if d.get('sub') == 'A':
                if not (dv >= 100 and dv <= 999 and ds in (20, 30, 40, 50, 60, 70, 80, 90)):
                    E('div A form: %d / %d' % (dv, ds))
            elif d.get('sub') == 'B':
                if not (11 <= dv <= 999 and 12 <= ds <= 99 and ds % 10 != 0):
                    E('div B form: %d / %d' % (dv, ds))
            else:
                E('div unknown sub')
    elif k == 'frac':
        a, b, ans, op = d['a'], d['b'], d['ans'], d['op']
        if op not in ('+', '\u2212'):
            E('frac op')
        else:
            if not (canon_mixed(a) and canon_mixed(b) and canon_mixed(ans)):
                E('frac not canonical: %r %r %r' % (a, b, ans))
            else:
                va, vb = frac_val(a), frac_val(b)
                vr = va + vb if op == '+' else va - vb
                if vr != frac_val(ans) or vr <= 0:
                    E('frac value: %s %s %s = %s (ans %s)' % (a, b, op, vr, frac_val(ans)))
                if b['n'] == 0:
                    E('frac second operand integer')
                if a['n'] != 0 and a['d'] != b['d']:
                    E('frac denominators differ: %r %r' % (a, b))
                if p['at'] != frac_text(ans):
                    E('frac ansText')
                if ans['w'] > 8:
                    E('frac answer whole too big')
            if op not in p['mt']:
                E('frac mainText op')
    elif k == 'dec':
        a, b, ans, op = d['a'], d['b'], d['ans'], d['op']
        if not (DEC_RE.match(a) and DEC_RE.match(b) and DEC_RE.match(ans)):
            E('dec format: %r %r %r' % (a, b, ans))
        if op not in ('+', '\u2212'):
            E('dec op')
        else:
            da, db = Decimal(a), Decimal(b)
            dr = da + db if op == '+' else da - db
            if dr != Decimal(ans) or dr <= 0:
                E('dec value: %s %s %s = %s (ans %s)' % (a, op, b, dr, ans))
            if a == b:
                E('dec equal operands')
            if '.' not in a and '.' not in b:
                E('dec both integers')
            for v in (a, b, ans):
                if '.' in v and v.endswith('0'):
                    E('dec trailing zero %r' % v)
            if p['at'] != ans:
                E('dec ansText')
            if p['mt'] != '%s %s %s =' % (a, op, b):
                E('dec mainText %r' % p['mt'])
    elif k == 'calc':
        expr, ans = d['expr'], d['ans']
        if not re.match(r'^[0-9+\-\u2212\u00d7\u00f7() ]+$', expr):
            E('calc expr chars %r' % expr)
        try:
            v = eval_expr(expr)
        except ExprError as ex:
            E('calc expr invalid %r (%s)' % (expr, ex))
            v = None
        if v is not None and (v != ans or not isint(ans) or ans < 0):
            E('calc value %r = %r but ans %r' % (expr, v, ans))
        if p['at'] != str(ans):
            E('calc ansText')
        if p['mt'] != expr + ' =':
            E('calc mainText')
    elif k == 'box':
        x, kk, c, op, box = d['x'], d['known'], d['result'], d['op'], d['box']
        if not (isint(x) and isint(kk) and isint(c) and x > 0 and kk > 0 and c >= 0):
            E('box types')
        else:
            lhs_ok = False
            if op == '+':
                lhs_ok = (x + kk == c if box == 'L' else kk + x == c)
            elif op == '\u2212':
                lhs_ok = (x - kk == c if box == 'L' else kk - x == c)
            elif op == '\u00d7':
                lhs_ok = (x * kk == c if box == 'L' else kk * x == c)
            elif op == '\u00f7':
                if box == 'L':
                    lhs_ok = (x % kk == 0 and x // kk == c)
                else:
                    lhs_ok = (kk % x == 0 and kk // x == c)
            if not lhs_ok:
                E('box relation: op=%s box=%s x=%d known=%d result=%d' % (op, box, x, kk, c))
            if p['at'] != str(x):
                E('box ansText')
            if '\u25a1' not in p['mt'] or box not in ('L', 'R'):
                E('box mainText')
            if 'class="bx"' not in p['mh']:
                E('box html')
    elif k == 'fdiv':
        a, b, ans, sub = d['a'], d['b'], d['ans'], d.get('sub')
        if not (canon_mixed(a) and canon_mixed(b) and canon_mixed(ans)):
            E('fdiv not canonical %r %r %r' % (a, b, ans))
        else:
            vb = frac_val(b)
            if vb == 0:
                E('fdiv zero divisor')
            else:
                vr = frac_val(a) / vb
                if vr != frac_val(ans) or vr <= 0:
                    E('fdiv value %s / %s = %s (ans %s)' % (frac_val(a), vb, vr, frac_val(ans)))
            if p['at'] != frac_text(ans):
                E('fdiv ansText')
            if sub == 'nn':
                if not (a['n'] == 0 and b['n'] == 0 and b['w'] >= 2 and a['w'] >= 1 and a['w'] % b['w'] != 0):
                    E('fdiv nn form %r / %r' % (a, b))
            elif sub == 'fn':
                if not (b['n'] == 0 and 2 <= b['w'] <= 9):
                    E('fdiv fn form %r / %r' % (a, b))
            elif sub == 'ff':
                if not (a['n'] > 0 and b['n'] >= 0):
                    E('fdiv ff form %r / %r' % (a, b))
            else:
                E('fdiv unknown sub')
    elif k == 'ddiv':
        dv, ds, ans, sub = d['dividend'], d['divisor'], d['ans'], d.get('sub')
        if not (DEC_RE.match(dv) and DEC_RE.match(ds) and DEC_RE.match(ans)):
            E('ddiv format %r / %r = %r' % (dv, ds, ans))
        else:
            if Decimal(ds) == 0:
                E('ddiv zero divisor')
            if Decimal(ds) * Decimal(ans) != Decimal(dv):
                E('ddiv not exact: %s / %s != %s' % (dv, ds, ans))
            if '.' not in dv:
                E('ddiv dividend not decimal %r' % dv)
            if '.' in ans and ans.endswith('0'):
                E('ddiv ans trailing zero %r' % ans)
            if sub == 'dn':
                if not re.match(r'^\d+$', ds) or not (2 <= int(ds) <= 9):
                    E('ddiv dn divisor %r' % ds)
            elif sub == 'dd':
                if '.' not in ds:
                    E('ddiv dd divisor not decimal %r' % ds)
            else:
                E('ddiv unknown sub')
            if p['at'] != ans:
                E('ddiv ansText')
            if p['mt'] != '%s \u00f7 %s =' % (dv, ds):
                E('ddiv mainText')
    elif k == 'ratioFrac':
        a, b, ans = d['a'], d['b'], d['ans']
        if not (isint(a) and isint(b) and a > 0 and b > 0 and gcd2(a, b) >= 2 and a % b != 0):
            E('ratioFrac input %r : %r' % (a, b))
        if not canon_mixed(ans):
            E('ratioFrac answer not canonical %r:%r -> %r' % (a, b, ans))
        else:
            if not (isint(a) and isint(b) and b > 0) or frac_val(ans) != Fraction(a, b):
                E('ratioFrac answer %r:%r -> %r' % (a, b, ans))
            if p['at'] != frac_text(ans):
                E('ratioFrac ansText')
        if not ('%d : %d' % (a, b) in p['mt']):
            E('ratioFrac mainText')
    elif k == 'ratioDec':
        a, b, ans = d['a'], d['b'], d['ans']
        if not (isint(a) and isint(b) and a > 0 and b > 0 and DEC13_RE.match(ans) and '.' in ans):
            E('ratioDec input %r:%r ans %r' % (a, b, ans))
        else:
            if ans.endswith('0'):
                E('ratioDec trailing zero %r' % ans)
            dp = len(ans.split('.')[1])
            if not (1 <= dp <= 3):
                E('ratioDec dp %r' % ans)
            if Fraction(Decimal(ans)) != Fraction(a, b):
                E('ratioDec value %r:%r != %r' % (a, b, ans))
            if a % b == 0:
                E('ratioDec integer ratio %r:%r' % (a, b))
        if p['at'] != ans:
            E('ratioDec ansText')
        if not ('%d : %d' % (a, b) in p['mt']):
            E('ratioDec mainText')
    elif k == 'percent':
        a, b, ans = d['a'], d['b'], d['ans']
        if not (isint(a) and isint(b) and isint(ans) and 0 < a < b and ans * b == a * 100):
            E('percent %r of %r -> %r' % (a, b, ans))
        if p['at'] != '%d%%' % ans:
            E('percent ansText')
        if not (p['mt'].startswith(str(a)) and (' %d\uc758 ' % b) in p['mt'] and '%' in p['mt']):
            E('percent mainText %r' % p['mt'])
    elif k == 'percentOf':
        base, pct, ans = d['base'], d['pct'], d['ans']
        if not (isint(base) and isint(pct) and isint(ans) and ans * 100 == base * pct):
            E('percentOf %r of %r%% -> %r' % (pct, base, ans))
        if p['at'] != str(ans):
            E('percentOf ansText')
        if not (p['mt'].startswith(str(base)) and ('%d%%' % pct) in p['mt']):
            E('percentOf mainText %r' % p['mt'])
    elif k == 'baseOf':
        pct, part, ans = d['pct'], d['part'], d['ans']
        if not (isint(pct) and isint(part) and isint(ans) and ans > 0 and part * 100 == ans * pct):
            E('baseOf %r%% of ? = %r -> %r' % (pct, part, ans))
        if p['at'] != str(ans):
            E('baseOf ansText')
        if not (('%d%%' % pct) in p['mt'] and str(part) in p['mt']):
            E('baseOf mainText %r' % p['mt'])
    elif k == 'simpRatio':
        a, b, aa, ab = d['a'], d['b'], d['ansA'], d['ansB']
        if not (isint(a) and isint(b) and isint(aa) and isint(ab) and a * ab == b * aa and math.gcd(aa, ab) == 1 and aa < a and ab < b and a != b):
            E('simpRatio %r:%r -> %r:%r' % (a, b, aa, ab))
        if p['at'] != '%d : %d' % (aa, ab):
            E('simpRatio ansText')
        if p['mt'] != '%d : %d' % (a, b):
            E('simpRatio mainText')
    elif k == 'propEq':
        t = d['terms']
        if not (isinstance(t, list) and len(t) == 4 and all(isint(v) and v > 0 for v in t)):
            E('propEq terms')
        else:
            if t[0] * t[3] != t[1] * t[2]:
                E('propEq not proportional %r' % t)
            bi = d['boxIdx']
            if not (isint(bi) and 0 <= bi <= 3 and t[bi] == d['x'] and d['x'] > 0):
                E('propEq box/x %r %r' % (bi, d['x']))
            if p['at'] != str(d['x']):
                E('propEq ansText')
            if '\u25a1' not in p['mt'] or 'class="bx"' not in p['mh']:
                E('propEq box html/text')
    elif k == 'propShare':
        total, r1, r2, ans1, ans2, item = d['total'], d['r1'], d['r2'], d['ans1'], d['ans2'], d['item']
        if not (isint(total) and isint(r1) and isint(r2) and isint(ans1) and isint(ans2) and total > 0 and r1 > 0 and r2 > 0):
            E('propShare types')
        else:
            if not (ans1 + ans2 == total and ans1 * (r1 + r2) == total * r1 and ans2 * (r1 + r2) == total * r2):
                E('propShare value total=%r r=%r:%r ans=%r,%r' % (total, r1, r2, ans1, ans2))
            if math.gcd(r1, r2) != 1 or r1 == r2:
                E('propShare ratio not simplest')
            if item not in ('\uac1c', '\uc1a1\uc774', '\uc790\ub8e8', '\ub9c8\ub9ac'):
                E('propShare item %r' % item)
            if p['at'] != '%d%s, %d%s' % (ans1, item, ans2, item):
                E('propShare ansText')
            if ('%d%s\ub97c %d : %d%s \ub098\ub204\uba74' % (total, item, r1, r2, josa_ro(r2))) not in p['mt']:
                E('propShare mainText wording %r' % p['mt'])
    elif k == 'eq':
        if not verify_eq(d):
            E('eq not satisfied: %r' % d)
        if p['at'] != str(d['x']):
            E('eq ansText')
        if 'class="var"' not in p['mh']:
            E('eq x html')

    if k not in ('add', 'sub', 'mul') and p['v']:
        E('unexpected vertical html for %s' % k)
    if k in ('add', 'sub', 'mul') and not p['vh']:
        E('missing vertical html for %s' % k)
    return errs


def gcd2(a, b):
    return math.gcd(a, b)


# ---------------------------------------------------------------- sheet check
def check_sheet(unit, sheet, stats):
    errs = []
    probs = sheet['problems']
    if len(probs) != 20:
        errs.append('problem count %d' % len(probs))
    mts = [p['mt'] for p in probs]
    if len(set(mts)) != len(mts):
        errs.append('duplicate problem in one sheet')
    if [p['n'] for p in probs] != list(range(1, 21)):
        errs.append('numbering broken')
    for i, p in enumerate(probs):
        for e in check_problem(unit, p):
            errs.append('#%d %s' % (i + 1, e))
        stats['kind'][p['d']['kind']] += 1
        if 'sub' in p['d']:
            stats['sub'][p['d']['sub']] += 1
    kinds = Counter(p['d']['kind'] for p in probs)

    if unit in ('add3', 'mix3'):
        adds = [p['d'] for p in probs if p['d']['kind'] == 'add']
        if adds:
            ncarry = sum(1 for d in adds if carries(d['a'], d['b']) >= 1)
            if unit == 'add3' and ncarry < 12:
                errs.append('add3 carry problems %d < 12' % ncarry)
            if unit == 'mix3' and (len(adds) != 10 or ncarry < 6):
                errs.append('mix3 add composition %d carry %d' % (len(adds), ncarry))
            stats['carry'] += ncarry
    if unit in ('sub3', 'mix3'):
        subs = [p['d'] for p in probs if p['d']['kind'] == 'sub']
        if subs:
            nbor = sum(1 for d in subs if borrows(d['a'], d['b']) >= 1)
            if unit == 'sub3' and nbor < 12:
                errs.append('sub3 borrow problems %d < 12' % nbor)
            if unit == 'mix3' and (len(subs) != 10 or nbor < 6):
                errs.append('mix3 sub composition %d borrow %d' % (len(subs), nbor))
            stats['borrow'] += nbor
    if unit == 'mul':
        c = Counter(p['d'].get('sub') for p in probs)
        if c['A'] < 3 or c['B'] < 3 or c['C'] < 6 or c['D'] < 6:
            errs.append('mul composition %r' % dict(c))
    if unit == 'div':
        c = Counter(p['d'].get('sub') for p in probs)
        exact = sum(1 for p in probs if p['d']['r'] == 0)
        if c['A'] < 6 or c['B'] < 8 or exact < 3:
            errs.append('div composition A=%d B=%d exact=%d' % (c['A'], c['B'], exact))
    if unit == 'frac4':
        ops = Counter(p['d']['op'] for p in probs)
        if ops['+'] < 8 or ops['\u2212'] < 8:
            errs.append('frac4 ops %r' % dict(ops))
    if unit == 'dec4':
        ops = Counter(p['d']['op'] for p in probs)
        same = diff = 0
        for p in probs:
            dp_a = len(p['d']['a'].split('.')[1]) if '.' in p['d']['a'] else 0
            dp_b = len(p['d']['b'].split('.')[1]) if '.' in p['d']['b'] else 0
            if dp_a == dp_b and dp_a > 0:
                same += 1
            elif dp_a != dp_b:
                diff += 1
        if ops['+'] < 8 or ops['\u2212'] < 8 or same < 7 or diff < 6:
            errs.append('dec4 composition +%d -%d same=%d diff=%d' % (ops['+'], ops['\u2212'], same, diff))
    if unit == 'mixed4':
        if kinds['calc'] != 10 or kinds['box'] != 10:
            errs.append('mixed4 composition %r' % dict(kinds))
    if unit == 'fdiv':
        c = Counter(p['d'].get('sub') for p in probs)
        if c['nn'] < 4 or c['fn'] < 5 or c['ff'] < 8:
            errs.append('fdiv composition %r' % dict(c))
    if unit == 'ddiv':
        c = Counter(p['d'].get('sub') for p in probs)
        if c['dn'] < 10 or c['dd'] < 6:
            errs.append('ddiv composition %r' % dict(c))
        for p in probs:
            if p['d'].get('sub') == 'dd' and '.' not in p['d']['ans']:
                stats['ddiv_int_quot'] += 1
    if unit == 'ratio':
        if kinds['percent'] < 4 or kinds['ratioDec'] < 4 or kinds['percentOf'] < 4 or kinds['ratioFrac'] < 2 or kinds['baseOf'] < 2:
            errs.append('ratio composition %r' % dict(kinds))
    if unit == 'prop':
        if kinds['simpRatio'] < 3 or kinds['propEq'] < 8 or kinds['propShare'] < 4:
            errs.append('prop composition %r' % dict(kinds))
    if unit == 'eq6':
        if kinds['eq'] < 8 or kinds['calc'] < 8:
            errs.append('eq6 composition %r' % dict(kinds))
        for p in probs:
            if p['d']['kind'] == 'eq':
                stats['eq_form'][p['d']['form']] += 1
    return errs


# ---------------------------------------------------------------- JS snippets
PULL_JS = """(args) => {
  const [unit, seeds] = args;
  const out = [];
  for (let s = 1; s <= seeds; s++) {
    const seed = s * 7919 + 13;
    const sh = MathPrint.generateSheet(unit, 20, seed, { vertical: true });
    out.push({ seed: seed, code: sh.code, problems: sh.problems.map(p => ({
      d: p.data, mt: p.mainText, at: p.ansText, mh: p.mainHTML, ah: p.ansHTML,
      vh: p.verticalHTML || '', v: !!p.verticalHTML, n: p.n })) });
  }
  return out;
}"""

DET_JS = """(args) => {
  const [unit, count, seed] = args;
  const a = JSON.stringify(MathPrint.generateSheet(unit, count, seed, { vertical: true }));
  const b = JSON.stringify(MathPrint.generateSheet(unit, count, seed, { vertical: true }));
  const c = JSON.stringify(MathPrint.generateSheet(unit, count, seed + 1, { vertical: true }));
  const d = JSON.stringify(MathPrint.generateSheet(unit, count, seed, { vertical: false }));
  return { same: a === b, diffSeed: a !== c, diffOrient: a !== d, a: JSON.parse(a).problems.map(p => p.mainText), d: JSON.parse(d).problems.map(p => p.mainText) };
}"""

DOMCHECK_JS = """() => {
  const out = { issues: [] };
  const ws = document.getElementById('sheet-ws'), ak = document.getElementById('sheet-ak');
  const probs = Array.from(ws.querySelectorAll('.prob'));
  const anss = Array.from(ak.querySelectorAll('.ansrow'));
  out.probs = probs.length; out.anss = anss.length;
  out.vs = ws.querySelectorAll('.vs').length;
  out.vertClass = ws.querySelectorAll('.prob.vert').length;
  out.fr = ws.querySelectorAll('.fr').length;
  out.probsWithFr = probs.filter(p => p.querySelector('.fr')).length;
  out.textual = ws.querySelectorAll('.pmain.textual').length;
  out.box = ws.querySelectorAll('.bx').length;
  out.varx = ws.querySelectorAll('.var').length;
  out.ansblank = ws.querySelectorAll('.ansblank').length;
  out.worksvg = ws.querySelectorAll('.work svg').length;
  out.akFr = ak.querySelectorAll('.fr').length;
  out.wsText = ws.innerText; out.akText = ak.innerText;
  out.pvDesc = document.getElementById('pv-desc').textContent;
  out.seedcode = document.getElementById('seedcode').textContent;
  out.pvSeed = document.getElementById('pv-seed').textContent;
  out.orientHidden = document.getElementById('orient-opt').hidden;
  out.akHidden = document.getElementById('col-ak').hidden;
  out.wsScroll = ws.scrollHeight; out.wsClient = ws.clientHeight;
  out.akScroll = ak.scrollHeight; out.akClient = ak.clientHeight;
  const sc = ws.getBoundingClientRect().width / ws.offsetWidth;
  const E = 1.5 + 1.5 * (1 - sc);
  const sr = ws.getBoundingClientRect();
  const contentBox = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { left: r.left + parseFloat(cs.paddingLeft) * sc, right: r.right - parseFloat(cs.paddingRight) * sc, top: r.top + parseFloat(cs.paddingTop) * sc, bottom: r.bottom - parseFloat(cs.paddingBottom) * sc }; };
  const cb = contentBox(ws);
  probs.forEach((p, i) => {
    const pr = p.getBoundingClientRect();
    const body = p.querySelector('.pbody');
    const br = body.getBoundingClientRect();
    const mr = p.querySelector('.pmain').getBoundingClientRect();
    const wr = p.querySelector('.work').getBoundingClientRect();
    const tag = '#' + (i + 1);
    if (pr.bottom > cb.bottom + E) out.issues.push('cell below content bottom ' + tag + ' by ' + Math.round(pr.bottom - cb.bottom));
    if (pr.right > cb.right + E) out.issues.push('cell beyond content right ' + tag);
    if (mr.right > br.right + E) out.issues.push('main right clipped ' + tag + ' by ' + Math.round(mr.right - br.right));
    if (mr.left < br.left - E) out.issues.push('main left clipped ' + tag);
    if (mr.bottom > wr.top + E) out.issues.push('main overlaps work ' + tag + ' by ' + Math.round(mr.bottom - wr.top));
    if (wr.bottom > br.bottom + E) out.issues.push('work below cell ' + tag + ' by ' + Math.round(wr.bottom - br.bottom));
    if (wr.height < 8) out.issues.push('work area too short ' + tag + ' h=' + Math.round(wr.height));
    if (pr.height < 30) out.issues.push('row too short ' + tag);
  });
  const acb = contentBox(ak);
  anss.forEach((a, i) => {
    const ar = a.getBoundingClientRect();
    const am = a.querySelector('.amain').getBoundingClientRect();
    const tag = '#' + (i + 1);
    if (am.right > ar.right + E) out.issues.push('answer right overflow ' + tag);
    if (ar.bottom > acb.bottom + E) out.issues.push('answer row below content ' + tag);
  });
  const foot = ws.querySelector('.sfoot').getBoundingClientRect();
  if (foot.bottom > sr.bottom + E) out.issues.push('ws footer outside sheet');
  const afoot = ak.querySelector('.sfoot').getBoundingClientRect();
  if (afoot.bottom > ak.getBoundingClientRect().bottom + E) out.issues.push('ak footer outside sheet');
  // header mast must not collide with caps
  const mastT = ws.querySelector('.mast-t').getBoundingClientRect();
  const caps = ws.querySelector('.caps').getBoundingClientRect();
  if (mastT.right > caps.left + E) out.issues.push('mast title collides with caps by ' + Math.round(mastT.right - caps.left));
  const akTitle = ak.querySelector('.mast-t').getBoundingClientRect();
  const akNote = ak.querySelector('.aknote').getBoundingClientRect();
  if (akTitle.right > akNote.left + E) out.issues.push('ak title collides with note');
  out.docOverflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  return out;
}"""

ENGINE_DOM_JS = """(args) => {
  const [unit, count, seed] = args;
  const sh = MathPrint.generateSheet(unit, count, seed, { vertical: true });
  const ws = document.getElementById('sheet-ws'), ak = document.getElementById('sheet-ak');
  const probs = Array.from(ws.querySelectorAll('.prob')), anss = Array.from(ak.querySelectorAll('.ansrow'));
  const norm = s => s.replace(/\\s+/g, '');
  const issues = [];
  for (let i = 0; i < count; i++) {
    const p = sh.problems[i];
    const at = norm(anss[i].querySelector('.amain').innerText);
    const k = p.data.kind;
    if (k === 'frac' || k === 'fdiv' || k === 'ratioFrac') {
      const m = p.data.ans;
      if (m.n > 0) {
        if (at.indexOf(String(m.d)) < 0) issues.push('ans frac den missing #' + (i + 1));
        if (at.indexOf(String(m.n)) < 0) issues.push('ans frac num missing #' + (i + 1));
        if (m.w && at.indexOf(String(m.w)) < 0) issues.push('ans frac whole missing #' + (i + 1));
        if (!anss[i].querySelector('.fr')) issues.push('ans frac html missing #' + (i + 1));
      } else {
        if (at !== String(m.w)) issues.push('ans integer mismatch #' + (i + 1) + ': ' + at + ' vs ' + m.w);
        if (anss[i].querySelector('.fr')) issues.push('unexpected frac html #' + (i + 1));
      }
    } else if (k === 'eq') {
      if (at !== ('x=' + norm(p.ansText))) issues.push('ans eq mismatch #' + (i + 1) + ': ' + at + ' vs x=' + norm(p.ansText));
    } else {
      if (at !== norm(p.ansText)) issues.push('ans mismatch #' + (i + 1) + ': ' + at + ' vs ' + norm(p.ansText));
    }
    const pt = norm(probs[i].innerText);
    const nums = (p.mainText.match(/\\d+(?:\\.\\d+)?/g) || []);
    for (const nm of nums) { if (pt.indexOf(nm) < 0) { issues.push('problem number missing #' + (i + 1) + ' ' + nm); break; } }
    const badge = norm(probs[i].querySelector('.pnum').innerText);
    if (badge !== String(i + 1).padStart(2, '0')) issues.push('badge #' + (i + 1) + ' = ' + badge);
  }
  return issues;
}"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', type=int, default=100)
    ap.add_argument('--skip-pdf-all', action='store_true')
    args = ap.parse_args()
    os.makedirs(TMP, exist_ok=True)
    os.makedirs(DL, exist_ok=True)
    t0 = time.time()
    report = {'math': {}, 'dom': {}, 'controls': {}, 'print': {}, 'static': {}}

    # ---------------------------------------------------------- 0) static
    for fn in ('index.html', 'manifest.webmanifest', 'icon.svg', 'make_icon.py', 'verify.py'):
        fp = os.path.join(HERE, fn)
        if not os.path.exists(fp):
            continue
        txt = open(fp, encoding='utf-8').read()
        for name in FORBIDDEN:
            ok(name not in txt, 'forbidden name %r found in %s' % (name, fn))
    src = open(APP, encoding='utf-8').read()
    ok('@media print' in src, 'missing print CSS')
    ok('size: A4' in src or 'size:A4' in src, 'missing @page A4')
    ok('@page' in src, 'missing @page')
    ok('dotgrid' in src and '#CBD5E1' in src, 'missing dot grid')
    ok('Pretendard' in src and 'JetBrains+Mono' in src, 'fonts missing')
    for c in ('#2563EB', '#059669', '#0F172A', '#4F46E5'):
        ok(c in src, 'missing palette color ' + c)
    for banned in ('#FACC15', '#FDE68A', '#F472B6', '#FB7185', '#FFE4E6', 'Jua'):
        ok(banned not in src, 'banned pastel/yellow-pink token present: ' + banned)
    report['static'] = {'ok': True, 'checks': CHECKS[0], 'fails': len(FAILS)}

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={'width': 1100, 'height': 1200})
        pg = ctx.new_page()
        console_errs = []
        pg.on('pageerror', lambda e: console_errs.append('PAGEERROR ' + str(e)))
        pg.on('console', lambda m: console_errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
        pg.goto(URL)
        pg.wait_for_timeout(900)

        units_meta = pg.evaluate('() => MathPrint.units')
        ok(len(units_meta) == 13, 'expected 13 units, got %d' % len(units_meta))
        ok([u['id'] for u in units_meta if u['grade'] == 4] == ['add3', 'sub3', 'mix3', 'mul', 'div', 'frac4', 'dec4', 'mixed4'], '4th grade unit order wrong')
        ok([u['id'] for u in units_meta if u['grade'] == 6] == ['fdiv', 'ddiv', 'ratio', 'prop', 'eq6'], '6th grade unit order wrong')
        ok(sum(1 for u in units_meta if u['vertical']) == 4, 'vertical-capable units should be 4')

        # ---------------------------------------------------------- 1) math: 13 x 100 seeds
        stats = {'kind': Counter(), 'sub': Counter(), 'eq_form': Counter(), 'carry': 0, 'borrow': 0, 'ddiv_int_quot': 0}
        total_problems = 0
        for unit in UNITS:
            sheets = pg.evaluate(PULL_JS, [unit, args.seeds])
            ok(len(sheets) == args.seeds, 'sheets count %s' % unit)
            unit_probs = 0
            for si, sheet in enumerate(sheets):
                errs = check_sheet(unit, sheet, stats)
                for e in errs:
                    FAILS.append('%s seed=%s: %s' % (unit, sheet['seed'], e))
                CHECKS[0] += 1 + len(errs)
                unit_probs += len(sheet['problems'])
                # forbidden names / artifacts in generated text
                for p in sheet['problems']:
                    blob = p['mt'] + p['mh'] + p['at'] + p['ah']
                    for nm in FORBIDDEN:
                        if nm in blob:
                            FAILS.append('%s: forbidden name in problem' % unit)
                    if ARTIFACT.search(blob):
                        FAILS.append('%s: artifact in problem text' % unit)
            total_problems += unit_probs
            report['math'][unit] = unit_probs
            print('[math] %-7s %4d problems verified (seeds=%d)' % (unit, unit_probs, args.seeds), flush=True)
        report['math_total'] = total_problems
        report['math_stats'] = {
            'kinds': dict(stats['kind']), 'subs': dict(stats['sub']), 'eq_forms': dict(stats['eq_form']),
            'carry_problems': stats['carry'], 'borrow_problems': stats['borrow'], 'ddiv_integer_quotients': stats['ddiv_int_quot'],
        }
        ok(total_problems == 13 * args.seeds * 20, 'total problems mismatch %d' % total_problems)
        ok(stats['ddiv_int_quot'] > 0, 'no integer-quotient decimal division problems generated')
        for form in ('x+a', 'x-a', 'a-x', 'ax', 'x/a', 'a/x', 'ax+b', 'ax-b'):
            ok(stats['eq_form'][form] > 0, 'eq form missing: ' + form)

        # determinism
        for unit in UNITS:
            det = pg.evaluate(DET_JS, [unit, 20, 20261231])
            ok(det['same'], 'not deterministic: ' + unit)
            ok(det['diffSeed'], 'seed does not change sheet: ' + unit)
            if unit in VERTICAL_UNITS:
                ok(det['diffOrient'], 'orientation does not change sheet: ' + unit)
        print('[math] determinism checked', flush=True)

        # ---------------------------------------------------------- 2) DOM/layout, 13 units x 4 counts
        dom_runs = 0
        for unit in UNITS:
            for count in COUNTS:
                pg.goto('%s?unit=%s&count=%d&seed=314159265&vert=1&ans=1' % (URL, unit, count))
                pg.wait_for_timeout(260)
                info = pg.evaluate(DOMCHECK_JS)
                dom_runs += 1
                tag = '%s/%d' % (unit, count)
                ok(info['probs'] == count, tag + ' prob count %d' % info['probs'])
                ok(info['anss'] == count, tag + ' ans count %d' % info['anss'])
                ok(not info['issues'], tag + ' layout issues: ' + '; '.join(info['issues'][:6]))
                for blob_name in ('wsText', 'akText'):
                    ok(not ARTIFACT.search(info[blob_name]), tag + ' artifact in ' + blob_name)
                ok(not info['akHidden'], tag + ' answer page hidden by default')
                ok('하루 한 장 연산 학습지' in info['wsText'], tag + ' worksheet title missing')
                for label in ('이름', '날짜', '시간', '점수'):
                    ok(label in info['wsText'], tag + ' fill-in missing: ' + label)
                ok(('GRADE %d' % GRADE_OF[unit]) in info['wsText'], tag + ' grade badge missing')
                ok(('하루 한 장 연산 학습지' in info['akText']) and ('정답지' in info['akText']), tag + ' answer key header missing')
                ok(('SEED #' in info['akText']) and (info['seedcode'].replace('#', '') in info['akText']), tag + ' answer key seed missing')
                ok(('SEED #' in info['wsText']) and (info['seedcode'].replace('#', '') in info['wsText']), tag + ' worksheet seed missing')
                ok(('1 / 2' in info['wsText']) and ('2 / 2' in info['akText']), tag + ' page numbers missing')
                ok(info['worksvg'] == count, tag + ' dot-grid workspace missing (%d)' % info['worksvg'])
                ok(info['wsScroll'] <= info['wsClient'] + 1 and info['akScroll'] <= info['akClient'] + 1, tag + ' sheet overflow %r %r' % (info['wsScroll'], info['wsClient']))
                ok(info['docOverflowX'] <= 0, tag + ' page horizontal overflow %d' % info['docOverflowX'])
                if unit in VERTICAL_UNITS:
                    ok(info['vs'] == count and info['vertClass'] == count, tag + ' vertical stacks %d' % info['vs'])
                    ok(info['ansblank'] == 0, tag + ' vertical sheet should not have inline blank')
                    ok(info['orientHidden'] is False, tag + ' orientation toggle hidden')
                    ok('세로셈' in info['pvDesc'], tag + ' pvDesc missing 세로셈')
                else:
                    ok(info['vs'] == 0 and info['vertClass'] == 0, tag + ' unexpected vertical stacks')
                    ok(info['orientHidden'] is True, tag + ' orientation toggle shown')
                if unit == 'frac4':
                    ok(info['probsWithFr'] == count, tag + ' fraction problems %d' % info['probsWithFr'])
                    ok(info['akFr'] >= count // 2, tag + ' answer fraction html %d' % info['akFr'])
                if unit == 'fdiv':
                    ok(info['probsWithFr'] >= count - 6, tag + ' fdiv fraction problems %d' % info['probsWithFr'])
                if unit == 'mixed4':
                    ok(info['box'] == count // 2, tag + ' box problems %d' % info['box'])
                    ok(info['ansblank'] == count // 2, tag + ' calc blanks %d' % info['ansblank'])
                if unit == 'eq6':
                    ok(info['varx'] == count // 2, tag + ' x equations %d' % info['varx'])
                    ok(info['ansblank'] == count // 2, tag + ' eq6 calc blanks %d' % info['ansblank'])
                if unit == 'ratio':
                    ok(info['textual'] == count, tag + ' ratio textual %d' % info['textual'])
                    ok(info['akFr'] >= 1, tag + ' ratio answer fraction html %d' % info['akFr'])
                    ok(info['probsWithFr'] == 0, tag + ' ratio problem should be text, not fraction' )
                if unit == 'prop':
                    ok(info['box'] >= count // 3, tag + ' prop box %d' % info['box'])
                    ok(info['textual'] >= count // 4, tag + ' prop share text %d' % info['textual'])
                if unit in ('div', 'dec4', 'ddiv'):
                    ok(info['ansblank'] == count, tag + ' inline blanks %d' % info['ansblank'])
                # DOM vs engine (answers & problem numbers in right order)
                mism = pg.evaluate(ENGINE_DOM_JS, [unit, count, 314159265])
                ok(not mism, tag + ' DOM/engine mismatch: ' + '; '.join(mism[:5]))
        report['dom'] = {'runs': dom_runs, 'ok': True}
        print('[dom] %d unit/count layouts verified' % dom_runs, flush=True)

        # horizontal orientation (가로셈)
        for unit in ('add3', 'sub3', 'mix3', 'mul'):
            pg.goto('%s?unit=%s&count=20&seed=314159265&vert=0&ans=1' % (URL, unit))
            pg.wait_for_timeout(250)
            info = pg.evaluate(DOMCHECK_JS)
            ok(info['vs'] == 0 and info['vertClass'] == 0, '가로셈 %s still vertical' % unit)
            ok(info['ansblank'] == 20, '가로셈 %s blanks %d' % (unit, info['ansblank']))
            ok('가로셈' in info['pvDesc'] and '가로셈' in info['wsText'], '가로셈 %s label' % unit)
            ok(not info['issues'], '가로셈 %s layout: %s' % (unit, '; '.join(info['issues'][:4])))
        # answers off → 1 page in DOM (col-ak hidden) & footer 1 / 1
        pg.goto('%s?unit=add3&count=20&seed=314159265&vert=1&ans=0' % URL)
        pg.wait_for_timeout(250)
        off = pg.evaluate("() => ({ hidden: document.getElementById('col-ak').hidden, checked: document.getElementById('with-answers').checked, pg: document.getElementById('pg-ws').textContent, pill: document.getElementById('pill-pages').textContent, pressed: document.getElementById('btn-ans').getAttribute('aria-pressed') })")
        ok(off['hidden'] and off['checked'] is False and off['pg'] == '1 / 1' and off['pressed'] == 'false', 'ans=0 initial state %r' % off)
        print('[dom] horizontal & answer-off checks done', flush=True)

        # ---------------------------------------------------------- 3) controls
        pg.goto(URL)
        pg.wait_for_timeout(900)
        c0 = pg.evaluate("() => ({ seed: document.getElementById('seedcode').textContent, text: document.getElementById('sheet-ws').innerText, grade: document.body.dataset.grade, accent: getComputedStyle(document.body).getPropertyValue('--accent').trim(), probs: document.querySelectorAll('#sheet-ws .prob').length, chips: [...document.querySelectorAll('#unit-chips .chip')].map(b => b.textContent), onChip: document.querySelector('#unit-chips .chip.on').textContent })")
        ok(c0['grade'] == '4' and c0['accent'] == '#2563EB', 'default grade theme %r' % c0['accent'])
        ok(c0['probs'] == 20 and c0['onChip'] == '3자리 덧셈' and c0['chips'][0] == '3자리 덧셈' and c0['chips'][1] == '3자리 뺄셈' and c0['chips'][2] == '3자리 덧셈·뺄셈 혼합', 'default 4th-grade course order %r' % c0['chips'])
        ok(len(c0['chips']) == 8, '4th grade chips %d' % len(c0['chips']))

        pg.click('#btn-new'); pg.wait_for_timeout(350)
        c1 = pg.evaluate("() => ({ seed: document.getElementById('seedcode').textContent, text: document.getElementById('sheet-ws').innerText })")
        ok(c1['seed'] != c0['seed'] and c1['text'] != c0['text'], '새 문제 뽑기 did not change sheet')
        ok(c1['seed'] in pg.evaluate("() => document.getElementById('pv-seed').textContent"), 'pv seed not synced')

        pg.click('#btn-ans'); pg.wait_for_timeout(200)
        st = pg.evaluate("() => ({ hidden: document.getElementById('col-ak').hidden, checked: document.getElementById('with-answers').checked, pg: document.getElementById('pg-ws').textContent, pressed: document.getElementById('btn-ans').getAttribute('aria-pressed') })")
        ok(st['hidden'] and st['checked'] is False and st['pg'] == '1 / 1' and st['pressed'] == 'false', '정답 숨기기 %r' % st)
        pg.click('#btn-ans'); pg.wait_for_timeout(200)
        st2 = pg.evaluate("() => ({ hidden: document.getElementById('col-ak').hidden, checked: document.getElementById('with-answers').checked, pg: document.getElementById('pg-ws').textContent, pressed: document.getElementById('btn-ans').getAttribute('aria-pressed') })")
        ok((not st2['hidden']) and st2['checked'] and st2['pg'] == '1 / 2' and st2['pressed'] == 'true', '정답 보기 %r' % st2)
        pg.click('label.switchwrap'); pg.wait_for_timeout(200)
        st3 = pg.evaluate("() => ({ hidden: document.getElementById('col-ak').hidden, checked: document.getElementById('with-answers').checked })")
        ok(st3['hidden'] and st3['checked'] is False, 'switch off %r' % st3)
        pg.click('label.switchwrap'); pg.wait_for_timeout(200)

        # grade 6
        pg.click('#grade-seg .g6'); pg.wait_for_timeout(400)
        g6 = pg.evaluate("() => ({ grade: document.body.dataset.grade, accent: getComputedStyle(document.body).getPropertyValue('--accent').trim(), chips: [...document.querySelectorAll('#unit-chips .chip')].map(b => b.textContent), on: document.querySelector('#unit-chips .chip.on').textContent, desc: document.getElementById('pv-desc').textContent, probs: document.querySelectorAll('#sheet-ws .prob').length, gb: document.querySelector('#sheet-ws .gbadge').textContent, seed: document.getElementById('seedcode').textContent })")
        ok(g6['grade'] == '6' and g6['accent'] == '#059669', 'grade 6 theme %r' % g6['accent'])
        ok(g6['chips'] == ['분수의 나눗셈', '소수의 나눗셈', '비와 비율 · 백분율', '비례식 · 비례배분', '기초 방정식 · 혼합 계산'], 'grade 6 chips %r' % g6['chips'])
        ok(g6['on'] == '분수의 나눗셈' and g6['desc'].startswith('6학년 · 분수의 나눗셈') and g6['gb'] == 'GRADE 6' and g6['probs'] == 20, 'grade 6 default %r' % g6)

        pg.click('#unit-chips .chip:nth-child(3)'); pg.wait_for_timeout(350)   # 비와 비율 · 백분율
        u3 = pg.evaluate("() => ({ desc: document.getElementById('pv-desc').textContent, textual: document.querySelectorAll('#sheet-ws .pmain.textual').length, chip: document.querySelector('#unit-chips .chip.on').textContent })")
        ok(u3['chip'] == '비와 비율 · 백분율' and u3['desc'].startswith('6학년 · 비와 비율') and u3['textual'] == 20, 'unit chip switch %r' % u3)

        pg.click('#grade-seg .g4'); pg.wait_for_timeout(350)
        g4 = pg.evaluate("() => ({ on: document.querySelector('#unit-chips .chip.on').textContent, desc: document.getElementById('pv-desc').textContent })")
        ok(g4['on'] == '3자리 덧셈' and g4['desc'].startswith('4학년 · 3자리 덧셈'), 'back to grade 4 resets unit %r' % g4)

        pg.click('#count-seg button[data-count="24"]'); pg.wait_for_timeout(350)
        k24 = pg.evaluate("() => ({ probs: document.querySelectorAll('#sheet-ws .prob').length, anss: document.querySelectorAll('#sheet-ak .ansrow').length, desc: document.getElementById('pv-desc').textContent, score: document.querySelector('#sheet-ws .cap:last-child').innerText })")
        ok(k24['probs'] == 24 and k24['anss'] == 24 and '24문제' in k24['desc'] and '/ 24' in k24['score'], 'count 24 switch %r' % k24)

        pg.click('#orient-seg button[data-vert="0"]'); pg.wait_for_timeout(350)
        ori = pg.evaluate("() => ({ vs: document.querySelectorAll('#sheet-ws .vs').length, blanks: document.querySelectorAll('#sheet-ws .ansblank').length, desc: document.getElementById('pv-desc').textContent, prob0: document.querySelector('#sheet-ws .prob').innerText.replace(/\\s+/g,' ') })")
        ok(ori['vs'] == 0 and ori['blanks'] == 24 and '가로셈' in ori['desc'], '가로셈 toggle %r' % ori)
        pg.click('#orient-seg button[data-vert="1"]'); pg.wait_for_timeout(300)

        pg.click('#unit-chips .chip:nth-child(2)'); pg.wait_for_timeout(350)   # 3자리 뺄셈
        u2 = pg.evaluate("() => ({ desc: document.getElementById('pv-desc').textContent, vs: document.querySelectorAll('#sheet-ws .vs').length })")
        ok(u2['desc'].startswith('4학년 · 3자리 뺄셈') and u2['vs'] == 24, '3자리 뺄셈 chip %r' % u2)

        href_info = pg.evaluate("() => location.href")
        report['controls'] = {'ok': True, 'href_after_controls': href_info}
        print('[controls] done; href=%s' % href_info, flush=True)

        # ---------------------------------------------------------- 4) print
        def print_pdf(unit, count, seed, vert=1, ans=1):
            pg.goto('%s?unit=%s&count=%d&seed=%d&vert=%d&ans=%d' % (URL, unit, count, seed, vert, ans))
            pg.wait_for_timeout(320)
            pg.emulate_media(media='print')
            pdf = pg.pdf(format='A4', print_background=True, prefer_css_page_size=True,
                         margin={'top': '0', 'bottom': '0', 'left': '0', 'right': '0'})
            pg.emulate_media(media='screen')
            return pdf

        import pymupdf
        import io

        def pdf_info(pdf_bytes):
            doc = pymupdf.open(stream=pdf_bytes, filetype='pdf')
            pages = []
            for p in doc:
                r = p.rect
                pages.append({'w': round(r.width, 2), 'h': round(r.height, 2), 'text': p.get_text()})
            doc.close()
            return pages

        # 4-1) all units x all counts = 52 PDFs -> exactly 2 pages
        if not args.skip_pdf_all:
            pdf_fail = 0
            for unit in UNITS:
                for count in COUNTS:
                    pages = pdf_info(print_pdf(unit, count, 314159265))
                    tg = 'pdf %s/%d' % (unit, count)
                    ok(len(pages) == 2, tg + ' pages=%d' % len(pages))
                    if len(pages) == 2:
                        ok(abs(pages[0]['w'] - 595.28) < 2 and abs(pages[0]['h'] - 841.89) < 2, tg + ' page size %r' % ((pages[0]['w'], pages[0]['h']),))
                        t0p = pages[0]['text']
                        t1p = pages[1]['text']
                        ok('하루 한 장 연산 학습지' in t0p and '이름' in t0p and '점수' in t0p, tg + ' worksheet header text missing')
                        ok('정답지' not in t0p, tg + ' worksheet page leaks 정답지')
                        ok('정답지' in t1p and '2 / 2' in t1p and '1 / 2' in t0p, tg + ' answer page text missing')
                        ok('GRADE %d' % GRADE_OF[unit] in t0p, tg + ' grade badge text missing')
                        ok('SEED #' in t0p and 'SEED #' in t1p, tg + ' seed text missing')
                        # problem count in print text: badges 01 .. count
                        ok(('01' in t0p) and (('%02d' % count) in t0p), tg + ' badges missing')
                        ok(ARTIFACT.search(t0p + t1p) is None, tg + ' artifact in pdf text')
                print('[pdf] %s done' % unit, flush=True)
            report['print']['all_units_pdfs'] = len(UNITS) * len(COUNTS)
        # 4-2) answers off -> 1 page
        one = pdf_info(print_pdf('add3', 20, 314159265, 1, 0))
        ok(len(one) == 1 and '정답지' not in one[0]['text'] and '1 / 1' in one[0]['text'], 'answers-off pdf pages=%d' % len(one))
        # 4-3) 4학년 mix3 20 & 6학년 fdiv 16 -> deliverable PDFs + PNGs
        for (unit, count, seed, base, expect_title, expect_grade) in (
            ('mix3', 20, 20261231, 'math-print-a4-4th', '3자리 덧셈·뺄셈 혼합', 'GRADE 4'),
            ('fdiv', 16, 20261231, 'math-print-a4-6th', '분수의 나눗셈', 'GRADE 6'),
        ):
            pdf_bytes = print_pdf(unit, count, seed, 1, 1)
            pdf_path = os.path.join(TMP, base + '.pdf')
            open(pdf_path, 'wb').write(pdf_bytes)
            pages = pdf_info(pdf_bytes)
            ok(len(pages) == 2, base + ' pages=%d' % len(pages))
            ok(expect_title in pages[0]['text'] and expect_title in pages[1]['text'], base + ' title text')
            ok(expect_grade in pages[0]['text'], base + ' grade text')
            ok('세로셈' in pages[0]['text'] if unit in VERTICAL_UNITS else True, base + ' vertical label')
            # render to png
            doc = pymupdf.open(pdf_path)
            imgs = []
            for idx, page in enumerate(doc):
                pix = page.get_pixmap(matrix=pymupdf.Matrix(1.7, 1.7))
                ip = os.path.join(TMP, '%s-p%d.png' % (base, idx + 1))
                pix.save(ip)
                imgs.append(ip)
            doc.close()
            from PIL import Image
            ims = [Image.open(x).convert('RGB') for x in imgs]
            gap = 26
            pad = 26
            W = sum(i.width for i in ims) + gap * (len(ims) - 1) + pad * 2
            H = max(i.height for i in ims) + pad * 2
            comp = Image.new('RGB', (W, H), (226, 232, 240))
            x = pad
            for i in ims:
                comp.paste(i, (x, pad))
                x += i.width + gap
            outpng = os.path.join(DL, base + '.png')
            comp.save(outpng, 'PNG', optimize=True)
            report['print'][base] = {'pdf': pdf_path, 'png': outpng, 'pages': len(pages), 'size': [pages[0]['w'], pages[0]['h']]}
            print('[print] %s -> %s (%d pages, %s)' % (base, outpng, len(pages), pages[0]['w']), flush=True)

        # 4-4) desktop screenshot + mobile sanity
        pg.emulate_media(media='screen')
        pg.set_viewport_size({'width': 1440, 'height': 1620})
        pg.goto('%s?unit=mix3&count=20&seed=20261231&vert=1&ans=1' % URL)
        pg.wait_for_timeout(1100)
        pg.evaluate("() => window.scrollTo(0, 0)")
        desk_path = os.path.join(DL, 'math-print-desktop.png')
        pg.screenshot(path=desk_path, full_page=False)
        dinfo = pg.evaluate("() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, scale: getComputedStyle(document.documentElement).getPropertyValue('--scale'), probs: document.querySelectorAll('#sheet-ws .prob').length })")
        ok(dinfo['w'] <= dinfo['cw'], 'desktop horizontal overflow')
        ok(dinfo['probs'] == 20, 'desktop probs')
        report['print']['desktop'] = {'path': desk_path, **dinfo}

        pg.set_viewport_size({'width': 390, 'height': 844})
        pg.goto('%s?unit=mix3&count=20&seed=20261231&vert=1&ans=1' % URL)
        pg.wait_for_timeout(900)
        minfo = pg.evaluate(DOMCHECK_JS)
        ok(minfo['docOverflowX'] <= 0, 'mobile horizontal overflow %d' % minfo['docOverflowX'])
        ok(not minfo['issues'], 'mobile layout issues: ' + '; '.join(minfo['issues'][:5]))
        pg.screenshot(path=os.path.join(TMP, 'mobile-top.png'), full_page=False)
        report['print']['mobile'] = {'overflowX': minfo['docOverflowX'], 'issues': len(minfo['issues'])}
        print('[screen] desktop & mobile screenshots done', flush=True)

        ok(not console_errs, 'console errors: %r' % console_errs[:5])
        browser.close()

    report['checks'] = CHECKS[0]
    report['fails'] = FAILS[:60]
    report['fail_count'] = len(FAILS)
    report['seconds'] = round(time.time() - t0, 1)
    with open(os.path.join(TMP, 'report.json'), 'w', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print('\n===== RESULT =====')
    print('checks:', CHECKS[0], 'fails:', len(FAILS), 'time:', report['seconds'], 's')
    if FAILS:
        for f in FAILS[:40]:
            print('FAIL:', f)
        sys.exit(1)
    print('ALL PASS')


if __name__ == '__main__':
    main()
