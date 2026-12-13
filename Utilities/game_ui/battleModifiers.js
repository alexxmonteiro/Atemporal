const PlayerAttack = Object.freeze({
  STRONG: "strong",
  WEAK: "weak",
});

const NEUTRAL_MODIFIER = Object.freeze({
  hitBonus: 0,
  hitChance: null,
  damageMultiplier: 1,
  damageOverStrong: null,
});

const ENEMY_MODIFIERS = Object.freeze({
  Wendigo: {
    strong: { hitBonus: 0.5, damageMultiplier: 0.85 },
    weak: { hitBonus: -0.3 },
  },
  Bruxa: {
    strong: { hitChance: 0.5, damageMultiplier: 0.4 },
    weak: { hitChance: 0.5, damageOverStrong: 1.15 },
  },
  Skinwalker: {
    weak: { hitBonus: 0.03, damageMultiplier: 0.85 },
  },
  "Robô": {},
});

function attackModifierFor(enemyName, type) {
  const enemyModifiers = ENEMY_MODIFIERS[enemyName] || {};
  return { ...NEUTRAL_MODIFIER, ...enemyModifiers[type] };
}

function baseHitRange(type) {
  if (type === PlayerAttack.STRONG) {
    const { minHitChance, maxHitChance } = BATTLE_BALANCE.playerStrongAttack;
    return { min: minHitChance, max: maxHitChance };
  }

  const { hitChance } = BATTLE_BALANCE.playerWeakAttack;
  return { min: hitChance, max: hitChance };
}

function baseDamage(type, attackStat) {
  const attack = type === PlayerAttack.STRONG
    ? BATTLE_BALANCE.playerStrongAttack
    : BATTLE_BALANCE.playerWeakAttack;

  return attackStat * attack.attackMultiplier + (attack.flatDamage || 0);
}

function attackDamage(enemyName, type, attackStat) {
  const modifier = attackModifierFor(enemyName, type);

  if (type === PlayerAttack.WEAK && modifier.damageOverStrong !== null) {
    const strongDamage = attackDamage(enemyName, PlayerAttack.STRONG, attackStat);
    return Math.round(strongDamage * modifier.damageOverStrong);
  }

  return Math.round(baseDamage(type, attackStat) * modifier.damageMultiplier);
}

function rollPlayerAttack(enemyName, type, stats) {
  const { min, max } = baseHitRange(type);
  const { hitBonus, hitChance } = attackModifierFor(enemyName, type);
  const baseChance = hitChance ?? (min === max ? min : random(min, max));
  const hit = rollHit(baseChance + hitBonus, stats.luck);

  return { hit, damage: hit ? attackDamage(enemyName, type, stats.attack) : 0 };
}