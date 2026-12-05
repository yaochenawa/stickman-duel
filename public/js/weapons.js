// 武器库：参考 Supreme Duelist Stickman / 火柴人决斗3D 常见武器与技能
// 每种武器：基础攻击(attack) + 主动技能(skill)。部分武器技能可多段。
export const WEAPONS = {
  sword: {
    name: '长剑', icon: '🗡️', sub: '均衡近战',
    desc: '攻守均衡的基础武器。技能【三连斩】快速向前方连续挥砍三次。',
    color: 0xc0c0c0,
    attack: { type: 'melee', range: 2.2, damage: 8, cooldown: 0.35, arc: 1.2, knock: 2 },
    skill: { name: '三连斩', cooldown: 6, type: 'multihit', hits: 3, range: 2.6, damage: 6, interval: 0.12, knock: 3 }
  },
  greatsword: {
    name: '大剑', icon: '⚔️', sub: '重击爆发',
    desc: '缓慢但伤害巨大。技能【喷气冲刺】向前突进并强力斩击。',
    color: 0x8899aa,
    attack: { type: 'melee', range: 2.6, damage: 14, cooldown: 0.7, arc: 1.5, knock: 4 },
    skill: { name: '喷气冲刺', cooldown: 8, type: 'dash_attack', range: 5, damage: 20, knock: 6 }
  },
  wand: {
    name: '魔杖', icon: '🪄', sub: '远程法术',
    desc: '远程法术武器。技能【飞弹术】发射追踪魔法弹。',
    color: 0xaa66ff,
    attack: { type: 'projectile', speed: 14, damage: 7, cooldown: 0.45, radius: 0.2 },
    skill: { name: '飞弹术', cooldown: 5, type: 'homing', speed: 10, damage: 16, radius: 0.35 }
  },
  bow: {
    name: '弓', icon: '🏹', sub: '远程连射',
    desc: '远程速射武器。技能【连发】快速射出3支箭。',
    color: 0x8b5a2b,
    attack: { type: 'projectile', speed: 20, damage: 6, cooldown: 0.4, radius: 0.12 },
    skill: { name: '连发', cooldown: 5, type: 'multishot', count: 3, speed: 22, damage: 5, spread: 0.08, interval: 0.1 }
  },
  boomerang: {
    name: '回旋镖', icon: '🪃', sub: '回旋消耗',
    desc: '扔出后返回，命中两次。技能【回旋击】强化回旋，造成更多伤害。',
    color: 0xcc8833,
    attack: { type: 'boomerang', speed: 12, damage: 6, cooldown: 1.0, radius: 0.3, range: 8 },
    skill: { name: '回旋击', cooldown: 6, type: 'boomerang', speed: 16, damage: 12, radius: 0.5, range: 10 }
  },
  pistol: {
    name: '手枪', icon: '🔫', sub: '中距射击',
    desc: '中距离射击武器。技能【散弹攻击】发射扇形弹幕。',
    color: 0x555566,
    attack: { type: 'projectile', speed: 24, damage: 5, cooldown: 0.3, radius: 0.1 },
    skill: { name: '散弹攻击', cooldown: 6, type: 'multishot', count: 5, speed: 20, damage: 4, spread: 0.25, interval: 0 }
  },
  hammer: {
    name: '旋转锤', icon: '🔨', sub: '范围重击',
    desc: '旋转重锤。技能【三百六十度重击】以自身为中心旋转攻击周围敌人。',
    color: 0x776655,
    attack: { type: 'melee', range: 2.4, damage: 12, cooldown: 0.65, arc: 1.8, knock: 3 },
    skill: { name: '三百六十度重击', cooldown: 7, type: 'aoe', radius: 3.5, damage: 18, knock: 6 }
  },
  claw: {
    name: '钩爪', icon: '🪝', sub: '突进控制',
    desc: '钩爪抓取。技能【飞袭】飞向目标方向并抓击。',
    color: 0x999999,
    attack: { type: 'melee', range: 2.0, damage: 7, cooldown: 0.4, arc: 1.0, knock: 2 },
    skill: { name: '飞袭', cooldown: 6, type: 'grab', range: 6, damage: 10, pull: true }
  },
  rocket_boots: {
    name: '火箭靴', icon: '🚀', sub: '机动踢击',
    desc: '踢击武器，机动性极强。技能【火箭踢】向前飞踢。',
    color: 0xff4400,
    attack: { type: 'melee', range: 1.8, damage: 6, cooldown: 0.3, arc: 0.9, knock: 2 },
    skill: { name: '火箭踢', cooldown: 5, type: 'dash_attack', range: 7, damage: 14, knock: 5 }
  },
  scythe: {
    name: '镰刀', icon: '💀', sub: '大范围收割',
    desc: '死神镰刀。技能【死神的审判】大范围收割斩击。',
    color: 0x44aa44,
    attack: { type: 'melee', range: 2.8, damage: 10, cooldown: 0.5, arc: 2.0, knock: 3 },
    skill: { name: '死神的审判', cooldown: 9, type: 'aoe', radius: 4.5, damage: 22, knock: 8 }
  },
  chainsaw: {
    name: '电锯', icon: '🪚', sub: '持续切割',
    desc: '持续伤害武器。技能【突袭】向前猛冲并持续切割。',
    color: 0xffaa00,
    attack: { type: 'melee', range: 2.2, damage: 4, cooldown: 0.15, arc: 0.8, knock: 1 },
    skill: { name: '突袭', cooldown: 7, type: 'dash_attack', range: 5, damage: 8, hits: 4, knock: 2 }
  },
  shield: {
    name: '盾', icon: '🛡️', sub: '防御反击',
    desc: '高防御武器。技能【盾墙】短时间内大幅减伤并击退靠近的敌人。',
    color: 0x4488cc,
    attack: { type: 'melee', range: 1.8, damage: 5, cooldown: 0.5, arc: 1.0, knock: 4 },
    skill: { name: '盾墙', cooldown: 8, type: 'buff', duration: 2.5, damageReduction: 0.8, radius: 2.5, knock: 5 }
  },
  teleport_dagger: {
    name: '传送匕首', icon: '🔪', sub: '闪现刺杀',
    desc: '瞬移匕首。技能【瞬间移动】向面朝方向瞬移一段距离。',
    color: 0xaa88ff,
    attack: { type: 'melee', range: 1.8, damage: 7, cooldown: 0.3, arc: 1.0, knock: 2 },
    skill: { name: '瞬间移动', cooldown: 6, type: 'teleport', distance: 6 }
  },
  bomb: {
    name: '炸弹', icon: '💣', sub: '范围爆破',
    desc: '投掷炸弹。技能【高能炸弹】扔出强力炸弹，爆炸击飞敌人。',
    color: 0x333333,
    attack: { type: 'bomb', speed: 10, damage: 8, cooldown: 1.2, radius: 0.6, blastRadius: 2.0 },
    skill: { name: '高能炸弹', cooldown: 7, type: 'bomb', speed: 12, damage: 18, radius: 0.8, blastRadius: 3.0, knock: 8 }
  },
  guitar: {
    name: '吉他', icon: '🎸', sub: '音波控制',
    desc: '音波武器。技能【粉紫时停曲】释放音波使敌人减速。',
    color: 0xcc44aa,
    attack: { type: 'projectile', speed: 12, damage: 6, cooldown: 0.5, radius: 0.3 },
    skill: { name: '粉紫时停曲', cooldown: 8, type: 'aoe_slow', radius: 4, slow: 0.4, duration: 2, damage: 5 }
  },
  katana: {
    name: '武士刀', icon: '🎴', sub: '高速居合',
    desc: '极快攻速。技能【飞龙斩】向前突进并斩出剑气。',
    color: 0xdddddd,
    attack: { type: 'melee', range: 2.2, damage: 6, cooldown: 0.22, arc: 1.1, knock: 2 },
    skill: { name: '飞龙斩', cooldown: 6, type: 'dash_projectile', range: 4, damage: 12, speed: 18 }
  },
  spear: {
    name: '长枪', icon: '🔱', sub: '超远距离',
    desc: '攻击距离极长。技能【电能大爆发】释放电击波麻痹敌人。',
    color: 0x4488ff,
    attack: { type: 'melee', range: 3.4, damage: 8, cooldown: 0.5, arc: 0.6, knock: 3 },
    skill: { name: '电能大爆发', cooldown: 8, type: 'projectile', speed: 16, damage: 16, radius: 0.5, paralyze: 1.5 }
  }
};

export const WEAPON_ORDER = [
  'sword','greatsword','wand','bow','boomerang','pistol','hammer','claw',
  'rocket_boots','scythe','chainsaw','shield','teleport_dagger','bomb','guitar','katana','spear'
];
