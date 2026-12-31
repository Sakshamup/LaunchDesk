# LaunchDesk — Editorial Studio UI/UX Design Direction

**Document Status:** Design Specification (Pre-Implementation)  
**Brand Positioning:** Editorial Creative Studio × Modern Campaign Operations Platform  
**Tagline:** *Campaigns that launch businesses.*

---

## 1. Visual Critique: Why the Current Interface Feels Generic

After inspecting the live application at desktop (`1440×900`) and mobile (`390×844`) resolutions, the current interface exhibits five classic symptoms of generic AI-generated SaaS dashboards:

1. **The "Dark Navy Rail + Cool Grey Canvas + Rounded White Cards" Cliché:**
   - The fixed `#0b1120` sidebar with an indigo-violet rocket badge, glowing active pill, and `#f8fafc` card grid looks indistinguishable from a default Tailwind/Bootstrap admin template rather than a distinctive brand for real-world local businesses.
2. **Purple/Indigo Gradient Overuse:**
   - Electric violet-to-indigo buttons, glowing purple shadows, and 3px rainbow-gradient top bars on the welcome banner and public hero card feel synthetic and over-decorated.
3. **Symmetrical Grid Filler & Redundant Controls:**
   - Four identical KPI cards (`Total`, `Published`, `Drafts`, `Archived`) and three Quick Action cards repeat the exact same navigation links already present in the sidebar.
   - On the Dashboard, **five** separate triggers to create a campaign appear simultaneously (sidebar link, topbar CTA, welcome banner CTA, quick-action card, and empty-state CTA). On `#campaigns`, two search inputs sit almost directly above each other.
4. **Mobile First-Fold Bloat:**
   - At `390×844`, the four stacked `0` stat cards consume the entire first viewport before any actual campaign content or editorial focus is visible.
5. **Lack of Editorial Hierarchy & Tactile Craft:**
   - System sans-serif everywhere with uniform `12px`/`16px` rounded boxes and pastel icon chips (`stat-icon-indigo`, `stat-icon-teal`, `stat-icon-amber`) makes the product feel like an internal CRUD database viewer rather than an Aesop/editorial-inspired marketing studio.

---

## 2. New Art Direction & Brand Personality

LaunchDesk should feel like a **quiet, confident creative marketing studio** combined with an **editorial design magazine** and the **precision of Linear/Stripe**:

- **Sophisticated & Editorial:** Generous warm ivory whitespace, crisp `1px` architectural hairline rules (`#E8E5DC`), and high-contrast serif display headings (`Fraunces`) paired with clean humanist sans-serif (`Manrope`) for UI controls.
- **Tactile & Natural:** Earthy, grounded colors (Warm Ivory, Deep Charcoal, Forest Green, Terracotta, Muted Gold) with zero neon glows, zero purple gradients, and restrained corner radii (`2px`–`6px` instead of bubbly `16px`–`20px` cards).
- **Asymmetric & Purposeful:** Editorial split layouts (e.g., 7:5 asymmetric columns, full-bleed framed photography alongside structured campaign metadata) instead of 4-up cookie-cutter grids.

---

## 3. Complete Design System

### 3.1 Color Tokens

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--bg-ivory` | `#F7F5EF` | Primary editorial canvas background |
| `--bg-paper` | `#FFFFFF` | Elevated surfaces, forms, and public campaign sheets |
| `--bg-stone` | `#EFECE4` | Subtle hover surfaces, table headers, input wells |
| `--ink-charcoal` | `#222822` | Primary headings, body text, and primary dark actions |
| `--ink-muted` | `#5C635C` | Secondary copy, metadata labels, captions |
| `--accent-forest` | `#294C3B` | Primary brand accent, active navigation, published state |
| `--accent-terracotta` | `#C8795D` | Warm editorial highlight, draft indicator, featured callouts |
| `--accent-gold` | `#C7A66A` | Subtle rule accents, curated badges, archived/featured tags |
| `--border-hairline` | `#E8E5DC` | Crisp `1px` structural dividers and card borders |
| `--danger-crimson` | `#9E3B33` | Muted editorial crimson for destructive confirmations |

### 3.2 Typography

- **Display Serif:** `Fraunces` (loaded cleanly via Google Fonts with `Georgia, "Times New Roman", serif` fallback) — used for `h1` page titles, editorial greetings, campaign hero titles, and large metric numerals (`font-variation-settings: "opsz" 32`).
- **Interface Sans:** `Manrope` (with `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` fallback) — used for navigation, form labels, body copy, table cells, and buttons.
- **Scale & Rhythm:**
  - Editorial Hero `h1`: `clamp(1.75rem, 2.8vw, 2.5rem)`, line-height `1.12`, letter-spacing `-0.025em`.
  - Section Heading `h2`: `1.35rem` (`Fraunces`), line-height `1.25`.
  - Micro-labels / Eyebrows: `0.72rem` (`Manrope`), uppercase, `letter-spacing: 0.1em`, `font-weight: 600`.
  - Body Copy: `0.95rem` (`Manrope`), line-height `1.65`.

### 3.3 Shape, Borders & Elevation

- **Corner Radius:** Sharp editorial restraint — `--radius-none: 0px`, `--radius-xs: 2px`, `--radius-sm: 4px`, `--radius-md: 6px` (pills only for small status tags).
- **Borders over Shadows:** Primary separation uses `1px solid #E8E5DC` hairline rules; shadows are whisper-quiet (`0 8px 24px -12px rgba(34, 40, 34, 0.08)` only on modals, toasts, and elevated public campaign sheets).
- **Icons:** Minimal `1.5px` stroke monochrome line icons (no pastel rounded-square icon boxes, no emojis).

---

## 4. Photography & Visual Asset Strategy

Authentic, warm editorial photography elevates LaunchDesk from a blank form tool into a real marketing studio:

1. **Curated Self-Contained SVG/Editorial Visuals & Category Photography:**
   - Because LaunchDesk serves small businesses (cafes, bakeries, studios, boutiques, seasonal launches) without external API dependencies, we will bundle **curated, lightweight local photography / editorial studio imagery** under `frontend/static/assets/` (or high-craft SVG editorial plates/patterns if offline) mapped by `campaign_type` (e.g., *seasonal_promo*, *product_launch*, *event*, *default*).
2. **Framing & Aspect Ratios:**
   - **Dashboard Editorial Feature:** A `16:10` or `4:3` framed photograph/studio plate in the asymmetric welcome spread, pairing warm imagery with the user's live campaign summary.
   - **Public Campaign Landing Page (`/c/{slug}`):** A full-bleed or `3:2` editorial hero image alongside the campaign title and offer, styled like a magazine feature page.
   - **Zero Text Clutter Over Photos:** Text sits on clean `#FFFFFF` or `#F7F5EF` paper beside or below imagery—never unreadable white text over busy photos.

---

## 5. Page-by-Page Redesign Plan

### 5.1 Application Shell (Sidebar & Topbar)
- **Sidebar:** Replace the dark navy rail with a **Warm Ivory / Linen-toned left rail** (`#F7F5EF` or `#EFECE4` with `1px solid #E8E5DC` right border) or a refined **Deep Charcoal (`#222822`)** rail with **zero** gradients, a crisp typographic `LaunchDesk` wordmark in `Fraunces`, uppercase tracked section labels, and a minimal bottom status line (`System Online · MCP Ready`).
- **Topbar:** Clean single-row header (`#F7F5EF` / `#FFFFFF`) with breadcrumb, `Public Workspace` text indicator, and **one** primary `+ New Campaign` button (hidden when already on `#campaigns/new`). Remove the duplicate global searchbar so search lives cleanly inside `#campaigns`.

### 5.2 Dashboard Overview (`#dashboard`)
- **Asymmetric Editorial Spread (2-column 7:5 layout):**
  - **Left (Editorial Intro + Live Summary):** `Fraunces` greeting (`"Good morning — your campaigns, ready to launch."`), concise subtitle, and a refined horizontal **Metrics Strip** separated by `1px` vertical hairline dividers (Total, Published, Drafts, Archived in large `Fraunces` tabular figures—no 4 identical boxed icon cards).
  - **Right (Studio Feature Plate):** Curated editorial photograph/visual + quick studio links (`View All Campaigns`, `Manage Published`).
- **Campaign Activity Ledger:** Clean editorial table/list of recently created campaigns with `Title`, `Business`, `Type`, `Status`, `Created`, and `View` / `Edit` text links.

### 5.3 Campaign Management (`#campaigns`)
- **Header + Single Filter/Search Bar:** Clean segmented text tabs (`All`, `Published`, `Draft`, `Archived`) with bottom active underline (`2px solid #294C3B`) and one crisp search input.
- **Editorial Campaign Index:** Spacious 2-column or 3-column grid of crisp `#FFFFFF` paper cards (`4px` radius, `1px solid #E8E5DC` border, subtle category eyebrow, `Fraunces` title, business name, 2-line excerpt, creation date, and `View` / `Edit` / `Delete` actions).

### 5.4 Campaign Creation & Editor (`#campaigns/new` & `#campaigns/{id}/edit`)
- **Split Studio Workspace (60% Form / 40% Live Magazine Proof):**
  - Left: Clean paper form divided by `1px` rules into `01. Campaign Information`, `02. Promotional Content`, and `03. Schedule & Public Link`.
  - Right: Sticky **"Publication Proof"** preview styled with `Fraunces` display type, Terracotta/Forest accents, and live-updating offer block.

### 5.5 Campaign Details (`#campaigns/{id}`)
- **Magazine Dossier Layout:** Large `Fraunces` headline, business attribution, status pill, and clean action bar (`Edit`, `Publish` / `Unpublish`, `Archive`, `Open Public Page`, `Delete`). Two-column body separating the narrative & offer from the structured metadata ledger.

### 5.6 Public Campaign Page (`/c/{slug}`)
- **Independent Editorial Landing Page:** Warm ivory (`#F7F5EF`) backdrop framing a crisp white (`#FFFFFF`) publication sheet with a `3:2` editorial visual header, `Fraunces` campaign headline, `Presented by <Business>`, Terracotta-accented **Special Offer** block, prominent Forest Green (`#294C3B`) CTA button, validity dates, and a subtle `"Published with LaunchDesk"` colophon footer.

### 5.7 Settings (`#settings`)
- **Clean Diagnostic Ledger:** Two-column tabular specification sheet showing Application Name, Online Status, Backend & Database Connectivity, MCP Streamable HTTP Discovery status (never exposing `MCP_AUTH_TOKEN`), Environment, and Swagger `/docs` link.

---

## 6. Next Step

Upon your approval of this design direction, I will source/create the curated editorial visual assets and implement the complete redesign across `frontend/` while keeping all backend, database, and MCP behavior 100% intact.
