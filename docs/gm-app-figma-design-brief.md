# GM storytelling app design brief

## Deliverable

Create a complete Figma design for a desktop Electron app that helps a game master (GM) prepare, run, and review tabletop roleplaying sessions. The GM is the sole user. Design every screen and key state in the inventory below, and connect the main workflows into a clickable prototype. Use one sample adventure throughout so people can follow how a choice, a character, or a ruling carries across screens.

Use **GM Notebook** as a working name in Figma. The first playable game uses lightweight, narrative-first house rules and starts with 10 dice per individual. A result of 1 removes one die from the relevant pool. A shared pool remains an alternate configuration and appears in the original sample walkthrough below. The app should accommodate later D&D-style and Paragon-style games through game-specific rules and presets. The prototype should use original sample content and treat unspecified dice mechanics as configurable or GM-controlled.

The [master checklist](gm-notebook-master-checklist.md) records the complete approved build scope and first-playtest rules.

## Product goal

Give the GM a place to prepare what might happen, see what matters right now, and remember what actually happened. A GM should be able to follow the players into an unexpected scene, switch between two groups, and recover an earlier decision without interrupting play. After the session, they should be able to compare their prep with how the story unfolded and decide what to carry forward.

The core loop is **prepare → run → review → prepare again**. Each game has its own adventures, sessions, rules, characters, maps, assets, and notes. During play, keep current context visible while the GM opens references or captures changes.

## Screen inventory

| Area | Screens and states to design |
| --- | --- |
| **Game Library** | Empty library, populated library, create game, open game, resume an active session, import a backup. Show a game cover, current adventure, and recent activity where applicable. |
| **Game overview** | Adventure and session lists for a selected game. Include creating an adventure, preparing a session, opening prior Session Reviews, and resuming paused play. |
| **Adventure Setup** | Adventure outline with sections, scenes, events, and battles. Include a detail editor, add and reorder controls, linked locations and characters, optional reveal steps, and visual references. Show a scene with multiple prepared outcomes and a consequence linked to another scene. |
| **Map editor** | Import a map image, place and label clickable pins, and link them to locations and scenes. Show a location detail with NPCs, images, events, and GM notes. |
| **NPC Library and editor** | Searchable NPC list, reusable archetypes, portrait selection, full NPC editor, and compact quick-create during play. Show named and generic NPCs, dialogue, secrets, relationships, faction, and appearance history. |
| **Assets and improvisation cards** | Image library with import, image selection, and reuse across enemies, NPCs, environments, scenes, and maps. Show reusable NPC, place, complication, and encounter cards and their use during play. |
| **Rules and rulings** | Rules editor and indexed rules reference. Show the game's starting dice configuration, searchable rule entries, pinned rules, a live rule addendum, and a rulings log with an option to promote a ruling to a house rule. |
| **Live Session** | Active scene, advancement and reveal steps, map, group switcher, dice tray, linked content, and quick actions. Include scene, event, battle, and improvised scene states. Show two groups in different locations, a suggested consequence, background event progress, a returning location, and inline capture. |
| **Session Review** | Session timeline, group and character filters, bookmarks, before-and-after comparison, affected consequences, recap builder, reflections, and carry-forward actions. |
| **Game Settings and backups** | Game details, rules preset, dice defaults, motion preference, local data and backup controls, and export and restore states. |

Keep quick actions in context. In Live Session, use a side panel or compact dialog for rules, NPCs, choices, notes, and images. The GM should still be able to see which group and scene are active.

## Feature requirements

### Prepare scenes, routes, and consequences

- Organize an adventure into sections containing scenes, events, and battles. Each item can have GM notes, linked NPCs and rules, images, and optional content to reveal in steps.
- Attach locations to map pins. Let the GM follow prepared links or jump straight to an available location or scene. A section or scene change should bring the relevant material into view.
- Author alternate outcomes and their effects. During play, the GM can select a prepared outcome, edit it, or record an unexpected one.
- Let the GM link an earlier choice or outcome to a later event. When the condition matches, show which choice triggered the suggestion and let the GM use, defer, or dismiss it.
- Support background events with manually advanced countdowns. Show the next likely change and which locations or groups could be affected.
- Keep reusable improvisation cards for NPCs, places, complications, and encounters. When a card is used, create a session entry tied to the current context.

### Create and maintain NPCs

- Support full prep and quick creation in play. A prepared NPC can have a name, role, description, custom portrait, faction, relationships, secrets, and optional dialogue.
- Let reusable archetypes provide a generic portrait and description. The GM can customize either when creating an NPC or later, while keeping the same character and their history.
- Allow dialogue to be grouped by scene or trigger. From the live scene, show the relevant lines and let the GM mark a line as spoken.
- Show where an NPC appeared, what the party learned, and how relationships changed. Record live NPC edits as session history so they can be reviewed against the prepared version.

### Run a session while the party splits

- Show active group, current map location, scene, reveal progress, and dice pool at a glance. Surface the scene's images, people, and rules within reach.
- Split players into named groups. Each group retains its members, location, current scene, and pause point. Let the GM move, switch, or reunite groups without losing their progress. Mark active and paused groups clearly on the map.
- On a return visit, show the location's current occupants, what changed last time, and unfinished threads.
- Track who knows a clue by character or group. Show whether a clue is a GM-only secret or has been discovered, and by whom.
- Keep GM-owned player and group story notes, including quotes, pasted chat excerpts, and conversation notes. Show them in context and in the timeline. Treat live player messaging and chat imports from external services as future integrations.
- Keep searchable references close at hand and allow rules, NPCs, scenes, and images to be pinned. Include a simple battle view with relevant enemies, images, notes, and the outcome the GM records.
- Start the first game with 10 dice per individual. In shared-pool games show the one common count. Let the GM adjust or restore the relevant pool and keep dice changes in the timeline. Use manual control in the original walkthrough and see the next-pass brief for roll resolution.

### Capture changes and learn from them

- Preserve the prepared version when a session starts. During play, the GM can add a note, create a scene, change an outcome, update an NPC, or record a ruling. Attach the session, group, scene, and location automatically when available. Let the GM correct that context.
- Support quick capture for loose ideas, NPCs, player quotes, decisions, and live story addenda. A note can record an observation, or the GM can apply a change to the live story immediately. Provide undo for a recent accidental edit.
- Flag moments for review, such as a player theory, a ruling, or a scene that worked well. Keep bookmarks visible in the recap workflow.
- Give Session Review a timeline and a focused comparison for meaningful changes. Show the prepared content, the live edit or addendum, its context, and any consequence it triggered. Identify live-created scenes and NPCs as such. Show the original wording when it exists.
- Let the GM select events for a recap, add reflections and prep notes, and carry a chosen update into future prep. Keep the prior session record available after that change.

### Write, find, and amend rules

- Provide a dedicated rule editor with a title, category, full text, and optional example or quick-reference summary. Allow game-wide rules and scene-specific links.
- Make rules searchable and pinnable. A rule should open from Live Session without losing the scene, group, or draft note.
- From an open rule, let the GM add an addendum or record a ruling in a few actions. Show the original rule and the session addendum together, with a way to jump back to the moment it was applied.
- Let the GM keep an addendum scoped to its session or promote it to a standing house rule. Show which version was in effect when reviewing an earlier session.
- Model the ruleset as a per-game preset plus editable rules and tracking options. Include the lightweight 10-dice setup and a custom configuration path in Figma. Future systems can add their own mechanics to the same storytelling workflows.

### Local files and recovery

- Design for a single GM using a desktop Electron app with local SQLite storage for games, configuration, sessions, history, and asset references.
- Copy imported images into managed game storage and reference them by relative location. A portable backup should include both data and images.
- Show autosave, reopening an in-progress game, exporting a backup, and restoring or importing a game. Include a missing-image state with a way to replace the asset while keeping its references.

## Visual direction

Design the app like a GM's adventure notebook. The tone is casual, playful, and inviting. Game covers, maps, portraits, and scene art give each adventure its personality. Use warm surfaces, clearly readable type, and light touches of illustration or paper texture. Give the interface an adaptable accent palette so it can hold an eerie one-shot, a bright fantasy quest, or a sci-fi campaign.

Let the **Game Library** feel like a shelf of adventures, **Adventure Setup** like arranging cards before play, and **Session Review** like opening an annotated journal. Keep **Live Session** calmer and denser. The current group, scene, and primary action should be legible at a glance on a laptop. Use illustrations and texture around the content, with clear surfaces behind dense text and controls.

Use brief motion tied to the GM's actions. Highlight a map pin when its group becomes active, reveal the next scene detail on advance, and give the dice pool a small response when it changes. Keep reduced-motion states in the component notes. Use plain, conversational labels such as **Drop in an NPC**, **Reveal clue**, **Add a ruling**, and **Resume session**. Give map pins and group states text or icon cues alongside color. Show keyboard focus on navigation and quick actions.

## Prototype walkthrough

Use a sample adventure called **The Flooded Crossing**, with a ferry landing, a damaged watchtower, and a river crossing.

1. Open the sample game from the Game Library. In Setup, inspect the ferry landing scene, its map pin, the ferryman's portrait and optional lines, and a prepared consequence linked to a favor.
2. Open Rules, find the shared dice pool rule, and pin it. Start a session with 10 dice and reveal the landing's first detail.
3. Split into two groups. Leave one at the landing and move the other to the watchtower. Switch groups via the map and show that each keeps its own scene and pause point.
4. At the watchtower, create a guard from a reusable portrait and description, capture a player quote, and record a session ruling from the live rule panel.
5. At the landing, the prepared scene has the ferryman asking for payment. The players rescue his daughter, so the GM records an alternate outcome and a live addendum saying he owes the group a favor. Mark the favor as known to the landing group and show that it remains undiscovered by the other group.
6. When the other group later reaches the river, surface the linked consequence and explain why it appeared. Let the GM apply it when appropriate and record how the crossing went.
7. End the session. Compare the original ferry scene with the addendum, see both groups' entries, review the guard and the ruling, build a recap, and carry one item into future prep.

## Figma handoff checklist

- Include a screen index keyed to the inventory, with desktop frames for each area and key state variants. Show a typical laptop frame and how the live workspace behaves at a wider desktop size.
- Wire the full walkthrough and connect representative side flows for NPC creation, rule authoring and addenda, image import, game configuration, and backup and restore.
- Create reusable components for scene cards, character cards, rule entries, group and map controls, timeline entries, and prepared-versus-live comparisons. Include visible focus, selected, empty, and recovery states where relevant.
- Add concise annotations for prototype behavior that Figma cannot persist, including autosave and resume, choice conditions, group-specific knowledge, version history, and backup behavior.
- A reviewer should be able to find any screen from the index and walk through the core loop without extra explanation.
