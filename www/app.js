(function () {
  'use strict';

  /* ==========================================================================
   * Sabitler & Yapılandırma
   * ========================================================================== */
  const STORAGE_KEY = 'yks_math_v1';
  const SRS_INTERVALS = [3, 7, 14, 30];
  const DAY_MS = 24 * 60 * 60 * 1000;
  const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

  const EXAM_META = {
    tyt: {
      title: 'TYT Matematik',
      themeColor: '#2563EB',
      defaultUnlocked: ['tyt_temel_kavramlar', 'tyt_bolme', 'tyt_uslu'],
      defaultBarajSec: 450,
      defaultDenemeSec: 900
    },
    ayt: {
      title: 'AYT Matematik',
      themeColor: '#4338CA',
      defaultUnlocked: ['ayt_polinomlar', 'ayt_ikinci_derece', 'ayt_logaritma'],
      defaultBarajSec: 600,
      defaultDenemeSec: 1200
    }
  };

  /* ==========================================================================
   * Yardımcı Fonksiyonlar
   * ========================================================================== */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderMath(el) {
    if (!el) return;
    try {
      if (typeof window.renderMathInElement === 'function') {
        window.renderMathInElement(el, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false
        });
      }
    } catch (_err) {
      // KaTeX yüklenemediyse veya ifade hatalıysa uygulama çalışmaya devam eder.
    }
  }

  function formatTimeMMSS(totalSeconds) {
    const clamped = Math.max(0, Math.ceil(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatDurationMinutes(durationSec) {
    const mins = durationSec / 60;
    return Number.isInteger(mins) ? `${mins} dk` : `${mins.toFixed(1).replace('.', ',')} dk`;
  }

  function formatTurkishDate(timestamp) {
    try {
      return new Intl.DateTimeFormat('tr-TR', {
        day: 'numeric',
        month: 'long'
      }).format(new Date(timestamp));
    } catch (_err) {
      const d = new Date(timestamp);
      return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
    }
  }

  function formatRelativeDue(timestamp) {
    const diffMs = timestamp - Date.now();
    if (diffMs <= 0) return 'Bugün';
    const diffDays = Math.ceil(diffMs / DAY_MS);
    if (diffDays === 1) return 'Yarın';
    return `${diffDays} gün sonra (${formatTurkishDate(timestamp)})`;
  }

  function isPreviewTopic(topic) {
    if (!topic) return false;
    return Boolean(
      topic.isPreview ||
      topic.preview ||
      topic.comingSoon ||
      topic.status === 'preview'
    );
  }

  function getTopicTitle(topic, fallbackId) {
    if (!topic) return fallbackId || 'Konu';
    return topic.title || topic.name || fallbackId || 'Konu';
  }

  function generateSnapshotId() {
    return `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function getEngine() {
    return window.MathEngine || null;
  }

  function getExamData(examId) {
    const engine = getEngine();
    if (!engine) return null;
    if (typeof engine.getExam === 'function') {
      return engine.getExam(examId);
    }
    return engine.EXAMS ? engine.EXAMS[examId] : null;
  }

  function getTopicData(examId, topicId) {
    const engine = getEngine();
    if (!engine) return null;
    if (typeof engine.getTopic === 'function') {
      return engine.getTopic(examId, topicId);
    }
    const exam = getExamData(examId);
    if (!exam || !Array.isArray(exam.topics)) return null;
    return exam.topics.find((t) => t.id === topicId) || null;
  }

  function getAllActiveTopicIds(examId) {
    const exam = getExamData(examId);
    const topics = Array.isArray(exam?.topics) ? exam.topics : [];
    return topics.filter((t) => t && !isPreviewTopic(t)).map((t) => t.id);
  }

  function getSrsStage(entry) {
    if (!entry) return 1;
    if (
      typeof entry.stage === 'number' &&
      entry.stage >= 1 &&
      entry.stage <= SRS_INTERVALS.length
    ) {
      return entry.stage;
    }
    const idx = SRS_INTERVALS.indexOf(entry.intervalDays);
    return idx === -1 ? 1 : idx + 1;
  }

  function formatSrsStageLabel(entry) {
    const stage = getSrsStage(entry);
    const days = entry?.intervalDays || SRS_INTERVALS[stage - 1] || SRS_INTERVALS[0];
    return `Aşama ${stage}/${SRS_INTERVALS.length} · ${days} gün`;
  }

  function ensureSrsStyles() {
    if (document.getElementById('srs-architect-styles')) return;
    const style = document.createElement('style');
    style.id = 'srs-architect-styles';
    style.textContent = `
      .topic-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .tag-osym {
        display: inline-flex; align-items: center; padding: 2px 7px; border-radius: 999px;
        font-size: 11px; font-weight: 600; background: #EFF6FF; color: #1D4ED8;
        border: 1px solid #BFDBFE; white-space: nowrap;
      }
      .topic-card-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
      .srs-pill {
        appearance: none; border-radius: 999px; padding: 5px 10px; font-size: 11.5px;
        font-weight: 600; cursor: pointer; white-space: nowrap; transition: transform 0.12s ease, opacity 0.12s ease;
        border: 1px solid transparent; line-height: 1.2;
      }
      .srs-pill:active { transform: scale(0.96); }
      .srs-pill-add { background: #F8FAFC; color: #334155; border-color: #CBD5E1; }
      .srs-pill-add:hover { background: #EFF6FF; color: #1D4ED8; border-color: #93C5FD; }
      .srs-pill-active { background: #ECFDF5; color: #047857; border-color: #A7F3D0; }
      .srs-pill-due { background: #FEF2F2; color: #B91C1C; border-color: #FECACA; }
      .srs-due-chip-list { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 14px; }
      .srs-due-chip {
        display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 999px;
        font-size: 12px; font-weight: 600; background: #FEF2F2; color: #B91C1C;
        border: 1px solid #FECACA;
      }
      .srs-calendar-card { margin-top: 14px; }
      .srs-calendar-list { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
      .srs-calendar-item {
        display: flex; justify-content: space-between; align-items: center; gap: 12px;
        padding: 12px; border-radius: 12px; background: #F8FAFC; border: 1px solid #E2E8F0;
      }
      .srs-calendar-item.is-due { background: #FEF2F2; border-color: #FECACA; }
      .srs-calendar-info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
      .srs-calendar-title { font-size: 14px; font-weight: 700; color: #0F172A; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .srs-calendar-meta { font-size: 12px; color: #475569; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .srs-stage-pill {
        display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
        font-size: 11px; font-weight: 600; background: #E0E7FF; color: #3730A3;
      }
      .srs-due-status { font-weight: 600; color: #334155; }
      .srs-calendar-item.is-due .srs-due-status { color: #B91C1C; }
      .srs-sim-card {
        margin-top: 14px; padding: 14px 16px; border-radius: 14px;
        background: #F8FAFC; border: 1px dashed #CBD5E1;
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
      }
      .srs-sim-info { font-size: 12.5px; color: #475569; max-width: 440px; }
      .srs-sim-info strong { display: block; color: #0F172A; font-size: 13px; margin-bottom: 2px; }
      .srs-sim-actions { display: flex; flex-wrap: wrap; gap: 8px; }
      @media (max-width: 560px) {
        .srs-calendar-item { flex-direction: column; align-items: flex-start; }
        .srs-calendar-item .btn-secondary { width: 100%; }
      }
    `;
    document.head.appendChild(style);
  }

  function getBarajDurationSec(examId) {
    const exam = getExamData(examId);
    if (exam && typeof exam.barajDurationSec === 'number') {
      return exam.barajDurationSec;
    }
    return EXAM_META[examId]?.defaultBarajSec || 450;
  }

  function getDenemeDurationSec(examId) {
    const exam = getExamData(examId);
    if (exam && typeof exam.denemeDurationSec === 'number') {
      return exam.denemeDurationSec;
    }
    return EXAM_META[examId]?.defaultDenemeSec || 900;
  }

  function extractTopicSummary(topic) {
    const rawRules =
      (Array.isArray(topic?.rules) && topic.rules) ||
      (Array.isArray(topic?.summary?.rules) && topic.summary.rules) ||
      (Array.isArray(topic?.microSummary?.rules) && topic.microSummary.rules) ||
      (Array.isArray(topic?.summaryCards) && topic.summaryCards) ||
      (Array.isArray(topic?.cards) && topic.cards) ||
      [];

    const rules = rawRules.map((item, idx) => {
      if (typeof item === 'string') {
        return { title: `Kural ${idx + 1}`, bodyTex: item, formulaTex: '' };
      }
      return {
        title: item.title || item.heading || `Kural ${idx + 1}`,
        bodyTex: item.bodyTex || item.contentTex || item.descriptionTex || item.text || item.body || item.content || '',
        formulaTex: item.formulaTex || item.tex || item.mathTex || ''
      };
    });

    const rawExample =
      topic?.workedExample ||
      topic?.example ||
      topic?.summary?.workedExample ||
      topic?.summary?.example ||
      topic?.microSummary?.workedExample ||
      topic?.microSummary?.example ||
      null;

    let workedExample = null;
    if (rawExample) {
      if (typeof rawExample === 'string') {
        workedExample = {
          title: 'Çözümlü Örnek',
          problemTex: rawExample,
          steps: [],
          solutionTex: ''
        };
      } else {
        workedExample = {
          title: rawExample.title || 'Çözümlü Örnek',
          problemTex:
            rawExample.problemTex ||
            rawExample.questionTex ||
            rawExample.stemTex ||
            rawExample.promptTex ||
            rawExample.question ||
            '',
          steps: Array.isArray(rawExample.steps) ? rawExample.steps : [],
          solutionTex: rawExample.solutionTex || rawExample.answerTex || rawExample.solution || ''
        };
      }
    }

    return { rules, workedExample };
  }

  /* ==========================================================================
   * Dayanıklı State Yönetimi (localStorage + In-Memory Fallback)
   * ========================================================================== */
  function createDefaultExamState(examId) {
    const meta = EXAM_META[examId] || EXAM_META.tyt;
    const engineActiveIds = getAllActiveTopicIds(examId);
    const unlockedTopics =
      engineActiveIds.length > 0 ? engineActiveIds : [...meta.defaultUnlocked];
    return {
      unlockedTopics,
      completedTopics: [],
      srs: {},
      mistakes: []
    };
  }

  function createDefaultState() {
    return {
      activeExam: 'tyt',
      activeTab: 'topics',
      exams: {
        tyt: createDefaultExamState('tyt'),
        ayt: createDefaultExamState('ayt')
      }
    };
  }

  function normalizeExamState(raw, examId) {
    const def = createDefaultExamState(examId);
    const engineActiveIds = getAllActiveTopicIds(examId);

    if (!raw || typeof raw !== 'object') {
      return def;
    }

    const unlocked = Array.isArray(raw.unlockedTopics)
      ? Array.from(new Set(raw.unlockedTopics.filter((id) => typeof id === 'string')))
      : [...def.unlockedTopics];

    [...def.unlockedTopics, ...engineActiveIds].forEach((id) => {
      if (!unlocked.includes(id)) unlocked.push(id);
    });

    const completed = Array.isArray(raw.completedTopics)
      ? Array.from(new Set(raw.completedTopics.filter((id) => typeof id === 'string')))
      : [];

    const srs = {};
    if (raw.srs && typeof raw.srs === 'object') {
      Object.keys(raw.srs).forEach((topicId) => {
        const entry = raw.srs[topicId];
        if (entry && typeof entry.intervalDays === 'number' && typeof entry.nextDue === 'number') {
          srs[topicId] = {
            intervalDays: entry.intervalDays,
            nextDue: entry.nextDue,
            studiedAt: typeof entry.studiedAt === 'number' ? entry.studiedAt : Date.now(),
            stage: getSrsStage(entry)
          };
        }
      });
    }

    const mistakes = Array.isArray(raw.mistakes)
      ? raw.mistakes.filter(
          (m) =>
            m &&
            typeof m === 'object' &&
            m.question &&
            typeof m.question.stemTex === 'string' &&
            Array.isArray(m.question.options)
        )
      : [];

    return {
      unlockedTopics: unlocked,
      completedTopics: completed,
      srs,
      mistakes
    };
  }

  function loadState() {
    try {
      const rawStr = window.localStorage.getItem(STORAGE_KEY);
      if (!rawStr) return createDefaultState();
      const parsed = JSON.parse(rawStr);
      if (!parsed || typeof parsed !== 'object') return createDefaultState();

      const activeExam = parsed.activeExam === 'ayt' ? 'ayt' : 'tyt';
      const activeTab = ['topics', 'review', 'mistakes'].includes(parsed.activeTab)
        ? parsed.activeTab
        : 'topics';

      const examsObj = parsed.exams && typeof parsed.exams === 'object' ? parsed.exams : parsed;

      return {
        activeExam,
        activeTab,
        exams: {
          tyt: normalizeExamState(examsObj.tyt, 'tyt'),
          ayt: normalizeExamState(examsObj.ayt, 'ayt')
        }
      };
    } catch (_err) {
      return createDefaultState();
    }
  }

  let appState = loadState();
  let currentSession = null;
  let activeTimerId = null;
  let toastTimeoutId = null;
  const mistakeCardUI = {}; // { [snapshotId]: { open: bool, selectedIndex: number|null, failedOnce: bool, showSolution: bool } }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (_err) {
      // iframe/Canvas veya gizli modda localStorage kısıtlıysa in-memory devam eder.
    }
  }

  function getActiveExamState(examId = appState.activeExam) {
    if (!appState.exams[examId]) {
      appState.exams[examId] = createDefaultExamState(examId);
    }
    const examState = appState.exams[examId];
    const activeIds = getAllActiveTopicIds(examId);
    if (activeIds.length > 0) {
      activeIds.forEach((id) => {
        if (!examState.unlockedTopics.includes(id)) {
          examState.unlockedTopics.push(id);
        }
      });
    }
    return examState;
  }

  /* ==========================================================================
   * Hata Defteri Snapshot Yönetimi
   * ========================================================================== */
  function addMistakeSnapshot(examId, question) {
    if (!question || typeof question.stemTex !== 'string') return false;
    const examState = getActiveExamState(examId);
    const normalizedStem = question.stemTex.trim();

    const exists = examState.mistakes.some(
      (item) => item.question && item.question.stemTex.trim() === normalizedStem
    );
    if (exists) return false;

    const topic = getTopicData(examId, question.topicId);
    const snapshot = {
      snapshotId: generateSnapshotId(),
      examId,
      topicId: question.topicId,
      topicTitle: getTopicTitle(topic, question.topicId),
      savedAt: Date.now(),
      question: {
        id: question.id,
        topicId: question.topicId,
        answerType: question.answerType || 'mcq',
        stemTex: question.stemTex,
        options: Array.isArray(question.options) ? [...question.options] : [],
        correctIndex: question.correctIndex,
        solutionTex: question.solutionTex || ''
      }
    };

    examState.mistakes.unshift(snapshot);
    saveState();
    updateMistakesBadge();
    return true;
  }

  function removeMistakeSnapshot(examId, snapshotId) {
    const examState = getActiveExamState(examId);
    const idx = examState.mistakes.findIndex((m) => m.snapshotId === snapshotId);
    if (idx !== -1) {
      examState.mistakes.splice(idx, 1);
      delete mistakeCardUI[snapshotId];
      saveState();
      updateMistakesBadge();
      return true;
    }
    return false;
  }

  /* ==========================================================================
   * SRS & Serbest Çalışma Mantığı
   * ========================================================================== */
  function enrollTopicInSrs(examId, topicId, silent = false) {
    if (!topicId) return false;
    const topic = getTopicData(examId, topicId);
    if (topic && isPreviewTopic(topic)) return false;

    const examState = getActiveExamState(examId);
    const now = Date.now();

    if (!examState.srs[topicId]) {
      examState.srs[topicId] = {
        intervalDays: 3,
        nextDue: now + 3 * DAY_MS,
        studiedAt: now,
        stage: 1
      };
      saveState();
      updateMistakesBadge();
      if (!silent) {
        const topicTitle = getTopicTitle(topic, topicId);
        showToast(`"${topicTitle}" 3 günlük SRS tekrar planına eklendi.`, 'success');
      }
      return true;
    }

    const existing = examState.srs[topicId];
    if (typeof existing.studiedAt !== 'number') existing.studiedAt = now;
    if (typeof existing.stage !== 'number') existing.stage = getSrsStage(existing);
    return false;
  }

  function toggleTopicSrsEnrollment(examId, topicId) {
    if (!topicId) return;
    const topic = getTopicData(examId, topicId);
    if (topic && isPreviewTopic(topic)) return;

    const examState = getActiveExamState(examId);
    const topicTitle = getTopicTitle(topic, topicId);

    if (examState.srs[topicId]) {
      delete examState.srs[topicId];
      saveState();
      updateMistakesBadge();
      showToast(`"${topicTitle}" SRS tekrar planından çıkarıldı.`, 'info');
    } else {
      enrollTopicInSrs(examId, topicId, false);
    }
    renderApp();
  }

  function shiftSrsDays(examId, days) {
    const numDays = Number(days) || 1;
    const examState = getActiveExamState(examId);
    const enrolledIds = Object.keys(examState.srs);

    if (enrolledIds.length === 0) {
      showToast('Önce bir konuya çalış veya "+ Tekrar Planı" ile SRS takvimine konu ekle.', 'info');
      return;
    }

    const shiftMs = numDays * DAY_MS;
    enrolledIds.forEach((topicId) => {
      const entry = examState.srs[topicId];
      if (!entry) return;
      entry.nextDue -= shiftMs;
      if (typeof entry.studiedAt === 'number') {
        entry.studiedAt -= shiftMs;
      }
    });

    saveState();
    updateMistakesBadge();
    const dueCount = getDueSrsTopicIds(examId).length;
    showToast(
      `Zaman +${numDays} gün ilerletildi. Bugün tekrara hazır ${dueCount} konu var.`,
      dueCount > 0 ? 'success' : 'info'
    );
    renderApp();
  }

  function completeTopicAndUnlockNext(examId, topicId) {
    const examState = getActiveExamState(examId);
    const examData = getExamData(examId);
    const topics = Array.isArray(examData?.topics) ? examData.topics : [];

    if (!examState.unlockedTopics.includes(topicId)) {
      examState.unlockedTopics.push(topicId);
    }
    if (!examState.completedTopics.includes(topicId)) {
      examState.completedTopics.push(topicId);
    }

    enrollTopicInSrs(examId, topicId, true);

    let newlyUnlockedTitle = null;
    const currentIdx = topics.findIndex((t) => t.id === topicId);
    if (currentIdx !== -1 && currentIdx + 1 < topics.length) {
      const nextTopic = topics[currentIdx + 1];
      if (nextTopic && !isPreviewTopic(nextTopic) && !examState.unlockedTopics.includes(nextTopic.id)) {
        examState.unlockedTopics.push(nextTopic.id);
        newlyUnlockedTitle = getTopicTitle(nextTopic, nextTopic.id);
      }
    }

    saveState();
    return newlyUnlockedTitle;
  }

  function getDueSrsTopicIds(examId = appState.activeExam) {
    const examState = getActiveExamState(examId);
    const now = Date.now();
    return Object.entries(examState.srs)
      .filter(([_topicId, data]) => data && data.nextDue <= now)
      .sort((a, b) => a[1].nextDue - b[1].nextDue)
      .map(([topicId]) => topicId);
  }

  function getNextSrsDueEntry(examId = appState.activeExam) {
    const examState = getActiveExamState(examId);
    const entries = Object.entries(examState.srs)
      .filter(([_topicId, data]) => data && typeof data.nextDue === 'number')
      .sort((a, b) => a[1].nextDue - b[1].nextDue);
    if (entries.length === 0) return null;
    return { topicId: entries[0][0], ...entries[0][1] };
  }

  function advanceSrsTopics(examId, topicIds, passed) {
    const examState = getActiveExamState(examId);
    const uniqueIds = Array.from(new Set(topicIds));
    const now = Date.now();

    uniqueIds.forEach((topicId) => {
      const existing = examState.srs[topicId] || {
        intervalDays: SRS_INTERVALS[0],
        nextDue: now,
        studiedAt: now,
        stage: 1
      };
      const studiedAt = typeof existing.studiedAt === 'number' ? existing.studiedAt : now;
      if (passed) {
        const currentIdx = SRS_INTERVALS.indexOf(existing.intervalDays);
        const nextIdx =
          currentIdx === -1
            ? 0
            : Math.min(currentIdx + 1, SRS_INTERVALS.length - 1);
        const nextInterval = SRS_INTERVALS[nextIdx];
        examState.srs[topicId] = {
          intervalDays: nextInterval,
          nextDue: now + nextInterval * DAY_MS,
          studiedAt,
          stage: nextIdx + 1
        };
      } else {
        const stayInterval = existing.intervalDays || SRS_INTERVALS[0];
        examState.srs[topicId] = {
          intervalDays: stayInterval,
          nextDue: now + stayInterval * DAY_MS,
          studiedAt,
          stage: getSrsStage(existing)
        };
      }
    });

    saveState();
    updateMistakesBadge();
  }

  /* ==========================================================================
   * Toast Bildirim Sistemi (alert/confirm/prompt kullanılmaz)
   * ========================================================================== */
  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'info') {
    const container = ensureToastContainer();
    container.innerHTML = '';

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('visible');
    });

    if (toastTimeoutId) {
      clearTimeout(toastTimeoutId);
    }
    toastTimeoutId = setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => {
        if (toast.parentNode === container) {
          container.removeChild(toast);
        }
      }, 250);
    }, 3200);
  }

  /* ==========================================================================
   * Sayaç Yönetimi (Kaymayan Timestamp + visibilitychange)
   * ========================================================================== */
  function stopTimer() {
    if (activeTimerId !== null) {
      clearInterval(activeTimerId);
      activeTimerId = null;
    }
  }

  function syncTimerDisplay() {
    if (!currentSession || !currentSession.timer || currentSession.timer.expired) {
      return;
    }

    const remainingMs = currentSession.timer.endTimestamp - Date.now();
    const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
    const timerEl = document.getElementById('session-timer');

    if (timerEl) {
      timerEl.textContent = formatTimeMMSS(remainingSec);
      timerEl.hidden = false;
      if (remainingSec <= 60) {
        timerEl.classList.add('warning');
      } else {
        timerEl.classList.remove('warning');
      }
    }

    if (remainingMs <= 0) {
      currentSession.timer.expired = true;
      stopTimer();
      handleSessionTimeout();
    }
  }

  function startSessionTimer(durationSec) {
    stopTimer();
    if (!currentSession) return;
    currentSession.timer = {
      durationSec,
      endTimestamp: Date.now() + durationSec * 1000,
      expired: false
    };
    syncTimerDisplay();
    activeTimerId = setInterval(syncTimerDisplay, 250);
  }

  function handleSessionTimeout() {
    if (!currentSession || currentSession.stage === 'result') return;
    showToast('Süre doldu, işaretlediklerin değerlendirildi.', 'warning');
    finalizeTimedAssessment(true);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentSession && currentSession.timer && !currentSession.timer.expired) {
      syncTimerDisplay();
    }
  });

  /* ==========================================================================
   * Üst Çubuk, Tema & Header Senkronizasyonu
   * ========================================================================== */
  function applyExamTheme(examId) {
    const meta = EXAM_META[examId] || EXAM_META.tyt;
    document.body.dataset.exam = examId;

    const themeMeta = document.getElementById('meta-theme-color');
    if (themeMeta) {
      themeMeta.setAttribute('content', meta.themeColor);
    }

    const titleEl = document.getElementById('app-title');
    if (titleEl) {
      titleEl.textContent = meta.title;
    }

    document.querySelectorAll('[data-exam-switch], [data-exam-btn]').forEach((btn) => {
      const targetExam = btn.dataset.examSwitch || btn.dataset.examBtn;
      const isActive = targetExam === examId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function syncNavTabs() {
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      const isActive = btn.dataset.tab === appState.activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  function updateMistakesBadge() {
    const count = getActiveExamState().mistakes.length;
    const dueSrs = getDueSrsTopicIds(appState.activeExam).length;
    const srsBadge = document.getElementById('badge-srs');
    if (srsBadge) {
      srsBadge.textContent = String(dueSrs);
      srsBadge.hidden = dueSrs === 0;
    }
    document.querySelectorAll('#badge-mistakes, #mistakes-badge, [data-mistakes-badge]').forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  }

  function getMainContainer() {
    return (
      document.getElementById('app-main') || document.querySelector('main')
    );
  }

  function toggleHeaders(inSession) {
    const mainHeader = document.getElementById('main-header');
    const sessionHeader = document.getElementById('session-header');

    if (mainHeader) {
      mainHeader.hidden = inSession;
      mainHeader.classList.toggle('hidden', inSession);
    }
    if (sessionHeader) {
      sessionHeader.hidden = !inSession;
      sessionHeader.classList.toggle('hidden', !inSession);
    }
  }

  function updateSessionHeader({ title, stepLabel, progressPct, showTimer }) {
    const sessionHeader = document.getElementById('session-header');
    if (!sessionHeader) return;

    // Eğer HTML içinde standart iç elemanlar yoksa oluştur
    if (!document.getElementById('btn-session-back')) {
      sessionHeader.innerHTML = `
        <div class="session-header-inner">
          <button type="button" id="btn-session-back" class="btn-back" data-action="exit-session">← Konular</button>
          <div class="session-header-center">
            <div id="session-title" class="session-title"></div>
            <div id="session-step-label" class="session-step-label"></div>
            <div class="session-progress-track">
              <div id="session-progress-bar" class="session-progress-fill"></div>
            </div>
          </div>
          <div id="session-timer" class="session-timer" hidden>00:00</div>
        </div>
      `;
    }

    const backBtn = document.getElementById('btn-session-back');
    if (backBtn) {
      backBtn.textContent = currentSession?.returnTab === 'review' ? '← Tekrarlar' : '← Konular';
    }

    const titleEl = document.getElementById('session-title');
    if (titleEl) titleEl.textContent = title || '';

    const stepEl = document.getElementById('session-step-label');
    if (stepEl) stepEl.textContent = stepLabel || '';

    const barEl = document.getElementById('session-progress-bar');
    if (barEl) {
      const pct = Math.max(0, Math.min(100, Number(progressPct) || 0));
      barEl.style.width = `${pct}%`;
    }

    const timerEl = document.getElementById('session-timer');
    if (timerEl) {
      timerEl.hidden = !showTimer;
      if (!showTimer) {
        timerEl.classList.remove('warning');
      }
    }
  }

  /* ==========================================================================
   * Sekme 1: Konular Görünümü
   * ========================================================================== */
  function renderTopicsView(container) {
    const examId = appState.activeExam;
    const examData = getExamData(examId);
    const examState = getActiveExamState(examId);
    const topics = Array.isArray(examData?.topics) ? examData.topics : [];

    if (topics.length === 0) {
      container.innerHTML = `
        <section class="empty-state card">
          <h2>Konu listesi yüklenemedi</h2>
          <p>Matematik soru motoru henüz hazır değil. Sayfayı yenileyip tekrar dene.</p>
        </section>
      `;
      return;
    }

    const activeTopics = topics.filter((t) => !isPreviewTopic(t));
    const completedCount = activeTopics.filter((t) =>
      examState.completedTopics.includes(t.id)
    ).length;
    const activeTotal = activeTopics.length;
    const srsEnrolledCount = activeTopics.filter((t) => Boolean(examState.srs[t.id])).length;
    const now = Date.now();

    const cardsHtml = topics
      .map((topic, index) => {
        const num = index + 1;
        const preview = isPreviewTopic(topic);
        const completed = !preview && examState.completedTopics.includes(topic.id);
        const unlocked = !preview;
        const srsEntry = !preview ? examState.srs[topic.id] || null : null;

        let statusClass = 'topic-active';
        let badgeHtml = `<span class="topic-badge badge-active">${num}</span>`;
        let subtitleText = topic.subtitle || 'Mikro Özet → Antrenman → %80 Baraj Testi';

        if (preview) {
          statusClass = 'topic-preview';
          badgeHtml = `<span class="topic-badge badge-preview">${num}</span>`;
          subtitleText = topic.subtitle || 'İçerik hazırlanıyor';
        } else if (completed) {
          statusClass = 'topic-completed';
          badgeHtml = `<span class="topic-badge badge-completed" aria-label="Tamamlandı">✓</span>`;
          subtitleText = srsEntry
            ? `Tamamlandı · ${formatSrsStageLabel(srsEntry)} · Tekrar: ${formatRelativeDue(srsEntry.nextDue)}`
            : 'Tamamlandı · Baraj geçildi';
        } else if (srsEntry) {
          statusClass = 'topic-active';
          badgeHtml = `<span class="topic-badge badge-active">${num}</span>`;
          subtitleText = `${formatSrsStageLabel(srsEntry)} · Tekrar: ${formatRelativeDue(srsEntry.nextDue)}`;
        }

        const osymBadgeHtml = topic.osymWeight
          ? `<span class="tag-osym" title="ÖSYM Sınav Ağırlığı">${escapeHtml(topic.osymWeight)}</span>`
          : '';

        let srsButtonHtml = '';
        if (!preview) {
          if (srsEntry) {
            const isDue = srsEntry.nextDue <= now;
            const daysLeft = Math.max(1, Math.ceil((srsEntry.nextDue - now) / DAY_MS));
            const srsLabel = isDue ? 'SRS · Bugün!' : `SRS · ${daysLeft}g`;
            const srsCls = isDue ? 'srs-pill srs-pill-due' : 'srs-pill srs-pill-active';
            srsButtonHtml = `
              <button
                type="button"
                class="${srsCls}"
                data-action="toggle-srs-enroll"
                data-topic-id="${escapeHtml(topic.id)}"
                title="SRS tekrar planında (çıkarmak için dokun)"
              >
                ${srsLabel}
              </button>
            `;
          } else {
            srsButtonHtml = `
              <button
                type="button"
                class="srs-pill srs-pill-add"
                data-action="toggle-srs-enroll"
                data-topic-id="${escapeHtml(topic.id)}"
                title="Bu konuyu 3 günlük SRS tekrar planına ekle"
              >
                + Tekrar Planı
              </button>
            `;
          }
        }

        const rightControlHtml = preview
          ? `<span class="pill-tag tag-soon">Yakında</span>`
          : `${srsButtonHtml}<span class="topic-chevron" aria-hidden="true">→</span>`;

        const cardActionAttr = unlocked
          ? `data-action="open-topic" data-topic-id="${escapeHtml(topic.id)}" tabindex="0" role="button"`
          : `data-action="preview-notice"`;

        return `
          <article class="topic-card ${statusClass}" ${cardActionAttr}>
            <div class="topic-card-left">
              ${badgeHtml}
              <div class="topic-info">
                <div class="topic-title-row">
                  <h3 class="topic-title">${escapeHtml(getTopicTitle(topic, topic.id))}</h3>
                  ${osymBadgeHtml}
                </div>
                <p class="topic-subtitle">${escapeHtml(subtitleText)}</p>
              </div>
            </div>
            <div class="topic-card-right">
              ${rightControlHtml}
            </div>
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <section class="view-section topics-view">
        <div class="section-summary-bar">
          <span class="summary-label">${escapeHtml(EXAM_META[examId].title)} · Tüm ${activeTotal} Konu Açık</span>
          <span class="summary-stat">${completedCount} Tamamlandı · ${srsEnrolledCount} SRS Planında</span>
        </div>
        <div class="topics-list">
          ${cardsHtml}
        </div>
      </section>
    `;
  }

  /* ==========================================================================
   * Sekme 2: Tekrarlar Görünümü (SRS + Haftalık Karma Deneme)
   * ========================================================================== */
  function renderReviewView(container) {
    const examId = appState.activeExam;
    const examState = getActiveExamState(examId);
    const activeIds = getAllActiveTopicIds(examId);
    const now = Date.now();

    const enrolledEntries = Object.entries(examState.srs)
      .filter(([id, data]) => {
        const t = getTopicData(examId, id);
        return t && !isPreviewTopic(t) && data && typeof data.nextDue === 'number';
      })
      .sort((a, b) => a[1].nextDue - b[1].nextDue);

    const dueTopicIds = enrolledEntries
      .filter(([_id, data]) => data.nextDue <= now)
      .map(([id]) => id);
    const nextEntry = enrolledEntries.length > 0
      ? { topicId: enrolledEntries[0][0], ...enrolledEntries[0][1] }
      : null;

    const denemeDurationSec = getDenemeDurationSec(examId);
    const denemeDurationLabel = formatDurationMinutes(denemeDurationSec);
    const denemeUnlocked = activeIds.length >= 2;

    // 1. Üst Ana Kart: Bugün Tekrar Zamanı Gelenler
    let dueCardBodyHtml = '';
    if (dueTopicIds.length > 0) {
      const dueChipsHtml = dueTopicIds
        .map((id) => {
          const title = getTopicTitle(getTopicData(examId, id), id);
          return `<span class="srs-due-chip">${escapeHtml(title)}</span>`;
        })
        .join('');
      dueCardBodyHtml = `
        <p class="card-desc">
          Bugün tekrar zamanı gelen <strong>${dueTopicIds.length} konu</strong> var.
          2/3 veya 3/3 doğru yaptığında tekrar aralığı bir üst aşamaya (3 → 7 → 14 → 30 gün) çıkar.
        </p>
        <div class="srs-due-chip-list">${dueChipsHtml}</div>
        <div class="card-actions">
          <button type="button" class="btn-primary" data-action="start-srs-review" data-mode="due">
            Günün Hızlı Tekrarını Başlat (3 Soru) →
          </button>
        </div>
      `;
    } else if (enrolledEntries.length > 0 && nextEntry) {
      const nextTopicTitle = getTopicTitle(getTopicData(examId, nextEntry.topicId), nextEntry.topicId);
      dueCardBodyHtml = `
        <p class="card-desc">
          Bugün için günü gelen SRS tekrarın yok. Bir sonraki planlı tekrarın:
          <strong>${escapeHtml(formatRelativeDue(nextEntry.nextDue))}</strong> (${escapeHtml(nextTopicTitle)}).
        </p>
        <div class="card-actions">
          <button type="button" class="btn-secondary" data-action="start-srs-review" data-mode="early">
            Erken Pratik Yap (3 Soru)
          </button>
        </div>
      `;
    } else {
      dueCardBodyHtml = `
        <p class="card-desc">
          Henüz SRS takviminde konu yok. Herhangi bir konunun antrenmanına başladığında, baraj testine girdiğinde veya konu kartındaki
          <strong>+ Tekrar Planı</strong> butonuna dokunduğunda konu anında aralıklı tekrar (3 → 7 → 14 → 30 gün) takvimine eklenir.
        </p>
        <div class="card-actions">
          <button type="button" class="btn-secondary" data-action="go-topics">Konulara Git</button>
        </div>
      `;
    }

    // 2. Orta Kart: Aktif SRS Takvimim
    let calendarListHtml = '';
    if (enrolledEntries.length > 0) {
      const itemsHtml = enrolledEntries
        .map(([topicId, entry]) => {
          const topic = getTopicData(examId, topicId);
          const title = getTopicTitle(topic, topicId);
          const isDue = entry.nextDue <= now;
          const stageLabel = formatSrsStageLabel(entry);
          const dueLabel = isDue
            ? 'Bugün Tekrar Zamanı Geldi!'
            : `Sonraki tekrar: ${formatRelativeDue(entry.nextDue)}`;
          const osymHtml = topic?.osymWeight
            ? `<span class="tag-osym">${escapeHtml(topic.osymWeight)}</span>`
            : '';

          return `
            <div class="srs-calendar-item ${isDue ? 'is-due' : ''}">
              <div class="srs-calendar-info">
                <div class="srs-calendar-title">
                  <span>${escapeHtml(title)}</span>
                  ${osymHtml}
                </div>
                <div class="srs-calendar-meta">
                  <span class="srs-stage-pill">${escapeHtml(stageLabel)}</span>
                  <span class="srs-due-status">${escapeHtml(dueLabel)}</span>
                </div>
              </div>
              <button
                type="button"
                class="${isDue ? 'btn-primary' : 'btn-secondary'}"
                data-action="review-single-topic"
                data-topic-id="${escapeHtml(topicId)}"
              >
                Şimdi Tekrar Et
              </button>
            </div>
          `;
        })
        .join('');

      calendarListHtml = `<div class="srs-calendar-list">${itemsHtml}</div>`;
    } else {
      calendarListHtml = `
        <p class="card-desc">
          Bugün çalıştığın her konu burada otomatik olarak aşama ve sonraki tekrar tarihiyle listelenir.
        </p>
      `;
    }

    // 3. Alt Kart: Haftalık Karma Deneme (10 Soru)
    const studiedDenemeBtn =
      enrolledEntries.length > 0
        ? `
          <button type="button" class="btn-secondary" data-action="start-deneme" data-scope="studied">
            Çalıştığım Konulardan (${enrolledEntries.length} Konu)
          </button>
        `
        : '';

    const denemeBodyHtml = denemeUnlocked
      ? `
        <p class="card-desc">
          Çalıştığın konulardan veya aktif <strong>${activeIds.length} konunun</strong> tamamından karma 10 soru.
          Gerçek sınav temposunda boş bırakıp geri dönebilirsin.
        </p>
        <div class="card-actions">
          <button type="button" class="btn-primary" data-action="start-deneme" data-scope="all">
            Tüm Konulardan Deneme (10 Soru) →
          </button>
          ${studiedDenemeBtn}
        </div>
      `
      : `
        <p class="card-desc">
          Karma Deneme için motorun en az 2 aktif konu döndürmesi gerekiyor.
        </p>
      `;

    container.innerHTML = `
      <section class="view-section review-view">
        <article class="card review-primary-card">
          <div class="card-header-row">
            <span class="pill-tag tag-srs">${dueTopicIds.length > 0 ? `Bugün · ${dueTopicIds.length} Konu` : 'Aralıklı Tekrar'}</span>
          </div>
          <h2 class="card-title">Bugün Tekrar Zamanı Gelenler</h2>
          ${dueCardBodyHtml}
        </article>

        <article class="card srs-calendar-card">
          <div class="card-header-row">
            <span class="pill-tag tag-topic">${enrolledEntries.length} Konu Takvimde</span>
          </div>
          <h2 class="card-title">Aktif SRS Takvimim</h2>
          ${calendarListHtml}
        </article>

        <article class="card review-secondary-card ${denemeUnlocked ? '' : 'card-locked'}">
          <div class="card-header-row">
            <span class="pill-tag tag-deneme">${denemeUnlocked ? 'Hazır' : 'Bekleniyor'}</span>
          </div>
          <h2 class="card-title">Haftalık Karma Deneme (10 Soru · ${escapeHtml(denemeDurationLabel)})</h2>
          ${denemeBodyHtml}
        </article>

        <article class="srs-sim-card">
          <div class="srs-sim-info">
            <strong>Test / Zaman Simülatörü</strong>
            Bugün çalıştığın konuların takvimde nasıl "Bugün Tekrar Zamanı Geldi" durumuna düştüğünü anında canlı test et.
          </div>
          <div class="srs-sim-actions">
            <button type="button" class="btn-secondary" data-action="shift-srs-days" data-days="1">+1 Gün İlerlet</button>
            <button type="button" class="btn-secondary" data-action="shift-srs-days" data-days="3">+3 Gün İlerlet</button>
          </div>
        </article>
      </section>
    `;
  }

  /* ==========================================================================
   * Sekme 3: Hata Defteri Görünümü (Kart İçi Tekrar Çöz)
   * ========================================================================== */
  function renderMistakesView(container) {
    const examId = appState.activeExam;
    const examState = getActiveExamState(examId);
    const mistakes = examState.mistakes;

    if (mistakes.length === 0) {
      container.innerHTML = `
        <section class="view-section mistakes-view">
          <article class="card empty-state">
            <div class="empty-icon" aria-hidden="true">✓</div>
            <h2>Hata Defterin Tertemiz</h2>
            <p>Antrenman, baraj testi veya denemelerde yanlış ya da boş bıraktığın sorular burada anlık kopya olarak saklanır.</p>
          </article>
        </section>
      `;
      return;
    }

    const cardsHtml = mistakes
      .map((item) => {
        const ui = mistakeCardUI[item.snapshotId] || {
          open: false,
          selectedIndex: null,
          solvedCorrect: false,
          failedOnce: false,
          showSolution: false
        };

        let inlineSolverHtml = '';
        if (ui.open) {
          const optionsHtml = item.question.options
            .map((optTex, idx) => {
              let optClass = 'option-btn';
              if (ui.selectedIndex !== null) {
                if (idx === item.question.correctIndex) {
                  optClass += ' option-correct';
                } else if (idx === ui.selectedIndex) {
                  optClass += ' option-wrong';
                }
              }
              return `
                <button
                  type="button"
                  class="${optClass}"
                  data-action="answer-mistake"
                  data-snapshot-id="${escapeHtml(item.snapshotId)}"
                  data-option-index="${idx}"
                  ${ui.selectedIndex !== null ? 'disabled' : ''}
                >
                  <span class="option-letter">${OPTION_LETTERS[idx] || idx + 1}</span>
                  <span class="option-text">${escapeHtml(optTex)}</span>
                </button>
              `;
            })
            .join('');

          const feedbackHtml = ui.solvedCorrect
            ? `<div class="inline-feedback feedback-success">Harika! Yardımsız doğru çözdün, Hata Defterinden kaldırılıyor…</div>`
            : ui.selectedIndex !== null && ui.selectedIndex !== item.question.correctIndex
              ? `
                <div class="inline-feedback feedback-error">
                  Bu denemede yanlış oldu. Çözümü inceleyip daha sonra tekrar deneyebilirsin.
                </div>
                <div class="solution-accordion open">
                  <div class="solution-accordion-header">Adım Adım Çözüm</div>
                  <div class="solution-accordion-body">${escapeHtml(item.question.solutionTex || 'Çözüm bulunamadı.')}</div>
                </div>
                <div class="mistake-retry-footer">
                  <button type="button" class="btn-text" data-action="close-mistake-solver" data-snapshot-id="${escapeHtml(item.snapshotId)}">
                    Kartı Kapat
                  </button>
                </div>
              `
              : '';

          inlineSolverHtml = `
            <div class="mistake-inline-solver">
              <div class="options-list">${optionsHtml}</div>
              ${feedbackHtml}
            </div>
          `;
        }

        return `
          <article class="card mistake-card ${ui.solvedCorrect ? 'mistake-clearing' : ''}" data-snapshot-card="${escapeHtml(item.snapshotId)}">
            <div class="mistake-card-meta">
              <span class="pill-tag tag-topic">${escapeHtml(item.topicTitle)}</span>
              <span class="mistake-date">${escapeHtml(formatTurkishDate(item.savedAt))}</span>
            </div>
            <div class="question-stem">${escapeHtml(item.question.stemTex)}</div>
            ${
              ui.open
                ? inlineSolverHtml
                : `
                  <div class="mistake-card-actions">
                    <button type="button" class="btn-secondary" data-action="open-mistake-solver" data-snapshot-id="${escapeHtml(item.snapshotId)}">
                      Tekrar Çöz
                    </button>
                  </div>
                `
            }
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <section class="view-section mistakes-view">
        <div class="section-summary-bar">
          <span class="summary-label">Bekleyen Hata Soruları</span>
          <span class="summary-stat">${mistakes.length} Soru</span>
        </div>
        <div class="mistakes-list">
          ${cardsHtml}
        </div>
      </section>
    `;

    renderMath(container);
  }

  /* ==========================================================================
   * Oturum Başlatıcıları (Adım 1, 2, 3, SRS, Karma Deneme)
   * ========================================================================== */
  function generateQuestionsSafe(examId, topicIds, count) {
    const engine = getEngine();
    if (!engine || typeof engine.generateSessionQuestions !== 'function') {
      showToast('Soru motoru bulunamadı.', 'error');
      return [];
    }
    try {
      const qs = engine.generateSessionQuestions(examId, topicIds, count);
      return Array.isArray(qs) ? qs : [];
    } catch (_err) {
      showToast('Sorular üretilirken bir hata oluştu.', 'error');
      return [];
    }
  }

  function startTopicSummary(topicId) {
    stopTimer();
    const examId = appState.activeExam;
    const topic = getTopicData(examId, topicId);
    if (!topic) {
      showToast('Konu bulunamadı.', 'error');
      return;
    }

    currentSession = {
      type: 'topic',
      stage: 'summary', // 'summary' | 'practice' | 'baraj' | 'result'
      examId,
      topicId,
      topicTitle: getTopicTitle(topic, topicId),
      returnTab: 'topics',
      questions: [],
      currentIndex: 0,
      answers: [],
      revealedSolutions: {},
      timer: null,
      timedOut: false,
      resultMeta: null
    };

    renderApp();
  }

  function startGuidedPractice(topicId) {
    stopTimer();
    const examId = appState.activeExam;
    const topic = getTopicData(examId, topicId);
    const questions = generateQuestionsSafe(examId, [topicId], 5);
    if (questions.length === 0) return;

    // Mikro Özetten Rehberli Antrenmana geçildiğinde konu anında SRS'e alınır.
    enrollTopicInSrs(examId, topicId, false);

    currentSession = {
      type: 'topic',
      stage: 'practice',
      examId,
      topicId,
      topicTitle: getTopicTitle(topic, topicId),
      returnTab: 'topics',
      questions,
      currentIndex: 0,
      answers: new Array(questions.length).fill(null),
      revealedSolutions: {},
      timer: null,
      timedOut: false,
      resultMeta: null
    };

    renderApp();
  }

  function startBarajTest(topicId, fromShortcut = false) {
    stopTimer();
    const examId = appState.activeExam;
    const topic = getTopicData(examId, topicId);
    const questions = generateQuestionsSafe(examId, [topicId], 5);
    if (questions.length === 0) return;

    // Baraj Testine girildiğinde konu anında SRS takvimine kaydedilir.
    enrollTopicInSrs(examId, topicId, true);

    const durationSec = getBarajDurationSec(examId);

    currentSession = {
      type: 'baraj',
      stage: 'exam',
      examId,
      topicId,
      topicTitle: getTopicTitle(topic, topicId),
      fromShortcut,
      returnTab: 'topics',
      questions,
      currentIndex: 0,
      answers: new Array(questions.length).fill(null),
      revealedSolutions: {},
      timer: null,
      timedOut: false,
      resultMeta: null
    };

    renderApp();
    startSessionTimer(durationSec);
  }

  function startSrsReview(mode = 'due') {
    stopTimer();
    const examId = appState.activeExam;
    const examState = getActiveExamState(examId);
    const dueIds = getDueSrsTopicIds(examId);
    const enrolledIds = Object.keys(examState.srs).filter((id) => {
      const t = getTopicData(examId, id);
      return t && !isPreviewTopic(t);
    });
    const poolIds =
      mode === 'due' && dueIds.length > 0
        ? dueIds
        : enrolledIds.length > 0
          ? enrolledIds
          : examState.completedTopics;

    if (!poolIds || poolIds.length === 0) {
      showToast('Tekrar edilecek konu bulunamadı. Önce bir konu çalış veya + Tekrar Planı ekle.', 'info');
      return;
    }

    const questions = generateQuestionsSafe(examId, poolIds, 3);
    if (questions.length === 0) return;

    currentSession = {
      type: 'srs',
      srsMode: mode === 'due' && dueIds.length > 0 ? 'due' : 'early',
      dueTopicIds: dueIds,
      stage: 'exam',
      examId,
      topicId: null,
      topicTitle: 'Günün Hızlı Tekrarı',
      returnTab: 'review',
      questions,
      currentIndex: 0,
      answers: new Array(questions.length).fill(null),
      revealedSolutions: {},
      timer: null,
      timedOut: false,
      resultMeta: null
    };

    renderApp();
  }

  function startSingleTopicSrsReview(topicId) {
    stopTimer();
    const examId = appState.activeExam;
    const topic = getTopicData(examId, topicId);
    if (!topic || isPreviewTopic(topic)) {
      showToast('Konu bulunamadı.', 'error');
      return;
    }

    enrollTopicInSrs(examId, topicId, true);
    const questions = generateQuestionsSafe(examId, [topicId], 3);
    if (questions.length === 0) return;

    currentSession = {
      type: 'srs',
      srsMode: 'single',
      dueTopicIds: [topicId],
      stage: 'exam',
      examId,
      topicId,
      topicTitle: `Hızlı Tekrar · ${getTopicTitle(topic, topicId)}`,
      returnTab: 'review',
      questions,
      currentIndex: 0,
      answers: new Array(questions.length).fill(null),
      revealedSolutions: {},
      timer: null,
      timedOut: false,
      resultMeta: null
    };

    renderApp();
  }

  function startKarmaDeneme(scope = 'all') {
    stopTimer();
    const examId = appState.activeExam;
    const examState = getActiveExamState(examId);
    const activeIds = getAllActiveTopicIds(examId);
    const studiedIds = Object.keys(examState.srs).filter((id) => activeIds.includes(id));
    const poolIds =
      scope === 'studied' && studiedIds.length > 0 ? studiedIds : activeIds;

    if (poolIds.length === 0) {
      showToast('Karma Deneme için aktif konu bulunamadı.', 'info');
      return;
    }

    const questions = generateQuestionsSafe(examId, poolIds, 10);
    if (questions.length === 0) return;

    const durationSec = getDenemeDurationSec(examId);

    currentSession = {
      type: 'deneme',
      stage: 'exam',
      examId,
      topicId: null,
      topicTitle:
        scope === 'studied' && studiedIds.length > 0
          ? 'Karma Deneme (Çalıştığım Konular)'
          : 'Haftalık Karma Deneme',
      returnTab: 'review',
      questions,
      currentIndex: 0,
      answers: new Array(questions.length).fill(null),
      revealedSolutions: {},
      timer: null,
      timedOut: false,
      resultMeta: null
    };

    renderApp();
    startSessionTimer(durationSec);
  }

  function exitSession() {
    stopTimer();
    const returnTab = currentSession?.returnTab || appState.activeTab || 'topics';
    currentSession = null;
    appState.activeTab = returnTab;
    saveState();
    renderApp();
  }

  /* ==========================================================================
   * Oturum Ekranları: Adım 1 (Mikro Özet), Adım 2 (Antrenman), Adım 3 (Test/Deneme)
   * ========================================================================== */
  function renderSummaryStage(container) {
    const topic = getTopicData(currentSession.examId, currentSession.topicId);
    const { rules, workedExample } = extractTopicSummary(topic);

    updateSessionHeader({
      title: currentSession.topicTitle,
      stepLabel: 'Adım 1 / 3 · Mikro Özet',
      progressPct: 33,
      showTimer: false
    });

    const rulesHtml =
      rules.length > 0
        ? rules
            .map(
              (rule, idx) => `
              <article class="card rule-card">
                <div class="rule-card-num">Kural ${idx + 1}</div>
                <h3 class="rule-card-title">${escapeHtml(rule.title)}</h3>
                ${rule.bodyTex ? `<p class="rule-card-body">${escapeHtml(rule.bodyTex)}</p>` : ''}
                ${rule.formulaTex ? `<div class="rule-card-formula">${escapeHtml(rule.formulaTex)}</div>` : ''}
              </article>
            `
            )
            .join('')
        : `
          <article class="card rule-card">
            <h3 class="rule-card-title">${escapeHtml(currentSession.topicTitle)}</h3>
            <p class="rule-card-body">Temel kuralları gözden geçirdikten sonra rehberli antrenmana geçebilirsin.</p>
          </article>
        `;

    let exampleHtml = '';
    if (workedExample) {
      const stepsHtml =
        workedExample.steps.length > 0
          ? `<ol class="example-steps">${workedExample.steps
              .map((s) => `<li>${escapeHtml(s)}</li>`)
              .join('')}</ol>`
          : '';
      const solHtml = workedExample.solutionTex
        ? `<div class="example-solution">${escapeHtml(workedExample.solutionTex)}</div>`
        : '';

      exampleHtml = `
        <article class="card worked-example-box">
          <div class="example-badge">Adım Adım Çözümlü Örnek</div>
          <div class="example-problem">${escapeHtml(workedExample.problemTex)}</div>
          ${stepsHtml}
          ${solHtml}
        </article>
      `;
    }

    container.innerHTML = `
      <section class="session-view summary-stage">
        <div class="rules-grid">
          ${rulesHtml}
        </div>
        ${exampleHtml}
        <div class="stage-footer-actions">
          <button type="button" class="btn-primary btn-lg" data-action="go-practice">
            Rehberli Antrenmana Geç →
          </button>
          <button type="button" class="btn-ghost" data-action="go-baraj-direct">
            Doğrudan Baraj Testine Geç
          </button>
        </div>
      </section>
    `;

    renderMath(container);
  }

  function renderPracticeStage(container) {
    const qIndex = currentSession.currentIndex;
    const total = currentSession.questions.length;
    const q = currentSession.questions[qIndex];
    const selectedIdx = currentSession.answers[qIndex];
    const isAnswered = selectedIdx !== null;
    const isCorrect = isAnswered && selectedIdx === q.correctIndex;
    const solutionOpen = Boolean(currentSession.revealedSolutions[qIndex]);

    updateSessionHeader({
      title: currentSession.topicTitle,
      stepLabel: `Adım 2 / 3 · Rehberli Antrenman (${qIndex + 1} / ${total})`,
      progressPct: Math.round(((qIndex + (isAnswered ? 1 : 0)) / total) * 100),
      showTimer: false
    });

    const optionsHtml = q.options
      .map((optTex, idx) => {
        let cls = 'option-btn';
        if (isAnswered) {
          if (idx === q.correctIndex) cls += ' option-correct';
          else if (idx === selectedIdx) cls += ' option-wrong';
        }
        return `
          <button
            type="button"
            class="${cls}"
            data-action="select-practice-option"
            data-option-index="${idx}"
            ${isAnswered ? 'disabled' : ''}
          >
            <span class="option-letter">${OPTION_LETTERS[idx] || idx + 1}</span>
            <span class="option-text">${escapeHtml(optTex)}</span>
          </button>
        `;
      })
      .join('');

    let postAnswerHtml = '';
    if (isAnswered) {
      const feedbackBanner = isCorrect
        ? `<div class="inline-feedback feedback-success">Doğru cevap!</div>`
        : `<div class="inline-feedback feedback-error">Yanlış cevap. Bu soru Hata Defterine eklendi.</div>`;

      const isLast = qIndex === total - 1;
      const nextBtnHtml = isLast
        ? `<button type="button" class="btn-primary" data-action="go-baraj-from-practice">%80 Baraj Testine Geç →</button>`
        : `<button type="button" class="btn-primary" data-action="next-practice-question">Sonraki Soru →</button>`;

      postAnswerHtml = `
        ${feedbackBanner}
        <div class="solution-accordion ${solutionOpen ? 'open' : ''}">
          <button type="button" class="solution-accordion-toggle" data-action="toggle-practice-solution">
            ${solutionOpen ? 'Çözümü Gizle ▲' : 'Adım Adım Çözümü Gör ▼'}
          </button>
          ${
            solutionOpen
              ? `<div class="solution-accordion-body">${escapeHtml(q.solutionTex || 'Çözüm bilgisi yok.')}</div>`
              : ''
          }
        </div>
        <div class="card-footer-actions">
          ${nextBtnHtml}
        </div>
      `;
    }

    container.innerHTML = `
      <section class="session-view practice-stage">
        <div class="question-counter-row">
          <span class="question-counter-pill">${qIndex + 1} / ${total}</span>
        </div>
        <article class="card question-card">
          <div class="question-stem">${escapeHtml(q.stemTex)}</div>
          <div class="options-list">
            ${optionsHtml}
          </div>
          ${postAnswerHtml}
        </article>
      </section>
    `;

    renderMath(container);
  }

  function renderExamStage(container) {
    const qIndex = currentSession.currentIndex;
    const total = currentSession.questions.length;
    const q = currentSession.questions[qIndex];
    const selectedIdx = currentSession.answers[qIndex];
    const answeredCount = currentSession.answers.filter((a) => a !== null).length;

    let stepLabel = '';
    let showTimer = false;
    if (currentSession.type === 'baraj') {
      stepLabel = `Adım 3 / 3 · %80 Baraj Testi (${answeredCount}/${total} işaretli)`;
      showTimer = true;
    } else if (currentSession.type === 'deneme') {
      stepLabel = `Karma Deneme (${answeredCount}/${total} işaretli)`;
      showTimer = true;
    } else if (currentSession.type === 'srs') {
      stepLabel = `Hızlı Tekrar (${answeredCount}/${total} işaretli)`;
      showTimer = false;
    }

    updateSessionHeader({
      title: currentSession.topicTitle,
      stepLabel,
      progressPct: Math.round((answeredCount / total) * 100),
      showTimer
    });

    if (showTimer && currentSession.timer && !currentSession.timer.expired) {
      syncTimerDisplay();
    }

    const pillsHtml = currentSession.questions
      .map((_item, idx) => {
        const isCurrent = idx === qIndex;
        const isAnswered = currentSession.answers[idx] !== null;
        let cls = 'q-pill';
        if (isCurrent) cls += ' current';
        if (isAnswered) cls += ' answered';
        return `
          <button
            type="button"
            class="${cls}"
            data-action="jump-exam-question"
            data-question-index="${idx}"
            aria-label="Soru ${idx + 1}"
          >
            ${idx + 1}
          </button>
        `;
      })
      .join('');

    const optionsHtml = q.options
      .map((optTex, idx) => {
        const cls = idx === selectedIdx ? 'option-btn option-selected' : 'option-btn';
        return `
          <button
            type="button"
            class="${cls}"
            data-action="select-exam-option"
            data-option-index="${idx}"
          >
            <span class="option-letter">${OPTION_LETTERS[idx] || idx + 1}</span>
            <span class="option-text">${escapeHtml(optTex)}</span>
          </button>
        `;
      })
      .join('');

    const isFirst = qIndex === 0;
    const isLast = qIndex === total - 1;
    const submitLabel =
      currentSession.type === 'baraj'
        ? 'Baraj Testini Bitir'
        : currentSession.type === 'deneme'
          ? 'Denemeyi Bitir'
          : 'Tekrarı Bitir';

    container.innerHTML = `
      <section class="session-view exam-stage">
        <div class="question-pills-bar" role="navigation" aria-label="Sorular">
          ${pillsHtml}
        </div>
        <article class="card question-card">
          <div class="question-card-top">
            <span class="question-num-label">Soru ${qIndex + 1} / ${total}</span>
            ${
              selectedIdx !== null
                ? `<button type="button" class="btn-text btn-clear-choice" data-action="clear-exam-option">Boş Bırak</button>`
                : ''
            }
          </div>
          <div class="question-stem">${escapeHtml(q.stemTex)}</div>
          <div class="options-list">
            ${optionsHtml}
          </div>
          <div class="exam-nav-footer">
            <button type="button" class="btn-secondary" data-action="prev-exam-question" ${isFirst ? 'disabled' : ''}>
              ← Önceki
            </button>
            ${
              isLast
                ? `<button type="button" class="btn-primary" data-action="finish-exam">${submitLabel}</button>`
                : `<button type="button" class="btn-primary" data-action="next-exam-question">Sonraki →</button>`
            }
          </div>
        </article>
        ${
          !isLast
            ? `
              <div class="exam-early-submit">
                <button type="button" class="btn-ghost" data-action="finish-exam">${submitLabel}</button>
              </div>
            `
            : ''
        }
      </section>
    `;

    renderMath(container);
  }

  /* ==========================================================================
   * Değerlendirme & Sonuç Ekranı
   * ========================================================================== */
  function finalizeTimedAssessment(timedOut = false) {
    stopTimer();
    if (!currentSession || currentSession.stage === 'result') return;

    const { examId, type, questions, answers } = currentSession;
    let correctCount = 0;
    let wrongCount = 0;
    let blankCount = 0;
    let newlySavedMistakes = 0;

    questions.forEach((q, idx) => {
      const userAns = answers[idx];
      if (userAns === null) {
        blankCount += 1;
        if (addMistakeSnapshot(examId, q)) newlySavedMistakes += 1;
      } else if (userAns === q.correctIndex) {
        correctCount += 1;
      } else {
        wrongCount += 1;
        if (addMistakeSnapshot(examId, q)) newlySavedMistakes += 1;
      }
    });

    const total = questions.length;
    const percent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    let passed = false;
    let newlyUnlockedTitle = null;
    let statusMessage = '';

    if (type === 'baraj') {
      passed = total > 0 && correctCount / total >= 0.8;
      if (passed) {
        newlyUnlockedTitle = completeTopicAndUnlockNext(examId, currentSession.topicId);
        statusMessage = newlyUnlockedTitle
          ? `Tebrikler! %80 barajını geçtin. "${newlyUnlockedTitle}" konusu açıldı ve bu konu 3 günlük tekrar planına eklendi.`
          : 'Tebrikler! %80 barajını geçtin ve konu 3 günlük tekrar planına eklendi.';
      } else {
        statusMessage =
          'Baraj için en az %80 (4/5) gerekiyor. Yanlış ve boş sorular Hata Defterine eklendi; çözümleri aşağıdan inceleyebilirsin.';
      }
    } else if (type === 'srs') {
      passed = correctCount >= 2;
      const shouldAdvance =
        currentSession.srsMode === 'due' || currentSession.srsMode === 'single';
      const involvedTopicIds = shouldAdvance
        ? Array.from(
            new Set([
              ...(currentSession.dueTopicIds || []),
              ...(currentSession.topicId ? [currentSession.topicId] : []),
              ...questions.map((q) => q.topicId).filter(Boolean)
            ])
          )
        : [];

      if (shouldAdvance && involvedTopicIds.length > 0) {
        advanceSrsTopics(examId, involvedTopicIds, passed);
        statusMessage = passed
          ? 'Harika! Tekrar aralığın bir üst kademeye (3 → 7 → 14 → 30 gün) yükseltildi.'
          : 'Tekrar aralığın aynı seviyede kaldı; yanlışların Hata Defterine kaydedildi.';
      } else {
        statusMessage = passed
          ? 'Erken pratik tamamlandı! Formun gayet iyi.'
          : 'Erken pratik tamamlandı. Yanlışların Hata Defterine kaydedildi.';
      }
    } else if (type === 'deneme') {
      passed = percent >= 70;
      const net = Math.max(0, correctCount - wrongCount * 0.25);
      statusMessage = `Deneme tamamlandı. Tahmini netin: ${net.toFixed(2).replace('.', ',')}. Yanlış ve boş sorular Hata Defterine kaydedildi.`;
    }

    currentSession.stage = 'result';
    currentSession.timedOut = timedOut;
    currentSession.revealedSolutions = {};
    currentSession.resultMeta = {
      correctCount,
      wrongCount,
      blankCount,
      total,
      percent,
      passed,
      newlyUnlockedTitle,
      newlySavedMistakes,
      statusMessage
    };

    renderApp();
  }

  function renderResultStage(container) {
    const meta = currentSession.resultMeta;
    if (!meta) return;

    updateSessionHeader({
      title: currentSession.topicTitle,
      stepLabel: 'Sonuç & Çözümler',
      progressPct: 100,
      showTimer: false
    });

    const timeoutNoticeHtml = currentSession.timedOut
      ? `<div class="inline-feedback feedback-warning">Süre doldu, işaretlediklerin değerlendirildi.</div>`
      : '';

    const reviewItemsHtml = currentSession.questions
      .map((q, idx) => {
        const userAns = currentSession.answers[idx];
        const isCorrect = userAns === q.correctIndex;
        const isBlank = userAns === null;
        const badgeCls = isCorrect ? 'res-badge-correct' : isBlank ? 'res-badge-blank' : 'res-badge-wrong';
        const badgeText = isCorrect
          ? 'Doğru'
          : isBlank
            ? 'Boş'
            : `Yanlış (${OPTION_LETTERS[userAns] || ''})`;
        const correctLetter = OPTION_LETTERS[q.correctIndex] || '';
        const isOpen = Boolean(currentSession.revealedSolutions[idx]);

        return `
          <article class="card result-question-card">
            <div class="result-q-header">
              <span class="result-q-num">Soru ${idx + 1}</span>
              <span class="result-status-badge ${badgeCls}">${badgeText} · Doğru: ${correctLetter}</span>
            </div>
            <div class="question-stem">${escapeHtml(q.stemTex)}</div>
            <div class="solution-accordion ${isOpen ? 'open' : ''}">
              <button
                type="button"
                class="solution-accordion-toggle"
                data-action="toggle-result-solution"
                data-question-index="${idx}"
              >
                ${isOpen ? 'Çözümü Gizle ▲' : 'Adım Adım Çözümü Gör ▼'}
              </button>
              ${
                isOpen
                  ? `<div class="solution-accordion-body">${escapeHtml(q.solutionTex || 'Çözüm bulunamadı.')}</div>`
                  : ''
              }
            </div>
          </article>
        `;
      })
      .join('');

    let actionButtonsHtml = '';
    if (currentSession.type === 'baraj') {
      actionButtonsHtml = meta.passed
        ? `
          <button type="button" class="btn-primary" data-action="exit-session">Konulara Dön</button>
        `
        : `
          <button type="button" class="btn-primary" data-action="retry-baraj">Baraj Testini Tekrarla</button>
          <button type="button" class="btn-secondary" data-action="open-topic-from-result">Mikro Özete Dön</button>
          <button type="button" class="btn-ghost" data-action="exit-session">Konulara Dön</button>
        `;
    } else {
      actionButtonsHtml = `
        <button type="button" class="btn-primary" data-action="exit-session">Tekrarlara Dön</button>
        <button type="button" class="btn-secondary" data-action="go-mistakes-from-result">Hata Defterini Aç</button>
      `;
    }

    container.innerHTML = `
      <section class="session-view result-stage">
        ${timeoutNoticeHtml}
        <article class="card result-summary-card ${meta.passed ? 'result-passed' : 'result-failed'}">
          <div class="result-score-ring">
            <span class="result-percent">%${meta.percent}</span>
            <span class="result-fraction">${meta.correctCount} / ${meta.total}</span>
          </div>
          <h2 class="result-heading">
            ${
              currentSession.type === 'baraj'
                ? meta.passed
                  ? 'Baraj Testi Geçildi!'
                  : 'Baraj Henüz Geçilmedi'
                : currentSession.type === 'srs'
                  ? meta.passed
                    ? 'Hızlı Tekrar Başarılı!'
                    : 'Tekrar Tamamlandı'
                  : 'Karma Deneme Sonucu'
            }
          </h2>
          <p class="result-message">${escapeHtml(meta.statusMessage)}</p>
          <div class="result-stats-row">
            <div class="stat-chip stat-correct"><strong>${meta.correctCount}</strong> Doğru</div>
            <div class="stat-chip stat-wrong"><strong>${meta.wrongCount}</strong> Yanlış</div>
            <div class="stat-chip stat-blank"><strong>${meta.blankCount}</strong> Boş</div>
          </div>
          <div class="result-actions">
            ${actionButtonsHtml}
          </div>
        </article>

        <div class="result-solutions-section">
          <h3 class="subsection-title">Soru Çözümleri</h3>
          ${reviewItemsHtml}
        </div>
      </section>
    `;

    renderMath(container);
  }

  /* ==========================================================================
   * Ana Render Döngüsü
   * ========================================================================== */
  function renderApp() {
    applyExamTheme(appState.activeExam);
    syncNavTabs();
    updateMistakesBadge();

    const container = getMainContainer();
    if (!container) return;

    if (currentSession) {
      toggleHeaders(true);
      if (currentSession.stage === 'summary') {
        renderSummaryStage(container);
      } else if (currentSession.stage === 'practice') {
        renderPracticeStage(container);
      } else if (currentSession.stage === 'exam') {
        renderExamStage(container);
      } else if (currentSession.stage === 'result') {
        renderResultStage(container);
      }
      return;
    }

    toggleHeaders(false);
    if (appState.activeTab === 'review') {
      renderReviewView(container);
    } else if (appState.activeTab === 'mistakes') {
      renderMistakesView(container);
    } else {
      renderTopicsView(container);
    }
  }

  /* ==========================================================================
   * Olay Delegasyonu (Tıklama & Klavye Erişilebilirliği)
   * ========================================================================== */
  function handleActionClick(target) {
    // 1. Sınav Değiştirici (TYT / AYT)
    const examSwitchBtn = target.closest('[data-exam-switch], [data-exam-btn]');
    if (examSwitchBtn) {
      const nextExam = examSwitchBtn.dataset.examSwitch || examSwitchBtn.dataset.examBtn;
      if ((nextExam === 'tyt' || nextExam === 'ayt') && nextExam !== appState.activeExam) {
        stopTimer();
        currentSession = null;
        appState.activeExam = nextExam;
        saveState();
        renderApp();
      }
      return;
    }

    // 2. Üst Navigasyon Sekmeleri
    const tabBtn = target.closest('[data-tab]');
    if (tabBtn) {
      const nextTab = tabBtn.dataset.tab;
      if (['topics', 'review', 'mistakes'].includes(nextTab)) {
        stopTimer();
        currentSession = null;
        appState.activeTab = nextTab;
        saveState();
        renderApp();
      }
      return;
    }

    // 3. Kısayol butonları önce kontrol edilir (topic-card içinde nested olduğu için)
    const actionEl = target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;

    switch (action) {
      case 'skip-to-baraj': {
        const topicId = actionEl.dataset.topicId;
        if (topicId) startBarajTest(topicId, true);
        break;
      }
      case 'open-topic': {
        const topicId = actionEl.dataset.topicId;
        if (topicId) startTopicSummary(topicId);
        break;
      }
      case 'preview-notice': {
        showToast('Bu konu yakında eklenecek.', 'info');
        break;
      }
      case 'exit-session': {
        exitSession();
        break;
      }
      case 'go-topics': {
        appState.activeTab = 'topics';
        saveState();
        renderApp();
        break;
      }
      case 'go-practice': {
        if (currentSession?.topicId) {
          startGuidedPractice(currentSession.topicId);
        }
        break;
      }
      case 'go-baraj-direct':
      case 'go-baraj-from-practice':
      case 'retry-baraj': {
        if (currentSession?.topicId) {
          startBarajTest(currentSession.topicId, Boolean(currentSession.fromShortcut));
        }
        break;
      }
      case 'open-topic-from-result': {
        if (currentSession?.topicId) {
          startTopicSummary(currentSession.topicId);
        }
        break;
      }
      case 'go-mistakes-from-result': {
        stopTimer();
        currentSession = null;
        appState.activeTab = 'mistakes';
        saveState();
        renderApp();
        break;
      }
      case 'select-practice-option': {
        if (!currentSession || currentSession.stage !== 'practice') return;
        const qIndex = currentSession.currentIndex;
        if (currentSession.answers[qIndex] !== null) return;
        const optIdx = Number(actionEl.dataset.optionIndex);
        currentSession.answers[qIndex] = optIdx;

        const q = currentSession.questions[qIndex];
        if (optIdx !== q.correctIndex) {
          addMistakeSnapshot(currentSession.examId, q);
        }
        if (qIndex === currentSession.questions.length - 1 && currentSession.topicId) {
          enrollTopicInSrs(currentSession.examId, currentSession.topicId, true);
        }
        renderApp();
        break;
      }
      case 'toggle-practice-solution': {
        if (!currentSession || currentSession.stage !== 'practice') return;
        const qIndex = currentSession.currentIndex;
        currentSession.revealedSolutions[qIndex] = !currentSession.revealedSolutions[qIndex];
        renderApp();
        break;
      }
      case 'next-practice-question': {
        if (!currentSession || currentSession.stage !== 'practice') return;
        if (currentSession.currentIndex < currentSession.questions.length - 1) {
          currentSession.currentIndex += 1;
          renderApp();
        }
        break;
      }
      case 'select-exam-option': {
        if (!currentSession || currentSession.stage !== 'exam') return;
        const optIdx = Number(actionEl.dataset.optionIndex);
        currentSession.answers[currentSession.currentIndex] = optIdx;
        renderApp();
        break;
      }
      case 'clear-exam-option': {
        if (!currentSession || currentSession.stage !== 'exam') return;
        currentSession.answers[currentSession.currentIndex] = null;
        renderApp();
        break;
      }
      case 'jump-exam-question': {
        if (!currentSession || currentSession.stage !== 'exam') return;
        const targetIdx = Number(actionEl.dataset.questionIndex);
        if (targetIdx >= 0 && targetIdx < currentSession.questions.length) {
          currentSession.currentIndex = targetIdx;
          renderApp();
        }
        break;
      }
      case 'prev-exam-question': {
        if (!currentSession || currentSession.stage !== 'exam') return;
        if (currentSession.currentIndex > 0) {
          currentSession.currentIndex -= 1;
          renderApp();
        }
        break;
      }
      case 'next-exam-question': {
        if (!currentSession || currentSession.stage !== 'exam') return;
        if (currentSession.currentIndex < currentSession.questions.length - 1) {
          currentSession.currentIndex += 1;
          renderApp();
        }
        break;
      }
      case 'finish-exam': {
        finalizeTimedAssessment(false);
        break;
      }
      case 'toggle-result-solution': {
        if (!currentSession || currentSession.stage !== 'result') return;
        const idx = Number(actionEl.dataset.questionIndex);
        currentSession.revealedSolutions[idx] = !currentSession.revealedSolutions[idx];
        renderApp();
        break;
      }
      case 'toggle-srs-enroll': {
        const topicId = actionEl.dataset.topicId;
        if (topicId) {
          toggleTopicSrsEnrollment(appState.activeExam, topicId);
        }
        break;
      }
      case 'review-single-topic': {
        const topicId = actionEl.dataset.topicId;
        if (topicId) {
          startSingleTopicSrsReview(topicId);
        }
        break;
      }
      case 'shift-srs-days': {
        const days = Number(actionEl.dataset.days) || 1;
        shiftSrsDays(appState.activeExam, days);
        break;
      }
      case 'simulate-srs-due': {
        shiftSrsDays(appState.activeExam, 3);
        break;
      }
      case 'start-srs-review': {
        const mode = actionEl.dataset.mode || 'due';
        startSrsReview(mode);
        break;
      }
      case 'start-deneme': {
        const scope = actionEl.dataset.scope || 'all';
        startKarmaDeneme(scope);
        break;
      }
      case 'open-mistake-solver': {
        const snapshotId = actionEl.dataset.snapshotId;
        if (!snapshotId) return;
        mistakeCardUI[snapshotId] = {
          open: true,
          selectedIndex: null,
          solvedCorrect: false,
          failedOnce: false,
          showSolution: false
        };
        renderApp();
        break;
      }
      case 'close-mistake-solver': {
        const snapshotId = actionEl.dataset.snapshotId;
        if (snapshotId && mistakeCardUI[snapshotId]) {
          delete mistakeCardUI[snapshotId];
          renderApp();
        }
        break;
      }
      case 'answer-mistake': {
        const snapshotId = actionEl.dataset.snapshotId;
        const optIdx = Number(actionEl.dataset.optionIndex);
        const examId = appState.activeExam;
        const examState = getActiveExamState(examId);
        const item = examState.mistakes.find((m) => m.snapshotId === snapshotId);
        if (!item) return;

        const ui = mistakeCardUI[snapshotId] || { open: true, selectedIndex: null };
        if (ui.selectedIndex !== null) return;

        ui.selectedIndex = optIdx;
        if (optIdx === item.question.correctIndex) {
          ui.solvedCorrect = true;
          mistakeCardUI[snapshotId] = ui;
          renderApp();
          showToast('Doğru çözdün! Soru Hata Defterinden kaldırıldı.', 'success');
          setTimeout(() => {
            removeMistakeSnapshot(examId, snapshotId);
            if (!currentSession && appState.activeTab === 'mistakes') {
              renderApp();
            }
          }, 950);
        } else {
          ui.failedOnce = true;
          ui.showSolution = true;
          mistakeCardUI[snapshotId] = ui;
          renderApp();
        }
        break;
      }
      default:
        break;
    }
  }

  /* ==========================================================================
   * Başlatma & Service Worker Kaydı
   * ========================================================================== */
  function init() {
    ensureSrsStyles();
    document.addEventListener('click', (event) => {
      handleActionClick(event.target);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        const interactiveCard = event.target.closest('.topic-card[role="button"]');
        if (interactiveCard) {
          event.preventDefault();
          handleActionClick(interactiveCard);
        }
      }
    });

    renderApp();

    // KaTeX defer ile sonradan yüklenirse aktif görünümü tekrar render et
    window.addEventListener('load', () => {
      const container = getMainContainer();
      if (container) renderMath(container);
    });

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
