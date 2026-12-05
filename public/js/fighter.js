import * as THREE from 'three';
import { Stickman } from './stickman.js';
import { WEAPONS } from './weapons.js';
import { buildWeaponMesh, buildProjectileMesh } from './weaponModels.js';

// 战斗常量
export const GRAVITY = -30;
export const MOVE_SPEED = 7;
export const JUMP_VELOCITY = 12;
export const GROUND_Y = 0;
export const ARENA_HALF = 18; // 场地半宽

export class Fighter {
  constructor(id, weaponKey, color, opts = {}) {
    this.id = id;
    this.weaponKey = weaponKey;
    this.weapon = WEAPONS[weaponKey];
    this.color = color;
    this.stickman = new Stickman(color, 1);
    this.stickman.setWeapon(buildWeaponMesh(weaponKey, this.weapon.color));

    // 状态
    this.x = opts.x || 0;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = opts.facing || 1;
    this.onGround = true;
    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;

    // 冷却
    this.attackCd = 0;
    this.skillCd = 0;
    this.skillCdMax = this.weapon.skill.cooldown;

    // 状态效果
    this.invuln = 0;
    this.shieldTime = 0;
    this.damageReduction = 0;
    this.slowTime = 0;
    this.slowFactor = 1;
    this.paralyzeTime = 0;

    // 冲刺
    this.dashTime = 0;
    this.dashDir = 1;
    this.dashSpeed = 0;

    // 攻击动作锁定
    this.actionLock = 0;

    // 记录多段技能
    this.pendingHits = []; // {timer, action}
    this.buffVisual = null;

    this.syncMesh();
  }

  syncMesh() {
    this.stickman.setPosition(this.x, this.y + 1.05, 0); // 脚在地面，躯干中心上移
    this.stickman.setFacing(this.facing);
  }

  // 应用输入状态
  applyInput(input, dt, world) {
    if (!this.alive) return;
    if (this.paralyzeTime > 0) return;

    const speedMul = this.slowTime > 0 ? this.slowFactor : 1;

    // 冲刺中
    if (this.dashTime > 0) {
      this.vx = this.dashDir * this.dashSpeed;
      this.dashTime -= dt;
    } else if (this.actionLock <= 0) {
      // 水平移动
      let move = 0;
      if (input.left) move -= 1;
      if (input.right) move += 1;
      if (move !== 0) this.facing = move;
      this.vx = move * MOVE_SPEED * speedMul;
      // 跳跃
      if (input.jump && this.onGround) {
        this.vy = JUMP_VELOCITY;
        this.onGround = false;
      }
    }

    // 攻击 / 技能
    if (this.actionLock <= 0) {
      if (input.attack && this.attackCd <= 0) {
        this.doAttack(world);
      } else if (input.skill && this.skillCd <= 0) {
        this.doSkill(world);
      }
    }
  }

  doAttack(world) {
    const atk = this.weapon.attack;
    this.attackCd = atk.cooldown;
    this.stickman.triggerAttack();
    this.actionLock = 0.18;
    world.playAttackSound?.();

    if (atk.type === 'melee') {
      world.meleeStrike(this, atk);
    } else if (atk.type === 'projectile') {
      world.spawnProjectile(this, {
        kind: this.weaponKey, speed: atk.speed, damage: atk.damage,
        radius: atk.radius || 0.15, direction: this.facing, homing: false
      });
    } else if (atk.type === 'boomerang') {
      world.spawnBoomerang(this, atk);
    } else if (atk.type === 'bomb') {
      world.spawnBomb(this, atk);
    }
  }

  doSkill(world) {
    const sk = this.weapon.skill;
    this.skillCd = sk.cooldown;
    this.stickman.triggerAttack();
    world.playSkillSound?.();

    switch (sk.type) {
      case 'multihit': {
        // 多段近战
        this.actionLock = sk.hits * sk.interval + 0.15;
        for (let i = 0; i < sk.hits; i++) {
          this.pendingHits.push({ timer: i * sk.interval, action: () => {
            this.stickman.triggerAttack();
            world.meleeStrike(this, { range: sk.range, damage: sk.damage, knock: sk.knock || 2 });
          }});
        }
        break;
      }
      case 'dash_attack': {
        const hits = sk.hits || 1;
        this.dashTime = 0.25; this.dashDir = this.facing; this.dashSpeed = sk.range / 0.25;
        this.actionLock = 0.4;
        // 冲刺中检测命中
        const origRange = sk.range;
        this.pendingHits.push({ timer: 0.2, action: () => {
          for (let h = 0; h < hits; h++) {
            world.meleeStrike(this, { range: 2.2, damage: sk.damage / hits, knock: (sk.knock || 4) / hits });
          }
        }});
        break;
      }
      case 'homing': {
        world.spawnProjectile(this, { kind: this.weaponKey, speed: sk.speed, damage: sk.damage, radius: sk.radius, direction: this.facing, homing: true });
        break;
      }
      case 'multishot': {
        const count = sk.count;
        for (let i = 0; i < count; i++) {
          const angle = (i - (count - 1) / 2) * (sk.spread || 0);
          this.pendingHits.push({ timer: i * (sk.interval || 0), action: () => {
            world.spawnProjectile(this, {
              kind: this.weaponKey, speed: sk.speed, damage: sk.damage, radius: 0.12,
              direction: this.facing, angleOffset: angle, homing: false
            });
          }});
        }
        break;
      }
      case 'boomerang': {
        world.spawnBoomerang(this, sk);
        break;
      }
      case 'aoe': {
        world.aoeStrike(this, sk);
        break;
      }
      case 'grab': {
        this.dashTime = 0.2; this.dashDir = this.facing; this.dashSpeed = sk.range / 0.2;
        this.actionLock = 0.35;
        this.pendingHits.push({ timer: 0.2, action: () => world.grabStrike(this, sk) });
        break;
      }
      case 'buff': {
        this.shieldTime = sk.duration;
        this.damageReduction = sk.damageReduction;
        this.actionLock = 0.2;
        world.aoeStrike(this, { radius: sk.radius, damage: 0, knock: sk.knock });
        break;
      }
      case 'teleport': {
        this.x += this.facing * sk.distance;
        this.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, this.x));
        this.actionLock = 0.15;
        world.spawnEffect(this.x, this.y + 0.6, this.weapon.color);
        break;
      }
      case 'bomb': {
        world.spawnBomb(this, sk);
        break;
      }
      case 'aoe_slow': {
        this.actionLock = 0.2;
        world.aoeSlow(this, sk);
        break;
      }
      case 'dash_projectile': {
        this.dashTime = 0.15; this.dashDir = this.facing; this.dashSpeed = sk.range / 0.15;
        this.actionLock = 0.3;
        this.pendingHits.push({ timer: 0.12, action: () => {
          world.spawnProjectile(this, { kind: this.weaponKey, speed: sk.speed, damage: sk.damage, radius: 0.25, direction: this.facing, homing: false });
        }});
        break;
      }
      case 'projectile': {
        world.spawnProjectile(this, { kind: this.weaponKey, speed: sk.speed, damage: sk.damage, radius: sk.radius, direction: this.facing, homing: false, paralyze: sk.paralyze });
        break;
      }
    }
  }

  takeDamage(amount, knockX = 0, knockY = 0) {
    if (!this.alive || this.invuln > 0) return;
    if (this.shieldTime > 0) amount *= (1 - this.damageReduction);
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = 0.2;
    this.vx += knockX;
    this.vy += knockY;
    if (knockY > 0 || knockY < 0) this.onGround = false;
    this.stickman.flashHurt();
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
  }

  applySlow(factor, duration) {
    this.slowFactor = factor;
    this.slowTime = Math.max(this.slowTime, duration);
  }

  applyParalyze(duration) {
    this.paralyzeTime = Math.max(this.paralyzeTime, duration);
  }

  update(dt, world) {
    // 冷却递减
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.actionLock = Math.max(0, this.actionLock - dt);
    this.slowTime = Math.max(0, this.slowTime - dt);
    this.paralyzeTime = Math.max(0, this.paralyzeTime - dt);
    if (this.shieldTime > 0) {
      this.shieldTime -= dt;
      if (this.shieldTime <= 0) this.damageReduction = 0;
    }

    // 处理延时技能
    for (let i = this.pendingHits.length - 1; i >= 0; i--) {
      this.pendingHits[i].timer -= dt;
      if (this.pendingHits[i].timer <= 0) {
        this.pendingHits[i].action();
        this.pendingHits.splice(i, 1);
      }
    }

    // 物理
    if (!this.onGround) this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // 地面碰撞
    if (this.y <= GROUND_Y) {
      this.y = GROUND_Y;
      this.vy = 0;
      this.onGround = true;
      if (this.dashTime <= 0) this.vx *= 0.7;
    }
    // 边界
    if (this.x < -ARENA_HALF) { this.x = -ARENA_HALF; this.vx = 0; }
    if (this.x > ARENA_HALF) { this.x = ARENA_HALF; this.vx = 0; }

    // 摩擦（非冲刺、在地面时）
    if (this.onGround && this.dashTime <= 0) this.vx *= 0.85;

    // 更新模型
    this.stickman.update(dt, {
      moving: Math.abs(this.vx) > 0.5,
      grounded: this.onGround
    });
    this.syncMesh();

    // 护盾视觉
    if (this.shieldTime > 0 && !this.buffVisual) {
      this.buffVisual = world.makeShieldVisual(this);
    } else if (this.shieldTime <= 0 && this.buffVisual) {
      world.removeShieldVisual(this.buffVisual);
      this.buffVisual = null;
    }
  }

  getSkillCdRatio() {
    return this.skillCd / this.skillCdMax;
  }
}
