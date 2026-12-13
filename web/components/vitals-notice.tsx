/**
 * The page sends one anonymous timing beacon when it is hidden
 * (`lib/vitals.ts`). A reader should be able to see that without opening the
 * README, so the footer prints the same boundary the beacon keeps: all five
 * measured timings, and no URL, no browser, no network address.
 */
export function VitalsNotice() {
  return (
    <p data-testid="vitals-notice" className="mt-3 text-xs text-muted-foreground">
      سنجه‌های سرعت بارگذاری (TTFB، FCP، LCP، CLS و INP) هنگام بستن صفحه فرستاده می‌شوند؛ نشانی
      صفحه، مرورگر و نشانی شبکه ذخیره نمی‌شود.
    </p>
  );
}
