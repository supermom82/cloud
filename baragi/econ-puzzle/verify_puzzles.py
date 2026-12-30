#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
바라기 · 창작 초등 경제 낱말퍼즐 교차·품질 검증기 (v2)
검사 항목
 [구조]
 1. 격자 크기 8~11, 회차별 단어 수 5~8
 2. 모든 단어가 격자 안에 들어가고, 칸 글자가 단어와 100% 일치
 3. 교차 지점(가로·세로가 만나는 칸)의 글자가 서로 100% 일치
 4. 같은 방향 겹침 오류 없음 / 같은 두 단어가 두 칸 이상에서 만나지 않음
 5. 격자에서 만들어지는 모든 2글자 이상 연속 칸(run)이 정확히 등록된 단어 하나와 같은 칸 집합
    → 우연히 생긴 엉뚱한 단어/고립된 글자 없음
 6. 모든 단어가 교차로 이어진 하나의 덩어리(고립된 단어 없음)
 7. 막힌 칸이 아닌 모든 칸이 최소 한 단어에 속함
 8. 번호 매김(행 우선)이 연속적이고 모든 단어 시작 칸에 번호가 있음
 [품질]
 9.  같은 회차 안 부분 문자열 중복 금지 (예: 비밀 ∈ 비밀번호)
 10. 같은 회차 안 2글자 이상 어근 중복 금지 (예: 저축예금 & 저축은행 → '저축' 겹침)
 11. 1~10회 전체에서 똑같은 단어 중복 금지
 12. 열쇠(clue)에 정답 단어나 2글자 이상 일부가 그대로 들어가면 FAIL
     (같은 회차 다른 단어의 2글자 이상 일부가 열쇠에 들어가도 FAIL)
실행: python3 verify_puzzles.py [puzzles.json]
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
HANGUL = re.compile(r"^[가-힣]+$")

MIN_DIM, MAX_DIM = 8, 11
MIN_WORDS, MAX_WORDS = 5, 8
MIN_CLUE_LEN = 8


def cells_of(e):
    if e["dir"] == "A":
        return [(e["row"], e["col"] + i) for i in range(e["len"])]
    return [(e["row"] + i, e["col"]) for i in range(e["len"])]


def substrs2(w):
    """길이 2 이상의 모든 연속 부분 문자열"""
    out = set()
    n = len(w)
    for i in range(n):
        for j in range(i + 2, n + 1):
            out.add(w[i:j])
    return out


def bigrams(w):
    return {w[i:i + 2] for i in range(len(w) - 1)}


def verify_round(rd, errors, quality):
    rid = rd["id"]
    rows, cols = rd["rows"], rd["cols"]
    grid = rd["grid"]
    entries = rd["entries"]
    err = lambda msg: errors.append(f"[{rid}회] {msg}")

    if not (MIN_DIM <= rows <= MAX_DIM and MIN_DIM <= cols <= MAX_DIM):
        err(f"격자 크기 {rows}x{cols} 가 {MIN_DIM}~{MAX_DIM} 범위 밖")
    if len(grid) != rows or any(len(r) != cols for r in grid):
        err("grid 행/열 길이 불일치")
    if not (MIN_WORDS <= len(entries) <= MAX_WORDS):
        err(f"단어 수 {len(entries)} 가 {MIN_WORDS}~{MAX_WORDS} 범위 밖")

    answers = [e["answer"] for e in entries]

    # ── 품질: 같은 회차 안 중복 단어 / 부분 문자열 / 2글자 어근 ──
    if len(set(answers)) != len(answers):
        err("같은 회차에 중복된 정답 단어가 있음")
        quality["부분문자열"] += 1
    for i in range(len(answers)):
        for j in range(len(answers)):
            if i == j:
                continue
            a, b = answers[i], answers[j]
            if a != b and a in b:
                err(f"부분 문자열 중복: '{a}' 가 '{b}' 안에 들어 있음")
                quality["부분문자열"] += 1
    for i in range(len(answers)):
        for j in range(i + 1, len(answers)):
            a, b = answers[i], answers[j]
            if a == b:
                continue
            common = bigrams(a) & bigrams(b)
            if common:
                err(f"어근(2글자) 중복: '{a}' 와 '{b}' → {', '.join(sorted(common))}")
                quality["어근"] += 1

    # ── 품질: 열쇠에 정답 노출 ──
    round_sub = {}
    for w in answers:
        round_sub[w] = substrs2(w)
    for e in entries:
        clue = e.get("clue") or ""
        for w in answers:
            for part in round_sub[w]:
                if part in clue:
                    err(f"열쇠에 정답 노출: '{w}'의 '{part}' 가 열쇠(\"{clue}\")에 들어 있음")
                    quality["열쇠노출"] += 1
                    break

    # letter map from grid + start numbers
    grid_letters = {}
    start_nums = {}
    for r in range(rows):
        for c in range(cols):
            v = str(grid[r][c])
            if v == "#":
                continue
            if v.isdigit():
                start_nums[(r, c)] = int(v)
            elif v != ".":
                err(f"({r},{c}) 알 수 없는 칸 값 {v!r}")

    # entries: bounds, length, hangul, clue, consistency
    canonical = {}
    entry_cellsets = {}
    for e in entries:
        w = e["answer"]
        if not HANGUL.match(w):
            err(f"{w!r} 정답이 한글 음절이 아님")
        if e["len"] != len(w):
            err(f"{w} len 필드({e['len']})와 글자 수 불일치")
        if not e.get("clue") or len(e["clue"]) < MIN_CLUE_LEN:
            err(f"{w} 열쇠(clue)가 비었거나 너무 짧음")
        cs = cells_of(e)
        for i, (r, c) in enumerate(cs):
            if not (0 <= r < rows and 0 <= c < cols):
                err(f"{w} 칸 ({r},{c}) 격자 밖")
                continue
            v = str(grid[r][c])
            if v == "#":
                err(f"{w} 칸 ({r},{c}) 이 막힌 칸(#)")
            if (r, c) in canonical and canonical[(r, c)] != w[i]:
                err(f"교차 불일치 ({r},{c}): {canonical[(r,c)]} vs {w[i]} ({w})")
            canonical[(r, c)] = w[i]
        entry_cellsets[e["id"]] = frozenset(cs)
        sc = (e["row"], e["col"])
        if sc not in start_nums:
            err(f"{w} 시작 칸 {sc} 에 번호가 없음")
        elif start_nums[sc] != e["num"]:
            err(f"{w} 번호 {e['num']} != 격자 번호 {start_nums[sc]}")

    for r in range(rows):
        for c in range(cols):
            v = str(grid[r][c])
            if v == "#":
                if (r, c) in canonical:
                    err(f"({r},{c}) 막힌 칸인데 단어가 지나감")
                continue
            if (r, c) not in canonical:
                err(f"({r},{c}) 글자 칸인데 어떤 단어에도 속하지 않음(고립 칸)")

    # same-direction overlap
    seen_dir_cells = {}
    for e in entries:
        for rc in cells_of(e):
            key = (e["dir"], rc)
            if key in seen_dir_cells:
                err(f"같은 방향 겹침: {seen_dir_cells[key]} 와 {e['answer']} 가 {rc} 공유")
            seen_dir_cells[key] = e["answer"]

    # pair crosses at most once
    ids = [e["id"] for e in entries]
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            if len(entry_cellsets[ids[i]] & entry_cellsets[ids[j]]) > 1:
                err(f"'{ids[i]}' 와 '{ids[j]}' 가 두 칸 이상에서 만남")

    # maximal runs must equal an entry cell set exactly
    def scan(line):
        runs = []
        cur = []
        for rc in line:
            if rc in canonical:
                cur.append(rc)
            else:
                if len(cur) >= 2:
                    runs.append(list(cur))
                cur = []
        if len(cur) >= 2:
            runs.append(list(cur))
        return runs

    all_runs = []
    for r in range(rows):
        for run in scan([(r, c) for c in range(cols)]):
            all_runs.append(("A", run))
    for c in range(cols):
        for run in scan([(r, c) for r in range(rows)]):
            all_runs.append(("D", run))

    run_sets = {}
    for d, run in all_runs:
        fs = frozenset(run)
        if fs not in entry_cellsets.values():
            err(f"등록되지 않은 {'가로' if d=='A' else '세로'} 연속 칸 {run} (우연히 생긴 단어/덧붙은 글자)")
        else:
            run_sets[fs] = d
    for e in entries:
        if entry_cellsets[e["id"]] not in run_sets:
            err(f"{e['answer']} 칸이 하나의 연속된 단어 구간으로 나타나지 않음")

    # connectivity
    parent = {i: i for i in ids}

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb

    cell_owner = {}
    for e in entries:
        for rc in cells_of(e):
            if rc in cell_owner:
                union(cell_owner[rc], e["id"])
            else:
                cell_owner[rc] = e["id"]
    roots = {find(i) for i in ids}
    if len(roots) != 1:
        err(f"단어 덩어리가 {len(roots)}개로 끊어짐(고립된 단어 있음)")

    # numbering row-major contiguous
    expected = 0
    for r in range(rows):
        for c in range(cols):
            if (r, c) in start_nums:
                expected += 1
                if start_nums[(r, c)] != expected:
                    err(f"번호 순서 오류: ({r},{c}) {start_nums[(r,c)]} != {expected}")
    if start_nums and expected != max(start_nums.values()):
        err("번호 최댓값 불일치")

    # stats
    crossing_cells = {}
    for e in entries:
        for rc in cells_of(e):
            crossing_cells.setdefault(rc, set()).add(e["answer"])
    crosses = sum(1 for rc, ws in crossing_cells.items() if len(ws) > 1)
    return {
        "id": rid, "theme": rd.get("theme", ""), "size": f"{rows}x{cols}",
        "words": len(entries), "letters": len(canonical), "crossings": crosses,
        "entries": answers, "clues": {e["answer"]: e.get("clue", "") for e in entries},
    }


def verify_data(data, quiet=False):
    errors = []
    rounds = data.get("rounds", [])
    if len(rounds) != 10:
        errors.append(f"회차 수 {len(rounds)} != 10")
    quality = {"부분문자열": 0, "어근": 0, "회차간단어": 0, "열쇠노출": 0, "어근_회차간": 0}
    stats = []
    for rd in rounds:
        stats.append(verify_round(rd, errors, quality))

    # ── 회차 간 같은 단어 / 2글자 어근 ──
    all_words = [(s["id"], w) for s in stats for w in s["entries"]]
    seen_word = {}
    for rid, w in all_words:
        if w in seen_word and seen_word[w] != rid:
            errors.append(f"[회차 간] 같은 단어 중복: '{w}' {seen_word[w]}회·{rid}회")
            quality["회차간단어"] += 1
        else:
            seen_word[w] = rid
    warnings = []
    for i in range(len(all_words)):
        for j in range(i + 1, len(all_words)):
            (r1, w1), (r2, w2) = all_words[i], all_words[j]
            if r1 == r2:
                continue
            common = bigrams(w1) & bigrams(w2)
            if common:
                quality["어근_회차간"] += 1
                warnings.append(f"[회차 간 어근 참고] '{w1}'({r1}회) ↔ '{w2}'({r2}회): {', '.join(sorted(common))}")

    if not quiet:
        for s in stats:
            print(f"  {s['id']:>2}회 {s['theme']:<12} {s['size']:>5}  단어 {s['words']:>2}  글자칸 {s['letters']:>2}  교차칸 {s['crossings']:>2}")
            print(f"      {', '.join(s['entries'])}")
        print("  [품질 검증]")
        print(f"    같은 회차 부분 문자열 중복 : {quality['부분문자열']}")
        print(f"    같은 회차 2글자 어근 중복 : {quality['어근']}")
        print(f"    회차 간 같은 단어 중복   : {quality['회차간단어']}")
        print(f"    열쇠에 정답 노출         : {quality['열쇠노출']}")
        print(f"    (참고) 회차 간 2글자 어근 겹침 : {quality['어근_회차간']}")
        for w in warnings:
            print("      " + w)
        total_words = sum(s["words"] for s in stats)
        print(f"    총 단어 {total_words}개 / 서로 다른 단어 {len(set(w for _, w in all_words))}개")
    if errors:
        print(f"VERIFY FAILED ({len(errors)} problems)")
        for e in errors[:80]:
            print("  -", e)
        return False
    print(f"VERIFY OK: {len(rounds)} rounds · 교차 일치·고립 없음·의도치 않은 run 없음·"
          f"부분문자열/어근/회차간/열쇠노출 중복 0")
    return True


def verify_file(path, quiet=False):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return verify_data(data, quiet=quiet)


if __name__ == "__main__":
    p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "puzzles.json")
    sys.exit(0 if verify_file(p) else 1)
