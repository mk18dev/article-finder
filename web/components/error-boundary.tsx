import * as React from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Props = {
  children: React.ReactNode;
  /** Changing this (the route id) clears a caught error instead of keeping it. */
  resetKey?: string;
};

type State = {
  error: Error | null;
  seenKey?: string;
};

/**
 * One render error used to blank the whole app with no way back. This keeps the
 * frame, says which part failed, and offers a reset that does not lose the URL.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  // A route change is a fresh start: drop the error instead of keeping the
  // fallback on a page the visitor has already left.
  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (state.seenKey !== props.resetKey) {
      return { seenKey: props.resetKey, error: null };
    }
    return null;
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Keep the detail in the console for the person debugging, not in the UI.
    console.error("Article Finder render error:", error, info.componentStack);
  }

  private reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="mx-auto w-full max-w-2xl py-10" role="alert" data-testid="error-boundary">
        <h2
          tabIndex={-1}
          className="text-2xl outline-none"
          ref={(node: HTMLHeadingElement | null) => node?.focus()}
        >
          این بخش باز نشد
        </h2>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          یک خطای نمایش رخ داد و برای اینکه بقیهٔ کارگاه سالم بماند، همین بخش کنار گذاشته شد.
          داده‌ای که وارد کرده‌ای در همین نشست می‌ماند.
        </p>
        <Alert variant="info" className="mt-4" title="اگر دوباره هم تکرار شد">
          صفحه را یک‌بار نو کن. اگر باز هم همین پیام آمد، متن خطا در کنسول مرورگر ثبت شده است.
        </Alert>
        <p className="mt-4 break-words rounded-field border border-border bg-secondary/40 p-3 text-xs text-muted-foreground" dir="ltr">
          {this.state.error.message || this.state.error.name}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="brand" onClick={this.reset} className="min-h-11">
            تلاش دوباره
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()} className="min-h-11">
            نو کردن صفحه
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              window.location.hash = "#/home";
              this.setState({ error: null });
            }}
            className="min-h-11"
          >
            برگشت به خانه
          </Button>
        </div>
      </div>
    );
  }
}
