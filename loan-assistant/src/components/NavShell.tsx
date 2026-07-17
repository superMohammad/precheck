import type { ReactElement } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/useT';
import { LocaleToggle } from './LocaleToggle';

interface NavItemDef {
  key: string;
  path: string;
  label: string;
}

export function NavShell(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const messageCount = useAppStore((s) => s.messages.length);
  const startNewRequest = useAppStore((s) => s.startNewRequest);

  const items: NavItemDef[] = [
    { key: 'home', path: '/app/home', label: t.nav.home },
    { key: 'landing', path: '/app/assistant', label: t.nav.landing },
    { key: 'chat', path: '/app/chat', label: t.nav.chat },
    { key: 'requests', path: '/app/requests', label: t.nav.requests },
    { key: 'officerQueue', path: '/officer', label: t.nav.officerQueue },
  ];

  function handleClick(item: NavItemDef): void {
    if (item.key === 'chat' && messageCount === 0) {
      startNewRequest();
    }
    navigate(item.path);
  }

  return (
    <div className="sticky top-0 z-[60] flex items-center gap-[18px] bg-bar px-[22px] py-[11px] shadow-[0_2px_14px_rgba(60,40,15,0.28)]">
      <div className="flex items-center gap-2.5">
        <div className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-tile-grad font-display text-[15px] font-bold text-brown-900">
          م
        </div>
        <div className="leading-[1.05]">
          <div className="font-display text-[14px] font-semibold tracking-[0.2px] text-cream">
            {t.nav.brand}
          </div>
          <div className="text-[9.5px] font-semibold tracking-[1.4px] text-brown-300 uppercase">
            {t.nav.tagline}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-[5px]">
        {items.map((item) => {
          const active = location.pathname.startsWith(item.path);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleClick(item)}
              className={`rounded-[9px] px-3 py-1.5 text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-200 ${
                active ? 'bg-brown-200 text-brown-900' : 'bg-cream/10 text-brown-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="ms-auto">
        <LocaleToggle />
      </div>
    </div>
  );
}
