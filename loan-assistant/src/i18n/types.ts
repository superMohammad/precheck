import type {
  DecisionType,
  MissingDocument,
  Product,
  RequestStatus,
  RuleResult,
  SimahGrade,
  VerdictStatus,
} from "../domain/types";
import type { CtaAction, StatusPill } from "../domain/rules";

export type Locale = "en" | "ar";

type RuleId = RuleResult["rule"];

// Every user-visible string in the app lives here, typed and exhaustive.
// en.ts and ar.ts each `satisfies Translations` so a missing key fails
// typecheck (see src/test/domain.test.ts sibling i18n gate in Step 3).
export interface Translations {
  nav: {
    brand: string;
    tagline: string;
    home: string;
    landing: string;
    chat: string;
    requests: string;
    officerQueue: string;
    localeToggleAriaLabel: string;
  };

  common: {
    back: string;
    dash: string;
    loading: string;
  };

  product: {
    label: (product: Product) => string;
  };

  home: {
    greeting: string;
    customerName: string;
    avatarInitials: string;
    accountLabel: string;
    quickTransfer: string;
    quickPay: string;
    quickCards: string;
    servicesHeading: string;
    featuredTitle: string;
    featuredBadgeNew: string;
    featuredSubtitle: string;
    tileTransfers: string;
    tileCards: string;
    tileBills: string;
    tileBeneficiaries: string;
    tileStatements: string;
    tileMore: string;
  };

  landing: {
    heroTitle: string;
    introLine1: string;
    introLine2: string;
    introLine3: string;
    /** Mandatory trust touchpoint 1 — do not paraphrase. */
    trustLine: string;
    trustLineIcon: string;
    consentLine: string;
    consentAuditNote: string;
    startNewRequest: string;
    myRequests: string;
    bilingualFootnote: string;
  };

  chat: {
    title: string;
    online: string;
    requestsButton: string;
    /** Mandatory trust touchpoint 2 — do not paraphrase. */
    banner: string;
    inputPlaceholder: string;
    sendAria: string;
    uploadAria: string;
    chipsHintProduct: string;
    chipsHintAmount: string;
    chipsHintTenor: string;
    months: (count: number) => string;
    errorFallback: string;
  };

  messages: {
    agentGreeting: () => string;
    agentAskAmount: (product: Product) => string;
    agentAskTenor: () => string;
    agentTryDifferentAmount: () => string;
    agentDraftFallbackAmount: () => string;
    agentDraftFallbackProduct: () => string;
    agentDraftFallbackOther: () => string;
    agentSubmittedFollowup: () => string;
    systemDocReceived: () => string;
    systemRequestSent: (requestId: string, time: string) => string;
    customerChoseProduct: (product: Product) => string;
    customerChoseAmount: (amount: number) => string;
    customerChoseTenor: (months: number) => string;
    briefEligible: (
      product: Product,
      amount: number,
      min: number,
      max: number,
      lowConfidence: boolean,
    ) => string;
    briefNeedsInfo: (product: Product, amount: number) => string;
    briefIneligible: (product: Product, amount: number) => string;
  };

  typing: {
    salary: string;
    balances: string;
    rules: string;
    docReassess: string;
  };

  assessmentCard: {
    estimatedAmountEyebrow: string;
    installmentLine: (amountFormatted: string, tenorMonths: number) => string;
    lowConfidenceBadge: string;
    borderlineNote: string;
    whyEyebrow: string;
    improvementCard: (
      reductionAmountFormatted: string,
      targetDtiPct: number,
    ) => string;
    /** Mandatory trust touchpoint 3 — do not paraphrase. */
    disclaimer: string;
    ctaLabel: (action: CtaAction) => string;
    tryDifferentAmount: string;
    statusLabel: (status: VerdictStatus) => string;
    missingIntro: (document: MissingDocument) => string;
  };

  documents: {
    salaryCertificateShort: string;
    salaryCertificateLong: string;
    notOnFile: string;
    required: string;
  };

  rules: {
    name: (rule: RuleId) => string;
    dtiDetail: (valuePct: number, reqPct: number) => string;
    tenureDetail: (valueMonths: number, reqMonths: number) => string;
    simahDetail: (value: SimahGrade, req: SimahGrade) => string;
    incomeDetail: (onFile: boolean) => string;
    simahGradeLabel: (grade: SimahGrade) => string;
    rulesEvaluatedEyebrow: string;
  };

  decisionBubble: {
    headerPrefix: string;
    chipLabel: (type: DecisionType) => string;
    officersNoteLabel: string;
    continueToContract: string;
  };

  upload: {
    title: string;
    subtitlePrefix: string;
    cameraLabel: string;
    chooseFileLabel: string;
    fileName: string;
    uploadingStatus: string;
    receivedStatus: string;
    cancel: string;
  };

  pushToast: {
    brandNow: string;
    title: (type: DecisionType) => string;
    body: (type: DecisionType) => string;
  };

  statusPillLabel: (pill: StatusPill) => string;

  requests: {
    title: string;
    emptyTitle: string;
    emptySubtitle: string;
    chipLabel: (status: RequestStatus) => string;
  };

  requestDetail: {
    progressEyebrow: string;
    timelineTitlePreAssessed: string;
    timelineTitleSubmitted: string;
    timelineTitleUnderReview: string;
    timelineTitleDecision: string;
    timelinePreAssessedSub: string;
    timelineWithOfficer: string;
    timelineWaiting: string;
    timelineDecisionPending: string;
    timelineDecisionDecidedFallback: string;
    timelineDecisionType: (type: DecisionType) => string;
    snapshotHeader: string;
    snapshotExplainer: string;
    snapshotPreAssessmentLabel: string;
    snapshotRangeLabel: string;
    snapshotRequestedLabel: string;
    snapshotHashLabel: string;
    snapshotDisclaimer: string;
    notEstimated: string;
  };

  officer: {
    name: string;
    role: string;
    avatarInitials: string;
    consoleTitle: string;
    consoleSubtitle: string;
    waitJustNow: string;
    custYouSuffix: (accountRef: string) => string;
  };

  officerQueue: {
    filterAll: string;
    filterFlagged: string;
    filterNeeds: string;
    helperNote: string;
    colCase: string;
    colCustomer: string;
    colProduct: string;
    colAmount: string;
    colAiStatus: string;
    colConfidence: string;
    colWaiting: string;
    aiLabel: (status: VerdictStatus) => string;
    confidenceLow: string;
    confidenceNormal: string;
    empty: string;
    placeholderNote: string;
  };

  officerCase: {
    backToQueue: string;
    copilotShow: string;
    copilotHide: string;
    assistantBriefEyebrow: string;
    estimatedRangeEyebrow: string;
    snapshotHashLabel: string;
    transcriptTitle: string;
    transcriptReadOnly: string;
    documentsTitle: string;
    documentVerified: string;
    documentVerifiedMeta: string;
    documentVerifiedChip: string;
    noDocuments: string;
    reasonLabel: string;
    reasonRequiredNote: string;
    reasonPlaceholder: string;
    approve: string;
    decline: string;
    requestDocuments: string;
    reasonPrefix: (reason: string) => string;
    sentToCustomer: string;
    draftReadyInCopilot: string;
    placeholderNote: string;
  };

  copilot: {
    title: string;
    scopedTo: (caseId: string) => string;
    inputPlaceholder: string;
    seedMessage: (caseId: string) => string;
    draftedNotificationLabel: string;
    confirmSend: string;
    answerTenure: string;
    answerDti: string;
    answerConfidence: string;
    answerIncome: string;
    answerFallback: string;
  };

  drafts: {
    approve: (
      productLower: string,
      amountFormatted: string,
      tenorSuffix: string,
      reason: string,
    ) => string;
    decline: (productLower: string, reason: string) => string;
    docs: (productLower: string, reason: string) => string;
    tenorSuffix: (months: number) => string;
  };
}
