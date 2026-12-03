#!/usr/bin/env python3
"""Assemble the per-source verdict from recorded evidence.

``verify_source`` owns metadata retrieval and the individual gate functions.
This module keeps the report-shaping half in one place: the step matrix, the
evidence rows shown next to each step, the actionable notes and the final
decision object. It never invents a pass: an unrecorded gate stays ``None``.
"""
from __future__ import annotations

import re
from typing import Any

from verify_source import (
    SEARCH_DOMAINS,
    Work,
    _valid_search_timestamp,
    evidence_item_ok,
    host_matches,
    identifiers_ok,
    integrity_status,
    judgement,
    keyword_gate,
    publisher_trusted,
    recency_ok,
    s6_gate,
    s11_gate,
    source_type_ok,
    tier_verified,
    venue_text,
    verified_indexing_items,
)

def _evidence_rows(
    work: Work,
    entry: dict[str, Any],
    *,
    keyword: str,
    search_ok: bool,
    specialized: object,
    specialization_evidence: object,
    recency: bool | None,
    s6: bool | None,
    reading: dict[str, Any],
) -> dict[str, str]:
    """Human-readable evidence behind every step, kept next to its verdict."""
    judgements = entry.get("judgements") or {}
    j1 = judgements.get("S1") if isinstance(judgements, dict) else None
    j2 = judgements.get("S2") if isinstance(judgements, dict) else None
    j10 = judgements.get("S10") if isinstance(judgements, dict) else None
    evidence = {
        "S1": j1.get("note", "area judgement needs evidence") if isinstance(j1, dict) else "area judgement needs evidence",
        "S2": j2.get("note", "subject relevance needs evidence") if isinstance(j2, dict) else "subject relevance needs evidence",
        "S3": (f"search query: {keyword}; DOI matched: {work.doi}" if search_ok
               else "search execution and result-to-DOI evidence not supplied"),
        "S4": f"Crossref type -> {work.kind or 'unmapped'}; degree -> {entry.get('degree', 'not recorded')}",
        "S5": f"Crossref publisher: {work.publisher or 'unknown'}",
        "S6": (
            f"blacklist checks={[(item.get('authority'), item.get('status')) for item in entry.get('blacklist_checks', []) if isinstance(item, dict)]}; "
            f"verified index evidence={len(verified_indexing_items(entry, work))}"
            if work.kind == "journal" else
            f"conference index evidence={len(entry.get('indexing_evidence', []) or [])}"
            if work.kind == "conference" else
            f"thesis repository evidence={bool(entry.get('thesis_repository_evidence'))}"
            if work.kind == "thesis" else
            f"book S6 evidence={bool(entry.get('book_s6_evidence'))}; "
            f"citation count={(entry.get('book_s6_evidence') or {}).get('citation_count', 'missing')}"
            if work.kind == "book" else "unsupported source type"
        ),
        "S7": (", ".join(work.issns) if work.kind == "journal" else
               ", ".join(work.isbns) if work.kind == "book" else
               f"conference edition: {entry.get('conference_edition', 'missing')}; "
               f"venue: {entry.get('conference_venue', 'missing')}" if work.kind == "conference" else
               f"thesis record: {entry.get('record_id', 'missing')}"),
        "S8": f"year={work.year}; specialized={specialized!r}; "
              f"specialization evidence supplied={evidence_item_ok(specialization_evidence)}; "
              f"recency={recency!r}",
        "S10": j10.get("note", "category judgement needs evidence") if isinstance(j10, dict) else "category judgement needs evidence",
        "S11": f"reading evidence fields: {', '.join(reading.keys()) or 'none'}",
    }
    if work.kind == "journal" and work.in_doaj:
        evidence["S6-DOAJ"] = "OpenAlex reports is_in_doaj=true; this alone does not complete S6"
    return evidence


def _gate_notes(
    work: Work,
    steps: dict[str, bool | None],
    *,
    category: str,
    tier_ok: bool | None,
    tier_computed: str,
    tier_declared: str,
    tier_reason: str,
    notes_en: list[str],
    notes_fa: list[str],
) -> None:
    """Append one actionable pending/rejected note per unresolved gate."""
    s4 = steps["S4"]
    s5 = steps["S5"]
    s6 = steps["S6"]
    s7 = steps["S7"]
    s8 = steps["S8"]
    s11 = steps["S11"]
    if s6 is False:
        notes_en.append("S6 rejected: a verified official MSRT, MOHME or IAU blacklist hit was recorded.")
        notes_fa.append("S6 رد شد: مورد ثبت‌شده در فهرست رسمی وزارت علوم، وزارت بهداشت یا دانشگاه آزاد تأیید شد.")
    elif s6 is None:
        if work.kind == "journal":
            notes_en.append("S6 pending: record current ISSN checks for MSRT, MOHME and IAU, then add a verified Scopus/WoS/ISC/DBLP/DOAJ record. Stale or unavailable lists remain pending.")
            notes_fa.append("S6 در انتظار است: بررسی ISSN در فهرست‌های به‌روز وزارت علوم، وزارت بهداشت و دانشگاه آزاد و سپس مدرک نمایه‌سازی معتبر را ثبت کن؛ فهرست قدیمی یا در دسترس‌نبودن یعنی وضعیت معلق.")
        elif work.kind == "conference":
            notes_en.append("S6 pending: verify the conference proceedings in Scopus, Web of Science, ISC or DBLP.")
            notes_fa.append("S6 در انتظار است: نمایه‌شدن مجموعه‌مقالات کنفرانس را در Scopus، Web of Science، ISC یا DBLP تأیید کن.")
        elif work.kind == "thesis":
            notes_en.append("S6 pending: verify the thesis record in Irandoc or an official university repository.")
            notes_fa.append("S6 در انتظار است: رکورد پایان‌نامه را در ایرانداک یا مخزن رسمی دانشگاه تأیید کن.")
        elif work.kind == "book":
            notes_en.append("S6 pending: verify the Google Books/Amazon record, citation count and publisher.")
            notes_fa.append("S6 در انتظار است: رکورد Google Books/Amazon، تعداد استناد و ناشر کتاب را تأیید کن.")
        else:
            notes_en.append("S6 pending: unsupported source type.")
            notes_fa.append("S6 در انتظار است: نوع منبع پشتیبانی نمی‌شود.")
    if s4 is None:
        notes_en.append("S4 pending: the thesis degree must be recorded; undergraduate theses are rejected.")
        notes_fa.append("S4 در انتظار است: مقطع پایان‌نامه باید ثبت شود؛ پایان‌نامه کارشناسی رد می‌شود.")
    if steps["S3"] is None:
        notes_en.append("S3 pending: add the executed search query, result URL, DOI match and date.")
        notes_fa.append("S3 در انتظار است: عبارت جست‌وجوشده، نشانی نتیجه، DOI منطبق و تاریخ را ثبت کن.")
    if s7 is None:
        notes_en.append("S7 pending: complete the source-type identifier and edition/record evidence.")
        notes_fa.append("S7 در انتظار است: شناسه متناسب با نوع منبع و مدرک ویرایش/رکورد را کامل کن.")
    if s8 is None:
        notes_en.append("S8 pending: specialization must be explicitly reviewed; missing data is not a pass.")
        notes_fa.append("S8 در انتظار است: تخصصی‌بودن باید صریح بررسی شود؛ داده مفقود تأیید محسوب نمی‌شود.")
    if s11 is None:
        if category == "methodology":
            notes_en.append("S11 pending: full text is required for Methodology; attach the full-text reading record.")
            notes_fa.append("S11 در انتظار است: برای دسته روش‌شناسی مطالعه متن کامل لازم است؛ مدرک مطالعه متن کامل را ثبت کن.")
        else:
            notes_en.append("S11 pending: attach the reading record required for the source category and type.")
            notes_fa.append("S11 در انتظار است: سابقه مطالعه متناسب با دسته و نوع منبع را ثبت کن.")
    if s5 is None:
        notes_en.append(f"Publisher/venue requires confirmation: {work.publisher or 'not recorded'}.")
        notes_fa.append(f"ناشر/محل انتشار نیاز به تأیید دارد: {work.publisher or 'ثبت نشده'}.")
    if tier_ok is None:
        notes_en.append(f"S9 pending: {tier_reason}")
        notes_fa.append(f"S9 در انتظار است: {tier_reason}")
    elif tier_ok is False:
        notes_en.append(f"S9 rejected: declared tier {tier_declared or 'missing'} does not match computed tier {tier_computed}.")
        notes_fa.append(f"S9 رد شد: رتبه اعلام‌شده {tier_declared or 'ثبت‌نشده'} با رتبه محاسبه‌شده {tier_computed} منطبق نیست.")
    for key in ("S1", "S2", "S10"):
        if steps[key] is None:
            notes_en.append(f"{key} pending: add a documented research judgement.")
            notes_fa.append(f"{key} در انتظار است: قضاوت پژوهشی مستند ثبت کن.")


def _integrity_notes(
    work: Work,
    notes_en: list[str],
    notes_fa: list[str],
) -> dict[str, Any]:
    """Retraction/correction status plus the notes it adds to the verdict."""
    integrity = {
        "status": integrity_status(work),
        "openalex_is_retracted": work.is_retracted,
        "openalex_is_paratext": work.is_paratext,
        "crossref_updates": work.updates,
    }
    if integrity["status"] == "retracted":
        notes_en.append("RETRACTION FLAG: this work is marked retracted by OpenAlex or Crossref update metadata.")
        notes_fa.append("هشدار پس‌گرفتن: این اثر در داده‌های OpenAlex یا Crossref پس‌گرفته‌شده علامت‌گذاری شده است.")
    elif integrity["status"] == "corrected":
        notes_en.append("CORRECTION FLAG: inspect the correction/erratum notice before citing this version.")
        notes_fa.append("هشدار اصلاحیه: پیش از استناد، اطلاعیه اصلاح/اراطا را بررسی کن.")
    elif integrity["status"] == "partial":
        notes_en.append("Retraction status is incomplete: OpenAlex did not provide an is_retracted value.")
        notes_fa.append("وضعیت پس‌گرفتن کامل نیست: OpenAlex مقدار is_retracted ارائه نکرد.")
    elif integrity["status"] == "paratext":
        notes_en.append("OpenAlex classifies this work as paratext; confirm that it is eligible for the review.")
        notes_fa.append("OpenAlex این اثر را paratext طبقه‌بندی کرده؛ واجد شرایط بودن آن برای مرور را بررسی کن.")
    else:
        notes_en.append("No retraction flag recorded by OpenAlex/Crossref; this is not proof that no notice exists.")
        notes_fa.append("در OpenAlex/Crossref نشانه پس‌گرفتن ثبت نشده؛ این اثبات نبود اطلاعیه نیست.")
    for note in work.notes:
        notes_en.append(note)
        notes_fa.append("رکورد OpenAlex در دسترس نبود." if note.startswith("OpenAlex") else note)
    return integrity


def decide(work: Work, entry: dict[str, Any]) -> dict[str, Any]:
    category = str(entry.get("category", "")).lower()
    tier_declared = str(entry.get("tier", "")).upper()
    keyword = str(entry.get("keyword", "")).strip()
    declared_area = str(entry.get("area", "")).strip()
    subject = str(entry.get("subject", "")).strip()

    keyword_format_ok = keyword_gate(keyword)
    search = entry.get("search_evidence") or {}
    search_ok = (
        keyword_format_ok
        and isinstance(search, dict)
        and str(search.get("query", "")).strip() == keyword
        and str(search.get("doi", "")).strip().lower() == work.doi.lower()
        and host_matches(str(search.get("url", "")), SEARCH_DOMAINS)
        and _valid_search_timestamp(str(search.get("searched_at", "")))
    )
    recency = recency_ok(work, category)
    specialized = entry.get("specialized")
    specialization_evidence = entry.get("specialization_evidence")
    if specialized is False or recency is False:
        s8: bool | None = False
    elif (specialized is not True or not evidence_item_ok(specialization_evidence)
          or recency is None):
        s8 = None
    else:
        s8 = True

    publisher_ok = publisher_trusted(work.publisher) if work.publisher else None
    s5: bool | None = (
        True if publisher_ok else None
    ) if work.kind in {"journal", "conference"} else judgement(entry, "S5")

    s6 = s6_gate(work, entry)
    s7 = identifiers_ok(work, entry)
    s11 = s11_gate(work, entry, category)
    s4 = source_type_ok(work, entry)
    s10 = judgement(entry, "S10") if category in {
        "concept", "challenge", "application", "methodology"
    } else False

    steps: dict[str, bool | None] = {
        "S1": judgement(entry, "S1") if declared_area else None,
        "S2": judgement(entry, "S2") if subject else None,
        "S3": True if search_ok else (False if not keyword_format_ok else None),
        "S4": s4,
        "S5": s5,
        "S6": s6,
        "S7": s7,
        "S8": s8,
        "S10": s10,
        "S11": s11,
    }

    tier_ok, tier_computed, tier_reason = tier_verified(work, entry, steps)

    reading = entry.get("reading_evidence")
    if not isinstance(reading, dict):
        reading = {}
    evidence = _evidence_rows(
        work,
        entry,
        keyword=keyword,
        search_ok=search_ok,
        specialized=specialized,
        specialization_evidence=specialization_evidence,
        recency=recency,
        s6=s6,
        reading=reading,
    )

    notes_en: list[str] = []
    notes_fa: list[str] = []
    _gate_notes(
        work,
        steps,
        category=category,
        tier_ok=tier_ok,
        tier_computed=tier_computed,
        tier_declared=tier_declared,
        tier_reason=tier_reason,
        notes_en=notes_en,
        notes_fa=notes_fa,
    )
    integrity = _integrity_notes(work, notes_en, notes_fa)

    step_notes = {
        match.group(1): note
        for note in notes_fa
        if (match := re.match(r"^(S\d+)\b", note))
    }
    return {
        "title": work.title,
        "authors": work.authors,
        "year": work.year,
        "type": work.kind or "unknown",
        "venue": venue_text(work),
        "publisher": work.publisher,
        "url": f"https://doi.org/{work.doi}",
        "doi": work.doi,
        "category": category,
        "tier": tier_computed if tier_ok is not None else "",
        "tier_declared": tier_declared,
        "tier_computed": tier_computed,
        "tier_reason": tier_reason,
        "tier_verified": tier_ok,
        "integrity_status": integrity["status"],
        "integrity": integrity,
        "keyword": keyword,
        "cited_by": work.cited_by,
        "steps": steps,
        "evidence": evidence,
        "notes": {"en": " ".join(notes_en), "fa": " ".join(notes_fa)},
        "notes_by_step": step_notes,
    }
