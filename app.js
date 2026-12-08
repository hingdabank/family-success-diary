/**
 * 家庭共享「成功日记」（大大、小小、九九）核心逻辑
 * - 支持 Supabase RPC（PIN 校验 + 锁死 RLS）与 localStorage 本地演示模式自动切换
 * - 零构建纯原生 JS，适配手机与电脑端 PWA
 */

(function () {
  'use strict';

  // ==================== 1. 常量与家庭成员配置 ====================
  const CONFIG = window.FAMILY_DIARY_CONFIG || {};
  const IS_CLOUD_MODE = Boolean(
    CONFIG.SUPABASE_URL &&
    CONFIG.SUPABASE_URL.trim() &&
    CONFIG.SUPABASE_ANON_KEY &&
    CONFIG.SUPABASE_ANON_KEY.trim()
  );
  const DEMO_PIN = String(CONFIG.DEMO_PIN || '2026');

  const STORAGE_KEYS = {
    PIN: 'fsd_verified_pin_v1',
    AUTHOR: 'fsd_last_author_v1',
    DEMO_ENTRIES: 'fsd_demo_entries_v1',
    DEMO_TAGS: 'fsd_demo_tags_v1',
    CLOUD_SNAPSHOT: 'fsd_cloud_snapshot_v1'
  };

  const DEFAULT_TAGS = {
    dada: ['#百年体魄', '#复利引擎', '#家庭港湾', '#内心秩序', '#今日随喜'],
    xiaoxiao: ['#悦己时光', '#情绪稳压器', '#职场高光', '#温柔陪伴', '#生活小确幸'],
    jiujiu: ['#情绪小管家', '#习惯小达人', '#专注小能手', '#小小艺术家', '#温暖小太阳']
  };

  const TAG_HINTS = {
    '#百年体魄': '健康饮食、睡眠、运动与精力管理',
    '#复利引擎': '工作提效、技术脚本、理财纪律与克制消费',
    '#家庭港湾': '亲子陪伴、夫妻沟通与家庭温暖瞬间',
    '#内心秩序': '情绪稳定、阅读输入与心态平和',
    '#今日随喜': '日常偶遇的小确幸与计划外惊喜',
    '#悦己时光': '自我关照、早睡休息、护肤运动或放松时间',
    '#情绪稳压器': '辅导作业稳住心态、工作不内耗、情绪平和',
    '#职场高光': '顺利推进工作、高效处理业务或拒绝无意义加班',
    '#温柔陪伴': '高质量亲子互动、英语辅导顺利或夫妻暖心时刻',
    '#生活小确幸': '吃到美食、偶遇好风景或日常治愈瞬间',
    '#情绪小管家': '遇到挫折没乱发脾气、冷静表达感受、心态调整好',
    '#习惯小达人': '自主整理书包/画具、按时作息、生活自理不拖拉',
    '#专注小能手': '写作业专注、遇到难题先独立思考、坚持阅读',
    '#小小艺术家': '认真画画、创意手工或发现生活里的美',
    '#温暖小太阳': '参与家庭小家务、友善待人或今日开心小确幸'
  };

  const MEMBERS = {
    dada: {
      id: 'dada',
      name: '大大',
      role: '爸爸',
      dotClass: 'bg-blue-500',
      btnClass: 'bg-blue-500 hover:bg-blue-600',
      chipIdle: 'bg-blue-50/80 text-blue-700 border-blue-200 hover:bg-blue-100',
      chipActive: 'bg-blue-500 text-white border-blue-500 shadow-sm',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
      cardTint: 'bg-white',
      avatarSvg: `
        <svg viewBox="0 0 64 64" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="32" r="30" fill="#DBEAFE"/>
          <path d="M14 56 C16 44, 48 44, 50 56" fill="#3B82F6"/>
          <circle cx="32" cy="29" r="14" fill="#FDE1C3"/>
          <path d="M18 27 C18 16, 46 16, 46 27 C43 22, 21 22, 18 27 Z" fill="#334155"/>
          <rect x="21" y="26" width="9" height="6" rx="2.5" fill="none" stroke="#1E293B" stroke-width="2"/>
          <rect x="34" y="26" width="9" height="6" rx="2.5" fill="none" stroke="#1E293B" stroke-width="2"/>
          <line x1="30" y1="29" x2="34" y2="29" stroke="#1E293B" stroke-width="2"/>
          <circle cx="25.5" cy="29" r="1.4" fill="#1E293B"/>
          <circle cx="38.5" cy="29" r="1.4" fill="#1E293B"/>
          <path d="M27 36 Q32 40 37 36" fill="none" stroke="#9A3412" stroke-width="2" stroke-linecap="round"/>
        </svg>`
    },
    xiaoxiao: {
      id: 'xiaoxiao',
      name: '小小',
      role: '妈妈',
      dotClass: 'bg-orange-500',
      btnClass: 'bg-orange-500 hover:bg-orange-600',
      chipIdle: 'bg-orange-50/80 text-orange-700 border-orange-200 hover:bg-orange-100',
      chipActive: 'bg-orange-500 text-white border-orange-500 shadow-sm',
      badgeClass: 'bg-orange-50 text-orange-700 border-orange-200/80',
      cardTint: 'bg-white',
      avatarSvg: `
        <svg viewBox="0 0 64 64" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="32" r="30" fill="#FFEDD5"/>
          <path d="M15 32 C15 14, 49 14, 49 32 L49 46 C49 49, 44 50, 42 46 L22 46 C20 50, 15 49, 15 46 Z" fill="#6D4C41"/>
          <path d="M14 56 C16 44, 48 44, 50 56" fill="#F97316"/>
          <circle cx="32" cy="30" r="13.5" fill="#FFE4CC"/>
          <path d="M19 27 C23 19, 41 19, 45 27 C40 23, 24 23, 19 27 Z" fill="#6D4C41"/>
          <circle cx="26.5" cy="30" r="1.6" fill="#3E2723"/>
          <circle cx="37.5" cy="30" r="1.6" fill="#3E2723"/>
          <circle cx="23" cy="33.5" r="2.2" fill="#FDA4AF" opacity="0.65"/>
          <circle cx="41" cy="33.5" r="2.2" fill="#FDA4AF" opacity="0.65"/>
          <path d="M27.5 36.5 Q32 40.5 36.5 36.5" fill="none" stroke="#C2410C" stroke-width="2" stroke-linecap="round"/>
        </svg>`
    },
    jiujiu: {
      id: 'jiujiu',
      name: '九九',
      role: '宝贝',
      dotClass: 'bg-pink-500',
      btnClass: 'bg-pink-500 hover:bg-pink-600',
      chipIdle: 'bg-pink-50/80 text-pink-700 border-pink-200 hover:bg-pink-100',
      chipActive: 'bg-pink-500 text-white border-pink-500 shadow-sm',
      badgeClass: 'bg-pink-50 text-pink-700 border-pink-200/80',
      cardTint: 'bg-white',
      avatarSvg: `
        <svg viewBox="0 0 64 64" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="32" r="30" fill="#FCE7F3"/>
          <circle cx="15" cy="27" r="7" fill="#4A3728"/>
          <circle cx="49" cy="27" r="7" fill="#4A3728"/>
          <circle cx="19" cy="23" r="3" fill="#34D399"/>
          <circle cx="45" cy="23" r="3" fill="#34D399"/>
          <path d="M16 56 C18 45, 46 45, 48 56" fill="#EC4899"/>
          <circle cx="32" cy="31" r="13" fill="#FFE6D0"/>
          <path d="M19 29 C19 18, 45 18, 45 29 C41 24, 23 24, 19 29 Z" fill="#4A3728"/>
          <circle cx="27" cy="31.5" r="1.7" fill="#292524"/>
          <circle cx="37" cy="31.5" r="1.7" fill="#292524"/>
          <circle cx="23.5" cy="34.5" r="2.4" fill="#F9A8D4" opacity="0.75"/>
          <circle cx="40.5" cy="34.5" r="2.4" fill="#F9A8D4" opacity="0.75"/>
          <path d="M27.5 37 Q32 41.5 36.5 37" fill="none" stroke="#BE185D" stroke-width="2" stroke-linecap="round"/>
          <path d="M40 20 L41.5 22.5 L44.3 23 L42.2 24.8 L42.8 27.5 L40 26.1 L37.2 27.5 L37.8 24.8 L35.7 23 L38.5 22.5 Z" fill="#FBBF24"/>
        </svg>`
    }
  };

  const MEMBER_ORDER = ['dada', 'xiaoxiao', 'jiujiu'];

  const REACTIONS = [
    { key: 'clap', emoji: '👏', label: '厉害了' },
    { key: 'hug', emoji: '❤️', label: '抱抱你' },
    { key: 'creative', emoji: '🎨', label: '创意满分' }
  ];

  // ==================== 2. 应用状态 ====================
  const now = new Date();
  const state = {
    pin: '',
    currentAuthor: localStorage.getItem(STORAGE_KEYS.AUTHOR) || 'dada',
    viewFilter: 'all', // 'all' | 'dada' | 'xiaoxiao' | 'jiujiu'
    selectedDateFilter: null, // 'YYYY-MM-DD' | null
    heatmapYear: now.getFullYear(),
    heatmapMonth: now.getMonth(), // 0..11
    entries: [],
    familyTags: cloneDefaultTags(),
    editingEntryId: null,
    deletingEntryId: null,
    tagDraft: [],
    isSubmitting: false
  };

  if (!MEMBERS[state.currentAuthor]) {
    state.currentAuthor = 'dada';
  }

  const SUPABASE_BASE_URL = IS_CLOUD_MODE ? CONFIG.SUPABASE_URL.trim().replace(/\/+$/, '') : '';
  const SUPABASE_API_KEY = IS_CLOUD_MODE ? CONFIG.SUPABASE_ANON_KEY.trim() : '';

  async function callRpc(fnName, params) {
    const res = await fetch(`${SUPABASE_BASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_API_KEY
      },
      body: JSON.stringify(params || {})
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = text;
    }
    if (!res.ok) {
      const msg = (data && (data.message || data.error_description || data.hint)) || `HTTP_${res.status}`;
      throw new Error(msg);
    }
    return data;
  }

  function loadCloudSnapshot() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CLOUD_SNAPSHOT);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.entries)) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function saveCloudSnapshot(entries, familyTags) {
    if (!IS_CLOUD_MODE) return;
    try {
      localStorage.setItem(
        STORAGE_KEYS.CLOUD_SNAPSHOT,
        JSON.stringify({ entries, familyTags, savedAt: Date.now() })
      );
    } catch (_) {}
  }

  // ==================== 3. 工具函数 ====================
  function cloneDefaultTags() {
    return {
      dada: [...DEFAULT_TAGS.dada],
      xiaoxiao: [...DEFAULT_TAGS.xiaoxiao],
      jiujiu: [...DEFAULT_TAGS.jiujiu]
    };
  }

  function formatDateLocal(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTodayStr() {
    return formatDateLocal(new Date());
  }

  function shiftDateStr(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return formatDateLocal(d);
  }

  function formatDateHeading(dateStr) {
    const today = getTodayStr();
    const yesterday = shiftDateStr(-1);
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const week = weekNames[dt.getDay()];
    const md = `${m}月${d}日`;
    if (dateStr === today) return `今天 · ${md} ${week}`;
    if (dateStr === yesterday) return `昨天 · ${md} ${week}`;
    return `${y === new Date().getFullYear() ? '' : y + '年'}${md} ${week}`;
  }

  function formatShortMD(dateStr) {
    const [, m, d] = dateStr.split('-').map(Number);
    return `${m}月${d}日`;
  }

  function formatTimeHHMM(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function extractTagsFromText(text) {
    const matches = String(text || '').match(/#[^\s#]+/g) || [];
    return [...new Set(matches)];
  }

  function stripLeadingTags(text, tags) {
    let cleaned = String(text || '').trim();
    if (!tags || tags.length === 0) return cleaned;
    // Remove inline tag tokens so card shows clean pills + clean body
    tags.forEach((tag) => {
      cleaned = cleaned.split(tag).join('');
    });
    return cleaned.replace(/\s{2,}/g, ' ').trim();
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast');
    const inner = document.getElementById('toast-inner');
    if (!el || !inner) return;
    inner.textContent = message;
    el.classList.remove('opacity-0', 'translate-y-2');
    el.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('opacity-100', 'translate-y-0');
      el.classList.add('opacity-0', 'translate-y-2');
    }, 2400);
  }

  function spawnFloatingPlusOne(btnEl, emoji) {
    const rect = btnEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'float-plus-one text-amber-600';
    el.textContent = `${emoji} +1`;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top - 4}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 760);
  }

  // ==================== 4. 数据层（Supabase RPC + localStorage 演示兜底） ====================
  function buildDemoSeedEntries() {
    const today = getTodayStr();
    const d1 = shiftDateStr(-1);
    const d2 = shiftDateStr(-2);
    const d3 = shiftDateStr(-3);
    const d5 = shiftDateStr(-5);
    const nowIso = new Date().toISOString();

    return [
      {
        id: uuid(),
        author: 'jiujiu',
        content: '#小小艺术家 今天认真画完了一幅秋天的森林水彩画，颜色搭配超好看！',
        tags: ['#小小艺术家'],
        entry_date: today,
        reactions: { clap: 3, hug: 2, creative: 5 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'xiaoxiao',
        content: '#温柔陪伴 晚饭后和九九一起用英语绘本玩角色扮演，全程笑声不断',
        tags: ['#温柔陪伴'],
        entry_date: today,
        reactions: { clap: 2, hug: 4, creative: 1 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'dada',
        content: '#百年体魄 坚持晚上快走 6000 步，晚饭也控制在了七分饱',
        tags: ['#百年体魄'],
        entry_date: today,
        reactions: { clap: 4, hug: 1, creative: 0 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'dada',
        content: '#复利引擎 用脚本自动整理了本周项目报表，省下整整 1 小时',
        tags: ['#复利引擎'],
        entry_date: d1,
        reactions: { clap: 3, hug: 0, creative: 2 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'xiaoxiao',
        content: '#情绪稳压器 辅导数学应用题时深呼吸稳住了心态，耐心引导九九自己想出来了',
        tags: ['#情绪稳压器'],
        entry_date: d1,
        reactions: { clap: 5, hug: 4, creative: 0 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'jiujiu',
        content: '#习惯小达人 写完作业自己把书包、彩笔和桌面收拾得整整齐齐',
        tags: ['#习惯小达人'],
        entry_date: d1,
        reactions: { clap: 4, hug: 3, creative: 1 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'jiujiu',
        content: '#专注小能手 遇到一道很难的思考题没有哭鼻子，自己画图解出来了！',
        tags: ['#专注小能手'],
        entry_date: d2,
        reactions: { clap: 6, hug: 3, creative: 2 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'xiaoxiao',
        content: '#悦己时光 晚上九点半准时敷了面膜听播客，给自己留了半小时充电',
        tags: ['#悦己时光'],
        entry_date: d2,
        reactions: { clap: 2, hug: 3, creative: 0 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'dada',
        content: '#家庭港湾 周末提前规划好了全家公园野餐路线和九九爱吃的水果',
        tags: ['#家庭港湾'],
        entry_date: d3,
        reactions: { clap: 3, hug: 5, creative: 1 },
        created_at: nowIso,
        updated_at: nowIso
      },
      {
        id: uuid(),
        author: 'jiujiu',
        content: '#温暖小太阳 主动帮妈妈端菜摆碗筷，还给爸爸倒了一杯温水',
        tags: ['#温暖小太阳'],
        entry_date: d5,
        reactions: { clap: 5, hug: 6, creative: 1 },
        created_at: nowIso,
        updated_at: nowIso
      }
    ];
  }

  function loadDemoEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DEMO_ENTRIES);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const seed = buildDemoSeedEntries();
    localStorage.setItem(STORAGE_KEYS.DEMO_ENTRIES, JSON.stringify(seed));
    return seed;
  }

  function saveDemoEntries(entries) {
    localStorage.setItem(STORAGE_KEYS.DEMO_ENTRIES, JSON.stringify(entries));
  }

  function loadDemoTags() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DEMO_TAGS);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          dada: Array.isArray(parsed.dada) && parsed.dada.length ? parsed.dada : [...DEFAULT_TAGS.dada],
          xiaoxiao: Array.isArray(parsed.xiaoxiao) && parsed.xiaoxiao.length ? parsed.xiaoxiao : [...DEFAULT_TAGS.xiaoxiao],
          jiujiu: Array.isArray(parsed.jiujiu) && parsed.jiujiu.length ? parsed.jiujiu : [...DEFAULT_TAGS.jiujiu]
        };
      }
    } catch (_) {}
    const defaults = cloneDefaultTags();
    localStorage.setItem(STORAGE_KEYS.DEMO_TAGS, JSON.stringify(defaults));
    return defaults;
  }

  function saveDemoTags(tagsObj) {
    localStorage.setItem(STORAGE_KEYS.DEMO_TAGS, JSON.stringify(tagsObj));
  }

  function handleRpcError(err) {
    const msg = String(err && (err.message || err.details || err));
    if (msg.includes('INVALID_PIN')) {
      localStorage.removeItem(STORAGE_KEYS.PIN);
      localStorage.removeItem(STORAGE_KEYS.CLOUD_SNAPSHOT);
      state.pin = '';
      showPinGate(true);
      showToast('家庭暗号已失效，请重新输入');
      return true;
    }
    console.error('[FamilyDiary RPC Error]', err);
    showToast('操作失败，请检查网络或 Supabase 配置');
    return false;
  }

  const DataAPI = {
    async verifyPin(pin) {
      if (!IS_CLOUD_MODE) {
        return String(pin).trim() === DEMO_PIN;
      }
      const data = await callRpc('verify_pin', { p_pin: pin });
      return Boolean(data);
    },

    async fetchAll(pin) {
      if (!IS_CLOUD_MODE) {
        if (String(pin).trim() !== DEMO_PIN) {
          throw new Error('INVALID_PIN');
        }
        return {
          entries: loadDemoEntries(),
          familyTags: loadDemoTags()
        };
      }
      const data = await callRpc('get_initial_data', { p_pin: pin });
      const ft = (data && data.family_tags) || {};
      return {
        entries: Array.isArray(data && data.entries) ? data.entries : [],
        familyTags: {
          dada: Array.isArray(ft.dada) && ft.dada.length ? ft.dada : [...DEFAULT_TAGS.dada],
          xiaoxiao: Array.isArray(ft.xiaoxiao) && ft.xiaoxiao.length ? ft.xiaoxiao : [...DEFAULT_TAGS.xiaoxiao],
          jiujiu: Array.isArray(ft.jiujiu) && ft.jiujiu.length ? ft.jiujiu : [...DEFAULT_TAGS.jiujiu]
        }
      };
    },

    async createEntries(pin, author, entryDate, items) {
      if (!IS_CLOUD_MODE) {
        const nowIso = new Date().toISOString();
        const created = items.map((it) => ({
          id: uuid(),
          author,
          content: it.content,
          tags: it.tags,
          entry_date: entryDate,
          reactions: { clap: 0, hug: 0, creative: 0 },
          created_at: nowIso,
          updated_at: nowIso
        }));
        const all = [...created, ...loadDemoEntries()];
        saveDemoEntries(all);
        return created;
      }
      const data = await callRpc('create_entries', {
        p_pin: pin,
        p_author: author,
        p_entry_date: entryDate,
        p_items: items
      });
      return Array.isArray(data) ? data : [];
    },

    async updateEntry(pin, id, content, tags, entryDate) {
      if (!IS_CLOUD_MODE) {
        const all = loadDemoEntries();
        const idx = all.findIndex((e) => e.id === id);
        if (idx === -1) throw new Error('ENTRY_NOT_FOUND');
        all[idx] = {
          ...all[idx],
          content,
          tags,
          entry_date: entryDate,
          updated_at: new Date().toISOString()
        };
        saveDemoEntries(all);
        return all[idx];
      }
      return await callRpc('update_entry', {
        p_pin: pin,
        p_id: id,
        p_content: content,
        p_tags: tags,
        p_entry_date: entryDate
      });
    },

    async deleteEntry(pin, id) {
      if (!IS_CLOUD_MODE) {
        const all = loadDemoEntries().filter((e) => e.id !== id);
        saveDemoEntries(all);
        return true;
      }
      const data = await callRpc('delete_entry', {
        p_pin: pin,
        p_id: id
      });
      return Boolean(data);
    },

    async incrementReaction(pin, id, reactionKey) {
      if (!IS_CLOUD_MODE) {
        const all = loadDemoEntries();
        const idx = all.findIndex((e) => e.id === id);
        if (idx === -1) return null;
        const curr = all[idx].reactions || { clap: 0, hug: 0, creative: 0 };
        curr[reactionKey] = (Number(curr[reactionKey]) || 0) + 1;
        all[idx].reactions = curr;
        saveDemoEntries(all);
        return curr;
      }
      return await callRpc('increment_reaction', {
        p_pin: pin,
        p_id: id,
        p_reaction: reactionKey
      });
    },

    async saveMemberTags(pin, member, tags) {
      if (!IS_CLOUD_MODE) {
        const all = loadDemoTags();
        all[member] = tags;
        saveDemoTags(all);
        return tags;
      }
      const data = await callRpc('save_member_tags', {
        p_pin: pin,
        p_member: member,
        p_tags: tags
      });
      return Array.isArray(data) ? data : tags;
    }
  };

  // ==================== 5. 渲染逻辑 ====================
  function sortEntriesInPlace() {
    state.entries.sort((a, b) => {
      if (a.entry_date !== b.entry_date) {
        return a.entry_date < b.entry_date ? 1 : -1;
      }
      const ta = a.created_at || '';
      const tb = b.created_at || '';
      return ta < tb ? 1 : -1;
    });
  }

  function renderAll() {
    sortEntriesInPlace();
    saveCloudSnapshot(state.entries, state.familyTags);
    renderAuthorSwitcher();
    renderComposer();
    renderTodayEnergy();
    renderViewFilters();
    renderHeatmap();
    renderTimeline();
  }

  function renderStaticAvatars() {
    document.querySelectorAll('[data-avatar]').forEach((el) => {
      const m = MEMBERS[el.getAttribute('data-avatar')];
      if (m) el.innerHTML = m.avatarSvg;
    });
  }

  function renderAuthorSwitcher() {
    document.querySelectorAll('.author-btn').forEach((btn) => {
      const mId = btn.getAttribute('data-member');
      const isActive = mId === state.currentAuthor;
      btn.classList.toggle('is-active', isActive);
      const sub = btn.querySelector('.author-sub');
      if (sub) {
        sub.textContent = isActive ? '正在记录 ✍️' : MEMBERS[mId].role;
        sub.className = isActive
          ? 'text-[11px] font-semibold text-amber-700 leading-tight author-sub'
          : 'text-[11px] text-stone-400 leading-tight author-sub';
      }
    });
  }

  function renderComposer() {
    const member = MEMBERS[state.currentAuthor];
    const dot = document.getElementById('composer-author-dot');
    const prompt = document.getElementById('composer-prompt');
    const publishBtn = document.getElementById('btn-publish');
    const textarea = document.getElementById('entry-textarea');

    dot.className = `w-2.5 h-2.5 rounded-full ${member.dotClass}`;
    prompt.textContent = `正在以「${member.name}」身份记录`;
    publishBtn.className = `inline-flex items-center gap-1.5 rounded-2xl ${member.btnClass} active:scale-95 text-white font-semibold px-5 py-2.5 text-sm shadow-sm transition disabled:opacity-50`;

    const tags = state.familyTags[state.currentAuthor] || [];
    const currentText = textarea.value || '';
    const bar = document.getElementById('trigger-tags-bar');

    const chipsHtml = tags
      .map((tag) => {
        const isUsed = hasTagToken(currentText, tag);
        const hint = TAG_HINTS[tag] ? ` title="${escapeHtml(TAG_HINTS[tag])}"` : '';
        return `<button type="button" data-trigger-tag="${escapeHtml(tag)}"${hint} class="trigger-chip inline-flex items-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
          isUsed ? member.chipActive + ' is-selected' : member.chipIdle
        }">${escapeHtml(tag)}</button>`;
      })
      .join('');

    const editBtnHtml = `<button type="button" id="btn-open-tag-editor" class="inline-flex items-center gap-1 rounded-xl border border-dashed border-stone-300 bg-transparent hover:bg-stone-100 px-2.5 py-1.5 text-xs text-stone-500 transition">⚙️ 编辑标签</button>`;
    bar.innerHTML = chipsHtml + editBtnHtml;

    bar.querySelectorAll('[data-trigger-tag]').forEach((btn) => {
      btn.addEventListener('click', () => toggleTriggerTag(btn.getAttribute('data-trigger-tag')));
    });

    const openEditorBtn = document.getElementById('btn-open-tag-editor');
    if (openEditorBtn) {
      openEditorBtn.addEventListener('click', openTagEditorModal);
    }

    updateLineHint();
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function hasTagToken(text, tag) {
    const pattern = new RegExp(`(^|\\s)${escapeRegExp(tag)}(?=\\s|$)`);
    return pattern.test(String(text || ''));
  }

  function removeTagToken(text, tag) {
    const pattern = new RegExp(`(^|[ \\t])${escapeRegExp(tag)}(?=[ \\t]|$)`, 'g');
    return String(text || '')
      .split(/\r?\n/)
      .map((line) =>
        line
          .replace(pattern, '$1')
          .replace(/[ \t]{2,}/g, ' ')
          .replace(/^[ \t]+/, '')
      )
      .join('\n')
      .replace(/^\s+$/, '');
  }

  function updateLineHint() {
    const textarea = document.getElementById('entry-textarea');
    const hint = document.getElementById('composer-line-hint');
    const lines = textarea.value
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length >= 2) {
      hint.textContent = `将自动拆分为 ${lines.length} 条独立成功小事 ✨`;
      hint.className = 'text-xs font-medium text-amber-700';
    } else {
      hint.textContent = '每行自动拆分为 1 条成功小事';
      hint.className = 'text-xs text-stone-400';
    }
  }

  function toggleTriggerTag(tag) {
    const textarea = document.getElementById('entry-textarea');

    if (hasTagToken(textarea.value, tag)) {
      textarea.value = removeTagToken(textarea.value, tag);
      textarea.focus();
      renderComposer();
      return;
    }

    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);

    const needsLeadingSpace = before.length > 0 && !/[\s\n]$/.test(before);
    const insertion = `${needsLeadingSpace ? ' ' : ''}${tag} `;

    textarea.value = before + insertion + after;
    const newCursor = before.length + insertion.length;
    textarea.focus();
    textarea.setSelectionRange(newCursor, newCursor);
    renderComposer();
  }

  function renderTodayEnergy() {
    const today = getTodayStr();
    const counts = { dada: 0, xiaoxiao: 0, jiujiu: 0 };
    state.entries.forEach((e) => {
      if (e.entry_date === today && counts[e.author] !== undefined) {
        counts[e.author] += 1;
      }
    });

    const activeCount = MEMBER_ORDER.filter((m) => counts[m] > 0).length;
    const pct = Math.round((activeCount / 3) * 100);

    document.getElementById('today-progress-label').textContent = `${activeCount} / 3 已打卡`;
    document.getElementById('today-progress-bar').style.width = `${pct}%`;

    const grid = document.getElementById('today-members-grid');
    grid.innerHTML = MEMBER_ORDER.map((mId) => {
      const m = MEMBERS[mId];
      const c = counts[mId];
      const done = c > 0;
      return `
        <div class="rounded-2xl border px-2.5 py-2 flex items-center gap-2 ${
          done ? 'bg-emerald-50/70 border-emerald-200' : 'bg-[#FAF6F0] border-[#EAE0D2]'
        }">
          <div class="w-7 h-7 shrink-0">${m.avatarSvg}</div>
          <div class="min-w-0">
            <div class="text-xs font-bold text-stone-800 truncate">${m.name}</div>
            <div class="text-[11px] font-medium ${done ? 'text-emerald-700' : 'text-stone-400'}">
              ${done ? `✓ ${c} 件` : '待打卡'}
            </div>
          </div>
        </div>
      `;
    }).join('');

    const banner = document.getElementById('today-all-done-banner');
    banner.classList.toggle('hidden', activeCount < 3);
  }

  function renderViewFilters() {
    document.querySelectorAll('.filter-pill').forEach((btn) => {
      const f = btn.getAttribute('data-filter');
      const active = f === state.viewFilter;
      btn.className = `filter-pill flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
        active
          ? 'bg-white text-stone-800 shadow-sm'
          : 'text-stone-500 hover:text-stone-700'
      }`;
    });

    const modeBadge = document.getElementById('heatmap-mode-badge');
    const l1 = document.getElementById('legend-l1');
    const l2 = document.getElementById('legend-l2');
    const l3 = document.getElementById('legend-l3');

    if (state.viewFilter === 'all') {
      modeBadge.textContent = '总览模式 · 按当日参与人数（0/1/2/3人）';
      l1.title = '1 人记录';
      l2.title = '2 人记录';
      l3.title = '3 人全员打卡';
    } else {
      const mName = MEMBERS[state.viewFilter].name;
      modeBadge.textContent = `${mName}视角 · 按当日记录条数（0 / 1-2 / 3-4 / 5+条）`;
      l1.title = '1~2 条记录';
      l2.title = '3~4 条记录';
      l3.title = '5 条及以上';
    }
  }

  function computeMonthDayStats(year, month) {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    const byDay = {}; // dateStr -> { count, authors: Set, byAuthor: { dada, xiaoxiao, jiujiu } }

    state.entries.forEach((e) => {
      if (!e.entry_date || !e.entry_date.startsWith(prefix)) return;
      if (!byDay[e.entry_date]) {
        byDay[e.entry_date] = {
          count: 0,
          authors: new Set(),
          byAuthor: { dada: 0, xiaoxiao: 0, jiujiu: 0 }
        };
      }
      byDay[e.entry_date].count += 1;
      byDay[e.entry_date].authors.add(e.author);
      if (byDay[e.entry_date].byAuthor[e.author] !== undefined) {
        byDay[e.entry_date].byAuthor[e.author] += 1;
      }
    });
    return byDay;
  }

  function getHeatmapDetailString(dateStr, stat) {
    const md = formatShortMD(dateStr);
    if (state.viewFilter === 'all') {
      if (!stat || stat.count === 0) return `${md}：这一天还没有记录`;
      const names = MEMBER_ORDER.filter((m) => stat.authors.has(m)).map((m) => MEMBERS[m].name);
      if (names.length === 3) {
        return `${md}：大大、小小、九九均已打卡（共 ${stat.count} 条）🌟`;
      }
      return `${md}：${names.join('、')}已打卡（共 ${stat.count} 条）`;
    } else {
      const mName = MEMBERS[state.viewFilter].name;
      const c = stat ? stat.byAuthor[state.viewFilter] : 0;
      if (c === 0) return `${md}：${mName}暂无记录`;
      return `${md}：${mName}共记录 ${c} 条`;
    }
  }

  function renderHeatmap() {
    const year = state.heatmapYear;
    const month = state.heatmapMonth;
    const todayStr = getTodayStr();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayJs = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
    const leadingBlanks = (firstDayJs + 6) % 7; // Monday=0..Sunday=6

    document.getElementById('heatmap-month-title').textContent = `${year}年${month + 1}月`;

    const byDay = computeMonthDayStats(year, month);

    // Monthly summary
    let allTogetherDays = 0;
    let personalActiveDays = 0;
    let totalEntriesInView = 0;

    Object.values(byDay).forEach((stat) => {
      if (state.viewFilter === 'all') {
        totalEntriesInView += stat.count;
        if (stat.authors.size === 3) allTogetherDays += 1;
      } else {
        const c = stat.byAuthor[state.viewFilter] || 0;
        totalEntriesInView += c;
        if (c > 0) personalActiveDays += 1;
      }
    });

    const summaryEl = document.getElementById('heatmap-month-summary');
    if (state.viewFilter === 'all') {
      summaryEl.textContent = `本月全员齐心 ${allTogetherDays} 天 · 累计 ${totalEntriesInView} 件成功小事`;
    } else {
      const mName = MEMBERS[state.viewFilter].name;
      summaryEl.textContent = `${mName}本月打卡 ${personalActiveDays} 天 · 累计 ${totalEntriesInView} 件成功小事`;
    }

    const grid = document.getElementById('heatmap-grid');
    let html = '';

    for (let i = 0; i < leadingBlanks; i++) {
      html += '<div aria-hidden="true"></div>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const stat = byDay[dateStr];
      let level = 0;

      if (state.viewFilter === 'all') {
        const people = stat ? stat.authors.size : 0;
        level = Math.min(3, people); // 0, 1, 2, 3
      } else {
        const c = stat ? stat.byAuthor[state.viewFilter] : 0;
        if (c === 0) level = 0;
        else if (c <= 2) level = 1;
        else if (c <= 4) level = 2;
        else level = 3;
      }

      const isToday = dateStr === todayStr;
      const isSelected = state.selectedDateFilter === dateStr;
      const isFuture = dateStr > todayStr;
      const detail = getHeatmapDetailString(dateStr, stat);

      const classes = [
        'hm-cell',
        `hm-level-${level}`,
        isToday ? 'is-today' : '',
        isSelected ? 'is-selected' : '',
        isFuture ? 'is-future' : ''
      ]
        .filter(Boolean)
        .join(' ');

      html += `<button type="button" class="${classes}" data-hm-date="${dateStr}" data-hm-detail="${escapeHtml(detail)}" title="${escapeHtml(detail)}" aria-label="${escapeHtml(detail)}">${day}</button>`;
    }

    grid.innerHTML = html;

    // Bind hover & click
    const detailBox = document.getElementById('heatmap-detail-text');
    const updateDefaultDetail = () => {
      if (state.selectedDateFilter) {
        const stat = byDay[state.selectedDateFilter];
        const msg = getHeatmapDetailString(state.selectedDateFilter, stat);
        detailBox.innerHTML = `<span class="font-medium text-amber-800">📌 ${escapeHtml(msg)}</span>`;
      } else {
        detailBox.innerHTML = '<span>点击任意日期格子，可筛选查看当天的成功日记</span>';
      }
    };
    updateDefaultDetail();

    grid.querySelectorAll('[data-hm-date]').forEach((cell) => {
      cell.addEventListener('mouseenter', () => {
        detailBox.innerHTML = `<span class="font-medium text-stone-700">${escapeHtml(cell.getAttribute('data-hm-detail'))}</span>`;
      });
      cell.addEventListener('mouseleave', updateDefaultDetail);
      cell.addEventListener('click', () => {
        const clickedDate = cell.getAttribute('data-hm-date');
        state.selectedDateFilter = state.selectedDateFilter === clickedDate ? null : clickedDate;
        renderHeatmap();
        renderTimeline();
      });
    });
  }

  function renderTimeline() {
    const filtered = state.entries.filter((e) => {
      if (state.viewFilter !== 'all' && e.author !== state.viewFilter) return false;
      if (state.selectedDateFilter && e.entry_date !== state.selectedDateFilter) return false;
      return true;
    });

    document.getElementById('timeline-count-badge').textContent = `共 ${filtered.length} 条`;

    const clearBtn = document.getElementById('btn-clear-date-filter');
    const clearLabel = document.getElementById('active-date-filter-label');
    if (state.selectedDateFilter) {
      clearLabel.textContent = `仅看 ${formatShortMD(state.selectedDateFilter)}`;
      clearBtn.classList.remove('hidden');
    } else {
      clearBtn.classList.add('hidden');
    }

    const listEl = document.getElementById('timeline-list');
    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="notebook-card rounded-3xl p-8 text-center">
          <div class="text-3xl mb-2">🌱</div>
          <p class="text-sm font-medium text-stone-600">
            ${state.selectedDateFilter ? `${formatShortMD(state.selectedDateFilter)} 还没有记录哦` : '还没有成功日记，快来记下今天的第一件小事吧！'}
          </p>
          ${
            state.selectedDateFilter
              ? '<button type="button" id="empty-clear-date" class="mt-3 text-xs font-semibold text-amber-700 underline underline-offset-4">查看全部日期</button>'
              : ''
          }
        </div>
      `;
      const emptyClear = document.getElementById('empty-clear-date');
      if (emptyClear) {
        emptyClear.addEventListener('click', () => {
          state.selectedDateFilter = null;
          renderHeatmap();
          renderTimeline();
        });
      }
      return;
    }

    // Group by entry_date
    const groups = [];
    const groupMap = new Map();
    filtered.forEach((entry) => {
      if (!groupMap.has(entry.entry_date)) {
        const g = { date: entry.entry_date, items: [] };
        groupMap.set(entry.entry_date, g);
        groups.push(g);
      }
      groupMap.get(entry.entry_date).items.push(entry);
    });

    listEl.innerHTML = groups
      .map((group) => {
        const cardsHtml = group.items.map(renderEntryCard).join('');
        return `
          <div class="space-y-2.5">
            <div class="flex items-center gap-2 px-1">
              <span class="text-xs font-bold text-stone-500">${escapeHtml(formatDateHeading(group.date))}</span>
              <div class="h-px flex-1 bg-[#EAE0D2]"></div>
              <span class="text-[11px] text-stone-400">${group.items.length} 条</span>
            </div>
            <div class="space-y-2.5">${cardsHtml}</div>
          </div>
        `;
      })
      .join('');

    // Bind card actions
    listEl.querySelectorAll('[data-react-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-react-id');
        const key = btn.getAttribute('data-react-key');
        const emoji = btn.getAttribute('data-react-emoji');
        handleReactionClick(id, key, emoji, btn);
      });
    });

    listEl.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-edit-id')));
    });

    listEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', () => openDeleteModal(btn.getAttribute('data-delete-id')));
    });
  }

  function renderEntryCard(entry) {
    const member = MEMBERS[entry.author] || MEMBERS.dada;
    const tags = Array.isArray(entry.tags) && entry.tags.length ? entry.tags : extractTagsFromText(entry.content);
    const bodyText = stripLeadingTags(entry.content, tags) || entry.content;
    const reactions = entry.reactions || { clap: 0, hug: 0, creative: 0 };
    const canManage = entry.author === state.currentAuthor;
    const timeStr = formatTimeHHMM(entry.created_at);

    const tagsHtml = tags.length
      ? `<div class="flex flex-wrap gap-1.5 mb-1.5">${tags
          .map((t) => `<span class="inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${member.badgeClass}">${escapeHtml(t)}</span>`)
          .join('')}</div>`
      : '';

    const manageHtml = canManage
      ? `<div class="flex items-center gap-1">
           <button type="button" data-edit-id="${entry.id}" title="编辑" class="rounded-lg px-2 py-1 text-xs text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition">编辑</button>
           <button type="button" data-delete-id="${entry.id}" title="删除" class="rounded-lg px-2 py-1 text-xs text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition">删除</button>
         </div>`
      : '';

    const stampsHtml = REACTIONS.map((r) => {
      const count = Number(reactions[r.key]) || 0;
      const activeStyle = count > 0
        ? 'bg-amber-50/90 border-amber-200/90 text-amber-900'
        : 'bg-[#FAF6F0] border-[#EAE0D2] text-stone-600 hover:bg-amber-50/50';
      return `
        <button
          type="button"
          data-react-id="${entry.id}"
          data-react-key="${r.key}"
          data-react-emoji="${r.emoji}"
          class="stamp-btn inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium ${activeStyle}"
        >
          <span>${r.emoji}</span>
          <span class="hidden sm:inline">${r.label}</span>
          <span class="font-bold tabular-nums">${count > 0 ? count : ''}</span>
        </button>
      `;
    }).join('');

    return `
      <article class="notebook-card entry-card rounded-2xl p-3.5 sm:p-4 pl-4 sm:pl-5 ${member.cardTint}" data-author="${member.id}">
        <div class="flex items-center justify-between gap-2 mb-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-7 h-7 shrink-0">${member.avatarSvg}</div>
            <span class="text-sm font-bold text-stone-800">${member.name}</span>
            ${timeStr ? `<span class="text-[11px] text-stone-400">${timeStr}</span>` : ''}
          </div>
          ${manageHtml}
        </div>

        ${tagsHtml}

        <p class="text-sm sm:text-[15px] text-stone-700 leading-relaxed whitespace-pre-wrap break-words">${escapeHtml(bodyText)}</p>

        <div class="mt-3 pt-2.5 border-t border-[#F4EDE2] flex items-center justify-end flex-wrap gap-1.5">
          ${stampsHtml}
        </div>
      </article>
    `;
  }

  // ==================== 6. 核心交互处理 ====================
  async function handlePublish() {
    if (state.isSubmitting) return;
    const textarea = document.getElementById('entry-textarea');
    const dateInput = document.getElementById('entry-date-input');
    const publishBtn = document.getElementById('btn-publish');
    const publishBtnText = document.getElementById('btn-publish-text');

    const lines = textarea.value
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      showToast('先写下一件今天做成的小事吧 ✨');
      textarea.focus();
      return;
    }

    const entryDate = dateInput.value || getTodayStr();
    const items = lines.map((line) => ({
      content: line,
      tags: extractTagsFromText(line)
    }));

    state.isSubmitting = true;
    publishBtn.disabled = true;
    publishBtnText.textContent = '发布中...';

    try {
      const created = await DataAPI.createEntries(state.pin, state.currentAuthor, entryDate, items);
      state.entries = [...created, ...state.entries];
      textarea.value = '';
      textarea.blur();
      // If user backdated into another month, optionally keep heatmap synced or stay; if filtered to another date, clear date filter so they see their new post
      if (state.selectedDateFilter && state.selectedDateFilter !== entryDate) {
        state.selectedDateFilter = null;
      }
      renderAll();
      showToast(
        created.length > 1
          ? `太棒了！${MEMBERS[state.currentAuthor].name}一口气记录了 ${created.length} 件成功小事 🎉`
          : `记录成功！为${MEMBERS[state.currentAuthor].name}点赞 👏`
      );
    } catch (err) {
      handleRpcError(err);
    } finally {
      state.isSubmitting = false;
      publishBtn.disabled = false;
      publishBtnText.textContent = '发布成功小事';
    }
  }

  async function handleReactionClick(id, key, emoji, btnEl) {
    // Playful immediate feedback
    btnEl.classList.remove('is-popping');
    void btnEl.offsetWidth;
    btnEl.classList.add('is-popping');
    spawnFloatingPlusOne(btnEl, emoji);

    const entry = state.entries.find((e) => e.id === id);
    if (!entry) return;
    if (!entry.reactions) entry.reactions = { clap: 0, hug: 0, creative: 0 };

    // Optimistic update
    entry.reactions[key] = (Number(entry.reactions[key]) || 0) + 1;
    const countSpan = btnEl.querySelector('.tabular-nums');
    if (countSpan) countSpan.textContent = entry.reactions[key];
    btnEl.className = 'stamp-btn is-popping inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium bg-amber-50/90 border-amber-200/90 text-amber-900';

    try {
      const updatedReactions = await DataAPI.incrementReaction(state.pin, id, key);
      if (updatedReactions) {
        entry.reactions = updatedReactions;
        if (countSpan) countSpan.textContent = updatedReactions[key] || '';
      }
    } catch (err) {
      handleRpcError(err);
    }
  }

  // ==================== 7. 弹窗管理 ====================
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.add('flex');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('flex');
  }

  // 编辑固定标签弹窗
  function openTagEditorModal() {
    const m = MEMBERS[state.currentAuthor];
    document.getElementById('modal-tags-title').textContent = `编辑「${m.name}」的固定提示标签`;
    state.tagDraft = [...(state.familyTags[state.currentAuthor] || [])];
    renderTagDraftList();
    document.getElementById('tag-editor-input').value = '';
    openModal('modal-tags');
  }

  function renderTagDraftList() {
    const container = document.getElementById('tag-editor-list');
    if (state.tagDraft.length === 0) {
      container.innerHTML = '<span class="text-xs text-stone-400">暂无标签，请在下方添加</span>';
      return;
    }
    container.innerHTML = state.tagDraft
      .map(
        (tag, idx) => `
          <span class="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#EAE0D2] px-2.5 py-1 text-xs font-semibold text-stone-700 shadow-sm">
            ${escapeHtml(tag)}
            <button type="button" data-remove-tag-idx="${idx}" class="text-stone-400 hover:text-rose-500">✕</button>
          </span>
        `
      )
      .join('');

    container.querySelectorAll('[data-remove-tag-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-remove-tag-idx'));
        state.tagDraft.splice(idx, 1);
        renderTagDraftList();
      });
    });
  }

  function addDraftTag() {
    const input = document.getElementById('tag-editor-input');
    let raw = input.value.trim().replace(/\s+/g, '');
    if (!raw) return;
    if (!raw.startsWith('#')) raw = `#${raw}`;
    if (state.tagDraft.includes(raw)) {
      showToast('这个标签已经存在啦');
      return;
    }
    state.tagDraft.push(raw);
    input.value = '';
    renderTagDraftList();
  }

  async function saveDraftTags() {
    if (state.tagDraft.length === 0) {
      showToast('至少保留 1 个标签哦');
      return;
    }
    try {
      const saved = await DataAPI.saveMemberTags(state.pin, state.currentAuthor, state.tagDraft);
      state.familyTags[state.currentAuthor] = saved;
      closeModal('modal-tags');
      renderComposer();
      showToast(`已保存「${MEMBERS[state.currentAuthor].name}」的固定标签`);
    } catch (err) {
      handleRpcError(err);
    }
  }

  // 编辑日记弹窗
  function openEditModal(entryId) {
    const entry = state.entries.find((e) => e.id === entryId);
    if (!entry) return;
    state.editingEntryId = entryId;
    document.getElementById('edit-date-input').value = entry.entry_date;
    document.getElementById('edit-content-input').value = entry.content;
    openModal('modal-edit');
  }

  async function saveEditedEntry() {
    const entryId = state.editingEntryId;
    const content = document.getElementById('edit-content-input').value.trim();
    const entryDate = document.getElementById('edit-date-input').value;
    if (!content) {
      showToast('内容不能为空哦');
      return;
    }
    const tags = extractTagsFromText(content);
    try {
      const updated = await DataAPI.updateEntry(state.pin, entryId, content, tags, entryDate);
      const idx = state.entries.findIndex((e) => e.id === entryId);
      if (idx !== -1) state.entries[idx] = updated;
      closeModal('modal-edit');
      renderAll();
      showToast('已保存修改 ✨');
    } catch (err) {
      handleRpcError(err);
    }
  }

  // 删除确认弹窗
  function openDeleteModal(entryId) {
    state.deletingEntryId = entryId;
    openModal('modal-delete');
  }

  async function confirmDeleteEntry() {
    const entryId = state.deletingEntryId;
    if (!entryId) return;
    try {
      await DataAPI.deleteEntry(state.pin, entryId);
      state.entries = state.entries.filter((e) => e.id !== entryId);
      closeModal('modal-delete');
      renderAll();
      showToast('记录已删除');
    } catch (err) {
      handleRpcError(err);
    }
  }

  // 随机时光胶囊
  let lastCapsuleId = null;
  function openTimeCapsule() {
    if (state.entries.length === 0) {
      showToast('还没有历史记录，先写下第一条成功小事吧！');
      return;
    }
    renderRandomCapsule();
    openModal('modal-capsule');
  }

  function renderRandomCapsule() {
    let pool = state.entries;
    if (pool.length > 1 && lastCapsuleId) {
      pool = pool.filter((e) => e.id !== lastCapsuleId);
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    lastCapsuleId = pick.id;

    const member = MEMBERS[pick.author] || MEMBERS.dada;
    const tags = Array.isArray(pick.tags) && pick.tags.length ? pick.tags : extractTagsFromText(pick.content);
    const bodyText = stripLeadingTags(pick.content, tags) || pick.content;
    const reactions = pick.reactions || { clap: 0, hug: 0, creative: 0 };

    document.getElementById('capsule-body').innerHTML = `
      <div class="flex items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-2">
          <div class="w-9 h-9">${member.avatarSvg}</div>
          <div>
            <div class="text-sm font-bold text-stone-800">${member.name}</div>
            <div class="text-[11px] text-stone-400">${escapeHtml(pick.entry_date)}</div>
          </div>
        </div>
        <span class="text-xs font-medium text-amber-700 bg-amber-100/80 px-2.5 py-0.5 rounded-full">闪光回忆</span>
      </div>
      ${
        tags.length
          ? `<div class="flex flex-wrap gap-1.5 mb-2">${tags
              .map((t) => `<span class="inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${member.badgeClass}">${escapeHtml(t)}</span>`)
              .join('')}</div>`
          : ''
      }
      <p class="text-[15px] text-stone-800 leading-relaxed whitespace-pre-wrap">${escapeHtml(bodyText)}</p>
      <div class="mt-3 pt-2.5 border-t border-[#EAE0D2] flex items-center gap-3 text-xs text-stone-500">
        <span>👏 ${reactions.clap || 0}</span>
        <span>❤️ ${reactions.hug || 0}</span>
        <span>🎨 ${reactions.creative || 0}</span>
      </div>
    `;
  }

  // ==================== 8. 一键导出备份（JSON / CSV / Markdown） ====================
  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportAsJson() {
    const payload = {
      title: CONFIG.FAMILY_TITLE || '家庭成功日记',
      exportedAt: new Date().toISOString(),
      totalEntries: state.entries.length,
      familyTags: state.familyTags,
      entries: state.entries
    };
    downloadFile(
      `家庭成功日记_${getTodayStr()}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    showToast('已导出 JSON 备份文件 📦');
  }

  function exportAsCsv() {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['日期', '成员', '标签', '内容', '厉害了👏', '抱抱你❤️', '创意满分🎨', '创建时间'];
    const rows = state.entries.map((e) => {
      const mName = (MEMBERS[e.author] && MEMBERS[e.author].name) || e.author;
      const tags = (Array.isArray(e.tags) ? e.tags : []).join(' ');
      const r = e.reactions || {};
      return [
        e.entry_date,
        mName,
        tags,
        e.content,
        r.clap || 0,
        r.hug || 0,
        r.creative || 0,
        e.created_at || ''
      ]
        .map(escapeCsv)
        .join(',');
    });
    // Add UTF-8 BOM for Windows Excel compatibility
    const csv = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
    downloadFile(`家庭成功日记_${getTodayStr()}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('已导出 CSV 表格文件 📊');
  }

  function exportAsMarkdown() {
    const title = CONFIG.FAMILY_TITLE || '大大、小小、九九的成功日记';
    const lines = [
      `# ${title}`,
      '',
      `> 导出时间：${new Date().toLocaleString('zh-CN')} · 共 ${state.entries.length} 件成功小事`,
      ''
    ];

    const byDate = new Map();
    state.entries.forEach((e) => {
      if (!byDate.has(e.entry_date)) byDate.set(e.entry_date, []);
      byDate.get(e.entry_date).push(e);
    });

    byDate.forEach((items, date) => {
      lines.push(`## ${date}`);
      lines.push('');
      items.forEach((e) => {
        const mName = (MEMBERS[e.author] && MEMBERS[e.author].name) || e.author;
        const r = e.reactions || {};
        const stamps = `（👏 ${r.clap || 0} · ❤️ ${r.hug || 0} · 🎨 ${r.creative || 0}）`;
        lines.push(`- **${mName}**：${e.content} ${stamps}`);
      });
      lines.push('');
    });

    downloadFile(`家庭成功日记_${getTodayStr()}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    showToast('已导出 Markdown 日记本 📝');
  }

  // ==================== 9. 门禁与初始化 ====================
  function updateModeBadges() {
    const titleEl = document.getElementById('app-title');
    if (CONFIG.FAMILY_TITLE) {
      titleEl.textContent = CONFIG.FAMILY_TITLE;
      document.title = CONFIG.FAMILY_TITLE;
    }

    const badge = document.getElementById('sync-badge');
    const settingsModeText = document.getElementById('settings-mode-text');
    const settingsModeDesc = document.getElementById('settings-mode-desc');
    const resetDemoBtn = document.getElementById('btn-reset-demo');

    if (IS_CLOUD_MODE) {
      badge.className = 'inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>云端同步';
      settingsModeText.textContent = 'Supabase 云端多端同步';
      settingsModeText.className = 'font-semibold text-emerald-700';
      settingsModeDesc.textContent = '已启用数据库 RPC 家庭暗号保护，大大、小小、九九的记录实时同步。';
      resetDemoBtn.classList.add('hidden');
    } else {
      badge.className = 'inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>本地演示';
      settingsModeText.textContent = '本地演示模式 (localStorage)';
      settingsModeText.className = 'font-semibold text-amber-700';
      settingsModeDesc.textContent = '当前数据仅保存在本机浏览器。填好 config.js 中的 Supabase 信息即可无缝升级全家云端同步。';
      resetDemoBtn.classList.remove('hidden');
    }
  }

  function showPinGate(show) {
    const gate = document.getElementById('pin-gate');
    const shell = document.getElementById('app-shell');
    const demoHint = document.getElementById('pin-demo-hint');
    const demoCode = document.getElementById('demo-pin-code');

    if (show) {
      gate.classList.remove('hidden');
      shell.classList.add('hidden');
      if (!IS_CLOUD_MODE) {
        demoCode.textContent = DEMO_PIN;
        demoHint.classList.remove('hidden');
      } else {
        demoHint.classList.add('hidden');
      }
      setTimeout(() => document.getElementById('pin-input').focus(), 80);
    } else {
      gate.classList.add('hidden');
      shell.classList.remove('hidden');
    }
  }

  async function unlockWithPin(pin) {
    const errEl = document.getElementById('pin-error');
    const submitBtn = document.getElementById('pin-submit-btn');
    errEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = '验证中...';

    try {
      // 单次请求同时完成暗号校验与拉取全量数据（减少一半网络往返）
      const data = await DataAPI.fetchAll(pin);
      state.pin = pin;
      localStorage.setItem(STORAGE_KEYS.PIN, pin);
      state.entries = data.entries;
      state.familyTags = data.familyTags;
      document.getElementById('entry-date-input').value = getTodayStr();
      renderAll();
      showPinGate(false);
      return true;
    } catch (err) {
      const msg = String(err && (err.message || err));
      if (msg.includes('INVALID_PIN')) {
        errEl.textContent = '暗号不对哦，再试一次吧~';
      } else {
        console.error(err);
        errEl.textContent = '连接云端失败，请检查 config.js 配置或网络';
      }
      errEl.classList.remove('hidden');
      return false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '解锁家庭日记本';
    }
  }

  async function loadAndRenderApp() {
    const data = await DataAPI.fetchAll(state.pin);
    state.entries = data.entries;
    state.familyTags = data.familyTags;
    document.getElementById('entry-date-input').value = getTodayStr();
    renderAll();
  }

  function bindEvents() {
    // PIN 表单
    document.getElementById('pin-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pin = document.getElementById('pin-input').value.trim();
      if (!pin) return;
      await unlockWithPin(pin);
    });

    document.getElementById('demo-quick-enter').addEventListener('click', () => {
      unlockWithPin(DEMO_PIN);
    });

    // 顶部三人一键身份切换
    document.querySelectorAll('.author-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextAuthor = btn.getAttribute('data-member');
        if (!MEMBERS[nextAuthor]) return;
        state.currentAuthor = nextAuthor;
        localStorage.setItem(STORAGE_KEYS.AUTHOR, nextAuthor);
        renderAuthorSwitcher();
        renderComposer();
        renderTimeline();
      });
    });

    // 输入框监听（实时高亮已选标签 + 多行计数提示）
    const textarea = document.getElementById('entry-textarea');
    textarea.addEventListener('input', () => {
      renderComposer();
    });
    textarea.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handlePublish();
      }
    });

    // 发布按钮
    document.getElementById('btn-publish').addEventListener('click', handlePublish);

    // 查看视角筛选胶囊（联动热力图 + 时光流）
    document.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewFilter = btn.getAttribute('data-filter');
        renderViewFilters();
        renderHeatmap();
        renderTimeline();
      });
    });

    // 热力图月份切换
    document.getElementById('btn-prev-month').addEventListener('click', () => {
      state.heatmapMonth -= 1;
      if (state.heatmapMonth < 0) {
        state.heatmapMonth = 11;
        state.heatmapYear -= 1;
      }
      renderHeatmap();
    });

    document.getElementById('btn-next-month').addEventListener('click', () => {
      state.heatmapMonth += 1;
      if (state.heatmapMonth > 11) {
        state.heatmapMonth = 0;
        state.heatmapYear += 1;
      }
      renderHeatmap();
    });

    // 清除热力图日期筛选
    document.getElementById('btn-clear-date-filter').addEventListener('click', () => {
      state.selectedDateFilter = null;
      renderHeatmap();
      renderTimeline();
    });

    // 顶部功能按钮
    document.getElementById('btn-time-capsule').addEventListener('click', openTimeCapsule);
    document.getElementById('btn-capsule-again').addEventListener('click', renderRandomCapsule);
    document.getElementById('btn-settings').addEventListener('click', () => openModal('modal-settings'));

    // 标签编辑器按钮
    document.getElementById('btn-add-tag').addEventListener('click', addDraftTag);
    document.getElementById('tag-editor-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addDraftTag();
      }
    });
    document.getElementById('btn-reset-tags').addEventListener('click', () => {
      state.tagDraft = [...DEFAULT_TAGS[state.currentAuthor]];
      renderTagDraftList();
      showToast('已恢复默认 5 个标签，点击保存生效');
    });
    document.getElementById('btn-save-tags').addEventListener('click', saveDraftTags);

    // 编辑 / 删除弹窗按钮
    document.getElementById('btn-save-edit').addEventListener('click', saveEditedEntry);
    document.getElementById('btn-confirm-delete').addEventListener('click', confirmDeleteEntry);

    // 设置弹窗：导出与同步
    document.getElementById('btn-export-json').addEventListener('click', exportAsJson);
    document.getElementById('btn-export-csv').addEventListener('click', exportAsCsv);
    document.getElementById('btn-export-md').addEventListener('click', exportAsMarkdown);

    document.getElementById('btn-refresh-data').addEventListener('click', async () => {
      try {
        await loadAndRenderApp();
        closeModal('modal-settings');
        showToast('数据已同步最新 🔄');
      } catch (err) {
        handleRpcError(err);
      }
    });

    document.getElementById('btn-reset-demo').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEYS.DEMO_ENTRIES);
      localStorage.removeItem(STORAGE_KEYS.DEMO_TAGS);
      state.entries = loadDemoEntries();
      state.familyTags = loadDemoTags();
      closeModal('modal-settings');
      renderAll();
      showToast('已恢复示例演示数据');
    });

    document.getElementById('btn-lock-app').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEYS.PIN);
      localStorage.removeItem(STORAGE_KEYS.CLOUD_SNAPSHOT);
      state.pin = '';
      document.getElementById('pin-input').value = '';
      closeModal('modal-settings');
      showPinGate(true);
    });

    // 通用关闭弹窗（按钮 + 点击遮罩）
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
    });

    ['modal-tags', 'modal-edit', 'modal-capsule', 'modal-settings', 'modal-delete'].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener('click', (e) => {
        if (e.target === el) closeModal(id);
      });
    });
  }

  async function init() {
    renderStaticAvatars();
    updateModeBadges();
    bindEvents();

    // Register PWA Service Worker
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const savedPin = localStorage.getItem(STORAGE_KEYS.PIN);
    if (savedPin) {
      state.pin = savedPin;
      // 优先用本地快照 0.1 秒秒开页面，后台静默拉取云端最新数据
      const snapshot = IS_CLOUD_MODE ? loadCloudSnapshot() : null;
      if (snapshot) {
        state.entries = snapshot.entries;
        if (snapshot.familyTags) state.familyTags = snapshot.familyTags;
        document.getElementById('entry-date-input').value = getTodayStr();
        renderAll();
        showPinGate(false);
        loadAndRenderApp().catch((err) => {
          const msg = String(err && (err.message || err));
          if (msg.includes('INVALID_PIN')) {
            handleRpcError(err);
          }
        });
        return;
      }

      const ok = await unlockWithPin(savedPin);
      if (ok) return;
    }
    showPinGate(true);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
