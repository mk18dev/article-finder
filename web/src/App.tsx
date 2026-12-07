import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { HomeView } from "@/views/HomeView";
import { Workspace } from "@/components/Workspace";
import { DeckMap } from "@/views/DeckMap";
import { DraftReview } from "@/views/DraftReview";
import { HelpView } from "@/views/HelpView";
import { BootScreen } from "@/components/ui/boot-screen";
import { Emblem } from "@/components/ui/brand";
import { BottomDock } from "@/components/ui/bottom-dock";
import { SegmentedNav } from "@/components/ui/segmented-nav";
import { PdfStudio } from "@/views/PdfStudio";
import { useWorkspace } from "@/lib/workspace";
import { cn, fa } from "@/lib/utils";
import {
  BookOpenText,
  CircleHelp,
  FileSearch,
  FlaskConical,
  House,
  KeyRound,
  Map,
  ShieldCheck,
  Sparkles,
} from "@/components/icons";

type Route = "home" | "workspace" | "deck" | "draft" | "pdf" | "help";

// The PDF engine is heavy; it downloads only when a file is picked (see lib/pdf).
const DataRain = React.lazy(() => import("@/components/ui/data-rain"));

const ROUTES: {
  id: Route;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "home", label: "خانه", shortLabel: "خانه", icon: House },
  { id: "workspace", label: "کارگاه منابع", shortLabel: "کارگاه", icon: FlaskConical },
  { id: "deck", label: "نقشه‌ی گام‌ها", shortLabel: "نقشه", icon: Map },
  { id: "draft", label: "بررسی پیش‌نویس", shortLabel: "بررسی", icon: FileSearch },
  { id: "pdf", label: "استودیوی PDF", shortLabel: "PDF", icon: BookOpenText },
  { id: "help", label: "راهنما", shortLabel: "راهنما", icon: CircleHelp },
];

// Read once at module load so rendering stays pure.
const APP_YEAR = new Date().getFullYear();

function readRoute(): Route {
  const raw = window.location.hash.replace(/^#\/?/, "");
  return (ROUTES.find((route) => route.id === raw)?.id ?? "home") as Route;
}

export default function App() {
  const [route, setRoute] = React.useState<Route>(readRoute);

  React.useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = React.useCallback((next: Route) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
  }, []);

  return (
    <div className="min-h-svh pb-24 lg:pb-0">
      <BootScreen />
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          const main = document.getElementById("main");
          main?.focus();
          main?.scrollIntoView({ block: "start" });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-field focus:border focus:border-brand focus:bg-background focus:px-4 focus:text-sm focus:font-medium focus:text-foreground focus:outline-none focus:ring-2 focus:ring-ring/70 focus:ring-offset-2 focus:ring-offset-background"
      >
        پرش به محتوای اصلی
      </a>
      <React.Suspense fallback={null}>
        <DataRain />
      </React.Suspense>
      <SiteHeader route={route} onNavigate={go} />
      <BottomDock
        className="lg:hidden"
        ariaLabel="بخش‌ها"
        items={ROUTES}
        activeIndex={Math.max(0, ROUTES.findIndex((item) => item.id === route))}
        onSelect={(index) => {
          const next = ROUTES[index];
          if (next) go(next.id);
        }}
      />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 outline-none sm:px-6">
        <div key={route} className="page-enter">
          {route === "home" && <HomeView onNavigate={go} />}
          {route === "workspace" && <Workspace />}
          {route === "deck" && <DeckMap />}
          {route === "draft" && <DraftReview />}
          {route === "pdf" && <PdfStudio />}
          {route === "help" && <HelpView onNavigate={go} />}
        </div>
      </main>
      <SiteFooter onNavigate={go} />
      <ApiKeyDialog />
    </div>
  );
}

function SiteHeader({ route, onNavigate }: { route: Route; onNavigate: (next: Route) => void }) {
  const { health, healthError, setKeyDialogOpen, apiKey } = useWorkspace();
  const needsKey = health?.auth_mode === "key_required" && !apiKey;
  const status = healthError
    ? { dot: "bg-destructive", text: "سرویس در دسترس نیست" }
    : health?.auth_mode === "misconfigured"
      ? { dot: "bg-destructive", text: "کلید سرور تنظیم نشده" }
      : needsKey
        ? { dot: "bg-warning", text: "کلید لازم است" }
        : health
          ? { dot: "bg-success status-dot", text: "سرویس آماده است" }
          : { dot: "bg-muted-foreground", text: "در حال بررسی…" };
  const activeIndex = Math.max(0, ROUTES.findIndex((item) => item.id === route));
  const goHome = (event: React.MouseEvent) => {
    event.preventDefault();
    onNavigate("home");
  };
  const openKey = () => setKeyDialogOpen(true);

  return (
    <>
      {/* Command deck: the logo, the six sections and the key, in one bar. */}
      <header className="sticky top-0 z-40 hidden lg:block">
        <div className="mx-auto w-full max-w-6xl bg-gradient-to-b from-background via-background/80 to-transparent px-6 pb-3 pt-3">
          <div className="flex h-16 items-center gap-3 rounded-full border border-border/80 bg-background/80 pe-2 ps-2 shadow-overlay backdrop-blur-xl">
            <a
              href="#/home"
              onClick={goHome}
              className="flex shrink-0 items-center gap-2.5 rounded-full p-1"
              aria-label="Article Finder، خانه"
            >
              <Emblem className="size-10 rounded-full ring-1 ring-border/70" />
              <span className="min-w-0">
                <span className="wordmark block whitespace-nowrap text-lg leading-6" dir="ltr" lang="en">
                  Article <span className="text-brand">Finder</span>
                </span>
                <span className="block text-xs text-muted-foreground">کارگاه پژوهش شاهد‌محور</span>
              </span>
            </a>

            <SegmentedNav
              items={ROUTES}
              activeIndex={activeIndex}
              onSelect={(index) => {
                const next = ROUTES[index];
                if (next) onNavigate(next.id);
              }}
              ariaLabel="بخش‌ها"
              layout="inline"
              className="mx-auto rounded-full border border-border/60 bg-secondary/40 p-1"
            />

            <span
              data-testid="engine-status-desktop"
              className="hidden items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground xl:inline-flex"
            >
              <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
              {status.text}
            </span>

            <span className="h-6 w-px bg-border" aria-hidden="true" />

            <button
              type="button"
              onClick={openKey}
              aria-haspopup="dialog"
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-xs transition-colors",
                needsKey
                  ? "bg-warning/10 text-warning ring-1 ring-warning/30"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <KeyRound className="size-4" />
              <span>{apiKey ? "کلید ذخیره شد" : "کلید دسترسی"}</span>
              {needsKey && <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slim bar: phones and tablets keep the dock, so this stays quiet. */}
      <header className="sticky top-0 z-40 lg:hidden">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 border-b border-border bg-background/75 px-4 backdrop-blur-xl sm:px-6">
          <a
            href="#/home"
            onClick={goHome}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-control py-1"
            aria-label="Article Finder، خانه"
          >
            <Emblem className="size-9 shrink-0 rounded-full ring-1 ring-border/70" />
            <span className="wordmark block truncate text-lg leading-6" dir="ltr" lang="en">
              Article <span className="text-brand">Finder</span>
            </span>
          </a>
          <span
            data-testid="engine-status"
            role="status"
            aria-label={status.text}
            className="inline-flex items-center gap-1.5 rounded-full text-xs text-muted-foreground sm:border sm:border-border sm:px-2 sm:py-1"
          >
            <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
            <span className="hidden sm:inline" data-testid="engine-status-text" aria-hidden="true">
              {status.text}
            </span>
          </span>
          <Button
            variant={needsKey ? "brand" : "outline"}
            size="icon"
            onClick={openKey}
            aria-haspopup="dialog"
            aria-label={apiKey ? "کلید دسترسی، ذخیره شده" : "کلید دسترسی"}
            className="size-11"
          >
            <KeyRound className="size-4" />
          </Button>
        </div>
      </header>
    </>
  );
}

function SiteFooter({ onNavigate }: { onNavigate: (route: Route) => void }) {
  const { health } = useWorkspace();
  return (
    <footer className="border-t border-border">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4 text-brand" />
              <span className="wordmark" dir="ltr" lang="en">Article Finder</span>
              <span className="font-normal text-muted-foreground">— ابزار صداقت پژوهشی</span>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              این ابزار به‌جای «تأیید کردن»، شاهد می‌خواهد. هر وضعیتی که می‌بینی از فراداده و قاعده‌های همین
              مخزن می‌آید؛ نه از ادعای این صفحه.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="پیوندهای پانوشت">
            {ROUTES.slice(1).map((item) => (
              <a
                key={item.id}
                href={`#/${item.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate(item.id);
                }}
                className="inline-flex min-h-11 items-center px-2 hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-success" />
            نسخه‌ی {fa(health?.version ?? "1.1.0")} · خروجی‌ها همیشه از سرور خوانده می‌شوند
          </span>
          <span dir="ltr" className="tabular-nums">
            article-finder · Crossref · OpenAlex · {fa(APP_YEAR)}
          </span>
        </div>
      </div>
    </footer>
  );
}

function ApiKeyDialog() {
  const { keyDialogOpen } = useWorkspace();
  // Mount the form only while open so its draft value starts from the saved key.
  if (!keyDialogOpen) return null;
  return <OpenApiKeyDialog />;
}

function OpenApiKeyDialog() {
  const { apiKey, setApiKey, setKeyDialogOpen, health } = useWorkspace();
  const { toast } = useToast();
  const [value, setValue] = React.useState(apiKey);

  const required = health?.auth_mode === "key_required";

  return (
    <Dialog
      open
      onOpenChange={setKeyDialogOpen}
      title="کلید دسترسی به API"
      description={
        required
          ? "این نسخه با کلید محافظت می‌شود. کلید فقط در همین نشست مرورگر نگه داشته می‌شود و جایی ذخیره نمی‌شود."
          : "اگر سرور شما کلید می‌خواهد، همین‌جا واردش کن. کلید در حافظه‌ی نشست می‌ماند و با بستن مرورگر پاک می‌شود."
      }
      footer={
        <>
          <Button
            data-testid="api-key-save"
            variant="brand"
            onClick={() => {
              setApiKey(value.trim());
              setKeyDialogOpen(false);
              toast({
                title: value.trim() ? "کلید ذخیره شد." : "کلید حذف شد.",
                description: value.trim() ? "درخواست‌های بعدی با همین کلید فرستاده می‌شوند." : "درخواست‌ها بدون کلید فرستاده می‌شوند.",
                variant: "success",
              });
            }}
            className="min-h-11"
          >
            ذخیره در این نشست
          </Button>
          <Button variant="ghost" onClick={() => setKeyDialogOpen(false)} className="min-h-11">
            بستن
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="کلید دسترسی" hint="همان مقدار ARTICLE_FINDER_API_KEY روی سرور.">
          <Input
            dir="ltr"
            type="password"
            autoComplete="off"
            data-autofocus
            data-testid="api-key"
            placeholder="article-finder-…"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        {health?.capabilities && health.capabilities.length > 0 && (
          <div className="rounded-field border border-border bg-secondary/40 p-3">
            <p className="mb-2 text-xs text-muted-foreground">قابلیت‌های فعال این سرور</p>
            <div className="flex flex-wrap gap-1.5">
              {health.capabilities.map((item) => (
                <Badge key={item} variant="outline" dir="ltr" className="rounded-full border border-border px-2">
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          کلید هیچ‌وقت در نشانی صفحه، گزارش یا فایل خروجی نوشته نمی‌شود؛ فقط در هدر{" "}
          <code dir="ltr" className="rounded bg-secondary px-1">
            Authorization
          </code>{" "}
          فرستاده می‌شود.
        </p>
      </div>
    </Dialog>
  );
}

