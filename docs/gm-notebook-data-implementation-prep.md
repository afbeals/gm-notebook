# GM Notebook data and command design

**Scope.** This is a proposed storage and command contract for the standalone Electron app. The master checklist defines product scope, the technology plan defines the process and storage stack, and the latest Figma addendum controls copy and screen behavior. The first playable game is a private, local one-shot with 10 dice per individual. A 1 removes a die only from the pool that owns that rolled die. Shared pools remain a supported preset. One-shot pacing shows elapsed time. Timed phases may still count down.

## Boundaries and ownership

- **Game / campaign.** Use one managed folder and database per game. Game and campaign refer to the same durable container in this contract. A campaign can have multiple adventures and runs. The local library can rebuild its campaign list from folder manifests and store user preferences separately from game data.
- **Prep, snapshot, and live run.** Editable prep can change between sessions. A run pins a prep snapshot and its effective rules at start. Live resource, dice, conditions, movement, step, reveal, and timer rows belong to one run. Visible historical values come from that run and snapshot even after prep changes. An NPC or scene created during play has an explicit run owner and does not appear in authored prep until the GM chooses to carry it forward. That operation preserves the run record and adds or updates its prep counterpart.
- **Roster, actor, and pool.** Represent a person separately from the character or NPC acting in the story. An actor can change controller without moving its marker or rewriting history. An encounter turn names the acting actor, a check names the rolling actor, and each selected die batch names its owning pool or uses no pool. In the first fixture, each player controls one actor and has one individual pool. The GM explicitly assigns pool membership when multiple actors, substitutes, or NPC rules make ownership ambiguous. Group membership and moving a marker never create or destroy a pool.
- **Rules capability and display.** Define resources and effects per game, with adventure overrides for enabled definitions, applicable entity types, labels or defaults, and visibility on the table, character, and location surfaces. Character, enemy, group, location, and game are distinct owner scopes. For a lightweight game, HP can be disabled for locations or across the whole adventure. A visibility preference changes the view. Enabling or disabling a mechanic changes the effective policy for the next run. For the first slice, policy changes during prep leave the already-started run unchanged.
- **Assets and entities.** The same imported image can depict several NPCs, enemies, environments, or scenes. An asset has its own editable description. An attachment may supply context-specific caption or read-aloud text. HP, buffs, penalties, and similar mechanics belong to the gameplay entity and its run, keeping an image replacement or reuse independent of the value. A place can have durability, an environmental effect, or both when its rules allow them.

## Minimum schema

Use opaque stable IDs and foreign keys. Store text as UTF-8 data. Validate structured payload shapes at the desktop command boundary and on manifest import. Use normalized rows for relationships and mutable values that need joins or constraints. Use versioned JSON for bounded preset configuration, snapshots, and journal payloads. Avoid a generic script engine or an event-only database in the first slice.

| Area | Tables and minimum fields |
| --- | --- |
| Game and adventure prep | `game(id, title, current_policy_id)`, `adventure(id, title, policy_override_id)`, `section(id, adventure_id, sort_order, title)`, `scene(id, section_id, sort_order, kind, title, gm_notes, read_aloud_text, optional, estimated_minutes)`, `scene_step(id, scene_id, sort_order, prompt, reveal_label)`, `rule_revision(id, rule_id, body, supersedes_id)`. Use typed `scene_link` rows for branches and consequence triggers rather than embedding target IDs in prose. |
| Entities, roster, and relationships | `entity(id, kind, name, description, created_in_run_id_nullable, archived_at)` provides a referenceable identity for an actor, group, location, or game. Keep role details in `actor(id, entity_id, actor_kind, character_notes, pronunciation)`, `location(id, entity_id, adventure_id)`, and `group(id, entity_id, adventure_id)`. `person(id, display_name)`, `roster_slot(id, adventure_id, person_id, actor_id, status, effective_at)`, and run-level group membership record table and story assignments separately. An authored entity has no run owner. Live-created NPCs and other entities are visible only in their owning run until explicitly carried into prep. `entity_relationship(source_id, target_id, kind, note)` supports factions and associations. |
| Media | `asset(id, label, media_kind, description, current_blob_id)`, `asset_blob(id, content_hash, relative_path, mime, bytes, width, height)`, and `asset_attachment(id, asset_id, target_id, role, caption, sort_order)`. Logical IDs survive a relink. A true replacement creates a new immutable blob revision. Typed attachment targets reference a real entity or scene. |
| Maps and authored interactions | `map(id, adventure_id, base_asset_id, label)`, `region(id, map_id, label, points_json, destination_kind, detail_map_id, location_id, scene_id)`, `pin(id, map_id, label, x, y, location_id)`, `route(id, adventure_id, origin_id, destination_id, geometry_json, label)`, and `location_interaction(id, location_id, scene_id, rule_condition_json, order_key)`. Live positions use `run_position(run_id, entity_id, map_id, x, y, location_id, updated_seq)`. |
| Effective game mechanics | `policy_revision(id, game_id, adventure_id_nullable, schema_version, config_json)`, plus versioned `resource_definition`, `effect_definition`, and `check_definition` rows. Resources have stable keys, primitive type, default, optional bounds or reset rule, and allowed owner kinds. Effects include benefit or penalty, eligibility, optional stacking, and an expiry trigger. Checks define dice guidance, required or optional roll, face interpretation, and pool eligibility. |
| Session and playback state | `run(id, adventure_id, snapshot_id, mode, status, domain_revision, started_at)`, `prep_snapshot(id, adventure_id, policy_revision_id, schema_version, payload_json, created_at)`, `run_group_state(run_id, group_id, location_id, scene_id, step_id, reveal_index, last_spotlight_seq, reminder)`, `run_state(run_id, active_group_id, active_encounter_id, world_time_minutes, resume_checkpoint)`, `encounter(id, run_id, scene_id, phase_id, acting_actor_id, stake, outcome)`, and `encounter_side(encounter_id, side_key, entity_id)`. Store per-run scene disposition, clue knowledge, waiting status, and notes as child rows where they are independently queried. |
| Timers and world time | `clock_state(run_id, context_kind, context_id, mode, accrued_ms, target_ms, last_checkpoint, state)`, with completed intervals recorded by context. `world_time_minutes` is an authored story clock, advanced by a GM command. It is independent of elapsed session time and phase timers. |
| Dice, resources, effects | `dice_pool(id, run_id, scope, owner_entity_id_nullable, remaining, maximum_optional, revision)`, `pool_membership(pool_id, actor_id)`, `resource_value(run_id, entity_id, definition_id, value, revision)`, and `effect_instance(id, run_id, entity_id, effect_definition_id, applied_seq, expires_at, state)`. Pool membership resolves who may spend the dice. It is separate from group membership. |
| Commands, journal, and undo | `command_receipt(run_id, command_id, request_digest, result_json, committed_seq)`, `roll_draft(id, run_id, encounter_id_nullable, check_revision_id, roller_actor_id, input_json, preview_hash, state)`, and `journal_entry(id, run_id, seq, command_id, kind, context_json, payload_json, inverse_json_nullable, corrects_entry_id_nullable, created_at)`. A unique key on `run_id + command_id` makes repeated submissions safe. |
| Reuse and editorial output | `template(id, kind, schema_version, title, prep_json)` supports campaign and encounter templates without live state. `random_table(id, adventure_id, title)` and `random_entry(id, table_id, weight, body, order_key)` support GM-authored lists with explicit apply. Keep private run sheets as generated views of current prep or a pinned snapshot. |

Every query and mutation identifies its campaign store. Entity IDs are scoped through the owning database and parent relationships. A cross-campaign template import or restored copy uses a new campaign ID and remaps any copied IDs whose scope changes. Archive referenced prep entities instead of physically deleting them in the first slice. SQL statements that load editable prep must exclude run-owned records. A carry-forward command creates or links an authored counterpart, preserving the original run entry and ownership. Preflight can still detect removed targets, missing media, or cross-adventure route mistakes and offer a repair.

## State and command contract

Route writes through typed domain operations in the main process. The renderer supplies IDs, selected options, and intent. The main process validates ownership, active run, effective definitions, revision, and resulting bounds. It returns committed state and affected view IDs. No general SQL or arbitrary filesystem path belongs on the renderer bridge.

```ts
// Illustrative transport payloads, not a finalized public API.
type Envelope<T> = {
  campaignId: string
  runId: string
  commandId: string
  expectedDomainRevision: number
  payload: T
}

type RequestedBatch = { poolId: string | null; count: number }
type CountedBatch = RequestedBatch & { ones: number }
type FaceBatch = { poolId: string | null; faces: number[] }

type PrepareRoll = {
  type: 'prepareRoll'
  encounterId?: string
  checkId: string
  rollerActorId: string
} & (
  | { source: 'physical-count'; selectedBatches: CountedBatch[] }
  | { source: 'physical-faces'; selectedBatches: FaceBatch[] }
  | { source: 'digital'; selectedBatches: RequestedBatch[] }
)

type ConfirmRoll = {
  type: 'confirmRoll'
  draftId: string
  previewHash: string
  outcomeNote?: string
}

type UndoLatest = {
  type: 'undoLatest'
  journalEntryId: string
  previewHash: string
}
```

| Operation | Required behavior |
| --- | --- |
| Prepare and confirm a roll | Resolve the effective check, roller eligibility, die size, pool ownership, modifiers, and current counts before presenting the preview. Reject negative counts, counts larger than available dice per pool after aggregating multiple batches, faces outside the die range, and physical ones outside zero through rolled count. An unowned batch always deducts zero. Count-only cards leave other faces and computed successes unknown, with room for a separately recorded GM ruling. Persist the outcomes generated for a digital draft once, and reuse them on retry, opening history, or reloading that draft. Revalidate before confirmation when state or rules inputs have changed. A cancelled draft leaves pool counts and history unchanged. |
| Commit result | Inside one write transaction, validate the command receipt and preview again, deduct eligible 1s by pool, apply only explicitly selected resource changes, expire applicable effects, append the journal entry, and advance the domain revision. A fiction-only resolution bypasses dice generation and deductions. One transaction can include several pools or resources when the rules genuinely call for it. Confirming the same command ID with the same digest returns the saved result. A different payload under the same ID is rejected. |
| Quick roll | Use the same prepare and confirm operations with the active scene and an optional encounter. Use a named check or a configured generic check. The draft can be an inline sheet, with roller and pool ownership visible before commit. This keeps count-only, modifiers, journal, and undo behavior consistent with encounter rolls. |
| Manual stat or effect adjustment | Address one allowable owner and an effective resource or effect definition. Preview old and new values and any expiration. Apply it through the same transaction path and journal the reason if supplied. The first slice has a one-owner action. |
| Undo | Preview the latest eligible still-effective committed action in the current run and identify the exact pools, values, effects, and outcome it reverses. Require the same journal ID and preview hash at commit. Reject earlier actions and actions with intervening dependent changes. Apply the verified inverse and append a linked correction in one transaction. Keep the original entry, recorded dice, and intervening read history. A stale undo preview recomputes from current state. Timer recovery checkpoints and navigation-only changes do not masquerade as journal actions. |
| Set optional disposition | Record Defer, Skip, or Restore against the scene in this run while preserving the active scene unless the GM explicitly changes it. A deferred scene remains available later. Template prep remains independent. |
| Move marker and record arrival | Distinguish camera focus, selecting a marker, proposing movement, and confirming movement. Validate the destination map and point before saving. A confirmed group arrival updates its intended actors once, appends a movement entry, evaluates the authored interaction suggestions, and exposes them for GM choice. An individual marker update leaves other actors and groups untouched. |
| Advance world time | Record a GM-specified fictional increment and reason. Evaluate only triggers that depend on fictional time, such as an effect expiring at dawn. Leave real elapsed session and phase timer state independent. |
| Draw a random-table entry | Create a local draft result from the authored table, display the entry, and let the GM apply or discard it. Only applying the draw writes the narrative journal. As with digital dice, a repeated action request returns the same draft. |
| Display Characters and read-aloud cues | Provide campaign and active-scene character queries with role, group, position, asset context, and enabled values. Open the floating Characters panel without changing live state. Project only the configured read-aloud field into the dedicated cue view. Private scene notes remain in the prep and GM context views. |

A run-wide domain revision is the simplest first-slice guard. Exclude read-only queries, previewing a map, toggling a panel, and background timer checkpoints. If a preview becomes stale from a confirmed edit, the GM sees the changed context and can review a fresh preview. Keep IDs generated in the main process for durable rows. Renderer-generated command IDs are correlation keys only.

## Snapshot, assets, and portability

- At session start, validate the prep graph and resolved game-plus-adventure rules. Persist a versioned snapshot with stable references, authored policy and check revisions, current roster assignments, scene order, and relevant asset versions. Create the run and starting pools from that snapshot. Later authored edits apply to future runs unless explicitly carried into the current one as a journaled GM action.
- Keep immutable binaries inside the managed campaign directory with a versioned descriptor. Stage imports and replacements before making database links visible. Verify hashes and media types on import. A recovery job can remove abandoned staging files and resolve missing paths without rewriting scene or character IDs. Preserve historic asset descriptions and revision references in snapshots where they matter for before-and-after review.
- Save SQLite and all referenced historical and active assets together in a versioned backup manifest. Validate it in staging, then publish a restored game as its own folder. Never replace the active game. A rehearsal uses a disposable run and isolated writes, reading immutable assets safely. Exiting rehearsal should leave the source database, asset revisions, timers, roll history, and active scene unchanged.
- On a map, keep normalized finite coordinates from 0 to 1 relative to the source image. Store origin, location ID, and destination kind separately from shape and viewport. Validate polygon size, points, and self-intersection, and require a real destination. The GM camera can animate, zoom, or remember a viewport preference without creating movement history. A structural location ID lets the same place retain its mechanics if the map artwork changes.
- Campaign templates copy editable prep, map references, effective default rules, and resource definitions into a fresh campaign. Reset active clocks, history, rolls, live resource values, temporary effects, and party position. A run sheet is generated from selected prep or the pinned snapshot. It remains a private GM artifact.

## Migration and build order

1. **Packaged storage smoke test.** Establish the driver adapter, managed directory layout, migrations table, foreign keys, transactions, and backup/restore from a real packaged build. Verify independent games before adding authoring features.
2. **Fresh campaign and scene.** Add game, adventure, roster identities, assets and descriptions, scene content, and named check/policy revisions. Open, save, reopen, and describe an attached image.
3. **One playable session.** Snapshot effective rules, persist run/encounter state, initialize individual pools and one shared sample, then implement quick roll, deterministic draft retry, journal, and guarded undo. Demonstrate 10 → 8 for one eligible pool, unowned dice, zero pool, and an optional location durability or character HP track.
4. **Live continuity.** Add per-group state, timers and world time, move and arrival, read-aloud, Characters, optional pacing, and after-action review. Rehearse against an isolated copy.
5. **Broader prep.** Add graph visualization from authored links, random tables, reusable campaign prep, run sheets, and optional controls. Evolve storage with additive migrations and test original backups against the new package.

For an early schema upgrade, default a missing asset description to an empty string, preserve imported art and references, and default new mechanics policy fields according to the saved preset. Keep older snapshots renderable through versioned readers or explicit snapshot migration. Mark backups with schema versions and use staging for forward or unsupported restores.

## Verification matrix

| Invariant | Example acceptance check |
| --- | --- |
| Individual and shared pool math | Wren and Ivo start at 10. Wren selects six dice and enters two 1s. Wren ends at 8 and Ivo at 10. In the shared variant, the same roll changes the common pool to 8 once. An unowned bonus result of 1 leaves its adjacent owning pool unchanged. |
| Counts, retries, and atomicity | Reject seven 1s from six dice and reject oversubscription split across two batches for the same pool. Concurrent confirmations with the same command ID create one receipt and one journal entry. Interrupt before commit and reload a fully unchanged state. Interrupt after commit and reopen the exact persisted outcome. |
| Authored versus historical state | Attach the same asset to two actors, edit one caption, describe the asset, and give one actor or location a buff under the active adventure policy. The other actor’s values and historical snapshots stay intact. Change a character’s controller and verify its pool association and history stay stable under the configured ownership rule. |
| Configuration and scopes | Disable HP for locations in one adventure while leaving HP enabled for characters. Confirm the location editor omits or disables adjustment and the command rejects that owner. Re-enable for a later adventure and verify any previous run’s displayed rules and values remain unchanged. |
| Undo and ordering | Roll, adjust one resource, and inspect both entries. Only the latest eligible adjustment is offered. Undo restores the resource without changing the roll. A stale preview fails after a subsequent valid command. |
| Map versus recorded movement | Zoom into a region and inspect an individual. No movement is saved. Confirm a move and round-trip backup. Only the selected actor moves, arrival records once, and other markers, chosen roller, active timers, and bookmarked scene state remain correct. |
| Rehearsal and independent clocks | Rehearse using a different outcome and an imported image, exit, and verify the original game state is unchanged. Advance fictional time during a session pause and verify elapsed-only session pacing and phase countdown remain governed by their own clocks and pause policy. |
| Copy and focused views | Start from a campaign template and verify no prior history, active effects, or positions appear. Open Characters and read-aloud while a phase timer runs, and confirm that navigation preserves the scene, timer, and prep-only note separation. |

**Assumptions to confirm before implementation.** The checklist treats the first game as separate individual pools with explicit actor-to-pool membership. The default sample is one rostered person and one active actor per pool. The builder should confirm the ownership rule before automatically allocating pools for two characters controlled by one person. One-shot pacing remains elapsed-only, and any per-phase countdown and fictional time have separate data.
