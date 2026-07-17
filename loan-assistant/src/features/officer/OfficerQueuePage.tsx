import { useEffect } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { useT } from "../../i18n/useT";
import { fmt } from "../../domain/money";
import { statusTone, viewQueue, type QueueFilter } from "../../domain/rules";
import { StatusChip } from "../../components/StatusChip";
import type { OfficerCase, VerdictStatus } from "../../domain/types";
import type { Translations } from "../../i18n/types";

const QUEUE_GRID =
  "grid grid-cols-[110px_1fr_160px_120px_150px_110px_110px] items-center";

const FILTERS: QueueFilter[] = ["all", "flagged", "needs"];

function filterLabel(t: Translations, filter: QueueFilter): string {
  if (filter === "all") return t.officerQueue.filterAll;
  if (filter === "flagged") return t.officerQueue.filterFlagged;
  return t.officerQueue.filterNeeds;
}

// Row precedence (demo-critical, do not reorder): customer-own > LOW > default.
function rowAccentClasses(officerCase: OfficerCase): string {
  if (officerCase.isCustomer) return "bg-warmwhite border-s-brown-600";
  if (officerCase.conf === "low") return "bg-warn-bg/50 border-s-warn-strong";
  return "bg-white border-s-transparent";
}

function aiChipTone(
  status: VerdictStatus,
): "ok" | "warn" | "danger" | "neutral" {
  return statusTone(status);
}

export function OfficerQueuePage(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const officerCases = useAppStore((s) => s.officerCases);
  const queueFilter = useAppStore((s) => s.queueFilter);
  const setQueueFilter = useAppStore((s) => s.setQueueFilter);
  const loadQueue = useAppStore((s) => s.loadQueue);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const cases = viewQueue(officerCases, queueFilter);

  // The case page loads the case from its URL param, so this only navigates.
  function handleOpen(id: string): void {
    navigate(`/officer/case/${id.replace("C-", "")}`);
  }

  function handleRowKeyDown(
    event: KeyboardEvent<HTMLDivElement>,
    id: string,
  ): void {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleOpen(id);
    }
  }

  return (
    <div className="w-full max-w-[1180px] overflow-hidden rounded-[18px] border border-line-4 bg-console shadow-[0_30px_70px_-30px_rgba(48,30,10,0.5)]">
      <div className="flex items-center gap-3.5 bg-bar px-6 py-4 text-cream">
        <div
          className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-cream/15 font-display text-[17px] font-bold"
          aria-hidden="true"
        >
          م
        </div>
        <div>
          <div className="font-display text-[18px] font-semibold">
            {t.officer.consoleTitle}
          </div>
          <div className="text-[12px] text-brown-300">
            {t.officer.consoleSubtitle}
          </div>
        </div>
        <div className="ms-auto flex items-center gap-[11px]">
          <div className="text-end leading-[1.1]">
            <div className="text-[13px] font-semibold">{t.officer.name}</div>
            <div className="text-[11px] text-brown-300">{t.officer.role}</div>
          </div>
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full bg-cream/20 text-[13px] font-semibold"
            aria-hidden="true"
          >
            {t.officer.avatarInitials}
          </div>
        </div>
      </div>

      <div className="flex gap-2 px-6 pt-3.5 pb-1.5">
        {FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setQueueFilter(filter)}
            aria-pressed={queueFilter === filter}
            className={`rounded-[10px] border px-[15px] py-[7px] text-[12.5px] font-semibold focus-visible:ring-2 focus-visible:ring-brown-500 focus-visible:outline-none ${
              queueFilter === filter
                ? "border-brown-600 bg-brown-600 text-cream"
                : "border-brown-300 bg-white text-brown-700"
            }`}
          >
            {filterLabel(t, filter)}
          </button>
        ))}
        <div className="ms-auto self-center text-[12px] text-brown-500">
          {t.officerQueue.helperNote}
        </div>
      </div>

      <div
        className="px-6 pt-2 pb-[22px]"
        role="table"
        aria-label={t.officer.consoleTitle}
      >
        <div
          role="row"
          className={`${QUEUE_GRID} border-b border-line-4 p-[10px_14px] text-[11px] font-semibold tracking-[0.5px] text-brown-500 uppercase`}
        >
          <div role="columnheader">{t.officerQueue.colCase}</div>
          <div role="columnheader">{t.officerQueue.colCustomer}</div>
          <div role="columnheader">{t.officerQueue.colProduct}</div>
          <div role="columnheader">{t.officerQueue.colAmount}</div>
          <div role="columnheader">{t.officerQueue.colAiStatus}</div>
          <div role="columnheader">{t.officerQueue.colConfidence}</div>
          <div role="columnheader">{t.officerQueue.colWaiting}</div>
        </div>

        {cases.map((officerCase) => {
          const low = officerCase.conf === "low";
          return (
            <div
              key={officerCase.id}
              role="row"
              tabIndex={0}
              onClick={() => handleOpen(officerCase.id)}
              onKeyDown={(e) => handleRowKeyDown(e, officerCase.id)}
              className={`${QUEUE_GRID} cursor-pointer border-b border-row border-s-[3px] p-3.5 focus-visible:ring-2 focus-visible:ring-brown-500 focus-visible:outline-none ${rowAccentClasses(officerCase)}`}
            >
              <div
                role="cell"
                className="font-mono text-[12.5px] font-medium text-brown-700"
              >
                {officerCase.id}
              </div>
              <div role="cell" className="text-[13px] font-medium text-ink-2">
                {officerCase.ref}
              </div>
              <div role="cell" className="text-[13px] text-ink-3">
                {t.product.label(officerCase.product)}
              </div>
              <div
                role="cell"
                className="text-[13px] font-semibold text-brown-900"
              >
                {fmt(officerCase.amount)}
              </div>
              <div role="cell">
                <StatusChip
                  tone={aiChipTone(officerCase.ai)}
                  text={t.officerQueue.aiLabel(officerCase.ai)}
                />
              </div>
              <div role="cell">
                <StatusChip
                  tone={low ? "warn" : "neutral"}
                  text={
                    low
                      ? t.officerQueue.confidenceLow
                      : t.officerQueue.confidenceNormal
                  }
                />
              </div>
              <div
                role="cell"
                className={`text-[12.5px] font-medium ${low ? "text-warn-strong" : "text-sub"}`}
              >
                {officerCase.wait}
              </div>
            </div>
          );
        })}

        {cases.length === 0 && (
          <div className="p-10 text-center text-[13.5px] text-brown-500">
            {t.officerQueue.empty}
          </div>
        )}
      </div>
    </div>
  );
}
