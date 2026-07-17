import type { ReactElement } from "react";
import { useT } from "../../../i18n/useT";
import { resolveLocalizedText } from "../../../i18n/resolveText";
import type { TranscriptEntry } from "../../../domain/types";

export interface TranscriptCardProps {
  transcript: TranscriptEntry[];
}

export function TranscriptCard({
  transcript,
}: TranscriptCardProps): ReactElement {
  const t = useT();

  return (
    <div className="overflow-hidden rounded-2xl border border-line-4 bg-white">
      <div className="border-b border-line-2 bg-inset p-[11px_16px] text-[12.5px] font-bold text-brown-700">
        {t.officerCase.transcriptTitle}{" "}
        <span className="font-medium text-brown-500">
          {t.officerCase.transcriptReadOnly}
        </span>
      </div>
      <div className="flex max-h-[230px] flex-col gap-[9px] overflow-y-auto p-[14px_16px]">
        {transcript.map((entry, index) => (
          <div
            key={index}
            className={`flex ${entry.role === "customer" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[78%] rounded-xl p-[8px_12px] text-[12.5px] leading-[1.45] ${
                entry.role === "customer"
                  ? "bg-brown-600 text-warmwhite"
                  : "border border-line-2 bg-paper-2 text-ink-2"
              }`}
            >
              {resolveLocalizedText(t, entry.text)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
