// Wire DTOs and the SSE event union. Domain shapes (ChatMessage, Verdict,
// OfficerCase, LoanRequest) are reused from domain/types — the server speaks the
// same camelCase contract, so there is one source of truth for them.

import type {
  ChatMessage,
  DecisionMessage,
  DecisionType,
  LoanRequest,
  OfficerCase,
  Product,
  Verdict,
} from '../domain/types';

export type StatusKey = 'salary' | 'balances' | 'rules' | 'docReassess';
export type WireStage = 'product' | 'amount' | 'tenor' | 'assessing' | 'assessed' | 'submitted';

export interface Slots {
  product: Product | null;
  amount: number | null;
  tenor: number | null;
}

// The typed SSE stream the reader yields (server `event`/`data` mapped to `type`).
export type SseEvent =
  | { type: 'status'; key: StatusKey }
  | { type: 'stage'; stage: WireStage; slots: Slots }
  | { type: 'token'; text: string }
  | { type: 'message'; message: ChatMessage }
  | { type: 'card'; verdict: Verdict; snapshotHash: string; messageId: string }
  | { type: 'done' }
  | { type: 'error'; code: string; message: string };

export interface PersonaDTO {
  id: string;
  name: string;
  employer: string;
  monthlyIncome: number;
}

export interface CreateSessionResponse {
  sessionId: string;
  stage: string;
  message: ChatMessage;
}

export interface MessagesResponse {
  sessionId: string;
  stage: string;
  slots: Slots;
  messages: ChatMessage[];
}

export interface SubmitResponse {
  request: LoanRequest;
  messages: ChatMessage[];
}

export interface DecisionResponse {
  draft: string;
}

export interface ConfirmResponse {
  case: OfficerCase;
  request: LoanRequest | null;
  message: DecisionMessage | null;
  notificationSeq: number | null;
}

export interface CopilotResponse {
  answer: string;
}

export interface NotificationDTO {
  seq: number;
  requestId: string;
  sessionId: string;
  decisionType: DecisionType;
  statusPill: string;
  message: DecisionMessage;
}
