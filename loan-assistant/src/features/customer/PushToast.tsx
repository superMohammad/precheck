import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/useT';
import { Toast } from '../../components/Toast';

export function PushToast(): ReactElement | null {
  const t = useT();
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const openPush = useAppStore((s) => s.openPush);

  if (!pushToast) return null;

  function handleClick(): void {
    openPush();
    navigate('/app/chat');
  }

  return (
    <div className="absolute top-11 start-3 end-3 z-40">
      <Toast onClick={handleClick}>
        <div className="mb-[3px] flex items-center gap-2">
          <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-warn-strong text-[11px] font-bold text-white">
            م
          </span>
          <span className="text-[11px] font-bold tracking-[0.3px] text-warn-fg">
            {t.pushToast.brandNow}
          </span>
        </div>
        <div className="text-[13px] font-semibold text-ink">{t.pushToast.title(pushToast.type)}</div>
        <div className="mt-px text-[12px] text-brown-500">{t.pushToast.body(pushToast.type)}</div>
      </Toast>
    </div>
  );
}
