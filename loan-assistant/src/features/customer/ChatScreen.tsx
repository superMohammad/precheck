import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/useT';
import { useLocalizedText } from '../../i18n/resolveText';
import { fmt } from '../../domain/money';
import { ctaFor, pillTone } from '../../domain/rules';
import type { ChatMessage, Product } from '../../domain/types';
import { TypingDots } from '../../components/TypingDots';
import { Pill } from '../../components/Pill';
import { AssessmentCard } from './chat/AssessmentCard';
import { DecisionBubble } from './chat/DecisionBubble';
import { UploadSheet } from './chat/UploadSheet';

interface ChipDef {
  key: string;
  label: string;
  onClick: () => void;
}

function MessageBubble({ message }: { message: ChatMessage }): ReactElement | null {
  const text = useLocalizedText(
    message.kind === 'agent' || message.kind === 'customer' || message.kind === 'system'
      ? message.text
      : { kind: 'verbatim', text: '' },
  );

  if (message.kind === 'system') {
    return (
      <div className="my-2.5 animate-[fadeUp_0.35s_ease] text-center">
        <span className="inline-block rounded-full bg-line-1 px-3.5 py-1.5 text-[11.5px] font-medium text-brown-500">
          {text}
        </span>
      </div>
    );
  }

  if (message.kind === 'agent') {
    return (
      <div className="mb-3 flex animate-[fadeUp_0.35s_ease] items-end gap-2.5">
        <div className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary-grad font-display text-[13px] font-semibold text-cream">
          م
        </div>
        <div className="max-w-[80%] rounded-ss-[4px] rounded-se-2xl rounded-ee-2xl rounded-es-2xl border border-line-1 bg-white p-[10px_13px] text-[13.5px] leading-[1.5] text-ink-2 shadow-[0_3px_9px_-6px_rgba(139,94,52,0.4)]">
          {text}
        </div>
      </div>
    );
  }

  if (message.kind === 'customer') {
    return (
      <div className="mb-3 flex animate-[fadeUp_0.35s_ease] justify-end">
        <div className="max-w-[80%] rounded-ss-2xl rounded-se-2xl rounded-ee-[4px] rounded-es-2xl bg-bubble-customer p-[10px_13px] text-[13.5px] leading-[1.5] text-warmwhite shadow-[0_3px_9px_-5px_rgba(111,69,24,0.6)]">
          {text}
        </div>
      </div>
    );
  }

  return null;
}

export function ChatScreen(): ReactElement {
  const t = useT();
  const navigate = useNavigate();

  const messages = useAppStore((s) => s.messages);
  const stage = useAppStore((s) => s.stage);
  const typing = useAppStore((s) => s.typing);
  const typingTextKey = useAppStore((s) => s.typingTextKey);
  const statusPill = useAppStore((s) => s.statusPill);
  const draft = useAppStore((s) => s.draft);
  const setDraft = useAppStore((s) => s.setDraft);
  const sendDraft = useAppStore((s) => s.sendDraft);
  const openUpload = useAppStore((s) => s.openUpload);
  const uploadSheet = useAppStore((s) => s.uploadSheet);
  const chooseProduct = useAppStore((s) => s.chooseProduct);
  const chooseAmount = useAppStore((s) => s.chooseAmount);
  const chooseTenor = useAppStore((s) => s.chooseTenor);
  const tryDifferentAmount = useAppStore((s) => s.tryDifferentAmount);
  const submit = useAppStore((s) => s.submit);

  let chips: ChipDef[] = [];
  let chipsHint = '';
  if (stage === 'product') {
    chipsHint = t.chat.chipsHintProduct;
    const products: Product[] = ['personal', 'car', 'card'];
    chips = products.map((p) => ({
      key: p,
      label: t.product.label(p),
      onClick: () => chooseProduct(p),
    }));
  } else if (stage === 'amount') {
    chipsHint = t.chat.chipsHintAmount;
    chips = [5000, 10000, 20000].map((a) => ({
      key: String(a),
      label: fmt(a),
      onClick: () => chooseAmount(a),
    }));
  } else if (stage === 'tenor') {
    chipsHint = t.chat.chipsHintTenor;
    chips = [12, 24, 48].map((m) => ({
      key: String(m),
      label: t.chat.months(m),
      onClick: () => chooseTenor(m),
    }));
  }

  const typingText =
    typingTextKey === 'salary'
      ? t.typing.salary
      : typingTextKey === 'balances'
        ? t.typing.balances
        : typingTextKey === 'rules'
          ? t.typing.rules
          : typingTextKey === 'docReassess'
            ? t.typing.docReassess
            : '';

  function handleDraftKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter') sendDraft();
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="z-10 flex-none border-b border-line-3 bg-white shadow-[0_2px_10px_-6px_rgba(139,94,52,0.3)]">
        <div className="flex items-center gap-[11px] px-4 py-[9px]">
          <button
            type="button"
            onClick={() => navigate('/app/assistant')}
            aria-label={t.common.back}
            className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-soft text-[16px] text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            ‹
          </button>
          <div className="flex-1">
            <div className="font-display text-[16px] leading-[1.1] font-semibold text-brown-900">
              {t.chat.title}
            </div>
            <div className="flex items-center gap-[5px] text-[11px] font-medium text-online">
              <span className="inline-block h-[7px] w-[7px] rounded-full bg-online" />
              {t.chat.online}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/requests')}
            className="rounded-[9px] border border-brown-200 bg-white px-[11px] py-1.5 text-[11.5px] font-semibold text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            {t.chat.requestsButton}
          </button>
        </div>
        <div className="bg-brown-900 px-2.5 py-[5px] text-center text-[11px] font-medium tracking-[0.2px] text-brown-200">
          {t.chat.banner}
        </div>
        {statusPill !== null && (
          <div className="flex justify-center bg-paper-2 px-2.5 py-[7px]">
            <Pill tone={pillTone(statusPill)} text={t.statusPillLabel(statusPill)} />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto bg-gradient-to-b from-paper to-paper-2 px-[15px] pt-[18px] pb-2">
        {messages.map((message) => {
          if (message.kind === 'card') {
            const cta = ctaFor(message.verdict.status);
            const onPrimary =
              cta.action === 'upload'
                ? openUpload
                : () => submit(message.verdict, message.snapshotHash, cta.action === 'submitForced');
            return (
              <AssessmentCard
                key={message.id}
                verdict={message.verdict}
                snapshotHash={message.snapshotHash}
                onPrimary={onPrimary}
                onTryDifferentAmount={tryDifferentAmount}
              />
            );
          }
          if (message.kind === 'decision') {
            return (
              <DecisionBubble key={message.id} message={message} onContinueToContract={() => {}} />
            );
          }
          return <MessageBubble key={message.id} message={message} />;
        })}

        {typing && (
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary-grad font-display text-[13px] font-semibold text-cream">
              م
            </div>
            <div className="flex items-center gap-2.5 rounded-ss-[4px] rounded-se-2xl rounded-ee-2xl rounded-es-2xl border border-line-1 bg-white p-[10px_14px] shadow-[0_3px_9px_-6px_rgba(139,94,52,0.4)]">
              <TypingDots />
              <span className="text-[12.5px] text-brown-500 italic">{typingText}</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex-none border-t border-line-3 bg-white">
        {chips.length > 0 && (
          <div className="p-[11px_14px_3px]">
            <div className="mb-2 text-[11px] font-semibold tracking-[0.2px] text-brown-500">
              {chipsHint}
            </div>
            <div className="flex flex-wrap gap-2">
              {chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onClick}
                  className="rounded-full border-[1.5px] border-brown-300 bg-warmwhite-2 px-[15px] py-[9px] text-[13px] font-semibold text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center gap-2.5 p-[11px_14px_14px]">
          <button
            type="button"
            onClick={openUpload}
            aria-label={t.chat.uploadAria}
            className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-xl border border-brown-200 bg-warmwhite-2 text-[17px] text-brown-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            ＋
          </button>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleDraftKeyDown}
            placeholder={t.chat.inputPlaceholder}
            aria-label={t.chat.inputPlaceholder}
            className="flex-1 rounded-xl border border-brown-200 bg-warmwhite-2 px-[14px] py-[10px] text-[13.5px] text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          />
          <button
            type="button"
            onClick={sendDraft}
            aria-label={t.chat.sendAria}
            className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-xl bg-primary-grad text-[16px] text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            ➤
          </button>
        </div>
      </div>

      {uploadSheet && <UploadSheet />}
    </div>
  );
}
