// Pure domain types for the Loan Assistant. No natural-language text lives
// here — only structured, typed data. The i18n layer renders every string.

export type Product = 'personal' | 'car' | 'card';

export type VerdictStatus = 'eligible' | 'needsInfo' | 'ineligible';

export type Confidence = 'normal' | 'low';

export type SimahGrade = 'fair' | 'good' | 'excellent';

export interface DtiRuleResult {
  rule: 'dti';
  pass: boolean;
  valuePct: number;
  reqPct: number;
}

export interface SalaryTenureRuleResult {
  rule: 'salaryTenure';
  pass: boolean;
  valueMonths: number;
  reqMonths: number;
}

export interface SimahRuleResult {
  rule: 'simah';
  pass: boolean;
  value: SimahGrade;
  req: SimahGrade;
}

export interface IncomeVerifiedRuleResult {
  rule: 'incomeVerified';
  pass: boolean | null;
  onFile: boolean;
}

export type RuleResult =
  | DtiRuleResult
  | SalaryTenureRuleResult
  | SimahRuleResult
  | IncomeVerifiedRuleResult;

export type MissingDocument = 'salaryCertificate';

export interface VerdictImprovement {
  reductionAmount: number;
  targetDtiPct: number;
}

export interface Verdict {
  status: VerdictStatus;
  min: number | null;
  max: number | null;
  installment: number | null;
  tenor: number | null;
  confidence: Confidence;
  reasons: RuleResult[];
  improvement: VerdictImprovement | null;
  missing: MissingDocument | null;
}

export type DecisionType = 'approve' | 'decline' | 'docs';

export type RequestStatus = 'under_review' | 'approved' | 'declined' | 'needs_docs';

// A message descriptor: either a translation-key + structured params (so it
// re-renders correctly on locale switch) or free/frozen text ("verbatim") for
// customer-typed input, officer-authored notes, and historical seed data.
export type LocalizedText =
  | { kind: 'verbatim'; text: string }
  | { kind: 'agentGreeting' }
  | { kind: 'agentAskAmount'; product: Product }
  | { kind: 'agentAskTenor' }
  | { kind: 'agentTryDifferentAmount' }
  | { kind: 'agentDraftFallbackAmount' }
  | { kind: 'agentDraftFallbackProduct' }
  | { kind: 'agentDraftFallbackOther' }
  | { kind: 'agentSubmittedFollowup' }
  | { kind: 'systemDocReceived' }
  | { kind: 'systemRequestSent'; requestId: string; time: string }
  | { kind: 'customerChoseProduct'; product: Product }
  | { kind: 'customerChoseAmount'; amount: number }
  | { kind: 'customerChoseTenor'; months: number }
  | {
      kind: 'briefEligible';
      product: Product;
      amount: number;
      min: number;
      max: number;
      lowConfidence: boolean;
    }
  | { kind: 'briefNeedsInfo'; product: Product; amount: number }
  | { kind: 'briefIneligible'; product: Product; amount: number };

export interface TranscriptEntry {
  role: 'agent' | 'customer';
  text: LocalizedText;
}

export interface AgentMessage {
  id: string;
  kind: 'agent';
  text: LocalizedText;
}

export interface CustomerMessage {
  id: string;
  kind: 'customer';
  text: LocalizedText;
}

export interface SystemMessage {
  id: string;
  kind: 'system';
  text: LocalizedText;
}

export interface CardMessage {
  id: string;
  kind: 'card';
  verdict: Verdict;
  snapshotHash: string;
}

export interface DecisionMessage {
  id: string;
  kind: 'decision';
  decisionType: DecisionType;
  officer: string;
  reason: string;
  amount: number;
  tenor: number | null;
  body: string;
}

export type ChatMessage =
  | AgentMessage
  | CustomerMessage
  | SystemMessage
  | CardMessage
  | DecisionMessage;

// Plain `Omit` collapses discriminated unions down to their shared keys
// (via `keyof`), dropping variant-specific fields. This distributes the
// omission over each union member individually.
export type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

export type NewChatMessage = DistributiveOmit<ChatMessage, 'id'>;

export interface RequestDecision {
  type: DecisionType;
  reason: string;
  amount: number;
  officer: string;
  text: string;
}

export interface LoanRequest {
  id: string;
  caseId: string;
  product: Product;
  amount: number;
  tenor: number | null;
  verdict: Verdict;
  snapshotHash: string;
  status: RequestStatus;
  date: string;
  forced: boolean;
  transcript: TranscriptEntry[];
  hasDocs: boolean;
  decision: RequestDecision | null;
}

export interface OfficerCase {
  id: string;
  ref: string;
  product: Product;
  amount: number;
  ai: VerdictStatus;
  conf: Confidence;
  wait: string;
  flagged: boolean;
  needsDocs: boolean;
  verdict: Verdict;
  snapshotHash: string;
  transcript: TranscriptEntry[];
  hasDocs: boolean;
  brief: LocalizedText;
  reqId: string | null;
  isCustomer: boolean;
  sent: boolean;
  decisionType: DecisionType | null;
}

export interface TimelineStep {
  id: 'preAssessed' | 'submitted' | 'underReview' | 'decision';
  state: 'done' | 'active' | 'pending';
  detail: TimelineDetail;
}

export type TimelineDetail =
  | { kind: 'fixed' }
  | { kind: 'date'; date: string }
  | { kind: 'reviewStatus'; withOfficer: boolean }
  | { kind: 'decisionStatus'; decided: boolean; type: DecisionType | null };

export interface CopilotMsg {
  role: 'agent' | 'customer';
  text: string;
}
