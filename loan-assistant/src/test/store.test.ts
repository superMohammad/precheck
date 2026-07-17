import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { resetAppStoreForTests, useAppStore } from '../store/useAppStore';
import * as client from '../api/client';
import type { CardMessage, DecisionMessage, LoanRequest, OfficerCase } from '../domain/types';

// A mock stub server: streamSse yields canned SSE sequences derived from the
// request, mirroring the real backend so the store's event handling is exercised
// end to end. Hoisted so the vi.mock factory can reference it.
const stub = vi.hoisted(() => {
  const session = { product: '', amount: 0, tenor: 0, uploaded: false };
  let seq = 0;
  const id = (): string => `m-${(seq += 1)}`;

  function assess(): Record<string, unknown>[] {
    const amount = session.amount;
    const months = session.tenor || 24;
    let verdict: Record<string, unknown>;
    if (session.product === 'personal') {
      verdict = {
        status: 'eligible',
        min: Math.round((amount * 0.9) / 100) * 100,
        max: Math.round((amount * 1.1) / 100) * 100,
        installment: Math.round((amount * (1 + 0.055 * (months / 12))) / months),
        tenor: months,
        confidence: 'normal',
        reasons: [{ rule: 'dti', pass: true, valuePct: 25, reqPct: 45 }],
        improvement: null,
        missing: null,
      };
    } else if (session.product === 'card') {
      verdict = {
        status: 'ineligible',
        min: null,
        max: null,
        installment: null,
        tenor: null,
        confidence: 'normal',
        reasons: [{ rule: 'dti', pass: false, valuePct: 52, reqPct: 45 }],
        improvement: { reductionAmount: 2400, targetDtiPct: 42 },
        missing: null,
      };
    } else if (session.uploaded) {
      verdict = {
        status: 'eligible',
        min: Math.round((amount * 0.9) / 100) * 100,
        max: Math.round((amount * 1.1) / 100) * 100,
        installment: Math.round((amount * (1 + 0.055 * (months / 12))) / months),
        tenor: months,
        confidence: 'low',
        reasons: [{ rule: 'incomeVerified', pass: true, onFile: true }],
        improvement: null,
        missing: null,
      };
    } else {
      verdict = {
        status: 'needsInfo',
        min: null,
        max: null,
        installment: null,
        tenor: null,
        confidence: 'normal',
        reasons: [{ rule: 'incomeVerified', pass: null, onFile: false }],
        improvement: null,
        missing: 'salaryCertificate',
      };
    }
    return [
      { event: 'status', key: 'salary' },
      { event: 'status', key: 'balances' },
      { event: 'status', key: 'rules' },
      { event: 'card', verdict, snapshotHash: '0xABC…DEF', messageId: id() },
      { event: 'done' },
    ];
  }

  function computeEvents(path: string, body: Record<string, unknown>): Record<string, unknown>[] {
    if (path.includes('/quick-reply')) {
      const slot = body.slot as string;
      const value = body.value as string;
      if (slot === 'product') {
        session.product = value;
        return [
          { event: 'message', message: { id: id(), kind: 'customer', text: { kind: 'customerChoseProduct', product: value } } },
          { event: 'message', message: { id: id(), kind: 'agent', text: { kind: 'agentAskAmount', product: value } } },
          { event: 'stage', stage: 'amount', slots: { product: value, amount: null, tenor: null } },
          { event: 'done' },
        ];
      }
      if (slot === 'amount') {
        session.amount = Number(value);
        const customer = { event: 'message', message: { id: id(), kind: 'customer', text: { kind: 'customerChoseAmount', amount: Number(value) } } };
        if (session.product === 'card') return [customer, ...assess()];
        return [
          customer,
          { event: 'message', message: { id: id(), kind: 'agent', text: { kind: 'agentAskTenor' } } },
          { event: 'stage', stage: 'tenor', slots: { product: session.product, amount: Number(value), tenor: null } },
          { event: 'done' },
        ];
      }
      if (slot === 'tenor') {
        session.tenor = Number(value);
        return [
          { event: 'message', message: { id: id(), kind: 'customer', text: { kind: 'customerChoseTenor', months: Number(value) } } },
          ...assess(),
        ];
      }
    }
    if (path.includes('/documents')) {
      session.uploaded = true;
      return [
        { event: 'message', message: { id: id(), kind: 'system', text: { kind: 'systemDocReceived' } } },
        { event: 'status', key: 'docReassess' },
        ...assess(),
      ];
    }
    return [{ event: 'done' }];
  }

  async function* streamSse(path: string, body: Record<string, unknown>): AsyncGenerator<Record<string, unknown>> {
    for (const raw of computeEvents(path, body)) {
      await new Promise((r) => setTimeout(r, 1));
      // Map the wire {event,...} into the store's SseEvent {type,...} shape.
      const { event, ...rest } = raw as { event: string };
      yield { type: event, ...rest } as unknown as Record<string, unknown>;
    }
  }

  function reset(): void {
    session.product = '';
    session.amount = 0;
    session.tenor = 0;
    session.uploaded = false;
    seq = 0;
  }

  return { streamSse, reset };
});

vi.mock('../api/sse', () => ({ streamSse: stub.streamSse }));
vi.mock('../api/client', () => ({
  setLocale: vi.fn(),
  setPersona: vi.fn(),
  createSession: vi.fn(),
  getMessages: vi.fn(),
  submitRequest: vi.fn(),
  listRequests: vi.fn(),
  getQueue: vi.fn(),
  getCase: vi.fn(),
  stageDecision: vi.fn(),
  confirmSend: vi.fn(),
  copilot: vi.fn(),
  pollNotifications: vi.fn(),
  ApiError: class ApiError extends Error {},
}));

// The store persists sessionId / notifAfter to localStorage; provide an in-memory
// stand-in since store tests run in the node environment (no DOM).
class MemoryStorage {
  private store: Record<string, string> = {};
  getItem(key: string): string | null {
    return key in this.store ? this.store[key]! : null;
  }
  setItem(key: string, value: string): void {
    this.store[key] = value;
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  clear(): void {
    this.store = {};
  }
}
const memoryStorage = new MemoryStorage();
vi.stubGlobal('localStorage', memoryStorage);

const GREETING = { id: 'g-1', kind: 'agent' as const, text: { kind: 'agentGreeting' as const } };

function makeRequest(status: LoanRequest['status']): LoanRequest {
  return {
    id: '#4821',
    caseId: 'C-4821',
    product: 'personal',
    amount: 20000,
    tenor: 24,
    verdict: { status: 'eligible', min: 18000, max: 22000, installment: 925, tenor: 24, confidence: 'normal', reasons: [], improvement: null, missing: null },
    snapshotHash: '0xABC…DEF',
    status,
    date: '16 Jul 2026, 14:30',
    forced: false,
    transcript: [],
    hasDocs: false,
    decision: null,
  };
}

function seedCase(id: string): OfficerCase {
  return {
    id,
    ref: 'CUST·4471 (you)',
    product: 'personal',
    amount: 20000,
    ai: 'eligible',
    conf: 'normal',
    wait: '5m',
    flagged: false,
    needsDocs: false,
    verdict: makeRequest('under_review').verdict,
    snapshotHash: '0xABC…DEF',
    transcript: [],
    hasDocs: false,
    brief: { kind: 'verbatim', text: 'brief' },
    reqId: '#4821',
    isCustomer: true,
    sent: false,
    decisionType: null,
  };
}

async function flush(): Promise<void> {
  await vi.advanceTimersByTimeAsync(30);
}

beforeEach(() => {
  vi.useFakeTimers();
  stub.reset();
  memoryStorage.clear();
  resetAppStoreForTests();
  (client.createSession as Mock).mockResolvedValue({ sessionId: 's-1', stage: 'product', message: GREETING });
  (client.getMessages as Mock).mockResolvedValue({
    sessionId: 's-1',
    stage: 'assessed',
    slots: { product: 'personal', amount: 20000, tenor: 24 },
    messages: [GREETING, { id: 'restored-1', kind: 'agent', text: { kind: 'agentAskAmount', product: 'personal' } }],
  });
  (client.listRequests as Mock).mockResolvedValue([]);
  (client.pollNotifications as Mock).mockResolvedValue([]);
  (client.getQueue as Mock).mockResolvedValue([]);
  (client.getCase as Mock).mockResolvedValue(seedCase('C-4817'));
  (client.stageDecision as Mock).mockResolvedValue({ draft: 'DRAFT BODY' });
  (client.submitRequest as Mock).mockResolvedValue({
    request: makeRequest('under_review'),
    messages: [
      { id: 'sys-1', kind: 'system', text: { kind: 'systemRequestSent', requestId: '#4821', time: '14:30' } },
      { id: 'af-1', kind: 'agent', text: { kind: 'agentSubmittedFollowup' } },
    ],
  });
  (client.confirmSend as Mock).mockImplementation(async (caseId: string, type: string, reason: string, body: string) => ({
    case: { ...seedCase(caseId), sent: true, decisionType: type },
    request: { ...makeRequest('approved'), decision: { type, reason, amount: 22000, officer: 'L. Nassar', text: body } },
    message: { id: 'dm-1', kind: 'decision', decisionType: type, officer: 'L. NASSAR', reason, amount: 22000, tenor: 24, body },
    notificationSeq: 1,
  }));
});

afterEach(() => {
  vi.useRealTimers();
});

function lastMessage() {
  const messages = useAppStore.getState().messages;
  const message = messages[messages.length - 1];
  if (!message) throw new Error('expected at least one message');
  return message;
}

async function runToCard(product: 'personal' | 'car' | 'card', amount: number, tenor: number | null): Promise<void> {
  useAppStore.getState().startNewRequest();
  await flush();
  useAppStore.getState().chooseProduct(product);
  await flush();
  useAppStore.getState().chooseAmount(amount);
  await flush();
  if (tenor !== null) {
    useAppStore.getState().chooseTenor(tenor);
    await flush();
  }
}

describe('chat happy path', () => {
  it('walks product -> amount -> tenor -> assessment and produces an eligible card', async () => {
    await runToCard('personal', 20000, 24);
    expect(useAppStore.getState().stage).toBe('assessed');
    expect(useAppStore.getState().typing).toBe(false);
    const card = lastMessage() as CardMessage;
    expect(card.kind).toBe('card');
    expect(card.verdict.status).toBe('eligible');
    expect(card.verdict.min).toBe(18000);
    expect(card.verdict.max).toBe(22000);
    expect(card.verdict.installment).toBe(925);
  });

  it('skips the tenor question for the card product', async () => {
    await runToCard('card', 8000, null);
    expect(useAppStore.getState().stage).toBe('assessed');
    const card = lastMessage() as CardMessage;
    expect(card.verdict.status).toBe('ineligible');
    expect(useAppStore.getState().tenor).toBeNull();
  });
});

describe('upload flow', () => {
  it('produces a low-confidence eligible card after upload', async () => {
    await runToCard('car', 20000, 48);
    expect((lastMessage() as CardMessage).verdict.status).toBe('needsInfo');

    useAppStore.getState().openUpload();
    useAppStore.getState().doUpload();
    await vi.advanceTimersByTimeAsync(2000);

    const card = lastMessage() as CardMessage;
    expect(card.verdict.status).toBe('eligible');
    expect(card.verdict.confidence).toBe('low');
    expect(useAppStore.getState().uploadSheet).toBe(false);
  });
});

describe('submit', () => {
  it('creates request #4821 from the assessed card', async () => {
    await runToCard('personal', 20000, 24);
    const card = lastMessage() as CardMessage;
    useAppStore.getState().submit(card.verdict, card.snapshotHash, false);
    await flush();

    const state = useAppStore.getState();
    expect(state.requests).toHaveLength(1);
    expect(state.requests[0]?.id).toBe('#4821');
    expect(state.requests[0]?.caseId).toBe('C-4821');
    expect(state.statusPill).toBe('review');
    expect(state.stage).toBe('submitted');
  });
});

describe('officer decide + confirmSend', () => {
  it('blocks decide() when the reason is empty (no API call, no staged decision)', async () => {
    useAppStore.getState().openCase('C-4817');
    await flush();
    useAppStore.getState().decide('approve');
    await flush();
    expect(client.stageDecision as Mock).not.toHaveBeenCalled();
    expect(useAppStore.getState().draftReady).toBe(false);
    expect(useAppStore.getState().caseDecision).toBeNull();

    useAppStore.getState().setOfficerReason('Income verified, DTI within limit');
    useAppStore.getState().decide('approve');
    await flush();
    expect(useAppStore.getState().draftReady).toBe(true);
    expect(useAppStore.getState().caseDecision?.type).toBe('approve');
    expect(useAppStore.getState().draftNotification).toBe('DRAFT BODY');
  });

  it('confirmSend("approve") reflects into request, pill, toast and decision bubble with the edited body', async () => {
    await runToCard('personal', 20000, 24);
    const card = lastMessage() as CardMessage;
    useAppStore.getState().submit(card.verdict, card.snapshotHash, false);
    await flush();

    useAppStore.getState().openCase('C-4821');
    await flush();
    useAppStore.getState().setOfficerReason('Profile is clean.');
    useAppStore.getState().decide('approve');
    await flush();
    useAppStore.getState().editDraft('EDITED NOTIFICATION BODY');
    useAppStore.getState().confirmSend();
    await flush();

    const state = useAppStore.getState();
    expect(state.requests[0]?.status).toBe('approved');
    expect(state.requests[0]?.decision?.text).toBe('EDITED NOTIFICATION BODY');
    expect(state.statusPill).toBe('approved');
    expect(state.pushToast).toEqual({ type: 'approve' });
    const decisionMsg = lastMessage() as DecisionMessage;
    expect(decisionMsg.kind).toBe('decision');
    expect(decisionMsg.body).toBe('EDITED NOTIFICATION BODY');
  });

  it('confirmSend("docs") reopens the upload sheet after 400ms', async () => {
    await runToCard('personal', 20000, 24);
    const card = lastMessage() as CardMessage;
    useAppStore.getState().submit(card.verdict, card.snapshotHash, false);
    await flush();

    useAppStore.getState().openCase('C-4821');
    await flush();
    useAppStore.getState().setOfficerReason('Need salary certificate.');
    useAppStore.getState().decide('docs');
    await flush();
    useAppStore.getState().confirmSend();
    await flush();

    expect(useAppStore.getState().uploadSheet).toBe(false);
    await vi.advanceTimersByTimeAsync(400);
    expect(useAppStore.getState().uploadSheet).toBe(true);
  });
});

function decisionNote(seq: number, sessionId: string): {
  seq: number;
  requestId: string;
  sessionId: string;
  decisionType: 'approve';
  statusPill: string;
  message: DecisionMessage;
} {
  return {
    seq,
    requestId: '#4821',
    sessionId,
    decisionType: 'approve',
    statusPill: 'approved',
    message: { id: `dm-${seq}`, kind: 'decision', decisionType: 'approve', officer: 'L. NASSAR', reason: 'ok', amount: 22000, tenor: 24, body: 'Approved.' },
  };
}

describe('notification scoping + persistence', () => {
  it('applies a decision bubble only when the note matches the active session', async () => {
    useAppStore.setState({ sessionId: 's-1', messages: [GREETING], statusPill: null });
    (client.pollNotifications as Mock).mockResolvedValue([decisionNote(7, 's-1')]);

    useAppStore.getState().pollNotifications();
    await flush();

    const state = useAppStore.getState();
    expect(state.messages.some((m) => m.id === 'dm-7')).toBe(true);
    expect(state.statusPill).toBe('approved');
    expect(state.notifAfter).toBe(7);
  });

  it('does not inject the bubble or flip the pill for another session (badge + toast only)', async () => {
    useAppStore.setState({ sessionId: 's-1', messages: [GREETING], statusPill: null });
    (client.pollNotifications as Mock).mockResolvedValue([decisionNote(9, 'other-session')]);

    useAppStore.getState().pollNotifications();
    await flush();

    const state = useAppStore.getState();
    expect(state.messages.some((m) => m.id === 'dm-9')).toBe(false);
    expect(state.statusPill).toBeNull();
    expect(state.homeBadge).toBe(true);
    expect(state.pushToast).toEqual({ type: 'approve' });
    expect(state.notifAfter).toBe(9);
  });

  it('persists notifAfter so a reload does not replay history', async () => {
    useAppStore.setState({ sessionId: 's-1' });
    (client.pollNotifications as Mock).mockResolvedValue([decisionNote(12, 's-1')]);
    useAppStore.getState().pollNotifications();
    await flush();

    expect(memoryStorage.getItem('loan.notifAfter')).toBe('12');
    // Simulate a hard refresh: a fresh store reads the persisted seq.
    resetAppStoreForTests();
    expect(useAppStore.getState().notifAfter).toBe(12);
  });
});

describe('rehydrateChat', () => {
  it('restores the server thread even when a poll already pushed a bubble', async () => {
    // A poll bubble landed before rehydration ran; messages is already non-empty.
    useAppStore.setState({ sessionId: 's-1', messages: [decisionNote(3, 's-1').message], rehydrated: false });

    useAppStore.getState().rehydrateChat();
    await flush();

    const messages = useAppStore.getState().messages;
    expect(messages.some((m) => m.id === 'restored-1')).toBe(true);
    expect(useAppStore.getState().rehydrated).toBe(true);
    expect(client.getMessages as Mock).toHaveBeenCalledWith('s-1');
  });
});
