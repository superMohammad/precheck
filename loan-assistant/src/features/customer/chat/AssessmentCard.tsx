import type { ReactElement } from 'react';
import { useT } from '../../../i18n/useT';
import { fmt, fmtNumber } from '../../../domain/money';
import { ctaFor, reasonSymbol, reasonTone, statusIcon, statusTone } from '../../../domain/rules';
import type { RuleResult, Verdict } from '../../../domain/types';
import type { Translations } from '../../../i18n/types';
import { TONE_CHIP_CLASSES, TONE_SURFACE_CLASSES } from '../../../components/tone';

export interface AssessmentCardProps {
  verdict: Verdict;
  snapshotHash: string;
  onPrimary: () => void;
  onTryDifferentAmount: () => void;
}

function reasonName(t: Translations, r: RuleResult): string {
  return t.rules.name(r.rule);
}

function reasonDetail(t: Translations, r: RuleResult): string {
  if (r.rule === 'dti') return t.rules.dtiDetail(r.valuePct, r.reqPct);
  if (r.rule === 'salaryTenure') return t.rules.tenureDetail(r.valueMonths, r.reqMonths);
  if (r.rule === 'simah') return t.rules.simahDetail(r.value, r.req);
  return t.rules.incomeDetail(r.onFile);
}

const REASON_DETAIL_COLOR: Record<'ok' | 'warn' | 'danger' | 'neutral', string> = {
  ok: 'text-ok-chip',
  warn: 'text-warn-fg',
  danger: 'text-danger-strong',
  neutral: 'text-brown-500',
};

export function AssessmentCard({
  verdict,
  snapshotHash,
  onPrimary,
  onTryDifferentAmount,
}: AssessmentCardProps): ReactElement {
  const t = useT();
  const tone = statusTone(verdict.status);
  const cta = ctaFor(verdict.status);
  const isLow = verdict.confidence === 'low';

  return (
    <div className="ms-[37px] mt-0.5 mb-[14px] overflow-hidden rounded-[18px] border border-line-2 bg-white shadow-[0_12px_30px_-14px_rgba(74,47,22,0.4)]">
      <div className={`flex items-center gap-[9px] px-4 py-[11px] ${TONE_SURFACE_CLASSES[tone]}`}>
        <span className="text-[15px]" aria-hidden="true">
          {statusIcon(verdict.status)}
        </span>
        <span className="text-[13px] font-bold tracking-[0.5px]">
          {t.assessmentCard.statusLabel(verdict.status)}
        </span>
        {isLow && (
          <span className="ms-auto rounded-[6px] bg-white/55 px-2 py-[3px] text-[10px] font-bold tracking-[0.4px]">
            {t.assessmentCard.lowConfidenceBadge}
          </span>
        )}
      </div>

      <div className="px-4 pt-[15px] pb-1">
        {verdict.min !== null && (
          <>
            <div className="text-[11px] font-semibold tracking-[0.6px] text-brown-500 uppercase">
              {t.assessmentCard.estimatedAmountEyebrow}
            </div>
            <div className="mt-0.5 mb-[3px] font-display text-[27px] leading-[1.15] font-semibold text-brown-900">
              ≈ {fmt(verdict.min)} – {fmtNumber(verdict.max ?? verdict.min)}
            </div>
            {verdict.installment !== null && verdict.tenor !== null && (
              <div className="text-[13px] text-sub-2">
                {t.assessmentCard.installmentLine(fmt(verdict.installment), verdict.tenor)}
              </div>
            )}
          </>
        )}

        {isLow && (
          <div className="mt-[9px] rounded-[10px] bg-warn-bg p-[8px_11px] text-[12px] leading-[1.4] text-warn-fg">
            {t.assessmentCard.borderlineNote}
          </div>
        )}

        <div className="mt-[14px] text-[11px] font-semibold tracking-[0.6px] text-brown-500 uppercase">
          {t.assessmentCard.whyEyebrow}
        </div>
        <div className="mt-[7px] flex flex-col gap-px">
          {verdict.reasons.map((reason) => {
            const rTone = reasonTone(reason.pass);
            return (
              <div
                key={reason.rule}
                className="flex items-center gap-2.5 border-b border-row py-2"
              >
                <span
                  className={`flex h-5 w-5 flex-none items-center justify-center rounded-[6px] text-[12px] font-bold ${TONE_CHIP_CLASSES[rTone]}`}
                >
                  {reasonSymbol(reason.pass)}
                </span>
                <span className="flex-1 text-[12.5px] font-medium text-ink-2">
                  {reasonName(t, reason)}
                </span>
                <span className={`text-end text-[12px] font-semibold ${REASON_DETAIL_COLOR[rTone]}`}>
                  {reasonDetail(t, reason)}
                </span>
              </div>
            );
          })}
        </div>

        {verdict.improvement !== null && (
          <div className="mt-3 flex items-start gap-[9px] rounded-xl border border-danger-line bg-danger-bg p-[11px_12px]">
            <span className="text-[15px]" aria-hidden="true">
              💡
            </span>
            <div className="text-[12.5px] leading-[1.45] text-danger-fg">
              {t.assessmentCard.improvementCard(fmt(verdict.improvement.reductionAmount), verdict.improvement.targetDtiPct)}
            </div>
          </div>
        )}

        {verdict.missing !== null && (
          <div className="mt-3 flex items-start gap-[9px] rounded-xl border border-warn-line bg-warn-bg p-[11px_12px]">
            <span className="text-[15px]" aria-hidden="true">
              📄
            </span>
            <div className="text-[12.5px] leading-[1.45] font-medium text-warn-fg">
              {t.assessmentCard.missingIntro(verdict.missing)}
            </div>
          </div>
        )}
      </div>

      <div className="mx-4 mt-3 border-t border-dashed border-dash pt-[9px] text-[10.5px] leading-[1.4] text-brown-500">
        {t.assessmentCard.disclaimer}
      </div>

      <div className="flex flex-col gap-[9px] px-4 pt-3 pb-4">
        <button
          type="button"
          onClick={onPrimary}
          className={`w-full rounded-[13px] py-[13px] text-[14.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500 ${
            cta.variant === 'primary'
              ? 'bg-primary-grad text-cream shadow-[0_8px_18px_-10px_rgba(96,56,8,0.7)]'
              : 'border-[1.5px] border-danger-strong bg-white text-danger-strong'
          }`}
        >
          {t.assessmentCard.ctaLabel(cta.action)}
        </button>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onTryDifferentAmount}
            className="p-0 text-[12.5px] font-semibold text-brown-600 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            {t.assessmentCard.tryDifferentAmount}
          </button>
          <span className="font-mono text-[9.5px] text-brown-300">{snapshotHash}</span>
        </div>
      </div>
    </div>
  );
}
