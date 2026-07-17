import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/useT';
import { fmt, fmtNumber } from '../../domain/money';
import { statusTone, timelineFor } from '../../domain/rules';
import type { TimelineStep } from '../../domain/types';

function timelineTitle(t: ReturnType<typeof useT>, step: TimelineStep): string {
  if (step.id === 'preAssessed') return t.requestDetail.timelineTitlePreAssessed;
  if (step.id === 'submitted') return t.requestDetail.timelineTitleSubmitted;
  if (step.id === 'underReview') return t.requestDetail.timelineTitleUnderReview;
  return t.requestDetail.timelineTitleDecision;
}

function timelineSub(t: ReturnType<typeof useT>, step: TimelineStep): string {
  const detail = step.detail;
  if (detail.kind === 'fixed') return t.requestDetail.timelinePreAssessedSub;
  if (detail.kind === 'date') return detail.date;
  if (detail.kind === 'reviewStatus') {
    return detail.withOfficer ? t.requestDetail.timelineWithOfficer : t.requestDetail.timelineWaiting;
  }
  if (!detail.decided) return t.requestDetail.timelineDecisionPending;
  if (detail.type === null) return t.requestDetail.timelineDecisionDecidedFallback;
  return t.requestDetail.timelineDecisionType(detail.type);
}

export function RequestDetailScreen(): ReactElement | null {
  const t = useT();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const requests = useAppStore((s) => s.requests);
  const loadRequests = useAppStore((s) => s.loadRequests);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const request = requests.find((r) => r.id === `#${params.id ?? ''}`);

  if (!request) {
    return null;
  }

  const steps = timelineFor(request);
  const statusColorTone = statusTone(request.verdict.status);
  const statusColorClass =
    statusColorTone === 'ok'
      ? 'text-ok-fg'
      : statusColorTone === 'warn'
        ? 'text-warn-fg'
        : statusColorTone === 'danger'
          ? 'text-danger-fg'
          : 'text-neutral-fg';

  const rangeLabel = request.verdict.min
    ? `≈ ${fmt(request.verdict.min)} – ${fmtNumber(request.verdict.max ?? request.verdict.min)}`
    : t.requestDetail.notEstimated;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-none items-center gap-[11px] border-b border-line-3 bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => navigate('/app/requests')}
          aria-label={t.common.back}
          className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-soft text-[16px] text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
        >
          ‹
        </button>
        <div>
          <div className="font-display text-[16px] leading-[1.1] font-semibold text-brown-900">
            {t.product.label(request.product)}
          </div>
          <div className="text-[11.5px] text-brown-500">
            {request.id} · {fmt(request.amount)}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-[18px]">
        <div className="mb-[14px] text-[11px] font-semibold tracking-[0.6px] text-brown-500 uppercase">
          {t.requestDetail.progressEyebrow}
        </div>
        <div className="mb-[22px] flex flex-col">
          {steps.map((step, i) => {
            const on = step.state === 'done' || step.state === 'active';
            const isLast = i === steps.length - 1;
            return (
              <div key={step.id} className="flex gap-[13px]">
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 text-[12px] font-bold ${
                      on
                        ? 'border-brown-600 bg-brown-600 text-cream'
                        : 'border-line-4 bg-line-4 text-brown-400'
                    }`}
                  >
                    {step.state === 'done' ? '✓' : i + 1}
                  </div>
                  {!isLast && (
                    <div
                      className={`w-0.5 min-h-[22px] flex-1 ${step.state === 'done' ? 'bg-brown-600' : 'bg-line-4'}`}
                    />
                  )}
                </div>
                <div className="pb-4">
                  <div className={`text-[14px] font-semibold ${on ? 'text-brown-900' : 'text-brown-400'}`}>
                    {timelineTitle(t, step)}
                  </div>
                  <div className="mt-px text-[12px] text-brown-500">{timelineSub(t, step)}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-2xl border border-line-2 bg-white">
          <div className="flex items-center gap-2 border-b border-line-2 bg-inset px-[15px] py-3">
            <span className="text-[14px]" aria-hidden="true">
              🔒
            </span>
            <span className="text-[12.5px] font-bold text-brown-700">{t.requestDetail.snapshotHeader}</span>
          </div>
          <div className="p-[14px_15px]">
            <div className="text-[12px] leading-[1.6] text-brown-500">
              {t.requestDetail.snapshotExplainer}
            </div>
            <div className="mt-3 flex flex-col gap-2.5">
              <div className="flex justify-between text-[13px]">
                <span className="text-brown-500">{t.requestDetail.snapshotPreAssessmentLabel}</span>
                <span className={`font-semibold ${statusColorClass}`}>{t.assessmentCard.statusLabel(request.verdict.status)}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-brown-500">{t.requestDetail.snapshotRangeLabel}</span>
                <span className="font-semibold text-brown-900">{rangeLabel}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-brown-500">{t.requestDetail.snapshotRequestedLabel}</span>
                <span className="font-semibold text-brown-900">{fmt(request.amount)}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-brown-500">{t.requestDetail.snapshotHashLabel}</span>
                <span className="font-mono text-[11.5px] text-brown-500">{request.snapshotHash}</span>
              </div>
            </div>
            <div className="mt-3 border-t border-dashed border-dash pt-[11px] text-[10.5px] leading-[1.4] text-brown-500">
              {t.requestDetail.snapshotDisclaimer}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
