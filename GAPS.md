# Salvage Union Play Table — gap list

What the game does today, and what is still missing to call it complete.
Priorities: **P0** blocks the core loop, **P1** makes the campaign deep, **P2** is polish.
Status: **done** items were closed in the rules pass; the rest are open.

## 1. Rules coverage (quickstart v1.5)

### Pilot
- **done — Pilot Abilities are usable.** Each Ability has a scene effect, costs AP, and is once per scene. AP comes back slowly in real time.
- **done — Pilot actions on foot.** Dismount, Move, Hide, Hack and Repair. The Mech parks, the opposition shoots at the Pilot's HP, and Hide makes the next shot miss.
- **done — Stress table.** A Stress Check rolls the Frozen / Fumble / Flounder / Flight table. Frozen and Flight lock the controls for a few seconds.
- **done — Injuries persist.** Minor and Major Injury results now carry a Stress Cap or Max HP penalty and Medbay weeks back to the crawler.
- **done — Pilot advancement.** Every 6 XP is +1 Pilot AP; XP comes from finished jobs.

### Mech
- **done — Modules and Systems act in a scene.** Repair, shield, scan, hack, targeter, chaff, evasion, flare, damage boost, Stress relief and self-destruct are wired.
- **done — Weapon traits matter.** Guided, Area Effect, Overheat, Jamming, Unwieldy, Targeter, Deadly, Anti-Organic, Vulnerable, Snipe, auto-hit, chaff and evasion all change a shot.
- **P1 — No cover, line of sight, terrain, darkness, weather or hazards.** Floodlights and Scanner still have little to act on.
- **P1 — No action economy.** Standard / Short / Free / Reaction actions are replaced by real-time cooldowns.
- **P1 — Initiative table unused.** The Union always gets the opener.
- **P1 — Reactor table picks the first Module/System**, not the Mediator's choice or a random one. Destroyed gear cannot be repaired.
- **P1 — No in-scene ejection or escape action.** Escape gear is only checked when the Mech is already lost.
- **P2 — No melee-specific rules.** Ramming exists as a weapon; Melee and Unwieldy only partly matter.

### Salvage and scrap
- **P1 — Wrecks auto-salvage at half value.** No Salvaging roll, no Nuts and Bolts table, no damaged-gear condition.
- **P1 — Cargo Capacity is unused.** No loot pickup, no load limit, no hauler.
- **P2 — No scrap conversion or trading.** Scrap is only earned and spent.

## 2. Campaign layer

- **done — Crawler sheet (basic).** Tech Level, crew, XP, Pilot AP and a Tech Level upgrade live in Downtime. The workshop is gated by crawler Tech Level.
- **done — Advancement.** XP raises Pilot AP; crawler Tech Level raises what can be built.
- **P1 — Downtime is thin.** Upkeep, weld SP, repair chassis, Medbay week, craft, crawler upgrade. No training, recruiting, trading, scavenging runs or downtime activities.
- **P1 — No travel or world map.** Six sites and ten faces exist as text; the crawler never moves and sites never change.
- **P1 — Missions are one-shot.** Four offers a week from four fixed encounters. No chains, deadlines, escalating consequences or faction play.
- **P1 — No custom Pilot or Mech.** Six pregens only. No background / ideal / flaw / keepsake creation, no chassis choice.
- **P2 — Gear catalogue is the quickstart subset** (~45 items). No full core-book catalogue, no buying, no damaged condition.
- **P2 — No factions, bio-titans, or environment content.**

## 3. Table and interface

- **P0 — Single player only.** No GM tools, no second seat, no shared table. The brief calls this a VTT; today it is a solo play aid.
- **P1 — No rules reference in play.** Sheets show Abilities but not what they do in this build; no glossary, no table lookups.
- **P1 — No onboarding.** One brief card per scene. No tutorial, no first-run guidance beyond the sign-on screen.
- **P2 — Accessibility.** Reduced motion is honoured. Missing: keyboard-only play, canvas descriptions, colour-blind palettes, text scaling.
- **P2 — Audio.** Code-generated SFX only. No music, no volume persistence.
- **P2 — Performance.** The hub has a display setting (Ultra-low, Low, High, GPU) that drops the deck town and the flanks; High is still slow, about 2 fps in software WebGL. No model LOD inside a level.
- **P2 — One save per browser.** Export/import works; no save slots, no cloud, no conflict handling.
- **P2 — Replay covers fights only.** No campaign replay or shareable run summary.

## 4. Content

- 6 pregens, 4 encounters, 10 NPC profiles, 6 sites, 10 world NPCs, ~45 gear items.
- **P1 — Encounter variety.** No generator, no scaling, no alternate objectives beyond destroy / target / survive.
- **P2 — No art or audio assets** (by licence and by design: all graphics are code-generated).

## Suggested order

1. Cover, line of sight and terrain (P1) — gives range bands a battlefield.
2. Travel, mission chains, trading (P1) — gives the world a reason to exist.
3. Custom Pilot/Mech creation (P1) — replay value.
4. Multiplayer and GM tools (P0 for the VTT brief, but a large build).
5. Accessibility, performance, audio (P2).
