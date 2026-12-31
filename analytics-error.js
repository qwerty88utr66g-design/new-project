/* StudyOS Stage 6 — Analytics & Error Intelligence
 * Extends Stage 5 without changing its 160-day schedule or task records.
 */
(function () {
  'use strict';

  const S6_VERSION = '1.1.0';
  const S6_START = '2026-12-23';
  const S6_END = '2027-05-31';
  const S6_TRACKS = [
    { id: 'ioai', title: 'Python / IOAI', color: '#2D50D7' },
    { id: 'pwa', title: 'Independent PWA', color: '#173E31' },
    { id: 'data', title: 'Open-Data Blog', color: '#B88B65' },
    { id: 'club', title: 'IT/AI Club', color: '#8B72BB' },
    { id: 'math', title: 'Matematika', color: '#D6B84D' },
    { id: 'english', title: 'English', color: '#3F8A78' }
  ];
  const S6_STATUS = ['Open', 'Practicing', 'Ready for retest', 'Resolved'];
  const S6_TYPES = [
    ['concept', 'Tushuncha xatosi'], ['procedure', 'Jarayon / algoritm xatosi'],
    ['calculation', 'Hisoblash xatosi'], ['code', 'Kod / syntax xatosi'],
    ['careless', 'E’tiborsizlik'], ['time', 'Vaqt boshqaruvi'], ['other', 'Boshqa']
  ];
  const S6_PRIORITY = [['low', 'Past'], ['medium', 'O‘rta'], ['high', 'Yuqori']];
  const S6_PREVIOUS_HANDLE = handleAction;
  const S6_PREVIOUS_SCORE_TASK = scoreTask;
  let s6Period = 'all';
  let s6CustomFrom = S6_START;
  let s6CustomTo = selectedDate || S6_START;
  let s6ErrorFilters = { query: '', status: 'all', track: 'all', priority: 'all' };

  const s6Esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const s6Num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const s6Clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const s6MapTrack = value => {
    const v = String(value || '').toLowerCase();
    if (['ioai', 'python', 'python / ioai'].includes(v) || v.includes('python') || v.includes('ioai')) return 'ioai';
    if (v === 'pwa' || v.includes('pwa')) return 'pwa';
    if (v === 'data' || v.includes('data')) return 'data';
    if (v === 'club' || v.includes('club')) return 'club';
    if (v === 'math' || v.includes('matematika')) return 'math';
    if (v === 'english' || v.includes('english') || v.includes('writing')) return 'english';
    return 'english';
  };
  const s6DateAdd = (iso, amount) => {
    const d = dateObj(iso); d.setDate(d.getDate() + amount); return isoDate(d);
  };
  function s6TodayTashkent() {
    if (window.__STUDYOS_TEST_TODAY__ && /^\d{4}-\d{2}-\d{2}$/.test(window.__STUDYOS_TEST_TODAY__)) return window.__STUDYOS_TEST_TODAY__;
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = type => parts.find(p => p.type === type)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  }
  function s6LogDate() {
    const today = s6TodayTashkent();
    if (today < S6_START) return S6_START;
    if (today > S6_END) return S6_END;
    return today;
  }
  const s6TrackTitle = id => S6_TRACKS.find(t => t.id === id)?.title || id || 'Boshqa';
  let s6ErrorAsOf = S6_START;
  const s6ErrorTrack = e => e.trackId || s6MapTrack(e.subject || e.subjectTrack || '');
  const s6Status = task => (state.records?.[task.id]?.status || 'pending');
  const s6IsSkipped = task => ['skipped', 'cancelled'].includes(s6Status(task));
  const s6IsCompleted = task => s6Status(task) === 'completed';
  const s6Record = task => state.records?.[task.id] || {};

  function s6AllTasks() {
    const out = [], seen = new Set();
    for (const day of CAL) {
      if (engineModeInfo(day.date).mode === 'holiday_unplanned') continue;
      for (const raw of plannedTasks(day.date)) {
        if (!raw || !raw.id || seen.has(raw.id)) continue;
        seen.add(raw.id);
        const meta = state.taskMeta?.[raw.id] || {};
        const title = String(raw.title || '');
        const trackId = raw.category === 'Review' ? 'review' : (S6_TRACKS.some(t => t.id === (raw.trackId || raw.tracker || meta.trackId))
          ? (raw.trackId || raw.tracker || meta.trackId) : s6MapTrack(title + ' ' + raw.category));
        out.push({
          ...raw,
          trackId,
          topic: meta.topic || raw.topic || '',
          priority: meta.priority || raw.priority || 'normal',
          dueDate: meta.dueDate || raw.dueDate || raw.date
        });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || String(a.start || '').localeCompare(String(b.start || '')));
  }

  function s6NormalizeError(raw) {
    const e = raw && typeof raw === 'object' ? raw : {};
    const subject = String(e.subject || e.subjectTrack || 'Python / IOAI');
    const trackId = S6_TRACKS.some(t => t.id === e.trackId) ? e.trackId : s6MapTrack(subject);
    const status = S6_STATUS.includes(e.status) ? e.status : (e.status === 'Closed' ? 'Resolved' : 'Open');
    const topic = String(e.topic || 'Nomsiz xato').trim();
    const recurrenceKey = String(e.recurrenceKey || `${trackId}|${topic.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()}`);
    const attempts = Array.isArray(e.attempts) ? e.attempts.filter(a => a && ['passed', 'needs_practice'].includes(a.result)) : [];
    const occurrences = Array.isArray(e.occurrences) ? e.occurrences : [];
    return {
      ...e,
      id: String(e.id || `err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
      subject,
      trackId,
      topic,
      description: String(e.description || ''),
      cause: String(e.cause || ''),
      fix: String(e.fix || ''),
      errorType: S6_TYPES.some(x => x[0] === e.errorType) ? e.errorType : 'other',
      priority: S6_PRIORITY.some(x => x[0] === e.priority) ? e.priority : 'medium',
      status,
      createdDate: String(e.createdDate || (e.createdAt ? String(e.createdAt).slice(0, 10) : S6_START)),
      retest: String(e.retest || e.nextReviewAt || ''),
      relatedTaskId: String(e.relatedTaskId || e.taskId || ''),
      recurrenceKey,
      occurrenceCount: Math.max(1, Math.floor(s6Num(e.occurrenceCount) || 1), occurrences.length),
      occurrences,
      attempts,
      resolvedAt: e.resolvedAt || null,
      createdAt: e.createdAt || new Date().toISOString(),
      updatedAt: e.updatedAt || e.createdAt || new Date().toISOString(),
      reopenCount: Math.max(0, Math.floor(s6Num(e.reopenCount)))
    };
  }

  // Upgrade legacy Error Log entries in place; preserve all Stage 5 task data.
  state.errors = (Array.isArray(state.errors) ? state.errors : []).map(s6NormalizeError);
  state.analyticsMeta = { ...(state.analyticsMeta || {}), version: 1 };
  saveState();

  function s6ResolvePeriod() {
    const today = s6TodayTashkent();
    const selectedCap = selectedDate < today ? selectedDate : today;
    const endCap = selectedCap > S6_END ? S6_END : selectedCap;
    const hasStarted = endCap >= S6_START;
    if (!hasStarted) return { from: S6_START, to: S6_START, asOf: today, hasStarted: false };
    let from = S6_START, to = endCap;
    if (s6Period === 'last7') from = s6DateAdd(endCap, -6);
    if (s6Period === 'week') {
      const d = dateObj(endCap); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); from = isoDate(d);
    }
    if (s6Period === 'month') from = `${endCap.slice(0, 7)}-01`;
    if (s6Period === 'custom') {
      from = s6CustomFrom || S6_START;
      to = s6CustomTo || endCap;
      if (from < S6_START) from = S6_START;
      if (from > endCap) from = endCap;
      if (to < S6_START) to = S6_START;
      if (to > endCap) to = endCap;
      if (to < from) [from, to] = [to, from];
    }
    if (from < S6_START) from = S6_START;
    if (from > endCap) from = endCap;
    if (to > endCap) to = endCap;
    if (to < from) to = from;
    return { from, to, asOf: endCap, hasStarted: true };
  }

  function s6MakeDataset() {
    const range = s6ResolvePeriod();
    const all = s6AllTasks();
    const tasks = range.hasStarted ? all.filter(t => t.date >= range.from && t.date <= range.to && t.date <= range.asOf) : [];
    const eligible = tasks.filter(t => !s6IsSkipped(t));
    const completed = eligible.filter(s6IsCompleted);
    const validRatings = completed.map(t => ({ q: Number(s6Record(t).quality), u: Number(s6Record(t).usefulness) }))
      .filter(x => Number.isInteger(x.q) && x.q >= 1 && x.q <= 10 && Number.isInteger(x.u) && x.u >= 1 && x.u <= 10);
    const completion = eligible.length ? completed.length / eligible.length * 100 : null;
    const avgQ = validRatings.length ? validRatings.reduce((n, x) => n + x.q, 0) / validRatings.length : null;
    const avgU = validRatings.length ? validRatings.reduce((n, x) => n + x.u, 0) / validRatings.length : null;
    const overall = completion === null || avgQ === null || avgU === null ? null : 0.5 * completion + 0.3 * avgQ * 10 + 0.2 * avgU * 10;

    const focusByDate = {}, focusByTrack = {}, sessionByTask = new Map(), allSessionByTask = new Map();
    let sessionSeconds = 0, sessionCount = 0;
    const allFocusSessions = (state.focusSessions || []).filter(s => s && s.mode === 'focus');
    for (const s of allFocusSessions) {
      const sec = Math.max(0, Math.floor(s6Num(s.actualSeconds)));
      if (sec > 0 && s.taskId) allSessionByTask.set(s.taskId, (allSessionByTask.get(s.taskId) || 0) + sec);
    }
    for (const s of allFocusSessions) {
      if (!s.date || s.date < range.from || s.date > range.to || s.date > range.asOf) continue;
      const sec = Math.max(0, Math.floor(s6Num(s.actualSeconds)));
      if (!sec) continue;
      sessionSeconds += sec; sessionCount++;
      focusByDate[s.date] = (focusByDate[s.date] || 0) + sec;
      const tid = s.taskId || '';
      if (tid) sessionByTask.set(tid, (sessionByTask.get(tid) || 0) + sec);
      const tr = S6_TRACKS.some(t => t.id === s.trackId) ? s.trackId : (tid ? (tasks.find(t => t.id === tid)?.trackId || '') : '');
      if (tr) focusByTrack[tr] = (focusByTrack[tr] || 0) + sec;
    }
    let residualFocusSeconds = 0;
    for (const t of tasks) {
      const recordSeconds = Math.max(0, Math.floor(s6Num(s6Record(t).focusSeconds ?? s6Record(t).actualSeconds)));
      const residual = Math.max(0, recordSeconds - (allSessionByTask.get(t.id) || 0));
      if (residual) {
        residualFocusSeconds += residual;
        focusByDate[t.date] = (focusByDate[t.date] || 0) + residual;
        focusByTrack[t.trackId] = (focusByTrack[t.trackId] || 0) + residual;
      }
    }
    const totalFocusSeconds = sessionSeconds + residualFocusSeconds;
    const reportedRecords = completed.map(t => s6Record(t)).filter(r => r.actualMinutesSource === 'manual' && Number.isFinite(Number(r.actualMinutesReported)) && r.actualMinutesReported !== '');
    const reportedMinutes = reportedRecords.reduce((n, r) => n + Math.max(0, s6Num(r.actualMinutesReported)), 0);
    const plannedCompletedMinutes = completed.reduce((n, t) => n + Math.max(0, s6Num(t.minutes)), 0);

    const trackStats = S6_TRACKS.map(track => {
      const group = tasks.filter(t => t.trackId === track.id);
      const valid = group.filter(t => !s6IsSkipped(t));
      const done = valid.filter(s6IsCompleted);
      const ratings = done.map(t => ({ q: Number(s6Record(t).quality), u: Number(s6Record(t).usefulness) }))
        .filter(x => x.q >= 1 && x.q <= 10 && x.u >= 1 && x.u <= 10);
      const linkedErrors = state.errors.filter(e => s6ErrorTrack(e) === track.id);
      return {
        ...track, assigned: group.length, eligible: valid.length, completed: done.length,
        pct: valid.length ? done.length / valid.length * 100 : null,
        quality: ratings.length ? ratings.reduce((n, x) => n + x.q, 0) / ratings.length : null,
        usefulness: ratings.length ? ratings.reduce((n, x) => n + x.u, 0) / ratings.length : null,
        focusSeconds: focusByTrack[track.id] || 0,
        openErrors: linkedErrors.filter(e => e.status !== 'Resolved').length,
        errorCount: linkedErrors.length
      };
    });

    const qualityBuckets = [
      { label: '1–4 · Past', min: 1, max: 4, count: 0, color: '#c46a5c' },
      { label: '5–6 · O‘rtacha', min: 5, max: 6, count: 0, color: '#d8b85c' },
      { label: '7–8 · Yaxshi', min: 7, max: 8, count: 0, color: '#5d9b78' },
      { label: '9–10 · Juda yaxshi', min: 9, max: 10, count: 0, color: '#244f3d' }
    ];
    for (const x of validRatings) { const bucket = qualityBuckets.find(b => x.q >= b.min && x.q <= b.max); if (bucket) bucket.count++; }

    const byDate = new Map();
    for (const t of tasks) {
      if (!byDate.has(t.date)) byDate.set(t.date, { date: t.date, total: 0, completed: 0, focusSeconds: 0, qualityTotal: 0, qualityCount: 0 });
      const row = byDate.get(t.date);
      if (!s6IsSkipped(t)) row.total++;
      if (s6IsCompleted(t) && !s6IsSkipped(t)) {
        row.completed++;
        const q = Number(s6Record(t).quality);
        if (q >= 1 && q <= 10) { row.qualityTotal += q; row.qualityCount++; }
      }
    }
    for (const [date, seconds] of Object.entries(focusByDate)) {
      if (!byDate.has(date)) byDate.set(date, { date, total: 0, completed: 0, focusSeconds: 0, qualityTotal: 0, qualityCount: 0 });
      byDate.get(date).focusSeconds = seconds;
    }
    const daily = [...byDate.values()].filter(x => x.date >= range.from && x.date <= range.to).sort((a, b) => a.date.localeCompare(b.date));

    // Streaks are consecutive planned study days; locked holidays and future dates never break them.
    let currentStreak = 0, bestStreak = 0, rolling = 0, plannedDays = 0, activeDays = 0;
    for (const row of CAL) {
      if (row.date < range.from || row.date > range.to || row.date > range.asOf) continue;
      if (engineModeInfo(row.date).mode === 'holiday_unplanned') continue;
      const dayTasks = all.filter(t => t.date === row.date);
      if (!dayTasks.length) continue;
      plannedDays++;
      const didComplete = dayTasks.some(t => s6IsCompleted(t));
      if (didComplete) { activeDays++; rolling++; bestStreak = Math.max(bestStreak, rolling); }
      else rolling = 0;
    }
    // Current streak is calculated backwards through planned days only.
    for (let i = CAL.length - 1; i >= 0; i--) {
      const day = CAL[i];
      if (day.date > range.asOf || day.date > range.to || day.date < range.from) continue;
      if (engineModeInfo(day.date).mode === 'holiday_unplanned') continue;
      const dayTasks = all.filter(t => t.date === day.date);
      if (!dayTasks.length) continue;
      if (dayTasks.some(t => s6IsCompleted(t))) currentStreak++;
      else break;
    }

    return {
      range, all, tasks, eligible, completed, completion, avgQ, avgU, overall,
      sessionSeconds, sessionCount, residualFocusSeconds, totalFocusSeconds,
      reportedMinutes, plannedCompletedMinutes, trackStats, qualityBuckets,
      daily, currentStreak, bestStreak, plannedDays, activeDays, validRatingCount: validRatings.length,
      avgDayCompletion: plannedDays ? activeDays / plannedDays * 100 : null
    };
  }

  function s6FmtPct(value) { return value == null ? '—' : `${Math.round(value)}%`; }
  function s6FmtScore(value) { return value == null ? '—' : `${value.toFixed(1)}/10`; }
  function s6Metric(label, value, foot, accent = '') {
    return `<article class="card metric-large s6-metric ${accent}"><div class="metric-label">${label}</div><div class="metric-value num">${value}</div><div class="metric-foot">${foot}</div></article>`;
  }
  function s6SvgTrend(daily) {
    const data = daily.filter(x => x.total > 0);
    if (!data.length) return '<div class="s6-empty-chart">Tanlangan davrda tahlil uchun rejalashtirilgan kun yo‘q.</div>';
    const weekMap = new Map();
    for (const row of data) {
      const start = weekKey(row.date);
      if (!weekMap.has(start)) weekMap.set(start, { label: start, total: 0, done: 0, focus: 0 });
      const group = weekMap.get(start);
      group.total += row.total; group.done += row.completed; group.focus += row.focusSeconds;
    }
    const groups = [...weekMap.values()].map(group => ({ ...group, pct: group.total ? group.done / group.total * 100 : 0 }));
    const w = Math.max(560, groups.length * 66), h = 190, plotTop = 18, plotHeight = 116, plotBottom = plotTop + plotHeight;
    const bars = groups.map((g, i) => {
      const x = 38 + i * 66, barH = Math.max(2, g.pct / 100 * plotHeight), y = plotBottom - barH;
      return `<g><rect x="${x}" y="${y}" width="34" height="${barH}" rx="6" fill="#2850d7" opacity=".86"><title>${g.label}: ${g.done}/${g.total} · ${Math.round(g.pct)}%</title></rect><text x="${x + 17}" y="${plotBottom + 22}" text-anchor="middle" font-size="10" fill="#777">${s6Esc(g.label)}</text><text x="${x + 17}" y="${Math.max(11, y - 5)}" text-anchor="middle" font-size="9" fill="#333">${Math.round(g.pct)}%</text></g>`;
    }).join('');
    return `<div class="s6-chart-scroll"><svg class="s6-trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Haftalik bajarilish foizi"><line x1="24" y1="${plotBottom}" x2="${w - 14}" y2="${plotBottom}" stroke="#d9d7d1"/><line x1="24" y1="${plotTop}" x2="${w - 14}" y2="${plotTop}" stroke="#eee" stroke-dasharray="3 4"/><text x="5" y="${plotTop + 4}" font-size="9" fill="#777">100%</text><text x="8" y="${plotBottom + 3}" font-size="9" fill="#777">0%</text>${bars}</svg></div>`;
  }
  function s6MonthlyChart(daily) {
    const map = new Map();
    for (const row of daily) {
      const key = row.date.slice(0, 7);
      if (!map.has(key)) map.set(key, { key, total: 0, completed: 0, focus: 0 });
      const item = map.get(key); item.total += row.total; item.completed += row.completed; item.focus += row.focusSeconds;
    }
    if (!map.size) return '<div class="s6-empty-chart">Oylik natija ko‘rsatish uchun hali qayd yo‘q.</div>';
    return `<div class="s6-monthly-chart">${[...map.values()].map(item => {
      const pct = item.total ? item.completed / item.total * 100 : 0;
      const month = MONTHS[Number(item.key.slice(5, 7)) - 1];
      return `<div class="s6-month-column"><div class="s6-month-value">${Math.round(pct)}%</div><div class="s6-month-bar-bg"><span style="height:${pct}%"></span></div><b>${s6Esc(month.slice(0, 3))}</b><small>${item.completed}/${item.total} · ${durationLabel(Math.round(item.focus / 60))}</small></div>`;
    }).join('')}</div>`;
  }

  function s6Heatmap(dataset) {
    const tasksByDate = new Map();
    for (const t of dataset.all) { if (!tasksByDate.has(t.date)) tasksByDate.set(t.date, []); tasksByDate.get(t.date).push(t); }
    return CAL.map(row => {
      const date = row.date, holiday = engineModeInfo(date).mode === 'holiday_unplanned';
      const future = date > dataset.range.asOf;
      const dayTasks = tasksByDate.get(date) || [];
      const eligible = dayTasks.filter(t => !s6IsSkipped(t));
      const done = eligible.filter(s6IsCompleted).length;
      const pct = eligible.length ? done / eligible.length : 0;
      let level = 0;
      if (done) level = pct >= .8 ? 4 : pct >= .6 ? 3 : pct >= .35 ? 2 : 1;
      const cls = holiday ? 's6-heat-holiday' : future ? 's6-heat-future' : dayTasks.length ? `s6-heat-${level}` : 's6-heat-empty';
      const tip = holiday ? `${fmtDate(date)} · Rejasiz dam olish` : future ? `${fmtDate(date)} · Hali kelmagan` : `${fmtDate(date)} · ${done}/${eligible.length} bajarilgan · ${Math.round(pct * 100)}%`;
      return `<button type="button" class="s6-heat-cell ${cls} ${date === selectedDate ? 'is-selected' : ''}" data-action="s6-heat-select" data-date="${date}" title="${s6Esc(tip)}" aria-label="${s6Esc(tip)}" ${future || holiday ? 'disabled' : ''}></button>`;
    }).join('');
  }

  function s6SubjectOptions(selected) {
    return S6_TRACKS.map(t => `<option value="${t.id}" ${t.id === selected ? 'selected' : ''}>${s6Esc(t.title)}</option>`).join('');
  }
  function s6NextRetest(from, days) {
    let date = from;
    for (let i = 0; i < 30; i++) {
      date = s6DateAdd(date, 1);
      if (date > S6_END) return S6_END;
      if (date !== '2026-12-31') { days--; if (days <= 0) return date; }
    }
    return S6_END;
  }
  function s6ErrorGroups(errors) {
    const map = new Map();
    for (const e of errors) map.set(e.recurrenceKey, (map.get(e.recurrenceKey) || 0) + Math.max(1, Math.floor(s6Num(e.occurrenceCount) || 1)));
    return map;
  }
  let s6TaskIndex = new Map();
  function s6ErrorCard(e, groupCount) {
    const attempts = e.attempts || [];
    const latest = attempts[0];
    const statusClass = e.status.toLowerCase().replace(/[^a-z]+/g, '-');
    const overdue = e.status !== 'Resolved' && e.retest && e.retest < s6ErrorAsOf;
    const dueToday = e.status !== 'Resolved' && e.retest === s6ErrorAsOf;
    const related = e.relatedTaskId ? (s6TaskIndex.get(e.relatedTaskId)?.title || 'Bog‘langan vazifa topilmadi') : '';
    const severity = ({ low: 'Past', medium: 'O‘rta', high: 'Yuqori' })[e.priority] || 'O‘rta';
    const type = S6_TYPES.find(x => x[0] === e.errorType)?.[1] || 'Boshqa';
    const controls = e.status === 'Resolved'
      ? `<button class="btn btn-sm" data-action="s6-reopen-error" data-id="${s6Esc(e.id)}">Qayta ochish</button>`
      : `<button class="btn btn-sm" data-action="s6-set-error-status" data-status="Practicing" data-id="${s6Esc(e.id)}">Mashq qilinyapti</button><button class="btn btn-sm" data-action="s6-set-error-status" data-status="Ready for retest" data-id="${s6Esc(e.id)}">Retestga tayyor</button><button class="btn btn-sm btn-dark" data-action="s6-retest" data-id="${s6Esc(e.id)}">Retest natijasi</button>`;
    return `<article class="s6-error-card" data-s6-error data-id="${s6Esc(e.id)}" data-status="${s6Esc(e.status)}" data-track="${s6Esc(e.trackId)}" data-priority="${s6Esc(e.priority)}" data-search="${s6Esc([e.topic,e.description,e.cause,e.fix,e.subject,e.trackId].join(' ').toLowerCase())}"><div class="s6-error-head"><div class="s6-error-main"><div class="s6-error-tags"><span class="s6-status-chip ${statusClass}">${s6Esc(e.status)}</span><span class="s6-priority-chip ${e.priority}">${severity} ta’sir</span>${overdue ? '<span class="s6-due-chip overdue">Muddati o‘tgan</span>' : dueToday ? '<span class="s6-due-chip today">Bugun retest</span>' : ''}${groupCount > 1 ? `<span class="s6-repeat-chip">Takroriy mavzu · ${groupCount} qayd</span>` : ''}</div><h3>${s6Esc(e.topic)}</h3><div class="s6-error-subject">${s6Esc(s6TrackTitle(e.trackId))} · ${s6Esc(type)} · ${fmtDate(e.createdDate)}</div></div><span class="s6-error-count">${String(e.occurrenceCount || 1).padStart(2, '0')}</span></div><p class="s6-error-description">${s6Esc(e.description)}</p><div class="s6-error-detail-grid"><div><span>Asosiy sabab</span><p>${s6Esc(e.cause || 'Hali tahlil qilinmagan')}</p></div><div><span>Tuzatish qoidasi</span><p>${s6Esc(e.fix || 'Hali yozilmagan')}</p></div></div>${related ? `<div class="s6-related-task">Bog‘langan vazifa: <b>${s6Esc(related)}</b></div>` : ''}<div class="s6-error-footer"><div><span>Keyingi retest</span><b>${e.retest ? fmtDate(e.retest) : 'Belgilanmagan'}</b><small>${attempts.length} ta retest · ${latest ? (latest.result === 'passed' ? 'Oxirgi natija: muvaffaqiyatli' : 'Oxirgi natija: qayta mashq') : 'Hali retest yo‘q'}</small></div><div class="s6-error-actions">${controls}<button class="btn btn-sm" data-action="s6-edit-error" data-id="${s6Esc(e.id)}">Tahrirlash</button><button class="btn btn-sm btn-ghost" data-action="s6-delete-error" data-id="${s6Esc(e.id)}">O‘chirish</button></div></div></article>`;
  }

  function s6RenderErrors() {
    s6ErrorAsOf = s6LogDate();
    const errors = [...state.errors].sort((a, b) => (a.retest || '9999').localeCompare(b.retest || '9999') || b.createdDate.localeCompare(a.createdDate));
    const open = errors.filter(e => e.status !== 'Resolved');
    const resolved = errors.filter(e => e.status === 'Resolved');
    const due = open.filter(e => e.retest && e.retest <= s6ErrorAsOf);
    const overdue = open.filter(e => e.retest && e.retest < s6ErrorAsOf);
    const groups = s6ErrorGroups(errors);
    s6TaskIndex = new Map(s6AllTasks().map(t => [t.id, t]));
    const options = `<option value="all">Barcha yo‘nalishlar</option>${S6_TRACKS.map(t => `<option value="${t.id}" ${s6ErrorFilters.track === t.id ? 'selected' : ''}>${s6Esc(t.title)}</option>`).join('')}`;
    const statuses = `<option value="all">Barcha statuslar</option>${S6_STATUS.map(s => `<option value="${s}" ${s6ErrorFilters.status === s ? 'selected' : ''}>${s6Esc(s)}</option>`).join('')}`;
    const priorities = `<option value="all">Barcha ta’sir darajalari</option>${S6_PRIORITY.map(([v, l]) => `<option value="${v}" ${s6ErrorFilters.priority === v ? 'selected' : ''}>${l}</option>`).join('')}`;
    return `${pageHead('06', 'Error Log & Retest System', 'Xatoni yozish bilan cheklanma: sababini aniqlash, mashq qilish, qayta testdan o‘tish va natijani isbotlash.', '<button class="btn btn-dark" data-action="s6-add-error">＋ Xato qayd etish</button>')}
      <div class="grid grid-4 s6-error-kpis">${s6Metric('Jami yozuv', errors.length, 'Barcha saqlangan xatolar')}${s6Metric('Ochiq', open.length, 'Tuzatish jarayonida')}${s6Metric('Retest muddati', due.length, `${overdue.length} ta kechikkan`)}${s6Metric('Yopilgan', resolved.length, 'Retestdan muvaffaqiyatli o‘tgan')}</div>
      <section class="card card-pad s6-error-toolbar"><div class="field"><label for="s6ErrorSearch">Qidirish</label><input id="s6ErrorSearch" value="${s6Esc(s6ErrorFilters.query)}" placeholder="Mavzu, sabab yoki xato tavsifi..."></div><div class="field"><label for="s6ErrorTrack">Yo‘nalish</label><select id="s6ErrorTrack">${options}</select></div><div class="field"><label for="s6ErrorStatus">Holat</label><select id="s6ErrorStatus">${statuses}</select></div><div class="field"><label for="s6ErrorPriority">Ta’sir</label><select id="s6ErrorPriority">${priorities}</select></div></section>
      <div class="s6-error-toolbar-bottom"><span id="s6ErrorCount">${errors.length} ta yozuv</span><div><button class="btn btn-sm" data-action="s6-export-errors">Error Log CSV ↗</button><button class="btn btn-sm" data-action="s6-reset-error-filters">Filtrni tozalash</button></div></div>
      <div id="s6ErrorList" class="s6-error-list">${errors.map(e => s6ErrorCard(e, groups.get(e.recurrenceKey) || 1)).join('') || '<div class="s6-empty card card-pad">Hozircha xato qayd etilmagan. Biror xato uchrasa, mavzu, sabab va tuzatish bilan yozib bor.</div>'}</div>
      <section class="card card-pad s6-error-method"><div class="eyebrow">ERROR-TO-MASTERY LOOP</div><div class="s6-method-steps"><span><b>01</b> Qayd etish</span><i>→</i><span><b>02</b> Sababni topish</span><i>→</i><span><b>03</b> Mashq qilish</span><i>→</i><span><b>04</b> Retest</span><i>→</i><span><b>05</b> Tasdiqlash</span></div><p class="s6-small-note">Xato faqat “Resolved” deb belgilash bilan yopilmaydi. Retest natijasini qayd qilish va muvaffaqiyatli deb tasdiqlash kerak.</p></section>`;
  }

  function s6OpenErrorModal(id = '') {
    const e = state.errors.find(x => x.id === id);
    const edit = !!e;
    const trackId = e?.trackId || 'ioai';
    const allTasks = s6AllTasks().filter(t => t.date <= s6LogDate());
    const relatedOptions = `<option value="">Bog‘lanmagan</option>${allTasks.map(t => `<option value="${s6Esc(t.id)}" ${t.id === e?.relatedTaskId ? 'selected' : ''}>${fmtDate(t.date, false)} · ${s6Esc(t.title.slice(0, 70))}</option>`).join('')}`;
    const typeOptions = S6_TYPES.map(([v, l]) => `<option value="${v}" ${v === (e?.errorType || 'concept') ? 'selected' : ''}>${l}</option>`).join('');
    const priorityOptions = S6_PRIORITY.map(([v, l]) => `<option value="${v}" ${v === (e?.priority || 'medium') ? 'selected' : ''}>${l}</option>`).join('');
    const defaultErrorDate = e?.createdDate || (selectedDate <= s6LogDate() ? selectedDate : s6LogDate());
    const defaultRetest = e?.retest || s6NextRetest(s6LogDate(), 1);
    openModal(`<div class="modal-top"><div><div class="eyebrow">ERROR LOG / ${edit ? 'EDIT ENTRY' : 'NEW ENTRY'}</div><h2 id="modalTitle">${edit ? 'Xato yozuvini tahrirlash' : 'Yangi xatoni qayd etish'}</h2><div class="small muted">Xato sanasi: ${fmtDate(defaultErrorDate)}</div></div><button class="modal-close" data-action="close-modal" aria-label="Yopish">×</button></div>
      <div class="field"><label for="s6ErrDate">Xato sodir bo‘lgan sana *</label><input id="s6ErrDate" type="date" min="${S6_START}" max="${s6LogDate()}" value="${s6Esc(defaultErrorDate)}" required><small class="s6-field-help">Kelajak sanasi va 31-dekabr (rejasiz dam olish kuni) tanlanmaydi.</small></div>
      <div class="field"><label for="s6ErrTrack">Yo‘nalish *</label><select id="s6ErrTrack">${s6SubjectOptions(trackId)}</select></div>
      <div class="grid grid-2"><div class="field"><label for="s6ErrType">Xato turi *</label><select id="s6ErrType">${typeOptions}</select></div><div class="field"><label for="s6ErrPriority">Ta’sir darajasi</label><select id="s6ErrPriority">${priorityOptions}</select></div></div>
      <div class="field"><label for="s6ErrTopic">Mavzu *</label><input id="s6ErrTopic" maxlength="100" required value="${s6Esc(e?.topic || '')}" placeholder="Masalan: Python for-loop chegarasi"></div>
      <div class="field"><label for="s6ErrDescription">Xato tavsifi * <small>(kamida 10 belgi)</small></label><textarea id="s6ErrDescription" maxlength="1200" required placeholder="Nima noto‘g‘ri bajarildi yoki qaysi savolga noto‘g‘ri javob berildi?">${s6Esc(e?.description || '')}</textarea></div>
      <div class="field"><label for="s6ErrCause">Asosiy sabab *</label><textarea id="s6ErrCause" maxlength="700" required placeholder="Nega bu xato yuz berdi? Qaysi tushuncha yetishmadi?">${s6Esc(e?.cause || '')}</textarea></div>
      <div class="field"><label for="s6ErrFix">Tuzatish qoidasi / keyingi harakat *</label><textarea id="s6ErrFix" maxlength="700" required placeholder="Xatoni qanday tuzatasan? Qanday mashq bilan mustahkamlaysan?">${s6Esc(e?.fix || '')}</textarea></div>
      <div class="grid grid-2"><div class="field"><label for="s6ErrRetest">Keyingi retest sanasi *</label><input id="s6ErrRetest" type="date" min="${edit ? S6_START : s6LogDate()}" max="${S6_END}" value="${s6Esc(defaultRetest)}" required><small class="s6-field-help">31-dekabr dam olish kuni — retest uchun tanlanmaydi.</small></div><div class="field"><label for="s6ErrRelated">Bog‘langan vazifa</label><select id="s6ErrRelated">${relatedOptions}</select></div></div>
      <div class="modal-actions"><button class="btn" data-action="close-modal">Bekor qilish</button><button class="btn btn-dark" data-action="s6-save-error" data-id="${s6Esc(id)}">${edit ? 'O‘zgarishlarni saqlash' : 'Xatoni saqlash'}</button></div>`);
  }

  function s6SaveError(id) {
    const trackId = document.getElementById('s6ErrTrack')?.value;
    const errorDate = document.getElementById('s6ErrDate')?.value || '';
    const topic = document.getElementById('s6ErrTopic')?.value.trim() || '';
    const description = document.getElementById('s6ErrDescription')?.value.trim() || '';
    const cause = document.getElementById('s6ErrCause')?.value.trim() || '';
    const fix = document.getElementById('s6ErrFix')?.value.trim() || '';
    const retest = document.getElementById('s6ErrRetest')?.value || '';
    const errorType = document.getElementById('s6ErrType')?.value || 'other';
    const priority = document.getElementById('s6ErrPriority')?.value || 'medium';
    const relatedTaskId = document.getElementById('s6ErrRelated')?.value || '';
    if (!S6_TRACKS.some(t => t.id === trackId) || !errorDate || topic.length < 3 || description.length < 10 || cause.length < 5 || fix.length < 5) {
      toast('Majburiy maydonlarni to‘liq va mazmunli to‘ldir.'); return;
    }
    if (errorDate < S6_START || errorDate > s6LogDate() || errorDate === '2026-12-31' || engineModeInfo(errorDate).mode === 'holiday_unplanned') { toast('Xato sanasi reja oralig‘idagi o‘tilgan, rejalashtirilgan kun bo‘lishi kerak.'); return; }
    if ((!id && retest < s6LogDate()) || retest < S6_START || retest > S6_END || retest === '2026-12-31') { toast('Yangi xato uchun retest bugun yoki keyinroq, 31-dekabrdan tashqari sana bo‘lishi kerak.'); return; }
    if (relatedTaskId && !s6AllTasks().some(t => t.id === relatedTaskId)) { toast('Bog‘langan vazifa topilmadi.'); return; }
    const recurrenceKey = `${trackId}|${topic.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()}`;
    const now = new Date().toISOString();
    if (id) {
      const old = state.errors.find(x => x.id === id);
      if (!old) { toast('Xato yozuvi topilmadi.'); return; }
      Object.assign(old, { subject: s6TrackTitle(trackId), trackId, topic, description, cause, fix, retest, errorType, priority, relatedTaskId, recurrenceKey, createdDate: errorDate, updatedAt: now });
    } else {
      const repeated = state.errors.find(x => x.recurrenceKey === recurrenceKey);
      if (repeated) {
        if (!Array.isArray(repeated.occurrences)) repeated.occurrences = [];
        if (!repeated.occurrences.length) repeated.occurrences.push({ date: repeated.createdDate || errorDate, description: repeated.description || '', createdAt: repeated.createdAt || now, legacy: true });
        repeated.occurrences.push({ date: errorDate, description, createdAt: now });
        repeated.occurrenceCount = Math.max(1, Math.floor(s6Num(repeated.occurrenceCount) || 1)) + 1;
        repeated.subject = s6TrackTitle(trackId); repeated.trackId = trackId; repeated.topic = topic;
        repeated.description = description; repeated.cause = cause; repeated.fix = fix;
        repeated.retest = retest; repeated.errorType = errorType; repeated.priority = priority;
        repeated.relatedTaskId = relatedTaskId;
        const wasResolved = repeated.status === 'Resolved';
        repeated.status = 'Open'; repeated.resolvedAt = null;
        repeated.reopenCount = (repeated.reopenCount || 0) + (wasResolved ? 1 : 0);
        repeated.updatedAt = now;
      } else {
        state.errors.unshift({
          id: `s6err-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          subject: s6TrackTitle(trackId), trackId, topic, description, cause, fix, retest,
          errorType, priority, relatedTaskId, recurrenceKey, occurrenceCount: 1,
          occurrences: [{ date: errorDate, description, createdAt: now }], attempts: [],
          status: 'Open', createdDate: errorDate, createdAt: now, updatedAt: now,
          resolvedAt: null, reopenCount: 0
        });
      }
    }
    state.errors = state.errors.map(s6NormalizeError);
    saveState(); closeModal(); render(); toast(id ? 'Error Log yangilandi.' : 'Xato Error Log’ga saqlandi.');
  }

  function s6OpenRetestModal(id) {
    const e = state.errors.find(x => x.id === id);
    if (!e) { toast('Xato yozuvi topilmadi.'); return; }
    openModal(`<div class="modal-top"><div><div class="eyebrow">ERROR LOG / RETEST</div><h2 id="modalTitle">Qayta test natijasi</h2><div class="small muted">${s6Esc(e.topic)} · ${s6Esc(s6TrackTitle(e.trackId))}</div></div><button class="modal-close" data-action="close-modal">×</button></div>
      <div class="notice">Avval xatoni qayta bajarmasdan yoki tushuntirmasdan “Muvaffaqiyatli” deb belgilama. Natija uchun qisqa dalil yoz.</div>
      <div class="field"><label for="s6RetestResult">Natija *</label><select id="s6RetestResult"><option value="passed">Muvaffaqiyatli — xatoni mustaqil tuzatdim</option><option value="needs_practice">Hali xato bor — qo‘shimcha mashq kerak</option></select></div>
      <div class="field"><label for="s6RetestScore">Ball (ixtiyoriy, 0–100)</label><input type="number" id="s6RetestScore" min="0" max="100" placeholder="Masalan: 85"></div>
      <div class="field"><label for="s6RetestEvidence">Dalil / natija *</label><textarea id="s6RetestEvidence" maxlength="800" placeholder="Qaysi qayta mashqni bajarding? Nimani mustaqil tushuntira olding?" required></textarea></div>
      <div class="field"><label for="s6RetestNext">Keyingi retest (faqat xato qolsa)</label><input id="s6RetestNext" type="date" min="${s6LogDate()}" max="${S6_END}" value="${s6NextRetest(s6LogDate(), 2)}"></div>
      <div class="modal-actions"><button class="btn" data-action="close-modal">Bekor qilish</button><button class="btn btn-dark" data-action="s6-save-retest" data-id="${s6Esc(id)}">Natijani saqlash</button></div>`);
  }

  function s6SaveRetest(id) {
    const e = state.errors.find(x => x.id === id);
    if (!e) { toast('Xato yozuvi topilmadi.'); return; }
    const result = document.getElementById('s6RetestResult')?.value;
    const scoreRaw = document.getElementById('s6RetestScore')?.value;
    const evidence = document.getElementById('s6RetestEvidence')?.value.trim() || '';
    const next = document.getElementById('s6RetestNext')?.value || '';
    const score = scoreRaw === '' || scoreRaw == null ? null : Number(scoreRaw);
    if (!['passed', 'needs_practice'].includes(result) || evidence.length < 8) { toast('Retest natijasi va dalilni to‘ldir.'); return; }
    if (score !== null && (!Number.isInteger(score) || score < 0 || score > 100)) { toast('Ball 0–100 oralig‘ida butun son bo‘lishi kerak.'); return; }
    if (result === 'needs_practice' && (!next || next < s6LogDate() || next > S6_END || next === '2026-12-31')) { toast('Keyingi retest bugun yoki keyinroq, 31-dekabrdan tashqari bo‘lishi kerak.'); return; }
    const now = new Date().toISOString();
    if (!Array.isArray(e.attempts)) e.attempts = [];
    e.attempts.unshift({ id: `attempt-${Date.now()}`, date: s6LogDate(), result, score, evidence, createdAt: now });
    e.updatedAt = now;
    if (result === 'passed') { e.status = 'Resolved'; e.resolvedAt = now; e.retest = ''; }
    else { e.status = 'Practicing'; e.resolvedAt = null; e.retest = next; }
    saveState(); closeModal(); render(); toast(result === 'passed' ? 'Xato muvaffaqiyatli retest bilan yopildi.' : 'Xato ochiq qoldi. Keyingi mashq sanasi saqlandi.');
  }

  function s6ExportCSV(rows, filename) {
    const csv = rows.map(row => row.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), filename);
  }
  function s6ExportErrors() {
    const rows = [['id','created_date','track','topic','type','priority','status','description','cause','fix','retest_date','related_task_id','occurrences','retest_attempts','passed_attempts','resolved_at']];
    for (const e of state.errors) rows.push([e.id,e.createdDate,s6TrackTitle(e.trackId),e.topic,e.errorType,e.priority,e.status,e.description,e.cause,e.fix,e.retest,e.relatedTaskId,e.occurrenceCount,(e.attempts||[]).length,(e.attempts||[]).filter(a=>a.result==='passed').length,e.resolvedAt||'']);
    s6ExportCSV(rows, 'studyos-error-log-v1.1.0.csv'); toast('Error Log CSV eksport qilindi.');
  }
  function s6ExportAnalytics() {
    const d = s6MakeDataset();
    const rows = [
      ['section','date_or_track','metric','value','period_start','period_end'],
      ['summary','', 'completion_pct', d.completion == null ? '' : d.completion.toFixed(2), d.range.from, d.range.to],
      ['summary','', 'average_quality_10', d.avgQ == null ? '' : d.avgQ.toFixed(2), d.range.from, d.range.to],
      ['summary','', 'average_usefulness_10', d.avgU == null ? '' : d.avgU.toFixed(2), d.range.from, d.range.to],
      ['summary','', 'overall_index_pct', d.overall == null ? '' : d.overall.toFixed(2), d.range.from, d.range.to],
      ['summary','', 'focus_seconds', d.totalFocusSeconds, d.range.from, d.range.to],
      ['summary','', 'reported_actual_minutes', d.reportedMinutes, d.range.from, d.range.to],
      ['summary','', 'planned_completed_minutes', d.plannedCompletedMinutes, d.range.from, d.range.to]
    ];
    for (const t of d.trackStats) rows.push(['track',t.title,'completion_pct',t.pct == null ? '' : t.pct.toFixed(2),d.range.from,d.range.to], ['track',t.title,'focus_seconds',t.focusSeconds,d.range.from,d.range.to], ['track',t.title,'open_errors',t.openErrors,d.range.from,d.range.to]);
    for (const x of d.daily) rows.push(['day',x.date,'completion_pct',x.total ? (x.completed/x.total*100).toFixed(2) : '',d.range.from,d.range.to], ['day',x.date,'focus_seconds',x.focusSeconds,d.range.from,d.range.to]);
    s6ExportCSV(rows, 'studyos-analytics-v1.1.0.csv'); toast('Analytics hisobot CSV formatida eksport qilindi.');
  }

  function s6RenderAnalyticsContent() {
    const d = s6MakeDataset();
    const errors = state.errors || [];
    const openErrors = errors.filter(e => e.status !== 'Resolved');
    const dueErrors = openErrors.filter(e => e.retest && e.retest <= d.range.asOf);
    const overdueErrors = openErrors.filter(e => e.retest && e.retest < d.range.asOf);
    const attempts = errors.flatMap(e => e.attempts || []);
    const passedAttempts = attempts.filter(a => a.result === 'passed').length;
    const retestRate = attempts.length ? passedAttempts / attempts.length * 100 : null;
    const variance = d.plannedCompletedMinutes ? d.reportedMinutes / d.plannedCompletedMinutes * 100 : null;
    const periodOptions = [['all', '23-dekabrdan tanlangan sanagacha'], ['last7', 'Oxirgi 7 kun'], ['week', 'Joriy hafta'], ['month', 'Joriy oy'], ['custom', 'Maxsus oraliq']];
    const maxPeriodDate = d.range.hasStarted ? d.range.asOf : S6_START;
    const customFields = s6Period === 'custom' ? `<div class="s6-custom-range"><div class="field"><label for="s6From">Boshlanish</label><input id="s6From" type="date" min="${S6_START}" max="${maxPeriodDate}" value="${s6Esc(s6CustomFrom)}"></div><div class="field"><label for="s6To">Tugash</label><input id="s6To" type="date" min="${S6_START}" max="${maxPeriodDate}" value="${s6Esc(s6CustomTo)}"></div></div>` : '';
    const trackCards = d.trackStats.map(t => `<article class="card card-pad s6-track-card"><div class="s6-track-top"><span class="s6-track-dot" style="background:${t.color}"></span><span class="eyebrow">${['math','english'].includes(t.id) ? 'ACADEMIC TRACKER' : 'ECA TRACKER'}</span></div><h3>${s6Esc(t.title)}</h3><div class="s6-track-progress"><span style="width:${Math.max(0, Math.min(100, t.pct || 0))}%;background:${t.color}"></span></div><div class="s6-track-numbers"><b>${s6FmtPct(t.pct)}</b><span>${t.completed}/${t.eligible} bajarildi</span></div><div class="s6-track-detail"><span>Sifat <b>${s6FmtScore(t.quality)}</b></span><span>Foydalilik <b>${s6FmtScore(t.usefulness)}</b></span><span>Fokus <b>${durationLabel(Math.round(t.focusSeconds / 60))}</b></span><span>Ochiq xato <b>${t.openErrors}</b></span></div></article>`).join('');
    const qualityBars = d.qualityBuckets.map(b => `<div class="s6-quality-row"><div class="s6-quality-label">${s6Esc(b.label)}</div><div class="s6-quality-track"><span style="width:${d.validRatingCount ? b.count / d.validRatingCount * 100 : 0}%;background:${b.color}"></span></div><b>${b.count}</b></div>`).join('');
    const dataNote = d.eligible.length ? `${d.completed.length} ta bajarilgan · ${d.eligible.length - d.completed.length} ta ochiq yoki tugallanmagan · ${d.eligible.length} ta hisobga olinadigan vazifa` : 'Hozircha ushbu davrda baholanadigan vazifa yo‘q.';
    return `${pageHead('05', 'Analytics & Performance', 'Natijalarni reja, sifat, foydalilik, fokus va xatolar bo‘yicha bir-biridan ajratib tahlil qil. Kelajakdagi kunlar avtomatik chiqariladi.', '<button class="btn btn-dark" data-action="s6-export-analytics">Hisobot CSV ↗</button>')}
      <section class="card card-pad s6-filter-panel"><div class="s6-filter-heading"><div><div class="eyebrow">ANALYSIS WINDOW</div><h3>Hisobot davri</h3></div><span class="s6-asof">Hisob sanasi: ${fmtDate(d.range.asOf)}</span></div><div class="s6-period-control"><label class="field"><span>Davr</span><select id="s6Period">${periodOptions.map(([v,l]) => `<option value="${v}" ${s6Period === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${customFields}</div><div class="s6-range-caption">${fmtDate(d.range.from)} — ${fmtDate(d.range.to)} · ${d.tasks.length} ta rejalashtirilgan vazifa</div></section>
      <div class="grid grid-4 s6-kpi-grid">${s6Metric('Umumiy indeks', s6FmtPct(d.overall), '50% completion · 30% quality · 20% usefulness', 's6-kpi-primary')}${s6Metric('Bajarilish', s6FmtPct(d.completion), `${d.completed.length}/${d.eligible.length} vazifa`)}${s6Metric('O‘rtacha sifat', s6FmtScore(d.avgQ), `${d.completed.length} bajarilgan vazifadan`)}${s6Metric('O‘rtacha foydalilik', s6FmtScore(d.avgU), 'Bajarilgan ishning maqsadga hissasi')}</div>
      <div class="grid grid-4 s6-kpi-grid s6-kpi-secondary">${s6Metric('Pomodoro fokus', durationLabel(Math.round(d.totalFocusSeconds / 60)), `${d.sessionCount} sessiya + ${Math.round(d.residualFocusSeconds / 60)} daq sessiyasiz eski qayd`)}${s6Metric('Faol kunlar', `${d.activeDays}/${d.plannedDays}`, `Eng yaxshi streak: ${d.bestStreak} kun`)}${s6Metric('Retest muddati', `${dueErrors.length}`, `${overdueErrors.length} ta muddati o‘tgan`)}${s6Metric('Retest muvaffaqiyati', s6FmtPct(retestRate), `${passedAttempts}/${attempts.length} urinish muvaffaqiyatli`)}</div>
      <div class="s6-insight-strip"><b>Hisoblash qoidasi</b><span>${dataNote} Skipped/cancelled vazifalar denominator’dan chiqariladi; 31-dekabr va kelajakdagi kunlar heatmap hamda foizlarga kirmaydi.</span></div>
      <div class="section-row"><h2>Vaqt bo‘yicha rivojlanish</h2><span class="section-kicker">DAILY · WEEKLY · MONTHLY</span></div><div class="grid grid-2 s6-trend-grid"><section class="card card-pad"><div class="card-title">Haftalik bajarilish dinamikasi</div><div class="card-sub">Dushanba–yakshanba haftalari bo‘yicha bajarilgan / hisobga olinadigan vazifalar.</div>${s6SvgTrend(d.daily)}<div class="s6-chart-legend"><span><i class="s6-legend-dot"></i> Completion foizi</span><span>Haftalik ko‘rinish</span></div></section><section class="card card-pad"><div class="card-title">Oylik natija</div><div class="card-sub">Oy bo‘yicha bajarilish foizi, vazifa soni va fokus vaqti.</div>${s6MonthlyChart(d.daily)}</section></div>
      <div class="section-row"><h2>Olti yo‘nalish bo‘yicha tahlil</h2><span class="section-kicker">TRACK PERFORMANCE</span></div><div class="grid grid-3 s6-track-grid">${trackCards}</div>
      <div class="grid grid-2 s6-lower-grid"><section class="card card-pad"><div class="card-title">Sifat taqsimoti</div><div class="card-sub">Bajarilgan vazifalarning 1–10 oralig‘idagi sifat ballari.</div><div class="s6-quality-list">${qualityBars}</div><div class="s6-small-note">Faqat ikki majburiy bahosi saqlangan tugallangan vazifalar hisobga olinadi.</div></section><section class="card card-pad"><div class="card-title">Reja va qo‘lda qayd etilgan vaqt</div><div class="card-sub">Faqat foydalanuvchi tasdiqlab kiritgan haqiqiy daqiqalar. Eski avtomatik to‘ldirilgan qiymatlar hisobga olinmaydi.</div><div class="s6-time-compare"><div><span>Bajarilganlarning reja vaqti</span><b>${durationLabel(d.plannedCompletedMinutes)}</b></div><div><span>Qo‘lda qayd etilgan</span><b>${durationLabel(d.reportedMinutes)}</b></div></div><div class="s6-progress-track"><span style="width:${variance == null ? 0 : Math.min(100, variance)}%"></span></div><div class="s6-small-note">Qo‘lda qayd / reja: ${s6FmtPct(variance)}. Pomodoro fokus vaqti bundan alohida o‘lchanadi.</div></section></div>
      <div class="section-row"><h2>160 kunlik faollik xaritasi</h2><span class="section-kicker">CONSISTENCY HEATMAP</span></div><section class="card card-pad"><div class="card-title">Har kunning o‘quv faolligi</div><div class="card-sub">Yashil rang — shu kunda bajarilgan vazifalar ulushi. Kulrang — kelajak. Qora — 31-dekabr istisnosi.</div><div class="s6-heatmap">${s6Heatmap(d)}</div><div class="s6-heat-legend"><span><i class="s6-heat-0"></i> 0%</span><span><i class="s6-heat-1"></i> 1–34%</span><span><i class="s6-heat-2"></i> 35–59%</span><span><i class="s6-heat-3"></i> 60–79%</span><span><i class="s6-heat-4"></i> 80–100%</span><span><i class="s6-heat-holiday"></i> Dam olish</span></div></section>
      <div class="section-row"><h2>Xatolar bo‘yicha signal</h2><span class="section-kicker">ERROR INTELLIGENCE</span></div><section class="card card-pad"><div class="grid grid-3 s6-error-insight">${s6Metric('Jami xato', errors.length, 'Saqlangan Error Log yozuvlari')}${s6Metric('Ochiq xato', openErrors.length, 'Resolved holatidan boshqa')}${s6Metric('Takroriy mavzu', Math.max(0, errors.length - new Set(errors.map(e => e.recurrenceKey)).size), 'Bir mavzu bo‘yicha qo‘shimcha qaydlar')}</div><div class="s6-error-subjects">${S6_TRACKS.map(t=>{const list=openErrors.filter(e=>s6ErrorTrack(e)===t.id);return `<div><span>${s6Esc(t.title)}</span><b>${list.length}</b></div>`}).join('')}</div><button class="btn btn-dark" data-action="route-errors">Error Log’ni ochish ↗</button></section>`;
  }

  // Replace the Stage 5 metrics with the source-of-truth analytics dashboard.
  renderAnalytics = function () { return s6RenderAnalyticsContent(); };
  renderErrors = function () { return s6RenderErrors(); };

  // Require an explicitly confirmed actual-time value; Stage 5 prefilled plan minutes by default.
  scoreTask = function (id) {
    S6_PREVIOUS_SCORE_TASK(id);
    const input = document.getElementById('actualMinutes');
    if (input) {
      const rec = state.records?.[id] || {};
      if (rec.actualMinutesSource !== 'manual') input.value = '';
      input.required = true;
      input.placeholder = 'Haqiqiy daqiqani kiriting';
      const label = input.parentElement?.querySelector('label');
      if (label) label.textContent = 'Haqiqiy sarflangan vaqt (daqiqada) *';
    }
  };

  // Error creation/retest actions are explicit and auditable.
  handleAction = function (btn) {
    const a = btn.dataset.action;
    const id = btn.dataset.id;
    if (a === 's6-add-error') { s6OpenErrorModal(); return; }
    if (a === 's6-save-error') { s6SaveError(id || ''); return; }
    if (a === 's6-edit-error') { s6OpenErrorModal(id); return; }
    if (a === 's6-delete-error') {
      const e = state.errors.find(x => x.id === id);
      if (!e) { toast('Xato yozuvi topilmadi.'); return; }
      if (!confirm(`“${e.topic}” xato yozuvini va uning retest tarixini o‘chirasanmi?`)) return;
      state.errors = state.errors.filter(x => x.id !== id); saveState(); render(); toast('Xato yozuvi o‘chirildi.'); return;
    }
    if (a === 's6-set-error-status') {
      const e = state.errors.find(x => x.id === id), next = btn.dataset.status;
      if (!e || !['Open', 'Practicing', 'Ready for retest'].includes(next)) return;
      e.status = next; e.updatedAt = new Date().toISOString(); saveState(); render(); toast(`Error Log holati: ${next}.`); return;
    }
    if (a === 's6-retest') { s6OpenRetestModal(id); return; }
    if (a === 's6-save-retest') { s6SaveRetest(id); return; }
    if (a === 's6-reopen-error') {
      const e = state.errors.find(x => x.id === id);
      if (!e || e.status !== 'Resolved') return;
      e.status = 'Open'; e.resolvedAt = null; e.reopenCount = (e.reopenCount || 0) + 1; e.retest = s6NextRetest(s6LogDate(), 1); e.updatedAt = new Date().toISOString();
      saveState(); render(); toast('Xato qayta ochildi. Yangi retest sanasi belgilandi.'); return;
    }
    if (a === 's6-export-errors') { s6ExportErrors(); return; }
    if (a === 's6-export-analytics') { s6ExportAnalytics(); return; }
    if (a === 's6-reset-error-filters') { s6ErrorFilters = { query: '', status: 'all', track: 'all', priority: 'all' }; render(); return; }
    if (a === 's6-heat-select') {
      const date = btn.dataset.date;
      if (date && date <= s6TodayTashkent() && engineModeInfo(date).mode !== 'holiday_unplanned') { selectedDate = date; monthCursor = date.slice(0, 7) + '-01'; navigate('calendar'); }
      return;
    }
    if (a === 's5-save-score') {
      const raw = document.getElementById('actualMinutes')?.value.trim() || '';
      const minutes = Number(raw);
      if (!raw || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) { toast('Haqiqiy sarflangan vaqtni 1–1440 daqiqa oralig‘ida aniq kiriting.'); return; }
      S6_PREVIOUS_HANDLE(btn);
      const rec = state.records?.[id];
      if (rec && rec.status === 'completed') { rec.actualMinutesSource = 'manual'; saveState(); }
      return;
    }
    S6_PREVIOUS_HANDLE(btn);
  };

  // Live search does not redraw the input on every keystroke.
  document.addEventListener('input', function (event) {
    if (event.target.id === 's6ErrorSearch') {
      s6ErrorFilters.query = event.target.value.toLowerCase().trim();
      s6ApplyErrorFilters();
    }
  });
  document.addEventListener('change', function (event) {
    const el = event.target;
    if (el.id === 's6Period') { s6Period = el.value; render(); return; }
    if (el.id === 's6From') { s6CustomFrom = el.value; render(); return; }
    if (el.id === 's6To') { s6CustomTo = el.value; render(); return; }
    if (el.id === 's6ErrorTrack') { s6ErrorFilters.track = el.value; s6ApplyErrorFilters(); return; }
    if (el.id === 's6ErrorStatus') { s6ErrorFilters.status = el.value; s6ApplyErrorFilters(); return; }
    if (el.id === 's6ErrorPriority') { s6ErrorFilters.priority = el.value; s6ApplyErrorFilters(); return; }
  });
  function s6ApplyErrorFilters() {
    const cards = [...document.querySelectorAll('[data-s6-error]')];
    let visible = 0;
    for (const card of cards) {
      const show = (!s6ErrorFilters.query || card.dataset.search.includes(s6ErrorFilters.query))
        && (s6ErrorFilters.status === 'all' || card.dataset.status === s6ErrorFilters.status)
        && (s6ErrorFilters.track === 'all' || card.dataset.track === s6ErrorFilters.track)
        && (s6ErrorFilters.priority === 'all' || card.dataset.priority === s6ErrorFilters.priority);
      card.hidden = !show; if (show) visible++;
    }
    const count = document.getElementById('s6ErrorCount');
    if (count) count.textContent = `${visible} ta yozuv ko‘rsatilmoqda`;
  }

  // The original top-level updateHeader preserves its title mapping for Analytics/Error Log.
  const s6Now = s6TodayTashkent();
  if (s6Now >= S6_START && s6Now <= S6_END) { selectedDate = s6Now; monthCursor = selectedDate.slice(0, 7) + '-01'; }
  else if (s6Now > S6_END) { selectedDate = S6_END; monthCursor = '2027-05-01'; }
  s6CustomTo = selectedDate;
  updateHeader();
  const s6Chip = document.querySelector('.offline-chip'); if (s6Chip) s6Chip.innerHTML = '<i class="dot"></i> StudyOS · v1.1.0';
  const s6Profile = document.querySelector('.profile-sub'); if (s6Profile) s6Profile.textContent = 'Student Learning Planner · v1.1.0';
  render();
  document.documentElement.dataset.studyosStage = S6_VERSION;
})();
