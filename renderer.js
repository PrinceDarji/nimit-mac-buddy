(() => {
  'use strict';

  const STORAGE_KEY = 'create_media_studio_companion_v1';
  const WATER_INTERVAL_MS = 90 * 60 * 1000;   // 90 minutes
  const STRETCH_INTERVAL_MS = 120 * 60 * 1000; // 120 minutes
  const GANG_INTERVAL_MS = 38 * 60 * 1000;    // ~38 minutes autonomous check-in
  const SLEEPY_IDLE_MS = 5 * 60 * 1000;       // 5 minutes of inactivity
  const WORKING_IDLE_MS = 4000;               // 4 seconds of typing silence

  // ---------------------------------------------------------------------------
  // 1. 60fps Spring Physics Simulator
  // ---------------------------------------------------------------------------
  class Spring {
    constructor(initial = 0, stiffness = 240, damping = 18) {
      this.value = initial;
      this.target = initial;
      this.velocity = 0;
      this.stiffness = stiffness;
      this.damping = damping;
    }

    impulse(v) {
      this.velocity += v;
    }

    step(dt) {
      const force = (this.target - this.value) * this.stiffness;
      this.velocity += force * dt;
      this.velocity *= Math.exp(-this.damping * dt);
      this.value += this.velocity * dt;
      return this.value;
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Subtle Web Audio API Studio Chimes
  // ---------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.07, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    hype() {
      // Soft lo-fi blip
      this.tone(392, 523.25, 0.12, 'sine', 0.05);
    }

    irritated() {
      // Vinyl/mic tap
      this.tone(480, 320, 0.11, 'triangle', 0.055, 0);
      this.tone(340, 240, 0.14, 'triangle', 0.055, 0.1);
    }

    poke() {
      // Mic pop recoil
      this.tone(210, 490, 0.15, 'triangle', 0.075);
    }

    water() {
      // Soft gulp chime
      this.tone(340, 500, 0.09, 'sine', 0.055, 0);
      this.tone(420, 630, 0.09, 'sine', 0.055, 0.11);
      this.tone(520, 780, 0.11, 'sine', 0.055, 0.22);
    }

    stretch() {
      [440, 554.37, 659.25, 880].forEach((freq, i) => {
        this.tone(freq, freq, 0.22, 'sine', 0.045, i * 0.08);
      });
    }

    stageMode() {
      // Warm stage chord + crowd-cheer shimmer
      [261.63, 329.63, 392.0, 523.25, 659.25].forEach((freq, i) => {
        this.tone(freq, freq * 1.01, 0.28, 'triangle', 0.055, i * 0.06);
      });
      this.tone(783.99, 1046.5, 0.32, 'sine', 0.045, 0.28);
    }

    celebrate() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this.tone(freq, freq, 0.2, 'triangle', 0.055, i * 0.07);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Non-Repeating Dialogue Bank (Dynamic {userName} & {taskName})
  // ---------------------------------------------------------------------------
  const DIALOGUE = {
    hype_up: [
      'Bars.',
      'That’s a hook right there.',
      'The studio’s alive today.',
      'Keep that cadence going, {userName}.',
      'Clean take. Run it back.'
    ],
    irritated: [
      "Bro chill, I'm trying to mix this!",
      'Yo, hands off the capsule, {userName}!',
      'Easy on the gain knob, man!'
    ],
    poke: [
      'Yo, mind the mic!',
      'Check one, two... RUDE.',
      "Don't bump the table!",
      'Watch the pop filter, {userName}!'
    ],
    stage_mode: [
      'ONE DAY, SOLD OUT CROWD.',
      'Got that chulll to hit the stage!',
      'Lights on. Mic hot. Let’s go.',
      'Hands up! Create Media live!',
      'Hear that crowd, {userName}?!'
    ],
    gang_shoutout: [
      'Call the gang, we need a late-night session.',
      'Send the draft to the boys.',
      'Studio table > everything else.',
      'Yo {userName}, when are the boys pulling up?'
    ],
    water_break: [
      'Drink water, {userName}. Save those vocals. 💧',
      'Hydration check, {userName}. Protect the chords! 💧',
      '90-min vocal check: sip some water, bro. 💧'
    ],
    stretch_break: [
      'Stand up, shake it out, {userName}. Back to the grind in 2.',
      'Shoulder roll, {userName}. Studio posture check!',
      'Stretch it out—next verse hits harder after a reset.'
    ],
    working_laptop: [
      'Locked in on Create Media mode.',
      'Building the empire, {userName}.',
      'Clean deck, clean flow.'
    ],
    working_notebook: [
      'Scribbling bars with you, {userName}.',
      'Catching a melody right here...',
      'Ink on paper. Keep cooking.'
    ],
    dizzy: [
      'Whoa—mic check, room is spinning!',
      'Easy on the boom arm, {userName}!'
    ],
    sleepy: [
      'Zzz... dreaming of sold-out arenas...',
      'Standby mode... mic cooling down...'
    ],
    wake: [
      'Mic hot! Back in the booth, {userName}.',
      'Where were we? Beat’s still warm.'
    ],
    task_start: [
      'Locked in on "{taskName}"! Let’s cook.',
      '"{taskName}" — clock is rolling, {userName}.'
    ],
    task_nudge: [
      'Still cooking on "{taskName}", {userName}.',
      'Stay in the pocket on "{taskName}".',
      'Keep stacking bars on "{taskName}"!'
    ],
    task_complete: [
      'Done with "{taskName}", {userName}! Sold out energy! ✨',
      'Wrapped "{taskName}"! That’s a wrap, {userName}! 🎤'
    ]
  };

  const lastLineIndex = {};
  function pickLine(key, vars = {}) {
    const list = DIALOGUE[key] || ['...'];
    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === lastLineIndex[key]) {
      idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    lastLineIndex[key] = idx;

    let text = list[idx];
    const safeName = (vars.userName || 'bro').trim();
    text = text.replace(/\{userName\}/g, safeName);
    if (vars.taskName) {
      text = text.replace(/\{taskName\}/g, vars.taskName);
    }
    return text;
  }

  // ---------------------------------------------------------------------------
  // 4. DOM References
  // ---------------------------------------------------------------------------
  const petContainer = document.getElementById('pet-container');
  const stageAura = document.getElementById('stage-aura');
  const mascotSvg = document.getElementById('mascot-svg');
  const micRig = document.getElementById('mic-rig');
  const groundShadow = document.getElementById('ground-shadow');
  const headphonesEl = document.getElementById('headphones');
  const headphoneGlow = document.getElementById('headphone-glow');
  const leftArm = document.getElementById('leftArm');
  const rightArm = document.getElementById('rightArm');
  const leftFoot = document.getElementById('leftFoot');
  const rightFoot = document.getElementById('rightFoot');
  const recLed = document.getElementById('rec-led');
  const recHalo = document.getElementById('rec-halo');

  const eyesOpen = document.getElementById('eyes-open');
  const eyesHappy = document.getElementById('eyes-happy');
  const eyesClosed = document.getElementById('eyes-closed');
  const eyesAngry = document.getElementById('eyes-angry');
  const eyesDizzy = document.getElementById('eyes-dizzy');
  const eyesHype = document.getElementById('eyes-hype');
  const pupilLeft = document.getElementById('pupil-left');
  const pupilRight = document.getElementById('pupil-right');
  const mouthPath = document.getElementById('mouth-path');

  const propSpotlight = document.getElementById('prop-spotlight');
  const propTable = document.getElementById('prop-table');
  const propLaptop = document.getElementById('prop-laptop');
  const propNotebook = document.getElementById('prop-notebook');
  const propMiniMic = document.getElementById('prop-mini-mic');
  const propWaterBottle = document.getElementById('prop-water-bottle');

  const speechBubble = document.getElementById('speech-bubble');
  const speechText = document.getElementById('speech-text');
  const particleLayer = document.getElementById('particle-layer');

  const onboardingCard = document.getElementById('onboarding-card');
  const onboardingForm = document.getElementById('onboarding-form');
  const onboardingInput = document.getElementById('onboarding-input');

  const tutorialCard = document.getElementById('tutorial-card');
  const tutorialTitle = document.getElementById('tutorial-title');
  const tutorialStepBadge = document.getElementById('tutorial-step-badge');
  const tutorialBody = document.getElementById('tutorial-body');
  const tutorialSkipBtn = document.getElementById('tutorial-skip');
  const tutorialNextBtn = document.getElementById('tutorial-next');

  const taskModal = document.getElementById('task-modal');
  const taskForm = document.getElementById('task-form');
  const taskNameInput = document.getElementById('task-name-input');
  const modeStopwatchBtn = document.getElementById('mode-stopwatch');
  const modeCountdownBtn = document.getElementById('mode-countdown');
  const countdownOptions = document.getElementById('countdown-options');
  const taskMinsInput = document.getElementById('task-mins-input');
  const taskCancelBtn = document.getElementById('task-cancel');
  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));

  const taskPill = document.getElementById('task-pill');
  const taskPillName = document.getElementById('task-pill-name');
  const taskPillClock = document.getElementById('task-pill-clock');
  const taskPauseBtn = document.getElementById('task-pause-btn');
  const taskStopBtn = document.getElementById('task-stop-btn');
  const timerTriggerBtn = document.getElementById('timer-trigger-btn');

  // ---------------------------------------------------------------------------
  // 5. Persistent State & Settings
  // ---------------------------------------------------------------------------
  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  const saved = loadSavedState();
  const state = {
    mode: 'idle', // idle | head_pat | irritated | poke | stage_mode | dragging | dizzy | working | gang_shoutout | water_break | stretch_break | sleepy
    userName: typeof saved.userName === 'string' ? saved.userName : '',
    hasCompletedTutorial: Boolean(saved.hasCompletedTutorial),
    completedTasksCount: typeof saved.completedTasksCount === 'number' ? saved.completedTasksCount : 0,
    x: typeof saved.x === 'number' ? saved.x : null,
    y: typeof saved.y === 'number' ? saved.y : null,
    remindersEnabled: saved.remindersEnabled !== undefined ? saved.remindersEnabled : true,
    muted: Boolean(saved.muted),
    screenWidth: window.innerWidth,
    screenHeight: window.innerHeight,
    cursorX: window.innerWidth / 2,
    cursorY: window.innerHeight / 2,
    lastActivityAt: Date.now(),
    lastTypingAt: 0,
    workingProp: 'laptop', // 'laptop' | 'notebook'
    workPropSwitchAt: 0,
    modeTimer: null,
    speechTimer: null,
    isBlinking: false,
    nextBlinkAt: Date.now() + 2600,
    patScore: 0,
    lastPatAngle: 0,
    lastPatPos: null,
    patBurstCount: 0,
    patBurstResetAt: 0,
    headphoneGlowLevel: 0,
    recFlashUntil: 0,
    isDragging: false,
    dragMoved: false,
    dragStartMouseX: 0,
    dragStartMouseY: 0,
    dragOffsetX: 0,
    dragOffsetY: 0,
    dragSamples: [],
    particleCooldown: 0,
    tutorialActive: false,
    tutorialStep: 0,
    task: saved.activeTask || null // { name, mode: 'stopwatch'|'countdown', durationSec, elapsedSec, paused }
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        userName: state.userName,
        hasCompletedTutorial: state.hasCompletedTutorial,
        completedTasksCount: state.completedTasksCount,
        x: state.x,
        y: state.y,
        remindersEnabled: state.remindersEnabled,
        muted: state.muted,
        activeTask: state.task
      }));
    } catch {
      // Ignore storage quota errors
    }
  }

  const sound = new SoundEngine();
  sound.muted = state.muted;

  // ---------------------------------------------------------------------------
  // 6. Spring Instances & Visual Helpers
  // ---------------------------------------------------------------------------
  const springs = {
    scaleX: new Spring(1, 290, 17),
    scaleY: new Spring(1, 290, 17),
    translateY: new Spring(0, 260, 18),
    rotation: new Spring(0, 220, 15),
    headBob: new Spring(0, 200, 14),
    headphoneY: new Spring(-16, 200, 16), // -16 = tilted on top of head, 0 = locked over ears, 8 = slipped down
    headphoneTilt: new Spring(-10, 200, 16),
    leftArmRot: new Spring(0, 220, 16),
    rightArmRot: new Spring(0, 220, 16),
    leftFootRot: new Spring(0, 200, 14),
    rightFootRot: new Spring(0, 200, 14),
    pupilX: new Spring(0, 180, 18),
    pupilY: new Spring(0, 180, 18)
  };

  const MOUTHS = {
    smirk: 'M99 111 Q110 118 122 109',
    hypeGrin: 'M95 109 Q110 124 125 109 Q110 114 95 109 Z',
    singingOpen: 'M100 108 Q110 104 120 108 Q121 122 110 122 Q99 122 100 108 Z',
    grit: 'M99 113 L121 113',
    shocked: 'M104 111 A6 6 0 1 0 116 111 A6 6 0 1 0 104 111',
    sleepy: 'M102 113 Q110 116 118 113',
    gulp: 'M105 110 A5 6 0 1 0 115 110 A5 6 0 1 0 105 110'
  };

  function setMouth(key) {
    const d = MOUTHS[key] || MOUTHS.smirk;
    mouthPath.setAttribute('d', d);
    if (key === 'hypeGrin' || key === 'singingOpen' || key === 'shocked' || key === 'gulp') {
      mouthPath.setAttribute('fill', '#111111');
    } else {
      mouthPath.setAttribute('fill', 'none');
    }
  }

  function setEyes(mode) {
    eyesOpen.classList.toggle('hidden', mode !== 'open');
    eyesHappy.classList.toggle('hidden', mode !== 'happy');
    eyesClosed.classList.toggle('hidden', mode !== 'closed');
    eyesAngry.classList.toggle('hidden', mode !== 'angry');
    eyesDizzy.classList.toggle('hidden', mode !== 'dizzy');
    eyesHype.classList.toggle('hidden', mode !== 'hype');
  }

  function hideAllProps() {
    propSpotlight.classList.add('hidden');
    stageAura.classList.add('hidden');
    propLaptop.classList.add('hidden');
    propNotebook.classList.add('hidden');
    propMiniMic.classList.add('hidden');
    propWaterBottle.classList.add('hidden');
  }

  function showSpeech(text, durationMs = 3600, accent = '') {
    clearTimeout(state.speechTimer);
    speechText.textContent = text;
    speechBubble.className = 'speech-bubble';
    if (accent) speechBubble.classList.add(accent);
    // Position speech bubble cleanly if near top of screen
    if (state.y < 130) {
      speechBubble.style.bottom = 'auto';
      speechBubble.style.top = '122px';
    } else {
      speechBubble.style.top = 'auto';
      speechBubble.style.bottom = '118px';
    }
    if (durationMs > 0) {
      state.speechTimer = setTimeout(() => {
        speechBubble.classList.add('hidden');
      }, durationMs);
    }
  }

  function hideSpeech() {
    clearTimeout(state.speechTimer);
    speechBubble.classList.add('hidden');
  }

  // ---------------------------------------------------------------------------
  // 7. Particle System
  // ---------------------------------------------------------------------------
  const particles = [];

  function spawnParticle(type, opts = {}) {
    const el = document.createElement('div');
    el.className = 'particle';

    const p = {
      el,
      x: opts.x ?? 85,
      y: opts.y ?? 56,
      vx: opts.vx ?? (Math.random() - 0.5) * 44,
      vy: opts.vy ?? (-45 - Math.random() * 35),
      gravity: opts.gravity ?? 24,
      life: 0,
      maxLife: opts.maxLife ?? 1.15,
      rot: opts.rot ?? 0,
      vRot: opts.vRot ?? (Math.random() - 0.5) * 180
    };

    if (type === 'note') {
      const notes = ['♪', '♫', '♬'];
      el.textContent = notes[Math.floor(Math.random() * notes.length)];
      el.style.color = Math.random() > 0.4 ? '#FFB703' : '#EF233C';
      el.style.fontSize = `${13 + Math.random() * 5}px`;
    } else if (type === 'spark') {
      el.classList.add('particle-spark');
      el.style.background = Math.random() > 0.35 ? '#FFB703' : '#EF233C';
      p.gravity = 160;
      p.vy = -85 - Math.random() * 75;
      p.vx = (Math.random() - 0.5) * 135;
    } else if (type === 'doodle') {
      const doodles = ['✦', '★', '///', 'BARS'];
      el.textContent = doodles[Math.floor(Math.random() * doodles.length)];
      el.style.color = '#18181B';
      el.style.fontSize = '10px';
    } else if (type === 'droplet') {
      el.classList.add('particle-droplet');
      p.gravity = 140;
    } else if (type === 'steam') {
      el.classList.add('particle-steam');
      p.gravity = -14;
      p.vy = -34;
    } else if (type === 'zzz') {
      el.textContent = 'Z';
      el.style.color = '#E4E4E7';
      el.style.fontSize = `${11 + Math.random() * 5}px`;
      p.gravity = -8;
      p.vx = 14 + Math.random() * 14;
      p.vy = -26;
      p.maxLife = 1.65;
    }

    particleLayer.appendChild(el);
    particles.push(p);
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.el.remove();
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      const progress = p.life / p.maxLife;
      const opacity = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
      p.el.style.opacity = opacity.toFixed(2);
      p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${p.rot.toFixed(1)}deg)`;
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Positioning & Click-Through Hit-Testing
  // ---------------------------------------------------------------------------
  function clampPosition(x, y) {
    const pad = 8;
    const w = 108;
    const h = 122;
    const maxX = Math.max(pad, state.screenWidth - w - pad);
    const maxY = Math.max(pad, state.screenHeight - h - pad - 24);
    return {
      x: Math.min(Math.max(pad, x), maxX),
      y: Math.min(Math.max(pad, y), maxY)
    };
  }

  function applyContainerTransform() {
    petContainer.style.transform = `translate3d(${Math.round(state.x)}px, ${Math.round(state.y)}px, 0)`;
  }

  function resetPosition() {
    state.x = state.screenWidth - 134;
    state.y = state.screenHeight - 154;
    applyContainerTransform();
    saveState();
  }

  function isInteractiveUIActive() {
    return (
      !onboardingCard.classList.contains('hidden') ||
      !tutorialCard.classList.contains('hidden') ||
      !taskModal.classList.contains('hidden')
    );
  }

  function updateMousePassthrough(clientX, clientY) {
    if (state.isDragging || isInteractiveUIActive()) {
      window.studioAPI?.setIgnoreMouseEvents(false);
      return;
    }

    const targets = [mascotSvg, timerTriggerBtn];
    if (!speechBubble.classList.contains('hidden')) targets.push(speechBubble);
    if (!taskPill.classList.contains('hidden')) targets.push(taskPill);

    const overInteractive = targets.some((el) => {
      const rect = el.getBoundingClientRect();
      return (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      );
    });

    window.studioAPI?.setIgnoreMouseEvents(!overInteractive);
  }

  // ---------------------------------------------------------------------------
  // 9. Finite State Machine (10 Studio Mic States)
  // ---------------------------------------------------------------------------
  function enterMode(newMode, opts = {}) {
    clearTimeout(state.modeTimer);
    if (state.mode === newMode && !opts.force) return;

    state.mode = newMode;
    hideAllProps();
    state.headphoneGlowLevel = 0;

    // Default spring targets
    springs.scaleX.target = 1;
    springs.scaleY.target = 1;
    springs.translateY.target = 0;
    springs.rotation.target = 0;
    springs.headphoneY.target = -16;
    springs.headphoneTilt.target = -10;
    springs.leftArmRot.target = 0;
    springs.rightArmRot.target = 0;
    springs.leftFootRot.target = 0;
    springs.rightFootRot.target = 0;

    switch (newMode) {
      case 'idle': {
        setEyes(state.isBlinking ? 'closed' : 'open');
        setMouth('smirk');
        if (state.task && !state.task.paused) {
          // Keep subtle locked-in look when a task timer is running
          springs.headphoneY.target = 0;
          springs.headphoneTilt.target = 0;
        }
        break;
      }

      case 'head_pat': {
        setEyes('happy');
        setMouth('hypeGrin');
        springs.headphoneY.target = -12;
        springs.headphoneTilt.target = -6;
        state.headphoneGlowLevel = 1;
        sound.hype();
        showSpeech(pickLine('hype_up', { userName: state.userName }), 2600, 'accent-amber');
        spawnParticle('note', { x: 48, y: 36 });
        spawnParticle('note', { x: 118, y: 32 });
        if (state.tutorialActive && state.tutorialStep === 0) {
          advanceTutorial();
        }
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'head_pat') enterMode('idle');
        }, 1800);
        break;
      }

      case 'irritated': {
        setEyes('angry');
        setMouth('grit');
        springs.rotation.impulse(-220);
        springs.scaleX.impulse(1.8);
        springs.scaleY.impulse(-1.8);
        sound.irritated();
        spawnParticle('steam', { x: 26, y: 52, vx: -36 });
        spawnParticle('steam', { x: 132, y: 52, vx: 36 });
        showSpeech(pickLine('irritated', { userName: state.userName }), 3000, 'accent-red');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'irritated') enterMode('idle');
        }, 2800);
        break;
      }

      case 'poke': {
        setEyes('angry');
        setMouth('shocked');
        state.recFlashUntil = Date.now() + 900;
        springs.scaleX.impulse(3.2);
        springs.scaleY.impulse(-3.0);
        springs.translateY.impulse(-130);
        springs.rotation.impulse(Math.random() > 0.5 ? 260 : -260);
        sound.poke();
        showSpeech(pickLine('poke', { userName: state.userName }), 2400, 'accent-red');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'poke') enterMode('idle');
        }, 1100);
        break;
      }

      case 'stage_mode': {
        const durationMs = opts.durationMs || 6000;
        setEyes('hype');
        setMouth('singingOpen');
        propSpotlight.classList.remove('hidden');
        stageAura.classList.remove('hidden');
        propMiniMic.classList.remove('hidden');
        springs.headphoneY.target = 0;
        springs.headphoneTilt.target = 0;
        springs.leftArmRot.target = -125; // Throw one arm up!
        springs.rightArmRot.target = -18;
        state.headphoneGlowLevel = 1;
        springs.translateY.impulse(-180);
        springs.scaleY.impulse(2.2);
        sound.stageMode();

        for (let i = 0; i < 8; i++) {
          spawnParticle('spark', { x: 82 + (Math.random() - 0.5) * 40, y: 42 });
          if (i % 2 === 0) spawnParticle('note', { x: 40 + i * 16, y: 28 });
        }

        if (!opts.silent) {
          showSpeech(pickLine('stage_mode', { userName: state.userName }), Math.min(durationMs, 4200), 'accent-amber');
        }

        if (state.tutorialActive && state.tutorialStep === 1) {
          advanceTutorial();
        }

        state.modeTimer = setTimeout(() => {
          if (state.mode === 'stage_mode') enterMode('idle');
        }, durationMs);
        break;
      }

      case 'dragging': {
        setEyes('open');
        setMouth('shocked');
        springs.scaleX.target = 0.94;
        springs.scaleY.target = 1.08;
        break;
      }

      case 'dizzy': {
        setEyes('dizzy');
        setMouth('shocked');
        springs.scaleX.impulse(2.4);
        springs.scaleY.impulse(-2.2);
        showSpeech(pickLine('dizzy', { userName: state.userName }), 2200, 'accent-amber');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'dizzy') enterMode('idle');
        }, 2000);
        break;
      }

      case 'working': {
        setEyes('open');
        setMouth('grit');
        springs.headphoneY.target = 0;
        springs.headphoneTilt.target = 0;
        springs.leftArmRot.target = 22;
        springs.rightArmRot.target = -22;

        if (state.workingProp === 'notebook') {
          propNotebook.classList.remove('hidden');
        } else {
          propLaptop.classList.remove('hidden');
        }

        if (opts.announce) {
          const lineKey = state.workingProp === 'notebook' ? 'working_notebook' : 'working_laptop';
          showSpeech(pickLine(lineKey, { userName: state.userName }), 2600);
        }
        break;
      }

      case 'gang_shoutout': {
        setEyes('happy');
        setMouth('hypeGrin');
        springs.translateY.impulse(-90);
        sound.hype();
        showSpeech(pickLine('gang_shoutout', { userName: state.userName }), 4200, 'accent-amber');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'gang_shoutout') enterMode('idle');
        }, 4200);
        break;
      }

      case 'water_break': {
        setEyes('happy');
        setMouth('gulp');
        propWaterBottle.classList.remove('hidden');
        springs.rotation.target = -14;
        springs.rightArmRot.target = -55;
        springs.translateY.impulse(-120);
        sound.water();
        for (let i = 0; i < 4; i++) {
          setTimeout(() => {
            spawnParticle('droplet', { x: 108 + (Math.random() - 0.5) * 24, y: 46 });
          }, i * 180);
        }
        showSpeech(pickLine('water_break', { userName: state.userName }), 5000);
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'water_break') enterMode('idle');
        }, 4600);
        break;
      }

      case 'stretch_break': {
        setEyes('happy');
        setMouth('hypeGrin');
        springs.leftArmRot.target = -132;
        springs.rightArmRot.target = 132;
        springs.scaleX.target = 0.92;
        springs.scaleY.target = 1.1;
        sound.stretch();
        showSpeech(pickLine('stretch_break', { userName: state.userName }), 5200, 'accent-amber');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'stretch_break') enterMode('idle');
        }, 4800);
        break;
      }

      case 'sleepy': {
        setEyes('closed');
        setMouth('sleepy');
        springs.headphoneY.target = 6;
        springs.headphoneTilt.target = 14;
        springs.translateY.target = 4;
        showSpeech(pickLine('sleepy', { userName: state.userName }), 3200);
        break;
      }
    }
  }

  function noteActivity(wakeSpeech = false) {
    const wasSleepy = state.mode === 'sleepy';
    state.lastActivityAt = Date.now();
    if (wasSleepy) {
      enterMode('idle');
      if (wakeSpeech) {
        showSpeech(pickLine('wake', { userName: state.userName }), 2400);
      }
    }
  }

  function handleTypingSignal() {
    noteActivity(false);
    const now = Date.now();
    state.lastTypingAt = now;

    // Alternate between laptop (Create Media) and lyric notebook every ~18s of active typing
    if (now - state.workPropSwitchAt > 18000) {
      state.workingProp = state.workingProp === 'laptop' ? 'notebook' : 'laptop';
      state.workPropSwitchAt = now;
    }

    if (['idle', 'sleepy', 'working'].includes(state.mode)) {
      if (state.mode !== 'working') {
        enterMode('working', { announce: Math.random() < 0.35 });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Onboarding & 5-Step Interactive Tutorial
  // ---------------------------------------------------------------------------
  const TUTORIAL_STEPS = [
    {
      title: 'Hype Me Up',
      body: 'Slowly hover/rub over my head to hype me up. (Just don’t overdo it while I’m mixing...)'
    },
    {
      title: 'Poke & Stage Mode',
      body: 'Click me to poke, or double-click to trigger LIVE ON STAGE mode with the spotlight!'
    },
    {
      title: 'Drag & Studio Mirror',
      body: 'Drag me anywhere on your screen! When you start typing, I’ll lock in with my laptop or lyric notebook.'
    },
    {
      title: 'Session Timer & Breaks',
      body: 'Start a stopwatch or countdown from my tray icon or hover button. I’ll also remind you to hydrate every 90m and stretch every 2h.'
    },
    {
      title: 'Mic Hot, {userName}!',
      body: 'You’re locked in, {userName}! Right-click my System Tray icon anytime for Stage Mode, chimes, or to change your name.'
    }
  ];

  function openOnboarding(isRename = false) {
    onboardingInput.value = isRename ? state.userName : '';
    onboardingCard.classList.remove('hidden');
    window.studioAPI?.setIgnoreMouseEvents(false);
    setTimeout(() => onboardingInput.focus(), 40);
  }

  function startTutorial() {
    state.tutorialActive = true;
    state.tutorialStep = 0;
    renderTutorialStep();
    tutorialCard.classList.remove('hidden');
    window.studioAPI?.setIgnoreMouseEvents(false);
  }

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[state.tutorialStep];
    const safeName = state.userName || 'bro';
    tutorialTitle.textContent = step.title;
    tutorialStepBadge.textContent = `${state.tutorialStep + 1}/${TUTORIAL_STEPS.length}`;
    tutorialBody.textContent = step.body.replace(/\{userName\}/g, safeName);
    tutorialNextBtn.textContent = state.tutorialStep === TUTORIAL_STEPS.length - 1 ? 'Got it!' : 'Next';
  }

  function advanceTutorial() {
    if (!state.tutorialActive) return;
    if (state.tutorialStep < TUTORIAL_STEPS.length - 1) {
      state.tutorialStep += 1;
      renderTutorialStep();
    } else {
      finishTutorial();
    }
  }

  function finishTutorial() {
    state.tutorialActive = false;
    state.hasCompletedTutorial = true;
    tutorialCard.classList.add('hidden');
    saveState();
    enterMode('stage_mode', { durationMs: 3200, silent: true });
    showSpeech(`Mic hot, ${state.userName || 'bro'}! Let’s make a classic. 🎤`, 3200, 'accent-amber');
  }

  onboardingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const cleaned = onboardingInput.value.trim().slice(0, 24);
    if (!cleaned) return;
    const firstTime = !state.userName;
    state.userName = cleaned;
    saveState();
    onboardingCard.classList.add('hidden');
    sound.hype();
    if (firstTime || !state.hasCompletedTutorial) {
      startTutorial();
    } else {
      showSpeech(`Locked in, ${state.userName}!`, 2600, 'accent-amber');
    }
  });

  tutorialSkipBtn.addEventListener('click', finishTutorial);
  tutorialNextBtn.addEventListener('click', advanceTutorial);

  // ---------------------------------------------------------------------------
  // 11. Custom Task Counter / Timer
  // ---------------------------------------------------------------------------
  let selectedTaskMode = 'stopwatch';

  function setTaskMode(mode) {
    selectedTaskMode = mode;
    modeStopwatchBtn.classList.toggle('active', mode === 'stopwatch');
    modeCountdownBtn.classList.toggle('active', mode === 'countdown');
    countdownOptions.classList.toggle('hidden', mode !== 'countdown');
  }

  function openTaskModal() {
    taskNameInput.value = '';
    setTaskMode('stopwatch');
    taskModal.classList.remove('hidden');
    window.studioAPI?.setIgnoreMouseEvents(false);
    setTimeout(() => taskNameInput.focus(), 40);
  }

  function closeTaskModal() {
    taskModal.classList.add('hidden');
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  function renderTaskPill() {
    if (!state.task) {
      taskPill.classList.add('hidden');
      return;
    }
    taskPill.classList.remove('hidden');
    taskPill.classList.toggle('paused', Boolean(state.task.paused));
    taskPillName.textContent = state.task.name;
    taskPauseBtn.textContent = state.task.paused ? '▶' : '⏸';

    const displaySec =
      state.task.mode === 'countdown'
        ? Math.max(0, state.task.durationSec - state.task.elapsedSec)
        : state.task.elapsedSec;
    taskPillClock.textContent = formatClock(displaySec);
  }

  function startTask(name, mode, mins) {
    state.task = {
      name: name.trim() || 'Studio Session',
      mode,
      durationSec: mode === 'countdown' ? Math.max(1, mins) * 60 : 0,
      elapsedSec: 0,
      paused: false
    };
    saveState();
    renderTaskPill();
    sound.hype();
    enterMode('working', { force: true });
    showSpeech(pickLine('task_start', { userName: state.userName, taskName: state.task.name }), 3200, 'accent-amber');
  }

  function completeTask(fromCountdown = false) {
    if (!state.task) return;
    const taskName = state.task.name;
    state.task = null;
    state.completedTasksCount += 1;
    saveState();
    renderTaskPill();

    sound.celebrate();
    // Mini Stage Mode spotlight celebration!
    enterMode('stage_mode', { durationMs: 4200, silent: true, force: true });
    const line = fromCountdown
      ? pickLine('task_complete', { userName: state.userName, taskName })
      : `Wrapped "${taskName}", ${state.userName || 'bro'}! ✨`;
    showSpeech(line, 4400, 'accent-amber');
  }

  timerTriggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openTaskModal();
  });

  modeStopwatchBtn.addEventListener('click', () => setTaskMode('stopwatch'));
  modeCountdownBtn.addEventListener('click', () => setTaskMode('countdown'));
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      taskMinsInput.value = btn.dataset.mins;
    });
  });

  taskCancelBtn.addEventListener('click', closeTaskModal);

  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = taskNameInput.value.trim() || 'Studio Session';
    const mins = parseInt(taskMinsInput.value, 10) || 25;
    closeTaskModal();
    startTask(name, selectedTaskMode, mins);
  });

  taskPauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.task) return;
    state.task.paused = !state.task.paused;
    saveState();
    renderTaskPill();
  });

  taskStopBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    completeTask(false);
  });

  // Tick active task timer every second
  setInterval(() => {
    if (!state.task || state.task.paused) return;
    state.task.elapsedSec += 1;
    renderTaskPill();

    if (state.task.elapsedSec % 10 === 0) saveState();

    // Occasional encouraging nudge every 10 minutes
    if (state.task.elapsedSec > 0 && state.task.elapsedSec % 600 === 0 && state.mode === 'idle') {
      showSpeech(
        pickLine('task_nudge', { userName: state.userName, taskName: state.task.name }),
        3400,
        'accent-amber'
      );
    }

    if (state.task.mode === 'countdown' && state.task.elapsedSec >= state.task.durationSec) {
      completeTask(true);
    }
  }, 1000);

  // ---------------------------------------------------------------------------
  // 12. Pointer Interactions (Pet/Hype, Poke, Double-Click Stage Mode, Drag)
  // ---------------------------------------------------------------------------
  let clickTimeout = null;

  mascotSvg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    noteActivity(true);
    state.isDragging = true;
    state.dragMoved = false;
    state.dragStartMouseX = e.clientX;
    state.dragStartMouseY = e.clientY;
    state.dragOffsetX = e.clientX - state.x;
    state.dragOffsetY = e.clientY - state.y;
    state.dragSamples = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
    petContainer.classList.add('dragging');
    mascotSvg.setPointerCapture(e.pointerId);
  });

  mascotSvg.addEventListener('pointermove', (e) => {
    if (state.isDragging) {
      const dist = Math.hypot(e.clientX - state.dragStartMouseX, e.clientY - state.dragStartMouseY);
      if (!state.dragMoved && dist > 5) {
        state.dragMoved = true;
        enterMode('dragging');
      }
      if (state.dragMoved) {
        const clamped = clampPosition(e.clientX - state.dragOffsetX, e.clientY - state.dragOffsetY);
        const dx = clamped.x - state.x;
        state.x = clamped.x;
        state.y = clamped.y;
        applyContainerTransform();

        springs.rotation.target = Math.max(-18, Math.min(18, dx * 0.9));
        const now = performance.now();
        state.dragSamples.push({ x: e.clientX, y: e.clientY, t: now });
        if (state.dragSamples.length > 6) state.dragSamples.shift();
      }
      return;
    }

    // Head-pat / Hype-up detection on upper capsule area
    const rect = mascotSvg.getBoundingClientRect();
    const relY = (e.clientY - rect.top) / rect.height;
    if (relY < 0.48 && ['idle', 'head_pat', 'working'].includes(state.mode)) {
      const pos = { x: e.clientX, y: e.clientY };
      if (state.lastPatPos) {
        const move = Math.hypot(pos.x - state.lastPatPos.x, pos.y - state.lastPatPos.y);
        state.patScore += move;
        if (state.patScore > 65) {
          state.patScore = 0;
          const now = Date.now();
          if (now > state.patBurstResetAt) {
            state.patBurstCount = 0;
          }
          state.patBurstCount += 1;
          state.patBurstResetAt = now + 4500;

          if (state.patBurstCount >= 4) {
            state.patBurstCount = 0;
            enterMode('irritated', { force: true });
          } else {
            springs.headBob.impulse(140);
            enterMode('head_pat', { force: true });
          }
        }
      }
      state.lastPatPos = pos;
    } else {
      state.lastPatPos = null;
      state.patScore = 0;
    }
  });

  mascotSvg.addEventListener('pointerup', (e) => {
    if (!state.isDragging) return;
    state.isDragging = false;
    petContainer.classList.remove('dragging');
    try {
      mascotSvg.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }

    if (state.dragMoved) {
      // Calculate release velocity for dizzy check
      let speed = 0;
      if (state.dragSamples.length >= 2) {
        const first = state.dragSamples[0];
        const last = state.dragSamples[state.dragSamples.length - 1];
        const dtSec = Math.max(0.016, (last.t - first.t) / 1000);
        speed = Math.hypot(last.x - first.x, last.y - first.y) / dtSec;
      }
      saveState();

      // Crisp squash-and-stretch landing bounce
      springs.scaleX.impulse(2.6);
      springs.scaleY.impulse(-2.5);
      springs.translateY.impulse(110);

      if (speed > 1350) {
        enterMode('dizzy', { force: true });
      } else {
        enterMode('idle', { force: true });
      }
      return;
    }

    // Distinguish single click (poke) vs double click (stage_mode)
    if (clickTimeout) {
      clearTimeout(clickTimeout);
      clickTimeout = null;
      enterMode('stage_mode', { force: true });
    } else {
      clickTimeout = setTimeout(() => {
        clickTimeout = null;
        enterMode('poke', { force: true });
      }, 230);
    }
  });

  window.addEventListener('mousemove', (e) => {
    state.cursorX = e.clientX;
    state.cursorY = e.clientY;
    updateMousePassthrough(e.clientX, e.clientY);
  });

  window.addEventListener('keydown', () => {
    if (isInteractiveUIActive()) return;
    handleTypingSignal();
  });

  // ---------------------------------------------------------------------------
  // 13. IPC Bridges (Cursor, Typing, Tray Actions)
  // ---------------------------------------------------------------------------
  window.studioAPI?.onCursorPosition((pos) => {
    if (!pos) return;
    state.cursorX = pos.x;
    state.cursorY = pos.y;
  });

  window.studioAPI?.onTypingActivity(() => {
    handleTypingSignal();
  });

  window.studioAPI?.onTrayAction((action, payload) => {
    noteActivity(false);
    switch (action) {
      case 'stage_mode':
        enterMode('stage_mode', { force: true });
        break;
      case 'start_task':
        openTaskModal();
        break;
      case 'water_break':
        enterMode('water_break', { force: true });
        break;
      case 'stretch_break':
        enterMode('stretch_break', { force: true });
        break;
      case 'toggle_reminders':
        state.remindersEnabled = Boolean(payload);
        saveState();
        break;
      case 'toggle_mute':
        state.muted = Boolean(payload);
        sound.muted = state.muted;
        saveState();
        break;
      case 'change_name':
        openOnboarding(true);
        break;
      case 'replay_tutorial':
        startTutorial();
        break;
      case 'reset_position':
        resetPosition();
        showSpeech('Back on the studio desk!', 2200);
        break;
      case 'screen_resized':
        if (payload?.width && payload?.height) {
          state.screenWidth = payload.width;
          state.screenHeight = payload.height;
          const clamped = clampPosition(state.x, state.y);
          state.x = clamped.x;
          state.y = clamped.y;
          applyContainerTransform();
          saveState();
        }
        break;
    }
  });

  // ---------------------------------------------------------------------------
  // 14. Autonomous Timers (Hydration 90m, Stretch 2h, Gang Shoutout, Idle/Sleep)
  // ---------------------------------------------------------------------------
  setInterval(() => {
    if (!state.remindersEnabled || isInteractiveUIActive() || state.mode === 'dragging') return;
    if (state.mode === 'idle' || state.mode === 'working') {
      enterMode('water_break', { force: true });
    }
  }, WATER_INTERVAL_MS);

  setInterval(() => {
    if (!state.remindersEnabled || isInteractiveUIActive() || state.mode === 'dragging') return;
    if (state.mode === 'idle' || state.mode === 'working') {
      enterMode('stretch_break', { force: true });
    }
  }, STRETCH_INTERVAL_MS);

  setInterval(() => {
    if (isInteractiveUIActive() || state.mode !== 'idle') return;
    enterMode('gang_shoutout', { force: true });
  }, GANG_INTERVAL_MS);

  setInterval(() => {
    const now = Date.now();
    // Auto-tuck working prop after 4 seconds of typing silence (unless task timer is running)
    if (state.mode === 'working' && now - state.lastTypingAt > WORKING_IDLE_MS) {
      if (!state.task || state.task.paused) {
        enterMode('idle');
      } else {
        // Keep headphones on & settle back to idle groove while timer ticks
        enterMode('idle');
      }
    }

    // Sleepy after 5 mins of inactivity (if no active task timer)
    if (
      state.mode === 'idle' &&
      (!state.task || state.task.paused) &&
      now - state.lastActivityAt > SLEEPY_IDLE_MS
    ) {
      enterMode('sleepy');
    }
  }, 1000);

  // ---------------------------------------------------------------------------
  // 15. 60fps Animation Loop
  // ---------------------------------------------------------------------------
  let lastFrame = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = now / 1000;
    const nowMs = Date.now();

    // Natural blinking every 2.5 - 5 seconds when awake
    if (['idle', 'working', 'gang_shoutout'].includes(state.mode)) {
      if (!state.isBlinking && nowMs >= state.nextBlinkAt) {
        state.isBlinking = true;
        setEyes('closed');
        setTimeout(() => {
          state.isBlinking = false;
          if (['idle', 'working', 'gang_shoutout'].includes(state.mode)) {
            setEyes('open');
          }
        }, 125);
        state.nextBlinkAt = nowMs + 2500 + Math.random() * 2500;
      }
    }

    // Procedural studio rhythms by state
    let breathY = 0;
    let breathScaleX = 1;
    let breathScaleY = 1;
    let nodRot = 0;

    if (state.mode === 'idle') {
      // Gentle hip-hop head-nod breathing
      const beat = Math.sin(t * 4.2);
      breathY = Math.abs(beat) * -2.2;
      breathScaleY = 1 + beat * 0.018;
      breathScaleX = 1 - beat * 0.014;
      nodRot = Math.sin(t * 2.1) * 1.6;
      springs.leftFootRot.target = Math.sin(t * 4.2) * 5;
      springs.rightFootRot.target = -Math.sin(t * 4.2) * 4;
    } else if (state.mode === 'head_pat') {
      // Faster hype head-nod
      const beat = Math.sin(t * 11);
      breathY = Math.abs(beat) * -4;
      nodRot = Math.sin(t * 5.5) * 4.5;
    } else if (state.mode === 'stage_mode') {
      // Hard stage bounce + musical notes
      const beat = Math.sin(t * 12.5);
      breathY = Math.abs(beat) * -10;
      breathScaleY = 1 + beat * 0.055;
      breathScaleX = 1 - beat * 0.045;
      nodRot = Math.sin(t * 6.25) * 7.5;
      springs.leftFootRot.target = Math.sin(t * 12.5) * 12;
      springs.rightFootRot.target = -Math.sin(t * 12.5) * 12;

      if (now > state.particleCooldown) {
        state.particleCooldown = now + 240;
        spawnParticle('note', { x: 40 + Math.random() * 90, y: 26 });
      }
    } else if (state.mode === 'working') {
      // Focused typing / scribbling groove
      const tap = Math.sin(t * 14);
      springs.leftArmRot.target = 20 + tap * 7;
      springs.rightArmRot.target = -20 - tap * 7;
      breathY = Math.sin(t * 4.5) * 1.4;
      if (state.workingProp === 'notebook' && now > state.particleCooldown) {
        state.particleCooldown = now + 750;
        spawnParticle('doodle', { x: 112, y: 92, vy: -26, gravity: 0 });
      }
    } else if (state.mode === 'dragging') {
      // Dangling sneakers while dragged
      const dangle = Math.sin(t * 10) * 18;
      springs.leftFootRot.target = dangle;
      springs.rightFootRot.target = -dangle;
      springs.leftArmRot.target = -28 + Math.sin(t * 8) * 10;
      springs.rightArmRot.target = 28 - Math.sin(t * 8) * 10;
    } else if (state.mode === 'stretch_break') {
      nodRot = Math.sin(t * 2.5) * 8;
    } else if (state.mode === 'sleepy') {
      breathY = Math.sin(t * 1.4) * 2.5;
      breathScaleY = 1 + Math.sin(t * 1.4) * 0.02;
      if (now > state.particleCooldown) {
        state.particleCooldown = now + 1350;
        spawnParticle('zzz', { x: 118, y: 42 });
      }
    }

    // Step all springs
    const sx = springs.scaleX.step(dt) * breathScaleX;
    const sy = springs.scaleY.step(dt) * breathScaleY;
    const ty = springs.translateY.step(dt) + breathY;
    const rot = springs.rotation.step(dt) + nodRot + springs.headBob.step(dt) * 0.04;
    const hpY = springs.headphoneY.step(dt);
    const hpTilt = springs.headphoneTilt.step(dt);
    const lArm = springs.leftArmRot.step(dt);
    const rArm = springs.rightArmRot.step(dt);
    const lFoot = springs.leftFootRot.step(dt);
    const rFoot = springs.rightFootRot.step(dt);

    // Smooth cursor-tracking pupils
    const rect = mascotSvg.getBoundingClientRect();
    const eyeCenterX = rect.left + rect.width * 0.5;
    const eyeCenterY = rect.top + rect.height * 0.36;
    const dx = state.cursorX - eyeCenterX;
    const dy = state.cursorY - eyeCenterY;
    const angle = Math.atan2(dy, dx);
    const dist = Math.min(3.4, Math.hypot(dx, dy) / 55);
    springs.pupilX.target = Math.cos(angle) * dist;
    springs.pupilY.target = Math.sin(angle) * dist;
    const px = springs.pupilX.step(dt);
    const py = springs.pupilY.step(dt);

    pupilLeft.setAttribute('transform', `translate(${px.toFixed(2)}, ${py.toFixed(2)})`);
    pupilRight.setAttribute('transform', `translate(${px.toFixed(2)}, ${py.toFixed(2)})`);

    // Apply rig & limb transforms
    micRig.setAttribute(
      'transform',
      `translate(110, 212) rotate(${rot.toFixed(2)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) translate(-110, ${(-212 + ty).toFixed(2)})`
    );

    headphonesEl.setAttribute(
      'transform',
      `translate(110, 74) rotate(${hpTilt.toFixed(2)}) translate(-110, ${(-74 + hpY).toFixed(2)})`
    );
    headphoneGlow.setAttribute('opacity', state.headphoneGlowLevel > 0 ? (0.45 + 0.3 * Math.sin(t * 9)).toFixed(2) : '0');

    leftArm.setAttribute('transform', `rotate(${lArm.toFixed(2)} 66 142)`);
    rightArm.setAttribute('transform', `rotate(${rArm.toFixed(2)} 154 142)`);
    leftFoot.setAttribute('transform', `rotate(${lFoot.toFixed(2)} 88 198)`);
    rightFoot.setAttribute('transform', `rotate(${rFoot.toFixed(2)} 132 198)`);

    // Ground shadow scales with jump height
    const heightFactor = Math.max(0.55, 1 + ty / 80);
    groundShadow.setAttribute('rx', (46 * heightFactor).toFixed(1));
    groundShadow.setAttribute('opacity', (0.28 * heightFactor).toFixed(2));
    propTable.setAttribute('opacity', state.mode === 'dragging' ? '0.2' : '0.9');

    // ON-AIR / REC Red LED pulse
    if (nowMs < state.recFlashUntil) {
      const flash = Math.sin(t * 36) > 0 ? 1 : 0.2;
      recLed.setAttribute('opacity', String(flash));
      recHalo.setAttribute('opacity', String(flash * 0.85));
    } else if (state.mode === 'sleepy') {
      recLed.setAttribute('opacity', '0.25');
      recHalo.setAttribute('opacity', '0.08');
    } else {
      const pulse = 0.65 + 0.35 * Math.sin(t * 3.2);
      recLed.setAttribute('opacity', pulse.toFixed(2));
      recHalo.setAttribute('opacity', (pulse * 0.48).toFixed(2));
    }

    updateParticles(dt);
    requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------------------
  // 16. Boot Sequence
  // ---------------------------------------------------------------------------
  async function init() {
    try {
      const size = await window.studioAPI?.getScreenSize();
      if (size?.width && size?.height) {
        state.screenWidth = size.width;
        state.screenHeight = size.height;
      }
    } catch {
      // Use window dimensions
    }

    if (state.x === null || state.y === null) {
      resetPosition();
    } else {
      const clamped = clampPosition(state.x, state.y);
      state.x = clamped.x;
      state.y = clamped.y;
      applyContainerTransform();
    }

    window.studioAPI?.syncSettings({
      remindersEnabled: state.remindersEnabled,
      muted: state.muted
    });

    renderTaskPill();
    enterMode('idle', { force: true });
    requestAnimationFrame(tick);

    if (!state.userName) {
      openOnboarding(false);
    } else if (!state.hasCompletedTutorial) {
      startTutorial();
    } else {
      showSpeech(`Mic hot, ${state.userName}. Ready when you are.`, 3000, 'accent-amber');
    }
  }

  init();
})();
