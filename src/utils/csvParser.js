import Papa from 'papaparse';

export const STANDARD_FIELDS = [
  {
    key: 'churned',
    label: 'Churn Status (Core)',
    required: true,
    aliases: ['churned', 'churn', 'is_churned', 'customer_status', 'account_status', 'status', 'attrition', 'cancelled', 'canceled', 'exited'],
  },
  {
    key: 'customer_id',
    label: 'Customer ID',
    required: false,
    aliases: ['customer_id', 'customerid', 'id', 'user_id', 'account_id', 'cust_id'],
  },
  {
    key: 'cancellation_reason',
    label: 'Cancellation / Churn Reason',
    required: false,
    aliases: ['cancellation_reason', 'cancel_reason', 'churn_reason', 'exit_reason', 'reason'],
  },
  {
    key: 'plan_type',
    label: 'Contract / Billing Cycle (Monthly/Annual)',
    required: false,
    aliases: ['contract_type', 'plan_type', 'billing_cycle', 'billing_interval', 'subscription_type', 'interval', 'contract', 'billing'],
  },
  {
    key: 'plan_tier',
    label: 'Subscription Plan / Tier',
    required: false,
    aliases: ['subscription_plan', 'plan_tier', 'tier', 'plan', 'package', 'product'],
  },
  {
    key: 'monthly_revenue',
    label: 'Monthly Charge / Revenue (MRR)',
    required: false,
    aliases: ['monthly_charge', 'monthly_charges', 'monthly_revenue', 'mrr', 'revenue', 'price', 'amount', 'arpu', 'fee'],
  },
  {
    key: 'tenure_months',
    label: 'Tenure (Months)',
    required: false,
    aliases: ['tenure_months', 'tenure', 'months', 'subscription_length', 'months_active'],
  },
  {
    key: 'customer_segment',
    label: 'Customer Segment',
    required: false,
    aliases: ['customer_segment', 'segment', 'customer_type', 'account_type', 'company_size'],
  },
  {
    key: 'acquisition_channel',
    label: 'Acquisition Channel',
    required: false,
    aliases: ['acquisition_channel', 'channel', 'source', 'signup_source', 'marketing_channel'],
  },
  {
    key: 'age_group',
    label: 'Age / Age Group',
    required: false,
    aliases: ['customer_age', 'age_group', 'age_band', 'age_range', 'age'],
  },
  {
    key: 'gender',
    label: 'Gender',
    required: false,
    aliases: ['gender', 'sex'],
  },
  {
    key: 'region',
    label: 'Region / Country',
    required: false,
    aliases: ['region', 'country', 'state', 'location', 'geography', 'market', 'area'],
  },
  {
    key: 'signup_date',
    label: 'Signup Date',
    required: false,
    aliases: ['signup_date', 'start_date', 'created_at', 'join_date', 'registration_date'],
  },
  {
    key: 'cancel_date',
    label: 'Churn / Cancel Date',
    required: false,
    aliases: ['churn_date', 'cancel_date', 'end_date', 'cancelled_at', 'canceled_at'],
  },
  {
    key: 'support_tickets',
    label: 'Support Tickets',
    required: false,
    aliases: ['support_tickets_last_90d', 'support_tickets', 'tickets', 'support_calls', 'cases'],
  },
  {
    key: 'nps_score',
    label: 'Satisfaction / NPS Score',
    required: false,
    aliases: ['satisfaction_score', 'nps_score', 'nps', 'csat', 'satisfaction', 'rating'],
  },
  {
    key: 'payment_method',
    label: 'Payment Method',
    required: false,
    aliases: ['payment_method', 'payment', 'payment_type'],
  },
];

export function autoDetectMapping(headers) {
  const normalized = headers.map((h) => ({
    raw: h,
    clean: String(h).replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s-]+/g, '_'),
  }));

  const mapping = {};
  const usedHeaders = new Set();

  for (const field of STANDARD_FIELDS) {
    // 1. Exact alias match
    let match = normalized.find((h) => !usedHeaders.has(h.raw) && field.aliases.includes(h.clean));
    // 2. Partial alias match
    if (!match) {
      match = normalized.find(
        (h) => !usedHeaders.has(h.raw) && field.aliases.some((alias) => h.clean.includes(alias))
      );
    }
    if (match) {
      mapping[field.key] = match.raw;
      usedHeaders.add(match.raw);
    } else {
      mapping[field.key] = '';
    }
  }
  return mapping;
}

function toTitleCase(val, fallback = 'Unknown') {
  if (val === undefined || val === null) return fallback;
  const s = String(val).trim();
  if (!s) return fallback;
  // Preserve acronyms like UPI, DSL, SMB
  if (['upi', 'dsl', 'smb', 'vip'].includes(s.toLowerCase())) return s.toUpperCase();
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function parseChurnedValue(val, cancelDateFallback = '') {
  if (val !== undefined && val !== null && String(val).trim() !== '') {
    if (typeof val === 'number') return val > 0 ? 1 : 0;
    const s = String(val).trim().toLowerCase();
    if (['1', 'true', 'yes', 'y', 'churned', 'churn', 'cancelled', 'canceled', 'inactive', 'lost', 'exited'].includes(s)) {
      return 1;
    }
    if (['0', 'false', 'no', 'n', 'active', 'retained', 'current'].includes(s)) {
      return 0;
    }
  }
  // Fallback: if churn/cancel date is populated, treat as churned
  if (cancelDateFallback && String(cancelDateFallback).trim() !== '') {
    return 1;
  }
  return 0;
}

function normalizePlanType(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim().toLowerCase();
  if (!s) return null;
  if (s.includes('month')) return 'Monthly';
  if (s.includes('year') || s.includes('annual')) return 'Yearly';
  if (s.includes('quarter')) return 'Quarterly';
  if (s.includes('week')) return 'Weekly';
  return toTitleCase(s);
}

function normalizeAgeGroup(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  if (!s) return null;
  const num = Number(s);
  if (!Number.isNaN(num) && num > 0 && num < 120) {
    if (num < 25) return '18-24';
    if (num < 35) return '25-34';
    if (num < 45) return '35-44';
    if (num < 55) return '45-54';
    return '55+';
  }
  return s;
}

function toNumber(val, fallback = null) {
  if (val === undefined || val === null) return fallback;
  const s = String(val).trim();
  if (!s) return fallback;
  const cleaned = s.replace(/[$,€£₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

export function parseYearMonth(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const yr = m[1];
    const mo = m[2].padStart(2, '0');
    return `${yr}-${mo}`;
  }
  // MM/DD/YYYY or DD/MM/YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) {
    const p1 = parseInt(m[1], 10);
    const p2 = parseInt(m[2], 10);
    const yr = m[3];
    // If first part > 12 it's DD/MM/YYYY, otherwise assume MM/DD/YYYY
    const month = p1 > 12 ? p2 : p1;
    if (month >= 1 && month <= 12) {
      return `${yr}-${String(month).padStart(2, '0')}`;
    }
  }
  return null;
}

export function normalizeRows(rawRows, mapping) {
  const seenIds = new Set();
  const normalized = [];
  let duplicateCount = 0;

  for (let idx = 0; idx < rawRows.length; idx++) {
    const row = rawRows[idx];
    const hasData = Object.values(row).some((v) => v !== null && v !== undefined && String(v).trim() !== '');
    if (!hasData) continue;

    const get = (key) => (mapping[key] ? row[mapping[key]] : undefined);

    const rawId = get('customer_id') ? String(get('customer_id')).trim() : '';
    if (mapping.customer_id && rawId) {
      if (seenIds.has(rawId)) {
        duplicateCount += 1;
        continue;
      }
      seenIds.add(rawId);
    }

    const cancelDateRaw = get('cancel_date') ? String(get('cancel_date')).trim() : '';
    const churned = parseChurnedValue(get('churned'), cancelDateRaw);
    const rawReason = get('cancellation_reason');
    const cancellation_reason = churned
      ? rawReason && String(rawReason).trim() !== ''
        ? toTitleCase(rawReason)
        : 'Not Specified'
      : '';

    normalized.push({
      customer_id: rawId || `ROW-${idx + 1}`,
      churned,
      cancellation_reason,
      plan_type: normalizePlanType(get('plan_type')),
      plan_tier: get('plan_tier') ? toTitleCase(get('plan_tier'), null) : null,
      monthly_revenue: toNumber(get('monthly_revenue'), null),
      tenure_months: toNumber(get('tenure_months'), null),
      customer_segment: get('customer_segment') ? toTitleCase(get('customer_segment'), null) : null,
      acquisition_channel: get('acquisition_channel') ? toTitleCase(get('acquisition_channel'), null) : null,
      age_group: normalizeAgeGroup(get('age_group')),
      gender: get('gender') ? toTitleCase(get('gender'), null) : null,
      region: get('region') ? toTitleCase(get('region'), null) : null,
      signup_date: get('signup_date') ? String(get('signup_date')).trim() : '',
      cancel_date: cancelDateRaw,
      support_tickets: toNumber(get('support_tickets'), null),
      nps_score: toNumber(get('nps_score'), null),
      payment_method: get('payment_method') ? toTitleCase(get('payment_method'), null) : null,
    });
  }

  return { rows: normalized, duplicateCount };
}

export function parseCsvFile(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          reject(new Error('The uploaded CSV file is empty or could not be parsed.'));
          return;
        }
        const headers = results.meta.fields || Object.keys(results.data[0]);
        resolve({ headers, rawRows: results.data });
      },
      error: (err) => reject(err),
    });
  });
}

export function parseCsvText(text) {
  const cleanedText = text.replace(/^\uFEFF/, '');
  const results = Papa.parse(cleanedText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.replace(/^\uFEFF/, '').trim(),
  });
  const headers = results.meta.fields || (results.data[0] ? Object.keys(results.data[0]) : []);
  return { headers, rawRows: results.data || [] };
}
