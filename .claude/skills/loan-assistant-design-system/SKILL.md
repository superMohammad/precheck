---
name: loan-assistant-design-system
description: Design tokens, component recipes, and domain rules for the Loan Assistant UI, extracted from the Claude Design handoff prototype. Use when building, styling, or reviewing any UI component in this project so the implementation matches the design spec without re-reading the full prototype.
user-invocable: false
---

# Loan Assistant Design System

Source of truth: `Loan Assistant Design Spec-handoff.zip` → `loan-assistant-design-spec/project/Loan Assistant.dc.html` (HTML/CSS/JS clickable prototype, to be recreated pixel-perfectly). This sheet is the extracted token reference; open the prototype only when a detail is missing here.

## Typography

| Role | Family | Weights | Usage |
|---|---|---|---|
| Display / headings / big numbers | `'Spectral', serif` | 400, 500, 600 (default for headings), 700; italic 400 | Brand name, screen titles, SAR amounts, card titles |
| Body / UI | `'IBM Plex Sans', system-ui, sans-serif` | 400, 500, 600, 700 | Everything else; explicit `font-family` on `<button>`/`<input>`/`<textarea>` |
| Mono | `'IBM Plex Mono', monospace` | 400, 500 | Snapshot hashes (`0x3B1…9AC`), case IDs (`C-4817`) |

Google Fonts import: `Spectral:ital,wght@0,400;0,500;0,600;0,700;1,400`, `IBM+Plex+Sans:wght@400;500;600;700`, `IBM+Plex+Mono:wght@400;500`.

**Arabic / RTL**: the Thmanyah typeface family is bundled in `Thmanyah-Font-Family.zip` (families `thmanyahsans`, `thmanyahseriftext`, `thmanyahserifdisplay`; weights Light/Regular/Medium/Bold/Black; woff2 + otf). For the Arabic locale map: `thmanyahserifdisplay` → Spectral role, `thmanyahsans` → IBM Plex Sans role. Self-host the woff2 files with `@font-face`.

Body base: `-webkit-font-smoothing: antialiased; color: #3d2915`.

## Color tokens

### Brand browns (dark → light)
- `#241708` phone bezel / near-black
- `#4a2f16` primary dark brown — headings, dark bars (nav gradient start), chat trust banner bg, copilot panel bg
- `#603808` dark brown — gradient partner of `#4a2f16` and `#8b5e34`
- `#6f4518` medium brown — secondary button text/labels
- `#8b5e34` accent brown — primary gradient start, active timeline dots, customer chat bubble
- `#a47148` muted brown — eyebrow labels (uppercase, letter-spacing .6px), tertiary text
- `#bc8a5f` light accent — typing dots, chevrons
- `#d4a276` tan — outlined-button borders, subtitles on dark
- `#e7bc91` light tan — accents/borders on dark, active nav pill bg, input borders
- `#ffedd8` cream — text on dark surfaces

### Surfaces
- Page bg (behind phone): `radial-gradient(120% 90% at 50% 0%, #ead6bd 0%, #ddc4a4 60%, #cdae88 100%)`
- Phone screen: `#FBF4EA`; chat scroll area: `linear-gradient(180deg,#FBF4EA,#f6ecdc)`
- Officer console bg: `#FBF6EE`; warm card insets: `#f7efe2`, `#f6ecdc`; warm whites: `#fff6ea`, `#fff8ef`; soft button bg: `#f6ead8`
- Dark bars: `linear-gradient(90deg,#4a2f16,#603808)`; primary button/avatar: `linear-gradient(135deg,#8b5e34,#603808)`

### Text
Primary `#3d2915` / `#4a2f16`; body `#4a3420`, `#5b4326`; secondary `#8b6b47`, `#6f5233`; muted `#a47148`.

### Borders
Card borders `#f0e2ce`, `#eadbc4`, `#efe0cb`, `#e7d6bd`; dashed separators `#e2d1b8`; row separators `#f4ecdf`, `#f1e6d3`.

### Semantic status (single source for chips, strips, pills)
| Status | bg | fg | border | Notes |
|---|---|---|---|---|
| Success (eligible / approved) | `#E7F3EC` | `#145c3f` (chips `#1f7a54`) | `#BFE0CD` | Approve button solid `#1f7a54` |
| Warning (needs info / docs) | `#FBEFD5` | `#7A4A00` | `#EAD3A0` | Strong amber `#B26A00` for badges, LOW-confidence accents, toast accent |
| Danger (ineligible / declined) | `#F8E6E2` | `#8A2A20` | `#E7C3BB` | Decline button solid `#B23A2E` |
| Neutral (under review / unknown) | `#ECEAE6` | `#4B4B4B` | `#D9D4CC` | Rule chip neutral fg `#6E6E6E` |

Online indicator green: `#3f9268`.

## Shape & shadows
- Radii: pills `999px`; small buttons 9–12px; buttons/inputs 10–14px; cards 16–20px; bottom sheet `26px 26px 0 0`; phone frame outer 52px / screen 42px
- Chat bubbles 16px with a 4px tail corner: agent `4px 16px 16px 16px` (white, border `#f0e2ce`), customer `16px 16px 4px 16px` (gradient `135deg,#8b5e34,#6f4518`, text `#fff6ea`)
- Shadows are warm-tinted, never gray: e.g. cards `0 10px 24px -12px rgba(139,94,52,.5)`, assessment card `0 12px 30px -14px rgba(74,47,22,.4)`, primary button `0 8px 18px -10px rgba(96,56,8,.7)`

## Animations (keyframes from the spec)
```css
@keyframes dotPulse{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}   /* typing dots, 1.2s infinite, stagger .2s */
@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}                          /* new messages, .35s */
@keyframes sheetUp{from{transform:translateY(101%)}to{transform:translateY(0)}}                                   /* bottom sheet, .34s */
@keyframes toastIn{from{opacity:0;transform:translateY(-16px)}to{opacity:1;transform:none}}                       /* push toast, .4s */
@keyframes barGrow{from{width:0}}                                                                                 /* progress bars */
@keyframes softPulse{0%,100%{box-shadow:0 0 0 0 rgba(178,106,0,.5)}50%{box-shadow:0 0 0 6px rgba(178,106,0,0)}}   /* badge, 1.8s infinite */
```

## Screens
Customer app renders inside a phone frame (frame 404px wide, screen 382×812, status bar 38px): **home**, **landing**, **chat**, **requests**, **requestDetail**. Officer console is desktop-width: **officerQueue** (max-width 1180px) and **officerCase** (max-width 1240px, 380px verdict panel + flexible transcript column + 320px copilot panel). Preview canvas: 1280×900.

## Mandatory trust touchpoints (do not remove or restyle)
1. **Landing trust line**: warning-styled box — "I give pre-assessments only. Final decisions are always made by a bank officer." (⚖️ icon)
2. **Persistent chat banner**: thin bar under the chat header — bg `#4a2f16`, text `#e7bc91`, 11px — "Pre-assessment · final decision by an officer"
3. **Card disclaimer footer**: dashed-top-border footer on every assessment card — "Indicative pre-assessment — not an offer or approval. A bank officer makes the final decision."

Other invariants: the consent checkbox gates "Start a new request" (disabled state bg `#cbb596`); officer decisions require a non-empty reason before Approve/Decline/Request-documents enable (disabled = `opacity:.45`); the human-decision bubble is always amber-framed (`#EAD3A0` border, `#FBEFD5` header, "DECISION BY {officer}") to distinguish human from AI.

## Domain model
- Products: `personal` (Personal loan), `car` (Car loan), `card` (Card limit increase)
- Verdict statuses: `eligible` (LIKELY ELIGIBLE), `needsInfo` (NEEDS MORE INFO), `ineligible` (UNLIKELY TO QUALIFY); confidence `normal` | `low` (LOW is flagged and sorted to top of officer queue)
- Rules: `R-02` income verified (salary certificate required), `R-03` debt-to-income ≤ 45%, `R-07` salary tenure ≥ 6 months, `R-11` SIMAH credit record ≥ Fair
- Money: SAR, formatted `'SAR ' + n.toLocaleString('en-US')`; estimate range = ±10% of requested amount rounded to 100; installment uses 5.5% flat annual rate: `round(amount * (1 + 0.055 * months/12) / months)`
- Request lifecycle: pre-assessed → submitted → under_review → decision (`approved` | `declined` | `needs_docs`); each submission freezes a snapshot with a hash shown in mono font
- Card CTA per status: eligible → "Send request to the bank" (primary); needsInfo → "Upload document" (primary); ineligible → "Submit anyway for human review" (danger-outline)

## RTL
The product promises "Arabic / RTL-ready" and "full right-to-left layout". Use CSS logical properties (`margin-inline-start`, `padding-inline`, `border-start-start-radius`, `text-align: start`) instead of left/right physical properties; chat bubble tail corners, the assessment-card left margin (37px, aligns under the avatar), and the queue row accent border must all flip under `dir="rtl"`.
