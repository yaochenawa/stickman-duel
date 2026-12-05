import { WEAPONS } from './weapons.js';

// 简单但有效的战斗 AI：根据距离/武器类型/冷却决定移动、攻击、技能
export class AIController {
  constructor(fighter, opponent, difficulty = 'normal') {
    this.fighter = fighter;
    this.opponent = opponent;
    this.difficulty = difficulty;
    this.reactionTimer = 0;
    this.moveDir = 0;
    this.jumpTimer = 0;
    this.attackTimer = 0;
    this.skillTimer = 0;
    this.desiredDist = this.computeDesiredDist();
  }

  computeDesiredDist() {
    const w = this.fighter.weapon;
    if (w.attack.type === 'melee') return 1.6;
    if (w.attack.type === 'projectile') return 6;
    if (w.attack.type === 'boomerang') return 5;
    if (w.attack.type === 'bomb') return 5;
    return 3;
  }

  // 返回输入状态对象（和玩家输入格式一致）
  getInput(dt) {
    const f = this.fighter;
    const o = this.opponent;
    if (!f.alive || !o.alive) return emptyInput();

    this.reactionTimer -= dt;
    this.jumpTimer -= dt;
    this.attackTimer -= dt;
    this.skillTimer -= dt;

    const dx = o.x - f.x;
    const dist = Math.abs(dx);
    const dir = dx > 0 ? 1 : -1;
    const w = f.weapon;

    // 难度影响反应和精度
    const react = this.difficulty === 'hard' ? 0.08 : this.difficulty === 'easy' ? 0.35 : 0.18;
    const skillChance = this.difficulty === 'hard' ? 0.9 : this.difficulty === 'easy' ? 0.3 : 0.6;

    const input = emptyInput();

    // 面对对手
    if (Math.abs(dx) > 0.3) f.facing = dir;

    // 躲避飞行物（简单：检测场上是否有朝向自己的投射物）
    // （由外部世界通过 this.projectilesHint 提供，简化用距离判断）

    // 期望距离
    const desired = this.computeDesiredDist();
    const distDiff = dist - desired;

    // 移动决策
    if (this.reactionTimer <= 0) {
      this.reactionTimer = react;
      if (distDiff > 0.8) {
        this.moveDir = dir; // 靠近
      } else if (distDiff < -0.8) {
        this.moveDir = -dir; // 远离
      } else {
        this.moveDir = 0;
      }
      // 随机小跳/调整
      if (Math.random() < 0.15 && f.onGround) this.jumpTimer = 0.1;
    }

    input.left = this.moveDir < 0;
    input.right = this.moveDir > 0;
    input.jump = this.jumpTimer > 0;

    // 攻击：在攻击范围内且冷却就绪
    const atk = w.attack;
    let inRange = false;
    if (atk.type === 'melee') inRange = dist <= atk.range + 0.5;
    else inRange = dist <= 10; // 远程武器射程内

    if (inRange && f.attackCd <= 0 && this.attackTimer <= 0) {
      // 面向对手
      f.facing = dir;
      input.attack = true;
      this.attackTimer = atk.cooldown + 0.05;
    }

    // 技能：冷却就绪且条件合适时释放
    const sk = w.skill;
    if (f.skillCd <= 0 && this.skillTimer <= 0 && Math.random() < skillChance) {
      let useSkill = false;
      switch (sk.type) {
        case 'multihit':
        case 'dash_attack':
        case 'grab':
          useSkill = dist < 5;
          break;
        case 'homing':
        case 'multishot':
        case 'dash_projectile':
          useSkill = dist > 2 && dist < 12;
          break;
        case 'aoe':
          useSkill = dist < sk.radius;
          break;
        case 'boomerang':
          useSkill = dist > 2;
          break;
        case 'buff':
          useSkill = dist < 4;
          break;
        case 'teleport':
          useSkill = dist > 4 || Math.random() < 0.3;
          break;
        case 'bomb':
          useSkill = dist > 2 && dist < 10;
          break;
        case 'aoe_slow':
          useSkill = dist < 5;
          break;
        case 'projectile':
          useSkill = dist > 1;
          break;
      }
      if (useSkill) {
        f.facing = dir;
        input.skill = true;
        this.skillTimer = sk.cooldown + 0.1;
      }
    }

    // 跳跃躲避（当对手接近且自己在地面时偶尔跳）
    if (dist < 2.5 && f.onGround && Math.random() < 0.02) {
      input.jump = true;
    }

    return input;
  }
}

function emptyInput() {
  return { left: false, right: false, jump: false, attack: false, skill: false, dash: false };
}
