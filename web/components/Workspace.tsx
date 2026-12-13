import * as React from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Field } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { useToast } from "@/components/ui/toast";
import { GateEditor } from "@/components/GateEditor";
import { Counter, MiniGates, Ring, SectionTitle, StatusIcon, StatusPill } from "@/components/ui-bits";
import { GATE_COUNT, gateSummary, GATES } from "@/lib/gates";
import { sourceTypeLabel } from "@/lib/source-types";
import { useWorkspace } from "@/lib/workspace";
import type { Category, StepKey } from "@/lib/types";
import { cn, fa } from "@/lib/utils";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  CircleX,
  Download,
  ExternalLink,
  FileSearch,
  Layers,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  type IconProps,
  X,
} from "@/components/icons";

// One source of truth: the ring and the "x of y" text follow the eleven review
// gates. The verifier's S0 integrity precondition is shown separately.
const TOTAL_GATES = GATE_COUNT;

// Shape carries the outcome as well as colour: a check, a cross, a dashed
// circle and a dash stay distinct in greyscale and for colour-blind readers,
// while the sr-only label names it outright.
const OUTCOME_MARK: Record<string, { icon: React.ComponentType<IconProps>; className: string }> = {
  open: { icon: Minus, className: "text-muted-foreground" },
  approved: { icon: CheckCircle2, className: "text-success" },
  pending: { icon: CircleDashed, className: "text-warning" },
  rejected: { icon: CircleX, className: "text-destructive" },
};

const OUTCOME_LABEL: Record<string, string> = {
  open: "بدون حکم",
  approved: "دارای منبع تأییدشده",
  pending: "در انتظار شاهد",
  rejected: "ردشده",
};

function OutcomeMark({ outcome }: { outcome: string }) {
  const mark = OUTCOME_MARK[outcome] ?? OUTCOME_MARK.open;
  return <mark.icon className={cn("size-3.5 shrink-0", mark.className)} aria-hidden="true" />;
}

function integrityLabel(value: boolean | null | "unknown"): string {
  if (value === true) return "بدون نشانه‌ی پس‌گیری";
  if (value === false) return "پس‌گیری‌شده";
  return "نامشخص؛ حکم در انتظار می‌ماند";
}

const CATEGORIES: { value: Category; label: string; hint: string }[] = [
  { value: "concept", label: "مفهوم", hint: "مفهوم یا تعریف پایه" },
  { value: "challenge", label: "چالش", hint: "مسئله‌ی حل‌نشده" },
  { value: "application", label: "کاربرد", hint: "کاربرد و پیاده‌سازی" },
  { value: "methodology", label: "روش", hint: "روش و تکرارپذیری" },
];

const LEAD_KEYWORDS = [
  "Survey",
  "Overview",
  "Tutorial",
  "Method",
  "Technique",
  "Algorithm",
  "Model",
  "Concept",
  "Taxonomy",
  "Approach",
  "Thesis",
  "Books",
  "Archive",
  "Bibliography",
  "References",
];

export function Workspace() {
  const { state, activeId } = useWorkspace();
  const stepRef = React.useRef<HTMLDivElement>(null);
  const view = `${activeId}:${state.step}`;
  const lastView = React.useRef(view);

  // A finished request used to leave the reader at the old scroll offset, so
  // the result screen opened halfway down with its heading under the header.
  // Mounting the route does not scroll; changing paper or step does.
  React.useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    const node = stepRef.current;
    if (!node || typeof node.scrollIntoView !== "function") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    node.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [view]);

  const steps = [
    { label: "طرح پژوهش", description: "کلیدواژه، دسته، حوزه" },
    { label: "کشف منبع", description: "جست‌وجوی Crossref" },
    { label: "دروازه‌ها", description: "شواهد یازده‌گانه" },
    { label: "نتیجه", description: "حکم و خروجی" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-brand">کارگاه</p>
        <h1 className="mt-1 text-2xl">کارگاه منابع</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          چهار گام تا حکم: طرح جست‌وجو، کشف نامزد، ثبت شاهد هر دروازه و گرفتن خروجی. هر گام فقط با
          شاهدِ ثبت‌شده جلو می‌رود. چند پژوهش را هم‌زمان باز بگذار؛ هر کدام جست‌وجو، دروازه و حکم
          خودش را دارد و نتیجه‌ی یکی، دیگری را عوض نمی‌کند.
        </p>
      </div>
      <SessionStrip />
      <div className="rounded-surface border-line border-border bg-card p-4">
        <Stepper steps={steps} current={state.step} />
      </div>
      <div key={state.step} ref={stepRef} className="page-enter scroll-mt-24">
        {state.step === 0 && <ResearchStep />}
        {state.step === 1 && <DiscoveryStep />}
        {state.step === 2 && <GatesStep />}
        {state.step === 3 && <ResultsStep />}
      </div>
    </div>
  );
}

function SessionStrip() {
  const { sessions, activeId, selectSession, openSession, closeSession } = useWorkspace();
  // `relative` is load-bearing: the screen-reader labels are absolutely
  // positioned, and without a positioned scroller their containing block jumps
  // to the page, so the strip's hidden text widened the document to 611px on a
  // 390px phone and the whole layout scrolled sideways.
  return (
    <div
      className="relative flex items-center gap-2 overflow-x-auto rounded-surface border border-border bg-card/60 p-2"
      aria-label="پژوهش‌های باز"
      role="group"
    >
      <span className="shrink-0 ps-1 text-xs text-muted-foreground">پژوهش‌ها</span>
      {sessions.map((session) => {
        const active = session.id === activeId;
        return (
          <div
            key={session.id}
            className={cn(
              "flex shrink-0 items-center rounded-control border transition-colors",
              active ? "border-brand bg-brand/10" : "border-border bg-card",
            )}
          >
            <button
              type="button"
              onClick={() => selectSession(session.id)}
              aria-pressed={active}
              data-testid="session-tab"
              className="flex min-h-11 max-w-56 items-center gap-2 rounded-s-control px-3 text-xs"
            >
              {session.busy !== "idle" ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-brand" aria-hidden="true" />
              ) : (
                <>
                  <OutcomeMark outcome={session.outcome} />
                  <span className="sr-only">{OUTCOME_LABEL[session.outcome]}؛ </span>
                </>
              )}
              <span className="truncate font-medium">{session.title}</span>
              {session.busy !== "idle" && <span className="sr-only">در حال اجرا</span>}
            </button>
            {sessions.length > 1 && (
              <button
                type="button"
                onClick={() => closeSession(session.id)}
                aria-label={`بستن ${session.title}`}
                data-testid="session-close"
                className="me-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={openSession}
        data-testid="session-new"
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border border-dashed border-border px-3 text-xs font-medium text-brand transition-colors hover:bg-accent"
      >
        <Plus className="size-3.5" />
        پژوهش تازه
      </button>
    </div>
  );
}

function ResearchStep() {
  const { state, setForm, runDiscovery, setStep } = useWorkspace();
  const form = state.form;
  const canSearch = form.topic.trim().length > 2 && form.area.trim().length > 1;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <p className="text-xs font-medium text-brand">گام ۰۱ — طرح جست‌وجو</p>
          <CardTitle as="h2">عبارت جست‌وجو را بساز</CardTitle>
          <CardDescription>
            جست‌وجو با یک کلیدواژه‌ی مجاز و موضوع پژوهش انجام می‌شود. همین ترکیب، شاهد دروازه‌ی S3 است.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="کلیدواژه‌ی مجاز" hint="از فهرست مجاز؛ نباید واژه‌ی آزاد باشد.">
              <Select
                data-testid="lead-select"
                value={form.lead}
                onChange={(lead) => setForm({ lead })}
                options={LEAD_KEYWORDS.map((value) => ({ value, label: value }))}
              />
            </Field>
            <Field label="موضوع پژوهش" hint="دقیق و قابل جست‌وجو، به انگلیسی.">
              <Input
                dir="ltr"
                placeholder="hybrid recommender systems"
                data-testid="topic" value={form.topic}
                onChange={(event) => setForm({ topic: event.target.value })}
              />
            </Field>
          </div>

          <div className="rounded-field border border-border bg-secondary/40 p-4">
            <p className="text-xs text-muted-foreground">عبارت نهایی</p>
            {form.topic ? (
              <p dir="ltr" className="mt-1 text-start text-sm font-medium break-words">
                {form.lead} + {form.topic}
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                با نوشتن موضوع پژوهش کامل می‌شود.
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">دسته‌ی منبع</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CATEGORIES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setForm({ category: item.value })}
                  className={cn(
                    "rounded-control border p-3 text-start transition-colors",
                    form.category === item.value
                      ? "border-brand bg-brand/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-accent",
                  )}
                  aria-pressed={form.category === item.value}
                >
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="mt-0.5 block text-xs">{item.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="حوزه" hint="برای قضاوت S1">
              <Input data-testid="area" value={form.area} onChange={(event) => setForm({ area: event.target.value })} placeholder="data science" />
            </Field>
            <Field label="موضوع دقیق" hint="برای قضاوت S2">
              <Input data-testid="subject" value={form.subject} onChange={(event) => setForm({ subject: event.target.value })} placeholder="hybrid recommender systems" />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="حد نصاب رتبه">
              <Select
                value={form.cutoff}
                onChange={(cutoff) => setForm({ cutoff })}
                options={["A", "B", "C", "D"].map((value) => ({ value, label: value }))}
              />
            </Field>
            <Field label="سبک منابع">
              <Select
                value={form.bibliography}
                onChange={(bibliography) =>
                  setForm({ bibliography: bibliography as typeof form.bibliography })
                }
                options={[
                  { value: "apa", label: "APA" },
                  { value: "ieee", label: "IEEE" },
                ]}
              />
            </Field>
          </div>

          {!canSearch && (
            <Alert variant="warning" title="دو فیلد مانده است">
              موضوع پژوهش و حوزه را پر کن تا جست‌وجوی واقعی انجام شود.
            </Alert>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" data-testid="discover" variant="brand" onClick={() => void runDiscovery()} disabled={!canSearch || state.busy === "discover"} className="min-h-11">
              {state.busy === "discover" ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              {state.busy === "discover" ? "در حال جست‌وجو…" : "جست‌وجو در Crossref"}
            </Button>
            {state.candidates.length > 0 && (
              <Button variant="ghost" onClick={() => setStep(1)} className="min-h-11">
                نتیجه‌های قبلی
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">این جست‌وجو چه می‌کند؟</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            <p>در Crossref جست‌وجوی کتاب‌شناختی می‌زند و نشانی دقیق پرس‌وجو و زمان UTC را ذخیره می‌کند.</p>
            <p>نتیجه، «نامزد» است؛ هیچ منبعی تأیید نمی‌شود تا یازده دروازه با شاهد رد شود.</p>
            <p>حداکثر چهار نامزد در هر درخواست؛ همان سقفی که API اجازه می‌دهد.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 text-xs text-muted-foreground">
            <span className="mb-1 flex items-center gap-2 font-medium text-foreground">
              <BookOpen className="size-4 text-brand" />
              قاعده‌ی روش، قدم ۸
            </span>
            کلیدواژه‌ی جست‌وجو باید از فهرست مجاز بیاید و موضوع پژوهش را همراه داشته باشد؛ وگرنه دروازه‌ی S3 از ابتدا رد می‌شود.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DiscoveryStep() {
  const { state, setStep, toggleCandidate, addSelected, runDiscovery } = useWorkspace();
  const { candidates, selected, busy } = state;

  return (
    <div className="space-y-4">
      <SectionTitle
        kicker="گام ۰۲ — کشف"
        title="نامزدها را انتخاب کن"
        description={`${fa(candidates.length)} نتیجه برای «${state.form.lead} + ${state.form.topic}» — انتخاب حداکثر چهار منبع.`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(0)} className="min-h-11">
              ویرایش جست‌وجو
            </Button>
            <Button variant="ghost" onClick={() => void runDiscovery()} disabled={busy === "discover"} className="min-h-11">
              <RotateCcw className="size-4" />
              دوباره
            </Button>
          </div>
        }
      />

      {busy === "discover" && (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-40 w-full rounded-surface" />
          ))}
        </div>
      )}

      {busy !== "discover" && candidates.length === 0 && (
        <EmptyState
          icon={FileSearch}
          title="نتیجه‌ای نیست"
          description="عبارت را دقیق‌تر کن یا کلیدواژه‌ی دیگری از فهرست مجاز انتخاب کن."
          action={
            <Button variant="brand" onClick={() => setStep(0)} className="min-h-11">
              بازگشت به طرح
            </Button>
          }
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {candidates.map((candidate, index) => {
          const active = selected.includes(candidate.doi);
          return (
            <button
              key={candidate.doi}
              type="button"
              data-testid="candidate"
              data-doi={candidate.doi}
              onClick={() => toggleCandidate(candidate.doi)}
              className={cn(
                "reveal card-lift rounded-surface border p-4 text-start transition-colors",
                active ? "border-brand bg-brand/5" : "border-border bg-card hover:bg-accent/40",
              )}
              style={{ animationDelay: `${index * 60}ms` }}
              aria-pressed={active}
            >
              <div className="flex items-start justify-between gap-3">
                <span className={cn("mt-0.5 flex size-6 items-center justify-center rounded-full border text-xs", active ? "border-brand bg-brand text-brand-foreground" : "border-input text-muted-foreground")}>
                  {active ? <CheckCircle2 className="size-4" /> : fa(index + 1)}
                </span>
                <Badge variant={active ? "brand" : "outline"}>{sourceTypeLabel(candidate.type)}</Badge>
              </div>
              <h3 className="mt-3 line-clamp-3 text-sm font-semibold">{candidate.title}</h3>
              <p className="mt-2 text-xs text-muted-foreground">
                {candidate.authors.slice(0, 3).join("، ") || "نویسنده نامشخص"}
                {candidate.authors.length > 3 ? " و همکاران" : ""}
                {candidate.year ? ` — ${fa(candidate.year)}` : ""}
              </p>
              <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{candidate.venue || candidate.publisher || "محل انتشار نامشخص"}</p>
              <p dir="ltr" className="mt-3 truncate text-start text-xs text-brand">
                {candidate.doi}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-surface border-line border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          {fa(selected.length)} منبع انتخاب شده؛ این‌ها هنوز تأیید نشده‌اند.
        </p>
        <Button data-testid="add-selected" variant="brand" onClick={addSelected} disabled={selected.length === 0} className="min-h-11">
          ساخت کارگاه شواهد
          <ArrowLeft className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function GatesStep() {
  const { state, setStep, setReviewers, updateDraft, removeDraft, setActive, runVerify, setForm } = useWorkspace();
  const { drafts, activeId, reviewers, verification, busy } = state;
  const draft = drafts.find((item) => item.id === activeId) ?? drafts[0];
  const [openGate, setOpenGate] = React.useState<StepKey | null>("S1");

  const result = verification?.results.find(
    (item) => String((item.article as { doi?: string }).doi ?? "").toLowerCase() === draft?.doi.toLowerCase(),
  );
  const steps = (result?.steps ?? {}) as Record<string, boolean | null>;
  const notes = ((result?.article as { notes_by_step?: Record<string, string> })?.notes_by_step ?? {}) as Record<string, string>;
  const evidence = ((result?.article as { evidence?: Record<string, string> })?.evidence ?? {}) as Record<string, string>;

  return (
    <div className="space-y-4">
      <SectionTitle
        kicker="گام ۰۳ — دروازه‌ها"
        title="دروازه‌ها را یکی‌یکی پر کن"
        description="هر دروازه وقتی سبز می‌شود که شاهد ثبت‌شده‌اش با فراداده و قواعد روش بخواند. «در انتظار» یعنی شاهد ناقص است."
        action={
          <div className="flex flex-wrap items-end gap-2">
            <Field label="حد نصاب">
              <Select
                value={state.form.cutoff}
                onChange={(cutoff) => setForm({ cutoff })}
                options={["A", "B", "C", "D"].map((value) => ({ value, label: value }))}
              />
            </Field>
            <Button data-testid="verify-gates" variant="brand" onClick={() => void runVerify()} disabled={busy === "verify" || !reviewers.trim()} className="min-h-11">
              {busy === "verify" ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              اجرای اعتبارسنجی
            </Button>
          </div>
        }
      />

      {!reviewers.trim() && (
        <Alert variant="warning" title="شناسه‌ی بازبین را بنویس">
          هر شاهد باید بازبین، زمان و نشانی داشته باشد. بدون شناسه، شواهد در انتظار می‌مانند.
          <div className="mt-3 max-w-sm">
            <Input data-testid="reviewer" placeholder="reviewer-1" value={reviewers} onChange={(event) => setReviewers(event.target.value)} aria-label="شناسه بازبین" />
          </div>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="min-w-0 space-y-3 lg:col-span-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">منابع کارگاه</p>
            <button type="button" className="text-xs text-brand" onClick={() => setStep(1)}>
              افزودن
            </button>
          </div>
          {drafts.map((item) => {
            const itemResult = verification?.results.find(
              (entry) => String((entry.article as { doi?: string }).doi ?? "").toLowerCase() === item.doi.toLowerCase(),
            );
            const itemSteps = (itemResult?.steps ?? {}) as Record<string, boolean | null>;
            const done = gateSummary(itemSteps).verified;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActive(item.id);
                  setOpenGate("S1");
                }}
                className={cn(
                  "w-full rounded-surface border p-3 text-start transition-colors",
                  item.id === draft?.id ? "border-brand bg-brand/5" : "border-border bg-card hover:bg-accent/40",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="line-clamp-2 text-xs font-medium">{item.title}</span>
                  <Ring value={done} max={TOTAL_GATES} size={40} stroke={5} tone={done === TOTAL_GATES ? "success" : "brand"}>
                    <span className="text-xs font-bold tabular-nums">{fa(done)}</span>
                  </Ring>
                </div>
                <MiniGates steps={itemSteps} />
              </button>
            );
          })}
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-3">
          {!draft ? (
            <EmptyState icon={Layers} title="منبعی در کارگاه نیست" action={<Button onClick={() => setStep(1)}>انتخاب نامزد</Button>} />
          ) : (
            <>
              <Card>
                <CardHeader className="gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-brand">منبع فعال</p>
                      <CardTitle className="mt-1 line-clamp-2 text-base">{draft.title}</CardTitle>
                      <CardDescription className="mt-1 flex flex-wrap items-center gap-x-2">
                        <span dir="ltr" className="text-start">{draft.doi}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sourceTypeLabel(draft.type)}</span>
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      {result && <StatusPill status={result.verdict === "approved" ? true : result.verdict === "rejected" ? false : null} />}
                      <Button variant="ghost" size="sm" onClick={() => removeDraft(draft.id)} className="text-destructive">
                        حذف
                      </Button>
                    </div>
                  </div>
                  {result && (
                    <div className="flex flex-wrap items-center gap-3 rounded-field border border-border bg-secondary/40 p-3">
                      <Ring value={gateSummary(result.steps).verified} max={TOTAL_GATES} size={56} stroke={6} tone={result.verdict === "approved" ? "success" : "brand"}>
                        <span className="text-xs font-bold tabular-nums">{fa(gateSummary(result.steps).verified)}/{fa(TOTAL_GATES)}</span>
                      </Ring>
                      <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                        <p>
                          رتبه‌ی محاسبه‌شده: <b className="text-foreground">{result.article.tier ? String(result.article.tier) : "—"}</b>
                          {String(result.article.tier_reason ?? "") && ` — ${String(result.article.tier_reason)}`}
                        </p>
                        <p>
                          یکپارچگی (پیش‌شرط S0): <b className="text-foreground">{integrityLabel(gateSummary(result.steps).integrity)}</b>
                        </p>
                      </div>
                    </div>
                  )}
                </CardHeader>
              </Card>

              <div className="space-y-3">
                {GATES.map((gate) => {
                  const status = gate.key in steps ? steps[gate.key] : "unknown";
                  const shot = result?.article as { evidence?: Record<string, string> };
                  const isOpen = openGate === gate.key;
                  return (
                    <article key={gate.key} className={cn("rounded-surface border bg-card transition-colors", isOpen ? "border-brand/40" : "border-border")}>
                      <button
                        type="button"
                        onClick={() => setOpenGate(isOpen ? null : gate.key)}
                        className="flex w-full items-start gap-3 p-4 text-start"
                        aria-expanded={isOpen}
                      >
                        <StatusIcon status={status as boolean | null | "unknown"} />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <b className="text-sm">{gate.key}</b>
                            <span className="text-sm font-medium">{gate.title}</span>
                            <StatusPill status={status as boolean | null | "unknown"} />
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">{gate.question}</span>
                        </span>
                        <span className="text-xs text-muted-foreground">{isOpen ? "بستن" : "شاهد"}</span>
                      </button>

                      {isOpen && (
                        <div className="overlay-in space-y-4 border-t border-border p-4">
                          <p className="text-xs text-muted-foreground">{gate.how}</p>
                          {notes[gate.key] && <Alert variant="warning" title={`دلیل وضعیت ${gate.key}`}>{notes[gate.key]}</Alert>}
                          {shot?.evidence?.[gate.key] && (
                            <pre className="overflow-x-auto rounded-field border border-border bg-secondary/40 p-3 text-left text-xs text-muted-foreground" dir="ltr">
                              {String(evidence[gate.key])}
                            </pre>
                          )}
                          <GateEditor
                            gate={gate}
                            draft={draft}
                            reviewer={reviewers}
                            onChange={(patch) => updateDraft(draft.id, patch)}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                            <p className="text-xs text-muted-foreground">پس از ثبت شاهد، اعتبارسنجی را دوباره اجرا کن.</p>
                            <Button variant="outline" size="sm" onClick={() => void runVerify()} disabled={busy === "verify"} className="min-h-11">
                              {busy === "verify" ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                              اجرای اعتبارسنجی
                            </Button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant="ghost" onClick={() => setStep(1)} className="min-h-11">
                  بازگشت به نامزدها
                </Button>
                <Button data-testid="verify-summary" variant="brand" onClick={() => setStep(3)} disabled={busy === "verify"} className="min-h-11">
                  <ArrowLeft className="size-4" />
                  دیدن نتیجه
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {verification?.s6_checklist_markdown && (
        <details className="rounded-surface border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium">چک‌لیست S6 برای بررسی دستی</summary>
          <pre className="mt-3 overflow-x-auto text-start text-xs text-muted-foreground" dir="ltr">
            {verification.s6_checklist_markdown}
          </pre>
        </details>
      )}
    </div>
  );
}

function downloadText(filename: string, text: string, type = "text/markdown;charset=utf-8") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ResultsStep() {
  const { state, setStep, reset } = useWorkspace();
  const { toast } = useToast();
  const { verification, drafts } = state;

  if (!verification) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="هنوز اعتبارسنجی اجرا نشده"
        description="به دروازه‌ها برگرد و شاهدها را ثبت کن."
        action={<Button onClick={() => setStep(2)}>رفتن به دروازه‌ها</Button>}
      />
    );
  }

  const total = verification.results.length;
  const approved = verification.summary.approved;
  const rejected = verification.summary.rejected;
  const pending = verification.summary.pending;

  return (
    <div data-testid="results" className="space-y-4">
      <SectionTitle
        kicker="گام ۰۴ — نتیجه"
        title="حکم نهایی"
        description="منبعی تأیید است که هر یازده دروازه‌اش شاهد داشته باشد. اگر هیچ منبعی تأیید نشود، همان جواب درست است."
        action={
          <Button variant="ghost" onClick={reset} className="min-h-11">
            <RotateCcw className="size-4" />
            کارگاه تازه
          </Button>
        }
      />

      <Alert data-testid="evidence-boundary" variant="info" title="✅ یعنی شاهد ثبت شده، نه تأیید سامانه">
        سبز شدن دروازه فقط می‌گوید شاهدِ لازم ثبت شده است. درستی شاهد و قضاوت‌های S1، S2 و S10 با پژوهشگر است.
      </Alert>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">تأییدشده</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-success"><Counter value={approved} /></p>
          <p className="mt-1 text-xs text-muted-foreground">از {fa(total)} منبع</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">در انتظار</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-warning"><Counter value={pending} /></p>
          <p className="mt-1 text-xs text-muted-foreground">شاهد ناقص</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">ردشده</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-destructive"><Counter value={rejected} /></p>
          <p className="mt-1 text-xs text-muted-foreground">ناسازگار با قاعده</p>
        </Card>
        <Card className="flex items-center justify-center p-4">
          <Ring value={approved} max={Math.max(total, 1)} size={96} tone={approved > 0 ? "success" : "brand"}>
            <span className="text-xl font-bold tabular-nums">{fa(approved)}/{fa(total)}</span>
            <span className="mt-1 text-xs text-muted-foreground">تأیید</span>
          </Ring>
        </Card>
      </div>

      <div className="space-y-4">
        {verification.results.map((item, index) => {
          const article = item.article as {
            title?: string;
            doi?: string;
            tier?: string;
            tier_reason?: string;
            integrity_status?: string;
          };
          const draft = drafts.find((entry) => entry.doi.toLowerCase() === String(article.doi ?? "").toLowerCase());
          const failedGates = GATES.filter((gate) => item.steps[gate.key] === false).map((gate) => gate.short);
          const missingGates = GATES.filter((gate) => item.steps[gate.key] !== false && item.steps[gate.key] !== true).map(
            (gate) => gate.short,
          );
          return (
            <Card key={String(article.doi)} data-testid="result-item" data-verdict={item.verdict} className="reveal card-lift" style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}>
              <CardHeader className="gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="line-clamp-2 text-base">{article.title}</CardTitle>
                    <CardDescription dir="ltr" className="text-start">
                      {article.doi}
                    </CardDescription>
                  </div>
                  <StatusPill status={item.verdict === "approved" ? true : item.verdict === "rejected" ? false : null} />
                </div>
                <MiniGates steps={item.steps} />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-field border border-border p-3">
                    <p className="text-muted-foreground">رتبه</p>
                    <p className="mt-1 font-medium">{article.tier ? `${article.tier} — ${article.tier_reason ?? ""}` : "محاسبه نشد"}</p>
                  </div>
                  <div className="rounded-field border border-border p-3">
                    <p className="text-muted-foreground">یکپارچگی (S0)</p>
                    <p className="mt-1 font-medium">{integrityLabel(gateSummary(item.steps).integrity)}</p>
                  </div>
                  <div className="rounded-field border border-border p-3">
                    <p className="text-muted-foreground">دروازه‌های سبز</p>
                    <p className="mt-1 font-medium tabular-nums">
                      {fa(gateSummary(item.steps).verified)} از {fa(TOTAL_GATES)}
                    </p>
                  </div>
                </div>
                {(failedGates.length > 0 || missingGates.length > 0) && (
                  <div data-testid="gate-reasons" className="space-y-1 text-xs">
                    {failedGates.length > 0 && (
                      <p className="text-destructive">
                        دروازه‌های ردشده: {failedGates.join("، ")}
                      </p>
                    )}
                    {missingGates.length > 0 && (
                      <p className="text-warning">
                        شاهد ناقص برای: {missingGates.join("، ")}؛ از «اصلاح شاهدها» همان دروازه را پر کن و دوباره اعتبارسنجی بزن.
                      </p>
                    )}
                  </div>
                )}
                {draft && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className="min-h-11" onClick={() => setStep(2)}>
                      اصلاح شاهدها
                    </Button>
                    <a
                      href={`https://doi.org/${article.doi}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-input px-3 text-xs text-muted-foreground hover:bg-accent"
                    >
                      <ExternalLink className="size-4" />
                      صفحه‌ی DOI
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">خروجی‌ها</CardTitle>
          <CardDescription>جدول Markdown و رکورد کامل شواهد؛ برای پیوست به مقاله یا آرشیو.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="min-h-11"
            onClick={() => {
              downloadText("article-finder-table.md", verification.table_markdown);
              toast({ title: "جدول ذخیره شد.", variant: "success" });
            }}
          >
            <Download className="size-4" />
            جدول Markdown
          </Button>
          <Button
            variant="secondary"
            className="min-h-11"
            onClick={() => {
              downloadText("article-finder-evidence.json", JSON.stringify(drafts, null, 2), "application/json");
              toast({ title: "رکورد شواهد ذخیره شد.", variant: "success" });
            }}
          >
            <Download className="size-4" />
            شواهد JSON
          </Button>
        </CardContent>
      </Card>

      <Alert data-testid="result-disclaimer" variant="info" title="این ابزار چه چیزی را اثبات نمی‌کند">
        {verification.disclaimer}
      </Alert>

      {verification.errors.length > 0 && (
        <Alert data-testid="error-list" variant="destructive" title="این رکوردها خوانده نشدند">
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs">
            {verification.errors.map((error) => (
              <li key={error.doi}>
                <span dir="ltr">{error.doi}</span> — {error.message}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}


