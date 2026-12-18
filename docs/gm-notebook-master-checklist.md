# GM Notebook master checklist

## Product goal

Build a private desktop notebook for a tabletop GM to prepare an adventure, run the table, improvise without losing story context, and review what happened against the original prep. The GM creates their own campaigns, scenes, characters, rules, maps, and phases. Willowreach and Bramble Reach are Figma examples.

The first playtest is an original Paragon-style one-shot under three hours. Each individual starts with 10 dice. Remove one die from the relevant pool for each 1 rolled on a die belonging to that pool. A shared pool is an alternative game configuration. One-shot pacing shows elapsed time. Timed phases and participant turns retain their own optional settings.

## Delivery plan

1. **Finish the design.** Keep a full screen index and an implementation handoff with clear actions, resulting states, and intended destinations. Use representative prototype states to review the experience.
2. **Build the local foundation.** Set up the Electron app, SQLite migrations, session and game ownership, local assets, and backup and restore. Prove that two games remain separate.
3. **Build the GM loop.** Create a game and first adventure, prepare scenes and NPCs, run one session, interrupt and resume, then compare the prep with what happened.
4. **Build first-playtest mechanics and pacing.** Implement the individual dice preset, the shared alternative, named checks, timer controls, encounter outcomes, and history and undo. Walk through the one-shot with physical dice.
5. **Extend prep, map, and review tools.** Add the remaining checklist features, including map regions, individual location tracking, templates, rehearsal, and session recap. Keep the features required by the one-shot in the playable slice.
6. **Verify and package.** Exercise the normal app entry points, verify save and recovery across restarts, and package the desktop build before the GM uses it at the table.

## Design status

- Items 1–29 have been designed and reviewed in Figma.
- Items 30–35 were added and reviewed in [Figma revision 2432280254730509524](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=75-423).
- Items 36–43, 45, 47, 51, and 52 were added and reviewed in Figma revision `2432285231504160428`. See the [build-readiness review index](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=79-424). The [Figma design foundations](https://www.figma.com/design/0sYMVfxNKvwOgXBaD6Uyyb?node-id=83-448) link 16 screen families to shared visual and interaction rules.
- The boxes below track **implementation and verification in the playable app**. Leave a box open until its workflow has been tested. Link the implementation or test evidence when checking it off.

## First UI preview

The standalone Electron build is available for the GM walkthrough. It covers campaign creation, copy, backup and restore, prep editors, image import and hotspots, a playable session, individual and shared dice with Quick Roll and undo, split groups, timers, choices, resources, live addenda, journal review, campaign search, adventure link checks, and the private run sheet. The Glassmere example supplies a ready-to-run campaign and image.

The preview uses one adventure per campaign, basic resources, and image hotspots. Adventure-level mechanics overrides and effects, saved rehearsal runs, and independent moving map markers remain open, along with the remaining checklist work. A phase timer left running uses elapsed wall time while the app is closed. The feature boxes still track completion and evidence after the UI walkthrough.

## Shinsenkyo playtest additions

- [ ] **Dice pools and clashes (22, 24–25, 27).** Adjust a real pool with a reason. Confirm a co-op clash against GM Threat and a two-player PvP clash. Verify full-face results, negotiation of draft rulings, Tao uses, Pool Shield, mutation, GM-aligned minions, and undo of the combined changes. Restore an older campaign and run Quick Roll again.
- [ ] **Encounter and route progress (2, 22, 32, 35).** Track per-group visits on optional routes, converge with confirmation, carry prior visits into the journaled reunion, and reopen an encounter with its authored phases and progress values. If the GM enables saved turn order, reopen at the same participant. Use a note for any one-off order roll.
- [ ] **Structured character setup (1, 41, 47).** Prepare clan, motivation, vice, past, Tao move, and an NPC Executioner assignment. Verify optional duplicate-claim hints and look up the saved details in Live Session. Existing free-text character notes stay available.

## Definition of done

**First playtest ready.** Pass the packaged local foundation, first playable scene, and table rehearsal gates in the [implementation kickoff](gm-notebook-implementation-kickoff.md). Run the original one-shot on the GM laptop with the 10-dice individual preset and elapsed-only pacing. Record the app build, the rehearsal results, and any remaining issues against their feature numbers.

**Approved application complete.** Close all 50 numbered features and all 10 core coverage checks below. Each checked item needs a link to the implementation and a passing automated test or a documented manual walkthrough through the normal app workflow. Keep missing or deferred work open unless the approved scope changes explicitly. Record any scope change against its original item number.

Before calling the application complete, verify the packaged offline app on the agreed target. Create and configure two campaigns, import and describe assets, build characters and scenes, and run and resume play. Check replay, review, save recovery, backup and restore, and campaign isolation. Check the live and compact views with keyboard navigation and reduced motion. Record the results against the applicable checklist items.

## Core app coverage

- [ ] **GM-only workspace.** Game Library, game overview, Setup, Live Session, review, and settings are available in the desktop app.
- [ ] **Game and session lifecycle.** Create a blank game, save an adventure, start its first session, switch games, resume a paused session, start the next session, and replay from prep while retaining the prior run.
- [ ] **Per-game configuration.** Each game can define rules, fields, mechanics, and starting values. The first one-shot remains lightweight, with room for future systems.
- [ ] **Prepared story structure.** Organize sections, scenes, events, and battles. Link locations, characters, rules, and visual references. Reveal prepared content in steps.
- [ ] **Branching choices.** Record an outcome, connect an earlier choice to a later event, and tell the GM why a suggestion appeared. The GM can use, defer, dismiss, or improvise.
- [ ] **Images and map basics.** Import and reuse portraits, enemies, scene art, and maps. Keep local asset references and show a missing-image repair path. Place and label clickable pins and link them to scenes.
- [ ] **Notes by player or group.** Keep private story notes, quotes, conversation notes, and manually pasted chat excerpts with their session context.
- [ ] **Local persistence and portability.** Save game, configuration, and session state in SQLite. Manage imported images locally, export a backup with its assets, and restore a distinct copy with the correct resume point.
- [ ] **Readable and accessible desktop UI.** Apply the shared color, text, spacing, sizing, and motion foundations across desktop, compact, map, panels, settings, and print. Preserve the casual adventure-notebook feel, clear live-state labels, keyboard focus, and reduced motion.
- [ ] **First-playtest regression.** Run an original under-three-hour one-shot with 10 dice per individual. Verify a pool loses one die per eligible 1, other pools stay unchanged, and elapsed-only pacing remains available.

## Feature checklist

- [ ] **1. Quick capture and NPC Library.** Save a contextual note or create an NPC during play. Support full prep, quick creation from a reusable portrait and description, optional custom portraits, scene-linked dialogue, and later edits to the same character.
- [ ] **2. Split-party bookmarks.** Keep each group’s members, location, scene, and reveal point. Switch, move, or reunite groups while preserving progress.
- [ ] **3. Secret and shared knowledge.** Show what is GM-only and which characters or groups discovered a clue.
- [ ] **4. Story reminders.** Pin unresolved promises, threats, and discoveries to relevant people, places, or scenes.
- [ ] **5. Improvisation cards.** Drop an NPC, place, complication, or encounter into play and record its use.
- [ ] **6. Session recap and prep notes.** Capture the prepared version, compare it with live additions and outcomes, select events for a recap, and carry chosen changes into future prep.
- [ ] **7. Search and pinning.** Search for NPCs, rules, images, scenes, and past events in context. Pin and reopen common references.
- [ ] **8. Autosave and portable backups.** Restore recent session progress and round-trip a game with its media.
- [ ] **9. NPC relationships and factions.** Show relationships and affiliations where the GM needs them and track meaningful changes.
- [ ] **10. Background events.** Manually advance event clocks and show relevant affected places or groups.
- [ ] **11. Revisit a location.** See current occupants, what changed on the last visit, and unfinished threads.
- [ ] **12. Alternate scene outcomes.** Prepare branches, choose a prepared outcome, or write a new one during play.
- [ ] **13. Session bookmarks.** Flag moments and find them again in the journal.
- [ ] **14. Rules and rulings log.** Write full rule entries, search and pin them, and record a live addendum. Keep the original and effective version visible and let the GM promote a ruling to a house rule.
- [ ] **15. Catch me up.** Show the last action, discovery, and unfinished beat on return to a group. Save an optional reminder in context.
- [ ] **16. Rehearse an adventure.** Practice a branch in a temporary run while preserving the saved game’s scene, choices, and progress.
- [ ] **17. Check the adventure.** Spot missing art and broken scene or consequence links, navigate to repair them, and recheck. Let the GM continue with gaps they accept.
- [ ] **18. Live keyboard shortcuts.** Provide shortcuts and a command menu for common live actions. Respect text entry, focus, and operating-system shortcuts.
- [ ] **19. Spotlight tracking.** Show when each group was active and let the GM mark or clear an individual waiting for a beat.
- [ ] **20. Configurable timer.** Support manual or automatic start, elapsed or countdown display, a scene or phase override, pause/resume/reset, and a visual expiry cue. Preserve active time when switching groups.
- [ ] **21. Step and phase navigation.** Provide Back, position, and a context-specific forward action. Rereading preserves choices, reveals, and the live timer.
- [ ] **22. Contest and battle workspace.** Set the sides and stakes for player-vs-player, player-vs-NPC, NPC-vs-NPC, and GM-controlled opposition. Support a simple check, a phased encounter, or a fiction-only outcome.
- [ ] **23. Named checks and roll guidance.** Define checks such as Intelligence with when to roll, when to resolve without a roll, whose dice to use, and how to interpret results. Allow a GM override.
- [ ] **24. Individual and shared dice pools.** Default the first game to 10 per individual and provide a shared alternative. Support physical entry and digital rolls, remove eligible 1s, and make refill or zero-pool handling explicit.
- [ ] **25. Buffs, penalties, and conditions.** Show who or what a modifier applies to, any dice ownership, stacking if configured, and when the effect expires.
- [ ] **26. Custom resource tracks.** Configure optional resources such as HP, mana, XP, Stress, or progress for a character, group, or game. Pin relevant tracks and confirm changes.
- [ ] **27. Roll and resource history with undo.** Log the check, participants, dice, modifiers, outcome, and changes. Preview reversal of the latest action and preserve earlier journal entries.
- [ ] **28. One-shot pacing.** Show elapsed time, an optional ending time, breaks, and required and optional scenes. Pause elapsed time for breaks. Resume manually or on the next recorded live action. Keep the pacing view free of a countdown.
- [ ] **29. Reusable encounter setups.** Save rules, stakes, relevant tracks, and suggested modifiers as a template. A copy has its own prep and fresh live state.
- [ ] **30. Acting turn, roller, and pool affected.** Show all three distinctly. Let the GM pick a different roller and review the affected pool before confirming.
- [ ] **31. At-a-glance table view.** Show participants’ remaining dice, active conditions, and waiting markers, with shared-pool mode clearly represented.
- [ ] **32. Defer or skip optional scenes.** Let the GM choose either action from pacing while keeping current play intact. Record the disposition in the journal and keep a deferred scene available.
- [ ] **33. Clickable areas and zoom.** Draw map regions and set what each opens. Show an overview, a closer focus or linked detail map, and a clear return to overview.
- [ ] **34. Individual map markers.** Show a group while together and support separate player or NPC markers when needed. Inspect a marker without moving it. Give the GM a distinct placement or move action.
- [ ] **35. Planned routes and interactions.** Attach planned destinations, encounters, NPC conversations, and clues to locations. Preview what could happen next and surface prepared options on arrival while preserving GM choice.

- [ ] **36. Quick roll.** Choose the participant and enter the number of dice and 1s from Live Session. Confirm the affected pool, record the change, and keep the active scene.
- [ ] **37. Compact live view.** Keep the current scene, participant, dice pool, and next action visible on a laptop, with access to the larger map and references.
- [ ] **38. Private run sheet.** Preview and print or export a short GM reference with scene order, NPCs, house rules, and optional scenes.
- [ ] **39. Campaign templates.** Save reusable rules, dice and resource definitions, and prep structure. Start a fresh campaign with new session history.
- [ ] **40. GM-authored random tables.** Author tables for rumors, complications, or other GM prompts. Draw during play and use, redraw, or dismiss an entry.
- [ ] **41. Player and character roster.** Associate players with one or more characters. Support handoffs and keep ownership of dice, resources, and recorded history clear.
- [ ] **42. Branching story overview.** Inspect a view of scene branches, their triggers, and where they lead. Open the right editor from a branch.
- [ ] **43. In-world time.** Advance fictional time independently of elapsed pacing and live timers. Show due events or effects for the GM to review.
- [ ] **45. Private read-aloud cues.** Show what the GM intends to say, optional pronunciation hints, and a clear route back to the scene. Keep prep notes separately labeled.
- [ ] **47. Floating Characters tab.** Open the current player character and relevant NPC or enemy list in context, inspect a profile, and return to the same scene and timer state.
- [ ] **51. Asset descriptions.** Create and edit reusable descriptions for environment, scene, map, NPC, and enemy assets. Show descriptions in prep and live references.
- [ ] **52. Configurable resource and effect controls.** Set which HP, resources, buffs, and penalties appear per game or adventure for characters, enemies, and locations. Confirm changes against the correct owner and record them in the journal.
- [ ] **53. Interactive image hotspots.** Place, name, edit, and remove pins or outlined regions on any imported image. Give each hotspot a GM-only note or link to an existing scene, clue, rule, or encounter. Inspect it from prep or live play and verify that it stays aligned as the image zooms or resizes. Opening a hotspot leaves play state intact.

- [ ] **54. Scene references.** Attach multiple categorized images, choose the primary image, link NPCs and enemies from the roster, and record items or treasure with GM notes. Switch images and inspect linked references in full or compact live view without changing the scene or phase. Existing single-image scenes still display their image.

- [ ] **55. Library cleanup.** Move a campaign and its history to the system Trash with confirmation. Remove an imported image and clear its scene, character, and session links with confirmation. Verify that cancel keeps all data, other campaigns stay available, and the source image on disk is kept.

## Candidate decisions

Items 44, 46, 48, 49, and 50 are outside the approved build scope. Item 47 is the floating Characters tab in this checklist.

## Design references

- [Original Figma brief](gm-app-figma-design-brief.md)
- [Features 15–21 Figma addendum](figma-features-15-21.md)
- [Features 22–29 brief](gm-notebook-next-features.md)
- [Features 30–35 Figma addendum](gm-notebook-features-30-35.md)
- [Technology and implementation plan](gm-notebook-technology-plan.md)
- [Features 30–35 design review](gm-notebook-features-30-35-review.md)
- [Final build-readiness Figma addendum](gm-notebook-build-readiness-addendum.md)
- [Implementation kickoff and release gates](gm-notebook-implementation-kickoff.md)
- [Data model and command design](gm-notebook-data-implementation-prep.md)
- [UI implementation prep](gm-notebook-ui-implementation-prep.md)
- [First-playtest verification plan](gm-notebook-first-playtest-prep.md)
- [Design foundations audit and final design review](gm-notebook-design-foundations-review.md)
