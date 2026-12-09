import { Accordion } from "@/components/ui/accordion";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GATES } from "@/lib/gates";
import { useWorkspace } from "@/lib/workspace";
import { fa } from "@/lib/utils";
import { ArrowLeft, BookMarked, KeyRound, LockKeyhole, Scale, ShieldCheck, Terminal } from "@/components/icons";

type Route = "home" | "workspace" | "deck" | "draft" | "pdf" | "help";

const CONTRACT = `POST /api
Content-Type: application/json
Authorization: Bearer <ARTICLE_FINDER_API_KEY>   # اگر سرور کلید بخواهد

{ "action": "discover_sources", "keyword": "Survey + topic", "category": "concept", "limit": 4 }
{ "action": "verify_sources", "entries": [ … ], "cutoff": "B", "language": "fa" }
{ "action": "check_draft", "draft": "…", "manual": { "A11": { "ok": true, "note": "…" } } }`;

const STATUS = [
  {
    id: "eleven",
    title: "تأیید فقط با یازده شاهد",
    content:
      "دروازه وقتی سبز می‌شود که شاهد معتبرش ثبت شده باشد: نشانی HTTPS، محل دقیق، یادداشت و شناسه‌ی بازبین. حتی یک دروازه‌ی نامعلوم، کل حکم را «در انتظار» نگه می‌دارد.",
  },
  {
    id: "reject",
    title: "رد، وقتی قاعده نقض شود",
    content:
      "اگر شاهد معتبر بگوید شرط برقرار نیست — مثلاً رتبه‌ی اعلامی با رتبه‌ی محاسبه‌شده یکی نباشد یا مجله در فهرست سیاه باشد — دروازه قرمز می‌شود و حکم «ردشده» است.",
  },
  {
    id: "server",
    title: "وضعیت از کجا می‌آید",
    content:
      "این صفحه فقط شاهد جمع می‌کند. هر وضعیتی که می‌بینی از پاسخ سرور می‌آید و سرور خودش اسکریپت‌های همین مخزن را اجرا می‌کند. عوض‌کردن ظاهر صفحه، حکم را تغییر نمی‌دهد.",
  },
];

export function HelpView({ onNavigate }: { onNavigate: (route: Route) => void }) {
  const { health, apiKey, setKeyDialogOpen } = useWorkspace();
  const keyRequired = health?.auth_mode === "key_required";
  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <p className="text-xs font-medium text-brand">راهنمای کوتاه</p>
          <h1 className="mt-1 text-2xl sm:text-2xl">قاعده‌ها را قبل از شروع بخوان</h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
            این صفحه سه چیز را روشن می‌کند: شاهد معتبر چه شکلی است، حکم چطور ساخته می‌شود و از این ابزار
            چه انتظاری نباید داشت.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="brand" onClick={() => onNavigate("workspace")} className="min-h-11">
              شروع کارگاه
              <ArrowLeft className="size-4" />
            </Button>
            <Button variant="outline" onClick={() => onNavigate("deck")} className="min-h-11">
              <BookMarked className="size-4" />
              نقشه‌ی گام‌ها
            </Button>
          </div>
        </div>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle as="h2" className="flex items-center gap-2 text-sm">
              <Scale className="size-4 text-brand" />
              سه اصل
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            <p>۱. شاهد، جای ادعا را می‌گیرد.</p>
            <p>۲. نبود شاهد یعنی «در انتظار»، نه «بله».</p>
            <p>۳. خواندن متن کامل، بخشی از اعتبارسنجی است.</p>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl">شاهد معتبر چه شکلی است؟</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "نشانی قابل بازکردن",
              body: "فقط HTTPS. همان صفحه‌ای که واقعاً دیدی، نه صفحه‌ی اصلی ناشر.",
              icon: ShieldCheck,
            },
            {
              title: "محل دقیق",
              body: "شماره‌ی صفحه، جدول، بخش یا شناسه‌ی رکورد. «در سایت بود» شاهد نیست.",
              icon: BookMarked,
            },
            {
              title: "یادداشت بازبین",
              body: "حداقل هشت نویسه که بگوید چه دیدی و چرا این دروازه را رد یا تأیید می‌کند.",
              icon: LockKeyhole,
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardContent className="space-y-2 pt-5">
                <item.icon className="size-4 text-brand" />
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl">یازده دروازه</h2>
          <Badge variant="outline" className="rounded-full border border-border px-2.5">
            {fa(GATES.length)} پرسش
          </Badge>
        </div>
        <div className="overflow-hidden rounded-surface border border-border">
          <ul className="divide-y divide-border">
            {GATES.map((gate) => (
              <li key={gate.key} className="flex items-start gap-3 bg-card p-4">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-field border border-border text-xs font-bold tabular-nums" dir="ltr">
                  {gate.key}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{gate.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{gate.question}</p>
                  <p className="mt-1 text-xs text-muted-foreground/80">{gate.how}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl">حکم چطور ساخته می‌شود؟</h2>
        <Accordion items={STATUS} multiple defaultOpen={["تأیید فقط با یازده شاهد"]} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Terminal className="size-4 text-brand" />
              قرارداد API
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              سه اکشن، یک نقطه‌ی ورود. بدن فقط JSON و هم‌مبدأ؛ پاسخ همیشه JSON.
            </p>
            <pre dir="ltr" tabIndex={0} className="scroll-thin overflow-x-auto rounded-field border border-border bg-secondary/40 p-3 text-left text-xs">
              {CONTRACT}
            </pre>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <KeyRound className="size-4 text-brand" />
              کلید و حریم خصوصی
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-muted-foreground">
            <p>
              کلید فقط در <code dir="ltr">sessionStorage</code> همین نشست می‌ماند و در هدر{" "}
              <code dir="ltr">Authorization</code> فرستاده می‌شود. در نشانی صفحه، گزارش یا خروجی نوشته نمی‌شود.
            </p>
            <p>فایل PDF در مرورگر می‌ماند. متن پیش‌نویس و شواهد برای اعتبارسنجی به همین سرویس می‌رود.</p>
            <p>اگر سرور بدون کلید تنظیم شده باشد، درخواست‌ها بدون هدر می‌روند و همان‌طور کار می‌کنند.</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant={keyRequired && !apiKey ? "brand" : "outline"}
                onClick={() => setKeyDialogOpen(true)}
                aria-haspopup="dialog"
                className="min-h-11"
              >
                <KeyRound className="size-4" />
                {apiKey ? "تغییر کلید سرور" : "افزودن کلید سرور"}
              </Button>
              <span className="text-xs text-muted-foreground">
                {health === null
                  ? "کلید فقط برای نشست‌های کلیددار لازم است."
                  : keyRequired
                    ? "این سرور با کلید کار می‌کند و تا وقتی کلید وارد نشود درخواست‌ها رد می‌شوند."
                    : "این سرور بدون کلید کار می‌کند؛ وارد کردن کلید اختیاری است."}
              </span>
            </div>
          </CardContent>
        </Card>
      </section>

      <Alert variant="warning" title="این ابزار چه چیزی را اثبات نمی‌کند">
        مقاله‌یاب کیفیت علمی متن را داوری نمی‌کند و جای داور یا کتابدار را نمی‌گیرد. فقط نشان می‌دهد که شاهدهای
        ثبت‌شده با قاعده‌های روش سازگارند یا نه.
      </Alert>
    </div>
  );
}
