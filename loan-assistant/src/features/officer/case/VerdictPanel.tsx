import type { ReactElement } from "react";
import { useT } from "../../../i18n/useT";
import { fmt, fmtNumber } from "../../../domain/money";
import {
  reasonSymbol,
  reasonTone,
  statusIcon,
  statusTone,
} from "../../../domain/rules";
import type { Verdict } from "../../../domain/types";
import {
  TONE_CHIP_CLASSES,
  TONE_SURFACE_CLASSES,
} from "../../../components/tone";
import { RULE_DETAIL_CLASSES, ruleDetail, ruleName } from "./ruleText";

export interface VerdictPanelProps {
  verdict: Verdict;
  snapshotHash: string;
}

export function VerdictPanel({
  verdict,
  snapshotHash,
}: VerdictPanelProps): ReactElement {
  const t = useT();
  const tone = statusTone(verdict.status);
  const isLow = verdict.confidence === "low";

  return (
    <div className="w-[380px] flex-none overflow-hidden rounded-2xl border border-line-4 bg-white">
      <div
        className={`flex items-center gap-[9px] px-4 py-3 ${TONE_SURFACE_CLASSES[tone]}`}
      >
        <span className="text-[15px]" aria-hidden="true">
          {statusIcon(verdict.status)}
        </span>
        <span className="text-[13px] font-bold tracking-[0.5px]">
          {t.assessmentCard.statusLabel(verdict.status)}
        </span>
        {isLow && (
          <span className="ms-auto rounded-[6px] bg-white/55 px-2 py-[3px] text-[10px] font-bold">
            {t.assessmentCard.lowConfidenceBadge}
          </span>
        )}
      </div>

      <div className="px-4 py-[15px]">
        {verdict.min !== null && (
          <>
            <div className="text-[11px] font-semibold tracking-[0.6px] text-brown-500 uppercase">
              {t.officerCase.estimatedRangeEyebrow}
            </div>
            <div className="my-0.5 font-display text-[24px] font-semibold text-brown-900">
              ≈ {fmt(verdict.min)} – {fmtNumber(verdict.max ?? verdict.min)}
            </div>
            {verdict.installment !== null && verdict.tenor !== null && (
              <div className="text-[12.5px] text-sub-2">
                {t.assessmentCard.installmentLine(
                  fmt(verdict.installment),
                  verdict.tenor,
                )}
              </div>
            )}
          </>
        )}

        <div className="mt-3.5 text-[11px] font-semibold tracking-[0.6px] text-brown-500 uppercase">
          {t.rules.rulesEvaluatedEyebrow}
        </div>
        <div className="mt-[7px]">
          {verdict.reasons.map((reason) => {
            const rTone = reasonTone(reason.pass);
            return (
              <div
                key={reason.rule}
                className="flex items-center gap-2.5 border-b border-row py-[9px]"
              >
                <span
                  className={`flex h-5 w-5 flex-none items-center justify-center rounded-[6px] text-[12px] font-bold ${TONE_CHIP_CLASSES[rTone]}`}
                >
                  {reasonSymbol(reason.pass)}
                </span>
                <span className="flex-1 text-[12.5px] font-medium text-ink-2">
                  {ruleName(t, reason)}
                </span>
                <span
                  className={`text-end text-[12px] font-semibold ${RULE_DETAIL_CLASSES[rTone]}`}
                >
                  {ruleDetail(t, reason)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-[13px] flex items-center justify-between rounded-[11px] bg-inset p-[10px_12px]">
          <span className="text-[11px] tracking-[0.3px] text-sub">
            {t.officerCase.snapshotHashLabel}
          </span>
          <span className="font-mono text-[11.5px] text-brown-700">
            {snapshotHash}
          </span>
        </div>
      </div>
    </div>
  );
}
