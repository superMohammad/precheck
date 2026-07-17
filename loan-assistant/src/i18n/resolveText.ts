import type { LocalizedText } from '../domain/types';
import { useT } from './useT';
import type { Translations } from './types';

// Resolves a chat-message descriptor to a plain string using the given
// dictionary. Exhaustive over `LocalizedText['kind']` so a new message kind
// fails to compile until handled here.
export function resolveLocalizedText(t: Translations, text: LocalizedText): string {
  switch (text.kind) {
    case 'verbatim':
      return text.text;
    case 'agentGreeting':
      return t.messages.agentGreeting();
    case 'agentAskAmount':
      return t.messages.agentAskAmount(text.product);
    case 'agentAskTenor':
      return t.messages.agentAskTenor();
    case 'agentTryDifferentAmount':
      return t.messages.agentTryDifferentAmount();
    case 'agentDraftFallbackAmount':
      return t.messages.agentDraftFallbackAmount();
    case 'agentDraftFallbackProduct':
      return t.messages.agentDraftFallbackProduct();
    case 'agentDraftFallbackOther':
      return t.messages.agentDraftFallbackOther();
    case 'agentSubmittedFollowup':
      return t.messages.agentSubmittedFollowup();
    case 'systemDocReceived':
      return t.messages.systemDocReceived();
    case 'systemRequestSent':
      return t.messages.systemRequestSent(text.requestId, text.time);
    case 'customerChoseProduct':
      return t.messages.customerChoseProduct(text.product);
    case 'customerChoseAmount':
      return t.messages.customerChoseAmount(text.amount);
    case 'customerChoseTenor':
      return t.messages.customerChoseTenor(text.months);
    case 'briefEligible':
      return t.messages.briefEligible(text.product, text.amount, text.min, text.max, text.lowConfidence);
    case 'briefNeedsInfo':
      return t.messages.briefNeedsInfo(text.product, text.amount);
    case 'briefIneligible':
      return t.messages.briefIneligible(text.product, text.amount);
    default: {
      const exhaustiveCheck: never = text;
      throw new Error(`Unhandled LocalizedText kind: ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
}

export function useLocalizedText(text: LocalizedText): string {
  const t = useT();
  return resolveLocalizedText(t, text);
}
