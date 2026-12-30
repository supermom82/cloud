#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
바라기 · 창작 초등 경제 낱말퍼즐 교차 검증기
검사 항목
 1. 격자 크기(7~9), 회차별 단어 수(6~10)
 2. 모든 단어가 격자 안에 들어가고, 칸 글자가 단어와 100% 일치
 3. 교차 지점(가로·세로가 만나는 칸)의 글자가 서로 100% 일치
 4. 같은 방향 겹침 오류 없음(같은 칸을 두 가로 단어/두 세로 단어가 공유하지 않음)
 5. 격자에서 만들어지는 모든 2글자 이상 연속 칸(가로/세로)이 정확히 등록된 단어 하나와 같은 칸 집합
    → 우연히 생긴 엉뚱한 단어/고립된 글자 없음
 6. 모든 단어가 교차로 이어진 하나의 덩어리(고립된 단어 없음)
 7. 막힌 칸이 아닌 모든 칸이 최소 한 단어에 속함
 8. 번호 매김(행 우선)이 연속적이고 모든 단어 시작 칸에 번호가 있음
실행: python3 verify_puzzles.py [puzzles.json]
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
HANGUL = re.compile(r"^[가-힣]+$")


def cells_of(e):
    if e["dir"] == "A":
        return [(e["row"], e["col"] + i) for i in range(e["len"])]
    return [(e["row"] + i, e["col"]) for i in range(e["len"])]


def verify_round(rd, errors):
    rid = rd["id"]
    rows, cols = rd["rows"], rd["cols"]
    grid = rd["grid"]
    entries = rd["entries"]
    err = lambda msg: errors.append(f"[{rid}회] {msg}")

    if not (7 <= rows <= 9 and 7 <= cols <= 9):
        err(f"격자 크기 {rows}x{cols} 가 7~9 범위 밖")
    if len(grid) != rows or any(len(r) != cols for r in grid):
        err("grid 행/열 길이 불일치")
    if not (6 <= len(entries) <= 10):
        err(f"단어 수 {len(entries)} 가 6~10 범위 밖")

    answers = [e["answer"] for e in entries]
    if len(set(answers)) != len(answers):
        err("같은 회차에 중복된 정답 단어가 있음")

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
        if not e.get("clue") or len(e["clue"]) < 5:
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
        # start cell must have a number matching e['num']
        sc = (e["row"], e["col"])
        if sc not in start_nums:
            err(f"{w} 시작 칸 {sc} 에 번호가 없음")
        elif start_nums[sc] != e["num"]:
            err(f"{w} 번호 {e['num']} != 격자 번호 {start_nums[sc]}")

    # every grid letter cell equals canonical and is covered
    for r in range(rows):
        for c in range(cols):
            v = str(grid[r][c])
            if v == "#":
                if (r, c) in canonical:
                    err(f"({r},{c}) 막힌 칸인데 단어가 지나감")
                continue
            # letter cells appear as '.', digit, or (in json) a letter? build output uses '.'/digit only
            if (r, c) not in canonical:
                err(f"({r},{c}) 글자 칸인데 어떤 단어에도 속하지 않음(고립 칸)")

    # same-direction overlap & crossing count
    seen_dir_cells = {}
    for e in entries:
        for rc in cells_of(e):
            key = (e["dir"], rc)
            if key in seen_dir_cells:
                err(f"같은 방향 겹침: {seen_dir_cells[key]} 와 {e['answer']} 가 {rc} 공유")
            seen_dir_cells[key] = e["answer"]

    # maximal runs must equal an entry cell set exactly
    def scan(line, is_row):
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
        for run in scan([(r, c) for c in range(cols)], True):
            all_runs.append(("A", run))
    for c in range(cols):
        for run in scan([(r, c) for r in range(rows)], False):
            all_runs.append(("D", run))

    run_sets = {}
    for d, run in all_runs:
        fs = frozenset(run)
        if fs not in entry_cellsets.values():
            err(f"등록되지 않은 {'가로' if d=='A' else '세로'} 연속 칸 {run} (우연히 생긴 단어/덧붙은 글자)")
        else:
            run_sets[fs] = d

    # each entry must appear as exactly one run (no entry hidden inside longer run)
    for e in entries:
        if entry_cellsets[e["id"]] not in run_sets:
            err(f"{e['answer']} 칸이 하나의 연속된 단어 구간으로 나타나지 않음")

    # connectivity via shared cells
    ids = [e["id"] for e in entries]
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
        "entries": answers,
    }


def verify_data(data, quiet=False):
    errors = []
    rounds = data.get("rounds", [])
    if len(rounds) != 10:
        errors.append(f"회차 수 {len(rounds)} != 10")
    stats = []
    for rd in rounds:
        stats.append(verify_round(rd, errors))
    if not quiet:
        for s in stats:
            print(f"  {s['id']:>2}회 {s['theme']:<14} {s['size']:>4}  단어 {s['words']:>2}  글자칸 {s['letters']:>2}  교차칸 {s['crossings']:>2}")
            print(f"      {', '.join(s['entries'])}")
    if errors:
        print(f"VERIFY FAILED ({len(errors)} problems)")
        for e in errors:
            print("  -", e)
        return False
    print(f"VERIFY OK: {len(rounds)} rounds, all crossings & runs consistent")
    return True


def verify_file(path, quiet=False):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return verify_data(data, quiet=quiet)


if __name__ == "__main__":
    p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "puzzles.json")
    sys.exit(0 if verify_file(p) else 1)
