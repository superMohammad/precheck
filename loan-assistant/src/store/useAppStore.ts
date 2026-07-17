import { create } from 'zustand';
import { dictionaryFor } from '../i18n/dictionaries';
import type { Locale } from '../i18n/types';
import { decisionTypeToPill, type QueueFilter, type StatusPill } from '../domain/rules';
import type {
  ChatMessage,
  DecisionType,
  LoanRequest,
  OfficerCase,
  Product,
  Verdict,
} from '../domain/types';
import * as client from '../api/client';
import { streamSse } from '../api/sse';
import type { NotificationDTO, SseEvent } from '../api/types';

export type ChatStage = 'idle' | 'product' | 'amount' | 'tenor' | 'assessing' | 'assessed' | 'submitted';
export type UploadPhase = 'idle' | 'busy';
export type TypingKey = 'salary' | 'balances' | 'rules' | 'docReassess';

export interface PushToastState {
  type: DecisionType;
}

export interface CaseDecisionState {
  type: DecisionType;
  reason: string;
}

interface ChatSlice {
  sessionId: string | null;
  stage: ChatStage;
  product: Product | null;
  amount: number | null;
  tenor: number | null;
  messages: ChatMessage[];
  typing: boolean;
  typingTextKey: TypingKey | null;
  draft: string;
  firstVisit: boolean;
  consent: boolean;
  statusPill: StatusPill | null;
  uploadSheet: boolean;
  uploadPhase: UploadPhase;
  uploadPct: number;
  homeBadge: boolean;
  pushToast: PushToastState | null;
  requests: LoanRequest[];
  notifAfter: number;
  rehydrated: boolean;
}

interface OfficerSlice {
  officerCases: OfficerCase[];
  queueFilter: QueueFilter;
  selectedCaseId: string | null;
  officerReason: string;
  caseDecision: CaseDecisionState | null;
  showCopilot: boolean;
  copilots: Record<string, { role: 'agent' | 'customer'; text: string }[]>;
  copilotDraft: string;
  draftNotification: string;
  draftReady: boolean;
}

interface Actions {
  toggleLocale: () => void;

  startNewRequest: () => void;
  chooseProduct: (product: Product) => void;
  chooseAmount: (amount: number) => void;
  chooseTenor: (tenor: number) => void;
  setDraft: (value: string) => void;
  sendDraft: () => void;
  tryDifferentAmount: () => void;
  toggleConsent: () => void;

  openUpload: () => void;
  closeUpload: () => void;
  doUpload: () => void;

  submit: (verdict: Verdict, snapshotHash: string, forced: boolean) => void;

  rehydrateChat: () => void;
  loadRequests: () => void;
  pollNotifications: () => void;

  setQueueFilter: (filter: QueueFilter) => void;
  loadQueue: () => void;
  openCase: (id: string) => void;
  backToQueue: () => void;
  toggleCopilot: () => void;
  setOfficerReason: (reason: string) => void;
  decide: (type: DecisionType) => void;
  editDraft: (text: string) => void;
  setCopilotDraft: (value: string) => void;
  copilotSend: () => void;
  confirmSend: () => void;
  openPush: () => void;
}

export type AppState = { locale: Locale } & ChatSlice & OfficerSlice & Actions;

// Timer bookkeeping kept outside Zustand state: only the cosmetic upload ticks
// and the docs-reopen delay use timers now — the rest is server-driven.
let pendingTimers: ReturnType<typeof setTimeout>[] = [];

function later(fn: () => void, ms: number): void {
  pendingTimers.push(setTimeout(fn, ms));
}

function clearPendingTimers(): void {
  pendingTimers.forEach((t) => clearTimeout(t));
  pendingTimers = [];
}

let localSeq = 0;
function localId(): string {
  localSeq += 1;
  return `local-${localSeq}`;
}

// The chat session id is persisted so a hard refresh can rehydrate the thread
// from the server (GET /chat/{sid}/messages). Guarded for non-browser (test) envs.
const SESSION_KEY = 'loan.sessionId';

function readStoredSession(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeStoredSession(id: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (id === null) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, id);
  } catch {
    // ignore storage failures (private mode, etc.)
  }
}

// The highest notification seq already applied is persisted so a hard refresh does
// not replay the persona's entire decision history (the poll fetches seq > after).
const NOTIF_AFTER_KEY = 'loan.notifAfter';

function readStoredNotifAfter(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(NOTIF_AFTER_KEY);
    const seq = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isNaN(seq) ? 0 : seq;
  } catch {
    return 0;
  }
}

function writeStoredNotifAfter(seq: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(NOTIF_AFTER_KEY, String(seq));
  } catch {
    // ignore storage failures (private mode, etc.)
  }
}

function upsertCase(cases: OfficerCase[], next: OfficerCase): OfficerCase[] {
  const exists = cases.some((c) => c.id === next.id);
  return exists ? cases.map((c) => (c.id === next.id ? next : c)) : [next, ...cases];
}

function createInitialState(): { locale: Locale } & ChatSlice & OfficerSlice {
  return {
    locale: 'en',
    sessionId: null,
    stage: 'idle',
    product: null,
    amount: null,
    tenor: null,
    messages: [],
    typing: false,
    typingTextKey: null,
    draft: '',
    firstVisit: true,
    consent: false,
    statusPill: null,
    uploadSheet: false,
    uploadPhase: 'idle',
    uploadPct: 0,
    homeBadge: false,
    pushToast: null,
    requests: [],
    notifAfter: readStoredNotifAfter(),
    rehydrated: false,

    officerCases: [],
    queueFilter: 'all',
    selectedCaseId: null,
    officerReason: '',
    caseDecision: null,
    showCopilot: true,
    copilots: {},
    copilotDraft: '',
    draftNotification: '',
    draftReady: false,
  };
}

export const useAppStore = create<AppState>()((set, get) => {
  async function consumeStream(stream: AsyncGenerator<SseEvent>): Promise<void> {
    try {
      for await (const event of stream) {
        applyEvent(event);
      }
    } catch {
      set({ typing: false, typingTextKey: null });
      const t = dictionaryFor(get().locale);
      set((s) => ({
        messages: [
          ...s.messages,
          { id: localId(), kind: 'agent', text: { kind: 'verbatim', text: t.chat.errorFallback } },
        ],
      }));
    }
  }

  function applyEvent(event: SseEvent): void {
    if (event.type === 'status') {
      set({ typing: true, typingTextKey: event.key });
    } else if (event.type === 'stage') {
      set({
        stage: event.stage as ChatStage,
        product: event.slots.product,
        amount: event.slots.amount,
        tenor: event.slots.tenor,
      });
    } else if (event.type === 'message') {
      set((s) => ({ messages: [...s.messages, event.message] }));
    } else if (event.type === 'card') {
      set((s) => ({
        messages: [
          ...s.messages,
          { id: event.messageId, kind: 'card', verdict: event.verdict, snapshotHash: event.snapshotHash },
        ],
        stage: 'assessed',
        typing: false,
        typingTextKey: null,
      }));
    } else if (event.type === 'done') {
      set({ typing: false, typingTextKey: null });
    } else if (event.type === 'error') {
      const t = dictionaryFor(get().locale);
      set((s) => ({
        typing: false,
        typingTextKey: null,
        messages: [
          ...s.messages,
          { id: localId(), kind: 'agent', text: { kind: 'verbatim', text: t.chat.errorFallback } },
        ],
      }));
    }
  }

  function applyDecisionMessage(
    decisionType: DecisionType,
    statusPill: StatusPill,
    message: ChatMessage,
  ): void {
    set((s) => ({
      messages: s.messages.some((m) => m.id === message.id) ? s.messages : [...s.messages, message],
      statusPill,
      homeBadge: true,
      pushToast: { type: decisionType },
    }));
    if (decisionType === 'docs') {
      later(() => set({ uploadSheet: true, uploadPhase: 'idle', uploadPct: 0 }), 400);
    }
  }

  return {
    ...createInitialState(),

    toggleLocale: () => {
      const next: Locale = get().locale === 'en' ? 'ar' : 'en';
      client.setLocale(next);
      set({ locale: next });
    },

    // ---------- chat orchestration ----------

    startNewRequest: () => {
      clearPendingTimers();
      set({
        stage: 'product',
        firstVisit: false,
        product: null,
        amount: null,
        tenor: null,
        messages: [],
        typing: false,
        typingTextKey: null,
        statusPill: null,
        uploadSheet: false,
        uploadPhase: 'idle',
        uploadPct: 0,
        draft: '',
        sessionId: null,
        rehydrated: true,
      });
      void (async () => {
        const res = await client.createSession();
        writeStoredSession(res.sessionId);
        set({ sessionId: res.sessionId, stage: res.stage as ChatStage, messages: [res.message] });
      })();
    },

    chooseProduct: (product: Product) => {
      const sid = get().sessionId;
      if (sid === null) return;
      void consumeStream(streamSse(`/chat/${sid}/quick-reply`, { slot: 'product', value: product }));
    },

    chooseAmount: (amount: number) => {
      const sid = get().sessionId;
      if (sid === null) return;
      void consumeStream(streamSse(`/chat/${sid}/quick-reply`, { slot: 'amount', value: String(amount) }));
    },

    chooseTenor: (tenor: number) => {
      const sid = get().sessionId;
      if (sid === null) return;
      void consumeStream(streamSse(`/chat/${sid}/quick-reply`, { slot: 'tenor', value: String(tenor) }));
    },

    setDraft: (value: string) => set({ draft: value }),

    sendDraft: () => {
      const text = get().draft.trim();
      if (text === '') return;
      const sid = get().sessionId;
      if (sid === null) return;
      set({ draft: '' });
      void consumeStream(streamSse(`/chat/${sid}/message`, { text }));
    },

    tryDifferentAmount: () => {
      set((s) => ({
        messages: [...s.messages, { id: localId(), kind: 'agent', text: { kind: 'agentTryDifferentAmount' } }],
        stage: 'amount',
      }));
    },

    toggleConsent: () => set((s) => ({ consent: !s.consent })),

    // ---------- upload ----------

    openUpload: () => set({ uploadSheet: true, uploadPhase: 'idle', uploadPct: 0 }),

    closeUpload: () => {
      if (get().uploadPhase !== 'busy') set({ uploadSheet: false });
    },

    doUpload: () => {
      set({ uploadPhase: 'busy', uploadPct: 0 });
      const ticks = [15, 38, 61, 84, 100];
      ticks.forEach((pct, i) => later(() => set({ uploadPct: pct }), 220 * (i + 1)));
      later(() => {
        set({ uploadSheet: false, uploadPhase: 'idle' });
        const sid = get().sessionId;
        if (sid === null) return;
        void consumeStream(streamSse(`/chat/${sid}/documents`, { docType: 'salaryCertificate' }));
      }, 220 * 5 + 180);
    },

    // ---------- submit ----------

    submit: (_verdict: Verdict, snapshotHash: string, forced: boolean) => {
      const { sessionId, messages } = get();
      if (sessionId === null) return;
      const card = messages.find((m) => m.kind === 'card' && m.snapshotHash === snapshotHash);
      if (card === undefined || card.kind !== 'card') return;
      void (async () => {
        const res = await client.submitRequest(sessionId, card.id, forced);
        set((s) => ({
          requests: [res.request, ...s.requests.filter((r) => r.id !== res.request.id)],
          statusPill: 'review',
          stage: 'submitted',
          messages: [...s.messages, ...res.messages],
        }));
      })();
    },

    rehydrateChat: () => {
      const sid = get().sessionId ?? readStoredSession();
      // Guard on a dedicated flag, not messages.length: a notification poll can push
      // a bubble before this resolves, and inferring "already loaded" from the message
      // count would then skip restoring the preceding conversation.
      if (sid === null || get().rehydrated) return;
      set({ rehydrated: true });
      void (async () => {
        try {
          const res = await client.getMessages(sid);
          set({
            sessionId: sid,
            messages: res.messages,
            stage: res.stage as ChatStage,
            product: res.slots.product,
            amount: res.slots.amount,
            tenor: res.slots.tenor,
          });
        } catch {
          writeStoredSession(null);
        }
      })();
    },

    loadRequests: () => {
      void (async () => {
        const requests = await client.listRequests();
        set({ requests });
      })();
    },

    pollNotifications: () => {
      void (async () => {
        let notes: NotificationDTO[];
        try {
          notes = await client.pollNotifications(get().notifAfter);
        } catch {
          return;
        }
        if (notes.length === 0) return;
        const activeSession = get().sessionId;
        for (const note of notes) {
          if (note.sessionId === activeSession) {
            // Decision for the thread on screen: append the bubble and flip the pill.
            applyDecisionMessage(note.decisionType, note.statusPill as StatusPill, note.message);
          } else {
            // Decision for another request: surface awareness (badge + toast) without
            // injecting the bubble into the wrong thread. The requests list refreshes
            // below regardless.
            set({ homeBadge: true, pushToast: { type: note.decisionType } });
          }
        }
        const nextAfter = notes[notes.length - 1]?.seq ?? get().notifAfter;
        writeStoredNotifAfter(nextAfter);
        set({ notifAfter: nextAfter });
        get().loadRequests();
      })();
    },

    // ---------- officer ----------

    setQueueFilter: (filter: QueueFilter) => set({ queueFilter: filter }),

    loadQueue: () => {
      void (async () => {
        const officerCases = await client.getQueue('all');
        set({ officerCases });
      })();
    },

    openCase: (id: string) => {
      const t = dictionaryFor(get().locale);
      set((s) => ({
        selectedCaseId: id,
        officerReason: '',
        caseDecision: null,
        draftReady: false,
        draftNotification: '',
        copilotDraft: '',
        showCopilot: true,
        copilots: s.copilots[id]
          ? s.copilots
          : { ...s.copilots, [id]: [{ role: 'agent', text: t.copilot.seedMessage(id) }] },
      }));
      void (async () => {
        const officerCase = await client.getCase(id);
        set((s) => ({ officerCases: upsertCase(s.officerCases, officerCase) }));
      })();
    },

    backToQueue: () => set({ selectedCaseId: null }),

    toggleCopilot: () => set((s) => ({ showCopilot: !s.showCopilot })),

    setOfficerReason: (reason: string) => set({ officerReason: reason }),

    decide: (type: DecisionType) => {
      const { officerReason, selectedCaseId } = get();
      const reason = officerReason.trim();
      if (reason === '' || selectedCaseId === null) return;
      void (async () => {
        const res = await client.stageDecision(selectedCaseId, type, reason);
        set({ caseDecision: { type, reason }, draftNotification: res.draft, draftReady: true });
      })();
    },

    editDraft: (text: string) => set({ draftNotification: text }),

    setCopilotDraft: (value: string) => set({ copilotDraft: value }),

    copilotSend: () => {
      const question = get().copilotDraft.trim();
      const id = get().selectedCaseId;
      if (question === '' || id === null) return;
      set((s) => ({
        copilotDraft: '',
        copilots: {
          ...s.copilots,
          [id]: [...(s.copilots[id] ?? []), { role: 'customer', text: question }],
        },
      }));
      void (async () => {
        const res = await client.copilot(id, question);
        set((s) => ({
          copilots: {
            ...s.copilots,
            [id]: [...(s.copilots[id] ?? []), { role: 'agent', text: res.answer }],
          },
        }));
      })();
    },

    confirmSend: () => {
      const { selectedCaseId, caseDecision, draftNotification } = get();
      if (selectedCaseId === null || caseDecision === null) return;
      void (async () => {
        const res = await client.confirmSend(
          selectedCaseId,
          caseDecision.type,
          caseDecision.reason,
          draftNotification,
        );
        set((s) => ({ officerCases: s.officerCases.map((c) => (c.id === res.case.id ? res.case : c)) }));
        if (res.request !== null && res.message !== null) {
          const updatedRequest = res.request;
          set((s) => ({
            requests: s.requests.map((r) => (r.id === updatedRequest.id ? updatedRequest : r)),
          }));
          applyDecisionMessage(res.message.decisionType, decisionTypeToPill(res.message.decisionType), res.message);
          if (res.notificationSeq !== null) {
            writeStoredNotifAfter(res.notificationSeq);
            set({ notifAfter: res.notificationSeq });
          }
        }
      })();
    },

    openPush: () => set({ pushToast: null, homeBadge: false }),
  };
});

export function resetAppStoreForTests(): void {
  clearPendingTimers();
  localSeq = 0;
  useAppStore.setState(createInitialState());
}
