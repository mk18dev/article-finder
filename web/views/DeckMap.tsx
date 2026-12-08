import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { DECK, DECK_PHASES, type DeckStep } from "@/lib/deck";
import { GATE_BY_KEY } from "@/lib/gates";
import { cn, fa } from "@/lib/utils";
import {
  ArrowLeft,
  BookOpen,
  Check,
  CircleDashed,
  Filter,
  Search,
  ShieldCheck,
} from "@/components/icons";

const STORAGE = "article-finder-deck-reviewed";

function readReviewed(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function DeckMap() {
  const [reviewed, setReviewed] = React.useState<string[]>(readReviewed);
  const [phase, setPhase] = React.useState<string>("همه");
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<DeckStep | null>(null);

  const steps = React.useMemo(() => DECK.filter((item) => item.step !== null), []);
  const total = steps.length;
  const done = steps.filter((item) => reviewed.includes(String(item.page))).length;

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(reviewed));
    } catch {
      /* ذخیره‌ی محلی در حالت ناشناس ممکن نیست */
    }
  }, [reviewed]);

  const toggle = (page: number) => {
    const key = String(page);
    setReviewed((list) => (list.includes(key) ? list.filter((item) => item !== key) : [...list, key]));
  };

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return DECK.filter((item) => {
      if (phase !== "همه" && item.phase !== phase) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle) ||
        String(item.page).includes(needle) ||
        String(item.step ?? "").includes(needle)
      );
    });
  }, [phase, query]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, DeckStep[]>();
    for (const item of filtered) {
      const list = map.get(item.phase) ?? [];
      list.push(item);
      map.set(item.phase, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-brand">مرجع</p>
          <h1 className="mt-1 text-2xl sm:text-2xl">نقشه‌ی ۵۳ قدم</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            هر قدم صفحه‌ی خودش را دارد و می‌گوید کدام دروازه‌ها را پوشش می‌دهد. علامت‌گذاری «مرور کردم» فقط
            برای خودت است و جایی فرستاده نمی‌شود.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Ring2 value={done} max={total} />
          <div className="text-xs text-muted-foreground">
            <p className="tabular-nums text-foreground">
              {fa(done)} از {fa(total)} قدم
            </p>
            <p>{fa(Math.round((done / total) * 100))}٪ مرور شده</p>
          </div>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="جست‌وجو در قدم‌ها">
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="عنوان، شماره‌ی صفحه یا دروازه"
                  className="ps-9"
                />
              </div>
            </Field>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
                <Filter className="size-4" />
                مرحله
              </p>
              <div className="flex flex-wrap gap-1.5">
                {["همه", ...DECK_PHASES].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPhase(item)}
                    aria-pressed={phase === item}
                    className={cn(
                      "min-h-11 rounded-full border px-3 text-xs transition-colors",
                      phase === item
                        ? "border-brand/40 bg-brand/10 text-brand"
                        : "border-border text-muted-foreground hover:bg-accent",
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Progress value={done} max={total} label="پیشرفت مرور" showValue size="sm" />
        </CardContent>
      </Card>

      {grouped.length === 0 && (
        <EmptyState
          icon={Search}
          title="قدمی با این عبارت پیدا نشد"
          description="عبارت کوتاه‌تری بنویس یا فیلتر مرحله را بردار."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setPhase("همه");
              }}
              className="min-h-11"
            >
              پاک کردن فیلترها
            </Button>
          }
        />
      )}

      {grouped.map(([name, items]) => (
        <section key={name} className="space-y-3" aria-labelledby={`phase-${name}`}>
          <div className="flex items-center gap-2">
            <h2 id={`phase-${name}`} className="text-sm font-semibold">
              {name}
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">({fa(items.length)})</span>
            <span className="h-px flex-1 bg-border" aria-hidden="true" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => {
              const isDone = item.page !== undefined && reviewed.includes(String(item.page));
              return (
                <Card
                  key={item.page}
                  className={cn("reveal card-lift transition-colors", isDone ? "border-success/30" : "hover:border-brand/35")}
                  style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                >
                  <CardContent className="flex items-start gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => toggle(item.page)}
                      aria-pressed={isDone}
                      className={cn(
                        "mt-0.5 flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors",
                        isDone
                          ? "border-success bg-success/15 text-success"
                          : "border-input text-muted-foreground hover:bg-accent hover:text-foreground",
                      )}
                    >
                      {isDone ? (
                        <Check className="size-4" strokeWidth={2} />
                      ) : (
                        <CircleDashed className="size-4" strokeWidth={1.5} />
                      )}
                      <span>{isDone ? "مرور شد" : "مرور کردم"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {item.step ? `قدم ${fa(item.step)}` : `صفحه ${fa(item.page)}`}
                        </span>
                        {item.step && (
                          <span className="text-xs text-muted-foreground">• ص {fa(item.page)}</span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm font-medium">{item.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{item.description}</span>
                      {item.gates.length > 0 && (
                        <span className="mt-2 flex flex-wrap gap-1">
                          {item.gates.map((gate) => (
                            <Badge
                              key={gate}
                              variant="outline"
                              dir="ltr"
                              className="rounded border border-border px-1.5 tabular-nums"
                            >
                              {gate}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ))}

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected ? `${selected.step ? `قدم ${fa(selected.step)}` : "صفحه‌ی"} — ${selected.title}` : ""}
        description={selected ? `صفحه‌ی ${fa(selected.page)} · ${selected.phase}` : undefined}
        footer={
          selected ? (
            <>
              <Button
                variant="brand"
                onClick={() => {
                  toggle(selected.page);
                  setSelected(null);
                }}
                className="min-h-11"
              >
                <Check className="size-4" />
                {reviewed.includes(String(selected.page)) ? "برداشتن علامت" : "مرور کردم"}
              </Button>
              <Button variant="ghost" onClick={() => setSelected(null)} className="min-h-11">
                بستن
              </Button>
            </>
          ) : null
        }
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">{selected.description}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <BookOpen className="size-4" />
              فصل {fa(selected.chapter === 0 ? "پیش‌درآمد" : selected.chapter)}
            </div>
            {selected.gates.length > 0 ? (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-medium">
                  <ShieldCheck className="size-4 text-brand" />
                  دروازه‌های مرتبط
                </p>
                <ul className="space-y-2">
                  {selected.gates.map((key) => {
                    const gate = GATE_BY_KEY[key];
                    return (
                      <li key={key} className="rounded-field border border-border bg-secondary/40 p-3">
                        <p className="text-sm font-medium">
                          <span dir="ltr" className="tabular-nums text-brand">
                            {key}
                          </span>{" "}
                          — {gate.title}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">{gate.question}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <p className="rounded-field border border-dashed border-input p-3 text-xs text-muted-foreground">
                این قدم پیش‌نیاز یا نگارشی است و مستقیم به دروازه‌ای وصل نیست.
              </p>
            )}
            <a
              href="#/workspace"
              className="inline-flex min-h-11 items-center gap-1.5 text-xs text-brand hover:underline"
            >
              رفتن به کارگاه
              <ArrowLeft className="size-4" />
            </a>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function Ring2({ value, max }: { value: number; max: number }) {
  const ratio = max ? Math.min(1, value / max) : 0;
  const size = 56;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [animated, setAnimated] = React.useState(0);
  const shown = reduced ? ratio : animated;

  React.useEffect(() => {
    if (reduced) return;
    const frame = requestAnimationFrame(() => setAnimated(ratio));
    return () => cancelAnimationFrame(frame);
  }, [ratio, reduced]);

  return (
    <div className="relative inline-flex items-center justify-center" role="img" aria-label={`${fa(value)} از ${fa(max)}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-border" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="currentColor"
          className="text-success transition-[stroke-dashoffset] duration-300 ease-out"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown)}
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums">{fa(Math.round(ratio * 100))}٪</span>
    </div>
  );
}
