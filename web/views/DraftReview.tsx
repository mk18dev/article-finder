import * as React from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { Ring, StatusIcon } from "@/components/ui-bits";
import { useWorkspace } from "@/lib/workspace";
import { cn, fa } from "@/lib/utils";
import type { DraftCheck } from "@/lib/types";
import { Check, ClipboardCheck, Download, FileText, Loader2, RotateCcw, X } from "@/components/icons";

type Manual = Record<string, { ok: boolean | null; note: string }>;

const MAX_DRAFT = 180_000;

export function DraftReview() {
  const { state, setDraftText, runDraftCheck, apiKey } = useWorkspace();
  const { toast } = useToast();
  const [manual, setManual] = React.useState<Manual>({});
  const result = state.draftResult;
  const busy = state.busy === "draft";
  const words = React.useMemo(() => state.draftText.trim().split(/\s+/).filter(Boolean).length, [state.draftText]);

  const judge = (id: string, ok: boolean | null) => {
    setManual((prev) => {
      const current = prev[id] ?? { ok: null, note: "" };
      return { ...prev, [id]: { ...current, ok: current.ok === ok ? null : ok } };
    });
  };

  const note = (id: string, note: string) => {
    setManual((prev) => ({ ...prev, [id]: { ok: prev[id]?.ok ?? null, note } }));
  };

  const pendingManual = result?.checks.filter((check) => check.ok === null) ?? [];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium text-brand">ابزار دوم</p>
        <h1 className="mt-1 text-2xl sm:text-2xl">پیش‌نویس را با همان قواعد بسنج</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          ده بخش استاندارد مقاله، از عنوان تا منابع. قواعد خودکار از متن استخراج می‌شوند و موارد داوری فقط با
          قضاوت ثبت‌شده تغییر می‌کنند؛ هیچ بخشی خودبه‌خود تأیید نمی‌شود.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle as="h2" className="text-base">متن پیش‌نویس</CardTitle>
              <CardDescription>بخش‌ها را با سرتیترهای استاندارد بنویس تا ابزار آن‌ها را تشخیص دهد.</CardDescription>
            </div>
            <Badge variant="outline" className="rounded-full border border-border px-2.5 tabular-nums">
              {fa(words)} واژه
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={state.draftText}
              data-testid="draft-text"
              onChange={(event) => setDraftText(event.target.value.slice(0, MAX_DRAFT))}
              rows={16}
              placeholder={"عنوان\n…\nچکیده\n…\nکلیدواژه‌ها\n…\nمقدمه\n…"}
              aria-label="متن پیش‌نویس"
              className="min-h-80 font-normal"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">
                {fa(state.draftText.length.toLocaleString("en-US")).replace(/,/g, "٬")} از{" "}
                {fa(MAX_DRAFT.toLocaleString("en-US")).replace(/,/g, "٬")} نویسه
              </span>
              <span>{state.draftText.trim().length < 20 ? "حداقل بیست نویسه لازم است." : "آماده‌ی بررسی"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                data-testid="draft-check"
                variant="brand"
                disabled={busy || state.draftText.trim().length < 20}
                onClick={() => void runDraftCheck(manual)}
                className="min-h-11"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
                بررسی پیش‌نویس
              </Button>
              {state.draftText.length > 0 && (
                <Button variant="ghost" onClick={() => setDraftText("")} className="min-h-11">
                  <RotateCcw className="size-4" />
                  پاک کردن
                </Button>
              )}
              {!apiKey && (
                <span className="text-xs text-muted-foreground">
                  اگر سرور کلید بخواهد، از دکمه‌ی «کلید دسترسی» بالای صفحه واردش کن.
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">جمع‌بندی</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {result ? (
                <>
                  <div className="flex items-center justify-center">
                    <Ring
                      value={result.summary.approved_sections}
                      max={Math.max(result.summary.total_sections, 1)}
                      size={116}
                      stroke={9}
                      tone={result.summary.approved_sections === result.summary.total_sections ? "success" : "brand"}
                    >
                      <span className="text-xl font-bold tabular-nums">
                        {fa(result.summary.approved_sections)}
                        <span className="text-sm font-normal text-muted-foreground">
                          /{fa(result.summary.total_sections)}
                        </span>
                      </span>
                      <span className="mt-1 text-xs text-muted-foreground">بخش کامل</span>
                    </Ring>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { label: "گذشت", value: result.summary.passed, tone: "text-success" },
                      { label: "در انتظار", value: result.summary.pending, tone: "text-warning" },
                      { label: "رد", value: result.summary.failed, tone: "text-destructive" },
                    ].map((item) => (
                      <div key={item.label} className="rounded-field border border-border p-2">
                        <dt className="text-xs text-muted-foreground">{item.label}</dt>
                        <dd className={cn("mt-1 text-xl font-bold tabular-nums", item.tone)}>{fa(item.value)}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="text-xs text-muted-foreground">
                    {fa(result.summary.total_checks)} قاعده بررسی شد؛ {fa(pendingManual.length)} مورد نیازمند
                    داوری توست.
                  </p>
                </>
              ) : (
                <div className="space-y-3 py-4 text-center">
                  <FileText className="mx-auto size-5 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    بعد از بررسی، همین‌جا نسبت بخش‌های کامل و قواعد ردشده را می‌بینی.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Alert variant="info" title="چطور بخش‌ها را بشناسد">
            سرتیترهایی مثل «چکیده»، «کلیدواژه‌ها»، «مقدمه» و «منابع» را جدا و در ابتدای خط بنویس. متن بدون
            سرتیتر، بخش‌بندی نمی‌شود.
          </Alert>
        </div>
      </div>

      {!result && (
        <EmptyState
          icon={FileText}
          title="هنوز بررسی‌ای انجام نشده"
          description="متن را در کادر بالا بریز و دکمه‌ی بررسی را بزن. نتیجه و شاهد هر قاعده این‌جا می‌آید."
        />
      )}

      {result && (
        <div data-testid="draft-results" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl">قاعده‌ها، بخش به بخش</h2>
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={() => {
                const blob = new Blob([result.table_markdown], { type: "text/markdown;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = "article-finder-draft.md";
                anchor.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                toast({ title: "جدول پیش‌نویس ذخیره شد.", variant: "success" });
              }}
            >
              <Download className="size-4" />
              جدول Markdown
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {result.sections.map((section) => (
              <Card key={section.id} className="p-4">
                <p className="truncate text-xs text-muted-foreground">{section.title}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {fa(section.passed)}
                  <span className="text-muted-foreground">/{fa(section.total)}</span>
                </p>
                <Progress
                value={section.passed}
                max={Math.max(section.total, 1)}
                ariaLabel={`پیشرفت ${section.title}`}
                size="sm"
                className="mt-2"
              />
                <p className="mt-1 text-xs text-muted-foreground">
                  {section.verdict === "approved" ? "کامل" : section.verdict === "rejected" ? "ردشده" : "در انتظار"}
                </p>
              </Card>
            ))}
          </div>

          {result.sections.map((section) => {
            const items = result.checks.filter((check) => check.section === section.id);
            if (items.length === 0) return null;
            return (
              <Card key={section.id}>
                <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
                  <CardTitle className="text-sm">{section.title}</CardTitle>
                  <Badge
                    variant={section.verdict === "approved" ? "success" : section.verdict === "rejected" ? "destructive" : "warning"}
                    className="rounded-full border border-current/25 px-2.5"
                  >
                    {section.verdict === "approved" ? "کامل" : section.verdict === "rejected" ? "ردشده" : "در انتظار"}
                  </Badge>
                </CardHeader>
                <CardContent className="divide-y divide-border p-0">
                  {items.map((check) => (
                    <CheckRow
                      key={check.id}
                      check={check}
                      manual={manual[check.id]}
                      onJudge={(ok) => judge(check.id, ok)}
                      onNote={(value) => note(check.id, value)}
                    />
                  ))}
                </CardContent>
              </Card>
            );
          })}

          <Alert variant="info" title="محدودیت این بررسی">
            {result.disclaimer}
          </Alert>
        </div>
      )}
    </div>
  );
}

function CheckRow({
  check,
  manual,
  onJudge,
  onNote,
}: {
  check: DraftCheck;
  manual?: { ok: boolean | null; note: string };
  onJudge: (ok: boolean) => void;
  onNote: (value: string) => void;
}) {
  const verdict = manual?.ok ?? check.ok;
  const controllable = check.ok === null;
  const [open, setOpen] = React.useState(false);

  return (
    <div className="space-y-2 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <StatusIcon status={verdict} />
        <div className="min-w-0 flex-1">
          <p className="text-sm">{check.label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            <span dir="ltr" className="tabular-nums">
              {check.id}
            </span>{" "}
            · قدم {fa(check.step)} · صفحه {fa(check.page)}
          </p>
          {check.ok === true && check.detail && (
            <p className="mt-1 text-xs text-muted-foreground">{check.detail}</p>
          )}
        </div>
        {controllable && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onJudge(true)}
              aria-pressed={manual?.ok === true}
              aria-label="این قاعده را تأیید می‌کنم"
              className={cn(
                "flex size-9 items-center justify-center rounded-control border transition-colors",
                manual?.ok === true
                  ? "border-success/50 bg-success/15 text-success"
                  : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              <Check className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => onJudge(false)}
              aria-pressed={manual?.ok === false}
              aria-label="این قاعده را رد می‌کنم"
              className={cn(
                "flex size-9 items-center justify-center rounded-control border transition-colors",
                manual?.ok === false
                  ? "border-destructive/50 bg-destructive/15 text-destructive"
                  : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              <X className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="min-h-9 rounded-control px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-expanded={open}
            >
              یادداشت
            </button>
          </div>
        )}
      </div>
      {controllable && open && (
        <Field label="یادداشت داوری" hint="دلیل قضاوت را بنویس؛ برای خودت و آرشیو می‌ماند.">
          <Input
            value={manual?.note ?? ""}
            onChange={(event) => onNote(event.target.value)}
            placeholder="مثلاً: جدول ۲ رابطه‌ی متغیرها را نشان می‌دهد."
          />
        </Field>
      )}
    </div>
  );
}
