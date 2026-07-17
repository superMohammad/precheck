import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OfficerQueuePage } from "../../features/officer/OfficerQueuePage";
import { resetAppStoreForTests } from "../../store/useAppStore";
import type { OfficerCase } from "../../domain/types";
import { en } from "../../i18n/en";
import * as client from "../../api/client";

vi.mock("../../api/client");

function makeCase(id: string, conf: OfficerCase["conf"], flagged: boolean, needsDocs: boolean): OfficerCase {
  return {
    id,
    ref: "CUST·0000",
    product: "personal",
    amount: 20000,
    ai: "eligible",
    conf,
    wait: "5m",
    flagged,
    needsDocs,
    verdict: { status: "eligible", min: 18000, max: 22000, installment: 925, tenor: 24, confidence: conf, reasons: [], improvement: null, missing: null },
    snapshotHash: "0x3B1…9AC",
    transcript: [],
    hasDocs: false,
    brief: { kind: "verbatim", text: "brief" },
    reqId: null,
    isCustomer: false,
    sent: false,
    decisionType: null,
  };
}

// Input in id order; viewQueue sorts LOW-confidence ahead (stably).
const CASES: OfficerCase[] = [
  makeCase("C-4817", "normal", false, false),
  makeCase("C-4818", "normal", false, true),
  makeCase("C-4819", "low", true, false),
  makeCase("C-4820", "low", true, false),
];

function renderQueue(): void {
  render(
    <MemoryRouter>
      <OfficerQueuePage />
    </MemoryRouter>,
  );
}

function dataRows(): HTMLElement[] {
  return screen.getAllByRole("row").slice(1);
}

beforeEach(() => {
  resetAppStoreForTests();
  (client.getQueue as Mock).mockResolvedValue(CASES);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("OfficerQueuePage", () => {
  it("renders cases sorted LOW-confidence first", async () => {
    renderQueue();
    await waitFor(() => expect(dataRows()).toHaveLength(4));
    const [first, second, third, fourth] = dataRows();
    expect(first && within(first).getByText("C-4819")).toBeTruthy();
    expect(second && within(second).getByText("C-4820")).toBeTruthy();
    expect(third && within(third).getByText("C-4817")).toBeTruthy();
    expect(fourth && within(fourth).getByText("C-4818")).toBeTruthy();
  });

  it("flagged filter shows exactly the two flagged cases", async () => {
    renderQueue();
    await waitFor(() => expect(dataRows()).toHaveLength(4));
    fireEvent.click(screen.getByRole("button", { name: en.officerQueue.filterFlagged }));
    const rows = dataRows();
    expect(rows).toHaveLength(2);
    expect(screen.getByText("C-4819")).toBeTruthy();
    expect(screen.getByText("C-4820")).toBeTruthy();
  });

  it("renders the empty state when the active filter matches no cases", async () => {
    (client.getQueue as Mock).mockResolvedValue(CASES.filter((c) => !c.needsDocs));
    renderQueue();
    await waitFor(() => expect(dataRows().length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("button", { name: en.officerQueue.filterNeeds }));
    expect(screen.getByText(en.officerQueue.empty)).toBeTruthy();
  });
});
