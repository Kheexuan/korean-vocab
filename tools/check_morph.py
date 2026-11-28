"""Checks that every example sentence really contains its headword.

Uses the Kiwi Korean morphological analyser (kiwipiepy, Apache-2.0) to split each
sentence into dictionary-form morphemes and confirm the entry's lemma is among them,
so conjugated forms like 갔어요 are matched to 가다.

Kiwi cannot tell which meaning is used (배 'pear' vs 배 'boat'), so a native speaker
still has to review every sentence.

Run:  py -m pip install kiwipiepy
      py tools/check_morph.py
"""
import json
import sys
from pathlib import Path

from kiwipiepy import Kiwi

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
vocab = json.loads((ROOT / "data" / "vocab.json").read_text(encoding="utf-8"))
kiwi = Kiwi()

# Kiwi tags that can stand for each part of speech.
TAGS = {
    "noun": {"NNG", "NNP", "NNB", "NR", "NP"},
    "pronoun": {"NP", "NNG", "NNB", "MM", "IC"},
    "numeral": {"NR", "NNG", "NNB", "SN", "MM"},
    "verb": {"VV", "VA", "VX", "XSV", "NNG"},
    "adjective": {"VA", "VV", "VX", "VCN", "XSA", "NNG", "XR"},
    "adverb": {"MAG", "MAJ", "NNG", "MM"},
    "determiner": {"MM", "NP"},
    "interjection": {"IC", "NP", "MAG"},
}


def stem(lemma: str, pos: str) -> str:
    return lemma[:-1] if pos in ("verb", "adjective") and lemma.endswith("다") else lemma


def contains(entry: dict, example: dict) -> bool:
    sentence = example["ko"]
    # A reviewer marked this example as using the word inside a compound
    # (한국말, 빵집, 배고프다, 어젯밤); the analyser keeps those as one unit.
    if example.get("compound"):
        return example["form"] in sentence and entry["lemma"].rstrip("다")[:1] in example["form"]
    if entry["pos"] == "expression":
        return entry["lemma"].replace(" ", "") in sentence.replace(" ", "")
    target = stem(entry["lemma"], entry["pos"])
    tokens = kiwi.tokenize(sentence)
    forms = [t.form for t in tokens]
    tags = TAGS[entry["pos"]]
    # Direct match on a morpheme with a compatible tag (handles irregulars: 들어요 → 듣/VV-R).
    for t in tokens:
        if t.form == target and (t.tag.split("-")[0] in tags):
            return True
    # Listed spoken variants (그런데 → 근데).
    if any(t.form in entry.get("forms", []) for t in tokens):
        return True
    # Adverbs made from an adjective + 게 (어떻게 → 어떻/VA + 게/EC).
    if entry["pos"] == "adverb" and target.endswith("게"):
        for a, b in zip(tokens, tokens[1:]):
            if a.form == target[:-1] and a.tag.startswith("VA") and b.form == "게":
                return True
    # Noun + 하다 verbs (공부하다 → 공부/NNG + 하/XSV).
    if target.endswith("하") and len(target) > 1:
        base = target[:-1]
        for a, b in zip(tokens, tokens[1:]):
            if a.form == base and b.form == "하":
                return True
    # Words Kiwi splits in two (선생님 → 선생 + 님).
    if any(a.form + b.form == target for a, b in zip(tokens, tokens[1:])):
        return True
    # Compounds Kiwi keeps whole (빵집, 어젯밤, 한국말) — accept if the stem is inside one morpheme.
    # Single syllables (이, 그, 배) would match almost anything, so they must match exactly.
    return len(target) >= 2 and any(target in f for f in forms)


problems = 0
checked = 0
for e in vocab["entries"]:
    for s in e["senses"]:
        for i, x in enumerate(s["examples"], 1):
            checked += 1
            if not contains(e, x):
                problems += 1
                analysis = " ".join(f"{t.form}/{t.tag}" for t in kiwi.tokenize(x["ko"]))
                print(f"CHECK {e['id']} {e['lemma']} {s['id']}/e{i}: {x['ko']}\n      kiwi: {analysis}")

print(f"\n{checked} sentences checked, {problems} need a look")
sys.exit(1 if problems else 0)
