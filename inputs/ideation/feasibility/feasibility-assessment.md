# Feasibility Assessment: Food Delivery App

Inputs: the approved `intent-statement.md` and the confirmed answers in `feasibility-questions.md` (F-Q1 to F-Q11). Market research was skipped at the person's request, so there is no competitor or build-versus-buy evidence behind this assessment.

## Overall View

**Feasible with conditions.** Browsing, cart, checkout with cash on delivery and status tracking are well-understood features. One restaurant, a target of 50 orders in the first month, and a phone-friendly website all keep the work small.

Two things could break the plan, and both should be checked before detailed design:

1. **The till connection.** Orders must reach the restaurant's till automatically (F-Q9), but the till's brand is unknown. Nobody can yet say whether its maker allows this.
2. **The running cost.** The ceiling is about ₹1,000 a month (F-Q11). Hosting may fit, but a till fee or a high volume of text messages may not.

## Viability by Area

| Area | View | Why |
|---|---|---|
| Menu, cart and checkout | Likely feasible | Common features, one menu, and no online payment |
| Order status tracking | Likely feasible | Status steps only, with no live map. Riders supply the updates from pickup onwards |
| Rider and administrator access | Likely feasible | Few users with simple tasks |
| Phone-friendly website | Likely feasible | Nothing to install and no app store review |
| Sending orders to the till | **Unknown** | Depends on the till's brand, its maker's permission and any fees |
| Launch within about 3 months | At risk | Depends on the till's maker responding quickly, and on a team that is not chosen yet |
| About ₹1,000 a month | At risk | No hosting account is identified, and till and message costs are unknown |

## The Till Connection

Some Indian tills can do this. For example, third-party documentation describes a Petpooja service that accepts orders from partner ordering sites and sends status updates back [S1]. No access fee was found published, and one listing puts Petpooja's own starting price at ₹10,000 per outlet for the first year [S2]. This is an example only: the restaurant's till has not been named.

If the connection works, it also answers the question left open in the intent statement: how the kitchen learns about new orders. If it does not, the kitchen has no way to receive them, so **a fallback is needed**. The simplest is for the administrator to see new orders in the app and enter them into the till by hand.

## Rules That Apply in India

This is a first scan and not legal advice.

- **Privacy:** the Digital Personal Data Protection Rules were notified in November 2025 and are being phased in. The main duties, including notice, consent, security safeguards and breach reporting, are reported to apply from 13 May 2027 [S3] [S4]. A launch about 3 months from now would come shortly before that date, so the first version should be built to meet them.
- **Text messages:** businesses must register before sending text messages, including one-time login codes. Vendors commonly quote a one-off fee of ₹5,900, and approvals take several days [S5] [S6].
- **Food licence:** the food regulator (FSSAI) tells online platforms to show sellers' licence numbers [S7]. Whether this covers a restaurant's own website is not confirmed.
- **Card payment rules:** not applicable, because the first version takes cash only.

## Recommendations

1. Find out the till's brand, and ask its maker about connections, fees and approval time. Do this before Requirements Analysis is finished.
2. Plan the manual fallback from the start, so the till cannot block the launch.
3. Avoid text messages in the first version unless they prove necessary. They add cost and a registration step.
4. Settle in Requirements Analysis what stops or cancels an order, such as closing hours, sold-out items and addresses outside the delivery area. Every order is accepted automatically, so without this the kitchen could receive orders it cannot fulfil.

## Sources

Accessed 2026-12-23, from search summaries. Check the original pages before relying on them.

- [S1] Petpooja Orders API, third-party listing: https://apis.io/apis/petpooja/petpooja-orders-api/
- [S2] Petpooja listing, one of several software directories: https://www.capterra.com/p/172163/Petpooja-Restaurant-Management-Platform/
- [S3] Legal500, the 18-month countdown: https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/the-privacy-timer-starts-now-analysing-the-dpdp-rules-and-its-18-month-countdown
- [S4] Government of India, Press Information Bureau: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf
- [S5] Infobip, sender registration: https://www.infobip.com/docs/essentials/asia-registration/dlt-registration
- [S6] Exotel, sender registration: https://developer.exotel.com/docs/sms-support/dlt-registration
- [S7] FSSAI advisory, December 2024: https://fssai.gov.in/upload/advisories/2024/12/674efa161d756Adobe%20Scan%203%20Dec%202024.pdf
