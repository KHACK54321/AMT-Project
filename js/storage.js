window.OnTin = window.OnTin || {};

(function () {
  var STORAGE_KEY = 'ontin12_state_v1';
  var PREFS_KEY = 'ontin12_prefs_v1';

  function defaultPrefs() {
    return {
      theme: 'system',
      fontSize: 'md',
      sidebarCollapsed: false
    };
  }

  function sanitizePrefs(raw) {
    var base = defaultPrefs();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    if (raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'sepia' || raw.theme === 'system') {
      base.theme = raw.theme;
    }
    if (raw.fontSize === 'sm' || raw.fontSize === 'md' || raw.fontSize === 'lg') {
      base.fontSize = raw.fontSize;
    }
    if (typeof raw.sidebarCollapsed === 'boolean') {
      base.sidebarCollapsed = raw.sidebarCollapsed;
    }
    return base;
  }

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return defaultPrefs();
      return sanitizePrefs(JSON.parse(raw));
    } catch (_err) {
      return defaultPrefs();
    }
  }

  function savePrefs(patch) {
    var cur = loadPrefs();
    var merged = {
      theme: patch && patch.theme !== undefined ? patch.theme : cur.theme,
      fontSize: patch && patch.fontSize !== undefined ? patch.fontSize : cur.fontSize,
      sidebarCollapsed: patch && patch.sidebarCollapsed !== undefined ? patch.sidebarCollapsed : cur.sidebarCollapsed
    };
    var clean = sanitizePrefs(merged);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(clean));
    } catch (_err) {
    }
    return clean;
  }

  function defaultState() {
    return {
      readLessons: [],
      mcqCorrect: [],
      mcqWrong: [],
      tfCorrect: [],
      tfWrong: [],
      labsPassed: [],
      labDrafts: {},
      examHistory: []
    };
  }

  function uniqueStrings(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = Object.create(null);
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var item = arr[i];
      if (typeof item === 'string' && !seen[item]) {
        seen[item] = true;
        out.push(item);
      }
    }
    return out;
  }

  function isFiniteInRange(val, min, max) {
    return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
  }

  function sanitizeState(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    base.readLessons = uniqueStrings(raw.readLessons);
    base.mcqCorrect = uniqueStrings(raw.mcqCorrect);
    base.mcqWrong = uniqueStrings(raw.mcqWrong).filter(function (id) {
      return base.mcqCorrect.indexOf(id) === -1;
    });
    base.tfCorrect = uniqueStrings(raw.tfCorrect);
    base.tfWrong = uniqueStrings(raw.tfWrong).filter(function (id) {
      return base.tfCorrect.indexOf(id) === -1;
    });
    base.labsPassed = uniqueStrings(raw.labsPassed);
    if (raw.labDrafts && typeof raw.labDrafts === 'object' && !Array.isArray(raw.labDrafts)) {
      var drafts = Object.create(null);
      Object.keys(raw.labDrafts).forEach(function (k) {
        if (typeof raw.labDrafts[k] === 'string') drafts[k] = raw.labDrafts[k];
      });
      base.labDrafts = drafts;
    }
    if (Array.isArray(raw.examHistory)) {
      base.examHistory = raw.examHistory.filter(function (entry) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
        if (!isFiniteInRange(entry.score, 0, 10)) return false;
        if (entry.mcqScore !== undefined && entry.mcqScore !== null && !isFiniteInRange(entry.mcqScore, 0, 10)) return false;
        if (entry.tfScore !== undefined && entry.tfScore !== null && !isFiniteInRange(entry.tfScore, 0, 10)) return false;
        if (entry.durationSec !== undefined && entry.durationSec !== null && !isFiniteInRange(entry.durationSec, 0, 86400)) return false;
        return true;
      }).map(function (entry) {
        return {
          date: typeof entry.date === 'string' ? entry.date : '',
          score: entry.score,
          mcqScore: typeof entry.mcqScore === 'number' ? entry.mcqScore : null,
          tfScore: typeof entry.tfScore === 'number' ? entry.tfScore : null,
          mcqMax: isFiniteInRange(entry.mcqMax, 1, 10) ? entry.mcqMax : null,
          tfMax: isFiniteInRange(entry.tfMax, 1, 10) ? entry.tfMax : null,
          mcqTotal: isFiniteInRange(entry.mcqTotal, 1, 100) ? entry.mcqTotal : null,
          tfTotal: isFiniteInRange(entry.tfTotal, 1, 20) ? entry.tfTotal : null,
          durationSec: typeof entry.durationSec === 'number' ? entry.durationSec : 0
        };
      }).slice(0, 30);
    }
    return base;
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return sanitizeState(JSON.parse(raw));
    } catch (_err) {
      return defaultState();
    }
  }

  function save(state) {
    var clean = sanitizeState(state);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_err) {
    }
    return clean;
  }

  function addUnique(list, value) {
    if (list.indexOf(value) === -1) list.push(value);
  }

  function removeItem(list, value) {
    var idx = list.indexOf(value);
    if (idx !== -1) list.splice(idx, 1);
  }

  function markLessonRead(lessonId, isRead) {
    var s = load();
    if (isRead) addUnique(s.readLessons, lessonId);
    else removeItem(s.readLessons, lessonId);
    return save(s);
  }

  function recordMcq(id, isCorrect) {
    var s = load();
    if (isCorrect) {
      addUnique(s.mcqCorrect, id);
      removeItem(s.mcqWrong, id);
    } else {
      addUnique(s.mcqWrong, id);
      removeItem(s.mcqCorrect, id);
    }
    return save(s);
  }

  function recordTf(id, isFullCorrect) {
    var s = load();
    if (isFullCorrect) {
      addUnique(s.tfCorrect, id);
      removeItem(s.tfWrong, id);
    } else {
      addUnique(s.tfWrong, id);
      removeItem(s.tfCorrect, id);
    }
    return save(s);
  }

  function markLabPassed(labId) {
    var s = load();
    addUnique(s.labsPassed, labId);
    return save(s);
  }

  function saveLabDraft(labId, code) {
    var s = load();
    s.labDrafts[labId] = String(code || '');
    return save(s);
  }

  function addExamResult(entry) {
    var s = load();
    s.examHistory.unshift(entry);
    s.examHistory = s.examHistory.slice(0, 30);
    return save(s);
  }

  function exportJson() {
    var payload = {
      app: 'ontin12',
      version: 1,
      exportedAt: new Date().toISOString(),
      state: load()
    };
    return JSON.stringify(payload, null, 2);
  }

  function importJson(rawText) {
    var parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (_err) {
      throw new Error('Tệp sao lưu JSON không hợp lệ.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.app !== 'ontin12' || !parsed.state || typeof parsed.state !== 'object' || Array.isArray(parsed.state)) {
      throw new Error('Tệp sao lưu không đúng định dạng của phần mềm Ôn Tin 12.');
    }
    return save(parsed.state);
  }

  function reset() {
    var fresh = defaultState();
    save(fresh);
    return fresh;
  }

  function getMetrics(lessons, mcqs, tfs, labs) {
    var s = load();
    var validLessons = Object.create(null);
    var validMcqs = Object.create(null);
    var validTfs = Object.create(null);
    var validLabs = Object.create(null);
    lessons.forEach(function (l) { validLessons[l.id] = true; });
    mcqs.forEach(function (q) { validMcqs[q.id] = true; });
    tfs.forEach(function (t) { validTfs[t.id] = true; });
    labs.forEach(function (lb) { validLabs[lb.id] = true; });

    var readCount = s.readLessons.filter(function (id) { return validLessons[id]; }).length;
    var mcqCorrectCount = s.mcqCorrect.filter(function (id) { return validMcqs[id]; }).length;
    var mcqWrongCount = s.mcqWrong.filter(function (id) { return validMcqs[id]; }).length;
    var tfCorrectCount = s.tfCorrect.filter(function (id) { return validTfs[id]; }).length;
    var tfWrongCount = s.tfWrong.filter(function (id) { return validTfs[id]; }).length;
    var labsPassedCount = s.labsPassed.filter(function (id) { return validLabs[id]; }).length;

    var byLesson = {};
    lessons.forEach(function (lesson) {
      var lMcqs = mcqs.filter(function (q) { return q.lessonId === lesson.id; });
      var lTfs = tfs.filter(function (t) { return t.lessonId === lesson.id; });
      var lLabs = labs.filter(function (lb) { return lb.lessonId === lesson.id; });

      var read = s.readLessons.indexOf(lesson.id) !== -1;
      var mcqDone = lMcqs.filter(function (q) { return s.mcqCorrect.indexOf(q.id) !== -1; }).length;
      var mcqWrong = lMcqs.filter(function (q) { return s.mcqWrong.indexOf(q.id) !== -1; }).length;
      var tfDone = lTfs.filter(function (t) { return s.tfCorrect.indexOf(t.id) !== -1; }).length;
      var labsDone = lLabs.filter(function (lb) { return s.labsPassed.indexOf(lb.id) !== -1; }).length;

      var totalUnits = 1 + lMcqs.length + lTfs.length + lLabs.length;
      var doneUnits = (read ? 1 : 0) + mcqDone + tfDone + labsDone;
      byLesson[lesson.id] = {
        read: read,
        mcqDone: mcqDone,
        mcqTotal: lMcqs.length,
        mcqWrong: mcqWrong,
        tfDone: tfDone,
        tfTotal: lTfs.length,
        labsDone: labsDone,
        labsTotal: lLabs.length,
        percent: totalUnits ? Math.round((doneUnits / totalUnits) * 100) : 0
      };
    });

    var totalUnitsAll = lessons.length + mcqs.length + tfs.length + labs.length;
    var doneUnitsAll = readCount + mcqCorrectCount + tfCorrectCount + labsPassedCount;
    var bestExam = null;
    for (var i = 0; i < s.examHistory.length; i++) {
      if (bestExam === null || s.examHistory[i].score > bestExam) {
        bestExam = s.examHistory[i].score;
      }
    }

    return {
      overallPercent: totalUnitsAll ? Math.round((doneUnitsAll / totalUnitsAll) * 100) : 0,
      readCount: readCount,
      totalLessons: lessons.length,
      mcqCorrectCount: mcqCorrectCount,
      totalMcqs: mcqs.length,
      tfCorrectCount: tfCorrectCount,
      totalTfs: tfs.length,
      labsPassedCount: labsPassedCount,
      totalLabs: labs.length,
      wrongCount: mcqWrongCount + tfWrongCount,
      bestExamScore: bestExam,
      examCount: s.examHistory.length,
      byLesson: byLesson
    };
  }

  window.OnTin.Storage = {
    STORAGE_KEY: STORAGE_KEY,
    PREFS_KEY: PREFS_KEY,
    load: load,
    save: save,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    markLessonRead: markLessonRead,
    recordMcq: recordMcq,
    recordTf: recordTf,
    markLabPassed: markLabPassed,
    saveLabDraft: saveLabDraft,
    addExamResult: addExamResult,
    exportJson: exportJson,
    importJson: importJson,
    reset: reset,
    getMetrics: getMetrics
  };
})();
