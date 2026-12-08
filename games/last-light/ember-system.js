/**
 * 余烬·最后防线 — 数值系统模块
 * 纯 JavaScript · 无外部依赖 · 自包含
 * 集成方式：直接引入后使用 EmberSystem / 各导出对象
 */
(function (global) {
  'use strict';

  /* =========================================================
   * 1) DIFFICULTY 表（按天索引，1-5 天固定数值）
   * ========================================================= */
  const DIFFICULTY = {
    1: {
      day: 1,
      maxOnScreen: 3,
      hp: 48,
      dmgDay: 13,
      dmgNight: 13,
      speedMul: 1.00,
      specialCaps: { bomber: 0, crawler: 0, spitter: 0 }
    },
    2: {
      day: 2,
      maxOnScreen: 4,
      hp: 48,
      dmgDay: 13,
      dmgNight: 13,
      speedMul: 1.02,
      specialCaps: { bomber: 0, crawler: 0, spitter: 0 }
    },
    3: {
      day: 3,
      maxOnScreen: 5,
      hp: 58,
      dmgDay: 13,
      dmgNight: 13,
      speedMul: 1.05,
      specialCaps: { bomber: 1, crawler: 2, spitter: 0 }
    },
    4: {
      day: 4,
      maxOnScreen: 6,
      hp: 64,
      dmgDay: 13,
      dmgNight: 13,
      speedMul: 1.08,
      specialCaps: { bomber: 1, crawler: 2, spitter: 0 }
    },
    5: {
      day: 5,
      maxOnScreen: 7,
      hp: 70,
      dmgDay: 13,
      dmgNight: 13,
      speedMul: 1.10,
      specialCaps: { bomber: 2, crawler: 4, spitter: 2 }
    }
  };

  /* =========================================================
   * 2) SPECIAL_TYPES 配置对象
   * ========================================================= */
  const SPECIAL_TYPES = {
    // 自爆者
    bomber: {
      id: 'bomber',
      name: '自爆者',
      hp: 40,
      speedMul: 0.95,
      contactDamage: 0,          // 自爆者不靠接触伤害
      touch: false,
      // 爆炸参数
      explodeDamage: 30,         // 对玩家
      explodeDamageBarricade: 60,// 对路障
      explodeRadius: 80,         // px
      warningTime: 1.0,          // 预警秒数
      // 掉落权重
      drops: [
        { type: 'ammo', min: 1, max: 1, chance: 0.30 }
      ]
    },

    // 爬行者
    crawler: {
      id: 'crawler',
      name: '爬行者',
      hp: 30,
      speedMul: 1.60,
      vaultSpeedMul: 1.10,       // 越障时速度
      vaultDuration: 0.5,        // 越障持续秒数
      contactDamage: 0,
      touch: true,               // 有接触伤害（夜伤+2，由主程序叠加）
      nightBonusDmg: 0,          // 接触伤害由主程序统一控制，不叠加夜间额外伤害
      drops: [
        { type: 'food', amount: 1, chance: 0.20 }
      ]
    },

    // 喷酸者
    spitter: {
      id: 'spitter',
      name: '喷酸者',
      hp: 55,
      speedMul: 0.85,
      contactDamage: 0,
      touch: false,
      // 远程参数
      range: 200,                // px
      acidDamage: 6,
      fireInterval: 2.8,         // 秒
      // 命中效果
      acidResistTime: 0.4,       // 玩家酸抗持续秒数
      drops: [
        { type: 'ammo', min: 1, max: 1, chance: 0.40 },
        { type: 'food', amount: 1, chance: 0.10 }
      ]
    }
  };

  /* =========================================================
   * 3) getDayConfig(day) — 第 6 天起按公式外推
   *    上限 +1/天 封顶 12；血量 +6/天；夜伤 +1/两天
   * ========================================================= */
  function getDayConfig(day) {
    const d = Math.max(1, Math.floor(day));

    // 前 5 天直接查表
    if (DIFFICULTY[d]) return DIFFICULTY[d];

    // ---- 外推 ----
    const base = DIFFICULTY[5];
    const extra = d - 5;

    // 同屏上限：+1/天，封顶 12
    const maxOnScreen = Math.min(12, base.maxOnScreen + extra);

    // 血量：+6/天
    const hp = base.hp + extra * 6;

    // 速度：保持第 5 天系数（题面未给外推公式，沿用 110%）
    const speedMul = base.speedMul;

    // 接触伤害统一为 13；首夜减伤由主游戏状态覆盖为 7
    const dmgDay = 13;
    const dmgNight = 13;

    // 特种感染者上限：按第 5 天为基准线性外推（每 2 天 +1，封顶同屏上限）
    const specialCaps = {
      bomber: Math.min(maxOnScreen, base.specialCaps.bomber + Math.floor(extra / 2)),
      crawler: Math.min(maxOnScreen, base.specialCaps.crawler + extra),
      spitter: Math.min(maxOnScreen, base.specialCaps.spitter + Math.floor(extra / 2))
    };

    return {
      day: d,
      maxOnScreen,
      hp,
      dmgDay,
      dmgNight,
      speedMul,
      specialCaps
    };
  }

  /* =========================================================
   * 4) rollDrops(enemyType, rng)
   *    rng: () => [0,1) 的随机函数，默认 Math.random
   *    返回：[{ type, amount }, ...]
   * ========================================================= */
  function rollDrops(enemyType, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const out = [];

    // 普通感染者：击杀固定掉落 1 发弹药，25% 掉食物 +40
    if (enemyType === 'normal' || enemyType === 'infected') {
      const ammo = 1;
      out.push({ type: 'ammo', amount: ammo });
      if (r() < 0.25) out.push({ type: 'food', amount: 40 });
      return out;
    }

    const cfg = SPECIAL_TYPES[enemyType];
    if (!cfg) return out;

    (cfg.drops || []).forEach(function (drop) {
      if (r() < drop.chance) {
        if (drop.type === 'ammo') {
          const min = drop.min != null ? drop.min : 1;
          const max = drop.max != null ? drop.max : min;
          const amount = min + Math.floor(r() * (max - min + 1));
          if (amount > 0) out.push({ type: 'ammo', amount: amount });
        } else if (drop.type === 'food') {
          out.push({ type: 'food', amount: drop.amount || 1 });
        }
      }
    });

    return out;
  }

  /* =========================================================
   * 5) pickSpawnType(day, spawnedSpecials, rng)
   *    spawnedSpecials: { bomber: n, crawler: n, spitter: n } 当前场上/已生成数量
   *    返回：'normal' | 'bomber' | 'crawler' | 'spitter'
   * ========================================================= */
  function pickSpawnType(day, spawnedSpecials, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const cfg = getDayConfig(day);
    const caps = cfg.specialCaps || {};
    const cur = spawnedSpecials || {};

    // 收集尚未达到上限的特种类型
    const available = [];
    Object.keys(caps).forEach(function (type) {
      const cap = caps[type] || 0;
      const count = cur[type] || 0;
      if (cap > 0 && count < cap) available.push(type);
    });

    // 基础特种出现概率（随天数增长，最高 70%）
    const specialChance = Math.min(0.70, 0.25 + (cfg.day - 1) * 0.06);

    if (available.length > 0 && r() < specialChance) {
      return available[Math.floor(r() * available.length)];
    }
    return 'normal';
  }

  /* =========================================================
   * 6) AmmoSystem 弹药系统类
   *    fire()      : 尝试开火，成功返回 true
   *    reload()    : 开始换弹
   *    update(dt)  : 推进换弹计时
   *    getHUDState(): 返回 HUD 所需状态
   * ========================================================= */
  class AmmoSystem {
    /**
     * @param {Object} opts
     * @param {number} [opts.magSize=7]        弹匣容量
     * @param {number} [opts.reloadTime=1.2]   换弹时间（秒）
     * @param {number} [opts.startAmmo=7]      初始弹匣
     */
    constructor(opts) {
      const o = opts || {};
      this.magSize = o.magSize != null ? o.magSize : 7;
      this.reloadTime = o.reloadTime != null ? o.reloadTime : 1.2;
      this.ammo = Math.min(this.magSize, o.startAmmo != null ? o.startAmmo : this.magSize);

      this.reloading = false;
      this.reloadTimer = 0;      // 剩余换弹时间
      this.reloadProgress = 0;   // 0-1，用于 HUD 进度条
    }

    /** 是否可以开火 */
    canFire() {
      return !this.reloading && this.ammo > 0;
    }

    /** 尝试开火；成功扣弹并返回 true */
    fire() {
      if (!this.canFire()) return false;
      this.ammo -= 1;
      return true;
    }

    /** 开始换弹；弹匣已满或正在换弹则忽略 */
    reload() {
      if (this.reloading || this.ammo >= this.magSize) return false;
      this.reloading = true;
      this.reloadTimer = this.reloadTime;
      this.reloadProgress = 0;
      return true;
    }

    /**
     * 推进计时
     * @param {number} dt 秒
     * @returns {boolean} 本帧是否完成换弹
     */
    update(dt) {
      if (!this.reloading) return false;
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.reloadTimer = 0;
        this.reloadProgress = 1;
        this.ammo = this.magSize;
        return true;
      }
      this.reloadProgress = 1 - this.reloadTimer / this.reloadTime;
      return false;
    }

    /** 补充弹药（拾取掉落用），返回实际补充数量 */
    addAmmo(amount) {
      if (!amount || amount <= 0) return 0;
      const before = this.ammo;
      this.ammo = Math.min(this.magSize, this.ammo + amount);
      return this.ammo - before;
    }

    /** HUD 状态快照 */
    getHUDState() {
      return {
        ammo: this.ammo,
        magSize: this.magSize,
        reloading: this.reloading,
        reloadProgress: this.reloading ? this.reloadProgress : 0,
        reloadTimer: this.reloading ? this.reloadTimer : 0,
        canFire: this.canFire()
      };
    }
  }

  /* =========================================================
   * 导出
   * ========================================================= */
  const EmberSystem = {
    DIFFICULTY: DIFFICULTY,
    SPECIAL_TYPES: SPECIAL_TYPES,
    getDayConfig: getDayConfig,
    rollDrops: rollDrops,
    pickSpawnType: pickSpawnType,
    AmmoSystem: AmmoSystem,

    // 其他常量（便于主程序读取）
    CONSTANTS: {

      PISTOL_DAMAGE: 48,
      MAG_SIZE: 7,
      RELOAD_TIME: 1.2,
      HUNGER_RATE: 0.10,
      FOOD_DROP_CHANCE: 0.25,
      FOOD_HUNGER_VALUE: 40,
      CAMPFIRE_REPEL_RADIUS: 150,
      CAMPFIRE_HEAL_RADIUS: 130,
      CAMPFIRE_HEAL_RATE: 0.4,
      CAMPFIRE_HEAL_AMOUNT: 2,
      CAMPFIRE_HEAL_INTERVAL: 5,
      FOOD_REGEN_THRESHOLD: 70,
      FOOD_REGEN_DELAY: 5,
      FOOD_REGEN_INTERVAL: 3,
      FOOD_REGEN_AMOUNT: 1,
      BARRICADE_HP: 90,
      PLAYER_HP: 100,
      PLAYER_IFRAME: 1.05,
      ACID_RESIST_TIME: 0.4
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = EmberSystem;
  }
  global.EmberSystem = EmberSystem;
})(typeof window !== 'undefined' ? window : globalThis);