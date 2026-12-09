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
import { ErrorBoundary } from "@/components/error-boundary";
import { BottomDock } from "@/components/ui/bottom-dock";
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
    <div className="min-h-svh pb-28">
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
      <SiteHeader onNavigate={go} current={route} />
      <BottomDock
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
          <ErrorBoundary resetKey={route}>
            {route === "home" && <HomeView onNavigate={go} />}
            {route === "workspace" && <Workspace />}
            {route === "deck" && <DeckMap />}
            {route === "draft" && <DraftReview />}
            {route === "pdf" && <PdfStudio />}
            {route === "help" && <HelpView onNavigate={go} />}
          </ErrorBoundary>
        </div>
      </main>
      <SiteFooter onNavigate={go} />
      <ApiKeyDialog />
    </div>
  );
}

function SiteHeader({ current, onNavigate }: { current: Route; onNavigate: (next: Route) => void }) {
  const { health, healthError, setKeyDialogOpen, apiKey } = useWorkspace();
  const keyRequired = health?.auth_mode === "key_required";
  const needsKey = keyRequired && !apiKey;
  const status = healthError
    ? { dot: "bg-destructive", text: "سرور جواب نمی‌دهد" }
    : health?.auth_mode === "misconfigured"
      ? { dot: "bg-destructive", text: "تنظیم سرور ناقص است" }
      : needsKey
        ? { dot: "bg-warning", text: "کلید لازم است" }
        : health
          ? { dot: "bg-success status-dot", text: "سرور پاسخ می‌دهد" }
          : { dot: "bg-muted-foreground", text: "بررسی وضعیت…" };

  const goHome = (event: React.MouseEvent) => {
    event.preventDefault();
    onNavigate("home");
  };

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 rounded-full border border-border/80 bg-background/90 px-2 shadow-overlay backdrop-blur-xl sm:h-16 sm:gap-3 sm:px-3">
        <a
          href="#/home"
          onClick={goHome}
          className="flex min-w-0 items-center gap-2 rounded-full p-1 sm:gap-2.5"
          aria-label="Article Finder، خانه"
          aria-current={current === "home" ? "page" : undefined}
        >
          <Emblem className="size-9 shrink-0 rounded-full ring-1 ring-border/70 sm:size-10" />
          <span className="min-w-0">
            <span className="wordmark block truncate text-base leading-6 sm:text-lg" dir="ltr" lang="en">
              Article <span className="text-brand">Finder</span>
            </span>
            <span className="hidden text-xs text-muted-foreground sm:block">کارگاه پژوهش شاهد‌محور</span>
          </span>
        </a>

        <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
          <span
            data-testid="engine-status"
            role="status"
            aria-label={status.text}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-2 py-1 text-xs text-muted-foreground sm:px-2.5"
          >
            <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
            <span className="hidden sm:inline" data-testid="engine-status-text" aria-hidden="true">
              {status.text}
            </span>
          </span>

          {keyRequired && (
            <Button
              variant={needsKey ? "brand" : "outline"}
              size="icon"
              onClick={() => setKeyDialogOpen(true)}
              aria-haspopup="dialog"
              aria-label={apiKey ? "کلید دسترسی، ذخیره شده" : "کلید دسترسی"}
              className="size-11"
            >
              <KeyRound className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function SiteFooter({ onNavigate }: { onNavigate: (route: Route) => void }) {
  const { health, setKeyDialogOpen } = useWorkspace();
  return (
    <footer className="border-t border-border">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4 text-brand" />
              <span className="wordmark" dir="ltr" lang="en">Article Finder</span>
              <span className="font-normal text-muted-foreground">— شاهد، نه شعار</span>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              وضعیتی که می‌بینی از فراداده و قاعده‌های همین مخزن می‌آید. هیچ‌جا نمی‌گوید «تأیید شد»؛
              می‌گوید چه شاهدی ثبت شده و چه چیزی ثبت نشده.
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
            <button
              type="button"
              onClick={() => setKeyDialogOpen(true)}
              aria-haspopup="dialog"
              className="inline-flex min-h-11 items-center gap-1.5 px-2 hover:text-foreground"
            >
              <KeyRound className="size-3.5" />
              کلید سرور
            </button>
          </nav>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-success" />
            نسخه‌ی {fa(health?.version ?? "1.1.0")}
            {health?.auth_mode === "key_required" ? " · این سرور با کلید کار می‌کند" : " · بدون کلید، آماده‌ی استفاده"}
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
      title="کلید سرور"
      description={
        required
          ? "این سرور با کلید محافظت می‌شود. کلید فقط تا بستن مرورگر می‌ماند و ذخیره نمی‌شود."
          : "این نسخه بدون کلید کار می‌کند. اگر سرور خودت کلید دارد، همین‌جا واردش کن؛ کلید تا بستن مرورگر می‌ماند."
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
                title: value.trim() ? "کلید ذخیره شد" : "کلید برداشته شد",
                description: value.trim()
                  ? "از این به بعد درخواست‌ها با همین کلید می‌روند."
                  : "درخواست‌ها بدون کلید می‌روند.",
                variant: "success",
              });
            }}
            className="min-h-11"
          >
            ذخیره برای این نشست
          </Button>
          <Button variant="ghost" onClick={() => setKeyDialogOpen(false)} className="min-h-11">
            بستن
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="کلید" hint="همان مقداری که در متغیر ARTICLE_FINDER_API_KEY سرور گذاشته‌ای.">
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
            <p className="mb-2 text-xs text-muted-foreground">این سرور چه کارهایی می‌کند</p>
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
          کلید در نشانی صفحه، گزارش یا فایل خروجی نوشته نمی‌شود؛ فقط در هدر{" "}
          <code dir="ltr" className="rounded bg-secondary px-1">
            Authorization
          </code>{" "}
          فرستاده می‌شود.
        </p>
      </div>
    </Dialog>
  );
}
