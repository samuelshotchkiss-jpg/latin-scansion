#!/usr/bin/env python3
"""Build a Canvas rubric-import CSV from a rubric JSON file.

Usage: python3 make_canvas_csv.py gingerbread_domus.json > gingerbread_domus_canvas.csv
Canvas: Course > Rubrics > + Add Rubric > Import (or Account/Course Rubrics > Import).
"""
import csv, json, sys

def main(path):
    r = json.load(open(path, encoding="utf-8"))
    w = csv.writer(sys.stdout, lineterminator="\n")
    header = ["Rubric Name", "Criteria Name", "Criteria Description", "Criteria Enable Range"]
    header += ["Rating Name", "Rating Description", "Rating Points"] * len(r["levels"])
    w.writerow(header)
    for c in r["criteria"]:
        row = [r["name"], c["name"], "", "true"]
        for lv, d in zip(r["levels"], c["descriptions"]):
            row += [lv["name"], d, lv["points"]]
        w.writerow(row)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "gingerbread_domus.json")
