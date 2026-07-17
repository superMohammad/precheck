import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AssessmentCard } from "../../features/customer/chat/AssessmentCard";
import type { Verdict } from "../../domain/types";
import { en } from "../../i18n/en";

const SNAPSHOT_HASH = "0x3B1…9AC";

const ELIGIBLE: Verdict = {
  status: "eligible",
  min: 18000,
  max: 22000,
  installment: 925,
  tenor: 24,
  confidence: "normal",
  reasons: [
    { rule: "dti", pass: true, valuePct: 25, reqPct: 45 },
    { rule: "salaryTenure", pass: true, valueMonths: 38, reqMonths: 6 },
    { rule: "simah", pass: true, value: "good", req: "fair" },
  ],
  improvement: null,
  missing: null,
};

const NEEDS_INFO: Verdict = {
  status: "needsInfo",
  min: null,
  max: null,
  installment: null,
  tenor: null,
  confidence: "normal",
  reasons: [{ rule: "incomeVerified", pass: null, onFile: false }],
  improvement: null,
  missing: "salaryCertificate",
};

const INELIGIBLE: Verdict = {
  status: "ineligible",
  min: null,
  max: null,
  installment: null,
  tenor: null,
  confidence: "normal",
  reasons: [{ rule: "dti", pass: false, valuePct: 52, reqPct: 45 }],
  improvement: { reductionAmount: 2400, targetDtiPct: 42 },
  missing: null,
};

const ELIGIBLE_LOW: Verdict = {
  status: "eligible",
  min: 18000,
  max: 22000,
  installment: 925,
  tenor: 48,
  confidence: "low",
  reasons: [{ rule: "incomeVerified", pass: true, onFile: true }],
  improvement: null,
  missing: null,
};

function renderCard(verdict: Verdict): void {
  render(
    <AssessmentCard
      verdict={verdict}
      snapshotHash={SNAPSHOT_HASH}
      onPrimary={vi.fn()}
      onTryDifferentAmount={vi.fn()}
    />,
  );
}

afterEach(() => {
  cleanup();
});

describe("AssessmentCard", () => {
  it("eligible verdict: status label, submit CTA, disclaimer, no LOW badge", () => {
    renderCard(ELIGIBLE);
    expect(screen.getByText(en.assessmentCard.statusLabel("eligible"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.ctaLabel("submit"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.disclaimer)).toBeTruthy();
    expect(screen.queryByText(en.assessmentCard.lowConfidenceBadge)).toBeNull();
    expect(screen.getByText(SNAPSHOT_HASH)).toBeTruthy();
  });

  it("needsInfo verdict: status label, upload CTA, disclaimer, missing-document box", () => {
    renderCard(NEEDS_INFO);
    expect(screen.getByText(en.assessmentCard.statusLabel("needsInfo"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.ctaLabel("upload"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.disclaimer)).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.missingIntro("salaryCertificate"))).toBeTruthy();
    expect(screen.queryByText(en.assessmentCard.lowConfidenceBadge)).toBeNull();
  });

  it("ineligible verdict: status label, forced-submit CTA, disclaimer", () => {
    renderCard(INELIGIBLE);
    expect(screen.getByText(en.assessmentCard.statusLabel("ineligible"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.ctaLabel("submitForced"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.disclaimer)).toBeTruthy();
    expect(screen.queryByText(en.assessmentCard.lowConfidenceBadge)).toBeNull();
  });

  it("low-confidence verdict: LOW CONFIDENCE badge and borderline note present", () => {
    renderCard(ELIGIBLE_LOW);
    expect(screen.getByText(en.assessmentCard.statusLabel("eligible"))).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.lowConfidenceBadge)).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.borderlineNote)).toBeTruthy();
    expect(screen.getByText(en.assessmentCard.disclaimer)).toBeTruthy();
  });
});
