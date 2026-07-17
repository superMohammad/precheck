---
name: new-component
description: Scaffold a new typed functional React component wired to the Loan Assistant design tokens and project conventions.
disable-model-invocation: true
argument-hint: <ComponentName> [short description of what it renders]
---

# New Component

Scaffold the React component named in the arguments. If no name was given, ask for one.

## Before writing

1. Load the design tokens from the `loan-assistant-design-system` skill (`.claude/skills/loan-assistant-design-system/SKILL.md`) — every color, font, radius, and shadow must come from that sheet, not invented values.
2. Find where components live in the current codebase (`src/components/`, `app/components/`, or the project's existing pattern) and match the neighboring files' style, naming, and export convention. If the app is not scaffolded yet, say so and stop.
3. Check whether a similar component already exists before creating a new one — reuse or extend it instead of duplicating.

## Component requirements

- Functional component with an explicit typed props interface (`type <Name>Props = {...}`); no `any`, no default parameter values — all props explicit.
- Pure rendering: derive everything from props/state; never mutate inputs or module-level state.
- Single purpose: no boolean flag props that switch the component between unrelated modes — split into two components instead.
- Semantic status colors (success/warning/danger/neutral) must use the shared status-token mapping, not per-component hex values.
- Use CSS logical properties (`margin-inline-start`, `text-align: start`, …) so the component works under `dir="rtl"` without overrides.
- Text styles: Spectral for headings/amounts, IBM Plex Sans for UI text, IBM Plex Mono for hashes/IDs — per the design-system sheet.
- Follow the `vercel-react-best-practices` skill rules when the component fetches data or affects bundle size.

## After writing

Render or type-check the result (`npx tsc --noEmit` if the project has TypeScript configured) and report the component path and its props signature.
