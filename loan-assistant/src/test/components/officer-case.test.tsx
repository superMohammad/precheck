import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { OfficerCasePage } from "../../features/officer/OfficerCasePage";
import { resetAppStoreForTests, useAppStore } from "../../store/useAppStore";
import type { OfficerCase } from "../../domain/types";
import { en } from "../../i18n/en";
import * as client from "../../api/client";

vi.mock("../../api/client");

const CASE: OfficerCase = {
  id: "C-4817",
  ref: "CUST·8891",
  product: "personal",
  amount: 15000,
  ai: "eligible",
  conf: "normal",
  wait: "2h 10m",
  flagged: false,
  needsDocs: false,
  verdict: {
    status: "eligible",
    min: 13500,
    max: 16500,
    installment: 665,
    tenor: 24,
    confidence: "normal",
    reasons: [{ rule: "salaryTenure", pass: true, valueMonths: 60, reqMonths: 6 }],
    improvement: null,
    missing: null,
  },
  snapshotHash: "0x3B1…9AC",
  transcript: [],
  hasDocs: false,
  brief: { kind: "verbatim", text: "Straightforward approval candidate." },
  reqId: null,
  isCustomer: false,
  sent: false,
  decisionType: null,
};

function renderCase(): void {
  render(
    <MemoryRouter initialEntries={["/officer/case/4817"]}>
      <Routes>
        <Route path="/officer/case/:id" element={<OfficerCasePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetAppStoreForTests();
  (client.getCase as Mock).mockResolvedValue(CASE);
  (client.stageDecision as Mock).mockResolvedValue({ draft: "Dear customer, approved." });
  (client.confirmSend as Mock).mockResolvedValue({
    case: { ...CASE, sent: true, decisionType: "approve" },
    request: null,
    message: null,
    notificationSeq: null,
  });
  (client.copilot as Mock).mockResolvedValue({ answer: "R-07 passed with a strong margin." });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("OfficerCasePage decision flow", () => {
  it("decision buttons are aria-disabled with an empty reason and decide is a no-op", async () => {
    renderCase();
    const approve = await screen.findByRole("button", { name: en.officerCase.approve });
    expect(approve.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(approve);
    expect(client.stageDecision as Mock).not.toHaveBeenCalled();
    expect(useAppStore.getState().caseDecision).toBeNull();
  });

  it("typing a reason then approving shows the editable draft; confirming reaches the sent state", async () => {
    renderCase();
    const reasonInput = await screen.findByPlaceholderText(en.officerCase.reasonPlaceholder);
    fireEvent.change(reasonInput, { target: { value: "Income verified, DTI within limit" } });
    fireEvent.click(screen.getByRole("button", { name: en.officerCase.approve }));

    const draftBox = await screen.findByLabelText(en.copilot.draftedNotificationLabel);
    expect(useAppStore.getState().caseDecision?.type).toBe("approve");

    fireEvent.change(draftBox, { target: { value: "Edited notification body." } });
    fireEvent.click(screen.getByRole("button", { name: en.copilot.confirmSend }));

    await waitFor(() => expect(screen.getByText(en.officerCase.sentToCustomer)).toBeTruthy());
    expect(useAppStore.getState().draftNotification).toBe("Edited notification body.");
  });
});

describe("OfficerCasePage copilot", () => {
  it("answers a question with the server-computed explanation", async () => {
    renderCase();
    const input = await screen.findByPlaceholderText(en.copilot.inputPlaceholder);
    fireEvent.change(input, { target: { value: "why did R-07 pass?" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("why did R-07 pass?")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText("R-07 passed with a strong margin.")).toBeTruthy(),
    );
  });
});
