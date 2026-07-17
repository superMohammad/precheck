import type { KeyboardEvent, ReactElement } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { useT } from "../../../i18n/useT";

export interface CopilotPanelProps {
  caseId: string;
}

export function CopilotPanel({ caseId }: CopilotPanelProps): ReactElement {
  const t = useT();
  const thread = useAppStore((s) => s.copilots[caseId]);
  const copilotDraft = useAppStore((s) => s.copilotDraft);
  const setCopilotDraft = useAppStore((s) => s.setCopilotDraft);
  const copilotSend = useAppStore((s) => s.copilotSend);
  const draftReady = useAppStore((s) => s.draftReady);
  const draftNotification = useAppStore((s) => s.draftNotification);
  const editDraft = useAppStore((s) => s.editDraft);
  const confirmSend = useAppStore((s) => s.confirmSend);

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") copilotSend();
  }

  return (
    <div className="flex max-h-[640px] w-[320px] flex-none flex-col overflow-hidden rounded-2xl bg-brown-900">
      <div className="flex items-center gap-[9px] border-b border-brown-200/20 p-[12px_15px]">
        <span
          className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] bg-brown-600 font-display text-[12px] font-bold text-cream"
          aria-hidden="true"
        >
          م
        </span>
        <div>
          <div className="text-[13px] font-semibold text-cream">
            {t.copilot.title}
          </div>
          <div className="text-[10.5px] text-brown-300">
            {t.copilot.scopedTo(caseId)}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-[14px_15px]">
        {(thread ?? []).map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === "customer" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-xl p-[9px_12px] text-[12px] leading-[1.5] ${
                message.role === "customer"
                  ? "bg-brown-600 text-warmwhite"
                  : "bg-cream/10 text-brown-200"
              }`}
            >
              {message.text}
            </div>
          </div>
        ))}

        {draftReady && (
          <div className="mt-1.5 rounded-xl border border-brown-200/30 bg-cream/10 p-3">
            <div className="mb-2 text-[10.5px] font-bold tracking-[0.4px] text-brown-200">
              {t.copilot.draftedNotificationLabel}
            </div>
            <textarea
              value={draftNotification}
              onChange={(e) => editDraft(e.target.value)}
              aria-label={t.copilot.draftedNotificationLabel}
              className="min-h-[120px] w-full resize-y rounded-[10px] border border-brown-200 bg-white p-2.5 text-[12.5px] leading-[1.5] text-ink-2 focus-visible:ring-2 focus-visible:ring-brown-400 focus-visible:outline-none"
            />
            <button
              type="button"
              onClick={confirmSend}
              className="mt-[9px] w-full rounded-[10px] bg-confirm-grad py-[11px] text-[13px] font-semibold text-warmwhite focus-visible:ring-2 focus-visible:ring-cream focus-visible:outline-none"
            >
              {t.copilot.confirmSend}
            </button>
          </div>
        )}
      </div>

      <div className="flex gap-2 border-t border-brown-200/20 p-[11px_13px]">
        <input
          value={copilotDraft}
          onChange={(e) => setCopilotDraft(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={t.copilot.inputPlaceholder}
          aria-label={t.copilot.inputPlaceholder}
          className="min-w-0 flex-1 rounded-[10px] border border-brown-200/35 bg-cream/10 px-[11px] py-2 text-[12px] text-cream placeholder:text-brown-300 focus-visible:ring-2 focus-visible:ring-cream focus-visible:outline-none"
        />
        <button
          type="button"
          onClick={copilotSend}
          aria-label={t.copilot.inputPlaceholder}
          className="w-[34px] flex-none rounded-[10px] bg-brown-600 text-[14px] text-cream focus-visible:ring-2 focus-visible:ring-cream focus-visible:outline-none"
        >
          ➤
        </button>
      </div>
    </div>
  );
}
