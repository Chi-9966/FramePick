(function () {
  'use strict';

  const STORE_KEYS = {
    project: 'framepick.projectName.v1',
    review: 'framepick.sampleReview.v1',
    recipes: 'framepick.recipes.v1',
    hadLocal: 'framepick.hadLocalSession.v1'
  };

  const DEFAULT_PROJECT = 'SOLA / Citrus launch';
  const CRITERIA = [
    { key: 'product', label: 'Product fidelity' },
    { key: 'motion', label: 'Motion quality' },
    { key: 'prompt', label: 'Prompt match' }
  ];
  const CAMERAS = ['Push in', 'Orbit right', 'Static'];
  const SAMPLE_PROMPTS = {
    A: 'Slowly dolly in toward the citrus can. Keep the wordmark centered and legible.',
    B: 'Orbit to the right around the can. Keep the full silhouette inside the frame.'
  };
  const MAX_NOTES = 1600;
  const MAX_RECIPES = 6;

  function resolveStorage(kind) {
    try {
      const store = window[kind];
      const probe = '__framepick_storage_probe__';
      store.setItem(probe, '1');
      store.removeItem(probe);
      return store;
    } catch (error) {
      return null;
    }
  }

  let localStorageAvailable = Boolean(resolveStorage('localStorage'));
  let sessionStorageAvailable = Boolean(resolveStorage('sessionStorage'));

  function createRatings() {
    return { product: null, motion: null, prompt: null };
  }

  function createSampleTake(slot) {
    const isA = slot === 'A';
    return {
      slot: slot,
      kind: 'demo',
      name: isA ? 'Push in' : 'Orbit right',
      camera: isA ? 'Push in' : 'Orbit right',
      prompt: SAMPLE_PROMPTS[slot],
      videoSrc: isA ? 'assets/push.mp4' : 'assets/orbit.mp4',
      posterSrc: isA ? 'assets/push.jpg' : 'assets/orbit.jpg',
      fileName: null,
      sourcePath: isA ? 'assets/push.mp4' : 'assets/orbit.mp4',
      objectUrl: null,
      durationSeconds: 5,
      width: 960,
      height: 600,
      resolution: '960 × 600',
      model: null,
      waitSeconds: null,
      credits: null,
      ratings: createRatings(),
      notes: '',
      videoError: false,
      posterFailed: false,
      endFrameSeeked: false
    };
  }

  function createSampleTakes() {
    return { A: createSampleTake('A'), B: createSampleTake('B') };
  }

  function getInitialState() {
    return {
      active: 'A',
      pick: null,
      projectName: DEFAULT_PROJECT,
      takes: createSampleTakes(),
      recipes: [],
      time: 0,
      speed: 1,
      playing: false,
      framesVisible: false,
      mode: 'ready',
      hasStarted: false,
      hasPersistedReview: false,
      importedThisSession: false,
      importOpen: false,
      importStaging: { A: null, B: null },
      importTokens: { A: 0, B: 0 },
      editSlot: null,
      newTakeSourceUrl: null,
      newTakeSourceToken: 0,
      preview: {
        running: false,
        ended: false,
        camera: 'Push in',
        duration: 5
      },
      prefersReducedMotion: false
    };
  }

  const state = getInitialState();

  const byId = function (id) {
    return document.getElementById(id);
  };

  const cardRefs = {
    A: {
      card: byId('takeCardA'),
      name: byId('takeNameA'),
      star: byId('starA'),
      media: byId('mediaA'),
      video: byId('videoA'),
      poster: byId('posterA'),
      fallback: byId('fallbackA'),
      reviewChip: byId('reviewChipA'),
      durationBadge: byId('durationBadgeA'),
      mediaHintIcon: byId('mediaHintIconA'),
      mediaHintText: byId('mediaHintTextA'),
      factRes: byId('factResA'),
      factDur: byId('factDurA'),
      factMeta: byId('factMetaA')
    },
    B: {
      card: byId('takeCardB'),
      name: byId('takeNameB'),
      star: byId('starB'),
      media: byId('mediaB'),
      video: byId('videoB'),
      poster: byId('posterB'),
      fallback: byId('fallbackB'),
      reviewChip: byId('reviewChipB'),
      durationBadge: byId('durationBadgeB'),
      mediaHintIcon: byId('mediaHintIconB'),
      mediaHintText: byId('mediaHintTextB'),
      factRes: byId('factResB'),
      factDur: byId('factDurB'),
      factMeta: byId('factMetaB')
    }
  };

  const importRefs = {
    A: makeImportRefs('A'),
    B: makeImportRefs('B')
  };

  function makeImportRefs(slot) {
    const section = document.querySelector('[data-import-slot="' + slot + '"]');
    return {
      section: section,
      current: byId('importCurrent' + slot),
      source: byId('importSource' + slot),
      thumb: byId('importThumb' + slot),
      choose: byId('importChoose' + slot),
      file: byId('importFile' + slot),
      status: byId('importStatus' + slot),
      name: byId('importName' + slot),
      prompt: byId('importPrompt' + slot),
      camera: byId('importCamera' + slot),
      model: byId('importModel' + slot),
      wait: byId('importWait' + slot),
      credits: byId('importCredits' + slot),
      recipeRow: byId('importRecipeRow' + slot),
      recipeSelect: byId('importRecipe' + slot),
      recipeFeedback: byId('importRecipeFeedback' + slot)
    };
  }

  const dom = {
    projectName: byId('projectName'),
    projectWrap: document.querySelector('.project-field'),
    localStatus: document.querySelector('.local-status'),
    localStatusText: document.querySelector('.local-status-text'),
    takeCount: byId('takeCount'),
    exportReviewBtn: byId('exportReviewBtn'),
    importClipsBtn: byId('importClipsBtn'),
    newTakeBtn: byId('newTakeBtn'),

    playToggle: byId('playToggle'),
    playToggleIcon: byId('playToggleIcon'),
    resetPlayback: byId('resetPlayback'),
    seekWrap: byId('seekWrap'),
    seekInput: byId('seekInput'),
    rangeEndMark: byId('rangeEndMark'),
    currentTime: byId('currentTime'),
    totalTime: byId('totalTime'),
    syncStatus: byId('syncStatus'),
    syncLabel: byId('syncLabel'),
    speedButtons: Array.from(document.querySelectorAll('[data-speed]')),

    recipeTakeLabel: byId('recipeTakeLabel'),
    recipePrompt: byId('recipePrompt'),
    recipeCamera: byId('recipeCamera'),
    recipeDuration: byId('recipeDuration'),
    recipeResolution: byId('recipeResolution'),
    recipeModel: byId('recipeModel'),
    recipeCost: byId('recipeCost'),
    recipeProductImage: byId('recipeProductImage'),
    recipeReuseBtn: byId('recipeReuseBtn'),
    editDetailsBtn: byId('editDetailsBtn'),
    resetDemoBtn: byId('resetDemoBtn'),

    reviewTitle: byId('reviewTitle'),
    reviewSubtitle: byId('reviewSubtitle'),
    activeSwitches: Array.from(document.querySelectorAll('[data-set-active]')),
    ratedCount: byId('ratedCount'),
    ratingGroups: {
      product: byId('ratingGroup-product'),
      motion: byId('ratingGroup-motion'),
      prompt: byId('ratingGroup-prompt')
    },
    ratingValues: {
      product: byId('ratingValue-product'),
      motion: byId('ratingValue-motion'),
      prompt: byId('ratingValue-prompt')
    },
    summaryRows: { A: byId('summaryRowA'), B: byId('summaryRowB') },
    sumAvg: { A: byId('sumAvgA'), B: byId('sumAvgB') },
    sumCredits: { A: byId('sumCreditsA'), B: byId('sumCreditsB') },
    sumWait: { A: byId('sumWaitA'), B: byId('sumWaitB') },
    sumPick: { A: byId('sumPickA'), B: byId('sumPickB') },
    notesInput: byId('notesInput'),
    notesStatus: byId('notesStatus'),
    pickBtn: byId('pickBtn'),
    pickBtnIcon: byId('pickBtnIcon'),
    pickBtnLabel: byId('pickBtnLabel'),
    pickHint: byId('pickHint'),

    toast: byId('toast'),
    toastText: byId('toastText'),
    toastIcon: byId('toastIcon'),

    newTakeDialog: byId('newTakeDialog'),
    newTakeOrigin: byId('newTakeOrigin'),
    newTakeError: byId('newTakeError'),
    recipePromptInput: byId('recipePromptInput'),
    copyPromptBtn: byId('copyPromptBtn'),
    newCameraGroup: byId('newCameraGroup'),
    newDurationGroup: byId('newDurationGroup'),
    modelSelect: byId('modelSelect'),
    rateInput: byId('rateInput'),
    customModelWrap: byId('customModelWrap'),
    customModelInput: byId('customModelInput'),
    resolutionSelect: byId('resolutionSelect'),
    costValue: byId('costValue'),
    costUnit: byId('costUnit'),
    costFormula: byId('costFormula'),
    saveState: byId('saveState'),
    saveRecipeBtn: byId('saveRecipeBtn'),
    copyRecipeJsonBtn: byId('copyRecipeJsonBtn'),
    previewToggle: byId('previewToggle'),
    previewToggleIcon: byId('previewToggleIcon'),
    previewToggleLabel: byId('previewToggleLabel'),
    previewStage: byId('previewStage'),
    motionPlane: byId('motionPlane'),
    motionSourceImage: byId('motionSourceImage'),
    motionFallback: byId('motionFallback'),
    motionLabel: byId('motionLabel'),
    motionCaption: byId('motionCaption'),
    previewFormat: byId('previewFormat'),
    chooseSourceBtn: byId('chooseSourceBtn'),
    sourceImageInput: byId('sourceImageInput'),
    sourceThumb: byId('sourceThumb'),
    sourceFileName: byId('sourceFileName'),
    sourceError: byId('sourceError'),

    importDialog: byId('importDialog'),
    importError: byId('importError'),
    applyImportBtn: byId('applyImportBtn'),
    cancelImportBtn: byId('cancelImportBtn'),

    detailsDialog: byId('detailsDialog'),
    editName: byId('editName'),
    editCamera: byId('editCamera'),
    editPrompt: byId('editPrompt'),
    editModel: byId('editModel'),
    editWait: byId('editWait'),
    editCredits: byId('editCredits'),
    editError: byId('editError'),
    saveEditBtn: byId('saveEditBtn'),
    cancelEditBtn: byId('cancelEditBtn')
  };

  const clock = {
    animationId: 0,
    startedAt: 0,
    baseTime: 0
  };

  let toastTimer = 0;
  let noteSaveTimer = 0;
  let projectSaveTimer = 0;

  function formatDurationOne(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(1) : '—';
  }

  function formatClock(value) {
    const number = Math.max(0, Number(value) || 0);
    const whole = Math.floor(number + 0.00001);
    const tenths = Math.min(9, Math.floor((number - whole) * 10 + 0.00001));
    const minutes = Math.floor(whole / 60);
    const seconds = whole % 60;
    return minutes + ':' + String(seconds).padStart(2, '0') + '.' + tenths;
  }

  function formatBadge(value) {
    const number = Math.max(0, Math.round(Number(value) || 0));
    const minutes = Math.floor(number / 60);
    const seconds = number % 60;
    return minutes + ':' + String(seconds).padStart(2, '0');
  }

  function formatCredits(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    return number.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function formatWait(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    return Math.round(number * 10) / 10 + 's';
  }

  function formatSpeed(value) {
    return value === 1 ? '1×' : String(value) + '×';
  }

  function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function isFinitePositive(value) {
    return Number.isFinite(Number(value)) && Number(value) > 0;
  }

  function getTake(slot) {
    return state.takes[slot];
  }

  function getActiveTake() {
    return state.takes[state.active];
  }

  function bothSampleTakes() {
    return state.takes.A.kind === 'demo' && state.takes.B.kind === 'demo';
  }

  function getTotalDuration() {
    const a = Number(state.takes.A.durationSeconds);
    const b = Number(state.takes.B.durationSeconds);
    const longest = Math.max(
      Number.isFinite(a) && a > 0 ? a : 0,
      Number.isFinite(b) && b > 0 ? b : 0
    );
    return Math.max(0.1, longest || 5);
  }

  function getTakeDuration(take) {
    const value = Number(take && take.durationSeconds);
    return Number.isFinite(value) && value > 0 ? value : 5;
  }

  function getAverage(take) {
    const values = CRITERIA.map(function (criterion) {
      const value = take.ratings[criterion.key];
      return Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
    }).filter(function (value) {
      return value !== null;
    });

    if (!values.length) return { value: null, count: 0 };
    const total = values.reduce(function (sum, value) { return sum + value; }, 0);
    return { value: total / values.length, count: values.length };
  }

  function setIcon(useElement, symbolId) {
    if (useElement) useElement.setAttribute('href', '#' + symbolId);
  }

  function safeRevoke(url) {
    if (url && typeof url === 'string' && url.indexOf('blob:') === 0) {
      try { URL.revokeObjectURL(url); } catch (error) { /* no-op */ }
    }
  }

  function truncate(value, max) {
    const text = String(value == null ? '' : value);
    return text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;
  }

  function fileBaseName(fileName) {
    return String(fileName || 'Imported take').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported take';
  }

  function readStore(store, key) {
    if (!store) return null;
    try {
      return store.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStore(store, key, value) {
    if (!store) return false;
    try {
      store.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function readJson(store, key) {
    const raw = readStore(store, key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function updateStorageStatus() {
    if (!dom.localStatus || !dom.localStatusText) return;
    if (localStorageAvailable) {
      dom.localStatusText.textContent = 'Local workspace';
      dom.localStatus.title = 'Review data stays in this browser';
    } else {
      dom.localStatusText.textContent = 'Session only';
      dom.localStatus.title = 'Browser storage is unavailable. Review data lasts for this tab only.';
    }
  }

  function markStorageUnavailable() {
    localStorageAvailable = false;
    updateStorageStatus();
  }

  function saveProject() {
    if (!localStorageAvailable) return false;
    const value = String(state.projectName || '').trim() || DEFAULT_PROJECT;
    const stored = writeStore(resolveStorage('localStorage'), STORE_KEYS.project, value);
    if (!stored) {
      markStorageUnavailable();
      return false;
    }
    return true;
  }

  function saveSampleReview() {
    if (!localStorageAvailable || !bothSampleTakes()) return false;
    const payload = {
      version: 1,
      active: state.active,
      pick: state.pick,
      takes: {
        A: { ratings: state.takes.A.ratings, notes: state.takes.A.notes },
        B: { ratings: state.takes.B.ratings, notes: state.takes.B.notes }
      }
    };
    const store = resolveStorage('localStorage');
    const saved = writeStore(store, STORE_KEYS.review, JSON.stringify(payload));
    if (!saved) {
      markStorageUnavailable();
      return false;
    }
    state.hasPersistedReview = true;
    return true;
  }

  function sanitizeScore(value) {
    const number = Number(value);
    return Number.isInteger(number) && number >= 1 && number <= 5 ? number : null;
  }

  function hydrateProject() {
    const stored = readStore(resolveStorage('localStorage'), STORE_KEYS.project);
    if (typeof stored === 'string' && stored.trim()) {
      state.projectName = truncatedProject(stored.trim());
    }
    dom.projectName.value = state.projectName;
  }

  function truncatedProject(value) {
    return String(value).slice(0, 48);
  }

  function hydrateReview() {
    const payload = readJson(resolveStorage('localStorage'), STORE_KEYS.review);
    if (!payload || payload.version !== 1) return;

    if (payload.active === 'A' || payload.active === 'B') state.active = payload.active;
    if (payload.pick === 'A' || payload.pick === 'B' || payload.pick === null) state.pick = payload.pick;

    ['A', 'B'].forEach(function (slot) {
      const savedTake = payload.takes && payload.takes[slot];
      if (!savedTake || typeof savedTake !== 'object') return;
      const target = state.takes[slot];
      CRITERIA.forEach(function (criterion) {
        target.ratings[criterion.key] = sanitizeScore(savedTake.ratings && savedTake.ratings[criterion.key]);
      });
      if (typeof savedTake.notes === 'string') target.notes = savedTake.notes.slice(0, MAX_NOTES);
    });

    state.hasPersistedReview = true;
  }

  function hydrateRecipes() {
    const raw = readJson(resolveStorage('localStorage'), STORE_KEYS.recipes);
    if (!Array.isArray(raw)) return;
    state.recipes = raw.map(normalizeRecipe).filter(Boolean).slice(0, MAX_RECIPES);
  }

  function normalizeRecipe(recipe) {
    if (!recipe || typeof recipe !== 'object' || typeof recipe.prompt !== 'string' || !recipe.prompt.trim()) {
      return null;
    }
    const duration = Number(recipe.duration) === 10 ? 10 : 5;
    const rate = Number.isFinite(Number(recipe.creditsPerSecond)) && Number(recipe.creditsPerSecond) >= 0
      ? Number(recipe.creditsPerSecond)
      : null;
    return {
      id: typeof recipe.id === 'string' && recipe.id ? recipe.id : 'recipe-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: typeof recipe.name === 'string' && recipe.name.trim() ? truncate(recipe.name.trim(), 56) : truncate(recipe.prompt.trim().split(/[.!?]/)[0], 56),
      prompt: recipe.prompt.slice(0, 500),
      camera: CAMERAS.indexOf(recipe.camera) !== -1 ? recipe.camera : 'Push in',
      duration: duration,
      resolution: typeof recipe.resolution === 'string' && recipe.resolution.trim() ? recipe.resolution.trim().slice(0, 32) : '960 × 600',
      model: typeof recipe.model === 'string' && recipe.model.trim() ? recipe.model.trim().slice(0, 48) : 'Custom model',
      modelType: recipe.modelType === 'custom' ? 'custom' : 'runway',
      creditsPerSecond: rate,
      estimatedCredits: Number.isFinite(Number(recipe.estimatedCredits)) && Number(recipe.estimatedCredits) >= 0
        ? Number(recipe.estimatedCredits)
        : (rate !== null ? duration * rate : null),
      createdAt: typeof recipe.createdAt === 'string' ? recipe.createdAt : new Date().toISOString()
    };
  }

  function persistRecipes() {
    if (!localStorageAvailable) return false;
    const stored = writeStore(resolveStorage('localStorage'), STORE_KEYS.recipes, JSON.stringify(state.recipes));
    if (!stored) {
      markStorageUnavailable();
      return false;
    }
    return true;
  }

  function showToast(message, isError) {
    if (!dom.toast || !dom.toastText) return;
    window.clearTimeout(toastTimer);
    dom.toastText.textContent = message;
    dom.toast.classList.toggle('is-error', Boolean(isError));
    dom.toast.setAttribute('role', isError ? 'alert' : 'status');
    dom.toast.setAttribute('aria-live', isError ? 'assertive' : 'polite');
    setIcon(dom.toastIcon, isError ? 'i-alert' : 'i-check');
    dom.toast.hidden = false;
    toastTimer = window.setTimeout(function () {
      dom.toast.hidden = true;
    }, isError ? 4200 : 3000);
  }

  function updateProjectWidth() {
    if (!dom.projectName) return;
    const length = Math.max(9, dom.projectName.value.length);
    const width = clampNumber(28 + length * 6.8, 138, 276);
    dom.projectName.style.width = width + 'px';
  }

  function renderCardFacts(slot) {
    const take = getTake(slot);
    const refs = cardRefs[slot];
    const duration = getTakeDuration(take);
    const resolution = (Number.isFinite(Number(take.width)) && Number(take.width) > 0 &&
      Number.isFinite(Number(take.height)) && Number(take.height) > 0)
      ? Number(take.width) + ' × ' + Number(take.height)
      : (take.resolution || '—');

    refs.factRes.textContent = resolution;
    refs.factDur.textContent = formatDurationOne(duration) + ' s';
    refs.durationBadge.textContent = formatBadge(duration);

    let metaText;
    if (take.kind === 'demo') {
      metaText = 'Local demo';
    } else {
      const parts = [];
      if (take.credits !== null && Number.isFinite(Number(take.credits))) {
        parts.push('Est. ' + formatCredits(take.credits) + ' cr');
      }
      if (take.waitSeconds !== null && Number.isFinite(Number(take.waitSeconds))) {
        parts.push(formatWait(take.waitSeconds) + ' wait');
      }
      metaText = parts.length ? parts.join(' · ') : 'No estimates recorded';
    }

    if (take.videoError) {
      metaText = take.kind === 'demo' ? 'Local demo · footage missing' : 'Local clip · footage missing';
    }

    refs.factMeta.textContent = metaText;
    refs.factMeta.title = metaText;
  }

  function renderPoster(slot) {
    const refs = cardRefs[slot];
    const take = getTake(slot);
    const desired = take.posterSrc || '';

    if (refs.poster.dataset.framepickSrc !== desired) {
      refs.poster.dataset.framepickSrc = desired;
      if (desired) {
        refs.poster.hidden = false;
        refs.poster.src = desired;
      } else {
        refs.poster.hidden = true;
        refs.poster.removeAttribute('src');
      }
    }

    refs.poster.classList.toggle('is-frames-visible', state.framesVisible);
  }

  function renderMediaHints() {
    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      const refs = cardRefs[slot];
      let text = 'Play both';
      let icon = 'i-play';
      let aria = 'Play both takes.';

      if (take.videoError) {
        text = 'Footage unavailable';
        icon = 'i-alert';
        aria = 'Footage is unavailable for take ' + slot + '.';
      } else if (state.playing) {
        text = 'Pause both';
        icon = 'i-pause';
        aria = 'Pause both takes.';
      } else if (state.mode === 'end') {
        text = 'Replay both';
        icon = 'i-reset';
        aria = 'Replay both takes from the start.';
      }

      refs.mediaHintText.textContent = text;
      setIcon(refs.mediaHintIcon, icon);
      refs.media.setAttribute('aria-label', 'Take ' + slot + ', ' + take.name + '. ' + aria);
    });
  }

  function renderCards() {
    const total = getTotalDuration();
    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      const refs = cardRefs[slot];
      const active = state.active === slot;

      refs.name.textContent = take.name;
      refs.card.classList.toggle('is-active', active);
      refs.reviewChip.hidden = !active;
      refs.media.setAttribute('aria-current', active ? 'true' : 'false');
      renderPoster(slot);
      renderCardFacts(slot);
    });
    renderMediaHints();
    renderStarsAndPick();
    updateTimeUI(false);
  }

  function renderStarsAndPick() {
    ['A', 'B'].forEach(function (slot) {
      const refs = cardRefs[slot];
      const picked = state.pick === slot;
      refs.star.classList.toggle('is-picked', picked);
      refs.star.setAttribute('aria-pressed', picked ? 'true' : 'false');
      refs.star.setAttribute('aria-label', picked ? 'Clear pick from take ' + slot : 'Mark take ' + slot + ' as pick');
      refs.star.setAttribute('data-tip', picked ? 'Clear pick' : 'Mark as pick');
      dom.summaryRows[slot].classList.toggle('is-picked', picked);
      dom.sumPick[slot].hidden = !picked;
    });

    const activePicked = state.pick === state.active;
    dom.pickBtn.classList.toggle('is-picked', activePicked);
    dom.pickBtn.setAttribute('aria-pressed', activePicked ? 'true' : 'false');

    if (activePicked) {
      dom.pickBtnLabel.textContent = 'Unpick take ' + state.active;
      setIcon(dom.pickBtnIcon, 'i-check');
      dom.pickBtn.setAttribute('aria-label', 'Clear pick from take ' + state.active);
      dom.pickHint.textContent = 'Picked as the winning take. Unpick anytime.';
    } else if (state.pick) {
      dom.pickBtnLabel.textContent = 'Pick take ' + state.active + ' instead';
      setIcon(dom.pickBtnIcon, 'i-star');
      dom.pickBtn.setAttribute('aria-label', 'Pick take ' + state.active + ', replacing take ' + state.pick);
      dom.pickHint.textContent = 'Take ' + state.pick + ' is picked. This will swap the winner.';
    } else {
      dom.pickBtnLabel.textContent = 'Pick take ' + state.active;
      setIcon(dom.pickBtnIcon, 'i-star');
      dom.pickBtn.setAttribute('aria-label', 'Pick take ' + state.active);
      dom.pickHint.textContent = 'Mark the take that wins the review.';
    }
  }

  function setMetric(bigEl, value, smallText) {
    if (!bigEl) return;
    bigEl.textContent = value;
    const small = bigEl.parentElement ? bigEl.parentElement.querySelector('small') : null;
    if (small && smallText) small.textContent = smallText;
  }

  function renderSummary() {
    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      const average = getAverage(take);
      const avgText = average.count ? average.value.toFixed(1) : '—';
      const avgSmall = average.count ? 'avg · ' + average.count + '/3' : 'avg score';
      const creditText = take.credits !== null && Number.isFinite(Number(take.credits))
        ? formatCredits(take.credits)
        : '—';
      const waitText = take.waitSeconds !== null && Number.isFinite(Number(take.waitSeconds))
        ? formatWait(take.waitSeconds)
        : '—';

      setMetric(dom.sumAvg[slot], avgText, avgSmall);
      setMetric(dom.sumCredits[slot], creditText, 'credits');
      setMetric(dom.sumWait[slot], waitText, 'wait');

      dom.sumAvg[slot].title = average.count
        ? 'Average of ' + average.count + ' rated criteria. Unrated criteria are excluded.'
        : 'No ratings yet. Missing values are not counted as zero.';
      dom.sumCredits[slot].title = creditText === '—' ? 'No credits recorded; missing values are not zero.' : 'Estimated credits recorded for this take.';
      dom.sumWait[slot].title = waitText === '—' ? 'No render wait recorded; missing values are not zero.' : 'Render wait recorded for this take.';

      const picked = state.pick === slot;
      dom.summaryRows[slot].setAttribute(
        'aria-label',
        'Take ' + slot + '. ' +
        (average.count ? 'Average score ' + avgText + ', based on ' + average.count + ' of 3 criteria.' : 'No average score.') + ' ' +
        (creditText === '—' ? 'Credits not recorded.' : 'Credits ' + creditText + '.') + ' ' +
        (waitText === '—' ? 'Wait not recorded.' : 'Wait ' + waitText + '.') + ' ' +
        (picked ? 'Picked take.' : '')
      );
    });
  }

  function updateNotesPersistenceLabel(forceMessage) {
    if (forceMessage) {
      dom.notesStatus.textContent = forceMessage.text;
      dom.notesStatus.classList.toggle('is-saved', forceMessage.tone === 'saved');
      dom.notesStatus.classList.toggle('is-error', forceMessage.tone === 'error');
      return;
    }

    if (!bothSampleTakes()) {
      dom.notesStatus.textContent = 'Session only';
      dom.notesStatus.classList.remove('is-saved', 'is-error');
    } else if (state.hasPersistedReview) {
      dom.notesStatus.textContent = 'Saved locally';
      dom.notesStatus.classList.add('is-saved');
      dom.notesStatus.classList.remove('is-error');
    } else {
      dom.notesStatus.textContent = 'Autosaves locally';
      dom.notesStatus.classList.remove('is-saved', 'is-error');
    }
  }

  function renderInspector() {
    const take = getActiveTake();

    dom.reviewTitle.textContent = 'Review ' + state.active;
    dom.reviewSubtitle.textContent = take.name + ' · ' + formatDurationOne(getTakeDuration(take)) + ' s';

    dom.activeSwitches.forEach(function (button) {
      const on = button.dataset.setActive === state.active;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    let rated = 0;
    CRITERIA.forEach(function (criterion) {
      const value = take.ratings[criterion.key];
      const rating = Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
      if (rating !== null) rated += 1;
      dom.ratingValues[criterion.key].textContent = rating !== null ? rating + ' / 5' : '—';
      const buttons = dom.ratingGroups[criterion.key].querySelectorAll('[data-score]');
      buttons.forEach(function (button) {
        const on = Number(button.dataset.score) === rating;
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    dom.ratedCount.textContent = rated + ' of 3';

    if (dom.notesInput.value !== take.notes) {
      dom.notesInput.value = take.notes;
    }

    updateNotesPersistenceLabel();
  }

  function renderRecipe() {
    const take = getActiveTake();
    dom.recipeTakeLabel.textContent = 'Take ' + state.active;
    dom.recipePrompt.textContent = take.prompt
      ? '“' + take.prompt + '”'
      : 'No prompt recorded for this local clip.';
    dom.recipePrompt.classList.toggle('is-empty', !take.prompt);
    dom.recipePrompt.title = take.prompt || 'No prompt recorded';
    dom.recipeCamera.textContent = take.camera || 'Not specified';
    dom.recipeDuration.textContent = formatDurationOne(getTakeDuration(take)) + ' s';
    dom.recipeResolution.textContent = take.resolution || (
      take.width && take.height ? take.width + ' × ' + take.height : '—'
    );
    dom.recipeModel.textContent = take.kind === 'demo' ? 'Local demo' : (take.model || 'Not recorded');

    if (take.kind === 'demo' || take.credits === null || !Number.isFinite(Number(take.credits))) {
      dom.recipeCost.textContent = '—';
      dom.recipeCost.title = take.kind === 'demo' ? 'Sample footage has no recorded credits' : 'No credits recorded';
    } else {
      dom.recipeCost.textContent = formatCredits(take.credits) + ' credits';
      dom.recipeCost.title = 'Credits recorded for this imported clip';
    }

    dom.editDetailsBtn.hidden = take.kind !== 'import';
  }

  function updateTimeUI(force, totalValue) {
    const total = totalValue || getTotalDuration();
    const current = clampNumber(state.time, 0, total);

    dom.seekInput.max = String(total);
    dom.seekInput.value = String(current);
    dom.seekInput.style.setProperty('--progress', (total > 0 ? current / total * 100 : 0) + '%');
    dom.seekInput.setAttribute('aria-valuetext', formatClock(current) + ' of ' + formatClock(total) + '; both clips share this timeline');

    dom.currentTime.textContent = formatClock(current);
    dom.totalTime.textContent = formatClock(total);

    const durationA = getTakeDuration(state.takes.A);
    const durationB = getTakeDuration(state.takes.B);
    const difference = Math.abs(durationA - durationB);

    if (difference > 0.08) {
      const shorter = Math.min(durationA, durationB);
      const longer = Math.max(durationA, durationB);
      dom.rangeEndMark.hidden = false;
      dom.rangeEndMark.style.setProperty('--end-position', (longer > 0 ? shorter / longer * 100 : 0) + '%');
      dom.rangeEndMark.title = 'The ' + (durationA < durationB ? 'A' : 'B') + ' clip ends here; its last frame is held.';
    } else {
      dom.rangeEndMark.hidden = true;
    }

    if (force) {
      updatePlayChrome();
    }
  }

  function renderTransport() {
    updateTimeUI(false);
    dom.speedButtons.forEach(function (button) {
      const on = Number(button.dataset.speed) === state.speed;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setSyncState(mode, text) {
    dom.syncStatus.classList.remove('is-playing', 'is-paused', 'is-scrub', 'is-end', 'is-error');
    if (mode) dom.syncStatus.classList.add('is-' + mode);
    dom.syncLabel.textContent = text;
    dom.syncStatus.title = 'Both video clips share one muted timeline.';
  }

  function updatePlayChrome() {
    if (state.playing) {
      setIcon(dom.playToggleIcon, 'i-pause');
      dom.playToggle.setAttribute('aria-label', 'Pause both takes');
      dom.playToggle.setAttribute('data-tip', 'Pause both');
    } else if (state.mode === 'end') {
      setIcon(dom.playToggleIcon, 'i-reset');
      dom.playToggle.setAttribute('aria-label', 'Replay both takes from the start');
      dom.playToggle.setAttribute('data-tip', 'Replay both');
    } else {
      setIcon(dom.playToggleIcon, 'i-play');
      dom.playToggle.setAttribute('aria-label', 'Play both takes');
      dom.playToggle.setAttribute('data-tip', 'Play both');
    }
    renderMediaHints();
  }

  function renderAll() {
    renderCards();
    renderInspector();
    renderSummary();
    renderRecipe();
    renderTransport();
    updatePlayChrome();
  }

  function wirePoster(slot) {
    const image = cardRefs[slot].poster;
    image.addEventListener('load', function () {
      const expected = getTake(slot).posterSrc || '';
      if (image.dataset.framepickSrc === expected) {
        image.hidden = false;
      }
    });
    image.addEventListener('error', function () {
      const expected = getTake(slot).posterSrc || '';
      if (image.dataset.framepickSrc === expected) {
        image.hidden = true;
      }
    });
  }

  function applyVideoSource(slot) {
    const take = getTake(slot);
    const video = cardRefs[slot].video;
    const desired = take.videoSrc || '';

    if (video.dataset.framepickSrc !== desired) {
      video.dataset.framepickSrc = desired;
      take.videoError = false;
      if (desired) {
        video.src = desired;
        video.load();
      } else {
        video.removeAttribute('src');
        video.load();
      }
    }
  }

  function setFramesVisible(visible) {
    state.framesVisible = Boolean(visible);
    ['A', 'B'].forEach(function (slot) {
      cardRefs[slot].poster.classList.toggle('is-frames-visible', state.framesVisible);
    });
  }

  function wireVideo(slot) {
    const video = cardRefs[slot].video;
    video.volume = 0;
    video.muted = true;
    video.playsInline = true;

    video.addEventListener('loadedmetadata', function () {
      const take = getTake(slot);
      take.videoError = false;
      const duration = Number(video.duration);
      if (Number.isFinite(duration) && duration > 0.05) {
        take.durationSeconds = Math.round(duration * 1000) / 1000;
      }
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        take.width = video.videoWidth;
        take.height = video.videoHeight;
        take.resolution = take.width + ' × ' + take.height;
      }

      if (state.time > getTotalDuration()) {
        state.time = getTotalDuration();
      }

      renderCards();
      renderTransport();
      renderRecipe();
    });

    video.addEventListener('error', function () {
      handleVideoFailure(slot);
    });

    video.addEventListener('ended', function () {
      if (state.playing) {
        const duration = getTakeDuration(getTake(slot));
        if (state.time < duration - 0.02) {
          freezeVideoAtEnd(video, getTake(slot), duration);
        }
      }
    });
  }

  function freezeVideoAtEnd(video, take, duration) {
    if (!video.paused) video.pause();
    if (!take.endFrameSeeked) {
      try { video.currentTime = Math.max(0, duration - 0.04); } catch (error) { /* no-op */ }
      take.endFrameSeeked = true;
    }
  }

  function handleVideoFailure(slot) {
    const take = getTake(slot);
    if (!take) return;
    take.videoError = true;
    renderCards();

    if (state.playing) {
      const nowTime = getPlayheadFromClock();
      state.playing = false;
      state.time = Math.min(getTotalDuration(), Math.max(0, nowTime));
      cancelPlaybackFrame();
      pauseAllVideos();
      state.mode = 'error';
      setFramesVisible(false);
      setSyncState('error', 'Footage unavailable');
      updatePlayChrome();
      updateTimeUI(false);
      renderCards();
      showToast('Take ' + slot + ' footage could not load. The existing review data is unchanged.', true);
    }
  }

  function pauseAllVideos() {
    ['A', 'B'].forEach(function (slot) {
      try { cardRefs[slot].video.pause(); } catch (error) { /* no-op */ }
    });
  }

  function seekVideosToTime(time, force) {
    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      const video = cardRefs[slot].video;
      const duration = getTakeDuration(take);
      const target = time >= duration - 0.02
        ? Math.max(0, duration - 0.04)
        : clampNumber(time, 0, duration);

      take.endFrameSeeked = time >= duration - 0.02;

      if (!Number.isFinite(target)) return;
      try {
        if (force || Math.abs(video.currentTime - target) > 0.06) {
          video.currentTime = target;
        }
      } catch (error) {
        /* The browser may reject a seek before metadata has arrived. */
      }
    });
  }

  function getPlayheadFromClock() {
    if (!state.playing) return state.time;
    const elapsed = Math.max(0, (performance.now() - clock.startedAt) / 1000);
    return Math.min(getTotalDuration(), clock.baseTime + elapsed * state.speed);
  }

  function cancelPlaybackFrame() {
    if (clock.animationId) {
      window.cancelAnimationFrame(clock.animationId);
      clock.animationId = 0;
    }
  }

  function startPlayback() {
    if (state.playing) return;

    const failures = ['A', 'B'].filter(function (slot) {
      return getTake(slot).videoError;
    });

    if (failures.length) {
      setSyncState('error', 'Footage unavailable');
      state.mode = 'error';
      renderCards();
      showToast('Footage is unavailable for take ' + failures.join(' and ') + '. Check assets/ or import a local clip.', true);
      return;
    }

    const total = getTotalDuration();

    if (state.time >= total - 0.02) {
      state.time = 0;
      seekVideosToTime(0, true);
    }

    state.playing = true;
    state.hasStarted = true;
    state.mode = 'playing';
    setFramesVisible(true);

    ['A', 'B'].forEach(function (slot) {
      const video = cardRefs[slot].video;
      const take = getTake(slot);
      video.muted = true;
      video.playbackRate = state.speed;
      take.endFrameSeeked = false;
      try { video.currentTime = clampNumber(state.time, 0, getTakeDuration(take)); } catch (error) { /* no-op */ }
      const playAttempt = video.play();
      if (playAttempt && typeof playAttempt.catch === 'function') {
        playAttempt.catch(function (error) {
          if (!error || error.name === 'AbortError') return;
          handleVideoFailure(slot);
        });
      }
    });

    clock.baseTime = state.time;
    clock.startedAt = performance.now();
    cancelPlaybackFrame();
    clock.animationId = window.requestAnimationFrame(playbackTick);

    updatePlayChrome();
    setSyncState('playing', 'In sync · ' + formatSpeed(state.speed));
    updateTimeUI(false);
    renderCards();
  }

  function retimeClock() {
    if (!state.playing) return;
    state.time = getPlayheadFromClock();
    clock.baseTime = state.time;
    clock.startedAt = performance.now();
  }

  function playbackTick(timestamp) {
    if (!state.playing) return;

    const total = getTotalDuration();
    const elapsed = Math.max(0, (timestamp - clock.startedAt) / 1000);
    const next = clock.baseTime + elapsed * state.speed;
    state.time = Math.min(total, next);

    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      const video = cardRefs[slot].video;
      const duration = getTakeDuration(take);

      if (state.time >= duration - 0.02) {
        freezeVideoAtEnd(video, take, duration);
        return;
      }

      take.endFrameSeeked = false;
      if (video.playbackRate !== state.speed) video.playbackRate = state.speed;

      const drift = Math.abs(video.currentTime - state.time);
      if (drift > 0.16) {
        try { video.currentTime = state.time; } catch (error) { /* no-op */ }
      }

      if (video.paused && !video.ended) {
        const attempt = video.play();
        if (attempt && typeof attempt.catch === 'function') {
          attempt.catch(function (error) {
            if (!error || error.name === 'AbortError') return;
            handleVideoFailure(slot);
          });
        }
      }
    });

    updateTimeUI(false, total);

    if (next >= total) {
      finishPlayback();
      return;
    }

    clock.animationId = window.requestAnimationFrame(playbackTick);
  }

  function finishPlayback() {
    const total = getTotalDuration();
    cancelPlaybackFrame();
    state.time = total;
    state.playing = false;
    state.mode = 'end';

    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      const video = cardRefs[slot].video;
      const duration = getTakeDuration(take);
      freezeVideoAtEnd(video, take, duration);
    });

    updatePlayChrome();
    setSyncState('end', 'End · replay');
    updateTimeUI(false);
    renderCards();
  }

  function pausePlayback() {
    if (!state.playing) {
      updatePlayChrome();
      return;
    }

    const current = getPlayheadFromClock();
    state.playing = false;
    cancelPlaybackFrame();
    state.time = Math.min(getTotalDuration(), Math.max(0, current));
    pauseAllVideos();
    seekVideosToTime(state.time, true);

    if (state.time >= getTotalDuration() - 0.02) {
      state.mode = 'end';
      setSyncState('end', 'End · replay');
    } else {
      state.mode = 'paused';
      setSyncState('paused', 'Paused · in sync');
    }

    updatePlayChrome();
    updateTimeUI(false);
    renderCards();
  }

  function togglePlayback() {
    if (state.playing) {
      pausePlayback();
    } else {
      startPlayback();
    }
  }

  function resetPlayback() {
    state.playing = false;
    cancelPlaybackFrame();
    pauseAllVideos();
    state.time = 0;
    state.hasStarted = false;
    state.mode = 'ready';
    seekVideosToTime(0, true);
    setFramesVisible(false);
    setSyncState('', 'Ready · silent');
    updatePlayChrome();
    updateTimeUI(false);
    renderCards();
  }

  function scrubTo(value) {
    if (state.playing) {
      state.playing = false;
      cancelPlaybackFrame();
      pauseAllVideos();
    }

    const total = getTotalDuration();
    state.time = clampNumber(Number(value) || 0, 0, total);
    state.hasStarted = true;

    if (state.time >= total - 0.02) {
      state.time = total;
      state.mode = 'end';
      setSyncState('end', 'End · replay');
    } else {
      state.mode = 'scrub';
      setSyncState('scrub', 'Frame compare · paused');
    }

    setFramesVisible(true);
    seekVideosToTime(state.time, true);
    updatePlayChrome();
    updateTimeUI(false, total);
    renderCards();
  }

  function changeSpeed(speed) {
    const nextSpeed = Number(speed);
    if (![0.5, 1, 2].includes(nextSpeed) || nextSpeed === state.speed) return;

    if (state.playing) {
      state.time = getPlayheadFromClock();
      clock.baseTime = state.time;
      clock.startedAt = performance.now();
    }

    state.speed = nextSpeed;
    ['A', 'B'].forEach(function (slot) {
      cardRefs[slot].video.playbackRate = nextSpeed;
    });
    dom.speedButtons.forEach(function (button) {
      const on = Number(button.dataset.speed) === nextSpeed;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    if (state.playing) {
      setSyncState('playing', 'In sync · ' + formatSpeed(nextSpeed));
    }
  }

  function setActiveTake(slot) {
    if (slot !== 'A' && slot !== 'B') return;
    if (state.active === slot) {
      renderInspector();
      return;
    }
    state.active = slot;
    renderCards();
    renderInspector();
    renderSummary();
    renderRecipe();
    saveSampleReview();
    updateNotesPersistenceLabel();
  }

  function setPick(slot) {
    const nextPick = state.pick === slot ? null : slot;
    state.pick = nextPick;
    renderStarsAndPick();
    renderSummary();
    saveSampleReview();

    if (nextPick) {
      showToast('Take ' + slot + ' is now the picked take.');
    } else {
      showToast('Pick cleared. No winning take is marked.');
    }
  }

  function setRating(key, score) {
    const take = getActiveTake();
    if (!CRITERIA.some(function (criterion) { return criterion.key === key; })) return;
    const next = take.ratings[key] === score ? null : score;
    take.ratings[key] = next;
    renderInspector();
    renderSummary();

    const saved = saveSampleReview();
    updateNotesPersistenceLabel(saved ? { text: 'Saved locally', tone: 'saved' } : undefined);
  }

  function onNotesInput(event) {
    const take = getActiveTake();
    take.notes = String(event.target.value || '').slice(0, MAX_NOTES);
    window.clearTimeout(noteSaveTimer);

    if (!bothSampleTakes() || !localStorageAvailable) {
      updateNotesPersistenceLabel({ text: 'Session only', tone: 'default' });
      return;
    }

    updateNotesPersistenceLabel({ text: 'Saving…', tone: 'default' });
    noteSaveTimer = window.setTimeout(function () {
      const saved = saveSampleReview();
      updateNotesPersistenceLabel({
        text: saved ? 'Saved locally' : 'Could not save locally',
        tone: saved ? 'saved' : 'error'
      });
    }, 500);
  }

  function toggleCurrentPick() {
    setPick(state.active);
  }

  function handleMediaClick(slot) {
    const wasActive = state.active === slot;
    setActiveTake(slot);

    if (state.playing) {
      if (wasActive) pausePlayback();
      return;
    }

    startPlayback();
  }

  function handleStar(slot) {
    setPick(slot);
  }

  function applyKeyboardSpace(event) {
    if (event.defaultPrevented) return;
    if (event.key !== ' ' && event.code !== 'Space' && event.key !== 'Spacebar') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;

    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="slider"]')) {
      return;
    }

    event.preventDefault();
    togglePlayback();
  }

  function loadProjectInput() {
    const stored = readStore(resolveStorage('localStorage'), STORE_KEYS.project);
    if (typeof stored === 'string' && stored.trim()) {
      state.projectName = truncate(stored.trim(), 48);
    }
    dom.projectName.value = state.projectName;
    updateProjectWidth();
  }

  function onProjectInput() {
    state.projectName = dom.projectName.value.slice(0, 48);
    updateProjectWidth();
    window.clearTimeout(projectSaveTimer);
    projectSaveTimer = window.setTimeout(saveProject, 450);
  }

  function onProjectBlur() {
    const trimmed = dom.projectName.value.trim();
    if (!trimmed) {
      dom.projectName.value = DEFAULT_PROJECT;
      state.projectName = DEFAULT_PROJECT;
      showToast('Project names cannot be empty. Restored the demo name.', true);
    } else {
      dom.projectName.value = trimmed;
      state.projectName = trimmed;
    }
    updateProjectWidth();
    saveProject();
  }

  function buildReviewExport() {
    const coerceNumber = function (value) {
      if (value === null || value === undefined || value === '') return null;
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    };

    const takes = ['A', 'B'].map(function (slot) {
      const take = getTake(slot);
      const average = getAverage(take);
      return {
        take: slot,
        name: take.name,
        footageType: take.kind === 'demo' ? 'local sample' : 'imported local file',
        fileName: take.kind === 'import' ? (take.fileName || null) : null,
        camera: take.camera || null,
        prompt: take.prompt || null,
        durationSeconds: getTakeDuration(take),
        resolution: take.resolution || null,
        model: take.model || null,
        credits: coerceNumber(take.credits),
        renderWaitSeconds: coerceNumber(take.waitSeconds),
        ratings: {
          productFidelity: take.ratings.product,
          motionQuality: take.ratings.motion,
          promptMatch: take.ratings.prompt
        },
        averageScore: average.count ? Number(average.value.toFixed(2)) : null,
        ratedCriteria: average.count,
        notes: take.notes || '',
        isPick: state.pick === slot
      };
    });

    return {
      schema: 'framepick.review.v1',
      tool: 'FramePick',
      review: state.projectName.trim() || DEFAULT_PROJECT,
      exportedAt: new Date().toISOString(),
      activeTake: state.active,
      pick: state.pick,
      note: 'Averages use rated criteria only. null means not recorded or not rated; missing values are never treated as zero. Local file contents are not embedded.',
      takes: takes
    };
  }

  function scrubUnsafeStrings(value, key) {
    if (typeof value === 'string') {
      const scrubbed = value
        .replace(/data:[^\s"'<>]+/gi, '[embedded data omitted]')
        .replace(/blob:[^\s"'<>]+/gi, '[local file reference omitted]')
        .replace(/[A-Za-z0-9+/]{120,}={0,2}/g, '[base64 content omitted]');
      return scrubbed;
    }
    if (Array.isArray(value)) {
      return value.map(function (item) { return scrubUnsafeStrings(item); });
    }
    if (value && typeof value === 'object') {
      const output = {};
      Object.keys(value).forEach(function (childKey) {
        output[childKey] = scrubUnsafeStrings(value[childKey], childKey);
      });
      return output;
    }
    return value;
  }

  function downloadJson(payload, filename) {
    const text = JSON.stringify(scrubUnsafeStrings(payload), null, 2);
    const blob = new Blob([text], { type: 'application/json' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () { safeRevoke(objectUrl); }, 1200);
  }

  function exportReview() {
    const projectSlug = (state.projectName.trim() || 'framepick-review')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 52) || 'framepick-review';
    downloadJson(buildReviewExport(), projectSlug + '-review.json');
    showToast('Review JSON exported. Videos were not embedded.');
  }

  function setActiveOrFocus(selector) {
    const element = document.querySelector(selector);
    if (element) element.focus();
  }

  function openNewTake(prefillTake) {
    pauseForDialog();
    resetNewTakeForm(prefillTake);
    if (!dom.newTakeDialog.open) dom.newTakeDialog.showModal();
    window.setTimeout(function () {
      dom.recipePromptInput.focus();
    }, 40);
    dom.previewStage.scrollIntoView({ block: 'nearest' });
    window.requestAnimationFrame(function () {
      if (!state.prefersReducedMotion) {
        runMotionPreview();
      } else {
        setPreviewToggle('play');
      }
    });
  }

  function pauseForDialog() {
    if (state.playing) pausePlayback();
  }

  function clearNewTakeErrors() {
    dom.newTakeError.hidden = true;
    dom.newTakeError.textContent = '';
    dom.sourceError.hidden = true;
    dom.sourceError.textContent = '';
  }

  function setNewTakeError(message) {
    dom.newTakeError.textContent = message;
    dom.newTakeError.hidden = false;
  }

  function setSourceError(message) {
    dom.sourceError.textContent = message;
    dom.sourceError.hidden = false;
  }

  function setSaveState(message, kind) {
    dom.saveState.textContent = message;
    dom.saveState.classList.toggle('is-saved', kind === 'saved');
    dom.saveState.classList.toggle('is-error', kind === 'error');
  }

  function resetNewTakeSource() {
    if (state.newTakeSourceUrl) {
      safeRevoke(state.newTakeSourceUrl);
      state.newTakeSourceUrl = null;
    }
    state.newTakeSourceToken += 1;
    dom.motionSourceImage.hidden = false;
    dom.motionSourceImage.src = 'assets/source.jpg';
    dom.sourceThumb.hidden = false;
    dom.sourceThumb.src = 'assets/source.jpg';
    dom.sourceFileName.textContent = 'assets/source.jpg';
    dom.sourceImageInput.value = '';
  }

  function clearDynamicResolutionOptions() {
    const options = Array.from(dom.resolutionSelect.querySelectorAll('option[data-dynamic="true"]'));
    options.forEach(function (option) { option.remove(); });
  }

  function ensureResolutionOption(resolution) {
    if (!resolution) return;
    const exists = Array.from(dom.resolutionSelect.options).some(function (option) {
      return option.value === resolution;
    });
    if (!exists) {
      const option = new Option(resolution + ' · original', resolution);
      option.dataset.dynamic = 'true';
      dom.resolutionSelect.appendChild(option);
    }
    dom.resolutionSelect.value = resolution;
  }

  function selectCameraButton(camera) {
    dom.newCameraGroup.querySelectorAll('[data-new-camera]').forEach(function (button) {
      const on = button.dataset.newCamera === camera;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    state.preview.camera = camera;
    dom.motionPlane.dataset.motion = camera === 'Static' ? 'static' : (camera === 'Orbit right' ? 'orbit' : 'push');
  }

  function selectDurationButton(duration) {
    dom.newDurationGroup.querySelectorAll('[data-new-duration]').forEach(function (button) {
      const on = Number(button.dataset.newDuration) === duration;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    state.preview.duration = duration;
    dom.motionPlane.style.setProperty('--motion-duration', duration + 's');
  }

  function setModelControl(modelType, modelName, rate) {
    dom.modelSelect.value = modelType;
    const isCustom = modelType === 'custom';
    dom.customModelWrap.hidden = !isCustom;
    dom.customModelInput.value = isCustom ? (modelName === 'Custom model' ? '' : (modelName || '')) : '';
    dom.rateInput.value = rate === null || rate === undefined ? '' : String(rate);
  }

  function determineReuseModel(take) {
    if (take.kind === 'import' && take.model) {
      if (/runway/i.test(take.model)) {
        return { modelType: 'runway', modelName: 'Runway Gen-4.5', rate: 12 };
      }
      return { modelType: 'custom', modelName: take.model, rate: null };
    }
    if (take.kind === 'demo') {
      return { modelType: 'runway', modelName: 'Runway Gen-4.5', rate: 12 };
    }
    return { modelType: 'custom', modelName: '', rate: null };
  }

  function resetNewTakeForm(prefillTake) {
    clearNewTakeErrors();
    clearDynamicResolutionOptions();
    resetNewTakeSource();

    const take = prefillTake || null;
    const camera = take && CAMERAS.indexOf(take.camera) !== -1 ? take.camera : 'Push in';
    const duration = take && getTakeDuration(take) > 7.5 ? 10 : 5;
    const resolution = take && take.resolution ? take.resolution : '960 × 600';
    const model = take ? determineReuseModel(take) : { modelType: 'runway', modelName: 'Runway Gen-4.5', rate: 12 };

    dom.recipePromptInput.value = take && take.prompt ? take.prompt : '';
    selectCameraButton(camera);
    selectDurationButton(duration);
    ensureResolutionOption(resolution);
    dom.resolutionSelect.value = resolution;
    setModelControl(model.modelType, model.modelName, model.rate);
    dom.motionPlane.classList.remove('is-running');
    dom.motionPlane.style.animationPlayState = '';
    state.preview.running = false;
    state.preview.ended = false;

    if (!take) {
      dom.newTakeOrigin.textContent = 'A local motion draft. No generation runs here.';
    } else if (take.kind === 'demo') {
      dom.newTakeOrigin.textContent = 'Reused from take ' + state.active + ' · sample has no recorded model or rate.';
    } else {
      dom.newTakeOrigin.textContent = 'Reused from take ' + state.active + ' · recorded model: ' + (take.model || 'not set') + '.';
    }

    setSaveState('Draft · not saved', 'default');
    updateNewTakeSummary();
  }

  function readRateInput() {
    const raw = String(dom.rateInput.value).trim();
    if (raw === '') return { value: null, valid: true };
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) return { value: null, valid: false };
    return { value: value, valid: true };
  }

  function getRecipeValues() {
    const rateResult = readRateInput();
    const duration = state.preview.duration === 10 ? 10 : 5;
    const modelType = dom.modelSelect.value === 'custom' ? 'custom' : 'runway';
    const customName = dom.customModelInput.value.trim();
    const modelName = modelType === 'runway'
      ? 'Runway Gen-4.5'
      : (customName || 'Custom model');
    const estimate = rateResult.valid && rateResult.value !== null
      ? Math.round(duration * rateResult.value * 100) / 100
      : null;

    return {
      prompt: dom.recipePromptInput.value.trim(),
      camera: state.preview.camera,
      duration: duration,
      resolution: dom.resolutionSelect.value || '960 × 600',
      modelType: modelType,
      modelName: modelName,
      creditsPerSecond: rateResult.valid ? rateResult.value : null,
      estimatedCredits: estimate,
      rateValid: rateResult.valid
    };
  }

  function updateNewTakeSummary() {
    const camera = state.preview.camera;
    const duration = state.preview.duration;
    const resolution = dom.resolutionSelect.value || '960 × 600';
    const values = getRecipeValues();

    dom.motionLabel.textContent = camera + ' · ' + formatDurationOne(duration) + ' s';
    dom.previewFormat.textContent = '16:10 · ' + resolution;
    byId("motionCaption").textContent = camera === 'Static'
      ? 'No camera motion in this draft.'
      : 'The image moves locally; this is not a rendered clip.';

    if (!values.rateValid) {
      dom.costValue.textContent = '—';
      dom.costUnit.textContent = '';
      dom.costFormula.textContent = 'Rate must be zero or more';
    } else if (values.creditsPerSecond === null) {
      dom.costValue.textContent = '—';
      dom.costUnit.textContent = 'credits';
      dom.costFormula.textContent = 'Rate unknown · enter a rate';
    } else {
      dom.costValue.textContent = formatCredits(values.estimatedCredits);
      dom.costUnit.textContent = 'credits';
      dom.costFormula.textContent = duration + 's × ' + formatCredits(values.creditsPerSecond) + ' credits/sec';
    }

    if (camera === 'Static') {
      dom.previewToggle.hidden = true;
    } else {
      dom.previewToggle.hidden = false;
    }
  }

  function setPreviewToggle(mode) {
    if (mode === 'running') {
      setIcon(dom.previewToggleIcon, 'i-pause');
      dom.previewToggleLabel.textContent = 'Pause preview';
    } else if (mode === 'replay') {
      setIcon(dom.previewToggleIcon, 'i-reset');
      dom.previewToggleLabel.textContent = 'Replay preview';
    } else if (mode === 'resume') {
      setIcon(dom.previewToggleIcon, 'i-play');
      dom.previewToggleLabel.textContent = 'Resume preview';
    } else {
      setIcon(dom.previewToggleIcon, 'i-play');
      dom.previewToggleLabel.textContent = 'Play preview';
    }
  }

  function runMotionPreview() {
    if (state.preview.camera === 'Static') {
      dom.motionPlane.classList.remove('is-running');
      dom.motionPlane.style.animationPlayState = '';
      state.preview.running = false;
      state.preview.ended = false;
      dom.previewToggle.hidden = true;
      return;
    }

    dom.motionPlane.classList.remove('is-running');
    dom.motionPlane.style.animationPlayState = '';
    void dom.motionPlane.offsetWidth;
    dom.motionPlane.classList.add('is-running');
    state.preview.running = true;
    state.preview.ended = false;
    dom.previewToggle.hidden = false;
    setPreviewToggle('running');
  }

  function pauseMotionPreview() {
    if (!state.preview.running) return;
    dom.motionPlane.style.animationPlayState = 'paused';
    state.preview.running = false;
    setPreviewToggle('resume');
  }

  function resumeMotionPreview() {
    if (state.preview.camera === 'Static') return;
    if (!state.preview.running && !state.preview.ended) {
      const animation = dom.motionPlane.classList.contains('is-running');
      if (animation) {
        dom.motionPlane.style.animationPlayState = 'running';
        state.preview.running = true;
        setPreviewToggle('running');
        return;
      }
    }
    runMotionPreview();
  }

  function toggleMotionPreview() {
    if (state.preview.camera === 'Static') return;
    if (state.preview.running) {
      pauseMotionPreview();
    } else {
      if (state.preview.ended) runMotionPreview();
      else resumeMotionPreview();
    }
  }

  function handleMotionEnd() {
    if (!state.preview.running) return;
    state.preview.running = false;
    state.preview.ended = true;
    setPreviewToggle('replay');
  }

  function onSourceFile(file) {
    if (!file) return;
    clearNewTakeErrors();
    const permitted = ['image/png', 'image/jpeg', 'image/webp'];
    if (file.type && permitted.indexOf(file.type) === -1) {
      setSourceError('Choose a PNG, JPEG, or WebP image. The current preview was kept.');
      return;
    }

    const token = ++state.newTakeSourceToken;
    const sourceUrl = URL.createObjectURL(file);
    const imageProbe = new Image();

    imageProbe.onload = function () {
      if (token !== state.newTakeSourceToken) {
        safeRevoke(sourceUrl);
        return;
      }
      if (state.newTakeSourceUrl) safeRevoke(state.newTakeSourceUrl);
      state.newTakeSourceUrl = sourceUrl;
      dom.motionSourceImage.hidden = false;
      dom.motionSourceImage.src = sourceUrl;
      dom.sourceThumb.hidden = false;
      dom.sourceThumb.src = sourceUrl;
      dom.sourceFileName.textContent = file.name;
      dom.sourceError.hidden = true;
      if (!state.prefersReducedMotion) runMotionPreview();
    };

    imageProbe.onerror = function () {
      safeRevoke(sourceUrl);
      if (token === state.newTakeSourceToken) {
        setSourceError('That image could not be read. The current preview was kept.');
      }
    };

    dom.sourceImageInput.value = '';
    imageProbe.src = sourceUrl;
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      /* Fall back to a temporary selection below. */
    }

    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', 'readonly');
      helper.style.position = 'fixed';
      helper.style.top = '-9999px';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      helper.setSelectionRange(0, text.length);
      const copied = document.execCommand('copy');
      helper.remove();
      return Boolean(copied);
    } catch (error) {
      return false;
    }
  }

  function buildCurrentRecipe() {
    const values = getRecipeValues();
    return {
      schema: 'framepick.recipe.v1',
      tool: 'FramePick',
      project: state.projectName.trim() || DEFAULT_PROJECT,
      prompt: values.prompt,
      camera: values.camera,
      durationSeconds: values.duration,
      resolution: values.resolution,
      model: values.modelName,
      modelType: values.modelType,
      creditsPerSecond: values.creditsPerSecond,
      estimatedCredits: values.estimatedCredits,
      notes: 'Planning estimate only; rates are editable and are not platform quotes. Motion preview is local and is not model output.',
      generation: 'Copy this recipe into an external video tool. Import the finished clip here to compare it.'
    };
  }

  function validateNewTakeForCopy() {
    const values = getRecipeValues();
    if (!values.prompt) {
      setNewTakeError('Add a prompt before copying or saving this recipe.');
      dom.recipePromptInput.focus();
      return null;
    }
    if (!values.rateValid) {
      setNewTakeError('The credits-per-second rate must be zero or more, or left blank for unknown.');
      dom.rateInput.focus();
      return null;
    }
    setNewTakeError('');
    dom.newTakeError.hidden = true;
    return values;
  }

  async function copyPrompt() {
    const prompt = dom.recipePromptInput.value.trim();
    if (!prompt) {
      setNewTakeError('Add a prompt before copying it.');
      dom.recipePromptInput.focus();
      return;
    }
    const copied = await copyText(prompt);
    setSaveState(copied ? 'Prompt copied to clipboard.' : 'Clipboard unavailable · select the prompt and copy manually.', copied ? 'saved' : 'error');
  }

  async function copyRecipeJson() {
    const values = validateNewTakeForCopy();
    if (!values) return;
    const copied = await copyText(JSON.stringify(scrubUnsafeStrings(buildCurrentRecipe()), null, 2));
    setSaveState(copied ? 'Recipe JSON copied to clipboard.' : 'Clipboard unavailable · try the prompt copy fallback.', copied ? 'saved' : 'error');
  }

  function saveRecipe() {
    const values = validateNewTakeForCopy();
    if (!values) return;

    const lead = values.prompt.split(/[.!?]/)[0].trim();
    const recipe = {
      id: 'recipe-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      name: truncate(lead || values.modelName, 48),
      prompt: values.prompt,
      camera: values.camera,
      duration: values.duration,
      resolution: values.resolution,
      model: values.modelName,
      modelType: values.modelType,
      creditsPerSecond: values.creditsPerSecond,
      estimatedCredits: values.estimatedCredits,
      createdAt: new Date().toISOString()
    };

    state.recipes = [recipe].concat(state.recipes).slice(0, MAX_RECIPES);
    const persisted = persistRecipes();
    setSaveState(
      persisted ? 'Saved locally · reusable in Import clips.' : 'Saved for this session · browser storage unavailable.',
      'saved'
    );
  }

  function openImportDialog() {
    pauseForDialog();
    resetImportDialog();
    populateRecipeSelects();
    if (!dom.importDialog.open) dom.importDialog.showModal();
    window.setTimeout(function () {
      importRefs.A.choose.focus();
    }, 40);
  }

  function resetImportDialog() {
    dom.importError.hidden = true;
    dom.importError.textContent = '';
    ['A', 'B'].forEach(function (slot) {
      const refs = importRefs[slot];
      const take = getTake(slot);
      state.importStaging[slot] = null;
      state.importTokens[slot] += 1;
      refs.file.value = '';

      refs.current.textContent = take.kind === 'demo'
        ? 'Sample clip · ' + take.sourcePath
        : 'Local clip · ' + (take.fileName || take.name);
      refs.source.textContent = take.kind === 'demo' ? 'Sample' : 'Local';

      refs.thumb.hidden = false;
      if (take.posterSrc) {
        refs.thumb.src = take.posterSrc;
      } else {
        refs.thumb.hidden = true;
        refs.thumb.removeAttribute('src');
      }

      refs.name.value = take.name;
      refs.prompt.value = take.prompt || '';
      refs.camera.value = CAMERAS.indexOf(take.camera) !== -1 ? take.camera : '';
      refs.model.value = take.model || '';
      refs.wait.value = take.waitSeconds !== null && Number.isFinite(Number(take.waitSeconds)) ? String(take.waitSeconds) : '';
      refs.credits.value = take.credits !== null && Number.isFinite(Number(take.credits)) ? String(take.credits) : '';

      setImportStatus(slot, 'No new file', '');
      refs.recipeSelect.selectedIndex = 0;
      refs.recipeFeedback.textContent = '';
      refs.recipeFeedback.classList.remove('is-loaded');
    });
    updateImportApplyButton();
  }

  function setImportStatus(slot, message, tone) {
    const status = importRefs[slot].status;
    status.textContent = message;
    status.classList.remove('is-loading', 'is-valid', 'is-error');
    if (tone) status.classList.add('is-' + tone);
  }

  function populateRecipeSelects() {
    ['A', 'B'].forEach(function (slot) {
      const refs = importRefs[slot];
      refs.recipeSelect.replaceChildren();
      refs.recipeSelect.appendChild(new Option('Choose a recipe…', ''));
      state.recipes.forEach(function (recipe) {
        const name = recipe.name.length > 42 ? recipe.name.slice(0, 41) + '…' : recipe.name;
        refs.recipeSelect.appendChild(new Option(
          name + ' · ' + recipe.model + ' · ' + recipe.duration + 's',
          recipe.id
        ));
      });
      refs.recipeRow.hidden = state.recipes.length === 0;
      refs.recipeSelect.selectedIndex = 0;
      refs.recipeFeedback.textContent = '';
      refs.recipeFeedback.classList.remove('is-loaded');
    });
  }

  function updateImportApplyButton() {
    const validCount = ['A', 'B'].filter(function (slot) {
      const staged = state.importStaging[slot];
      return staged && staged.status === 'valid';
    }).length;
    const loadingCount = ['A', 'B'].filter(function (slot) {
      const staged = state.importStaging[slot];
      return staged && staged.status === 'loading';
    }).length;

    dom.applyImportBtn.disabled = validCount === 0 || loadingCount > 0;
    dom.applyImportBtn.textContent = validCount === 0
      ? 'Import clips'
      : (validCount === 1 ? 'Import 1 clip' : 'Import 2 clips');
  }

  function validateVideoFileType(file) {
    if (!file) return false;
    if (file.type && !file.type.startsWith('video/')) return false;
    const supportedName = /\.(mp4|m4v|mov|webm|ogv|ogg)$/i.test(file.name);
    return Boolean(file.type && file.type.startsWith('video/')) || supportedName;
  }

  function handleImportFile(slot, file) {
    if (!file) return;
    clearImportError();

    const token = ++state.importTokens[slot];
    const previous = state.importStaging[slot];
    if (previous && previous.url) safeRevoke(previous.url);
    state.importStaging[slot] = null;

    if (!validateVideoFileType(file)) {
      setImportStatus(slot, 'Choose a video file. Existing take unchanged.', 'error');
      updateImportApplyButton();
      return;
    }

    const sourceUrl = URL.createObjectURL(file);
    state.importStaging[slot] = {
      status: 'loading',
      fileName: file.name,
      url: sourceUrl,
      poster: null,
      width: 0,
      height: 0,
      duration: 0
    };
    setImportStatus(slot, 'Reading ' + file.name + ' locally…', 'loading');
    updateImportApplyButton();

    probeVideoFile(sourceUrl).then(function (metadata) {
      if (token !== state.importTokens[slot] || !dom.importDialog.open) {
        safeRevoke(sourceUrl);
        return;
      }
      state.importStaging[slot] = {
        status: 'valid',
        fileName: file.name,
        url: sourceUrl,
        poster: metadata.poster,
        width: metadata.width,
        height: metadata.height,
        duration: metadata.duration
      };

      setImportStatus(
        slot,
        'Validated · ' + metadata.width + ' × ' + metadata.height + ' · ' + formatDurationOne(metadata.duration) + ' s',
        'valid'
      );

      if (metadata.poster) {
        importRefs[slot].thumb.hidden = false;
        importRefs[slot].thumb.src = metadata.poster;
      }

      const refs = importRefs[slot];
      refs.name.value = fileBaseName(file.name);
      refs.model.value = '';
      refs.wait.value = '';
      refs.credits.value = '';
      refs.recipeFeedback.textContent = 'New file ready. Add measured model, wait and credits before applying.';
      refs.recipeFeedback.classList.remove('is-loaded');
      updateImportApplyButton();
    }).catch(function (error) {
      if (token !== state.importTokens[slot]) {
        safeRevoke(sourceUrl);
        return;
      }
      state.importStaging[slot] = null;
      const message = error && error.message ? error.message : 'That file could not be opened.';
      setImportStatus(slot, message + ' Existing take unchanged.', 'error');
      resetImportThumb(slot);
      updateImportApplyButton();
    });
  }

  function resetImportThumb(slot) {
    const take = getTake(slot);
    const image = importRefs[slot].thumb;
    if (take.posterSrc) {
      image.hidden = false;
      image.src = take.posterSrc;
    } else {
      image.hidden = true;
      image.removeAttribute('src');
    }
  }

  function probeVideoFile(url) {
    return new Promise(function (resolve, reject) {
      const probe = document.createElement('video');
      let finished = false;
      let captureTimer = 0;
      let deadlineTimer = 0;
      let metadata = null;
      probe.preload = 'auto';
      probe.muted = true;
      probe.playsInline = true;

      const cleanup = function () {
        window.clearTimeout(captureTimer);
        window.clearTimeout(deadlineTimer);
        probe.removeEventListener('error', onError);
        probe.removeEventListener('loadeddata', onLoadedData);
        probe.removeEventListener('seeked', onSeeked);
        probe.removeEventListener('loadedmetadata', onMetadata);
        probe.removeAttribute('src');
        try { probe.load(); } catch (error) { /* no-op */ }
      };

      const fail = function (message) {
        if (finished) return;
        finished = true;
        cleanup();
        reject(new Error(message));
      };

      const succeed = function () {
        if (finished || !metadata) return;
        finished = true;
        window.clearTimeout(captureTimer);
        window.clearTimeout(deadlineTimer);
        const poster = drawPoster(probe);
        const width = probe.videoWidth || metadata.width;
        const height = probe.videoHeight || metadata.height;
        const duration = Number(probe.duration);
        cleanup();
        resolve({
          width: width,
          height: height,
          duration: Number.isFinite(duration) && duration > 0 ? duration : metadata.duration,
          poster: poster
        });
      };

      function onError() {
        fail('The browser could not read that video. Choose another file.');
      }

      function onLoadedData() {
        if (finished || !metadata) return;
        try {
          if (probe.seeking) return;
          probe.currentTime = Math.min(0.16, Math.max(0, metadata.duration / 3));
        } catch (error) {
          /* Capture is optional; validation still succeeds. */
        }
      }

      function onSeeked() {
        succeed();
      }

      function drawPoster(video) {
        try {
          if (!video.videoWidth || !video.videoHeight) return null;
          const maxWidth = 640;
          const scale = Math.min(1, maxWidth / video.videoWidth);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          const context = canvas.getContext('2d');
          if (!context) return null;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', 0.82);
        } catch (error) {
          return null;
        }
      }

      probe.addEventListener('error', onError);
      probe.addEventListener('loadeddata', onLoadedData);
      probe.addEventListener('seeked', onSeeked);

      deadlineTimer = window.setTimeout(function () {
        if (!finished) fail('Timed out reading that video. Existing take unchanged.');
      }, 12000);

      function onMetadata() {
        if (finished) return;
        if (!probe.videoWidth || !probe.videoHeight) {
          fail('That video has no readable frame size.');
          return;
        }
        const duration = Number(probe.duration);
        if (!Number.isFinite(duration) || duration <= 0.05) {
          fail('The video did not contain a readable duration.');
          return;
        }
        metadata = {
          width: probe.videoWidth,
          height: probe.videoHeight,
          duration: duration
        };
        captureTimer = window.setTimeout(function () {
          succeed();
        }, 1800);
        if (probe.readyState >= 2) onLoadedData();
      }

      probe.addEventListener('loadedmetadata', onMetadata);

      probe.src = url;
      probe.load();
    });
  }

  function applySavedRecipeToImport(slot, recipeId) {
    if (!recipeId) {
      importRefs[slot].recipeFeedback.textContent = '';
      importRefs[slot].recipeFeedback.classList.remove('is-loaded');
      return;
    }
    const recipe = state.recipes.find(function (item) { return item.id === recipeId; });
    if (!recipe) return;

    importRefs[slot].prompt.value = recipe.prompt;
    importRefs[slot].camera.value = CAMERAS.indexOf(recipe.camera) !== -1 ? recipe.camera : '';
    importRefs[slot].model.value = recipe.model;
    importRefs[slot].recipeFeedback.textContent = 'Recipe applied · wait and credits stay blank until measured.';
    importRefs[slot].recipeFeedback.classList.add('is-loaded');
  }

  function clearImportError() {
    dom.importError.hidden = true;
    dom.importError.textContent = '';
  }

  function optionalNumberInput(input, label) {
    const raw = String(input.value).trim();
    if (raw === '') return null;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(label + ' must be zero or more, or left blank.');
    }
    return value;
  }

  function applyImport() {
    clearImportError();
    const pending = [];
    let validationError = null;
    let failedField = null;

    ['A', 'B'].forEach(function (slot) {
      const staged = state.importStaging[slot];
      if (!staged || staged.status !== 'valid' || validationError) return;
      const refs = importRefs[slot];
      try {
        const waitSeconds = optionalNumberInput(refs.wait, 'Render wait for take ' + slot);
        const credits = optionalNumberInput(refs.credits, 'Credits for take ' + slot);
        const name = refs.name.value.trim() || fileBaseName(staged.fileName) || ('Imported take ' + slot);
        pending.push({
          slot: slot,
          staged: staged,
          name: truncate(name, 48),
          prompt: refs.prompt.value.trim(),
          camera: refs.camera.value || null,
          model: refs.model.value.trim() || null,
          waitSeconds: waitSeconds,
          credits: credits
        });
      } catch (error) {
        validationError = 'Take ' + slot + ': ' + error.message;
        failedField = refs.wait === refs.wait && /Render wait/.test(error.message) ? refs.wait : refs.credits;
      }
    });

    if (validationError) {
      dom.importError.textContent = validationError;
      dom.importError.hidden = false;
      if (failedField) failedField.focus();
      return;
    }

    if (!pending.length) {
      updateImportApplyButton();
      return;
    }

    const oldUrls = [];
    const changedSlots = [];

    pending.forEach(function (item) {
      const slot = item.slot;
      const take = state.takes[slot];
      if (take.objectUrl) oldUrls.push(take.objectUrl);

      take.kind = 'import';
      take.name = item.name;
      take.camera = item.camera;
      take.prompt = item.prompt;
      take.model = item.model;
      take.waitSeconds = item.waitSeconds;
      take.credits = item.credits;
      take.videoSrc = item.staged.url;
      take.objectUrl = item.staged.url;
      take.posterSrc = item.staged.poster || null;
      take.posterFailed = false;
      take.fileName = item.staged.fileName;
      take.durationSeconds = item.staged.duration;
      take.width = item.staged.width;
      take.height = item.staged.height;
      take.resolution = item.staged.width + ' × ' + item.staged.height;
      take.ratings = createRatings();
      take.notes = '';
      take.videoError = false;
      take.endFrameSeeked = false;
      changedSlots.push(slot);

      if (state.pick === slot) state.pick = null;
      state.importStaging[slot] = null;
      state.importTokens[slot] += 1;
    });

    const previousActive = state.active;
    state.active = changedSlots[0] || previousActive;
    state.playing = false;
    cancelPlaybackFrame();
    pauseAllVideos();
    state.time = 0;
    state.mode = 'ready';
    state.hasStarted = false;
    setFramesVisible(false);

    if (state.pick === null) {
      /* If the replaced take was the only pick, the comparison returns to an open decision. */
    }

    markLocalSession();

    ['A', 'B'].forEach(function (slot) {
      takeMediaSource(slot);
    });

    renderAll();
    setSyncState('', 'Ready · silent');
    updateTimeUI(false);
    dom.importDialog.close();

    oldUrls.forEach(safeRevoke);
    renderSummary();
    renderStarsAndPick();
    updateNotesPersistenceLabel();

    const count = changedSlots.length;
    showToast(
      count === 1
        ? 'Imported take ' + changedSlots[0] + ' · local clip. Pick and scores start fresh.'
        : 'Imported 2 local clips. Pick and scores start fresh.'
    );
  }

  function takeMediaSource(slot) {
    const desired = getTake(slot).videoSrc || '';
    const video = cardRefs[slot].video;
    if (video.dataset.framepickSrc !== desired) {
      video.dataset.framepickSrc = desired;
      if (desired) {
        video.src = desired;
        video.load();
      } else {
        video.removeAttribute('src');
        video.load();
      }
    }
    renderPoster(slot);
  }

  function markLocalSession() {
    state.importedThisSession = true;
    if (sessionStorageAvailable) {
      writeStore(resolveStorage('sessionStorage'), STORE_KEYS.hadLocal, '1');
    }
  }

  function openEditDetails() {
    const take = getActiveTake();
    if (take.kind !== 'import') return;

    pauseForDialog();
    state.editSlot = state.active;
    dom.editName.value = take.name;
    dom.editCamera.value = CAMERAS.indexOf(take.camera) !== -1 ? take.camera : '';
    dom.editPrompt.value = take.prompt || '';
    dom.editModel.value = take.model || '';
    dom.editWait.value = take.waitSeconds !== null && Number.isFinite(Number(take.waitSeconds)) ? String(take.waitSeconds) : '';
    dom.editCredits.value = take.credits !== null && Number.isFinite(Number(take.credits)) ? String(take.credits) : '';
    dom.editError.hidden = true;
    dom.editError.textContent = '';
    if (!dom.detailsDialog.open) dom.detailsDialog.showModal();
    window.setTimeout(function () { dom.editName.focus(); }, 40);
  }

  function saveEditedDetails() {
    const slot = state.editSlot;
    if (!slot) return;
    dom.editError.hidden = true;
    pauseForDialog();

    let waitSeconds;
    let credits;
    try {
      waitSeconds = optionalNumberInput(dom.editWait, 'Render wait');
      credits = optionalNumberInput(dom.editCredits, 'Credits');
    } catch (error) {
      dom.editError.textContent = error.message;
      dom.editError.hidden = false;
      return;
    }

    const take = state.takes[slot];
    const nextName = dom.editName.value.trim();
    take.name = nextName || fileBaseName(take.fileName) || ('Imported take ' + slot);
    take.camera = dom.editCamera.value || null;
    take.prompt = dom.editPrompt.value.trim();
    take.model = dom.editModel.value.trim() || null;
    take.waitSeconds = waitSeconds;
    take.credits = credits;

    renderCards();
    renderInspector();
    renderSummary();
    renderRecipe();
    dom.detailsDialog.close();
    showToast('Take ' + slot + ' details updated.');
  }

  function resetDemo() {
    const confirmed = window.confirm('Reset the FramePick demo? This clears the project name, picks, ratings, notes, local imports, and saved recipes.');
    if (!confirmed) return;

    ['A', 'B'].forEach(function (slot) {
      if (state.takes[slot].objectUrl) safeRevoke(state.takes[slot].objectUrl);
    });

    state.playing = false;
    cancelPlaybackFrame();
    pauseAllVideos();
    state.takes = createSampleTakes();
    state.active = 'A';
    state.pick = null;
    state.projectName = DEFAULT_PROJECT;
    state.time = 0;
    state.speed = 1;
    state.framesVisible = false;
    state.mode = 'ready';
    state.hasStarted = false;
    state.recipes = [];
    state.hasPersistedReview = false;
    state.importedThisSession = false;

    dom.projectName.value = DEFAULT_PROJECT;
    updateProjectWidth();

    ['A', 'B'].forEach(function (slot) {
      const take = getTake(slot);
      cardRefs[slot].poster.hidden = false;
      cardRefs[slot].poster.dataset.framepickSrc = take.posterSrc;
      cardRefs[slot].poster.src = take.posterSrc;
      cardRefs[slot].video.dataset.framepickSrc = take.videoSrc;
      cardRefs[slot].video.src = take.videoSrc;
      cardRefs[slot].video.load();
      take.videoError = false;
    });

    if (localStorageAvailable) {
      const store = resolveStorage('localStorage');
      if (store) {
        try {
          store.removeItem(STORE_KEYS.review);
          store.removeItem(STORE_KEYS.recipes);
          store.removeItem(STORE_KEYS.project);
        } catch (error) { /* no-op */ }
      }
    }
    if (sessionStorageAvailable) {
      try { resolveStorage('sessionStorage').removeItem(STORE_KEYS.hadLocal); } catch (error) { /* no-op */ }
    }

    renderAll();
    setSyncState('', 'Ready · silent');
    updateTimeUI(false);
    showToast('Demo reset. Sample takes are back.');
  }

  function bindDialogs() {
    document.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () {
        const dialog = button.closest('dialog');
        if (dialog) dialog.close();
      });
    });

    [dom.newTakeDialog, dom.importDialog, dom.detailsDialog].forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside = event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
        if (outside) dialog.close();
      });
    });

    dom.newTakeDialog.addEventListener('close', function () {
      dom.motionPlane.classList.remove('is-running');
      dom.motionPlane.style.animationPlayState = '';
      state.preview.running = false;
      state.preview.ended = false;
      if (state.newTakeSourceUrl) {
        safeRevoke(state.newTakeSourceUrl);
        state.newTakeSourceUrl = null;
      }
      state.newTakeSourceToken += 1;
    });

    dom.importDialog.addEventListener('close', function () {
      state.importOpen = false;
      ['A', 'B'].forEach(function (slot) {
        state.importTokens[slot] += 1;
        const staged = state.importStaging[slot];
        if (staged && staged.url) safeRevoke(staged.url);
        state.importStaging[slot] = null;
      });
      importRefs.A.file.value = '';
      importRefs.B.file.value = '';
      dom.importError.hidden = true;
      dom.importError.textContent = '';
      updateImportApplyButton();
    });

    dom.detailsDialog.addEventListener('close', function () {
      state.editSlot = null;
      dom.editError.hidden = true;
    });

    dom.motionPlane.addEventListener('animationend', handleMotionEnd);
  }

  function bindStaticEvents() {
    dom.newTakeBtn.addEventListener('click', function () { openNewTake(null); });
    dom.importClipsBtn.addEventListener('click', openImportDialog);
    dom.recipeReuseBtn.addEventListener('click', function () { openNewTake(getActiveTake()); });
    dom.importClipsBtn.addEventListener('click', function () { pauseForDialog(); });
    dom.exportReviewBtn.addEventListener('click', exportReview);
    dom.resetDemoBtn.addEventListener('click', resetDemo);
    dom.editDetailsBtn.addEventListener('click', openEditDetails);
    dom.pickBtn.addEventListener('click', toggleCurrentPick);

    cardRefs.A.media.addEventListener('click', function () { handleMediaClick('A'); });
    cardRefs.B.media.addEventListener('click', function () { handleMediaClick('B'); });
    cardRefs.A.star.addEventListener('click', function () { handleStar('A'); });
    cardRefs.B.star.addEventListener('click', function () { handleStar('B'); });

    dom.activeSwitches.forEach(function (button) {
      button.addEventListener('click', function () {
        setActiveTake(button.dataset.setActive);
      });
    });

    CRITERIA.forEach(function (criterion) {
      const group = dom.ratingGroups[criterion.key];
      group.addEventListener('click', function (event) {
        const button = event.target.closest('button[data-score]');
        if (!button) return;
        setRating(criterion.key, Number(button.dataset.score));
      });
    });

    dom.notesInput.addEventListener('input', onNotesInput);

    dom.playToggle.addEventListener('click', togglePlayback);
    dom.resetPlayback.addEventListener('click', resetPlayback);
    dom.seekInput.addEventListener('input', function (event) {
      scrubTo(event.target.value);
    });
    dom.seekInput.addEventListener('pointerdown', function () {
      if (state.playing) pausePlayback();
    });

    dom.speedButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        changeSpeed(button.dataset.speed);
      });
    });

    dom.projectName.addEventListener('input', onProjectInput);
    dom.projectName.addEventListener('blur', onProjectBlur);
    dom.projectName.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        dom.projectName.blur();
      }
    });

    document.addEventListener('keydown', applyKeyboardSpace);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.playing) pausePlayback();
    });
    window.addEventListener('beforeunload', cancelPlaybackFrame);

    dom.newCameraGroup.querySelectorAll('[data-new-camera]').forEach(function (button) {
      button.addEventListener('click', function () {
        selectCameraButton(button.dataset.newCamera);
        updateNewTakeSummary();
        if (!state.prefersReducedMotion) runMotionPreview();
        else if (state.preview.camera !== 'Static') setPreviewToggle('play');
        setSaveState('Unsaved changes', 'default');
      });
    });

    dom.newDurationGroup.querySelectorAll('[data-new-duration]').forEach(function (button) {
      button.addEventListener('click', function () {
        const duration = Number(button.dataset.newDuration) === 10 ? 10 : 5;
        selectDurationButton(duration);
        updateNewTakeSummary();
        if (!state.prefersReducedMotion) runMotionPreview();
        else if (state.preview.camera !== 'Static') setPreviewToggle('play');
        setSaveState('Unsaved changes', 'default');
      });
    });

    dom.modelSelect.addEventListener('change', function () {
      if (dom.modelSelect.value === 'custom') {
        dom.customModelWrap.hidden = false;
        dom.rateInput.value = '';
      } else {
        dom.customModelWrap.hidden = true;
        dom.rateInput.value = '12';
        dom.customModelInput.value = '';
      }
      updateNewTakeSummary();
      setSaveState('Unsaved changes', 'default');
    });

    dom.rateInput.addEventListener('input', function () {
      updateNewTakeSummary();
      setSaveState('Unsaved changes', 'default');
    });
    dom.customModelInput.addEventListener('input', function () {
      updateNewTakeSummary();
      setSaveState('Unsaved changes', 'default');
    });
    dom.resolutionSelect.addEventListener('change', function () {
      updateNewTakeSummary();
      setSaveState('Unsaved changes', 'default');
    });
    dom.recipePromptInput.addEventListener('input', function () {
      dom.newTakeError.hidden = true;
      setSaveState('Unsaved changes', 'default');
    });

    dom.previewToggle.addEventListener('click', toggleMotionPreview);
    dom.copyPromptBtn.addEventListener('click', copyPrompt);
    dom.copyRecipeJsonBtn.addEventListener('click', copyRecipeJson);
    dom.saveRecipeBtn.addEventListener('click', saveRecipe);
    dom.chooseSourceBtn.addEventListener('click', function () {
      dom.sourceImageInput.click();
    });
    dom.sourceImageInput.addEventListener('change', function (event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) onSourceFile(file);
    });

    importRefs.A.choose.addEventListener('click', function () { importRefs.A.file.click(); });
    importRefs.B.choose.addEventListener('click', function () { importRefs.B.file.click(); });
    importRefs.A.file.addEventListener('change', function (event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) handleImportFile('A', file);
    });
    importRefs.B.file.addEventListener('change', function (event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) handleImportFile('B', file);
    });

    importRefs.A.recipeSelect.addEventListener('change', function () {
      applySavedRecipeToImport('A', importRefs.A.recipeSelect.value);
    });
    importRefs.B.recipeSelect.addEventListener('change', function () {
      applySavedRecipeToImport('B', importRefs.B.recipeSelect.value);
    });

    dom.applyImportBtn.addEventListener('click', applyImport);
    dom.cancelImportBtn.addEventListener('click', function () { dom.importDialog.close(); });
    dom.saveEditBtn.addEventListener('click', saveEditedDetails);
    dom.cancelEditBtn.addEventListener('click', function () { dom.detailsDialog.close(); });
  }

  function hydrateInitialInterface() {
    state.prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    localStorageAvailable = Boolean(resolveStorage('localStorage'));
    sessionStorageAvailable = Boolean(resolveStorage('sessionStorage'));

    loadProjectInput();
    hydrateRecipes();
    hydrateReview();
    dom.projectName.value = state.projectName;
    updateProjectWidth();
    updateStorageStatus();

    dom.saveState.setAttribute('aria-live', 'polite');
    dom.importError.hidden = true;

    ['A', 'B'].forEach(function (slot) {
      const video = cardRefs[slot].video;
      video.querySelectorAll('source').forEach(function (source) {
        source.remove();
      });
      wirePoster(slot);
      wireVideo(slot);
      applyVideoSource(slot);
    });

    if (cardRefs.A.poster.complete && cardRefs.A.poster.naturalWidth === 0) cardRefs.A.poster.hidden = true;
    if (cardRefs.B.poster.complete && cardRefs.B.poster.naturalWidth === 0) cardRefs.B.poster.hidden = true;

    if (dom.motionSourceImage.complete && dom.motionSourceImage.naturalWidth === 0) dom.motionSourceImage.hidden = true;
    if (dom.sourceThumb.complete && dom.sourceThumb.naturalWidth === 0) dom.sourceThumb.hidden = true;

    dom.motionSourceImage.addEventListener('load', function () {
      dom.motionSourceImage.hidden = false;
    });
    dom.motionSourceImage.addEventListener('error', function () {
      dom.motionSourceImage.hidden = true;
    });
    dom.sourceThumb.addEventListener('load', function () {
      dom.sourceThumb.hidden = false;
    });
    dom.sourceThumb.addEventListener('error', function () {
      dom.sourceThumb.hidden = true;
    });
    dom.recipeProductImage.addEventListener('error', function () {
      dom.recipeProductImage.hidden = true;
    });

    selectCameraButton('Push in');
    selectDurationButton(5);
    updateNewTakeSummary();
    setPreviewToggle('play');

    renderAll();
    setSyncState('', 'Ready · silent');
    updateTimeUI(true);

    const hadLocal = sessionStorageAvailable
      ? readStore(resolveStorage('sessionStorage'), STORE_KEYS.hadLocal)
      : null;
    if (hadLocal === '1') {
      try { resolveStorage('sessionStorage').removeItem(STORE_KEYS.hadLocal); } catch (error) { /* no-op */ }
      window.setTimeout(function () {
        showToast('Local clips are session-only. Sample takes were restored.');
      }, 550);
    }
  }

  bindStaticEvents();
  bindDialogs();
  hydrateInitialInterface();
})();
