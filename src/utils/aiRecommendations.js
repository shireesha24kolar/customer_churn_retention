export function generateAiRecommendations(analytics) {
  const {
    kpis,
    available,
    cancellationReasons,
    bySegment,
    byChannel,
    byPlanTier,
    byAgeGroup,
    byRegion,
    byPlanType,
    byTenureBand,
    highRiskCustomers,
  } = analytics;

  const recommendations = [];

  // 1. Health Score Calculation (0 - 100)
  let healthScore = 100 - Math.min(60, kpis.churnRate * 1.6);
  const monthly = byPlanType.find((p) => p.name === 'Monthly');
  const yearly = byPlanType.find((p) => p.name === 'Yearly');
  if (monthly && yearly && monthly.churnRate > yearly.churnRate * 2) {
    healthScore -= 6;
  }
  if (
    kpis.avgTicketsChurned !== null &&
    kpis.avgTicketsRetained !== null &&
    kpis.avgTicketsChurned > kpis.avgTicketsRetained * 1.5
  ) {
    healthScore -= 5;
  }
  healthScore = Math.max(15, Math.min(98, Math.round(healthScore)));

  const riskLevel =
    kpis.churnRate >= 30 ? 'Critical' : kpis.churnRate >= 20 ? 'Elevated' : kpis.churnRate >= 12 ? 'Moderate' : 'Healthy';

  // 2. Billing Cycle Recommendation (Monthly vs Yearly)
  if (monthly && yearly && monthly.churnRate > yearly.churnRate + 5) {
    const gap = +(monthly.churnRate - yearly.churnRate).toFixed(1);
    const convertible = Math.round(monthly.retained * 0.25);
    const savedCustomers = Math.round(convertible * (gap / 100));
    recommendations.push({
      id: 'billing-migration',
      priority: 'High',
      category: 'Billing & Plan Migration',
      title: 'Convert Monthly Subscribers to Annual Commitments',
      evidence: `Monthly plans churn at ${monthly.churnRate}% compared to ${yearly.churnRate}% for Yearly plans (+${gap} percentage points higher).${
        available.hasRevenue ? ` Monthly plans account for $${monthly.lostMRR.toLocaleString()} in lost MRR.` : ''
      }`,
      actions: [
        'Offer a 2-months-free (15–17% discount) annual upgrade prompt at Month 2–3 when engagement peaks.',
        'Bundle priority support or exclusive perks for Annual/Quarterly subscribers.',
        'Introduce a Quarterly stepping-stone plan for price-sensitive Monthly users hesitant to commit to 12 months.',
      ],
      expectedImpact: `Converting 25% of retained Monthly users (~${convertible} accounts) could retain ~${Math.max(1, savedCustomers)} additional customers per cycle.`,
    });
  }

  // 3. Top Cancellation Reasons
  if (cancellationReasons.length > 0) {
    const top1 = cancellationReasons[0];
    const top2 = cancellationReasons[1];

    const reasonText = top1.reason.toLowerCase();
    let actions = [
      `Launch a targeted exit-survey follow-up campaign for "${top1.reason}" cancellations with a tailored win-back offer.`,
      'Add an automated pause-subscription option (1–3 months) inside the cancel flow to retain temporarily inactive users.',
    ];
    let category = 'Retention & Win-Back';

    if (reasonText.includes('price') || reasonText.includes('cost') || reasonText.includes('budget')) {
      category = 'Pricing & Packaging';
      actions = [
        'Introduce a lower-cost Starter/Lite tier or usage-based plan so price-sensitive users downgrade instead of cancelling.',
        'Add a 30-day "save offer" (15–25% off for 3 months) triggered when a user selects Price as their cancel reason.',
        'Better communicate ROI and value metrics in monthly usage digest emails before renewal.',
      ];
    } else if (reasonText.includes('competitor') || reasonText.includes('switched')) {
      category = 'Competitive Differentiation';
      actions = [
        'Run win-loss interviews with churned accounts to pinpoint the exact feature or pricing gap competitors are winning on.',
        'Highlight unique differentiators and switching-cost perks (e.g., free migration/setup, loyalty discounts) in renewal reminders.',
        'Launch a targeted win-back campaign 60 days post-churn with new feature announcements.',
      ];
    } else if (reasonText.includes('feature') || reasonText.includes('missing')) {
      category = 'Product & Features';
      actions = [
        'Prioritize the top requested missing capabilities on the next 2-quarter product roadmap.',
        'Highlight under-utilized existing features via in-app walkthroughs—many users cancel due to feature discovery gaps.',
        'Notify churned users when requested features ship to drive high-converting win-back signups.',
      ];
    } else if (reasonText.includes('support') || reasonText.includes('service') || reasonText.includes('reliability')) {
      category = 'Customer Support & Reliability';
      actions = [
        'Implement SLA alerts for accounts with 3+ tickets and route repeat issues to senior specialists.',
        'Audit service reliability bottlenecks and proactively credit affected accounts before they churn.',
        'Add live chat / proactive check-ins during the first 30 days to resolve friction early.',
      ];
    } else if (reasonText.includes('payment')) {
      category = 'Involuntary Churn & Billing';
      actions = [
        'Enable smart dunning retries, pre-expiry card reminders, and autopay incentives (e.g., 5% discount for autopay).',
        'Offer multiple local payment methods (UPI, Wallet, Bank Transfer) as backup payment options.',
      ];
    }

    recommendations.push({
      id: 'top-cancel-reason',
      priority: 'High',
      category,
      title: `Address #1 Cancellation Driver: "${top1.reason}"`,
      evidence: `"${top1.reason}" is responsible for ${top1.pctOfChurn}% of all churn (${top1.count} customers${
        available.hasRevenue ? `, $${top1.lostMRR.toLocaleString()} lost MRR` : ''
      })${top2 ? `, followed by "${top2.reason}" (${top2.pctOfChurn}%).` : '.'}`,
      actions,
      expectedImpact: available.hasRevenue
        ? `Reducing "${top1.reason}" cancellations by 30% would recover ~$${Math.round(top1.lostMRR * 0.3).toLocaleString()}/mo in MRR.`
        : `Reducing "${top1.reason}" cancellations by 30% would retain ~${Math.max(1, Math.round(top1.count * 0.3))} additional customers.`,
    });
  }

  // 4. Early-Tenure Onboarding Gap
  const earlyBand = byTenureBand.find((b) => b.name === '0-3 months');
  const matureBand = byTenureBand.find((b) => b.name === '12+ months');
  if (earlyBand && earlyBand.churnRate > kpis.churnRate) {
    recommendations.push({
      id: 'early-onboarding',
      priority: 'High',
      category: 'Onboarding & Activation',
      title: 'Fix First-90-Day Onboarding & Time-to-Value',
      evidence: `Customers in their first 0–3 months have a ${earlyBand.churnRate}% churn rate${
        matureBand ? ` vs ${matureBand.churnRate}% for 12+ month customers` : ''
      }.${kpis.avgTenureChurned !== null ? ` Average tenure of churned users is ${kpis.avgTenureChurned} months.` : ''}`,
      actions: [
        'Build an interactive Day-1 to Day-14 activation checklist that guides new signups to their first "aha moment".',
        'Trigger automated health-check emails at Day 7 and Day 21 for users with low engagement.',
        'Offer quick-start guides or live onboarding sessions for new signups to accelerate habit formation.',
      ],
      expectedImpact: 'Improving 90-day activation typically lifts long-term customer retention by 15–25%.',
    });
  }

  // 5. Segment / Acquisition Channel / Plan Tier Focus
  const primaryGroup =
    bySegment.length > 1 ? { label: 'Segment', list: bySegment } :
    byChannel.length > 1 ? { label: 'Acquisition Channel', list: byChannel } :
    byPlanTier.length > 1 ? { label: 'Plan Tier', list: byPlanTier } :
    null;

  if (primaryGroup) {
    const worst = primaryGroup.list[0];
    const best = primaryGroup.list[primaryGroup.list.length - 1];
    if (worst && best && worst.name !== best.name) {
      recommendations.push({
        id: 'segment-acquisition',
        priority: 'Medium',
        category: `${primaryGroup.label} & Acquisition`,
        title: `Scale ${best.name} & Stabilize ${worst.name}`,
        evidence: `${worst.name} has the highest churn at ${worst.churnRate}% (${worst.churned}/${worst.total} customers), whereas ${best.name} retains best at ${best.retentionRate}% retention.`,
        actions: [
          `Shift 15–20% of acquisition budget toward ${best.name} lookalike audiences to improve overall cohort LTV.`,
          `Create tailored onboarding and retention offers specifically for ${worst.name} customers.`,
          `Add referral incentives for retained ${best.name} champions to acquire higher-retention customers.`,
        ],
        expectedImpact: `Shifting mix toward ${best.name} lowers blended churn while increasing customer lifetime value.`,
      });
    }
  }

  // 6. Support & Satisfaction Signal
  if (
    (kpis.avgTicketsChurned !== null && kpis.avgTicketsRetained !== null && kpis.avgTicketsChurned > kpis.avgTicketsRetained + 0.5) ||
    highRiskCustomers.length > 0
  ) {
    recommendations.push({
      id: 'support-nps',
      priority: 'Medium',
      category: 'Customer Success & Support',
      title: 'Proactive Intervention for High-Ticket & Low-Satisfaction Accounts',
      evidence: `${
        kpis.avgTicketsChurned !== null
          ? `Churned customers averaged ${kpis.avgTicketsChurned} support tickets vs ${kpis.avgTicketsRetained} for retained users. `
          : ''
      }${
        kpis.avgNpsChurned !== null
          ? `Average satisfaction/NPS of churned users is ${kpis.avgNpsChurned} vs ${kpis.avgNpsRetained} for retained. `
          : ''
      }Currently ${highRiskCustomers.length} active customers match high-risk signals.`,
      actions: [
        'Flag active accounts with 3+ recent tickets or low satisfaction scores for immediate Customer Success outreach.',
        'Publish self-serve guides for the top 5 most common support ticket categories.',
        'Close the feedback loop: follow up personally with dissatisfied users within 48 hours.',
      ],
      expectedImpact: `Targeted outreach to the ${highRiskCustomers.length} flagged at-risk accounts can prevent immediate near-term churn.`,
    });
  }

  // 7. Age / Region Acquisition & Localization Opportunity
  const worstAge = [...byAgeGroup].sort((a, b) => b.churnRate - a.churnRate)[0];
  const worstRegion = byRegion[0];
  if (worstAge || worstRegion) {
    recommendations.push({
      id: 'growth-expansion',
      priority: 'Medium',
      category: 'Customer Acquisition & Growth',
      title: 'Unlock New Customer Growth Through Targeted & Localized Offers',
      evidence: `${worstAge ? `Age group ${worstAge.name} shows ${worstAge.churnRate}% churn` : ''}${
        worstAge && worstRegion ? ' and ' : ''
      }${worstRegion ? `${worstRegion.name} leads regional churn at ${worstRegion.churnRate}%` : ''}.`,
      actions: [
        'Launch localized pricing/payment methods in high-churn regions to reduce billing friction.',
        'Create a 14-day reverse trial or introductory discount to attract qualified leads before asking for full commitment.',
        'Build a customer referral program ("Give 1 month, Get 1 month") targeting your highest-satisfaction retained users.',
      ],
      expectedImpact: 'Combines lower acquisition friction with higher-intent signups to grow net subscriber count.',
    });
  }

  const executiveSummary = `Overall churn stands at ${kpis.churnRate}% (${kpis.churnedCustomers.toLocaleString()} of ${kpis.totalCustomers.toLocaleString()} customers)${
    available.hasRevenue ? `, representing $${kpis.lostMRR.toLocaleString()} in lost monthly recurring revenue` : ''
  }. ${
    monthly && yearly
      ? `Monthly plans churn at ${monthly.churnRate}% vs ${yearly.churnRate}% on Yearly plans. `
      : ''
  }${
    cancellationReasons[0]
      ? `The #1 cancellation driver is "${cancellationReasons[0].reason}" (${cancellationReasons[0].pctOfChurn}% of churn). `
      : ''
  }Focusing on the prioritized actions below provides the fastest path to higher retention and net customer growth.`;

  return {
    healthScore,
    riskLevel,
    executiveSummary,
    recommendations,
  };
}

export async function generateGeminiDeepDive(apiKey, analytics) {
  const payload = {
    kpis: analytics.kpis,
    topReasons: analytics.cancellationReasons.slice(0, 5),
    segments: analytics.bySegment,
    channels: analytics.byChannel,
    planTypes: analytics.byPlanType,
    planTiers: analytics.byPlanTier,
    tenureBands: analytics.byTenureBand,
    ageGroups: analytics.byAgeGroup,
    regions: analytics.byRegion,
  };

  const prompt = `You are a Chief Revenue Officer and SaaS Retention Strategist. Analyze this customer churn dataset summary and provide:
1. Key root causes of customer loss (3 bullet points)
2. Top 4 concrete product, pricing, and marketing improvements to retain existing customers AND attract more new customers
3. A 30-60-90 day action plan.
Be specific and cite the exact numbers from this JSON:
${JSON.stringify(payload, null, 2)}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey.trim()
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
}
