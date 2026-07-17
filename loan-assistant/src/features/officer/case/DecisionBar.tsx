import type { ReactElement } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { useT } from "../../../i18n/useT";
import {
  decisionTypeToRequestStatus,
  requestChipTone,
} from "../../../domain/rules";
import { TONE_CHIP_CLASSES } from "../../../components/tone";
import type { DecisionType } from "../../../domain/types";

export interface DecisionBarProps {
  sent: boolean;
}

const DECISION_BUTTON_BASE =
  "rounded-[11px] px-[18px] py-3 text-[13.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500";

export function DecisionBar({ sent }: DecisionBarProps): ReactElement {
  const t = useT();
  const officerReason = useAppStore((s) => s.officerReason);
  const setOfficerReason = useAppStore((s) => s.setOfficerReason);
  const caseDecision = useAppStore((s) => s.caseDecision);
  const decide = useAppStore((s) => s.decide);

  const reasonOk = officerReason.trim() !== "";
  const disabledClasses = reasonOk
    ? "cursor-pointer"
    : "opacity-45 cursor-not-allowed";

  function decisionButton(
    type: DecisionType,
    label: string,
    toneClasses: string,
  ): ReactElement {
    return (
      <button
        type="button"
        onClick={() => decide(type)}
        aria-disabled={!reasonOk}
        className={`${DECISION_BUTTON_BASE} ${toneClasses} ${disabledClasses}`}
      >
        {label}
      </button>
    );
  }

  if (caseDecision !== null) {
    const requestStatus = decisionTypeToRequestStatus(caseDecision.type);
    return (
      <div className="rounded-2xl border border-line-4 bg-white p-[15px_18px] shadow-[0_-6px_20px_-12px_rgba(74,47,22,0.3)]">
        <div className="flex items-center gap-3">
          <span
            className={`rounded-lg px-[13px] py-1.5 text-[12px] font-bold tracking-[0.5px] ${TONE_CHIP_CLASSES[requestChipTone(requestStatus)]}`}
          >
            {t.requests.chipLabel(requestStatus)}
          </span>
          <div className="text-[13px] text-sub-2">
            {t.officerCase.reasonPrefix(caseDecision.reason)}
          </div>
          <div className="ms-auto text-[12.5px] text-brown-500">
            {sent
              ? t.officerCase.sentToCustomer
              : t.officerCase.draftReadyInCopilot}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line-4 bg-white p-[15px_18px] shadow-[0_-6px_20px_-12px_rgba(74,47,22,0.3)]">
      <div className="flex items-end gap-3.5">
        <div className="flex-1">
          <label
            htmlFor="officer-reason"
            className="mb-1.5 block text-[11.5px] font-semibold text-brown-700"
          >
            {t.officerCase.reasonLabel}{" "}
            <span className="text-danger-strong">
              {t.officerCase.reasonRequiredNote}
            </span>
          </label>
          <input
            id="officer-reason"
            value={officerReason}
            onChange={(e) => setOfficerReason(e.target.value)}
            placeholder={t.officerCase.reasonPlaceholder}
            className={`w-full rounded-[11px] border bg-warmwhite-2 px-[13px] py-[11px] text-[13px] text-ink-2 focus-visible:ring-2 focus-visible:ring-brown-500 focus-visible:outline-none ${
              reasonOk ? "border-brown-400" : "border-brown-200"
            }`}
          />
        </div>
        {decisionButton(
          "approve",
          t.officerCase.approve,
          "bg-ok-chip text-white",
        )}
        {decisionButton(
          "decline",
          t.officerCase.decline,
          "bg-danger-strong text-white",
        )}
        {decisionButton(
          "docs",
          t.officerCase.requestDocuments,
          "border border-warn-line bg-warn-bg text-warn-fg",
        )}
      </div>
    </div>
  );
}
