import { fmt, fmtNumber } from "../domain/money";
import { splitMonths } from "../domain/rules";
import type { Product, SimahGrade } from "../domain/types";
import type { Translations } from "./types";

function productLabel(product: Product): string {
  if (product === "personal") return "Personal loan";
  if (product === "car") return "Car loan";
  return "Card limit increase";
}

function durationLabel(totalMonths: number): string {
  const { years, months } = splitMonths(totalMonths);
  if (years > 0 && months > 0) return `${years} yr ${months} mo`;
  if (years > 0) return `${years} yr`;
  return `${months} mo`;
}

function simahGradeLabel(grade: SimahGrade): string {
  if (grade === "excellent") return "Excellent";
  if (grade === "good") return "Good";
  return "Fair";
}

const documents = {
  salaryCertificateShort: "Salary certificate",
  salaryCertificateLong: "Salary certificate (last 3 months)",
  notOnFile: "not on file",
  required: "required",
};

export const en = {
  nav: {
    brand: "Loan Assistant",
    tagline: "Clickable prototype",
    home: "Bank Home",
    landing: "Landing",
    chat: "Chat",
    requests: "My Requests",
    officerQueue: "Officer Queue",
    localeToggleAriaLabel: "Switch to Arabic",
  },

  common: {
    back: "Back",
    dash: "—",
    loading: "Loading…",
  },

  product: {
    label: productLabel,
  },

  home: {
    greeting: "Good afternoon,",
    customerName: "Faisal Al-Harbi",
    avatarInitials: "FA",
    accountLabel: "Current account · ••4471",
    quickTransfer: "Transfer",
    quickPay: "Pay",
    quickCards: "Cards",
    servicesHeading: "Services",
    featuredTitle: "Loan Assistant",
    featuredBadgeNew: "NEW",
    featuredSubtitle: "Get an answer in minutes",
    tileTransfers: "Transfers",
    tileCards: "Cards",
    tileBills: "Bills",
    tileBeneficiaries: "Beneficiaries",
    tileStatements: "Statements",
    tileMore: "More",
  },

  landing: {
    heroTitle: "Meet your Loan Assistant",
    introLine1: "Ask about a loan and I'll check your account in seconds.",
    introLine2: "I estimate how much you're likely to get and why.",
    introLine3: "You send the request to the bank in one tap.",
    trustLine:
      "I give pre-assessments only. Final decisions are always made by a bank officer.",
    trustLineIcon: "⚖️",
    consentLine:
      "Use my account data (salary, balances, credit record) for this assessment.",
    consentAuditNote: "This choice is logged to the bank's audit trail.",
    startNewRequest: "Start a new request",
    myRequests: "My requests",
    bilingualFootnote: "Also available in العربية — full right-to-left layout.",
  },

  chat: {
    title: "Loan Assistant",
    online: "Online",
    requestsButton: "Requests",
    banner: "Pre-assessment · final decision by an officer",
    inputPlaceholder: "Type a message…",
    sendAria: "Send message",
    uploadAria: "Attach a document",
    chipsHintProduct: "Choose a product",
    chipsHintAmount: "Choose an amount — or type your own",
    chipsHintTenor: "Choose a repayment period",
    months: (count: number) => `${count} months`,
    errorFallback: "Sorry, something went wrong on our side. Please try again.",
  },

  messages: {
    agentGreeting: () =>
      "Hello Faisal. I can give you a quick pre-assessment on a loan. Which one are you interested in?",
    agentAskAmount: (product: Product) =>
      product === "card"
        ? "Understood. How much of a limit increase are you looking for?"
        : "Good choice. How much would you like to borrow?",
    agentAskTenor: () => "And over what period would you like to repay it?",
    agentTryDifferentAmount: () =>
      "Sure — pick a different amount and I'll re-run the estimate.",
    agentDraftFallbackAmount: () =>
      "I couldn't read that as an amount. Try a number like 10000, or tap an option below.",
    agentDraftFallbackProduct: () =>
      "Please pick one of the products below so I can pull the right rules.",
    agentDraftFallbackOther: () =>
      "You can tap one of the options below to continue.",
    agentSubmittedFollowup: () =>
      "Your request is with the bank now — a pre-assessment only, the final decision rests with an officer. You'll usually hear back within a few hours.",
    systemDocReceived: () => "📄 Salary certificate received",
    systemRequestSent: (requestId: string, time: string) =>
      `Request ${requestId} sent · ${time}`,
    customerChoseProduct: (product: Product) => productLabel(product),
    customerChoseAmount: (amount: number) => fmt(amount),
    customerChoseTenor: (months: number) => `${months} months`,
    briefEligible: (
      product: Product,
      amount: number,
      min: number,
      max: number,
      lowConfidence: boolean,
    ) =>
      `Customer requests ${productLabel(product)} of ${fmt(amount)}. All three rules pass${
        lowConfidence
          ? ", but confidence is LOW because income tenure is short — recommend a close look."
          : "; profile is clean."
      } Estimated range ${fmt(min)}–${fmtNumber(max)}.`,
    briefNeedsInfo: (product: Product, amount: number) =>
      `Customer requests ${productLabel(product)} of ${fmt(amount)}. Income could not be verified from file — a salary certificate is required before a reliable estimate.`,
    briefIneligible: (product: Product, amount: number) =>
      `Customer requests ${productLabel(product)} of ${fmt(amount)}. Fails R-03 (DTI 52% vs 45% limit). Submitted for human review despite the pre-assessment.`,
  },

  typing: {
    salary: "checking your salary history…",
    balances: "verifying account balances…",
    rules: "running eligibility rules…",
    docReassess: "document received, re-assessing…",
  },

  assessmentCard: {
    estimatedAmountEyebrow: "Estimated amount",
    installmentLine: (amountFormatted: string, tenorMonths: number) =>
      `≈ ${amountFormatted} / month · ${tenorMonths} months`,
    lowConfidenceBadge: "LOW CONFIDENCE",
    borderlineNote: "Borderline case — an officer will look at this closely.",
    whyEyebrow: "Why",
    improvementCard: (reductionAmountFormatted: string, targetDtiPct: number) =>
      `Reducing your card balance by about ${reductionAmountFormatted} would bring DTI to ~${targetDtiPct}% — within the 45% limit.`,
    disclaimer:
      "Indicative pre-assessment — not an offer or approval. A bank officer makes the final decision.",
    ctaLabel: (action) => {
      if (action === "submit") return "Send request to the bank";
      if (action === "upload") return "Upload document";
      return "Submit anyway for human review";
    },
    tryDifferentAmount: "↻ Try a different amount",
    statusLabel: (status) => {
      if (status === "eligible") return "LIKELY ELIGIBLE";
      if (status === "needsInfo") return "NEEDS MORE INFO";
      return "UNLIKELY TO QUALIFY";
    },
    missingIntro: (document) => {
      if (document === "salaryCertificate") {
        return `To finish the estimate I need: ${documents.salaryCertificateLong}`;
      }
      return "To finish the estimate I need more information.";
    },
  },

  documents,

  rules: {
    name: (rule) => {
      if (rule === "dti") return "Debt-to-income · R-03";
      if (rule === "salaryTenure") return "Salary tenure · R-07";
      if (rule === "simah") return "Credit record · SIMAH · R-11";
      return "Income verified · R-02";
    },
    dtiDetail: (valuePct: number, reqPct: number) =>
      `${valuePct}% · limit ${reqPct}%`,
    tenureDetail: (valueMonths: number, reqMonths: number) =>
      `${durationLabel(valueMonths)} · min ${durationLabel(reqMonths)}`,
    simahDetail: (value: SimahGrade, req: SimahGrade) =>
      `${simahGradeLabel(value)} · min ${simahGradeLabel(req)}`,
    incomeDetail: (onFile: boolean) =>
      `${onFile ? documents.salaryCertificateShort : documents.notOnFile} · ${documents.required}`,
    simahGradeLabel,
    rulesEvaluatedEyebrow: "Rules evaluated",
  },

  decisionBubble: {
    headerPrefix: "DECISION BY",
    chipLabel: (type) => {
      if (type === "approve") return "APPROVED";
      if (type === "decline") return "DECLINED";
      return "DOCUMENTS NEEDED";
    },
    officersNoteLabel: "Officer's note:",
    continueToContract: "Continue to contract",
  },

  upload: {
    title: "Upload document",
    subtitlePrefix: "Document type:",
    cameraLabel: "Camera",
    chooseFileLabel: "Choose file",
    fileName: "salary_certificate.pdf",
    uploadingStatus: "uploading securely…",
    receivedStatus: "received, re-assessing…",
    cancel: "Cancel",
  },

  pushToast: {
    brandNow: "LOAN ASSISTANT · now",
    title: (type) =>
      type === "docs"
        ? "Action needed on your request"
        : "A decision on your request",
    body: (type) => {
      if (type === "approve")
        return "An officer has reviewed and responded — tap to view.";
      if (type === "decline")
        return "An officer has reviewed your request — tap to view.";
      return "The bank needs one more document — tap to continue.";
    },
  },

  statusPillLabel: (pill) => {
    if (pill === "approved") return "APPROVED BY OFFICER";
    if (pill === "declined") return "DECLINED BY OFFICER";
    if (pill === "docs") return "OFFICER REQUESTED DOCUMENTS";
    return "WITH THE BANK — UNDER REVIEW";
  },

  requests: {
    title: "My requests",
    emptyTitle: "No requests yet",
    emptySubtitle: "Start one in the chat and I'll pre-assess it in seconds.",
    chipLabel: (status) => {
      if (status === "approved") return "APPROVED";
      if (status === "declined") return "DECLINED";
      if (status === "needs_docs") return "NEEDS DOCS";
      return "UNDER REVIEW";
    },
  },

  requestDetail: {
    progressEyebrow: "Progress",
    timelineTitlePreAssessed: "Pre-assessed",
    timelineTitleSubmitted: "Submitted",
    timelineTitleUnderReview: "Under review",
    timelineTitleDecision: "Decision",
    timelinePreAssessedSub: "Estimate generated in chat",
    timelineWithOfficer: "With a bank officer",
    timelineWaiting: "Waiting",
    timelineDecisionPending: "Pending",
    timelineDecisionDecidedFallback: "Decided",
    timelineDecisionType: (type) => {
      if (type === "approve") return "Approved by officer";
      if (type === "decline") return "Declined by officer";
      return "More documents requested";
    },
    snapshotHeader: "Snapshot sent to the officer",
    snapshotExplainer:
      "This frozen summary is exactly what the reviewing officer sees — nothing added, nothing hidden.",
    snapshotPreAssessmentLabel: "Pre-assessment",
    snapshotRangeLabel: "Estimated range",
    snapshotRequestedLabel: "Requested",
    snapshotHashLabel: "Snapshot hash",
    snapshotDisclaimer:
      "Pre-assessment only — the final decision is made by a bank officer.",
    notEstimated: "Not estimated",
  },

  officer: {
    name: "L. Nassar",
    role: "Retail Credit · Desk 4",
    avatarInitials: "LN",
    consoleTitle: "Officer Console — Review Queue",
    consoleSubtitle:
      "Pre-assessments are advisory. Every decision on this screen is made by you.",
    waitJustNow: "just now",
    custYouSuffix: (accountRef: string) => `${accountRef} (you)`,
  },

  officerQueue: {
    filterAll: "All",
    filterFlagged: "Flagged",
    filterNeeds: "Needs documents",
    helperNote: "Amounts in SAR · LOW-confidence cases sorted to top",
    colCase: "Case #",
    colCustomer: "Customer",
    colProduct: "Product",
    colAmount: "Amount",
    colAiStatus: "AI status",
    colConfidence: "Confidence",
    colWaiting: "Waiting",
    aiLabel: (status) => {
      if (status === "eligible") return "LIKELY ELIGIBLE";
      if (status === "needsInfo") return "NEEDS INFO";
      return "UNLIKELY";
    },
    confidenceLow: "LOW",
    confidenceNormal: "NORMAL",
    empty: "No cases in this filter — the queue is clear here.",
    placeholderNote: "Officer console arrives in plan 002.",
  },

  officerCase: {
    backToQueue: "‹ Queue",
    copilotShow: "‹ Show copilot",
    copilotHide: "Hide copilot ›",
    assistantBriefEyebrow: "ASSISTANT BRIEF",
    estimatedRangeEyebrow: "Estimated range",
    snapshotHashLabel: "SNAPSHOT HASH",
    transcriptTitle: "Chat transcript",
    transcriptReadOnly: "· read-only",
    documentsTitle: "Uploaded documents",
    documentVerified: "Salary certificate.pdf",
    documentVerifiedMeta: "Verified · 3 pages · uploaded in chat",
    documentVerifiedChip: "VERIFIED",
    noDocuments: "No documents attached to this case.",
    reasonLabel: "Decision reason",
    reasonRequiredNote: "— required before any action",
    reasonPlaceholder:
      "Type your reason (e.g. income verified, DTI within limit)…",
    approve: "Approve",
    decline: "Decline",
    requestDocuments: "Request documents",
    reasonPrefix: (reason: string) => `Reason: ${reason}`,
    sentToCustomer: "✓ Sent to customer",
    draftReadyInCopilot: "Draft ready in copilot →",
    placeholderNote: "Officer console arrives in plan 002.",
  },

  copilot: {
    title: "Assistant copilot",
    scopedTo: (caseId: string) => `Scoped to ${caseId}`,
    inputPlaceholder: "Ask about this case…",
    seedMessage: (caseId: string) =>
      `I've loaded ${caseId}. Ask me anything about the rules — e.g. "why did R-07 pass?"`,
    draftedNotificationLabel: "DRAFTED NOTIFICATION TO CUSTOMER",
    confirmSend: "✓ Confirm & send to customer",
    answerTenure:
      "R-07 (salary tenure) passed because the customer's employment on file exceeds the 6-month minimum. It is the thinnest margin on LOW-confidence cases.",
    answerDti:
      "R-03 (debt-to-income) compares total monthly obligations to income. The 45% ceiling is a hard rule — anything above it fails automatically.",
    answerConfidence:
      "Confidence is LOW when one or more passing rules sit within 3 points of their threshold, so small data errors could flip the result. That's why it's flagged for you.",
    answerIncome:
      "R-02 (income verification) requires a salary certificate on file. Once uploaded and verified, the estimate firms up.",
    answerFallback: "I can only reason over the rules attached to this case.",
  },

  drafts: {
    approve: (
      productLower: string,
      amountFormatted: string,
      tenorSuffix: string,
      reason: string,
    ) =>
      `Dear customer, good news — your ${productLower} request has been approved for ${amountFormatted}${tenorSuffix}. ${reason} Please continue to the contract step to finalise.`,
    decline: (productLower: string, reason: string) =>
      `Dear customer, after review we are unable to approve your ${productLower} request at this time. ${reason} You are welcome to reapply once your circumstances change.`,
    docs: (productLower: string, reason: string) =>
      `Dear customer, to continue reviewing your ${productLower} request we need an additional document. ${reason} Please upload it from the chat and we'll pick the review straight back up.`,
    tenorSuffix: (months: number) =>
      months > 0 ? ` over ${months} months` : "",
  },
} satisfies Translations;
