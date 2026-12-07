import * as React from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FileUpload } from "@/components/ui/file-upload";
import { Field, Input } from "@/components/ui/input";
import { openPdf, type PDFDocumentProxy } from "@/lib/pdf";
import { ArticleFinderError, lookupOpenAccess, type OpenAccessResult } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { fa, faFileSize } from "@/lib/utils";
import {
  BookOpenText,
  ChevronRight,
  ChevronLeft,
  Download,
  ExternalLink,
  FileWarning,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  Search,
  ShieldCheck,
} from "@/components/icons";

const MAX_SIZE = 40 * 1024 * 1024;

export function PdfStudio() {
  const { toast } = useToast();
  const [doc, setDoc] = React.useState<PDFDocumentProxy | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [url, setUrl] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(1);
  const [zoom, setZoom] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const frameRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const renderRef = React.useRef<{ cancel: () => void } | null>(null);
  const pendingRef = React.useRef<Promise<void> | null>(null);
  const [rendered, setRendered] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  React.useEffect(() => {
    return () => {
      void doc?.cleanup();
    };
  }, [doc]);

  const accept = React.useCallback(
    async (files: File[]) => {
      const next = files[files.length - 1];
      if (!next) return;
      setError(null);
      setLoading(true);
      try {
        const buffer = await next.arrayBuffer();
        const loaded = await openPdf(buffer);
        await doc?.cleanup();
        setDoc(loaded);
        setFile(next);
        setPage(1);
        setZoom(1);
        setUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return URL.createObjectURL(next);
        });
        toast({ title: "فایل باز شد.", description: `${next.name} · ${fa(loaded.numPages)} صفحه`, variant: "success" });
      } catch {
        setError("فایل باز نشد. مطمئن شو PDF سالم است و رمز ندارد.");
        toast({ title: "خواندن فایل ناموفق بود.", variant: "error" });
      } finally {
        setLoading(false);
      }
    },
    [doc, toast],
  );

  React.useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let cancelled = false;
    setRendered(false);

    void (async () => {
      try {
        // A cancelled render still owns the canvas until it settles; wait for it
        // before reusing the same element, or pdf.js refuses the second render.
        await pendingRef.current?.catch(() => undefined);
        const pdfPage = await doc.getPage(page);
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;

        const base = pdfPage.getViewport({ scale: 1 });
        // Measure the scroll frame, not the canvas wrapper: a width-fit canvas
        // inside `w-fit` would otherwise shrink to its own previous size.
        const frameWidth = frameRef.current?.clientWidth ?? 0;
        const available = Math.max(280, frameWidth - 26);
        const fit = Math.min(1.6, Math.max(0.35, available / base.width));
        const viewport = pdfPage.getViewport({ scale: fit * zoom });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const context = canvas.getContext("2d");
        if (!context) return;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, viewport.width, viewport.height);

        if (cancelled) return;
        const task = pdfPage.render({ canvas, canvasContext: context, viewport });
        renderRef.current = task;
        pendingRef.current = task.promise;
        await task.promise;
        if (!cancelled) setRendered(true);
      } catch (renderError) {
        if ((renderError as Error)?.name !== "RenderingCancelledException") {
          setError("صفحه رندر نشد. یک‌بار دیگر تلاش کن.");
        }
      }
    })();

    return () => {
      cancelled = true;
      renderRef.current?.cancel();
    };
  }, [doc, page, zoom]);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium text-brand">خواندن و بررسی</p>
        <h1 className="mt-1 text-2xl sm:text-2xl">استودیوی PDF</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          فایل را از دستگاه خودت باز کن؛ پردازش کامل در مرورگر انجام می‌شود و هیچ بایتی آپلود نمی‌شود. برای
          مقاله‌ی DOI‌دار، وضعیت دسترسی آزاد را از OpenAlex می‌خوانیم تا مسیر قانونی را ببینی.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
            <div className="min-w-0">
              <CardTitle as="h2" className="truncate text-start text-sm">
                {file ? <bdi>{file.name}</bdi> : "فایلی باز نشده"}
              </CardTitle>
              <CardDescription>
                {file
                  ? `${faFileSize(file.size)} · ${fa(doc?.numPages ?? 0)} صفحه`
                  : `PDF تا ${faFileSize(MAX_SIZE)}؛ بدون آپلود`}
              </CardDescription>
            </div>
            {doc && (
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="کوچک‌تر"
                  onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.15).toFixed(2))))}
                  className="size-11"
                >
                  <Minus className="size-4" />
                </Button>
                <span className="w-12 text-center text-xs tabular-nums">{fa(Math.round(zoom * 100))}٪</span>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="بزرگ‌تر"
                  onClick={() => setZoom((value) => Math.min(3, Number((value + 0.15).toFixed(2))))}
                  className="size-11"
                >
                  <Plus className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="بازگشت به اندازه‌ی اصلی"
                  onClick={() => setZoom(1)}
                  className="size-11"
                >
                  <Maximize2 className="size-4" />
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {!doc && !loading && (
              <FileUpload
                accept="application/pdf,.pdf"
                multiple={false}
                maxSize={MAX_SIZE}
                onFiles={(files) => void accept(files)}
                hint="فقط PDF؛ فایل در همین مرورگر می‌ماند."
              />
            )}

            {loading && (
              <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-field border border-dashed border-input p-6 text-center">
                <Loader2 className="size-6 animate-spin text-brand" />
                <p className="text-sm">در حال باز کردن فایل…</p>
                <p className="text-xs text-muted-foreground">صفحه‌های بزرگ کمی وقت می‌گیرند.</p>
              </div>
            )}

            {error && (
              <Alert variant="destructive" title="مشکلی پیش آمد" className="mt-3">
                {error}
              </Alert>
            )}

            {doc && (
              <div className="space-y-4">
                <div
                  ref={frameRef}
                  tabIndex={0}
                  role="region"
                  aria-label="پیش‌نمایش صفحه"
                  className="scroll-thin pdf-frame overflow-auto rounded-field border border-border bg-secondary/30 p-3"
                >
                  <div className="relative mx-auto w-fit min-h-72">
                    {!rendered && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="size-5 animate-spin text-muted-foreground" />
                      </div>
                    )}
                    <canvas ref={canvasRef} className="rounded-sm bg-white shadow-overlay" aria-label={`صفحه ${fa(page)}`} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      disabled={page <= 1}
                      className="min-h-11"
                    >
                      <ChevronRight className="size-4" />
                      قبلی
                    </Button>
                    <div dir="ltr" className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="tabular-nums">{fa(page)}</span>
                      <span>/</span>
                      <span className="tabular-nums">{fa(doc.numPages)}</span>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => setPage((value) => Math.min(doc.numPages, value + 1))}
                      disabled={page >= doc.numPages}
                      className="min-h-11"
                    >
                      بعدی
                      <ChevronLeft className="size-4" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      aria-label="انتخاب فایل PDF"
                      accept="application/pdf,.pdf"
                      className="sr-only"
                      onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = "";
                        if (files.length > 0) void accept(files);
                      }}
                    />
                    <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="min-h-11">
                      <FileWarning className="size-4" />
                      فایل دیگر
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <OpenAccessCard />
          {url && (
            <Card>
              <CardContent className="space-y-3 pt-5">
                <p className="text-sm font-medium">دسترسی به فایل</p>
                <p className="text-xs text-muted-foreground">
                  همین فایل را می‌توانی جداگانه ذخیره کنی. محتوای فایل از دستگاه خودت می‌آید.
                </p>
                <a
                  href={url}
                  download={file?.name ?? "document.pdf"}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-input px-4 text-sm transition-colors hover:bg-accent"
                >
                  <Download className="size-4" />
                  ذخیره‌ی نسخه‌ی محلی
                </a>
              </CardContent>
            </Card>
          )}
          <Alert variant="warning" title="مسیر قانونی مهم است">
            ابزار، فایل را دانلود نمی‌کند. پیوندها را فقط باز می‌کنی و اگر ناشر اجازه داد، نسخه را خودت ذخیره
            می‌کنی.
          </Alert>
        </div>
      </div>

      {!doc && (
        <EmptyState
          icon={BookOpenText}
          title="پیش‌نمایش این‌جا ساخته می‌شود"
          description="فایل PDF را انتخاب کن تا صفحه‌ها، بزرگ‌نمایی و پیمایش در همین صفحه بالا بیاید."
        />
      )}
    </div>
  );
}

function OpenAccessCard() {
  const { toast } = useToast();
  const [doi, setDoi] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<OpenAccessResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const cleanDoi = doi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");

  const lookup = async () => {
    if (!cleanDoi || !/^10\.\d{4,9}\/\S+$/.test(cleanDoi)) {
      toast({ title: "DOI معتبر نیست.", description: "شکل درست: 10.xxxx/…", variant: "error" });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const value = await lookupOpenAccess(cleanDoi);
      setResult(value);
      if (value.links.length === 0) {
        toast({ title: "پیوند آزادی پیدا نشد.", description: "وضعیت: " + statusFa(value.status), variant: "default" });
      }
    } catch (lookupError) {
      const message = lookupError instanceof ArticleFinderError ? lookupError.message : "پاسخ OpenAlex خوانده نشد.";
      setError(message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle as="h2" className="flex items-center gap-2 text-sm">
          <Search className="size-4 text-brand" />
          دسترسی آزاد
        </CardTitle>
        <CardDescription>DOI را بده تا پیوندهای رسمی و مجوزها را ببینی.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="DOI مقاله" hint="با یا بدون https://doi.org/">
          <div className="flex gap-2">
            <Input
              dir="ltr"
              value={doi}
              onChange={(event) => setDoi(event.target.value)}
              placeholder="10.3233/IDA-163209"
              onKeyDown={(event) => event.key === "Enter" && void lookup()}
            />
            <Button variant="brand" onClick={() => void lookup()} disabled={busy} className="min-h-10 shrink-0">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              بررسی
            </Button>
          </div>
        </Field>

        {error && <p className="text-xs text-destructive">{error}</p>}

        {result && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline" className="rounded-full border border-border px-2.5">
                {statusFa(result.status)}
              </Badge>
              <span className="text-xs text-muted-foreground tabular-nums">{fa(result.links.length)} پیوند</span>
            </div>
            {result.links.length === 0 ? (
              <p className="rounded-field border border-dashed border-input p-3 text-xs text-muted-foreground">
                نسخه‌ی آزادی برای این DOI ثبت نشده است. صفحه‌ی ناشر را ببین یا از کتابخانه‌ی دانشگاه بخواه.
              </p>
            ) : (
              <ul className="space-y-2">
                {result.links.map((link) => (
                  <li key={link.url}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="group flex items-start gap-2 rounded-field border border-border p-2.5 transition-colors hover:border-brand/40 hover:bg-accent/40"
                    >
                      <ExternalLink className="mt-0.5 size-4 shrink-0 text-brand" />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium">{link.label}</span>
                        <span dir="ltr" className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {link.host}
                        </span>
                        {(link.license || link.version) && (
                          <span dir="ltr" className="mt-1 flex flex-wrap gap-1 text-xs text-muted-foreground">
                            {link.version && <span className="rounded bg-secondary px-1">{link.version}</span>}
                            {link.license && <span className="rounded bg-secondary px-1">{link.license}</span>}
                          </span>
                        )}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="mt-1 size-4 shrink-0 text-success" />
          OpenAlex فقط پیوند و مجوز را می‌گوید؛ حق استفاده را نمی‌سازد.
        </p>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <FileWarning className="mt-1 size-4 shrink-0 text-warning" />
          اگر پیوند ناشر پول خواست، از مسیر کتابخانه یا بین‌کتابخانه‌ای استفاده کن.
        </p>
      </CardContent>
    </Card>
  );
}

function statusFa(status: OpenAccessResult["status"]) {
  const map: Record<OpenAccessResult["status"], string> = {
    gold: "دسترسی آزاد طلایی",
    green: "نسخه‌ی مخزن",
    hybrid: "دسترسی آزاد ترکیبی",
    bronze: "آزاد بدون مجوز باز",
    closed: "بسته",
    unknown: "نامشخص",
  };
  return map[status] ?? "نامشخص";
}


