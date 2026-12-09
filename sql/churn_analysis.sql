-- ============================================================================
-- Customer Churn & Retention Analysis - MySQL Queries
-- ============================================================================
-- Compatible with MySQL 8.0+
-- Matches the schema of public/sample_churn_data.csv

CREATE DATABASE IF NOT EXISTS customer_churn_db;
USE customer_churn_db;

DROP TABLE IF EXISTS customer_subscriptions;

CREATE TABLE customer_subscriptions (
    customer_id          VARCHAR(32) PRIMARY KEY,
    signup_date          DATE NOT NULL,
    cancel_date          DATE NULL,
    churned              TINYINT(1) NOT NULL DEFAULT 0, -- 1 = Churned, 0 = Active
    plan_type            VARCHAR(20) NOT NULL,          -- 'Monthly' or 'Yearly'
    plan_tier            VARCHAR(30) NOT NULL,          -- 'Basic', 'Pro', 'Enterprise'
    monthly_revenue      DECIMAL(10,2) NOT NULL,
    tenure_months        INT NOT NULL,
    age_group            VARCHAR(20) NOT NULL,          -- '18-24', '25-34', '35-44', '45-54', '55+'
    gender               VARCHAR(20) NOT NULL,
    region               VARCHAR(40) NOT NULL,
    customer_segment     VARCHAR(40) NOT NULL,          -- 'Individual', 'SMB', 'Mid-Market', 'Enterprise'
    cancellation_reason  VARCHAR(100) NULL,
    support_tickets      INT NOT NULL DEFAULT 0,
    nps_score            INT NULL,
    payment_method       VARCHAR(30) NOT NULL
);

-- ----------------------------------------------------------------------------
-- 1. Overall Customer Churn Percentage & Revenue Impact
-- ----------------------------------------------------------------------------
SELECT
    COUNT(*) AS total_customers,
    SUM(churned) AS churned_customers,
    COUNT(*) - SUM(churned) AS retained_customers,
    ROUND(SUM(churned) * 100.0 / COUNT(*), 2) AS churn_rate_pct,
    ROUND((COUNT(*) - SUM(churned)) * 100.0 / COUNT(*), 2) AS retention_rate_pct,
    ROUND(SUM(CASE WHEN churned = 1 THEN monthly_revenue ELSE 0 END), 2) AS lost_mrr,
    ROUND(SUM(CASE WHEN churned = 0 THEN monthly_revenue ELSE 0 END), 2) AS active_mrr
FROM customer_subscriptions;

-- ----------------------------------------------------------------------------
-- 2. Reasons for Customer Cancellations
-- ----------------------------------------------------------------------------
SELECT
    COALESCE(NULLIF(cancellation_reason, ''), 'Not Specified') AS cancellation_reason,
    COUNT(*) AS churned_count,
    ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) AS pct_of_churn,
    ROUND(AVG(tenure_months), 1) AS avg_tenure_months,
    ROUND(SUM(monthly_revenue), 2) AS lost_mrr
FROM customer_subscriptions
WHERE churned = 1
GROUP BY COALESCE(NULLIF(cancellation_reason, ''), 'Not Specified')
ORDER BY churned_count DESC;

-- ----------------------------------------------------------------------------
-- 3. Customer Demographics & Segments Breakdown
-- ----------------------------------------------------------------------------
-- By Customer Segment
SELECT
    customer_segment,
    COUNT(*) AS total_customers,
    SUM(churned) AS churned_customers,
    ROUND(SUM(churned) * 100.0 / COUNT(*), 2) AS churn_rate_pct,
    ROUND(AVG(monthly_revenue), 2) AS avg_mrr
FROM customer_subscriptions
GROUP BY customer_segment
ORDER BY churn_rate_pct DESC;

-- By Age Group
SELECT
    age_group,
    COUNT(*) AS total_customers,
    SUM(churned) AS churned_customers,
    ROUND(SUM(churned) * 100.0 / COUNT(*), 2) AS churn_rate_pct
FROM customer_subscriptions
GROUP BY age_group
ORDER BY age_group;

-- By Region
SELECT
    region,
    COUNT(*) AS total_customers,
    SUM(churned) AS churned_customers,
    ROUND(SUM(churned) * 100.0 / COUNT(*), 2) AS churn_rate_pct
FROM customer_subscriptions
GROUP BY region
ORDER BY churn_rate_pct DESC;

-- ----------------------------------------------------------------------------
-- 4. Monthly vs Yearly Subscription Patterns
-- ----------------------------------------------------------------------------
SELECT
    plan_type,
    plan_tier,
    COUNT(*) AS total_customers,
    SUM(churned) AS churned_customers,
    ROUND(SUM(churned) * 100.0 / COUNT(*), 2) AS churn_rate_pct,
    ROUND(AVG(tenure_months), 1) AS avg_tenure_months,
    ROUND(SUM(monthly_revenue), 2) AS total_mrr
FROM customer_subscriptions
GROUP BY plan_type, plan_tier
ORDER BY plan_type, churn_rate_pct DESC;

-- Monthly Cohort / Signup Trend (Signups vs Cancellations by Month)
SELECT
    DATE_FORMAT(signup_date, '%Y-%m') AS cohort_month,
    COUNT(*) AS new_signups,
    SUM(churned) AS churned_from_cohort,
    ROUND(SUM(churned) * 100.0 / COUNT(*), 2) AS cohort_churn_pct
FROM customer_subscriptions
GROUP BY DATE_FORMAT(signup_date, '%Y-%m')
ORDER BY cohort_month;

-- ----------------------------------------------------------------------------
-- 5. High-Risk Retention Targets (Low NPS, High Support Tickets, Monthly Plan)
-- ----------------------------------------------------------------------------
SELECT
    customer_id,
    customer_segment,
    plan_type,
    plan_tier,
    tenure_months,
    support_tickets,
    nps_score,
    monthly_revenue
FROM customer_subscriptions
WHERE churned = 0
  AND (
      (plan_type = 'Monthly' AND tenure_months <= 3)
      OR support_tickets >= 4
      OR nps_score <= 5
  )
ORDER BY monthly_revenue DESC, support_tickets DESC
LIMIT 50;
