// 输入管理：支持自定义键位，键位存 localStorage
const STORAGE_KEY = 'stickman_duel_keys_v1';

export const DEFAULT_KEYS = {
  1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', attack: 'KeyF', skill: 'KeyG', dash: 'KeyS' },
  2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', attack: 'Numpad1', skill: 'Numpad2', dash: 'ArrowDown' }
};

// 键位显示友好名
export function keyLabel(code) {
  if (!code) return '-';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  if (code.startsWith('Arrow')) return { ArrowLeft:'←', ArrowRight:'→', ArrowUp:'↑', ArrowDown:'↓' }[code] || code;
  return code;
}

export class InputManager {
  constructor() {
    this.keys = this.loadKeys();
    this.down = new Set();       // 当前按下的 code
    this.pressed = new Set();    // 本帧新按下
  }
  loadKeys() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        // 合并默认（防止缺字段）
        return {
          1: { ...DEFAULT_KEYS[1], ...(obj[1] || {}) },
          2: { ...DEFAULT_KEYS[2], ...(obj[2] || {}) }
        };
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULT_KEYS));
  }
  saveKeys() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.keys)); } catch (e) {} }
  resetKeys() { this.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); this.saveKeys(); }

  // 绑定全局监听
  attach() {
    window.addEventListener('keydown', (e) => {
      // 避免输入框/按键录制干扰
      if (e.target.tagName === 'INPUT') return;
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      // 阻止方向键/空格滚动
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });
    window.addEventListener('blur', () => { this.down.clear(); });
  }

  isDown(player, action) { return this.down.has(this.keys[player][action]); }
  wasPressed(player, action) { return this.pressed.has(this.keys[player][action]); }
  clearFrame() { this.pressed.clear(); }

  // 由某个玩家输入生成状态对象
  getPlayerState(player) {
    const k = this.keys[player];
    return {
      left: this.down.has(k.left),
      right: this.down.has(k.right),
      jump: this.down.has(k.jump),
      attack: this.down.has(k.attack),
      skill: this.pressed.has(k.skill) || this.down.has(k.skill),
      dash: this.down.has(k.dash)
    };
  }
}
