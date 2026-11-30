/* oxlint-disable react/only-export-components -- the provider and its hook are one public module. */
import * as React from "react";
import {
  ArticleFinderError,
  checkDraft as apiCheckDraft,
  discoverSources,
  getHealth,
  verifySources,
} from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import type {
  Candidate,
  Category,
  DiscoveryResponse,
  DraftResponse,
  HealthResponse,
  Lang,
  SourceDraft,
  VerificationResponse,
} from "@/lib/types";

type Diagnosis = {
  step: number;
  form: FormState;
  candidates: Candidate[];
  selected: string[];
  drafts: SourceDraft[];
  activeId: string | null;
  discovery: DiscoveryResponse | null;
  verification: VerificationResponse | null;
  draftResult: DraftResponse | null;
  draftText: string;
  reviewers: string;
  busy: "idle" | "discover" | "verify" | "draft";
  error: string | null;
};

export interface FormState {
  lead: string;
  topic: string;
  category: Category;
  area: string;
  subject: string;
  cutoff: string;
  bibliography: "apa" | "ieee" | "";
  language: Lang;
}

const DEFAULT_FORM: FormState = {
  lead: "Survey",
  topic: "",
  category: "concept",
  area: "",
  subject: "",
  cutoff: "B",
  bibliography: "apa",
  language: "fa",
};

const KEY_STORAGE = "article-finder-key";

function readKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

function storeKey(value: string) {
  try {
    if (value) sessionStorage.setItem(KEY_STORAGE, value);
    else sessionStorage.removeItem(KEY_STORAGE);
  } catch {
    /* private mode */
  }
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `src-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function draftFromCandidate(candidate: Candidate, form: FormState): SourceDraft {
  return {
    id: createId(),
    doi: candidate.doi,
    title: candidate.title,
    authors: candidate.authors,
    year: candidate.year,
    type: candidate.type,
    publisher: candidate.publisher,
    venue: candidate.venue,
    issns: candidate.issns ?? [],
    isbns: candidate.isbns ?? [],
    volume: candidate.volume ?? "",
    issue: candidate.issue ?? "",
    url: candidate.url,
    category: form.category,
    keyword: `${form.lead} + ${form.topic}`.trim(),
    area: form.area,
    subject: form.subject,
    search_evidence: candidate.search_evidence,
    specialized: null,
    specialization_evidence: null,
    tier: "",
    tier_evidence: null,
    judgements: {},
    reading_evidence: {},
    blacklist_checks: [],
    indexing_evidence: [],
  };
}

interface WorkspaceContextValue {
  state: Diagnosis;
  health: HealthResponse | null;
  healthError: string | null;
  apiKey: string;
  setApiKey: (value: string) => void;
  keyDialogOpen: boolean;
  setKeyDialogOpen: (open: boolean) => void;
  setStep: (step: number) => void;
  setForm: (patch: Partial<FormState>) => void;
  runDiscovery: () => Promise<void>;
  toggleCandidate: (doi: string) => void;
  addSelected: () => void;
  updateDraft: (id: string, patch: Partial<SourceDraft>) => void;
  removeDraft: (id: string) => void;
  setActive: (id: string) => void;
  runVerify: () => Promise<void>;
  setReviewers: (value: string) => void;
  setDraftText: (value: string) => void;
  runDraftCheck: (manual: Record<string, { ok: boolean | null; note: string }>) => Promise<void>;
  reset: () => void;
  refreshHealth: () => Promise<void>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

const INITIAL: Diagnosis = {
  step: 0,
  form: DEFAULT_FORM,
  candidates: [],
  selected: [],
  drafts: [],
  activeId: null,
  discovery: null,
  verification: null,
  draftResult: null,
  draftText: "",
  reviewers: "",
  busy: "idle",
  error: null,
};

function messageFor(error: unknown): string {
  if (error instanceof ArticleFinderError) return error.message;
  if (error instanceof Error && error.name === "AbortError") return "درخواست لغو شد.";
  return "خطای پیش‌بینی‌نشده رخ داد.";
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [state, setState] = React.useState<Diagnosis>(INITIAL);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);
  const [apiKey, setApiKeyState] = React.useState(readKey);
  const [keyDialogOpen, setKeyDialogOpen] = React.useState(false);
  const controller = React.useRef<AbortController | null>(null);

  const setApiKey = React.useCallback((value: string) => {
    setApiKeyState(value);
    storeKey(value);
  }, []);

  const refreshHealth = React.useCallback(async () => {
    try {
      const result = await getHealth();
      setHealth(result);
      setHealthError(null);
      if (result.auth_mode === "key_required" && !readKey()) setKeyDialogOpen(true);
    } catch (error) {
      setHealth(null);
      setHealthError(messageFor(error));
    }
  }, []);

  React.useEffect(() => {
    // State is set only after the health request resolves, never synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void refreshHealth();
  }, [refreshHealth]);

  const setStep = React.useCallback((step: number) => {
    setState((prev) => ({ ...prev, step: Math.max(0, Math.min(3, step)) }));
  }, []);

  const setForm = React.useCallback((patch: Partial<FormState>) => {
    setState((prev) => ({ ...prev, form: { ...prev.form, ...patch } }));
  }, []);

  const runDiscovery = React.useCallback(async () => {
    const keyword = `${state.form.lead} + ${state.form.topic}`.trim();
    if (!state.form.lead || !state.form.topic.trim()) {
      toast({ title: "عبارت جست‌وجو کامل نیست.", description: "کلیدواژه‌ی مجاز و موضوع پژوهش را هر دو وارد کن.", variant: "error" });
      return;
    }
    controller.current?.abort();
    controller.current = new AbortController();
    setState((prev) => ({ ...prev, busy: "discover", error: null }));
    try {
      const result = await discoverSources(
        {
          keyword,
          category: state.form.category,
          area: state.form.area,
          subject: state.form.subject,
          limit: 4,
        },
        apiKey,
        controller.current.signal,
      );
      setState((prev) => ({
        ...prev,
        discovery: result,
        candidates: result.candidates,
        selected: result.candidates.map((item) => item.doi),
        busy: "idle",
        step: 1,
      }));
      if (result.candidates.length === 0) {
        toast({
          title: "نتیجه‌ای برنگشت.",
          description: "عبارت را دقیق‌تر کن یا کلیدواژه‌ی دیگری از فهرست مجاز را امتحان کن.",
          variant: "error",
        });
      } else {
        toast({
          title: `${result.candidates.length} نامزد پیدا شد.`,
          description: "این‌ها نتیجه‌ی جست‌وجو هستند، نه منبع تأییدشده.",
          variant: "success",
        });
      }
    } catch (error) {
      const message = messageFor(error);
      setState((prev) => ({ ...prev, busy: "idle", error: message }));
      if (error instanceof ArticleFinderError && (error.code === "auth" || error.code === "misconfigured")) {
        setKeyDialogOpen(true);
      }
      toast({ title: "جست‌وجو انجام نشد.", description: message, variant: "error" });
    }
  }, [apiKey, state.form, toast]);

  const toggleCandidate = React.useCallback((doi: string) => {
    setState((prev) => {
      if (prev.selected.includes(doi)) {
        return { ...prev, selected: prev.selected.filter((item) => item !== doi) };
      }
      if (prev.selected.length >= 4) return prev;
      return { ...prev, selected: [...prev.selected, doi] };
    });
  }, []);

  const addSelected = React.useCallback(() => {
    setState((prev) => {
      const chosen = prev.candidates.filter((item) => prev.selected.includes(item.doi));
      if (chosen.length === 0) return prev;
      const existing = new Set(prev.drafts.map((item) => item.doi.toLowerCase()));
      const added = chosen.filter((item) => !existing.has(item.doi.toLowerCase())).map((item) => draftFromCandidate(item, prev.form));
      return {
        ...prev,
        drafts: [...prev.drafts, ...added],
        activeId: added[0]?.id ?? prev.activeId,
        step: 2,
      };
    });
  }, []);

  const updateDraft = React.useCallback((id: string, patch: Partial<SourceDraft>) => {
    setState((prev) => ({
      ...prev,
      drafts: prev.drafts.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const removeDraft = React.useCallback((id: string) => {
    setState((prev) => {
      const drafts = prev.drafts.filter((item) => item.id !== id);
      return {
        ...prev,
        drafts,
        activeId: prev.activeId === id ? drafts[0]?.id ?? null : prev.activeId,
      };
    });
  }, []);

  const setActive = React.useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeId: id }));
  }, []);

  const setReviewers = React.useCallback((value: string) => {
    setState((prev) => ({ ...prev, reviewers: value }));
  }, []);

  const runVerify = React.useCallback(async () => {
    if (state.drafts.length === 0) return;
    controller.current?.abort();
    controller.current = new AbortController();
    setState((prev) => ({ ...prev, busy: "verify", error: null }));
    try {
      const result = await verifySources(
        state.drafts,
        {
          cutoff: state.form.cutoff,
          language: state.form.language,
          ...(state.form.bibliography ? { bibliography: state.form.bibliography } : {}),
        },
        apiKey,
        controller.current.signal,
      );
      setState((prev) => ({ ...prev, verification: result, busy: "idle", step: 3 }));
      const approved = result.summary.approved;
      toast({
        title: approved > 0 ? `${approved} منبع کامل تأیید شد.` : "هیچ منبعی هنوز کامل نیست.",
        description:
          approved > 0
            ? "فقط منابعی که هر یازده دروازه را با شواهد رد کرده‌اند تأیید شده‌اند."
            : "وضعیت «در انتظار» یعنی شواهد ناقص است؛ همان نتیجه‌ی صادقانه است.",
        variant: approved > 0 ? "success" : "default",
      });
    } catch (error) {
      const message = messageFor(error);
      setState((prev) => ({ ...prev, busy: "idle", error: message }));
      if (error instanceof ArticleFinderError && (error.code === "auth" || error.code === "misconfigured")) {
        setKeyDialogOpen(true);
      }
      toast({ title: "اعتبارسنجی انجام نشد.", description: message, variant: "error" });
    }
  }, [apiKey, state.drafts, state.form, toast]);

  const setDraftText = React.useCallback((value: string) => {
    setState((prev) => ({ ...prev, draftText: value }));
  }, []);

  const runDraftCheck = React.useCallback(
    async (manual: Record<string, { ok: boolean | null; note: string }>) => {
      controller.current?.abort();
      controller.current = new AbortController();
      setState((prev) => ({ ...prev, busy: "draft", error: null }));
      try {
        const result = await apiCheckDraft(
          state.draftText,
          manual,
          state.form.language,
          apiKey,
          controller.current.signal,
        );
        setState((prev) => ({ ...prev, draftResult: result, busy: "idle" }));
      } catch (error) {
        const message = messageFor(error);
        setState((prev) => ({ ...prev, busy: "idle", error: message }));
        toast({ title: "بررسی پیش‌نویس انجام نشد.", description: message, variant: "error" });
      }
    },
    [apiKey, state.draftText, state.form.language, toast],
  );

  const reset = React.useCallback(() => {
    controller.current?.abort();
    setState({ ...INITIAL, form: DEFAULT_FORM });
  }, []);

  const value: WorkspaceContextValue = {
    state,
    health,
    healthError,
    apiKey,
    setApiKey,
    keyDialogOpen,
    setKeyDialogOpen,
    setStep,
    setForm,
    runDiscovery,
    toggleCandidate,
    addSelected,
    updateDraft,
    removeDraft,
    setActive,
    runVerify,
    setReviewers,
    setDraftText,
    runDraftCheck,
    reset,
    refreshHealth,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const context = React.useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
