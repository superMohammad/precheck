import { describe, expect, it } from 'vitest';
import { fmt, installment } from '../domain/money';
import { shortHash } from '../domain/snapshot';
import { timelineFor, viewQueue } from '../domain/rules';
import type { LoanRequest, OfficerCase, Verdict } from '../domain/types';

// These money vectors are the shared parity fixture: the Python engine
// (server/tests/test_money_parity.py) pins the exact same numbers.
describe('installment', () => {
  it('computes the flat-rate installment formula (parity with the Python engine)', () => {
    expect(installment(15000, 24)).toBe(694);
    expect(installment(20000, 24)).toBe(925);
  });
});

describe('fmt', () => {
  it('formats SAR amounts with Latin digits', () => {
    expect(fmt(48250)).toBe('SAR 48,250');
  });
});

describe('shortHash', () => {
  it('abbreviates a full digest to the 0xHHH…HHH display form', () => {
    expect(shortHash('3b1f0091ac9de29ac')).toBe('0x3B1…9AC');
  });
});

const ELIGIBLE_VERDICT: Verdict = {
  status: 'eligible',
  min: 18000,
  max: 22000,
  installment: 925,
  tenor: 24,
  confidence: 'normal',
  reasons: [{ rule: 'dti', pass: true, valuePct: 25, reqPct: 45 }],
  improvement: null,
  missing: null,
};

function makeRequest(status: LoanRequest['status']): LoanRequest {
  return {
    id: '#4821',
    caseId: 'C-4821',
    product: 'personal',
    amount: 20000,
    tenor: 24,
    verdict: ELIGIBLE_VERDICT,
    snapshotHash: '0x3B1…9AC',
    status,
    date: '16 Jul 2026, 14:30',
    forced: false,
    transcript: [],
    hasDocs: false,
    decision: null,
  };
}

describe('timelineFor', () => {
  it('marks under_review at the review step and leaves the decision pending', () => {
    const steps = timelineFor(makeRequest('under_review'));
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'active', 'pending']);
  });

  it('marks the decision step active once a decision status is set', () => {
    const steps = timelineFor(makeRequest('approved'));
    expect(steps[3]?.state).toBe('active');
  });
});

function makeCase(id: string, conf: OfficerCase['conf'], flagged: boolean): OfficerCase {
  return {
    id,
    ref: 'CUST·0000',
    product: 'personal',
    amount: 20000,
    ai: 'eligible',
    conf,
    wait: '5m',
    flagged,
    needsDocs: false,
    verdict: ELIGIBLE_VERDICT,
    snapshotHash: '0x3B1…9AC',
    transcript: [],
    hasDocs: false,
    brief: { kind: 'verbatim', text: 'brief' },
    reqId: null,
    isCustomer: false,
    sent: false,
    decisionType: null,
  };
}

describe('viewQueue', () => {
  it('sorts LOW-confidence cases ahead of normal ones', () => {
    const cases = [makeCase('C-1', 'normal', false), makeCase('C-2', 'low', true)];
    expect(viewQueue(cases, 'all').map((c) => c.id)).toEqual(['C-2', 'C-1']);
  });

  it('filters to flagged cases only', () => {
    const cases = [makeCase('C-1', 'normal', false), makeCase('C-2', 'low', true)];
    expect(viewQueue(cases, 'flagged').map((c) => c.id)).toEqual(['C-2']);
  });
});
