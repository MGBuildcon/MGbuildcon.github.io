# MG Buildcon — Google Analytics 4 (`gtag.js`) & Google Tag Manager (`GTM-T5B2C3K4`) Setup Guide

All 12 HTML pages (including the 3D Designer Studio) are pre-configured with both **Google tag (`gtag.js` — `G-DYK1NRLFQZ`)** and **Google Tag Manager (`GTM-T5B2C3K4` — `mgbuildcon.in`)**, plus `js/analytics.js` which automatically fires all conversion and engagement KPIs.

## 1. Configured IDs (`mgbuildcon.in`)
1. **Google Analytics 4 Account / Property:** `MG Buildcon` (`G-DYK1NRLFQZ`, Web Stream `https://mgbuildcon.in`).
2. **Google Tag Manager Account / Container:** `MG Buildcon` / `mgbuildcon.in` (`GTM-T5B2C3K4`).
3. **Key Events (Conversions):** `generate_lead`, `whatsapp_click`, `phone_call_click`, `calculator_used`, `contact_form_submit`, and `job_application_submit`.
4. *(Optional for Google Ads)* Add your conversion label in `js/analytics.js` under `MG_TRACKING.adsConversionId`.

## 2. Implemented KPIs & Firing Events
Every event below fires **both** `gtag('event', ...)` and `window.dataLayer.push(...)` for GTM Custom Event triggers:

| Event Name | Trigger / Firing Condition | Key Parameters Sent | Recommended GA4 Key Event? |
|---|---|---|---|
| `generate_lead` | Hero Quote Form or Modal Quote Form submission | `lead_source`, `plot_location`, `plot_size`, `budget_or_package` | **Yes (Primary KPI)** |
| `whatsapp_click` | Any click on `wa.me` (floating button, hero/modal quote submit, footer, calculator) | `click_location`, `link_url` | **Yes (Primary KPI)** |
| `phone_call_click` | Any `tel:+919880166879` click (header, hero, contact card, footer) | `click_location`, `phone_number` | **Yes (Primary KPI)** |
| `calculator_used` | Quick estimator change or Detailed Cost Calculator submission | `calculator_type`, `package_rate`, `built_up_area`, `estimated_cost` | **Yes (High-Intent KPI)** |
| `contact_form_submit` | Contact Us page form submission | `form_id` | **Yes** |
| `job_application_submit` | Careers application form submission | `job_title` | Optional |
| `job_application_click` | Clicking "Apply Now" on a job card | `job_title` | Optional |
| `quote_modal_open` | Clicking any "Get Quote" / "Enquire Now" button | `trigger_source`, `selected_package` | Funnel Step |
| `package_enquire_click` | Clicking "Enquire Now" on a specific package card | `package_name` | Funnel Step |
| `package_spec_toggle` | Expanding/collapsing package specification tables | `package_name`, `spec_category` | Engagement |
| `instagram_click` | Clicking header, floating, or footer Instagram link | `click_location` | Social Engagement |
| `project_filter_click` | Filtering projects (`All`, `Completed`, `Ongoing`, `Upcoming`) | `filter_category` | Engagement |
| `process_step_click` | Clicking Steps 01–06 in the process widget | `step_number`, `step_label` | Engagement |
| `faq_expand` | Expanding an FAQ accordion item | `question` | Engagement |
| `scroll_depth` | Scrolling past 25%, 50%, 75%, 90% of page height | `percent_scrolled` | Engagement |
