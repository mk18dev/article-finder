import * as React from "react";
import { Accordion } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { GATES } from "@/lib/gates";
import { DECK, DECK_PHASES } from "@/lib/deck";
import type { DeckStep } from "@/lib/deck";
import { Skeleton } from "@/components/ui/skeleton";
import { fa } from "@/lib/utils";
import { cssColorToRgbString } from "@/lib/css-color";
import { Ring } from "@/components/ui-bits";
import { Reveal } from "@/components/Reveal";
import { useCountUp } from "@/lib/use-count-up";
import {
  ArrowLeft,
  BookOpenText,
  CheckCircle2,
  CircleDashed,
  ClipboardCheck,
  FileSearch,
  Fingerprint,
  Gauge,
  Layers,
  ScrollText,
  ShieldQuestion,
  Sparkles,
  Waypoints,
} from "@/components/icons";

type Route = "home" | "workspace" | "deck" | "draft" | "pdf" | "help";

// Decoration is a global canvas layer (see App); the hero keeps only copy.

// The path card is a canvas figure; it loads after first paint and never
// blocks the copy above it.
const PeakChart = React.lazy(() => import("@/components/ui/peak-chart"));

const FLOW = [
  {
    title: "طرح جست‌وجو",
    description: "کلیدواژه‌ی مجاز را با موضوع پژوهش ترکیب می‌کنی؛ همین ترکیب، شاهد دروازه‌ی S3 می‌شود.",
    icon: FileSearch,
  },
  {
    title: "کشف نامزد",
    description: "Crossref کتاب‌شناختی می‌گردد و نشانی و زمان دقیق جست‌وجو را ثبت می‌کند. نتیجه هنوز «منبع» نیست.",
    icon: Waypoints,
  },
  {
    title: "یازده دروازه",
    description: "برای هر منبع، شاهد هر دروازه را ثبت می‌کنی؛ سرور همان شاهد را با فراداده و قاعده می‌سنجد.",
    icon: Fingerprint,
  },
  {
    title: "حکم و خروجی",
    description: "تأیید فقط وقتی است که هر یازده دروازه رد شود. جدول و رکورد شواهد را می‌گیری.",
    icon: ClipboardCheck,
  },
];

const FAQ = [
  {
    id: "why-pending",
    title: "چرا بیشتر منابع «در انتظار» می‌مانند؟",
    content:
      "چون شاهد ناقص است، نه چون ابزار خراب است. دروازه‌ای که شاهدش ثبت نشده یا نشانی و محل دقیق ندارد، در انتظار می‌ماند. این تصمیم عمدی است تا «سبز» به معنای «تأییدشده» باشد.",
  },
  {
    id: "tier",
    title: "رتبه را من اعلام می‌کنم یا ابزار؟",
    content:
      "هر دو. رتبه‌ی اعلامی تو با رتبه‌ای که از شواهد همان صفحه محاسبه می‌شود مقایسه می‌شود. اگر یکی نباشند، دروازه رد می‌شود؛ رتبه‌ی بدون شاهد، رتبه نیست.",
  },
  {
    id: "pdf",
    title: "PDF مقاله را از کجا می‌آورم؟",
    content:
      "از مسیر قانونی: صفحه‌ی ناشر، مخزن دانشگاه یا نسخه‌ی دسترسی آزاد. استودیوی PDF فقط فایلی را که خودت داری، در مرورگر نمایش می‌دهد و هیچ فایلی را جای دیگری نمی‌فرستد.",
  },
  {
    id: "privacy",
    title: "داده‌های من کجا می‌رود؟",
    content:
      "شواهد فقط به همین سرویس می‌رود تا اعتبارسنجی شود. فایل PDF در مرورگر می‌ماند. کلید دسترسی در حافظه‌ی نشست است و با بستن مرورگر پاک می‌شود.",
  },
];

const MIX_PERIODS = ["قدم‌ها", "دروازه‌ها"];

/**
 * The 53 deck steps and their gate references, drawn per phase. Both series
 * come from `lib/deck.ts` at render time; nothing here is illustrative data.
 */
function DeckMixCard({ steps }: { steps: DeckStep[] }) {
  const [period, setPeriod] = React.useState<string>(MIX_PERIODS[0]);
  const [accent, setAccent] = React.useState<string | undefined>(undefined);
  const [width, setWidth] = React.useState(380);
  const boxRef = React.useRef<HTMLDivElement | null>(null);

  const phases = React.useMemo(
    () => DECK_PHASES.filter((phase) => steps.some((step) => step.phase === phase)),
    [steps],
  );

  const series = React.useMemo(
    () =>
      phases.map((phase) => {
        const phaseSteps = steps.filter((step) => step.phase === phase);
        return period === MIX_PERIODS[1]
          ? phaseSteps.reduce((total, step) => total + step.gates.length, 0)
          : phaseSteps.length;
      }),
    [period, phases, steps],
  );

  const total = series.reduce((sum, value) => sum + value, 0);
  const gatesPeriod = period === MIX_PERIODS[1];

  React.useEffect(() => {
    setAccent(cssColorToRgbString(getComputedStyle(document.documentElement).getPropertyValue("--brand")) ?? undefined);
    const box = boxRef.current;
    if (!box) return undefined;
    const measure = () => {
      const next = Math.max(280, Math.min(420, Math.floor(box.clientWidth)));
      setWidth((current) => (Math.abs(current - next) > 2 ? next : current));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="chart-frame flex justify-center">
      <React.Suspense
        fallback={<Skeleton style={{ width, height: (width * 696) / 540 }} className="rounded-surface" shimmer />}
      >
        <PeakChart
          width={width}
          accent={accent}
          data={series}
          labels={phases}
          value={total}
          valueSuffix={gatesPeriod ? "ارجاع" : "قدم"}
          title={gatesPeriod ? "ارجاع دروازه در هر فاز" : "قدم‌ها در هر فاز"}
          caption={`${fa(steps.length)} قدم روی ${fa(phases.length)} فاز نقشه`}
          updatedText="از داده‌ی مخزن"
          trend="none"
          periods={MIX_PERIODS}
          period={period}
          onPeriodChange={setPeriod}
          font='"Vazirmatn Variable", "Vazirmatn", sans-serif'
        />
      </React.Suspense>
    </div>
  );
}

export function HomeView({ onNavigate }: { onNavigate: (route: Route) => void }) {  const steps = DECK.filter((item) => item.step !== null);
  const chapterOne = steps.filter((item) => item.chapter === 1).length;
  const chapterTwo = steps.filter((item) => item.chapter === 2).length;

  return (
    <div className="space-y-10 sm:space-y-12">
      <section className="relative isolate">
        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="reveal inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand/10 px-3 py-1 text-xs text-brand">
              <Sparkles className="size-3.5" />
              نسخه‌ی {fa("1.1")} — داشبورد اعتبارسنجی منابع
            </p>
            <h1 className="reveal reveal-2 mt-4 text-2xl sm:text-5xl">
              منبع را پیش از خواندن،
              <br />
              <span className="text-gradient-warm">با شاهد بسنج.</span>
            </h1>
            <p className="reveal reveal-3 mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
              مقاله‌یاب همین روند را اجرا می‌کند: جست‌وجوی واقعی، یازده دروازه‌ی شاهددار و حکمی که
              فقط سرور می‌دهد. هیچ تیک نمایشی و هیچ «تأیید ساختگی» در کار نیست.
            </p>
            <div className="reveal reveal-4 mt-7 flex flex-wrap items-center gap-3">
              <Button variant="brand" size="lg" onClick={() => onNavigate("workspace")} className="min-h-11">
                شروع کارگاه
                <ArrowLeft className="size-4" />
              </Button>
              <Button variant="outline" size="lg" onClick={() => onNavigate("deck")} className="min-h-11">
                <Layers className="size-4" />
                نقشه‌ی {fa(steps.length)} قدمی
              </Button>
            </div>
            <dl className="reveal reveal-5 mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-6">
              {[
                { label: "دروازه‌ی شاهددار", value: GATES.length },
                { label: "قدم روش", value: steps.length },
                { label: "صفحه‌ی مرجع", value: DECK.length },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-foreground/80">{item.label}</dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums">
                    <StatValue value={item.value} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative lg:col-span-5">
            <Card className="reveal reveal-3 grain overflow-hidden">
              <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
                <div>
                  <p className="text-xs text-brand">گزارش زنده</p>
                  <CardTitle className="mt-1 text-sm">وضعیت دروازه‌ها</CardTitle>
                </div>
                <Badge variant="warning" className="rounded-full border border-warning/30 bg-warning/10 px-2.5">
                  در انتظار شاهد
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4 rounded-field border border-border bg-secondary/40 p-4">
                  <Ring value={0} max={GATES.length} size={78} stroke={7} tone="brand">
                    <span className="text-xl font-bold tabular-nums">
                      {fa(0)}
                      <span className="text-xs font-normal text-muted-foreground">/{fa(GATES.length)}</span>
                    </span>
                  </Ring>
                  <div className="min-w-0 text-xs text-muted-foreground">
                    <p className="text-sm font-medium text-foreground">هیچ دروازه‌ای هنوز سبز نیست</p>
                    <p>شاهد ثبت کن، بعد اعتبارسنجی را اجرا کن. وضعیت را سرور تعیین می‌کند.</p>
                  </div>
                </div>
                <ul className="space-y-2">
                  {GATES.slice(0, 4).map((gate) => (
                    <li key={gate.key} className="flex items-center gap-2.5 rounded-field border border-border/70 px-3 py-2">
                      <CircleDashed className="size-4 shrink-0 text-warning" />
                      <span className="w-6 shrink-0 text-xs tabular-nums text-muted-foreground" dir="ltr">
                        {gate.key}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs">{gate.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">شاهد لازم</span>
                    </li>
                  ))}
                </ul>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-3.5 text-success" />
                  هر یازده دروازه = پروندهٔ شواهد کامل
                </p>
                <p className="text-xs text-muted-foreground">
                  سبز یعنی شاهدِ لازم ثبت شده است؛ نه اینکه سامانه آن را مستقل راستی‌آزمایی کرده باشد.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="mix-title"
        className="grid items-center gap-6 rounded-surface border border-border/70 bg-card/40 p-5 sm:p-6 lg:grid-cols-12"
      >
        <div className="space-y-4 lg:col-span-7">
          <p className="text-xs font-medium text-brand">نمای مسیر</p>
          <h2 id="mix-title" className="text-2xl">
            مسیر را روی نمودار ببین، نه در حافظه.
          </h2>
          <p className="text-sm text-muted-foreground">
            هر نقطه‌ی این نمودار از فهرست قدم‌های مخزن خوانده می‌شود: تعداد قدم‌های هر فاز، یا تعداد
            ارجاع هر فاز به دروازه‌های شاهد. با کلید «بازه» می‌توانی بین این دو نگاه جابه‌جا شوی؛ هیچ
            عددی دستی وارد نشده است.
          </p>
          <p className="text-xs text-muted-foreground">
            منبع داده: <code dir="ltr" className="rounded bg-secondary px-1">lib/deck.ts</code>
          </p>
          <Button variant="outline" onClick={() => onNavigate("deck")} className="min-h-11">
            دیدن نقشه‌ی گام‌ها
            <ArrowLeft className="size-4" />
          </Button>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <DeckMixCard steps={steps} />
        </div>
      </section>

      <section aria-labelledby="flow-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-brand">گردش کار</p>
            <h2 id="flow-title" className="mt-1 text-2xl">
              چهار گام، بدون میان‌بر
            </h2>
          </div>
          <Button variant="ghost" onClick={() => onNavigate("help")} className="min-h-11">
            قواعد کامل
            <ArrowLeft className="size-4" />
          </Button>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((item, index) => (
            <li key={item.title} className="reveal" style={{ animationDelay: `${index * 70}ms` }}>
              <Card className="card-lift h-full">
                <CardContent className="space-y-3 pt-5">
                  <div className="flex items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-field bg-accent">
                      <item.icon className="size-4 text-brand" />
                    </span>
                    <span className="text-xs tabular-nums text-muted-foreground">{fa(index + 1)} از {fa(FLOW.length)}</span>
                  </div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="gates-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-brand">دروازه‌ها</p>
            <h2 id="gates-title" className="mt-1 text-2xl">
              یازده پرسش، یازده شاهد
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              هر دروازه یک پرسش دقیق است. اگر شاهدش نباشد، پاسخ «در انتظار» است؛ نه «بله».
            </p>
          </div>
          <Badge variant="outline" className="rounded-full border border-border px-3 py-1">
            {fa(GATES.length)} دروازه
          </Badge>
        </div>
        <Reveal>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GATES.map((gate) => (
              <Card key={gate.key} className="card-lift group transition-colors hover:border-brand/35">
                <CardContent className="flex items-start gap-3 pt-5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-field border border-border bg-secondary/60 text-xs font-bold tabular-nums" dir="ltr">
                    {gate.key}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{gate.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{gate.question}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      گام‌های {fa(gate.deckSteps[0])} تا {fa(gate.deckSteps[gate.deckSteps.length - 1])}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </Reveal>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <p className="text-xs text-brand">مرجع روش</p>
              <CardTitle className="mt-1">دو فصل، یک قاعده</CardTitle>
              <CardDescription>
                یک مسیر روشن از طرح پرسش تا خروجی؛ هر گام به یک یا چند دروازه وصل است.
              </CardDescription>
            </div>
            <ScrollText className="size-5 shrink-0 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span>فصل اول — روش جست‌وجو</span>
                <span className="tabular-nums text-muted-foreground">{fa(chapterOne)} قدم</span>
              </div>
              <div aria-hidden="true">
                <Progress value={chapterOne} max={steps.length} size="sm" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span>فصل دوم — نگارش مقاله</span>
                <span className="tabular-nums text-muted-foreground">{fa(chapterTwo)} قدم</span>
              </div>
              <div aria-hidden="true">
                <Progress value={chapterTwo} max={steps.length} size="sm" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => onNavigate("deck")} className="min-h-11">
                <Layers className="size-4" />
                دیدن نقشه
              </Button>
              <Button variant="ghost" onClick={() => onNavigate("draft")} className="min-h-11">
                <ShieldQuestion className="size-4" />
                سنجش پیش‌نویس با همین قاعده‌ها
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <p className="text-xs text-brand">فایل نهایی</p>
            <CardTitle>PDF را همان‌جا بخوان</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-field border border-border bg-secondary/40 p-3">
              <BookOpenText className="size-5 text-brand" />
              <p className="text-xs text-muted-foreground">
                فایل را از دستگاه خودت باز کن؛ پیش‌نمایش در مرورگر می‌ماند و جایی آپلود نمی‌شود.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-field border border-border bg-secondary/40 p-3">
              <Gauge className="size-5 text-brand" />
              <p className="text-xs text-muted-foreground">
                برای مقاله‌ی DOI‌دار، وضعیت دسترسی آزاد و پیوندهای رسمی را هم نشان می‌دهد.
              </p>
            </div>
            <Button variant="outline" onClick={() => onNavigate("pdf")} className="min-h-11 w-full">
              رفتن به استودیوی PDF
              <ArrowLeft className="size-4" />
            </Button>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="faq-title" className="space-y-4">
        <div>
          <p className="text-xs font-medium text-brand">پرسش‌های رایج</p>
          <h2 id="faq-title" className="mt-1 text-2xl">
            چیزهایی که باید بدانی
          </h2>
        </div>
        <Accordion items={FAQ} multiple defaultOpen={["why-pending"]} />
      </section>

      <section className="cta-aura relative overflow-hidden rounded-surface border border-brand/25 bg-brand/5 p-6 sm:p-8">
        <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="text-xl sm:text-2xl">آماده‌ای اولین منبع را بسنجی؟</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              یک موضوع دقیق بنویس، حداکثر چهار نامزد انتخاب کن و شاهدها را قدم‌به‌قدم ثبت کن.
            </p>
          </div>
          <Button variant="brand" size="lg" onClick={() => onNavigate("workspace")} className="min-h-11 shrink-0">
            شروع کارگاه
            <ArrowLeft className="size-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}

function StatValue({ value }: { value: number }) {
  const current = useCountUp(value);
  return <>{fa(current)}</>;
}

