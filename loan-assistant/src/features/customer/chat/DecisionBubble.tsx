import type { ReactElement } from 'react';
import { useT } from '../../../i18n/useT';
import type { DecisionMessage } from '../../../domain/types';
import { TONE_CHIP_CLASSES } from '../../../components/tone';

export interface DecisionBubbleProps {
  message: DecisionMessage;
  onContinueToContract: () => void;
}

export function DecisionBubble({ message, onContinueToContract }: DecisionBubbleProps): ReactElement {
  const t = useT();
  const tone = message.decisionType === 'approve' ? 'ok' : message.decisionType === 'decline' ? 'danger' : 'warn';

  return (
    <div className="ms-[37px] mt-0.5 mb-[14px] overflow-hidden rounded-[18px] border-[1.5px] border-warn-line bg-warmwhite-2 shadow-[0_12px_30px_-14px_rgba(122,74,0,0.4)]">
      <div className="flex items-center gap-[9px] border-b border-warn-line bg-warn-bg px-[15px] py-2.5">
        <span className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] bg-warn-strong text-[12px] font-bold text-white">
          👤
        </span>
        <span className="text-[12px] font-bold tracking-[0.3px] text-warn-fg">
          {t.decisionBubble.headerPrefix} {message.officer}
        </span>
      </div>
      <div className="p-[14px_16px]">
        <span
          className={`mb-2.5 inline-block rounded-lg px-3 py-[5px] text-[12px] font-bold tracking-[0.6px] ${TONE_CHIP_CLASSES[tone]}`}
        >
          {t.decisionBubble.chipLabel(message.decisionType)}
        </span>
        <div className="text-[14px] leading-[1.5] text-ink-2">{message.body}</div>
        <div className="mt-2.5 rounded-[11px] bg-inset p-[10px_12px] text-[12.5px] leading-[1.45] text-sub-2">
          <span className="font-semibold text-brown-900">{t.decisionBubble.officersNoteLabel}</span>{' '}
          {message.reason}
        </div>
      </div>
      {message.decisionType === 'approve' && (
        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={onContinueToContract}
            className="w-full rounded-[13px] bg-primary-grad py-[13px] text-[14px] font-semibold text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            {t.decisionBubble.continueToContract}
          </button>
        </div>
      )}
    </div>
  );
}
