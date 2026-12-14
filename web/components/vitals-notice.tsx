/**
 * The page sends one anonymous timing beacon when it is hidden, and only after
 * the reader allows it here. The footer prints the same boundary the beacon
 * keeps: all five measured timings, and no URL, no browser, no network address.
 */
import { useState } from "react";
import { setVitalsConsent, startVitals, stopVitals, vitalsConsent } from "@/lib/vitals";

export function VitalsNotice() {
  const [allowed, setAllowed] = useState(() => vitalsConsent());

  const allow = () => {
    setVitalsConsent(true);
    startVitals();
    setAllowed(true);
  };

  const revoke = () => {
    setVitalsConsent(false);
    stopVitals();
    setAllowed(false);
  };

  return (
    <div
      data-testid="vitals-notice"
      className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
    >
      <p className="max-w-prose">
        سنجه‌های سرعت بارگذاری (TTFB، FCP، LCP، CLS و INP) فقط با اجازهٔ تو و هنگام بستن صفحه
        فرستاده می‌شوند؛ نشانی صفحه، مرورگر و نشانی شبکه ذخیره نمی‌شود.
      </p>
      {allowed ? (
        <button
          type="button"
          onClick={revoke}
          className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
        >
          لغو اجازهٔ سنجه‌ها
        </button>
      ) : (
        <button
          type="button"
          onClick={allow}
          className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
        >
          اجازه می‌دهم
        </button>
      )}
    </div>
  );
}
