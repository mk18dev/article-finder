import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { EmptyEvidence, EvidenceFields, emptyEvidence, nowIso, isEvidenceReady } from "@/components/EvidenceFields";
import { type Gate } from "@/lib/gates";
import type { EvidenceRecord, SourceDraft, StepKey } from "@/lib/types";
import { fa } from "@/lib/utils";
import { CircleCheck, CircleDashed, Plus } from "@/components/icons";

type Patch = Partial<SourceDraft>;

function asRecord(value: unknown): EvidenceRecord {
  return (value && typeof value === "object" ? value : {}) as EvidenceRecord;
}

function recordFor(draft: SourceDraft, step: StepKey): EvidenceRecord {
  return asRecord(draft.judgements?.[step]) as EvidenceRecord;
}

function withJudgement(draft: SourceDraft, step: StepKey, reviewer: string, patch: Partial<EvidenceRecord>): Patch {
  const current = recordFor(draft, step);
  const base = current.url || current.note ? current : emptyEvidence(reviewer);
  return { judgements: { ...(draft.judgements ?? {}), [step]: { ...base, ...patch } } };
}

const AUTHORITIES = [
  { value: "msrt", label: "وزارت علوم (MSRT)", host: "journals.msrt.ir" },
  { value: "mohme", label: "وزارت بهداشت (MOHME)", host: "research.behdasht.gov.ir" },
  { value: "iau", label: "دانشگاه آزاد (IAU)", host: "eval.journals.iau.ir" },
];

const INDEXES = [
  { value: "scopus", label: "Scopus" },
  { value: "web of science", label: "Web of Science" },
  { value: "isc", label: "ISC" },
  { value: "dblp", label: "DBLP" },
  { value: "doaj", label: "DOAJ" },
];

const READINGS: Record<string, { key: string; label: string }[]> = {
  short: [
    { key: "abstract", label: "چکیده" },
    { key: "introduction", label: "مقدمه" },
    { key: "conclusion", label: "نتیجه‌گیری" },
  ],
  book: [
    { key: "chapter_1", label: "فصل اول" },
    { key: "chapter_2", label: "فصل دوم" },
  ],
  full: [{ key: "full_text", label: "متن کامل" }],
};

function readingKeys(draft: SourceDraft): { key: string; label: string }[] {
  if (draft.category === "methodology") return READINGS.full;
  if (draft.type === "book" || draft.type === "thesis") return READINGS.book;
  return READINGS.short;
}

function TypeNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-field border border-border bg-secondary/50 p-3 text-xs leading-6 text-muted-foreground">{children}</p>;
}

export function GateEditor({
  gate,
  draft,
  reviewer,
  onChange,
}: {
  gate: Gate;
  draft: SourceDraft;
  reviewer: string;
  onChange: (patch: Patch) => void;
}) {
  const judgement = (step: StepKey) => recordFor(draft, step);

  if (gate.evidence === "judgement" || (gate.key === "S5" && (draft.type === "book" || draft.type === "thesis"))) {
    const record = judgement(gate.key);
    return (
      <>
        {gate.key === "S5" && (
          <TypeNote>
            برای کتاب و پایان‌نامه، ناشر و محل انتشار از Crossref تأیید نمی‌شود؛ بررسی صفحه‌ی ناشر را خودت ثبت کن.
          </TypeNote>
        )}
        <EvidenceFields
          value={record.url || record.note ? record : emptyEvidence(reviewer)}
          reviewer={reviewer}
          verdict={typeof record.ok === "boolean" ? record.ok : null}
          onVerdict={(ok) => onChange(withJudgement(draft, gate.key, reviewer, { ok }))}
          onChange={(next) => onChange(withJudgement(draft, gate.key, reviewer, next))}
          urlHint={gate.key === "S1" ? "صفحه‌ای که تعلق حوزه را نشان می‌دهد" : undefined}
        />
      </>
    );
  }

  if (gate.key === "S3") {
    const search = asRecord(draft.search_evidence);
    return (
      <div className="space-y-3">
        <TypeNote>
          این رکورد از جست‌وجوی واقعی Crossref ساخته شده است. اگر نشانی نتیجه را در مرورگر تأیید کردی، همان را ثبت کن.
        </TypeNote>
        <dl className="grid gap-3 sm:grid-cols-2">
          {[
            ["عبارت جست‌وجو", String(search.query ?? "—")],
            ["DOI منطبق", draft.doi],
            ["زمان جست‌وجو", String(search.searched_at ?? "—")],
          ].map(([label, value]) => (
            <div key={label} className="rounded-field border border-border bg-secondary/40 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-all text-sm" dir={label === "DOI منطبق" ? "ltr" : undefined}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <Field label="نشانی نتیجه‌ی جست‌وجو" hint="نشانی Crossref API که در رکورد جست‌وجو ثبت شده است.">
          <Input
            dir="ltr"
            value={String(search.url ?? "")}
            onChange={(event) => onChange({ search_evidence: { ...(draft.search_evidence as typeof draft.search_evidence), url: event.target.value } })}
          />
        </Field>
      </div>
    );
  }

  if (gate.key === "S4") {
    if (draft.type !== "thesis") {
      return (
        <TypeNote>
          نوع این منبع از Crossref خوانده شده است: <b className="text-foreground">{draft.type || "نامشخص"}</b>. فقط پایان‌نامه به مقطع و مدرک نیاز دارد.
        </TypeNote>
      );
    }
    const degreeEvidence = asRecord(draft.degree_evidence);
    return (
      <div className="space-y-4">
        <Field label="مقطع پایان‌نامه" hint="کارشناسی پذیرفته نمی‌شود؛ ارشد و دکتری نیازمند مدرک است.">
          <Select
            value={draft.degree ?? ""}
            onChange={(event) => onChange({ degree: event.target.value })}
            options={[
              { value: "master", label: "کارشناسی ارشد" },
              { value: "phd", label: "دکتری" },
              { value: "bachelor", label: "کارشناسی (رد می‌شود)" },
            ]}
            placeholder="انتخاب مقطع"
          />
        </Field>
        <EvidenceFields
          value={degreeEvidence.url ? degreeEvidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) => onChange({ degree_evidence: next })}
          urlHint="صفحه‌ی رسمی دانشگاه یا ایرانداک که مقطع را نشان می‌دهد"
        />
      </div>
    );
  }

  if (gate.key === "S6") {
    return <S6Editor draft={draft} reviewer={reviewer} onChange={onChange} />;
  }

  if (gate.key === "S7") {
    return <S7Editor draft={draft} reviewer={reviewer} onChange={onChange} />;
  }

  if (gate.key === "S8") {
    const evidence = asRecord(draft.specialization_evidence);
    return (
      <div className="space-y-4">
        <label className="flex items-center justify-between gap-4 rounded-field border border-border bg-secondary/40 p-3">
          <span className="text-sm">
            این منبع تخصصی موضوع پژوهش است
            <span className="mt-1 block text-xs text-muted-foreground">اگر «نه» باشد، دروازه رد می‌شود.</span>
          </span>
          <Switch
            checked={draft.specialized === true}
            onCheckedChange={(checked) => onChange({ specialized: checked })}
            aria-label="تخصصی بودن منبع"
          />
        </label>
        <EvidenceFields
          value={evidence.url ? evidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) => onChange({ specialization_evidence: next })}
          urlHint="صفحه‌ای که تخصصی‌بودن را نشان می‌دهد"
        />
      </div>
    );
  }

  if (gate.key === "S9") {
    return <TierEditor draft={draft} reviewer={reviewer} onChange={onChange} />;
  }

  if (gate.key === "S11") {
    const keys = readingKeys(draft);
    const reading = (draft.reading_evidence ?? {}) as Record<string, EvidenceRecord>;
    const done = keys.filter((item) => isEvidenceReady(reading[item.key])).length;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant={done === keys.length ? "success" : "warning"}>
            {fa(done)} از {fa(keys.length)} بخش ثبت شده
          </Badge>
          <span>
            {draft.category === "methodology"
              ? "دسته‌ی روش‌شناسی متن کامل می‌خواهد."
              : draft.type === "book" || draft.type === "thesis"
                ? "کتاب و پایان‌نامه دو فصل اول را می‌خواهند."
                : "مقاله به چکیده، مقدمه و نتیجه نیاز دارد."}
          </span>
        </div>
        {keys.map((item) => (
          <details key={item.key} className="rounded-field border border-border bg-secondary/30 p-3" open={false}>
            <summary className="flex cursor-pointer items-center gap-2 text-sm">
              {isEvidenceReady(reading[item.key]) ? (
                <CircleCheck className="size-4 text-success" />
              ) : (
                <CircleDashed className="size-4 text-muted-foreground" />
              )}
              {item.label}
            </summary>
            <div className="mt-4">
              <EvidenceFields
                value={reading[item.key]?.url ? reading[item.key] : emptyEvidence(reviewer)}
                reviewer={reviewer}
                onChange={(next) => onChange({ reading_evidence: { ...reading, [item.key]: next } })}
                urlHint="نشانی همان بخشی که خواندی"
                noteHint="حداقل هشت نویسه؛ چه چیزی از این بخش برداشتی؟"
              />
            </div>
          </details>
        ))}
      </div>
    );
  }

  return <TypeNote>این دروازه از فراداده‌ی Crossref و شواهد ثبت‌شده محاسبه می‌شود.</TypeNote>;
}

function S6Editor({ draft, reviewer, onChange }: { draft: SourceDraft; reviewer: string; onChange: (patch: Patch) => void }) {
  const isJournal = draft.type === "journal";
  const isConference = draft.type === "conference";
  const isThesis = draft.type === "thesis";
  const isBook = draft.type === "book";
  const checks = draft.blacklist_checks ?? [];
  const indexing = draft.indexing_evidence ?? [];

  const updateCheck = (authority: string, patch: Partial<EvidenceRecord>) => {
    const current = checks.find((item) => item.authority === authority) ?? {};
    const base: EvidenceRecord = {
      authority,
      query_type: "ISSN",
      query_value: draft.issns?.[0] ?? "",
      status: "clear",
      list_version: "",
      list_updated_at: new Date().toISOString().slice(0, 10),
      reviewed: true,
      reviewer_id: reviewer,
      reviewed_at: nowIso(),
      url: "",
      locator: "",
      note: "",
      ...current,
    };
    const next = [...checks.filter((item) => item.authority !== authority), { ...base, ...patch }];
    onChange({ blacklist_checks: next });
  };

  const updateIndex = (index: number, patch: EvidenceRecord) => {
    const next = indexing.map((item, position) => (position === index ? { ...item, ...patch } : item));
    onChange({ indexing_evidence: next });
  };

  if (isThesis) {
    const evidence = asRecord(draft.thesis_repository_evidence);
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="مخزن" hint="ایرانداک یا مخزن رسمی دانشگاه">
            <Select
              value={String(evidence.repository ?? "irandoc")}
              onChange={(event) => onChange({ thesis_repository_evidence: { ...evidence, repository: event.target.value } })}
              options={[
                { value: "irandoc", label: "ایرانداک" },
                { value: "university repository", label: "مخزن دانشگاه" },
              ]}
            />
          </Field>
          <Field label="دامنه‌ی دانشگاه" hint="بدون https؛ فقط دامنه">
            <Input dir="ltr" placeholder="university.ac.ir" value={String(evidence.institution_domain ?? "")} onChange={(event) => onChange({ thesis_repository_evidence: { ...evidence, institution_domain: event.target.value } })} />
          </Field>
        </div>
        <EvidenceFields
          value={evidence.url ? evidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) =>
            onChange({ thesis_repository_evidence: { ...(draft.thesis_repository_evidence ?? {}), ...next, verified: true } })
          }
          urlHint="رکورد پایان‌نامه در ایرانداک یا مخزن دانشگاه"
        />
      </div>
    );
  }

  if (isBook) {
    const evidence = asRecord(draft.book_s6_evidence);
    const citation = asRecord(evidence.citation_evidence);
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="منبع بررسی">
            <Select
              value={String(evidence.source ?? "Google Books")}
              onChange={(event) => onChange({ book_s6_evidence: { ...evidence, source: event.target.value } })}
              options={[
                { value: "Google Books", label: "Google Books" },
                { value: "Amazon", label: "Amazon" },
              ]}
            />
          </Field>
          <Field label="تعداد استناد" hint="عدد صحیح؛ باید با OpenAlex یکی باشد">
            <Input
              dir="ltr"
              inputMode="numeric"
              value={String(evidence.citation_count ?? "")}
              onChange={(event) => onChange({ book_s6_evidence: { ...evidence, citation_count: Number(event.target.value) } })}
            />
          </Field>
        </div>
        <EvidenceFields
          value={evidence.url ? evidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) => onChange({ book_s6_evidence: { ...(draft.book_s6_evidence ?? {}), ...next, verified: true, publisher_verified: true } })}
          urlHint="رکورد کتاب در Google Books یا Amazon"
        />
        <details className="rounded-field border border-border bg-secondary/30 p-3">
          <summary className="cursor-pointer text-sm">مدرک دوم: تعداد استناد از OpenAlex</summary>
          <div className="mt-3 space-y-3">
            <Field label="نشانی API اوپن‌الکس">
              <Input dir="ltr" placeholder="https://api.openalex.org/works/W..." value={String(citation.url ?? "")} onChange={(event) => onChange({ book_s6_evidence: { ...evidence, citation_evidence: { ...citation, url: event.target.value, source: "OpenAlex", citation_count: evidence.citation_count } } })} />
            </Field>
            <Textarea
              rows={2}
              placeholder="محل دقیق و یادداشت بررسی"
              value={String(citation.note ?? "")}
              onChange={(event) =>
                onChange({
                  book_s6_evidence: {
                    ...evidence,
                    citation_evidence: {
                      ...citation,
                      source: "OpenAlex",
                      citation_count: evidence.citation_count,
                      verified: true,
                      reviewer_id: reviewer,
                      reviewed_at: nowIso(),
                      note: event.target.value,
                      locator: citation.locator ?? "OpenAlex cited_by_count",
                    },
                  },
                })
              }
            />
          </div>
        </details>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {isJournal && (
        <div className="space-y-3">
          <p className="text-sm font-medium">سه بررسی فهرست سیاه با ISSN {draft.issns?.[0] ? <span dir="ltr">({draft.issns[0]})</span> : "(ISSN را در Crossref ببین)"}</p>
          {AUTHORITIES.map((authority) => {
            const item = checks.find((check) => check.authority === authority.value) ?? {};
            return (
              <div key={authority.value} className="rounded-field border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm">{authority.label}</span>
                  <Select
                    className="w-40"
                    value={String(item.status ?? "")}
                    onChange={(event) => updateCheck(authority.value, { status: event.target.value })}
                    options={[
                      { value: "clear", label: "در فهرست نیست" },
                      { value: "listed", label: "در فهرست است (رد)" },
                    ]}
                    placeholder="وضعیت"
                  />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Input dir="ltr" placeholder={`https://${authority.host}/...`} value={String(item.url ?? "")} onChange={(event) => updateCheck(authority.value, { url: event.target.value })} aria-label={`نشانی ${authority.label}`} />
                  <Input dir="ltr" placeholder="نسخه‌ی فهرست" value={String(item.list_version ?? "")} onChange={(event) => updateCheck(authority.value, { list_version: event.target.value })} aria-label={`نسخه‌ی فهرست ${authority.label}`} />
                  <Input dir="ltr" type="date" value={String(item.list_updated_at ?? "")} onChange={(event) => updateCheck(authority.value, { list_updated_at: event.target.value, reviewed_at: nowIso() })} aria-label={`تاریخ فهرست ${authority.label}`} />
                  <Input placeholder="یادداشت بررسی" value={String(item.note ?? "")} onChange={(event) => updateCheck(authority.value, { note: event.target.value })} aria-label={`یادداشت ${authority.label}`} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">{isConference ? "نمایه‌ی مجموعه‌مقالات" : "نمایه‌ی مجله"}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onChange({
                indexing_evidence: [
                  ...indexing,
                  {
                    index: "scopus",
                    matched_title: draft.title,
                    coverage_start_year: draft.year ?? new Date().getFullYear(),
                    coverage_end_year: new Date().getFullYear(),
                    verified: true,
                    reviewer_id: reviewer,
                    reviewed_at: nowIso(),
                    url: "",
                    locator: "",
                    note: "",
                  },
                ],
              })
            }
          >
            <Plus className="size-4" />
            افزودن رکورد
          </Button>
        </div>
        {indexing.length === 0 ? (
          <EmptyEvidence text="هنوز رکورد نمایه‌ای ثبت نشده است. یک رکورد معتبر از Scopus، WoS، ISC، DBLP یا DOAJ اضافه کن." />
        ) : (
          <ul className="space-y-3">
            {indexing.map((item, index) => (
              <li key={index} className="space-y-3 rounded-field border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Select
                    className="w-44"
                    value={String(item.index ?? "scopus")}
                    onChange={(event) => updateIndex(index, { index: event.target.value })}
                    options={INDEXES}
                  />
                  <button type="button" className="text-xs text-destructive" onClick={() => onChange({ indexing_evidence: indexing.filter((_, position) => position !== index) })}>
                    حذف
                  </button>
                </div>
                <Input placeholder="عنوان مطابق در نمایه" value={String(item.matched_title ?? draft.title)} onChange={(event) => updateIndex(index, { matched_title: event.target.value })} aria-label="عنوان مطابق" />
                <Input dir="ltr" placeholder="https://..." value={String(item.url ?? "")} onChange={(event) => updateIndex(index, { url: event.target.value })} aria-label="نشانی رکورد نمایه" />
                <div className="grid grid-cols-2 gap-3">
                  <Input dir="ltr" inputMode="numeric" placeholder="از سال" value={String(item.coverage_start_year ?? "")} onChange={(event) => updateIndex(index, { coverage_start_year: Number(event.target.value) })} aria-label="سال شروع پوشش" />
                  <Input dir="ltr" inputMode="numeric" placeholder="تا سال" value={String(item.coverage_end_year ?? "")} onChange={(event) => updateIndex(index, { coverage_end_year: Number(event.target.value) })} aria-label="سال پایان پوشش" />
                </div>
                <Input placeholder="محل دقیق رکورد" value={String(item.locator ?? "")} onChange={(event) => updateIndex(index, { locator: event.target.value })} aria-label="محل رکورد نمایه" />
                <Input placeholder="یادداشت" value={String(item.note ?? "")} onChange={(event) => updateIndex(index, { note: event.target.value })} aria-label="یادداشت نمایه" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function S7Editor({ draft, reviewer, onChange }: { draft: SourceDraft; reviewer: string; onChange: (patch: Patch) => void }) {
  if (draft.type === "journal") {
    const evidence = asRecord(draft.journal_number_evidence);
    return (
      <div className="space-y-4">
        <TypeNote>
          Crossref برای این مقاله جلد <b className="text-foreground">{draft.volume || "—"}</b> و شماره <b className="text-foreground">{draft.issue || "—"}</b> و ISSN <b className="text-foreground">{draft.issns?.[0] || "—"}</b> را می‌دهد. شماره‌ی پیوسته‌ی مجله را از صفحه‌ی رسمی آن بساز.
        </TypeNote>
        <label className="flex items-center justify-between gap-4 rounded-field border border-border bg-secondary/40 p-3">
          <span className="text-sm">جلد برابر سال تقویمی است</span>
          <Switch checked={draft.calendar_year_volume === true} onCheckedChange={(checked) => onChange({ calendar_year_volume: checked })} aria-label="جلد برابر سال تقویمی" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="شماره‌ی پیوسته‌ی مجله">
            <Input dir="ltr" inputMode="numeric" value={String(draft.journal_number ?? "")} onChange={(event) => onChange({ journal_number: event.target.value })} />
          </Field>
          <Field label="تعداد شماره در سال">
            <Input dir="ltr" inputMode="numeric" value={String(draft.issues_per_year ?? "")} onChange={(event) => onChange({ issues_per_year: event.target.value })} />
          </Field>
        </div>
        <EvidenceFields
          value={evidence.url ? evidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) => onChange({ journal_number_evidence: next })}
          urlHint="صفحه‌ی رسمی مجله (ناشر، Scopus، ISC)"
        />
      </div>
    );
  }

  if (draft.type === "conference") {
    const evidence = asRecord(draft.conference_evidence);
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ویرایش کنفرانس">
            <Input value={String(draft.conference_edition ?? "")} onChange={(event) => onChange({ conference_edition: event.target.value })} />
          </Field>
          <Field label="محل برگزاری">
            <Input value={String(draft.conference_venue ?? "")} onChange={(event) => onChange({ conference_venue: event.target.value })} />
          </Field>
        </div>
        <EvidenceFields
          value={evidence.url ? evidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) => onChange({ conference_evidence: next })}
          urlHint="صفحه‌ی رسمی مجموعه‌مقالات"
        />
      </div>
    );
  }

  if (draft.type === "book") {
    const evidence = asRecord(draft.book_evidence);
    return (
      <div className="space-y-4">
        <TypeNote>شناسه‌ی این کتاب از Crossref: {draft.isbns?.length ? <span dir="ltr">{draft.isbns.join("، ")}</span> : "ثبت نشده"}</TypeNote>
        <label className="flex items-center justify-between gap-4 rounded-field border border-border bg-secondary/40 p-3">
          <span className="text-sm">این رکورد کتاب اصلی است (نه فصل یا مجموعه)</span>
          <Switch checked={draft.main_book === true} onCheckedChange={(checked) => onChange({ main_book: checked })} aria-label="کتاب اصلی" />
        </label>
        <EvidenceFields
          value={evidence.url ? evidence : emptyEvidence(reviewer)}
          reviewer={reviewer}
          onChange={(next) => onChange({ book_evidence: next })}
          urlHint="رکورد رسمی کتاب"
        />
      </div>
    );
  }

  const evidence = asRecord(draft.thesis_evidence);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="شناسه‌ی رکورد">
          <Input dir="ltr" value={String(draft.record_id ?? "")} onChange={(event) => onChange({ record_id: event.target.value })} />
        </Field>
        <Field label="دانشگاه">
          <Input value={String(draft.institution ?? "")} onChange={(event) => onChange({ institution: event.target.value })} />
        </Field>
      </div>
      <Field label="نشانی مخزن">
        <Input dir="ltr" placeholder="https://..." value={String(draft.repository_url ?? "")} onChange={(event) => onChange({ repository_url: event.target.value })} />
      </Field>
      <EvidenceFields
        value={evidence.url ? evidence : emptyEvidence(reviewer)}
        reviewer={reviewer}
        onChange={(next) => onChange({ thesis_evidence: next })}
        urlHint="صفحه‌ی رکورد پایان‌نامه"
      />
    </div>
  );
}

function TierEditor({ draft, reviewer, onChange }: { draft: SourceDraft; reviewer: string; onChange: (patch: Patch) => void }) {
  const evidence = asRecord(draft.tier_evidence);
  const setEvidence = (patch: Partial<EvidenceRecord>) =>
    onChange({ tier_evidence: { ...(draft.tier_evidence ?? {}), verified: true, reviewer_id: reviewer, reviewed_at: nowIso(), ...patch } });

  return (
    <div className="space-y-4">
      <TypeNote>
        رتبه را تو اعلام می‌کنی و ابزار آن را از شواهد همین صفحه محاسبه می‌کند. اگر اعلامی و محاسبه‌شده یکی نباشد، دروازه رد می‌شود.
      </TypeNote>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="رتبه‌ی اعلامی">
          <Select
            value={draft.tier ?? ""}
            onChange={(event) => onChange({ tier: event.target.value as SourceDraft["tier"] })}
            options={[
              { value: "A", label: "A" },
              { value: "B", label: "B" },
              { value: "C", label: "C" },
              { value: "D", label: "D" },
            ]}
            placeholder="انتخاب رتبه"
          />
        </Field>
        {draft.type === "journal" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="چارک">
              <Select
                value={String(draft.quartile ?? "")}
                onChange={(event) => onChange({ quartile: event.target.value })}
                options={["Q1", "Q2", "Q3", "Q4"].map((value) => ({ value, label: value }))}
                placeholder="Q"
              />
            </Field>
            <Field label="منبع چارک">
              <Select
                value={String(draft.quartile_source ?? "")}
                onChange={(event) => onChange({ quartile_source: event.target.value })}
                options={[
                  { value: "SJR", label: "SJR" },
                  { value: "JCR", label: "JCR" },
                ]}
                placeholder="منبع"
              />
            </Field>
          </div>
        ) : draft.type === "conference" ? (
          <Field label="دامنه‌ی کنفرانس">
            <Select
              value={String(draft.conference_scope ?? "")}
              onChange={(event) => onChange({ conference_scope: event.target.value })}
              options={[
                { value: "international", label: "بین‌المللی" },
                { value: "national", label: "ملی" },
              ]}
              placeholder="دامنه"
            />
          </Field>
        ) : draft.type === "thesis" ? (
          <Field label="دامنه‌ی دانشگاه" hint="مثلاً university.ac.ir">
            <Input dir="ltr" value={String((draft as Record<string, unknown>).institution_domain ?? "")} onChange={(event) => onChange({ institution_domain: event.target.value } as Patch)} />
          </Field>
        ) : null}
      </div>
      <Field label="مبنای رتبه" hint="چارک، نمایه یا استناد؛ همان چیزی که در صفحه دیدی.">
        <Input value={String(evidence.basis ?? "")} onChange={(event) => setEvidence({ basis: event.target.value })} placeholder="مثلاً SJR 2024 Q2" />
      </Field>
      <EvidenceFields
        value={evidence.url ? evidence : emptyEvidence(reviewer)}
        reviewer={reviewer}
        onChange={(next) => onChange({ tier_evidence: { ...(draft.tier_evidence ?? {}), ...next, verified: true } })}
        urlHint="صفحه‌ی رسمی چارک/نمایه (SJR، JCR، Scopus، ISC، DBLP، ناشر)"
        noteHint="حداقل هشت نویسه؛ مبنای رتبه را بنویس."
      />
    </div>
  );
}
