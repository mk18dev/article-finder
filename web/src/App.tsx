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
import { Skeleton } from "@/components/ui/skeleton";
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
  SearchCode,
  ShieldCheck,
  Sparkles,
} from "@/components/icons";

type Route = "home" | "workspace" | "deck" | "draft" | "pdf" | "help";

// The PDF engine is heavy; it only downloads when the studio is opened.
const PdfStudio = React.lazy(() =>
  import("@/views/PdfStudio").then((module) => ({ default: module.PdfStudio })),
);

const ROUTES: { id: Route; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "خانه", icon: House },
  { id: "workspace", label: "کارگاه منابع", icon: FlaskConical },
  { id: "deck", label: "نقشه‌ی گام‌ها", icon: Map },
  { id: "draft", label: "بررسی پیش‌نویس", icon: FileSearch },
  { id: "pdf", label: "استودیوی PDF", icon: BookOpenText },
  { id: "help", label: "راهنما", icon: CircleHelp },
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
    <div className="min-h-svh">
      <SiteHeader route={route} onNavigate={go} />
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6">
        <div key={route} className="page-enter">
          {route === "home" && <HomeView onNavigate={go} />}
          {route === "workspace" && <Workspace />}
          {route === "deck" && <DeckMap />}
          {route === "draft" && <DraftReview />}
          {route === "pdf" && (
            <React.Suspense
              fallback={
                <div className="space-y-4">
                  <Skeleton className="h-9 w-64" />
                  <Skeleton className="h-96 w-full rounded-surface" shimmer />
                </div>
              }
            >
              <PdfStudio />
            </React.Suspense>
          )}
          {route === "help" && <HelpView onNavigate={go} />}
        </div>
      </main>
      <SiteFooter onNavigate={go} />
      <ApiKeyDialog />
    </div>
  );
}

function SiteHeader({ route, onNavigate }: { route: Route; onNavigate: (route: Route) => void }) {
  const { health, healthError, setKeyDialogOpen, apiKey } = useWorkspace();
  const status = healthError
    ? { dot: "bg-destructive", text: "سرویس در دسترس نیست" }
    : health?.auth_mode === "misconfigured"
      ? { dot: "bg-destructive", text: "کلید سرور تنظیم نشده" }
      : health?.auth_mode === "key_required" && !apiKey
        ? { dot: "bg-warning", text: "کلید لازم است" }
        : health
          ? { dot: "bg-success status-dot", text: "سرویس آماده است" }
          : { dot: "bg-muted-foreground", text: "در حال بررسی…" };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <a
          href="#/home"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("home");
          }}
          className="flex min-w-0 items-center gap-2.5 rounded-control py-1"
          aria-label="Article Finder، خانه"
        >
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-field bg-brand text-brand-foreground">
            <SearchCode className="size-4.5" strokeWidth={2} />
            <span className="pulse-ring absolute inset-0 rounded-field border border-brand" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="wordmark block whitespace-nowrap text-lg leading-6 sm:text-xl" dir="ltr" lang="en">
              Article <span className="text-brand">Finder</span>
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">کارگاه پژوهش شواهد‌محور</span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label="بخش‌ها">
          {ROUTES.map((item) => (
            <a
              key={item.id}
              href={`#/${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                onNavigate(item.id);
              }}
              aria-current={route === item.id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-xs transition-colors",
                route === item.id
                  ? "nav-active bg-accent font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              <item.icon className="size-3.5" />
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2">
          <span data-testid="engine-status" className="hidden items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground sm:inline-flex">
            <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
            {status.text}
          </span>
          <Button
            variant={health?.auth_mode === "key_required" && !apiKey ? "brand" : "outline"}
            size="sm"
            onClick={() => setKeyDialogOpen(true)}
            className="min-h-11"
          >
            <KeyRound className="size-3.5" />
            {apiKey ? "کلید ذخیره شد" : "کلید دسترسی"}
          </Button>
        </div>
      </div>

      <div className="nav-rail no-scrollbar flex gap-1 overflow-x-auto border-t border-border px-2 pb-2 pt-1.5 md:hidden">
        {ROUTES.map((item) => (
          <a
            key={item.id}
            href={`#/${item.id}`}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(item.id);
            }}
            aria-current={route === item.id ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-3 text-xs",
              route === item.id ? "nav-active bg-accent font-semibold" : "text-muted-foreground",
            )}
          >
            <item.icon className="size-3.5" />
            {item.label}
          </a>
        ))}
      </div>
    </header>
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
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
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
                className="min-h-8 content-center hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-success" />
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
        <p className="text-xs leading-6 text-muted-foreground">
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

