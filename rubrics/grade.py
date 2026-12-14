#!/usr/bin/env python3
"""Rubric grading applet. Reads a rubric JSON, asks for a level per criterion,
prints a score and a comment block ready to paste into Canvas SpeedGrader.

Usage: python3 grade.py [rubric.json] [--csv results.csv]
Enter a level number per criterion (1 = top level); 'q' quits.
"""
import csv, json, os, sys

def pick(c, levels):
    print(f"\n== {c['name']} ==")
    for i, (lv, d) in enumerate(zip(levels, c["descriptions"]), 1):
        print(f"  {i}. {lv['name']} ({lv['points']} pts): {d}")
    while True:
        s = input("Level> ").strip().lower()
        if s == "q":
            sys.exit(0)
        if s.isdigit() and 1 <= int(s) <= len(levels):
            return int(s) - 1
        print(f"Enter 1-{len(levels)}.")

def main(argv):
    out = None
    if "--csv" in argv:
        i = argv.index("--csv"); out = argv[i + 1]; del argv[i:i + 2]
    path = argv[0] if argv else os.path.join(os.path.dirname(os.path.abspath(__file__)), "gingerbread_domus.json")
    r = json.load(open(path, encoding="utf-8"))
    top = max(l["points"] for l in r["levels"]) * len(r["criteria"])
    print(f"{r['name']}  (max {top})")
    while True:
        student = input("\nStudent name (blank to finish): ").strip()
        if not student:
            break
        total, lines, picks = 0, [], []
        for c in r["criteria"]:
            i = pick(c, r["levels"]); lv = r["levels"][i]
            total += lv["points"]; picks.append(lv["name"])
            lines.append(f"{c['name']}: {lv['name']} ({lv['points']}) - {c['descriptions'][i]}")
        note = input("Extra comment (optional): ").strip()
        print(f"\n--- {student}: {total}/{top} ---")
        print("\n".join(lines) + (f"\n{note}" if note else ""))
        if out:
            new = not os.path.exists(out)
            with open(out, "a", newline="", encoding="utf-8") as f:
                w = csv.writer(f)
                if new:
                    w.writerow(["Student"] + [c["name"] for c in r["criteria"]] + ["Total", "Max", "Comment"])
                w.writerow([student] + picks + [total, top, note])

if __name__ == "__main__":
    main(sys.argv[1:])
