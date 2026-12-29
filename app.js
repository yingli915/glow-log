(() => {
  const STORAGE_KEY = 'glowlog_v1';
  const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const SKIN_TAG_OPTIONS = [
    '稳稳的 ✨',
    '很透亮 ☀️',
    '额头出油 💧',
    '轻微干/紧绷 🫧',
    '轻微泛红 🌸',
    '冒小闭口 🔸'
  ];

  const SHOPPING_ITEMS = [
    {
      id: 'serum-gaoguang',
      title: '希川科颜 传明酸精华（高光瓶）',
      desc: '5%传明酸 + 2%烟酰胺 + 泛醇 · 温和淡化额头色沉、光电术后防反黑',
      badge: '核心必买',
      badgeTone: 'gold'
    },
    {
      id: 'sunscreen',
      title: '单独清爽防晒（薇诺娜清透 / 安热沙小金瓶）',
      desc: '2 选 1：薇诺娜偏温和跟妆；小金瓶偏强效控油防下午融膜',
      badge: '核心必买',
      badgeTone: 'gold'
    },
    {
      id: 'moisturizer',
      title: '清爽保湿乳（希川科颜修敏霜 / 适乐肤 PM 乳）',
      desc: '手头已有清爽不闷闭口的保湿乳可直接勾选',
      badge: '按需',
      badgeTone: 'sage'
    },
    {
      id: 'oil-control',
      title: '控油散粉 + 吸油纸',
      desc: '早间定住额头防晒膜，下午先轻按吸油再补压散粉',
      badge: '额头防脱膜',
      badgeTone: 'sage'
    }
  ];

  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(key, delta) {
    const dt = parseDateKey(key);
    dt.setDate(dt.getDate() + delta);
    return toDateKey(dt);
  }

  function diffDays(fromKey, toKey) {
    const a = parseDateKey(fromKey);
    const b = parseDateKey(toKey);
    return Math.round((b - a) / 86400000);
  }

  function formatDisplayDate(key) {
    const dt = parseDateKey(key);
    return `${dt.getMonth() + 1}月${dt.getDate()}日 · ${WEEKDAYS[dt.getDay()]}`;
  }

  function loadState() {
    const defaults = {
      iplDate: '2026-12-28',
      maskTotal: 6,
      days: {},
      shopping: {}
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        days: parsed.days || {},
        shopping: parsed.shopping || {}
      };
    } catch {
      return defaults;
    }
  }

  let state = loadState();
  const realTodayKey = toDateKey(new Date());
  let selectedDateKey = realTodayKey;
  let activeTab = 'today';

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('本地存储空间不足，请清理后重试');
    }
  }

  function getDayRecord(key) {
    if (!state.days[key]) {
      state.days[key] = { checks: {}, tags: [], note: '' };
    }
    return state.days[key];
  }

  function countMasksUsed() {
    let used = 0;
    for (const key of Object.keys(state.days)) {
      if (state.days[key]?.checks?.['pm-mask']) used += 1;
    }
    return used;
  }

  function getMasksRemaining() {
    return Math.max(0, (Number(state.maskTotal) || 0) - countMasksUsed());
  }

  function getDayNumber(dateKey) {
    return diffDays(state.iplDate, dateKey);
  }

  function isAdapaleneNight(dateKey, dayNum) {
    if (dayNum < 17) return false;
    const dow = parseDateKey(dateKey).getDay();
    return dow === 3 || dow === 0; // 周三、周日
  }

  function isHydratingMaskNight(dateKey, dayNum) {
    if (dayNum < 8) return false;
    const dow = parseDateKey(dateKey).getDay();
    return dow === 2 || dow === 5; // 周二、周五（与周三/周日维A夜错开）
  }

  function getPhaseInfo(dayNum) {
    if (dayNum <= 0) {
      return {
        phase: 1,
        badge: '术前准备 / 光子当天',
        tip: '保持皮肤温和保湿与防晒，不叠加刺激性酸类或去角质。'
      };
    }
    if (dayNum <= 7) {
      return {
        phase: 1,
        badge: '第 1 周 · 术后维稳期',
        tip: '前 7 天只做温和保湿 + 单独防晒，晚间敷玻璃酸钠敷料，停用酸类、维 A 与美白精华。'
      };
    }
    if (dayNum <= 14) {
      return {
        phase: 2,
        badge: '第 2 周 · 引入提亮期',
        tip: '开始在早间引入希川科颜高光瓶（先隔天建立耐受，再每天使用），额头重点带到并锁好防晒膜。'
      };
    }
    if (dayNum <= 30) {
      return {
        phase: 3,
        badge: '第 3–4 周 · 匀亮 + 低频维 A',
        tip: '早晚高光瓶稳步淡化额头色沉；周三/周日晚间在保湿乳后极薄涂阿达帕林，绝不叠水杨酸。'
      };
    }
    return {
      phase: 3,
      badge: '巩固维持期',
      tip: '已完成首个 30 天表皮代谢周期！继续「早提亮防晒 + 晚高光瓶 + 周三/周日低频维 A」，可评估下一次光子。'
    };
  }

  function getRoutineForDate(dateKey) {
    const dayNum = getDayNumber(dateKey);
    const masksLeft = getMasksRemaining();
    const checkedMaskToday = Boolean(state.days[dateKey]?.checks?.['pm-mask']);
    const adapaleneTonight = isAdapaleneNight(dateKey, dayNum);
    const hydratingMaskTonight = isHydratingMaskNight(dateKey, dayNum);

    const am = [
      {
        id: 'am-cleanse',
        title: '温水 / 温和氨基酸洁面',
        desc: '避免强力去油皂基和洗脸仪，保护刚修护好的屏障'
      }
    ];

    let specialBanner = null;

    // Week 2: introduce 高光瓶 (alternate days on Day 8, 10, 12; daily from Day 13)
    if (dayNum >= 8 && dayNum <= 14) {
      const useSerumToday = dayNum === 8 || dayNum === 10 || dayNum === 12 || dayNum >= 13;
      if (useSerumToday) {
        am.push({
          id: 'am-serum',
          title: '希川科颜高光瓶（传明酸 + 烟酰胺）',
          desc: '全脸薄涂，额头色沉区重点带到',
          badge: dayNum === 8 ? '首次引入' : '提亮核心',
          badgeTone: 'gold',
          highlight: true
        });
        if (dayNum === 8) {
          specialBanner = {
            tone: 'gold',
            text: '✨ 今天是第 8 天，正式引入「希川科颜高光瓶」！前 4 天隔天早间用一次建立耐受，如无刺痛泛红第 13 天起每天用。'
          };
        }
      } else {
        specialBanner = {
          tone: 'sage',
          text: '🌿 今日为高光瓶隔天缓冲休息日：做好基础保湿与单独防晒即可，明天早间继续用高光瓶。'
        };
      }
    } else if (dayNum >= 15) {
      am.push({
        id: 'am-serum',
        title: '希川科颜高光瓶（传明酸 + 烟酰胺）',
        desc: '全脸薄涂，额头重点带到',
        badge: '提亮核心',
        badgeTone: 'gold',
        highlight: true
      });
    }

    am.push(
      {
        id: 'am-moist',
        title: '清爽保湿乳',
        desc: '质地轻薄不闷闭口，眼周可轻轻带过保湿'
      },
      {
        id: 'am-spf',
        title: '单独涂足量清爽防晒',
        desc: '不要只靠粉底液自带防晒！额头到发际线涂匀，成膜后再上底妆',
        badge: '额头防暗关键',
        badgeTone: 'gold',
        highlight: true
      },
      {
        id: 'am-powder',
        title: '额头轻压控油散粉',
        desc: '固定防晒膜与底妆，减少额头出油把防晒冲散'
      }
    );

    const noon = [
      {
        id: 'noon-blot',
        title: '下午额头出油：吸油纸轻按 + 补散粉',
        desc: '先用吸油纸轻轻按压（别来回蹭），再补一层控油散粉或防晒粉饼'
      }
    ];

    const pm = [
      {
        id: 'pm-cleanse',
        title: '温和卸妆 + 氨基酸洁面',
        desc: '卸净防晒和底妆，洗后不紧绷'
      }
    ];

    if (dayNum >= 1 && dayNum <= 7) {
      const showMaskHint = checkedMaskToday
        ? `今日已打卡 · 剩余 ${masksLeft} 片`
        : masksLeft > 0
          ? `敷 15 分钟取下轻拍吸收 · 当前剩余 ${masksLeft} 片`
          : '6 片敷料已用完，今晚可直接跳过敷面膜';
      pm.push({
        id: 'pm-mask',
        title: '玻璃酸钠敷料（15 分钟）',
        desc: showMaskHint,
        badge: `余 ${masksLeft} 片`,
        badgeTone: 'sage',
        highlight: masksLeft > 0 || checkedMaskToday
      });
      if (dayNum === 1) {
        specialBanner = {
          tone: 'sage',
          text: '💧 光子术后第 1 天：手头 6 片玻璃酸钠敷料每天晚间 1 片即可，不用一天敷两次；感觉不干时后两片隔天敷也完全可以。'
        };
      }
    }

    if (dayNum >= 8 && hydratingMaskTonight) {
      pm.push({
        id: 'pm-b5-mask',
        title: '补水修护面膜（理肤泉 B5 面膜等）',
        desc: '感觉偏干或想放松时再敷 10–15 分钟；不干完全可跳过，不影响今日 100% 打卡',
        badge: '可选',
        badgeTone: 'sage',
        optional: true
      });
    }

    if (dayNum >= 15) {
      pm.push({
        id: 'pm-serum',
        title: '希川科颜高光瓶（晚间巩固）',
        desc: '早晚配合使用，稳步拉齐额头与两颊色差',
        badge: '早晚匀亮',
        badgeTone: 'gold'
      });
    }

    pm.push({
      id: 'pm-moist',
      title: '清爽保湿乳（两颊干/泛红可局部薄涂理肤泉 B5 霜）',
      desc: adapaleneTonight
        ? '今晚有阿达帕林：先涂清爽保湿乳缓冲；两颊/眼周偏干可局部薄涂理肤泉 B5，额头少涂免得闷闭口'
        : dayNum >= 1 && dayNum <= 7
          ? '全脸涂清爽保湿乳；如果术后两颊/鼻翼紧绷，局部薄涂一层理肤泉 B5 修护霜（避开额头油区）'
          : '做好夜间锁水修护；皮肤偏干或遇风泛红时，可把理肤泉 B5 霜当急救霜局部薄涂'
    });

    if (adapaleneTonight) {
      pm.push({
        id: 'pm-adapalene',
        title: '阿达帕林极薄涂（绿豆大小）',
        desc: '涂在保湿乳之后，避开眼周嘴角；绝不叠加水杨酸面膜！',
        badge: '周三/周日维A夜',
        badgeTone: 'purple',
        highlight: true
      });
      specialBanner = {
        tone: 'purple',
        text: '🌙 今晚是低频「阿达帕林维 A 夜」：确认皮肤无泛红刺痛后，先涂保湿乳缓冲，再全脸极薄涂一颗绿豆大小；绝不叠加水杨酸！'
      };
    }

    return {
      groups: [
        { key: 'am', icon: '☀️', title: '早间护肤', items: am },
        { key: 'noon', icon: '🌤️', title: '午后防脱膜', items: noon },
        { key: 'pm', icon: '🌙', title: '晚间护肤', items: pm }
      ],
      specialBanner
    };
  }

  function getDayCompletion(dateKey) {
    const { groups } = getRoutineForDate(dateKey);
    const reqItems = groups.flatMap(g => g.items).filter(it => !it.optional);
    const rec = state.days[dateKey];
    const done = reqItems.filter(it => rec?.checks?.[it.id]).length;
    return { done, total: reqItems.length };
  }

  // Toast
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2000);
  }

  // Render Today View
  function renderToday() {
    const dayNum = getDayNumber(selectedDateKey);
    const phaseInfo = getPhaseInfo(dayNum);
    const rec = getDayRecord(selectedDateKey);
    const { groups, specialBanner } = getRoutineForDate(selectedDateKey);

    document.getElementById('selectedDateLabel').textContent = formatDisplayDate(selectedDateKey);
    const isRealToday = selectedDateKey === realTodayKey;
    document.getElementById('jumpTodayBtn').style.visibility = isRealToday ? 'hidden' : 'visible';

    if (dayNum <= 0) {
      document.getElementById('dayCountLabel').textContent = dayNum === 0 ? '光子项目当天' : `距光子项目 ${Math.abs(dayNum)} 天`;
    } else if (dayNum <= 30) {
      document.getElementById('dayCountLabel').textContent = `光子术后第 ${dayNum} 天 / 共 30 天${isRealToday ? ' · 今天' : ''}`;
    } else {
      document.getElementById('dayCountLabel').textContent = `光子术后第 ${dayNum} 天 · 长期维持${isRealToday ? ' · 今天' : ''}`;
    }

    const badgeEl = document.getElementById('phaseBadge');
    badgeEl.textContent = phaseInfo.badge;
    badgeEl.className = `phase-badge phase-${phaseInfo.phase}`;
    document.getElementById('phaseTip').textContent = phaseInfo.tip;

    // Meta chips
    const chips = [];
    if (dayNum >= 1 && dayNum <= 7) {
      chips.push(`玻璃酸钠余 ${getMasksRemaining()} 片`);
    }
    if (isHydratingMaskNight(selectedDateKey, dayNum)) {
      chips.push('面膜可选');
    }
    if (isAdapaleneNight(selectedDateKey, dayNum)) {
      chips.push('今晚低频维 A');
    }
    chips.push('禁叠水杨酸');
    document.getElementById('metaChips').innerHTML = chips.map(c => `<span class="meta-chip">${c}</span>`).join('');

    // Banner
    const bannerEl = document.getElementById('specialBanner');
    if (specialBanner) {
      bannerEl.className = `special-banner ${specialBanner.tone}`;
      bannerEl.textContent = specialBanner.text;
    } else {
      bannerEl.className = 'special-banner hidden';
    }

    // Routine groups
    const container = document.getElementById('routineContainer');
    container.innerHTML = '';
    let totalDone = 0;
    let totalCount = 0;

    groups.forEach(group => {
      const reqItems = group.items.filter(it => !it.optional);
      const groupDone = reqItems.filter(it => rec.checks[it.id]).length;
      totalDone += groupDone;
      totalCount += reqItems.length;

      const section = document.createElement('div');
      section.className = 'routine-group';
      section.innerHTML = `
        <div class="group-header">
          <div class="group-title"><span>${group.icon}</span><span>${group.title}</span></div>
          <span class="group-count">${groupDone}/${reqItems.length}</span>
        </div>
        <div class="checklist"></div>
      `;
      const listEl = section.querySelector('.checklist');

      group.items.forEach(item => {
        const checked = Boolean(rec.checks[item.id]);
        const row = document.createElement('div');
        row.className = `check-row${checked ? ' checked' : ''}${item.highlight ? ' highlight' : ''}`;
        row.innerHTML = `
          <div class="check-box">${checked ? '✓' : ''}</div>
          <div class="check-body">
            <div class="check-title">${item.title}${item.badge ? `<span class="check-badge ${item.badgeTone || 'sage'}">${item.badge}</span>` : ''}</div>
            <div class="check-desc">${item.desc}</div>
          </div>
        `;
        row.addEventListener('click', () => {
          const targetRec = getDayRecord(selectedDateKey);
          targetRec.checks[item.id] = !targetRec.checks[item.id];
          saveState();
          renderToday();
          const comp = getDayCompletion(selectedDateKey);
          if (targetRec.checks[item.id] && comp.done === comp.total) {
            showToast('✨ 今日护肤全部打卡完成！');
          }
        });
        listEl.appendChild(row);
      });

      container.appendChild(section);
    });

    // Progress Ring
    const pct = totalCount ? Math.round((totalDone / totalCount) * 100) : 0;
    const circumference = 207.35;
    document.getElementById('progressRingFg').style.strokeDashoffset = circumference * (1 - pct / 100);
    document.getElementById('progressPct').textContent = `${pct}%`;
    document.getElementById('progressFrac').textContent = `${totalDone}/${totalCount}`;

    // Skin tags & note
    const tagWrap = document.getElementById('skinTags');
    tagWrap.innerHTML = '';
    SKIN_TAG_OPTIONS.forEach(tag => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-tag${rec.tags.includes(tag) ? ' selected' : ''}`;
      btn.textContent = tag;
      btn.addEventListener('click', () => {
        const r = getDayRecord(selectedDateKey);
        if (r.tags.includes(tag)) {
          r.tags = r.tags.filter(t => t !== tag);
        } else {
          r.tags.push(tag);
        }
        saveState();
        renderToday();
        document.getElementById('logSavedHint').textContent = '已自动保存';
      });
      tagWrap.appendChild(btn);
    });

    const noteEl = document.getElementById('skinNote');
    noteEl.value = rec.note || '';
    document.getElementById('logSavedHint').textContent = rec.note || rec.tags.length ? '已记录' : '';
  }

  // Render Calendar View
  function renderCalendar() {
    let completedDays = 0;
    let streak = 0;
    let maxStreak = 0;
    const grid = document.getElementById('calendarGrid');
    grid.innerHTML = '';

    for (let d = 1; d <= 30; d++) {
      const dateKey = addDays(state.iplDate, d);
      const dt = parseDateKey(dateKey);
      const { done, total } = getDayCompletion(dateKey);
      const isFull = total > 0 && done === total;
      const isPartial = done > 0 && done < total;
      const hasAdapalene = isAdapaleneNight(dateKey, d);

      if (isFull) {
        completedDays += 1;
        streak += 1;
        if (streak > maxStreak) maxStreak = streak;
      } else if (dateKey < realTodayKey) {
        streak = 0;
      }

      const phaseClass = d <= 7 ? 'p1' : d <= 14 ? 'p2' : 'p3';
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `cal-cell ${phaseClass}${dateKey === realTodayKey ? ' is-today' : ''}${dateKey === selectedDateKey ? ' is-selected' : ''}`;

      const dots = [];
      if (isFull) dots.push('<i style="background:#4D6B57"></i>');
      else if (isPartial) dots.push('<i style="background:#B9935E"></i>');
      if (hasAdapalene) dots.push('<i style="background:#6A67B5"></i>');

      cell.innerHTML = `
        <div class="cal-day">D${d}</div>
        <div class="cal-date">${dt.getMonth() + 1}/${dt.getDate()}</div>
        <div class="cal-dots">${dots.join('')}</div>
      `;
      cell.addEventListener('click', () => {
        selectedDateKey = dateKey;
        switchTab('today');
        showToast(`已切换到第 ${d} 天（${dt.getMonth() + 1}月${dt.getDate()}日）`);
      });
      grid.appendChild(cell);
    }

    document.getElementById('statCompletedDays').textContent = String(completedDays);
    document.getElementById('statStreak').textContent = String(maxStreak);
    document.getElementById('statMasksLeft').textContent = String(getMasksRemaining());

    const milestones = [
      { label: '第 1 天 · 开始 6 片玻璃酸钠维稳', dateKey: addDays(state.iplDate, 1) },
      { label: '第 8 天 · 首次引入希川科颜高光瓶（隔天）', dateKey: addDays(state.iplDate, 8) },
      { label: '第 15 天 · 早晚高光瓶稳步匀亮', dateKey: addDays(state.iplDate, 15) },
      { label: '第 17 天起 · 周三/周日恢复低频阿达帕林', dateKey: addDays(state.iplDate, 17) },
      { label: '第 30 天 · 满 1 轮代谢周期，评估额头色差', dateKey: addDays(state.iplDate, 30) }
    ];

    document.getElementById('milestoneList').innerHTML = milestones.map(m => {
      const dt = parseDateKey(m.dateKey);
      return `<li><span>${m.label}</span><span class="milestone-date">${dt.getMonth() + 1}/${dt.getDate()}</span></li>`;
    }).join('');
  }

  // Render Plan View
  function renderPlan() {
    const listEl = document.getElementById('shoppingList');
    listEl.innerHTML = '';
    let bought = 0;

    SHOPPING_ITEMS.forEach(item => {
      const checked = Boolean(state.shopping[item.id]);
      if (checked) bought += 1;

      const row = document.createElement('div');
      row.className = `check-row${checked ? ' checked' : ''}`;
      row.innerHTML = `
        <div class="check-box">${checked ? '✓' : ''}</div>
        <div class="check-body">
          <div class="check-title">${item.title}<span class="check-badge ${item.badgeTone}">${item.badge}</span></div>
          <div class="check-desc">${item.desc}</div>
        </div>
      `;
      row.addEventListener('click', () => {
        state.shopping[item.id] = !state.shopping[item.id];
        saveState();
        renderPlan();
      });
      listEl.appendChild(row);
    });

    document.getElementById('shopProgress').textContent = `${bought}/${SHOPPING_ITEMS.length}`;
    document.getElementById('iplDateInput').value = state.iplDate;
    document.getElementById('maskTotalInput').value = String(state.maskTotal);
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${tab}`).classList.add('active');
    document.querySelectorAll('.tab-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    if (tab === 'today') renderToday();
    if (tab === 'calendar') renderCalendar();
    if (tab === 'plan') renderPlan();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Event Listeners
  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('prevDayBtn').addEventListener('click', () => {
    selectedDateKey = addDays(selectedDateKey, -1);
    renderToday();
  });

  document.getElementById('nextDayBtn').addEventListener('click', () => {
    selectedDateKey = addDays(selectedDateKey, 1);
    renderToday();
  });

  document.getElementById('jumpTodayBtn').addEventListener('click', () => {
    selectedDateKey = realTodayKey;
    switchTab('today');
  });

  document.getElementById('skinNote').addEventListener('input', e => {
    const rec = getDayRecord(selectedDateKey);
    rec.note = e.target.value;
    saveState();
    document.getElementById('logSavedHint').textContent = '已自动保存';
  });

  document.getElementById('iplDateInput').addEventListener('change', e => {
    if (!e.target.value) return;
    state.iplDate = e.target.value;
    saveState();
    showToast('已更新光子项目日期');
    renderPlan();
  });

  document.getElementById('maskTotalInput').addEventListener('change', e => {
    const val = Math.max(0, Math.min(30, parseInt(e.target.value, 10) || 0));
    state.maskTotal = val;
    saveState();
    showToast(`敷料初始片数已更新为 ${val} 片`);
    renderPlan();
  });

  document.getElementById('exportBtn').addEventListener('click', async () => {
    const text = JSON.stringify(state, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast('已复制备份 JSON 到剪贴板');
    } catch {
      showToast('当前浏览器不支持自动复制');
    }
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    if (!confirm('确定要清空所有打卡记录吗？此操作无法撤销。')) return;
    state = { iplDate: '2026-12-28', maskTotal: 6, days: {}, shopping: {} };
    saveState();
    selectedDateKey = realTodayKey;
    renderPlan();
    showToast('已重置全部打卡记录');
  });

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Initial render
  renderToday();
})();
