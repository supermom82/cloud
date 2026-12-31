/* ==========================================================================
   MOODBOX · app.js — 플레이어 로직
   - MP3 트랙: 단일 <audio> 엘리먼트
   - 자연의 소리(실시간): Web Audio API 로 무한히 생성 (겹침 없이 깔끔 전환)
   - 즐겨찾기·볼륨·셔플·반복: localStorage 에 저장
   ========================================================================== */
(() => {
  'use strict';

  /* ── 데이터 준비 ─────────────────────────────────────────────── */
  const PL = {};
  PLAYLISTS.forEach((p) => { PL[p.id] = p; p.tracks = []; });
  const TR = {};
  TRACKS.forEach((t) => {
    if (!t.kind) t.kind = 'mp3';   // kind 를 적지 않은 곡은 모두 MP3 트랙
    TR[t.id] = t;
    if (PL[t.playlist]) PL[t.playlist].tracks.push(t);
  });

  const LS_FAV = 'moodbox.favs.v1';
  const LS_VOL = 'moodbox.volume.v1';
  const LS_MODE = 'moodbox.mode.v1';
  const DEFAULT_ACCENT = '#C79A66';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const HEART_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

  /* ── 상태 ────────────────────────────────────────────────────── */
  const state = {
    playlist: 'all',
    favOnly: false,
    query: '',
    currentId: null,
    playing: false,
    shuffle: false,
    repeat: 'off',          // 'off' | 'all' | 'one'
    volume: 0.8,
    muted: false,
    sleepMode: 'off',       // 'off' | '10' | '20' | '30' | '60' | 'end'
    sleepEndsAt: 0,
    sheetOpen: false,
    seeking: false
  };

  let favs = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(LS_FAV) || '[]');
    if (Array.isArray(saved)) favs = new Set(saved.filter((id) => TR[id]));
  } catch (e) { /* 저장소를 쓸 수 없으면 빈 즐겨찾기로 시작 */ }
  try {
    const v = parseFloat(localStorage.getItem(LS_VOL));
    if (isFinite(v) && v >= 0 && v <= 1) state.volume = v;
  } catch (e) { /* 기본 볼륨 유지 */ }
  try {
    const m = JSON.parse(localStorage.getItem(LS_MODE) || '{}');
    state.shuffle = !!m.shuffle;
    state.repeat = ['off', 'all', 'one'].includes(m.repeat) ? m.repeat : 'off';
  } catch (e) { /* 기본 모드 유지 */ }

  function saveFavs() { try { localStorage.setItem(LS_FAV, JSON.stringify(Array.from(favs))); } catch (e) {} }
  function saveVolume() { try { localStorage.setItem(LS_VOL, String(state.volume)); } catch (e) {} }
  function saveMode() { try { localStorage.setItem(LS_MODE, JSON.stringify({ shuffle: state.shuffle, repeat: state.repeat })); } catch (e) {} }

  /* ── 작은 도우미 ──────────────────────────────────────────────── */
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const s = Math.floor(sec % 60);
    const m = Math.floor(sec / 60);
    return m + ':' + String(s).padStart(2, '0');
  }
  function fmtCountdown(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function curTrack() { return state.currentId ? TR[state.currentId] : null; }
  function effectiveVol() { return state.muted ? 0 : state.volume; }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  /* ══════════════════════════════════════════════════════════════
     Web Audio · 실시간 자연의 소리 (무한 재생)
     ══════════════════════════════════════════════════════════════ */
  const live = (() => {
    let ctx = null;
    let master = null;
    let noiseBuf = null;
    let active = null;          // 현재 울리고 있는 인스턴스

    function ensure() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = effectiveVol();
        master.connect(ctx.destination);
        const len = Math.floor(ctx.sampleRate * 3);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) { /* 다음 사용자 동작에서 다시 시도 */ }
      }
      return ctx;
    }

    function setVolume(v) {
      if (!ctx || !master) return;
      try { master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); } catch (e) { master.gain.value = v; }
    }

    /* 노드 도우미 */
    function noise(inst, loop = true) {
      const s = inst.ctx.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = loop;
      inst.sources.push(s);
      return s;
    }
    function filter(inst, type, freq, q) {
      const f = inst.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      if (q != null) f.Q.value = q;
      return f;
    }
    function gain(inst, v) {
      const g = inst.ctx.createGain();
      g.gain.value = v;
      return g;
    }
    function lfo(inst, freq, depth, param, phaseSec = 0, type = 'sine') {
      const o = inst.ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const g = inst.ctx.createGain();
      g.gain.value = depth;
      o.connect(g);
      g.connect(param);
      const now = inst.ctx.currentTime;
      o.start(phaseSec ? Math.max(0, now - phaseSec) : now);
      inst.sources.push(o);
    }
    function later(inst, fn, ms) {
      const id = setTimeout(() => { if (inst.alive) fn(); }, ms);
      inst.timers.push(id);
    }

    /* ── 무드별 사운드 빌더 ─────────────────────────────────── */
    const BUILD = {
      /* 봄날 창가의 가랑비: 잔잔한 봄비 + 부드러운 창가 바람 + 이따금 떨어지는 빗방울 */
      springRain(inst) {
        const c = inst.ctx;
        {
          const s = noise(inst);
          const hp = filter(inst, 'highpass', 1100, 0.4);
          const lp = filter(inst, 'lowpass', 6800, 0.3);
          const g = gain(inst, 0.36);
          s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const bp = filter(inst, 'bandpass', 2600, 0.55);
          const g = gain(inst, 0.24);
          lfo(inst, 0.11, 0.06, g.gain);
          s.connect(bp); bp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const lp = filter(inst, 'lowpass', 400, 0.5);
          const g = gain(inst, 0.5);
          lfo(inst, 0.07, 0.24, g.gain);
          s.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        const drop = () => {
          const now = c.currentTime;
          const o = c.createOscillator();
          o.type = 'sine';
          const f = 1300 + Math.random() * 1700;
          o.frequency.setValueAtTime(f, now);
          o.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.09);
          const g = c.createGain();
          const amp = 0.02 + Math.random() * 0.035;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(amp, now + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13 + Math.random() * 0.12);
          o.connect(g); g.connect(inst.out);
          o.start(now); o.stop(now + 0.35);
          later(inst, drop, 240 + Math.random() * 1100);
        };
        later(inst, drop, 500);
      },

      /* 여름 해변의 파도: 약 12초 주기로 밀려오고 빠지는 바다 */
      summerSurf(inst) {
        const W = 0.085; // 파도 주기 ≈ 11.8초
        {
          const s = noise(inst);
          const lp = filter(inst, 'lowpass', 180, 0.6);
          const g = gain(inst, 0.55);
          lfo(inst, W, 0.28, g.gain);
          lfo(inst, 0.04, 0.1, g.gain, 1.5);
          s.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const lp = filter(inst, 'lowpass', 520, 0.5);
          const g = gain(inst, 0.55);
          lfo(inst, W, 0.42, g.gain);
          s.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const bp = filter(inst, 'bandpass', 2200, 0.5);
          const g = gain(inst, 0.13);
          lfo(inst, W, 0.115, g.gain, 2.6);
          s.connect(bp); bp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const hp = filter(inst, 'highpass', 4200, 0.5);
          const g = gain(inst, 0.035);
          lfo(inst, W, 0.032, g.gain, 3.3);
          s.connect(hp); hp.connect(g); g.connect(inst.out); s.start();
        }
      },

      /* 가을 숲의 바람과 낙엽: 따뜻한 돌풍 + 바스락거리는 낙엽 + 은은한 풍경 종 */
      autumnLeaves(inst) {
        {
          const s = noise(inst);
          const bp = filter(inst, 'bandpass', 420, 0.55);
          const g = gain(inst, 0.85);
          lfo(inst, 0.06, 0.45, g.gain);
          lfo(inst, 0.17, 0.22, g.gain, 1.1);
          s.connect(bp); bp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const lp = filter(inst, 'lowpass', 240, 0.5);
          const g = gain(inst, 0.5);
          lfo(inst, 0.05, 0.25, g.gain);
          s.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const hp = filter(inst, 'highpass', 2600, 0.4);
          const lp = filter(inst, 'lowpass', 8200, 0.4);
          const g = gain(inst, 0.11);
          lfo(inst, 0.09, 0.075, g.gain, 1.8);
          lfo(inst, 0.29, 0.03, g.gain, 0.4);
          s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const chime = () => {
          const now = inst.ctx.currentTime;
          const notes = 1 + Math.floor(Math.random() * 3);
          for (let i = 0; i < notes; i++) {
            const t = now + i * (0.18 + Math.random() * 0.3);
            const f = scale[Math.floor(Math.random() * scale.length)];
            [[1, 1], [2.005, 0.32], [3.01, 0.12]].forEach(([mult, lvl]) => {
              const o = inst.ctx.createOscillator();
              o.type = 'sine';
              o.frequency.value = f * mult;
              const g = inst.ctx.createGain();
              const peak = 0.045 * lvl * (0.7 + Math.random() * 0.5);
              g.gain.setValueAtTime(0.0001, t);
              g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
              g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4 + Math.random() * 1.2);
              o.connect(g); g.connect(inst.out);
              o.start(t); o.stop(t + 4);
            });
          }
          later(inst, chime, 3200 + Math.random() * 5200);
        };
        later(inst, chime, 900);
      },

      /* 겨울밤 따뜻한 모닥불: 낮게 타오르는 불 + 톡톡 튀는 장작 소리 */
      winterFire(inst) {
        const c = inst.ctx;
        {
          const s = noise(inst);
          const lp = filter(inst, 'lowpass', 380, 0.5);
          const g = gain(inst, 0.62);
          lfo(inst, 0.31, 0.1, g.gain);
          lfo(inst, 1.7, 0.04, g.gain);
          s.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const lp = filter(inst, 'lowpass', 140, 0.5);
          const g = gain(inst, 0.6);
          s.connect(lp); lp.connect(g); g.connect(inst.out); s.start();
        }
        {
          const s = noise(inst);
          const bp = filter(inst, 'bandpass', 1300, 0.45);
          const g = gain(inst, 0.1);
          lfo(inst, 0.8, 0.035, g.gain, 0.3);
          s.connect(bp); bp.connect(g); g.connect(inst.out); s.start();
        }
        const crackle = () => {
          const now = c.currentTime;
          const isPop = Math.random() < 0.12;
          const s = c.createBufferSource();
          s.buffer = noiseBuf;
          s.loop = true;
          const off = Math.random() * (noiseBuf.duration - 0.3);
          const dur = isPop ? (0.09 + Math.random() * 0.1) : (0.012 + Math.random() * 0.055);
          const bp = c.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = isPop ? 700 + Math.random() * 500 : 1600 + Math.random() * 3200;
          bp.Q.value = isPop ? 1.2 : 1.6;
          const g = c.createGain();
          const amp = isPop ? (0.28 + Math.random() * 0.22) : (0.1 + Math.random() * 0.3);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(amp, now + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          s.connect(bp); bp.connect(g); g.connect(inst.out);
          s.start(now, off, dur + 0.03);
        };
        const tick = () => {
          if (Math.random() < 0.42) crackle();
          if (Math.random() < 0.3) crackle();
          later(inst, tick, 70 + Math.random() * 70);
        };
        later(inst, tick, 400);
      }
    };

    function start(kind) {
      const c = ensure();
      if (!c || !BUILD[kind]) return false;
      stop(0.05);
      const now = c.currentTime;
      const out = c.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.gain.exponentialRampToValueAtTime(1, now + 1.5); // 부드러운 페이드 인
      out.connect(master);
      const inst = { ctx: c, out, sources: [], timers: [], alive: true };
      active = inst;
      try { BUILD[kind](inst); } catch (e) { /* 무슨 일이 있어도 앱은 멈추지 않게 */ }
      return true;
    }

    function stop(fade = 0.4) {
      if (!active) return;
      const inst = active;
      active = null;
      inst.alive = false;
      inst.timers.forEach((id) => clearTimeout(id));
      const c = inst.ctx;
      const now = c.currentTime;
      const f = Math.max(fade, 0.05);
      try {
        const p = inst.out.gain;
        if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now);
        else p.cancelScheduledValues(now);
        p.exponentialRampToValueAtTime(0.0001, now + f);
      } catch (e) { /* 이미 멈춘 노드 */ }
      inst.sources.forEach((s) => { try { s.stop(now + f + 0.1); } catch (e) {} });
      setTimeout(() => { try { inst.out.disconnect(); } catch (e) {} }, (f + 0.4) * 1000);
    }

    function running() { return !!active; }

    return { start, stop, setVolume, running };
  })();

  /* ══════════════════════════════════════════════════════════════
     MP3 오디오 엘리먼트
     ══════════════════════════════════════════════════════════════ */
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.volume = effectiveVol();

  function startLive(engine) { live.start(engine); }
  function stopLive(fade) { live.stop(fade); }

  /* ── 재생 제어 ────────────────────────────────────────────────── */
  function playTrack(id) {
    const t = TR[id];
    if (!t) return;
    const prevId = state.currentId;

    if (t.kind === 'live') {
      state.currentId = id;                 // 먼저 바꿔야 mp3 의 pause 이벤트가 상태를 덮지 않음
      try { audio.pause(); } catch (e) {}
      stopLive(0.5);
      startLive(t.engine);
      state.playing = true;
    } else {
      stopLive(0.45);
      state.currentId = id;
      if (audio.dataset.trackId !== id || prevId !== id) {
        audio.dataset.trackId = id;
        audio.src = t.src;
        audio.load();
        try { audio.currentTime = 0; } catch (e) {}
      }
      state.playing = true;
      const pr = audio.play();
      if (pr && typeof pr.catch === 'function') {
        pr.catch((err) => {
          if (err && err.name === 'AbortError') return;
          state.playing = false;
          sync();
          showToast('소리를 재생할 수 없어요. 다시 한번 눌러 주세요.');
        });
      }
    }
    refreshAccent();
    sync();
    setMediaSession();
  }

  function togglePlay() {
    const t = curTrack();
    if (!t) {
      const vis = getVisible();
      const first = vis[0] || TRACKS[0];
      if (first) playTrack(first.id);
      return;
    }
    if (t.kind === 'live') {
      if (live.running()) { stopLive(0.3); state.playing = false; sync(); }
      else { startLive(t.engine); state.playing = true; sync(); }
      return;
    }
    if (audio.paused) {
      const pr = audio.play();
      if (pr && typeof pr.catch === 'function') pr.catch(() => {});
    } else {
      audio.pause();
    }
  }

  function getVisible() {
    const q = state.query.trim().toLowerCase();
    return TRACKS.filter((t) => {
      if (state.favOnly && !favs.has(t.id)) return false;
      if (state.playlist !== 'all' && t.playlist !== state.playlist) return false;
      if (q) {
        const p = PL[t.playlist];
        const hay = [t.title, t.sub, p.name, p.en, p.mood, p.desc].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }
  function queue() {
    const v = getVisible();
    return v.length ? v : TRACKS;
  }

  function step(dir, auto = false) {
    const q = queue();
    if (!q.length) return;
    const cur = curTrack();

    if (state.repeat === 'one' && auto && cur) {
      if (cur.kind === 'mp3') {
        try { audio.currentTime = 0; } catch (e) {}
        const pr = audio.play();
        if (pr && typeof pr.catch === 'function') pr.catch(() => {});
      } else {
        stopLive(0.2);
        startLive(cur.engine);
      }
      return;
    }

    const idx = cur ? q.findIndex((t) => t.id === cur.id) : -1;

    if (state.shuffle && q.length > 1) {
      let r;
      do { r = Math.floor(Math.random() * q.length); } while (r === idx);
      playTrack(q[r].id);
      return;
    }

    let n = idx + dir;
    if (n >= q.length) {
      if (auto && state.repeat !== 'all') { endPlayback(); return; }
      n = 0;
    }
    if (n < 0) n = q.length - 1;
    playTrack(q[n].id);
  }

  function prevTrack() {
    const cur = curTrack();
    if (cur && cur.kind === 'mp3' && audio.currentTime > 3) {
      try { audio.currentTime = 0; } catch (e) {}
      return;
    }
    step(-1, false);
  }

  function endPlayback() {
    if (live.running()) stopLive(0.4);
    state.playing = false;
    try { audio.pause(); } catch (e) {}
    sync();
  }

  /* ── 오디오 이벤트 ────────────────────────────────────────────── */
  audio.addEventListener('play', () => {
    const t = curTrack();
    if (t && t.kind === 'mp3') { state.playing = true; sync(); }
  });
  audio.addEventListener('pause', () => {
    const t = curTrack();
    if (t && t.kind === 'mp3') { state.playing = false; sync(); }
  });
  audio.addEventListener('timeupdate', onTime);
  audio.addEventListener('loadedmetadata', onTime);
  audio.addEventListener('durationchange', onTime);
  audio.addEventListener('ended', () => {
    if (state.sleepMode === 'end') {
      state.sleepMode = 'off';
      state.sleepEndsAt = 0;
      updateSleepUI();
      showToast('수면 타이머가 끝나 재생을 멈췄어요');
      endPlayback();
      return;
    }
    step(1, true);
  });
  audio.addEventListener('error', () => {
    const t = curTrack();
    if (t && t.kind === 'mp3' && audio.error) {
      state.playing = false;
      sync();
      showToast('소리를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  });

  function onTime() {
    updateProgress();
    updateMediaPosition();
  }

  /* ── 볼륨 ─────────────────────────────────────────────────────── */
  function applyVolume(save) {
    const v = effectiveVol();
    audio.volume = v;
    live.setVolume(v);
    const vol = $('#vol');
    if (vol) {
      vol.value = state.volume;
      vol.style.setProperty('--p', Math.round(state.volume * 100) + '%');
      $('#vol-pct').textContent = Math.round(state.volume * 100);
    }
    const mute = $('#btn-mute');
    if (mute) {
      const silent = state.muted || state.volume === 0;
      mute.classList.toggle('is-muted', silent);
      mute.setAttribute('aria-label', silent ? '음소거 해제' : '음소거');
    }
    if (save) saveVolume();
  }

  /* ── 수면 타이머 ──────────────────────────────────────────────── */
  function setSleep(mode) {
    const cur = curTrack();
    if (mode === 'off') {
      state.sleepMode = 'off';
      state.sleepEndsAt = 0;
      showToast('수면 타이머를 껐어요');
    } else if (mode === 'end') {
      state.sleepMode = 'end';
      state.sleepEndsAt = 0;
      showToast(cur && cur.kind === 'live' ? '다음 곡이 끝나면 재생을 멈춰요' : '이 곡이 끝나면 재생을 멈춰요');
    } else {
      state.sleepMode = String(mode);
      state.sleepEndsAt = Date.now() + Number(mode) * 60000;
      showToast(mode + '분 뒤에 재생을 멈춰요');
    }
    updateSleepUI();
  }

  function sleepCountdown() {
    if (state.sleepMode === 'off' || state.sleepMode === 'end') return '';
    const ms = state.sleepEndsAt - Date.now();
    if (ms <= 0) return '00:00';
    return fmtCountdown(ms);
  }

  function updateSleepUI() {
    $$('#sleep-chips .chip').forEach((ch) => ch.classList.toggle('is-on', ch.dataset.sleep === state.sleepMode));
    updateSleepStatus();
    updateDockSub();
  }

  function updateSleepStatus() {
    const el = $('#sleep-status');
    if (!el) return;
    if (state.sleepMode === 'off') {
      el.textContent = '꺼짐';
      el.classList.add('is-off');
      return;
    }
    el.classList.remove('is-off');
    if (state.sleepMode === 'end') {
      const t = curTrack();
      el.textContent = (!t || t.kind === 'mp3') ? '이 곡이 끝나면 정지' : '다음 곡이 끝나면 정지';
      return;
    }
    el.textContent = '⏳ ' + sleepCountdown() + ' 뒤 정지';
  }

  function fadeOutAndPause() {
    const t = curTrack();
    if (!t) return;
    if (t.kind === 'live') {
      stopLive(1.6);
      state.playing = false;
      sync();
      return;
    }
    if (audio.paused) { state.playing = false; sync(); return; }
    const startVol = audio.volume;
    const t0 = performance.now();
    const dur = 1200;
    const id = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      try { audio.volume = startVol * Math.max(0.0001, 1 - k); } catch (e) {}
      if (k >= 1) {
        clearInterval(id);
        audio.pause();
        audio.volume = effectiveVol();
      }
    }, 40);
  }

  setInterval(() => {
    if (state.sleepMode === 'off' || state.sleepMode === 'end') return;
    const ms = state.sleepEndsAt - Date.now();
    if (ms <= 0) {
      state.sleepMode = 'off';
      state.sleepEndsAt = 0;
      updateSleepUI();
      showToast('수면 타이머가 끝나 재생을 멈췄어요');
      fadeOutAndPause();
      return;
    }
    updateSleepStatus();
    updateDockSub();
  }, 250);

  /* ── Media Session (iPhone / Mac 잠금화면 · 이어폰 버튼) ──────── */
  let lastPosPush = 0;
  function setMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      const t = curTrack();
      if (!t) { navigator.mediaSession.metadata = null; return; }
      const p = PL[t.playlist];
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title,
          artist: p.name + ' · ' + t.sub,
          album: 'MOODBOX',
          artwork: [
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }
          ]
        });
      }
    } catch (e) { /* 지원하지 않는 브라우저는 조용히 넘어감 */ }
    updateMediaPosition();
  }

  function updateMediaPosition() {
    if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
    const t = curTrack();
    if (!t || t.kind !== 'mp3') return;
    const dur = audio.duration;
    if (!isFinite(dur) || dur <= 0) return;
    const now = performance.now();
    if (now - lastPosPush < 900) return;
    lastPosPush = now;
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(Math.max(audio.currentTime || 0, 0), dur)
      });
    } catch (e) { /* position state 무시 */ }
  }

  function setupMediaSession() {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (action, fn) => { try { ms.setActionHandler(action, fn); } catch (e) {} };
    set('play', () => { if (!state.playing) togglePlay(); });
    set('pause', () => { if (state.playing) togglePlay(); });
    set('previoustrack', () => prevTrack());
    set('nexttrack', () => step(1, false));
    set('seekto', (d) => {
      const t = curTrack();
      if (t && t.kind === 'mp3' && d && d.seekTime != null) {
        try { audio.currentTime = d.seekTime; } catch (e) {}
      }
    });
    set('seekbackward', (d) => {
      const t = curTrack();
      if (t && t.kind === 'mp3') audio.currentTime = Math.max(0, audio.currentTime - ((d && d.seekOffset) || 10));
    });
    set('seekforward', (d) => {
      const t = curTrack();
      if (t && t.kind === 'mp3') audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + ((d && d.seekOffset) || 10));
    });
    set('stop', () => endPlayback());
  }

  /* ── 무드 색 (aura) ───────────────────────────────────────────── */
  function refreshAccent() {
    let hex = DEFAULT_ACCENT;
    if (state.playlist !== 'all') hex = PL[state.playlist].accent;
    else if (state.currentId) hex = PL[TR[state.currentId].playlist].accent;
    const root = document.documentElement;
    root.style.setProperty('--accent', hex);
    root.dataset.accent = hex;
  }

  /* ── 렌더링: 플레이리스트 카드 ────────────────────────────────── */
  function buildCards() {
    const grid = $('#playlist-grid');
    grid.innerHTML = '';
    PLAYLISTS.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mood-card';
      b.dataset.id = p.id;
      b.style.setProperty('--c', p.accent);
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', p.name + ' 플레이리스트 보기');
      const n = p.tracks.length;
      b.innerHTML =
        '<span class="mood-top">' +
          '<span class="mood-disc"><span class="mood-emoji" aria-hidden="true">' + p.emoji + '</span></span>' +
          '<span class="mood-count">' + (p.id === 'nature-seasons' ? '자연음 ' + n : n + '곡') + '</span>' +
          '<span class="mood-live" aria-hidden="true"><i></i>재생 중</span>' +
        '</span>' +
        '<span class="mood-name">' + esc(p.name) + '</span>' +
        '<span class="mood-en">' + esc(p.en) + '</span>' +
        '<span class="mood-desc">' + esc(p.desc) + '</span>' +
        '<span class="mood-cta" aria-hidden="true">' + (p.id === 'nature-seasons' ? '자연의 소리 듣기' : '모아 듣기') + '</span>';
      b.addEventListener('click', () => selectPlaylist(p.id));
      grid.appendChild(b);
    });
  }

  function selectPlaylist(id) {
    state.playlist = state.playlist === id ? 'all' : id;
    refreshAccent();
    renderTracks();
  }

  /* ── 렌더링: 곡 목록 ──────────────────────────────────────────── */
  function updateHeader() {
    const pl = state.playlist !== 'all' ? PL[state.playlist] : null;
    $('#lib-title').textContent = state.favOnly
      ? (pl ? pl.name + ' · 즐겨찾기' : '즐겨찾기')
      : (pl ? pl.name : '전체 곡');
    $('#lib-eyebrow').textContent = state.favOnly
      ? ('FAVORITES' + (pl ? ' · ' + pl.en : ''))
      : (pl ? pl.en + ' · PLAYLIST' : 'ALL TRACKS');
    $('#lib-count').textContent = getVisible().length + '곡';
    $('#fav-count').textContent = String(favs.size);
    $('#lib-clear').hidden = !(state.playlist !== 'all' || state.query.trim() !== '');
  }

  function updateEmpty(list) {
    const box = $('#empty');
    if (list.length) { box.hidden = true; return; }
    box.hidden = false;
    let title = '이 무드에는 아직 곡이 없어요';
    let sub = '다른 플레이리스트를 골라 보세요.';
    if (state.favOnly && favs.size === 0) { title = '아직 즐겨찾기가 없어요'; sub = '곡 오른쪽의 하트를 누르면 여기에 모여요.'; }
    else if (state.favOnly) { title = '이 무드에는 즐겨찾기가 없어요'; sub = '다른 무드에서 마음에 드는 곡에 하트를 눌러 보세요.'; }
    else if (state.query.trim()) { title = '검색 결과가 없어요'; sub = '다른 낱말로 검색하거나 ‘전체 보기’를 눌러 보세요.'; }
    $('#empty-title').textContent = title;
    $('#empty-sub').textContent = sub;
  }

  function renderTracks() {
    const list = getVisible();
    const wrap = $('#track-list');
    wrap.innerHTML = '';
    list.forEach((t, i) => {
      const p = PL[t.playlist];
      const isFav = favs.has(t.id);
      const row = document.createElement('div');
      row.className = 'track-row';
      row.setAttribute('role', 'listitem');
      row.dataset.id = t.id;
      row.dataset.playlist = t.playlist;
      row.style.setProperty('--c', p.accent);
      row.innerHTML =
        '<button class="track-main" type="button" aria-label="' + esc(t.title) + ' 듣기">' +
          '<span class="track-idx"><span class="idx-num">' + String(i + 1).padStart(2, '0') + '</span>' +
            '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></span>' +
          '<span class="track-info"><span class="track-title">' + esc(t.title) + '</span>' +
            '<span class="track-sub">' + esc(p.name) + ' · ' + esc(t.sub) + '</span></span>' +
          '<span class="mood-badge">' + esc(p.mood) + '</span>' +
          '<span class="track-dur' + (t.kind === 'live' ? ' live' : '') + '">' + (t.kind === 'live' ? '∞' : fmtTime(t.dur)) + '</span>' +
        '</button>' +
        '<button class="fav-btn' + (isFav ? ' is-fav' : '') + '" type="button" aria-label="' + (isFav ? '즐겨찾기 해제' : '즐겨찾기') + '" aria-pressed="' + isFav + '">' + HEART_SVG + '</button>';
      row.querySelector('.track-main').addEventListener('click', () => onRowClick(t.id));
      row.querySelector('.fav-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleFav(t.id); });
      wrap.appendChild(row);
    });
    updateEmpty(list);
    updateHeader();
    sync();
  }

  function onRowClick(id) {
    if (state.currentId === id) togglePlay();
    else playTrack(id);
  }

  function toggleFav(id) {
    if (!TR[id]) return;
    const on = !favs.has(id);
    if (on) favs.add(id); else favs.delete(id);
    saveFavs();
    renderTracks();
    showToast(on ? '♥ 즐겨찾기에 담았어요' : '즐겨찾기에서 뺐어요');
  }

  /* ── 렌더링: 지금 재생 중 (독 · 시트) ─────────────────────────── */
  function updateDockSub() {
    const el = $('#dock-sub');
    if (!el) return;
    const t = curTrack();
    if (!t) { el.textContent = '플레이리스트에서 마음에 드는 곡을 눌러 보세요'; return; }
    const p = PL[t.playlist];
    const cd = sleepCountdown();
    el.textContent = p.name + ' · ' + (cd ? '⏱ ' + cd + ' 뒤 정지' : t.sub);
  }

  function updateProgress() {
    const t = curTrack();
    const fill = $('#dock-progress-fill');
    const seek = $('#seek');
    if (!t) {
      fill.style.width = '0%';
      seek.value = 0;
      seek.style.setProperty('--p', '0%');
      $('#t-cur').textContent = '0:00';
      $('#t-dur').textContent = '0:00';
      return;
    }
    if (t.kind === 'live') { fill.style.width = '100%'; return; }
    const dur = (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (t.dur || 0);
    const cur = Math.min(audio.currentTime || 0, dur || 0);
    const pct = dur ? (cur / dur) * 100 : 0;
    fill.style.width = pct.toFixed(2) + '%';
    if (!state.seeking) {
      if (dur) {
        if (Math.abs((parseFloat(seek.max) || 0) - dur) > 0.5) seek.max = dur.toFixed(1);
      } else {
        seek.max = 100;
      }
      seek.value = cur.toFixed(1);
      seek.style.setProperty('--p', pct.toFixed(2) + '%');
      $('#t-cur').textContent = fmtTime(cur);
      $('#t-dur').textContent = fmtTime(dur);
    }
  }

  function updateTransportState() {
    const sh = $('#btn-shuffle');
    sh.classList.toggle('is-on', state.shuffle);
    sh.setAttribute('aria-pressed', String(state.shuffle));
    sh.title = state.shuffle ? '셔플: 켜짐' : '셔플: 꺼짐';
    const rp = $('#btn-repeat');
    rp.classList.toggle('is-on', state.repeat !== 'off');
    rp.classList.toggle('is-repeat-one', state.repeat === 'one');
    rp.setAttribute('aria-pressed', String(state.repeat !== 'off'));
    const label = state.repeat === 'off' ? '반복: 끄기' : state.repeat === 'all' ? '반복: 전체' : '반복: 1곡';
    rp.setAttribute('aria-label', label);
    rp.title = label;
  }

  function sync() {
    const t = curTrack();
    const p = t ? PL[t.playlist] : null;
    const root = document.documentElement;
    root.classList.toggle('is-playing', !!state.playing);

    /* 곡 행 */
    $$('.track-row').forEach((row) => {
      const on = row.dataset.id === state.currentId;
      row.classList.toggle('is-active', on);
      row.classList.toggle('is-playing', on && state.playing);
    });

    /* 무드 카드 */
    $$('.mood-card').forEach((card) => {
      const id = card.dataset.id;
      const on = state.playlist === id;
      card.classList.toggle('is-on', on);
      card.setAttribute('aria-pressed', String(on));
      card.classList.toggle('is-playing', !!(state.playing && t && t.playlist === id));
    });

    /* 하단 독 */
    const dock = $('#dock');
    const isLive = !!(t && t.kind === 'live');
    dock.classList.toggle('is-live', isLive);
    $('#dock-title').textContent = t ? t.title : '아직 고른 곡이 없어요';
    const dockEmoji = $('#dock-emoji');
    dockEmoji.textContent = p ? p.emoji : '♪';
    dockEmoji.classList.toggle('is-idle', !t);
    dockEmoji.style.background = t ? p.accent : '';
    const playLabel = state.playing ? '일시정지' : '재생';
    $('#dock-play').setAttribute('aria-label', playLabel);
    $('#btn-play').setAttribute('aria-label', playLabel);

    /* 펼친 플레이어 시트 */
    const sheet = $('#sheet');
    sheet.classList.toggle('is-playing', state.playing && !isLive);
    $('#sheet-mood').textContent = p ? p.name : 'MOODBOX';
    $('#vinyl-emoji').textContent = p ? p.emoji : '♪';
    $('#vinyl-label').style.background = p
      ? 'radial-gradient(circle at 34% 28%, rgba(255,255,255,.5) 0%, transparent 46%), ' + p.accent
      : '';
    $('#sheet-title').textContent = t ? t.title : '곡을 골라 주세요';
    $('#sheet-sub').textContent = t ? (p.name + ' · ' + t.sub) : '플레이리스트에서 마음에 드는 곡을 눌러 보세요';
    const seek = $('#seek');
    const times = $('.seek-times');
    seek.hidden = isLive;
    times.hidden = isLive;
    $('#live-note').hidden = !isLive;

    updateDockSub();
    updateProgress();
    updateTransportState();
    updateSleepUI();

    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.playbackState = state.playing ? 'playing' : 'paused'; } catch (e) {}
    }
  }

  /* ── 플레이어 시트 열기 / 닫기 ────────────────────────────────── */
  function openSheet() {
    if (state.sheetOpen) return;
    state.sheetOpen = true;
    const sheet = $('#sheet');
    const bd = $('#sheet-backdrop');
    bd.hidden = false;
    sheet.hidden = false;
    void sheet.offsetWidth; // 전환 애니메이션 시작점 고정
    bd.classList.add('is-open');
    sheet.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    document.body.classList.add('sheet-lock');
    sync();
  }
  function closeSheet() {
    if (!state.sheetOpen) return;
    state.sheetOpen = false;
    const sheet = $('#sheet');
    const bd = $('#sheet-backdrop');
    bd.classList.remove('is-open');
    sheet.classList.remove('is-open');
    document.body.style.overflow = '';
    document.body.classList.remove('sheet-lock');
    setTimeout(() => {
      if (!state.sheetOpen) { sheet.hidden = true; bd.hidden = true; }
    }, 480);
  }

  /* ── 이벤트 연결 ──────────────────────────────────────────────── */
  function bind() {
    $('#tab-all').addEventListener('click', () => setFavTab(false));
    $('#tab-fav').addEventListener('click', () => setFavTab(true));

    $('#search').addEventListener('input', (e) => {
      state.query = e.target.value || '';
      renderTracks();
    });

    $('#lib-clear').addEventListener('click', () => {
      state.playlist = 'all';
      state.query = '';
      $('#search').value = '';
      refreshAccent();
      renderTracks();
    });

    $('#dock-open').addEventListener('click', openSheet);
    $('#dock-expand').addEventListener('click', openSheet);
    $('#sheet-close').addEventListener('click', closeSheet);
    $('#sheet-backdrop').addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.sheetOpen) closeSheet(); });

    $('#dock-play').addEventListener('click', togglePlay);
    $('#btn-play').addEventListener('click', togglePlay);
    $('#dock-prev').addEventListener('click', prevTrack);
    $('#btn-prev').addEventListener('click', prevTrack);
    $('#dock-next').addEventListener('click', () => step(1, false));
    $('#btn-next').addEventListener('click', () => step(1, false));

    $('#btn-shuffle').addEventListener('click', () => {
      state.shuffle = !state.shuffle;
      saveMode();
      updateTransportState();
      showToast(state.shuffle ? '셔플 재생을 켰어요' : '셔플 재생을 껐어요');
    });
    $('#btn-repeat').addEventListener('click', () => {
      state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
      saveMode();
      updateTransportState();
      showToast(state.repeat === 'off' ? '반복: 끄기' : state.repeat === 'all' ? '반복: 전체 곡' : '반복: 이 곡만');
    });

    const seek = $('#seek');
    seek.addEventListener('input', () => {
      state.seeking = true;
      const v = parseFloat(seek.value) || 0;
      const dur = parseFloat(seek.max) || 0;
      seek.style.setProperty('--p', (dur ? (v / dur) * 100 : 0).toFixed(2) + '%');
      $('#t-cur').textContent = fmtTime(v);
    });
    const commitSeek = () => {
      const v = parseFloat(seek.value) || 0;
      const t = curTrack();
      if (t && t.kind === 'mp3' && isFinite(audio.duration)) {
        try { audio.currentTime = Math.min(v, audio.duration - 0.1); } catch (e) {}
      }
      state.seeking = false;
    };
    seek.addEventListener('change', commitSeek);
    seek.addEventListener('pointerup', commitSeek);

    $('#vol').addEventListener('input', (e) => {
      const v = Math.min(1, Math.max(0, parseFloat(e.target.value) || 0));
      state.volume = v;
      if (v > 0) state.muted = false;
      applyVolume(true);
    });
    $('#btn-mute').addEventListener('click', () => {
      if (state.volume === 0) { state.volume = 0.6; state.muted = false; }
      else state.muted = !state.muted;
      applyVolume(true);
    });

    $('#sleep-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      setSleep(btn.dataset.sleep);
    });
  }

  function setFavTab(on) {
    state.favOnly = on;
    $('#tab-all').classList.toggle('is-on', !on);
    $('#tab-fav').classList.toggle('is-on', on);
    $('#tab-all').setAttribute('aria-selected', String(!on));
    $('#tab-fav').setAttribute('aria-selected', String(on));
    renderTracks();
  }

  /* ── 시작 ─────────────────────────────────────────────────────── */
  buildCards();
  applyVolume(false);
  refreshAccent();
  setupMediaSession();
  bind();
  updateHeader();
  renderTracks();
})();
