import { parseYearMonth } from './csvParser.js';

function groupChurn(rows, keySelector, sortBy = 'churnRate') {
  const map = new Map();
  let hasAnyNonNull = false;

  for (const r of rows) {
    const raw = keySelector(r);
    if (raw !== null && raw !== undefined && raw !== '') {
      hasAnyNonNull = true;
    }
    const k = raw || 'Not Provided';
    if (!map.has(k)) {
      map.set(k, {
        name: k,
        total: 0,
        churned: 0,
        retained: 0,
        lostMRR: 0,
        activeMRR: 0,
        tenureSum: 0,
        tenureCount: 0,
        ticketSum: 0,
      });
    }
    const g = map.get(k);
    g.total += 1;
    if (r.tenure_months !== null) {
      g.tenureSum += r.tenure_months;
      g.tenureCount += 1;
    }
    g.ticketSum += r.support_tickets || 0;
    if (r.churned === 1) {
      g.churned += 1;
      g.lostMRR += r.monthly_revenue || 0;
    } else {
      g.retained += 1;
      g.activeMRR += r.monthly_revenue || 0;
    }
  }

  if (!hasAnyNonNull) return [];

  const list = Array.from(map.values()).map((g) => ({
    ...g,
    churnRate: g.total > 0 ? +((g.churned / g.total) * 100).toFixed(1) : 0,
    retentionRate: g.total > 0 ? +((g.retained / g.total) * 100).toFixed(1) : 0,
    avgTenure: g.tenureCount > 0 ? +(g.tenureSum / g.tenureCount).toFixed(1) : 0,
    avgTickets: g.total > 0 ? +(g.ticketSum / g.total).toFixed(1) : 0,
    lostMRR: +g.lostMRR.toFixed(2),
    activeMRR: +g.activeMRR.toFixed(2),
  }));

  if (sortBy === 'churnRate') {
    list.sort((a, b) => b.churnRate - a.churnRate);
  } else if (sortBy === 'total') {
    list.sort((a, b) => b.total - a.total);
  }
  return list;
}

function getTenureBand(months) {
  if (months === null || months === undefined) return null;
  if (months <= 3) return '0-3 months';
  if (months <= 6) return '4-6 months';
  if (months <= 12) return '7-12 months';
  return '12+ months';
}

export function computeChurnAnalytics(rows) {
  const totalCustomers = rows.length;
  const churnedRows = rows.filter((r) => r.churned === 1);
  const retainedRows = rows.filter((r) => r.churned === 0);

  const churnedCustomers = churnedRows.length;
  const retainedCustomers = retainedRows.length;
  const churnRate = totalCustomers > 0 ? +((churnedCustomers / totalCustomers) * 100).toFixed(1) : 0;
  const retentionRate = totalCustomers > 0 ? +((retainedCustomers / totalCustomers) * 100).toFixed(1) : 0;

  const hasRevenue = rows.some((r) => r.monthly_revenue !== null);
  const hasTenure = rows.some((r) => r.tenure_months !== null);
  const hasTickets = rows.some((r) => r.support_tickets !== null);
  const hasNps = rows.some((r) => r.nps_score !== null);

  const activeMRR = +retainedRows.reduce((s, r) => s + (r.monthly_revenue || 0), 0).toFixed(2);
  const lostMRR = +churnedRows.reduce((s, r) => s + (r.monthly_revenue || 0), 0).toFixed(2);
  const totalMRR = +(activeMRR + lostMRR).toFixed(2);

  const churnedTenureRows = churnedRows.filter((r) => r.tenure_months !== null);
  const retainedTenureRows = retainedRows.filter((r) => r.tenure_months !== null);
  const avgTenureChurned = churnedTenureRows.length
    ? +(churnedTenureRows.reduce((s, r) => s + r.tenure_months, 0) / churnedTenureRows.length).toFixed(1)
    : null;
  const avgTenureRetained = retainedTenureRows.length
    ? +(retainedTenureRows.reduce((s, r) => s + r.tenure_months, 0) / retainedTenureRows.length).toFixed(1)
    : null;

  const churnedWithNps = churnedRows.filter((r) => r.nps_score !== null && !Number.isNaN(r.nps_score));
  const retainedWithNps = retainedRows.filter((r) => r.nps_score !== null && !Number.isNaN(r.nps_score));
  const maxNps = hasNps ? Math.max(...rows.filter((r) => r.nps_score !== null).map((r) => r.nps_score)) : 10;
  const lowNpsThreshold = maxNps <= 5 ? 2 : 6;

  const avgNpsChurned = churnedWithNps.length
    ? +(churnedWithNps.reduce((s, r) => s + r.nps_score, 0) / churnedWithNps.length).toFixed(1)
    : null;
  const avgNpsRetained = retainedWithNps.length
    ? +(retainedWithNps.reduce((s, r) => s + r.nps_score, 0) / retainedWithNps.length).toFixed(1)
    : null;

  const churnedTickets = churnedRows.filter((r) => r.support_tickets !== null);
  const retainedTickets = retainedRows.filter((r) => r.support_tickets !== null);
  const avgTicketsChurned = churnedTickets.length
    ? +(churnedTickets.reduce((s, r) => s + r.support_tickets, 0) / churnedTickets.length).toFixed(1)
    : null;
  const avgTicketsRetained = retainedTickets.length
    ? +(retainedTickets.reduce((s, r) => s + r.support_tickets, 0) / retainedTickets.length).toFixed(1)
    : null;

  // Cancellation reasons
  const reasonMap = new Map();
  let hasRealReasons = false;
  for (const r of churnedRows) {
    const reason = r.cancellation_reason || 'Not Specified';
    if (reason !== 'Not Specified') hasRealReasons = true;
    if (!reasonMap.has(reason)) {
      reasonMap.set(reason, { reason, count: 0, lostMRR: 0, tenureSum: 0, tenureCount: 0 });
    }
    const item = reasonMap.get(reason);
    item.count += 1;
    item.lostMRR += r.monthly_revenue || 0;
    if (r.tenure_months !== null) {
      item.tenureSum += r.tenure_months;
      item.tenureCount += 1;
    }
  }
  const cancellationReasons = hasRealReasons
    ? Array.from(reasonMap.values())
        .map((x) => ({
          ...x,
          pctOfChurn: churnedCustomers > 0 ? +((x.count / churnedCustomers) * 100).toFixed(1) : 0,
          lostMRR: +x.lostMRR.toFixed(2),
          avgTenure: x.tenureCount > 0 ? +(x.tenureSum / x.tenureCount).toFixed(1) : 0,
        }))
        .sort((a, b) => b.count - a.count)
    : [];

  // Optional Dimensions
  const bySegment = groupChurn(rows, (r) => r.customer_segment);
  const byChannel = groupChurn(rows, (r) => r.acquisition_channel);
  const byAgeGroup = groupChurn(rows, (r) => r.age_group, 'none').sort((a, b) => a.name.localeCompare(b.name));
  const byGender = groupChurn(rows, (r) => r.gender);
  const byRegion = groupChurn(rows, (r) => r.region);

  // Subscription Patterns
  const byPlanType = groupChurn(rows, (r) => r.plan_type);
  const byPlanTier = groupChurn(rows, (r) => r.plan_tier);
  const byPaymentMethod = groupChurn(rows, (r) => r.payment_method);

  const tenureOrder = ['0-3 months', '4-6 months', '7-12 months', '12+ months'];
  const byTenureBand = hasTenure
    ? groupChurn(rows, (r) => getTenureBand(r.tenure_months), 'none').sort(
        (a, b) => tenureOrder.indexOf(a.name) - tenureOrder.indexOf(b.name)
      )
    : [];

  // Monthly Signups vs Cancellations trend (supports YYYY-MM-DD and MM/DD/YYYY)
  const monthMap = new Map();
  const addMonth = (dateStr, field) => {
    const key = parseYearMonth(dateStr);
    if (!key) return;
    if (!monthMap.has(key)) {
      monthMap.set(key, { month: key, signups: 0, cancellations: 0, netGrowth: 0 });
    }
    monthMap.get(key)[field] += 1;
  };
  for (const r of rows) {
    if (r.signup_date) addMonth(r.signup_date, 'signups');
    if (r.churned === 1 && r.cancel_date) addMonth(r.cancel_date, 'cancellations');
  }
  const monthlyTrend = Array.from(monthMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      netGrowth: m.signups - m.cancellations,
    }));

  // High-risk active customers (adapts to available columns)
  const highRiskCustomers = retainedRows
    .map((r) => {
      let riskScore = 0;
      const riskFactors = [];
      if (r.plan_type === 'Monthly') {
        riskScore += 25;
        riskFactors.push('Monthly plan');
      }
      if (r.tenure_months !== null && r.tenure_months <= 3) {
        riskScore += 25;
        riskFactors.push('Early tenure (<=3m)');
      }
      if (r.support_tickets !== null && r.support_tickets >= 3) {
        riskScore += 30;
        riskFactors.push(`${r.support_tickets} support tickets`);
      }
      if (r.nps_score !== null && r.nps_score <= lowNpsThreshold) {
        riskScore += 25;
        riskFactors.push(`Low score (${r.nps_score})`);
      }
      return { ...r, riskScore: Math.min(100, riskScore), riskFactors };
    })
    .filter((r) => r.riskScore >= 45)
    .sort((a, b) => b.riskScore - a.riskScore || (b.monthly_revenue || 0) - (a.monthly_revenue || 0))
    .slice(0, 25);

  return {
    kpis: {
      totalCustomers,
      churnedCustomers,
      retainedCustomers,
      churnRate,
      retentionRate,
      activeMRR,
      lostMRR,
      totalMRR,
      avgTenureChurned,
      avgTenureRetained,
      avgNpsChurned,
      avgNpsRetained,
      avgTicketsChurned,
      avgTicketsRetained,
    },
    available: {
      hasRevenue,
      hasTenure,
      hasTickets,
      hasNps,
      hasReasons: cancellationReasons.length > 0,
      hasSegment: bySegment.length > 0,
      hasChannel: byChannel.length > 0,
      hasAgeGroup: byAgeGroup.length > 0,
      hasGender: byGender.length > 0,
      hasRegion: byRegion.length > 0,
      hasPlanType: byPlanType.length > 0,
      hasPlanTier: byPlanTier.length > 0,
      hasPaymentMethod: byPaymentMethod.length > 0,
      hasTrend: monthlyTrend.length > 0,
    },
    cancellationReasons,
    bySegment,
    byChannel,
    byAgeGroup,
    byGender,
    byRegion,
    byPlanType,
    byPlanTier,
    byPaymentMethod,
    byTenureBand,
    monthlyTrend,
    highRiskCustomers,
  };
}
