// client/src/engine/runEngine.js
import { LABORS } from './data/labors.js';
import { REWARD_CARD_POOL } from './data/relics.js';
import { createCombatState } from './combatEngine.js';

export const STARTER_DECK = [
  'strike',
  'strike',
  'strike',
  'strike',
  'defend',
  'defend',
  'defend',
  'torch_slash',
  'heavy_club',
  'athena_insight',
];

function pickRandomCards(count = 3) {
  const pool = [...REWARD_CARD_POOL];
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

function applyRelicStartOfCombat(combatState, relics) {
  let next = combatState;
  const logs = [...next.logs];
  let playerBlock = next.player.block;
  const enemyStatuses = { ...next.enemy.statuses };

  for (const relicId of relics) {
    if (
      relicId === 'relic_nemean_pelt' ||
      relicId === 'relic_bronze_rattle' ||
      relicId === 'relic_sea_foam_horn' ||
      relicId === 'relic_warlord_girdle'
    ) {
      const gain =
        relicId === 'relic_warlord_girdle'
          ? 15
          : relicId === 'relic_sea_foam_horn'
            ? 12
            : relicId === 'relic_bronze_rattle'
              ? 10
              : 8;
      playerBlock += gain;
      logs.push(`[유물 발동] 전투 시작 방어도 +${gain}`);
    }

    if (relicId === 'relic_boar_tusk' || relicId === 'relic_hades_chain') {
      const weakAmt = relicId === 'relic_hades_chain' ? 2 : 1;
      enemyStatuses.weak = (enemyStatuses.weak || 0) + weakAmt;
      logs.push(`[유물 발동] 적에게 약화 ${weakAmt} 부여`);
    }
  }

  return {
    ...next,
    player: { ...next.player, block: playerBlock },
    enemy: { ...next.enemy, statuses: enemyStatuses },
    logs,
  };
}

function getExtraDrawFromRelics(relics) {
  let extra = 0;
  if (relics.includes('relic_golden_antler')) extra += 1;
  if (relics.includes('relic_bit_of_taming')) extra += 1;
  return extra;
}

export function createNewRun(startLaborIndex = 0) {
  const safeIndex = Math.max(0, Math.min(startLaborIndex, LABORS.length - 1));
  const labor = LABORS[safeIndex];
  const relics = [];
  const deck = [...STARTER_DECK];

  const playerConfig = {
    hp: 80,
    maxHp: 80,
    maxEnergy: 3,
    handSize: 5,
    deck,
  };

  const rawCombat = createCombatState(playerConfig, labor);
  const combat = applyRelicStartOfCombat(rawCombat, relics);

  return {
    laborIndex: safeIndex,
    runStatus: 'in_progress', // 'in_progress' | 'reward_selection' | 'completed' | 'game_over'
    clearedLabors: [],
    relics,
    player: {
      hp: 80,
      maxHp: 80,
      maxEnergy: 3,
      handSize: 5,
      deck,
    },
    reward: null, // { laborName, relicId, cardChoices }
    combat,
  };
}

export function syncCombatToRun(runState, nextCombatState) {
  const currentLabor = LABORS[runState.laborIndex];
  const updatedPlayer = {
    ...runState.player,
    hp: nextCombatState.player.hp,
  };

  if (nextCombatState.phase === 'defeat') {
    return {
      ...runState,
      runStatus: 'game_over',
      player: updatedPlayer,
      combat: nextCombatState,
    };
  }

  if (nextCombatState.phase === 'victory') {
    const alreadyCleared = runState.clearedLabors.includes(currentLabor.id);
    const nextCleared = alreadyCleared
      ? runState.clearedLabors
      : [...runState.clearedLabors, currentLabor.id];

    const nextRelics =
      currentLabor.rewardRelicId && !runState.relics.includes(currentLabor.rewardRelicId)
        ? [...runState.relics, currentLabor.rewardRelicId]
        : runState.relics;

    let maxHp = updatedPlayer.maxHp;
    let healAmount = 8; // 기본 과업 승리 휴식 회복

    if (currentLabor.rewardRelicId === 'relic_hydra_venom') healAmount += 10;
    if (currentLabor.rewardRelicId === 'relic_river_current') healAmount += 12;
    if (currentLabor.rewardRelicId === 'relic_herdsman_staff') healAmount += 15;
    if (currentLabor.rewardRelicId === 'relic_golden_apple') {
      maxHp += 10;
      healAmount += 20;
    }

    const healedHp = Math.min(maxHp, updatedPlayer.hp + healAmount);

    // 12과업(마지막 과업) 클리어 시 완주
    if (runState.laborIndex >= LABORS.length - 1) {
      return {
        ...runState,
        runStatus: 'completed',
        clearedLabors: nextCleared,
        relics: nextRelics,
        player: {
          ...updatedPlayer,
          maxHp,
          hp: healedHp,
        },
        reward: null,
        combat: nextCombatState,
      };
    }

    return {
      ...runState,
      runStatus: 'reward_selection',
      clearedLabors: nextCleared,
      relics: nextRelics,
      player: {
        ...updatedPlayer,
        maxHp,
        hp: healedHp,
      },
      reward: {
        laborName: currentLabor.name,
        relicId: currentLabor.rewardRelicId,
        healAmount,
        cardChoices: pickRandomCards(3),
      },
      combat: nextCombatState,
    };
  }

  return {
    ...runState,
    player: updatedPlayer,
    combat: nextCombatState,
  };
}

export function claimRewardAndAdvance(runState, chosenCardId) {
  if (runState.runStatus !== 'reward_selection') return runState;

  const nextDeck = chosenCardId
    ? [...runState.player.deck, chosenCardId]
    : [...runState.player.deck];

  const nextIndex = Math.min(runState.laborIndex + 1, LABORS.length - 1);
  const nextLabor = LABORS[nextIndex];
  const extraDraw = getExtraDrawFromRelics(runState.relics);

  const nextPlayer = {
    ...runState.player,
    handSize: 5 + extraDraw,
    deck: nextDeck,
  };

  const rawCombat = createCombatState(nextPlayer, nextLabor);
  const combat = applyRelicStartOfCombat(rawCombat, runState.relics);

  return {
    ...runState,
    laborIndex: nextIndex,
    runStatus: 'in_progress',
    player: nextPlayer,
    reward: null,
    combat,
  };
}