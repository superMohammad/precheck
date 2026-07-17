// Typed fetch wrapper: one function per endpoint, explicit ApiError, and the
// persona/officer/locale headers. This module is the seam tests mock.

import type { Locale } from '../i18n/types';
import type { ChatMessage, DecisionType, LoanRequest, OfficerCase } from '../domain/types';
import type {
  ConfirmResponse,
  CopilotResponse,
  CreateSessionResponse,
  DecisionResponse,
  MessagesResponse,
  NotificationDTO,
  PersonaDTO,
  SubmitResponse,
} from './types';

const BASE_URL: string = import.meta.env.VITE_API_URL ?? '/api';

// The demo has no real login; identity rides in headers. Persona ids carry '·',
// so they are percent-encoded (the server decodes them).
interface AuthState {
  personaId: string;
  officerId: string;
  locale: Locale;
}

const auth: AuthState = {
  personaId: 'CUST·4471',
  officerId: 'L. Nassar',
  locale: 'en',
};

export function setLocale(locale: Locale): void {
  auth.locale = locale;
}

export function setPersona(personaId: string): void {
  auth.personaId = personaId;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function apiUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

export function customerHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-Persona-Id': encodeURIComponent(auth.personaId),
    'X-Locale': auth.locale,
  };
}

export function officerHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-Officer-Id': encodeURIComponent(auth.officerId),
    'X-Locale': auth.locale,
  };
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), init);
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new ApiError(response.status, body || response.statusText);
  }
  return (await response.json()) as T;
}

export function listPersonas(): Promise<PersonaDTO[]> {
  return request<PersonaDTO[]>('/personas', { method: 'GET', headers: customerHeaders() });
}

export function createSession(): Promise<CreateSessionResponse> {
  return request<CreateSessionResponse>('/chat/sessions', {
    method: 'POST',
    headers: customerHeaders(),
    body: JSON.stringify({}),
  });
}

export function getMessages(sessionId: string): Promise<MessagesResponse> {
  return request<MessagesResponse>(`/chat/${sessionId}/messages`, {
    method: 'GET',
    headers: customerHeaders(),
  });
}

export function submitRequest(
  sessionId: string,
  cardMessageId: string,
  forced: boolean,
): Promise<SubmitResponse> {
  return request<SubmitResponse>('/requests', {
    method: 'POST',
    headers: customerHeaders(),
    body: JSON.stringify({ sessionId, cardMessageId, forced }),
  });
}

export function listRequests(): Promise<LoanRequest[]> {
  return request<LoanRequest[]>('/requests', { method: 'GET', headers: customerHeaders() });
}

export function getRequest(requestId: string): Promise<LoanRequest> {
  return request<LoanRequest>(`/requests/${encodeURIComponent(requestId)}`, {
    method: 'GET',
    headers: customerHeaders(),
  });
}

export function getQueue(filter: string): Promise<OfficerCase[]> {
  return request<OfficerCase[]>(`/officer/queue?filter=${filter}`, {
    method: 'GET',
    headers: officerHeaders(),
  });
}

export function getCase(caseId: string): Promise<OfficerCase> {
  return request<OfficerCase>(`/officer/cases/${caseId}`, {
    method: 'GET',
    headers: officerHeaders(),
  });
}

export function stageDecision(
  caseId: string,
  type: DecisionType,
  reason: string,
): Promise<DecisionResponse> {
  return request<DecisionResponse>(`/officer/cases/${caseId}/decision`, {
    method: 'POST',
    headers: officerHeaders(),
    body: JSON.stringify({ type, reason }),
  });
}

export function confirmSend(
  caseId: string,
  type: DecisionType,
  reason: string,
  body: string,
): Promise<ConfirmResponse> {
  return request<ConfirmResponse>(`/officer/cases/${caseId}/confirm-send`, {
    method: 'POST',
    headers: officerHeaders(),
    body: JSON.stringify({ type, reason, body }),
  });
}

export function copilot(caseId: string, question: string): Promise<CopilotResponse> {
  return request<CopilotResponse>(`/officer/cases/${caseId}/copilot`, {
    method: 'POST',
    headers: officerHeaders(),
    body: JSON.stringify({ question }),
  });
}

export function pollNotifications(after: number): Promise<NotificationDTO[]> {
  return request<NotificationDTO[]>(`/notifications?after=${after}`, {
    method: 'GET',
    headers: customerHeaders(),
  });
}

// Re-exported so store code can build a ChatMessage from the card event.
export type { ChatMessage };
