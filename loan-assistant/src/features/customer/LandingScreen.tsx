import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/useT';
import { StatusBar } from '../../components/StatusBar';
import { ActionButton } from '../../components/ActionButton';

export function LandingScreen(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const consent = useAppStore((s) => s.consent);
  const toggleConsent = useAppStore((s) => s.toggleConsent);
  const messageCount = useAppStore((s) => s.messages.length);
  const startNewRequest = useAppStore((s) => s.startNewRequest);

  const canStart = consent || messageCount > 0;

  function handleStart(): void {
    if (!canStart) return;
    startNewRequest();
    navigate('/app/chat');
  }

  return (
    <div className="flex flex-1 flex-col">
      <StatusBar variant="default" />
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="flex flex-none items-center gap-3 border-b border-line-3 bg-white px-[18px] py-3">
          <button
            type="button"
            onClick={() => navigate('/app/home')}
            aria-label={t.common.back}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-soft text-[17px] text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            ‹
          </button>
          <div className="font-display text-[17px] font-semibold text-brown-900">
            {t.nav.brand}
          </div>
        </div>

        <div className="flex flex-col gap-4 px-5 py-[22px]">
          <div className="p-[8px_0_2px] text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-[20px] bg-primary-grad font-display text-[30px] font-semibold text-cream">
              م
            </div>
            <div className="font-display text-[22px] font-semibold text-brown-900">
              {t.landing.heroTitle}
            </div>
          </div>

          <div className="rounded-[18px] border border-line-1 bg-white p-[18px] shadow-[0_8px_20px_-12px_rgba(139,94,52,0.4)]">
            <div className="text-[14px] leading-[1.55] text-ink-3">
              <div>{t.landing.introLine1}</div>
              <div>{t.landing.introLine2}</div>
              <div>{t.landing.introLine3}</div>
            </div>
          </div>

          <div className="flex items-start gap-[11px] rounded-2xl border border-warn-line bg-warn-bg p-[14px_15px]">
            <span className="flex-none text-[17px]" aria-hidden="true">
              {t.landing.trustLineIcon}
            </span>
            <div className="text-[13px] leading-[1.5] font-semibold text-warn-fg">
              {t.landing.trustLine}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleConsent}
            className={`flex items-start gap-3 rounded-2xl border bg-white p-[14px_15px] text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500 ${
              consent ? 'border-brown-400' : 'border-line-1'
            }`}
          >
            <span
              className={`flex h-[22px] w-[22px] flex-none items-center justify-center rounded-[7px] border-2 text-[14px] font-bold text-white ${
                consent ? 'border-brown-600 bg-brown-600' : 'border-brown-300 bg-white'
              }`}
              aria-hidden="true"
            >
              {consent ? '✓' : ''}
            </span>
            <span className="text-[12.5px] leading-[1.45] text-ink-3">
              {t.landing.consentLine} <span className="text-brown-500">{t.landing.consentAuditNote}</span>
            </span>
          </button>

          <div className="mt-0.5 flex flex-col gap-2.5">
            <ActionButton variant="primary" onClick={handleStart} disabled={!canStart}>
              {t.landing.startNewRequest}
            </ActionButton>
            <ActionButton variant="outline" onClick={() => navigate('/app/requests')}>
              {t.landing.myRequests}
            </ActionButton>
          </div>

          <div className="mt-0.5 text-center text-[11.5px] text-brown-500">
            {t.landing.bilingualFootnote}
          </div>
        </div>
      </div>
    </div>
  );
}
