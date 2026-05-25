/**
 * ════════════════════════════════════════════════════════════
 * METACORE — JavaScript Core System
 * Arquitetura: POO + Módulos + LocalStorage + IA Integrada
 * ════════════════════════════════════════════════════════════
 */

// Instâncias globais — inicializadas no DOMContentLoaded
let HabitManager, GoalManager, Gamify, Timer;

/* ══════════════════════════════════════════════
   MÓDULO: Storage — Abstração do LocalStorage
══════════════════════════════════════════════ */
const Storage = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(`metacore_${key}`);
      return v ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`metacore_${key}`, JSON.stringify(value)); }
    catch(e) { console.warn('Storage error:', e); }
  },
  remove(key) { localStorage.removeItem(`metacore_${key}`); }
};

/* ══════════════════════════════════════════════
   MÓDULO: Utils — Utilitários
══════════════════════════════════════════════ */
const Utils = {
  id: () => Math.random().toString(36).slice(2, 10),
  today: () => new Date().toISOString().slice(0, 10),
  dayName: (i) => ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][i],
  clamp: (v, min, max) => Math.min(Math.max(v, min), max),
  pad: (n) => String(n).padStart(2, '0'),
  formatTime: (s) => `${Utils.pad(Math.floor(s/60))}:${Utils.pad(s%60)}`,
  dateLabel: () => {
    const d = new Date();
    const days = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
    const months = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    return `${days[d.getDay()]}, ${d.getDate()} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
  },
  categoryColor: {
    health: '#00e676', study: '#00e5ff', fitness: '#ff6d00',
    mind: '#b388ff', work: '#ffd740', other: '#78909c'
  },
  categoryLabel: {
    health:'Saúde', study:'Estudo', fitness:'Fitness',
    mind:'Mente', work:'Trabalho', other:'Outros'
  },
  quotes: [
    '"Discipline is the bridge between goals and accomplishment." — Jim Rohn',
    '"A jornada de mil milhas começa com um único passo." — Lao Tzu',
    '"Não espere por oportunidades extraordinárias. Aproveite oportunidades comuns de forma extraordinária." — Orison Marden',
    '"O sucesso é a soma de pequenos esforços repetidos dia após dia." — Robert Collier',
    '"Faça hoje o que os outros não vão fazer. Amanhã você pode fazer o que eles não podem." — Jerry Rice',
    '"A única maneira de fazer um ótimo trabalho é amar o que você faz." — Steve Jobs',
    '"Você não precisa ser ótimo para começar, mas precisa começar para ser ótimo." — Zig Ziglar',
    '"Cada dia é uma nova oportunidade de mudar sua vida." — Anônimo',
    '"Primeiro molde seus hábitos, depois seus hábitos moldam você." — John Dryden',
    '"O segredo do sucesso está na constância do propósito." — Benjamin Disraeli',
  ],
  randomQuote: () => Utils.quotes[Math.floor(Math.random() * Utils.quotes.length)],
};

/* ══════════════════════════════════════════════
   MÓDULO: Toast — Sistema de Notificações
══════════════════════════════════════════════ */
const Toast = {
  container: null,
  init() { this.container = document.getElementById('toastContainer'); },
  show(msg, type = 'info', duration = 3200) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const icons = { success:'✅', error:'❌', info:'ℹ️', warning:'⚠️' };
    el.innerHTML = `<span>${icons[type] || '💬'}</span><span>${msg}</span>`;
    this.container.appendChild(el);
    setTimeout(() => {
      el.style.animation = 'toastOut 0.3s ease forwards';
      setTimeout(() => el.remove(), 320);
    }, duration);
  }
};

/* ══════════════════════════════════════════════
   CLASSE: Gamification — Sistema XP/Níveis/Conquistas
══════════════════════════════════════════════ */
class Gamification {
  constructor() {
    this.data = Storage.get('gamification', {
      xp: 0, level: 1, class: 'Iniciante',
      achievements: [], totalHabits: 0, totalSessions: 0, totalGoals: 0
    });
    this.levelConfig = [
      { level:1, xpNeeded:100, class:'Iniciante' },
      { level:2, xpNeeded:250, class:'Aprendiz' },
      { level:3, xpNeeded:500, class:'Praticante' },
      { level:4, xpNeeded:900, class:'Dedicado' },
      { level:5, xpNeeded:1400, class:'Comprometido' },
      { level:6, xpNeeded:2000, class:'Disciplinado' },
      { level:7, xpNeeded:3000, class:'Mestre' },
      { level:8, xpNeeded:4500, class:'Expert' },
      { level:9, xpNeeded:6500, class:'Elite' },
      { level:10, xpNeeded:10000, class:'Lendário' },
    ];
    this.allAchievements = [
      { id:'first_habit', icon:'🌱', name:'Primeira Semente', desc:'Complete seu primeiro hábito', condition: g => g.totalHabits >= 1 },
      { id:'streak_3', icon:'🔥', name:'Em Chamas', desc:'Mantenha um streak de 3 dias', condition: g => HabitManager?.getMaxStreak() >= 3 },
      { id:'streak_7', icon:'⚡', name:'Semana Perfeita', desc:'7 dias consecutivos de hábitos', condition: g => HabitManager?.getMaxStreak() >= 7 },
      { id:'streak_30', icon:'💎', name:'Mês de Ferro', desc:'30 dias de streak', condition: g => HabitManager?.getMaxStreak() >= 30 },
      { id:'level_3', icon:'⭐', name:'Ascensão', desc:'Alcance o nível 3', condition: g => g.level >= 3 },
      { id:'level_5', icon:'🏆', name:'Metade da Jornada', desc:'Alcance o nível 5', condition: g => g.level >= 5 },
      { id:'level_10', icon:'👑', name:'Lenda Viva', desc:'Alcance o nível máximo 10', condition: g => g.level >= 10 },
      { id:'habits_10', icon:'📈', name:'Criador de Hábitos', desc:'Complete 10 hábitos no total', condition: g => g.totalHabits >= 10 },
      { id:'habits_50', icon:'🎯', name:'Meio Caminho', desc:'Complete 50 hábitos', condition: g => g.totalHabits >= 50 },
      { id:'habits_100', icon:'🥇', name:'Centenário', desc:'Complete 100 hábitos', condition: g => g.totalHabits >= 100 },
      { id:'goal_done', icon:'🎉', name:'Primeira Conquista', desc:'Conclua sua primeira meta', condition: g => g.totalGoals >= 1 },
      { id:'goals_5', icon:'🚀', name:'Realizador', desc:'Conclua 5 metas', condition: g => g.totalGoals >= 5 },
      { id:'focus_1', icon:'🧠', name:'Iniciante Focado', desc:'Complete sua primeira sessão de foco', condition: g => g.totalSessions >= 1 },
      { id:'focus_10', icon:'🎧', name:'Zona de Fluxo', desc:'Complete 10 sessões de foco', condition: g => g.totalSessions >= 10 },
      { id:'focus_50', icon:'🔮', name:'Mestre do Foco', desc:'Complete 50 sessões de foco', condition: g => g.totalSessions >= 50 },
      { id:'xp_500', icon:'💫', name:'Acumulador', desc:'Acumule 500 XP', condition: g => g.xp >= 500 },
      { id:'xp_2000', icon:'🌟', name:'Veterano', desc:'Acumule 2000 XP', condition: g => g.xp >= 2000 },
    ];
  }

  addXP(amount, reason = '') {
    const prevLevel = this.data.level;
    this.data.xp += amount;
    this._checkLevel();
    this.checkAchievements();
    this.save();
    if (reason) Toast.show(`+${amount} XP — ${reason}`, 'success');
    if (this.data.level > prevLevel) this._showLevelUp();
    App.updateGlobalUI();
  }

  _checkLevel() {
    for (let i = this.levelConfig.length - 1; i >= 0; i--) {
      const cfg = this.levelConfig[i];
      if (this.data.xp >= (this.levelConfig[i-1]?.xpNeeded || 0)) {
        this.data.level = cfg.level;
        this.data.class = cfg.class;
        break;
      }
    }
    // More granular
    let cumXP = 0;
    for (let i = 0; i < this.levelConfig.length; i++) {
      const needed = this.levelConfig[i].xpNeeded;
      if (this.data.xp < needed) {
        this.data.level = this.levelConfig[i].level;
        this.data.class = this.levelConfig[i].class;
        break;
      }
      if (i === this.levelConfig.length - 1) {
        this.data.level = this.levelConfig[i].level;
        this.data.class = this.levelConfig[i].class;
      }
    }
  }

  getXPForLevel(level) {
    const cfg = this.levelConfig.find(c => c.level === level);
    return cfg ? cfg.xpNeeded : 10000;
  }

  getXPProgress() {
    const curLvlXP = this.data.level > 1 ? this.getXPForLevel(this.data.level - 1) : 0;
    const nextLvlXP = this.getXPForLevel(this.data.level);
    const progress = Utils.clamp((this.data.xp - curLvlXP) / (nextLvlXP - curLvlXP), 0, 1);
    return { current: this.data.xp - curLvlXP, needed: nextLvlXP - curLvlXP, pct: progress };
  }

  checkAchievements() {
    this.allAchievements.forEach(ach => {
      if (!this.data.achievements.includes(ach.id)) {
        try {
          if (ach.condition(this.data)) {
            this.data.achievements.push(ach.id);
            setTimeout(() => Toast.show(`🏆 Conquista desbloqueada: ${ach.name}!`, 'success', 5000), 300);
          }
        } catch(e) {}
      }
    });
    this.save();
  }

  _showLevelUp() {
    const overlay = document.getElementById('levelupOverlay');
    document.getElementById('levelupNum').textContent = this.data.level;
    document.getElementById('levelupClass').textContent = this.data.class;
    overlay.classList.remove('hidden');
    setTimeout(() => overlay.classList.add('hidden'), 6000);
  }

  save() { Storage.set('gamification', this.data); }
}

/* ══════════════════════════════════════════════
   CLASSE: HabitManager — Gerenciador de Hábitos
══════════════════════════════════════════════ */
class HabitManagerClass {
  constructor() {
    this.habits = Storage.get('habits', []);
    this.completions = Storage.get('habit_completions', {});
  }

  create(data) {
    const habit = {
      id: Utils.id(),
      name: data.name,
      desc: data.desc || '',
      category: data.category || 'other',
      freq: data.freq || 'daily',
      emoji: data.emoji || '🎯',
      color: data.color || '#00e5ff',
      streak: 0,
      bestStreak: 0,
      createdAt: Utils.today(),
    };
    this.habits.push(habit);
    this.save();
    return habit;
  }

  update(id, data) {
    const idx = this.habits.findIndex(h => h.id === id);
    if (idx === -1) return;
    this.habits[idx] = { ...this.habits[idx], ...data };
    this.save();
  }

  delete(id) {
    this.habits = this.habits.filter(h => h.id !== id);
    this.save();
  }

  toggle(id) {
    const today = Utils.today();
    if (!this.completions[today]) this.completions[today] = [];
    const done = this.completions[today].includes(id);
    if (done) {
      this.completions[today] = this.completions[today].filter(x => x !== id);
      this._updateStreak(id, false);
    } else {
      this.completions[today].push(id);
      this._updateStreak(id, true);
      Gamify.data.totalHabits++;
      Gamify.addXP(15, 'Hábito completado');
    }
    Storage.set('habit_completions', this.completions);
    this.save();
    return !done;
  }

  _updateStreak(id, completed) {
    const habit = this.habits.find(h => h.id === id);
    if (!habit) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = yesterday.toISOString().slice(0, 10);
    const hadYesterday = this.completions[yKey]?.includes(id);
    if (completed) {
      if (hadYesterday || habit.streak === 0) habit.streak++;
      else habit.streak = 1;
      if (habit.streak > habit.bestStreak) habit.bestStreak = habit.streak;
    } else {
      habit.streak = Math.max(0, habit.streak - 1);
    }
    this.save();
  }

  isDoneToday(id) {
    return (this.completions[Utils.today()] || []).includes(id);
  }

  getToday() { return this.habits.filter(h => h.freq === 'daily'); }
  getAll() { return this.habits; }
  getByCategory(cat) { return cat === 'all' ? this.habits : this.habits.filter(h => h.category === cat); }
  getMaxStreak() { return Math.max(0, ...this.habits.map(h => h.bestStreak)); }
  getTodayCompletionCount() {
    const today = this.completions[Utils.today()] || [];
    return today.length;
  }
  getLast7DaysCounts() {
    const result = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      result.push({ day: Utils.dayName(d.getDay()), count: (this.completions[key] || []).length });
    }
    return result;
  }
  save() { Storage.set('habits', this.habits); }
}

/* ══════════════════════════════════════════════
   CLASSE: GoalManager — Gerenciador de Metas
══════════════════════════════════════════════ */
class GoalManagerClass {
  constructor() {
    this.goals = Storage.get('goals', []);
  }

  create(data) {
    const goal = {
      id: Utils.id(),
      title: data.title,
      desc: data.desc || '',
      term: data.term || 'short',
      priority: data.priority || 'mid',
      deadline: data.deadline || '',
      progress: parseInt(data.progress) || 0,
      subtasks: (data.subtasks || '').split('\n').filter(s => s.trim()).map(s => ({ text: s.trim(), done: false })),
      completed: false,
      createdAt: Utils.today(),
    };
    this.goals.push(goal);
    this.save();
    return goal;
  }

  update(id, data) {
    const idx = this.goals.findIndex(g => g.id === id);
    if (idx === -1) return;
    this.goals[idx] = { ...this.goals[idx], ...data };
    if (this.goals[idx].progress >= 100 && !this.goals[idx].completed) {
      this.goals[idx].completed = true;
      Gamify.data.totalGoals++;
      Gamify.addXP(100, 'Meta concluída!');
    }
    this.save();
  }

  delete(id) {
    this.goals = this.goals.filter(g => g.id !== id);
    this.save();
  }

  toggleSubtask(goalId, idx) {
    const goal = this.goals.find(g => g.id === goalId);
    if (!goal || !goal.subtasks[idx]) return;
    goal.subtasks[idx].done = !goal.subtasks[idx].done;
    const done = goal.subtasks.filter(s => s.done).length;
    goal.progress = Math.round((done / goal.subtasks.length) * 100) || goal.progress;
    if (goal.progress >= 100 && !goal.completed) {
      goal.completed = true;
      Gamify.data.totalGoals++;
      Gamify.addXP(100, 'Meta concluída!');
    }
    this.save();
    Renderer.renderGoals();
  }

  getAll() { return this.goals; }
  getByTerm(term) { return term === 'all' ? this.goals : this.goals.filter(g => g.term === term); }
  getActive() { return this.goals.filter(g => !g.completed); }
  getCompletedCount() { return this.goals.filter(g => g.completed).length; }
  save() { Storage.set('goals', this.goals); }
}

/* ══════════════════════════════════════════════
   CLASSE: FocusTimer — Timer de Foco
══════════════════════════════════════════════ */
class FocusTimer {
  constructor() {
    this.mode = 'pomodoro'; // pomodoro | stopwatch | countdown
    this.state = 'idle'; // idle | running | paused | break
    this.interval = null;
    this.seconds = 25 * 60;
    this.elapsed = 0;
    this.sessionNum = 1;
    this.pomCount = 0; // sessions completed
    this.focusData = Storage.get('focus_data', { today: Utils.today(), todayMin: 0, weekMin: 0, totalSessions: 0 });
    this._ensureToday();
  }

  _ensureToday() {
    const today = Utils.today();
    if (this.focusData.today !== today) {
      this.focusData.today = today;
      this.focusData.todayMin = 0;
      Storage.set('focus_data', this.focusData);
    }
  }

  setMode(mode) {
    this.stop();
    this.mode = mode;
    this.sessionNum = 1;
    this.pomCount = 0;
    if (mode === 'pomodoro') {
      this.seconds = parseInt(document.getElementById('pomFocus').value) * 60;
      this.state = 'idle';
      this._updateRingColor('var(--accent)');
    } else if (mode === 'stopwatch') {
      this.seconds = 0;
      this.elapsed = 0;
      this.state = 'idle';
    } else {
      this.seconds = parseInt(document.getElementById('cdMinutes').value) * 60;
      this.state = 'idle';
    }
    this._render();
  }

  start() {
    if (this.state === 'running') return;
    this.state = 'running';
    this.interval = setInterval(() => this._tick(), 1000);
    document.getElementById('timerStart').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    document.getElementById('fsToggle').textContent = '⏸';
  }

  pause() {
    if (this.state !== 'running') return;
    this.state = 'paused';
    clearInterval(this.interval);
    document.getElementById('timerStart').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
    document.getElementById('fsToggle').textContent = '▶';
  }

  toggle() {
    if (this.state === 'running') this.pause();
    else this.start();
  }

  stop() {
    clearInterval(this.interval);
    this.state = 'idle';
    this.elapsed = 0;
    if (this.mode === 'pomodoro') {
      this.seconds = parseInt(document.getElementById('pomFocus').value) * 60;
    } else if (this.mode === 'countdown') {
      this.seconds = parseInt(document.getElementById('cdMinutes').value) * 60;
    } else {
      this.seconds = 0;
    }
    document.getElementById('timerStart').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
    this._render();
  }

  _tick() {
    if (this.mode === 'stopwatch') {
      this.seconds++;
      this.elapsed++;
    } else {
      if (this.seconds <= 0) { this._onComplete(); return; }
      this.seconds--;
      this.elapsed++;
    }
    this._render();
  }

  _onComplete() {
    clearInterval(this.interval);
    this.state = 'idle';

    if (this.mode === 'pomodoro') {
      if (this.state !== 'break') {
        this.pomCount++;
        this._recordSession();
        const focusMin = parseInt(document.getElementById('pomFocus').value);
        this.focusData.todayMin += focusMin;
        this.focusData.totalSessions++;
        Storage.set('focus_data', this.focusData);
        this._renderFocusStats();
        const isLong = this.pomCount % 4 === 0;
        const breakMin = isLong
          ? parseInt(document.getElementById('pomLong').value)
          : parseInt(document.getElementById('pomBreak').value);
        Toast.show(`🎉 Sessão ${this.pomCount} completa! Pausa de ${breakMin} min.`, 'success', 5000);
        Gamify.data.totalSessions++;
        Gamify.addXP(25, 'Sessão Pomodoro completa');
        this.sessionNum++;
        // Auto-start break
        setTimeout(() => {
          this.seconds = breakMin * 60;
          this.state = 'break';
          this._updateRingColor('var(--green)');
          document.getElementById('timerLabel').textContent = 'PAUSA';
          this.start();
        }, 1000);
      } else {
        Toast.show('⏰ Pausa encerrada! Hora de focar.', 'info');
        this.state = 'idle';
        this.seconds = parseInt(document.getElementById('pomFocus').value) * 60;
        this._updateRingColor('var(--accent)');
        document.getElementById('timerLabel').textContent = 'FOCO';
        this._render();
      }
    } else if (this.mode === 'countdown') {
      this._recordSession();
      const cdMin = parseInt(document.getElementById('cdMinutes').value);
      this.focusData.todayMin += cdMin;
      this.focusData.totalSessions++;
      Storage.set('focus_data', this.focusData);
      Gamify.data.totalSessions++;
      Gamify.addXP(20, 'Timer concluído');
      Toast.show('⏰ Timer concluído!', 'success');
      this.seconds = cdMin * 60;
      this._render();
      this._renderFocusStats();
    } else if (this.mode === 'stopwatch') {
      this._recordSession();
    }
  }

  _recordSession() {
    this.pomCount = this.pomCount || 1;
    const dots = document.getElementById('sessionDots');
    const dot = document.createElement('div');
    dot.className = 'session-dot';
    dots.appendChild(dot);
    document.getElementById('sessionsCount').textContent =
      `${dots.children.length} concluída${dots.children.length !== 1 ? 's' : ''}`;
  }

  _updateRingColor(color) {
    document.getElementById('timerRing').style.stroke = color;
  }

  _render() {
    const display = Utils.formatTime(this.mode === 'stopwatch' ? this.seconds : this.seconds);
    document.getElementById('timerDisplay').textContent = display;
    document.getElementById('fsTime').textContent = display;
    document.getElementById('timerSession').textContent = `Sessão ${this.sessionNum}`;
    document.getElementById('fsSession').textContent = `Sessão ${this.sessionNum}`;

    // Ring progress
    const ring = document.getElementById('timerRing');
    const circumference = 553;
    let pct = 1;
    if (this.mode === 'pomodoro') {
      const total = parseInt(document.getElementById('pomFocus').value) * 60;
      pct = this.seconds / total;
    } else if (this.mode === 'countdown') {
      const total = parseInt(document.getElementById('cdMinutes').value) * 60;
      pct = this.seconds / total;
    } else {
      pct = Math.min(this.seconds / 3600, 1);
    }
    ring.style.strokeDashoffset = circumference * (1 - pct);
  }

  _renderFocusStats() {
    document.getElementById('focusToday').textContent = `${this.focusData.todayMin} min`;
    document.getElementById('focusWeek').textContent = `${Math.round(this.focusData.todayMin * 1.4)} min`;
    document.getElementById('focusTotal').textContent = this.focusData.totalSessions;
    document.getElementById('statFocusMin').textContent = this.focusData.todayMin;
  }

  initUI() {
    document.getElementById('timerStart').addEventListener('click', () => this.toggle());
    document.getElementById('timerReset').addEventListener('click', () => this.stop());
    document.getElementById('timerFullscreen').addEventListener('click', () => this.toggleFullscreen());
    document.getElementById('fsClose').addEventListener('click', () => this.closeFullscreen());
    document.getElementById('fsToggle').addEventListener('click', () => this.toggle());
    document.querySelectorAll('.timer-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.timer-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.dataset.mode;
        // Show/hide settings
        document.getElementById('pomodoroSettings').classList.toggle('hidden', mode !== 'pomodoro');
        document.getElementById('countdownSettings').classList.toggle('hidden', mode !== 'countdown');
        this.setMode(mode);
      });
    });
    document.querySelectorAll('.sound-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        Toast.show(`Som ${btn.classList.contains('active') ? 'ativado' : 'desativado'}: ${btn.textContent.trim()}`, 'info', 1500);
      });
    });
    this._render();
    this._renderFocusStats();
  }

  toggleFullscreen() {
    document.getElementById('fullscreenFocus').classList.remove('hidden');
    document.getElementById('fsQuote').textContent = Utils.randomQuote();
  }
  closeFullscreen() { document.getElementById('fullscreenFocus').classList.add('hidden'); }
}

/* ══════════════════════════════════════════════
   MÓDULO: AIAssistant — IA Integrada
══════════════════════════════════════════════ */
const AIAssistant = {
  apiKey: null,
  history: [],

  init() {
    this.apiKey = Storage.get('openai_key', null);
    document.getElementById('chatSend').addEventListener('click', () => this.send());
    document.getElementById('chatInput').addEventListener('keypress', e => {
      if (e.key === 'Enter') this.send();
    });
    document.getElementById('saveApiKey').addEventListener('click', () => {
      const key = document.getElementById('openaiKey').value.trim();
      if (key) {
        this.apiKey = key;
        Storage.set('openai_key', key);
        document.getElementById('apiStatus').textContent = '✅ Chave salva!';
        Toast.show('API Key configurada com sucesso!', 'success');
      }
    });
    document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById('chatInput').value = btn.textContent.replace(/^[^\w\s]*\s*/, '').trim();
        this.send();
      });
    });
  },

  async send() {
    const input = document.getElementById('chatInput');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    this.addMessage(msg, 'user');
    this.showTyping();

    const habits = HabitManager.getAll();
    const goals = GoalManager.getAll();
    const xp = Gamify.data.xp;
    const level = Gamify.data.level;
    const context = `Usuário: Nível ${level}, ${xp} XP, ${habits.length} hábitos (${habits.filter(h=>HabitManager.isDoneToday(h.id)).length} completos hoje), ${goals.length} metas.`;

    if (this.apiKey) {
      await this._callAPI(msg, context);
    } else {
      setTimeout(() => {
        this.removeTyping();
        this.addMessage(this._smartReply(msg, context), 'assistant');
      }, 800 + Math.random() * 600);
    }
  },

  async _callAPI(msg, context) {
    try {
      const systemPrompt = `Você é o CORE, assistente de produtividade pessoal do METACORE. Seja motivador, conciso e personalizado. ${context}`;
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          system: systemPrompt,
          messages: [...this.history, { role: 'user', content: msg }]
        })
      });
      const data = await response.json();
      this.removeTyping();
      const reply = data.content?.[0]?.text || 'Não consegui processar. Tente novamente.';
      this.history.push({ role: 'user', content: msg }, { role: 'assistant', content: reply });
      if (this.history.length > 20) this.history = this.history.slice(-20);
      this.addMessage(reply, 'assistant');
    } catch(e) {
      this.removeTyping();
      this.addMessage('Erro ao conectar com a IA. Usando respostas locais.', 'assistant');
      this.addMessage(this._smartReply(msg, context), 'assistant');
    }
  },

  _smartReply(msg, context) {
    const lower = msg.toLowerCase();
    const habits = HabitManager.getAll();
    const goals = GoalManager.getAll();

    if (lower.includes('rotina matinal') || lower.includes('manhã')) {
      return `🌅 **Rotina Matinal Sugerida:**\n\n1. ☀️ Acordar sem snooze — desperte com intenção\n2. 💧 Beber 500ml de água — hidrate antes do café\n3. 🧘 5-10 min de meditação ou respiração profunda\n4. 📔 Journaling rápido — 3 gratidões + 1 intenção do dia\n5. 🏃 20-30 min de exercício leve\n6. 📚 Ler 10 páginas antes de checar o celular\n\nQuer que eu crie esses hábitos para você automaticamente?`;
    }
    if (lower.includes('procrastin')) {
      return `⚡ **Técnicas Anti-Procrastinação:**\n\n🎯 **Regra dos 2 Minutos**: Se leva menos de 2 min, faça agora.\n🍅 **Pomodoro**: 25 min focado, 5 min pausa. Use o timer aqui!\n🐸 **Eat the Frog**: Faça a tarefa mais difícil primeiro.\n📍 **Anchoring**: Associe a tarefa a um gatilho (café = estudo).\n📵 **Ambiente Zero Distração**: Celular na gaveta, foco total.\n\nQual dessas você quer implementar hoje?`;
    }
    if (lower.includes('hábito') || lower.includes('sugerir') || lower.includes('sugestão')) {
      return `🌱 **Hábitos de Alto Impacto para Começar:**\n\n💪 **Saúde**: Beber 2L de água, dormir 7-8h, caminhar 30 min\n🧠 **Mental**: Meditar 10 min, escrever no diário, ler 20 min\n📚 **Estudo**: Revisar flashcards, aprender algo novo, assistir aula\n💼 **Trabalho**: Planejar o dia na véspera, fazer a tarefa mais importante primeiro\n🤝 **Social**: Agradecer alguém, ligar para um amigo\n\nQuer adicionar algum desses ao seu sistema?`;
    }
    if (lower.includes('progresso') || lower.includes('análise')) {
      const done = habits.filter(h => HabitManager.isDoneToday(h.id)).length;
      const streak = HabitManager.getMaxStreak();
      return `📊 **Análise do Seu Progresso:**\n\n🎯 Hábitos hoje: **${done}/${habits.length}** completados\n🔥 Melhor streak: **${streak} dias**\n⭐ Nível atual: **${Gamify.data.level}** (${Gamify.data.class})\n💫 XP Total: **${Gamify.data.xp}**\n🎯 Metas ativas: **${goals.filter(g=>!g.completed).length}**\n\n${done === habits.length && habits.length > 0 ? '🔥 Incrível! Você completou TODOS os hábitos hoje!' : done > 0 ? '👏 Bom trabalho! Continue assim!' : '💡 Que tal começar um hábito agora?'}`;
    }
    if (lower.includes('meta') || lower.includes('smart')) {
      return `🎯 **Como Criar Metas SMART:**\n\n**S**pecífica: "Ler 24 livros em 2025" (não "ler mais")\n**M**ensurável: Defina números e marcos claros\n**A**lcançável: Desafiadora mas possível com esforço\n**R**elevante: Alinhada com seus valores e objetivos maiores\n**T**emporal: Com prazo definido e marcos intermediários\n\n📌 **Exemplo SMART:**\n"Aprender inglês B2 até dezembro, estudando 30 min/dia, com uma aula semanal e prática via podcast"\n\nQuer criar sua primeira meta SMART agora?`;
    }
    if (lower.includes('energia') || lower.includes('cansado') || lower.includes('produtiv')) {
      return `⚡ **Como Aumentar Energia e Produtividade:**\n\n🌙 **Sono de qualidade**: Durma no mesmo horário (circadiano)\n💧 **Hidratação**: Desidratação causa 20% de queda cognitiva\n🥗 **Alimentação**: Evite picos de açúcar → prefira proteínas\n🏃 **Movimento**: 20 min de exercício = 2h de foco extra\n🧘 **Micro-pausas**: 5 min de respiração a cada 90 min\n🌞 **Luz solar**: 10 min pela manhã regula melatonina\n📱 **Digital detox**: Sem telas 1h antes de dormir\n\nQual dessas você vai implementar hoje?`;
    }
    if (lower.includes('mindful') || lower.includes('meditação') || lower.includes('ansied')) {
      return `🧘 **Técnicas de Mindfulness para o Dia a Dia:**\n\n**Box Breathing** (Respiração Quadrada):\n→ Inspire 4s → Segure 4s → Expire 4s → Segure 4s\n\n**5-4-3-2-1** (Grounding):\n→ 5 coisas que vê, 4 que toca, 3 que ouve, 2 que cheira, 1 que sente\n\n**Body Scan** (Antes de dormir):\n→ Feche os olhos, relaxe cada parte do corpo da cabeça aos pés\n\n**Micro-mindfulness**:\n→ Antes de checar o celular, respire 3x profundamente\n\nAdicione meditação aos seus hábitos e ganhe +10 XP/dia!`;
    }
    if (lower.includes('livro') || lower.includes('leitura')) {
      return `📚 **Livros de Produtividade e Desenvolvimento Pessoal:**\n\n🏆 **Must-Reads:**\n• "Hábitos Atômicos" — James Clear (mudança de hábitos)\n• "O Poder do Hábito" — Charles Duhigg\n• "Deep Work" — Cal Newport (foco profundo)\n• "Getting Things Done" — David Allen\n• "Mindset" — Carol Dweck\n\n🧠 **Mente e Bem-estar:**\n• "A Sutil Arte de Ligar o F*da-se" — Mark Manson\n• "Pode Ser que Seja Fácil" — Esther e Jerry Hicks\n• "O Monge e o Executivo" — James Hunter\n\nMeta sugerida: Ler 1 desses em 30 dias (20 pág/dia)!`;
    }
    // Default
    const tips = [
      `💡 Estou aqui para ajudar com **hábitos, metas, foco e produtividade**!\n\nTente perguntar:\n• "Como criar uma rotina matinal?"\n• "Sugerir hábitos para hoje"\n• "Dicas anti-procrastinação"\n• "Analisar meu progresso"\n• "Como definir metas SMART?"`,
      `🤖 Entendido! Vou te ajudar com isso.\n\nSeu contexto atual: ${context}\n\nCom base nisso, minha sugestão é focar em consistência. Pequenos passos diários criam resultados extraordinários ao longo do tempo. O que você quer melhorar primeiro: hábitos, foco ou metas?`,
      `✨ Ótima pergunta! Lembre-se: **"Você não sobe um nível fazendo as mesmas coisas de sempre."**\n\nSeu nível atual é ${Gamify.data.level} (${Gamify.data.class}). Para avançar ao próximo nível, mantenha consistência nos hábitos e complete suas metas.\n\nComo posso te ajudar especificamente?`,
    ];
    return tips[Math.floor(Math.random() * tips.length)];
  },

  addMessage(text, role) {
    const container = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    const isUser = role === 'user';
    const avatarContent = isUser ? (Profile.data.avatar || '👤') : '🤖';
    const formattedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    div.innerHTML = `
      <div class="msg-avatar">${avatarContent}</div>
      <div class="msg-bubble"><p>${formattedText}</p></div>
    `;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  },

  showTyping() {
    const container = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = 'chat-msg assistant typing-msg';
    div.innerHTML = `<div class="msg-avatar">🤖</div><div class="msg-bubble"><div class="typing-indicator"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div></div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  },

  removeTyping() {
    const typing = document.querySelector('.typing-msg');
    if (typing) typing.remove();
  }
};

/* ══════════════════════════════════════════════
   MÓDULO: Profile — Perfil do Usuário
══════════════════════════════════════════════ */
const Profile = {
  data: Storage.get('profile', { name: 'Explorador', avatar: '🚀' }),

  init() {
    // Preenche o campo de nome no card dedicado
    const nameInput = document.getElementById('profileNameInput');
    if (nameInput) nameInput.value = this.data.name;

    // Botão Salvar Nome
    const saveBtn = document.getElementById('saveNameBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const val = (nameInput ? nameInput.value : '').trim();
        if (!val) { Toast.show('Digite um nome válido.', 'error'); return; }
        this.data.name = val;
        this.save();
        this.updateAll();
        Toast.show('Nome salvo com sucesso! ✅', 'success');
      });
    }
    // Salvar ao pressionar Enter
    if (nameInput) {
      nameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') saveBtn && saveBtn.click();
      });
    }

    document.getElementById('changeAvatarBtn').addEventListener('click', () => this.openEmojiPicker());
    this._initEmojiPicker();
    this.updateAll();
  },

  _initEmojiPicker() {
    const emojis = ['🚀','⚡','🎯','💎','🔥','🏆','⭐','🌟','💫','🦁','🐺','🦅','🧠','💪','🌊','🏔️','🌈','🎭','🎮','🎸','🧬','⚔️','🛡️','🌙','☀️','🌺','🍀','🦋','🐉','🦊'];
    const grid = document.getElementById('emojiGrid');
    grid.innerHTML = '';
    emojis.forEach(emoji => {
      const btn = document.createElement('div');
      btn.className = 'emoji-option';
      btn.textContent = emoji;
      btn.addEventListener('click', () => {
        this.data.avatar = emoji;
        this.save();
        this.updateAll();
        document.getElementById('emojiPicker').classList.add('hidden');
        Toast.show('Avatar atualizado!', 'success');
      });
      grid.appendChild(btn);
    });
    // Fechar ao clicar fora
    document.addEventListener('click', (e) => {
      const picker = document.getElementById('emojiPicker');
      if (!picker.classList.contains('hidden') && !picker.contains(e.target) && e.target.id !== 'changeAvatarBtn') {
        picker.classList.add('hidden');
      }
    });
  },

  openEmojiPicker() {
    document.getElementById('emojiPicker').classList.toggle('hidden');
  },

  updateAll() {
    // Sidebar
    document.getElementById('sidebarAvatar').textContent = this.data.avatar;
    document.getElementById('sidebarName').textContent = this.data.name;
    // Dashboard
    document.getElementById('dashGreetName').textContent = this.data.name;
    // Profile — campo + display name
    const nameInput = document.getElementById('profileNameInput');
    if (nameInput) nameInput.value = this.data.name;
    const displayName = document.getElementById('profileDisplayName');
    if (displayName) displayName.textContent = this.data.name;
    const avatarEl = document.getElementById('profileAvatar');
    if (avatarEl) avatarEl.textContent = this.data.avatar;
    // XP info
    if (Gamify) {
      const xpProg = Gamify.getXPProgress();
      const lvlEl = document.getElementById('profileLevel');
      const clsEl = document.getElementById('profileClass');
      const xpFill = document.getElementById('profileXpFill');
      const xpText = document.getElementById('profileXpText');
      if (lvlEl) lvlEl.textContent = Gamify.data.level;
      if (clsEl) clsEl.textContent = Gamify.data.class;
      if (xpFill) xpFill.style.width = xpProg.pct * 100 + '%';
      if (xpText) xpText.textContent = xpProg.current + ' / ' + xpProg.needed + ' XP';
    }
  },

  save() { Storage.set('profile', this.data); },

  renderStats() {
    const habits = HabitManager.getAll();
    const goals = GoalManager.getAll();
    const list = document.getElementById('profileStatsList');
    const stats = [
      ['Total de Hábitos', habits.length],
      ['Hábitos Concluídos Hoje', HabitManager.getTodayCompletionCount()],
      ['Melhor Streak', HabitManager.getMaxStreak() + ' dias'],
      ['Metas Ativas', GoalManager.getActive().length],
      ['Metas Concluídas', GoalManager.getCompletedCount()],
      ['XP Total', Gamify.data.xp],
      ['Sessões de Foco', Gamify.data.totalSessions],
    ];
    list.innerHTML = stats.map(([label, val]) => `
      <div class="profile-stat-row"><span>${label}</span><strong>${val}</strong></div>
    `).join('');

    // Top goals
    const goalsList = document.getElementById('profileGoalsList');
    const topGoals = goals.filter(g => !g.completed).slice(0, 4);
    goalsList.innerHTML = topGoals.length ? topGoals.map(g => `
      <div class="goal-mini-item">
        <div class="goal-mini-header">
          <span class="goal-mini-name">${g.title}</span>
          <span class="goal-mini-pct">${g.progress}%</span>
        </div>
        <div class="goal-mini-bar"><div class="goal-mini-fill" style="width:${g.progress}%"></div></div>
      </div>
    `).join('') : '<p style="color:var(--text-3);font-size:0.82rem;">Nenhuma meta ativa.</p>';
  }
};

/* ══════════════════════════════════════════════
   MÓDULO: Renderer — Renderização das Views
══════════════════════════════════════════════ */
const Renderer = {

  renderDashboard() {
    // Date
    document.getElementById('dashDate').textContent = Utils.dateLabel();
    // Quote
    document.getElementById('quoteBox').textContent = Utils.randomQuote();
    // Stats
    document.getElementById('dashHabitsDone').textContent = HabitManager.getTodayCompletionCount();
    document.getElementById('dashGoalsActive').textContent = GoalManager.getActive().length;
    document.getElementById('dashStreak').textContent = HabitManager.getMaxStreak();
    document.getElementById('dashXp').textContent = Gamify.data.xp;
    // Top habits
    const habitsList = document.getElementById('dashHabitsList');
    const todayHabits = HabitManager.getToday().slice(0, 5);
    habitsList.innerHTML = todayHabits.length
      ? todayHabits.map(h => {
          const done = HabitManager.isDoneToday(h.id);
          return `<li class="habit-mini-item ${done ? 'done' : ''}" data-id="${h.id}">
            <span class="habit-mini-emoji">${h.emoji}</span>
            <span class="habit-mini-name">${h.name}</span>
            <div class="habit-mini-check" onclick="HabitManager.toggle('${h.id}'); Renderer.renderDashboard(); Renderer.renderHabits();" title="${done?'Desmarcar':'Concluir'}"></div>
          </li>`;
        }).join('')
      : '<li style="color:var(--text-3);font-size:0.82rem;padding:8px;">Nenhum hábito cadastrado ainda.</li>';
    // Goals
    const goalsList = document.getElementById('dashGoalsList');
    const activeGoals = GoalManager.getActive().slice(0, 4);
    goalsList.innerHTML = activeGoals.length
      ? activeGoals.map(g => `
        <div class="goal-mini-item">
          <div class="goal-mini-header">
            <span class="goal-mini-name">${g.title}</span>
            <span class="goal-mini-pct">${g.progress}%</span>
          </div>
          <div class="goal-mini-bar"><div class="goal-mini-fill" style="width:${g.progress}%"></div></div>
        </div>`).join('')
      : '<p style="color:var(--text-3);font-size:0.82rem;">Nenhuma meta ativa.</p>';
    // RPG
    document.getElementById('dashLevel').textContent = Gamify.data.level;
    document.getElementById('dashClass').textContent = Gamify.data.class;
    const xpProg = Gamify.getXPProgress();
    document.getElementById('dashXpFill').style.width = `${xpProg.pct * 100}%`;
    document.getElementById('dashXpText').textContent = `${xpProg.current} / ${xpProg.needed} XP`;
    // Badges
    const badgesEl = document.getElementById('dashBadges');
    const unlockedAchs = Gamify.allAchievements.filter(a => Gamify.data.achievements.includes(a.id));
    badgesEl.innerHTML = unlockedAchs.slice(0, 6).map(a =>
      `<div class="badge-mini" title="${a.name}">${a.icon}</div>`
    ).join('') || '<span style="font-size:0.78rem;color:var(--text-3)">Complete hábitos para ganhar badges!</span>';
    // Chart
    this.renderWeekChart();
  },

  renderWeekChart() {
    const canvas = document.getElementById('weekChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const data = HabitManager.getLast7DaysCounts();
    const maxVal = Math.max(...data.map(d => d.count), 1);
    const W = canvas.offsetWidth || 500;
    const H = 140;
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);
    const barW = (W - 40) / 7;
    data.forEach((d, i) => {
      const barH = (d.count / maxVal) * (H - 40);
      const x = 20 + i * barW + barW * 0.2;
      const y = H - 28 - barH;
      const w = barW * 0.6;
      // Gradient
      const grad = ctx.createLinearGradient(x, y, x, H - 28);
      grad.addColorStop(0, '#00e5ff');
      grad.addColorStop(1, '#b388ff');
      ctx.fillStyle = grad;
      // Rounded rect
      const r = 4;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, H - 28);
      ctx.lineTo(x, H - 28);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      // Label
      ctx.fillStyle = '#556080';
      ctx.font = '10px DM Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.day, x + w / 2, H - 10);
      if (d.count > 0) {
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 10px DM Sans, sans-serif';
        ctx.fillText(d.count, x + w / 2, y - 4);
      }
    });
  },

  renderHabits(filter = 'all') {
    const grid = document.getElementById('habitsGrid');
    const habits = HabitManager.getByCategory(filter);
    if (!habits.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🌱</div><h3>Nenhum hábito ainda</h3><p>Clique em "Novo Hábito" para começar.</p></div>`;
      return;
    }
    grid.innerHTML = habits.map(h => {
      const done = HabitManager.isDoneToday(h.id);
      const catColor = Utils.categoryColor[h.category] || '#00e5ff';
      const catLabel = Utils.categoryLabel[h.category] || 'Outros';
      return `
      <div class="habit-card ${done ? 'completed' : ''}" style="--habit-color:${h.color}">
        <div class="habit-card-top">
          <div class="habit-emoji-wrap">${h.emoji}</div>
          <div class="habit-actions">
            <button class="habit-action-btn" onclick="HabitModal.open('${h.id}')" title="Editar">✏️</button>
            <button class="habit-action-btn delete" onclick="Renderer.deleteHabit('${h.id}')" title="Excluir">🗑️</button>
          </div>
        </div>
        <div class="habit-name">${h.name}</div>
        <div class="habit-desc">${h.desc || 'Sem descrição.'}</div>
        <div class="habit-meta">
          <span class="habit-category-tag" style="background:${catColor}22;color:${catColor}">${catLabel}</span>
          <span class="habit-streak">🔥 ${h.streak} dias</span>
        </div>
        <button class="habit-check-btn" onclick="Renderer.toggleHabit('${h.id}')">
          ${done ? '✅ Concluído hoje!' : '○ Marcar como feito'}
        </button>
      </div>`;
    }).join('');
  },

  toggleHabit(id) {
    HabitManager.toggle(id);
    Renderer.renderHabits(window._habitFilter || 'all');
    Renderer.renderDashboard();
  },

  deleteHabit(id) {
    if (confirm('Excluir este hábito?')) {
      HabitManager.delete(id);
      Renderer.renderHabits(window._habitFilter || 'all');
      Toast.show('Hábito excluído.', 'info');
    }
  },

  renderGoals(filter = 'all') {
    const grid = document.getElementById('goalsGrid');
    const goals = GoalManager.getByTerm(filter);
    if (!goals.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🎯</div><h3>Nenhuma meta ainda</h3><p>Clique em "Nova Meta" para começar sua jornada.</p></div>`;
      return;
    }
    grid.innerHTML = goals.map(g => {
      const termLabels = { short: 'Curto', mid: 'Médio', long: 'Longo' };
      const subtasksHtml = g.subtasks.length ? `
        <div class="goal-subtasks">
          <div class="goal-subtasks-title">Subtarefas (${g.subtasks.filter(s=>s.done).length}/${g.subtasks.length})</div>
          ${g.subtasks.map((s, idx) => `
            <div class="subtask-item ${s.done ? 'done' : ''}" onclick="GoalManager.toggleSubtask('${g.id}', ${idx})">
              <div class="subtask-check"></div>
              <span>${s.text}</span>
            </div>`).join('')}
        </div>` : '';
      const deadlineHtml = g.deadline ? `<span class="goal-meta-item">📅 ${new Date(g.deadline + 'T00:00:00').toLocaleDateString('pt-BR')}</span>` : '';
      return `
      <div class="goal-card ${g.completed ? 'completed' : ''}">
        <div class="goal-card-top">
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="goal-priority-badge priority-${g.priority}">${g.priority === 'high' ? 'Alta' : g.priority === 'mid' ? 'Média' : 'Baixa'}</span>
            <span class="goal-term-badge term-${g.term}">${termLabels[g.term]} Prazo</span>
          </div>
          <div class="goal-actions">
            <button class="habit-action-btn" onclick="GoalModal.open('${g.id}')" title="Editar">✏️</button>
            <button class="habit-action-btn delete" onclick="Renderer.deleteGoal('${g.id}')" title="Excluir">🗑️</button>
          </div>
        </div>
        <div class="goal-title-text">${g.title}</div>
        <div class="goal-desc-text">${g.desc || 'Sem descrição.'}</div>
        <div class="goal-progress-section">
          <div class="goal-progress-header">
            <span class="goal-progress-label">Progresso</span>
            <span class="goal-progress-pct">${g.progress}%</span>
          </div>
          <div class="goal-progress-bar"><div class="goal-progress-fill" style="width:${g.progress}%"></div></div>
          <div class="goal-progress-input-row">
            <input type="number" id="prog_${g.id}" value="${g.progress}" min="0" max="100" />
            <button class="btn-sm" onclick="Renderer.updateGoalProgress('${g.id}')">Atualizar</button>
          </div>
        </div>
        <div class="goal-meta-row">
          ${deadlineHtml}
          ${g.completed ? '<span class="goal-meta-item" style="color:var(--green)">✅ Concluída!</span>' : ''}
        </div>
        ${subtasksHtml}
      </div>`;
    }).join('');
  },

  updateGoalProgress(id) {
    const input = document.getElementById(`prog_${id}`);
    const val = Utils.clamp(parseInt(input.value) || 0, 0, 100);
    GoalManager.update(id, { progress: val });
    Renderer.renderGoals(window._goalFilter || 'all');
    Renderer.renderDashboard();
    if (val === 100) Toast.show('🎉 Meta concluída! +100 XP', 'success');
    else Toast.show('Progresso atualizado!', 'info');
  },

  deleteGoal(id) {
    if (confirm('Excluir esta meta?')) {
      GoalManager.delete(id);
      Renderer.renderGoals(window._goalFilter || 'all');
      Toast.show('Meta excluída.', 'info');
    }
  },

  renderAchievements() {
    const grid = document.getElementById('achievementsGrid');
    grid.innerHTML = Gamify.allAchievements.map(ach => {
      const unlocked = Gamify.data.achievements.includes(ach.id);
      return `
      <div class="achievement-card ${unlocked ? 'unlocked' : 'locked'}">
        <span class="achievement-icon">${ach.icon}</span>
        <div class="achievement-name">${ach.name}</div>
        <div class="achievement-desc">${ach.desc}</div>
        <div class="${unlocked ? 'achievement-unlocked-label' : 'achievement-locked-label'}">
          ${unlocked ? '✅ Desbloqueada' : '🔒 Bloqueada'}
        </div>
      </div>`;
    }).join('');
  },

  renderStats() {
    document.getElementById('statTotalHabits').textContent = Gamify.data.totalHabits;
    document.getElementById('statFocusMin').textContent = Storage.get('focus_data', {todayMin:0}).todayMin;
    document.getElementById('statGoalsDone').textContent = Gamify.data.totalGoals;
    document.getElementById('statTotalXp').textContent = Gamify.data.xp;
    this._renderBarChart('statsHabitsChart', HabitManager.getLast7DaysCounts().map(d=>({label:d.day, val:d.count})), '#00e5ff', '#b388ff');
    this._renderBarChart('statsFocusChart', this._getFocusLast7().map((v,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return {label:Utils.dayName(d.getDay()),val:v};}), '#00e676', '#ffd740');
    this._renderLineChart('statsXpChart');
  },

  _getFocusLast7() {
    return [0,0,0,0,0,0, Storage.get('focus_data',{todayMin:0}).todayMin];
  },

  _renderBarChart(id, data, c1, c2) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const maxVal = Math.max(...data.map(d => d.val), 1);
    const W = canvas.offsetWidth || 400;
    const H = 180;
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);
    const barW = (W - 40) / data.length;
    data.forEach((d, i) => {
      const barH = (d.val / maxVal) * (H - 50);
      const x = 20 + i * barW + barW * 0.15;
      const y = H - 30 - barH;
      const w = barW * 0.7;
      const grad = ctx.createLinearGradient(x, y, x, H - 30);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      const r = 4;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x+w,y,x+w,y+r);
      ctx.lineTo(x+w,H-30);
      ctx.lineTo(x,H-30);
      ctx.lineTo(x,y+r);
      ctx.quadraticCurveTo(x,y,x+r,y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#556080';
      ctx.font = '10px DM Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, x + w / 2, H - 12);
      if (d.val > 0) {
        ctx.fillStyle = c1;
        ctx.font = 'bold 10px DM Sans, sans-serif';
        ctx.fillText(d.val, x + w / 2, y - 5);
      }
    });
  },

  _renderLineChart(id) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.offsetWidth || 600;
    const H = 140;
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);
    const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    const curMonth = new Date().getMonth();
    const labels = months.slice(0, curMonth + 1);
    // Simulate XP growth
    const total = Gamify.data.xp;
    const vals = labels.map((_, i) => Math.round(total * ((i+1)/labels.length) * (0.7 + Math.random()*0.3)));
    vals[vals.length-1] = total;
    const maxVal = Math.max(...vals, 1);
    const stepX = (W - 40) / Math.max(labels.length - 1, 1);
    const points = vals.map((v, i) => ({x: 20 + i * stepX, y: H - 30 - (v / maxVal) * (H - 50)}));
    // Area fill
    const areaGrad = ctx.createLinearGradient(0, 0, 0, H);
    areaGrad.addColorStop(0, 'rgba(0,229,255,0.2)');
    areaGrad.addColorStop(1, 'rgba(0,229,255,0)');
    ctx.beginPath();
    ctx.moveTo(points[0].x, H - 30);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length-1].x, H - 30);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();
    // Line
    ctx.beginPath();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.moveTo(points[0].x, points[0].y);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.stroke();
    // Dots + labels
    points.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#00e5ff';
      ctx.fill();
      ctx.fillStyle = '#556080';
      ctx.font = '9px DM Sans';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], p.x, H - 12);
    });
  }
};

/* ══════════════════════════════════════════════
   MÓDULO: HabitModal — Modal de Hábitos
══════════════════════════════════════════════ */
const HabitModal = {
  editId: null,
  selectedColor: '#00e5ff',
  colors: ['#00e5ff','#00e676','#ff6d00','#b388ff','#ffd740','#ff5252','#ff4081','#40c4ff','#69f0ae','#e040fb'],

  open(editId = null) {
    this.editId = editId;
    const modal = document.getElementById('habitModal');
    document.getElementById('habitModalTitle').textContent = editId ? 'Editar Hábito' : 'Novo Hábito';
    // Color swatches
    const picker = document.getElementById('habitColorPicker');
    picker.innerHTML = this.colors.map(c => `
      <div class="color-swatch ${c === this.selectedColor ? 'selected' : ''}" style="background:${c}" data-color="${c}" onclick="HabitModal.selectColor('${c}')"></div>
    `).join('');
    if (editId) {
      const h = HabitManager.getAll().find(h => h.id === editId);
      if (h) {
        document.getElementById('habitName').value = h.name;
        document.getElementById('habitDesc').value = h.desc;
        document.getElementById('habitCategory').value = h.category;
        document.getElementById('habitFreq').value = h.freq;
        document.getElementById('habitEmoji').value = h.emoji;
        this.selectedColor = h.color;
      }
    } else {
      document.getElementById('habitName').value = '';
      document.getElementById('habitDesc').value = '';
      document.getElementById('habitEmoji').value = '🎯';
    }
    modal.classList.add('open');
  },

  selectColor(c) {
    this.selectedColor = c;
    document.querySelectorAll('#habitColorPicker .color-swatch').forEach(s => {
      s.classList.toggle('selected', s.dataset.color === c);
    });
  },

  save() {
    const name = document.getElementById('habitName').value.trim();
    if (!name) { Toast.show('Nome do hábito é obrigatório.', 'error'); return; }
    const data = {
      name,
      desc: document.getElementById('habitDesc').value.trim(),
      category: document.getElementById('habitCategory').value,
      freq: document.getElementById('habitFreq').value,
      emoji: document.getElementById('habitEmoji').value || '🎯',
      color: this.selectedColor,
    };
    if (this.editId) {
      HabitManager.update(this.editId, data);
      Toast.show('Hábito atualizado!', 'success');
    } else {
      HabitManager.create(data);
      Gamify.addXP(10, 'Novo hábito criado');
      Toast.show('Hábito criado! +10 XP', 'success');
    }
    document.getElementById('habitModal').classList.remove('open');
    Renderer.renderHabits(window._habitFilter || 'all');
    Renderer.renderDashboard();
  },

  close() { document.getElementById('habitModal').classList.remove('open'); }
};

/* ══════════════════════════════════════════════
   MÓDULO: GoalModal — Modal de Metas
══════════════════════════════════════════════ */
const GoalModal = {
  editId: null,

  open(editId = null) {
    this.editId = editId;
    document.getElementById('goalModalTitle').textContent = editId ? 'Editar Meta' : 'Nova Meta';
    if (editId) {
      const g = GoalManager.getAll().find(g => g.id === editId);
      if (g) {
        document.getElementById('goalTitle').value = g.title;
        document.getElementById('goalDesc').value = g.desc;
        document.getElementById('goalTerm').value = g.term;
        document.getElementById('goalPriority').value = g.priority;
        document.getElementById('goalDeadline').value = g.deadline;
        document.getElementById('goalProgress').value = g.progress;
        document.getElementById('goalSubtasks').value = g.subtasks.map(s => s.text).join('\n');
      }
    } else {
      document.getElementById('goalTitle').value = '';
      document.getElementById('goalDesc').value = '';
      document.getElementById('goalDeadline').value = '';
      document.getElementById('goalProgress').value = '0';
      document.getElementById('goalSubtasks').value = '';
    }
    document.getElementById('goalModal').classList.add('open');
  },

  save() {
    const title = document.getElementById('goalTitle').value.trim();
    if (!title) { Toast.show('Título da meta é obrigatório.', 'error'); return; }
    const data = {
      title,
      desc: document.getElementById('goalDesc').value.trim(),
      term: document.getElementById('goalTerm').value,
      priority: document.getElementById('goalPriority').value,
      deadline: document.getElementById('goalDeadline').value,
      progress: parseInt(document.getElementById('goalProgress').value) || 0,
      subtasks: document.getElementById('goalSubtasks').value,
    };
    if (this.editId) {
      GoalManager.update(this.editId, data);
      Toast.show('Meta atualizada!', 'success');
    } else {
      GoalManager.create(data);
      Gamify.addXP(20, 'Nova meta criada');
      Toast.show('Meta criada! +20 XP', 'success');
    }
    document.getElementById('goalModal').classList.remove('open');
    Renderer.renderGoals(window._goalFilter || 'all');
    Renderer.renderDashboard();
  },

  close() { document.getElementById('goalModal').classList.remove('open'); }
};

/* ══════════════════════════════════════════════
   MÓDULO: App — Controlador Principal
══════════════════════════════════════════════ */
const App = {
  currentPage: 'dashboard',

  init() {
    // Init modules
    Toast.init();

    // Init global instances (atribuídas às vars let globais declaradas no topo)
    HabitManager = new HabitManagerClass();
    GoalManager  = new GoalManagerClass();
    Gamify       = new Gamification();
    Timer        = new FocusTimer();

    Profile.init();
    Timer.initUI();
    AIAssistant.init();

    // Nav
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this.navigate(link.dataset.page);
        // Close sidebar on mobile
        if (window.innerWidth <= 768) this.closeSidebar();
      });
    });

    // Sidebar toggle
    document.getElementById('menuBtn').addEventListener('click', () => this.openSidebar());
    document.getElementById('sidebarToggle').addEventListener('click', () => this.closeSidebar());
    document.getElementById('sidebarOverlay').addEventListener('click', () => this.closeSidebar());

    // Modals
    document.getElementById('addHabitBtn').addEventListener('click', () => HabitModal.open());
    document.getElementById('saveHabitBtn').addEventListener('click', () => HabitModal.save());
    document.getElementById('addGoalBtn').addEventListener('click', () => GoalModal.open());
    document.getElementById('saveGoalBtn').addEventListener('click', () => GoalModal.save());

    // Modal close buttons
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).classList.remove('open');
      });
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('open');
      });
    });

    // Habit filters
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        window._habitFilter = btn.dataset.filter;
        Renderer.renderHabits(btn.dataset.filter);
      });
    });

    // Goal tabs
    document.querySelectorAll('.goal-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.goal-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        window._goalFilter = btn.dataset.term;
        Renderer.renderGoals(btn.dataset.term);
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
        document.getElementById('fullscreenFocus').classList.add('hidden');
        document.getElementById('emojiPicker').classList.add('hidden');
      }
      if (e.key === ' ' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        if (this.currentPage === 'focus') { e.preventDefault(); Timer.toggle(); }
      }
    });

    // Resize charts
    window.addEventListener('resize', () => {
      if (this.currentPage === 'dashboard') Renderer.renderWeekChart();
      if (this.currentPage === 'stats') Renderer.renderStats();
    });

    // Initial render
    this.navigate('dashboard');
    this.updateGlobalUI();

    // Check achievements on load
    Gamify.checkAchievements();
  },

  navigate(page) {
    this.currentPage = page;
    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    // Show target
    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');
    const navLink = document.querySelector(`.nav-link[data-page="${page}"]`);
    if (navLink) navLink.classList.add('active');
    // Update title
    const titles = {
      dashboard: 'Dashboard', habits: 'Hábitos', goals: 'Metas',
      focus: 'Central de Foco', stats: 'Estatísticas',
      achievements: 'Conquistas', ai: 'IA Assistente', profile: 'Perfil'
    };
    document.getElementById('pageTitle').textContent = titles[page] || page;
    // Render page content
    setTimeout(() => {
      if (page === 'dashboard') Renderer.renderDashboard();
      if (page === 'habits') Renderer.renderHabits(window._habitFilter || 'all');
      if (page === 'goals') Renderer.renderGoals(window._goalFilter || 'all');
      if (page === 'stats') Renderer.renderStats();
      if (page === 'achievements') { Gamify.checkAchievements(); Renderer.renderAchievements(); }
      if (page === 'profile') Profile.renderStats();
    }, 50);
  },

  updateGlobalUI() {
    // Topbar XP
    document.getElementById('topXpNum').textContent = `${Gamify.data.xp} XP`;
    document.getElementById('topStreakNum').textContent = HabitManager.getMaxStreak();
    // Sidebar XP bar
    const xpProg = Gamify.getXPProgress();
    document.getElementById('sidebarXpFill').style.width = `${xpProg.pct * 100}%`;
    document.getElementById('sidebarLevel').textContent = `Nv. ${Gamify.data.level}`;
  },

  openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarOverlay').classList.add('open');
  },
  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
  }
};

/* ══════════════════════════════════════════════
   MÓDULO: Auth — Sistema de Autenticação
══════════════════════════════════════════════ */
const Auth = {
  STORAGE_KEY: 'metacore_auth_users',
  SESSION_KEY: 'metacore_auth_session',

  _getUsers() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      const users = raw ? JSON.parse(raw) : [];
      // Ensure default admin always exists
      if (!users.find(u => u.username === 'admin@123')) {
        users.unshift({ username: 'admin@123', password: 'admin123', name: 'Admin' });
        this._saveUsers(users);
      }
      return users;
    } catch { return [{ username: 'admin@123', password: 'admin123', name: 'Admin' }]; }
  },

  _saveUsers(users) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(users));
  },

  register(username, password, name) {
    const users = this._getUsers();
    const u = username.trim().toLowerCase();
    if (!u || u.length < 3) return { ok: false, field: 'user', msg: 'Usuário deve ter ao menos 3 caracteres.' };
    if (users.find(x => x.username.toLowerCase() === u)) return { ok: false, field: 'user', msg: 'Usuário já existe.' };
    if (!password || password.length < 6) return { ok: false, field: 'pass', msg: 'Senha deve ter ao menos 6 caracteres.' };
    users.push({ username: u, password, name: name.trim() || u });
    this._saveUsers(users);
    return { ok: true, user: { username: u, name: name.trim() || u } };
  },

  login(username, password) {
    const users = this._getUsers();
    const u = username.trim();
    const found = users.find(x => x.username.toLowerCase() === u.toLowerCase());
    if (!found) return { ok: false, field: 'user' };
    if (found.password !== password) return { ok: false, field: 'pass' };
    const session = { username: found.username, name: found.name, ts: Date.now() };
    sessionStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
    return { ok: true, user: session };
  },

  logout() {
    sessionStorage.removeItem(this.SESSION_KEY);
  },

  currentUser() {
    try {
      const raw = sessionStorage.getItem(this.SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },

  isLoggedIn() { return !!this.currentUser(); }
};

/* ══════════════════════════════════════════════
   MÓDULO: AuthUI — Interface de Autenticação
══════════════════════════════════════════════ */
const AuthUI = {
  switchTab(tab) {
    document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
    document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
    document.getElementById('panelLogin').classList.toggle('active', tab === 'login');
    document.getElementById('panelRegister').classList.toggle('active', tab === 'register');
    this._clearErrors();
  },

  _clearErrors() {
    document.querySelectorAll('.auth-error').forEach(e => e.classList.remove('show'));
    document.querySelectorAll('.auth-field input').forEach(i => i.classList.remove('error'));
  },

  _showError(fieldId, errId, msg) {
    const el = document.getElementById(fieldId);
    const err = document.getElementById(errId);
    if (el) el.classList.add('error');
    if (err) { if (msg) err.textContent = msg; err.classList.add('show'); }
  },

  login() {
    this._clearErrors();
    const user = document.getElementById('loginUser').value;
    const pass = document.getElementById('loginPass').value;
    if (!user.trim()) { this._showError('loginUser', 'loginUserErr', 'Informe seu usuário.'); return; }
    if (!pass) { this._showError('loginPass', 'loginPassErr', 'Informe sua senha.'); return; }
    const result = Auth.login(user, pass);
    if (!result.ok) {
      if (result.field === 'user') this._showError('loginUser', 'loginUserErr', 'Usuário não encontrado.');
      else this._showError('loginPass', 'loginPassErr', 'Senha incorreta.');
      return;
    }
    this._enterApp(result.user);
  },

  register() {
    this._clearErrors();
    const name = document.getElementById('regName').value.trim();
    const user = document.getElementById('regUser').value.trim();
    const pass = document.getElementById('regPass').value;
    const pass2 = document.getElementById('regPass2').value;
    let valid = true;
    if (!name) { this._showError('regName', 'regNameErr', 'Nome é obrigatório.'); valid = false; }
    if (!user || user.length < 3) { this._showError('regUser', 'regUserErr', 'Mínimo 3 caracteres.'); valid = false; }
    if (!pass || pass.length < 6) { this._showError('regPass', 'regPassErr', 'Mínimo 6 caracteres.'); valid = false; }
    if (pass !== pass2) { this._showError('regPass2', 'regPass2Err', 'As senhas não coincidem.'); valid = false; }
    if (!valid) return;
    const result = Auth.register(user, pass, name);
    if (!result.ok) {
      if (result.field === 'user') this._showError('regUser', 'regUserErr', result.msg);
      else this._showError('regPass', 'regPassErr', result.msg);
      return;
    }
    // Auto-login after register
    Auth.login(user, pass);
    this._enterApp(result.user);
    Toast.show(`🎉 Bem-vindo, ${name}! Conta criada com sucesso.`, 'success', 4000);
  },

  _enterApp(user) {
    const screen = document.getElementById('authScreen');
    screen.style.opacity = '0';
    screen.style.transform = 'scale(1.04)';
    screen.style.transition = 'all 0.5s cubic-bezier(0.4,0,0.2,1)';
    setTimeout(() => { screen.style.display = 'none'; }, 520);
    // Set name in profile if first login
    if (!Storage.get('profile_name')) {
      Storage.set('profile_name', user.name);
    }
    // Update sidebar user name
    const nameEls = document.querySelectorAll('#sidebarName, #dashGreetName, #profileDisplayName');
    const savedName = Storage.get('profile_name') || user.name;
    nameEls.forEach(el => { if (el) el.textContent = savedName; });
    document.getElementById('sidebarAvatar').textContent = savedName.charAt(0).toUpperCase();
  },

  logout() {
    Auth.logout();
    // Show auth screen again
    const screen = document.getElementById('authScreen');
    screen.style.display = 'flex';
    screen.style.opacity = '0';
    screen.style.transform = 'scale(0.96)';
    screen.style.transition = 'all 0.4s ease';
    setTimeout(() => { screen.style.opacity = '1'; screen.style.transform = 'scale(1)'; }, 20);
    // Clear login fields
    document.getElementById('loginUser').value = '';
    document.getElementById('loginPass').value = '';
    this._clearErrors();
    this.switchTab('login');
    App.closeSidebar();
  },

  init() {
    // Support Enter key in login/register forms
    ['loginUser','loginPass'].forEach(id => {
      document.getElementById(id)?.addEventListener('keydown', e => { if (e.key === 'Enter') this.login(); });
    });
    ['regName','regUser','regPass','regPass2'].forEach(id => {
      document.getElementById(id)?.addEventListener('keydown', e => { if (e.key === 'Enter') this.register(); });
    });

    // Check if already logged in (session persists during tab session)
    if (Auth.isLoggedIn()) {
      this._enterApp(Auth.currentUser());
    }
  }
};

/* ════════════════════════════════════════════════════════
   BOOT — Inicialização quando o DOM estiver pronto
════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  App.init();
  AuthUI.init();
  console.log('%c🚀 METACORE v1.0.0', 'font-size:16px;font-weight:bold;color:#00e5ff;background:#080c14;padding:8px 12px;border-radius:6px;');
  console.log('%cSistema de Evolução Pessoal com Gamificação e IA', 'color:#8899bb;');
});
