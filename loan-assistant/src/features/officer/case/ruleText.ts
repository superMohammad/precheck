import type { StatusTone } from "../../../domain/rules";
import type { RuleResult } from "../../../domain/types";
import type { Translations } from "../../../i18n/types";

// Local copies of the AssessmentCard rule-row text helpers: plan 002 may not
// touch src/features/customer/**, and plan 001 did not export these.

export function ruleName(t: Translations, r: RuleResult): string {
  return t.rules.name(r.rule);
}

export function ruleDetail(t: Translations, r: RuleResult): string {
  if (r.rule === "dti") return t.rules.dtiDetail(r.valuePct, r.reqPct);
  if (r.rule === "salaryTenure")
    return t.rules.tenureDetail(r.valueMonths, r.reqMonths);
  if (r.rule === "simah") return t.rules.simahDetail(r.value, r.req);
  return t.rules.incomeDetail(r.onFile);
}

export const RULE_DETAIL_CLASSES: Record<StatusTone, string> = {
  ok: "text-ok-chip",
  warn: "text-warn-fg",
  danger: "text-danger-strong",
  neutral: "text-brown-500",
};
