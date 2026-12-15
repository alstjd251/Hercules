// client/src/engine/combatEngine.js
import { CARDS } from './data/cards.js';

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawCards(state, count) {
  let drawPile = [...state.drawPile];
  let discardPile = [...state.discardPile];
  const hand = [...state.hand];

  for (let i = 0; i < count; i += 1) {
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      drawPile = shuffle(discardPile);
      discardPile = [];
    }
    const cardId = drawPile.pop();
    if (cardId) hand.push(cardId);
  }

  return { ...state, drawPile, discardPile, hand };
}

function hasAnyDebuff(statuses = {}) {
  return Object.entries(statuses).some(([key, val]) => key !== 'momentum' && val > 0);
}

function applyDamageToEnemy(state, rawDamage) {
  let damage = Math.max(0, rawDamage);
  const mechanic = state.enemy.mechanic;
  const flags = { ...state.enemy.mechanicState };
  const extraLogs = [];

  // 플레이어 약화 상태 반영
  if ((state.player.statuses.weak || 0) > 0) {
    damage = Math.floor(damage * 0.75);
  }

  // 1과업: 네메아의 사자 - 단일 6 이하 피해 경감
  if (mechanic === 'nemean_hide' && damage > 0 && damage <= 6) {
    damage = Math.max(1, Math.floor(damage / 2));
    extraLogs.push('신성한 가죽이 가벼운 타격을 흘려보냈습니다.');
  }

  // 3과업: 케리네이아의 암사슴 - 매 턴 첫 피격 50% 회피
  if (mechanic === 'hind_evasion' && damage > 0 && !flags.evadedThisTurn) {
    damage = Math.max(1, Math.floor(damage * 0.5));
    flags.evadedThisTurn = true;
    extraLogs.push('암사슴이 날렵하게 몸을 비틀어 첫 공격을 흘렸습니다!');
  }

  // 9과업: 히폴리테의 허리띠 - 짝수 턴 수비 태세
  if (mechanic === 'amazon_stance' && state.turn % 2 === 0 && damage > 0) {
    damage = Math.max(1, damage - 3);
    extraLogs.push('아마존의 수비 태세가 피해를 3 경감했습니다.');
  }

  // 12과업: 케르베로스 - 방어도 보유 시 피해 경감
  if (mechanic === 'cerberus_triad' && state.enemy.block > 0 && damage > 0) {
    damage = Math.max(1, damage - 2);
  }

  let remainingBlock = state.enemy.block;
  let hpDamage = damage;

  if (remainingBlock > 0) {
    const absorbed = Math.min(remainingBlock, damage);
    remainingBlock -= absorbed;
    hpDamage = damage - absorbed;
  }

  const prevHp = state.enemy.hp;
  const nextHp = Math.max(0, prevHp - hpDamage);

  // 10과업: 게리온의 소 떼 - 체력 100 / 50 구간 돌파 시 수호 방벽 전개
  if (mechanic === 'geryon_triple_will' && nextHp > 0) {
    if (prevHp > 100 && nextHp <= 100 && !flags.triggered100) {
      remainingBlock += 12;
      flags.triggered100 = true;
      extraLogs.push('게리온의 두 번째 의지가 깨어나 방어도 12를 전개합니다!');
    } else if (prevHp > 50 && nextHp <= 50 && !flags.triggered50) {
      remainingBlock += 12;
      flags.triggered50 = true;
      extraLogs.push('게리온의 마지막 의지가 폭주하며 방어도 12를 전개합니다!');
    }
  }

  return {
    ...state,
    enemy: {
      ...state.enemy,
      block: remainingBlock,
      hp: nextHp,
      mechanicState: flags,
    },
    logs: [
      ...state.logs,
      ...extraLogs,
      `${state.enemy.name}에게 ${damage} 피해(방어도 소모 ${state.enemy.block - remainingBlock}, 체력 피해 ${hpDamage}).`,
    ],
  };
}

function applyDamageToPlayer(state, rawDamage, sourceLabel = '') {
  let damage = Math.max(0, rawDamage);

  // 적 약화 상태 반영
  if ((state.enemy.statuses.weak || 0) > 0) {
    damage = Math.floor(damage * 0.75);
  }

  // 플레이어 취약 상태 반영
  if ((state.player.statuses.vulnerable || 0) > 0) {
    damage = Math.floor(damage * 1.25);
  }

  let block = state.player.block;
  let hpLoss = damage;

  if (block > 0) {
    const absorbed = Math.min(block, damage);
    block -= absorbed;
    hpLoss = damage - absorbed;
  }

  const nextHp = Math.max(0, state.player.hp - hpLoss);
  const tag = sourceLabel ? ` [${sourceLabel}]` : '';

  return {
    ...state,
    player: {
      ...state.player,
      block,
      hp: nextHp,
    },
    logs: [...state.logs, `플레이어가${tag} ${damage} 피해(체력 -${hpLoss}).`],
  };
}

export function createCombatState(playerConfig, labor) {
  const initialState = {
    turn: 1,
    phase: 'player_turn',
    maxEnergy: playerConfig.maxEnergy ?? 3,
    energy: playerConfig.maxEnergy ?? 3,
    handSize: playerConfig.handSize ?? 5,
    player: {
      hp: playerConfig.hp,
      maxHp: playerConfig.maxHp,
      block: 0,
      statuses: {},
    },
    enemy: {
      id: labor.id,
      code: labor.code,
      name: labor.name,
      hp: labor.maxHp,
      maxHp: labor.maxHp,
      block: 0,
      mechanic: labor.mechanic,
      mechanicState: {
        evadedThisTurn: false,
        momentum: 0,
        coilTriggersThisTurn: 0,
        triggered100: false,
        triggered50: false,
      },
      pattern: labor.pattern,
      patternIndex: 0,
      statuses: {},
    },
    drawPile: shuffle([...playerConfig.deck]),
    hand: [],
    discardPile: [],
    logs: [`[${labor.name}] 과업 전투가 시작되었습니다.`],
  };

  return drawCards(initialState, initialState.handSize);
}

export function playCard(state, handIndex) {
  if (state.phase !== 'player_turn') return state;
  const cardId = state.hand[handIndex];
  const card = CARDS[cardId];
  if (!card) return state;
  if (state.energy < card.cost) return state;

  let next = {
    ...state,
    energy: state.energy - card.cost,
    hand: state.hand.filter((_, idx) => idx !== handIndex),
    discardPile: [...state.discardPile, cardId],
    logs: [...state.logs, `'${card.name}' 카드 사용.`],
  };

  for (const eff of card.effects) {
    if (eff.op === 'damage') {
      next = applyDamageToEnemy(next, eff.amount);
    } else if (eff.op === 'block') {
      next = {
        ...next,
        player: { ...next.player, block: next.player.block + eff.amount },
      };
    } else if (eff.op === 'draw') {
      next = drawCards(next, eff.amount);
    } else if (eff.op === 'apply_status' && eff.target === 'enemy') {
      const current = next.enemy.statuses[eff.status] || 0;
      next = {
        ...next,
        enemy: {
          ...next.enemy,
          statuses: { ...next.enemy.statuses, [eff.status]: current + eff.amount },
        },
      };
    }
  }

  // 11과업: 헤스페리데스의 황금 사과 - 카드 사용 시 라돈의 독기 반격(턴당 최대 2회)
  if (
    next.enemy.mechanic === 'ladon_coils' &&
    next.enemy.hp > 0 &&
    (next.enemy.mechanicState.coilTriggersThisTurn || 0) < 2
  ) {
    const curPoison = next.player.statuses.poison || 0;
    next = {
      ...next,
      player: {
        ...next.player,
        statuses: { ...next.player.statuses, poison: curPoison + 1 },
      },
      enemy: {
        ...next.enemy,
        mechanicState: {
          ...next.enemy.mechanicState,
          coilTriggersThisTurn: (next.enemy.mechanicState.coilTriggersThisTurn || 0) + 1,
        },
      },
      logs: [...next.logs, '라돈의 비늘이 스치며 독 1이 스며들었습니다.'],
    };
  }

  if (next.enemy.hp <= 0) {
    return {
      ...next,
      phase: 'victory',
      logs: [...next.logs, `${next.enemy.name} 처치! 과업 성공.`],
    };
  }

  return next;
}

export function endPlayerTurn(state) {
  if (state.phase !== 'player_turn') return state;

  let next = {
    ...state,
    discardPile: [...state.discardPile, ...state.hand],
    hand: [],
    enemy: { ...state.enemy, block: 0 },
  };

  const mechanic = next.enemy.mechanic;
  const action = next.enemy.pattern[next.enemy.patternIndex % next.enemy.pattern.length];

  next = {
    ...next,
    logs: [...next.logs, `${next.enemy.name}의 행동: ${action.label}`],
  };

  if (action.block) {
    next = {
      ...next,
      enemy: { ...next.enemy, block: next.enemy.block + action.block },
    };
  }

  if (action.type === 'attack' || action.type === 'defend_attack') {
    let attackPower = action.value;

    // 4과업: 에리만토스의 멧돼지 - 체력 50% 이하 광폭화
    if (mechanic === 'boar_berserk' && next.enemy.hp <= Math.floor(next.enemy.maxHp / 2)) {
      attackPower += 4;
      next = { ...next, logs: [...next.logs, '멧돼지가 광폭화하여 공격력이 4 증가했습니다!'] };
    }

    // 7과업: 크레타의 황소 - 누적 돌진 추진력 적용 후 초기화
    if (mechanic === 'bull_momentum' && (next.enemy.mechanicState.momentum || 0) > 0) {
      const bonus = next.enemy.mechanicState.momentum;
      attackPower += bonus;
      next = {
        ...next,
        enemy: {
          ...next.enemy,
          mechanicState: { ...next.enemy.mechanicState, momentum: 0 },
        },
        logs: [...next.logs, `황소의 돌진 추진력(+${bonus})이 실렸습니다!`],
      };
    }

    // 8과업: 디오메데스의 말들 - 플레이어 상태 이상 보유 시 추가 피해
    if (mechanic === 'mares_frenzy' && hasAnyDebuff(next.player.statuses)) {
      attackPower += 5;
      next = { ...next, logs: [...next.logs, '광기 어린 말들이 약화된 냄새를 맡고 추가 피해 +5를 가합니다!'] };
    }

    // 9과업: 히폴리테의 허리띠 - 홀수 턴 공격 태세
    if (mechanic === 'amazon_stance' && next.turn % 2 === 1) {
      attackPower += 3;
      next = { ...next, logs: [...next.logs, '아마존의 공격 태세로 위력이 3 증가했습니다!'] };
    }

    // 6과업: 스팀팔로스의 새들 - 2회 분할 연타
    if (mechanic === 'birds_barrage') {
      const firstHit = Math.ceil(attackPower / 2);
      const secondHit = Math.floor(attackPower / 2);
      next = applyDamageToPlayer(next, firstHit, '청동 깃털 1타');
      if (next.player.hp > 0) {
        next = applyDamageToPlayer(next, secondHit, '청동 깃털 2타');
      }
    } else {
      next = applyDamageToPlayer(next, attackPower);
    }
  }

  if (action.status && action.status.target === 'player') {
    const cur = next.player.statuses[action.status.name] || 0;
    next = {
      ...next,
      player: {
        ...next.player,
        statuses: { ...next.player.statuses, [action.status.name]: cur + action.status.amount },
      },
    };
  }

  // 5과업: 아우게이아스의 외양간 - 매 턴 오염 중첩 및 3중첩 폭발
  if (mechanic === 'stables_filth') {
    const nextFilth = (next.player.statuses.filth || 0) + 1;
    if (nextFilth >= 3) {
      next = {
        ...next,
        player: {
          ...next.player,
          statuses: { ...next.player.statuses, filth: 0 },
        },
        logs: [...next.logs, '오염이 3중첩에 도달해 악취가 폭발합니다!'],
      };
      next = applyDamageToPlayer(next, 6, '오염 폭발');
    } else {
      next = {
        ...next,
        player: {
          ...next.player,
          statuses: { ...next.player.statuses, filth: nextFilth },
        },
        logs: [...next.logs, `외양간의 오염이 누적되었습니다 (${nextFilth}/3).`],
      };
    }
  }

  // 플레이어 독 상태 이상 정산
  const playerPoison = next.player.statuses.poison || 0;
  if (playerPoison > 0 && next.player.hp > 0) {
    const hpAfterPoison = Math.max(0, next.player.hp - playerPoison);
    next = {
      ...next,
      player: {
        ...next.player,
        hp: hpAfterPoison,
        statuses: { ...next.player.statuses, poison: Math.max(0, playerPoison - 1) },
      },
      logs: [...next.logs, `플레이어가 독 피해 ${playerPoison}을 받았습니다.`],
    };
  }

  if (next.player.hp <= 0) {
    return {
      ...next,
      phase: 'defeat',
      logs: [...next.logs, '헤라클레스가 쓰러졌습니다. 과업 실패.'],
    };
  }

  // 적 독 상태 이상 정산
  const enemyPoison = next.enemy.statuses.poison || 0;
  if (enemyPoison > 0) {
    const hpAfterPoison = Math.max(0, next.enemy.hp - enemyPoison);
    next = {
      ...next,
      enemy: {
        ...next.enemy,
        hp: hpAfterPoison,
        statuses: { ...next.enemy.statuses, poison: Math.max(0, enemyPoison - 1) },
      },
      logs: [...next.logs, `${next.enemy.name}에게 독 피해 ${enemyPoison} 적용.`],
    };
  }

  if (next.enemy.hp <= 0) {
    return {
      ...next,
      phase: 'victory',
      logs: [...next.logs, `${next.enemy.name} 처치! 과업 성공.`],
    };
  }

  // 2과업: 레르나의 히드라 - 재생 및 화염 억제
  if (mechanic === 'hydra_regen') {
    const burn = next.enemy.statuses.burn || 0;
    if (burn > 0) {
      next = {
        ...next,
        enemy: {
          ...next.enemy,
          statuses: { ...next.enemy.statuses, burn: Math.max(0, burn - 1) },
        },
        logs: [...next.logs, '화염 효과로 히드라의 머리 재생이 억제되었습니다!'],
      };
    } else {
      const heal = 6;
      const healedHp = Math.min(next.enemy.maxHp, next.enemy.hp + heal);
      next = {
        ...next,
        enemy: { ...next.enemy, hp: healedHp },
        logs: [...next.logs, `히드라가 재생하여 체력을 ${healedHp - next.enemy.hp} 회복했습니다.`],
      };
    }
  }

  // 7과업: 크레타의 황소 - 다음 턴을 위한 돌진 추진력 축적
  if (mechanic === 'bull_momentum') {
    const nextMomentum = (next.enemy.mechanicState.momentum || 0) + 2;
    next = {
      ...next,
      enemy: {
        ...next.enemy,
        mechanicState: { ...next.enemy.mechanicState, momentum: nextMomentum },
      },
      logs: [...next.logs, `크레타의 황소가 발을 구르며 돌진 추진력을 축적합니다 (+${nextMomentum}).`],
    };
  }

  // 플레이어 디버프 턴 감소(weak, vulnerable)
  const nextWeak = Math.max(0, (next.player.statuses.weak || 0) - 1);
  const nextVulnerable = Math.max(0, (next.player.statuses.vulnerable || 0) - 1);

  next = {
    ...next,
    turn: next.turn + 1,
    energy: next.maxEnergy,
    player: {
      ...next.player,
      block: 0,
      statuses: {
        ...next.player.statuses,
        weak: nextWeak,
        vulnerable: nextVulnerable,
      },
    },
    enemy: {
      ...next.enemy,
      patternIndex: next.enemy.patternIndex + 1,
      mechanicState: {
        ...next.enemy.mechanicState,
        evadedThisTurn: false,
        coilTriggersThisTurn: 0,
      },
    },
  };

  return drawCards(next, next.handSize);
}