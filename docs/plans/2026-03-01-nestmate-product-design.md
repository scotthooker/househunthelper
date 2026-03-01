# NestMate - Product Design Document

**Date:** 2026-03-01
**Status:** Approved
**Product:** NestMate - The Couple's House Hunt Companion

---

## Vision

A mobile-first app where couples collaboratively evaluate homes. Each partner independently rates properties on customizable criteria, and the app surfaces where they agree and disagree - turning vague feelings into structured conversation. The core mechanic: you can't see your partner's ratings until you've submitted your own.

## Key Decisions

- **Approach:** Collaborative house hunt journal (Approach A)
- **Platform:** React Native / Expo (iOS + Android from single codebase)
- **Core pain:** Collaboration gap between partners during house hunting
- **Target:** First-time home buyer couples (25-35)
- **Timeline:** 2-4 week MVP
- **Revenue:** Freemium (generous free tier, one-time "hunt pass" for power features)

---

## Morphological Matrix (7x5)

| Dimension | Option 1 | Option 2 | Option 3 | Option 4 | Option 5 |
|---|---|---|---|---|---|
| **Core Value Prop** | Single source of truth for scattered info | Structured couple disagreement resolution | Guided first-time buyer process | Async decision-making for busy couples | Emotional + rational comparison |
| **Target Customer** | First-time buyer couples (25-35) | Real estate agents managing clients | House flippers / investors | Relocating professionals | Divorced co-parents coordinating |
| **Delivery Model** | React Native app (iOS + Android) | React Native + companion web dashboard | React Native + agent-facing portal | React Native + Apple Watch companion | React Native + shared link (no login) |
| **Revenue Model** | Freemium (free 5 properties, paid unlimited) | One-time purchase ($4.99-9.99) | Subscription ($5/mo during active hunt) | Agent-sponsored (free for buyers) | Affiliate/lead gen (lenders/inspectors) |
| **Key Differentiator** | Purpose-built for couples | Real-time collaboration with conflict surfacing | Beautiful mobile-first UX | Structured comparison with scoring | Timeline/journal capturing the hunt story |
| **Tech Leverage** | Real-time sync (Supabase/Firebase) | AI listing extraction from URLs/photos | Offline-first with conflict resolution | Camera + photo annotation | Push notifications for partner activity |
| **Growth Channel** | Reddit (r/firsttimehomebuyer, r/selfhosted) | Agent referral partnerships | Content marketing (buyer guides + SEO) | App Store optimization (ASO) | TikTok/Instagram reels at open houses |

### Selected Combination (Combo 1 - "NestMate")

- Structured couple disagreement resolution
- First-time buyer couples (25-35)
- React Native app
- Freemium
- Purpose-built for couples
- Real-time sync
- TikTok/Instagram content + Reddit

---

## Concept Pitch

NestMate is a mobile app where couples collaboratively evaluate homes. Each partner independently rates properties on customizable criteria (school district, commute, kitchen, yard, vibe). The app surfaces where you agree and where you disagree, turning scattered opinions into structured conversation. Free for up to 10 active properties, one-time $9.99 hunt pass for unlimited. The visual comparison screens and "reveal your ratings" mechanic make for shareable short-form video content.

---

## Alternative Combinations Evaluated

### Combo 2: "OpenDoor Journal" - Beautiful Hunt Timeline
One-time $6.99 purchase. Timeline/journal UX with photo annotations and voice memos. Competes on pure UX beauty. Risk: people won't pay upfront when free alternatives exist.

### Combo 3: "HuntHub" - Agent-Powered Free Tool
Free for buyers, agents pay $29/mo for dashboard showing client engagement. Risk: agents won't adopt another tool on top of existing CRM/MLS stack.

### Wildcard 1: "CoParent Crib" - Divorced parents coordinating purchases in same school district. Async-first, conflict-surfacing design serves high-conflict co-parents well.

### Wildcard 2: "FlipSheet" - Investor property pipeline with ARV calculations, rehab estimates, and deal scoring. Web dashboard + mobile companion.

---

## Starbursting Analysis (10 Questions Before Code)

1. **WHO:** Does the app assume exactly 2 people, or could a family of 4+ adults hunt together?
2. **WHO:** Is house hunting truly collaborative, or does one partner drive and the other veto?
3. **WHAT:** What data do couples actually capture today? Interview 5+ recent buyers.
4. **WHAT:** What happens when the hunt ends? Does the app transition to homeowner tool or is churn by design?
5. **WHEN:** At what point in the journey do people seek tools? Before an agent? After 10 houses?
6. **WHEN:** When do couples discuss properties? Immediately? That evening? Days later?
7. **WHERE:** Where does hunt data live today? Zillow saves? Agent emails? Texts? Photos?
8. **WHERE:** US-only at launch? Buying processes vary dramatically by country.
9. **WHY:** What pulls the less-engaged partner to download and use the app?
10. **HOW:** How do you handle the emotional weight when the app reveals deep disagreement?

---

## Reverse Brainstorm (6 Failure Modes -> Design Decisions)

| Failure Mode | Design Decision |
|---|---|
| Only one partner uses it | "Reveal" mechanic - can't see partner's ratings until you submit yours. Core loop requires two participants. "Waiting on [name]" state creates gentle social pressure. |
| People add 2 houses then abandon | Dead-simple property adding: paste a Zillow/Redfin URL for auto-extract, or snap a listing sheet photo. First property added in <30 seconds. Progressive disclosure. |
| It's just worse Apple Notes | Comparison grid as centerpiece - visual side-by-side with weighted scoring. The "how do we decide?" moment is where NestMate wins. |
| Nobody finds it | Build for shareability. Screenshot-worthy comparison screens. Shareable "hunt recap" for social media. Partner with real estate content creators. |
| 6-month hunt causes churn | No monthly subscription. One-time "hunt pass" ($9.99) valid 12 months. Generous free tier (10 properties) so most users never pay. |
| Ratings make emotional purchase feel cold | Balance data with story. Journal/notes per property. "Gut feeling" emoji rating alongside structured scores. Lead with photos and feelings, not numbers. |

---

## Core Features (MVP Scope)

### Must-Have (Week 1-2)
- Property cards: add via URL paste or manual entry (name, price, address, beds/baths)
- Photo capture and gallery per property
- Partner invite flow (share code or link)
- Independent rating system with reveal mechanic
- Side-by-side comparison view
- Comments/notes per property

### Should-Have (Week 3-4)
- Customizable rating criteria
- Property status tracking (Interested / Toured / Shortlisted / Offer)
- Push notifications for partner activity
- Auto-extract listing data from Zillow/Redfin URLs

### Nice-to-Have (Post-MVP)
- Photo annotation (draw/circle on photos)
- Voice memo recording
- Shareable "hunt recap" story
- Guided first-time buyer checklists
- AI-powered red flag detection from listing descriptions
- Agent collaboration portal

---

## Tech Stack (Preliminary)

- **Frontend:** React Native + Expo
- **Backend/DB:** Supabase (auth, real-time sync, storage, Postgres)
- **State:** Zustand or Jotai (lightweight, immutable-friendly)
- **Navigation:** Expo Router
- **Image storage:** Supabase Storage (or S3)
- **Push notifications:** Expo Notifications
- **URL parsing:** Server function to extract listing data

---

## Success Metrics

- Both partners actively rate properties (not just one)
- Time to add first property < 30 seconds
- Comparison view used at least once per active hunt
- Net Promoter Score > 50 from beta users
- 100 beta users within first month of launch
