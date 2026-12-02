/* oxlint-disable react/only-export-components -- the field component and its small pure helpers ship together by design. */
import { Field, Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { EvidenceRecord } from "@/lib/types";
import { Check, X } from "@/components/icons";

export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function emptyEvidence(reviewer: string): EvidenceRecord {
  return {
    reviewed: true,
    reviewer_id: reviewer,
    reviewed_at: nowIso(),
    url: "",
    locator: "",
    note: "",
  };
}

export function EmptyEvidence({ text }: { text: string }) {
  return <p className="rounded-field border border-dashed border-input p-3 text-xs text-muted-foreground">{text}</p>;
}

export function isEvidenceReady(record: EvidenceRecord | null | undefined): boolean {
  if (!record) return false;
  return Boolean(
    record.reviewer_id &&
      record.reviewed_at &&
      String(record.url ?? "").startsWith("https://") &&
      String(record.locator ?? "").trim() &&
      String(record.note ?? "").trim().length >= 8,
  );
}

export function EvidenceFields({
  value,
  onChange,
  reviewer,
  verdict,
  onVerdict,
  urlHint,
  noteHint,
}: {
  value: EvidenceRecord;
  onChange: (next: EvidenceRecord) => void;
  reviewer: string;
  verdict?: boolean | null;
  onVerdict?: (next: boolean | null) => void;
  urlHint?: string;
  noteHint?: string;
}) {
  const set = (patch: Partial<EvidenceRecord>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      {onVerdict && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">قضاوت:</span>
          {[
            { ok: true, label: "تأیید می‌کنم", icon: Check, tone: "success" },
            { ok: false, label: "رد می‌کنم", icon: X, tone: "destructive" },
          ].map((option) => {
            const active = verdict === option.ok;
            return (
              <button
                key={option.label}
                type="button"
                onClick={() => onVerdict(active ? null : option.ok)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-control border px-3 text-xs transition-colors",
                  active && option.tone === "success" && "border-success/40 bg-success/10 text-success",
                  active && option.tone === "destructive" && "border-destructive/40 bg-destructive/10 text-destructive",
                  !active && "border-border text-muted-foreground hover:bg-accent",
                )}
                aria-pressed={active}
              >
                <option.icon className="size-3.5" />
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نشانی صفحه‌ی بررسی‌شده" hint={urlHint ?? "فقط HTTPS؛ همان صفحه‌ای که واقعاً دیدی."}>
          <Input
            dir="ltr"
            inputMode="url"
            placeholder="https://..."
            value={String(value.url ?? "")}
            onChange={(event) => set({ url: event.target.value })}
            aria-label="نشانی صفحه‌ی بررسی‌شده"
          />
        </Field>
        <Field label="محل دقیق" hint="شماره‌ی صفحه، بخش یا شناسه‌ی رکورد">
          <Input
            placeholder="مثلاً: جدول ۲، صفحه ۴"
            value={String(value.locator ?? "")}
            onChange={(event) => set({ locator: event.target.value })}
            aria-label="محل دقیق شاهد"
          />
        </Field>
      </div>

      <Field label="یادداشت بازبین" hint={noteHint ?? "حداقل هشت نویسه؛ دقیقاً چه چیزی را دیدی؟"}>
        <Textarea
          rows={2}
          placeholder="مثلاً: صفحه‌ی مجله در Scopus، جلد ۱۲ شماره ۳ و بازه‌ی پوشش ۱۳۹۸ تا امروز را دیدم."
          value={String(value.note ?? "")}
          onChange={(event) => set({ note: event.target.value })}
          aria-label="یادداشت بازبین"
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          بازبین: <b className="font-medium text-foreground">{String(value.reviewer_id || reviewer || "ثبت نشده")}</b>
        </span>
        <span dir="ltr" className="tabular-nums">
          {String(value.reviewed_at || "")}
        </span>
      </div>
    </div>
  );
}
