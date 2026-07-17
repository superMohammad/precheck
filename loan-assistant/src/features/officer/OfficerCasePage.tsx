import { useEffect } from "react";
import type { ReactElement } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { useT } from "../../i18n/useT";
import { fmt } from "../../domain/money";
import { resolveLocalizedText } from "../../i18n/resolveText";
import { VerdictPanel } from "./case/VerdictPanel";
import { TranscriptCard } from "./case/TranscriptCard";
import { DocumentsCard } from "./case/DocumentsCard";
import { CopilotPanel } from "./case/CopilotPanel";
import { DecisionBar } from "./case/DecisionBar";

export function OfficerCasePage(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const caseId = `C-${params.id ?? ""}`;
  const officerCases = useAppStore((s) => s.officerCases);
  const showCopilot = useAppStore((s) => s.showCopilot);
  const toggleCopilot = useAppStore((s) => s.toggleCopilot);
  const backToQueue = useAppStore((s) => s.backToQueue);
  const openCase = useAppStore((s) => s.openCase);

  // Load from the URL param so a hard refresh / deep link resolves the case.
  useEffect(() => {
    openCase(caseId);
  }, [caseId, openCase]);

  const officerCase = officerCases.find((c) => c.id === caseId);

  if (officerCase === undefined) {
    return <div className="text-brown-700">{t.common.loading}</div>;
  }

  function handleBack(): void {
    backToQueue();
    navigate("/officer");
  }

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-3.5">
      <div className="flex items-center gap-3.5 rounded-2xl bg-bar p-[13px_20px] text-cream">
        <button
          type="button"
          onClick={handleBack}
          className="rounded-[10px] border border-cream/30 bg-cream/10 px-3.5 py-2 text-[13px] font-semibold text-cream focus-visible:ring-2 focus-visible:ring-cream focus-visible:outline-none"
        >
          {t.officerCase.backToQueue}
        </button>
        <div className="font-mono text-[15px] font-medium">
          {officerCase.id}
        </div>
        <div className="text-[13px] text-brown-300">
          {officerCase.ref} · {t.product.label(officerCase.product)} ·{" "}
          {fmt(officerCase.amount)}
        </div>
        <button
          type="button"
          onClick={toggleCopilot}
          className="ms-auto rounded-[10px] border border-brown-200/40 bg-cream/10 px-3.5 py-2 text-[12.5px] font-semibold text-brown-200 focus-visible:ring-2 focus-visible:ring-cream focus-visible:outline-none"
        >
          {showCopilot ? t.officerCase.copilotHide : t.officerCase.copilotShow}
        </button>
      </div>

      <div className="rounded-[14px] border border-line-4 border-s-4 border-s-brown-600 bg-console p-[14px_18px]">
        <div className="mb-[7px] flex items-center gap-2">
          <span
            className="flex h-[22px] w-[22px] items-center justify-center rounded-[6px] bg-brown-600 font-display text-[12px] font-bold text-cream"
            aria-hidden="true"
          >
            م
          </span>
          <span className="text-[11.5px] font-bold tracking-[0.4px] text-brown-600">
            {t.officerCase.assistantBriefEyebrow}
          </span>
        </div>
        <div className="text-[13.5px] leading-[1.55] text-ink-2">
          {resolveLocalizedText(t, officerCase.brief)}
        </div>
      </div>

      <div className="flex items-start gap-3.5">
        <VerdictPanel
          verdict={officerCase.verdict}
          snapshotHash={officerCase.snapshotHash}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <TranscriptCard transcript={officerCase.transcript} />
          <DocumentsCard hasDocs={officerCase.hasDocs} />
        </div>

        {showCopilot && <CopilotPanel caseId={officerCase.id} />}
      </div>

      <DecisionBar sent={officerCase.sent} />
    </div>
  );
}
