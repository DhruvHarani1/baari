# Setup checklist: accounts, paperwork and environments

Some of these take weeks (DLT, Meta verification, GST), so start them early. Owner: **you** unless marked.

## Business and legal

- [ ] Choose the legal entity (proprietorship to start, or LLP / Pvt Ltd). Needed for GST, Razorpay, DLT and a Play
      Store organisation account.
- [ ] GST registration (clinics will want GST invoices).
- [ ] Current account for the business.
- [ ] Privacy Policy and Terms of Service reviewed by a lawyer (drafts in `docs/legal/`).

## Domain and brand

- [ ] Check and buy a domain (`baari.in`, `baari.app`, `getbaari.in`, …). The Android package id is currently
      `in.baari.app`; it can be changed until the first Play Store upload and then never again.
- [ ] Check the name "Baari" is free on the Play Store and as a trademark (class 9 and 44); file a trademark if possible.

## Accounts

- [ ] **Supabase:** organisation + three projects (`baari-dev`, `baari-staging`, `baari-prod`), region **Mumbai**.
- [ ] **Google Play Console** developer account (organisation account recommended for a health app).
- [ ] **Expo (EAS)** account for builds and over-the-air updates.
- [ ] **Firebase** project (for Android push via FCM).
- [ ] **Cloudflare** (web hosting + DNS).
- [ ] **Razorpay** account (KYC needs the business entity).
- [ ] **MSG91** (or similar) for OTP SMS: **DLT registration** of entity, sender ID and the OTP template
      (`{{code}} is your Baari OTP. Do not share it with anyone.`).
- [ ] **WhatsApp Business API** via a provider; Meta business verification; template approval.
- [ ] **Sentry** and **PostHog** (free tiers).

When accounts exist, add their keys as GitHub Actions secrets / Supabase secrets (Claude will tell you which), never
in the repository.

## Old Bhu-Setu project

- [ ] Delete the old Supabase project (dashboard → project → Settings → General → Delete project).
- [ ] Delete the old Vercel project (dashboard → project → Settings → Advanced → Delete Project).
- [ ] Rename the GitHub repository to `baari` (Settings → General → Repository name).
