import type { ReactElement } from "react";
import { useT } from "../../../i18n/useT";
import { StatusChip } from "../../../components/StatusChip";

export interface DocumentsCardProps {
  hasDocs: boolean;
}

export function DocumentsCard({ hasDocs }: DocumentsCardProps): ReactElement {
  const t = useT();

  return (
    <div className="rounded-2xl border border-line-4 bg-white p-[13px_16px]">
      <div className="mb-2.5 text-[12.5px] font-bold text-brown-700">
        {t.officerCase.documentsTitle}
      </div>
      {hasDocs ? (
        <div className="flex items-center gap-[11px] rounded-xl border border-line-2 p-[11px_13px]">
          <span className="text-[22px]" aria-hidden="true">
            📄
          </span>
          <div className="flex-1">
            <div className="text-[13px] font-semibold text-brown-900">
              {t.officerCase.documentVerified}
            </div>
            <div className="text-[11.5px] text-brown-500">
              {t.officerCase.documentVerifiedMeta}
            </div>
          </div>
          <StatusChip tone="ok" text={t.officerCase.documentVerifiedChip} />
        </div>
      ) : (
        <div className="p-[6px_2px] text-[12.5px] text-brown-500">
          {t.officerCase.noDocuments}
        </div>
      )}
    </div>
  );
}
