(function () {
  var OnTin = window.OnTin;
  var LESSONS = OnTin.LESSONS;
  var MCQS = OnTin.MCQS;
  var TRUE_FALSE = OnTin.TRUE_FALSE;
  var LABS = OnTin.LABS;
  var Storage = OnTin.Storage;

  var appState = {
    view: 'dashboard',
    theoryLessonId: 'bai-6',
    quizFilter: 'all',
    quizType: 'mcq',
    quizSearch: '',
    quizOrder: [],
    quizMcqAnswers: {},
    quizTfChoices: {},
    quizTfChecked: {},
    labSelectedId: 'lab-7-1',
    labMobileTab: 'code',
    sandboxCode: OnTin.SANDBOX_DEFAULT,
    labHintCount: {},
    labGradeResult: {},
    mistakeMcqSession: {},
    mistakeTfChoices: {},
    mistakeTfChecked: {},
    exam: null,
    examReviewFilter: 'all',
    examPaletteOpen: false,
    resetArmed: false
  };

  var examIntervalId = null;
  var previewTimerId = null;
  var searchTimerId = null;
  var confirmCallback = null;
  var lastPresenceState = { online: 1, totalVisits: null, status: 'connecting' };
  var THEME_META_COLORS = { light: '#f4f6fb', dark: '#0b1120', sepia: '#f3ead8' };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTags(str) {
    return escapeHtml(str).replace(/(&lt;\/?[a-zA-Z!][a-zA-Z0-9-]*(?:[^&]|&quot;|&#39;|&amp;)*?&gt;)/g, '<code class="inline-tag">$1</code>');
  }

  function shuffleArray(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function findLesson(id) {
    for (var i = 0; i < LESSONS.length; i++) {
      if (LESSONS[i].id === id) return LESSONS[i];
    }
    return LESSONS[0];
  }

  function findLab(id) {
    for (var i = 0; i < LABS.length; i++) {
      if (LABS[i].id === id) return LABS[i];
    }
    return null;
  }

  function formatDuration(totalSec) {
    var s = Math.max(0, Math.floor(totalSec));
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function formatDateTime(iso) {
    try {
      var d = new Date(iso);
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    } catch (_err) {
      return iso || '';
    }
  }

  function stopExamTimer() {
    if (examIntervalId !== null) {
      clearInterval(examIntervalId);
      examIntervalId = null;
    }
  }

  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  function updateSidebarStats() {
    var m = Storage.getMetrics(LESSONS, MCQS, TRUE_FALSE, LABS);
    document.getElementById('sidebar-progress-pct').textContent = m.overallPercent + '%';
    document.getElementById('sidebar-progress-bar').style.width = m.overallPercent + '%';
    document.getElementById('mobile-progress-text').textContent = m.overallPercent + '%';

    var badge = document.getElementById('wrong-count-badge');
    if (m.wrongCount > 0) {
      badge.textContent = String(m.wrongCount);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }

    var navItems = document.querySelectorAll('.nav-item, .bottom-nav-item');
    for (var i = 0; i < navItems.length; i++) {
      var isCur = navItems[i].getAttribute('data-view') === appState.view;
      navItems[i].classList.toggle('active', isCur);
    }
  }

  function resolveTheme(pref) {
    if (pref === 'system') {
      try {
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } catch (_e) {
        return 'light';
      }
    }
    return pref === 'dark' || pref === 'sepia' ? pref : 'light';
  }

  function applyAppearance(prefs) {
    var root = document.documentElement;
    var resolved = resolveTheme(prefs.theme);
    root.dataset.theme = resolved;
    root.dataset.themePref = prefs.theme;
    root.dataset.fontSize = prefs.fontSize;
    root.classList.toggle('sidebar-is-collapsed', Boolean(prefs.sidebarCollapsed));

    var meta = document.getElementById('meta-theme-color');
    if (meta && THEME_META_COLORS[resolved]) {
      meta.setAttribute('content', THEME_META_COLORS[resolved]);
    }

    var themeBtns = document.querySelectorAll('[data-theme-choice]');
    for (var i = 0; i < themeBtns.length; i++) {
      themeBtns[i].classList.toggle('active', themeBtns[i].getAttribute('data-theme-choice') === prefs.theme);
    }
    var fontBtns = document.querySelectorAll('[data-font-choice]');
    for (var j = 0; j < fontBtns.length; j++) {
      fontBtns[j].classList.toggle('active', fontBtns[j].getAttribute('data-font-choice') === prefs.fontSize);
    }
  }

  function updatePresenceUi(pState) {
    if (pState) lastPresenceState = pState;
    var st = lastPresenceState;
    var onlineText = String(st.online || 1);
    var visitsText = typeof st.totalVisits === 'number' ? st.totalVisits.toLocaleString('vi-VN') : '—';
    var statusLabel = st.status === 'live'
      ? 'Đang xem trực tiếp'
      : (st.status === 'local' ? 'Đang mở cục bộ' : (st.status === 'offline' ? 'Đang ngoại tuyến' : 'Đang kết nối'));

    var el;
    el = document.getElementById('presence-online-sidebar');
    if (el) el.textContent = onlineText;
    el = document.getElementById('presence-online-mobile');
    if (el) el.textContent = onlineText;
    el = document.getElementById('presence-online-dash');
    if (el) el.textContent = onlineText;
    el = document.getElementById('presence-visits-sidebar');
    if (el) el.textContent = visitsText;
    el = document.getElementById('presence-visits-dash');
    if (el) el.textContent = visitsText !== '—' ? ('Tổng lượt: ' + visitsText) : 'Đang tải lượt xem';
    el = document.getElementById('presence-status-text');
    if (el) el.textContent = statusLabel;

    var dotIds = ['presence-dot-sidebar', 'presence-dot-mobile', 'presence-dot-dash'];
    for (var i = 0; i < dotIds.length; i++) {
      var dot = document.getElementById(dotIds[i]);
      if (dot) {
        dot.className = 'live-dot ' + (st.status || 'connecting');
      }
    }
  }

  function setExamPaletteOpen(isOpen) {
    appState.examPaletteOpen = Boolean(isOpen);
    var pal = document.getElementById('exam-palette');
    var bd = document.getElementById('palette-backdrop');
    if (pal) pal.classList.toggle('open', appState.examPaletteOpen);
    if (bd) bd.classList.toggle('open', appState.examPaletteOpen);
  }

  function openConfirm(title, message, okLabel, onConfirm) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    document.getElementById('confirm-ok-btn').textContent = okLabel || 'Đồng ý';
    confirmCallback = onConfirm;
    document.getElementById('confirm-modal').classList.remove('hidden');
  }

  function closeConfirm() {
    document.getElementById('confirm-modal').classList.add('hidden');
    confirmCallback = null;
  }

  function navigate(nextView, opts) {
    if (appState.view === 'exam' && appState.exam && appState.exam.status === 'active' && nextView !== 'exam') {
      openConfirm(
        'Rời khỏi đề thi đang làm?',
        'Đề thi thử đang chạy đồng hồ. Nếu rời đi ngay bây giờ, bài làm hiện tại sẽ bị huỷ và không lưu điểm.',
        'Rời khỏi đề',
        function () {
          stopExamTimer();
          appState.exam = null;
          navigateNow(nextView, opts);
        }
      );
      return;
    }
    navigateNow(nextView, opts);
  }

  function navigateNow(nextView, opts) {
    opts = opts || {};
    appState.view = nextView;
    if (opts.theoryLessonId) appState.theoryLessonId = opts.theoryLessonId;
    if (opts.quizFilter) {
      appState.quizFilter = opts.quizFilter;
      appState.quizOrder = [];
    }
    if (opts.quizType) {
      appState.quizType = opts.quizType;
      appState.quizOrder = [];
    }
    if (opts.labSelectedId) appState.labSelectedId = opts.labSelectedId;
    if (typeof opts.sandboxCode === 'string') {
      appState.labSelectedId = 'sandbox';
      appState.sandboxCode = opts.sandboxCode;
    }
    closeSidebar();
    render();
    window.scrollTo(0, 0);
  }

  function renderDashboard() {
    var m = Storage.getMetrics(LESSONS, MCQS, TRUE_FALSE, LABS);
    var saved = Storage.load();

    var bannerClass = 'action-banner';
    var bannerTitle = '';
    var bannerDesc = '';
    var bannerAction = '';
    var bannerBtnLabel = '';

    if (m.wrongCount > 0) {
      bannerClass += ' warn-banner';
      bannerTitle = 'Đang có ' + m.wrongCount + ' câu làm sai cần ôn lại';
      bannerDesc = 'Xử lí dứt điểm các câu sai giúp tránh mất điểm lặp lại trong đề thi thật.';
      bannerAction = 'go-mistakes';
      bannerBtnLabel = 'Ôn câu làm sai';
    } else if (m.readCount < m.totalLessons) {
      var unread = LESSONS.find(function (l) { return saved.readLessons.indexOf(l.id) === -1; }) || LESSONS[0];
      bannerTitle = 'Bước tiếp theo: Ôn lý thuyết ' + unread.shortTitle;
      bannerDesc = unread.title + '. Đọc kĩ phần lưu ý dễ nhầm trước khi làm trắc nghiệm.';
      bannerAction = 'go-theory:' + unread.id;
      bannerBtnLabel = 'Học ' + unread.shortTitle;
    } else if (m.labsPassedCount < m.totalLabs) {
      var nextLab = LABS.find(function (lb) { return saved.labsPassed.indexOf(lb.id) === -1; }) || LABS[0];
      bannerTitle = 'Thực hành viết mã: Bài ' + nextLab.code + ' — ' + nextLab.title;
      bannerDesc = 'Gõ trực tiếp thẻ HTML và kiểm tra tự động để thuộc chắc cú pháp khi làm bài.';
      bannerAction = 'go-lab:' + nextLab.id;
      bannerBtnLabel = 'Mở bài thực hành';
    } else {
      bannerTitle = 'Đã phủ đủ lý thuyết và thực hành — sẵn sàng thi thử';
      bannerDesc = 'Làm đề trộn 45 phút (24 câu trắc nghiệm + 4 câu Đúng/Sai) để giữ vững mức 10 điểm.';
      bannerAction = 'go-exam';
      bannerBtnLabel = 'Làm đề thi thử';
    }

    var lessonCardsHtml = LESSONS.map(function (lesson) {
      var lm = m.byLesson[lesson.id];
      var labChip = lesson.hasLabs
        ? '<span class="chip ' + (lm.labsDone === lm.labsTotal ? 'chip-ok' : '') + '">Thực hành: ' + lm.labsDone + '/' + lm.labsTotal + '</span>'
        : '';
      var labBtn = lesson.hasLabs
        ? '<button type="button" class="btn btn-outline btn-sm" data-dash-lab="' + lesson.id + '">Thực hành</button>'
        : '';
      var wrongChip = lm.mcqWrong > 0
        ? '<span class="chip chip-err">Còn sai: ' + lm.mcqWrong + '</span>'
        : '';

      return (
        '<article class="lesson-card">' +
          '<div class="lesson-card-head">' +
            '<span class="lesson-tag">' + escapeHtml(lesson.shortTitle) + '</span>' +
            '<span class="lesson-pct">' + lm.percent + '%</span>' +
          '</div>' +
          '<h3>' + escapeHtml(lesson.title) + '</h3>' +
          '<p class="lesson-summary">' + escapeHtml(lesson.summary) + '</p>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + lm.percent + '%"></div></div>' +
          '<div class="chip-row">' +
            '<span class="chip ' + (lm.read ? 'chip-ok' : '') + '">' + (lm.read ? 'Đã đọc lý thuyết' : 'Chưa đọc lý thuyết') + '</span>' +
            '<span class="chip ' + (lm.mcqDone === lm.mcqTotal ? 'chip-ok' : '') + '">Trắc nghiệm: ' + lm.mcqDone + '/' + lm.mcqTotal + '</span>' +
            '<span class="chip ' + (lm.tfDone === lm.tfTotal ? 'chip-ok' : '') + '">Đúng/Sai: ' + lm.tfDone + '/' + lm.tfTotal + '</span>' +
            labChip +
            wrongChip +
          '</div>' +
          '<div class="card-actions">' +
            '<button type="button" class="btn btn-subtle btn-sm" data-dash-theory="' + lesson.id + '">Lý thuyết</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-dash-quiz="' + lesson.id + '">Trắc nghiệm</button>' +
            labBtn +
          '</div>' +
        '</article>'
      );
    }).join('');

    return (
      '<div class="page-wrap">' +
        '<div class="page-head">' +
          '<div>' +
            '<h1>Ôn thi Cuối học kì 1 — Tin học 12</h1>' +
            '<p class="page-subtitle">Bám sát 6 bài trọng tâm (Bài 6 đến Bài 11): lý thuyết, ' + MCQS.length + ' câu trắc nghiệm, ' + TRUE_FALSE.length + ' câu Đúng/Sai và ' + LABS.length + ' bài thực hành HTML.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" data-dash-action="go-exam">Thi thử 45 phút</button>' +
        '</div>' +
        '<section class="stats-grid">' +
          '<div class="stat-card"><div class="stat-label">Tiến độ chung</div><div class="stat-value">' + m.overallPercent + '%</div><div class="stat-sub">Toàn bộ nội dung</div></div>' +
          '<div class="stat-card"><div class="stat-label">Lý thuyết</div><div class="stat-value">' + m.readCount + '/' + m.totalLessons + '</div><div class="stat-sub">Bài đã nắm</div></div>' +
          '<div class="stat-card"><div class="stat-label">Trắc nghiệm</div><div class="stat-value">' + m.mcqCorrectCount + '/' + m.totalMcqs + '</div><div class="stat-sub">Đúng/Sai: ' + m.tfCorrectCount + '/' + m.totalTfs + '</div></div>' +
          '<div class="stat-card"><div class="stat-label">Thực hành HTML</div><div class="stat-value">' + m.labsPassedCount + '/' + m.totalLabs + '</div><div class="stat-sub">Bài đạt 100%</div></div>' +
          '<div class="stat-card"><div class="stat-label">Thi thử cao nhất</div><div class="stat-value">' + (m.bestExamScore !== null ? m.bestExamScore.toFixed(2) : '—') + '</div><div class="stat-sub">' + (m.examCount > 0 ? m.examCount + ' lượt đã thi' : 'Chưa làm đề nào') + '</div></div>' +
          '<div class="stat-card"><div class="stat-label"><span class="live-dot ' + (lastPresenceState.status || 'connecting') + '" id="presence-dot-dash"></span> Đang xem web</div><div class="stat-value live-value" id="presence-online-dash">' + String(lastPresenceState.online || 1) + '</div><div class="stat-sub" id="presence-visits-dash">' + (typeof lastPresenceState.totalVisits === 'number' ? ('Tổng lượt: ' + lastPresenceState.totalVisits.toLocaleString('vi-VN')) : 'Đang tải lượt xem') + '</div></div>' +
        '</section>' +
        '<section class="' + bannerClass + '">' +
          '<div>' +
            '<div class="action-banner-title">' + escapeHtml(bannerTitle) + '</div>' +
            '<div class="action-banner-desc">' + escapeHtml(bannerDesc) + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-dash-action="' + bannerAction + '">' + escapeHtml(bannerBtnLabel) + '</button>' +
        '</section>' +
        '<section class="lesson-grid">' + lessonCardsHtml + '</section>' +
      '</div>'
    );
  }

  function renderTheory() {
    var lesson = findLesson(appState.theoryLessonId);
    var saved = Storage.load();
    var isRead = saved.readLessons.indexOf(lesson.id) !== -1;

    var tabsHtml = LESSONS.map(function (l) {
      var done = saved.readLessons.indexOf(l.id) !== -1;
      return (
        '<button type="button" class="tab-btn ' + (l.id === lesson.id ? 'active' : '') + '" data-theory-tab="' + l.id + '">' +
          (done ? '<span class="dot-done"></span>' : '') +
          '<span>' + escapeHtml(l.shortTitle) + '</span>' +
        '</button>'
      );
    }).join('');

    var codeSnippets = [];
    var sectionsHtml = lesson.sections.map(function (sec) {
      var blocksHtml = sec.blocks.map(function (blk) {
        if (blk.type === 'text') {
          return '<p class="theory-text">' + formatTags(blk.content) + '</p>';
        }
        if (blk.type === 'list') {
          var items = blk.items.map(function (it) {
            return '<li>' + formatTags(it) + '</li>';
          }).join('');
          return (blk.title ? '<div class="theory-list-title">' + escapeHtml(blk.title) + '</div>' : '') + '<ul class="theory-list">' + items + '</ul>';
        }
        if (blk.type === 'table') {
          var ths = blk.headers.map(function (h) { return '<th>' + escapeHtml(h) + '</th>'; }).join('');
          var trs = blk.rows.map(function (row) {
            var tds = row.map(function (cell) { return '<td>' + formatTags(cell) + '</td>'; }).join('');
            return '<tr>' + tds + '</tr>';
          }).join('');
          return '<div class="table-scroll"><table class="data-table"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table></div>';
        }
        if (blk.type === 'tree') {
          return (
            '<div class="tree-box">' +
              '<div class="tree-title">' + escapeHtml(blk.title) + '</div>' +
              '<pre class="tree-pre">' + escapeHtml(blk.content) + '</pre>' +
            '</div>'
          );
        }
        if (blk.type === 'code') {
          var idx = codeSnippets.length;
          codeSnippets.push(blk.code);
          var runBtn = blk.runnable
            ? '<button type="button" class="btn btn-primary btn-sm" data-run-snippet="' + idx + '">Chạy thử trong khung code</button>'
            : '';
          return (
            '<div class="code-block-wrap">' +
              '<div class="code-block-head">' +
                '<span>' + escapeHtml(blk.label || 'Ví dụ HTML') + '</span>' +
                runBtn +
              '</div>' +
              '<pre class="code-pre">' + escapeHtml(blk.code) + '</pre>' +
            '</div>'
          );
        }
        return '';
      }).join('');

      return '<section class="theory-section"><h2>' + escapeHtml(sec.heading) + '</h2>' + blocksHtml + '</section>';
    }).join('');

    appState._currentTheorySnippets = codeSnippets;

    var trapsHtml = lesson.traps.map(function (t) {
      return '<li>' + formatTags(t) + '</li>';
    }).join('');

    var curIdx = LESSONS.findIndex(function (l) { return l.id === lesson.id; });
    var nextLesson = curIdx >= 0 && curIdx < LESSONS.length - 1 ? LESSONS[curIdx + 1] : null;
    var firstLab = LABS.find(function (lb) { return lb.lessonId === lesson.id; });

    return (
      '<div class="page-wrap">' +
        '<div class="page-head">' +
          '<div>' +
            '<h1>Lý thuyết trọng tâm</h1>' +
            '<p class="page-subtitle">Tóm tắt ngắn gọn bám sát tài liệu ôn tập, kèm bẫy dễ mất điểm và ví dụ chạy trực tiếp.</p>' +
          '</div>' +
        '</div>' +
        '<div class="tab-strip">' + tabsHtml + '</div>' +
        '<article class="card">' +
          '<div class="page-head" style="margin-bottom:14px">' +
            '<div>' +
              '<span class="lesson-tag">' + escapeHtml(lesson.shortTitle) + '</span>' +
              '<h1 style="margin-top:6px;font-size:20px">' + escapeHtml(lesson.title) + '</h1>' +
            '</div>' +
            '<button type="button" class="btn ' + (isRead ? 'btn-success' : 'btn-outline') + '" id="toggle-read-btn">' +
              (isRead ? 'Đã nắm bài này' : 'Đánh dấu đã nắm') +
            '</button>' +
          '</div>' +
          sectionsHtml +
          '<div class="trap-box">' +
            '<h3>Lưu ý dễ nhầm khi đi thi</h3>' +
            '<ul>' + trapsHtml + '</ul>' +
          '</div>' +
          '<div class="theory-footer">' +
            '<div class="toolbar-group">' +
              '<button type="button" class="btn btn-primary btn-sm" data-theory-quiz="' + lesson.id + '">Luyện trắc nghiệm ' + escapeHtml(lesson.shortTitle) + '</button>' +
              (firstLab ? '<button type="button" class="btn btn-outline btn-sm" data-theory-lab="' + firstLab.id + '">Thực hành HTML ' + escapeHtml(lesson.shortTitle) + '</button>' : '') +
            '</div>' +
            (nextLesson ? '<button type="button" class="btn btn-subtle btn-sm" data-theory-tab="' + nextLesson.id + '">Sang ' + escapeHtml(nextLesson.shortTitle) + '</button>' : '') +
          '</div>' +
        '</article>' +
      '</div>'
    );
  }

  function getFilteredQuizList() {
    var base = appState.quizType === 'mcq' ? MCQS : TRUE_FALSE;
    if (appState.quizFilter !== 'all') {
      base = base.filter(function (item) { return item.lessonId === appState.quizFilter; });
    }
    var qText = (appState.quizSearch || '').trim().toLowerCase();
    if (qText) {
      base = base.filter(function (item) {
        var hay = ((item.prompt || item.stem || '') + ' ' + (item.code || '')).toLowerCase();
        if (Array.isArray(item.options)) hay += ' ' + item.options.join(' ').toLowerCase();
        if (Array.isArray(item.statements)) hay += ' ' + item.statements.map(function (s) { return s.text; }).join(' ').toLowerCase();
        return hay.indexOf(qText) !== -1;
      });
    }
    if (appState.quizOrder.length === base.length) {
      var map = {};
      base.forEach(function (it) { map[it.id] = it; });
      var ordered = appState.quizOrder.map(function (id) { return map[id]; }).filter(Boolean);
      if (ordered.length === base.length) return ordered;
    }
    appState.quizOrder = base.map(function (it) { return it.id; });
    return base;
  }

  function renderMcqCard(q, displayIdx, selectedIdx, attrPrefix, extraHeader) {
    var letters = ['A', 'B', 'C', 'D'];
    var lesson = findLesson(q.lessonId);
    var isAnswered = typeof selectedIdx === 'number';
    var isRight = isAnswered && selectedIdx === q.answer;

    var optsHtml = q.options.map(function (opt, idx) {
      var cls = 'opt-btn';
      if (isAnswered) {
        if (idx === q.answer) cls += ' correct';
        else if (idx === selectedIdx) cls += ' wrong';
      }
      return (
        '<button type="button" class="' + cls + '" data-' + attrPrefix + '-opt="' + q.id + ':' + idx + '"' + (isAnswered ? ' disabled' : '') + '>' +
          '<span class="opt-letter">' + letters[idx] + '.</span>' +
          '<span>' + formatTags(opt) + '</span>' +
        '</button>'
      );
    }).join('');

    var explainHtml = isAnswered
      ? '<div class="explain-box ' + (isRight ? 'ok' : 'err') + '"><strong>' + (isRight ? 'Chính xác.' : 'Chưa đúng (Đáp án ' + letters[q.answer] + ').') + '</strong> ' + formatTags(q.explanation) + '</div>'
      : '';

    return (
      '<article class="q-card">' +
        '<div class="q-head">' +
          '<span class="q-meta">' + escapeHtml(lesson.shortTitle) + ' · Câu ' + displayIdx + '</span>' +
          (extraHeader || '') +
        '</div>' +
        '<p class="q-prompt">' + formatTags(q.prompt) + '</p>' +
        (q.code ? '<pre class="q-code">' + escapeHtml(q.code) + '</pre>' : '') +
        '<div class="options-list">' + optsHtml + '</div>' +
        explainHtml +
      '</article>'
    );
  }

  function renderTfCard(tf, displayIdx, choicesObj, isChecked, attrPrefix, extraHeader) {
    var lesson = findLesson(tf.lessonId);
    choicesObj = choicesObj || {};
    var correctCount = 0;

    var rowsHtml = tf.statements.map(function (st) {
      var chosen = choicesObj[st.key];
      var hasChosen = typeof chosen === 'boolean';
      var stRight = isChecked && hasChosen && chosen === st.answer;
      if (stRight) correctCount++;

      var trueCls = 'tf-choice-btn';
      var falseCls = 'tf-choice-btn';
      if (isChecked) {
        if (st.answer === true) trueCls += ' correct';
        else if (chosen === true) trueCls += ' wrong';
        if (st.answer === false) falseCls += ' correct';
        else if (chosen === false) falseCls += ' wrong';
      } else {
        if (chosen === true) trueCls += ' active';
        if (chosen === false) falseCls += ' active';
      }

      var explainLine = isChecked
        ? '<div class="tf-explain ' + (stRight ? 'ok' : 'err') + '">' + formatTags(st.explanation) + '</div>'
        : '';

      return (
        '<tr>' +
          '<td><strong>' + st.key + ')</strong> ' + formatTags(st.text) + explainLine + '</td>' +
          '<td class="tf-col-choice">' +
            '<div class="tf-toggle-group">' +
              '<button type="button" class="' + trueCls + '" data-' + attrPrefix + '-tf="' + tf.id + ':' + st.key + ':1"' + (isChecked ? ' disabled' : '') + '>Đúng</button>' +
              '<button type="button" class="' + falseCls + '" data-' + attrPrefix + '-tf="' + tf.id + ':' + st.key + ':0"' + (isChecked ? ' disabled' : '') + '>Sai</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    var chosenCount = Object.keys(choicesObj).length;
    var scoreVal = OnTin.scoreTrueFalse(correctCount);
    var statusFooter = isChecked
      ? '<span class="chip ' + (correctCount === 4 ? 'chip-ok' : 'chip-err') + '">Đúng ' + correctCount + '/4 ý · ' + scoreVal.toFixed(2) + ' / 1.00 điểm</span>' +
        '<button type="button" class="btn btn-outline btn-sm" data-' + attrPrefix + '-tf-retry="' + tf.id + '">Làm lại câu này</button>'
      : '<span class="muted-text small-text">Đã chọn ' + chosenCount + '/4 ý</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-' + attrPrefix + '-tf-check="' + tf.id + '"' + (chosenCount < 4 ? ' disabled' : '') + '>Kiểm tra câu này</button>';

    return (
      '<article class="q-card">' +
        '<div class="q-head">' +
          '<span class="q-meta">' + escapeHtml(lesson.shortTitle) + ' · Câu Đúng/Sai ' + displayIdx + '</span>' +
          (extraHeader || '') +
        '</div>' +
        '<p class="q-prompt">' + formatTags(tf.stem) + '</p>' +
        (tf.code ? '<pre class="q-code">' + escapeHtml(tf.code) + '</pre>' : '') +
        '<div class="table-scroll" style="margin:6px 0">' +
          '<table class="tf-table"><thead><tr><th>Mệnh đề</th><th class="tf-col-choice">Lựa chọn</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>' +
        '</div>' +
        '<div class="tf-actions">' + statusFooter + '</div>' +
      '</article>'
    );
  }

  function renderQuiz() {
    var list = getFilteredQuizList();
    var filterOptions = '<option value="all"' + (appState.quizFilter === 'all' ? ' selected' : '') + '>Tất cả 6 bài</option>' +
      LESSONS.map(function (l) {
        return '<option value="' + l.id + '"' + (appState.quizFilter === l.id ? ' selected' : '') + '>' + escapeHtml(l.shortTitle + ': ' + l.title) + '</option>';
      }).join('');

    var scoreText = '';
    var bodyHtml = '';

    if (appState.quizType === 'mcq') {
      var answered = 0;
      var right = 0;
      list.forEach(function (q) {
        var sel = appState.quizMcqAnswers[q.id];
        if (typeof sel === 'number') {
          answered++;
          if (sel === q.answer) right++;
        }
      });
      scoreText = 'Đúng ' + right + ' / ' + answered + ' câu đã chọn (tổng ' + list.length + ')';
      bodyHtml = list.map(function (q, i) {
        return renderMcqCard(q, i + 1, appState.quizMcqAnswers[q.id], 'quiz', '');
      }).join('');
    } else {
      var checkedCount = 0;
      var totalScore = 0;
      list.forEach(function (tf) {
        if (appState.quizTfChecked[tf.id]) {
          checkedCount++;
          var ch = appState.quizTfChoices[tf.id] || {};
          var cc = tf.statements.filter(function (st) { return ch[st.key] === st.answer; }).length;
          totalScore += OnTin.scoreTrueFalse(cc);
        }
      });
      scoreText = 'Đã chấm ' + checkedCount + '/' + list.length + ' câu · ' + totalScore.toFixed(2) + ' điểm';
      bodyHtml = list.map(function (tf, i) {
        return renderTfCard(tf, i + 1, appState.quizTfChoices[tf.id], Boolean(appState.quizTfChecked[tf.id]), 'quiz', '');
      }).join('');
    }

    var emptySearchHtml = list.length === 0
      ? '<div class="empty-state"><h2>Không tìm thấy câu hỏi phù hợp</h2><p class="muted-text">Thử xoá bớt từ khoá tìm kiếm hoặc đổi bộ lọc bài học.</p></div>'
      : '';

    return (
      '<div class="page-wrap">' +
        '<div class="page-head">' +
          '<div>' +
            '<h1>Luyện trắc nghiệm</h1>' +
            '<p class="page-subtitle">' + MCQS.length + ' câu trắc nghiệm nhiều lựa chọn và ' + TRUE_FALSE.length + ' câu Đúng/Sai 4 ý bám sát đề thi cuối kì 1.</p>' +
          '</div>' +
          '<div class="score-pill">' + escapeHtml(scoreText) + '</div>' +
        '</div>' +
        '<div class="toolbar-row">' +
          '<div class="toolbar-group">' +
            '<div class="segmented">' +
              '<button type="button" class="seg-btn ' + (appState.quizType === 'mcq' ? 'active' : '') + '" data-quiz-type="mcq">Nhiều lựa chọn (' + MCQS.length + ')</button>' +
              '<button type="button" class="seg-btn ' + (appState.quizType === 'tf' ? 'active' : '') + '" data-quiz-type="tf">Đúng / Sai 4 ý (' + TRUE_FALSE.length + ')</button>' +
            '</div>' +
            '<select class="select-input" id="quiz-lesson-filter" aria-label="Chọn bài">' + filterOptions + '</select>' +
            '<input type="search" class="search-input" id="quiz-search-input" placeholder="Tìm nhanh từ khoá, thẻ HTML..." value="' + escapeHtml(appState.quizSearch || '') + '" aria-label="Tìm câu hỏi">' +
          '</div>' +
          '<div class="toolbar-group">' +
            '<button type="button" class="btn btn-outline btn-sm" id="quiz-shuffle-btn">Đảo thứ tự</button>' +
            '<button type="button" class="btn btn-subtle btn-sm" id="quiz-reset-btn">Làm lại lượt này</button>' +
          '</div>' +
        '</div>' +
        (emptySearchHtml || bodyHtml) +
      '</div>'
    );
  }

  function getActiveLabCode() {
    if (appState.labSelectedId === 'sandbox') {
      return appState.sandboxCode;
    }
    var saved = Storage.load();
    if (typeof saved.labDrafts[appState.labSelectedId] === 'string') {
      return saved.labDrafts[appState.labSelectedId];
    }
    var lab = findLab(appState.labSelectedId);
    return lab ? lab.starterCode : '';
  }

  function renderPractice() {
    var saved = Storage.load();
    var isSandbox = appState.labSelectedId === 'sandbox';
    var lab = isSandbox ? null : (findLab(appState.labSelectedId) || LABS[0]);
    if (!isSandbox && lab) appState.labSelectedId = lab.id;

    var tabsHtml = LABS.map(function (lb) {
      var passed = saved.labsPassed.indexOf(lb.id) !== -1;
      return (
        '<button type="button" class="tab-btn ' + (appState.labSelectedId === lb.id ? 'active' : '') + '" data-lab-select="' + lb.id + '">' +
          (passed ? '<span class="dot-done"></span>' : '') +
          '<span>Bài ' + escapeHtml(lb.code) + '</span>' +
        '</button>'
      );
    }).join('') +
      '<button type="button" class="tab-btn ' + (isSandbox ? 'active' : '') + '" data-lab-select="sandbox">Tự do</button>';

    var currentCode = getActiveLabCode();
    var grade = !isSandbox ? appState.labGradeResult[lab.id] : null;
    var hintCount = !isSandbox ? (appState.labHintCount[lab.id] || 0) : 0;

    var briefHtml = '';
    var gradeBannerHtml = '';
    var barLeftHtml = '';

    if (isSandbox) {
      briefHtml = (
        '<div class="lab-brief">' +
          '<h2>Chế độ thực hành tự do</h2>' +
          '<p>Gõ bất kì đoạn mã HTML5 nào bên dưới để xem kết quả hiển thị ngay. Hỗ trợ sẵn các tệp mẫu offline: images/1.png, images/sun.png, bando.html, the_thao.html.</p>' +
        '</div>'
      );
      barLeftHtml = (
        '<div class="toolbar-group">' +
          '<button type="button" class="btn btn-outline btn-sm" id="sandbox-reset-btn">Khôi phục mẫu ban đầu</button>' +
        '</div>'
      );
    } else {
      var criteriaHtml = lab.criteria.map(function (c, idx) {
        var r = grade && grade.results[idx];
        var cls = 'criteria-item' + (r ? (r.ok ? ' ok' : ' err') : '');
        var mark = r ? (r.ok ? '✓' : '✕') : '•';
        return '<li class="' + cls + '"><span class="criteria-mark">' + mark + '</span><span>' + formatTags(c.label) + '</span></li>';
      }).join('');

      var hintsHtml = '';
      if (hintCount > 0) {
        var shownHints = lab.hints.slice(0, hintCount).map(function (h) {
          return '<li>' + formatTags(h) + '</li>';
        }).join('');
        hintsHtml = '<div class="hint-box"><strong>Gợi ý (' + Math.min(hintCount, lab.hints.length) + '/' + lab.hints.length + '):</strong><ul>' + shownHints + '</ul></div>';
      }

      briefHtml = (
        '<div class="lab-brief">' +
          '<h2>Bài ' + escapeHtml(lab.code) + ': ' + escapeHtml(lab.title) + '</h2>' +
          '<p>' + formatTags(lab.description) + '</p>' +
          '<ul class="criteria-list">' + criteriaHtml + '</ul>' +
          hintsHtml +
        '</div>'
      );

      if (grade) {
        gradeBannerHtml = (
          '<div class="grade-banner ' + (grade.passed ? 'ok' : 'err') + '">' +
            (grade.passed
              ? 'Đạt yêu cầu (' + grade.passedCount + '/' + grade.totalCount + ' tiêu chí). Đã lưu hoàn thành bài này.'
              : 'Chưa đạt (' + grade.passedCount + '/' + grade.totalCount + ' tiêu chí). Kiểm tra lại các mục đánh dấu ✕ ở trên.') +
          '</div>'
        );
      }

      barLeftHtml = (
        '<div class="toolbar-group">' +
          '<button type="button" class="btn btn-primary btn-sm" id="lab-check-btn">Kiểm tra bài</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="lab-hint-btn"' + (hintCount >= lab.hints.length ? ' disabled' : '') + '>Gợi ý</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="lab-solution-btn">Đáp án mẫu</button>' +
          '<button type="button" class="btn btn-subtle btn-sm" id="lab-reset-btn">Đặt lại</button>' +
        '</div>'
      );
    }

    var quickSnippets = [
      { label: '<p>', insert: '<p></p>' },
      { label: '<h1>', insert: '<h1></h1>' },
      { label: '<a>', insert: '<a href=""></a>' },
      { label: '<img>', insert: '<img src="" alt="">' },
      { label: '<table>', insert: '<table border="1">\n  <tr><th></th></tr>\n  <tr><td></td></tr>\n</table>' },
      { label: '<tr>', insert: '<tr><td></td></tr>' },
      { label: '<ol>', insert: '<ol>\n  <li></li>\n</ol>' },
      { label: '<iframe>', insert: '<iframe name="" src="" width="100%" height="220"></iframe>' },
      { label: 'style=""', insert: 'style=""' },
      { label: 'rowspan', insert: 'rowspan="2"' },
      { label: 'colspan', insert: 'colspan="2"' }
    ];
    var quickBarHtml = quickSnippets.map(function (s, idx) {
      return '<button type="button" class="quick-tag-btn" data-insert-snippet="' + idx + '">' + escapeHtml(s.label) + '</button>';
    }).join('');
    appState._quickSnippets = quickSnippets;

    return (
      '<div class="page-wrap-wide">' +
        '<div class="page-head">' +
          '<div>' +
            '<h1>Thực hành viết mã HTML</h1>' +
            '<p class="page-subtitle">' + LABS.length + ' bài tập bám sát Bài 7 – Bài 11 có chấm tự động từng tiêu chí, kèm khung xem trước trực tiếp.</p>' +
          '</div>' +
          '<div class="score-pill">Đã đạt ' + saved.labsPassed.length + ' / ' + LABS.length + ' bài</div>' +
        '</div>' +
        '<div class="tab-strip">' + tabsHtml + '</div>' +
        '<div class="segmented lab-mobile-tabs">' +
          '<button type="button" class="seg-btn ' + (appState.labMobileTab === 'task' ? 'active' : '') + '" data-lab-mtab="task">Đề bài</button>' +
          '<button type="button" class="seg-btn ' + (appState.labMobileTab === 'code' ? 'active' : '') + '" data-lab-mtab="code">Viết code</button>' +
          '<button type="button" class="seg-btn ' + (appState.labMobileTab === 'preview' ? 'active' : '') + '" data-lab-mtab="preview">Xem trước</button>' +
        '</div>' +
        '<div class="practice-workspace" id="practice-workspace" data-mobile-tab="' + appState.labMobileTab + '">' +
          '<section class="editor-panel">' +
            '<div class="panel-head">' +
              '<span class="panel-title">Khung soạn mã HTML</span>' +
              '<span class="muted-text small-text">Tab thụt lề · Ctrl+Enter kiểm tra</span>' +
            '</div>' +
            briefHtml +
            gradeBannerHtml +
            '<div class="code-zone">' +
              '<div class="quick-tags-bar" aria-label="Chèn nhanh thẻ HTML">' + quickBarHtml + '</div>' +
              '<textarea id="code-editor" class="code-editor" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="Khung nhập mã HTML">' + escapeHtml(currentCode) + '</textarea>' +
              '<div class="editor-bar">' +
                barLeftHtml +
                '<span class="muted-text small-text">Tự lưu nháp trên máy</span>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<section class="preview-panel">' +
            '<div class="panel-head">' +
              '<span class="panel-title">Xem trước kết quả</span>' +
              '<button type="button" class="btn btn-outline btn-sm" id="refresh-preview-btn">Chạy lại</button>' +
            '</div>' +
            '<iframe id="lab-preview" class="preview-frame" sandbox="allow-same-origin" title="Xem trước HTML"></iframe>' +
          '</section>' +
        '</div>' +
      '</div>'
    );
  }

  function updateLabPreview(rawHtml) {
    var frame = document.getElementById('lab-preview');
    if (!frame) return;
    frame.srcdoc = OnTin.buildPreviewHtml(rawHtml);
  }

  function buildNewExam() {
    // Cấu trúc đề thi thử Cuối kì 1:
    // Phần I: 24 câu trắc nghiệm (4 câu ngẫu nhiên từ mỗi bài × 6 bài) × 0,25đ = 6,0 điểm
    // Phần II: 4 câu Đúng/Sai (4 bài khác nhau, mỗi câu 4 ý a, b, c, d) × tối đa 1,0đ = 4,0 điểm
    var pickedMcqs = [];
    LESSONS.forEach(function (lesson) {
      var pool = shuffleArray(MCQS.filter(function (q) { return q.lessonId === lesson.id; }));
      pickedMcqs = pickedMcqs.concat(pool.slice(0, 4));
    });
    pickedMcqs = shuffleArray(pickedMcqs);

    var tfLessons = shuffleArray(LESSONS).slice(0, 4);
    var pickedTfs = tfLessons.map(function (lesson) {
      var pool = shuffleArray(TRUE_FALSE.filter(function (t) { return t.lessonId === lesson.id; }));
      return pool[0];
    });

    var now = Date.now();
    return {
      status: 'active',
      durationSec: 45 * 60,
      remainingSec: 45 * 60,
      startedAt: now,
      endsAt: now + 45 * 60 * 1000,
      mcqs: pickedMcqs,
      tfs: pickedTfs,
      mcqMax: 6,
      tfMax: 4,
      mcqAnswers: {},
      tfAnswers: {},
      flagged: {},
      submitted: false,
      result: null
    };
  }

  function syncExamClock() {
    if (!appState.exam || appState.exam.status !== 'active') {
      stopExamTimer();
      return;
    }
    var rem = Math.ceil((appState.exam.endsAt - Date.now()) / 1000);
    appState.exam.remainingSec = Math.max(0, rem);
    if (appState.exam.remainingSec <= 0) {
      submitExam();
      return;
    }
    var timerEl = document.getElementById('exam-timer');
    if (timerEl) {
      timerEl.textContent = formatDuration(appState.exam.remainingSec);
      timerEl.classList.toggle('warn', appState.exam.remainingSec <= 300 && appState.exam.remainingSec > 60);
      timerEl.classList.toggle('danger', appState.exam.remainingSec <= 60);
    }
  }

  function startExam() {
    stopExamTimer();
    appState.exam = buildNewExam();
    appState.examReviewFilter = 'all';
    render();
    examIntervalId = setInterval(syncExamClock, 1000);
  }

  function submitExam() {
    var ex = appState.exam;
    if (!ex || ex.submitted) return;
    ex.submitted = true;
    stopExamTimer();
    closeConfirm();

    var mcqCorrect = 0;
    var byLesson = {};
    LESSONS.forEach(function (l) {
      byLesson[l.id] = { mcqRight: 0, mcqTotal: 0, tfRight: 0, tfTotal: 0 };
    });

    ex.mcqs.forEach(function (q) {
      var chosen = ex.mcqAnswers[q.id];
      var isRight = chosen === q.answer;
      byLesson[q.lessonId].mcqTotal++;
      if (isRight) {
        mcqCorrect++;
        byLesson[q.lessonId].mcqRight++;
      }
      Storage.recordMcq(q.id, isRight);
    });

    var tfScore = 0;
    ex.tfs.forEach(function (tf) {
      var ansMap = ex.tfAnswers[tf.id] || {};
      var rightSt = 0;
      tf.statements.forEach(function (st) {
        if (ansMap[st.key] === st.answer) rightSt++;
      });
      tfScore += OnTin.scoreTrueFalse(rightSt);
      byLesson[tf.lessonId].tfTotal += 4;
      byLesson[tf.lessonId].tfRight += rightSt;
      Storage.recordTf(tf.id, rightSt === 4);
    });

    var mcqScore = mcqCorrect * 0.25;
    var mcqMax = Math.round(ex.mcqs.length * 0.25 * 100) / 100;
    var tfMax = ex.tfs.length;
    var totalScore = Math.round((mcqScore + tfScore) * 100) / 100;
    var spentSec = ex.durationSec - ex.remainingSec;

    ex.result = {
      score: totalScore,
      mcqScore: Math.round(mcqScore * 100) / 100,
      mcqMax: mcqMax,
      mcqCorrect: mcqCorrect,
      mcqTotal: ex.mcqs.length,
      tfScore: Math.round(tfScore * 100) / 100,
      tfMax: tfMax,
      spentSec: spentSec,
      byLesson: byLesson
    };
    ex.status = 'finished';
    appState.examPaletteOpen = false;

    Storage.addExamResult({
      date: new Date().toISOString(),
      score: totalScore,
      mcqScore: ex.result.mcqScore,
      tfScore: ex.result.tfScore,
      mcqMax: mcqMax,
      tfMax: tfMax,
      mcqTotal: ex.mcqs.length,
      tfTotal: ex.tfs.length,
      durationSec: spentSec
    });

    render();
    window.scrollTo(0, 0);
  }

  function renderExam() {
    var ex = appState.exam;
    if (!ex) {
      var history = Storage.load().examHistory;
      var histRows = history.length
        ? history.map(function (h, i) {
            var mMax = typeof h.mcqMax === 'number' ? h.mcqMax : 7;
            var tMax = typeof h.tfMax === 'number' ? h.tfMax : 3;
            return (
              '<tr>' +
                '<td>#' + (history.length - i) + '</td>' +
                '<td>' + escapeHtml(formatDateTime(h.date)) + '</td>' +
                '<td><strong>' + h.score.toFixed(2) + ' / 10</strong></td>' +
                '<td>' + (h.mcqScore != null ? h.mcqScore.toFixed(2) : '—') + ' / ' + mMax.toFixed(2) + '</td>' +
                '<td>' + (h.tfScore != null ? h.tfScore.toFixed(2) : '—') + ' / ' + tMax.toFixed(2) + '</td>' +
                '<td>' + formatDuration(h.durationSec || 0) + '</td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="6" class="muted-text" style="text-align:center">Chưa có lượt thi thử nào.</td></tr>';

      return (
        '<div class="page-wrap">' +
          '<div class="page-head">' +
            '<div>' +
              '<h1>Thi thử Cuối kì 1 (thang 10 điểm)</h1>' +
              '<p class="page-subtitle">Mô phỏng bài kiểm tra 45 phút với cấu trúc chuẩn: 24 câu trắc nghiệm + 4 câu Đúng/Sai.</p>' +
            '</div>' +
          '</div>' +
          '<section class="card">' +
            '<h2 style="margin:0 0 10px;font-size:17px">Cấu trúc đề thi thử</h2>' +
            '<ul class="theory-list">' +
              '<li><strong>Thời gian:</strong> 45 phút, tự động nộp bài khi hết giờ.</li>' +
              '<li><strong>Phần I (6,0 điểm):</strong> 24 câu trắc nghiệm nhiều lựa chọn (0,25 điểm/câu), lấy ngẫu nhiên đều 4 câu/bài từ 6 bài trong ngân hàng ' + MCQS.length + ' câu.</li>' +
              '<li><strong>Phần II (4,0 điểm):</strong> 4 câu Đúng/Sai, mỗi câu gồm 4 ý a, b, c, d lấy từ ngân hàng ' + TRUE_FALSE.length + ' câu (tối đa 1,0 điểm/câu; đúng 1 ý = 0,1đ, 2 ý = 0,25đ, 3 ý = 0,5đ, 4 ý = 1,0đ).</li>' +
              '<li>Các câu làm sai sau khi nộp bài sẽ tự động lưu vào mục <strong>Câu làm sai</strong> để bạn ôn lại.</li>' +
            '</ul>' +
            '<div style="margin-top:14px">' +
              '<button type="button" class="btn btn-primary" id="start-exam-btn">Bắt đầu làm đề mới (45 phút)</button>' +
            '</div>' +
          '</section>' +
          '<section class="card">' +
            '<h2 style="margin:0 0 10px;font-size:17px">Lịch sử các lần thi thử</h2>' +
            '<div class="table-scroll" style="margin:0">' +
              '<table class="data-table"><thead><tr><th>Lần</th><th>Thời điểm</th><th>Tổng điểm</th><th>Phần I</th><th>Phần II</th><th>Thời gian làm</th></tr></thead><tbody>' + histRows + '</tbody></table>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    if (ex.status === 'active') {
      var letters = ['A', 'B', 'C', 'D'];
      var answeredMcq = Object.keys(ex.mcqAnswers).length;
      var answeredTf = ex.tfs.filter(function (tf) {
        var m = ex.tfAnswers[tf.id] || {};
        return Object.keys(m).length === 4;
      }).length;
      var totalQ = ex.mcqs.length + ex.tfs.length;
      var answeredTotal = answeredMcq + answeredTf;

      var timerCls = 'timer-box' + (ex.remainingSec <= 60 ? ' danger' : (ex.remainingSec <= 300 ? ' warn' : ''));

      var part1Html = ex.mcqs.map(function (q, idx) {
        var sel = ex.mcqAnswers[q.id];
        var isFlag = Boolean(ex.flagged['m-' + q.id]);
        var opts = q.options.map(function (o, oi) {
          return (
            '<button type="button" class="opt-btn ' + (sel === oi ? 'selected' : '') + '" data-exam-mcq="' + q.id + ':' + oi + '">' +
              '<span class="opt-letter">' + letters[oi] + '.</span>' +
              '<span>' + formatTags(o) + '</span>' +
            '</button>'
          );
        }).join('');

        return (
          '<article class="q-card" id="ex-m-' + idx + '">' +
            '<div class="q-head">' +
              '<span class="q-meta">Phần I · Câu ' + (idx + 1) + '</span>' +
              '<button type="button" class="flag-btn ' + (isFlag ? 'flagged' : '') + '" data-exam-flag="m-' + q.id + '">' + (isFlag ? 'Đã đánh dấu' : 'Xem lại sau') + '</button>' +
            '</div>' +
            '<p class="q-prompt">' + formatTags(q.prompt) + '</p>' +
            (q.code ? '<pre class="q-code">' + escapeHtml(q.code) + '</pre>' : '') +
            '<div class="options-list">' + opts + '</div>' +
          '</article>'
        );
      }).join('');

      var part2Html = ex.tfs.map(function (tf, idx) {
        var ans = ex.tfAnswers[tf.id] || {};
        var isFlag = Boolean(ex.flagged['t-' + tf.id]);
        var rows = tf.statements.map(function (st) {
          var v = ans[st.key];
          return (
            '<tr>' +
              '<td><strong>' + st.key + ')</strong> ' + formatTags(st.text) + '</td>' +
              '<td class="tf-col-choice">' +
                '<div class="tf-toggle-group">' +
                  '<button type="button" class="tf-choice-btn ' + (v === true ? 'active' : '') + '" data-exam-tf="' + tf.id + ':' + st.key + ':1">Đúng</button>' +
                  '<button type="button" class="tf-choice-btn ' + (v === false ? 'active' : '') + '" data-exam-tf="' + tf.id + ':' + st.key + ':0">Sai</button>' +
                '</div>' +
              '</td>' +
            '</tr>'
          );
        }).join('');

        return (
          '<article class="q-card" id="ex-t-' + idx + '">' +
            '<div class="q-head">' +
              '<span class="q-meta">Phần II · Câu ' + (idx + 1) + ' (Đúng/Sai)</span>' +
              '<button type="button" class="flag-btn ' + (isFlag ? 'flagged' : '') + '" data-exam-flag="t-' + tf.id + '">' + (isFlag ? 'Đã đánh dấu' : 'Xem lại sau') + '</button>' +
            '</div>' +
            '<p class="q-prompt">' + formatTags(tf.stem) + '</p>' +
            (tf.code ? '<pre class="q-code">' + escapeHtml(tf.code) + '</pre>' : '') +
            '<div class="table-scroll" style="margin:6px 0">' +
              '<table class="tf-table"><thead><tr><th>Mệnh đề</th><th class="tf-col-choice">Lựa chọn</th></tr></thead><tbody>' + rows + '</tbody></table>' +
            '</div>' +
          '</article>'
        );
      }).join('');

      var pal1 = ex.mcqs.map(function (q, idx) {
        var cls = 'pal-btn' + (typeof ex.mcqAnswers[q.id] === 'number' ? ' answered' : '') + (ex.flagged['m-' + q.id] ? ' flagged' : '');
        return '<button type="button" class="' + cls + '" data-scroll-to="ex-m-' + idx + '">' + (idx + 1) + '</button>';
      }).join('');

      var pal2 = ex.tfs.map(function (tf, idx) {
        var done = Object.keys(ex.tfAnswers[tf.id] || {}).length === 4;
        var cls = 'pal-btn' + (done ? ' answered' : '') + (ex.flagged['t-' + tf.id] ? ' flagged' : '');
        return '<button type="button" class="' + cls + '" data-scroll-to="ex-t-' + idx + '">II.' + (idx + 1) + '</button>';
      }).join('');

      var mcqMaxDisplay = (ex.mcqs.length * 0.25).toFixed(1).replace('.', ',');
      var tfMaxDisplay = ex.tfs.length.toFixed(1).replace('.', ',');

      return (
        '<div class="page-wrap-wide">' +
          '<div class="exam-bar">' +
            '<div class="toolbar-group">' +
              '<div class="' + timerCls + '" id="exam-timer">' + formatDuration(ex.remainingSec) + '</div>' +
              '<span class="score-pill">Đã làm ' + answeredTotal + ' / ' + totalQ + ' câu</span>' +
            '</div>' +
            '<div class="toolbar-group">' +
              '<button type="button" class="btn btn-subtle btn-sm mobile-map-btn" id="toggle-exam-map-btn">Bảng câu hỏi</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="quit-exam-btn">Thoát đề</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="submit-exam-btn">Nộp bài</button>' +
            '</div>' +
          '</div>' +
          '<div class="palette-backdrop ' + (appState.examPaletteOpen ? 'open' : '') + '" id="palette-backdrop"></div>' +
          '<div class="exam-layout">' +
            '<div>' +
              '<h2 class="exam-section-title">Phần I. Trắc nghiệm nhiều lựa chọn (' + ex.mcqs.length + ' câu — ' + mcqMaxDisplay + ' điểm)</h2>' +
              part1Html +
              '<h2 class="exam-section-title" style="margin-top:20px">Phần II. Trắc nghiệm Đúng / Sai (' + ex.tfs.length + ' câu × 4 ý — ' + tfMaxDisplay + ' điểm)</h2>' +
              part2Html +
            '</div>' +
            '<aside class="exam-palette ' + (appState.examPaletteOpen ? 'open' : '') + '" id="exam-palette">' +
              '<div class="palette-head-mobile">' +
                '<strong>Bảng câu hỏi</strong>' +
                '<button type="button" class="btn btn-outline btn-sm" id="close-exam-map-btn">Đóng</button>' +
              '</div>' +
              '<div class="palette-title">Phiếu câu hỏi (Phần I · ' + ex.mcqs.length + ' câu)</div>' +
              '<div class="palette-grid">' + pal1 + '</div>' +
              '<div class="palette-title" style="margin-top:14px">Phần II (Đúng/Sai · ' + ex.tfs.length + ' câu)</div>' +
              '<div class="palette-grid palette-grid-tf">' + pal2 + '</div>' +
            '</aside>' +
          '</div>' +
        '</div>'
      );
    }

    var res = ex.result;
    var lessonRows = LESSONS.map(function (l) {
      var st = res.byLesson[l.id];
      var mcqStr = st.mcqRight + '/' + st.mcqTotal;
      var tfStr = st.tfTotal > 0 ? (st.tfRight + '/' + st.tfTotal + ' ý') : '—';
      var isWeak = (st.mcqTotal > 0 && st.mcqRight < st.mcqTotal) || (st.tfTotal > 0 && st.tfRight < st.tfTotal);
      return (
        '<tr>' +
          '<td><strong>' + escapeHtml(l.shortTitle) + '</strong> · ' + escapeHtml(l.title) + '</td>' +
          '<td>' + mcqStr + '</td>' +
          '<td>' + tfStr + '</td>' +
          '<td><span class="chip ' + (isWeak ? 'chip-err' : 'chip-ok') + '">' + (isWeak ? 'Cần ôn thêm' : 'Vững') + '</span></td>' +
        '</tr>'
      );
    }).join('');

    var onlyWrong = appState.examReviewFilter === 'wrong';
    var reviewPart1 = ex.mcqs.map(function (q, idx) {
      var chosen = ex.mcqAnswers[q.id];
      var isRight = chosen === q.answer;
      if (onlyWrong && isRight) return '';
      var letters = ['A', 'B', 'C', 'D'];
      var opts = q.options.map(function (opt, oi) {
        var cls = 'opt-btn';
        if (oi === q.answer) cls += ' correct';
        else if (oi === chosen) cls += ' wrong';
        return '<button type="button" class="' + cls + '" disabled><span class="opt-letter">' + letters[oi] + '.</span><span>' + formatTags(opt) + '</span></button>';
      }).join('');
      var statusTxt = typeof chosen !== 'number'
        ? 'Chưa chọn (Đáp án ' + letters[q.answer] + ').'
        : (isRight ? 'Chính xác.' : 'Chọn sai ' + letters[chosen] + ' (Đáp án ' + letters[q.answer] + ').');
      return (
        '<article class="q-card">' +
          '<div class="q-head"><span class="q-meta">Phần I · Câu ' + (idx + 1) + ' · ' + escapeHtml(findLesson(q.lessonId).shortTitle) + '</span></div>' +
          '<p class="q-prompt">' + formatTags(q.prompt) + '</p>' +
          (q.code ? '<pre class="q-code">' + escapeHtml(q.code) + '</pre>' : '') +
          '<div class="options-list">' + opts + '</div>' +
          '<div class="explain-box ' + (isRight ? 'ok' : 'err') + '"><strong>' + statusTxt + '</strong> ' + formatTags(q.explanation) + '</div>' +
        '</article>'
      );
    }).join('');

    var reviewPart2 = ex.tfs.map(function (tf, idx) {
      var ans = ex.tfAnswers[tf.id] || {};
      var rightCount = tf.statements.filter(function (st) { return ans[st.key] === st.answer; }).length;
      if (onlyWrong && rightCount === 4) return '';
      return renderTfCard(tf, idx + 1, ans, true, 'exam-review', '<span class="chip ' + (rightCount === 4 ? 'chip-ok' : 'chip-err') + '">' + OnTin.scoreTrueFalse(rightCount).toFixed(2) + ' điểm</span>');
    }).join('');

    return (
      '<div class="page-wrap">' +
        '<div class="result-hero">' +
          '<div>' +
            '<div class="muted-text">Kết quả bài thi thử</div>' +
            '<div class="result-score-big ' + (res.score >= 8.5 ? 'good' : '') + '">' + res.score.toFixed(2) + ' / 10 điểm</div>' +
            '<div class="muted-text small-text" style="margin-top:4px">Phần I: ' + res.mcqScore.toFixed(2) + '/' + (res.mcqMax || 6).toFixed(2) + ' (' + res.mcqCorrect + '/' + res.mcqTotal + ' câu) · Phần II: ' + res.tfScore.toFixed(2) + '/' + (res.tfMax || 4).toFixed(2) + ' · Thời gian: ' + formatDuration(res.spentSec) + '</div>' +
          '</div>' +
          '<div class="toolbar-group">' +
            '<button type="button" class="btn btn-outline" id="exam-go-mistakes-btn">Ôn câu làm sai</button>' +
            '<button type="button" class="btn btn-primary" id="start-exam-btn">Làm đề mới</button>' +
          '</div>' +
        '</div>' +
        '<section class="card">' +
          '<h2 style="margin:0 0 10px;font-size:17px">Phân tích kết quả theo từng bài</h2>' +
          '<div class="table-scroll" style="margin:0">' +
            '<table class="data-table"><thead><tr><th>Bài học</th><th>Phần I</th><th>Phần II</th><th>Đánh giá</th></tr></thead><tbody>' + lessonRows + '</tbody></table>' +
          '</div>' +
        '</section>' +
        '<div class="toolbar-row" style="margin-top:18px">' +
          '<h2 style="margin:0;font-size:17px">Xem lại đáp án và giải thích</h2>' +
          '<div class="segmented">' +
            '<button type="button" class="seg-btn ' + (!onlyWrong ? 'active' : '') + '" data-exam-review-filter="all">Tất cả câu</button>' +
            '<button type="button" class="seg-btn ' + (onlyWrong ? 'active' : '') + '" data-exam-review-filter="wrong">Chỉ xem câu sai</button>' +
          '</div>' +
        '</div>' +
        (reviewPart1 || reviewPart2
          ? reviewPart1 + reviewPart2
          : '<div class="empty-state"><h2>Không có câu nào sai</h2><p class="muted-text">Bạn đã đạt 10/10 trọn vẹn ở đề thi này.</p></div>') +
      '</div>'
    );
  }

  function renderMistakes() {
    var saved = Storage.load();
    var mcqIds = saved.mcqWrong.slice();
    Object.keys(appState.mistakeMcqSession).forEach(function (id) {
      if (mcqIds.indexOf(id) === -1) mcqIds.push(id);
    });
    var tfIds = saved.tfWrong.slice();
    Object.keys(appState.mistakeTfChecked).forEach(function (id) {
      if (tfIds.indexOf(id) === -1) tfIds.push(id);
    });

    var wrongMcqs = MCQS.filter(function (q) { return mcqIds.indexOf(q.id) !== -1; });
    var wrongTfs = TRUE_FALSE.filter(function (t) { return tfIds.indexOf(t.id) !== -1; });

    if (wrongMcqs.length === 0 && wrongTfs.length === 0) {
      return (
        '<div class="page-wrap">' +
          '<div class="page-head">' +
            '<div><h1>Câu làm sai</h1><p class="page-subtitle">Tự động gom mọi câu làm sai từ Trắc nghiệm và Thi thử để bạn ôn dứt điểm.</p></div>' +
          '</div>' +
          '<div class="empty-state">' +
            '<h2>Chưa có câu làm sai nào</h2>' +
            '<p class="muted-text" style="margin-bottom:14px">Làm thêm trắc nghiệm theo bài hoặc đề thi thử 45 phút để kiểm tra lại kiến thức.</p>' +
            '<div class="toolbar-group" style="justify-content:center">' +
              '<button type="button" class="btn btn-outline" data-dash-action="go-quiz">Vào luyện trắc nghiệm</button>' +
              '<button type="button" class="btn btn-primary" data-dash-action="go-exam">Làm đề thi thử</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    var groupsHtml = LESSONS.map(function (lesson) {
      var lMcqs = wrongMcqs.filter(function (q) { return q.lessonId === lesson.id; });
      var lTfs = wrongTfs.filter(function (t) { return t.lessonId === lesson.id; });
      if (lMcqs.length === 0 && lTfs.length === 0) return '';

      var mcqCards = lMcqs.map(function (q, idx) {
        var sel = appState.mistakeMcqSession[q.id];
        var cleared = typeof sel === 'number' && sel === q.answer;
        var extra = cleared
          ? '<span class="chip chip-ok">Đã đúng · Đã gỡ khỏi sổ lỗi</span>'
          : (typeof sel === 'number' ? '<button type="button" class="btn btn-outline btn-sm" data-mistake-retry="' + q.id + '">Chọn lại</button>' : '');
        return renderMcqCard(q, idx + 1, sel, 'mistake', extra);
      }).join('');

      var tfCards = lTfs.map(function (tf, idx) {
        var checked = Boolean(appState.mistakeTfChecked[tf.id]);
        var ch = appState.mistakeTfChoices[tf.id] || {};
        var fullOk = checked && tf.statements.every(function (st) { return ch[st.key] === st.answer; });
        var extra = fullOk ? '<span class="chip chip-ok">Đã đúng đủ 4/4 ý · Đã gỡ</span>' : '';
        return renderTfCard(tf, idx + 1, ch, checked, 'mistake', extra);
      }).join('');

      return (
        '<section style="margin-bottom:20px">' +
          '<h2 class="exam-section-title">' + escapeHtml(lesson.shortTitle + ': ' + lesson.title) + '</h2>' +
          mcqCards +
          tfCards +
        '</section>'
      );
    }).join('');

    var remainingCount = saved.mcqWrong.length + saved.tfWrong.length;
    return (
      '<div class="page-wrap">' +
        '<div class="page-head">' +
          '<div>' +
            '<h1>Câu làm sai</h1>' +
            '<p class="page-subtitle">Trả lời đúng lại câu hỏi để tự động gỡ khỏi danh sách cần ôn.</p>' +
          '</div>' +
          '<div class="toolbar-group">' +
            '<span class="score-pill">Còn lại: ' + remainingCount + ' câu</span>' +
            '<button type="button" class="btn btn-subtle btn-sm" id="mistakes-refresh-btn">Cập nhật danh sách</button>' +
          '</div>' +
        '</div>' +
        groupsHtml +
      '</div>'
    );
  }

  function render() {
    if (previewTimerId) {
      clearTimeout(previewTimerId);
      previewTimerId = null;
    }
    var main = document.getElementById('main-content');
    if (appState.view === 'dashboard') main.innerHTML = renderDashboard();
    else if (appState.view === 'theory') main.innerHTML = renderTheory();
    else if (appState.view === 'quiz') main.innerHTML = renderQuiz();
    else if (appState.view === 'practice') main.innerHTML = renderPractice();
    else if (appState.view === 'exam') main.innerHTML = renderExam();
    else if (appState.view === 'mistakes') main.innerHTML = renderMistakes();

    updateSidebarStats();
    bindViewEvents();

    if (appState.view === 'practice') {
      updateLabPreview(getActiveLabCode());
    }
  }

  function runCurrentLabCheck() {
    var lab = findLab(appState.labSelectedId);
    var editor = document.getElementById('code-editor');
    if (!lab || !editor) return;
    var code = editor.value;
    Storage.saveLabDraft(lab.id, code);
    var res = OnTin.gradeLab(lab, code);
    appState.labGradeResult[lab.id] = res;
    if (res.passed) Storage.markLabPassed(lab.id);
    render();
  }

  function bindViewEvents() {
    var main = document.getElementById('main-content');

    var quizFilterEl = document.getElementById('quiz-lesson-filter');
    if (quizFilterEl) {
      quizFilterEl.addEventListener('change', function () {
        appState.quizFilter = this.value;
        appState.quizOrder = [];
        render();
      });
    }

    var quizSearchEl = document.getElementById('quiz-search-input');
    if (quizSearchEl) {
      quizSearchEl.addEventListener('input', function () {
        var val = this.value;
        var pos = this.selectionStart;
        if (searchTimerId) clearTimeout(searchTimerId);
        searchTimerId = setTimeout(function () {
          appState.quizSearch = val;
          appState.quizOrder = [];
          render();
          var nextInput = document.getElementById('quiz-search-input');
          if (nextInput) {
            nextInput.focus();
            try { nextInput.setSelectionRange(pos, pos); } catch (_e) {}
          }
        }, 180);
      });
    }

    var toggleMapBtn = document.getElementById('toggle-exam-map-btn');
    if (toggleMapBtn) {
      toggleMapBtn.addEventListener('click', function () {
        setExamPaletteOpen(!appState.examPaletteOpen);
      });
    }
    var closeMapBtn = document.getElementById('close-exam-map-btn');
    if (closeMapBtn) {
      closeMapBtn.addEventListener('click', function () { setExamPaletteOpen(false); });
    }
    var palBd = document.getElementById('palette-backdrop');
    if (palBd) {
      palBd.addEventListener('click', function () { setExamPaletteOpen(false); });
    }

    var editor = document.getElementById('code-editor');
    if (editor) {
      editor.addEventListener('input', function () {
        var val = editor.value;
        if (appState.labSelectedId === 'sandbox') {
          appState.sandboxCode = val;
        } else {
          Storage.saveLabDraft(appState.labSelectedId, val);
        }
        if (previewTimerId) clearTimeout(previewTimerId);
        previewTimerId = setTimeout(function () {
          updateLabPreview(val);
        }, 250);
      });

      editor.addEventListener('keydown', function (e) {
        if (e.key === 'Tab') {
          e.preventDefault();
          var start = editor.selectionStart;
          var end = editor.selectionEnd;
          editor.value = editor.value.substring(0, start) + '  ' + editor.value.substring(end);
          editor.selectionStart = editor.selectionEnd = start + 2;
          editor.dispatchEvent(new Event('input'));
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          if (appState.labSelectedId !== 'sandbox') {
            e.preventDefault();
            runCurrentLabCheck();
          }
        }
      });
    }

    var toggleReadBtn = document.getElementById('toggle-read-btn');
    if (toggleReadBtn) {
      toggleReadBtn.addEventListener('click', function () {
        var saved = Storage.load();
        var already = saved.readLessons.indexOf(appState.theoryLessonId) !== -1;
        Storage.markLessonRead(appState.theoryLessonId, !already);
        render();
      });
    }

    var quizShuffleBtn = document.getElementById('quiz-shuffle-btn');
    if (quizShuffleBtn) {
      quizShuffleBtn.addEventListener('click', function () {
        var list = getFilteredQuizList();
        appState.quizOrder = shuffleArray(list.map(function (it) { return it.id; }));
        render();
      });
    }

    var quizResetBtn = document.getElementById('quiz-reset-btn');
    if (quizResetBtn) {
      quizResetBtn.addEventListener('click', function () {
        var list = getFilteredQuizList();
        list.forEach(function (it) {
          if (appState.quizType === 'mcq') delete appState.quizMcqAnswers[it.id];
          else {
            delete appState.quizTfChoices[it.id];
            delete appState.quizTfChecked[it.id];
          }
        });
        render();
      });
    }

    var labCheckBtn = document.getElementById('lab-check-btn');
    if (labCheckBtn) labCheckBtn.addEventListener('click', runCurrentLabCheck);

    var labHintBtn = document.getElementById('lab-hint-btn');
    if (labHintBtn) {
      labHintBtn.addEventListener('click', function () {
        var cur = appState.labHintCount[appState.labSelectedId] || 0;
        appState.labHintCount[appState.labSelectedId] = cur + 1;
        render();
      });
    }

    var labSolBtn = document.getElementById('lab-solution-btn');
    if (labSolBtn) {
      labSolBtn.addEventListener('click', function () {
        var lab = findLab(appState.labSelectedId);
        if (!lab) return;
        Storage.saveLabDraft(lab.id, lab.solutionCode);
        delete appState.labGradeResult[lab.id];
        render();
      });
    }

    var labResetBtn = document.getElementById('lab-reset-btn');
    if (labResetBtn) {
      labResetBtn.addEventListener('click', function () {
        var lab = findLab(appState.labSelectedId);
        if (!lab) return;
        Storage.saveLabDraft(lab.id, lab.starterCode);
        delete appState.labGradeResult[lab.id];
        render();
      });
    }

    var sandboxResetBtn = document.getElementById('sandbox-reset-btn');
    if (sandboxResetBtn) {
      sandboxResetBtn.addEventListener('click', function () {
        appState.sandboxCode = OnTin.SANDBOX_DEFAULT;
        render();
      });
    }

    var refreshPreviewBtn = document.getElementById('refresh-preview-btn');
    if (refreshPreviewBtn) {
      refreshPreviewBtn.addEventListener('click', function () {
        var ed = document.getElementById('code-editor');
        updateLabPreview(ed ? ed.value : getActiveLabCode());
      });
    }

    var startExamBtn = document.getElementById('start-exam-btn');
    if (startExamBtn) startExamBtn.addEventListener('click', startExam);

    var quitExamBtn = document.getElementById('quit-exam-btn');
    if (quitExamBtn) {
      quitExamBtn.addEventListener('click', function () {
        openConfirm('Thoát khỏi đề thi?', 'Bài làm hiện tại sẽ bị huỷ và không được lưu vào lịch sử.', 'Thoát đề', function () {
          stopExamTimer();
          appState.exam = null;
          render();
        });
      });
    }

    var submitExamBtn = document.getElementById('submit-exam-btn');
    if (submitExamBtn) {
      submitExamBtn.addEventListener('click', function () {
        var ex = appState.exam;
        if (!ex) return;
        var unansweredMcq = ex.mcqs.length - Object.keys(ex.mcqAnswers).length;
        var unansweredTf = ex.tfs.filter(function (tf) {
          return Object.keys(ex.tfAnswers[tf.id] || {}).length < 4;
        }).length;
        var msg = (unansweredMcq > 0 || unansweredTf > 0)
          ? 'Bạn vẫn còn ' + unansweredMcq + ' câu Phần I và ' + unansweredTf + ' câu Phần II chưa hoàn thành. Vẫn muốn nộp bài?'
          : 'Bạn đã hoàn thành toàn bộ câu hỏi. Xác nhận nộp bài để xem điểm?';
        openConfirm('Nộp bài thi thử?', msg, 'Nộp bài ngay', submitExam);
      });
    }

    var examGoMistakesBtn = document.getElementById('exam-go-mistakes-btn');
    if (examGoMistakesBtn) {
      examGoMistakesBtn.addEventListener('click', function () {
        appState.mistakeMcqSession = {};
        appState.mistakeTfChoices = {};
        appState.mistakeTfChecked = {};
        navigate('mistakes');
      });
    }

    var mistakesRefreshBtn = document.getElementById('mistakes-refresh-btn');
    if (mistakesRefreshBtn) {
      mistakesRefreshBtn.addEventListener('click', function () {
        appState.mistakeMcqSession = {};
        appState.mistakeTfChoices = {};
        appState.mistakeTfChecked = {};
        render();
      });
    }

    main.onclick = handleMainClick;
  }

  function handleMainClick(e) {
    var btn = e.target.closest('button');
    if (!btn) return;

    var dashAction = btn.getAttribute('data-dash-action');
    if (dashAction) {
      if (dashAction === 'go-exam') navigate('exam');
      else if (dashAction === 'go-quiz') navigate('quiz');
      else if (dashAction === 'go-mistakes') {
        appState.mistakeMcqSession = {};
        appState.mistakeTfChoices = {};
        appState.mistakeTfChecked = {};
        navigate('mistakes');
      } else if (dashAction.indexOf('go-theory:') === 0) {
        navigate('theory', { theoryLessonId: dashAction.slice(10) });
      } else if (dashAction.indexOf('go-lab:') === 0) {
        navigate('practice', { labSelectedId: dashAction.slice(7) });
      }
      return;
    }

    var dashTheory = btn.getAttribute('data-dash-theory');
    if (dashTheory) {
      navigate('theory', { theoryLessonId: dashTheory });
      return;
    }

    var dashQuiz = btn.getAttribute('data-dash-quiz');
    if (dashQuiz) {
      navigate('quiz', { quizFilter: dashQuiz, quizType: 'mcq' });
      return;
    }

    var dashLab = btn.getAttribute('data-dash-lab');
    if (dashLab) {
      var foundLab = LABS.find(function (lb) { return lb.lessonId === dashLab; });
      navigate('practice', { labSelectedId: foundLab ? foundLab.id : 'lab-7-1' });
      return;
    }

    var theoryTab = btn.getAttribute('data-theory-tab');
    if (theoryTab) {
      appState.theoryLessonId = theoryTab;
      render();
      window.scrollTo(0, 0);
      return;
    }

    var runSnippet = btn.getAttribute('data-run-snippet');
    if (runSnippet !== null) {
      var snippet = (appState._currentTheorySnippets || [])[Number(runSnippet)];
      if (typeof snippet === 'string') {
        navigate('practice', { sandboxCode: snippet });
      }
      return;
    }

    var theoryQuiz = btn.getAttribute('data-theory-quiz');
    if (theoryQuiz) {
      navigate('quiz', { quizFilter: theoryQuiz, quizType: 'mcq' });
      return;
    }

    var theoryLab = btn.getAttribute('data-theory-lab');
    if (theoryLab) {
      navigate('practice', { labSelectedId: theoryLab });
      return;
    }

    var quizType = btn.getAttribute('data-quiz-type');
    if (quizType) {
      appState.quizType = quizType;
      appState.quizOrder = [];
      render();
      return;
    }

    var quizOpt = btn.getAttribute('data-quiz-opt');
    if (quizOpt) {
      var parts = quizOpt.split(':');
      var qId = parts[0];
      var optIdx = Number(parts[1]);
      var qObj = MCQS.find(function (q) { return q.id === qId; });
      if (qObj) {
        appState.quizMcqAnswers[qId] = optIdx;
        Storage.recordMcq(qId, optIdx === qObj.answer);
        render();
      }
      return;
    }

    var quizTf = btn.getAttribute('data-quiz-tf');
    if (quizTf) {
      var tp = quizTf.split(':');
      if (!appState.quizTfChoices[tp[0]]) appState.quizTfChoices[tp[0]] = {};
      appState.quizTfChoices[tp[0]][tp[1]] = tp[2] === '1';
      render();
      return;
    }

    var quizTfCheck = btn.getAttribute('data-quiz-tf-check');
    if (quizTfCheck) {
      var tfObj = TRUE_FALSE.find(function (t) { return t.id === quizTfCheck; });
      if (tfObj) {
        appState.quizTfChecked[quizTfCheck] = true;
        var ch = appState.quizTfChoices[quizTfCheck] || {};
        var allOk = tfObj.statements.every(function (st) { return ch[st.key] === st.answer; });
        Storage.recordTf(quizTfCheck, allOk);
        render();
      }
      return;
    }

    var quizTfRetry = btn.getAttribute('data-quiz-tf-retry');
    if (quizTfRetry) {
      delete appState.quizTfChoices[quizTfRetry];
      delete appState.quizTfChecked[quizTfRetry];
      render();
      return;
    }

    var labSelect = btn.getAttribute('data-lab-select');
    if (labSelect) {
      appState.labSelectedId = labSelect;
      render();
      return;
    }

    var labMtab = btn.getAttribute('data-lab-mtab');
    if (labMtab) {
      appState.labMobileTab = labMtab;
      var wsEl = document.getElementById('practice-workspace');
      if (wsEl) wsEl.setAttribute('data-mobile-tab', labMtab);
      var mBtns = document.querySelectorAll('[data-lab-mtab]');
      for (var mi = 0; mi < mBtns.length; mi++) {
        mBtns[mi].classList.toggle('active', mBtns[mi].getAttribute('data-lab-mtab') === labMtab);
      }
      if (labMtab === 'preview') {
        var edNow = document.getElementById('code-editor');
        updateLabPreview(edNow ? edNow.value : getActiveLabCode());
      }
      return;
    }

    var insertSnippetIdx = btn.getAttribute('data-insert-snippet');
    if (insertSnippetIdx !== null) {
      var snipObj = (appState._quickSnippets || [])[Number(insertSnippetIdx)];
      var edEl = document.getElementById('code-editor');
      if (snipObj && edEl) {
        var sStart = edEl.selectionStart || 0;
        var sEnd = edEl.selectionEnd || 0;
        var before = edEl.value.substring(0, sStart);
        var after = edEl.value.substring(sEnd);
        edEl.value = before + snipObj.insert + after;
        var caret = sStart + snipObj.insert.length;
        edEl.focus();
        try { edEl.setSelectionRange(caret, caret); } catch (_e) {}
        edEl.dispatchEvent(new Event('input'));
      }
      return;
    }

    var examMcq = btn.getAttribute('data-exam-mcq');
    if (examMcq && appState.exam && appState.exam.status === 'active') {
      var ep = examMcq.split(':');
      appState.exam.mcqAnswers[ep[0]] = Number(ep[1]);
      render();
      return;
    }

    var examTf = btn.getAttribute('data-exam-tf');
    if (examTf && appState.exam && appState.exam.status === 'active') {
      var etp = examTf.split(':');
      if (!appState.exam.tfAnswers[etp[0]]) appState.exam.tfAnswers[etp[0]] = {};
      appState.exam.tfAnswers[etp[0]][etp[1]] = etp[2] === '1';
      render();
      return;
    }

    var examFlag = btn.getAttribute('data-exam-flag');
    if (examFlag && appState.exam && appState.exam.status === 'active') {
      appState.exam.flagged[examFlag] = !appState.exam.flagged[examFlag];
      render();
      return;
    }

    var scrollTo = btn.getAttribute('data-scroll-to');
    if (scrollTo) {
      setExamPaletteOpen(false);
      var target = document.getElementById(scrollTo);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    var examReviewFilter = btn.getAttribute('data-exam-review-filter');
    if (examReviewFilter) {
      appState.examReviewFilter = examReviewFilter;
      render();
      return;
    }

    var mistakeOpt = btn.getAttribute('data-mistake-opt');
    if (mistakeOpt) {
      var mp = mistakeOpt.split(':');
      var mq = MCQS.find(function (q) { return q.id === mp[0]; });
      if (mq) {
        var chosen = Number(mp[1]);
        appState.mistakeMcqSession[mq.id] = chosen;
        Storage.recordMcq(mq.id, chosen === mq.answer);
        render();
      }
      return;
    }

    var mistakeRetry = btn.getAttribute('data-mistake-retry');
    if (mistakeRetry) {
      delete appState.mistakeMcqSession[mistakeRetry];
      render();
      return;
    }

    var mistakeTf = btn.getAttribute('data-mistake-tf');
    if (mistakeTf) {
      var mtp = mistakeTf.split(':');
      if (!appState.mistakeTfChoices[mtp[0]]) appState.mistakeTfChoices[mtp[0]] = {};
      appState.mistakeTfChoices[mtp[0]][mtp[1]] = mtp[2] === '1';
      render();
      return;
    }

    var mistakeTfCheck = btn.getAttribute('data-mistake-tf-check');
    if (mistakeTfCheck) {
      var mtf = TRUE_FALSE.find(function (t) { return t.id === mistakeTfCheck; });
      if (mtf) {
        appState.mistakeTfChecked[mistakeTfCheck] = true;
        var mch = appState.mistakeTfChoices[mistakeTfCheck] || {};
        var mAllOk = mtf.statements.every(function (st) { return mch[st.key] === st.answer; });
        Storage.recordTf(mistakeTfCheck, mAllOk);
        render();
      }
      return;
    }

    var mistakeTfRetry = btn.getAttribute('data-mistake-tf-retry');
    if (mistakeTfRetry) {
      delete appState.mistakeTfChoices[mistakeTfRetry];
      delete appState.mistakeTfChecked[mistakeTfRetry];
      render();
    }
  }

  function setBackupStatus(text, isOk) {
    var box = document.getElementById('backup-status');
    box.textContent = text;
    box.className = 'backup-status ' + (isOk ? 'ok' : 'err');
  }

  function initGlobalEvents() {
    var navItems = document.querySelectorAll('.nav-item, .bottom-nav-item');
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].addEventListener('click', function () {
        var v = this.getAttribute('data-view');
        if (v === 'mistakes') {
          appState.mistakeMcqSession = {};
          appState.mistakeTfChoices = {};
          appState.mistakeTfChecked = {};
        }
        navigate(v);
      });
    }

    var collapseBtn = document.getElementById('sidebar-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', function () {
        var cur = Storage.loadPrefs();
        var updated = Storage.savePrefs({ sidebarCollapsed: !cur.sidebarCollapsed });
        applyAppearance(updated);
      });
    }

    var appearanceModal = document.getElementById('appearance-modal');
    function openAppearanceModal() {
      closeSidebar();
      applyAppearance(Storage.loadPrefs());
      appearanceModal.classList.remove('hidden');
    }
    function closeAppearanceModal() {
      appearanceModal.classList.add('hidden');
    }

    var openAppBtn = document.getElementById('open-appearance-btn');
    if (openAppBtn) openAppBtn.addEventListener('click', openAppearanceModal);
    var mobileThemeBtn = document.getElementById('mobile-theme-btn');
    if (mobileThemeBtn) mobileThemeBtn.addEventListener('click', openAppearanceModal);
    var closeAppBtn = document.getElementById('close-appearance-btn');
    if (closeAppBtn) closeAppBtn.addEventListener('click', closeAppearanceModal);
    appearanceModal.addEventListener('click', function (e) {
      if (e.target === appearanceModal) closeAppearanceModal();
    });

    var themeChoiceBtns = document.querySelectorAll('[data-theme-choice]');
    for (var ti = 0; ti < themeChoiceBtns.length; ti++) {
      themeChoiceBtns[ti].addEventListener('click', function () {
        var updated = Storage.savePrefs({ theme: this.getAttribute('data-theme-choice') });
        applyAppearance(updated);
      });
    }
    var fontChoiceBtns = document.querySelectorAll('[data-font-choice]');
    for (var fi = 0; fi < fontChoiceBtns.length; fi++) {
      fontChoiceBtns[fi].addEventListener('click', function () {
        var updated = Storage.savePrefs({ fontSize: this.getAttribute('data-font-choice') });
        applyAppearance(updated);
      });
    }

    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(prefers-color-scheme: dark)');
        var onSchemeChange = function () {
          var p = Storage.loadPrefs();
          if (p.theme === 'system') applyAppearance(p);
        };
        if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSchemeChange);
        else if (typeof mq.addListener === 'function') mq.addListener(onSchemeChange);
      } catch (_e) {}
    }

    document.getElementById('menu-toggle').addEventListener('click', function () {
      document.getElementById('sidebar').classList.toggle('open');
      document.getElementById('sidebar-backdrop').classList.toggle('open');
    });

    document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebar);

    var backupModal = document.getElementById('backup-modal');
    var resetBtn = document.getElementById('reset-progress-btn');

    function closeBackupModal() {
      backupModal.classList.add('hidden');
      appState.resetArmed = false;
      resetBtn.textContent = 'Xoá toàn bộ';
      document.getElementById('backup-status').classList.add('hidden');
    }

    document.getElementById('open-backup-btn').addEventListener('click', function () {
      closeSidebar();
      appState.resetArmed = false;
      resetBtn.textContent = 'Xoá toàn bộ';
      document.getElementById('backup-status').classList.add('hidden');
      backupModal.classList.remove('hidden');
    });

    document.getElementById('close-backup-btn').addEventListener('click', closeBackupModal);
    backupModal.addEventListener('click', function (e) {
      if (e.target === backupModal) closeBackupModal();
    });

    document.getElementById('export-backup-btn').addEventListener('click', function () {
      var json = Storage.exportJson();
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'ontin12-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupStatus('Đã tải tệp sao lưu ontin12-backup.json.', true);
    });

    document.getElementById('import-backup-input').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          Storage.importJson(String(reader.result || ''));
          setBackupStatus('Đã khôi phục tiến độ thành công.', true);
          render();
        } catch (err) {
          setBackupStatus(err.message || 'Không thể đọc tệp sao lưu.', false);
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    resetBtn.addEventListener('click', function () {
      if (!appState.resetArmed) {
        appState.resetArmed = true;
        resetBtn.textContent = 'Bấm lần nữa để xác nhận';
        return;
      }
      stopExamTimer();
      appState.exam = null;
      Storage.reset();
      appState.quizMcqAnswers = {};
      appState.quizTfChoices = {};
      appState.quizTfChecked = {};
      appState.labGradeResult = {};
      appState.mistakeMcqSession = {};
      appState.mistakeTfChoices = {};
      appState.mistakeTfChecked = {};
      appState.resetArmed = false;
      resetBtn.textContent = 'Xoá toàn bộ';
      setBackupStatus('Đã xoá toàn bộ dữ liệu học tập.', true);
      render();
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) syncExamClock();
    });

    document.getElementById('confirm-cancel-btn').addEventListener('click', closeConfirm);
    document.getElementById('confirm-ok-btn').addEventListener('click', function () {
      var cb = confirmCallback;
      closeConfirm();
      if (typeof cb === 'function') cb();
    });
    document.getElementById('confirm-modal').addEventListener('click', function (e) {
      if (e.target === this) closeConfirm();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!document.getElementById('confirm-modal').classList.contains('hidden')) closeConfirm();
        else if (!appearanceModal.classList.contains('hidden')) closeAppearanceModal();
        else if (!backupModal.classList.contains('hidden')) closeBackupModal();
        else if (appState.examPaletteOpen) setExamPaletteOpen(false);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyAppearance(Storage.loadPrefs());
    initGlobalEvents();
    render();
    if (OnTin.Presence && typeof OnTin.Presence.start === 'function') {
      OnTin.Presence.start(updatePresenceUi);
    }
  });
})();
