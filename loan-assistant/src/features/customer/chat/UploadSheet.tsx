import type { ReactElement } from 'react';
import { useT } from '../../../i18n/useT';
import { useAppStore } from '../../../store/useAppStore';
import { BottomSheet } from '../../../components/BottomSheet';

export function UploadSheet(): ReactElement {
  const t = useT();
  const uploadPhase = useAppStore((s) => s.uploadPhase);
  const uploadPct = useAppStore((s) => s.uploadPct);
  const closeUpload = useAppStore((s) => s.closeUpload);
  const doUpload = useAppStore((s) => s.doUpload);

  const isBusy = uploadPhase === 'busy';

  return (
    <BottomSheet onScrimClick={closeUpload} scrimAriaLabel={t.upload.cancel}>
      <div className="font-display text-[18px] font-semibold text-brown-900">{t.upload.title}</div>
      <div className="mt-[3px] mb-4 text-[12.5px] text-brown-500">
        {t.upload.subtitlePrefix} <b className="text-brown-700">{t.documents.salaryCertificateLong}</b>
      </div>

      {!isBusy && (
        <div className="mb-3 flex gap-[11px]">
          <button
            type="button"
            onClick={doUpload}
            className="flex-1 rounded-2xl border-[1.5px] border-brown-300 bg-warmwhite-2 py-[18px] text-center text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            <div className="text-[26px]" aria-hidden="true">
              📷
            </div>
            <div className="mt-1.5 text-[12.5px] font-semibold">{t.upload.cameraLabel}</div>
          </button>
          <button
            type="button"
            onClick={doUpload}
            className="flex-1 rounded-2xl border-[1.5px] border-brown-300 bg-warmwhite-2 py-[18px] text-center text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500"
          >
            <div className="text-[26px]" aria-hidden="true">
              🗂️
            </div>
            <div className="mt-1.5 text-[12.5px] font-semibold">{t.upload.chooseFileLabel}</div>
          </button>
        </div>
      )}

      {isBusy && (
        <div className="mb-3 rounded-2xl bg-inset p-[15px]">
          <div className="mb-2 flex justify-between text-[12.5px] text-sub-2">
            <span>{t.upload.fileName}</span>
            <span>{uploadPct}%</span>
          </div>
          <div className="h-[7px] overflow-hidden rounded-[7px] bg-dash">
            <div
              className="h-full animate-[barGrow_0.26s_ease] rounded-[7px] bg-upload-bar"
              style={{ width: `${uploadPct}%` }}
            />
          </div>
          <div className="mt-[9px] text-[11.5px] text-brown-500 italic">
            {uploadPct >= 100 ? t.upload.receivedStatus : t.upload.uploadingStatus}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={closeUpload}
        disabled={isBusy}
        className="w-full rounded-xl bg-soft py-3 text-[13.5px] font-semibold text-brown-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brown-500 disabled:cursor-not-allowed disabled:opacity-45"
      >
        {t.upload.cancel}
      </button>
    </BottomSheet>
  );
}
