LUDO

# KING'S TERRITORY

Product Requirements Document

A responsive, 3D, character-driven Ludo game for web

| Document field \| Value \|

| --- \| --- \|

| Version \| 1.0 --- Draft for product and engineering alignment \|

| Date \| 05 December 2026 \|

| Product \| Ludo: King's Territory \|

| Target platform \| Modern desktop and mobile web browsers \|

| Primary experience \| 3D Ludo board, animated hero tokens, dice,
  captures and territory victory \|

| Source assets reviewed \| KayKit Mixed Bag 2 FREE; KayKit Adventurers
  2.0 FREE; KayKit Medieval Hexagon Pack 1.0 FREE \|

| Project source code \| Not supplied for this PRD; implementation must
  first inspect the existing project before modifying it \|

Purpose: define the product, gameplay, asset usage, functional
requirements, technical expectations, scope, and acceptance criteria.
This PRD is intended to guide an AI coding agent or product/engineering
team without encouraging a wholesale import of every supplied asset.

## 1. Executive Summary

Ludo: King's Territory is a polished 3D browser game that retains the
recognizable four-colour Ludo rules while presenting the board as a
small medieval fantasy arena. Players roll a 3D die, move
character-based tokens around the track, capture rival tokens, use
carefully balanced character abilities (if the optional ability mode is
enabled), and race their four pieces into the central King's Territory.

The supplied KayKit packs provide a visual foundation: medieval terrain
and colour-coded buildings for the arena, six adventurer character
models for player identity, and a small set of optional props. The packs
do not provide a complete Ludo board, Ludo rules engine, die
interaction, UI, networking, or finished game flow. Those systems must
be implemented in the application.

Product principle: import only assets used by a defined feature. The
game board path, safe spaces, home lanes, dice, token bases, UI and
effects may be built procedurally or with application materials where
the supplied packs do not contain suitable assets.

## 2. Product Vision & Goals

### 2.1 Vision

Make familiar Ludo feel like a lively miniature medieval kingdom:
readable and fair as a board game, expressive as a 3D game, and quick to
play on a phone or laptop.

### 2.2 Product goals

Deliver a complete and rules-correct four-colour Ludo game with an
optional two-player and three-player seat configuration.

Use animated KayKit adventurers as the visual identity for player pieces
without making the board difficult to read.

Make dice rolling, legal moves, token movement, captures and finishing
satisfying through animation and sound.

Offer a distinct King's Territory victory moment when a player gets all
four tokens home.

Support local pass-and-play first; design interfaces so AI and online
multiplayer can be added without rewriting game rules.

Keep initial asset loading lean and ensure the game remains usable on
mobile browsers.

### 2.3 Non-goals for the first release

No real-money betting, wagering, purchases or gambling mechanics.

No open-world movement or free-roaming combat arena.

No large-scale medieval settlement simulation.

No requirement to import all models, weapons, buildings, props, textures
or animation files from the supplied ZIPs.

No online matchmaking or accounts in MVP unless the existing application
already has those capabilities and they are explicitly approved.

## 3. Target Users & Play Modes

| User / mode \| Need \| MVP treatment \|

| --- \| --- \| --- \|

| Casual Ludo players \| Understand the board quickly; play without a
  tutorial \| Traditional Ludo rules, clear turn prompts and move
  highlights \|

| Friends / family \| Play together on one device \| Local pass-and-play
  for 2--4 players \|

| Solo player \| Play when others are unavailable \| Optional basic AI
  opponent after core local game is stable \|

| Mobile player \| Use touch controls on a small screen \| Responsive
  board framing, large controls, no hover-only actions \|

| Desktop player \| Use mouse and keyboard comfortably \| Mouse
  interaction, keyboard accessibility and high-resolution board \|

Recommended MVP: local pass-and-play for 2--4 players. AI is a stretch
goal for the first release. Online multiplayer is a later phase and must
use authoritative server-side validation.

## 4. Core Game Concept & Rules

### 4.1 Board model

Four player colours: Red, Blue, Green and Yellow.

Four tokens per active player; sixteen total in a four-player game.

Each player has a home yard, a shared main track, a colour-specific home
lane and a final home/goal area.

Use a canonical Ludo path coordinate model. Do not derive game logic
from 3D mesh positions or hex-tile adjacency.

Build the visual board path as custom geometry/materials or a board
mesh. The medieval hexagon pack is scenery/terrain, not a ready-made
Ludo board.

### 4.2 Baseline rules

| Rule \| Requirement \|

| --- \| --- \|

| Starting a token \| A token in the yard enters the start square only
  when the agreed start condition is met (default: roll a 6). \|

| Dice \| One fair six-sided die; each face has equal probability. The
  3D die animation must resolve to the authoritative logical result. \|

| Movement \| Move only the number of spaces rolled, along the canonical
  path in the active player's direction. \|

| Legal move \| A token can move only if the resulting move is legal.
  Invalid tokens cannot be selected. \|

| Capture \| Landing on an opponent token on a capturable square sends
  that token back to its yard. \|

| Safe squares \| Marked safe squares cannot be used for ordinary
  captures. Any rule exception must be explicit and tested. \|

| Home lane \| After completing the shared circuit, a token enters its
  own colour's home lane. \|

| Exact finish \| A token enters final home only when the move count
  exactly reaches the final position. \|

| Extra turn \| A roll of 6 grants another roll under the default rules;
  repeated-six limits must be configurable. \|

| Win \| The first player to move all four tokens into final home wins.
  \|

Rule variants must be configurable in one rules configuration object,
not scattered across UI components. Confirm local expectations for
triple-six handling, blockade rules and whether rolling a six grants an
extra turn before final production sign-off.

## 5. Signature Experience: King's Territory

The centre of the board is the King's Territory: a visually prominent
medieval keep or royal courtyard that communicates the finish line. It
is a visual theme around the standard Ludo centre and home lanes, not a
separate free-movement zone.

Each colour's home lane visibly leads toward the central finish
structure.

The central area must not obscure the four final lanes or the exact
finish spaces.

When a player completes all four tokens, show a short victory cinematic:
camera emphasis, character celebration, light/particle accent and a
clear winner banner.

Keep the animation brief and skippable; it must not block rematch or
exit controls.

## 6. Asset Audit & Approved Usage Plan

The following three uploaded archives were inspected by their file
inventories. Asset names below are archive paths, not proof that every
file has been visually inspected or that every animation is compatible
with every character. Validate models in the target renderer before
production use.

### 6.1 KayKit Medieval Hexagon Pack 1.0 FREE

Primary use: medieval environment dressing and colour-coded player
landmarks. The pack contains GLTF buildings, terrain tiles, roads,
nature and props. It is not a traditional Ludo board kit.

| Asset group / verified path pattern \| Recommended use \| Priority /
  rule \|

| --- \| --- \| --- \|

| Assets/gltf/buildings/{red,blue,green,yellow}/building_castle\_{colour}.gltf
  \| One small castle landmark per player territory, if scale and
  framing work \| Optional; choose only four colour-matched castle files
  \|

| Assets/gltf/buildings/{colour}/building_home_A\_{colour}.gltf or
  building_home_B\_{colour}.gltf \| Possible home-yard backdrop or
  territory building \| Optional; choose one variant per colour only if
  it does not clutter \|

| Assets/gltf/tiles/base/hex_grass.gltf \| Ground / island base dressing
  outside the square Ludo board \| Optional; not a Ludo track cell \|

| Assets/gltf/tiles/base/hex_water.gltf \| Water surrounding a floating
  arena, if desired \| Optional; do not place under or between playable
  cells if it harms readability \|

| Assets/gltf/tiles/roads/hex_road_A.gltf through hex_road_M.gltf \|
  Decorative paths around the arena only \| Do not use as the logical
  Ludo path \|

| Assets/gltf/decoration/nature/tree_single_A.gltf, tree_single_B.gltf;
  rock_single_A--E.gltf \| Sparse outer environment dressing \|
  Optional; use instancing / shared materials where possible \|

| Assets/gltf/decoration/props/flag\_{blue,green,red,yellow}.gltf \|
  Colour identification flags near territory corners \| Optional; four
  files only \|

All GLTF assets must retain their referenced .bin and texture files from
the same archive structure. Do not move a .gltf file alone. Confirm
scale, orientation, texture paths and licensing/attribution terms from
the original pack documentation.

### 6.2 KayKit Adventurers 2.0 FREE

| Verified asset path \| Potential game role \| Import decision \|

| --- \| --- \| --- \|

| Characters/gltf/Knight.glb \| Knight hero identity / player token
  model \| Candidate; load only if hero-token mode is selected \|

| Characters/gltf/Barbarian.glb \| Barbarian hero identity / player
  token model \| Candidate; load only if hero-token mode is selected \|

| Characters/gltf/Mage.glb \| Mage hero identity / player token model \|
  Candidate; load only if hero-token mode is selected \|

| Characters/gltf/Ranger.glb \| Ranger hero identity / player token
  model \| Candidate; load only if hero-token mode is selected \|

| Characters/gltf/Rogue.glb \| Rogue hero identity / player token model
  \| Candidate; load only if hero-token mode is selected \|

| Characters/gltf/Rogue_Hooded.glb \| Hooded Rogue hero identity /
  player token model \| Candidate; load only if hero-token mode is
  selected \|

| Animations/gltf/Rig_Medium/Rig_Medium_General.glb \| General animation
  source / rig reference \| Inspect clips and skeleton compatibility
  before use \|

| Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb \| Movement
  animation source / rig reference \| Inspect clips and skeleton
  compatibility before use \|

The character files are GLB models. The animation files are separate GLB
assets. Do not assume the separate animation rigs automatically retarget
to every character. Inspect skeleton names, bone hierarchy, clip names,
root motion and licensing; test one character end-to-end before enabling
all six.

For the board, use one selected hero model per player and render four
miniature instances for that player, each with a coloured base/ring and
clear selection state. If this creates excessive visual repetition or
performance cost, use a simplified pawn mesh for board pieces and keep
the full hero model for player identity / profile presentation.

### 6.3 KayKit Mixed Bag 2 FREE

This archive contains assorted GLTF/FBX/OBJ props, including novelty and
decorative objects. No Mixed Bag asset is required for the Ludo rules or
core board. Exclude it from the initial runtime import. Consider a small
number of props only after the core board is complete and only if they
support a defined visual purpose. Do not import all assets.

| Example files present in archive \| Decision \|

| --- \| --- \|

| Assets/gltf/haunted_manor.gltf; ouija_board.gltf; beartrap_A.gltf;
  beartrap_B.gltf \| Exclude from MVP; not needed for a medieval Ludo
  board \|

| Assets/gltf/cat_headphones_A--D.gltf; gamer_chair_A/B.gltf;
  handheld_console.gltf \| Exclude from MVP; unrelated to the core
  medieval setting \|

| Assets/gltf/book_mimic.gltf; ornate_mirror.gltf; pickle_jar.gltf;
  ghost_tote.gltf \| Exclude from MVP; optional novelty props only if
  later requested \|

### 6.4 Asset loading policy

Create an allow-list manifest; never recursively import every model in
an archive.

Prefer GLB for compact, self-contained browser delivery. For GLTF,
preserve all linked buffers and textures.

Load only assets needed by the selected game mode and selected heroes.

Share geometry/materials where possible; instance repeated environment
objects.

Keep source archives unchanged and place approved runtime assets in a
separate project asset directory.

Provide fallback procedural geometry if an optional asset fails to load.

Record every imported asset, source archive, destination, estimated size
and owning feature in an asset manifest.

## 7. Player & Character System

### 7.1 Player setup

Allow 2--4 active seats; each active seat selects a colour and optional
hero.

Prevent duplicate colours unless a team or custom mode explicitly
permits them.

Provide local player labels and optional avatar/hero selection.

Each active player owns four token IDs; token IDs remain stable for the
whole match.

Hero selection is a presentation and ability identity layer; it must not
change the underlying path, turn order or token count.

### 7.2 Proposed hero identities and optional powers

These powers are proposed original game rules, not built-in KayKit
functionality. They must be implemented in the rules engine, validated
against legal moves and exposed as an optional 'Hero Powers' game mode.
Default/classic mode should disable them.

| Hero / model \| Proposed ability \| Suggested guardrails \|

| --- \| --- \| --- \|

| Knight / Knight.glb \| Royal Shield: protect one of the player's
  tokens from one otherwise-valid capture attempt \| One charge;
  consumed only when a capture would occur; no protection in final home
  \|

| Mage / Mage.glb \| Arcane Step: move a selected token forward three
  additional spaces \| Only if resulting destination is legal; does not
  skip home-lane or exact-finish rules \|

| Ranger / Ranger.glb \| Marked Target: mark an opponent token; gain one
  charge if that token is later captured by a normal legal move \| Mark
  expires after a defined duration/turn count; no remote capture \|

| Barbarian / Barbarian.glb \| Ground Smash: apply a one-turn movement
  restriction to an eligible adjacent rival token \| No automatic
  capture; cannot target safe squares or tokens in home lanes/final home
  \|

| Rogue / Rogue.glb \| Shadow Escape: consume a charge to evade one
  upcoming legal capture \| Must resolve before capture state commits;
  cannot move the token illegally \|

| Hooded Rogue / Rogue_Hooded.glb \| Dice Trick: reroll own die once per
  charge before selecting a token; second result is final \| No reroll
  after token selection; server-authoritative if online \|

Balance baseline for testing: two ability charges per player per match,
maximum stored charges two. Abilities are optional and should be
play-tested before being enabled by default. Do not assume this balance
is final.

### 7.3 Animation behaviour

Idle: subtle breathing/stance only where a compatible idle clip exists.

Move: use short hop, step or glide motion between path cells; preserve
exact logical cell position.

Capture: play a brief hit/knockback/return-to-yard presentation; do not
create real-time free combat.

Ability: a short, recognizable effect tied to the ability, with a
readable icon and text cue.

Victory: celebration pose or short emote; do not block the winner
result.

Animation clips must be inspected and mapped to a semantic animation
registry. If a suitable clip is missing or incompatible, use procedural
transforms or simple tweening rather than importing unrelated animation
sets.

## 8. Core Gameplay User Flows

Launch → main menu → choose Play.

Choose local game → select 2--4 players → assign player names/colours →
optionally choose heroes and Classic or Hero Powers rules.

Load board → show player order and first active player.

Active player presses/taps Roll → die animation plays → logical die
result is revealed.

Game engine computes legal token moves → legal tokens highlight; if
none, show no-move feedback and advance turn according to configured
rules.

Player selects a highlighted token → token animates along the exact
number of path steps.

Resolve landing: safe-square logic, capture, shield/escape/mark effects
if enabled, home-lane entry and exact finish.

Update turn status, scores/progress and ability charges; continue until
one player wins.

Show King's Territory victory presentation → rematch, return to menu or
exit.

## 9. Functional Requirements

| ID \| Requirement \| Priority \| Acceptance criteria \|

| --- \| --- \| --- \| --- \|

| FR-01 \| Create and configure a 2--4 player local match \| P0 \|
  Players, colours, turn order and four tokens per player are
  initialized correctly. \|

| FR-02 \| Implement canonical Ludo rules engine \| P0 \| All movement
  and captures are computed by deterministic rule functions, not visual
  coordinates. \|

| FR-03 \| Implement fair six-sided dice result \| P0 \| Each face is
  equally likely in production; test mode can inject a known result. \|

| FR-04 \| Render animated 3D die \| P0 \| Animation ends on the exact
  logical face returned by the game engine. \|

| FR-05 \| Show legal token choices \| P0 \| Only legal tokens are
  selectable; selection feedback is clear on touch and mouse. \|

| FR-06 \| Animate token movement \| P0 \| Token visits each path cell
  in order and ends on the authoritative destination. \|

| FR-07 \| Resolve captures and safe squares \| P0 \| Opponent token
  returns to yard only when capture rules permit. \|

| FR-08 \| Support home lane and exact finish \| P0 \| Tokens cannot
  enter final home with an overshoot. \|

| FR-09 \| Track player progress and winner \| P0 \| UI shows each
  player's finished tokens and declares winner when all four are home.
  \|

| FR-10 \| Responsive camera and board \| P0 \| Board remains readable
  and controls usable at supported mobile and desktop breakpoints. \|

| FR-11 \| Hero selection and model presentation \| P1 \| Selected hero
  is shown consistently; missing model uses fallback pawn. \|

| FR-12 \| Optional character abilities \| P1 \| Each ability is
  validated by rules engine and can be disabled in Classic mode. \|

| FR-13 \| AI opponent \| P2 \| AI selects only legal moves and does not
  access hidden random state. \|

| FR-14 \| Online multiplayer \| P2 \| Server validates turns, dice
  results, moves, captures and ability actions. \|

| FR-15 \| Sound and accessibility controls \| P1 \| Users can mute
  sound, adjust volume and access essential controls without relying on
  colour alone. \|

## 10. User Interface Requirements

| Screen / component \| Requirements \|

| --- \| --- \|

| Main menu \| Play, settings, how to play, credits/asset notices where
  required \|

| Match setup \| Player count, names, colours, hero selection,
  Classic/Hero Powers toggle \|

| Game HUD \| Current player, dice action, turn status, token progress,
  ability status when enabled \|

| Board \| Four clear territories, track, safe cells, home lanes, start
  cells, central finish \|

| Move feedback \| Highlight legal tokens and destination; provide
  concise text/audio cue \|

| Settings \| Sound on/off, volume, camera reset, graphics quality,
  reduced motion \|

| Pause \| Resume, restart with confirmation, exit match \|

| Victory \| Winner name/colour/hero, four-token completion state,
  rematch and menu actions \|

Never communicate player identity by colour alone: pair colour with
player name, icon, position or shape treatment. Use large touch targets
and avoid controls that only appear on hover.

## 11. 3D Art Direction & Board Layout

Art direction: playful, bright, toy-like medieval kingdom; clear
board-game readability takes priority over environmental detail.

Board geometry: square Ludo board with a canonical 15×15-style logical
grid or equivalent path-coordinate model; exact cell count/path mapping
must be documented in code and validated against chosen Ludo rules.

Territories: red, blue, green and yellow; use matching castle or
home-building landmarks sparingly.

Track: distinct raised or inset cells with consistent spacing and
visible safe/start markers.

Tokens: miniature adventurer or pawn model on a coloured base; maintain
readable separation when multiple tokens share a cell.

Camera: default elevated three-quarter view; fit entire board;
controlled zoom; avoid clipping; provide reset view.

Lighting: soft shadows and restrained highlights; preserve contrast
between token bases and cells.

Effects: brief dice bounce, token hop, capture impact and victory
accent; avoid persistent particle clutter.

## 12. Technical & Architecture Requirements

The actual project source code has not been supplied with the asset
archives. Therefore, this PRD does not prescribe replacing the current
framework or folder structure. The implementation agent must first
inspect the existing repository, identify the framework, routing, state
management, rendering engine, tests and build process, then adapt these
requirements to the existing architecture.

| Concern \| Requirement \|

| --- \| --- \|

| Game rules \| Pure deterministic domain module; independent of
  rendering and UI \|

| Game state \| Explicit state machine: setup, waiting-for-roll,
  rolling, choosing-token, moving, resolving, next-turn, game-over \|

| Rendering \| Reuse the current 3D renderer if present; if absent,
  select a browser-friendly renderer after repository review \|

| Asset management \| Allow-listed manifest, lazy loading, shared
  resources, loading/error fallback \|

| Animation \| Animation registry and cancellation-safe sequence
  controller; gameplay state remains authoritative \|

| Input \| Pointer/touch and keyboard support; selection must not depend
  on raycast alone if an accessible control is available \|

| Persistence \| Optional local settings and match resume only after
  privacy and lifecycle decisions are defined \|

| Networking \| Not required for MVP; keep command/state boundaries
  suitable for later server authority \|

| Testing \| Unit tests for rules; integration tests for turns; visual
  smoke tests for model loading and responsive layout \|

### 12.1 Suggested logical modules (adapt to existing code)

game/rules --- board map, legal move generation, dice/turn rules,
captures, home-lane and win conditions.

game/state --- match state, player state, token state and transition
reducer/state machine.

game/abilities --- optional ability definitions, charge tracking and
validation.

scene/board --- board, territories, path cells, home lanes and central
finish.

scene/tokens --- token instances, selection feedback and movement
animation.

scene/dice --- die model/procedural die, roll animation and result
presentation.

scene/characters --- hero loader, animation compatibility map and
fallback model.

assets --- allow-list manifest, loaders and error fallbacks.

ui --- menu, setup, HUD, settings, pause and victory screens.

## 13. Non-functional Requirements

| Area \| Requirement / target \|

| --- \| --- \|

| Performance \| Target smooth interaction on mid-range mobile devices;
  use adaptive quality and avoid unnecessary draw calls. \|

| Loading \| Load essential board and selected hero assets first; defer
  optional decorations and unused heroes. \|

| Memory \| Dispose unused geometries, materials, textures and animation
  mixers when leaving a match. \|

| Reliability \| No invalid move, duplicate turn, double capture or
  desynchronization from animation timing. \|

| Responsive \| Support current evergreen Chrome, Safari, Edge and
  Firefox; test iOS Safari and Android Chrome. \|

| Accessibility \| Keyboard-operable actions, visible focus, text
  labels, colour-independent indicators and reduced-motion option. \|

| Security \| Do not trust client-provided moves or dice results in any
  future online mode. \|

| Maintainability \| Rules are testable without rendering; asset paths
  are centralized; no hardcoded scattered model URLs. \|

| Graceful degradation \| If a hero GLB fails, show a simple coloured
  pawn; game remains playable. \|

## 14. Acceptance Criteria & Definition of Done

A complete local 2--4 player match can be started, played and finished.

All players receive four tokens and correct colour identity.

Dice results, legal moves, token movement, capture, safe squares, home
lanes and exact finishing behave according to the selected rule
configuration.

A player wins only after all four tokens reach final home.

No 3D animation can change or override the game rules state.

The board and controls remain usable on phone, tablet and desktop.

Only approved assets are imported; unused ZIP contents are not copied
into the runtime bundle.

Every imported GLTF retains all required buffers and textures; no
missing model/texture console errors.

At least one hero model and one animation flow are tested before
enabling the remaining hero models.

Fallback pawn renders if a character model or animation cannot load.

Unit tests cover all critical rule branches and edge cases.

The existing project build, routes and unrelated features remain intact.

## 15. Test Plan

| Test area \| Cases \|

| --- \| --- \|

| Dice \| All six injected results; fair random distribution test;
  animation face equals logical result \|

| Token entry \| Start condition met/not met; no token eligible;
  multiple eligible tokens \|

| Movement \| Normal move; path wrap; move to safe square; overshoot
  final home; exact finish \|

| Capture \| Opponent on capturable square; opponent on safe square; own
  token stacking/blockade according to selected rules \|

| Turn flow \| Extra turn; no legal moves; repeated six limit; player
  elimination/disconnection if applicable \|

| Hero abilities \| Ability unavailable; valid target; invalid target;
  charge consumption; expiry; interaction with safe/home squares \|

| Rendering \| All four territories; token overlap; model load failure;
  camera fit; low graphics mode \|

| Responsive \| Small phone portrait, phone landscape, tablet and
  desktop \|

| Accessibility \| Keyboard navigation, focus visibility, screen reader
  labels for controls, reduced motion, mute \|

| Regression \| Existing routes and app features still work; no
  unexpected dependency or asset bloat \|

## 16. Delivery Phases & Dependencies

| Phase \| Deliverable \| Exit condition \|

| --- \| --- \| --- \|

| 0 --- Repository discovery \| Inspect existing app, framework, current
  Ludo logic and build/test commands \| Architecture report and safe
  implementation plan approved \|

| 1 --- Asset audit & allow-list \| Approved asset manifest, file
  dependency map, one test model load \| No bulk import; model and
  textures resolve \|

| 2 --- Board foundation \| Board geometry, four territories, path, home
  lanes and camera \| Board is readable and responsive \|

| 3 --- Rules & dice \| Deterministic Ludo engine, dice state and turn
  flow \| Rules unit tests pass \|

| 4 --- Tokens & animation \| Token selection, movement, capture and
  finish visuals \| Full local match can be played \|

| 5 --- Hero presentation \| Hero selection, compatible animations and
  fallback pawn \| Selected hero renders and animates safely \|

| 6 --- Optional powers \| Ability mode and balance tests \| All powers
  validate legal state transitions \|

| 7 --- Polish & release \| Sound, settings, accessibility, performance
  and regression \| Definition of Done satisfied \|

| Later --- AI / Online \| AI and server-authoritative multiplayer \|
  Separate product approval and security review \|

Dependency note: do not start Phase 2 by assuming the existing
repository is empty or by scaffolding a new app. Inspect and preserve
the current project first. If the source repository is not available,
asset and design work can be specified, but code integration cannot be
verified.

## 17. Risks, Assumptions & Open Decisions

| Item \| Current assumption / risk \| Decision needed \|

| --- \| --- \| --- \|

| Existing project \| Source code is not included with the three asset
  archives \| Provide repository or project ZIP before implementation \|

| Ludo rule variant \| Some regional variants differ \| Approve
  triple-six, blockade, safe-square and extra-turn rules \|

| Hero token readability \| Full character miniatures may clutter small
  cells \| Prototype one hero and compare against simplified pawn \|

| Animation compatibility \| Separate rig GLBs may not match each
  character skeleton \| Inspect and test skeleton/clip compatibility \|

| Asset path integrity \| GLTF files may reference external
  .bin/textures \| Preserve folder structure and verify all references
  \|

| Mixed Bag relevance \| Most props are thematically unrelated \| Keep
  excluded unless a later art direction specifically needs one \|

| Online play \| Requires authoritative state and networking \| Defer to
  a later phase \|

| Ability balance \| Proposed abilities are untested custom rules \|
  Ship disabled by default until play-tested \|

## 18. Analytics (Optional)

If product analytics are added, collect only gameplay events needed to
improve the game: match started/completed, player count, game duration,
mode selected, hero selection frequency, and ability usage. Do not
collect personal information unless explicitly required, disclosed and
approved. Provide an analytics-off or consent approach appropriate to
the product's deployment.

## 19. Asset Import Checklist

Create a manifest of only the selected castle/flag/terrain assets and
selected hero models.

Keep each GLTF file with its matching .bin and textures.

Do not import OBJ and FBX duplicates when a suitable GLTF/GLB is
available.

Do not import the full Mixed Bag archive into the runtime.

Do not import every character or weapon just because it exists.

Inspect the two Rig_Medium animation GLBs and verify compatibility
before assigning clips.

Create a simple fallback pawn and procedural board/die geometry for
missing assets.

Measure asset size and loading time after the allow-list is applied.

## 20. Final Product Statement

Ludo: King's Territory must remain a recognizable, fair and immediately
understandable Ludo game. The KayKit packs are a selective visual
resource---not a requirement to turn the board into a hex strategy map
or import every asset. Use medieval castles, flags and a restrained
environment to frame the board; use the adventurer models only where
they improve player identity and token animation. Build the missing
Ludo-specific board, dice, logic, UI and effects as purpose-built
systems. Preserve the existing project architecture once it is provided.

End of PRD.
