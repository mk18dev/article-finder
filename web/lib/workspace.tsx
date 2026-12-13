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

type Busy = Diagnosis["busy"];

/** One paper being worked on. Every field below is private to that paper. */
interface Session {
  id: string;
  state: Diagnosis;
}

export interface SessionSummary {
  id: string;
  title: string;
  step: number;
  busy: Busy;
  outcome: "open" | "approved" | "pending" | "rejected";
}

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
const MAX_SOURCES = 4;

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

function freshSession(): Session {
  return {
    id: createId(),
    state: { ...INITIAL, form: { ...DEFAULT_FORM } },
  };
}

function titleFor(session: Session): string {
  const topic = session.state.form.topic.trim();
  if (!topic) return "پژوهش تازه";
  return topic.length > 48 ? `${topic.slice(0, 47)}…` : topic;
}

function outcomeFor(session: Session): SessionSummary["outcome"] {
  const verification = session.state.verification;
  if (!verification) return "open";
  if (verification.summary.approved > 0) return "approved";
  if (verification.summary.rejected > 0 && verification.summary.pending === 0) return "rejected";
  return "pending";
}

function messageFor(error: unknown): string {
  if (error instanceof ArticleFinderError) return error.message;
  if (error instanceof Error && error.name === "AbortError") return "درخواست لغو شد.";
  return "خطای پیش‌بینی‌نشده رخ داد.";
}

interface Board {
  sessions: Session[];
  activeId: string;
}

interface WorkspaceContextValue {
  state: Diagnosis;
  sessions: SessionSummary[];
  activeId: string;
  health: HealthResponse | null;
  healthError: string | null;
  apiKey: string;
  setApiKey: (value: string) => void;
  keyDialogOpen: boolean;
  setKeyDialogOpen: (open: boolean) => void;
  openSession: () => void;
  selectSession: (id: string) => void;
  closeSession: (id: string) => void;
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

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const first = React.useMemo(freshSession, []);
  const [board, setBoard] = React.useState<Board>({ sessions: [first], activeId: first.id });
  const boardRef = React.useRef<Board>(board);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);
  const [apiKey, setApiKeyState] = React.useState(readKey);
  const [keyDialogOpen, setKeyDialogOpen] = React.useState(false);
  // One in-flight request per session. A second action on the same paper
  // cancels only that paper; other papers keep running to completion.
  const slots = React.useRef(new Map<string, { controller: AbortController; seq: number }>());

  const commit = React.useCallback((updater: (prev: Board) => Board) => {
    const next = updater(boardRef.current);
    boardRef.current = next;
    setBoard(next);
  }, []);

  const patchSession = React.useCallback(
    (id: string, updater: (prev: Diagnosis) => Diagnosis) => {
      commit((prev) => ({
        ...prev,
        sessions: prev.sessions.map((session) =>
          session.id === id ? { ...session, state: updater(session.state) } : session,
        ),
      }));
    },
    [commit],
  );

  const activeSession = board.sessions.find((session) => session.id === board.activeId) ?? board.sessions[0] ?? first;
  const activeState = activeSession.state;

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

  const begin = React.useCallback(
    (id: string, kind: Exclude<Busy, "idle">) => {
      const previous = slots.current.get(id);
      previous?.controller.abort();
      const controller = new AbortController();
      const seq = (previous?.seq ?? 0) + 1;
      slots.current.set(id, { controller, seq });
      patchSession(id, (state) => ({ ...state, busy: kind, error: null }));
      return { controller, seq };
    },
    [patchSession],
  );

  const settle = React.useCallback(
    (id: string, seq: number, updater: (prev: Diagnosis) => Diagnosis) => {
      const slot = slots.current.get(id);
      if (!slot || slot.seq !== seq) return false;
      patchSession(id, updater);
      return true;
    },
    [patchSession],
  );

  const setStep = React.useCallback(
    (step: number) => {
      const id = boardRef.current.activeId;
      patchSession(id, (state) => ({ ...state, step: Math.max(0, Math.min(3, step)) }));
    },
    [patchSession],
  );

  const setForm = React.useCallback(
    (patch: Partial<FormState>) => {
      const id = boardRef.current.activeId;
      patchSession(id, (state) => ({ ...state, form: { ...state.form, ...patch } }));
    },
    [patchSession],
  );

  const openSession = React.useCallback(() => {
    const session = freshSession();
    commit((prev) => ({ sessions: [...prev.sessions, session], activeId: session.id }));
  }, [commit]);

  const selectSession = React.useCallback(
    (id: string) => {
      commit((prev) => (prev.sessions.some((session) => session.id === id) ? { ...prev, activeId: id } : prev));
    },
    [commit],
  );

  const closeSession = React.useCallback(
    (id: string) => {
      slots.current.get(id)?.controller.abort();
      slots.current.delete(id);
      commit((prev) => {
        if (!prev.sessions.some((session) => session.id === id)) return prev;
        const sessions = prev.sessions.filter((session) => session.id !== id);
        if (sessions.length === 0) {
          const replacement = freshSession();
          return { sessions: [replacement], activeId: replacement.id };
        }
        return {
          sessions,
          activeId: prev.activeId === id ? sessions[sessions.length - 1].id : prev.activeId,
        };
      });
    },
    [commit],
  );

  const runDiscovery = React.useCallback(async () => {
    const id = boardRef.current.activeId;
    const session = boardRef.current.sessions.find((item) => item.id === id);
    if (!session) return;
    const form = session.state.form;
    const keyword = `${form.lead} + ${form.topic}`.trim();
    if (!form.lead || !form.topic.trim()) {
      toast({ title: "عبارت جست‌وجو کامل نیست.", description: "کلیدواژه‌ی مجاز و موضوع پژوهش را هر دو وارد کن.", variant: "error" });
      return;
    }
    const { controller, seq } = begin(id, "discover");
    try {
      const result = await discoverSources(
        {
          keyword,
          category: form.category,
          area: form.area,
          subject: form.subject,
          limit: 4,
        },
        apiKey,
        controller.signal,
      );
      const current = settle(id, seq, (state) => ({
        ...state,
        discovery: result,
        candidates: result.candidates,
        selected: result.candidates.slice(0, MAX_SOURCES).map((item) => item.doi),
        busy: "idle",
        // Only move the paper that is waiting for this answer; a reader who
        // went back to edit the query stays where they are.
        step: state.step === 0 ? 1 : state.step,
      }));
      if (!current) return;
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
      const current = settle(id, seq, (state) => ({ ...state, busy: "idle", error: messageFor(error) }));
      if (!current) return;
      if (error instanceof ArticleFinderError && (error.code === "auth" || error.code === "misconfigured")) {
        setKeyDialogOpen(true);
      }
      toast({ title: "جست‌وجو انجام نشد.", description: messageFor(error), variant: "error" });
    }
  }, [apiKey, begin, settle, toast]);

  const toggleCandidate = React.useCallback(
    (doi: string) => {
      const id = boardRef.current.activeId;
      patchSession(id, (state) => {
        if (state.selected.includes(doi)) {
          return { ...state, selected: state.selected.filter((item) => item !== doi) };
        }
        if (state.selected.length >= MAX_SOURCES) return state;
        return { ...state, selected: [...state.selected, doi] };
      });
    },
    [patchSession],
  );

  const addSelected = React.useCallback(() => {
    const id = boardRef.current.activeId;
    patchSession(id, (state) => {
      const chosen = state.candidates.filter((item) => state.selected.includes(item.doi));
      if (chosen.length === 0) return state;
      const existing = new Set(state.drafts.map((item) => item.doi.toLowerCase()));
      const added = chosen.filter((item) => !existing.has(item.doi.toLowerCase())).map((item) => draftFromCandidate(item, state.form));
      return {
        ...state,
        drafts: [...state.drafts, ...added],
        activeId: added[0]?.id ?? state.activeId,
        step: 2,
      };
    });
  }, [patchSession]);

  const updateDraft = React.useCallback(
    (id: string, patch: Partial<SourceDraft>) => {
      const sessionId = boardRef.current.activeId;
      patchSession(sessionId, (state) => ({
        ...state,
        drafts: state.drafts.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }));
    },
    [patchSession],
  );

  const removeDraft = React.useCallback(
    (id: string) => {
      const sessionId = boardRef.current.activeId;
      patchSession(sessionId, (state) => {
        const drafts = state.drafts.filter((item) => item.id !== id);
        return {
          ...state,
          drafts,
          activeId: state.activeId === id ? drafts[0]?.id ?? null : state.activeId,
        };
      });
    },
    [patchSession],
  );

  const setActive = React.useCallback(
    (id: string) => {
      const sessionId = boardRef.current.activeId;
      patchSession(sessionId, (state) => ({ ...state, activeId: id }));
    },
    [patchSession],
  );

  const setReviewers = React.useCallback(
    (value: string) => {
      const id = boardRef.current.activeId;
      patchSession(id, (state) => ({ ...state, reviewers: value }));
    },
    [patchSession],
  );

  const runVerify = React.useCallback(async () => {
    const id = boardRef.current.activeId;
    const session = boardRef.current.sessions.find((item) => item.id === id);
    if (!session || session.state.drafts.length === 0) return;
    const { controller, seq } = begin(id, "verify");
    try {
      const result = await verifySources(
        session.state.drafts,
        {
          cutoff: session.state.form.cutoff,
          language: session.state.form.language,
          ...(session.state.form.bibliography ? { bibliography: session.state.form.bibliography } : {}),
        },
        apiKey,
        controller.signal,
      );
      const current = settle(id, seq, (state) => ({
        ...state,
        verification: result,
        busy: "idle",
        step: state.step === 2 ? 3 : state.step,
      }));
      if (!current) return;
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
      const current = settle(id, seq, (state) => ({ ...state, busy: "idle", error: messageFor(error) }));
      if (!current) return;
      if (error instanceof ArticleFinderError && (error.code === "auth" || error.code === "misconfigured")) {
        setKeyDialogOpen(true);
      }
      toast({ title: "اعتبارسنجی انجام نشد.", description: messageFor(error), variant: "error" });
    }
  }, [apiKey, begin, settle, toast]);

  const setDraftText = React.useCallback(
    (value: string) => {
      const id = boardRef.current.activeId;
      patchSession(id, (state) => ({ ...state, draftText: value }));
    },
    [patchSession],
  );

  const runDraftCheck = React.useCallback(
    async (manual: Record<string, { ok: boolean | null; note: string }>) => {
      const id = boardRef.current.activeId;
      const session = boardRef.current.sessions.find((item) => item.id === id);
      if (!session) return;
      const { controller, seq } = begin(id, "draft");
      try {
        const result = await apiCheckDraft(
          session.state.draftText,
          manual,
          session.state.form.language,
          apiKey,
          controller.signal,
        );
        settle(id, seq, (state) => ({ ...state, draftResult: result, busy: "idle" }));
      } catch (error) {
        const current = settle(id, seq, (state) => ({ ...state, busy: "idle", error: messageFor(error) }));
        if (!current) return;
        toast({ title: "بررسی پیش‌نویس انجام نشد.", description: messageFor(error), variant: "error" });
      }
    },
    [apiKey, begin, settle, toast],
  );

  const reset = React.useCallback(() => {
    const id = boardRef.current.activeId;
    slots.current.get(id)?.controller.abort();
    slots.current.delete(id);
    patchSession(id, () => ({ ...INITIAL, form: { ...DEFAULT_FORM } }));
  }, [patchSession]);

  const sessions = React.useMemo<SessionSummary[]>(
    () =>
      board.sessions.map((session) => ({
        id: session.id,
        title: titleFor(session),
        step: session.state.step,
        busy: session.state.busy,
        outcome: outcomeFor(session),
      })),
    [board.sessions],
  );

  const value: WorkspaceContextValue = {
    state: activeState,
    sessions,
    activeId: activeSession.id,
    health,
    healthError,
    apiKey,
    setApiKey,
    keyDialogOpen,
    setKeyDialogOpen,
    openSession,
    selectSession,
    closeSession,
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
