import { fmt, fmtNumber } from "../domain/money";
import { splitMonths } from "../domain/rules";
import type { Product, SimahGrade } from "../domain/types";
import type { Translations } from "./types";

function productLabel(product: Product): string {
  if (product === "personal") return "قرض شخصي";
  if (product === "car") return "قرض سيارة";
  return "زيادة حد البطاقة";
}

function durationLabel(totalMonths: number): string {
  const { years, months } = splitMonths(totalMonths);
  if (years > 0 && months > 0) return `${years} سنة و${months} شهر`;
  if (years > 0) return `${years} سنة`;
  return `${months} شهر`;
}

function simahGradeLabel(grade: SimahGrade): string {
  if (grade === "excellent") return "ممتاز";
  if (grade === "good") return "جيد";
  return "مقبول";
}

const documents = {
  salaryCertificateShort: "شهادة راتب",
  salaryCertificateLong: "شهادة راتب (آخر 3 أشهر)",
  notOnFile: "غير متوفرة في الملف",
  required: "مطلوبة",
};

export const ar = {
  nav: {
    brand: "مساعد التمويل",
    tagline: "نموذج تجريبي قابل للتصفح",
    home: "الرئيسية البنكية",
    landing: "صفحة التعريف",
    chat: "المحادثة",
    requests: "طلباتي",
    officerQueue: "قائمة الموظف",
    localeToggleAriaLabel: "التبديل إلى الإنجليزية",
  },

  common: {
    back: "رجوع",
    dash: "—",
    loading: "جارٍ التحميل…",
  },

  product: {
    label: productLabel,
  },

  home: {
    greeting: "مساء الخير،",
    customerName: "فيصل الحربي",
    avatarInitials: "ف.ح",
    accountLabel: "الحساب الجاري · ••4471",
    quickTransfer: "تحويل",
    quickPay: "دفع",
    quickCards: "البطاقات",
    servicesHeading: "الخدمات",
    featuredTitle: "مساعد التمويل",
    featuredBadgeNew: "جديد",
    featuredSubtitle: "احصل على إجابة خلال دقائق",
    tileTransfers: "التحويلات",
    tileCards: "البطاقات",
    tileBills: "الفواتير",
    tileBeneficiaries: "المستفيدون",
    tileStatements: "كشوف الحساب",
    tileMore: "المزيد",
  },

  landing: {
    heroTitle: "تعرّف على مساعد التمويل",
    introLine1: "اسأل عن تمويل وسأتحقق من حسابك خلال ثوانٍ.",
    introLine2: "أُقدّر لك المبلغ المتوقع حصولك عليه وسبب ذلك.",
    introLine3: "ترسل الطلب إلى البنك بضغطة واحدة.",
    trustLine:
      "أقدّم تقييمات مبدئية فقط. القرار النهائي يتخذه دائمًا موظف البنك.",
    trustLineIcon: "⚖️",
    consentLine:
      "استخدام بيانات حسابي (الراتب، الأرصدة، السجل الائتماني) لهذا التقييم.",
    consentAuditNote: "يُسجَّل هذا الخيار في سجل التدقيق لدى البنك.",
    startNewRequest: "ابدأ طلبًا جديدًا",
    myRequests: "طلباتي",
    bilingualFootnote: "التطبيق متاح أيضًا بالإنجليزية.",
  },

  chat: {
    title: "مساعد التمويل",
    online: "متصل الآن",
    requestsButton: "الطلبات",
    banner: "تقييم مبدئي · القرار النهائي لموظف البنك",
    inputPlaceholder: "اكتب رسالة…",
    sendAria: "إرسال الرسالة",
    uploadAria: "إرفاق مستند",
    chipsHintProduct: "اختر منتجًا",
    chipsHintAmount: "اختر مبلغًا — أو أدخل مبلغك الخاص",
    chipsHintTenor: "اختر مدة السداد",
    months: (count: number) => `${count} شهرًا`,
    errorFallback: "عذرًا، حدث خطأ لدينا. يُرجى المحاولة مرة أخرى.",
  },

  messages: {
    agentGreeting: () =>
      "مرحبًا فيصل. يمكنني تقديم تقييم مبدئي سريع لطلب تمويل. ما المنتج الذي يهمك؟",
    agentAskAmount: (product: Product) =>
      product === "card"
        ? "تمام. ما مقدار زيادة الحد الذي ترغب فيه؟"
        : "اختيار موفق. كم المبلغ الذي ترغب في اقتراضه؟",
    agentAskTenor: () => "وعلى أي مدة ترغب في السداد؟",
    agentTryDifferentAmount: () =>
      "بالتأكيد — اختر مبلغًا مختلفًا وسأعيد حساب التقدير.",
    agentDraftFallbackAmount: () =>
      "لم أتمكن من قراءة ذلك كمبلغ. جرّب رقمًا مثل 10000، أو اختر أحد الخيارات أدناه.",
    agentDraftFallbackProduct: () =>
      "الرجاء اختيار أحد المنتجات أدناه حتى أطبّق القواعد الصحيحة.",
    agentDraftFallbackOther: () =>
      "يمكنك الضغط على أحد الخيارات أدناه للمتابعة.",
    agentSubmittedFollowup: () =>
      "طلبك الآن لدى البنك — هذا تقييم مبدئي فقط، والقرار النهائي يعود لموظف البنك. عادةً سيصلك الرد خلال ساعات قليلة.",
    systemDocReceived: () => "📄 تم استلام شهادة الراتب",
    systemRequestSent: (requestId: string, time: string) =>
      `تم إرسال الطلب ${requestId} · ${time}`,
    customerChoseProduct: (product: Product) => productLabel(product),
    customerChoseAmount: (amount: number) => fmt(amount),
    customerChoseTenor: (months: number) => `${months} شهرًا`,
    briefEligible: (
      product: Product,
      amount: number,
      min: number,
      max: number,
      lowConfidence: boolean,
    ) =>
      `يطلب العميل ${productLabel(product)} بمبلغ ${fmt(amount)}. جميع القواعد الثلاث تحقّقت${
        lowConfidence
          ? "، لكن الثقة منخفضة لأن مدة الدخل قصيرة — يُنصح بمراجعة دقيقة."
          : "؛ والملف نظيف."
      } النطاق التقديري ${fmt(min)}–${fmtNumber(max)}.`,
    briefNeedsInfo: (product: Product, amount: number) =>
      `يطلب العميل ${productLabel(product)} بمبلغ ${fmt(amount)}. تعذّر التحقق من الدخل من الملف — يلزم تقديم شهادة راتب لتقدير موثوق.`,
    briefIneligible: (product: Product, amount: number) =>
      `يطلب العميل ${productLabel(product)} بمبلغ ${fmt(amount)}. لم تتحقق القاعدة R-03 (نسبة الدين إلى الدخل 52% مقابل حد 45%). أُحيل الطلب للمراجعة البشرية رغم التقييم المبدئي.`,
  },

  typing: {
    salary: "جارٍ التحقق من سجل الراتب…",
    balances: "جارٍ التحقق من أرصدة الحساب…",
    rules: "جارٍ تطبيق قواعد الأهلية…",
    docReassess: "تم استلام المستند، جارٍ إعادة التقييم…",
  },

  assessmentCard: {
    estimatedAmountEyebrow: "المبلغ التقديري",
    installmentLine: (amountFormatted: string, tenorMonths: number) =>
      `≈ ${amountFormatted} شهريًا · ${tenorMonths} شهرًا`,
    lowConfidenceBadge: "ثقة منخفضة",
    borderlineNote: "حالة حدّية — سيراجعها أحد الموظفين عن كثب.",
    whyEyebrow: "السبب",
    improvementCard: (reductionAmountFormatted: string, targetDtiPct: number) =>
      `خفض رصيد البطاقة بمقدار ${reductionAmountFormatted} تقريبًا سيجعل نسبة الدين إلى الدخل ~${targetDtiPct}% — ضمن حد 45%.`,
    disclaimer:
      "تقييم مبدئي استرشادي — ليس عرضًا أو موافقة. القرار النهائي يتخذه موظف البنك.",
    ctaLabel: (action) => {
      if (action === "submit") return "إرسال الطلب إلى البنك";
      if (action === "upload") return "رفع المستند";
      return "إرسال على أي حال للمراجعة البشرية";
    },
    tryDifferentAmount: "↻ جرّب مبلغًا مختلفًا",
    statusLabel: (status) => {
      if (status === "eligible") return "مؤهل على الأرجح";
      if (status === "needsInfo") return "يلزم مزيد من المعلومات";
      return "غير مؤهل على الأرجح";
    },
    missingIntro: (document) => {
      if (document === "salaryCertificate") {
        return `لإتمام التقدير أحتاج إلى: ${documents.salaryCertificateLong}`;
      }
      return "لإتمام التقدير أحتاج إلى مزيد من المعلومات.";
    },
  },

  documents,

  rules: {
    name: (rule) => {
      if (rule === "dti") return "نسبة الدين إلى الدخل · R-03";
      if (rule === "salaryTenure") return "مدة الاستقرار الوظيفي · R-07";
      if (rule === "simah") return "السجل الائتماني · SIMAH · R-11";
      return "التحقق من الدخل · R-02";
    },
    dtiDetail: (valuePct: number, reqPct: number) =>
      `${valuePct}% · الحد ${reqPct}%`,
    tenureDetail: (valueMonths: number, reqMonths: number) =>
      `${durationLabel(valueMonths)} · الحد الأدنى ${durationLabel(reqMonths)}`,
    simahDetail: (value: SimahGrade, req: SimahGrade) =>
      `${simahGradeLabel(value)} · الحد الأدنى ${simahGradeLabel(req)}`,
    incomeDetail: (onFile: boolean) =>
      `${onFile ? documents.salaryCertificateShort : documents.notOnFile} · ${documents.required}`,
    simahGradeLabel,
    rulesEvaluatedEyebrow: "القواعد المُقيَّمة",
  },

  decisionBubble: {
    headerPrefix: "قرار من",
    chipLabel: (type) => {
      if (type === "approve") return "تمت الموافقة";
      if (type === "decline") return "مرفوض";
      return "مستندات مطلوبة";
    },
    officersNoteLabel: "ملاحظة الموظف:",
    continueToContract: "المتابعة إلى العقد",
  },

  upload: {
    title: "رفع مستند",
    subtitlePrefix: "نوع المستند:",
    cameraLabel: "الكاميرا",
    chooseFileLabel: "اختيار ملف",
    fileName: "شهادة_الراتب.pdf",
    uploadingStatus: "جارٍ الرفع بأمان…",
    receivedStatus: "تم الاستلام، جارٍ إعادة التقييم…",
    cancel: "إلغاء",
  },

  pushToast: {
    brandNow: "مساعد التمويل · الآن",
    title: (type) =>
      type === "docs" ? "إجراء مطلوب بشأن طلبك" : "قرار بشأن طلبك",
    body: (type) => {
      if (type === "approve")
        return "راجع أحد الموظفين طلبك وردّ عليه — اضغط للعرض.";
      if (type === "decline") return "راجع أحد الموظفين طلبك — اضغط للعرض.";
      return "يحتاج البنك مستندًا إضافيًا — اضغط للمتابعة.";
    },
  },

  statusPillLabel: (pill) => {
    if (pill === "approved") return "تمت الموافقة من الموظف";
    if (pill === "declined") return "مرفوض من الموظف";
    if (pill === "docs") return "الموظف طلب مستندات";
    return "لدى البنك — قيد المراجعة";
  },

  requests: {
    title: "طلباتي",
    emptyTitle: "لا توجد طلبات بعد",
    emptySubtitle: "ابدأ طلبًا من المحادثة وسأقيّمه مبدئيًا خلال ثوانٍ.",
    chipLabel: (status) => {
      if (status === "approved") return "تمت الموافقة";
      if (status === "declined") return "مرفوض";
      if (status === "needs_docs") return "مستندات مطلوبة";
      return "قيد المراجعة";
    },
  },

  requestDetail: {
    progressEyebrow: "الحالة",
    timelineTitlePreAssessed: "تقييم مبدئي",
    timelineTitleSubmitted: "تم الإرسال",
    timelineTitleUnderReview: "قيد المراجعة",
    timelineTitleDecision: "القرار",
    timelinePreAssessedSub: "تم توليد التقدير في المحادثة",
    timelineWithOfficer: "لدى موظف البنك",
    timelineWaiting: "قيد الانتظار",
    timelineDecisionPending: "معلّق",
    timelineDecisionDecidedFallback: "تم البت فيه",
    timelineDecisionType: (type) => {
      if (type === "approve") return "تمت الموافقة من الموظف";
      if (type === "decline") return "مرفوض من الموظف";
      return "طُلبت مستندات إضافية";
    },
    snapshotHeader: "اللقطة المُرسلة إلى الموظف",
    snapshotExplainer:
      "هذا الملخص المجمَّد هو بالضبط ما يراه الموظف المراجع — لا إضافة ولا إخفاء.",
    snapshotPreAssessmentLabel: "التقييم المبدئي",
    snapshotRangeLabel: "النطاق التقديري",
    snapshotRequestedLabel: "المبلغ المطلوب",
    snapshotHashLabel: "بصمة اللقطة",
    snapshotDisclaimer: "تقييم مبدئي فقط — القرار النهائي يتخذه موظف البنك.",
    notEstimated: "غير مُقدَّر",
  },

  officer: {
    name: "ل. نصّار",
    role: "الائتمان التجزئي · مكتب 4",
    avatarInitials: "ل.ن",
    consoleTitle: "وحدة تحكم الموظف — قائمة المراجعة",
    consoleSubtitle:
      "التقييمات المبدئية استرشادية. كل قرار في هذه الشاشة يتخذه الموظف.",
    waitJustNow: "الآن",
    custYouSuffix: (accountRef: string) => `${accountRef} (أنت)`,
  },

  officerQueue: {
    filterAll: "الكل",
    filterFlagged: "مُعلَّم",
    filterNeeds: "يحتاج مستندات",
    helperNote: "المبالغ بالريال السعودي · الحالات منخفضة الثقة تُرتَّب أولًا",
    colCase: "رقم الحالة",
    colCustomer: "العميل",
    colProduct: "المنتج",
    colAmount: "المبلغ",
    colAiStatus: "حالة الذكاء الاصطناعي",
    colConfidence: "الثقة",
    colWaiting: "الانتظار",
    aiLabel: (status) => {
      if (status === "eligible") return "مؤهل على الأرجح";
      if (status === "needsInfo") return "يلزم معلومات";
      return "غير مؤهل";
    },
    confidenceLow: "منخفضة",
    confidenceNormal: "عادية",
    empty: "لا توجد حالات في هذا التصفية — القائمة فارغة هنا.",
    placeholderNote: "وحدة تحكم الموظف ستتوفر في الخطة 002.",
  },

  officerCase: {
    backToQueue: "‹ القائمة",
    copilotShow: "‹ إظهار المساعد",
    copilotHide: "إخفاء المساعد ›",
    assistantBriefEyebrow: "ملخص المساعد",
    estimatedRangeEyebrow: "النطاق التقديري",
    snapshotHashLabel: "بصمة اللقطة",
    transcriptTitle: "نص المحادثة",
    transcriptReadOnly: "· للقراءة فقط",
    documentsTitle: "المستندات المرفوعة",
    documentVerified: "شهادة_الراتب.pdf",
    documentVerifiedMeta: "تم التحقق · 3 صفحات · مرفوعة من المحادثة",
    documentVerifiedChip: "تم التحقق",
    noDocuments: "لا توجد مستندات مرفقة بهذه الحالة.",
    reasonLabel: "سبب القرار",
    reasonRequiredNote: "— مطلوب قبل اتخاذ أي إجراء",
    reasonPlaceholder:
      "اكتب السبب (مثل: تم التحقق من الدخل، نسبة الدين ضمن الحد)…",
    approve: "موافقة",
    decline: "رفض",
    requestDocuments: "طلب مستندات",
    reasonPrefix: (reason: string) => `السبب: ${reason}`,
    sentToCustomer: "✓ تم الإرسال إلى العميل",
    draftReadyInCopilot: "المسودة جاهزة في المساعد ←",
    placeholderNote: "وحدة تحكم الموظف ستتوفر في الخطة 002.",
  },

  copilot: {
    title: "مساعد الموظف",
    scopedTo: (caseId: string) => `مخصص للحالة ${caseId}`,
    inputPlaceholder: "اسأل عن هذه الحالة…",
    seedMessage: (caseId: string) =>
      `تم تحميل ${caseId}. اسألني عن القواعد — مثل: "لماذا تحققت R-07؟"`,
    draftedNotificationLabel: "مسودة الإشعار للعميل",
    confirmSend: "✓ تأكيد الإرسال إلى العميل",
    answerTenure:
      "تحققت R-07 (مدة الاستقرار الوظيفي) لأن مدة عمل العميل المسجلة تتجاوز الحد الأدنى 6 أشهر. وهي أضيق هامش في الحالات منخفضة الثقة.",
    answerDti:
      "تقارن R-03 (نسبة الدين إلى الدخل) إجمالي الالتزامات الشهرية بالدخل. سقف 45% قاعدة صارمة — أي تجاوز له يعني الفشل تلقائيًا.",
    answerConfidence:
      "تكون الثقة منخفضة عندما تقترب إحدى القواعد المتحققة من حدها بأقل من 3 نقاط، فقد يقلب أي خطأ بسيط في البيانات النتيجة. لهذا تم تعليم الحالة لك.",
    answerIncome:
      "تتطلب R-02 (التحقق من الدخل) وجود شهادة راتب في الملف. بعد رفعها والتحقق منها، يصبح التقدير أكثر ثباتًا.",
    answerFallback: "يمكنني الاستدلال فقط من القواعد المرتبطة بهذه الحالة.",
  },

  drafts: {
    approve: (
      productLower: string,
      amountFormatted: string,
      tenorSuffix: string,
      reason: string,
    ) =>
      `عزيزي العميل، خبر سار — تمت الموافقة على طلب ${productLower} بمبلغ ${amountFormatted}${tenorSuffix}. ${reason} يُرجى المتابعة إلى خطوة العقد للإتمام.`,
    decline: (productLower: string, reason: string) =>
      `عزيزي العميل، بعد المراجعة، لا يمكننا الموافقة على طلب ${productLower} في الوقت الحالي. ${reason} نرحب بإعادة التقديم عند تغيّر ظروفك.`,
    docs: (productLower: string, reason: string) =>
      `عزيزي العميل، لمتابعة مراجعة طلب ${productLower} نحتاج مستندًا إضافيًا. ${reason} يُرجى رفعه من المحادثة وسنستكمل المراجعة فورًا.`,
    tenorSuffix: (months: number) =>
      months > 0 ? ` على مدى ${months} شهرًا` : "",
  },
} satisfies Translations;
