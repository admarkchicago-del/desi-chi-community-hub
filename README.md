# DesiHerald Identity Security Staging

🧠 PROJECT OVERVIEW

Build a modern, scalable web platform called "DesiHerald" — a Chicago-based digital ecosystem connecting the South Asian community through:

- Business Directory
- Classifieds Marketplace
- News & Editorial Content
- Video Content (YouTube integration)
- Events Discovery
- Job Portal
- Deals & Offers Marketplace

The platform must be mobile-first, high-conversion, and structured as a unified ecosystem (not separate tools).

🎯 CORE OBJECTIVE

Design the platform to help users quickly:

- Find places to eat, shop, and explore
- Discover events happening this week
- Access local deals and offers
- Browse jobs and opportunities
- Read and engage with community news
- Post listings (classifieds, jobs, deals, events)

The UI must prioritize action and decision-making, not just browsing.

🧱 GLOBAL DESIGN SYSTEM

Use a consistent design system across all sections:

- Primary Color: Orange (CTA)
- Secondary: Deep Navy
- Accent: Purple / Blue for featured content
- Clean white background with soft shadows
- Rounded cards (12–16px radius)
- Modern typography (clean sans-serif)

Components must be reusable:
- Card system (deal, event, job, business, article, video)
- Buttons (primary, secondary, ghost)
- Badges (featured, hot, urgent, new)
- Search bar (global unified search)
- Section blocks (carousel + grid)

🏠 HOMEPAGE STRUCTURE

Build a conversion-focused homepage with:

1. Hero Section:
   - Unified search bar (keyword + location + category)
   - Quick actions:
     Restaurants, Events, Deals, Jobs, Directory, Videos, News, Classifieds

2. Trending Section:
   - Mixed content (events, deals, videos, restaurants)

3. This Weekend Section:
   - Events
   - Restaurants
   - Deals

4. Deals Section (featured + expiring)

5. Business Directory (popular near you)

6. Video Section (YouTube integration)

7. News / Editorial

8. Jobs preview

9. Map-based discovery

10. Business CTA:
   "List your business / promote your deal"

📂 DIRECTORIES (BUSINESS LISTINGS)

Features:
- Search + filter (category, location)
- Business cards with rating, category, location
- Business profile page:
  - Images
  - Description
  - Contact (call, WhatsApp, map)
  - Deals linked to business

Monetization:
- Featured business listings
- Sponsored placements

🛒 CLASSIFIEDS

Features:
- Categories (jobs, services, items, rentals)
- Post ad flow (title, images, price, location)
- Ad detail page with contact actions

Monetization:
- Free basic listing (limited duration)
- Paid featured ads
- Add-ons:
  urgent badge, top placement

📰 NEWS / ARTICLES

Features:
- Category-based articles
- Editorial homepage (trending, latest, featured)
- Article page:
  - headline
  - content
  - images
  - related content

Monetization:
- Sponsored articles
- inline ad placements

🎥 VIDEO SECTION

Integrate YouTube channel feed.

Sections:
- Community events
- Food & lifestyle
- Professional content
- Travel content

UI:
- Featured video
- Video grid
- Watch page

Monetization:
- Sponsored videos

🎉 EVENTS

Features:
- Event cards (date, location, category)
- "This weekend" focus
- Map-based view
- Event detail page

Monetization:
- Featured events
- sponsored placements

💼 JOB PORTAL

Features:
- Job listings
- Filters (category, location, type)
- Job detail page
- Easy apply (form + WhatsApp)

Employer dashboard:
- Post jobs
- View applicants
- Boost listings

Monetization:
- Paid job posts
- Featured jobs
- subscription plans

💰 DEALS SECTION

Features:
- Discount-focused cards
- Expiry-based urgency
- Deal detail page with:
  - offer
  - redemption (code, call, directions)

Monetization:
- Featured deals
- homepage placement
- merchant dashboard

📊 DASHBOARDS

Create dashboards for:

1. Business / Merchant
   - deal performance
   - clicks, calls, redemptions
   - boost options

2. Employer
   - job performance
   - applicants

3. User
   - saved items
   - posted listings

📱 MOBILE UX (CRITICAL)

Design mobile-first:

- Sticky bottom navigation:
  Home, Deals, Events, Jobs, Profile

- Swipeable carousels
- Quick action icons at top
- Sticky CTA buttons (Get Deal, Apply)

Avoid large hero banners on mobile.

⚙️ FUNCTIONAL REQUIREMENTS

- Dynamic content (API-driven)
- Location-based filtering
- User accounts (login/signup)
- Posting flows (ads, jobs, deals, events)
- Payment integration (Stripe)

Performance:
- fast loading
- clean UX

🎯 FINAL OUTPUT EXPECTATION

Generate:

- Full UI layout for all sections
- Component-based structure
- Mobile + desktop versions
- Clean, modern, high-conversion UI

The platform should feel like:
a premium, community-driven discovery + marketplace ecosystem.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
