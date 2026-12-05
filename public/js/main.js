import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER } from './weapons.js';
import { Fighter, ARENA_HALF } from './fighter.js';
import { AIController } from './ai.js';
import { InputManager, keyLabel } from './input.js';
import { buildProjectileMesh } from './weaponModels.js';

// ---------------- 简单音效 ----------------
class Sfx {
  constructor() { this.ctx = null; }
  ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){} } }
  beep(freq, dur=0.08, type='square', vol=0.08) {
    this.ensure(); if (!this.ctx) return;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g); g.connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + dur);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
  }
  attack() { this.beep(320, 0.06, 'square', 0.05); }
  skill() { this.beep(520, 0.12, 'sawtooth', 0.07); }
  hit() { this.beep(150, 0.08, 'square', 0.09); }
  explode() { this.beep(80, 0.2, 'sawtooth', 0.12); }
}
const sfx = new Sfx();

// ---------------- 场景 / 世界 ----------------
class Game {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0e14);
    this.scene.fog = new THREE.Fog(0x0a0e14, 30, 70);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth/window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 5.5, 30);
    this.camera.lookAt(0, 4, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 灯光
    const amb = new THREE.AmbientLight(0x8899bb, 0.6);
    this.scene.add(amb);
    const dir = new THREE.DirectionalLight(0xffffff, 1.2);
    dir.position.set(8, 20, 12);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.left = -25; dir.shadow.camera.right = 25;
    dir.shadow.camera.top = 20; dir.shadow.camera.bottom = -5;
    this.scene.add(dir);
    const rim = new THREE.PointLight(0x4cc9f0, 40, 60);
    rim.position.set(-15, 10, 5);
    this.scene.add(rim);

    this.buildArena();

    // 战斗对象
    this.fighters = [];
    this.projectiles = [];
    this.effects = [];
    this.shieldVisuals = [];
    this.running = false;
    this.paused = false;
    this.mode = null;
    this.ai = null;
    this.time = 0;
    this.onGameOver = null;

    this.clock = new THREE.Clock();
    window.addEventListener('resize', () => this.onResize());
    this.animate();
  }

  buildArena() {
    // 地面
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a2433, roughness: 0.9 });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF*2 + 4, 1, 8), groundMat);
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 地面网格线
    const grid = new THREE.GridHelper(ARENA_HALF*2 + 4, 22, 0x2a3f5a, 0x18232f);
    grid.position.y = 0.01;
    this.scene.add(grid);

    // 背景墙
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x101826, roughness: 1 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF*2 + 4, 16, 1), wallMat);
    backWall.position.set(0, 8, -5);
    this.scene.add(backWall);

    // 侧边界光柱
    for (const sx of [-ARENA_HALF, ARENA_HALF]) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 16, 8),
        new THREE.MeshStandardMaterial({ color: 0x4cc9f0, emissive: 0x4cc9f0, emissiveIntensity: 0.8 })
      );
      pillar.position.set(sx, 8, 0);
      this.scene.add(pillar);
    }
  }

  clearMatch() {
    for (const f of this.fighters) { this.scene.remove(f.stickman.root); this.scene.remove(f.stickman.root); }
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    for (const e of this.effects) this.scene.remove(e.mesh);
    for (const s of this.shieldVisuals) this.scene.remove(s);
    this.fighters = [];
    this.projectiles = [];
    this.effects = [];
    this.shieldVisuals = [];
  }

  startMatch(mode, p1Weapon, p2Weapon) {
    this.clearMatch();
    this.mode = mode;
    this.time = 0;

    const f1 = new Fighter('p1', p1Weapon, 0x2b6cff, { x: -6, facing: 1 });
    const f2 = new Fighter('p2', p2Weapon, 0xff4d6d, { x: 6, facing: -1 });
    this.fighters = [f1, f2];
    this.scene.add(f1.stickman.root);
    this.scene.add(f2.stickman.root);

    this.ai = (mode === 'bot') ? new AIController(f2, f1, 'normal') : null;
    this.running = true;
    this.paused = false;
    this.over = false;
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ===== 战斗世界 API（被 Fighter 调用）=====
  playAttackSound() { sfx.attack(); }
  playSkillSound() { sfx.skill(); }

  meleeStrike(attacker, opts) {
    const target = this.fighters.find(f => f !== attacker);
    if (!target || !target.alive) return;
    const dx = target.x - attacker.x;
    const dist = Math.abs(dx);
    const dir = Math.sign(dx) || attacker.facing;
    if (dir !== attacker.facing) return; // 必须面向目标
    if (dist > (opts.range || 2)) return;
    if (Math.abs(target.y - attacker.y) > 2.2) return;
    const knock = (opts.knock || 2);
    target.takeDamage(opts.damage || 8, dir * knock, knock * 0.4);
    sfx.hit();
    this.spawnEffect(target.x, target.y + 1.2, 0xffdd44, 0.25);
  }

  spawnProjectile(owner, opts) {
    const target = this.fighters.find(f => f !== owner);
    const angle = (opts.angleOffset || 0);
    const dir = opts.direction;
    const vx = Math.cos(angle) * opts.speed * dir;
    const vy = Math.sin(angle) * opts.speed * dir;
    const mesh = buildProjectileMesh(opts.kind, owner.weapon.color);
    const x = owner.x + owner.facing * 0.7;
    const y = owner.y + 1.3;
    mesh.position.set(x, y, 0);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh, x, y, vx, vy, damage: opts.damage, radius: opts.radius || 0.15,
      owner, homing: opts.homing, target, life: 2.5, kind: opts.kind,
      paralyze: opts.paralyze || 0, isBomb: false, isBoomerang: false
    });
  }

  spawnBoomerang(owner, opts) {
    const mesh = buildProjectileMesh('boomerang', owner.weapon.color);
    const x = owner.x + owner.facing * 0.7;
    const y = owner.y + 1.3;
    mesh.position.set(x, y, 0);
    this.scene.add(mesh);
    const dir = owner.facing;
    this.projectiles.push({
      mesh, x, y, vx: opts.speed * dir, vy: 0, damage: opts.damage, radius: opts.radius || 0.3,
      owner, homing: false, target: null, life: 2.2, kind: 'boomerang',
      paralyze: 0, isBomb: false, isBoomerang: true, hitSet: new Set(),
      maxRange: opts.range || 8, traveled: 0, dir, returning: false
    });
  }

  spawnBomb(owner, opts) {
    const mesh = buildProjectileMesh('bomb', 0x222222);
    const x = owner.x + owner.facing * 0.7;
    const y = owner.y + 1.4;
    mesh.position.set(x, y, 0);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh, x, y, vx: opts.speed * owner.facing, vy: 6, damage: opts.damage,
      radius: opts.radius || 0.6, owner, homing: false, target: null, life: 2.5,
      kind: 'bomb', paralyze: 0, isBomb: true, isBoomerang: false,
      blastRadius: opts.blastRadius || 2, knock: opts.knock || 5, gravity: -30
    });
  }

  aoeStrike(owner, opts) {
    const target = this.fighters.find(f => f !== owner);
    this.spawnEffect(owner.x, owner.y + 1, 0xffaa00, 0.5);
    if (!target || !target.alive) return;
    if (Math.abs(target.x - owner.x) <= opts.radius) {
      const dir = Math.sign(target.x - owner.x) || owner.facing;
      target.takeDamage(opts.damage || 0, dir * (opts.knock || 4), (opts.knock || 4) * 0.5);
      if (opts.damage > 0) sfx.hit();
    }
  }

  grabStrike(owner, opts) {
    const target = this.fighters.find(f => f !== owner);
    this.spawnEffect(owner.x, owner.y + 1, 0x999999, 0.3);
    if (!target || !target.alive) return;
    const dx = target.x - owner.x;
    if (Math.abs(dx) <= opts.range && Math.sign(dx) === owner.facing) {
      target.takeDamage(opts.damage, owner.facing * 3, 2);
      if (opts.pull) { target.x -= owner.facing * 2; target.vx = -owner.facing * 5; }
    }
  }

  aoeSlow(owner, opts) {
    const target = this.fighters.find(f => f !== owner);
    this.spawnEffect(owner.x, owner.y + 1, 0xcc44aa, 0.6, opts.radius);
    if (target && target.alive && Math.abs(target.x - owner.x) <= opts.radius) {
      target.applySlow(opts.slow, opts.duration);
      if (opts.damage) target.takeDamage(opts.damage, 0, 0);
    }
  }

  makeShieldVisual(fighter) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.25, emissive: 0x4cc9f0, emissiveIntensity: 0.4 })
    );
    this.scene.add(mesh);
    this.shieldVisuals.push(mesh);
    mesh.userData.fighter = fighter;
    return mesh;
  }
  removeShieldVisual(mesh) {
    this.scene.remove(mesh);
    const i = this.shieldVisuals.indexOf(mesh);
    if (i >= 0) this.shieldVisuals.splice(i, 1);
  }

  spawnEffect(x, y, color, size = 0.3, radiusOverride = null) {
    const r = radiusOverride || size;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 10),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 })
    );
    mesh.position.set(x, y, 0);
    this.scene.add(mesh);
    this.effects.push({ mesh, life: 0.35, maxLife: 0.35 });
  }

  // ===== 每帧更新 =====
  update(dt, input, remoteInput) {
    if (!this.running || this.paused || this.over) return;
    if (this.mode === "lan-client") return; // 客户端纯渲染，物理由主机权威
    if (this.mode === "lan-client") return; // 客户端纯渲染，物理由主机权威
    this.time += dt;

    const [f1, f2] = this.fighters;

    // 收集输入
    let in1 = { left:false,right:false,jump:false,attack:false,skill:false,dash:false };
    let in2 = { left:false,right:false,jump:false,attack:false,skill:false,dash:false };

    if (this.mode === 'bot') {
      in1 = input.getPlayerState(1);
      in2 = this.ai.getInput(dt);
    } else if (this.mode === 'local') {
      in1 = input.getPlayerState(1);
      in2 = input.getPlayerState(2);
    } else if (this.mode === 'lan-host') {
      in1 = input.getPlayerState(1);
      in2 = remoteInput || in2;
    } else if (this.mode === 'lan-client') {
      in1 = remoteInput || in1; // 客户端只渲染，输入已发给主机
    }

    if (f1.alive) f1.applyInput(in1, dt, this);
    if (f2.alive) f2.applyInput(in2, dt, this);

    f1.update(dt, this);
    f2.update(dt, this);

    // 角色间碰撞（简单推开）
    this.resolveFighterCollision(f1, f2);

    // 投射物
    this.updateProjectiles(dt);

    // 特效
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      e.mesh.material.opacity = Math.max(0, e.life / e.maxLife) * 0.8;
      e.mesh.scale.multiplyScalar(1 + dt * 2);
      if (e.life <= 0) { this.scene.remove(e.mesh); this.effects.splice(i, 1); }
    }

    // 护盾跟随
    for (const s of this.shieldVisuals) {
      const f = s.userData.fighter;
      s.position.set(f.x, f.y + 1.05, 0);
      s.rotation.y += dt * 2;
    }

    // 胜负
    if (!this.over && (f1.hp <= 0 || f2.hp <= 0)) {
      this.over = true;
      this.running = false;
      let winner = null;
      if (f1.hp <= 0 && f2.hp <= 0) winner = 'draw';
      else if (f1.hp <= 0) winner = 'p2';
      else winner = 'p1';
      this.onGameOver?.(winner);
    }
  }

  resolveFighterCollision(f1, f2) {
    const dx = f2.x - f1.x;
    const minDist = 1.0;
    if (Math.abs(dx) < minDist && Math.abs(f1.y - f2.y) < 1.5) {
      const overlap = (minDist - Math.abs(dx)) * 0.5;
      const s = Math.sign(dx) || 1;
      f1.x -= s * overlap; f2.x += s * overlap;
      f1.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, f1.x));
      f2.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, f2.x));
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // 追踪弹
      if (p.homing && p.target && p.target.alive) {
        const tx = p.target.x - p.x;
        const ty = (p.target.y + 1.1) - p.y;
        const len = Math.hypot(tx, ty) || 1;
        const sp = Math.hypot(p.vx, p.vy) || 1;
        p.vx = (tx/len) * sp;
        p.vy = (ty/len) * sp;
      }

      // 重力（炸弹）
      if (p.gravity) p.vy += p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // 回旋镖返程
      if (p.isBoomerang) {
        p.traveled += Math.abs(p.vx) * dt;
        if (!p.returning && p.traveled >= p.maxRange) { p.returning = true; }
        if (p.returning && p.owner) {
          const bx = p.owner.x - p.x, by = (p.owner.y + 1.2) - p.y;
          const bl = Math.hypot(bx, by) || 1;
          p.vx = (bx/bl) * 14; p.vy = (by/bl) * 14;
          if (bl < 0.6) { p.life = 0; }
        }
        p.mesh.rotation.z += dt * 20;
      }

      p.mesh.position.set(p.x, p.y, 0);
      if (p.kind !== 'boomerang' && p.kind !== 'bomb') {
        p.mesh.rotation.z = Math.atan2(p.vy, p.vx);
      }

      // 地面/越界
      if (p.y < 0.2 || p.x < -ARENA_HALF - 2 || p.x > ARENA_HALF + 2 || p.life <= 0) {
        if (p.isBomb) this.explodeBomb(p);
        this.scene.remove(p.mesh); this.projectiles.splice(i, 1); continue;
      }

      // 命中对手
      const target = this.fighters.find(f => f !== p.owner);
      if (target && target.alive) {
        const cx = target.x, cy = target.y + 1.05;
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < (p.radius + 0.5)) {
          if (p.isBomb) { this.explodeBomb(p); this.scene.remove(p.mesh); this.projectiles.splice(i,1); continue; }
          if (p.isBoomerang) {
            if (!p.hitSet.has(target.id)) {
              p.hitSet.add(target.id);
              const dir = Math.sign(p.vx) || 1;
              target.takeDamage(p.damage, dir * 2, 1);
              sfx.hit();
              this.spawnEffect(p.x, p.y, 0xcc8833, 0.25);
            }
          } else {
            const dir = Math.sign(p.vx) || p.owner.facing;
            target.takeDamage(p.damage, dir * 2, 1.5);
            if (p.paralyze) target.applyParalyze(p.paralyze);
            sfx.hit();
            this.spawnEffect(p.x, p.y, 0xffdd44, 0.25);
            this.scene.remove(p.mesh); this.projectiles.splice(i, 1); continue;
          }
        }
      }
    }
  }

  explodeBomb(p) {
    sfx.explode();
    this.spawnEffect(p.x, p.y, 0xff6600, p.blastRadius || 2, p.blastRadius || 2);
    const target = this.fighters.find(f => f !== p.owner);
    if (target && target.alive) {
      const d = Math.abs(target.x - p.x);
      if (d <= (p.blastRadius || 2)) {
        const dir = Math.sign(target.x - p.x) || 1;
        target.takeDamage(p.damage, dir * (p.knock || 5), (p.knock || 5) * 0.6);
      }
    }
  }

  // 串行化状态（用于局域网）
  serializeState() {
    const [f1, f2] = this.fighters;
    const pack = (f) => ({
      x: +f.x.toFixed(3), y: +f.y.toFixed(3), hp: +f.hp.toFixed(1),
      facing: f.facing, alive: f.alive, weaponKey: f.weaponKey,
      skillCd: +f.skillCd.toFixed(2), attackCd: +f.attackCd.toFixed(2)
    });
    return {
      type: 'state',
      p1: pack(f1), p2: pack(f2),
      projectiles: this.projectiles.map(p => ({
        kind: p.kind, x: +p.x.toFixed(2), y: +p.y.toFixed(2)
      })),
      over: this.over
    };
  }

  // 客户端渲染远端状态
  applyRemoteState(s) {
    if (!this.fighters[0]) return;
    const applyF = (f, data) => {
      if (!data) return;
      f.x = data.x; f.y = data.y; f.hp = data.hp; f.facing = data.facing; f.alive = data.alive;
      f.skillCd = data.skillCd; f.attackCd = data.attackCd;
      f.syncMesh();
      f.stickman.update(0.016, { moving: false, grounded: true });
    };
    // 客户端本地控制的是 p2（第二个玩家）
    applyF(this.fighters[0], s.p1);
    applyF(this.fighters[1], s.p2);

    // 同步投射物：简单重建
    while (this.projectiles.length) { this.scene.remove(this.projectiles[0].mesh); this.projectiles.shift(); }
    for (const pr of s.projectiles) {
      const mesh = buildProjectileMesh(pr.kind, 0xffffff);
      mesh.position.set(pr.x, pr.y, 0);
      this.scene.add(mesh);
      this.projectiles.push({ mesh, x: pr.x, y: pr.y, isRemoteOnly: true });
    }
    // 结束判定（主机权威 over 标志）
    if (s.over && !this.over) {
      this.over = true; this.running = false;
      let winner = "draw";
      if (s.p1 && s.p2) {
        if (s.p1.hp <= 0 && s.p2.hp > 0) winner = "p2";
        else if (s.p2.hp <= 0 && s.p1.hp > 0) winner = "p1";
      }
      this.onGameOver?.(winner);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.running && !this.paused) {
      this.update(dt, window.__input, window.__remoteInput);
      window.__input?.clearFrame();
    }
    this.renderer.render(this.scene, this.camera);
  }
}

// ---------------- UI 应用逻辑 ----------------
class App {
  constructor() {
    this.input = new InputManager();
    this.input.attach();
    window.__input = this.input;

    this.game = new Game(document.getElementById('game-container'));
    this.mode = null;
    this.p1Weapon = null;
    this.p2Weapon = null;
    this.pickStage = 'p1';
    this.ws = null;
    this.lanRole = null;
    this.lanCode = null;
    this.remoteInput = null;
    this.wsSendTimer = 0;

    this.bindMenu();
    this.buildWeaponCards();
    this.bindSettings();
    this.bindHud();
    this.bindLan();
    this.bindPause();

    this.game.onGameOver = (winner) => this.showResult(winner);

    // 局域网消息定时发送
    setInterval(() => this.lanTick(), 33);
  }

  // ---------- 菜单 ----------
  bindMenu() {
    document.querySelectorAll('#menu .btn[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        if (mode === 'lan') { this.openLanPanel(); return; }
        this.mode = mode;
        this.openWeaponSelect(mode === 'bot' ? 'p1' : 'p1');
      });
    });
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettings());
  }

  hideAllOverlays() {
    ['menu','lan-panel','weapon-select','settings','result','pause-panel'].forEach(id => {
      document.getElementById(id).classList.add('hidden');
    });
    document.getElementById('hud').classList.add('hidden');
  }

  openMenu() {
    this.hideAllOverlays();
    document.getElementById('menu').classList.remove('hidden');
    this.game.clearMatch();
    this.game.running = false;
    this.mode = null;
  }

  // ---------- 武器选择 ----------
  buildWeaponCards() {
    const wrap = document.getElementById('weapon-cards');
    wrap.innerHTML = '';
    for (const key of WEAPON_ORDER) {
      const w = WEAPONS[key];
      const card = document.createElement('div');
      card.className = 'weapon-card';
      card.dataset.key = key;
      card.innerHTML = `<div class="wc-icon">${w.icon}</div><div class="wc-name">${w.name}</div><div class="wc-sub">${w.sub}</div>`;
      card.addEventListener('click', () => this.selectWeapon(key));
      card.addEventListener('mouseenter', () => {
        document.getElementById('weapon-detail').innerHTML =
          `<b>${w.name}</b> — ${w.desc}<br>技能【${w.skill.name}】冷却 ${w.skill.cooldown}s`;
      });
      wrap.appendChild(card);
    }
  }

  openWeaponSelect(stage) {
    this.hideAllOverlays();
    this.pickStage = stage;
    document.getElementById('weapon-select').classList.remove('hidden');
    const title = document.getElementById('weapon-title');
    const startBtn = document.getElementById('btn-weapon-start');
    startBtn.disabled = true;
    document.querySelectorAll('.weapon-card').forEach(c => c.classList.remove('selected'));
    document.getElementById('weapon-detail').innerHTML = '';

    if (this.mode === 'bot') title.textContent = '选择你的武器（P1）';
    else if (this.mode === 'local') title.textContent = stage === 'p1' ? '玩家1 选择武器' : '玩家2 选择武器';
    else if (this.mode === 'lan-host') title.textContent = '选择你的武器（P1）';
    else if (this.mode === 'lan-client') title.textContent = '选择你的武器（P2）';
  }

  selectWeapon(key) {
    document.querySelectorAll('.weapon-card').forEach(c => c.classList.toggle('selected', c.dataset.key === key));
    const w = WEAPONS[key];
    document.getElementById('weapon-detail').innerHTML =
      `<b>${w.name}</b> — ${w.desc}<br>技能【${w.skill.name}】冷却 ${w.skill.cooldown}s`;

    if (this.pickStage === 'p1') this.p1Weapon = key;
    else this.p2Weapon = key;

    document.getElementById('btn-weapon-start').disabled = false;
  }

  bindWeaponButtons() {
    document.getElementById('btn-weapon-back').addEventListener('click', () => {
      if (this.mode === 'lan-host' || this.mode === 'lan-client') { this.openLanPanel(); return; }
      this.openMenu();
    });
    document.getElementById('btn-weapon-start').addEventListener('click', () => this.onWeaponStart());
  }

  onWeaponStart() {
    if (this.mode === 'bot') {
      // P2 随机武器
      const keys = WEAPON_ORDER.filter(k => k !== this.p1Weapon);
      this.p2Weapon = keys[Math.floor(Math.random() * keys.length)];
      this.beginMatch();
    } else if (this.mode === 'local') {
      if (this.pickStage === 'p1') { this.openWeaponSelect('p2'); }
      else { this.beginMatch(); }
    } else if (this.mode === 'lan-host') {
      if (!this.p2Weapon) this.p2Weapon = 'sword';
      this.beginMatch();
    } else if (this.mode === 'lan-client') {
      // 通知主机自己的武器选择
      this.sendWS({ type: 'control', action: 'weapon', weapon: this.p1Weapon });
      document.getElementById('weapon-select').classList.add('hidden');
      document.getElementById('lan-status').textContent = '等待主机开始...';
      // 客户端停留在等待，主机开始后收到 start
    }
  }

  beginMatch() {
    this.hideAllOverlays();
    document.getElementById('hud').classList.remove('hidden');
    if (this.mode === 'lan-client') {
      // 客户端用 p2 作为本地玩家；等待 start 消息触发
      this.game.startMatch('lan-client', this.p2Weapon || 'sword', this.p1Weapon);
    } else if (this.mode === 'lan-host') {
      this.game.startMatch('lan-host', this.p1Weapon, this.p2Weapon);
    } else {
      this.game.startMatch(this.mode, this.p1Weapon, this.p2Weapon);
    }
    this.updateHudLabels();
    this.sendWS({ type: 'control', action: 'start', p1Weapon: this.p1Weapon, p2Weapon: this.p2Weapon, hostWeapon: this.p1Weapon });
    // 主机若已开始，广播
    if (this.mode === 'lan-host') {
      this.sendWS({ type: 'control', action: 'start', p1Weapon: this.p1Weapon, p2Weapon: this.p2Weapon });
    }
  }

  updateHudLabels() {
    const [f1, f2] = this.game.fighters;
    if (!f1) return;
    document.getElementById('p1-weapon').textContent = `${f1.weapon.icon} ${f1.weapon.name} · 技能【${f1.weapon.skill.name}】`;
    document.getElementById('p2-weapon').textContent = `${f2.weapon.icon} ${f2.weapon.name} · 技能【${f2.weapon.skill.name}】`;
    document.getElementById('p1-name').textContent = this.mode === 'bot' ? '你 (P1)' : '玩家1';
    document.getElementById('p2-name').textContent = this.mode === 'bot' ? '人机 (P2)' : '玩家2';
  }

  // ---------- HUD 更新 ----------
  bindHud() {
    this.hudInterval = setInterval(() => this.updateHud(), 100);
  }

  updateHud() {
    if (!this.game.running && !this.game.over) return;
    const [f1, f2] = this.game.fighters;
    if (!f1 || !f2) return;
    const setHp = (id, f) => {
      const el = document.getElementById(id);
      const pct = Math.max(0, f.hp) / f.maxHp * 100;
      el.style.width = pct + '%';
      el.classList.toggle('mid', pct <= 60 && pct > 30);
      el.classList.toggle('low', pct <= 30);
    };
    setHp('p1-hp', f1); setHp('p2-hp', f2);
    const cdText = (f) => f.skillCd > 0.05 ? `技能冷却 ${f.skillCd.toFixed(1)}s` : '技能就绪 ✓';
    document.getElementById('p1-cd').textContent = cdText(f1);
    document.getElementById('p2-cd').textContent = cdText(f2);
  }

  // ---------- 结算 ----------
  showResult(winner) {
    document.getElementById('hud').classList.add('hidden');
    const title = document.getElementById('result-title');
    if (winner === 'draw') title.textContent = '平局！';
    else if (winner === 'p1') title.textContent = this.mode === 'bot' ? '你赢了！🏆' : '玩家1 胜利！🏆';
    else title.textContent = this.mode === 'bot' ? '人机获胜...' : '玩家2 胜利！🏆';
    document.getElementById('result').classList.remove('hidden');
    document.getElementById('btn-rematch').onclick = () => {
      document.getElementById('result').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      this.beginMatch();
    };
    document.getElementById('btn-to-menu').onclick = () => this.openMenu();
  }

  // ---------- 暂停 ----------
  bindPause() {
    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-resume').addEventListener('click', () => this.togglePause(false));
    document.getElementById('btn-quit').addEventListener('click', () => { this.togglePause(false); this.openMenu(); });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.game.running) this.togglePause();
    });
  }
  togglePause(force) {
    if (!this.game.running && force !== false) return;
    this.game.paused = force !== undefined ? force : !this.game.paused;
    document.getElementById('pause-panel').classList.toggle('hidden', !this.game.paused);
  }

  // ---------- 键位设置 ----------
  bindSettings() {
    this.listeningRow = null;
    document.querySelectorAll('.key-row').forEach(row => {
      const player = row.dataset.player;
      const action = row.dataset.action;
      const btn = row.querySelector('.key-btn');
      btn.textContent = keyLabel(this.input.keys[player][action]);
      btn.addEventListener('click', () => this.listenForKey(player, action, btn));
    });

    document.getElementById('btn-settings-back').addEventListener('click', () => {
      this.input.saveKeys();
      document.getElementById('settings').classList.add('hidden');
      document.getElementById('menu').classList.remove('hidden');
      this.refreshKeyLabels();
    });
    document.getElementById('btn-settings-reset').addEventListener('click', () => {
      this.input.resetKeys();
      this.refreshKeyLabels();
    });
    this.bindWeaponButtons();
  }

  refreshKeyLabels() {
    document.querySelectorAll('.key-row').forEach(row => {
      const player = row.dataset.player;
      const action = row.dataset.action;
      row.querySelector('.key-btn').textContent = keyLabel(this.input.keys[player][action]);
    });
  }

  listenForKey(player, action, btn) {
    if (this.listeningRow) { this.listeningRow.classList.remove('listening'); }
    this.listeningRow = btn;
    btn.classList.add('listening');
    btn.textContent = '按键...';
    const handler = (e) => {
      e.preventDefault();
      if (e.code === 'Escape') { btn.textContent = keyLabel(this.input.keys[player][action]); btn.classList.remove('listening'); this.listeningRow = null; window.removeEventListener('keydown', handler, true); return; }
      // 冲突检查
      const conflict = this.findConflict(player, action, e.code);
      if (conflict) { alert(`按键 ${keyLabel(e.code)} 已被「${conflict}」占用`); return; }
      this.input.keys[player][action] = e.code;
      btn.textContent = keyLabel(e.code);
      btn.classList.remove('listening');
      this.listeningRow = null;
      window.removeEventListener('keydown', handler, true);
    };
    setTimeout(() => window.addEventListener('keydown', handler, true), 50);
  }

  findConflict(player, action, code) {
    const labels = { left:'左移动', right:'右移动', jump:'跳跃', attack:'攻击', skill:'技能', dash:'冲刺' };
    for (const p of ['1','2']) {
      for (const a of Object.keys(this.input.keys[p])) {
        if (p === player && a === action) continue;
        if (this.input.keys[p][a] === code) return `玩家${p}·${labels[a]}`;
      }
    }
    return null;
  }

  openSettings() {
    this.hideAllOverlays();
    document.getElementById('settings').classList.remove('hidden');
    this.refreshKeyLabels();
  }

  // ---------- 局域网 ----------
  bindLan() {
    document.getElementById('btn-lan-back').addEventListener('click', () => this.closeLan());
    document.getElementById('btn-create-room').addEventListener('click', () => this.createRoom());
    document.getElementById('btn-join-room').addEventListener('click', () => this.joinRoom());
  }

  openLanPanel() {
    this.hideAllOverlays();
    document.getElementById('lan-panel').classList.remove('hidden');
    document.getElementById('lan-status').textContent = '';
    document.getElementById('room-code-display').textContent = '';
    this.connectWS(() => {});
  }

  closeLan() {
    this.openMenu();
  }

  connectWS(onOpen) {
    if (this.ws && this.ws.readyState === 1) { onOpen(); return; }
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${location.host}`;
    this.ws = new WebSocket(url);
    this.ws.onopen = () => { onOpen(); };
    this.ws.onmessage = (ev) => this.handleWS(JSON.parse(ev.data));
    this.ws.onclose = () => { this.setLanStatus('连接已断开', 'error'); };
    this.ws.onerror = () => { this.setLanStatus('连接失败', 'error'); };
  }

  createRoom() {
    this.connectWS(() => {
      this.ws.send(JSON.stringify({ type: 'create' }));
    });
  }
  joinRoom() {
    const code = document.getElementById('join-code').value.trim();
    if (!/^\d{4}$/.test(code)) { this.setLanStatus('请输入4位数字房间码', 'error'); return; }
    this.connectWS(() => {
      this.ws.send(JSON.stringify({ type: 'join', code }));
    });
  }

  handleWS(msg) {
    if (msg.type === 'created') {
      this.lanRole = 'host';
      this.lanCode = msg.code;
      document.getElementById('room-code-display').textContent = '房间码: ' + msg.code;
      this.setLanStatus('房间已创建，等待对手加入（局域网内其他设备用此房间码加入）', 'ok');
    } else if (msg.type === 'joined') {
      this.lanRole = 'client';
      this.lanCode = msg.code;
      this.setLanStatus('已加入房间 ' + msg.code + '，等待主机开始', 'ok');
      this.mode = 'lan-client';
      this.openWeaponSelect('p1');
    } else if (msg.type === 'peer-joined') {
      this.setLanStatus('对手已加入！请选择武器并开始', 'ok');
      if (this.lanRole === 'host') {
        this.mode = 'lan-host';
        this.openWeaponSelect('p1');
      }
    } else if (msg.type === 'error') {
      this.setLanStatus(msg.message, 'error');
    } else if (msg.type === 'peer-left') {
      this.setLanStatus('对手已离开', 'error');
    } else if (msg.type === 'control') {
      if (msg.action === 'weapon' && this.lanRole === 'host') {
        this.p2Weapon = msg.weapon || 'sword';
        this.setLanStatus('对手已选择武器：' + (WEAPONS[this.p2Weapon]?.name || ''), 'ok');
      } else if (msg.action === 'start' && this.lanRole === 'client') {
        // 主机开始：用 hostWeapon 作为 p1, 自己(p1Weapon)作为 p2
        this.p2Weapon = msg.p2Weapon; // 自己的武器（主机视角的 p2）
        this.hideAllOverlays();
        document.getElementById('hud').classList.remove('hidden');
        this.game.startMatch('lan-client', msg.p1Weapon, msg.p2Weapon);
        this.updateHudLabels();
      }
    } else if (msg.type === 'state' && this.lanRole === 'client') {
      this.game.applyRemoteState(msg);
      this.updateHud();
      if (msg.over && !this._shownOver) { this._shownOver = true; }
    }
  }

  lanTick() {
    if (!this.ws || this.ws.readyState !== 1) return;
    if (this.lanRole === 'host' && this.game.running) {
      this.ws.send(JSON.stringify(this.game.serializeState()));
    } else if (this.lanRole === 'client' && this.game.running) {
      // 发送本地输入（客户端本地玩家是 p2）
      const st = this.input.getPlayerState(2);
      this.ws.send(JSON.stringify({ type: 'input', input: st }));
      this.input.clearFrame();
    }
  }

  sendWS(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  setLanStatus(text, cls) {
    const el = document.getElementById('lan-status');
    el.textContent = text;
    el.className = 'lan-status' + (cls ? ' ' + cls : '');
  }
}

// 启动
window.addEventListener('DOMContentLoaded', () => {
  window.__app = new App();
  // 处理客户端收到的远端输入：将远程 input 注入 game（在 handleWS 中已在 lanTick 处理）
  // 主机接收客户端输入
  const app = window.__app;
  const origHandle = app.handleWS.bind(app);
  app.handleWS = (msg) => {
    if (msg.type === 'input' && app.lanRole === 'host') {
      window.__remoteInput = msg.input;
      return;
    }
    origHandle(msg);
  };
});
