#!/usr/bin/env python3
"""Translate the visible text of the Next.js legal and support documents."""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import subprocess
from pathlib import Path

from translate_ui import CACHE, LOCALES, ROOT, api_json


SOURCE_DIR = ROOT / "Glosify.Web/src/features/legal"
PAGES = ("privacy", "terms", "support")
PROTECTED = (
    "GlobeGlotter, GlobeGlotter Live Subtitles, OpenAI, Azure Speech, Azure Translator, "
    "ElevenLabs Scribe v2, Google, Microsoft, Stripe, Chrome, OAuth, API, and email addresses"
)


def document(locale: str, translations: dict[str, dict[str, str]] | None = None) -> str:
    """Let the TypeScript parser locate text nodes and quote replacements as string literals."""
    return subprocess.run(
        ["node", str(Path(__file__).with_name("legal-text.cjs"))],
        cwd=ROOT, check=True, input=json.dumps({"locale": locale, "translations": translations}),
        stdout=subprocess.PIPE, encoding="utf-8",
    ).stdout


def page_text(locale: str) -> dict[str, dict[str, str]]:
    groups = json.loads(document(locale))
    if set(groups) != set(PAGES) or not all(groups.values()):
        raise RuntimeError("Unexpected pages in the English source")
    return {page: {key: html.unescape(value) for key, value in items.items()}
            for page, items in groups.items()}


def translate_page(api_key: str, locale: str, page: str, source: dict[str, str],
                   draft_model: str, review_model: str) -> dict[str, str]:
    language, tone = LOCALES[locale]
    digest = hashlib.sha256(json.dumps(source).encode()).hexdigest()[:16]
    base = CACHE / f"legal-{page}-{locale}-{digest}"
    CACHE.mkdir(parents=True, exist_ok=True)
    draft = None
    for stage, model in (("draft", draft_model), ("reviewed", review_model)):
        cache = base.with_suffix(f".{stage}.json")
        if cache.exists():
            result = json.loads(cache.read_text(encoding="utf-8"))
        else:
            task = (f"Translate these English {page} excerpts into {language}." if not draft else
                    f"Review the {language} translation against the English source and return corrected text.")
            result = api_json(api_key, model, f"""
{task} {tone} Keep all legal meanings, dates and amounts. Preserve {PROTECTED}.
The strings are adjacent pieces of paragraphs, navigation labels and metadata.
Some are separated by a dynamic name, amount, link or email address that will be inserted later.
Return one JSON object with exactly the original source keys and translated, plain text values.
Do not add markup or explanations.
""".strip(), {"source": source, "draft": draft} if draft else source)
        if not isinstance(result, dict) or set(result) != set(source) or any(
            not isinstance(value, str) or not value.strip() for value in result.values()
        ):
            raise RuntimeError(f"Missing or invalid {page} text for {locale} in {stage}")
        cache.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        draft = result
    return draft


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("locales", nargs="*", metavar="LOCALE")
    parser.add_argument("--draft-model", default="gpt-5.4-mini")
    parser.add_argument("--review-model", default="gpt-5.4-mini")
    args = parser.parse_args()
    if not set(args.locales).issubset(LOCALES):
        parser.error("Choose locales from " + ", ".join(LOCALES))
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise SystemExit("OPENAI_API_KEY is required")
    for locale in args.locales or LOCALES:
        source = page_text(locale)
        translations = {
            page: translate_page(api_key, locale, page, source[page], args.draft_model, args.review_model)
            for page in PAGES
        }
        output = SOURCE_DIR / f"{locale}.tsx"
        output.write_text(document(locale, translations), encoding="utf-8")
        print(f"wrote {output}", flush=True)


if __name__ == "__main__":
    main()
