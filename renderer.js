(() => {
  'use strict';

  const STORAGE_KEY = 'create_media_companion_v2';
  const SLEEP_IDLE_SECONDS = 300; // 5 minutes of zero system mouse/keyboard activity
  const ACTIVE_IDLE_SECONDS = 6;  // < 6s means actively working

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

    tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.065, delay = 0) {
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

    pet() {
      this.tone(440, 587.33, 0.13, 'sine', 0.05);
    }

    poke() {
      this.tone(220, 480, 0.14, 'triangle', 0.07);
    }

    water() {
      this.tone(360, 520, 0.09, 'sine', 0.055, 0);
      this.tone(440, 660, 0.09, 'sine', 0.055, 0.11);
      this.tone(540, 810, 0.12, 'sine', 0.055, 0.22);
    }

    stretch() {
      [440, 554.37, 659.25, 880].forEach((freq, i) => {
        this.tone(freq, freq, 0.22, 'sine', 0.045, i * 0.08);
      });
    }

    dance() {
      [329.63, 440, 554.37, 659.25].forEach((freq, i) => {
        this.tone(freq, freq, 0.18, 'triangle', 0.05, i * 0.07);
      });
    }

    celebrate() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this.tone(freq, freq, 0.2, 'triangle', 0.055, i * 0.07);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Non-Repeating Dialogue Bank
  // ---------------------------------------------------------------------------
  const DIALOGUE = {
    pet: [
      'Locked in with you, {userName}!',
      'Feels good—keep creating, {userName}.',
      'Clean cut. Keep that flow going!'
    ],
    poke: [
      'Hey! Watch the headphones!',
      'Yo {userName}, careful with the rig!',
      'Not while I’m exporting!'
    ],
    dance: [
      'Beat’s hitting right now! 🎶',
      'Studio vibe check—let’s go, {userName}!',
      'Action! Roll the cameras!'
    ],
    wake: [
      'Back online, {userName}! What are we cutting?',
      'Mic hot, timeline ready!'
    ],
    dizzy: [
      'Whoa—camera shake is real!',
      'Easy on the gimbal, {userName}!'
    ],
    task_start: [
      'Rolling on "{taskName}"! Let’s lock in.',
      '"{taskName}" — timer is live, {userName}.'
    ],
    task_nudge: [
      'Still cooking on "{taskName}", {userName}.',
      'Stay in the zone on "{taskName}".'
    ],
    task_complete: [
      'Wrapped "{taskName}", {userName}! Clean cut! ✨',
      'Done with "{taskName}"! Export ready, {userName}! 🎬'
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
    if (vars.taskName) text = text.replace(/\{taskName\}/g, vars.taskName);
    return text;
  }

  // ---------------------------------------------------------------------------
  // 4. DOM References
  // ---------------------------------------------------------------------------
  const petContainer = document.getElementById('pet-container');
  const mascotSvg = document.getElementById('mascot-svg');
  const creatorRig = document.getElementById('creator-rig');
  const headGroup = document.getElementById('head-group');
  const groundShadow = document.getElementById('ground-shadow');
  const leftArm = document.getElementById('leftArm');
  const rightArm = document.getElementById('rightArm');
  const leftFoot = document.getElementById('leftFoot');
  const rightFoot = document.getElementById('rightFoot');
  const angerMark = document.getElementById('anger-mark');

  const eyesOpen = document.getElementById('eyes-open');
  const eyesHappy = document.getElementById('eyes-happy');
  const eyesClosed = document.getElementById('eyes-closed');
  const eyesAngry = document.getElementById('eyes-angry');
  const eyesDizzy = document.getElementById('eyes-dizzy');
  const pupilLeft = document.getElementById('pupil-left');
  const pupilRight = document.getElementById('pupil-right');
  const mouthPath = document.getElementById('mouth-path');

  const propClapperboard = document.getElementById('prop-clapperboard');
  const propLaptop = document.getElementById('prop-laptop');
  const propTablet = document.getElementById('prop-tablet');
  const propCamera = document.getElementById('prop-camera');
  const propMagnifier = document.getElementById('prop-magnifier');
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
    mode: 'idle', // idle | editing | pet | poke | dance | dragging | dizzy | water_break | stretch_break | sleepy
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
    systemIdleSeconds: 0,
    idleProp: 'clapperboard', // 'clapperboard' | 'camera' | 'magnifier' | 'tablet'
    nextIdlePropAt: Date.now() + 25000,
    modeTimer: null,
    speechTimer: null,
    isBlinking: false,
    nextBlinkAt: Date.now() + 2600,
    patScore: 0,
    lastPatPos: null,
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
    task: saved.activeTask || null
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
    headTilt: new Spring(0, 200, 16),
    headY: new Spring(0, 200, 16),
    leftArmRot: new Spring(0, 220, 16),
    rightArmRot: new Spring(0, 220, 16),
    leftFootRot: new Spring(0, 200, 14),
    rightFootRot: new Spring(0, 200, 14),
    pupilX: new Spring(0, 180, 18),
    pupilY: new Spring(0, 180, 18)
  };

  const MOUTHS = {
    neutral: 'M105 114 Q110 118 115 114',
    smile: 'M102 113 Q110 121 118 113',
    focused: 'M105 115 L115 115',
    openHappy: 'M103 112 Q110 124 117 112 Z',
    angry: 'M104 117 Q110 112 116 117',
    shocked: 'M106 114 A4.5 4.5 0 1 0 114 114 A4.5 4.5 0 1 0 106 114',
    sleepy: 'M106 115 Q110 117 114 115'
  };

  function setMouth(key) {
    const d = MOUTHS[key] || MOUTHS.neutral;
    mouthPath.setAttribute('d', d);
    if (key === 'openHappy' || key === 'shocked') {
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
  }

  function hideAllProps() {
    propClapperboard.classList.add('hidden');
    propLaptop.classList.add('hidden');
    propTablet.classList.add('hidden');
    propCamera.classList.add('hidden');
    propMagnifier.classList.add('hidden');
    propWaterBottle.classList.add('hidden');
    angerMark.classList.add('hidden');
  }

  function showIdleProp() {
    propClapperboard.classList.toggle('hidden', state.idleProp !== 'clapperboard');
    propCamera.classList.toggle('hidden', state.idleProp !== 'camera');
    propMagnifier.classList.toggle('hidden', state.idleProp !== 'magnifier');
    propTablet.classList.toggle('hidden', state.idleProp !== 'tablet');
  }

  function showSpeech(text, durationMs = 3800, accent = '') {
    clearTimeout(state.speechTimer);
    speechText.textContent = text;
    speechBubble.className = 'speech-bubble';
    if (accent) speechBubble.classList.add(accent);
    if (state.y < 130) {
      speechBubble.style.bottom = 'auto';
      speechBubble.style.top = '124px';
    } else {
      speechBubble.style.top = 'auto';
      speechBubble.style.bottom = '120px';
    }
    if (durationMs > 0) {
      state.speechTimer = setTimeout(() => {
        speechBubble.classList.add('hidden');
      }, durationMs);
    }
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

    if (type === 'heart') {
      el.textContent = '♥';
      el.style.color = '#E61E2A';
      el.style.fontSize = '15px';
    } else if (type === 'note') {
      const notes = ['♪', '♫'];
      el.textContent = notes[Math.floor(Math.random() * notes.length)];
      el.style.color = Math.random() > 0.4 ? '#E61E2A' : '#141414';
      el.style.fontSize = `${13 + Math.random() * 4}px`;
    } else if (type === 'spark') {
      el.classList.add('particle-spark');
      el.style.background = Math.random() > 0.4 ? '#E61E2A' : '#FFFFFF';
      p.gravity = 150;
      p.vy = -85 - Math.random() * 70;
      p.vx = (Math.random() - 0.5) * 130;
    } else if (type === 'droplet') {
      el.classList.add('particle-droplet');
      p.gravity = 140;
    } else if (type === 'zzz') {
      el.textContent = 'Z';
      el.style.color = '#141414';
      el.style.fontSize = `${11 + Math.random() * 4}px`;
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
    const w = 110;
    const h = 124;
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
    state.x = state.screenWidth - 136;
    state.y = state.screenHeight - 156;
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
  // 9. Finite State Machine
  // ---------------------------------------------------------------------------
  function enterMode(newMode, opts = {}) {
    clearTimeout(state.modeTimer);
    if (state.mode === newMode && !opts.force) return;

    state.mode = newMode;
    hideAllProps();

    springs.scaleX.target = 1;
    springs.scaleY.target = 1;
    springs.translateY.target = 0;
    springs.rotation.target = 0;
    springs.headTilt.target = 0;
    springs.headY.target = 0;
    springs.leftArmRot.target = 0;
    springs.rightArmRot.target = 0;
    springs.leftFootRot.target = 0;
    springs.rightFootRot.target = 0;

    switch (newMode) {
      case 'idle': {
        setEyes(state.isBlinking ? 'closed' : 'open');
        setMouth('neutral');
        showIdleProp();
        break;
      }

      case 'editing': {
        // Active working mode: pulls out black laptop with red play triangle, leans forward focused
        setEyes(state.isBlinking ? 'closed' : 'open');
        setMouth('focused');
        propLaptop.classList.remove('hidden');
        springs.headTilt.target = 4;
        springs.headY.target = 2;
        springs.leftArmRot.target = 22;
        springs.rightArmRot.target = -22;
        break;
      }

      case 'pet': {
        setEyes('happy');
        setMouth('smile');
        showIdleProp();
        springs.headTilt.target = -6;
        sound.pet();
        spawnParticle('heart', { x: 48, y: 34 });
        spawnParticle('heart', { x: 112, y: 28 });
        showSpeech(pickLine('pet', { userName: state.userName }), 2400, 'accent-red');
        if (state.tutorialActive && state.tutorialStep === 0) {
          advanceTutorial();
        }
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'pet') reconcileActivityMode();
        }, 1800);
        break;
      }

      case 'poke': {
        setEyes('angry');
        setMouth('angry');
        angerMark.classList.remove('hidden');
        springs.scaleX.impulse(3.0);
        springs.scaleY.impulse(-2.8);
        springs.translateY.impulse(-120);
        springs.rotation.impulse(Math.random() > 0.5 ? 250 : -250);
        sound.poke();
        showSpeech(pickLine('poke', { userName: state.userName }), 2200, 'accent-red');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'poke') reconcileActivityMode();
        }, 1200);
        break;
      }

      case 'dance': {
        const durationMs = opts.durationMs || 4500;
        setEyes('happy');
        setMouth('openHappy');
        propClapperboard.classList.remove('hidden');
        springs.translateY.impulse(-150);
        sound.dance();
        for (let i = 0; i < 6; i++) {
          spawnParticle('note', { x: 42 + i * 16, y: 28 });
          if (i % 2 === 0) spawnParticle('spark', { x: 84 + (Math.random() - 0.5) * 40, y: 40 });
        }
        if (!opts.silent) {
          showSpeech(pickLine('dance', { userName: state.userName }), 3200, 'accent-red');
        }
        if (state.tutorialActive && state.tutorialStep === 1) {
          advanceTutorial();
        }
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'dance') reconcileActivityMode();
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
        showSpeech(pickLine('dizzy', { userName: state.userName }), 2200);
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'dizzy') reconcileActivityMode();
        }, 2000);
        break;
      }

      case 'water_break': {
        // 60-Minute Water Break (overrides sleepy or editing)
        setEyes('happy');
        setMouth('smile');
        propWaterBottle.classList.remove('hidden');
        springs.rotation.target = -12;
        springs.rightArmRot.target = -55;
        springs.translateY.impulse(-130);
        sound.water();
        for (let i = 0; i < 5; i++) {
          setTimeout(() => {
            spawnParticle('droplet', { x: 108 + (Math.random() - 0.5) * 24, y: 44 });
          }, i * 160);
        }
        showSpeech('60 mins up! Drink water, bro. Save those vocals. 💧', 5500);
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'water_break') reconcileActivityMode();
        }, 5200);
        break;
      }

      case 'stretch_break': {
        // 90-Minute Stretch Break (overrides sleepy or editing)
        setEyes('happy');
        setMouth('openHappy');
        springs.leftArmRot.target = -135;
        springs.rightArmRot.target = 135;
        springs.scaleX.target = 0.92;
        springs.scaleY.target = 1.1;
        springs.translateY.impulse(-110);
        sound.stretch();
        for (let i = 0; i < 7; i++) {
          spawnParticle('spark', { x: 84 + (Math.random() - 0.5) * 50, y: 36 });
        }
        showSpeech('90 mins down! Stand up and stretch. Time for a creative break. ❤️', 5800, 'accent-red');
        state.modeTimer = setTimeout(() => {
          if (state.mode === 'stretch_break') reconcileActivityMode();
        }, 5400);
        break;
      }

      case 'sleepy': {
        setEyes('closed');
        setMouth('sleepy');
        springs.headTilt.target = 14;
        springs.headY.target = 10;
        springs.translateY.target = 5;
        break;
      }
    }
  }

  /**
   * Reconciles the mascot's base state with the latest systemIdleSeconds from powerMonitor.
   */
  function reconcileActivityMode() {
    if (state.systemIdleSeconds < ACTIVE_IDLE_SECONDS) {
      enterMode('editing');
    } else if (state.systemIdleSeconds >= SLEEP_IDLE_SECONDS) {
      enterMode('sleepy');
    } else {
      enterMode('idle');
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Onboarding & 5-Step Interactive Tutorial
  // ---------------------------------------------------------------------------
  const TUTORIAL_STEPS = [
    {
      title: 'Pet Me',
      body: 'Slowly hover/rub over my head to pet me and drop some love!'
    },
    {
      title: 'Poke & Dance',
      body: 'Click me to poke (watch the anger mark!), or double-click to make me dance.'
    },
    {
      title: 'Drag & Auto-Work',
      body: 'Drag me anywhere on your screen! Whenever you’re active on your computer, I’ll pull out my black laptop and edit with you.'
    },
    {
      title: 'Task Timer & Breaks',
      body: 'Start a stopwatch or countdown from my tray icon or hover button. I’ll also remind you to drink water every 60m and stretch every 90m.'
    },
    {
      title: 'All Set, {userName}!',
      body: 'You’re ready, {userName}! Right-click my System Tray icon anytime to test breaks, mute chimes, change your name, or replay this tutorial.'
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
    enterMode('dance', { durationMs: 2800, silent: true, force: true });
    showSpeech(`Action, ${state.userName || 'bro'}! Let’s create something iconic. 🎬`, 3200, 'accent-red');
  }

  onboardingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const cleaned = onboardingInput.value.trim().slice(0, 24);
    if (!cleaned) return;
    const firstTime = !state.userName;
    state.userName = cleaned;
    saveState();
    onboardingCard.classList.add('hidden');
    sound.pet();
    if (firstTime || !state.hasCompletedTutorial) {
      startTutorial();
    } else {
      showSpeech(`Locked in, ${state.userName}!`, 2600, 'accent-red');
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
      name: name.trim() || 'Edit Session',
      mode,
      durationSec: mode === 'countdown' ? Math.max(1, mins) * 60 : 0,
      elapsedSec: 0,
      paused: false
    };
    saveState();
    renderTaskPill();
    sound.pet();
    enterMode('editing', { force: true });
    showSpeech(pickLine('task_start', { userName: state.userName, taskName: state.task.name }), 3200, 'accent-red');
  }

  function completeTask(fromCountdown = false) {
    if (!state.task) return;
    const taskName = state.task.name;
    state.task = null;
    state.completedTasksCount += 1;
    saveState();
    renderTaskPill();

    sound.celebrate();
    enterMode('dance', { durationMs: 3600, silent: true, force: true });
    const line = fromCountdown
      ? pickLine('task_complete', { userName: state.userName, taskName })
      : `Wrapped "${taskName}", ${state.userName || 'bro'}! ✨`;
    showSpeech(line, 4200, 'accent-red');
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
    const name = taskNameInput.value.trim() || 'Edit Session';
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

  setInterval(() => {
    if (!state.task || state.task.paused) return;
    state.task.elapsedSec += 1;
    renderTaskPill();
    if (state.task.elapsedSec % 10 === 0) saveState();
    if (state.task.elapsedSec > 0 && state.task.elapsedSec % 600 === 0 && ['idle', 'editing'].includes(state.mode)) {
      showSpeech(pickLine('task_nudge', { userName: state.userName, taskName: state.task.name }), 3200);
    }
    if (state.task.mode === 'countdown' && state.task.elapsedSec >= state.task.durationSec) {
      completeTask(true);
    }
  }, 1000);

  // ---------------------------------------------------------------------------
  // 12. Pointer Interactions (Click Wake/Poke, Pet Head, Drag, Double-Click Dance)
  // ---------------------------------------------------------------------------
  let clickTimeout = null;

  mascotSvg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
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

    // Pet head detection on upper head area
    const rect = mascotSvg.getBoundingClientRect();
    const relY = (e.clientY - rect.top) / rect.height;
    if (relY < 0.48 && ['idle', 'editing', 'pet'].includes(state.mode)) {
      const pos = { x: e.clientX, y: e.clientY };
      if (state.lastPatPos) {
        const move = Math.hypot(pos.x - state.lastPatPos.x, pos.y - state.lastPatPos.y);
        state.patScore += move;
        if (state.patScore > 65) {
          state.patScore = 0;
          springs.scaleY.impulse(1.2);
          enterMode('pet', { force: true });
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
      // Ignore
    }

    if (state.dragMoved) {
      let speed = 0;
      if (state.dragSamples.length >= 2) {
        const first = state.dragSamples[0];
        const last = state.dragSamples[state.dragSamples.length - 1];
        const dtSec = Math.max(0.016, (last.t - first.t) / 1000);
        speed = Math.hypot(last.x - first.x, last.y - first.y) / dtSec;
      }
      saveState();
      springs.scaleX.impulse(2.6);
      springs.scaleY.impulse(-2.5);
      springs.translateY.impulse(110);

      if (speed > 1350) {
        enterMode('dizzy', { force: true });
      } else {
        reconcileActivityMode();
      }
      return;
    }

    // Single click vs Double click
    if (clickTimeout) {
      clearTimeout(clickTimeout);
      clickTimeout = null;
      enterMode('dance', { force: true });
    } else {
      clickTimeout = setTimeout(() => {
        clickTimeout = null;
        if (state.mode === 'sleepy') {
          state.systemIdleSeconds = 0;
          springs.translateY.impulse(-120);
          sound.pet();
          enterMode('idle', { force: true });
          showSpeech(pickLine('wake', { userName: state.userName }), 2600, 'accent-red');
        } else {
          enterMode('poke', { force: true });
        }
      }, 230);
    }
  });

  window.addEventListener('mousemove', (e) => {
    state.cursorX = e.clientX;
    state.cursorY = e.clientY;
    updateMousePassthrough(e.clientX, e.clientY);
  });

  // ---------------------------------------------------------------------------
  // 13. IPC Bridges (Global Activity Tick, Unstoppable Reminders, Tray)
  // ---------------------------------------------------------------------------
  window.studioAPI?.onCursorPosition((pos) => {
    if (!pos) return;
    state.cursorX = pos.x;
    state.cursorY = pos.y;
  });

  // Primary global activity driver from main.js powerMonitor.getSystemIdleTime()
  window.studioAPI?.onActivityTick(({ idleSeconds }) => {
    state.systemIdleSeconds = idleSeconds;

    // Do not interrupt active temporary animations (pet, poke, dance, water, stretch, dragging, dizzy)
    const temporaryModes = ['pet', 'poke', 'dance', 'dragging', 'dizzy', 'water_break', 'stretch_break'];
    if (temporaryModes.includes(state.mode)) return;

    if (idleSeconds < ACTIVE_IDLE_SECONDS) {
      // NEVER go sleepy while user is active; switch into editing mode with black laptop
      if (state.mode !== 'editing') {
        enterMode('editing', { force: true });
      }
    } else if (idleSeconds >= SLEEP_IDLE_SECONDS) {
      if (state.mode !== 'sleepy') {
        enterMode('sleepy', { force: true });
      }
    } else {
      // 6s <= idleSeconds < 300s: tuck laptop away and return to idle
      if (state.mode !== 'idle') {
        enterMode('idle', { force: true });
      }
    }
  });

  // Optional uiohook-napi boost for immediate keystroke bounce while editing
  window.studioAPI?.onTypingActivity(() => {
    state.systemIdleSeconds = 0;
    if (state.mode === 'editing') {
      springs.translateY.impulse(-18);
    } else if (['idle', 'sleepy'].includes(state.mode)) {
      enterMode('editing', { force: true });
    }
  });

  // Unstoppable 60m Water & 90m Stretch reminders from main.js (overrides sleepy or editing)
  window.studioAPI?.onTriggerReminder(({ type }) => {
    if (type === 'water') {
      enterMode('water_break', { force: true });
    } else if (type === 'stretch') {
      enterMode('stretch_break', { force: true });
    }
  });

  window.studioAPI?.onTrayAction((action, payload) => {
    switch (action) {
      case 'start_task':
        openTaskModal();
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
        showSpeech('Back in frame!', 2200);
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
  // 14. 60fps Animation Loop
  // ---------------------------------------------------------------------------
  let lastFrame = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = now / 1000;
    const nowMs = Date.now();

    // Cycle idle creative prop occasionally (clapperboard, camera, magnifier, tablet)
    if (state.mode === 'idle' && nowMs >= state.nextIdlePropAt) {
      const props = ['clapperboard', 'camera', 'magnifier', 'tablet'];
      const next = props[(props.indexOf(state.idleProp) + 1) % props.length];
      state.idleProp = next;
      showIdleProp();
      state.nextIdlePropAt = nowMs + 28000;
    }

    // Natural blinking every 2.5 - 5 seconds when awake
    if (['idle', 'editing'].includes(state.mode)) {
      if (!state.isBlinking && nowMs >= state.nextBlinkAt) {
        state.isBlinking = true;
        setEyes('closed');
        setTimeout(() => {
          state.isBlinking = false;
          if (['idle', 'editing'].includes(state.mode)) {
            setEyes('open');
          }
        }, 125);
        state.nextBlinkAt = nowMs + 2500 + Math.random() * 2500;
      }
    }

    let breathY = 0;
    let breathScaleX = 1;
    let breathScaleY = 1;
    let swayRot = 0;
    let headBobTilt = 0;

    if (state.mode === 'idle') {
      const beat = Math.sin(t * 3.4);
      breathY = Math.abs(beat) * -1.8;
      breathScaleY = 1 + beat * 0.015;
      breathScaleX = 1 - beat * 0.012;
      headBobTilt = Math.sin(t * 1.7) * 2.2;
    } else if (state.mode === 'editing') {
      // Focused subtle head-nod + tiny keystroke bounce
      const nod = Math.sin(t * 5.2);
      breathY = Math.abs(nod) * -2.0;
      headBobTilt = 3 + nod * 2.5;
      springs.leftArmRot.target = 20 + Math.sin(t * 14) * 6;
      springs.rightArmRot.target = -20 - Math.sin(t * 14) * 6;
    } else if (state.mode === 'dance') {
      const beat = Math.sin(t * 11.5);
      breathY = Math.abs(beat) * -9;
      breathScaleY = 1 + beat * 0.05;
      breathScaleX = 1 - beat * 0.04;
      swayRot = Math.sin(t * 5.75) * 7.5;
      springs.leftArmRot.target = -55 + Math.sin(t * 11.5) * 40;
      springs.rightArmRot.target = 55 - Math.sin(t * 11.5) * 40;
      springs.leftFootRot.target = Math.sin(t * 11.5) * 12;
      springs.rightFootRot.target = -Math.sin(t * 11.5) * 12;
      if (now > state.particleCooldown) {
        state.particleCooldown = now + 260;
        spawnParticle('note', { x: 40 + Math.random() * 90, y: 26 });
      }
    } else if (state.mode === 'dragging') {
      const dangle = Math.sin(t * 10) * 18;
      springs.leftFootRot.target = dangle;
      springs.rightFootRot.target = -dangle;
      springs.leftArmRot.target = -28 + Math.sin(t * 8) * 10;
      springs.rightArmRot.target = 28 - Math.sin(t * 8) * 10;
    } else if (state.mode === 'stretch_break') {
      swayRot = Math.sin(t * 2.6) * 8;
    } else if (state.mode === 'sleepy') {
      breathY = Math.sin(t * 1.4) * 2.2;
      breathScaleY = 1 + Math.sin(t * 1.4) * 0.018;
      if (now > state.particleCooldown) {
        state.particleCooldown = now + 1350;
        spawnParticle('zzz', { x: 118, y: 40 });
      }
    }

    const sx = springs.scaleX.step(dt) * breathScaleX;
    const sy = springs.scaleY.step(dt) * breathScaleY;
    const ty = springs.translateY.step(dt) + breathY;
    const rot = springs.rotation.step(dt) + swayRot;
    const hTilt = springs.headTilt.step(dt) + headBobTilt;
    const hY = springs.headY.step(dt);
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
    const dist = Math.min(3.2, Math.hypot(dx, dy) / 55);
    springs.pupilX.target = Math.cos(angle) * dist;
    springs.pupilY.target = Math.sin(angle) * dist;
    const px = springs.pupilX.step(dt);
    const py = springs.pupilY.step(dt);

    pupilLeft.setAttribute('transform', `translate(${px.toFixed(2)}, ${py.toFixed(2)})`);
    pupilRight.setAttribute('transform', `translate(${px.toFixed(2)}, ${py.toFixed(2)})`);

    creatorRig.setAttribute(
      'transform',
      `translate(110, 212) rotate(${rot.toFixed(2)}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) translate(-110, ${(-212 + ty).toFixed(2)})`
    );

    headGroup.setAttribute(
      'transform',
      `translate(110, 126) rotate(${hTilt.toFixed(2)}) translate(-110, ${(-126 + hY).toFixed(2)})`
    );

    leftArm.setAttribute('transform', `rotate(${lArm.toFixed(2)} 73 144)`);
    rightArm.setAttribute('transform', `rotate(${rArm.toFixed(2)} 147 144)`);
    leftFoot.setAttribute('transform', `rotate(${lFoot.toFixed(2)} 90 198)`);
    rightFoot.setAttribute('transform', `rotate(${rFoot.toFixed(2)} 130 198)`);

    const heightFactor = Math.max(0.55, 1 + ty / 80);
    groundShadow.setAttribute('rx', (44 * heightFactor).toFixed(1));
    groundShadow.setAttribute('opacity', (0.22 * heightFactor).toFixed(2));

    updateParticles(dt);
    requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------------------
  // 15. Boot Sequence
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
      showSpeech(`Rolling, ${state.userName}. Ready when you are. 🎬`, 3000, 'accent-red');
    }
  }

  init();
})();
