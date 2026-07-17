import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/useT';
import { fmt } from '../../domain/money';
import { StatusBar } from '../../components/StatusBar';

const BALANCE_MAJOR = 48250;
const BALANCE_MINOR = '75';

interface HomeTile {
  icon: string;
  label: string;
}

export function HomeScreen(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const firstVisit = useAppStore((s) => s.firstVisit);
  const messageCount = useAppStore((s) => s.messages.length);
  const homeBadge = useAppStore((s) => s.homeBadge);

  const tiles: HomeTile[] = [
    { icon: '⇄', label: t.home.tileTransfers },
    { icon: '▭', label: t.home.tileCards },
    { icon: '≡', label: t.home.tileBills },
    { icon: '☆', label: t.home.tileBeneficiaries },
    { icon: '⤓', label: t.home.tileStatements },
    { icon: '⋯', label: t.home.tileMore },
  ];

  function openAssistant(): void {
    if (firstVisit || messageCount === 0) {
      navigate('/app/assistant');
    } else {
      navigate('/app/chat');
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <StatusBar variant="home" />
      <div className="flex-1 overflow-y-auto">
        <div className="bg-header-grad px-[22px] pt-2 pb-[26px] text-cream">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[13px] text-brown-200">{t.home.greeting}</div>
              <div className="mt-px font-display text-[24px] font-semibold">
                {t.home.customerName}
              </div>
            </div>
            <div className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-cream/30 bg-cream/16 text-[15px] font-semibold">
              {t.home.avatarInitials}
            </div>
          </div>

          <div className="mt-[18px] rounded-[18px] border border-cream/18 bg-brown-950/28 p-[16px_18px] backdrop-blur-[4px]">
            <div className="text-[11.5px] tracking-[0.6px] text-brown-200 uppercase">
              {t.home.accountLabel}
            </div>
            <div className="mt-1.5 font-display text-[30px] font-semibold">
              {fmt(BALANCE_MAJOR)}
              <span className="text-[19px] opacity-70">.{BALANCE_MINOR}</span>
            </div>
            <div className="mt-[14px] flex gap-[9px]">
              <div className="flex-1 rounded-[11px] bg-cream/14 py-[9px] text-center text-[12px] font-medium">
                {t.home.quickTransfer}
              </div>
              <div className="flex-1 rounded-[11px] bg-cream/14 py-[9px] text-center text-[12px] font-medium">
                {t.home.quickPay}
              </div>
              <div className="flex-1 rounded-[11px] bg-cream/14 py-[9px] text-center text-[12px] font-medium">
                {t.home.quickCards}
              </div>
            </div>
          </div>
        </div>

        <div className="px-[22px] pt-[22px] pb-2">
          <div className="mb-[14px] font-display text-[16px] font-semibold text-brown-900">
            {t.home.servicesHeading}
          </div>

          <button
            type="button"
            onClick={openAssistant}
            className="relative mb-4 flex w-full items-center gap-[15px] rounded-[20px] border-[1.5px] border-brown-200 bg-featured-grad p-[17px_18px] text-start shadow-[0_10px_24px_-12px_rgba(139,94,52,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            <div className="flex h-[50px] w-[50px] flex-none items-center justify-center rounded-[15px] bg-primary-grad font-display text-[23px] font-semibold text-cream">
              م
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <div className="font-display text-[16.5px] font-semibold whitespace-nowrap text-brown-900">
                  {t.home.featuredTitle}
                </div>
                <span className="rounded-[6px] border border-warn-line bg-warn-bg px-1.5 py-0.5 text-[9px] font-bold tracking-[0.6px] text-warn-strong">
                  {t.home.featuredBadgeNew}
                </span>
              </div>
              <div className="mt-0.5 text-[12.5px] text-brown-500">{t.home.featuredSubtitle}</div>
            </div>
            {homeBadge && (
              <div className="absolute top-[13px] end-[14px] flex h-5 min-w-5 animate-[softPulse_1.8s_infinite] items-center justify-center rounded-full bg-warn-strong px-1.5 text-[11px] font-bold text-cream">
                1
              </div>
            )}
            <span className="text-[20px] text-brown-400" aria-hidden="true">
              ›
            </span>
          </button>

          <div className="grid grid-cols-3 gap-[11px]">
            {tiles.map((tile) => (
              <div
                key={tile.label}
                className="rounded-2xl border border-line-1 bg-white p-[15px_8px_12px] text-center shadow-[0_4px_12px_-8px_rgba(139,94,52,0.4)]"
              >
                <div className="mb-1.5 text-[21px] text-brown-500" aria-hidden="true">
                  {tile.icon}
                </div>
                <div className="text-[11.5px] leading-[1.2] font-medium text-brown-700">
                  {tile.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
