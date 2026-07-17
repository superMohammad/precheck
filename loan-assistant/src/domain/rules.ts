import type {
  Confidence,
  DecisionType,
  LoanRequest,
  OfficerCase,
  RequestStatus,
  TimelineStep,
  Verdict,
  VerdictStatus,
} from './types';

// Verdicts are produced solely by the server's deterministic engine now; the
// former in-browser `buildVerdict` simulation has been removed. Everything below
// is pure presentation/derivation used by the screens.

// ---------- shared tone/icon mapping (colors come from the caller's tokens) ----------

export type StatusTone = 'ok' | 'warn' | 'danger' | 'neutral';

export function statusTone(status: VerdictStatus): StatusTone {
  if (status === 'eligible') return 'ok';
  if (status === 'needsInfo') return 'warn';
  return 'danger';
}

export function statusIcon(status: VerdictStatus): string {
  if (status === 'eligible') return '✓';
  if (status === 'needsInfo') return '!';
  return '✕';
}

export function reasonTone(pass: boolean | null): StatusTone {
  if (pass === true) return 'ok';
  if (pass === false) return 'danger';
  return 'neutral';
}

export function reasonSymbol(pass: boolean | null): string {
  if (pass === true) return '✓';
  if (pass === false) return '✕';
  return '•';
}

export type CtaAction = 'submit' | 'upload' | 'submitForced';

export interface CardCta {
  action: CtaAction;
  variant: 'primary' | 'dangerOutline';
}

export function ctaFor(status: VerdictStatus): CardCta {
  if (status === 'eligible') return { action: 'submit', variant: 'primary' };
  if (status === 'needsInfo') return { action: 'upload', variant: 'primary' };
  return { action: 'submitForced', variant: 'dangerOutline' };
}

export function requestChipTone(status: RequestStatus): StatusTone {
  if (status === 'approved') return 'ok';
  if (status === 'declined') return 'danger';
  if (status === 'needs_docs') return 'warn';
  return 'neutral';
}

export type StatusPill = 'review' | 'approved' | 'declined' | 'docs';

export function pillTone(pill: StatusPill): StatusTone {
  if (pill === 'approved') return 'ok';
  if (pill === 'declined') return 'danger';
  if (pill === 'docs') return 'warn';
  return 'neutral';
}

export function decisionTypeToRequestStatus(type: DecisionType): RequestStatus {
  if (type === 'approve') return 'approved';
  if (type === 'decline') return 'declined';
  return 'needs_docs';
}

export function decisionTypeToPill(type: DecisionType): StatusPill {
  if (type === 'approve') return 'approved';
  if (type === 'decline') return 'declined';
  return 'docs';
}

// ---------- duration formatting ----------

export interface DurationParts {
  years: number;
  months: number;
}

export function splitMonths(totalMonths: number): DurationParts {
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return { years, months };
}

// ---------- confidence-aware flagging ----------

export function isFlagged(confidence: Confidence, status: VerdictStatus): boolean {
  return confidence === 'low' || status !== 'eligible';
}

// ---------- timeline (ported from timelineFor, lines 1026-1046) ----------

export function timelineFor(request: LoanRequest): TimelineStep[] {
  const current =
    request.status === 'under_review'
      ? 2
      : request.status === 'approved' || request.status === 'declined' || request.status === 'needs_docs'
        ? 3
        : 1;

  const decisionType: DecisionType | null = request.decision ? request.decision.type : null;

  const steps: TimelineStep[] = [
    { id: 'preAssessed', state: stateFor(0, current), detail: { kind: 'fixed' } },
    { id: 'submitted', state: stateFor(1, current), detail: { kind: 'date', date: request.date } },
    {
      id: 'underReview',
      state: stateFor(2, current),
      detail: { kind: 'reviewStatus', withOfficer: current >= 2 },
    },
    {
      id: 'decision',
      state: stateFor(3, current),
      detail: { kind: 'decisionStatus', decided: current >= 3, type: decisionType },
    },
  ];
  return steps;
}

function stateFor(index: number, current: number): 'done' | 'active' | 'pending' {
  if (index < current) return 'done';
  if (index === current) return 'active';
  return 'pending';
}

// ---------- officer queue filter + sort (lines 1103-1104) ----------

export type QueueFilter = 'all' | 'flagged' | 'needs';

export function filterQueue(cases: OfficerCase[], filter: QueueFilter): OfficerCase[] {
  if (filter === 'all') return cases;
  if (filter === 'flagged') return cases.filter((c) => c.flagged);
  return cases.filter((c) => c.needsDocs);
}

export function sortQueueLowFirst(cases: OfficerCase[]): OfficerCase[] {
  return [...cases].sort((a, b) => {
    const aRank = a.conf === 'low' ? 0 : 1;
    const bRank = b.conf === 'low' ? 0 : 1;
    return aRank - bRank;
  });
}

export function viewQueue(cases: OfficerCase[], filter: QueueFilter): OfficerCase[] {
  return sortQueueLowFirst(filterQueue(cases, filter));
}

// ---------- product display helper (data, not text) ----------

export function hasVerifiedIncome(verdict: Verdict): boolean {
  return verdict.reasons.some((r) => r.rule === 'incomeVerified' && r.pass === true);
}
