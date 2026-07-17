import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/useT';
import { fmt } from '../../domain/money';
import { requestChipTone } from '../../domain/rules';
import { StatusChip } from '../../components/StatusChip';
import { ActionButton } from '../../components/ActionButton';

export function RequestsScreen(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const requests = useAppStore((s) => s.requests);
  const startNewRequest = useAppStore((s) => s.startNewRequest);
  const loadRequests = useAppStore((s) => s.loadRequests);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  function handleStart(): void {
    startNewRequest();
    navigate('/app/chat');
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-none items-center gap-[11px] border-b border-line-3 bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => navigate('/app/assistant')}
          aria-label={t.common.back}
          className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-soft text-[16px] text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
        >
          ‹
        </button>
        <div className="font-display text-[17px] font-semibold text-brown-900">
          {t.requests.title}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {requests.length === 0 ? (
          <div className="p-[60px_24px] text-center">
            <div className="mb-2.5 text-[44px] opacity-50" aria-hidden="true">
              🗂️
            </div>
            <div className="font-display text-[18px] font-semibold text-brown-700">
              {t.requests.emptyTitle}
            </div>
            <div className="mt-1.5 text-[13.5px] leading-[1.5] text-brown-500">
              {t.requests.emptySubtitle}
            </div>
            <ActionButton variant="primary" onClick={handleStart} className="mt-[18px] w-auto px-[22px] py-3">
              {t.landing.startNewRequest}
            </ActionButton>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {requests.map((request) => (
              <button
                key={request.id}
                type="button"
                onClick={() => navigate(`/app/requests/${request.id.replace('#', '')}`)}
                className="rounded-2xl border border-line-1 bg-white p-[15px_16px] text-start shadow-[0_6px_16px_-12px_rgba(139,94,52,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-display text-[15.5px] font-semibold text-brown-900">
                      {t.product.label(request.product)}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-brown-500">
                      {fmt(request.amount)} · {request.id}
                    </div>
                  </div>
                  <StatusChip tone={requestChipTone(request.status)} text={t.requests.chipLabel(request.status)} />
                </div>
                <div className="mt-2.5 text-[11.5px] text-brown-500">{request.date}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
