"""Builds a word-by-word breakdown of every example sentence.

    제 친구를 소개할게요.
    → 제 = 저 "I (humble)" + 의 "'s"   친구를 = 친구 "friend" + 를 "object marker"
      소개할게요 = 소개하다 "to introduce" + -ㄹ게요 "I'll (promise)"

Kiwi (kiwipiepy) splits each sentence into parts and gives each part its dictionary form.
The English meaning of every part comes from data/lexicon.json, which is written and
reviewed by hand, so the analyser never invents meanings.

    py tools/breakdown.py --todo   list parts that still need an English meaning
    py tools/breakdown.py          write data/breakdown.json (fails if anything is missing)
"""
import json
import sys
from collections import OrderedDict
from pathlib import Path

from kiwipiepy import Kiwi

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
vocab = json.loads((ROOT / "data" / "vocab.json").read_text(encoding="utf-8"))
lex_path = ROOT / "data" / "lexicon.json"
lex = json.loads(lex_path.read_text(encoding="utf-8")) if lex_path.exists() else {}
lexicon = lex.get("parts", {})      # "lemma/TAG" -> English meaning
word_fix = lex.get("words", {})     # whole word -> hand-written parts (where the analyser is wrong)
context = lex.get("context", {})    # sentence -> {"lemma/TAG": meaning} (same spelling, different word)
sentence_gloss = lex.get("glosses", {})  # sentence key -> {part as shown: meaning in that sentence}
bad_gloss = []
kiwi = Kiwi()

PUNCT = {"SF", "SP", "SS", "SSO", "SSC", "SE", "SO", "SW"}
VERBAL = {"VV", "VA", "VX", "VCP", "VCN"}
# Kiwi writes some endings with "trailing consonant" jamo (ᆯ, ᆫ, ᆸ, ᆷ); show the normal letters.
JAMO = str.maketrans({"ᆫ": "ㄴ", "ᆯ": "ㄹ", "ᆸ": "ㅂ", "ᆷ": "ㅁ", "ᆨ": "ㄱ", "ᆻ": "ㅆ", "ᆼ": "ㅇ", "ᆺ": "ㅅ"})

# Words in our own dictionary, so the app can link to them.
by_lemma = {}
for e in vocab["entries"]:
    by_lemma.setdefault(e["lemma"], []).append(e)


# Tags that count as "the same word" as a dictionary entry of this part of speech.
POS_TAGS = {
    "noun": {"NNG", "NNP", "NNB", "NR", "NP"}, "pronoun": {"NP", "NNG", "NNB", "MM", "IC"},
    "numeral": {"NR", "NNB", "NNG", "MM"}, "verb": {"VV", "VX", "VA"}, "adjective": {"VA", "VV", "VX", "VCN"},
    "adverb": {"MAG", "MAJ", "NNG"}, "determiner": {"MM", "NP"}, "interjection": {"IC", "NP", "MAG"},
}


def base(tag: str) -> str:
    return tag.split("-")[0]


def parts_of(sentence: str):
    """Returns [(eojeol_text, [morpheme dicts])] for one sentence."""
    tokens = [t for t in kiwi.tokenize(sentence) if base(t.tag) not in PUNCT]
    # Space-separated chunks of the sentence (어절) and where each starts.
    chunks, pos = [], 0
    for word in sentence.split(" "):
        chunks.append((pos, pos + len(word), word))
        pos += len(word) + 1
    grouped = OrderedDict()
    for t in tokens:
        idx = next(i for i, (s, e, _) in enumerate(chunks) if s <= t.start < e)
        grouped.setdefault(idx, []).append(t)

    result = []
    for idx, toks in grouped.items():
        morphs, i = [], 0
        while i < len(toks):
            t, tag = toks[i], base(toks[i].tag)
            nxt = toks[i + 1] if i + 1 < len(toks) else None
            # Noun + 하다/되다 suffix → one verb/adjective (소개 + 하 → 소개하다).
            if tag in {"NNG", "XR", "MAG"} and nxt is not None and base(nxt.tag) in {"XSV", "XSA"}:
                kind = "VV" if base(nxt.tag) == "XSV" else "VA"
                morphs.append({"form": t.form + nxt.form, "lemma": t.form + nxt.form + "다", "tag": kind})
                i += 2
                continue
            if tag in VERBAL or tag.startswith("V"):
                morphs.append({"form": t.form, "lemma": t.lemma if t.lemma.endswith("다") else t.form + "다", "tag": tag})
            else:
                form = t.form.translate(JAMO)
                morphs.append({"form": form, "lemma": form, "tag": tag})
            i += 1
        text = chunks[idx][2].rstrip(".?!,…—")
        result.append((text, morphs))
    return result


# 있다 as a helper verb means "be …ing" after -고 (먹고 있다) but "be in a state" after -어/-아
# (앉아 있다, 포함돼 있다). Kiwi tags both 있다/VX, so look at the ending just before it.
STATE_ISSDA = "(-어 있다) be in a state (앉아 있다 = be sitting)"
# 보다 as a helper verb means "try" after -어/-아 (먹어 보다) but "it seems" after -나 / -(으)ㄴ가
# (비가 오나 봐요, 바쁜가 봐요). Both are 보다/VX.
SEEM_BODA = "(-나 보다) it seems, must be"
SEEM_ENDINGS = ("나", "ㄴ가", "은가", "는가", "가", "려나", "으려나")
# 보다/VX is not "try" after -(으)ㄹ까 (놓칠까 봐 = for fear of missing) or after -고 / -다
# (알고 보니, 하다 보니 = having done / while doing, I found). With no ending before it, it is plain "to see".
FEAR_BODA = "(-ㄹ까 봐) for fear that, in case"
FOUND_BODA = "(-고 보니, -다 보니) after doing, I found"
# 같다 means "the same" on its own but "it seems, I think" after 것/거 (비가 올 것 같아요).
SEEM_GATDA = "(-ㄴ 것 같다) it seems, I think"
# 나다 right after -고 (먹고 나서, 하고 나니까) means "after finishing", not "to come out".
AFTER_NADA = "(-고 나서) after doing"
# 되다 right after -게 (가게 되다, 알게 됐어요) means "end up, come to", not "to become".
GE_DOEDA = "(-게 되다) end up, come to"
# -든지 straight after a verb stem (가든지 말든지, 타든지 걷든지) offers a choice; after 이다 (언제든지) it means "any … at all".
OR_DEUNJI = "or, either … or (whichever)"
# 따르다 after 에 is "according to" (계획에 따라), after an object marker "to follow"; our only entry is "to pour".
ACCORDING_TO = "(-에 따라) according to, depending on"
FOLLOW = "to follow"
# 로 straight after -기 in 기로 하다/했다 is "decide to" (가기로 했어요).
GIRO_HADA = "decide to (-기로 하다)"
# -겠 straight after -어야/-아야 (가야겠어요, 해야겠다) is "I'd better, I'll have to", not a plain future or guess.
HAD_BETTER = "(-아/어야겠다) I'd better, I'll have to"


def key(m) -> str:
    return f"{m['lemma']}/{m['tag']}"


def display(m) -> str:
    return "-" + m["form"] if m["tag"].startswith("E") else m["lemma"] if m["tag"] in VERBAL or m["tag"].startswith("V") else m["form"]


def main():
    todo = OrderedDict()
    out = {}
    for e in vocab["entries"]:
        for s in e["senses"]:
            sentences = [(f"{e['id']}:{s['id']}:{n}", x["ko"]) for n, x in enumerate(s["examples"])]
            for di, d in enumerate(s.get("dialogues", [])):
                sentences += [(f"{e['id']}:{s['id']}:d{di}:{li}", l["ko"]) for li, l in enumerate(d["lines"])]
            for out_key, ko in sentences:
                x = {"ko": ko}
                words = []
                prev = None
                for text, morphs in parts_of(x["ko"]):
                    last = morphs[-1] if morphs else None
                    if text in word_fix:
                        fixed = [dict(p) for p in word_fix[text]]
                        # Link the word's main part (the first) when exactly one entry has that spelling.
                        first = fixed[0] if fixed else None
                        if first and "id" not in first and not first["f"].startswith("-"):
                            fits = by_lemma.get(first["f"], [])
                            if len(fits) == 1:
                                first["id"] = fits[0]["id"]
                        words.append({"w": text, "p": fixed})
                        prev = last
                        continue
                    parts = []
                    for m in morphs:
                        k = key(m)
                        own = m["lemma"] == e["lemma"] and m["tag"] in POS_TAGS.get(e["pos"], set())
                        # The word this example teaches gets the exact meaning being taught.
                        gloss = ", ".join(s["gloss"][:2]) if own else context.get(x["ko"], {}).get(k) or lexicon.get(k)
                        if k == "있다/VX" and not context.get(x["ko"], {}).get(k) and prev and prev["tag"] == "EC" and prev["form"] in ("어", "아", "여"):
                            gloss = STATE_ISSDA
                        if k == "보다/VX" and not context.get(x["ko"], {}).get(k) and prev and prev["tag"].startswith("E") and prev["form"] in SEEM_ENDINGS:
                            gloss = SEEM_BODA
                        if k == "보다/VX" and not own and not context.get(x["ko"], {}).get(k) and prev:
                            if prev["form"] in ("ㄹ까", "을까"):
                                gloss = FEAR_BODA
                            elif prev["tag"] == "EC" and prev["form"] in ("고", "다", "다가"):
                                gloss = FOUND_BODA
                            elif not prev["tag"].startswith("E"):
                                gloss = lexicon.get("보다/VV") or gloss
                        if k == "같다/VA" and not context.get(x["ko"], {}).get(k) and prev and prev["lemma"] in ("것", "거"):
                            gloss = SEEM_GATDA
                        if k in ("나다/VX", "나다/VV") and not context.get(x["ko"], {}).get(k) and prev and prev["tag"] == "EC" and prev["form"] == "고":
                            gloss = AFTER_NADA
                        if k in ("되다/VV", "되다/VX") and not context.get(x["ko"], {}).get(k) and prev and prev["tag"] == "EC" and prev["form"] == "게":
                            gloss = GE_DOEDA
                        if k == "든지/EC" and not context.get(x["ko"], {}).get(k) and not (prev and prev["tag"] == "VCP"):
                            gloss = OR_DEUNJI
                        if k == "따르다/VV" and not own and not context.get(x["ko"], {}).get(k) and prev:
                            if prev["tag"] == "JKB" and prev["form"] == "에":
                                gloss = ACCORDING_TO
                            elif prev["tag"] == "JKO":
                                gloss = FOLLOW
                        if k == "로/JKB" and not context.get(x["ko"], {}).get(k) and prev and prev["tag"] == "ETN" and prev["form"] == "기" and ("기로 하" in x["ko"] or "기로 했" in x["ko"] or "기로 해" in x["ko"]):
                            gloss = GIRO_HADA
                        if k == "겠/EP" and not context.get(x["ko"], {}).get(k) and prev and prev["tag"] == "EC" and prev["form"] in ("어야", "아야", "여야", "야"):
                            gloss = HAD_BETTER
                        if gloss is None:
                            todo.setdefault(k, x["ko"])
                            continue
                        part = {"f": display(m), "g": gloss}
                        # The same word as a noun or a 하다/되다 verb (입원 ↔ 입원하다, 격려하다 ↔ 격려) also
                        # belongs to the headword, but keeps its own meaning.
                        stem = lambda w: w[:-2] if w.endswith(("하다", "되다")) else w
                        related_form = (
                            not own and m["lemma"] != e["lemma"] and stem(m["lemma"]) != "" and stem(m["lemma"]) == stem(e["lemma"])
                        )
                        # Link to our dictionary: the example's own headword, or an unambiguous match.
                        if own:
                            part["id"] = e["id"]
                        else:
                            # Another dictionary word: link only if exactly one entry fits this spelling AND part of speech
                            # (so the subject marker 이 never links to 이 "this").
                            fits = [o for o in by_lemma.get(m["lemma"], []) if m["tag"] in POS_TAGS.get(o["pos"], set())]
                            if len(fits) == 1 and gloss not in (ACCORDING_TO, FOLLOW):
                                part["id"] = fits[0]["id"]
                            elif related_form and not by_lemma.get(m["lemma"]):
                                # No entry of its own (e.g. 입원하다 when only 입원 is listed): link to the headword.
                                part["id"] = e["id"]
                        parts.append(part)
                        prev = m
                    words.append({"w": text, "p": parts})
                # A part's meaning in this one sentence (우리 회사 → 우리 "our"), keyed by the part as shown;
                # "f#2" is its second appearance in the sentence.
                over = sentence_gloss.get(out_key)
                if over:
                    seen, used_keys = {}, set()
                    for wd in words:
                        for p in wd["p"]:
                            n = seen[p["f"]] = seen.get(p["f"], 0) + 1
                            k = p["f"] if n == 1 and p["f"] in over else f"{p['f']}#{n}"
                            if k in over:
                                p["g"] = over[k]
                                used_keys.add(k)
                    for k in set(over) - used_keys:
                        bad_gloss.append(f"{out_key}: gloss for {k} matches no part of {ko}")
                out[out_key] = words

    for b in bad_gloss:
        print("PROBLEM " + b)
    if bad_gloss and "--todo" not in sys.argv:
        print(f"{len(bad_gloss)} sentence glosses match nothing; breakdown.json not written.", file=sys.stderr)
        sys.exit(1)
    if "--todo" in sys.argv or todo:
        for k, sample in todo.items():
            print(f"{k}\t{sample}")
        print(f"\n{len(todo)} parts need an English meaning in data/lexicon.json", file=sys.stderr)
        sys.exit(1 if todo else 0)

    (ROOT / "data" / "breakdown.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    used = set()
    for e in vocab["entries"]:
        for s in e["senses"]:
            texts = [x["ko"] for x in s["examples"]] + [l["ko"] for d in s.get("dialogues", []) for l in d["lines"]]
            for t in texts:
                for _, ms in parts_of(t):
                    used |= {key(m) for m in ms}
    unused = set(lexicon) - used
    print(f"Wrote data/breakdown.json for {len(out)} sentences ({len(lexicon)} lexicon entries, {len(unused)} unused)")


main()
