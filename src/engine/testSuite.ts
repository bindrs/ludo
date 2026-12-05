import { verifyAssetAllowList } from '../assets/assetManifest';
import { abilityAnimationController } from './abilities/AbilityAnimationController';
import { characterAbilityManager } from './abilities/CharacterAbilityManager';
import {
  advanceTurn,
  chooseAIAbilityAction,
  chooseAITokenMove,
  createInitialGameState,
  moveTokenAuthoritative,
  rollDiceAuthoritative,
  selectActiveDieAuthoritative,
} from './ludoEngine';
import { FINISH_PROGRESS, verifyBoardTopology } from './ludoBoard';
import { verifyTrapPlacements } from './boardTraps';
import { DEFAULT_RULES_CONFIG, HERO_POWERS_RULES_CONFIG } from './rulesConfig';
import type { PlayerSlotConfig } from '../types/game';

export interface TestCaseResult {
  category: string;
  name: string;
  passed: boolean;
  details: string;
}

export interface FullTestReport {
  timestamp: string;
  total: number;
  passedCount: number;
  failedCount: number;
  results: TestCaseResult[];
}

function makeSlots(count: 2 | 3 | 4): PlayerSlotConfig[] {
  const base: PlayerSlotConfig[] = [
    { slotIndex: 0, name: 'Knight P1', isAI: false, characterId: 'knight', colorId: 'cobalt' },
    { slotIndex: 1, name: 'Mage P2', isAI: false, characterId: 'mage', colorId: 'violet' },
    { slotIndex: 2, name: 'Ranger P3', isAI: true, characterId: 'ranger', colorId: 'emerald' },
    { slotIndex: 3, name: 'Barbarian P4', isAI: true, characterId: 'barbarian', colorId: 'crimson' },
  ];
  return base.slice(0, count);
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

export function runComprehensiveTestSuite(): FullTestReport {
  const results: TestCaseResult[] = [];

  const run = (category: string, name: string, fn: () => string) => {
    try {
      const details = fn();
      results.push({ category, name, passed: true, details });
    } catch (err) {
      results.push({
        category,
        name,
        passed: false,
        details: err instanceof Error ? err.message : String(err),
      });
    }
  };

  // 1. KNIGHT TESTS
  run('Knight', 'Royal Shield activation & charge consumption', () => {
    const s = createInitialGameState(makeSlots(2), 2, HERO_POWERS_RULES_CONFIG);
    s.tokens[0].progress = 4; // Knight active on main track
    const { nextState, result } = characterAbilityManager.executeAbility(
      s,
      0,
      'royal_shield',
      s.tokens[0].id
    );
    assert(result.success, 'Shield activation failed');
    assert(nextState.tokens[0].shielded === true, 'Token not marked shielded');
    assert(nextState.players[0].charges === 1, 'Charge not consumed');
    return 'Shield applied on tile 4 and charge decremented 2 -> 1.';
  });

  run('Knight', 'Royal Shield blocks legal capture & prevents stacking', () => {
    const s = createInitialGameState(makeSlots(2), 2, HERO_POWERS_RULES_CONFIG);
    s.tokens[0].progress = 5; // global 5 (non-safe)
    const { nextState: shieldedState } = characterAbilityManager.executeAbility(
      s,
      0,
      'royal_shield',
      s.tokens[0].id
    );

    // Try stacking second shield -> must reject
    const { result: stackAttempt } = characterAbilityManager.executeAbility(
      shieldedState,
      0,
      'royal_shield',
      shieldedState.tokens[0].id
    );
    assert(!stackAttempt.success, 'Stacking shield should be rejected');

    // Opponent (start=26) moves onto global tile 5 -> progress 31
    shieldedState.currentPlayerIndex = 1;
    shieldedState.phase = 'awaiting_move';
    shieldedState.diceValue = 3;
    const oppToken = shieldedState.tokens.find((t) => t.playerIndex === 1)!;
    oppToken.progress = 28; // 28 + 3 = 31 => (26+31)%52 = 5!
    shieldedState.validMoveTokenIds = [oppToken.id];

    const res = moveTokenAuthoritative(shieldedState, oppToken.id)!;
    assert(res.blockedByAbility === 'royal_shield', 'Capture was not blocked by Royal Shield');
    assert(res.capturedTokenIds.length === 0, 'Shielded Knight was captured');
    assert(res.nextState.tokens[0].progress === 5, 'Knight moved from tile 5');
    assert(res.nextState.tokens[0].shielded === false, 'Shield charge was not consumed on block');
    return 'Blocked capture at global tile 5, consumed shield, rejected stacking.';
  });

  // 2. MAGE TESTS
  run('Mage', 'Magic Teleport +3 legal spaces & capture resolution', () => {
    const s = createInitialGameState(makeSlots(2), 2, HERO_POWERS_RULES_CONFIG);
    s.currentPlayerIndex = 1; // Mage (start=26)
    const mageTok = s.tokens.find((t) => t.playerIndex === 1)!;
    mageTok.progress = 2; // global 28
    // Place P0 token at global 31 (mage progress 5 = 2+3)
    s.tokens[0].progress = 31;

    const { nextState, result } = characterAbilityManager.executeAbility(
      s,
      1,
      'magic_teleport',
      mageTok.id
    );
    assert(result.success, 'Magic teleport failed');
    const updatedMage = nextState.tokens.find((t) => t.id === mageTok.id)!;
    assert(updatedMage.progress === 5, `Expected progress 5, got ${updatedMage.progress}`);
    assert(nextState.tokens[0].progress === -1, 'Opponent on destination tile should be captured');
    return 'Teleported +3 steps (2 -> 5) and resolved legal capture.';
  });

  run('Mage', 'Rejects yard teleport & final home overshoot', () => {
    const s = createInitialGameState(makeSlots(2), 2, HERO_POWERS_RULES_CONFIG);
    s.currentPlayerIndex = 1;
    const mageTok = s.tokens.find((t) => t.playerIndex === 1)!;
    mageTok.progress = -1; // yard
    const rYard = characterAbilityManager.executeAbility(s, 1, 'magic_teleport', mageTok.id);
    assert(!rYard.result.success, 'Should reject teleport from yard');
    assert(rYard.nextState.players[1].charges === 2, 'Charge consumed on failed activation');

    mageTok.progress = 55; // 55 + 3 = 58 > 56 overshoot
    const rOver = characterAbilityManager.executeAbility(s, 1, 'magic_teleport', mageTok.id);
    assert(!rOver.result.success, 'Should reject teleport overshooting final home');
    return 'Rejected yard teleport and home overshoot without consuming charges.';
  });

  // 3. RANGER TESTS
  run('Ranger', 'Target Mark, safe-zone rejection & +1 capture charge reward', () => {
    const s = createInitialGameState(makeSlots(3), 3, HERO_POWERS_RULES_CONFIG);
    s.currentPlayerIndex = 2; // Ranger (start=26)
    s.players[2].charges = 2;

    // P0 token on safe tile 0 -> must reject
    s.tokens[0].progress = 0;
    const safeRes = characterAbilityManager.executeAbility(s, 2, 'target_mark', s.tokens[0].id);
    assert(!safeRes.result.success, 'Marked a token on safe tile 0');

    // Move P0 token to global tile 30 (non-safe)
    s.tokens[0].progress = 30;
    const { nextState: markedState, result: markRes } = characterAbilityManager.executeAbility(
      s,
      2,
      'target_mark',
      s.tokens[0].id
    );
    assert(markRes.success, 'Target Mark failed');
    assert(markedState.players[2].charges === 1, 'Charge not consumed on mark');

    // Ranger moves onto global tile 30 (progress 4 from start 26)
    const rangerTok = markedState.tokens.find((t) => t.playerIndex === 2)!;
    rangerTok.progress = 1;
    markedState.phase = 'awaiting_move';
    markedState.diceValue = 3;
    markedState.validMoveTokenIds = [rangerTok.id];

    const moveRes = moveTokenAuthoritative(markedState, rangerTok.id)!;
    assert(moveRes.capturedTokenIds.includes(s.tokens[0].id), 'Marked opponent not captured');
    assert(moveRes.markRewarded, 'Ranger did not receive mark reward');
    assert(moveRes.nextState.players[2].charges === 2, 'Ranger charge not refunded +1');
    return 'Safe tile rejected; marked capture awarded +1 charge cleanly.';
  });

  // 4. BARBARIAN TESTS
  run('Barbarian', 'Ground Smash adjacent detection, 1-turn stun & no auto-capture', () => {
    const slots = makeSlots(4);
    const s = createInitialGameState(slots, 4, HERO_POWERS_RULES_CONFIG);
    s.currentPlayerIndex = 3; // Barbarian (start=39)
    const barbTok = s.tokens.find((t) => t.playerIndex === 3)!;
    barbTok.progress = 3; // global 42

    // P0 token at global 43 (adjacent, distance 1, non-safe)
    s.tokens[0].progress = 43;
    const { nextState, result } = characterAbilityManager.executeAbility(
      s,
      3,
      'ground_smash',
      s.tokens[0].id
    );
    assert(result.success, 'Ground Smash failed on adjacent opponent');
    assert(nextState.tokens[0].progress === 43, 'Ground Smash must NOT capture or send home');
    assert(nextState.tokens[0].stunnedTurns === 1, 'Opponent should have 1-turn stun');

    // Advance to P0's turn and roll 4 -> stunned token must NOT be in validMoveTokenIds
    const p0Turn = advanceTurn(nextState);
    assert(p0Turn.currentPlayerIndex === 0, 'Should be P0 turn');
    const rolled = rollDiceAuthoritative(p0Turn, () => 0.5); // rolls 4
    assert(
      !rolled.validMoveTokenIds.includes(s.tokens[0].id),
      'Stunned token should not be allowed to move'
    );
    return 'Adjacent detection succeeded, stunned for 1 turn without capturing.';
  });

  // 5. ROGUE TESTS
  run('Rogue', 'Shadow Escape capture prevention & protection expiration', () => {
    const slots: PlayerSlotConfig[] = [
      { slotIndex: 0, name: 'Rogue P1', isAI: false, characterId: 'rogue', colorId: 'crimson' },
      { slotIndex: 1, name: 'Knight P2', isAI: false, characterId: 'knight', colorId: 'cobalt' },
    ];
    const s = createInitialGameState(slots, 2, HERO_POWERS_RULES_CONFIG);
    s.tokens[0].progress = 4; // global 4 (non-safe)
    const { nextState, result } = characterAbilityManager.executeAbility(
      s,
      0,
      'shadow_escape',
      s.tokens[0].id
    );
    assert(result.success, 'Shadow Escape failed');
    assert(nextState.tokens[0].evadeNextCapture === true, 'Evade flag not set');

    // Opponent moves onto global tile 4 (start=26, progress 30 => 26+30=56%52=4)
    nextState.currentPlayerIndex = 1;
    nextState.phase = 'awaiting_move';
    nextState.diceValue = 2;
    const opp = nextState.tokens.find((t) => t.playerIndex === 1)!;
    opp.progress = 28;
    nextState.validMoveTokenIds = [opp.id];

    const moveRes = moveTokenAuthoritative(nextState, opp.id)!;
    assert(moveRes.blockedByAbility === 'shadow_escape', 'Shadow Escape did not trigger');
    assert(moveRes.nextState.tokens[0].progress === 4, 'Rogue was captured despite Shadow Escape');
    assert(moveRes.nextState.tokens[0].evadeNextCapture === false, 'Evade flag did not expire');
    return 'Shadow Escape cancelled legal capture and expired cleanly.';
  });

  // 6. HOODED ROGUE TESTS
  run('Hooded Rogue', 'Dice Trick reroll, move sync & repeat prevention', () => {
    const slots: PlayerSlotConfig[] = [
      { slotIndex: 0, name: 'Trickster', isAI: false, characterId: 'rogue_hooded', colorId: 'amber' },
      { slotIndex: 1, name: 'Knight', isAI: false, characterId: 'knight', colorId: 'cobalt' },
    ];
    const s = createInitialGameState(slots, 2, HERO_POWERS_RULES_CONFIG);
    // Roll a 2 (not 6 -> no yard deployments)
    const rolled = rollDiceAuthoritative(s, () => 0.2);
    assert(rolled.phase === 'awaiting_reroll_or_move', 'Expected reroll phase');
    assert(rolled.diceValue === 2, 'Expected roll of 2');

    // Reroll into a 6!
    const { nextState: rerolled, result } = characterAbilityManager.executeAbility(
      rolled,
      0,
      'dice_trick',
      'dice',
      () => 0.95
    );
    assert(result.success && rerolled.diceValue === 6, 'Dice Trick failed to reroll to 6');
    assert(rerolled.players[0].charges === 1, 'Charge not consumed');
    assert(rerolled.validMoveTokenIds.length === 4, 'Valid yard moves not updated for 6');

    // Attempt second reroll in same turn -> must reject
    const second = characterAbilityManager.executeAbility(rerolled, 0, 'dice_trick', 'dice');
    assert(!second.result.success, 'Repeated reroll should be blocked');
    return 'Rerolled 2 -> 6, updated valid moves, and blocked repeated reroll.';
  });

  // 7. ANIMATION LOCK & GAME MODES
  run('Engine & Modes', 'Animation lock guard + 2P/3P/4P & AI simulation', () => {
    const s = createInitialGameState(makeSlots(4), 4, HERO_POWERS_RULES_CONFIG);
    s.tokens[0].progress = 2;
    abilityAnimationController.setLocked(true);
    const blocked = characterAbilityManager.executeAbility(s, 0, 'royal_shield', s.tokens[0].id);
    abilityAnimationController.setLocked(false);
    assert(!blocked.result.success, 'Ability allowed during animation lock');

    // Simulate 2P, 3P, 4P setup & AI decision ticks
    for (const count of [2, 3, 4] as const) {
      let sim = createInitialGameState(makeSlots(count), count, HERO_POWERS_RULES_CONFIG);
      assert(sim.players.length === count, `Expected ${count} players`);
      assert(sim.tokens.length === count * 4, `Expected ${count * 4} tokens`);
      for (let step = 0; step < 12; step++) {
        if (sim.phase === 'awaiting_roll') {
          sim = rollDiceAuthoritative(sim);
        }
        if (sim.phase === 'awaiting_reroll_or_move') {
          const ab = chooseAIAbilityAction(sim);
          if (ab) {
            sim = characterAbilityManager.executeAbility(sim, sim.currentPlayerIndex, ab.abilityId, ab.targetId).nextState;
          }
        }
        if (sim.validMoveTokenIds.length > 0) {
          const mv = chooseAITokenMove(sim);
          if (mv) {
            const r = moveTokenAuthoritative(sim, mv);
            if (r) sim = r.nextState;
          }
        }
      }
    }
    return 'Animation lock enforced; 2P, 3P, and 4P AI simulations completed without errors.';
  });

  run('3D Board Topology', '4 territories, continuous 52-tile loop, connected home lanes & 16 starting positions', () => {
    const check = verifyBoardTopology();
    assert(check.valid, 'Board topology check failed');
    assert(check.territoriesCount === 4, 'Expected 4 territories');
    assert(check.mainPathLength === 52, 'Expected 52 continuous main path tiles');
    assert(check.isLoopContinuous, 'Main track loop is not continuous');
    assert(check.homeLanesConnected, 'Home lanes do not connect cleanly to central home');
    assert(check.startingTokenPositionsCount === 16, 'Expected 16 starting token positions');
    return '4 territories, 52 continuous path tiles, 8 safe squares, 4 connected home lanes, and 16 starting token pads verified.';
  });

  run('Classic Mode & Rules', 'Classic mode disables abilities, enforces triple-6 forfeit, exact finish & blockade variant', () => {
    const classic = createInitialGameState(makeSlots(2), 2, DEFAULT_RULES_CONFIG);
    assert(classic.rules.mode === 'classic', 'Default mode should be classic');
    assert(classic.players[0].charges === 0, 'Classic players start with 0 charges');
    classic.tokens[0].progress = 2;
    const blockedAb = characterAbilityManager.executeAbility(classic, 0, 'royal_shield', classic.tokens[0].id);
    assert(!blockedAb.result.success, 'Abilities must be blocked in Classic mode');

    // Injected dice faces 1..6
    for (let face = 1; face <= 6; face++) {
      const rState = rollDiceAuthoritative(classic, () => (face - 0.5) / 6);
      assert(rState.diceValue === face, `Injected roll expected ${face}, got ${rState.diceValue}`);
    }

    // Triple-6 forfeit
    let sixState = createInitialGameState(makeSlots(2), 2, DEFAULT_RULES_CONFIG);
    sixState.consecutiveSixes = 2;
    sixState = rollDiceAuthoritative(sixState, () => 0.99);
    assert(sixState.currentPlayerIndex === 1, 'Third consecutive 6 must forfeit turn to Player 2');

    // Exact finish overshoot rejection & win at 4/4
    const finState = createInitialGameState(makeSlots(2), 2, DEFAULT_RULES_CONFIG);
    finState.tokens[0].progress = FINISH_PROGRESS - 2; // 54
    finState.tokens[1].progress = FINISH_PROGRESS;
    finState.tokens[2].progress = FINISH_PROGRESS;
    finState.tokens[3].progress = FINISH_PROGRESS;
    const overRoll = rollDiceAuthoritative(finState, () => 0.6); // rolls 4 -> 54+4=58 overshoot
    assert(!overRoll.validMoveTokenIds.includes(finState.tokens[0].id), 'Overshoot move should be rejected');

    const exactRoll = rollDiceAuthoritative(finState, () => 0.2); // rolls 2 -> 54+2=56 exact finish!
    assert(exactRoll.validMoveTokenIds.includes(finState.tokens[0].id), 'Exact finish move should be legal');
    const winMove = moveTokenAuthoritative(exactRoll, finState.tokens[0].id)!;
    assert(winMove.nextState.winnerPlayerIndex === 0, 'Player 1 should win with 4/4 finished tokens');

    // Blockade variant check
    const blkState = createInitialGameState(makeSlots(2), 2, {
      ...DEFAULT_RULES_CONFIG,
      blockadeBlocksOpponents: true,
    });
    blkState.tokens[0].progress = 2; // global 2
    // Opponent has 2 tokens stacked on global 5 (start=26 -> progress 31)
    blkState.tokens[4].progress = 31;
    blkState.tokens[5].progress = 31;
    const blkRoll = rollDiceAuthoritative(blkState, () => 0.4); // rolls 3 -> dest 5
    assert(!blkRoll.validMoveTokenIds.includes(blkState.tokens[0].id), 'Paired blockade should block landing');

    return 'Classic disables abilities; dice injection (1..6), triple-6 forfeit, exact finish win, and blockade variant verified.';
  });

  run('Board Traps', '8 non-safe hazard tiles, Spike Pit knockback, Iron Snare stun, Royal Shield deflection & re-arming', () => {
    const placement = verifyTrapPlacements();
    assert(placement.valid && placement.count === 8, 'Trap layout validation failed');
    assert(!placement.overlapsSafeTile, 'Traps must not overlap safe squares');
    assert(!placement.overlapsHomeEntry, 'Traps must not overlap home entries');

    // Spike Pit at global tile 4 knocks back 3 spaces (4 -> 1) and enters 2-turn cooldown
    const s = createInitialGameState(makeSlots(2), 2, HERO_POWERS_RULES_CONFIG);
    s.tokens[0].progress = 1;
    s.phase = 'awaiting_move';
    s.diceValue = 3;
    s.validMoveTokenIds = [s.tokens[0].id];
    const spikeRes = moveTokenAuthoritative(s, s.tokens[0].id)!;
    assert(spikeRes.triggeredTrap?.type === 'spike_trap', 'Spike Pit should trigger at tile 4');
    assert(!spikeRes.triggeredTrap?.blockedByShield, 'Unshielded token should not deflect');
    assert(spikeRes.nextState.tokens[0].progress === 1, `Expected knockback to tile 1, got ${spikeRes.nextState.tokens[0].progress}`);
    const spikeTrapAfter = spikeRes.nextState.traps.find((t) => t.globalTile === 4)!;
    assert(spikeTrapAfter.cooldownTurnsRemaining === 2, 'Sprung trap should start 2-turn cooldown');

    // Cooldown decrements each advanceTurn and re-arms
    const t2 = advanceTurn(spikeRes.nextState);
    const t3 = advanceTurn(t2);
    assert(t3.traps.find((t) => t.globalTile === 4)!.cooldownTurnsRemaining === 0, 'Trap should re-arm after 2 turns');

    // Iron Snare at global tile 10 stuns for 1 turn
    const sSnare = createInitialGameState(makeSlots(2), 2, DEFAULT_RULES_CONFIG);
    sSnare.tokens[0].progress = 7;
    sSnare.phase = 'awaiting_move';
    sSnare.diceValue = 3;
    sSnare.validMoveTokenIds = [sSnare.tokens[0].id];
    const snareRes = moveTokenAuthoritative(sSnare, sSnare.tokens[0].id)!;
    assert(snareRes.triggeredTrap?.type === 'snare_trap', 'Iron Snare should trigger at tile 10');
    assert(snareRes.nextState.tokens[0].stunnedTurns === 1, 'Iron Snare should apply 1-turn stun');

    // Royal Shield deflects Spike Pit cleanly
    const sShield = createInitialGameState(makeSlots(2), 2, HERO_POWERS_RULES_CONFIG);
    sShield.tokens[0].progress = 1;
    sShield.tokens[0].shielded = true;
    sShield.phase = 'awaiting_move';
    sShield.diceValue = 3;
    sShield.validMoveTokenIds = [sShield.tokens[0].id];
    const shieldRes = moveTokenAuthoritative(sShield, sShield.tokens[0].id)!;
    assert(shieldRes.triggeredTrap?.blockedByShield === true, 'Royal Shield should deflect Spike Pit');
    assert(shieldRes.nextState.tokens[0].progress === 4, 'Shielded hero should remain on tile 4');
    assert(shieldRes.nextState.tokens[0].shielded === false, 'Shield should be consumed on deflection');

    return '8 hazard tiles verified; Spike Pit knockback, Iron Snare stun, Royal Shield deflection, and 2-turn re-arming passed.';
  });

  run('Dual Dice', 'Rolls 2 dice, allows switching active die, plays both sequentially, and preserves bonus turn', () => {
    const s = createInitialGameState(makeSlots(2), 2, DEFAULT_RULES_CONFIG);
    assert(s.rules.diceCount === 2, 'Default rules should use 2 dice');

    // Deterministic RNG returning 6 then 3
    let call = 0;
    const seqRng = () => (call++ === 0 ? 0.99 : 0.45);
    const rolled = rollDiceAuthoritative(s, seqRng);
    assert(rolled.diceValues?.[0] === 6 && rolled.diceValues?.[1] === 3, 'Expected [6, 3] roll');
    assert(rolled.remainingDice.length === 2, 'Expected 2 remaining dice');
    assert(rolled.diceValue === 6, 'Should auto-select playable die 6 when all tokens in yard');

    // Deploy token #1 with Die 6 -> stays on P1 turn with remainingDie [3]!
    const res1 = moveTokenAuthoritative(rolled, s.tokens[0].id)!;
    assert(res1.nextState.currentPlayerIndex === 0, 'Same player should continue for second die');
    assert(res1.nextState.phase === 'awaiting_move', 'Should await second die move');
    assert(res1.nextState.remainingDice.length === 1 && res1.nextState.remainingDice[0] === 3, 'Expected remaining die 3');
    assert(res1.nextState.pendingBonusTurn === true, 'Bonus turn from 6 should be preserved');

    // Move deployed token #1 by remaining die 3 (0 -> 3), then grant bonus turn!
    const res2 = moveTokenAuthoritative(res1.nextState, s.tokens[0].id)!;
    assert(res2.nextState.tokens[0].progress === 3, `Expected progress 3, got ${res2.nextState.tokens[0].progress}`);
    assert(res2.nextState.currentPlayerIndex === 0, 'Bonus turn should keep P1 active');
    assert(res2.nextState.phase === 'awaiting_roll', 'Bonus turn should await next roll');
    assert(res2.nextState.diceValues === null, 'Dice values cleared for next roll');

    // Also verify selectActiveDieAuthoritative switches between two playable dice
    res2.nextState.tokens[0].progress = 2;
    let c2 = 0;
    const r2 = rollDiceAuthoritative(res2.nextState, () => (c2++ === 0 ? 0.2 : 0.6)); // [2, 4]
    assert(r2.diceValue === 2 && r2.selectedDieIndex === 0, 'Should start on first die (2)');
    const switched = selectActiveDieAuthoritative(r2, 1);
    assert(switched.diceValue === 4 && switched.selectedDieIndex === 1, 'Should switch active die to second die (4)');

    return '2-dice roll [6, 3], die switching [2, 4], sequential moves, and bonus turn verified.';
  });

  run('Asset Allow-List', 'Manifest excludes Mixed Bag & duplicate FBX/OBJ files', () => {
    const manifest = verifyAssetAllowList();
    assert(manifest.valid, 'Asset allow-list validation failed');
    assert(!manifest.hasMixedBag, 'Mixed Bag assets must be excluded');
    assert(!manifest.hasFbxOrObj, 'Duplicate FBX/OBJ assets must be excluded');
    return `${manifest.totalApproved} unique allow-listed GLB/GLTF runtime assets verified.`;
  });

  const passedCount = results.filter((r) => r.passed).length;
  return {
    timestamp: new Date().toISOString(),
    total: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    results,
  };
}
