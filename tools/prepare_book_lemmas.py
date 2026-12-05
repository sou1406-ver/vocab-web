"""Prepare the TOEIC lookup index from the book-lemmas CSV export."""

import argparse
import csv
import json
import re
from pathlib import Path


def normalize(value):
    return " ".join(value.lower().replace("’", "'").split())


def prepare(source):
    entries = {}
    with source.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream, strict=True)
        for line, row in enumerate(reader, 2):
            if None in row or any(value is None for value in row.values()):
                raise ValueError(f"Invalid CSV row {line}")
            if row["flag"]:
                continue
            lesson_ids = {int(value) for value in row["lessons"].split()}
            note = (row.get("note") or "").strip()
            if not lesson_ids and not note:
                continue
            count = int(row["count"])
            text = normalize(row["lemma"])
            if (
                not re.fullmatch(r"[a-z0-9' -]+", text)
                or count < 1
                or any(not 1 <= lesson <= 50 for lesson in lesson_ids)
            ):
                raise ValueError(f"Invalid lookup entry at CSV row {line}: {text}")
            tags = set(row["pos"].split()) - {"propn"}
            entry = entries.setdefault(
                text,
                {"text": text, "pos": set(), "count": 0, "lessons": set(), "forms": set()},
            )
            entry["pos"].update(tags or ({"phrase"} if not row["pos"] and " " in text else set()))
            entry["count"] += count
            entry["lessons"].update(lesson_ids)
            entry["forms"].update(form for value in row["forms"].split() if (form := normalize(value)) != text)
            if note and not lesson_ids:
                entry.setdefault("note", note)
    return [
        {**entry, "pos": sorted(entry["pos"]), "lessons": sorted(entry["lessons"]), "forms": sorted(entry["forms"])}
        for entry in sorted(entries.values(), key=lambda item: item["text"])
        if entry["pos"]
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "public/book-lookup/toeic-600.json",
    )
    args = parser.parse_args()
    entries = prepare(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        "[\n" + ",\n".join("  " + json.dumps(entry, ensure_ascii=False) for entry in entries) + "\n]\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(entries)} lookup entries")


if __name__ == "__main__":
    main()
