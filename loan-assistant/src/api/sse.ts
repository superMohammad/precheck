// POST-based SSE reader over fetch + ReadableStream. Yields the typed SseEvent
// union. Used for the chat turns (quick-reply, message, documents).

import { ApiError, apiUrl, customerHeaders } from './client';
import type { SseEvent, StatusKey } from './types';

function parseBlock(block: string): SseEvent | null {
  let event = '';
  const dataLines: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) event = line.slice('event:'.length).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice('data:'.length).trim());
  }
  if (event === '') return null;
  const data: unknown = JSON.parse(dataLines.join('\n') || '{}');
  const payload = data as Record<string, unknown>;
  switch (event) {
    case 'status':
      return { type: 'status', key: payload.key as StatusKey };
    case 'stage':
      return {
        type: 'stage',
        stage: payload.stage as never,
        slots: payload.slots as never,
      };
    case 'token':
      return { type: 'token', text: String(payload.text) };
    case 'message':
      return { type: 'message', message: payload.message as never };
    case 'card':
      return {
        type: 'card',
        verdict: payload.verdict as never,
        snapshotHash: String(payload.snapshotHash),
        messageId: String(payload.messageId),
      };
    case 'done':
      return { type: 'done' };
    case 'error':
      return { type: 'error', code: String(payload.code), message: String(payload.message) };
    default:
      return null;
  }
}

export async function* streamSse(
  path: string,
  body: Record<string, unknown>,
): AsyncGenerator<SseEvent> {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    headers: customerHeaders(),
    body: JSON.stringify(body),
  });
  if (!response.ok || response.body === null) {
    const text = await response.text().catch(() => '');
    throw new ApiError(response.status, text || response.statusText);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n');
      let separator = buffer.indexOf('\n\n');
      while (separator !== -1) {
        const block = buffer.slice(0, separator);
        buffer = buffer.slice(separator + 2);
        const parsed = parseBlock(block);
        if (parsed !== null) yield parsed;
        separator = buffer.indexOf('\n\n');
      }
    }
  } finally {
    reader.releaseLock();
  }
}
