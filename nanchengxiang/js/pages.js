/* ============================================















   pages.js — 所有页面渲染函数















   ============================================ */































const Pages = {};































/* ---- 登录页 ---- */















/* ---- 登录页（v106：统一口令 + 选人登录） ---- */

Pages._loginStep = 'pass';

Pages._peopleKeyword = '';

Pages._peopleRetry = 0;

Pages._peopleTimer = null;

Pages.login = function() {

  const el = document.getElementById('page-login');

  if (!el) return;

  // 本设备已通过口令校验则自动跳过口令，直接进入选人

  Pages._loginStep = App.isDeviceVerified() ? 'person' : 'pass';

  Pages._peopleRetry = 0;

  Pages.renderLogin();

};

Pages.renderLogin = function() {

  const el = document.getElementById('page-login');

  if (!el) return;

  let html = '<div class="login-page">';

  html += '<div class="login-logo">&#9749;</div>';

  html += '<div class="login-title">南城香协作终端</div>';

  html += '<div class="login-subtitle">门店协作管理平台</div>';

  if (Pages._loginStep === 'pass') {

    html += '<div class="phone-login-card">';

    html += '<div class="card-title">访问口令</div>';

    html += '<div class="phone-input-group">';

    html += '<input type="password" id="access-pass-input" class="phone-input" placeholder="请输入访问口令" maxlength="32" onkeydown="if(event.key===\'Enter\'){Pages.doPassVerify();}">';

    html += '</div>';

    html += '<button class="sms-btn" id="pass-btn" onclick="Pages.doPassVerify()">进入</button>';

    html += '<div class="login-pass-tip">口令由总部统一下发，验证通过后本设备将自动记住</div>';

    html += '</div>';

  } else {

    html += Pages.personStepHtml();

    html += '<div class="login-divider"><span>或</span></div>';

    html += '<button class="skip-btn" onclick="App.quickLogin(); location.hash=\'#home\';">跳过登录，直接预览首页</button>';

    html += '<button class="skip-btn clear-memory-btn" onclick="Pages.clearDeviceMemory()">清除本设备记忆（下次需重新输入口令）</button>';

  }

  html += '</div>';

  el.innerHTML = html;

  if (Pages._loginStep === 'pass') {

    const box = document.getElementById('access-pass-input');

    if (box) box.focus();

  } else {

    Pages.renderPeopleList();

  }

};

Pages.personStepHtml = function() {

  let h = '';

  h += '<div class="phone-login-card">';

  h += '<div class="card-title">选择本人姓名</div>';

  h += '<div class="phone-input-group">';

  h += '<input type="text" id="people-search" class="phone-input" placeholder="搜索姓名 / 门店 / 部门" value="' + Pages.esc(Pages._peopleKeyword) + '" oninput="Pages.onPeopleSearch()">';

  h += '</div>';

  h += '<div class="people-list" id="people-list"></div>';

  h += '</div>';

  return h;

};

Pages.esc = function(s) {

  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

};

/* ---- 口令校验 ---- */

Pages.doPassVerify = function() {

  const box = document.getElementById('access-pass-input');

  const val = box ? box.value : '';

  if (!val) { App.toast('请输入访问口令'); if (box) box.focus(); return; }

  if (!App.verifyPasscode(val)) { App.toast('口令不正确，请重新输入'); if (box) { box.value = ''; box.focus(); } return; }

  App.rememberDevice();

  Pages._loginStep = 'person';

  App.toast('口令验证通过，本设备已记住');

  Pages.renderLogin();

};

Pages.clearDeviceMemory = function() {

  App.forgetDevice();

  Pages._loginStep = 'pass';

  Pages._peopleKeyword = '';

  App.toast('已清除本设备记忆，请重新输入口令');

  Pages.renderLogin();

};

/* ---- 人员列表（来源 users 表） ---- */

Pages.peopleSource = function() { return App.getUsers() || []; };

Pages.onPeopleSearch = function() {

  const box = document.getElementById('people-search');

  Pages._peopleKeyword = box ? box.value : '';

  Pages.renderPeopleList();

};

Pages.personLabel = function(user, dupCount) {

  const name = user.name || '未命名';

  if (dupCount > 1) {

    // 重名人员用「姓名·门店/部门」区分

    return name + ' · ' + (user.store || user.area || user.role || '未标注');

  }

  return name;

};

Pages.renderPeopleList = function() {

  const box = document.getElementById('people-list');

  if (!box || Pages._loginStep !== 'person') return;

  if (Pages._peopleTimer) { clearTimeout(Pages._peopleTimer); Pages._peopleTimer = null; }

  const list = Pages.peopleSource();

  if (!list.length) {

    box.innerHTML = '<div class="people-empty">人员数据尚未同步完成，请检查网络后刷新重试</div>';

    // 云数据仍在同步时自动重试渲染

    if (App.supabase && !App.dataReady && Pages._peopleRetry < 40) {

      Pages._peopleRetry++;

      Pages._peopleTimer = setTimeout(function() { Pages.renderPeopleList(); }, 500);

    }

    return;

  }

  const kw = (Pages._peopleKeyword || '').trim().toLowerCase();

  const dup = {};

  for (let i = 0; i < list.length; i++) {

    const n = list[i].name || '';

    dup[n] = (dup[n] || 0) + 1;

  }

  const hit = [];

  for (let j = 0; j < list.length; j++) {

    const u = list[j];

    if (!kw) { hit.push(u); continue; }

    const text = ((u.name || '') + ' ' + (u.store || '') + ' ' + (u.area || '') + ' ' + (u.role || '') + ' ' + (u.phone || '')).toLowerCase();

    if (text.indexOf(kw) >= 0) hit.push(u);

  }

  if (!hit.length) {

    box.innerHTML = '<div class="people-empty">没有匹配的人员，请检查姓名是否输入有误</div>';

    return;

  }

  let html = '';

  for (let k = 0; k < hit.length; k++) {

    const u = hit[k];

    const label = Pages.personLabel(u, dup[u.name || ''] || 0);

    const place = u.store || u.area || '';

    const meta = (u.role || '') + (place ? ' · ' + place : '');

    html += '<div class="people-item" onclick="Pages.doPersonLogin(\'' + u.id + '\')">';

    html += '<div class="people-name">' + Pages.esc(label) + '</div>';

    if (meta) html += '<div class="people-meta">' + Pages.esc(meta) + '</div>';

    html += '</div>';

  }

  box.innerHTML = html;

};

Pages.doPersonLogin = function(userId) {

  const list = Pages.peopleSource();

  let user = null;

  for (let i = 0; i < list.length; i++) {

    if (list[i].id === userId) { user = list[i]; break; }

  }

  if (!user) { App.toast('未找到该人员，请刷新页面后重试'); return; }

  if (!user.phone) { App.toast('该人员未登记手机号，请联系管理员'); return; }

  Pages._phoneLoginNumber = '';

  // 复用原有「按手机号精确匹配」的登录流程

  Pages._doPhoneLoginCore(user.phone);

};

Pages._phoneLoginNumber = '';































Pages.onPhoneInput = function() {















  var phone = document.getElementById('phone-input').value.replace(/\D/g,'');















  var btn = document.getElementById('sms-btn');















  btn.disabled = phone.length !== 11;















  // 回车直接登录















  if (phone.length === 11) {















    document.getElementById('phone-input').onkeydown = function(e) {















      if (e.key === 'Enter') Pages.doPhoneLogin();















    };















  }















};































Pages.doPhoneLogin = function() {















  var phone = document.getElementById('phone-input').value.replace(/\D/g,'');















  if (phone.length !== 11) { App.toast('请输入完整手机号'); return; }















  Pages._phoneLoginNumber = phone;















  App._phoneLoginNumber = phone;































  // 数据尚未从云端同步完成时，等待后重试















  if (!App.dataReady && App.supabase) {















    var btn = document.getElementById('sms-btn');















    if (btn) { btn.disabled = true; btn.textContent = '同步中...'; }















    var retry = 0;















    var self = this;















    var timer = setInterval(function() {















      retry++;















      if (App.dataReady || retry > 40) {















        clearInterval(timer);















        if (btn) { btn.disabled = false; btn.textContent = '登录'; }















        if (App.dataReady) {















          self._doPhoneLoginCore(phone);















        } else {















          App.toast('数据同步超时，请刷新页面重试');















        }















      }















    }, 500);















    return;















  }































  this._doPhoneLoginCore(phone);















};































Pages._doPhoneLoginCore = function(phone) {















  var users = App.getUsers();
  if (!users || !users.length) { App.toast('无法连接服务器且本机无账号缓存，请检查网络后刷新重试'); return; }  // v90: 云同步失败/无缓存时明确提示，不再误报未注册















  var user = null;















  for (var i = 0; i < users.length; i++) {















    if (users[i].phone === phone) {















      user = users[i];















      break;















    }















  }















  if (!user) {















    var seedUsers = [];  // v91: 禁用演示号 fallback 登录，仅允许云库白名单账号















    for (var j = 0; j < seedUsers.length; j++) {















      if (seedUsers[j].phone === phone) {















        user = seedUsers[j];















        break;















      }















    }















    if (!user) {















      App.toast('该手机号未注册，请联系管理员');















      return;















    }















  }















  if (App.login(user.id)) {















    App.toast('登录成功');















    location.hash = '#home';















  }















};































/* ---- 首页 ---- */















/* ===== v114 板块开关：页面模板（innerHTML）重建后统一再应用一次，避免首屏残留 ===== */
Pages._applyFeatureFlags = function() {
  try {
    if (typeof App !== 'undefined' && App && typeof App.applyFeatureFlags === 'function') {
      App.applyFeatureFlags();
    }
  } catch (e) {
    if (window.console) console.warn('[FEATURES] applyFeatureFlags failed', e);
  }
};

Pages.home = function() {















  const el = document.getElementById('page-home');















  if (!el) return;















  const user = App.currentUser;















  const stores = App.getStores();















  const penalties = App.getPenalties();















  const complaints = App.getComplaints();















  const onlineRecords = App.getOnlineRecords();















  const offlineRecords = App.getOfflineRecords();































  let html = '';































  /* 用户个人信息卡片 */















  var roleNames = App.Permissions.roleNames;















  var roleBadgeColors = App.Permissions.roleBadgeColors;















  html += '<div class="user-profile">';















  html += '<div class="user-avatar" style="background:' + (roleBadgeColors[user.role] || '#888') + '">' + (user.name || '?')[0] + '</div>';















  html += '<div class="user-info-text">';















  html += '<div class="user-name">' + (user.name || '未登录') + '</div>';















  html += '<div class="user-role">' + (roleNames[user.role] || user.role) + ' · ' + ((App.Portals && App.Portals.nameOf(user.role)) || '') + '</div>';















  if (user.store) {















    html += '<div class="user-shop">' + user.store + '</div>';















  } else if (user.area) {















    html += '<div class="user-shop">管辖区域：' + user.area + '</div>';















  }















  html += '</div>';















  html += '<div class="user-arrow" onclick="App.logout()" title="退出登录">\u{23FB}</div>';















  html += '</div>';































  if (user.role === '店长') {















    // 店长看自己门店















    const store = stores.find(s => s.id === user.storeId) || {};















    const storePenalties = penalties.filter(p => p.storeId === user.storeId);















    const storeComplaints = complaints.filter(c => c.storeId === user.storeId);















    const pendingPenalty = storePenalties.filter(p => p.status === '待补填').length;















    const pendingComplaint = storeComplaints.filter(c => c.status === '待处理').length;































    // 找门店得分（从线下稽核记录）















    const storeOffline = offlineRecords.filter(r => r.storeId === user.storeId);















    const latestScore = storeOffline.length > 0 ? storeOffline[storeOffline.length - 1].score : 85;































    html += Pages._homeYesterdaySection(user);
    html += '<div class="card">';















    html += '<div class="card-title">\u{1F3EA} ' + (store.name || '') + '</div>';















    const cls = latestScore >= 85 ? 'high' : (latestScore >= 70 ? 'mid' : 'low');















    html += '<div class="score-circle ' + cls + '" data-feature="inspection">' + latestScore + '</div>';















    html += '<div data-feature="inspection" style="text-align:center;color:var(--text-secondary);font-size:12px;">最新稽核得分</div>';















    html += '</div>';































    html += '<div class="stats-row">';















    html += '<div class="stat-card" onclick="location.hash=\'#penalty\'">';















    html += '<div class="stat-num" style="color:' + (pendingPenalty > 0 ? 'var(--status-overdue)' : 'var(--primary)') + '">' + pendingPenalty + '</div>';















    html += '<div class="stat-label">待处理处罚</div></div>';















    html += '<div class="stat-card" onclick="location.hash=\'#complaint\'">';















    html += '<div class="stat-num" style="color:' + (pendingComplaint > 0 ? 'var(--status-pending)' : 'var(--primary)') + '">' + pendingComplaint + '</div>';















    html += '<div class="stat-label">待处理差评</div></div>';















    html += '</div>';































    // 有待处理差评时醒目提示















    if (pendingComplaint > 0) {















      html += '<div class="alert-card" onclick="location.hash=\'#complaint\'">';















      html += '<span class="alert-icon">\u{1F514}</span>';















      html += '您有 <b>' + pendingComplaint + '</b> 条新差评待处理，请点击填写责任人并生成处罚';















      html += '</div>';















    }































    html += '<div class="quick-entries">';















    html += '<div class="quick-entry" data-feature="inspection" onclick="location.hash=\'#inspectionResults\'"><span class="qe-icon">\u{1F4CB}</span>检查结果</div>';


    if (App.canSubmitCorrection(user)) {
      html += '<div class="quick-entry" data-feature="inspection" onclick="location.hash=\'#correction\'"><span class="qe-icon">\u{1F527}</span>本店整改</div>';
    }















    html += '<div class="quick-entry" data-feature="penalty" onclick="location.hash=\'#penalty\'"><span class="qe-icon">\u{26A0}</span>处罚登记</div>';















    html += '<div class="quick-entry" onclick="location.hash=\'#complaint\'"><span class="qe-icon">\u{1F4AC}</span>差评申诉</div>';















    html += '<div class="quick-entry" onclick="location.hash=\'#dashboard\'"><span class="qe-icon">\u{1F4CA}</span>数据看板</div>';

    if (App.Permissions.canAccess(user.role, 'ssc_submit')) {
      html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F4E8}</span>SSC 申请提报</div>';
    }















    html += '</div>';































  } else if (user.role === '线上稽核' || user.role === '线下稽核' || user.role === '稽核员') {















    const todayRecords = user.role === '线上稽核'















      ? onlineRecords.filter(r => r.inspector === user.name)















      : offlineRecords.filter(r => r.inspector === user.name);















    const todayCount = todayRecords.length;































    html += '<div class="card">';















    html += '<div class="card-title">\u{1F4C5} 今日工作</div>';















    html += '<div class="stats-row">';















    html += '<div class="stat-card"><div class="stat-num">' + todayCount + '</div><div class="stat-label">今日提交</div></div>';















    html += '<div class="stat-card"><div class="stat-num">' + stores.length + '</div><div class="stat-label">管辖门店</div></div>';















    html += '</div></div>';































    html += '<div class="quick-entries">';















    if (user.role === '线上稽核') {















      html += '<div class="quick-entry" data-feature="inspection" onclick="location.hash=\'#inspection\'"><span class="qe-icon">\u{1F4DD}</span>线上检查录入</div>';















    } else {















      html += '<div class="quick-entry" data-feature="inspection" onclick="location.hash=\'#offline-inspect\'"><span class="qe-icon">\u{1F50D}</span>线下检查录入</div>';















    }















    html += '<div class="quick-entry" onclick="location.hash=\'#complaint\'"><span class="qe-icon">\u{1F4AC}</span>差评申诉</div>';













    if (App.Permissions.canAccess(user.role, 'ssc_receive')) {
      html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F4E5}</span>SSC 申请接收分发</div>';
    }



    html += '<div class="quick-entry" onclick="location.hash=\'#dashboard\'"><span class="qe-icon">\u{1F4CA}</span>数据看板</div>';















    html += '</div>';































  } else if (user.role === '职能部门' || user.role === '优化部') {
    /* v105: 职能部门端工作台——本部门 SSC 申请办理 */
    var _fd = Pages._sscMyDept() || '职能部门';
    var _fl = (App.getSscTickets() || []).filter(function(t) { return t && t.department === _fd; });
    var _fdone = 0, _fdo = 0;
    _fl.forEach(function(t) { if (t.status === '已闭环') _fdone++; else _fdo++; });
    html += '<div class="card">';
    html += '<div class="card-title">\u{1F3E2} ' + Pages._esc(_fd) + ' · 申请办理</div>';
    html += '<div class="stats-row">';
    html += '<div class="stat-card"><div class="stat-num">' + _fdo + '</div><div class="stat-label">待办理</div></div>';
    html += '<div class="stat-card"><div class="stat-num">' + _fdone + '</div><div class="stat-label">已闭环</div></div>';
    html += '</div>';
    html += '</div>';
    html += '<div class="section-title">常用功能</div>';
    html += '<div class="quick-entries">';
    html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F4CB}</span>SSC 申请办理</div>';
    html += '</div>';
  } else if (user.role === '总部经理') {

    // v101: 总部经理——领导看板 + SSC 共享服务工单
    html += '<div class="quick-entries">';
    html += '<div class="quick-entry" onclick="location.hash=\'#dashboard\'"><span class="qe-icon">\u{1F4CA}</span>领导看板</div>';
    html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F3E2}</span>SSC</div>';
    html += '</div>';

  } else if (user.role === '客服' || user.role === '营运') {
      /* v102: 职能端工作台——稽核结果 + SSC 提报 */
      html += '<div class="quick-entries">';
      html += '<div class="quick-entry" data-feature="inspection" onclick="location.hash=\'#inspectionResults\'"><span class="qe-icon">\u{1F4CB}</span>稽核结果</div>';
      html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F3E2}</span>SSC 申请</div>';
      if (Pages._sscCap().receive) {
        html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F4E5}</span>SSC 接收分发</div>';
      }
      if (Pages._sscCap().handle) {
        html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F4CB}</span>SSC 申请办理</div>';
      }
      html += '<div class="quick-entry" onclick="location.hash=\'#dashboard\'"><span class="qe-icon">\u{1F4CA}</span>数据看板</div>';
      html += '</div>';
    } else if (user.role === '供应链') {
      /* v102: 供应链端工作台——工单处理（不提报） */
      html += '<div class="quick-entries">';
      html += '<div class="quick-entry" onclick="location.hash=\'#supplyChain\'"><span class="qe-icon">\u{1F69A}</span>供应链工单</div>';
      html += '</div>';
    } else if (user.role === '总部' || user.role === '区域教练' || user.role === 'admin') {
      /* v103: 区域教练按所属区域收口（门店/处罚/差评仅统计本区域） */
      var _coachScoped = (user.role === '区域教练') && !!user.area;
      var _scopeStores = _coachScoped ? stores.filter(function(s) { return s && s.region === user.area; }) : stores;
      var _scopeIds = {};
      _scopeStores.forEach(function(s) { if (s && s.id) _scopeIds[s.id] = 1; });
      var _scopePenalties = _coachScoped ? penalties.filter(function(p) { return p && p.storeId && _scopeIds[p.storeId]; }) : penalties;
      var _scopeComplaints = _coachScoped ? complaints.filter(function(c) { return c && c.storeId && _scopeIds[c.storeId]; }) : complaints;















    const totalPenalties = _scopePenalties.length;















    const donePenalties = _scopePenalties.filter(p => p.status === '已闭环').length;















    const totalComplaints = _scopeComplaints.length;















    const appealedComplaints = _scopeComplaints.filter(c => c.status === '已申诉' && c.appealResult === '通过').length;































    html += '<div class="stats-row">';















    html += '<div class="stat-card"><div class="stat-num">' + _scopeStores.length + '</div><div class="stat-label">' + (_coachScoped ? '管辖门店' : '门店总数') + '</div></div>';















    html += '<div class="stat-card" data-feature="penalty"><div class="stat-num">' + totalPenalties + '</div><div class="stat-label">处罚总数</div></div>';















    html += '</div>';































    html += '<div class="stats-row">';















    html += '<div class="stat-card" data-feature="penalty"><div class="stat-num">' + donePenalties + '</div><div class="stat-label">已闭环处罚</div></div>';















    html += '<div class="stat-card"><div class="stat-num">' + totalComplaints + '</div><div class="stat-label">差评总数</div></div>';















    html += '</div>';































    html += '<div class="card">';















    html += '<div class="card-title">闭环率</div>';















    const closeRate = totalPenalties > 0 ? Math.round(donePenalties / totalPenalties * 100) : 0;















    html += '<div style="font-size:22px;font-weight:700;color:var(--primary)">' + closeRate + '%</div>';















    html += '<div class="progress-bar"><div class="progress-fill green" style="width:' + closeRate + '%"></div></div>';















    html += '</div>';































    html += '<div class="quick-entries">';















    html += '<div class="quick-entry" onclick="location.hash=\'#dashboard\'"><span class="qe-icon">\u{1F4CA}</span>领导看板</div>';















    html += '<div class="quick-entry" data-feature="penalty" onclick="location.hash=\'#penalty\'"><span class="qe-icon">\u{26A0}</span>处罚管理</div>';















    html += '<div class="quick-entry" onclick="location.hash=\'#complaint\'"><span class="qe-icon">\u{1F4AC}</span>差评审核</div>';















    if (App.Permissions.canAccess(user.role, 'inspection')) {















      html += '<div class="quick-entry" data-feature="inspection" onclick="location.hash=\'#inspection\'"><span class="qe-icon">\u{1F4CB}</span>检查记录</div>';















    }















    if (user.role === 'admin' || user.role === '总部' || user.role === '区域教练') {
      html += '<div class="quick-entry" onclick="location.hash=\'#ssc\'"><span class="qe-icon">\u{1F3E2}</span>SSC</div>';
    }

    if (user.role === '总部' || user.role === 'admin') {















      html += '<div class="quick-entry" onclick="location.hash=\'#admin\'"><span class="qe-icon">\u{1F465}</span>用户管理</div>';















    }















    html += '</div>';















  }































  html += Pages._homeConfirmCard(user);
  html += Pages._homeRegionConfirmCard(user);
  html += Pages._installCardHtml();
  el.innerHTML = html;
  /* v114：首页模板重建后必定再应用一次板块开关（杜绝首屏残影） */
  if (typeof Pages._applyFeatureFlags === 'function') Pages._applyFeatureFlags();















};

/* ==================== 店长首页 · 门店日报（昨日概览看板） ==================== */
Pages._homeYesterdaySection = function(user) {
  if (!user || !user.storeId) return '';
  var esc = Pages._esc || function(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var clip = function(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  var pad2 = function(n) { return n < 10 ? '0' + n : String(n); };
  var fmt = function(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  // 看板日期偏移：0 = 昨日（默认），>0 = 往前 N 天；不得早于昨日（offset 不取负）
  var offset = (typeof Pages._ybOffset === 'number' && Pages._ybOffset >= 0) ? Math.floor(Pages._ybOffset) : 0;
  var base = new Date();
  base.setHours(0, 0, 0, 0);
  // 本地日历日构造，避免 DST 导致的 86400000 误差
  var cursor = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1 - offset);
  var curDate = fmt(cursor);
  var prevDate = fmt(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1));
  var subText = offset === 0 ? '昨日 ' + curDate : (offset === 1 ? '前天 ' + curDate : '往前 ' + offset + ' 天 · ' + curDate);
  var isDate = function(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); };
  var sameDay = function(v, k) { return isDate(v) && v === k; };
  var mine = function(list) { return (list || []).filter(function(r) { return r && r.storeId === user.storeId; }); };
  var canSup = App.Permissions.canAccess(user.role, 'supply_chain');
  var penalties = mine(App.getPenalties());
  var complaints = mine(App.getComplaints());
  var supply = canSup ? mine(App.getSupplyIssues()) : [];
  var curPen = penalties.filter(function(r) { return sameDay(r.eventDate, curDate); });
  var prevPen = penalties.filter(function(r) { return sameDay(r.eventDate, prevDate); });
  var curCom = complaints.filter(function(r) { return sameDay(r.date, curDate); });
  var prevCom = complaints.filter(function(r) { return sameDay(r.date, prevDate); });
  var curSup = supply.filter(function(r) { return sameDay(r.date, curDate); });
  var prevSup = supply.filter(function(r) { return sameDay(r.date, prevDate); });
  var dateKey = function(r) { return r.date || r.eventDate || ''; };
  var sortRisk = function(a, b) {
    var ka = a.status === '已闭环' ? 1 : 0;
    var kb = b.status === '已闭环' ? 1 : 0;
    if (ka !== kb) return ka - kb;
    return dateKey(a) < dateKey(b) ? 1 : (dateKey(a) > dateKey(b) ? -1 : 0);
  };
  var delta = function(y, p) {
    var d = y - p;
    if (d > 0) return '<div class="yb-delta up">▲ +' + d + '</div>';
    if (d < 0) return '<div class="yb-delta down">▼ ' + d + '</div>';
    return '<div class="yb-delta flat">—</div>';
  };
  var statCard = function(hash, color, num, label, del) {
    return '<div class="yb-stat" style="border-top-color:' + color + '" onclick="location.hash=\'' + hash + '\'">' +
      '<div class="yb-num" style="color:' + color + '">' + num + '</div>' +
      '<div class="yb-label">' + label + '</div>' + del + '</div>';
  };
  var cardLabel = function(name) {
    if (offset === 0) return '昨日' + name;
    if (offset === 1) return '前天' + name;
    return name + ' · 往前' + offset + '天';
  };
  var group = function(hash, color, label, rows) {
    var h = '<div class="yb-group" data-entry-hash="' + hash + '"><div class="yb-group-head"><span class="yb-bar" style="background:' + color + '"></span>' + label + '<span class="yb-count">' + rows.length + '</span></div>';
    if (rows.length === 0) { h += '<div class="yb-none">无</div>'; }
    else {
      var show = rows.slice(0, 6);
      for (var i = 0; i < show.length; i++) h += show[i];
      if (rows.length > show.length) h += '<div class="yb-more">… 共 ' + rows.length + ' 条，点击进入列表查看全部</div>';
    }
    return h + '</div>';
  };
  var row = function(hash, color, text, status) {
    var st = '';
    if (status) st = '<span class="yb-st">' + esc(status) + '</span>';
    return '<div class="yb-item" style="border-left-color:' + color + '" onclick="location.hash=\'' + hash + '\'">' +
      '<span class="yb-txt">' + text + '</span>' + st + '</div>';
  };
  var html = '';
  html += '<div class="card yb-daily-card">';
  html += '<div class="yb-head"><div class="yb-title">门店日报</div><div class="yb-sub">' + subText + '</div></div>';
  html += '<div class="yb-nav">' +
    '<div class="yb-nav-btn" onclick="Pages._ybShift(1)">◀ 更早一天</div>' +
    '<div class="yb-nav-btn' + (offset === 0 ? ' disabled' : '') + '" onclick="Pages._ybShift(-1)">▶ 更新一天</div>' +
    '</div>';
  var curTotal = curPen.length + curCom.length + (canSup ? curSup.length : 0);
  if (curTotal === 0) {
    html += '<div class="yb-empty">该日暂无记录</div>';
  } else {
    html += '<div class="yb-stats-row">';
    html += statCard('#complaint', 'var(--primary)', curCom.length, cardLabel('差评'), delta(curCom.length, prevCom.length));
    html += statCard('#penalty', 'var(--status-pending)', curPen.length, cardLabel('处罚'), delta(curPen.length, prevPen.length));
    if (canSup) html += statCard('#supplyChain', 'var(--status-info)', curSup.length, cardLabel('供应链'), delta(curSup.length, prevSup.length));
    html += '</div>';
    var comRows = [];
    curCom.sort(sortRisk);
    curCom.forEach(function(c) { comRows.push(row('#complaint', 'var(--primary)', clip((c.platform ? c.platform + '：' : '') + (c.content || ''), 30), c.status)); });
    var penRows = [];
    curPen.sort(sortRisk);
    curPen.forEach(function(p) { penRows.push(row('#penalty', 'var(--status-pending)', clip((p.category ? p.category + '：' : '') + (p.event || ''), 30), p.status)); });
    var supRows = [];
    if (canSup) {
      curSup.sort(sortRisk);
      curSup.forEach(function(s) { supRows.push(row('#supplyChain', 'var(--status-info)', clip((s.type ? s.type + '：' : '') + (s.product || s.issue || ''), 30), s.status)); });
    }
    html += '<div class="yb-detail-title">' + (offset === 0 ? '昨日明细' : '当日明细') + '</div>';
    html += group('#complaint', 'var(--primary)', '差评', comRows);
    html += group('#penalty', 'var(--status-pending)', '处罚', penRows);
    if (canSup) html += group('#supplyChain', 'var(--status-info)', '供应链', supRows);
  }
  html += '</div>';
  return html;
};
Pages._ybShift = function(deltaDay) {
  var o = (typeof Pages._ybOffset === 'number' && Pages._ybOffset >= 0) ? Math.floor(Pages._ybOffset) : 0;
  o += deltaDay;
  if (o < 0) o = 0;
  Pages._ybOffset = o;
  Pages.home();
};































/* ---- 数据管理页（总部专享：人员管理 + 导入导出） ---- */















Pages.admin = function() {















  var user = App.currentUser;















  if (user.role !== '总部' && user.role !== 'admin') {















    var el = document.getElementById('page-admin');















    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>仅总部管理员可访问此页面</div></div>';















    return;















  }































  var html = '';































  /* ===== 人员管理 ===== */















  var users = App.getUsers();















  html += '<div class="section-title">&#128101; 用户管理（' + users.length + '人）</div>';















  html += '<div class="action-bar">';















  html += '<button class="btn btn-primary" onclick="Pages._userForm()">+ 新增人员</button>';















  html += '</div>';































  if (users.length === 0) {















    html += '<div class="empty-state">暂无人员数据</div>';















  } else {















    html += '<div class="user-list">';















    var roleMap = App.Permissions.roleBadgeColors;















    users.forEach(function(u) {















      html += '<div class="user-row">';















      html += '<div class="user-info">';















      html += '<div class="user-name">' + u.name + '</div>';















      html += '<div class="user-meta">';















      html += '<span class="user-role-tag" style="background:' + (roleMap[u.role] || '#6b7280') + '">' + (App.Permissions.roleNames[u.role] || u.role) + '</span>';















      if (u.store) html += '<span class="user-store">' + u.store + '</span>';















      if (u.area) html += '<span class="user-area">' + u.area + '</span>';















      html += '<span class="user-phone">' + (u.phone || '') + '</span>';















      html += '</div></div>';















      html += '<div class="user-actions">';















      html += '<button class="btn btn-xs" onclick="Pages._userForm(\'' + u.id + '\')">编辑</button>';















      html += '<button class="btn btn-xs btn-danger" onclick="Pages._userDelete(\'' + u.id + '\',\'' + u.name + '\')">删除</button>';















      html += '</div></div>';















    });















    html += '</div>';















  }































  /* ===== 数据导入 ===== */















  html += '<div class="section-title" style="margin-top:24px">&#128229; 数据导入</div>';































  html += '<div class="card">';















  html += '<div class="card-title">导入人员</div>';















  html += '<div class="card-desc">XLS 格式：id, 姓名, 角色(总部/线上稽核/线下稽核/区域教练/店长), 区域/区, 门店ID, 门店名, 手机号</div>';















  html += '<div style="margin:8px 0"><button class="btn btn-xs btn-outline" onclick="App.downloadTemplate(\'users\')">下载人员模板</button></div>';















  html += '<input type="file" accept=".xls,.xlsx" onchange="App.importXLS(this, \'users\')" style="display:none" id="file-users">';















  html += '<button class="btn btn-primary" style="width:100%" onclick="document.getElementById(\'file-users\').click()">选择人员 XLS 并导入</button>';















  html += '</div>';































  html += '<div class="card">';















  html += '<div class="card-title">导入门店</div>';















  html += '<div class="card-desc">XLS 格式：门店ID, 门店名, 行政区, 行政区域, 经营区, 区域, 店长, 店长称谓, 经营模式</div>';















  html += '<div style="margin:8px 0"><button class="btn btn-xs btn-outline" onclick="App.downloadTemplate(\'stores\')">下载门店模板</button></div>';















  html += '<input type="file" accept=".xls,.xlsx" onchange="App.importXLS(this, \'stores\')" style="display:none" id="file-stores">';















  html += '<button class="btn btn-primary" style="width:100%" onclick="document.getElementById(\'file-stores\').click()">选择门店 XLS 并导入</button>';















  html += '</div>';































  /* ===== 数据导出 ===== */















  html += '<div class="section-title" style="margin-top:20px">&#128228; 数据导出</div>';































  html += '<div class="card">';















  html += '<div class="card-title">导出人员数据</div>';















  html += '<button class="btn btn-outline" style="width:100%" onclick="App.exportXLS(\'users\')">下载人员 XLS</button>';















  html += '</div>';































  html += '<div class="card">';















  html += '<div class="card-title">导出处罚数据</div>';















  html += '<button class="btn btn-outline" style="width:100%" onclick="App.exportXLS(\'penalties\')">下载处罚 XLS</button>';















  html += '</div>';































  html += '<div class="card">';















  html += '<div class="card-title">导出差评数据</div>';















  html += '<button class="btn btn-outline" style="width:100%" onclick="App.exportXLS(\'complaints\')">下载差评 XLS</button>';















  html += '</div>';































  html += '<div class="card">';















  html += '<div class="card-title">导出看板汇总</div>';















  html += '<button class="btn btn-outline" style="width:100%" onclick="App.exportXLS(\'dashboard\')">下载看板 XLS</button>';















  html += '</div>';































  document.getElementById('page-admin').innerHTML = html;















};































/* ---- 人员表单弹窗 ---- */















Pages._userForm = function(id) {















  var users = App.getUsers();















  var u = id ? users.find(function(x) { return x.id === id; }) : null;















  var isEdit = !!u;















  var title = isEdit ? '编辑人员' : '新增人员';































  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" onclick="event.stopPropagation()">';















  html += '<div class="modal-header"><h3>' + title + '</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';















  html += '<div class="modal-body">';































  html += '<div class="form-group"><label>姓名</label>';















  html += '<input type="text" id="uf-name" class="form-input" value="' + (u ? u.name || '' : '') + '" placeholder="如：张三"></div>';































  html += '<div class="form-group"><label>角色</label>';















  html += '<select id="uf-role" class="form-input">';















  ['总部经理', '总部', '线上稽核', '线下稽核', '区域教练', '店长', '客服', '营运'].forEach(function(r) {















    var sel = (u && u.role === r) ? ' selected' : '';















    html += '<option value="' + r + '"' + sel + '>' + r + '</option>';















  });















  html += '</select></div>';































  html += '<div class="form-group"><label>手机号</label>';















  html += '<input type="tel" id="uf-phone" class="form-input" value="' + (u ? u.phone || '' : '') + '" placeholder="用于登录"></div>';































  html += '<div class="form-group"><label>所属区域</label>';















  html += '<input type="text" id="uf-area" class="form-input" value="' + (u ? u.area || '' : '') + '" placeholder="区域教练填写，如：经营一区"></div>';































  html += '<div class="form-group"><label>绑定门店</label>';















  html += App.renderStoreSelect('uf-storeId', stores, u ? u.storeId : '', '输入门店名称搜索...');































  html += '</div>';















  html += '<div class="modal-footer">';















  html += '<button class="btn" onclick="this.closest(\'.modal-overlay\').remove()">取消</button>';















  html += '<button class="btn btn-primary" onclick="Pages._userSave(\'' + (isEdit ? id : '') + '\')">保存</button>';















  html += '</div>';















  html += '</div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  var overlay = div.firstElementChild;















  document.body.appendChild(overlay);















  overlay.offsetHeight;















  overlay.classList.add('show');















  App.initStoreSelect('uf-storeId', App.getStores());















};































Pages._userSave = async function(id) {















  var name = (document.getElementById('uf-name') || {}).value || '';















  var role = (document.getElementById('uf-role') || {}).value || '店长';















  var phone = (document.getElementById('uf-phone') || {}).value || '';















  var area = (document.getElementById('uf-area') || {}).value || '';















  var storeId = App.getStoreSelectValue('uf-storeId');































  if (!name.trim()) return App.toast('请输入姓名');































  var storeName = '';















  if (storeId) {















    var stores = App.getStores();















    var s = stores.find(function(x) { return x.id === storeId; });















    if (s) storeName = s.name;















  }































  var data = { name: name.trim(), role: role, phone: phone.trim(), area: area.trim(), storeId: storeId, store: storeName };































  var overlay = document.querySelector('.modal-overlay');















  if (overlay) overlay.remove();































  if (id) {















    await App.updateUser(id, data);















  } else {















    await App.addUser(data);















  }















  Pages.admin();















};































Pages._userDelete = async function(id, name) {















  if (!confirm('确定删除「' + name + '」？此操作不可恢复。')) return;















  await App.deleteUser(id);















  Pages.admin();















};































/* ---- 门店检查页（线上组） ---- */















Pages._inspectionSubTabs = function(user) {



  return [



    { id: 'inspection', label: '检查记录', show: App.Permissions.canAccess(user.role, 'inspection') },



    { id: 'inspectionTemplates', label: '稽核模板', show: App.Permissions.canAccess(user.role, 'inspection') && (App.currentUser.phone === '13581922077' || App.currentUser.phone === '15081280260') },



    { id: 'inspectionFill', label: '稽核检查', show: App.Permissions.canAccess(user.role, 'inspection_edit') },



    { id: 'inspectionResults', label: '检查结果', show: App.Permissions.canAccess(user.role, 'inspection_results') },



    { id: 'inspectionIssues', label: '问题工单', show: App.Permissions.canAccess(user.role, 'inspection') },



    { id: 'inspectionWorkbench', label: '工作台', show: App.Permissions.canAccess(user.role, 'inspection') || App.Permissions.canAccess(user.role, 'inspection_results') },





  

    { id: 'correction', label: '本店整改', show: (user.role === '店长' || user.role === '总部' || user.role === 'admin' || user.role === '线上稽核' || user.role === '线下稽核' || user.role === '稽核员') },

    { id: 'permissionConfig', label: '权限配置', show: (user.role === '总部' || user.role === 'admin') },
];



};








/* ==================== Phase3 门店整改（店长提交 + 审核闭环） ==================== */
Pages._corrPhotos = [];
Pages._corrUploading = false;
Pages._corrCurrentKey = null;

Pages._corrStatusText = function(s) {
  if (s === 'approved') return '已通过';
  if (s === 'rejected') return '已驳回';
  return '待审核';
};

/* 扣分判断：issue 是否有扣分 */
Pages._issueDeducted = function(it) {
  if (it.actualScore != null && it.stdScore != null) return it.actualScore < it.stdScore;
  if (it.score != null && it.maxScore != null) return it.score < it.maxScore;
  return false;
};

/* 构建扣分项列表：[{key, kind, id, resultId, storeId, store, date, inspector, finding, score, maxScore}] */
Pages._corrDeductions = function() {
  var issues = App.getIssues() || [];
  var results = App.getResults() || [];
  var list = [];
  var issueResultIds = {};
  issues.forEach(function(it) {
    if (!Pages._issueDeducted(it)) return;
    issueResultIds[it.resultId] = true;
    list.push({
      key: 'issue:' + it.id, kind: 'issue', id: it.id, resultId: it.resultId || '',
      storeId: it.storeId || '', store: it.store || '',
      date: it.date || '', inspector: it.inspector || '',
      finding: it.description || it.content || '', category: it.category || '',
      score: (it.actualScore != null ? it.actualScore : it.score), maxScore: (it.stdScore != null ? it.stdScore : it.maxScore)
    });
  });
  results.forEach(function(r) {
    var hasDed = (r.score != null && r.maxScore != null && r.score < r.maxScore) ||
                 (r.totalScore != null && r.maxScore != null && r.totalScore < r.maxScore);
    if (!hasDed) return;
    if (issueResultIds[r.id]) return; // 已有明细 issue，避免重复
    list.push({
      key: 'result:' + r.id, kind: 'result', id: r.id, resultId: r.id,
      storeId: r.storeId || '', store: r.store || '',
      date: r.date || '', inspector: r.inspector || '',
      finding: '整单扣分（' + (r.templateName || '') + '）', category: '',
      score: (r.score != null ? r.score : r.totalScore), maxScore: r.maxScore
    });
  });
  return list;
};

/* 某扣分项的整改记录（取最新一条） */
Pages._corrRecordFor = function(key) {
  var corrs = App.getCorrections() || [];
  var match = corrs.filter(function(c) {
    return (c.issueId === key) || (key.indexOf('issue:') === 0 && c.issueId === key.slice(6)) ||
           (key.indexOf('result:') === 0 && c.issueId === key);
  });
  if (!match.length) return null;
  match.sort(function(a, b) { return (a.id || '').localeCompare(b.id || ''); });
  return match[match.length - 1];
};

Pages.correction = function() {
  var el = document.getElementById('page-correction');
  if (!el) return;
  var user = App.currentUser;
  if (!user) return;
  var canSubmit = App.canSubmitCorrection(user);
  var canReview = App.canReviewCorrection(user);
  if (!canSubmit && !canReview) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无整改权限</div></div>';
    return;
  }

  var deductions = Pages._corrDeductions();
  var corrs = App.getCorrections() || [];

  // 提交角色只看自己门店
  var myStoreId = user.storeId || '';
  if (canSubmit && !canReview && myStoreId) {
    deductions = deductions.filter(function(d) { return d.storeId === myStoreId; });
    corrs = corrs.filter(function(c) { return c.storeId === myStoreId; });
  }
  // 有审核权且无提交权（稽核员/总部）看全部；店长兼审核时（默认不兼）按门店
  if (canSubmit && canReview && myStoreId) {
    corrs = corrs.filter(function(c) { return c.storeId === myStoreId; });
  }

  var pending = deductions.filter(function(d) { return !Pages._corrRecordFor(d.key); });
  var submitted = corrs.slice().sort(function(a, b) { return (b.createdAt || '').localeCompare(a.createdAt || ''); });

  var html = '';
  var corrQueueN = Pages._corrQueueCount();
  if (corrQueueN > 0) {
    html += '<div class="corr-offline-banner">&#128190; 离线提交 ' + corrQueueN + ' 条整改待同步，联网后自动重传</div>';
  }
  var subHash = location.hash.replace('#', '');
  var subTabs = Pages._inspectionSubTabs(user);
  html += '<div class="sub-tabbar">';
  subTabs.forEach(function(t) {
    if (!t.show) return;
    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';
  });
  html += '</div>';

  html += '<div class="stats-row">';
  html += '<div class="stat-card"><div class="stat-num">' + pending.length + '</div><div class="stat-label">待整改</div></div>';
  var stPending = submitted.filter(function(c) { return c.status === 'pending_review'; }).length;
  var stApproved = submitted.filter(function(c) { return c.status === 'approved'; }).length;
  var stRejected = submitted.filter(function(c) { return c.status === 'rejected'; }).length;
  html += '<div class="stat-card"><div class="stat-num" style="color:#f59e0b">' + stPending + '</div><div class="stat-label">待审核</div></div>';
  html += '<div class="stat-card"><div class="stat-num" style="color:#10b981">' + stApproved + '</div><div class="stat-label">已通过</div></div>';
  html += '<div class="stat-card"><div class="stat-num" style="color:#ef4444">' + stRejected + '</div><div class="stat-label">已驳回</div></div>';
  html += '</div>';

  // 待整改区
  html += '<div class="card"><div class="card-title">待整改扣分项</div>';
  if (!pending.length) {
    html += '<div class="empty-state"><div class="empty-icon">&#9989;</div><div>暂无待整改项</div></div>';
  } else {
    pending.forEach(function(d) {
      html += '<div class="corr-item">';
      html += '<div style="flex:1">';
      html += '<div style="font-weight:600">' + Pages._storeName(d.storeId, d.store) + (d.category ? ' · ' + d.category : '') + '</div>';
      html += '<div style="font-size:12px;color:var(--text-secondary);margin-top:2px">' + (d.date || '') + ' · 稽核员 ' + (d.inspector || '-') + '</div>';
      html += '<div style="font-size:13px;margin-top:4px">' + (d.finding || '扣分项') + '</div>';
      html += '<div style="font-size:12px;color:#ef4444;margin-top:2px">扣分 ' + (d.score != null ? d.score : '?') + ' / ' + (d.maxScore != null ? d.maxScore : '?') + '</div>';
      html += '</div>';
      if (canSubmit) {
        html += '<div style="margin-left:8px"><button class="btn btn-sm btn-primary" onclick="Pages._openCorrectionModal(\'' + d.key + '\')">整改</button></div>';
      }
      html += '</div>';
    });
  }
  html += '</div>';

  // 已提交区
  html += '<div class="card"><div class="card-title">整改记录</div>';
  if (!submitted.length) {
    html += '<div class="empty-state"><div class="empty-icon">&#128203;</div><div>暂无整改记录</div></div>';
  } else {
    submitted.forEach(function(c) {
      var stCls = c.status === 'approved' ? '#10b981' : (c.status === 'rejected' ? '#ef4444' : '#f59e0b');
      html += '<div class="corr-item" style="align-items:flex-start">';
      html += '<div style="flex:1">';
      html += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">';
      html += '<span style="font-weight:600">' + Pages._storeName(c.storeId, '') + '</span>';
      html += '<span style="font-size:11px;padding:1px 8px;border-radius:10px;color:#fff;background:' + stCls + '">' + Pages._corrStatusText(c.status) + '</span>';
      if (c.issueId && c.issueId.indexOf('result:') === 0) html += '<span style="font-size:11px;color:var(--text-secondary)">整单扣分</span>';
      html += '</div>';
      html += '<div style="font-size:12px;color:var(--text-secondary);margin-top:2px">' + (c.createdAt || '') + ' · 提交人 ' + (c.inspector || '-') + '</div>';
      html += '<div style="font-size:13px;margin-top:4px;background:#f6f8fb;padding:6px 8px;border-radius:6px">' + (c.correctionText || '') + '</div>';
      if (c.correctionImages && c.correctionImages.length) {
        html += '<div style="margin-top:6px">';
        c.correctionImages.forEach(function(u) {
          html += '<img src="' + u + '" style="width:52px;height:52px;object-fit:cover;border-radius:6px;margin:2px;border:1px solid #dbe3ee" onclick="Pages._showPhoto(\'' + u + '\')">';
        });
        html += '</div>';
      }
      if (c.status !== 'pending_review' && (c.reviewReason || c.reviewer)) {
        html += '<div style="font-size:12px;color:var(--text-secondary);margin-top:4px">审核意见：' + (c.reviewReason || '无') + '（' + (c.reviewer || '-') + '）</div>';
      }
      html += '</div>';
      if (canReview && c.status === 'pending_review') {
        html += '<div style="margin-left:8px;display:flex;flex-direction:column;gap:4px">';
        html += '<button class="btn btn-sm" style="background:#10b981;color:#fff" onclick="Pages._reviewCorrection(\'' + c.id + '\',\'approved\')">通过</button>';
        html += '<button class="btn btn-sm btn-outline" onclick="Pages._reviewCorrection(\'' + c.id + '\',\'rejected\')">驳回</button>';
        html += '</div>';
      }
      html += '</div>';
    });
  }
  html += '</div>';

  el.innerHTML = html;
};

/* 打开整改弹窗 */
Pages._openCorrectionModal = function(key) {
  var deductions = Pages._corrDeductions();
  var d = deductions.find(function(x) { return x.key === key; });
  if (!d) return;
  if (Pages._corrRecordFor(key)) { App.toast('该扣分项已提交整改'); return; }
  Pages._corrCurrentKey = key;
  Pages._corrPhotos = [];

  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" onclick="event.stopPropagation()">';
  html += '<div class="modal-header"><h3>提交整改</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';
  html += '<div class="modal-body">';
  html += '<p style="font-size:13px"><b>' + Pages._storeName(d.storeId, d.store) + '</b>（' + (d.date || '') + ' · ' + (d.inspector || '-') + '）</p>';
  html += '<p style="font-size:13px;background:#f6f8fb;padding:8px;border-radius:6px">' + (d.finding || '扣分项') + '　<span style="color:#ef4444">扣分 ' + (d.score != null ? d.score : '?') + ' / ' + (d.maxScore != null ? d.maxScore : '?') + '</span></p>';
  html += '<div class="form-group"><label class="form-label">整改说明<span style="color:#ef4444">*</span></label>';
  html += '<textarea id="corr-text" class="form-input" rows="4" placeholder="请填写整改说明..."></textarea></div>';
  html += '<div class="form-group"><label class="form-label">整改图片</label>';
  html += '<div style="display:flex;gap:8px;margin-bottom:6px">';
  html += '<button type="button" class="btn btn-sm" onclick="Pages._pickCorrectionImages(\'gallery\')">选图</button>';
  html += '<button type="button" class="btn btn-sm" onclick="Pages._pickCorrectionImages(\'camera\')">拍照</button>';
  html += '</div><input type="file" accept="image/*" multiple style="display:none" id="corr-img-input">';
  html += '<div class="fill-thumbs" id="corr-thumbs"></div></div>';
  html += '</div>';
  html += '<div class="modal-footer">';
  html += '<button class="btn" onclick="this.closest(\'.modal-overlay\').remove()">取消</button>';
  html += '<button class="btn btn-primary" onclick="Pages._submitCorrection()">提交整改</button>';
  html += '</div></div></div>';

  var div = document.createElement('div');
  div.innerHTML = html;
  document.body.appendChild(div.firstElementChild).classList.add('show');
};

Pages._pickCorrectionImages = function(mode) {
  var input = document.getElementById('corr-img-input');
  if (!input) return;
  input.value = '';
  if (mode === 'camera') { input.setAttribute('capture', 'environment'); }
  else { input.removeAttribute('capture'); }
  input.onchange = async function() {
    var files = input.files || [];
    if (!files.length) return;
    for (var k = 0; k < files.length; k++) {
      try {
        var dataUrl = await Pages._compressImage(files[k]);
        Pages._corrPhotos.push({ dataUrl: dataUrl, status: 'pending', url: '' });
      } catch (err) {
        console.error('[corr] 图片处理失败', err);
        App.toast('图片处理失败，请重试');
      }
    }
    input.value = '';
    Pages._renderCorrectionThumbs();
  };
  input.click();
};

Pages._renderCorrectionThumbs = function() {
  var box = document.getElementById('corr-thumbs');
  if (!box) return;
  var html = '';
  Pages._corrPhotos.forEach(function(p, idx) {
    html += '<div style="position:relative;display:inline-block;margin:3px;vertical-align:top">';
    html += '<img src="' + p.dataUrl + '" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid #dbe3ee;display:block">';
    html += '<span style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;line-height:16px;text-align:center;background:#ef4444;color:#fff;border-radius:50%;font-size:10px;cursor:pointer" onclick="Pages._corrPhotos.splice(' + idx + ',1);Pages._renderCorrectionThumbs()">&times;</span>';
    html += '</div>';
  });
  box.innerHTML = html;
};

/* ===== 离线整改自动重传队列（P1-04） ===== */
Pages._corrQueueKey = 'nanchengxiang_corr_queue';
Pages._corrQueueLoad = function() {
  try { return JSON.parse(localStorage.getItem(Pages._corrQueueKey) || '[]'); } catch (e) { return []; }
};
Pages._corrQueueSave = function(q) {
  try { localStorage.setItem(Pages._corrQueueKey, JSON.stringify(q)); } catch (e) {}
};
Pages._corrQueuePush = function(item) {
  var q = Pages._corrQueueLoad();
  q.push(item);
  if (q.length > 30) q.splice(0, q.length - 30);
  Pages._corrQueueSave(q);
};
Pages._corrQueueCount = function() { return Pages._corrQueueLoad().length; };
Pages._corrCloudOnline = function() {
  if (!App.supabase) return Promise.resolve(false);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(false);
  return new Promise(function(resolve) {
    var timer = setTimeout(function() { resolve(false); }, 3000);
    App.supabase.from('correction_reviews').select('id').limit(1).then(function() {
      clearTimeout(timer); resolve(true);
    }).catch(function() { clearTimeout(timer); resolve(false); });
  });
};
Pages._corrFlushItem = async function(item) {
  if (!App.supabase) return false;
  var imgs = item._pendingImages || [];
  if (imgs.length) {
    var urls = [];
    for (var k = 0; k < imgs.length; k++) {
      var name = 'cr' + item.id + '_' + k;
      try {
        urls.push(await Pages._uploadFillPhoto(imgs[k], item.storeId, (item.createdAt || '').substring(0, 10) || 'nodate', name));
      } catch (e) { return false; }
    }
    var corrs = App.getCorrections() || [];
    var c = corrs.find(function(x) { return x.id === item.id; });
    if (c) { c.correctionImages = urls; delete c._pendingImages; }
    try { await App.saveCorrections(corrs); } catch (e) { return false; }
  } else {
    try { await App.saveCorrections(App.getCorrections() || []); } catch (e) { return false; }
  }
  return Pages._corrCloudOnline();
};
Pages._corrQueueFlush = async function() {
  if (Pages._corrFlushing) return;
  Pages._corrFlushing = true;
  var q = Pages._corrQueueLoad();
  if (!q.length) { Pages._corrFlushing = false; return; }
  var left = [];
  for (var i = 0; i < q.length; i++) {
    var ok = await Pages._corrFlushItem(q[i]);
    if (!ok) left.push(q[i]);
  }
  Pages._corrQueueSave(left);
  Pages._corrFlushing = false;
  if (left.length === 0) {
    App.toast('离线整改已全部同步');
    if (location.hash && location.hash.indexOf('correction') >= 0) Pages.correction();
  } else if (left.length < q.length) {
    App.toast('部分离线整改已同步，剩余 ' + left.length + ' 条待重试');
  }
};

/* 提交整改 */
Pages._submitCorrection = async function() {
  var text = (document.getElementById('corr-text') || {}).value || '';
  if (!text.trim()) { App.toast('请填写整改说明'); return; }
  if (Pages._corrUploading) { App.toast('图片上传中，请稍候'); return; }
  Pages._corrUploading = true;

  var user = App.currentUser;
  var deductions = Pages._corrDeductions();
  var d = deductions.find(function(x) { return x.key === Pages._corrCurrentKey; });
  if (!d) { App.toast('扣分项不存在'); Pages._corrUploading = false; return; }

  var images = [];
  var pendingImgs = [];
  for (var k = 0; k < Pages._corrPhotos.length; k++) {
    var ph = Pages._corrPhotos[k];
    try {
      var name = 'cr' + Date.now() + '_' + k;
      var url = await Pages._uploadFillPhoto(ph.dataUrl, d.storeId, d.date || 'nodate', name);
      images.push(url);
      ph.status = 'uploaded';
    } catch (err) {
      console.warn('[corr] 图片上传失败，转入离线队列', err);
      pendingImgs.push(ph.dataUrl);
    }
  }

  var corrs = App.getCorrections() || [];
  var now = new Date();
  var pad = function(n) { return n < 10 ? '0' + n : '' + n; };
  var nowStr = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  var newCorr = {
    id: App.nextCorrectionId(),
    issueId: d.key,
    storeId: d.storeId,
    inspector: user.name,
    originalScore: d.score,
    originalFinding: d.finding,
    correctionText: text.trim(),
    correctionImages: images,
    status: 'pending_review',
    reviewer: '',
    reviewReason: '',
    createdAt: nowStr,
    updatedAt: nowStr
  };
  if (pendingImgs.length) newCorr._pendingImages = pendingImgs;
  corrs.push(newCorr);
  await App.saveCorrections(corrs);
  Pages._corrUploading = false;
  document.querySelector('.modal-overlay').remove();
  var cloudOk = await Pages._corrCloudOnline();
  if (!cloudOk) {
    Pages._corrQueuePush(newCorr);
    App.toast('网络不可用，整改已保存到本地队列，联网后自动重传');
    Pages._corrQueueFlush();
  } else {
    App.toast('整改已提交，等待审核');
  }
  Pages.correction();
};

/* 审核整改 */
Pages._reviewCorrection = async function(id, status) {
  var corrs = App.getCorrections() || [];
  var c = corrs.find(function(x) { return x.id === id; });
  if (!c) return;
  if (status === 'rejected') {
    var reason = window.prompt('请输入驳回原因：');
    if (reason === null) return;
    c.reviewReason = reason.trim();
  } else {
    c.reviewReason = '';
  }
  var user = App.currentUser;
  c.status = status;
  c.reviewer = user ? user.name : '';
  var now = new Date();
  var pad = function(n) { return n < 10 ? '0' + n : '' + n; };
  c.updatedAt = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  await App.saveCorrections(corrs);
  App.toast(status === 'approved' ? '已审核通过' : '已驳回');
  Pages.correction();
};

/* ==================== Phase3 权限配置页（仅总部/admin） ==================== */
Pages.permissionConfig = function() {
  var el = document.getElementById('page-permissionConfig');
  if (!el) return;
  var user = App.currentUser;
  if (!user) return;
  if (user.role !== '总部' && user.role !== 'admin') {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';
    return;
  }

  var cfg = App._correctionConfig();
  var stores = App.getStores() || [];
  var roleList = ['店长', '线上稽核', '线下稽核', '稽核员', '区域教练', '营运', '总部'];

  var html = '';
  var subHash = location.hash.replace('#', '');
  var subTabs = Pages._inspectionSubTabs(user);
  html += '<div class="sub-tabbar">';
  subTabs.forEach(function(t) {
    if (!t.show) return;
    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';
  });
  html += '</div>';

  html += '<div class="card"><div class="card-title">整改权限配置</div>';
  html += '<div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px">配置保存到 permission_configs，前端读取生效，无需改代码。</div>';

  html += '<div class="form-group"><label class="form-label">允许提交整改的角色</label>';
  roleList.forEach(function(r) {
    html += '<label style="display:inline-flex;align-items:center;margin:4px 12px 4px 0"><input type="checkbox" name="corr-submit-role" value="' + r + '"' + (cfg.submitRoles.indexOf(r) >= 0 ? ' checked' : '') + ' style="margin-right:4px">' + r + '</label>';
  });
  html += '</div>';

  html += '<div class="form-group"><label class="form-label">允许审核整改的角色</label>';
  roleList.forEach(function(r) {
    html += '<label style="display:inline-flex;align-items:center;margin:4px 12px 4px 0"><input type="checkbox" name="corr-review-role" value="' + r + '"' + (cfg.reviewRoles.indexOf(r) >= 0 ? ' checked' : '') + ' style="margin-right:4px">' + r + '</label>';
  });
  html += '</div>';

  var scope = cfg.storeScope || { mode: 'all', stores: [] };
  html += '<div class="form-group"><label class="form-label">门店范围</label>';
  html += '<label style="display:inline-flex;align-items:center;margin:4px 12px 4px 0"><input type="radio" name="corr-scope-mode" value="all"' + (scope.mode === 'all' ? ' checked' : '') + ' style="margin-right:4px">全部门店</label>';
  html += '<label style="display:inline-flex;align-items:center;margin:4px 0"><input type="radio" name="corr-scope-mode" value="selected"' + (scope.mode === 'selected' ? ' checked' : '') + ' style="margin-right:4px">指定门店</label>';
  html += '<div id="corr-scope-stores" style="margin-top:6px">';
  stores.forEach(function(s) {
    var sid = s.storeId || s.id;
    if (!sid) return;
    html += '<label style="display:inline-flex;align-items:center;margin:4px 10px 4px 0"><input type="checkbox" name="corr-scope-store" value="' + sid + '"' + ((scope.stores || []).indexOf(sid) >= 0 ? ' checked' : '') + ' style="margin-right:4px">' + (s.storeName || s.name || sid) + '</label>';
  });
  html += '</div></div>';

  html += '<div style="margin-top:12px"><button class="btn btn-primary" onclick="Pages._savePermissionConfig()">保存配置</button></div>';
  html += '</div>';

  el.innerHTML = html;
};

Pages._savePermissionConfig = async function() {
  var submit = [], review = [], stores = [];
  document.querySelectorAll('input[name="corr-submit-role"]:checked').forEach(function(c) { submit.push(c.value); });
  document.querySelectorAll('input[name="corr-review-role"]:checked').forEach(function(c) { review.push(c.value); });
  var modeEl = document.querySelector('input[name="corr-scope-mode"]:checked');
  var mode = modeEl ? modeEl.value : 'all';
  if (mode === 'selected') {
    document.querySelectorAll('input[name="corr-scope-store"]:checked').forEach(function(c) { stores.push(c.value); });
    if (!stores.length) { App.toast('请选择指定门店'); return; }
  }
  var now = new Date();
  var pad = function(n) { return n < 10 ? '0' + n : '' + n; };
  var nowStr = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  var cfgs = [
    { id: 'pc0001', configKey: 'correction_submit_roles', configValue: submit, updatedAt: nowStr },
    { id: 'pc0002', configKey: 'correction_review_roles', configValue: review, updatedAt: nowStr },
    { id: 'pc0003', configKey: 'correction_store_scope', configValue: { mode: mode, stores: stores }, updatedAt: nowStr }
  ];
  await App.savePermissionConfigs(cfgs);
  App.toast('权限配置已保存');
  Pages.permissionConfig();
};


Pages._gotoSub = function(id) {



  if (id === 'inspection') {



    window.__inspectionExplicit = true;



  }



  location.hash = '#' + id;



};







/* ==================== 稽核工作台（B方向·问题驱动） ==================== */



Pages._wbFilter = { storeId: '', region: '', days: 0, period: 'today' }; // v94







Pages._wbCategoryKeywords = [



  ['清洁/卫生', ['污渍','油渍','油垢','污垢','残渣','毛发','毛絮','垃圾','水垢','积水','灰尘','烟头','纸屑','清洁不到位','未清理','未清洁','未及时清洁','不干净','脏污','水印','水渍','蜘蛛网','苍蝇','蚊虫','飞虫','积灰','胶渍','胶痕','虫害','粘虫','卫生较差','残渍','异味','油污','除垢']],



  ['储存/封口/加盖', ['封口','加盖','储存','保鲜盒','交叉污染','先进先出','混放','开封','封存','离地','落地','上冻','堆放','集中存放','存放','生熟']],



  ['仪表/着装/佩戴', ['仪容仪表','工服','工牌','纽扣','耳钉','首饰','项链','手链','口罩','帽子','着装','佩戴','戴手套','摘帽','摘口罩','嚼东西']],



  ['产品品质/断档', ['断档','出品','破损','冻伤','黄叶','黑叶','烂叶','发黄','汤汁','开叉','软榻','过少','规格','克数','参数','断供','断货','估清','缺货','不合格','品相','破皮','重量超标','漏签','蒸菜','午餐','晚餐','早餐']],



  ['设备/设施', ['设备','滤芯','净水','吊灯','空调','广告机','豆浆机','灭蝇灯','消毒柜','冰箱','制冰机','封膜机','洗碗机','饮水机','餐盘柜','排烟','开水器','风扇','照明','灯','虫']],



  ['操作规范/工器具', ['翻动','未处理','搅拌','抖动','溜边','锅圈','打散','浇油','焯水','煎制','热料包','下米','下绿豆','下配料','放油','接触','掉落','落入','入水','未用新碗','分装','称量','器具','工器具','专用','标准','超时','未达标','打烊','报损','过早','关火','消毒','预热','翻面','抓','夹子','锅','用手']],



  ['值班/制度/台账', ['手机','离岗','台账','SOP','抽查','晨检','知识','岗位标准','值班','顶岗','纪律','记录缺失','制度','不在岗','报修','更换','记录不完善']],



  ['服务/话术', ['话术','迎宾','托盘','腰包','餐具','收餐','回餐','服务']]



];







Pages._wbClassify = function(text) {



  if (!text) return '其他';



  for (var ci = 0; ci < Pages._wbCategoryKeywords.length; ci++) {



    var cat = Pages._wbCategoryKeywords[ci];



    for (var ki = 0; ki < cat[1].length; ki++) {



      if (text.indexOf(cat[1][ki]) >= 0) return cat[0];



    }



  }



  return '其他';



};







Pages._wbStoreName = function(sid) {



  var stores = App.getStores() || [];



  for (var i = 0; i < stores.length; i++) {



    if (stores[i].id === sid) return stores[i].name || sid;



  }



  return sid;



};







Pages._wbIssuesText = function(iss) {



  return iss.content || iss.description || '';



};







Pages._wbIssuesItems = function(iss) {



  if (iss.description) {



    if (!/^\d+\./m.test(iss.description)) return [];



    var items = iss.description.match(/[①②③④⑤⑥⑦⑧⑨⑩][^①-⑩]*/g) || [];



    var out = [];



    for (var i = 0; i < items.length; i++) {



      var it = items[i].trim();



      if (it) out.push(it);



    }



    return out;



  }



  return (iss.content || '').trim() ? [iss.content.trim()] : [];



};







Pages.inspectionWorkbench = function() {



  const el = document.getElementById('page-inspectionWorkbench');



  if (!el) return;



  const user = App.currentUser;



  if (!user) return;







  var canView = App.Permissions.canAccess(user.role, 'inspection') || App.Permissions.canAccess(user.role, 'inspection_results')
    || App.Permissions.canAccess(user.role, 'board_view'); // v93: 只看板角色可看稽核看板



  var isStoreOwner = (user.role === '店长' && user.storeId);



  if (!canView && !isStoreOwner) {



    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';



    return;



  }







  var results = App.getResults() || [];



  var issues = App.getIssues() || [];



  var stores = App.getStores() || [];







  // 店长仅本店



  if (isStoreOwner) {



    results = results.filter(function(r){ return r.storeId === user.storeId; });



    issues = issues.filter(function(r){ return r.storeId === user.storeId; });



  }







  // 筛选



  var f = Pages._wbFilter;



  if (f.region) {



    var regionStoreIds = {};



    stores.forEach(function(s){ if (s.region === f.region || s.adminArea === f.region || s.bizArea === f.region) regionStoreIds[s.id] = 1; });



    results = results.filter(function(r){ return regionStoreIds[r.storeId]; });



    issues = issues.filter(function(r){ return regionStoreIds[r.storeId]; });



  }



  if (f.storeId) {



    results = results.filter(function(r){ return r.storeId === f.storeId; });



    issues = issues.filter(function(r){ return r.storeId === f.storeId; });



  }



  if (f.days > 0) {



    var cutoff = new Date();



    cutoff.setDate(cutoff.getDate() - f.days);



    var cutoffStr = cutoff.toISOString().slice(0, 10);



    results = results.filter(function(r){ return (r.date || '') >= cutoffStr; });



    issues = issues.filter(function(r){ return (r.date || '') >= cutoffStr; });



  }
  var resultsAll = results, issuesAll = issues; // v94: 待办/长期分析类不受时间档位影响
  var wbPeriod = Pages._wbFilter.period || 'today';
  if (wbPeriod === 'today' || wbPeriod === 'month' || wbPeriod === 'year') {
    results = Pages._pdFilter(results, function(r){ return r.date || ''; }, wbPeriod);
    issues = Pages._pdFilter(issues, function(r){ return r.date || ''; }, wbPeriod);
  }







  // 门店映射



  var storeMap = {};



  stores.forEach(function(s){ storeMap[s.id] = s; });







  // 1. 待整改事项



  var pending = issuesAll.filter(function(r){ return r.status === '待处理'; });



  // 记录时间倒序：优先有 date 的（desc 型），content 型无 date 排后



  pending.sort(function(a, b) {



    var da = a.date || '0000-00-00';



    var db = b.date || '0000-00-00';



    if (da !== db) return da < db ? 1 : -1;



    return 0;



  });



  var pendingTotal = pending.length;



  var pendingTop3 = pending.slice(0, 3);







  // 2. 最近检查得分最低 TOP5（每店最近一次，剔除0分）



  var storeLatest = {};



  results.forEach(function(r) {



    var sid = r.storeId;



    var score = (typeof r.score === 'number') ? r.score : (typeof r.totalScore === 'number' ? r.totalScore : 0);



    if (!score || score <= 0) return;



    var prev = storeLatest[sid];



    if (!prev || (r.date || '') > (prev.date || '')) {



      storeLatest[sid] = { storeId: sid, score: score, date: r.date || '', resultId: r.id };



    }



  });



  var top5 = Object.keys(storeLatest).map(function(sid){ return storeLatest[sid]; });



  top5.sort(function(a, b) {



    if (a.score !== b.score) return a.score - b.score;



    return a.storeId < b.storeId ? -1 : 1;



  });



  top5 = top5.slice(0, 5);







  // 3. 高频问题 TOP5（关键词归类）



  var catCount = {};



  var catTotal = 0;



  issues.forEach(function(r) {



    Pages._wbIssuesItems(r).forEach(function(t) {



      catTotal++;



      var c = Pages._wbClassify(t);



      catCount[c] = (catCount[c] || 0) + 1;



    });



  });



  var catArr = Object.keys(catCount).map(function(c){ return { name: c, count: catCount[c] }; });



  catArr.sort(function(a, b) { return b.count - a.count || (a.name < b.name ? -1 : 1); });



  catArr = catArr.slice(0, 5);



  var issueTotal = catTotal || 1;







  // 4. 待处理问题门店 TOP5



  var storePending = {};



  pending.forEach(function(r) {



    storePending[r.storeId] = (storePending[r.storeId] || 0) + 1;



  });



  var spArr = Object.keys(storePending).map(function(sid){ return { storeId: sid, count: storePending[sid] }; });



  spArr.sort(function(a, b) { return b.count - a.count || (a.storeId < b.storeId ? -1 : 1); });



  spArr = spArr.slice(0, 5);







  // 5. 稽核员动态（按 inspector 聚合全部 results）



  var inspMap = {};



  results.forEach(function(r) {



    var name = r.inspector || '未署名';



    if (!inspMap[name]) inspMap[name] = { name: name, count: 0, sum: 0, valid: 0 };



    inspMap[name].count++;



    var score = (typeof r.score === 'number') ? r.score : (typeof r.totalScore === 'number' ? r.totalScore : 0);



    if (score > 0) { inspMap[name].sum += score; inspMap[name].valid++; }



  });



  var inspArr = Object.keys(inspMap).map(function(n){ return inspMap[n]; });



  inspArr.sort(function(a, b) { return b.count - a.count; });



  inspArr = inspArr.slice(0, 5);


  // 6. 重复犯错（同一门店同一检查项近3次稽核不合格≥2）
  var repeatArr = Pages._repeatFailStats(Pages._repeatFailSource(resultsAll), 3);







  // 筛选下拉选项



  var storeOptions = '<option value="">全部门店</option>';



  stores.slice().sort(function(a, b){ return (a.name || '') < (b.name || '') ? -1 : 1; }).forEach(function(s) {



    storeOptions += '<option value="' + s.id + '"' + (f.storeId === s.id ? ' selected' : '') + '>' + s.name + '</option>';



  });



  var regionSet = {};



  stores.forEach(function(s) {



    var r = s.region || s.adminArea || s.bizArea || '';



    if (r) regionSet[r] = 1;



  });



  var regionOptions = '<option value="">全部区域</option>';



  Object.keys(regionSet).sort().forEach(function(r) {



    regionOptions += '<option value="' + r + '"' + (f.region === r ? ' selected' : '') + '>' + r + '</option>';



  });



  var daysOptions = '<option value="0">更多区间</option>';



  [[7,'近7天'],[30,'近30天'],[90,'近90天']].forEach(function(o) {



    daysOptions += '<option value="' + o[0] + '"' + (f.days === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';



  });







  var today = new Date();



  var dateStr = today.getFullYear() + '-' + String(today.getMonth()+1).padStart(2,'0') + '-' + String(today.getDate()).padStart(2,'0');







  var html = '';



  html += Pages._bdTabs('inspectionWorkbench');



  html += '<div class="sub-tabbar">';



  var subHash = location.hash.replace('#', '');



  Pages._inspectionSubTabs(user).forEach(function(t) {



    if (!t.show) return;



    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';



  });



  html += '</div>';







  html += '<div class="wb-header"><div class="wb-title">稽核工作台</div><div class="wb-date">' + dateStr + '</div></div>';







  // 筛选栏



  html += Pages._pdSegHtml('inspectionWorkbench', '#0ea5e9', false);
  html += '<div class="wb-filter">';



  html += '<select class="form-select wb-select" onchange="Pages._wbSetFilter(\'storeId\', this.value)">' + storeOptions + '</select>';



  html += '<select class="form-select wb-select" onchange="Pages._wbSetFilter(\'region\', this.value)">' + regionOptions + '</select>';



  html += '<select class="form-select wb-select" title="更多区间" onchange="Pages._wbSetFilter(\'days\', this.value)">' + daysOptions + '</select>';



  html += '</div>';







  // 待整改事项



  html += '<div class="card wb-card wb-pending-card">';



  html += '<div class="wb-card-head"><span class="wb-card-title">待整改事项</span><span class="wb-badge-red" onclick="Pages._wbOpenPendingAll()">查看全部</span></div>';



  html += '<div class="wb-pending-num">' + pendingTotal + '<span class="wb-pending-unit">项待处理</span></div>';



  if (pendingTop3.length === 0) {



    html += '<div class="wb-pending-empty">暂无待处理问题</div>';



  } else {



    pendingTop3.forEach(function(p) {



      var txt = Pages._wbIssuesText(p);



      html += '<div class="wb-pending-item" onclick="Pages._wbOpenStoreIssues(\'' + p.storeId + '\')">';



      html += '<span class="wb-pending-store">' + Pages._wbStoreName(p.storeId) + '</span>';



      html += '<span class="wb-pending-txt">' + txt + '</span>';



      html += '</div>';



    });



  }



  html += '</div>';







  // 最近检查得分最低 TOP5



  html += '<div class="card wb-card">';



  html += '<div class="wb-card-head"><span class="wb-card-title">最近检查得分最低 TOP5</span></div>';



  if (top5.length === 0) {



    html += '<div class="wb-empty">暂无有效检查得分记录</div>';



  } else {



    html += '<table class="m-table wb-table"><thead><tr><th>#</th><th>门店</th><th>得分</th><th>日期</th></tr></thead><tbody>';



    top5.forEach(function(t, idx) {



      html += '<tr onclick="Pages._wbOpenStoreDetail(\'' + t.storeId + '\')">';



      html += '<td>' + (idx+1) + '</td><td>' + Pages._wbStoreName(t.storeId) + '</td>';



      html += '<td class="' + (t.score < 80 ? 'wb-score-low' : '') + '">' + t.score + '</td><td>' + t.date + '</td></tr>';



    });



    html += '</tbody></table>';



  }



  html += '</div>';







  // 高频问题 TOP5



  html += '<div class="card wb-card">';



  html += '<div class="wb-card-head"><span class="wb-card-title">高频问题 TOP5</span></div>';



  if (catArr.length === 0) {



    html += '<div class="wb-empty">暂无问题数据</div>';



  } else {



    catArr.forEach(function(c) {



      var pct = Math.round(c.count / issueTotal * 100);



      html += '<div class="wb-cat-row" onclick="Pages._wbOpenCategory(\'' + c.name + '\')">';



      html += '<div class="wb-cat-line"><span class="wb-cat-name">' + c.name + '</span><span class="wb-cat-num">' + c.count + ' (' + pct + '%)</span></div>';



      html += '<div class="wb-bar"><div class="wb-bar-inner" style="width:' + Math.min(100, pct) + '%"></div></div>';



      html += '</div>';



    });



  }



  html += '</div>';







  // 待处理问题门店 TOP5



  html += '<div class="card wb-card">';



  html += '<div class="wb-card-head"><span class="wb-card-title">待处理问题门店 TOP5</span></div>';



  if (spArr.length === 0) {



    html += '<div class="wb-empty">暂无待处理问题</div>';



  } else {



    spArr.forEach(function(s) {



      html += '<div class="wb-sp-row" onclick="Pages._wbOpenStoreIssues(\'' + s.storeId + '\')">';



      html += '<span class="wb-sp-name">' + Pages._wbStoreName(s.storeId) + '</span>';



      html += '<span class="wb-sp-count' + (s.count >= 5 ? ' wb-sp-hot' : '') + '">' + s.count + ' 条</span>';



      html += '</div>';



    });



  }



  html += '</div>';


  // 重复犯错 TOP（同店同检查项近3次不合格≥2）—— 稽核员不展示查重统计
  if (user.role !== '线上稽核' && user.role !== '线下稽核' && user.role !== '稽核员') {
  html += '<div class="card wb-card">';
  html += '<div class="wb-card-head"><span class="wb-card-title">重复犯错</span><span style="font-size:11px;color:#e74c3c;background:#fdeaea;padding:2px 8px;border-radius:10px">同店同检查项近3次不合格≥2</span></div>';
  if (repeatArr.length === 0) {
    html += '<div class="wb-empty">暂无重复犯错记录</div>';
  } else {
    repeatArr.slice(0, 5).forEach(function(o) {
      html += '<div class="wb-sp-row" onclick="Pages._wbOpenRepeatDetail(\'' + o.storeId + '\',\'' + String(o.item).replace(/'/g, "\\'") + '\')">';
      html += '<span class="wb-sp-name">' + Pages._wbStoreName(o.storeId) + ' · ' + o.item + '</span>';
      html += '<span class="wb-sp-count wb-sp-hot">近' + o.total + '次不合格' + o.cnt + '次</span>';
      html += '</div>';
    });
  }
  html += '</div>';
  }


  // 稽核员动态



  html += '<div class="card wb-card">';



  html += '<div class="wb-card-head"><span class="wb-card-title">稽核员动态</span></div>';



  if (inspArr.length === 0) {



    html += '<div class="wb-empty">暂无提交记录</div>';



  } else {



    html += '<div class="wb-insp-list">';



    inspArr.forEach(function(i) {



      var avg = i.valid > 0 ? (i.sum / i.valid) : 0;



      var ok = i.valid > 0 && avg >= 90;



      html += '<div class="wb-insp-row" onclick="Pages._wbOpenInspector(\'' + i.name.replace(/'/g, "\\'") + '\')">';



      html += '<span class="wb-insp-avatar">' + i.name.charAt(0) + '</span>';



      html += '<span class="wb-insp-info"><span class="wb-insp-name">' + i.name + '</span><span class="wb-insp-sub">提交 ' + i.count + ' 次 · 均分 ' + avg.toFixed(1) + '</span></span>';



      html += '<span class="wb-insp-badge' + (ok ? ' wb-ok' : '') + '">' + (ok ? '达标' : '—') + '</span>';



      html += '</div>';



    });



    html += '</div>';



  }



  html += '</div>';







  // 底部注释



  html += '<div class="wb-footnote">数据口径：得分=门店最近一次现场检查得分（百分制，剔除0分）；待处理=status 为「待处理」；高频问题按描述关键词互斥归类。</div>';

  // v95: 逐店明细（谁家已闭环 / 谁家未闭环）
  html += Pages._bdPerStoreHtml('inspection', issues, {
    title: '稽核 · 逐店问题闭环明细',
    color: '#0ea5e9',
    nameFn: function(r) { return Pages._issueStoreName(r); },
    statusFn: function(r) { return Pages._issueStatus(r); },
    titleFn: function(r) { return Pages._issueDesc(r); },
    dateFn: function(r) { return Pages._issueDate(r); }
  });








  el.innerHTML = html;



};







Pages._wbSetFilter = function(key, val) {



  Pages._wbFilter[key] = key === 'days' ? parseInt(val || '0', 10) : val;
  if (key === 'days') Pages._wbFilter.period = Pages._wbFilter[key] > 0 ? 'custom' : 'all';



  Pages.inspectionWorkbench();



};







Pages._wbOpenPendingAll = function() {



  var issues = App.getIssues() || [];



  var pending = issues.filter(function(r){ return r.status === '待处理'; });



  pending.sort(function(a, b) {



    var da = a.date || '0000-00-00';



    var db = b.date || '0000-00-00';



    if (da !== db) return da < db ? 1 : -1;



    return 0;



  });



  var html = '<div class="modal-box dd-modal-box"><div class="modal-title">待整改事项（' + pending.length + '）</div><div class="dd-modal-body">';



  if (pending.length === 0) {



    html += '<div class="wb-empty">暂无待处理问题</div>';



  } else {



    html += '<table class="m-table dd-modal-table"><thead><tr><th>门店</th><th>问题</th><th>状态</th></tr></thead><tbody>';



    pending.forEach(function(p) {



      html += '<tr><td>' + Pages._wbStoreName(p.storeId) + '</td><td class="dd-findings">' + Pages._wbIssuesText(p) + '</td><td>' + (p.status || '待处理') + '</td></tr>';



    });



    html += '</tbody></table>';



  }



  html += '</div><button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button></div>';



  var modal = document.getElementById('modal-overlay');



  modal.querySelector('.modal-box').outerHTML = html;



  modal.classList.add('show');



};







Pages._wbOpenStoreIssues = function(storeId) {



  var issues = App.getIssues() || [];



  var list = issues.filter(function(r){ return r.storeId === storeId; });



  var html = '<div class="modal-box dd-modal-box"><div class="modal-title">' + Pages._wbStoreName(storeId) + ' — 问题明细（' + list.length + '）</div><div class="dd-modal-body">';



  if (list.length === 0) {



    html += '<div class="wb-empty">暂无问题记录</div>';



  } else {



    html += '<table class="m-table dd-modal-table"><thead><tr><th>问题</th><th>状态</th></tr></thead><tbody>';



    list.forEach(function(p) {



      html += '<tr><td class="dd-findings">' + Pages._wbIssuesText(p) + '</td><td>' + (p.status || '—') + '</td></tr>';



    });



    html += '</tbody></table>';



  }



  html += '</div><button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button></div>';



  var modal = document.getElementById('modal-overlay');



  modal.querySelector('.modal-box').outerHTML = html;



  modal.classList.add('show');



};







Pages._wbOpenStoreDetail = function(storeId) {



  var results = App.getResults() || [];



  var issues = App.getIssues() || [];



  var list = results.filter(function(r){ return r.storeId === storeId; });



  list.sort(function(a, b){ return (a.date || '') < (b.date || '') ? 1 : -1; });



  var html = '<div class="modal-box dd-modal-box"><div class="modal-title">' + Pages._wbStoreName(storeId) + ' — 检查历史</div><div class="dd-modal-body">';



  if (list.length === 0) {



    html += '<div class="wb-empty">暂无检查记录</div>';



  } else {



    html += '<table class="m-table dd-modal-table"><thead><tr><th>日期</th><th>得分</th><th>稽核员</th></tr></thead><tbody>';



    list.forEach(function(r) {



      var score = (typeof r.score === 'number') ? r.score : (typeof r.totalScore === 'number' ? r.totalScore : 0);



      html += '<tr><td>' + r.date + '</td><td>' + score + '</td><td>' + (r.inspector || '—') + '</td></tr>';



    });



    html += '</tbody></table>';



    var storeIssues = issues.filter(function(r){ return r.storeId === storeId; });



    if (storeIssues.length > 0) {



      html += '<div class="dd-meta" style="margin-top:10px">问题明细（' + storeIssues.length + '）</div><table class="m-table dd-modal-table"><tbody>';



      storeIssues.forEach(function(p) {



        html += '<tr><td class="dd-findings">' + Pages._wbIssuesText(p) + '</td></tr>';



      });



      html += '</tbody></table>';



    }



  }



  html += '</div><button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button></div>';



  var modal = document.getElementById('modal-overlay');



  modal.querySelector('.modal-box').outerHTML = html;



  modal.classList.add('show');
};

Pages._repeatFailSource = function(results) {
  var full = App.getResultsFull() || [];
  if (!full.length) return results;
  var idSet = {}, keySet = {};
  (results || []).forEach(function(r) {
    if (!r) return;
    if (r.id) idSet[r.id] = 1;
    keySet[(r.storeId || '') + '|' + (r.date || '')] = 1;
  });
  var out = full.filter(function(r) {
    if (!r) return false;
    if (r.id && idSet[r.id]) return true;
    return keySet[(r.storeId || '') + '|' + (r.date || '')] ? true : false;
  });
  return out.length ? out : results;
};
Pages._repeatFailStats = function(results, n) {
  n = n || 3;
  var itemMap = {};
  (results || []).forEach(function(r) {
    var date = r.date || '';
    (r.details || []).forEach(function(d) {
      if (!d || !d.content) return;
      var key = r.storeId + '|' + d.content;
      if (!itemMap[key]) itemMap[key] = { storeId: r.storeId, item: d.content, records: [] };
      var bad = d.na ? null : (d.actualScore != null && d.actualScore < (d.stdScore || 0));
      itemMap[key].records.push({ date: date, bad: bad, id: r.id });
    });
  });
  var out = [];
  Object.keys(itemMap).forEach(function(k) {
    var o = itemMap[k];
    var recs = o.records.slice().sort(function(a, b) { return (a.date || '') < (b.date || '') ? 1 : -1; });
    var recent = recs.slice(0, n);
    var cnt = 0;
    recent.forEach(function(x) { if (x.bad === true) cnt++; });
    if (cnt >= 2) {
      var last = '';
      for (var i = 0; i < recent.length; i++) { if (recent[i].bad === true) { last = recent[i].date; break; } }
      out.push({ storeId: o.storeId, item: o.item, cnt: cnt, total: recent.length, last: last });
    }
  });
  out.sort(function(a, b) { return b.cnt - a.cnt || ((a.last || '') < (b.last || '') ? 1 : -1); });
  return out;
};

Pages._wbOpenRepeatDetail = function(storeId, item) {
  var results = App.getResultsFull() || [];
  var rows = [];
  results.forEach(function(r) {
    (r.details || []).forEach(function(d) {
      if ((d.content || '') !== item) return;
      var bad = d.na ? null : (d.actualScore != null && d.actualScore < (d.stdScore || 0));
      rows.push({ date: r.date || '', std: d.stdScore || 0, got: d.na ? '不适用' : (d.actualScore || 0), st: d.na ? '不适用' : (bad ? '不通过' : '通过'), note: (d.deductReason || d.remark || '') });
    });
  });
  rows.sort(function(a, b) { return (a.date || '') < (b.date || '') ? 1 : -1; });
  var html = '<div class="modal-box dd-modal-box"><div class="modal-title">' + Pages._wbStoreName(storeId) + ' — ' + item + '</div><div class="dd-modal-body">';
  if (!rows.length) {
    html += '<div class="wb-empty">暂无明细</div>';
  } else {
    html += '<table class="m-table dd-modal-table"><thead><tr><th>日期</th><th>标准分</th><th>得分</th><th>状态</th><th>备注/发现</th></tr></thead><tbody>';
    rows.forEach(function(x) {
      html += '<tr><td>' + x.date + '</td><td>' + x.std + '</td><td>' + x.got + '</td><td>' + x.st + '</td><td>' + (x.note || '—') + '</td></tr>';
    });
    html += '</tbody></table>';
  }
  html += '</div><button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button></div>';
  var modal = document.getElementById('modal-overlay');
  modal.querySelector('.modal-box').outerHTML = html;
  modal.classList.add('show');
};

Pages._wbOpenCategory = function(cat) {



  var issues = App.getIssues() || [];



  var list = [];



  issues.forEach(function(r) {



    Pages._wbIssuesItems(r).forEach(function(t) {



      if (Pages._wbClassify(t) === cat) {



        list.push({ storeId: r.storeId, text: t });



      }



    });



  });



  var html = '<div class="modal-box dd-modal-box"><div class="modal-title">' + cat + ' — 问题明细（' + list.length + '）</div><div class="dd-modal-body">';



  if (list.length === 0) {



    html += '<div class="wb-empty">暂无问题记录</div>';



  } else {



    html += '<table class="m-table dd-modal-table"><thead><tr><th>门店</th><th>问题</th></tr></thead><tbody>';



    list.forEach(function(p) {



      html += '<tr><td>' + Pages._wbStoreName(p.storeId) + '</td><td class="dd-findings">' + p.text + '</td></tr>';



    });



    html += '</tbody></table>';



  }



  html += '</div><button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button></div>';



  var modal = document.getElementById('modal-overlay');



  modal.querySelector('.modal-box').outerHTML = html;



  modal.classList.add('show');



};







Pages._wbOpenInspector = function(name) {



  var results = App.getResults() || [];



  var list = results.filter(function(r){ return (r.inspector || '未署名') === name; });



  list.sort(function(a, b){ return (a.date || '') < (b.date || '') ? 1 : -1; });



  var html = '<div class="modal-box dd-modal-box"><div class="modal-title">' + name + ' — 提交记录（' + list.length + '）</div><div class="dd-modal-body">';



  if (list.length === 0) {



    html += '<div class="wb-empty">暂无提交记录</div>';



  } else {



    html += '<table class="m-table dd-modal-table"><thead><tr><th>日期</th><th>门店</th><th>得分</th></tr></thead><tbody>';



    list.forEach(function(r) {



      var score = (typeof r.score === 'number') ? r.score : (typeof r.totalScore === 'number' ? r.totalScore : 0);



      html += '<tr><td>' + r.date + '</td><td>' + Pages._wbStoreName(r.storeId) + '</td><td>' + score + '</td></tr>';



    });



    html += '</tbody></table>';



  }



  html += '</div><button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button></div>';



  var modal = document.getElementById('modal-overlay');



  modal.querySelector('.modal-box').outerHTML = html;



  modal.classList.add('show');



};











Pages.inspection = function() {















  const el = document.getElementById('page-inspection');















  if (!el) return;















  const user = App.currentUser;















  const stores = App.getStores();















  const records = App.getOnlineRecords();































  let html = '';































  if (!App.Permissions.canAccess(user.role, 'inspection')) {







    if (user.role === '店长' && App.Permissions.canAccess(user.role, 'inspection_results')) {







      location.hash = '#inspectionResults';







      return;







    }







    html += '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    el.innerHTML = html;















    return;















  }































  // 二级Tab栏















  var subHash = location.hash.replace('#', '');















  if (subHash === 'inspection' && !window.__inspectionExplicit) {















    location.hash = '#inspectionTemplates';















    return;















  }















  var subTabs = Pages._inspectionSubTabs(user);















  html += '<div class="sub-tabbar">';















  subTabs.forEach(function(t) {















    if (!t.show) return;















    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';















  });















  html += '</div>';































  // 表单















  html += '<div class="card"><div class="card-title">\u{1F4F7} 优化部稽核记录</div>';































  html += '<div class="form-group"><label class="form-label">项目类型</label>';















  html += '<select id="online-project" class="form-select">';















  ['稽核员日报', '线上差评点评', '公众号留言投诉', '电话投诉', '舆情检查记录个数', '个人洞察'].forEach(t => {















    html += '<option value="' + t + '">' + t + '</option>';















  });















  html += '</select></div>';































  // 拍照OCR区域















  html += '<div class="form-group"><label class="form-label">当日记录</label>';















  html += '<div class="ocr-area">';















  html += '<input type="file" id="ocr-camera" accept="image/*" capture="environment" style="display:none" onchange="Pages.onPhotoCapture(event)">';















  html += '<button class="btn btn-outline" onclick="document.getElementById(\'ocr-camera\').click()">\u{1F4F8} 拍照识别</button>';















  html += '<div id="ocr-preview" class="ocr-preview hidden"></div>';















  html += '<div id="ocr-status" class="ocr-status hidden"></div>';















  html += '</div>';















  html += '<textarea id="online-record" class="form-textarea" placeholder="拍照后自动识别，也可手动输入..."></textarea></div>';































  html += '<div class="form-group"><label class="form-label">反馈相关部门动作</label>';















  html += '<input id="online-feedback-dept" class="form-input" placeholder="如：群内曝光、邮件通知区域经理"></div>';































  html += '<div class="form-group"><label class="form-label">相关部门反馈</label>';















  html += '<input id="online-dept-feedback" class="form-input" placeholder="如：顾客已谅解、已整改"></div>';































  html += '<button class="btn btn-primary" onclick="Pages.submitOnline()">提交</button>';















  html += '</div>';































  // 已提交列表















  html += '<div class="card"><div class="card-title">\u{1F4CB} 已提交记录</div>';















  const userRecords = records.filter(r => r.inspector === user.name);















  if (userRecords.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">\u{1F4C4}</div>暂无记录</div>';















  } else {















    userRecords.slice().reverse().forEach(r => {















      html += '<div class="list-item">';















      html += '<div class="li-main">';















      html += '<div class="li-title">' + r.projectType + ' — ' + (r.store || '') + '</div>';















      html += '<div class="li-sub">' + r.date + ' | ' + (r.record || '').substring(0, 40) + '...</div>';















      html += '</div>';















      html += '</div>';















    });















  }















  html += '</div>';































  el.innerHTML = html;







  window.__inspectionExplicit = false;







};// 照片捕获回调















Pages.onPhotoCapture = function(event) {















  const file = event.target.files[0];















  if (!file) return;































  // 显示预览















  const reader = new FileReader();















  reader.onload = function(e) {















    const preview = document.getElementById('ocr-preview');















    preview.innerHTML = '<img src="' + e.target.result + '" class="ocr-img"><button class="btn btn-primary ocr-detect-btn" onclick="Pages.doOCR(\'' + e.target.result + '\')">\u{1F50D} 开始识别文字</button>';















    preview.classList.remove('hidden');















  };















  reader.readAsDataURL(file);















};































// OCR 识别















Pages.doOCR = function(dataUrl) {















  const status = document.getElementById('ocr-status');















  status.innerHTML = '<span class="ocr-loading">\u23F3 正在识别文字...</span>';















  status.classList.remove('hidden');































  Tesseract.recognize(dataUrl, 'chi_sim+eng', {















    logger: function(m) {















      if (m.status === 'recognizing text') {















        status.innerHTML = '<span class="ocr-loading">\u23F3 识别中... ' + Math.round(m.progress * 100) + '%</span>';















      }















    }















  }).then(function(result) {















    const text = result.data.text.trim();















    document.getElementById('online-record').value = text;















    status.innerHTML = '<span class="ocr-done">\u2705 识别完成，可修改后提交</span>';















    App.toast('识别完成');















  }).catch(function(err) {















    status.innerHTML = '<span class="ocr-fail">\u274C 识别失败，请手动输入</span>';















    console.error('OCR error:', err);















  });















};































Pages.submitOnline = function() {















  const user = App.currentUser;















  const project = document.getElementById('online-project').value;















  const record = document.getElementById('online-record').value.trim();















  const feedbackDept = document.getElementById('online-feedback-dept').value.trim();















  const deptFeedback = document.getElementById('online-dept-feedback').value.trim();































  if (!record) { App.toast('请填写当日记录'); return; }































  const records = App.getOnlineRecords();















  const now = new Date();















  const dateStr = now.getFullYear() + '-' +















    String(now.getMonth() + 1).padStart(2, '0') + '-' +















    String(now.getDate()).padStart(2, '0');































  records.push({















    id: 'o' + Date.now(),















    inspector: user.name,















    storeId: user.storeId || '',















    store: user.store || '',















    projectType: project,















    record: record,















    feedbackDept: feedbackDept,















    deptFeedback: deptFeedback,















    date: dateStr















  });































  App.saveOnlineRecords(records);















  App.toast('提交成功');















  Pages.inspection();















};































/* ---- 线下门店检查页 ---- */















Pages['offline-inspect'] = function() {















  const el = document.getElementById('page-offline-inspect');















  if (!el) return;















  const stores = App.getStores();















  const records = App.getOfflineRecords();















  const user = App.currentUser;































  let html = '<div class="card"><div class="card-title">\u{1F50D} 线下门店检查</div>';































  html += '<div class="form-group"><label class="form-label">门店</label>';















  html += App.renderStoreSelect('offline-store', stores, '', '输入门店名称搜索...');































  html += '<div class="form-group"><label class="form-label">检查日期</label>';















  html += '<input id="offline-date" type="date" class="form-input" value="' + new Date().toISOString().split('T')[0] + '"></div>';































  html += '<div class="form-group"><label class="form-label">得分</label>';















  html += '<input id="offline-score" type="number" class="form-input" placeholder="0-100" min="0" max="100" value="85"></div>';































  html += '<div class="form-group"><label class="form-label">扣分项</label>';















  html += '<textarea id="offline-deductions" class="form-textarea" placeholder="详细列出扣分项目和分值..."></textarea></div>';































  html += '<div class="form-group"><label class="form-label">照片（模拟）</label>';















  html += '<input id="offline-photo" class="form-input" placeholder="暂不支持上传，此处留空"></div>';































  html += '<div class="form-group"><label class="form-label">备注</label>';















  html += '<textarea id="offline-note" class="form-textarea" placeholder="检查备注..."></textarea></div>';































  html += '<button class="btn btn-primary" onclick="Pages.submitOffline()">提交检查</button>';















  html += '</div>';































  // 已提交















  html += '<div class="card"><div class="card-title">提交记录</div>';















  if (records.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">\u{1F4C4}</div>暂无记录</div>';















  } else {















    records.slice().reverse().forEach(r => {















      html += '<div class="list-item">';















      html += '<div class="li-main">';















      html += '<div class="li-title">' + r.store + ' — 得分 ' + r.score + '</div>';















      html += '<div class="li-sub">' + r.date + ' | 稽核员: ' + r.inspector + '</div>';















      html += '</div></div>';















    });















  }















  html += '</div>';































  el.innerHTML = html;















  App.initStoreSelect('offline-store', App.getStores());















};































Pages.submitOffline = function() {















  const user = App.currentUser;















  const storeId = App.getStoreSelectValue('offline-store');















  const store = App.getStores().find(s => s.id === storeId);















  const date = document.getElementById('offline-date').value;















  const score = parseInt(document.getElementById('offline-score').value);















  const deductions = document.getElementById('offline-deductions').value.trim();















  const photo = document.getElementById('offline-photo').value.trim();















  const note = document.getElementById('offline-note').value.trim();































  if (!storeId || !date || isNaN(score)) { App.toast('请完善必填项'); return; }































  const records = App.getOfflineRecords();















  records.push({















    id: 'of' + Date.now(),















    inspector: user.name,















    storeId: storeId,















    store: store ? store.name : '',















    date: date,















    score: score,















    deductions: deductions,















    photo: photo,















    note: note















  });































  App.saveOfflineRecords(records);















  App.toast('提交成功');















  Pages['offline-inspect']();















};































/* ---- 处罚登记页 ---- */















Pages._penaltyMode = Pages._penaltyMode || 'list';







Pages._penaltySetTab = function(mode) {



  Pages._penaltyMode = mode;



  Pages.penalty();



};







Pages.penalty = function() {















  const el = document.getElementById('page-penalty');















  if (!el) return;















  const user = App.currentUser;















  const stores = App.getStores();















  const penalties = App.getPenalties();















  const districts = [...new Set(stores.map(s => s.district))];































  let html = '';































  if (!App.Permissions.canAccess(user.role, 'penalty')) {















    html += '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    el.innerHTML = html;















    return;















  }































  // 模块内子页签：处罚登记 / 看板



  html += '<div class="sub-tabbar dcb-tabbar">';



  html += '<div class="sub-tab-item' + (Pages._penaltyMode === 'board' ? '' : ' active') + '" onclick="Pages._penaltySetTab(\'list\')">处罚登记</div>';



  html += '<div class="sub-tab-item' + (Pages._penaltyMode === 'board' ? ' active' : '') + '" onclick="Pages._penaltySetTab(\'board\')">看板</div>';



  html += '</div>';







  if (Pages._penaltyMode === 'board') {



    html += Pages._penaltyBoardHtml();



    el.innerHTML = html;



    return;



  }







  if (App.Permissions.canAccess(user.role, 'penalty') && user.role !== '店长' && !sessionStorage.getItem('db_readonly')) {















    // 完整表单 — 22个字段















    html += '<div class="card"><div class="card-title">\u{26A0} 处罚登记</div>';































    html += '<div class="form-group"><label class="form-label">区域</label>';















    html += '<select id="pen-region" class="form-select" onchange="Pages.penaltyRegionChange()">';















    html += '<option value="">请选择</option>';















    districts.forEach(d => { html += '<option value="' + d + '">' + d + '</option>'; });















    html += '</select></div>';































    html += '<div class="form-group"><label class="form-label">门店</label>';















    html += App.renderStoreSelect('pen-store', stores, '', '输入门店名称搜索...');































    html += '<div class="form-group"><label class="form-label">门店第一负责人</label>';















    html += '<input id="pen-manager" class="form-input" placeholder="自动填充"></div>';































    html += '<div class="form-group"><label class="form-label">发生日期</label>';















    html += '<input id="pen-event-date" type="date" class="form-input"></div>';































    html += '<div class="form-group"><label class="form-label">具体事件</label>';















    html += '<textarea id="pen-event" class="form-textarea" placeholder="事件描述..."></textarea></div>';































    html += '<div class="form-group"><label class="form-label">营运部调查结果</label>';















    html += '<textarea id="pen-survey" class="form-textarea" placeholder="调查结论..."></textarea></div>';































    html += '<div class="form-group"><label class="form-label">建议处罚方案</label>';















    html += '<input id="pen-suggestion" class="form-input" placeholder="处罚建议"></div>';































    html += '<div class="form-group"><label class="form-label">稽核人员</label>';















    html += '<input id="pen-inspector" class="form-input" value="' + user.name + '"></div>';































    html += '<div class="form-group"><label class="form-label">奖惩制度条款</label>';















    html += '<input id="pen-policy" class="form-input" placeholder="如：新奖惩制度第X条"></div>';































    html += '<div class="form-group"><label class="form-label">当事人姓名</label>';















    html += '<input id="pen-person-name" class="form-input"></div>';































    html += '<div class="form-group"><label class="form-label">惩处等级</label>';















    html += '<select id="pen-level" class="form-select">';















    ['一级批评教育', '二级书面警告', '三级降职降薪', '经济处罚'].forEach(l => {















      html += '<option value="' + l + '">' + l + '</option>';















    });















    html += '</select></div>';































    html += '<div class="form-group"><label class="form-label">违纪类型</label>';















    html += '<select id="pen-type" class="form-select">';















    ['纪律类', '管理失职', '食品安全', '运营类'].forEach(t => {















      html += '<option value="' + t + '">' + t + '</option>';















    });















    html += '</select></div>';































    html += '<div class="form-group"><label class="form-label">经济处罚-当事人</label>';















    html += '<input id="pen-eco-person" class="form-input" placeholder="金额或取消奖金"></div>';































    html += '<div class="form-group"><label class="form-label">经济处罚-店长</label>';















    html += '<input id="pen-eco-manager" class="form-input" placeholder="金额或取消奖金"></div>';































    html += '<div class="form-group"><label class="form-label">来源</label>';















    html += '<input id="pen-source" class="form-input" placeholder="现场稽核/线上差评/店长上报..."></div>';































    html += '<button class="btn btn-primary" onclick="Pages.submitPenalty()">提交处罚记录</button>';















    html += '</div>';















  }































  // 列表















  let listPenalties = penalties;















  if (user.role === '店长') {















    listPenalties = penalties.filter(p => p.storeId === user.storeId);















  } else if (user.role === '区域教练') {















    listPenalties = penalties.filter(p => {















      const s = stores.find(x => x.name === p.store);















      return s && s.region === user.area;















    });















  }































  html += '<div class="card"><div class="card-title">\u{1F4CB} 处罚记录（共 ' + listPenalties.length + ' 条）</div>';















  if (listPenalties.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">\u{2705}</div>暂无处罚记录</div>';















  } else {















    listPenalties.slice().reverse().forEach(p => {















      let tagClass = 'tag-pending';















      if (p.status === '已闭环') tagClass = 'tag-done';















      else if (p.status === '超时') tagClass = 'tag-overdue';















      html += '<div class="list-item" onclick="Pages.showPenaltyDetail(\'' + p.id + '\')">';















      html += '<div class="li-main">';















      html += '<div class="li-title">' + p.store + ' | ' + p.event + '</div>';















      html += '<div class="li-sub">' + p.eventDate + ' | <span class="tag ' + tagClass + '">' + p.status + '</span></div>';















      html += '</div></div>';















    });















  }















  html += '</div>';































  el.innerHTML = html;















  App.initStoreSelect('pen-store', stores, function(sid) {















    var s = App.getStores().find(function(x) { return x.id === sid; });















    document.getElementById('pen-manager').value = s ? (s.managerTitle ? s.managerTitle + s.manager : s.manager) : '';















  });















};































Pages.penaltyRegionChange = function() {















  const region = document.getElementById('pen-region').value;















  const allStores = App.getStores();















  const filtered = region ? allStores.filter(s => s.district === region) : allStores;















  App.resetStoreSelect('pen-store');















  App.initStoreSelect('pen-store', filtered, function(sid) {















    var s = App.getStores().find(function(x) { return x.id === sid; });















    document.getElementById('pen-manager').value = s ? (s.managerTitle ? s.managerTitle + s.manager : s.manager) : '';















  });















};































Pages.submitPenalty = function() {















  const storeId = App.getStoreSelectValue('pen-store');















  const storeData = App.getStores().find(s => s.id === storeId);















  const storeName = storeData ? storeData.name : '';































  const penalties = App.getPenalties();















  penalties.push({















    id: 'p' + Date.now(),















    storeId: storeId,















    store: storeName,















    region: storeData ? storeData.region : '',















    district: storeData ? storeData.district : '',















    manager: document.getElementById('pen-manager').value || (storeData ? storeData.manager : ''),















    eventDate: document.getElementById('pen-event-date').value,















    event: document.getElementById('pen-event').value.trim(),















    category: document.getElementById('pen-type').value,















    level: document.getElementById('pen-level').value,















    source: document.getElementById('pen-source').value.trim(),















    inspector: document.getElementById('pen-inspector').value.trim(),















    personName: document.getElementById('pen-person-name').value.trim(),















    personLevel: document.getElementById('pen-level').value,















    personType: document.getElementById('pen-type').value,















    penaltyPerson: document.getElementById('pen-eco-person').value.trim(),















    penaltyManager: document.getElementById('pen-eco-manager').value.trim(),















    survey: document.getElementById('pen-survey').value.trim(),















    suggestion: document.getElementById('pen-suggestion').value.trim(),















    policyRef: document.getElementById('pen-policy').value.trim(),















    dutyPerson: '', dutyManager: '', dutyValue: '', dutyCoach: '',















    status: '待补填'















  });































  App.savePenalties(penalties);















  App.toast('处罚记录已提交');















  Pages.penalty();















};































Pages.showPenaltyDetail = function(id) {















  const penalties = App.getPenalties();















  const p = penalties.find(x => x.id === id);















  if (!p) return;































  let html = '<div class="modal-box">';















  html += '<div class="modal-title">处罚详情</div>';















  html += '<p><b>门店：</b>' + p.store + '</p>';















  html += '<p><b>日期：</b>' + p.eventDate + '</p>';















  html += '<p><b>事件：</b>' + p.event + '</p>';















  html += '<p><b>等级：</b><span class="tag tag-pending">' + p.level + '</span></p>';















  html += '<p><b>类型：</b>' + p.category + '</p>';















  html += '<p><b>状态：</b><span class="tag ' + (p.status === '已闭环' ? 'tag-done' : (p.status === '超时' ? 'tag-overdue' : 'tag-pending')) + '">' + p.status + '</span></p>';















  if (p.survey) html += '<p><b>调查结果：</b>' + p.survey + '</p>';















  if (p.policyRef) html += '<p><b>制度条款：</b>' + p.policyRef + '</p>';































  if (p.status === '待补填') {















    html += '<hr style="margin:12px 0;border-color:var(--border)">';















    html += '<div class="form-group"><label class="form-label">责任人</label><input id="detail-duty-person" class="form-input" value="' + (p.dutyPerson || '') + '"></div>';















    html += '<div class="form-group"><label class="form-label">整改措施</label><textarea id="detail-duty-value" class="form-textarea">' + (p.dutyValue || '') + '</textarea></div>';















    html += '<button class="btn btn-success btn-sm" style="margin-right:8px" onclick="Pages.closePenalty(\'' + id + '\')">标记已闭环</button>';















  }































  html += '<button class="btn btn-outline btn-sm" style="margin-top:10px" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">关闭</button>';















  html += '</div>';































  const modal = document.getElementById('modal-overlay');















  modal.querySelector('.modal-box').outerHTML = html;















  modal.classList.add('show');















};































Pages.closePenalty = function(id) {















  const penalties = App.getPenalties();















  const p = penalties.find(x => x.id === id);















  if (p) {















    p.status = '已闭环';















    p.dutyPerson = document.getElementById('detail-duty-person').value;















    p.dutyValue = document.getElementById('detail-duty-value').value;















    App.savePenalties(penalties);















  }















  App.toast('已标记为闭环');















  document.getElementById('modal-overlay').classList.remove('show');















  Pages.penalty();















};































/* ---- 差评申诉页 ---- */















Pages._complaintMode = Pages._complaintMode || 'list';







Pages._complaintSetTab = function(mode) {



  Pages._complaintMode = mode;



  Pages.complaint();



};







Pages.complaint = function() {















  const el = document.getElementById('page-complaint');















  if (!el) return;















  const user = App.currentUser;















  const stores = App.getStores();















  const complaints = App.getComplaints();































  let html = '';































  if (!App.Permissions.canAccess(user.role, 'complaint')) {















    html += '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    el.innerHTML = html;















    return;















  }































  // 模块内子页签：差评列表 / 看板



  html += '<div class="sub-tabbar dcb-tabbar">';



  html += '<div class="sub-tab-item' + (Pages._complaintMode === 'board' ? '' : ' active') + '" onclick="Pages._complaintSetTab(\'list\')">差评列表</div>';



  html += '<div class="sub-tab-item' + (Pages._complaintMode === 'board' ? ' active' : '') + '" onclick="Pages._complaintSetTab(\'board\')">看板</div>';



  html += '</div>';







  if (Pages._complaintMode === 'board') {



    html += Pages._complaintBoardHtml();



    el.innerHTML = html;



    return;



  }







  // 表单（从看板跳转时不显示）















  if (!sessionStorage.getItem('db_readonly')) {















  // 表单















  html += '<div class="card"><div class="card-title">\u{1F4AC} 差评录入</div>';































  html += '<div class="form-group"><label class="form-label">门店</label>';















  html += App.renderStoreSelect('comp-store', stores, '', '输入门店名称搜索...');































  html += '<div class="form-group"><label class="form-label">日期</label>';















  html += '<input id="comp-date" type="date" class="form-input" value="' + new Date().toISOString().split('T')[0] + '"></div>';































  html += '<div class="form-group"><label class="form-label">餐段</label>';















  html += '<select id="comp-meal" class="form-select">';















  ['早餐', '午餐', '晚餐', '未知'].forEach(m => { html += '<option>' + m + '</option>'; });















  html += '</select></div>';































  html += '<div class="form-group"><label class="form-label">门店调查结果</label>';















  html += '<textarea id="comp-content" class="form-textarea" placeholder="门店调查结果摘要..."></textarea></div>';































  html += '<div class="form-group"><label class="form-label">机会点</label>';















  html += '<input id="comp-opportunity" class="form-input" placeholder="如：口味标准化/服务培训"></div>';































  html += '<div class="form-group"><label class="form-label">平台</label>';















  html += '<select id="comp-platform" class="form-select">';















  ['点评', '公众号'].forEach(p => { html += '<option>' + p + '</option>'; });















  html += '</select></div>';































  html += '<div class="form-group"><label class="form-label">责任人</label>';















  html += '<input id="comp-responsible" class="form-input" placeholder="责任人姓名"></div>';































  html += '<button class="btn btn-primary" onclick="Pages.submitComplaint()">提交</button>';















  html += '</div>';































  } else {















    sessionStorage.removeItem('db_readonly');















  }















  // 列表















  let listComplaints = complaints;















  if (user.role === '店长') {















    listComplaints = complaints.filter(c => c.storeId === user.storeId);















  } else if (user.role === '区域教练' && user.area) {















    listComplaints = complaints.filter(c => stores.filter(s => s.region === user.area).some(s => s.id === c.storeId));















  }































  html += '<div class="card"><div class="card-title">差评列表（共 ' + listComplaints.length + ' 条）</div>';















  if (listComplaints.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">\u{1F4AD}</div>暂无差评</div>';















  } else {















    listComplaints.slice().reverse().forEach(c => {















      let tagClass = 'tag-pending';















      if (c.status === '待处理') tagClass = 'tag-warning';















      else if (c.status === '已处理') tagClass = 'tag-done';















      else if (c.status === '已申诉' && c.appealResult === '通过') tagClass = 'tag-done';















      else if (c.status === '已驳回') tagClass = 'tag-overdue';































      html += '<div class="list-item" onclick="Pages.showComplaintDetail(\'' + c.id + '\')">';















      html += '<div class="li-main">';















      html += '<div class="li-title">' + c.store + ' | ' + c.content.substring(0, 30) + '...</div>';















      html += '<div class="li-sub">' + c.date + ' | <span class="tag ' + tagClass + '">' + c.status + '</span></div>';















      html += '</div></div>';















    });















  }















  html += '</div>';































  el.innerHTML = html;















  App.initStoreSelect('comp-store', stores);















};































Pages.submitComplaint = function() {















  const storeId = App.getStoreSelectValue('comp-store');















  const store = App.getStores().find(s => s.id === storeId);















  const complaints = App.getComplaints();































  complaints.push({















    id: 'c' + Date.now(),















    storeId: storeId,















    store: store ? store.name : '',















    date: document.getElementById('comp-date').value,















    meal: document.getElementById('comp-meal').value,















    content: document.getElementById('comp-content').value.trim(),















    opportunity: document.getElementById('comp-opportunity').value.trim(),















    platform: document.getElementById('comp-platform').value,















    responsible: document.getElementById('comp-responsible').value.trim(),















    responsibleTitle: '',















    dutyManager: store ? store.manager : '',















    status: '待处理',















    appealContent: '',















    appealResult: ''















  });































  App.saveComplaints(complaints);















  App.toast('差评已录入');















  Pages.complaint();















};































Pages.showComplaintDetail = function(id) {















  const complaints = App.getComplaints();















  const c = complaints.find(x => x.id === id);















  if (!c) return;































  let html = '<div class="modal-box">';















  html += '<div class="modal-title">差评详情</div>';















  html += '<p><b>门店：</b>' + c.store + '</p>';















  html += '<p><b>日期：</b>' + c.date + ' | ' + c.meal + '</p>';















  html += '<p><b>平台：</b>' + c.platform + '</p>';















  html += '<p><b>内容：</b>' + c.content + '</p>';















  html += '<p><b>机会点：</b>' + c.opportunity + '</p>';















  html += '<p><b>责任人：</b>' + c.responsible + '</p>';















  html += '<p><b>状态：</b>' + c.status + '</p>';































  if (c.appealContent) html += '<p><b>申诉材料：</b>' + c.appealContent + '</p>';















  if (c.appealResult) html += '<p><b>审核结果：</b>' + c.appealResult + '</p>';































  const user = App.currentUser;































  /* 待处理差评 → 店长填写责任人并生成处罚 */















  if (c.status === '待处理' && user.role === '店长') {















    html += '<hr style="margin:12px 0;border-color:var(--border)">';















    html += '<div class="form-group"><label class="form-label">确认责任人</label><input id="detail-duty-name" class="form-input" value="' + (c.responsible || '') + '" placeholder="责任人姓名"></div>';















    html += '<div class="form-group"><label class="form-label">责任人类型</label><select id="detail-duty-type" class="form-select"><option>店长</option><option>小时工</option><option>正式员工</option><option>管理者</option></select></div>';















    html += '<div class="form-group"><label class="form-label">处罚等级</label><select id="detail-duty-level" class="form-select"><option>一级批评教育</option><option>二级书面警告</option><option>三级降职降薪</option><option>经济处罚</option></select></div>';















    html += '<div class="form-group"><label class="form-label">经济处罚金额（元）</label><input id="detail-duty-amount" class="form-input" placeholder="如：200"></div>';















    html += '<div class="form-group"><label class="form-label">调查结论</label><textarea id="detail-duty-survey" class="form-textarea" placeholder="简要描述调查结果..."></textarea></div>';















    html += '<button class="btn btn-primary btn-sm" style="width:100%" onclick="Pages.resolveComplaint(\'' + id + '\')">确认责任人并生成处罚</button>';















  }































  /* 申诉流程 */















  if (c.status === '待申诉' && (user.role === '店长' || user.role === '总部' || user.role === '客服' || user.role === '营运')) {















    html += '<hr style="margin:12px 0;border-color:var(--border)">';















    html += '<div class="form-group"><label class="form-label">申诉内容</label><textarea id="detail-appeal" class="form-textarea" placeholder="申诉理由和材料..."></textarea></div>';















    if (user.role === '店长') {















      html += '<button class="btn btn-primary btn-sm" onclick="Pages.submitAppeal(\'' + id + '\')">提交申诉</button>';















    } else {















      html += '<button class="btn btn-success btn-sm" style="margin-right:8px" onclick="Pages.reviewAppeal(\'' + id + '\',\'通过\')">审核通过</button>';















      html += '<button class="btn btn-danger btn-sm" onclick="Pages.reviewAppeal(\'' + id + '\',\'驳回\')">驳回</button>';















    }















  }































  html += '<button class="btn btn-outline btn-sm" style="margin-top:10px" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">关闭</button>';















  html += '</div>';































  const modal = document.getElementById('modal-overlay');















  modal.querySelector('.modal-box').outerHTML = html;















  modal.classList.add('show');















};































/* ---- 店长处理差评：填责任人并生成处罚 ---- */















Pages.resolveComplaint = async function(id) {















  var complaints = App.getComplaints();















  var c = complaints.find(function(x) { return x.id === id; });















  if (!c) return;































  var dutyName = document.getElementById('detail-duty-name').value.trim();















  var dutyType = document.getElementById('detail-duty-type').value;















  var dutyLevel = document.getElementById('detail-duty-level').value;















  var dutyAmount = document.getElementById('detail-duty-amount').value.trim();















  var dutySurvey = document.getElementById('detail-duty-survey').value.trim();































  if (!dutyName) { App.toast('请填写责任人'); return; }































  // 更新差评状态















  c.responsible = dutyName;















  c.responsibleTitle = dutyType;















  c.status = '已处理';















  await App.saveComplaints(complaints);































  // 自动生成处罚记录















  var stores = App.getStores();















  var store = stores.find(function(s) { return s.id === c.storeId; }) || {};















  var penalties = App.getPenalties();















  penalties.push({















    id: 'p' + Date.now(),















    storeId: c.storeId,















    store: c.store,















    region: store.region || '',















    district: store.district || '',















    manager: store.manager || '',















    eventDate: c.date,















    event: '差评：' + c.content.substring(0, 40),















    category: dutyType,















    level: dutyLevel,















    source: '线上差评',















    inspector: App.currentUser.name,















    personName: dutyName,















    personLevel: dutyLevel,















    personType: dutyType,















    penaltyPerson: dutyAmount,















    penaltyManager: '',















    survey: dutySurvey || '差评核查',















    suggestion: dutyLevel + (dutyAmount ? '，经济处罚' + dutyAmount + '元' : ''),















    policyRef: '差评处理流程',















    dutyPerson: dutyName,















    dutyManager: store.manager || '',















    dutyValue: dutyAmount,















    dutyCoach: '',















    status: '已闭环'















  });















  await App.savePenalties(penalties);































  App.toast('已生成处罚记录');















  document.getElementById('modal-overlay').classList.remove('show');















  Pages.complaint();















};































Pages.submitAppeal = function(id) {















  const complaints = App.getComplaints();















  const c = complaints.find(x => x.id === id);















  if (c) {















    c.status = '申诉中';















    c.appealContent = document.getElementById('detail-appeal').value;















    App.saveComplaints(complaints);















  }















  App.toast('申诉已提交');















  document.getElementById('modal-overlay').classList.remove('show');















  Pages.complaint();















};































Pages.reviewAppeal = function(id, result) {















  const complaints = App.getComplaints();















  const c = complaints.find(x => x.id === id);















  if (c) {















    c.status = result === '通过' ? '已申诉' : '已驳回';















    c.appealResult = result;















    if (!c.appealContent) c.appealContent = document.getElementById('detail-appeal') ? document.getElementById('detail-appeal').value : '';















    App.saveComplaints(complaints);















  }















  App.toast('审核' + result);















  document.getElementById('modal-overlay').classList.remove('show');















  Pages.complaint();















};































/* ---- 领导看板页 ---- */















Pages.dashboardMode = Pages.dashboardMode || 'mtd';































Pages.dashboard = function() {



  const el = document.getElementById('page-dashboard');



  if (!el) return;



  const user = App.currentUser;



  if (!user) return;



  if (!App.Permissions.canAccess(user.role, 'dashboard')) {



    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';



    return;



  }







  var complaints = App.getComplaints() || [];



  var penalties = App.getPenalties() || [];



  var issues = App.getIssues() || [];



  var reports = App.getDailyReports() || [];



  var supplyIssues = App.getSupplyIssues() || [];



  /* v104: 区域教练看板中心按所属区域收口 */
  var _dashScope = Pages._areaScope(user);
  if (_dashScope.scoped) {
    complaints = complaints.filter(function(c) { return Pages._recInArea(c, _dashScope); });
    penalties = penalties.filter(function(p) { return Pages._recInArea(p, _dashScope); });
    issues = issues.filter(function(r) { return Pages._recInArea(r, _dashScope); });
    reports = reports.filter(function(r) {
      if (r && r.items && r.items.length) return r.items.some(function(it) { return Pages._recInArea(it, _dashScope); });
      return Pages._recInArea(r, _dashScope);
    });
    supplyIssues = supplyIssues.filter(function(r) { return Pages._recInArea(r, _dashScope); });
  }

  var supplyTotal = Pages._pdFilter(supplyIssues, function(r){ return r.date || ''; }, Pages._pdGet('supplyChain')).length;



  var supplyPending = supplyIssues.filter(function(r){ return r.status === '待处理'; }).length;







  var now = new Date();



  var curMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');



  var monthComplaints = Pages._pdFilter(complaints, function(c){ return c.date || ''; }, Pages._pdGet('complaintBoard'));



  var monthPenalties = Pages._pdFilter(penalties, function(p){ return p.eventDate || ''; }, Pages._pdGet('penaltyBoard'));



  var pendingIssues = issues.filter(function(r){ return r.status === '待处理'; });



  var monthReports = Pages._pdFilter(reports, function(r){ return r.date || ''; }, Pages._pdGet('daily'));



  var inspectors = {};



  monthReports.forEach(function(r){ if (r.inspector) inspectors[r.inspector] = 1; });



  var inspectorCount = Object.keys(inspectors).length;



  var monthAmount = 0;



  monthPenalties.forEach(function(p){ monthAmount += Pages._pAmount(p); });







  var html = '';



  html += '<div class="sub-tabbar dcb-tabbar">';



  html += '<div class="sub-tab-item active" onclick="Pages._gotoBoardTab(\'dashboard\')">看板中心</div>';



  html += '<div class="sub-tab-item" onclick="Pages._gotoBoardTab(\'inspectionWorkbench\')">稽核看板</div>';



  html += '<div class="sub-tab-item" onclick="Pages._gotoBoardTab(\'complaintBoard\')">差评看板</div>';



  html += '<div class="sub-tab-item" onclick="Pages._gotoBoardTab(\'daily\')">日报看板</div>';



  html += '<div class="sub-tab-item" onclick="Pages._gotoBoardTab(\'penaltyBoard\')">处罚看板</div>';



  html += '<div class="sub-tab-item" onclick="Pages._gotoBoardTab(\'supplyChain\')">供应链看板</div>';



  html += '</div>';
  html += '<div class="bd-export-bar">' + Pages._boardExportBtn('dashboard') + '</div>';







  html += '<div class="dcb-wrap">';



  html += '<div class="dcb-head"><div class="dcb-title">看板中心</div><div class="dcb-date">各卡片口径见角标 · 实时更新</div></div>';



  html += '<div class="dcb-grid">';



  html += Pages._dcCard('inspectionWorkbench', '稽核待整改', pendingIssues.length, '项', '#e0342c', 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z', '待处理工单', '实时');



  html += Pages._dcCard('complaintBoard', '差评', monthComplaints.length, '条', '#f59e0b', 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z', Pages._pdScope(Pages._pdGet('complaintBoard')), Pages._pdLabel(Pages._pdGet('complaintBoard')));



  html += Pages._dcCard('daily', '日报', monthReports.length, '篇', '#3b82f6', 'M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z', inspectorCount + ' 位稽核员', Pages._pdLabel(Pages._pdGet('daily')));



  html += Pages._dcCard('penaltyBoard', '处罚', monthPenalties.length, '笔 · ¥' + monthAmount.toLocaleString(), '#8b5cf6', 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z', Pages._pdScope(Pages._pdGet('penaltyBoard')), Pages._pdLabel(Pages._pdGet('penaltyBoard')));



  html += Pages._dcCard('supplyChain', '供应链', supplyTotal, '项', '#0ea5e9', 'M4 7v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H6a2 2 0 0 0-2 2z', supplyPending + ' 待处理', Pages._pdLabel(Pages._pdGet('supplyChain')));



  html += '</div></div>';







  el.innerHTML = html;



};







Pages._gotoBoardTab = function(id) {



  if (id === 'daily') {



    Pages._dailyMode = 'board';



    location.hash = '#daily';



    return;



  }



  if (id === 'supplyChain') {



    Pages._supplyState.tab = 'board';



    location.hash = '#supplyChain';



    return;



  }



  location.hash = '#' + id;



};







Pages._dcCard = function(id, title, value, unit, color, iconPath, sub, badge) {
  var badgeHtml = badge ? '<span class="dcb-badge" style="background:' + color + '1a;color:' + color + '">' + badge + '</span>' : '';



  return '<div class="dcb-card" onclick="Pages._gotoBoardTab(\'' + id + '\')" style="--dc:' + color + '"><div class="dcb-card-top"><div class="dcb-card-icon" style="background:' + color + '1a;color:' + color + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="' + iconPath + '"/></svg></div>' + badgeHtml + '<div class="dcb-card-go" style="color:' + color + '">&#8250;</div></div><div class="dcb-card-val" style="color:' + color + '">' + value + '<small>' + unit + '</small></div><div class="dcb-card-title">' + title + '</div><div class="dcb-card-sub">' + sub + '</div></div>';



};







Pages.switchDashboard = function(mode) {















  Pages.dashboardMode = mode;















  Pages.dashboard();















};































function dbKpiCard(title, value, unit, color, iconPath, onclick) {















  return '<div class="db-kpi-card' + (onclick ? ' db-kpi-card-link' : '') + '"' + (onclick ? ' onclick="' + onclick + '"' : '') + '><div class="db-kpi-icon" style="background:' + color + '20;color:' + color + '"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="' + iconPath + '"/></svg></div><div class="db-kpi-body"><div class="db-kpi-title">' + title + (onclick ? ' <span style="font-size:9px;opacity:0.5">›</span>' : '') + '</div><div class="db-kpi-val" style="color:' + color + '">' + value + '<small>' + unit + '</small></div></div></div>';















}































/* ---- 闭环追踪明细弹窗 ---- */















function showClosureDetail(mode) {















  var today = '2026-08-01';















  var allPenalties = App.getPenalties();















  var penalties = (mode === 'today') ? allPenalties.filter(function(p) { return p.eventDate === today; }) : allPenalties;















  var closed = penalties.filter(function(p) { return p.status === '已闭环'; });















  var overdue = penalties.filter(function(p) { return p.status === '超时'; });















  var pending = penalties.filter(function(p) { return p.status === '待补填'; });































  var html = '<div class="closure-overlay" onclick="this.remove()"><div class="closure-modal" onclick="event.stopPropagation()">';















  html += '<div class="closure-close" onclick="this.parentElement.parentElement.remove()">&times;</div>';















  html += '<div class="closure-title">闭环追踪明细</div>';































  function section(color, label, items) {















    var s = '<div class="closure-section"><div class="closure-section-hd" style="color:' + color + '"><span class="closure-dot" style="background:' + color + '"></span>' + label + '（' + items.length + '）</div>';















    if (!items.length) { s += '<div class="closure-empty">暂无</div>'; }















    else {















      items.forEach(function(p) {















        s += '<div class="closure-row" onclick="closeModalAndGo(\'#penalty\')"><span class="closure-store">' + p.store + '</span><span class="closure-event">' + p.event + '</span><span class="closure-date">' + (p.eventDate || '') + '</span></div>';















      });















    }















    s += '</div>';















    return s;















  }































  html += section('#10b981', '已闭环', closed);















  html += section('#ef4444', '超时', overdue);















  html += section('#f59e0b', '待补填', pending);















  html += '</div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  document.body.appendChild(div.firstElementChild);















}































function closeModalAndGo(hash) {















  var overlay = document.querySelector('.closure-overlay');















  if (overlay) overlay.remove();















  location.hash = hash;















}































/* ==================== 通知模板 ==================== */















Pages.template = function() {















  var container = document.getElementById('page-template');















  var templates = App.dataCache.notices || [];















  var html = '<div class="template-page">';































  // 头部统计















  html += '<div class="stats-row">';















  html += '<div class="stat-item"><span class="stat-num">' + templates.length + '</span><span class="stat-label">模板总数</span></div>';















  html += '</div>';































  // 操作栏















  html += '<div class="action-bar">';















  html += '<button class="btn btn-primary" onclick="Pages._templateForm()">+ 新建模板</button>';















  html += '</div>';































  // 模板列表















  if (templates.length === 0) {















    html += '<div class="empty-state">暂无通知模板，点击上方按钮创建</div>';















  } else {















    html += '<div class="template-list">';















    templates.forEach(function(t, i) {















      var typeLabel = t.type === 'penalty' ? '处罚通知' : t.type === 'inspect' ? '检查通知' : t.type === 'complaint' ? '申诉通知' : '通用通知';















      var typeColor = t.type === 'penalty' ? '#ef4444' : t.type === 'inspect' ? '#3b82f6' : t.type === 'complaint' ? '#f59e0b' : '#6b7280';















      html += '<div class="template-card">';















      html += '<div class="template-head">';















      html += '<span class="template-name">' + (t.name || '未命名') + '</span>';















      html += '<span class="template-type" style="background:' + typeColor + '">' + typeLabel + '</span>';















      html += '</div>';















      html += '<div class="template-preview">' + (t.content || '').replace(/\{(\w+)\}/g, '<em>{$1}</em>') + '</div>';















      html += '<div class="template-actions">';















      html += '<button class="btn btn-sm" onclick="Pages._templateForm(' + i + ')">编辑</button>';















      html += '<button class="btn btn-sm btn-danger" onclick="Pages._templateDelete(' + i + ')">删除</button>';















      html += '</div>';















      html += '</div>';















    });















    html += '</div>';















  }































  html += '</div>';















  container.innerHTML = html;















};































Pages._templateForm = function(index) {















  var templates = App.dataCache.notices || [];















  var t = (index !== undefined && index >= 0) ? templates[index] : null;















  var isEdit = !!t;















  var title = isEdit ? '编辑模板' : '新建模板';































  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" onclick="event.stopPropagation()">';















  html += '<div class="modal-header"><h3>' + title + '</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';















  html += '<div class="modal-body">';































  // 模板名称















  html += '<div class="form-group"><label>模板名称</label>';















  html += '<input type="text" id="tpl-name" class="form-input" value="' + (t ? t.name || '' : '') + '" placeholder="如：处罚通知-门店"></div>';































  // 类型选择















  html += '<div class="form-group"><label>适用场景</label>';















  html += '<select id="tpl-type" class="form-input">';















  var types = [















    { v: 'penalty', l: '处罚通知' },















    { v: 'inspect', l: '检查通知' },















    { v: 'complaint', l: '申诉通知' },















    { v: 'general', l: '通用通知' }















  ];















  types.forEach(function(ty) {















    var sel = (t && t.type === ty.v) ? ' selected' : '';















    html += '<option value="' + ty.v + '"' + sel + '>' + ty.l + '</option>';















  });















  html += '</select></div>';































  // 模板内容















  html += '<div class="form-group"><label>模板内容 <span class="hint">可用变量：{门店名称} {日期} {检查人} {扣分项} {处罚金额} {申诉内容}</span></label>';















  html += '<textarea id="tpl-content" class="form-input" rows="8" placeholder="如：{门店名称} 于 {日期} 被检查发现 {扣分项}，处罚 {处罚金额} 元...">' + (t ? t.content || '' : '') + '</textarea></div>';































  // 预览















  html += '<div class="form-group"><label>变量说明</label>';















  html += '<div class="var-hints">';















  html += '<code>{门店名称}</code><code>{日期}</code><code>{检查人}</code><code>{扣分项}</code>';















  html += '<code>{处罚金额}</code><code>{申诉内容}</code><code>{检查得分}</code><code>{整改期限}</code>';















  html += '</div></div>';































  html += '</div>';















  html += '<div class="modal-footer">';















  html += '<button class="btn" onclick="this.closest(\'.modal-overlay\').remove()">取消</button>';















  html += '<button class="btn btn-primary" onclick="Pages._templateSave(' + (isEdit ? index : -1) + ')">保存</button>';















  html += '</div>';















  html += '</div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  var overlay = div.firstElementChild;















  document.body.appendChild(overlay);















  overlay.offsetHeight;















  overlay.classList.add('show');















};































Pages._templateSave = function(index) {















  var name = (document.getElementById('tpl-name') || {}).value || '';















  var type = (document.getElementById('tpl-type') || {}).value || 'general';















  var content = (document.getElementById('tpl-content') || {}).value || '';































  if (!name.trim()) return App.toast('请输入模板名称');















  if (!content.trim()) return App.toast('请输入模板内容');































  var templates = App.dataCache.notices || [];















  var tpl = { name: name.trim(), type: type, content: content.trim() };































  if (index >= 0) {















    templates[index] = tpl;















  } else {















    templates.push(tpl);















  }































  App.dataCache.notices = templates;















  localStorage.setItem('nanchengxiang_notices', JSON.stringify(templates));















  App.toast(index >= 0 ? '模板已更新' : '模板已创建');































  var overlay = document.querySelector('.modal-overlay');















  if (overlay) overlay.remove();















  Pages.template();















};































Pages._templateDelete = function(index) {















  if (!confirm('确定删除该模板？')) return;















  var templates = App.dataCache.notices || [];















  templates.splice(index, 1);















  App.dataCache.notices = templates;















  localStorage.setItem('nanchengxiang_notices', JSON.stringify(templates));















  App.toast('模板已删除');















  Pages.template();















};































/* ==================== 任务发布 ==================== */















Pages._taskMode = Pages._taskMode || 'list';







Pages._taskSetTab = function(mode) {



  Pages._taskMode = mode;



  Pages.task();



};







Pages.task = function() {
  var el = document.getElementById('page-task');
  if (!el) return;
  var user = App.currentUser;
  if (!user) return;
  if (!App.Permissions.canAccess(user.role, 'task')) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';
    return;
  }
  var html = '';
  // 主双页签：整改任务 / 公司任务
  html += '<div class="sub-tabbar dcb-tabbar">';
  html += '<div class="sub-tab-item' + (Pages._taskMainTab === 'company' ? '' : ' active') + '" onclick="Pages._taskSetMain(\'rect\')">整改任务</div>';
  html += '<div class="sub-tab-item' + (Pages._taskMainTab === 'company' ? ' active' : '') + '" onclick="Pages._taskSetMain(\'company\')">公司任务</div>';
  html += '</div>';
  if (Pages._taskMainTab === 'company') {
    html += Pages._companyTaskPageHtml(user);
    el.innerHTML = html;
    return;
  }
  // ---- 整改任务（现有行为，任务列表按 source 过滤） ----
  html += '<div class="sub-tabbar dcb-tabbar">';
  html += '<div class="sub-tab-item' + (Pages._taskMode === 'board' ? '' : ' active') + '" onclick="Pages._taskSetTab(\'list\')">任务列表</div>';
  html += '<div class="sub-tab-item' + (Pages._taskMode === 'board' ? ' active' : '') + '" onclick="Pages._taskSetTab(\'board\')">看板</div>';
  html += '</div>';
  if (Pages._taskMode === 'board') {
    html += Pages._taskBoardHtml();
    el.innerHTML = html;
    return;
  }
  var tasks = Pages._rectTasks();
  tasks.sort(function(a, b){ return (a.dueDate || '').localeCompare(b.dueDate || ''); });
  html += '<div class="task-total">共 ' + tasks.length + ' 项任务 · ' + tasks.filter(function(t){ return t.status === '进行中'; }).length + ' 项进行中</div>';
  tasks.forEach(function(t) {
    var tagCls = t.status === '已完成' ? 'tag-done' : (t.status === '待办' ? 'tag-pending' : 'tag-overdue');
    var tagText = t.status === '进行中' ? '进行中' : t.status;
    html += '<div class="list-item" onclick="Pages.showTaskDetail(\'' + t.id + '\')">';
    html += '<div class="list-item-top"><span class="task-title">' + (t.store ? '[' + t.store + '] ' : '') + t.title + '</span><span class="tag ' + tagCls + '">' + tagText + '</span></div>';
    html += '<div class="task-sub">负责人：' + t.person + ' ｜ 截止：' + t.dueDate + (t.priority === '高' ? ' ｜ <span style="color:#e0342c">高优先级</span>' : '') + '</div>';
    html += '</div>';
  });
  if (tasks.length === 0) {
    html += '<div class="empty-state"><div class="empty-icon">&#128203;</div><div>暂无任务</div></div>';
  }
  el.innerHTML = html;
};

Pages.showTaskDetail = function(id) {



  var tasks = App.getTasks() || [];



  var t = tasks.find(function(x){ return x.id === id; });



  if (!t) return;



  var html = '<div class="modal-box">';



  html += '<div class="modal-title">任务详情</div>';



  html += '<p><b>任务：</b>' + t.title + '</p>';



  if (t.store) html += '<p><b>门店：</b>' + t.store + '</p>';



  html += '<p><b>负责人：</b>' + t.person + '</p>';



  html += '<p><b>状态：</b><span class="tag ' + (t.status === '已完成' ? 'tag-done' : (t.status === '待办' ? 'tag-pending' : 'tag-overdue')) + '">' + t.status + '</span></p>';



  html += '<p><b>截止日期：</b>' + t.dueDate + '</p>';



  html += '<p><b>优先级：</b>' + t.priority + '</p>';



  html += '<p><b>来源：</b>' + (t.source || '-') + '</p>';



  html += '<button class="btn btn-outline btn-sm" style="margin-top:10px" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">关闭</button>';



  html += '</div>';



  var modal = document.getElementById('modal-overlay');



  modal.querySelector('.modal-box').outerHTML = html;



  modal.classList.add('show');



};














/* ==================== 公司任务（每日/临时） ==================== */

Pages._taskMainTab = Pages._taskMainTab || 'rect';          // 'rect' | 'company'
Pages._companyFilter = Pages._companyFilter || 'daily';      // 'daily' | 'temp'
Pages._companyBoardOpen = !!Pages._companyBoardOpen;
Pages._companyBoardTab = Pages._companyBoardTab || 'task';   // 'task' | 'person' | 'day'
Pages._companyBoardDate = Pages._companyBoardDate || '';
Pages._ctTypeV = Pages._ctTypeV || 'daily';
Pages._ctAssignV = Pages._ctAssignV || 'person';

Pages._taskSetMain = function(mode) { Pages._taskMainTab = mode; Pages.task(); };
Pages._companySetFilter = function(type) { Pages._companyFilter = type; Pages.task(); };

Pages._todayStr = function() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
Pages._nowStr = function() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
Pages._esc = function(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};

/* 整改任务 = 现有任务按 source 过滤 */
Pages._rectTasks = function() {
  var srcs = ['稽核工单', '专项检查', '培训验收'];
  var list = (App.getTasks() || []).filter(function(t) { return srcs.indexOf(t.source) >= 0; });
  /* v104: 区域教练仅见本区域门店任务（含本人负责） */
  var scope = Pages._areaScope();
  if (scope.scoped) {
    var me = (App.currentUser && App.currentUser.name) || '';
    list = list.filter(function(t) { return Pages._recInArea(t, scope) || (!!me && t.person === me); });
  }
  return list;
};

Pages._openModalHtml = function(html) {
  var modal = document.getElementById('modal-overlay');
  if (!modal) return;
  modal.querySelector('.modal-box').outerHTML = html;
  modal.classList.add('show');
};
Pages._closeModal = function() {
  var modal = document.getElementById('modal-overlay');
  if (modal) modal.classList.remove('show');
};

/* ---- 公司任务页 ---- */
Pages._companyTaskPageHtml = function(user) {
  var canCreate = App.Permissions.canAccess(user.role, 'task_create');
  var canBoard = App.Permissions.canAccess(user.role, 'task_board');
  var list = App.visibleCompanyTasks(user) || [];
  var html = '';
  html += '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px 4px;background:#fff;border-bottom:1px solid #f0f0f0">';
  html += '<div style="display:flex;gap:8px">';
  html += '<span onclick="Pages._companySetFilter(\'daily\')" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (Pages._companyFilter === 'daily' ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666') + '">每日任务</span>';
  html += '<span onclick="Pages._companySetFilter(\'temp\')" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (Pages._companyFilter === 'temp' ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666') + '">临时任务</span>';
  html += '</div>';
  if (canBoard) html += '<span onclick="Pages._companyBoardOpen=true;Pages.task()" style="font-size:13px;color:#C41A1A;cursor:pointer">📊 看板</span>';
  html += '</div>';
  if (Pages._companyBoardOpen) {
    html += Pages._companyBoardHtml(user);
    return html;
  }
  var type = Pages._companyFilter;
  var items = list.filter(function(t) { return t.taskType === type; });
  items.sort(function(a, b) { return (a.dueDate || '').localeCompare(b.dueDate || ''); });
  html += '<div style="padding:10px 14px 80px">';
  if (items.length === 0) {
    html += '<div class="empty-state"><div class="empty-icon">&#128203;</div><div>暂无' + (type === 'daily' ? '每日' : '临时') + '任务</div></div>';
  }
  items.forEach(function(t) { html += Pages._companyCardHtml(t, user); });
  html += '</div>';
  if (canCreate) {
    html += '<div onclick="Pages._companyOpenCreate()" style="position:fixed;right:18px;bottom:86px;width:52px;height:52px;border-radius:50%;background:#C41A1A;color:#fff;font-size:30px;line-height:52px;text-align:center;box-shadow:0 4px 14px rgba(196,26,26,.4);cursor:pointer;z-index:50">＋</div>';
  }
  return html;
};

Pages._companyCardHtml = function(t, user) {
  var done = t.status === '已完成';
  var isStoreReceiver = t.assigneeType === 'store' && (t.assignee === user.store || t.assignee === '全部门店');
  var canDone = !done && App.Permissions.canAccess(user.role, 'task_done') && (t.assignee === user.name || t.creator === user.name || isStoreReceiver);
  var assigneeText = t.assigneeType === 'store' ? '门店：' + t.assignee : '人员：' + t.assignee;
  var priText = t.priority === '高' ? '高优先级' : (t.priority === '低' ? '低优先级' : '中优先级');
  var priColor = t.priority === '高' ? '#e0342c' : (t.priority === '低' ? '#999' : '#f59e0b');
  var html = '';
  html += '<div style="background:#fff;border-radius:12px;padding:12px 14px;margin-bottom:10px;box-shadow:0 1px 6px rgba(0,0,0,.06);border-left:3px solid ' + (done ? '#10b981' : '#C41A1A') + '">';
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start">';
  html += '<div style="font-size:15px;font-weight:600;color:#222;flex:1">' + Pages._esc(t.title) + '</div>';
  html += '<span style="flex-shrink:0;margin-left:8px;padding:2px 8px;border-radius:10px;font-size:11px;' + (done ? 'background:#e6f7ee;color:#10b981' : (t.status === '进行中' ? 'background:#fff3e0;color:#f59e0b' : 'background:#fdecea;color:#e0342c')) + '">' + (done ? '已完成' : t.status) + '</span>';
  html += '</div>';
  html += '<div style="font-size:12px;color:#888;margin-top:6px">' + assigneeText + ' ｜ 截止 ' + Pages._esc(t.dueDate || '-') + (t.priority ? ' ｜ <span style="color:' + priColor + '">' + priText + '</span>' : '') + '</div>';
  if (t.content) html += '<div style="font-size:13px;color:#555;margin-top:6px;line-height:1.5">' + Pages._esc(t.content) + '</div>';
  if (t.remindAt) html += '<div style="font-size:11px;color:#C41A1A;margin-top:6px">已催办：' + Pages._esc(t.remindNote || t.remindAt) + '</div>';
  html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">';
  html += '<span style="font-size:11px;color:#bbb">' + Pages._esc(t.creator || '') + ' 下发 · ' + Pages._esc((t.createdAt || '').slice(5, 10)) + '</span>';
  if (done) {
    html += '<span style="font-size:11px;color:#10b981">✓ ' + Pages._esc((t.completedAt || '').slice(5, 16)) + ' 完成</span>';
  } else if (canDone) {
    html += '<button style="background:#C41A1A;color:#fff;border:none;border-radius:6px;padding:5px 14px;font-size:13px;cursor:pointer" onclick="Pages._companyMarkDone(\'' + t.id + '\')">标记完成</button>';
  }
  html += '</div></div>';
  return html;
};

/* ---- 下发任务表单 ---- */
Pages._companyOpenCreate = function() {
  var html = '<div class="modal-box">';
  html += '<div class="modal-title">下发任务</div>';
  html += '<div style="padding:12px 16px">';
  html += '<label style="font-size:13px;color:#333">任务标题 *</label>';
  html += '<input id="ct_title" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" placeholder="如：完成门店卫生巡检" />';
  html += '<label style="font-size:13px;color:#333">任务类型 *</label>';
  html += '<div style="margin:4px 0 10px">';
  html += '<span onclick="Pages._ctType(\'daily\')" id="ct_type_daily" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;background:#C41A1A;color:#fff">每日任务</span> ';
  html += '<span onclick="Pages._ctType(\'temp\')" id="ct_type_temp" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;background:#f2f2f2;color:#666">临时任务</span>';
  html += '</div>';
  html += '<label style="font-size:13px;color:#333">接收方式 *</label>';
  html += '<div style="margin:4px 0 10px">';
  html += '<span onclick="Pages._ctAssignType(\'person\')" id="ct_at_person" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;background:#C41A1A;color:#fff">个人</span> ';
  html += '<span onclick="Pages._ctAssignType(\'store\')" id="ct_at_store" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;background:#f2f2f2;color:#666">门店</span>';
  html += '</div>';
  html += '<label style="font-size:13px;color:#333">接收人 *</label>';
  html += '<select id="ct_assignee" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px;background:#fff">' + Pages._ctUserOptions() + '</select>';
  html += '<label style="font-size:13px;color:#333">截止日期 *</label>';
  html += '<input id="ct_due" type="date" value="' + Pages._todayStr() + '" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" />';
  html += '<label style="font-size:13px;color:#333">优先级</label>';
  html += '<select id="ct_pri" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px;background:#fff"><option>中</option><option>高</option><option>低</option></select>';
  html += '<label style="font-size:13px;color:#333">内容说明</label>';
  html += '<textarea id="ct_content" rows="3" style="width:100%;box-sizing:border-box;margin:4px 0 10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" placeholder="任务内容、要求等"></textarea>';
  html += '<button style="width:100%;background:#C41A1A;color:#fff;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._companySubmitCreate()">发布任务</button>';
  html += '</div></div>';
  Pages._openModalHtml(html);
  Pages._ctTypeV = 'daily';
  Pages._ctAssignV = 'person';
};

Pages._ctUserOptions = function() {
  var opts = '';
  (App.getUsers() || []).forEach(function(u) {
    opts += '<option value="' + Pages._esc(u.name) + '">' + Pages._esc(u.name) + '（' + Pages._esc(u.role) + '）</option>';
  });
  return opts;
};
Pages._ctStoreOptions = function() {
  var opts = '<option value="全部门店">全部门店</option>';
  (App.getStores() || []).forEach(function(s) {
    var n = s.name || s.storeName || s.store || '';
    if (n) opts += '<option value="' + Pages._esc(n) + '">' + Pages._esc(n) + '</option>';
  });
  return opts;
};

Pages._ctType = function(v) {
  Pages._ctTypeV = v;
  var d = document.getElementById('ct_type_daily'), t = document.getElementById('ct_type_temp');
  if (d) { d.style.background = v === 'daily' ? '#C41A1A' : '#f2f2f2'; d.style.color = v === 'daily' ? '#fff' : '#666'; }
  if (t) { t.style.background = v === 'temp' ? '#C41A1A' : '#f2f2f2'; t.style.color = v === 'temp' ? '#fff' : '#666'; }
};
Pages._ctAssignType = function(v) {
  Pages._ctAssignV = v;
  var p = document.getElementById('ct_at_person'), s = document.getElementById('ct_at_store');
  if (p) { p.style.background = v === 'person' ? '#C41A1A' : '#f2f2f2'; p.style.color = v === 'person' ? '#fff' : '#666'; }
  if (s) { s.style.background = v === 'store' ? '#C41A1A' : '#f2f2f2'; s.style.color = v === 'store' ? '#fff' : '#666'; }
  var sel = document.getElementById('ct_assignee');
  if (sel) sel.innerHTML = v === 'store' ? Pages._ctStoreOptions() : Pages._ctUserOptions();
};

Pages._companySubmitCreate = function() {
  var title = ((document.getElementById('ct_title') || {}).value || '').trim();
  var assignee = ((document.getElementById('ct_assignee') || {}).value || '').trim();
  var due = ((document.getElementById('ct_due') || {}).value || '').trim();
  var pri = ((document.getElementById('ct_pri') || {}).value || '中').trim();
  var content = ((document.getElementById('ct_content') || {}).value || '').trim();
  if (!title) { alert('请填写任务标题'); return; }
  if (!assignee) { alert('请选择接收人'); return; }
  if (!due) { alert('请选择截止日期'); return; }
  var user = App.currentUser;
  var t = {
    id: 'ct' + Date.now(),
    title: title,
    taskType: Pages._ctTypeV === 'temp' ? 'temp' : 'daily',
    content: content,
    priority: pri,
    creator: user ? user.name : '',
    creatorRole: user ? user.role : '',
    assignee: assignee,
    assigneeType: Pages._ctAssignV === 'store' ? 'store' : 'person',
    dueDate: due,
    status: '待办',
    completedAt: '',
    createdAt: Pages._nowStr(),
    updatedAt: Pages._nowStr(),
    remindAt: '',
    remindNote: ''
  };
  var list = App.getCompanyTasks() || [];
  list.unshift(t);
  App.saveCompanyTasks(list).then(function() { Pages._closeModal(); Pages.task(); });
};

/* ---- 完成 / 催办 ---- */
Pages._companyMarkDone = function(id) {
  var list = App.getCompanyTasks() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t) return;
  var user = App.currentUser;
  var isStoreReceiver = t.assigneeType === 'store' && (t.assignee === user.store || t.assignee === '全部门店');
  if (t.assignee !== user.name && t.creator !== user.name && !isStoreReceiver) { alert('仅接收人或下发人可标记完成'); return; }
  t.status = '已完成';
  t.completedAt = Pages._nowStr();
  t.updatedAt = Pages._nowStr();
  App.saveCompanyTasks(list).then(function() { Pages.task(); });
};

Pages._companyRemind = function(id) {
  var list = App.getCompanyTasks() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t || t.status === '已完成') return;
  var user = App.currentUser;
  t.remindAt = Pages._nowStr();
  t.remindNote = (user ? user.name : '总部') + ' ' + Pages._nowStr().slice(11, 16) + ' 催办';
  t.updatedAt = Pages._nowStr();
  App.saveCompanyTasks(list).then(function() { Pages.task(); });
};

Pages._companyRemindAll = function() {
  var list = App.getCompanyTasks() || [];
  var pending = list.filter(function(t) { return t.status !== '已完成'; });
  if (pending.length === 0) { alert('当前无未完成任务'); return; }
  var user = App.currentUser;
  var note = (user ? user.name : '总部') + ' ' + Pages._nowStr().slice(11, 16) + ' 一键催办';
  pending.forEach(function(t) { t.remindAt = Pages._nowStr(); t.remindNote = note; t.updatedAt = Pages._nowStr(); });
  App.saveCompanyTasks(list).then(function() { Pages.task(); });
};

/* ---- 完成看板（三视图） ---- */
Pages._companyBoardHtml = function(user) {
  var list = App.visibleCompanyTasks(user) || [];
  var html = '';
  html += '<div style="padding:10px 14px 4px;display:flex;align-items:center;justify-content:space-between;background:#fff;border-bottom:1px solid #f0f0f0">';
  html += '<span onclick="Pages._companyBoardOpen=false;Pages.task()" style="font-size:13px;color:#C41A1A;cursor:pointer">‹ 返回列表</span>';
  html += '<span style="font-size:15px;font-weight:600;color:#222">完成看板</span>';
  html += '<span onclick="Pages._companyRemindAll()" style="font-size:13px;color:#C41A1A;cursor:pointer">一键催办</span>';
  html += '</div>';
  html += '<div style="display:flex;padding:8px 14px;gap:8px;background:#fff;border-bottom:1px solid #f0f0f0">';
  var tabs = [['task', '按任务'], ['person', '按人/门店'], ['day', '按日']];
  tabs.forEach(function(pair) {
    var active = Pages._companyBoardTab === pair[0];
    html += '<span onclick="Pages._companyBoardTab=\'' + pair[0] + '\';Pages.task()" style="flex:1;text-align:center;padding:7px 0;border-radius:8px;font-size:13px;cursor:pointer;' + (active ? 'background:#C41A1A;color:#fff' : 'background:#f5f5f5;color:#666') + '">' + pair[1] + '</span>';
  });
  html += '</div>';
  html += '<div style="padding:12px 14px 40px">';
  if (Pages._companyBoardTab === 'task') html += Pages._companyBoardTaskHtml(list);
  else if (Pages._companyBoardTab === 'person') html += Pages._companyBoardPersonHtml(list);
  else html += Pages._companyBoardDayHtml(list);
  html += '</div>';
  return html;
};

Pages._companyBoardTaskHtml = function(list) {
  var done = list.filter(function(t) { return t.status === '已完成'; });
  var pending = list.filter(function(t) { return t.status !== '已完成'; });
  var rate = list.length ? Math.round(done.length / list.length * 100) : 0;
  var html = '';
  html += '<div style="display:flex;gap:8px;margin-bottom:12px">';
  html += '<div style="flex:1;background:#fff;border-radius:10px;padding:10px;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.05)"><div style="font-size:22px;font-weight:700;color:#222">' + list.length + '</div><div style="font-size:12px;color:#888">应完成</div></div>';
  html += '<div style="flex:1;background:#fff;border-radius:10px;padding:10px;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.05)"><div style="font-size:22px;font-weight:700;color:#10b981">' + done.length + '</div><div style="font-size:12px;color:#888">已完成</div></div>';
  html += '<div style="flex:1;background:#fff;border-radius:10px;padding:10px;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.05)"><div style="font-size:22px;font-weight:700;color:#e0342c">' + pending.length + '</div><div style="font-size:12px;color:#888">未完成</div></div>';
  html += '<div style="flex:1;background:#fff;border-radius:10px;padding:10px;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.05)"><div style="font-size:22px;font-weight:700;color:#C41A1A">' + rate + '%</div><div style="font-size:12px;color:#888">完成率</div></div>';
  html += '</div>';
  html += '<div style="background:#fff;border-radius:10px;padding:10px 12px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.05)"><div style="font-size:14px;font-weight:600;color:#222;margin-bottom:8px">任务明细</div>';
  if (list.length === 0) html += '<div style="font-size:13px;color:#999;padding:8px 0">暂无任务</div>';
  list.forEach(function(t) {
    var d = t.status === '已完成';
    html += '<div style="display:flex;align-items:center;padding:8px 0;border-bottom:1px solid #f5f5f5;font-size:13px">';
    html += '<span style="width:16px;height:16px;border-radius:50%;flex-shrink:0;margin-right:8px;background:' + (d ? '#10b981' : '#f0f0f0') + ';display:inline-block"></span>';
    html += '<span style="flex:1;color:' + (d ? '#999' : '#333') + ';text-decoration:' + (d ? 'line-through' : 'none') + '">' + Pages._esc(t.title) + '</span>';
    html += '<span style="color:#888;margin:0 6px">' + Pages._esc(t.assignee) + '</span>';
    html += '<span style="color:#bbb;font-size:12px">' + Pages._esc((t.dueDate || '').slice(5)) + '</span>';
    if (!d) html += '<span style="margin-left:8px;color:#C41A1A;font-size:12px;cursor:pointer" onclick="Pages._companyRemind(\'' + t.id + '\')">催办</span>';
    html += '</div>';
  });
  html += '</div>';
  var undone = list.filter(function(t) { return t.status !== '已完成'; });
  html += '<div style="background:#fff;border-radius:10px;padding:10px 12px;box-shadow:0 1px 4px rgba(0,0,0,.05)"><div style="font-size:14px;font-weight:600;color:#e0342c;margin-bottom:8px">谁没做（' + undone.length + '）</div>';
  if (undone.length === 0) html += '<div style="font-size:13px;color:#10b981">全部完成</div>';
  undone.forEach(function(t) {
    html += '<div style="display:flex;align-items:center;padding:7px 0;border-bottom:1px solid #fafafa;font-size:13px">';
    html += '<span style="flex:1;color:#333">' + Pages._esc(t.title) + '</span>';
    html += '<span style="color:#e0342c">' + Pages._esc(t.assignee) + ' 未完成</span>';
    html += '</div>';
  });
  html += '</div>';
  return html;
};

Pages._companyBoardPersonHtml = function(list) {
  var map = {};
  list.forEach(function(t) {
    var k = (t.assigneeType === 'store' ? '门店·' : '个人·') + t.assignee;
    if (!map[k]) map[k] = { count: 0, done: 0 };
    map[k].count++;
    if (t.status === '已完成') map[k].done++;
  });
  var keys = Object.keys(map);
  if (keys.length === 0) return '<div class="empty-state"><div class="empty-icon">&#128203;</div><div>暂无任务</div></div>';
  var html = '';
  keys.forEach(function(k) {
    var m = map[k];
    var pct = Math.round(m.done / m.count * 100);
    var allDone = m.done === m.count;
    html += '<div style="background:#fff;border-radius:10px;padding:12px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.05)">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">';
    html += '<span style="font-size:14px;font-weight:600;color:#222">' + Pages._esc(k.split('·')[1] || k) + '</span>';
    if (allDone) html += '<span style="font-size:12px;color:#10b981;background:#e6f7ee;padding:2px 8px;border-radius:10px">全部完成</span>';
    else html += '<span style="font-size:12px;color:#e0342c">未完成 ' + (m.count - m.done) + ' 项</span>';
    html += '</div>';
    html += '<div style="height:8px;background:#f0f0f0;border-radius:4px;overflow:hidden"><div style="height:100%;width:' + pct + '%;background:' + (allDone ? '#10b981' : '#C41A1A') + ';border-radius:4px"></div></div>';
    html += '<div style="font-size:12px;color:#888;margin-top:6px">完成 ' + m.done + '/' + m.count + '（' + pct + '%）</div>';
    html += '</div>';
  });
  return html;
};

Pages._companyBoardDayHtml = function(list) {
  var date = Pages._companyBoardDate || Pages._todayStr();
  var html = '';
  html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">';
  html += '<input type="date" value="' + date + '" onchange="Pages._companyBoardDate=this.value;Pages.task()" style="flex:1;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" />';
  html += '<span onclick="Pages._companyBoardDate=\'\';Pages.task()" style="padding:7px 12px;background:#f5f5f5;border-radius:8px;font-size:13px;color:#666;cursor:pointer">今天</span>';
  html += '</div>';
  var dayTasks = list.filter(function(t) { return t.dueDate === date; });
  if (dayTasks.length === 0) html += '<div class="empty-state"><div class="empty-icon">&#128197;</div><div>当日无任务</div></div>';
  dayTasks.forEach(function(t) {
    var d = t.status === '已完成';
    html += '<div style="background:#fff;border-radius:10px;padding:12px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.05);border-left:3px solid ' + (d ? '#10b981' : '#e0342c') + '">';
    html += '<div style="display:flex;justify-content:space-between;align-items:flex-start">';
    html += '<span style="flex:1;font-size:14px;font-weight:600;color:' + (d ? '#999' : '#222') + '">' + Pages._esc(t.title) + '</span>';
    html += '<span style="font-size:12px;padding:2px 8px;border-radius:10px;' + (d ? 'background:#e6f7ee;color:#10b981' : 'background:#fdecea;color:#e0342c') + '">' + (d ? '已完成' : '未完成') + '</span>';
    html += '</div>';
    html += '<div style="font-size:12px;color:#888;margin-top:6px">' + Pages._esc(t.assigneeType === 'store' ? '门店·' + t.assignee : '人员·' + t.assignee) + '</div>';
    html += '</div>';
  });
  return html;
};


/* ==================== 稽核员日报 ==================== */















Pages._dailyMode = 'fill'; // 'fill' | 'board'































Pages.daily = function() {















  var el = document.getElementById('page-daily');















  if (!el) return;















  var user = App.currentUser;















  var stores = Pages._areaStoreList();















  var reports = App.getDailyReports();















  // v93: 只看板角色（总部经理）固定进入看板模式
  var _bdViewOnly = App.Permissions.canAccess(user.role, 'board_view') && !App.Permissions.canAccess(user.role, 'daily');
  var mode = _bdViewOnly ? 'board' : Pages._dailyMode;















  var now = new Date();















  var today = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');































  var html = '';































  if (!App.Permissions.canAccess(user.role, 'daily') && !_bdViewOnly) {















    html += '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    el.innerHTML = html;















    return;















  }















  html += Pages._bdTabs('daily');































  // 模式切换















  html += '<div class="daily-mode-bar" style="' + (_bdViewOnly ? 'display:none' : '') + '">';















  html += '<button class="daily-mode-btn' + (mode==='fill'?' active':'') + '" onclick="Pages._switchDaily(\'fill\')">填写日报</button>';















  html += '<button class="daily-mode-btn' + (mode==='board'?' active':'') + '" onclick="Pages._switchDaily(\'board\')">日报看板</button>';















  html += '</div>';































  if (mode === 'fill') {















    // ===== 填写日报 =====















    html += '<div class="card">';















    html += '<div class="card-title">稽核员日报</div>';































    html += '<div class="daily-meta">';















    html += '<span>稽核员：<b>' + user.name + '</b></span>';















    html += '<span>日期：<b>' + today + '</b></span>';















    html += '</div>';































    html += '<div class="form-group"><label class="form-label">稽核类型</label>';















    html += '<div class="daily-type-radios">';















    html += '<label class="radio-label"><input type="radio" name="daily-type" value="online" checked onchange="Pages._dailyTypeChange()"> 线上稽核</label>';















    html += '<label class="radio-label"><input type="radio" name="daily-type" value="offline" onchange="Pages._dailyTypeChange()"> 线下稽核</label>';















    html += '</div></div>';































    html += '<div id="daily-items-container">';















    html += Pages._dailyRow(1);















    html += '</div>';































    html += '<button class="daily-add-btn" id="daily-add-btn" onclick="Pages._dailyAddRow()">+ 添加门店</button>';















    html += '<button class="btn btn-primary" style="margin-top:12px" onclick="Pages.submitDaily()">提交日报</button>';















    html += '</div>';































    // 已提交列表















    var userReports = reports.filter(function(r) { return r.inspector === user.name; }).reverse();















    html += '<div class="card"><div class="card-title">已提交日报（' + userReports.length + '）</div>';















    if (userReports.length === 0) {















      html += '<div class="empty-state"><div class="empty-icon">&#128196;</div>暂无日报</div>';















    } else {















      userReports.forEach(function(r) {















        var typeLabel = r.type === 'online' ? '线上' : '线下';















        html += '<div class="list-item" onclick="Pages._toggleDailyDetail(\'' + r.id + '\')">';















        html += '<div class="li-main">';















        html += '<div class="li-title">' + r.date + ' | ' + typeLabel + '稽核 | ' + (r.items||[]).length + '家门店</div>';















        html += '<div class="li-sub">稽核员：' + r.inspector + '</div>';















        html += '</div></div>';















        html += '<div id="daily-detail-' + r.id + '" class="daily-detail" style="display:none">';















        (r.items||[]).forEach(function(item) {















          html += '<div class="daily-detail-row"><span class="ddr-store">' + item.store + '</span><span class="ddr-score">' + item.score + '分</span><span class="ddr-findings">' + (item.findings||'无') + '</span></div>';















        });















        html += '</div>';















      });















    }















    html += '</div>';































  } else {















    // ===== 日报看板 =====















    var workRecords = App.getWorkRecords();















    html += Pages._renderDailyBoard(reports, stores, workRecords);















  }































  el.innerHTML = html;















  App.initStoreSelect('daily-store-1', App.getStores());















};































Pages._switchDaily = function(mode) {















  Pages._dailyMode = mode;















  Pages.daily();















};































Pages._preprocessImage = function(file) {



  return new Promise(function(resolve, reject) {



    var url = URL.createObjectURL(file);



    var img = new Image();



    img.onload = function() {



      var maxSide = 2000;



      var scale = Math.min(1, maxSide / Math.max(img.width, img.height));



      var w = Math.round(img.width * scale);



      var h = Math.round(img.height * scale);



      var canvas = document.createElement('canvas');



      canvas.width = w;



      canvas.height = h;



      var ctx = canvas.getContext('2d');



      ctx.drawImage(img, 0, 0, w, h);



      var imageData = ctx.getImageData(0, 0, w, h);



      var d = imageData.data;



      for (var i = 0; i < d.length; i += 4) {



        var gray = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];



        gray = (gray - 128) * 1.3 + 128;



        if (gray < 0) gray = 0;



        else if (gray > 255) gray = 255;



        d[i] = gray;



        d[i+1] = gray;



        d[i+2] = gray;



      }



      ctx.putImageData(imageData, 0, 0);



      URL.revokeObjectURL(url);



      resolve(canvas);



    };



    img.onerror = function() {



      URL.revokeObjectURL(url);



      reject(new Error('图片读取失败'));



    };



    img.src = url;



  });



};







Pages._cleanOCRText = function(text) {



  if (!text) return '';



  return text.split('\n').map(function(line) { return line.trim(); }).filter(function(line) { return line.length > 0; }).join('\n');



};







Pages._setDailyAIBusy = function(index, busy) {



  var row = document.getElementById('daily-row-' + index);



  if (!row) return;



  var btns = row.querySelectorAll('.daily-ai-btn');



  for (var i = 0; i < btns.length; i++) {



    if (busy) {



      btns[i].classList.add('daily-ai-btn-disabled');



      btns[i].setAttribute('disabled', 'disabled');



    } else {



      btns[i].classList.remove('daily-ai-btn-disabled');



      btns[i].removeAttribute('disabled');



    }



  }



};







Pages._dailyOCR = function(index) {



  var input = document.getElementById('daily-findings-' + index);



  if (!input) return;



  var fileInput = document.createElement('input');



  fileInput.type = 'file';



  fileInput.accept = 'image/*';



  fileInput.capture = 'environment';



  fileInput.style.display = 'none';



  document.body.appendChild(fileInput);



  fileInput.onchange = function() {



    var file = fileInput.files[0];



    if (!file) { fileInput.remove(); return; }



    App.toast('识别中，请确保图片正对文字、光线充足');



    Pages._setDailyAIBusy(index, true);



    Pages._loadTesseract(function() {



      if (typeof Tesseract === 'undefined') {



        App.toast('OCR 引擎加载失败，请检查网络后重试');



        Pages._setDailyAIBusy(index, false);



        fileInput.remove();



        return;



      }



      Pages._preprocessImage(file).then(function(canvas) {



        return Tesseract.createWorker('chi_sim', 1, { logger: function() {} }).then(function(worker) {



          return worker.setParameters({ tessedit_pageseg_mode: '6' }).then(function() {



            return worker.recognize(canvas).then(function(res) {



              return worker.terminate().then(function() {



                return res;



              });



            });



          });



        });



      }).then(function(res) {



        var text = Pages._cleanOCRText(res && res.data && res.data.text || '');



        if (text) {



          input.value = input.value ? input.value + '\n' + text : text;



          App.toast('已识别 ' + text.length + ' 字');



        } else {



          App.toast('未识别到文字，请重拍');



        }



        Pages._setDailyAIBusy(index, false);



        fileInput.remove();



      }).catch(function(err) {



        App.toast('OCR 识别失败：' + (err && err.message ? err.message : '未知错误'));



        Pages._setDailyAIBusy(index, false);



        fileInput.remove();



      });



    });



  };



  fileInput.click();



};







Pages._loadTesseract = function(cb) {



  if (typeof Tesseract !== 'undefined') { cb(); return; }



  var s = document.createElement('script');



  s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';



  s.onload = function() { cb(); };



  s.onerror = function() { cb(); };



  document.head.appendChild(s);



};







Pages._dailyVoice = function(index) {



  var input = document.getElementById('daily-findings-' + index);



  if (!input) return;



  var ua = navigator.userAgent || '';



  var isWeChat = /MicroMessenger/i.test(ua);



  var isFirefox = /Firefox/i.test(ua);



  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;



  if (!SR) {



    if (isWeChat || isFirefox) {



      App.toast('当前浏览器不支持语音输入，请点击右上角···在浏览器中打开后使用');



    } else {



      App.toast('当前浏览器不支持语音输入，请使用 Chrome 或 Safari 16+');



    }



    return;



  }



  var rec;



  try {



    rec = new SR();



  } catch (e) {



    App.toast('语音识别初始化失败：' + (e && e.message ? e.message : '未知错误'));



    return;



  }



  rec.lang = 'zh-CN';



  rec.interimResults = false;



  rec.maxAlternatives = 1;



  Pages._setDailyAIBusy(index, true);



  var voiceBtn = document.getElementById('daily-voice-' + index);



  if (voiceBtn) voiceBtn.classList.add('daily-voice-active');



  var stopped = false;



  var timer = setTimeout(function() {



    try { rec.stop(); } catch (e) {}



  }, 15000);



  function finish() {



    if (stopped) return;



    stopped = true;



    clearTimeout(timer);



    Pages._setDailyAIBusy(index, false);



    var vb = document.getElementById('daily-voice-' + index);



    if (vb) vb.classList.remove('daily-voice-active');



  }



  App.toast('请开始说话...');



  rec.onresult = function(e) {



    var text = '';



    for (var i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;



    text = (text || '').trim();



    if (text) {



      input.value = input.value ? input.value + '\n' + text : text;



      App.toast('已输入语音内容');



    } else {



      App.toast('未识别到语音');



    }



  };



  rec.onerror = function(e) {



    var err = e && e.error ? e.error : '';



    if (err === 'not-allowed' || err === 'service-not-allowed') {



      App.toast('请开启麦克风权限后再试');



    } else if (err === 'network') {



      App.toast('语音服务不可达，建议使用 Chrome 或 Safari 16+ 并保持网络畅通');



    } else {



      App.toast('语音识别失败：' + err);



    }



  };



  rec.onend = function() {



    finish();



    App.toast('识别结束');



  };



  try {



    rec.start();



  } catch (e) {



    finish();



    App.toast('语音启动失败：' + (e && e.message ? e.message : '未知错误'));



  }



};







Pages._dailyRow = function(index) {















  var stores = Pages._areaStoreList();















  var html = '<div class="daily-row" id="daily-row-' + index + '">';















  html += App.renderStoreSelect('daily-store-' + index, stores, '', '搜索门店...');















  html += '<input type="number" class="form-input daily-score" id="daily-score-' + index + '" placeholder="得分" min="0" max="100">';















  html += '<input type="text" class="form-input daily-findings" id="daily-findings-' + index + '" placeholder="发现问题">';



  html += '<div class="daily-ai-btns">';



  html += '<button type="button" class="daily-ai-btn" id="daily-ocr-' + index + '" onclick="Pages._dailyOCR(' + index + ')">\u{1F4F7} 拍照识别</button>';



  html += '<button type="button" class="daily-ai-btn" id="daily-voice-' + index + '" onclick="Pages._dailyVoice(' + index + ')">\u{1F3A4} 语音输入</button>';



  html += '</div>';















  if (index > 1) {















    html += '<button class="daily-del-btn" onclick="Pages._dailyRemoveRow(' + index + ')">&#10005;</button>';















  }















  html += '</div>';















  return html;















};































Pages._dailyTypeChange = function() {















  var type = document.querySelector('input[name="daily-type"]:checked').value;















  var max = type === 'online' ? 8 : 5;















  var currentRows = document.querySelectorAll('.daily-row').length;















  var btn = document.getElementById('daily-add-btn');















  if (btn) btn.disabled = currentRows >= max;















};































Pages._dailyAddRow = function() {















  var type = document.querySelector('input[name="daily-type"]:checked').value;















  var max = type === 'online' ? 8 : 5;















  var rows = document.querySelectorAll('.daily-row');















  if (rows.length >= max) return;















  var nextIndex = rows.length + 1;















  var html = Pages._dailyRow(nextIndex);















  var container = document.getElementById('daily-items-container');















  var div = document.createElement('div');















  div.innerHTML = html;















  container.appendChild(div.firstElementChild);















  App.initStoreSelect('daily-store-' + nextIndex, App.getStores());















  if (rows.length + 1 >= max) {















    document.getElementById('daily-add-btn').disabled = true;















  }















};































Pages._dailyRemoveRow = function(index) {















  var row = document.getElementById('daily-row-' + index);















  if (row) row.remove();















  var type = document.querySelector('input[name="daily-type"]:checked').value;















  var max = type === 'online' ? 8 : 5;















  var currentRows = document.querySelectorAll('.daily-row').length;















  var btn = document.getElementById('daily-add-btn');















  if (btn) btn.disabled = currentRows >= max;















};































Pages.submitDaily = function() {















  var user = App.currentUser;















  var typeEl = document.querySelector('input[name="daily-type"]:checked');















  var type = typeEl ? typeEl.value : 'online';















  var now = new Date();















  var date = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');































  var items = [];















  var rows = document.querySelectorAll('.daily-row');















  for (var i = 0; i < rows.length; i++) {















    var idx = i + 1;















    var storeId = App.getStoreSelectValue('daily-store-' + idx);















    var storeData = App.getStores().find(function(s) { return s.id === storeId; });















    var store = storeData ? storeData.name : '';















    var scoreEl = document.getElementById('daily-score-' + idx);















    var findingsEl = document.getElementById('daily-findings-' + idx);















    var score = scoreEl ? parseInt(scoreEl.value) : NaN;















    var findings = findingsEl ? findingsEl.value.trim() : '';















    if (!store) { App.toast('第' + idx + '行请选择门店'); return; }















    if (isNaN(score) || score < 0 || score > 100) { App.toast('第' + idx + '行得分需在0-100之间'); return; }















    items.push({ store: store, score: score, findings: findings });















  }































  if (items.length === 0) { App.toast('请至少添加一条门店记录'); return; }































  var reports = App.getDailyReports();















  reports.push({















    id: 'dr' + Date.now(),















    inspector: user.name,















    date: date,















    type: type,















    items: items















  });































  App.saveDailyReports(reports);















  App.toast('日报已提交');















  Pages.daily();















};































Pages._toggleDailyDetail = function(id) {















  var el = document.getElementById('daily-detail-' + id);















  if (el) {















    el.style.display = el.style.display === 'none' ? 'block' : 'none';















  }















};































/* ===== 日报看板渲染 ===== */















Pages._dailyBoardPeriod = 'today'; // v94 四档：today | month | year | all































Pages._renderDailyBoard = function(reports, stores, workRecords) {















  var html = '';















  var now = new Date();































  // 时间筛选















  html += Pages._pdSegHtml('daily', '#3b82f6', false);































































































  // 按period过滤















  var filtered = reports;















  var _dp = Pages._pdGet('daily') || 'today'; // v94.1 统一档位取值，避免与 _bdPeriod 双轨脱节















  if (_dp === 'today') {















    filtered = reports.filter(function(r) { return (r.date || '').substring(0, 10) === Pages._pdToday(); });















  } else if (_dp === 'month') {















    filtered = Pages._pdFilter(reports, function(r) { return r.date || ''; }, 'month');















  } else if (_dp === 'year') {















    filtered = Pages._pdFilter(reports, function(r) { return r.date || ''; }, 'year');















  }















































  /* v104: 区域教练日报看板仅保留本区域门店的填报项 */
  var _dailyScope = Pages._areaScope();
  if (_dailyScope.scoped) {
    var _scopedReports = [];
    filtered.forEach(function(r) {
      var o = {}; for (var _k in r) { if (Object.prototype.hasOwnProperty.call(r, _k)) o[_k] = r[_k]; }
      var rawItems = r.items || [];
      if (rawItems.length) {
        var _its = rawItems.filter(function(it) { return Pages._recInArea(it, _dailyScope); });
        if (!_its.length) return;
        o.items = _its;
      } else if (!Pages._recInArea(r, _dailyScope)) {
        return;
      }
      _scopedReports.push(o);
    });
    filtered = _scopedReports;
  }

  // 按稽核员分组















  var groups = {};















  filtered.forEach(function(r) {















    if (!groups[r.inspector]) groups[r.inspector] = [];















    groups[r.inspector].push(r);















  });































  // work_records 按人分组















  var personWork = {};















  (workRecords||[]).forEach(function(w) {















    if (!personWork[w.user]) personWork[w.user] = [];















    personWork[w.user].push(w);















  });















  // 确保只在 work_records 中出现的人也纳入看板















  Object.keys(personWork).forEach(function(u) {















    if (!groups[u]) groups[u] = [];















  });































  var inspectorNames = Object.keys(groups).sort();















  if (inspectorNames.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">&#128202;</div>暂无日报数据</div>';















    return html;















  }































  inspectorNames.forEach(function(name) {















    var grp = groups[name];















    var totalShops = 0;















    grp.forEach(function(r) { totalShops += (r.items||[]).length; });































    html += '<div class="board-inspector-card" onclick="Pages._toggleBoardDetail(\'' + name.replace(/'/g, "\\\'") + '\')">';















    html += '<div class="bic-header">';















    html += '<div class="bic-avatar">' + (name||'?')[0] + '</div>';















    html += '<div class="bic-info">';















    html += '<div class="bic-name">' + name + '</div>';















    var wrCount = (personWork[name]||[]).length;















    var statsText = '日报 ' + grp.length + ' 份 | 累计检查 ' + totalShops + ' 家门店';















    if (wrCount > 0) statsText += ' | 工作台账 ' + wrCount + ' 条';















    html += '<div class="bic-stats">' + statsText + '</div>';















    html += '</div><div class="bic-arrow">&#9660;</div>';















    html += '</div>';































    html += '<div class="board-detail-table" id="board-detail-' + name.replace(/'/g, "\\\'") + '" style="display:none">';















    html += '<table class="m-table">';















    html += '<thead><tr><th>日期</th><th>类型</th><th>门店</th><th>问题</th><th>操作</th></tr></thead>';















    html += '<tbody>';















    grp.forEach(function(r) {















      var typeLabel = r.type === 'online' ? '线上' : '线下';















      var rId = (r.id||'').replace(/'/g, "\\\'");















      var storeCount = (r.items||[]).length;















      var issuesCount = r.issuesCount || 0;















      html += '<tr class="dr-row" onclick="Pages._openDailyDetail(\'' + rId + '\')">';















      html += '<td>' + r.date + '</td><td>' + typeLabel + '</td><td>' + storeCount + ' 家</td><td>' + issuesCount + ' 项</td><td class="dr-view">查看明细</td>';















      html += '</tr>';















    });















    // work_records 台账行















    (personWork[name]||[]).forEach(function(w) {















      var tagColor = w.type === '客诉' ? '#e74c3c' : '#8e44ad';















      html += '<tr class="wr-row"><td>' + w.date + '</td><td><span class="wr-tag" style="background:' + tagColor + '">' + w.type + '</span></td><td colspan="2">' + w.summary + '</td><td class="wr-content">' + (w.detail&&w.detail.content?w.detail.content.replace(/\n/g,'<br>') : '') + '</td></tr>';















    });































    html += '</tbody></table></div></div>';















  });
































  // v95: 逐店明细（谁家已闭环 / 谁家未闭环）
  var _dailyUnits = [];
  filtered.forEach(function(r) {
    (r.items || []).forEach(function(item) {
      _dailyUnits.push({ store: item.store, score: item.score, findings: item.findings,
                         date: r.date, inspector: r.inspector,
                         closed: !(item.findings && String(item.findings).trim()) });
    });
  });
  html += Pages._bdPerStoreHtml('daily', _dailyUnits, {
    title: '日报 · 逐店闭环明细',
    color: '#3b82f6',
    nameFn: function(u) { return u.store; },
    statusFn: function(u) { return u.closed ? '已闭环' : '未闭环'; },
    titleFn: function(u) { return '得分 ' + (u.score == null || u.score === '' ? '—' : u.score) + (u.findings ? ' · ' + String(u.findings).replace(/\n/g, '；') : ' · 未发现问题'); },
    dateFn: function(u) { return u.date || ''; }
  });
  return html;















};































Pages._switchBoardPeriod = function(period) {















  Pages._dailyBoardPeriod = period;















  Pages.daily();















};































Pages._toggleBoardDetail = function(name) {















  var el = document.getElementById('board-detail-' + name);















  if (el) {















    el.style.display = el.style.display === 'none' ? 'block' : 'none';















  }















};































/* ===== 单日日报详情弹窗 ===== */















Pages._openDailyDetail = function(reportId) {















  var reports = App.getDailyReports() || [];















  var r = null;















  for (var i = 0; i < reports.length; i++) {















    if (reports[i].id === reportId) { r = reports[i]; break; }















  }















  if (!r) {















    App.toast('未找到该日报记录');















    return;















  }















  var typeLabel = r.type === 'online' ? '线上' : '线下';















  var storeCount = (r.items||[]).length;















  var issuesCount = r.issuesCount || 0;































  var html = '<div class="modal-box dd-modal-box">';















  html += '<div class="modal-title">日报详情</div>';















  html += '<div class="dd-meta">' + r.inspector + ' · ' + r.date + ' · ' + typeLabel + ' · ' + storeCount + ' 家门店 · ' + issuesCount + ' 项问题</div>';















  html += '<div class="dd-modal-body">';















  html += '<table class="m-table dd-modal-table">';















  html += '<thead><tr><th>门店</th><th>得分</th><th>发现问题</th></tr></thead>';















  html += '<tbody>';















  (r.items||[]).forEach(function(item) {















    var findings = (item.findings||'').replace(/\n/g,'<br>');















    html += '<tr><td>' + item.store + '</td><td>' + item.score + '</td><td class="dd-findings">' + findings + '</td></tr>';















  });















  html += '</tbody></table>';















  html += '</div>';















  html += '<button class="btn btn-outline btn-sm" style="margin-top:12px" onclick="this.closest(\'.modal-overlay\').classList.remove(\'show\')">关闭</button>';















  html += '</div>';































  var modal = document.getElementById('modal-overlay');















  modal.querySelector('.modal-box').outerHTML = html;















  modal.classList.add('show');















};































/* ==================== 稽核模板管理 ==================== */















Pages._tplEditMode = false;















Pages._tplEditId = null;































Pages.inspectionTemplates = function() {















  var el = document.getElementById('page-inspectionTemplates');















  if (!el) return;















  var user = App.currentUser;















  var templates = App.getTemplates();































  if (!App.Permissions.canAccess(user.role, 'inspection') || (App.currentUser.phone !== '13581922077' && App.currentUser.phone !== '15081280260')) {















    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前账号无权限访问此页面</div></div>';















    return;















  }































  var html = '';



  var subHash = location.hash.replace('#', '');



  var subTabs = Pages._inspectionSubTabs(user);



  html += '<div class="sub-tabbar">';



  subTabs.forEach(function(t) {



    if (!t.show) return;



    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';



  });



  html += '</div>';



















  html += '<div class="card"><div class="card-title">稽核模板管理</div>';































  // 操作栏















  html += '<div class="action-bar">';















  html += '<button class="btn btn-primary btn-sm" onclick="Pages._tplShowForm()">+ 新建模板</button>';















  html += '<button class="btn btn-sm" onclick="document.getElementById(\'tpl-excel-input\').click()">导入Excel</button>';















  html += '<button class="btn btn-sm" onclick="Pages._tplExportExcel()">导出Excel</button>';















  html += '<input type="file" id="tpl-excel-input" accept=".xlsx,.xls" style="display:none" onchange="Pages._tplImportExcel(this)">';















  html += '</div>';































  // 模板列表















  if (templates.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">&#128196;</div><div>暂无稽核模板，点击上方按钮创建或导入</div></div>';















  } else {















    html += '<div class="table-container"><table><thead><tr>';















    html += '<th>模板名</th><th>版本</th><th>检查项数</th><th>状态</th><th>创建时间</th><th>操作</th>';















    html += '</tr></thead><tbody>';















    templates.forEach(function(t) {















      var statusLabel = t.isActive !== false ? '启用' : '停用';















      var statusColor = t.isActive !== false ? '#10b981' : '#ef4444';















      var itemCount = (t.items && Array.isArray(t.items)) ? t.items.length : 0;















      html += '<tr>';















      html += '<td>' + (t.name || '未命名') + '</td>';















      html += '<td>v' + (t.version || 1) + '</td>';















      html += '<td>' + itemCount + '</td>';















      html += '<td><span style="color:' + statusColor + '">' + statusLabel + '</span></td>';















      html += '<td>' + (t.createdAt || '') + '</td>';















      html += '<td>';















      html += '<button class="btn btn-sm" onclick="Pages._tplEdit(\'' + t.id + '\')">编辑</button>';















      if (App.Permissions.canAccess(user.role, 'inspection_edit')) html += '<button class="btn btn-sm btn-primary" onclick="Pages._tplStartCheck(\'' + t.id + '\')">一键检查</button>';















      html += '<button class="btn btn-sm" onclick="Pages._tplToggle(\'' + t.id + '\')">' + (t.isActive !== false ? '停用' : '启用') + '</button>';















      html += '</td></tr>';















    });















    html += '</tbody></table></div>';















  }















  html += '</div>';















  el.innerHTML = html;















};































Pages._tplShowForm = function() {















  Pages._tplEditMode = false;















  Pages._tplEditId = null;















  Pages._tplRenderForm('新建稽核模板', { name: '', items: [] });















};































Pages._tplEdit = function(id) {















  var templates = App.getTemplates();















  var t = templates.find(function(x) { return x.id === id; });















  if (!t) return;















  Pages._tplEditMode = true;















  Pages._tplEditId = id;















  Pages._tplRenderForm('编辑稽核模板', t);















};































Pages._tplRenderForm = function(title, tpl) {















  var items = tpl.items || [];















  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" style="max-width:700px" onclick="event.stopPropagation()">';















  html += '<div class="modal-header"><h3>' + title + '</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';















  html += '<div class="modal-body">';















  html += '<div class="form-group"><label class="form-label">模板名称</label>';















  html += '<input type="text" id="tpl-form-name" class="form-input" value="' + (tpl.name || '') + '" placeholder="如：门店卫生检查表"></div>';















  html += '<div class="form-group"><label class="form-label">检查项目</label>';















  html += '<div id="tpl-items-container">';















  items.forEach(function(item, i) {















    html += Pages._tplItemRow(i, item);















  });















  html += '</div>';















  html += '<button class="btn btn-sm" style="margin-top:8px" onclick="Pages._tplAddItem()">+ 添加检查项</button>';















  html += '</div>';















  html += '</div>';















  html += '<div class="modal-footer">';















  html += '<button class="btn" onclick="this.closest(\'.modal-overlay\').remove()">取消</button>';















  html += '<button class="btn btn-primary" onclick="Pages._tplSave()">保存模板</button>';















  html += '</div>';















  html += '</div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  var overlay = div.firstElementChild;















  document.body.appendChild(overlay);















  overlay.offsetHeight;















  overlay.classList.add('show');















  Pages._tplItemCount = items.length;















};































Pages._tplItemCount = 0;































Pages._tplItemRow = function(index, item) {















  item = item || {};















  var html = '<div class="tpl-item-row" id="tpl-item-' + index + '" style="display:flex;gap:6px;margin-bottom:6px;align-items:center">';















  html += '<input type="text" class="form-input" placeholder="类别" value="' + (item.category || '') + '" style="flex:1" data-field="category">';















  html += '<input type="text" class="form-input" placeholder="检查内容" value="' + (item.content || '') + '" style="flex:2" data-field="content">';















  html += '<input type="number" class="form-input" placeholder="标准分" value="' + (item.score || '') + '" style="flex:0.8" data-field="score" min="0">';















  html += '<input type="text" class="form-input" placeholder="扣分标准" value="' + (item.deductRule || '') + '" style="flex:1.5" data-field="deductRule">';















  html += '<button class="btn btn-sm btn-danger" onclick="Pages._tplRemoveItem(' + index + ')">&#10005;</button>';















  html += '</div>';















  return html;















};































Pages._tplAddItem = function() {















  var idx = Pages._tplItemCount;















  Pages._tplItemCount++;















  var container = document.getElementById('tpl-items-container');















  var div = document.createElement('div');















  div.innerHTML = Pages._tplItemRow(idx, {});















  container.appendChild(div.firstElementChild);















};































Pages._tplRemoveItem = function(index) {















  var row = document.getElementById('tpl-item-' + index);















  if (row) row.remove();















};































Pages._tplSave = function() {















  var name = (document.getElementById('tpl-form-name') || {}).value || '';















  if (!name.trim()) { App.toast('请输入模板名称'); return; }































  var items = [];















  var rows = document.querySelectorAll('.tpl-item-row');















  rows.forEach(function(row, i) {















    var category = (row.querySelector('[data-field="category"]') || {}).value || '';















    var content = (row.querySelector('[data-field="content"]') || {}).value || '';















    var score = parseInt((row.querySelector('[data-field="score"]') || {}).value) || 0;















    var deductRule = (row.querySelector('[data-field="deductRule"]') || {}).value || '';















    if (content.trim()) {















      items.push({ index: i, category: category, content: content, score: score, deductRule: deductRule });















    }















  });































  if (items.length === 0) { App.toast('请至少添加一个检查项'); return; }































  var templates = App.getTemplates();















  var now = new Date();















  var dateStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');































  if (Pages._tplEditMode && Pages._tplEditId) {















    var tpl = templates.find(function(x) { return x.id === Pages._tplEditId; });















    if (tpl) {















      tpl.name = name.trim();















      tpl.items = items;















      tpl.version = (tpl.version || 1) + 1;















      tpl.updatedAt = dateStr;















    }















  } else {















    templates.push({















      id: 'tpl' + Date.now(),















      name: name.trim(),















      version: 1,















      items: items,















      isActive: true,















      createdAt: dateStr,















      updatedAt: dateStr















    });















  }































  App.saveTemplates(templates);















  App.toast('模板已保存');































  var overlay = document.querySelector('.modal-overlay');















  if (overlay) overlay.remove();















  Pages.inspectionTemplates();















};































Pages._tplExportExcel = function() {















  var templates = App.getTemplates();















  if (templates.length === 0) { App.toast('暂无模板可导出'); return; }































  if (templates.length === 1) {















    // 单模板直接导出















    var t = templates[0];















    var rows = [['类别', '检查项目', '分值', '扣分标准']];















    (t.items || []).forEach(function(it) {















      rows.push([it.category || '', it.content || '', it.score || 0, it.deductRule || '']);















    });















    var ws = XLSX.utils.aoa_to_sheet(rows);















    ws['!cols'] = [{wch:12},{wch:40},{wch:8},{wch:30}];















    var wb = XLSX.utils.book_new();















    XLSX.utils.book_append_sheet(wb, ws, t.name || '模板');















    XLSX.writeFile(wb, (t.name || '稽核模板') + '.xlsx');















  } else {















    // 多模板每模板一个Sheet















    var wb = XLSX.utils.book_new();















    templates.forEach(function(t) {















      var rows = [['类别', '检查项目', '分值', '扣分标准']];















      (t.items || []).forEach(function(it) {















        rows.push([it.category || '', it.content || '', it.score || 0, it.deductRule || '']);















      });















      var ws = XLSX.utils.aoa_to_sheet(rows);















      ws['!cols'] = [{wch:12},{wch:40},{wch:8},{wch:30}];















      var name = (t.name || '模板').substring(0, 31);















      XLSX.utils.book_append_sheet(wb, ws, name);















    });















    XLSX.writeFile(wb, '稽核模板导出.xlsx');















  }















  App.toast('导出完成');















};































Pages._tplStartCheck = function(tplId) {















  Pages._fillTemplateId = tplId;















  location.hash = '#inspectionFill';















};































Pages._tplToggle = function(id) {















  var templates = App.getTemplates();















  var t = templates.find(function(x) { return x.id === id; });















  if (t) {















    t.isActive = !(t.isActive !== false);















    App.saveTemplates(templates);















    App.toast(t.isActive !== false ? '已启用' : '已停用');















    Pages.inspectionTemplates();















  }















};































Pages._tplImportExcel = function(input) {















  var file = input.files[0];















  if (!file) return;















  var reader = new FileReader();















  reader.onload = function(e) {















    var data = new Uint8Array(e.target.result);















    var wb = XLSX.read(data, { type: 'array' });















    var sheet = wb.Sheets[wb.SheetNames[0]];















    var rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });















    if (rows.length < 2) { App.toast('文件为空或缺少表头'); return; }















    var headers = rows[0].map(function(h) { return String(h).trim(); });















    var catIdx = -1, contIdx = -1, scoreIdx = -1, ruleIdx = -1;















    headers.forEach(function(h, i) {















      if (h.indexOf('类别') >= 0 || h.indexOf('分类') >= 0) catIdx = i;















      if (h.indexOf('项目') >= 0 || h.indexOf('内容') >= 0 || h.indexOf('检查') >= 0) contIdx = i;















      if (h.indexOf('分') >= 0 && h.indexOf('扣') < 0) scoreIdx = i;















      if (h.indexOf('扣') >= 0 || h.indexOf('标准') >= 0) ruleIdx = i;















    });















    if (contIdx < 0) { App.toast('未识别到"检查项目"列，请检查表头'); return; }































    var items = [];















    for (var r = 1; r < rows.length; r++) {















      var cols = rows[r];















      var category = catIdx >= 0 ? String(cols[catIdx] || '').trim() : '';















      var content = String(cols[contIdx] || '').trim();















      if (!content) continue;















      var score = scoreIdx >= 0 ? (parseInt(cols[scoreIdx]) || 0) : 0;















      var deductRule = ruleIdx >= 0 ? String(cols[ruleIdx] || '').trim() : '';















      items.push({ index: r - 1, category: category, content: content, score: score, deductRule: deductRule });















    }































    if (items.length === 0) { App.toast('未解析到有效的检查项'); return; }































    var now = new Date();















    var dateStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');















    var name = file.name.replace(/\.(xlsx|xls)$/i, '');















    var templates = App.getTemplates();















    templates.push({















      id: 'tpl' + Date.now(),















      name: name,















      version: 1,















      items: items,















      isActive: true,















      createdAt: dateStr,















      updatedAt: dateStr















    });















    App.saveTemplates(templates);















    App.toast('导入成功，共 ' + items.length + ' 个检查项');















    Pages.inspectionTemplates();















  };















  reader.readAsArrayBuffer(file);















  input.value = '';















};































/* ==================== 稽核填写 ==================== */















Pages._fillTemplateId = '';















Pages._fillStoreId = '';















Pages._dbTplFilter = '';















Pages._fillDraft = false;































Pages.inspectionFill = function() {
  var el = document.getElementById('page-inspectionFill');
  if (!el) return;
  var user = App.currentUser;
  var stores = App.getStores();
  var templates = App.getTemplates().filter(function(t) { return t.isActive !== false; });

  if (!App.Permissions.canAccess(user.role, 'inspection_edit')) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';
    return;
  }

  var html = '';
  var subHash = location.hash.replace('#', '');
  var subTabs = Pages._inspectionSubTabs(user);
  html += '<div class="sub-tabbar">';
  subTabs.forEach(function(t) {
    if (!t.show) return;
    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';
  });
  html += '</div>';

  // 选择栏：模板 + 门店
  html += '<div class="fill-selector">';
  html += '<select id="fill-template" class="form-input" onchange="Pages._fillOnTemplateChange()">';
  html += '<option value="">-- 请选择稽核模板 --</option>';
  templates.forEach(function(t) {
    var sel = Pages._fillTemplateId === t.id ? ' selected' : '';
    html += '<option value="' + t.id + '"' + sel + '>' + t.name + ' (v' + (t.version||1) + ', ' + (t.items||[]).length + '项)</option>';
  });
  html += '</select>';
  html += App.renderStoreSelect('fill-store', stores, Pages._fillStoreId, '搜索门店...');
  html += '</div>';

  // 已选模板：进页一次拉取该门店最近稽核结果做"上次不合格"映射，再渲染卡片式表单
  // 防御性初始化：进入检查页时确保三内存态数组可用（模板切换时已按检查项数重置）
  if (!Array.isArray(Pages._fillStatus)) Pages._fillStatus = [];
  if (!Array.isArray(Pages._fillRemarks)) Pages._fillRemarks = [];
  if (!Array.isArray(Pages._fillPhotos)) Pages._fillPhotos = [];

  var tpl = null;
  if (Pages._fillTemplateId) {
    tpl = templates.find(function(t) { return t.id === Pages._fillTemplateId; });
    if (tpl && tpl.items && tpl.items.length) {
      Pages._fillLastFailMap = Pages._fillLoadLastFailMap(Pages._fillStoreId, tpl);
      html += Pages._fillRenderForm(tpl);
    }
  }

  el.innerHTML = html;

  if (Pages._fillTemplateId && tpl && tpl.items) {
    App.initStoreSelect('fill-store', stores, function(sid) {
      Pages._fillStoreId = sid;
      if (Pages._fillTemplateId) Pages.inspectionFill();
    });
    tpl.items.forEach(function(item, i) { Pages._renderFillThumbs(i); });
    Pages._fillRefreshPanel();
  }
};;































Pages._fillOnTemplateChange = function() {















  var oldTpl = Pages._fillTemplateId;
  Pages._fillTemplateId = document.getElementById('fill-template').value;
  if (oldTpl !== Pages._fillTemplateId) {
    var tpl = App.getTemplates().find(function(t) { return t.id === Pages._fillTemplateId; });
    var n = tpl && tpl.items ? tpl.items.length : 0;
    Pages._fillStatus = []; Pages._fillRemarks = []; Pages._fillPhotos = [];
    for (var fi = 0; fi < n; fi++) { Pages._fillStatus[fi] = 'pass'; Pages._fillRemarks[fi] = ''; Pages._fillPhotos[fi] = []; }
  }















  Pages.inspectionFill();















};































Pages._fillRefreshPanel = function() {
  var tpl = App.getTemplates().find(function(t) { return t.id === Pages._fillTemplateId; });
  if (!tpl || !tpl.items) return;
  var total = 0, maxTotal = 0, passN = 0, failN = 0, naN = 0;
  tpl.items.forEach(function(item, i) {
    var std = item.score || 0;
    var st = Pages._fillStatus[i];
    if (st === 'na') {
      naN++;
    } else {
      maxTotal += std;
      if (st === 'pass') { total += std; passN++; }
      else if (st === 'fail') { failN++; }
    }
  });
  var doneN = passN + failN + naN;
  var rate = maxTotal > 0 ? Math.round(total / maxTotal * 1000) / 10 : 0;
  var set = function(id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
  set('fill-total-score', total);
  set('fill-max-score', maxTotal);
  set('fill-rate', rate + '%');
  set('fill-stat-pass', passN);
  set('fill-stat-fail', failN);
  set('fill-stat-na', naN);
  set('fill-stat-done', doneN);
  var bar = document.getElementById('fill-progress');
  if (bar) bar.style.width = (maxTotal > 0 ? Math.min(100, total / maxTotal * 100) : 0) + '%';
};

Pages._fillRate = function(i, s) {
  Pages._fillStatus[i] = s;
  Pages._fillRefreshPanel();
  Pages._fillRenderCardStatus(i);
};

Pages._fillRenderCardStatus = function(i) {
  var card = document.getElementById('fill-card-' + i);
  if (!card) return;
  var st = Pages._fillStatus[i];
  var lastFail = card.getAttribute('data-lastfail') === '1';
  var idx = card.querySelector('.fill-idx');
  if (idx) {
    idx.className = 'fill-idx';
    if (st === 'fail') idx.className = 'fill-idx fail';
    else if (st === 'na') idx.className = 'fill-idx na';
    else if (!st && lastFail) idx.className = 'fill-idx warn';
  }
  var line = card.querySelector('.fill-status-line');
  if (line) {
    if (st === 'pass') { line.className = 'fill-status-line ok'; line.innerHTML = '<span class="fill-dot"></span>已通过'; }
    else if (st === 'fail') { line.className = 'fill-status-line'; line.innerHTML = '<span class="fill-dot"></span>不通过'; }
    else if (st === 'na') { line.className = 'fill-status-line na'; line.innerHTML = '<span class="fill-dot"></span>不适用'; }
    else {
      line.className = lastFail ? 'fill-status-line' : 'fill-status-line na';
      line.innerHTML = lastFail ? '<span class="fill-dot"></span>上次不合格 · 待处理' : '<span class="fill-dot"></span>未检查';
    }
  }
  var btns = card.querySelectorAll('.fill-rate-btn');
  btns.forEach(function(b) {
    var s2 = b.getAttribute('data-s');
    b.className = 'fill-rate-btn' + (s2 === st ? ' active ' + s2 : '');
  });
  var sc = card.querySelector('.fill-rate-score');
  if (sc) {
    var std = parseInt(card.getAttribute('data-score')) || 0;
    if (st === 'na') sc.innerHTML = '不计分';
    else if (st === 'fail') sc.innerHTML = '得分 <b>0</b>';
    else sc.innerHTML = '得分 <b>' + std + '</b>';
  }
};

Pages._fillOnRemark = function(i, v) {
  Pages._fillRemarks[i] = v;
};

Pages._fillClear = function(i) {
  delete Pages._fillStatus[i];
  Pages._fillRemarks[i] = '';
  Pages._fillPhotos[i] = [];
  var card = document.getElementById('fill-card-' + i);
  if (card) {
    var ta = card.querySelector('.fill-remark'); if (ta) ta.value = '';
    var tb = document.getElementById('fill-thumbs-' + i); if (tb) tb.innerHTML = '';
  }
  Pages._fillRenderCardStatus(i);
  Pages._fillRefreshPanel();
  App.toast('已重置该项');
};

Pages._fillEsc = function(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};

Pages._fillLoadLastFailMap = function(storeId, tpl) {
  var map = {};
  if (!storeId || !tpl) return map;
  try {
    var N = 3;
    var results = App.getResultsFull().filter(function(r) {
      return r.storeId === storeId && r.status && r.status !== '草稿';
    });
    results.sort(function(a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    if (!results.length) return map;
    var recent = results.slice(0, N);
    recent.forEach(function(r) {
      (r.details || []).forEach(function(d) {
        if (d && d.content && d.actualScore != null && d.actualScore < (d.stdScore || 0)) {
          if (!map[d.content]) map[d.content] = { cnt: 0, total: recent.length, last: '' };
          map[d.content].cnt++;
          if ((r.date || '') > (map[d.content].last || '')) map[d.content].last = r.date || '';
        }
      });
    });
  } catch (e) { console.error('[fill] 不合格统计加载失败', e); }
  return map;
};

Pages._fillRenderForm = function(tpl) {
  var html = '';
  // 分数面板
  html += '<div class="fill-score-panel">';
  html += '<div class="fill-score-head"><div class="fill-score-total">总分 <b id="fill-total-score">0</b> / <span id="fill-max-score">0</span></div>';
  html += '<div class="fill-score-rate" id="fill-rate">0%</div></div>';
  html += '<div class="fill-score-stats">';
  html += '<div class="fill-stat pass"><div class="fill-stat-num" id="fill-stat-pass">0</div><div class="fill-stat-lbl">合格</div></div>';
  html += '<div class="fill-stat fail"><div class="fill-stat-num" id="fill-stat-fail">0</div><div class="fill-stat-lbl">不合格</div></div>';
  html += '<div class="fill-stat na"><div class="fill-stat-num" id="fill-stat-na">0</div><div class="fill-stat-lbl">不适用</div></div>';
  html += '<div class="fill-stat"><div class="fill-stat-num" id="fill-stat-done">0</div><div class="fill-stat-lbl">已检</div></div>';
  html += '</div>';
  html += '<div class="fill-progress"><i id="fill-progress"></i></div>';
  html += '<div class="fill-submit-row">';
  html += '<button class="fill-submit-btn" onclick="Pages._fillSubmit(false)">提交稽核结果</button>';
  html += '<button class="fill-draft-btn" onclick="Pages._fillSubmit(true)">保存草稿</button>';
  html += '</div></div>';
  // 检查项卡片
  html += '<div class="fill-check-list">';
  tpl.items.forEach(function(item, i) {
    if (Pages._fillStatus[i] === undefined) Pages._fillStatus[i] = 'pass';
    html += Pages._fillRenderCard(item, i);
  });
  html += '</div>';
  html += '<div class="fill-list-foot">— 共 ' + tpl.items.length + ' 项，继续上滑查看更多 —</div>';
  return html;
};

Pages._fillRenderCard = function(item, i) {
  var std = item.score || 0;
  var st = Pages._fillStatus[i];
  var remark = Pages._fillRemarks[i] || '';
  var lastFailObj = Pages._fillLastFailMap ? Pages._fillLastFailMap[item.content] : null;
  var lastFail = !!lastFailObj;
  var lastFailTip = lastFailObj ? (lastFailObj.cnt >= 2 ? ('近' + (lastFailObj.total || 3) + '次不合格' + lastFailObj.cnt + '次') : '上次不合格') : '';
  var photos = Pages._fillPhotos[i] || [];
  var html = '';
  html += '<div class="fill-card" id="fill-card-' + i + '" data-index="' + i + '" data-score="' + std + '" data-lastfail="' + (lastFail ? '1' : '0') + '">';
  html += '<div class="fill-idx' + (lastFail && st !== 'fail' && st !== 'na' ? ' warn' : '') + '">' + (i + 1) + '</div>';
  html += '<div class="fill-body">';
  html += '<div class="fill-title"><div class="fill-name"><span class="fill-score-tag">' + std + '分</span>' + Pages._fillEsc(item.content) + '</div></div>';
  if (st === 'fail') { html += '<div class="fill-status-line"><span class="fill-dot"></span>不通过</div>'; }
  else if (st === 'na') { html += '<div class="fill-status-line na"><span class="fill-dot"></span>不适用</div>'; }
  else if (st === 'pass') { html += '<div class="fill-status-line ok"><span class="fill-dot"></span>已通过' + (lastFail ? ' · ' + lastFailTip : '') + '</div>'; }
  else if (lastFail) { html += '<div class="fill-status-line"><span class="fill-dot"></span>' + lastFailTip + ' · 待处理</div>'; }
  else { html += '<div class="fill-status-line na"><span class="fill-dot"></span>未检查</div>'; }
  html += '<div class="fill-rate-row">';
  html += '<div class="fill-rate-btn' + (st === 'pass' ? ' active pass' : '') + '" data-s="pass" onclick="Pages._fillRate(' + i + ',\'pass\')">✓ 通过</div>';
  html += '<div class="fill-rate-btn' + (st === 'fail' ? ' active fail' : '') + '" data-s="fail" onclick="Pages._fillRate(' + i + ',\'fail\')">✕ 不通过</div>';
  html += '<div class="fill-rate-btn' + (st === 'na' ? ' active na' : '') + '" data-s="na" onclick="Pages._fillRate(' + i + ',\'na\')">⊖ 不适用</div>';
  html += '<div class="fill-rate-score">' + (st === 'na' ? '不计分' : st === 'fail' ? '得分 <b>0</b>' : '得分 <b>' + std + '</b>') + '</div>';
  html += '</div>';
  html += '<textarea class="fill-remark" placeholder="备注 / 扣分原因..." oninput="Pages._fillOnRemark(' + i + ', this.value)">' + Pages._fillEsc(remark) + '</textarea>';
  html += '<div class="fill-thumbs" id="fill-thumbs-' + i + '"></div>';
  html += '<div class="fill-toolbar">';
  html += '<span class="fill-tool hot" onclick="Pages._fillPickImages(' + i + ',\'camera\')"><span class="ic">📷</span>拍照' + (photos.length ? ' <span class="fill-cnt">' + photos.length + '</span>' : '') + '</span>';
  html += '<span class="fill-tool" onclick="Pages._fillPickImages(' + i + ',\'gallery\')"><span class="ic">📎</span>附件</span>';
  html += '<span class="fill-tool" onclick="document.getElementById(\'fill-card-' + i + '\').querySelector(\'.fill-remark\').focus()"><span class="ic">✏️</span>编辑</span>';
  html += '<span class="fill-tool" onclick="Pages._fillClear(' + i + ')"><span class="ic">⋯</span>更多</span>';
  html += '</div>';
  html += '<input type="file" accept="image/*" multiple style="display:none" id="fill-img-input-' + i + '">';
  html += '</div></div>';
  return html;
};;































Pages._fillSubmit = async function(isDraft) {















  var tplId = Pages._fillTemplateId || document.getElementById('fill-template').value;















  var storeId = Pages._fillStoreId || App.getStoreSelectValue('fill-store');















  if (!tplId) { App.toast('请选择模板'); return; }















  if (!storeId) { App.toast('请选择门店'); return; }































  var templates = App.getTemplates();















  var tpl = templates.find(function(t) { return t.id === tplId; });















  if (!tpl) { App.toast('模板不存在'); return; }































  var stores = App.getStores();















  var store = stores.find(function(s) { return s.id === storeId; });















  var storeName = store ? store.name : storeId;































  var rows = tpl.items;















  var details = [];















  var totalScore = 0, maxScore = 0;































    rows.forEach(function(row, i) {
    var item = tpl.items[i] || {};
    var stdScore = item.score || 0;
    var st = Pages._fillStatus[i];
    var na = st === 'na';
    var actual = st === 'fail' ? 0 : stdScore;
    var deductReason = Pages._fillRemarks[i] || '';
    var remark = Pages._fillRemarks[i] || '';
    if (!na) { maxScore += stdScore; totalScore += actual; }
    details.push({
      photos: (Pages._fillPhotos[i] || []).filter(function(x){ return x.status === 'uploaded' && x.url; }).map(function(x){ return x.url; }),
      index: i,
      category: item.category || '',
      content: item.content || '',
      stdScore: stdScore,
      actualScore: actual,
      na: !!na,
      deductReason: deductReason,
      remark: remark
    });
  });































  var now = new Date();















  var dateStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');















  var user = App.currentUser;































  var resultId = 'ir' + Date.now();















  var allPhotos = [];
  details.forEach(function(d) { if (d.photos) allPhotos = allPhotos.concat(d.photos); });
  var result = {
    photos: allPhotos,














    id: resultId,















    storeId: storeId,















    store: storeName,















    templateId: tplId,















    templateName: tpl.name,















    date: dateStr,















    inspector: user.name,















    totalScore: totalScore,















    maxScore: maxScore,















    details: details,















    status: isDraft ? '草稿' : '已完成',







    locked: !isDraft















  };































  // 上传所有待上传图片（含失败重试标记），上传成功写入 details[i].photos
  var uploadFailed = false;
  for (var ui = 0; ui < rows.length; ui++) {
    var arr = Pages._fillPhotos[ui] || [];
    for (var uj = 0; uj < arr.length; uj++) {
      var ph = arr[uj];
      if (ph.status === 'uploaded' && ph.url) continue;
      try {
        var photoName = resultId + '_' + ui + '_' + uj + '_' + Date.now();
        var pubUrl = await Pages._uploadFillPhoto(ph.dataUrl, storeId, dateStr, photoName);
        ph.status = 'uploaded';
        ph.url = pubUrl;
        if (details[ui]) {
          if (!details[ui].photos) details[ui].photos = [];
          if (details[ui].photos.indexOf(pubUrl) === -1) details[ui].photos.push(pubUrl);
        }
      } catch (err) {
        console.error('[photo] 上传失败', err);
        ph.status = 'failed';
        uploadFailed = true;
      }
    }
    Pages._renderFillThumbs(ui);
  }

  // 上传完成后重新汇总 result.photos（含本次新上传 URL）
  var allPhotos = [];
  details.forEach(function(d) { if (d.photos) allPhotos = allPhotos.concat(d.photos); });
  result.photos = allPhotos;

  var results = App.getResults();















  results.push(result);















  await App.saveResults(results);































  // 非草稿：扣分项生成 issues















  if (!isDraft) {















    var issues = App.getIssues();















    details.forEach(function(d) {















      if (d.actualScore < d.stdScore) {















        issues.push({















          id: 'is' + Date.now() + '_' + d.index,















          resultId: resultId,















          storeId: storeId,















          store: storeName,















          templateId: tplId,















          templateName: tpl.name,















          date: dateStr,















          inspector: user.name,















          category: d.category,















          content: d.content,















          stdScore: d.stdScore,















          actualScore: d.actualScore,















          deductReason: d.deductReason,















          status: '待处理',















          fixAction: '',















          appealContent: '',















          appealResult: ''















        });















      }















    });















    await App.saveIssues(issues);















  }































  if (uploadFailed) {
    App.toast((isDraft ? '草稿已保存' : '检查已提交') + '，但部分图片上传失败，已标记可重试');
  } else {
    App.toast(isDraft ? '草稿已保存' : '检查已提交');
  }















  Pages._fillTemplateId = '';















  Pages._fillStoreId = '';















  Pages.inspectionFill();















};































/* ==================== 检查结果列表 ==================== */















Pages.inspectionResults = function() {















  var el = document.getElementById('page-inspectionResults');















  if (!el) return;















  var user = App.currentUser;















  var results = App.getResults();















  var stores = App.getStores();































  if (!App.Permissions.canAccess(user.role, 'inspection_results')) {















    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    return;















  }































  // 店长只看自己门店















  if (user.role === '店长' && user.storeId) {















    results = results.filter(function(r) { return r.storeId === user.storeId; });


















  }



  // 稽核员只看本人提交（线上稽核/线下稽核/稽核员）
  if (user.role === '线上稽核' || user.role === '线下稽核' || user.role === '稽核员') {
    results = results.filter(function(r) { return (r.inspector || '') === user.name; });
  }































  var html = '';







  var subHash = location.hash.replace('#', '');







  var subTabs = Pages._inspectionSubTabs(user);







  html += '<div class="sub-tabbar">';







  subTabs.forEach(function(t) {







    if (!t.show) return;







    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';







  });







  html += '</div>';







  html += '<div class="card"><div class="card-title">检查结果</div>';































  // 筛选栏















  html += '<div class="form-group" style="display:flex;gap:8px;flex-wrap:wrap">';















  html += '<select id="res-filter-store" class="form-input" style="flex:1;min-width:120px" onchange="Pages._filterResults()"><option value="">全部门店</option>';















  var storeSet = {};















  results.forEach(function(r) { storeSet[r.storeId] = Pages._storeName(r.storeId, r.store); });















  Object.keys(storeSet).forEach(function(sid) {















    html += '<option value="' + sid + '">' + storeSet[sid] + '</option>';















  });















  html += '</select>';


  html += '<select id="res-filter-region" class="form-input" style="flex:1;min-width:120px" onchange="Pages._filterResults()"><option value="">全部区域</option>';


  var regionSet = {};


  stores.forEach(function(s) {
    var rr = (s && (s.region || s.adminArea || s.bizArea)) || '';
    if (rr) regionSet[rr] = 1;
  });


  Object.keys(regionSet).sort().forEach(function(rr) {


    html += '<option value="' + rr + '">' + rr + '</option>';


  });


  html += '</select>';


  html += '<input type="date" id="res-filter-date" class="form-input" style="flex:1;min-width:120px" onchange="Pages._filterResults()">';















  html += '<select id="res-filter-tpl" class="form-input" style="flex:1;min-width:120px" onchange="Pages._filterResults()"><option value="">全部模板</option>';















  var tplSet = {};















  results.forEach(function(r) { tplSet[r.templateId] = r.templateName; });















  Object.keys(tplSet).forEach(function(tid) {















    html += '<option value="' + tid + '">' + tplSet[tid] + '</option>';















  });















  html += '</select>';















  if (user && (user.role === '总部' || user.role === 'admin' || user.role === '线上稽核' || user.role === '线下稽核' || user.role === '稽核员')) {
    html += '<button class="btn btn-sm btn-primary" onclick="Pages._exportResults()">导出集合报表</button>';
    html += '<button class="btn btn-sm" onclick="Pages._exportResults()">导出Excel</button>';
  }















  html += '</div>';































  if (results.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">&#128202;</div><div>暂无检查结果</div></div>';















  } else {















    html += '<div class="table-container"><table><thead><tr>';















    html += '<th>门店</th><th>模板</th><th>日期</th><th>稽核员</th><th>总分</th><th>状态</th><th>现场图片</th><th>操作</th>';















    html += '</tr></thead><tbody id="res-tbody">';















    results.reverse().forEach(function(r) {















      html += '<tr class="res-row" data-store="' + (r.storeId||'') + '" data-date="' + (r.date||'') + '" data-tpl="' + (r.templateId||'') + '">';















      html += '<td>' + Pages._storeName(r.storeId, r.store) + '</td>';















      html += '<td>' + (r.templateName || '') + '</td>';















      html += '<td>' + (r.date || '') + '</td>';















      html += '<td>' + (r.inspector || '') + '</td>';















      html += '<td><b>' + (r.totalScore || 0) + '</b> / ' + (r.maxScore || 0) + '</td>';















      var statusColor = r.status === '已完成' ? '#10b981' : '#f59e0b';















      html += '<td><span style="color:' + statusColor + '">' + (r.status || '') + '</span></td>';

      html += '<td>' + Pages._detailPhotosHtml(r.photos, r) + '</td>';















      html += '<td>';



      html += '<button class="btn btn-sm" onclick="Pages._showResultDetail(\'' + r.id + '\')">详情</button>';


      var _hasDed = (r.score != null && r.maxScore != null && r.score < r.maxScore) || (r.totalScore != null && r.maxScore != null && r.totalScore < r.maxScore);
      if (App.canSubmitCorrection(user) && _hasDed) {
        html += ' <button class="btn btn-sm btn-primary" onclick="location.hash=\'#correction\'">整改</button>';
      } else if (App.canReviewCorrection(user)) {
        html += ' <button class="btn btn-sm btn-outline" onclick="location.hash=\'#correction\'">整改审核</button>';
      }



      var isHQ = App.currentUser.phone === '13581922077' || App.currentUser.phone === '15081280260';



      var canEdit = App.Permissions.canAccess(user.role, 'inspection_edit');



      var sameDay = r.locked !== false && r.date === Pages._todayStr();



      if (canEdit && (isHQ || sameDay)) {



        html += ' <button class="btn btn-sm btn-outline" onclick="Pages._withdrawResult(\'' + r.id + '\')">撤回</button>';



      }



      html += '</td>';















      html += '</tr>';















    });















    html += '</tbody></table></div>';















  }































  html += '</div>';















  el.innerHTML = html;















};































Pages._filterResults = function() {















  var storeFilter = (document.getElementById('res-filter-store')||{}).value || '';


  var regionFilter = (document.getElementById('res-filter-region')||{}).value || '';


  var regionStoreIds = {};


  if (regionFilter) {
    (App.getStores() || []).forEach(function(s) {
      if (s && (s.region === regionFilter || s.adminArea === regionFilter || s.bizArea === regionFilter)) regionStoreIds[s.id] = 1;
    });
  }















  var dateFilter = (document.getElementById('res-filter-date')||{}).value || '';















  var tplFilter = (document.getElementById('res-filter-tpl')||{}).value || '';































  document.querySelectorAll('.res-row').forEach(function(row) {















    var show = true;















    if (storeFilter && row.dataset.store !== storeFilter) show = false;


    if (regionFilter && !regionStoreIds[row.dataset.store]) show = false;















    if (dateFilter && row.dataset.date !== dateFilter) show = false;















    if (tplFilter && row.dataset.tpl !== tplFilter) show = false;















    row.style.display = show ? '' : 'none';















  });















};































Pages._todayStr = function() {



  var n = new Date();



  return n.getFullYear() + '-' + String(n.getMonth()+1).padStart(2,'0') + '-' + String(n.getDate()).padStart(2,'0');



};







Pages._withdrawResult = function(id) {



  var results = App.getResults();



  var r = results.find(function(x) { return x.id === id; });



  if (!r) return;



  var isHQ = App.currentUser.phone === '13581922077' || App.currentUser.phone === '15081280260';



  var canWithdraw = App.Permissions.canAccess(App.currentUser.role, 'inspection_edit') && (isHQ || (r.locked !== false && r.date === Pages._todayStr()));



  if (!canWithdraw) { App.toast('该记录已过当天，不可撤回'); return; }



  var overlay = document.getElementById('modal-overlay');



  if (!overlay) return;



  overlay.querySelector('.modal-box').outerHTML = '<div class="modal-box" style="max-width:480px" onclick="event.stopPropagation()">' +



    '<div class="modal-header"><h3>撤回检查记录</h3><span class="modal-close" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">&times;</span></div>' +



    '<div class="modal-body"><p>确定撤回该条检查记录吗？</p><p style="color:#666;font-size:13px">门店：' + (r.store||'') + ' ｜ 日期：' + (r.date||'') + ' ｜ 稽核员：' + (r.inspector||'') + '</p><p style="color:#f59e0b;font-size:13px">撤回将删除此条记录及关联问题工单，且不可恢复。</p></div>' +



    '<div class="modal-footer"><button class="btn" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">取消</button> ' +



    '<button class="btn btn-danger" onclick="Pages._doWithdraw(\'' + id + '\')">确认撤回</button></div></div>';



  overlay.classList.add('show');



};







Pages._doWithdraw = function(id) {



  var results = App.getResults();



  var idx = results.findIndex(function(x) { return x.id === id; });



  if (idx < 0) { App.toast('记录不存在'); return; }



  var r = results[idx];



  results.splice(idx, 1);



  App.saveResults(results);



  if (App.getIssues && App.saveIssues) {



    var issues = App.getIssues().filter(function(iss) { return iss.resultId !== id; });



    App.saveIssues(issues);



  }



  var overlay = document.getElementById('modal-overlay');



  if (overlay) overlay.classList.remove('show');



  App.toast('已撤回该条检查记录');



  if (location.hash.replace('#','') === 'inspectionResults') {



    Pages.inspectionResults();



  } else {



    location.hash = '#inspectionResults';



  }



};








/* ==================== 现场图片（拍照/相册上传） ==================== */

/* 已选图片暂存：{ 行号: [ {dataUrl, status:'pending'|'uploaded'|'failed', url} ] } */
Pages._fillPhotos = {};

/* ===== 稽核拍照压缩+水印（P1-03） ===== */
Pages._storeNameOf = function(storeId) {
  if (!storeId) return '';
  var s = App.getStores ? (App.getStores() || []) : [];
  for (var i = 0; i < s.length; i++) if (s[i].id === storeId) return s[i].name || storeId;
  return storeId;
};
Pages._compressPhotoWithWatermark = function(dataUrl, storeId, date) {
  return new Promise(function(resolve, reject) {
    var img = new Image();
    img.onerror = function() { reject(new Error('图片解析失败')); };
    img.onload = function() {
      var MAX = 1280;
      var scale = Math.min(1, MAX / Math.max(img.width, img.height));
      var w = Math.max(1, Math.round(img.width * scale));
      var h = Math.max(1, Math.round(img.height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      var storeName = Pages._storeNameOf(storeId);
      var now = new Date();
      function pad(n) { return n < 10 ? '0' + n : '' + n; }
      var ts = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
      var label = storeName + ' ' + ts;
      var fontSize = Math.max(12, Math.round(w / 28));
      ctx.font = 'bold ' + fontSize + 'px sans-serif';
      var padX = Math.round(fontSize * 0.6), padY = Math.round(fontSize * 0.9);
      var tw = ctx.measureText(label).width;
      var bw = tw + padX * 2, bh = fontSize + padY * 1.6;
      var bx = w - bw - 8, by = h - bh - 8;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + padX, by + bh / 2 + 1);
      var quality = 0.7;
      var out = canvas.toDataURL('image/jpeg', quality);
      var MAXLEN = 300 * 1024 * 1.34;
      var guard = 0;
      while (out.length > MAXLEN && quality > 0.25 && guard < 6) {
        quality -= 0.1;
        out = canvas.toDataURL('image/jpeg', quality);
        guard++;
      }
      resolve(out);
    };
    img.src = dataUrl;
  });
};

Pages._compressImage = function(file) {
  return new Promise(function(resolve, reject) {
    var reader = new FileReader();
    reader.onerror = function() { reject(new Error('读取文件失败')); };
    reader.onload = function(e) {
      var img = new Image();
      img.onerror = function() { reject(new Error('图片解析失败')); };
      img.onload = function() {
        var MAX = 1200;
        var scale = Math.min(1, MAX / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        var quality = 0.7;
        var out = canvas.toDataURL('image/jpeg', quality);
        // 压缩至单张 <= 200KB
        var MAXLEN = 200 * 1024 * 1.34; // base64 长度与字节近似换算
        var guard = 0;
        while (out.length > MAXLEN && quality > 0.25 && guard < 6) {
          quality -= 0.1;
          out = canvas.toDataURL('image/jpeg', quality);
          guard++;
        }
        resolve(out);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
};

Pages._dataUrlToBlob = function(dataUrl) {
  var parts = dataUrl.split(',');
  var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  var bin = atob(parts[1]);
  var u8 = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: mime });
};

Pages._uploadFillPhoto = async function(dataUrl, storeId, date, name) {
  var supabase = App.supabase;
  if (!supabase) throw new Error('云端未连接');
  try {
    dataUrl = await Pages._compressPhotoWithWatermark(dataUrl, storeId, date);
  } catch (e) {
    console.warn('[photo] 水印/压缩失败，使用原图上传', e);
  }
  var blob = Pages._dataUrlToBlob(dataUrl);
  var path = (storeId || 'unknown') + '/' + (date || 'nodate') + '/' + name + '.jpg';
  var { error } = await supabase.storage.from('inspection-photos').upload(path, blob, {
    contentType: 'image/jpeg', upsert: true
  });
  if (error) throw error;
  var { data } = supabase.storage.from('inspection-photos').getPublicUrl(path);
  return data.publicUrl;
};

Pages._fillPickImages = function(i, mode) {
  var input = document.getElementById('fill-img-input-' + i);
  if (!input) return;
  input.value = '';
  if (mode === 'camera') { input.setAttribute('capture', 'environment'); }
  else { input.removeAttribute('capture'); }
  input.onchange = function() { Pages._fillOnImagesPicked(input, i); };
  input.click();
};

Pages._fillOnImagesPicked = async function(input, i) {
  var files = input.files || [];
  if (!files.length) return;
  if (!Pages._fillPhotos[i]) Pages._fillPhotos[i] = [];
  for (var k = 0; k < files.length; k++) {
    try {
      var dataUrl = await Pages._compressImage(files[k]);
      Pages._fillPhotos[i].push({ dataUrl: dataUrl, status: 'pending', url: '' });
    } catch (err) {
      console.error('[photo] 压缩失败', err);
      App.toast('图片处理失败，请重试');
    }
  }
  input.value = '';
  Pages._renderFillThumbs(i);
};

Pages._renderFillThumbs = function(i) {
  var box = document.getElementById('fill-thumbs-' + i);
  if (!box) return;
  var arr = Pages._fillPhotos[i] || [];
  var html = '';
  arr.forEach(function(p, idx) {
    html += '<div class="fill-thumb" style="position:relative;display:inline-block;margin:3px;vertical-align:top">';
    html += '<img src="' + p.dataUrl + '" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid #dbe3ee;display:block">';
    if (p.status === 'failed') {
      html += '<span style="position:absolute;bottom:2px;left:2px;background:#f59e0b;color:#fff;font-size:9px;padding:0 4px;border-radius:8px;cursor:pointer" onclick="Pages._fillRetryImage(' + i + ',' + idx + ')">重试</span>';
    }
    html += '<span style="position:absolute;top:-7px;right:-7px;background:#ef4444;color:#fff;border-radius:50%;width:16px;height:16px;line-height:15px;text-align:center;font-size:11px;cursor:pointer;border:1px solid #fff" onclick="Pages._fillRemoveImage(' + i + ',' + idx + ')">&times;</span>';
    html += '</div>';
  });
  box.innerHTML = html;
};

Pages._fillRemoveImage = function(i, idx) {
  if (!Pages._fillPhotos[i]) return;
  Pages._fillPhotos[i].splice(idx, 1);
  Pages._renderFillThumbs(i);
};

Pages._fillRetryImage = function(i, idx) {
  var arr = Pages._fillPhotos[i];
  if (!arr || !arr[idx]) return;
  arr[idx].status = 'pending';
  arr[idx].url = '';
  Pages._renderFillThumbs(i);
  App.toast('已标记重试，提交时自动重新上传');
};

/* 详情/列表缩略图 + 轻量 lightbox */
Pages._detailPhotosHtml = function(photos) {
  if (!photos) return '<span style="color:#c3cbd8">-</span>';
  if (typeof photos === 'string') { try { photos = JSON.parse(photos); } catch (e) { photos = [photos]; } }
  if (!Array.isArray(photos) || !photos.length) return '<span style="color:#c3cbd8">-</span>';
  var html = '';
  photos.forEach(function(u) {
    if (!u) return;
    var safe = String(u).replace(/'/g, '%27');
    html += '<img src="' + u + '" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid #dbe3ee;cursor:pointer;margin:1px" onclick="Pages._showPhoto(\'' + safe + '\')">';
  });
  return html;
};

Pages._showPhoto = function(src) {
  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.88);z-index:99999;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:16px';
  ov.onclick = function() { ov.remove(); };
  var img = document.createElement('img');
  img.src = src;
  img.style.cssText = 'max-width:92vw;max-height:92vh;border-radius:8px;object-fit:contain';
  ov.appendChild(img);
  var a = document.createElement('a');
  a.href = src;
  a.download = '';
  a.target = '_blank';
  a.textContent = '下载原图';
  a.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%);background:#fff;color:#111;padding:8px 18px;border-radius:20px;font-size:14px;text-decoration:none;z-index:100000;box-shadow:0 2px 8px rgba(0,0,0,.3)';
  a.onclick = function(e) { e.stopPropagation(); };
  ov.appendChild(a);
  document.body.appendChild(ov);
};

Pages._downloadResultPhotos = function(id) {
  var results = App.getResults();
  var r = results.find(function(x) { return x.id === id; });
  if (!r) return;
  var groups = [];
  (r.details || []).forEach(function(d, i) {
    var urls = d.photos || [];
    if (!urls.length) return;
    groups.push({ name: String(i + 1) + '-' + (d.content || '检查项' + (i + 1)), urls: urls });
  });
  if (!groups.length) { App.toast('该结果无照片'); return; }
  var all = [];
  groups.forEach(function(g) {
    g.urls.forEach(function(u) { if (u) all.push({ group: g.name, url: u }); });
  });
  if (!all.length) { App.toast('该结果无照片'); return; }
  if (typeof JSZip === 'undefined') {
    App.toast('打包库未就绪，将逐张下载 ' + all.length + ' 张');
    all.forEach(function(x, i) {
      setTimeout(function() {
        var a = document.createElement('a');
        a.href = x.url;
        a.download = x.group + '_' + (i + 1) + '.jpg';
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }, i * 350);
    });
    return;
  }
  var zip = new JSZip();
  var folderName = String(r.storeId || r.store || 'result') + '_' + (r.date || '');
  var folder = zip.folder(folderName);
  var done = 0;
  var failed = 0;
  App.toast('正在打包 ' + all.length + ' 张照片...');
  all.forEach(function(x, i) {
    Pages._fetchPhotoBlob(x.url).then(function(blob) {
      var ext = (x.url.split('?')[0].split('.').pop() || 'jpg').toLowerCase();
      if (['jpg','jpeg','png','webp','gif','bmp'].indexOf(ext) < 0) ext = 'jpg';
      folder.file(x.group + '_' + (i + 1) + '.' + ext, blob);
      done++;
      if (done + failed === all.length) Pages._saveZip(r, zip, all.length, failed);
    }).catch(function() {
      failed++;
      if (done + failed === all.length) Pages._saveZip(r, zip, all.length, failed);
    });
  });
};

Pages._saveZip = function(r, zip, total, failed) {
  zip.generateAsync({ type: 'blob' }).then(function(blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'inspection_photos_' + (r.storeId || r.store || 'result') + '_' + (r.date || '') + '.zip';
    a.click();
    App.toast(failed > 0 ? ('打包完成，' + failed + ' 张获取失败（可逐张下载）') : '打包下载完成');
  }).catch(function(e) {
    console.error('[photos] 打包失败', e);
    App.toast('打包失败，请逐张下载');
  });
};

Pages._fetchPhotoBlob = function(url) {
  return new Promise(function(resolve, reject) {
    function tryFetch() {
      fetch(url).then(function(resp) { return resp.blob(); }).then(resolve).catch(function() {
        tryXhr();
      });
    }
    function tryXhr() {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'blob';
        xhr.onload = function() {
          if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response);
          else reject(new Error('HTTP ' + xhr.status));
        };
        xhr.onerror = function() { reject(new Error('xhr error')); };
        xhr.send();
      } catch (e) { reject(e); }
    }
    tryFetch();
  });
};

Pages._showResultDetail = function(id) {















  var results = App.getResults();















  var r = results.find(function(x) { return x.id === id; });















  if (!r) return;































  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" style="max-width:700px" onclick="event.stopPropagation()">';















  html += '<div class="modal-header"><h3>检查详情</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';















  html += '<div class="modal-body">';















  html += '<p><b>门店：</b>' + Pages._storeName(r.storeId, r.store) + ' &nbsp; <b>模板：</b>' + (r.templateName||'') + '</p>';















  html += '<p><b>日期：</b>' + (r.date||'') + ' &nbsp; <b>稽核员：</b>' + (r.inspector||'') + '</p>';















  html += '<p><b>总分：</b>' + (r.totalScore||0) + ' / ' + (r.maxScore||0) + '</p>';

  html += '<p><b>现场图片：</b>' + Pages._detailPhotosHtml(r.photos, r) + '</p>';
  html += '<div style="margin:6px 0"><button class="btn btn-sm btn-primary" onclick="Pages._downloadResultPhotos(\' + r.id + \')">打包下载全部照片</button> <span style="font-size:11px;color:#94a3b8">按检查项分组 · 需联网获取</span></div>';































  html += '<div class="table-container"><table><thead><tr>';















  html += '<th>序号</th><th>类别</th><th>检查内容</th><th>标准分</th><th>实际得分</th><th>扣分原因</th><th>备注</th><th>现场图片</th>';















  html += '</tr></thead><tbody>';















  (r.details||[]).forEach(function(d, i) {















    var isDeduct = d.actualScore < d.stdScore;















    html += '<tr' + (isDeduct ? ' style="background:#fef2f2"' : '') + '>';















    html += '<td>' + (i+1) + '</td>';















    html += '<td>' + (d.category||'') + '</td>';















    html += '<td>' + (d.content||'') + '</td>';















    html += '<td>' + (d.stdScore||0) + '</td>';















    html += '<td style="color:' + (isDeduct ? '#ef4444' : '#10b981') + '">' + (d.na ? '不适用' : (d.actualScore||0)) + '</td>';















    html += '<td>' + (d.deductReason||'') + '</td>';















    html += '<td>' + (d.remark||'') + '</td>';

    html += '<td>' + Pages._detailPhotosHtml(d.photos, d) + '</td>';















    html += '</tr>';















  });















  html += '</tbody></table></div>';















  html += '</div></div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  var overlay = div.firstElementChild;















  document.body.appendChild(overlay);















  overlay.offsetHeight;















  overlay.classList.add('show');















};































Pages._exportResults = function() {
  var results = App.getResults();
  var stores = App.getStores() || [];
  var user = App.currentUser;
  // 稽核员导出仅本人数据
  if (user && (user.role === '线上稽核' || user.role === '线下稽核' || user.role === '稽核员')) {
    results = results.filter(function(r) { return (r.inspector || '') === user.name; });
  }
  if (results.length === 0) { App.toast('无数据可导出'); return; }
  // 应用页面筛选（门店/区域/日期/模板）
  var storeFilter = (document.getElementById('res-filter-store')||{}).value || '';
  var regionFilter = (document.getElementById('res-filter-region')||{}).value || '';
  var dateFilter = (document.getElementById('res-filter-date')||{}).value || '';
  var tplFilter = (document.getElementById('res-filter-tpl')||{}).value || '';
  var regionStoreIds = {};
  if (regionFilter) {
    stores.forEach(function(s) {
      if (s && (s.region === regionFilter || s.adminArea === regionFilter || s.bizArea === regionFilter)) regionStoreIds[s.id] = 1;
    });
  }
  var list = results.filter(function(r) {
    if (storeFilter && r.storeId !== storeFilter) return false;
    if (regionFilter && !regionStoreIds[r.storeId]) return false;
    if (dateFilter && (r.date||'') !== dateFilter) return false;
    if (tplFilter && r.templateId !== tplFilter) return false;
    return true;
  });
  if (!list.length) { App.toast('当前筛选下无数据可导出'); return; }
  var storeMap = {};
  stores.forEach(function(s){ storeMap[s.id] = s; });
  function regionOf(r) {
    var s = storeMap[r.storeId];
    return s ? (s.region || s.adminArea || s.bizArea || '') : '';
  }
  // 汇总 sheet
  var sumRows = [['门店', '区域', '稽核员', '日期', '总分', '满分', '得分率']];
  list.forEach(function(r) {
    var max = r.maxScore || 0;
    var tot = (typeof r.totalScore === 'number') ? r.totalScore : (typeof r.score === 'number' ? r.score : 0);
    var pct = max > 0 ? Math.round(tot / max * 10000) / 100 : 0;
    sumRows.push([Pages._storeName(r.storeId, r.store), regionOf(r), r.inspector||'', r.date||'', tot, max, pct + '%']);
  });
  // 明细 sheet（按检查项展开）
  var detRows = [['门店', '区域', '日期', '检查项名称', '类别', '标准分', '得分', '状态', '备注/发现']];
  list.forEach(function(r) {
    (r.details||[]).forEach(function(d) {
      var bad = d.actualScore != null && d.actualScore < (d.stdScore || 0);
      var st = d.na ? '不适用' : bad ? '不通过' : '通过';
      var note = (d.deductReason||'') + (d.remark ? (' | ' + d.remark) : '');
      detRows.push([Pages._storeName(r.storeId, r.store), regionOf(r), r.date||'', d.content||'', d.category||'', d.stdScore||0, d.na ? '不适用' : (d.actualScore||0), st, note]);
    });
  });
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sumRows), '汇总');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detRows), '明细');
  var wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  var blob = new Blob([wbout], { type: 'application/vnd.ms-excel' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  var now = new Date();
  a.download = 'inspection_results_' + now.getFullYear() + String(now.getMonth()+1).padStart(2,'0') + String(now.getDate()).padStart(2,'0') + '.xlsx';
  a.click();
  App.toast('导出成功');
};































/* ==================== 问题工单 ==================== */















Pages._storeName = function(storeId, storeName) {















  if (storeName) return storeName;















  var st = App.getStores() || [];















  for (var i = 0; i < st.length; i++) {















    if (st[i] && (st[i].id === storeId || st[i].storeId === storeId)) return st[i].name || st[i].storeName || storeId || '';















  }















  return storeId || '';















};





























Pages._issueStatus = function(is) {















  if (!is) return '待处理';















  if (is.status) return is.status;















  if (is.closedAt) return '已闭环';















  if (is.fixAction) return '已整改';















  if (is.appealContent) return '申诉中';















  return '待处理';















};





























/* issue 字段归一化：兼容云端新 schema(camelCase: description/category/storeId/score/createdAt/resultId/archived) 与本地旧 schema(content/stdScore/actualScore/inspector/date) */
Pages._issueStoreName = function(is) {
  if (!is) return '';
  var sid = is.storeId || is.store_id || is.store || '';
  if (!sid) return '';
  return Pages._storeNameOf(sid) || sid;
};
Pages._issueDesc = function(is) {
  return (is && (is.description || is.content)) || '';
};
Pages._issueDeduct = function(is) {
  if (!is) return 0;
  if (typeof is.score === 'number') return is.score;
  if (is.score != null && is.score !== '') { var n = Number(is.score); if (!isNaN(n)) return n; }
  return ((Number(is.stdScore) || 0) - (Number(is.actualScore) || 0));
};
Pages._issueDate = function(is) {
  var d = (is && (is.createdAt || is.created_at || is.date)) || '';
  return String(d).slice(0, 10);
};
Pages._issueInspector = function(is) {
  if (!is) return '';
  if (is.inspector) return is.inspector;
  var rid = is.resultId || is.result_id || '';
  if (rid && App.getResults) {
    var results = App.getResults() || [];
    for (var i = 0; i < results.length; i++) {
      if (results[i] && results[i].id === rid && results[i].inspector) return results[i].inspector;
    }
  }
  return '';
};
Pages._issueActive = function(is) {
  return !(is && (is.archived === true || is.archived === 'true'));
};
Pages._issueFilter = 'all';































Pages.inspectionIssues = function() {















  var el = document.getElementById('page-inspectionIssues');















  if (!el) return;















  var user = App.currentUser;















  var issues = App.getIssues();































  if (!App.Permissions.canAccess(user.role, 'inspection')) {















    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    return;















  }































  // 店长只看自己门店















  if (user.role === '店长' && user.storeId) {















    issues = issues.filter(function(is) { return is.storeId === user.storeId; });















  }































  var html = '';



  var subHash = location.hash.replace('#', '');



  var subTabs = Pages._inspectionSubTabs(user);



  html += '<div class="sub-tabbar">';



  subTabs.forEach(function(t) {



    if (!t.show) return;



    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';



  });



  html += '</div>';



















  html += '<div class="card"><div class="card-title">问题工单</div>';































  // 筛选















  html += '<div class="db-toggle-bar">';















  var statuses = [















    { v: 'all', l: '全部' },















    { v: '待处理', l: '待处理' },















    { v: '已整改', l: '已整改' },















    { v: '已闭环', l: '已闭环' },















    { v: '申诉中', l: '申诉中' }















  ];















  statuses.forEach(function(s) {















    html += '<button class="db-toggle-btn' + (Pages._issueFilter === s.v ? ' active' : '') + '" onclick="Pages._setIssueFilter(\'' + s.v + '\')">' + s.l + '</button>';















  });















  html += '</div>';































  // 已归档工单不参与统计与列表（活跃口径与检查结果页归档一致）
  issues = issues.filter(function(is) { return Pages._issueActive(is); });
  // 统计















  var pending = issues.filter(function(is) { return Pages._issueStatus(is) === '待处理'; }).length;















  var fixed = issues.filter(function(is) { return Pages._issueStatus(is) === '已整改'; }).length;















  var closed = issues.filter(function(is) { return Pages._issueStatus(is) === '已闭环'; }).length;















  var appealing = issues.filter(function(is) { return Pages._issueStatus(is) === '申诉中'; }).length;















  var total = issues.length;















  var fixRate = total > 0 ? Math.round((fixed + closed) / total * 100) : 0;































  html += '<div class="stats-row">';















  html += '<div class="stat-item"><span class="stat-num" style="color:#ef4444">' + pending + '</span><span class="stat-label">待处理</span></div>';















  html += '<div class="stat-item"><span class="stat-num" style="color:#f59e0b">' + fixed + '</span><span class="stat-label">已整改</span></div>';















  html += '<div class="stat-item"><span class="stat-num" style="color:#10b981">' + closed + '</span><span class="stat-label">已闭环</span></div>';















  html += '<div class="stat-item"><span class="stat-num" style="color:#6366f1">' + appealing + '</span><span class="stat-label">申诉中</span></div>';















  html += '<div class="stat-item"><span class="stat-num">' + fixRate + '%</span><span class="stat-label">整改率</span></div>';















  html += '</div>';































  // 批量操作栏（管理角色 + 已整改筛选时显示）















  var isManager = (user.role === '总部' || user.role === '稽核' || user.role === '稽核员' || user.role === '线上稽核' || user.role === '线下稽核');















  if (isManager && Pages._issueFilter === '已整改') {















    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">';















    html += '<label style="cursor:pointer;font-size:12px;user-select:none"><input type="checkbox" id="issue-select-all" onchange="Pages._issueSelectAll()"> 全选</label>';















    html += '<button class="btn btn-sm btn-primary" onclick="Pages._issueBatchClose()">批量关闭所选</button>';















    html += '</div>';















  }































  var filtered = issues;















  if (Pages._issueFilter !== 'all') {















    filtered = issues.filter(function(is) { return Pages._issueStatus(is) === Pages._issueFilter; });















  }































  if (filtered.length === 0) {















    html += '<div class="empty-state"><div class="empty-icon">&#128221;</div><div>暂无问题工单</div></div>';















  } else {















    filtered.reverse().forEach(function(is) {















      var statusColor = Pages._issueStatus(is) === '待处理' ? '#ef4444' : Pages._issueStatus(is) === '已整改' ? '#f59e0b' : Pages._issueStatus(is) === '已闭环' ? '#10b981' : '#6366f1';















      html += '<div class="list-item" style="border-left:3px solid ' + statusColor + '">';















      if (isManager && Pages._issueStatus(is) === '已整改') {















        html += '<input type="checkbox" class="issue-checkbox" data-id="' + is.id + '" style="margin-right:8px;flex-shrink:0">';















      }















      html += '<div class="li-main">';















      html += '<div class="li-title">[' + Pages._esc(Pages._issueStoreName(is)) + '] ' + Pages._esc(Pages._issueDesc(is)) + '</div>';















      html += '<div class="li-sub">' + Pages._issueDate(is) + ' | ' + Pages._esc(is.category || '') + ' | 扣' + Pages._issueDeduct(is) + '分' + (is.deductReason ? ' | ' + Pages._esc(is.deductReason) : '') + '</div>';















      html += '<div class="li-sub">稽核员：' + Pages._esc(Pages._issueInspector(is)) + ' | 状态：<span style="color:' + statusColor + '">' + Pages._issueStatus(is) + '</span></div>';















      if (is.fixAction) html += '<div class="li-sub">整改措施：' + is.fixAction + '</div>';















      html += '</div>';































      // 操作按钮















      html += '<div class="li-actions" style="margin-top:6px">';















      if (user.role === '店长' && Pages._issueStatus(is) === '待处理') {















        html += '<button class="btn btn-sm btn-primary" onclick="Pages._issueFix(\'' + is.id + '\')">填写整改</button>';















        html += '<button class="btn btn-sm" onclick="Pages._issueAppeal(\'' + is.id + '\')">申诉</button>';















      }















      if (user.role === '店长' && Pages._issueStatus(is) === '已闭环') {















        html += '<button class="btn btn-sm" onclick="Pages._issueAppeal(\'' + is.id + '\')">申诉</button>';















      }















      if ((user.role === '总部' || user.role === '稽核' || user.role === '稽核员' || user.role === '线上稽核' || user.role === '线下稽核')) {















        if (Pages._issueStatus(is) === '已整改') {















          html += '<button class="btn btn-sm btn-primary" onclick="Pages._issueVerify(\'' + is.id + '\', \'closed\')">审核通过</button>';















          html += '<button class="btn btn-sm btn-danger" onclick="Pages._issueVerify(\'' + is.id + '\', \'reject\')">驳回</button>';















        }















        if (Pages._issueStatus(is) === '申诉中') {















          html += '<button class="btn btn-sm btn-primary" onclick="Pages._issueReviewAppeal(\'' + is.id + '\', \'通过\')">申诉通过</button>';















          html += '<button class="btn btn-sm btn-danger" onclick="Pages._issueReviewAppeal(\'' + is.id + '\', \'驳回\')">申诉驳回</button>';















        }















      }















      html += '</div>';















      html += '</div>';















    });















  }































  html += '</div>';















  el.innerHTML = html;















};































Pages._setIssueFilter = function(filter) {















  Pages._issueFilter = filter;















  Pages.inspectionIssues();















};































Pages._issueSelectAll = function() {















  var checked = document.getElementById('issue-select-all').checked;















  document.querySelectorAll('.issue-checkbox').forEach(function(cb) { cb.checked = checked; });















};































Pages._issueBatchClose = function() {















  var checked = document.querySelectorAll('.issue-checkbox:checked');















  if (checked.length === 0) { App.toast('请先勾选要关闭的工单'); return; }















  if (!confirm('确定要批量关闭 ' + checked.length + ' 个工单吗？')) return;















  var ids = [];















  checked.forEach(function(cb) { ids.push(cb.dataset.id); });















  var issues = App.getIssues();















  issues.forEach(function(is) {















    if (ids.indexOf(is.id) >= 0 && Pages._issueStatus(is) === '已整改') {















      is.status = '已闭环';















      is.closedAt = new Date().toISOString().slice(0,10);















    }















  });















  App.saveIssues();















  Pages.inspectionIssues();















  App.toast('已批量关闭 ' + ids.length + ' 个工单');















};































Pages._issueFix = function(id) {















  var issues = App.getIssues();















  var is = issues.find(function(x) { return x.id === id; });















  if (!is) return;































  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" onclick="event.stopPropagation()">';















  html += '<div class="modal-header"><h3>填写整改措施</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';















  html += '<div class="modal-body">';















  html += '<p><b>问题：</b>' + Pages._esc(Pages._issueDesc(is)) + '（' + Pages._esc(Pages._issueStoreName(is)) + '）</p>';















  html += '<div class="form-group"><label class="form-label">整改措施</label>';















  html += '<textarea id="issue-fix-action" class="form-input" rows="4" placeholder="请描述整改措施..."></textarea></div>';















  html += '</div>';















  html += '<div class="modal-footer">';















  html += '<button class="btn" onclick="this.closest(\'.modal-overlay\').remove()">取消</button>';















  html += '<button class="btn btn-primary" onclick="Pages._issueFixSubmit(\'' + id + '\')">提交整改</button>';















  html += '</div></div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  document.body.appendChild(div.firstElementChild).classList.add('show');















};































Pages._issueFixSubmit = async function(id) {















  var action = (document.getElementById('issue-fix-action')||{}).value || '';















  if (!action.trim()) { App.toast('请填写整改措施'); return; }















  var issues = App.getIssues();















  var is = issues.find(function(x) { return x.id === id; });















  if (is) {















    is.fixAction = action.trim();















    is.status = '已整改';















    await App.saveIssues(issues);















    App.toast('整改已提交');















  }















  document.querySelector('.modal-overlay').remove();















  Pages.inspectionIssues();















};































Pages._issueVerify = async function(id, action) {















  var issues = App.getIssues();















  var is = issues.find(function(x) { return x.id === id; });















  if (!is) return;































  if (action === 'closed') {















    is.status = '已闭环';















    App.toast('已审核通过');















  } else {















    is.status = '待处理';















    is.fixAction = '';















    App.toast('已驳回，退回待处理');















  }















  await App.saveIssues(issues);















  Pages.inspectionIssues();















};































Pages._issueAppeal = function(id) {















  var issues = App.getIssues();















  var is = issues.find(function(x) { return x.id === id; });















  if (!is) return;































  var html = '<div class="modal-overlay" onclick="this.remove()"><div class="modal-box" onclick="event.stopPropagation()">';















  html += '<div class="modal-header"><h3>提交申诉</h3><span class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">&times;</span></div>';















  html += '<div class="modal-body">';















  html += '<p><b>问题：</b>' + Pages._esc(Pages._issueDesc(is)) + '（' + Pages._esc(Pages._issueStoreName(is)) + '）</p>';















  html += '<div class="form-group"><label class="form-label">申诉内容</label>';















  html += '<textarea id="issue-appeal-content" class="form-input" rows="4" placeholder="请描述申诉理由..."></textarea></div>';















  html += '</div>';















  html += '<div class="modal-footer">';















  html += '<button class="btn" onclick="this.closest(\'.modal-overlay\').remove()">取消</button>';















  html += '<button class="btn btn-primary" onclick="Pages._issueAppealSubmit(\'' + id + '\')">提交申诉</button>';















  html += '</div></div></div>';































  var div = document.createElement('div');















  div.innerHTML = html;















  document.body.appendChild(div.firstElementChild).classList.add('show');















};































Pages._issueAppealSubmit = async function(id) {















  var content = (document.getElementById('issue-appeal-content')||{}).value || '';















  if (!content.trim()) { App.toast('请填写申诉内容'); return; }















  var issues = App.getIssues();















  var is = issues.find(function(x) { return x.id === id; });















  if (is) {















    is.status = '申诉中';















    is.appealContent = content.trim();















    await App.saveIssues(issues);















    App.toast('申诉已提交');















  }















  document.querySelector('.modal-overlay').remove();















  Pages.inspectionIssues();















};































Pages._issueReviewAppeal = async function(id, result) {















  var issues = App.getIssues();















  var is = issues.find(function(x) { return x.id === id; });















  if (is) {















    is.status = result === '通过' ? '已闭环' : '待处理';















    is.appealResult = result;















    await App.saveIssues(issues);















    App.toast('申诉审核' + result);















  }















  Pages.inspectionIssues();















};































/* ==================== 稽核看板 ==================== */















Pages.inspectionDashboard = function() {















  var el = document.getElementById('page-inspectionDashboard');















  if (!el) return;















  var user = App.currentUser;































  if (!App.Permissions.canAccess(user.role, 'inspection')) {















    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';















    return;















  }































  var results = App.getResults();















  var issues = App.getIssues();















  var stores = App.getStores();































  var now = new Date();















  var monthStart = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-01';































  var monthResults = results.filter(function(r) { return r.date >= monthStart; });















  var monthIssues = issues.filter(function(is) { return is.date >= monthStart; });































  var checkCount = monthResults.length;















  var avgScore = monthResults.length > 0 ? Math.round(monthResults.reduce(function(s, r) { return s + (r.totalScore||0); }, 0) / monthResults.length) : 0;















  var issueCount = monthIssues.length;















  var fixedCount = monthIssues.filter(function(is) { return Pages._issueStatus(is) === '已闭环' || Pages._issueStatus(is) === '已整改'; }).length;















  var fixRate = monthIssues.length > 0 ? Math.round(fixedCount / monthIssues.length * 100) : 0;































  // 门店筛选（持久化到 Pages 上，切换后重绘；店长强制锁定本人门店）















  var storeFilter = (user.role === '店长' && user.storeId) ? user.storeId : (Pages._dbStoreFilter || '');















  if (storeFilter) {















    results = results.filter(function(r) { return r.storeId === storeFilter; });















    issues = issues.filter(function(is) { return is.storeId === storeFilter; });















    monthResults = monthResults.filter(function(r) { return r.storeId === storeFilter; });















    monthIssues = monthIssues.filter(function(is) { return is.storeId === storeFilter; });















    checkCount = monthResults.length;















    avgScore = monthResults.length > 0 ? Math.round(monthResults.reduce(function(s, r) { return s + (r.totalScore||0); }, 0) / monthResults.length) : 0;















    issueCount = monthIssues.length;















    fixedCount = monthIssues.filter(function(is) { return Pages._issueStatus(is) === '已闭环' || Pages._issueStatus(is) === '已整改'; }).length;















    fixRate = monthIssues.length > 0 ? Math.round(fixedCount / monthIssues.length * 100) : 0;















  }































  // 模板筛选（与门店筛选叠加）















  var tplFilter = Pages._dbTplFilter || '';















  if (tplFilter) {















    results = results.filter(function(r) { return r.templateId === tplFilter; });















    issues = issues.filter(function(is) { return is.templateId === tplFilter; });















    monthResults = monthResults.filter(function(r) { return r.templateId === tplFilter; });















    monthIssues = monthIssues.filter(function(is) { return is.templateId === tplFilter; });















    checkCount = monthResults.length;















    avgScore = monthResults.length > 0 ? Math.round(monthResults.reduce(function(s, r) { return s + (r.totalScore||0); }, 0) / monthResults.length) : 0;















    issueCount = monthIssues.length;















    fixedCount = monthIssues.filter(function(is) { return Pages._issueStatus(is) === '已闭环' || Pages._issueStatus(is) === '已整改'; }).length;















    fixRate = monthIssues.length > 0 ? Math.round(fixedCount / monthIssues.length * 100) : 0;















  }































  var html = '';



  var subHash = location.hash.replace('#', '');



  var subTabs = Pages._inspectionSubTabs(user);



  html += '<div class="sub-tabbar">';



  subTabs.forEach(function(t) {



    if (!t.show) return;



    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" data-sub="' + t.id + '" onclick="Pages._gotoSub(\'' + t.id + '\')">' + t.label + '</div>';



  });



  html += '</div>';



































  // 门店筛选下拉（店长不显示，自动锁定；其他角色使用全量门店列表）















  if (user.role !== '店长') {















    var storeEntries = (App.getStores() || []).sort(function(a,b) { return (a.name||'').localeCompare(b.name||'', 'zh'); });















    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">';















    html += '<label style="font-size:13px;white-space:nowrap">门店筛选：</label>';















    html += '<select id="db-store-filter" class="form-input" style="max-width:200px" onchange="Pages._dbStoreFilter=this.value;Pages.inspectionDashboard()">';















    html += '<option value="">全部门店</option>';















    storeEntries.forEach(function(s) {















      html += '<option value="' + (s.id||s.storeId) + '"' + (storeFilter === (s.id||s.storeId) ? ' selected' : '') + '>' + (s.name||s.store) + '</option>';















    });















    html += '</select>';















    html += '</div>';















    // 模板筛选















    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">';















    html += '<label style="font-size:13px;white-space:nowrap">模板筛选：</label>';















    html += '<select id="db-tpl-filter" class="form-input" style="max-width:200px" onchange="Pages._dbTplFilter=this.value;Pages.inspectionDashboard()">';















    html += '<option value="">全部模板</option>';















    (App.getTemplates() || []).forEach(function(t) {















      html += '<option value="' + t.id + '"' + (tplFilter === t.id ? ' selected' : '') + '>' + (t.name||t.id) + '</option>';















    });















    html += '</select>';















    html += '</div>';















  } else {















    var myStore = (App.getStores() || []).find(function(s) { return (s.id||s.storeId) === (user.storeId||''); });















    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;font-size:13px;color:#6b7280">';















    html += '当前门店：<b style="color:#111">' + ((myStore && (myStore.name||myStore.store)) || user.store || user.storeId || '') + '</b>';















    html += '</div>';















    // 模板筛选















    html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">';















    html += '<label style="font-size:13px;white-space:nowrap">模板筛选：</label>';















    html += '<select id="db-tpl-filter" class="form-input" style="max-width:200px" onchange="Pages._dbTplFilter=this.value;Pages.inspectionDashboard()">';















    html += '<option value="">全部模板</option>';















    (App.getTemplates() || []).forEach(function(t) {















      html += '<option value="' + t.id + '"' + (tplFilter === t.id ? ' selected' : '') + '>' + (t.name||t.id) + '</option>';















    });















    html += '</select>';















    html += '</div>';















  }































  // KPI 卡片















  html += '<div class="db-kpi-grid">';















  html += dbKpiCard('本月检查', checkCount, '次', '#6366f1', 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 5v2h6V5');















  html += dbKpiCard('平均分', avgScore, '分', '#10b981', 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z');















  html += dbKpiCard('问题数', issueCount, '项', '#ef4444', 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z');















  html += dbKpiCard('整改率', fixRate, '%', '#f59e0b', 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15');















  html += '</div>';































  // 门店得分柱状图















  html += '<div class="db-card-3d"><div class="db-card-title">近期门店得分对比</div>';















  html += '<canvas id="insp-bar-chart" width="600" height="200" style="width:100%;max-width:600px;height:200px"></canvas>';















  html += '</div>';































  // 问题分类饼图















  html += '<div class="db-card-3d" style="display:inline-block;width:48%;vertical-align:top"><div class="db-card-title">问题分类分布</div>';















  html += '<canvas id="insp-pie-chart" width="250" height="250" style="width:100%;max-width:250px;height:250px"></canvas>';















  html += '</div>';































  // 月度趋势折线图















  html += '<div class="db-card-3d" style="display:inline-block;width:48%;vertical-align:top"><div class="db-card-title">月度趋势</div>';















  html += '<canvas id="insp-line-chart" width="250" height="250" style="width:100%;max-width:250px;height:250px"></canvas>';















  html += '</div>';































  // 机会点：本月 Top 扣分项















  var topDeducts = monthIssues.map(function(is) {















    return { content: is.content, category: is.category, deduct: (is.stdScore||0) - (is.actualScore||0), reason: is.deductReason };















  }).sort(function(a,b) { return b.deduct - a.deduct; }).slice(0, 5);















  if (topDeducts.length > 0) {















    html += '<div class="db-card-3d" style="margin-top:16px"><div class="db-card-title">本月机会点（Top 扣分项）</div>';















    html += '<div class="table-container" style="margin-top:8px"><table><thead><tr>';















    html += '<th style="width:55%">检查项目</th><th style="width:15%">类别</th><th style="width:10%">扣分</th><th style="width:20%">扣分原因</th>';















    html += '</tr></thead><tbody>';















    topDeducts.forEach(function(d, i) {















      var barW = Math.round((d.deduct / topDeducts[0].deduct) * 80);















      html += '<tr>';















      html += '<td><div style="position:relative">';















      html += '<div style="position:absolute;left:0;top:0;bottom:0;background:#fecaca;border-radius:2px;width:' + barW + '%"></div>';















      html += '<span style="position:relative">' + (d.content||'') + '</span></div></td>';















      html += '<td>' + (d.category||'') + '</td>';















      html += '<td style="color:#ef4444;font-weight:600">-' + d.deduct + '分</td>';















      html += '<td style="font-size:11px;color:#6b7280">' + (d.reason||'') + '</td>';















      html += '</tr>';















    });















    html += '</tbody></table></div></div>';















  }































  el.innerHTML = html;































  // 延迟绘制图表















  setTimeout(function() {















    Pages._drawInspBarChart(results, stores);















    Pages._drawInspPieChart(issues);















    Pages._drawInspLineChart(results);















  }, 100);















};































Pages._drawInspBarChart = function(results, stores) {















  var canvas = document.getElementById('insp-bar-chart');















  if (!canvas) return;















  var ctx = canvas.getContext('2d');















  var W = canvas.width, H = canvas.height;















  ctx.clearRect(0, 0, W, H);































  // 按门店聚合















  var storeScores = {};















  results.forEach(function(r) {















    if (!storeScores[r.storeId]) storeScores[r.storeId] = { name: r.store, scores: [] };















    storeScores[r.storeId].scores.push(r.totalScore||0);















  });































  var entries = Object.values(storeScores).map(function(s) {















    return { name: s.name, avg: Math.round(s.scores.reduce(function(a,b){return a+b;},0) / s.scores.length) };















  }).sort(function(a,b) { return b.avg - a.avg; }).slice(0, 8);































  if (entries.length === 0) return;































  var pad = { top: 20, bottom: 40, left: 40, right: 10 };















  var chartW = W - pad.left - pad.right;















  var chartH = H - pad.top - pad.bottom;















  var barW = chartW / entries.length * 0.6;















  var gap = chartW / entries.length * 0.4;















  var maxVal = Math.max.apply(null, entries.map(function(e) { return e.avg; })) || 100;































  // 坐标轴















  ctx.strokeStyle = '#ddd';















  ctx.lineWidth = 1;















  ctx.beginPath();















  ctx.moveTo(pad.left, pad.top);















  ctx.lineTo(pad.left, pad.top + chartH);















  ctx.lineTo(pad.left + chartW, pad.top + chartH);















  ctx.stroke();































  // 柱状图















  var colors = ['#6366f1','#8b5cf6','#10b981','#f59e0b','#ec4899','#3b82f6','#ef4444','#14b8a6'];















  entries.forEach(function(e, i) {















    var barH = (e.avg / maxVal) * chartH;















    var x = pad.left + i * (barW + gap) + gap / 2;















    var y = pad.top + chartH - barH;















    ctx.fillStyle = colors[i % colors.length];















    ctx.fillRect(x, y, barW, barH);















    // 分值















    ctx.fillStyle = '#333';















    ctx.font = '10px sans-serif';















    ctx.textAlign = 'center';















    ctx.fillText(e.avg, x + barW/2, y - 4);















    // 标签















    ctx.fillText((e.name||'').length > 4 ? (e.name||'').substring(0,4) : (e.name||''), x + barW/2, pad.top + chartH + 16);















  });















};































Pages._drawInspPieChart = function(issues) {















  var canvas = document.getElementById('insp-pie-chart');















  if (!canvas) return;















  var ctx = canvas.getContext('2d');















  var W = canvas.width, H = canvas.height;















  ctx.clearRect(0, 0, W, H);































  // 按分类聚合















  var cats = {};















  issues.forEach(function(is) {















    var cat = is.category || '其他';















    cats[cat] = (cats[cat] || 0) + 1;















  });































  var entries = Object.keys(cats).map(function(k) { return { name: k, count: cats[k] }; });















  if (entries.length === 0) return;































  var total = entries.reduce(function(s,e) { return s + e.count; }, 0);















  var colors = ['#6366f1','#ef4444','#f59e0b','#10b981','#ec4899','#8b5cf6','#14b8a6','#3b82f6'];















  var cx = W/2, cy = H/2, r = Math.min(cx, cy) - 10;















  var startAngle = -Math.PI / 2;































  entries.forEach(function(e, i) {















    var sliceAngle = (e.count / total) * 2 * Math.PI;















    ctx.beginPath();















    ctx.moveTo(cx, cy);















    ctx.arc(cx, cy, r, startAngle, startAngle + sliceAngle);















    ctx.closePath();















    ctx.fillStyle = colors[i % colors.length];















    ctx.fill();















    ctx.strokeStyle = '#fff';















    ctx.lineWidth = 2;















    ctx.stroke();































    // 标签















    var midAngle = startAngle + sliceAngle / 2;















    var lx = cx + Math.cos(midAngle) * (r * 0.7);















    var ly = cy + Math.sin(midAngle) * (r * 0.7);















    ctx.fillStyle = '#fff';















    ctx.font = '10px sans-serif';















    ctx.textAlign = 'center';















    ctx.fillText(e.count, lx, ly - 5);















    ctx.fillText(e.name.length > 4 ? e.name.substring(0,4) : e.name, lx, ly + 10);































    startAngle += sliceAngle;















  });















};































Pages._drawInspLineChart = function(results) {















  var canvas = document.getElementById('insp-line-chart');















  if (!canvas) return;















  var ctx = canvas.getContext('2d');















  var W = canvas.width, H = canvas.height;















  ctx.clearRect(0, 0, W, H);































  // 按月份聚合















  var months = {};















  results.forEach(function(r) {















    var m = (r.date||'').substring(0, 7);















    if (!months[m]) months[m] = { total: 0, count: 0 };















    months[m].total += (r.totalScore||0);















    months[m].count += 1;















  });































  var entries = Object.keys(months).sort().slice(-6).map(function(k) {















    return { month: k, avg: Math.round(months[k].total / months[k].count) };















  });































  if (entries.length < 2) return;































  var pad = { top: 20, bottom: 35, left: 35, right: 10 };















  var chartW = W - pad.left - pad.right;















  var chartH = H - pad.top - pad.bottom;















  var minVal = Math.min.apply(null, entries.map(function(e) { return e.avg; })) - 5;















  var maxVal = Math.max.apply(null, entries.map(function(e) { return e.avg; })) + 5;















  if (maxVal <= minVal) maxVal = minVal + 10;































  // 坐标轴















  ctx.strokeStyle = '#ddd';















  ctx.beginPath();















  ctx.moveTo(pad.left, pad.top);















  ctx.lineTo(pad.left, pad.top + chartH);















  ctx.lineTo(pad.left + chartW, pad.top + chartH);















  ctx.stroke();































  // 折线















  ctx.strokeStyle = '#6366f1';















  ctx.lineWidth = 2;















  ctx.beginPath();















  entries.forEach(function(e, i) {















    var x = pad.left + (i / (entries.length - 1)) * chartW;















    var y = pad.top + chartH - ((e.avg - minVal) / (maxVal - minVal)) * chartH;















    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);















  });















  ctx.stroke();































  // 数据点















  ctx.fillStyle = '#6366f1';















  entries.forEach(function(e, i) {















    var x = pad.left + (i / (entries.length - 1)) * chartW;















    var y = pad.top + chartH - ((e.avg - minVal) / (maxVal - minVal)) * chartH;















    ctx.beginPath();















    ctx.arc(x, y, 3, 0, 2*Math.PI);















    ctx.fill();















    ctx.fillStyle = '#333';















    ctx.font = '10px sans-serif';















    ctx.textAlign = 'center';















    ctx.fillText(e.avg, x, y - 8);















    ctx.fillText((e.month||'').substring(5), x, pad.top + chartH + 14);















    ctx.fillStyle = '#6366f1';















  });















};







/* ==================== 供应链问题模块 ==================== */



Pages._supplyTabs = [



  { id: 'production', label: '生产', category: '生产' },



  { id: 'purchase', label: '采购', category: '采购' },



  { id: 'logistics', label: '物流', category: '物流' },



  { id: 'vegetable', label: '净菜', category: '净菜' },



  { id: 'board', label: '看板', category: '' }



];







Pages._supplyState = { tab: 'production', status: '全部', type: '全部' };







Pages._supplyStatusClass = function(s) {



  if (s === '已闭环') return 'sc-status-done';



  if (s === '处理中') return 'sc-status-doing';



  return 'sc-status-wait';



};







Pages._supplyEsc = function(s) {



  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');



};







/* ==================== SSC 申请分发（门店提报 → 稽核接收 → 分发职能部门 → 办理闭环） ==================== */
Pages._sscDepts = ['优化部', '食安部', '培训部', '事业管理室', '2.0事业部'];
Pages._sscLegacyDepts = ['信息部', '人力部', '企划部', '产品部', '营运部', '物流部', '财务部', '采购部'];
Pages._sscTypes = ['外部顾客反馈', '门店反馈'];
Pages._sscUrgencies = ['普通', '紧急', '特急'];
Pages._sscStatusAll = ['待接收', '待分发', '处理中', '已闭环'];
Pages._sscSt = { status: '全部', dept: '全部', type: '全部', kw: '', desc: true, mode: 'list', detailId: '' };

/* v105: 三种能力——可提报（门店端）/ 可接收分发（稽核归口、优化部）/ 可办理（职能部门） */
Pages._sscCap = function(role) {
  var r = role || (App.currentUser && App.currentUser.role) || '';
  return {
    submit: !!App.Permissions.canAccess(r, 'ssc_submit'),
    receive: !!App.Permissions.canAccess(r, 'ssc_receive'),
    handle: !!App.Permissions.canAccess(r, 'ssc_handle')
  };
};
/* v107: 2.0事业部营运教练——area 承载区域名（营运部），SSC 部门归属改用显式映射，
   不改动 users.area 语义与 v104 区域收口逻辑 */
Pages._sscDeptOf = { 'y01': '2.0事业部', 'y02': '2.0事业部', 'y03': '2.0事业部', 'y04': '2.0事业部',
  'y05': '2.0事业部', 'y06': '2.0事业部', 'y09': '2.0事业部', 'y11': '2.0事业部',
  'y12': '2.0事业部', 'h04': '2.0事业部' };
Pages._sscMyDept = function() {
  var u = App.currentUser || {};
  var mapped = Pages._sscDeptOf[String(u.id || '').trim()];
  return String(mapped || u.department || u.area || '').trim();
};
Pages._sscIsWait = function(s) { return s === '待接收' || s === '待受理'; };
/* v105 口径：接收人只存在于 logs(action=接收申请)；历史单据接收人曾写入 handler（无办理记录时回退读取） */
Pages._sscReceiver = function(t) {
  var logs = (t && t.logs) || [];
  var who = '';
  logs.forEach(function(l) { if (l && l.action === '接收申请' && l.operator) who = l.operator; });
  if (who) return who;
  var handled = logs.some(function(l) { return l && (l.action === '处理记录' || l.action === '闭环申请'); });
  return (!handled && t && t.handler) ? t.handler : '';
};

Pages._sscStatusColor = function(s) {
  if (s === '待接收' || s === '待受理') return { bg: '#fff3e0', fg: '#d97706' };
  if (s === '待分发') return { bg: '#f3e8ff', fg: '#7c3aed' };
  if (s === '处理中') return { bg: '#e8efff', fg: '#1d4ed8' };
  if (s === '已闭环') return { bg: '#e6f7ee', fg: '#059669' };
  return { bg: '#f2f2f2', fg: '#666' };
};
Pages._sscUrgencyColor = function(u) {
  if (u === '特急') return '#C41A1A';
  if (u === '紧急') return '#d97706';
  return '#666';
};
Pages._sscStats = function(list) {
  var s = { total: 0, wait: 0, dispatch: 0, doing: 0, done: 0 };
  (list || []).forEach(function(t) {
    if (!t) return;
    s.total++;
    if (Pages._sscIsWait(t.status)) s.wait++;
    else if (t.status === '待分发') s.dispatch++;
    else if (t.status === '处理中') s.doing++;
    else if (t.status === '已闭环') s.done++;
  });
  return s;
};
/* 可见范围：稽核归口/总部/admin 看全量；职能部门看本部门；门店端看本人提报 */
Pages._sscVisible = function() {
  var all = App.getSscTickets() || [];
  var cap = Pages._sscCap();
  var user = App.currentUser || {};
  var myDept = Pages._sscMyDept();
  if (cap.receive) return all;
  if (cap.handle) {
    return all.filter(function(t) {
      if (!t) return false;
      if (t.department && myDept && t.department === myDept) return true;
      return (t.logs || []).some(function(l) {
        return l && l.action === '分发部门' && l.to === myDept;
      });
    });
  }
  return all.filter(function(t) {
    if (!t) return false;
    var by = String(t.submitter || '');
    return user.name ? by.indexOf(user.name) >= 0 : false;
  });
};

Pages.ssc = function() {
  var el = document.getElementById('page-ssc');
  if (!el) return;
  var user = App.currentUser;
  if (!user || !App.Permissions.canAccess(user.role, 'ssc')) {
    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128274;</div><div>当前账号无 SSC 申请权限</div></div>';
    return;
  }
  if (Pages._sscSt.mode === 'detail' && Pages._sscSt.detailId) {
    el.innerHTML = Pages._sscDetailHtml(Pages._sscSt.detailId, user);
  } else {
    el.innerHTML = Pages._sscListHtml(user);
  }
};

Pages._sscListHtml = function(user) {
  var st = Pages._sscSt;
  var cap = Pages._sscCap(user.role);
  var all = Pages._sscVisible();
  var s = Pages._sscStats(all);
  var roleTip = cap.receive ? '稽核归口 · 接收与分发' : (cap.handle ? '职能部门 · 申请办理' : '门店端 · 申请提报');
  var html = '';
  html += '<div style="background:linear-gradient(135deg,#C41A1A,#a31515);padding:16px 16px 18px;color:#fff">';
  html += '<div style="font-size:18px;font-weight:600">SSC 申请分发</div>';
  html += '<div style="font-size:12px;opacity:.88;margin-top:4px">' + Pages._esc(roleTip) + '</div>';
  html += '<div style="display:flex;gap:8px;margin-top:14px">';
  html += '<div style="flex:1;background:rgba(255,255,255,.16);border-radius:10px;padding:8px 4px;text-align:center"><div style="font-size:18px;font-weight:600">' + s.wait + '</div><div style="font-size:11px;opacity:.88">待接收</div></div>';
  html += '<div style="flex:1;background:rgba(255,255,255,.16);border-radius:10px;padding:8px 4px;text-align:center"><div style="font-size:18px;font-weight:600">' + s.dispatch + '</div><div style="font-size:11px;opacity:.88">待分发</div></div>';
  html += '<div style="flex:1;background:rgba(255,255,255,.16);border-radius:10px;padding:8px 4px;text-align:center"><div style="font-size:18px;font-weight:600">' + s.doing + '</div><div style="font-size:11px;opacity:.88">处理中</div></div>';
  html += '<div style="flex:1;background:rgba(255,255,255,.16);border-radius:10px;padding:8px 4px;text-align:center"><div style="font-size:18px;font-weight:600">' + s.done + '</div><div style="font-size:11px;opacity:.88">已闭环</div></div>';
  html += '</div></div>';
  /* 状态筛选 */
  var statusTabs = ['全部'].concat(Pages._sscStatusAll);
  if (all.some(function(t) { return t && t.status === '待受理'; })) statusTabs.push('待受理');
  html += '<div style="display:flex;gap:8px;overflow-x:auto;padding:10px 12px 0">';
  statusTabs.forEach(function(t) {
    var on = st.status === t;
    html += '<span onclick="Pages._sscSetStatus(\'' + t + '\')" style="flex-shrink:0;padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (on ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666') + '">' + t + '</span>';
  });
  html += '</div>';
  /* 部门 / 类型筛选 */
  var deptOpts = ['全部'].concat(Pages._sscDepts);
  Pages._sscLegacyDepts.forEach(function(d) {
    var used = all.some(function(t) { return t && t.department === d; });
    if (used && deptOpts.indexOf(d) < 0) deptOpts.push(d);
  });
  all.forEach(function(t) {
    if (t && t.department && deptOpts.indexOf(t.department) < 0) deptOpts.push(t.department);
  });
  html += '<div style="display:flex;gap:8px;padding:10px 12px 0">';
  html += '<select onchange="Pages._sscSetDept(this.value)" style="flex:1;padding:7px 8px;border:1px solid #ddd;border-radius:8px;font-size:13px;background:#fff">';
  deptOpts.forEach(function(d) {
    html += '<option value="' + Pages._esc(d) + '"' + (st.dept === d ? ' selected' : '') + '>' + (d === '全部' ? '全部承办部门' : Pages._esc(d)) + '</option>';
  });
  html += '</select>';
  html += '<select onchange="Pages._sscSetType(this.value)" style="flex:1;padding:7px 8px;border:1px solid #ddd;border-radius:8px;font-size:13px;background:#fff">';
  ['全部'].concat(Pages._sscTypes).forEach(function(d) {
    html += '<option value="' + Pages._esc(d) + '"' + (st.type === d ? ' selected' : '') + '>' + (d === '全部' ? '全部申请类型' : Pages._esc(d)) + '</option>';
  });
  html += '</select>';
  html += '</div>';
  /* 搜索 / 排序 */
  html += '<div style="display:flex;gap:8px;padding:10px 12px 0;align-items:center">';
  html += '<input id="ssc_kw" value="' + Pages._esc(st.kw) + '" oninput="Pages._sscKw(this.value)" placeholder="搜索标题 / 内容 / 提报人" style="flex:1;padding:7px 10px;border:1px solid #ddd;border-radius:8px;font-size:13px;box-sizing:border-box" />';
  html += '<span onclick="Pages._sscToggleSort()" style="flex-shrink:0;font-size:12px;color:#C41A1A;cursor:pointer;white-space:nowrap">' + (st.desc ? '最新在前 ↓' : '最早在前 ↑') + '</span>';
  html += '</div>';
  html += '<div id="ssc_list" style="padding:10px 12px 86px">' + Pages._sscCardsHtml() + '</div>';
  if (cap.submit) {
    html += '<div onclick="Pages._sscOpenCreate()" style="position:fixed;right:18px;bottom:86px;width:52px;height:52px;border-radius:50%;background:#C41A1A;color:#fff;font-size:28px;line-height:52px;text-align:center;box-shadow:0 4px 14px rgba(196,26,26,.35);cursor:pointer;z-index:20">+</div>';
  }
  return html;
};

Pages._sscFiltered = function() {
  var st = Pages._sscSt;
  var list = Pages._sscVisible();
  var kw = (st.kw || '').trim();
  var out = list.filter(function(t) {
    if (!t) return false;
    if (st.status !== '全部' && t.status !== st.status) return false;
    if (st.dept !== '全部' && t.department !== st.dept) return false;
    if (st.type !== '全部' && t.ticketType !== st.type) return false;
    if (kw) {
      var hay = [t.title, t.content, t.submitter, t.id, t.department, t.ticketType, t.handler].join(' ');
      if (hay.indexOf(kw) < 0) return false;
    }
    return true;
  });
  out.sort(function(a, b) {
    var x = String(a.createdAt || a.updatedAt || '');
    var y = String(b.createdAt || b.updatedAt || '');
    if (x === y) return 0;
    return st.desc ? (x < y ? 1 : -1) : (x > y ? 1 : -1);
  });
  return out;
};

Pages._sscCardsHtml = function() {
  var list = Pages._sscFiltered();
  if (list.length === 0) {
    return '<div class="empty-state"><div class="empty-icon">&#128203;</div><div>暂无申请单</div></div>';
  }
  var cap = Pages._sscCap();
  var html = '';
  list.forEach(function(t) {
    var c = Pages._sscStatusColor(t.status);
    html += '<div onclick="Pages._sscOpenDetail(\'' + t.id + '\')" style="background:#fff;border-radius:12px;padding:12px 14px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.05);cursor:pointer">';
    html += '<div style="display:flex;justify-content:space-between;align-items:flex-start">';
    html += '<div style="font-size:15px;font-weight:600;color:#222;flex:1;line-height:1.4">' + Pages._esc(t.title) + '</div>';
    html += '<span style="flex-shrink:0;margin-left:8px;padding:2px 8px;border-radius:10px;font-size:11px;background:' + c.bg + ';color:' + c.fg + '">' + Pages._esc(t.status) + '</span>';
    html += '</div>';
    html += '<div style="font-size:12px;color:#888;margin-top:6px">' + Pages._esc(t.ticketType || '未分类') + ' ｜ ' + Pages._esc(t.submitter || '-');
    html += ' ｜ <span style="color:' + Pages._sscUrgencyColor(t.urgency) + '">' + Pages._esc(t.urgency || '普通') + '</span></div>';
    html += '<div style="font-size:12px;color:#888;margin-top:4px">承办部门：' + Pages._esc(t.department || (Pages._sscIsWait(t.status) ? '待稽核接收' : (t.status === '待分发' ? '待分发' : '-'))) + ' ｜ ' + Pages._esc(t.createdAt || '') + '</div>';
    if (cap.receive && Pages._sscIsWait(t.status)) {
      html += '<div style="font-size:12px;color:#d97706;margin-top:4px">待稽核接收</div>';
    } else if (cap.receive && t.status === '待分发') {
      html += '<div style="font-size:12px;color:#7c3aed;margin-top:4px">待分发职能部门</div>';
    } else if (cap.handle && t.status === '处理中' && (!t.department || !Pages._sscMyDept() || t.department === Pages._sscMyDept())) {
      html += '<div style="font-size:12px;color:#1d4ed8;margin-top:4px">待本部门办理</div>';
    }
    html += '</div>';
  });
  return html;
};

Pages._sscRenderList = function() {
  var box = document.getElementById('ssc_list');
  if (box) box.innerHTML = Pages._sscCardsHtml();
};
Pages._sscSetStatus = function(v) { Pages._sscSt.status = v; Pages.ssc(); };
Pages._sscSetDept = function(v) { Pages._sscSt.dept = v; Pages._sscRenderList(); };
Pages._sscSetType = function(v) { Pages._sscSt.type = v; Pages._sscRenderList(); };
Pages._sscKw = function(v) { Pages._sscSt.kw = v || ''; Pages._sscRenderList(); };
Pages._sscToggleSort = function() { Pages._sscSt.desc = !Pages._sscSt.desc; Pages.ssc(); };
Pages._sscBack = function() { Pages._sscSt.mode = 'list'; Pages._sscSt.detailId = ''; Pages.ssc(); };

Pages._sscOpenDetail = function(id) {
  Pages._sscSt.mode = 'detail';
  Pages._sscSt.detailId = id;
  Pages.ssc();
};

/* ---- 门店端：提报申请 ---- */
Pages._sscOpenCreate = function() {
  if (!Pages._sscCap().submit) { alert('当前账号无提报权限'); return; }
  var user = App.currentUser || {};
  var store = String(user.store || user.area || '').trim();
  var html = '';
  html += '<div class="card-title" style="margin-bottom:10px">提报申请</div>';
  html += '<div style="font-size:12px;color:#888;margin-bottom:8px">申请类型</div>';
  html += '<div style="display:flex;gap:8px;margin-bottom:12px">';
  Pages._sscTypes.forEach(function(d, i) {
    html += '<span onclick="Pages._sscPickType(\'' + d + '\')" id="ssc_type_' + i + '" style="padding:6px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (i === 0 ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666') + '">' + d + '</span>';
  });
  html += '</div>';
  html += '<div style="font-size:12px;color:#888;margin-bottom:6px">提报门店 / 来源</div>';
  html += '<input id="ssc_store" value="' + Pages._esc(store) + '" placeholder="如：西三旗店" style="width:100%;box-sizing:border-box;margin-bottom:12px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" />';
  html += '<div style="font-size:12px;color:#888;margin-bottom:6px">标题</div>';
  html += '<input id="ssc_title" placeholder="一句话概括申请事项" style="width:100%;box-sizing:border-box;margin-bottom:12px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" />';
  html += '<div style="font-size:12px;color:#888;margin-bottom:6px">问题 / 申请描述</div>';
  html += '<textarea id="ssc_content" rows="4" placeholder="请描述具体情况、发生时间、涉及门店或顾客诉求等" style="width:100%;box-sizing:border-box;margin-bottom:12px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px"></textarea>';
  html += '<div style="font-size:12px;color:#888;margin-bottom:6px">紧急程度</div>';
  html += '<div style="display:flex;gap:8px;margin-bottom:12px">';
  Pages._sscUrgencies.forEach(function(u, i) {
    html += '<span onclick="Pages._sscPickUrg(\'' + u + '\')" id="ssc_urg_' + i + '" style="padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (i === 0 ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666') + '">' + u + '</span>';
  });
  html += '</div>';
  html += '<div style="font-size:12px;color:#888;margin-bottom:6px">期望完成时间</div>';
  html += '<input id="ssc_expect" value="' + Pages._esc(Pages._sscDefExpect()) + '" placeholder="如：2026-09-20" style="width:100%;box-sizing:border-box;margin-bottom:16px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px" />';
  html += '<div style="display:flex;gap:10px">';
  html += '<button style="flex:1;background:#f2f2f2;color:#666;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._closeModal()">取消</button>';
  html += '<button style="flex:2;background:#C41A1A;color:#fff;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._sscSubmitCreate()">提交申请</button>';
  html += '</div>';
  Pages._sscTypeV = Pages._sscTypes[0];
  Pages._sscUrgV = Pages._sscUrgencies[0];
  Pages._openModalHtml(html);
};
Pages._sscDefExpect = function() {
  var d = new Date();
  d.setDate(d.getDate() + 3);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
Pages._sscPickType = function(v) {
  Pages._sscTypeV = v;
  Pages._sscTypes.forEach(function(x, i) {
    var el = document.getElementById('ssc_type_' + i);
    if (el) el.setAttribute('style', 'padding:6px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (x === v ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666'));
  });
};
Pages._sscPickUrg = function(u) {
  Pages._sscUrgV = u;
  Pages._sscUrgencies.forEach(function(x, i) {
    var el = document.getElementById('ssc_urg_' + i);
    if (el) el.setAttribute('style', 'padding:5px 14px;border-radius:14px;font-size:13px;cursor:pointer;' + (x === u ? 'background:#C41A1A;color:#fff' : 'background:#f2f2f2;color:#666'));
  });
};

Pages._sscSubmitCreate = function() {
  var user = App.currentUser || {};
  var type = Pages._sscTypeV || Pages._sscTypes[0];
  var store = ((document.getElementById('ssc_store') || {}).value || '').trim();
  var title = ((document.getElementById('ssc_title') || {}).value || '').trim();
  var content = ((document.getElementById('ssc_content') || {}).value || '').trim();
  var expect = ((document.getElementById('ssc_expect') || {}).value || '').trim();
  if (!title) { alert('请填写标题'); return; }
  if (!content) { alert('请填写问题 / 申请描述'); return; }
  if (!store) { alert('请填写提报门店 / 来源'); return; }
  var list = App.getSscTickets() || [];
  var now = Pages._nowStr();
  var t = {
    id: App.nextSscTicketId(),
    department: '',
    ticketType: type,
    title: title,
    content: content,
    urgency: Pages._sscUrgV || '普通',
    submitter: user.name + '（' + store + '）',
    submitterRole: user.role || '',
    expectDate: expect,
    status: '待接收',
    handler: '',
    logs: [{ time: now, operator: user.name || '', action: '提报申请', from: '', to: '待接收', note: '申请类型：' + type + '；提报门店：' + store }],
    createdAt: now,
    updatedAt: now
  };
  list.push(t);
  App.saveSscTickets(list).then(function() {
    Pages._closeModal();
    Pages._sscSt.mode = 'detail';
    Pages._sscSt.detailId = t.id;
    Pages.ssc();
    if (App.toast) App.toast('申请已提交，等待稽核接收');
  });
};

/* ---- 稽核归口：接收 ---- */
Pages._sscReceive = function(id) {
  var list = App.getSscTickets() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t) return;
  if (!Pages._sscCap().receive) { alert('当前账号无接收权限'); return; }
  if (!Pages._sscIsWait(t.status)) { alert('该申请已被接收'); return; }
  var user = App.currentUser || {};
  var note = ((document.getElementById('ssc_recv_note') || {}).value || '').trim();
  var fromStatus = t.status;
  t.status = '待分发';
  /* v105 口径：接收信息只落 logs(action=接收申请)，handler 保留给「办理人」 */
  t.updatedAt = Pages._nowStr();
  t.logs = (t.logs || []).concat([{ time: t.updatedAt, operator: user.name || '', action: '接收申请', from: fromStatus, to: '待分发', note: note || ('接收人：' + (user.name || '')) }]);
  App.saveSscTickets(list).then(function() {
    Pages.ssc();
    if (App.toast) App.toast('已接收，请分发至职能部门');
  });
};

/* ---- 稽核归口：分发职能部门 ---- */
Pages._sscDispatch = function(id) {
  var list = App.getSscTickets() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t) return;
  if (!Pages._sscCap().receive) { alert('当前账号无分发权限'); return; }
  if (t.status !== '待分发') { alert('仅待分发的申请可分发'); return; }
  var dept = ((document.getElementById('ssc_dispatch_dept') || {}).value || '').trim();
  var note = ((document.getElementById('ssc_dispatch_note') || {}).value || '').trim();
  if (!dept) { alert('请选择承办部门'); return; }
  if (Pages._sscDepts.indexOf(dept) < 0) { alert('承办部门须为：' + Pages._sscDepts.join(' / ')); return; }
  var user = App.currentUser || {};
  t.department = dept;
  /* v105 口径：分发到新承办部门后，办理人重置为空，由该部门办理时写入 handler */
  t.handler = '';
  t.status = '处理中';
  t.updatedAt = Pages._nowStr();
  t.logs = (t.logs || []).concat([{ time: t.updatedAt, operator: user.name || '', action: '分发部门', from: '待分发', to: dept, note: note || ('承办部门：' + dept) }]);
  App.saveSscTickets(list).then(function() {
    Pages.ssc();
    if (App.toast) App.toast('已分发至 ' + dept);
  });
};

/* ---- 职能部门：办理记录 / 闭环 ---- */
Pages._sscAddLog = function(id) {
  var list = App.getSscTickets() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t) return;
  var note = ((document.getElementById('ssc_note') || {}).value || '').trim();
  if (!note) { alert('请先填写处理记录'); return; }
  if (t.status !== '处理中' && t.status !== '已闭环') { alert('当前状态不可记录，请先完成接收与分发'); return; }
  var cap = Pages._sscCap();
  var myDept = Pages._sscMyDept();
  if (!cap.receive && !(cap.handle && t.department && myDept && t.department === myDept)) { alert('当前账号无该申请的办理权限'); return; }
  var user = App.currentUser || {};
  /* v105 口径：办理中的记录人即办理人，写入 handler */
  if (t.status === '处理中') t.handler = user.name || '';
  t.updatedAt = Pages._nowStr();
  t.logs = (t.logs || []).concat([{ time: t.updatedAt, operator: user.name || '', action: '处理记录', from: '', to: '', note: note }]);
  App.saveSscTickets(list).then(function() {
    Pages.ssc();
    if (App.toast) App.toast('已记录');
  });
};

Pages._sscClose = function(id) {
  var list = App.getSscTickets() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t) return;
  if (t.status !== '处理中') { alert('仅处理中的申请可闭环'); return; }
  var _capClose = Pages._sscCap();
  var _myDeptClose = Pages._sscMyDept();
  if (!_capClose.receive && !(_capClose.handle && t.department && _myDeptClose && t.department === _myDeptClose)) { alert('当前账号无该申请的办理权限'); return; }
  var note = ((document.getElementById('ssc_note') || {}).value || '').trim();
  if (!note) { alert('闭环前请填写处理结论'); return; }
  var user = App.currentUser || {};
  t.updatedAt = Pages._nowStr();
  t.logs = (t.logs || []).concat([{ time: t.updatedAt, operator: user.name || '', action: '闭环申请', from: '处理中', to: '已闭环', note: note }]);
  /* v105 口径：闭环人即最终办理人 */
  t.handler = user.name || '';
  t.status = '已闭环';
  App.saveSscTickets(list).then(function() {
    Pages.ssc();
    if (App.toast) App.toast('申请已闭环');
  });
};

/* ---- 详情 ---- */
Pages._sscDetailHtml = function(id, user) {
  var list = App.getSscTickets() || [];
  var t = null;
  list.forEach(function(x) { if (x.id === id) t = x; });
  if (!t) {
    return '<div style="padding:12px">' + Pages._sscBackBar() + '<div class="empty-state"><div class="empty-icon">&#128203;</div><div>申请单不存在或已被删除</div></div></div>';
  }
  var cap = Pages._sscCap(user && user.role);
  var myDept = Pages._sscMyDept();
  var c = Pages._sscStatusColor(t.status);
  var html = '';
  html += '<div style="padding:10px 12px 0">' + Pages._sscBackBar() + '</div>';
  html += '<div style="padding:10px 12px 86px">';
  html += '<div class="card" style="margin-bottom:10px">';
  html += '<div style="display:flex;justify-content:space-between;align-items:flex-start">';
  html += '<div style="font-size:16px;font-weight:600;color:#222;flex:1;line-height:1.4">' + Pages._esc(t.title) + '</div>';
  html += '<span style="flex-shrink:0;margin-left:8px;padding:2px 8px;border-radius:10px;font-size:11px;background:' + c.bg + ';color:' + c.fg + '">' + Pages._esc(t.status) + '</span>';
  html += '</div>';
  html += '<div style="font-size:12px;color:#999;margin-top:4px">' + Pages._esc(t.id) + '</div>';
  html += '<div style="margin-top:10px;font-size:13px;color:#444;line-height:2">';
  html += Pages._sscRow('申请类型', t.ticketType);
  html += Pages._sscRow('提报人', t.submitter + (t.submitterRole ? '（' + t.submitterRole + '）' : ''));
  html += Pages._sscRow('承办部门', t.department || (Pages._sscIsWait(t.status) ? '待稽核接收' : (t.status === '待分发' ? '待分发' : '-')));
  html += Pages._sscRow('稽核接收人', Pages._sscReceiver(t) || (Pages._sscIsWait(t.status) ? '待接收' : (t.status === '待分发' ? '待分发' : '-')));
  html += Pages._sscRow('办理人', t.handler || ((t.status === '处理中' || t.status === '已闭环') ? '未记录' : '-'));
  html += Pages._sscRow('紧急程度', '<span style="color:' + Pages._sscUrgencyColor(t.urgency) + '">' + Pages._esc(t.urgency || '普通') + '</span>');
  html += Pages._sscRow('期望完成时间', t.expectDate);
  html += Pages._sscRow('提报时间', t.createdAt);
  html += Pages._sscRow('最近更新', t.updatedAt);
  html += '</div></div>';
  if (t.content) {
    html += '<div class="card" style="margin-bottom:10px">';
    html += '<div class="card-title">问题 / 申请描述</div>';
    html += '<div style="font-size:13px;color:#444;line-height:1.7;white-space:pre-wrap">' + Pages._esc(t.content) + '</div>';
    html += '</div>';
  }
  /* 流转与处理记录 */
  html += '<div class="card" style="margin-bottom:10px">';
  html += '<div class="card-title">流转与处理记录（' + ((t.logs || []).length) + '）</div>';
  var logs = t.logs || [];
  if (logs.length === 0) {
    html += '<div style="font-size:13px;color:#999">暂无处理记录</div>';
  } else {
    logs.forEach(function(l) {
      html += '<div style="display:flex;gap:8px;padding:8px 0;border-bottom:1px dashed #f0f0f0">';
      html += '<div style="flex:0 0 6px;padding-top:6px"><div style="width:6px;height:6px;border-radius:50%;background:#C41A1A"></div></div>';
      html += '<div style="flex:1">';
      html += '<div style="font-size:13px;color:#333">' + Pages._esc(l.action || '') + (l.from && l.to ? '：' + Pages._esc(l.from) + ' → ' + Pages._esc(l.to) : '') + '</div>';
      if (l.note) html += '<div style="font-size:13px;color:#555;margin-top:3px;line-height:1.6;white-space:pre-wrap">' + Pages._esc(l.note) + '</div>';
      html += '<div style="font-size:11px;color:#bbb;margin-top:3px">' + Pages._esc(l.operator || '') + ' · ' + Pages._esc(l.time || '') + '</div>';
      html += '</div></div>';
    });
  }
  html += '</div>';
  /* 当前操作区 */
  html += '<div class="card">';
  if (Pages._sscIsWait(t.status) && cap.receive) {
    html += '<div class="card-title">接收申请</div>';
    html += '<div style="font-size:13px;color:#666;margin-bottom:8px">接收后申请进入「待分发」，由您分发给对应职能部门办理。</div>';
    html += '<textarea id="ssc_recv_note" rows="2" placeholder="接收备注（可选）" style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px"></textarea>';
    html += '<button style="width:100%;background:#C41A1A;color:#fff;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._sscReceive(\'' + t.id + '\')">接收申请</button>';
  } else if (t.status === '待分发' && cap.receive) {
    html += '<div class="card-title">分发职能部门</div>';
    html += '<div style="font-size:13px;color:#666;margin-bottom:8px">请选择承办部门，分发后由该部门账号办理并闭环。</div>';
    html += '<select id="ssc_dispatch_dept" style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px;background:#fff">';
    Pages._sscDepts.forEach(function(d) {
      html += '<option value="' + Pages._esc(d) + '">' + Pages._esc(d) + '</option>';
    });
    html += '</select>';
    html += '<textarea id="ssc_dispatch_note" rows="2" placeholder="分发说明（可选）" style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px"></textarea>';
    html += '<button style="width:100%;background:#C41A1A;color:#fff;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._sscDispatch(\'' + t.id + '\')">确认分发</button>';
  } else if (t.status === '处理中') {
    var canHandle = cap.receive || (cap.handle && (!t.department || !myDept || t.department === myDept));
    if (canHandle) {
      html += '<div class="card-title">办理记录</div>';
      html += '<div style="font-size:13px;color:#666;margin-bottom:8px">填写办理进展、结论或需要提报人配合的事项；办结后点击「记录并闭环」。</div>';
      html += '<textarea id="ssc_note" rows="3" placeholder="填写处理进展、结论或需要提报人配合的事项" style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px"></textarea>';
      html += '<div style="display:flex;gap:10px">';
      html += '<button style="flex:1;background:#f2f2f2;color:#666;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._sscAddLog(\'' + t.id + '\')">仅记录</button>';
      html += '<button style="flex:1.4;background:#059669;color:#fff;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._sscClose(\'' + t.id + '\')">记录并闭环</button>';
      html += '</div>';
    } else {
      html += '<div class="card-title">办理中</div>';
      html += '<div style="font-size:13px;color:#666">该申请已分发至「' + Pages._esc(t.department || '-') + '」，由承办部门办理。</div>';
    }
  } else if (t.status === '已闭环') {
    html += '<div class="card-title">申请已闭环</div>';
    html += '<div style="font-size:13px;color:#666">该申请已完成闭环，流转与处理记录已归档保留。</div>';
    if (cap.receive || cap.handle) {
      html += '<textarea id="ssc_note" rows="3" placeholder="补充说明（可选）" style="width:100%;box-sizing:border-box;margin:10px 0;padding:8px 10px;border:1px solid #ddd;border-radius:8px;font-size:14px"></textarea>';
      html += '<button style="width:100%;background:#f2f2f2;color:#444;border:none;border-radius:8px;padding:10px;font-size:15px;cursor:pointer" onclick="Pages._sscAddLog(\'' + t.id + '\')">补充记录</button>';
    }
  } else {
    html += '<div class="card-title">当前状态：' + Pages._esc(t.status) + '</div>';
    html += '<div style="font-size:13px;color:#666">当前账号可查看该申请，暂无可用操作。</div>';
  }
  html += '</div>';
  html += '</div>';
  return html;
};

Pages._sscBackBar = function() {
  return '<div onclick="Pages._sscBack()" style="display:inline-block;font-size:13px;color:#C41A1A;cursor:pointer;padding:2px 0">← 返回申请列表</div>';
};
Pages._sscRow = function(k, v) {
  return '<div><span style="color:#999;display:inline-block;width:88px">' + k + '</span><span style="color:#333">' + (v == null || v === '' ? '-' : v) + '</span></div>';
};

Pages.supplyChain = function() {



  var el = document.getElementById('page-supplyChain');



  if (!el) return;



  var user = App.currentUser;



  if (!user) return;



  // v95: 只看板角色（总部经理）可查看看板内容，仅隐藏编辑/上报入口
  var _scViewOnly = App.Permissions.canAccess(user.role, 'board_view') && !App.Permissions.canAccess(user.role, 'supply_chain');
  if (!App.Permissions.canAccess(user.role, 'supply_chain') && !_scViewOnly) {



    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';



    return;



  }







  // v93: 只看板角色（总部经理）直达供应链看板，不显示子tab与上报入口
  var _bdViewOnlySC = _scViewOnly;
  if (_bdViewOnlySC) {
    // v95: 只看板角色不显示任何上报/编辑入口
    el.innerHTML = Pages._bdTabs('supplyChain') + Pages._supplyRenderBoard(user);
    return;
  }
  var subHash = Pages._supplyState.tab;



  var html = '';



  html += Pages._bdTabs('supplyChain');



  html += '<div class="sub-tabbar sc-tabbar">';



  Pages._supplyTabs.forEach(function(t) {



    html += '<div class="sub-tab-item' + (subHash === t.id ? ' active' : '') + '" onclick="Pages._supplySetTab(\'' + t.id + '\')">' + t.label + '</div>';



  });



  html += '</div>';







  if (subHash === 'board') {



    html += Pages._supplyRenderBoard(user);



  } else {



    html += Pages._supplyRenderCategory(user, subHash);



  }







  html += '<div class="sc-report-entry" onclick="Pages._supplyOpenReport(\'' + subHash + '\')"><span class="sc-report-plus">＋</span>上报问题</div>';







  el.innerHTML = html;



};







Pages._supplySetTab = function(id) {



  Pages._supplyState.tab = id;



  Pages._supplyState.status = '全部';



  Pages._supplyState.type = '全部';



  Pages.supplyChain();



};







Pages._supplySetFilter = function(key, val) {



  Pages._supplyState[key] = val;



  Pages.supplyChain();



};







Pages._supplyRenderCategory = function(user, tabId) {



  var cat = '';



  Pages._supplyTabs.forEach(function(t) { if (t.id === tabId) cat = t.category; });



  var all = App.getSupplyIssues() || [];



  var list = all.filter(function(r) { return r.category === cat; });







  var status = Pages._supplyState.status;



  var type = Pages._supplyState.type;



  if (status && status !== '全部') list = list.filter(function(r) { return r.status === status; });



  if (type && type !== '全部') list = list.filter(function(r) { return r.type === type; });







  var typeSet = {};



  all.forEach(function(r) { if (r.category === cat && r.type) typeSet[r.type] = 1; });



  var typeArr = Object.keys(typeSet).sort();







  var today = new Date();



  var dateStr = today.getFullYear() + '-' + String(today.getMonth()+1).padStart(2,'0') + '-' + String(today.getDate()).padStart(2,'0');







  var html = '';



  html += '<div class="sc-head"><div class="sc-title">' + cat + '问题</div><div class="sc-date">' + dateStr + '</div></div>';







  html += '<div class="sc-filter">';



  html += '<select class="form-select sc-select" onchange="Pages._supplySetFilter(\'status\', this.value)">';



  ['全部','待处理','处理中','已闭环'].forEach(function(s) {



    html += '<option value="' + s + '"' + (status === s ? ' selected' : '') + '>' + s + '</option>';



  });



  html += '</select>';



  html += '<select class="form-select sc-select" onchange="Pages._supplySetFilter(\'type\', this.value)">';



  html += '<option value="全部">全部类型</option>';



  typeArr.forEach(function(t) {



    html += '<option value="' + Pages._supplyEsc(t) + '"' + (type === t ? ' selected' : '') + '>' + Pages._supplyEsc(t) + '</option>';



  });



  html += '</select>';



  html += '</div>';







  var waitN = list.filter(function(r){ return r.status === '待处理'; }).length;



  var doingN = list.filter(function(r){ return r.status === '处理中'; }).length;



  var doneN = list.filter(function(r){ return r.status === '已闭环'; }).length;



  html += '<div class="sc-mini-stats">';



  html += '<div class="sc-mini"><span class="sc-mini-num">' + list.length + '</span><span class="sc-mini-label">共' + cat + '条</span></div>';



  html += '<div class="sc-mini sc-mini-wait"><span class="sc-mini-num">' + waitN + '</span><span class="sc-mini-label">待处理</span></div>';



  html += '<div class="sc-mini sc-mini-doing"><span class="sc-mini-num">' + doingN + '</span><span class="sc-mini-label">处理中</span></div>';



  html += '<div class="sc-mini sc-mini-done"><span class="sc-mini-num">' + doneN + '</span><span class="sc-mini-label">已闭环</span></div>';



  html += '</div>';







  list.sort(function(a, b) { return (b.date || '') < (a.date || '') ? -1 : 1; });



  if (list.length === 0) {



    html += '<div class="card sc-card"><div class="sc-empty">暂无符合条件的问题</div></div>';



  } else {



    html += '<div class="sc-list">';



    list.forEach(function(r) {



      html += '<div class="card sc-card" onclick="Pages._supplyOpenDetail(\'' + r.id + '\')">';



      html += '<div class="sc-card-top"><span class="sc-source">' + Pages._supplyEsc(r.source) + '</span>';



      html += '<span class="sc-status ' + Pages._supplyStatusClass(r.status) + '">' + r.status + '</span></div>';



      if (r.product) html += '<div class="sc-product">' + Pages._supplyEsc(r.product) + '</div>';



      html += '<div class="sc-issue">' + Pages._supplyEsc(r.issue) + '</div>';



      html += '<div class="sc-card-bottom"><span class="sc-type-tag">' + Pages._supplyEsc(r.type || '未分类') + '</span><span class="sc-date-tag">' + Pages._supplyEsc(r.date || '') + '</span></div>';



      html += '</div>';



    });



    html += '</div>';



  }







  return html;



};







Pages._supplyRenderBoard = function(user) {



  var period = Pages._pdGet('supplyChain');
  var allRaw = Pages._bdFilterApply(App.getSupplyIssues() || []);
  var all = Pages._pdFilter(allRaw, function(r) { return r.date || ''; }, period);



  var total = all.length;



  var waitN = all.filter(function(r){ return r.status === '待处理'; }).length;



  var doingN = all.filter(function(r){ return r.status === '处理中'; }).length;



  var doneN = all.filter(function(r){ return r.status === '已闭环'; }).length;







  var cats = ['生产','采购','物流','净菜'];



  var catCount = {};



  cats.forEach(function(c){ catCount[c] = all.filter(function(r){ return r.category === c; }).length; });







  var typeCount = {};



  all.forEach(function(r) { if (r.type) typeCount[r.type] = (typeCount[r.type] || 0) + 1; });



  var typeArr = Object.keys(typeCount).map(function(k){ return { name: k, count: typeCount[k] }; }).sort(function(a,b){ return b.count - a.count; }).slice(0, 5);







  var srcCount = {};



  all.forEach(function(r) { if (r.source) srcCount[r.source] = (srcCount[r.source] || 0) + 1; });



  var srcArr = Object.keys(srcCount).map(function(k){ return { name: k, count: srcCount[k] }; }).sort(function(a,b){ return b.count - a.count; }).slice(0, 5);







  var days = [];



  var today = new Date();



  for (var i = 13; i >= 0; i--) {



    var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);



    var key = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');



    days.push({ key: key, count: 0 });



  }



  all.forEach(function(r) {



    if (!r.date) return;



    for (var j = 0; j < days.length; j++) {



      if (days[j].key === r.date) { days[j].count++; break; }



    }



  });



  var maxDay = 1;



  days.forEach(function(d){ if (d.count > maxDay) maxDay = d.count; });







  var html = '';



  html += Pages._bdFilterBarHtml();
  html += Pages._pdSegHtml('supplyChain', '#0ea5e9', false);



  html += '<div class="sc-head"><div class="sc-title">供应链问题看板' + Pages._pdChip('supplyChain') + '</div></div>';







  html += '<div class="sc-board-nums">';



  html += '<div class="sc-num-card sc-num-total"><span class="sc-num-big">' + total + '</span><span class="sc-num-label">' + Pages._pdStatLabel(period, '问题', '问题总数') + '</span></div>';



  html += '<div class="sc-num-card sc-num-wait"><span class="sc-num-big">' + waitN + '</span><span class="sc-num-label">待处理</span></div>';



  html += '<div class="sc-num-card sc-num-doing"><span class="sc-num-big">' + doingN + '</span><span class="sc-num-label">处理中</span></div>';



  html += '<div class="sc-num-card sc-num-done"><span class="sc-num-big">' + doneN + '</span><span class="sc-num-label">已闭环</span></div>';



  html += '</div>';







  html += '<div class="card sc-card"><div class="sc-card-title">各环节问题占比</div>';



  cats.forEach(function(c) {



    var n = catCount[c] || 0;



    var pct = total > 0 ? Math.round(n / total * 100) : 0;



    html += '<div class="sc-cat-row"><div class="sc-cat-line"><span class="sc-cat-name">' + c + '</span><span class="sc-cat-num">' + n + ' (' + pct + '%)</span></div>';



    html += '<div class="sc-bar"><div class="sc-bar-inner" style="width:' + pct + '%"></div></div></div>';



  });



  html += '</div>';







  html += '<div class="card sc-card"><div class="sc-card-title">高频问题类型 TOP5</div>';



  if (typeArr.length === 0) {



    html += '<div class="sc-empty">暂无数据</div>';



  } else {



    typeArr.forEach(function(t, idx) {



      var pct = total > 0 ? Math.round(t.count / total * 100) : 0;



      html += '<div class="sc-rank-row"><span class="sc-rank-idx">' + (idx+1) + '</span><span class="sc-rank-name">' + Pages._supplyEsc(t.name) + '</span><div class="sc-bar sc-bar-flex"><div class="sc-bar-inner sc-bar-type" style="width:' + pct + '%"></div></div><span class="sc-rank-num">' + t.count + '</span></div>';



    });



  }



  html += '</div>';







  html += '<div class="card sc-card"><div class="sc-card-title">反馈来源 TOP5</div>';



  if (srcArr.length === 0) {



    html += '<div class="sc-empty">暂无数据</div>';



  } else {



    srcArr.forEach(function(s, idx) {



      html += '<div class="sc-rank-row"><span class="sc-rank-idx">' + (idx+1) + '</span><span class="sc-rank-name">' + Pages._supplyEsc(s.name) + '</span><span class="sc-rank-num">' + s.count + ' 条</span></div>';



    });



  }



  html += '</div>';







  html += '<div class="card sc-card"><div class="sc-card-title">每日趋势（近14天）</div>';



  html += '<div class="sc-trend">';



  days.forEach(function(d) {



    var h = d.count > 0 ? Math.max(4, Math.round(d.count / maxDay * 60)) : 2;



    html += '<div class="sc-trend-col"><div class="sc-trend-bar" style="height:' + h + 'px" title="' + d.key + ' ' + d.count + '条">' + (d.count > 0 ? d.count : '') + '</div><div class="sc-trend-day">' + d.key.slice(8) + '</div></div>';



  });



  html += '</div>';



  html += '</div>';







  var pending = allRaw.filter(function(r){ return r.status === '待处理'; }).sort(function(a,b){ return (b.date||'') < (a.date||'') ? -1 : 1; }).slice(0, 5);



  html += '<div class="card sc-card"><div class="sc-card-title">最新待处理</div>';



  if (pending.length === 0) {



    html += '<div class="sc-empty">暂无待处理问题</div>';



  } else {



    pending.forEach(function(r) {



      html += '<div class="sc-pending-row" onclick="Pages._supplyOpenDetail(\'' + r.id + '\')">';



      html += '<span class="sc-pending-cat">' + r.category + '</span>';



      html += '<span class="sc-pending-txt">' + Pages._supplyEsc(r.issue) + '</span>';



      html += '<span class="sc-date-tag">' + Pages._supplyEsc(r.date || '') + '</span>';



      html += '</div>';



    });



  }



  html += '</div>';








  // v95: 逐店明细（谁家已闭环 / 谁家未闭环）
  html += Pages._bdPerStoreHtml('supplyChain', all, {
    title: '供应链 · 逐店闭环明细',
    color: '#10b981',
    nameFn: function(r) { return r.store || r.source || '未知门店'; },
    statusFn: function(r) { return r.status; },
    titleFn: function(r) { return (r.category ? r.category + ' · ' : '') + (r.issue || ''); },
    dateFn: function(r) { return r.date || ''; }
  });
  return html;



};







Pages._supplyOpenDetail = function(id) {



  var all = App.getSupplyIssues() || [];



  var r = null;



  for (var i = 0; i < all.length; i++) { if (all[i].id === id) { r = all[i]; break; } }



  if (!r) return;



  var html = '';



  html += '<div class="modal-header"><h3>问题详情</h3><span class="modal-close" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">&times;</span></div>';



  html += '<div class="sc-detail">';



  html += '<div class="sc-detail-row"><span class="sc-detail-label">环节</span><span class="sc-detail-val">' + r.category + '</span></div>';



  html += '<div class="sc-detail-row"><span class="sc-detail-label">反馈来源</span><span class="sc-detail-val">' + Pages._supplyEsc(r.source) + '</span></div>';



  html += '<div class="sc-detail-row"><span class="sc-detail-label">产品</span><span class="sc-detail-val">' + Pages._supplyEsc(r.product || '-') + '</span></div>';



  html += '<div class="sc-detail-row"><span class="sc-detail-label">日期</span><span class="sc-detail-val">' + Pages._supplyEsc(r.date || '-') + '</span></div>';



  html += '<div class="sc-detail-row"><span class="sc-detail-label">类型</span><span class="sc-detail-val"><span class="sc-type-tag">' + Pages._supplyEsc(r.type || '未分类') + '</span></span></div>';



  html += '<div class="sc-detail-block"><span class="sc-detail-label">问题描述</span><div class="sc-detail-issue">' + Pages._supplyEsc(r.issue) + '</div></div>';



  if (r.remark) html += '<div class="sc-detail-block"><span class="sc-detail-label">备注</span><div class="sc-detail-issue">' + Pages._supplyEsc(r.remark) + '</div></div>';



  html += '<div class="sc-detail-row"><span class="sc-detail-label">状态</span><span class="sc-status ' + Pages._supplyStatusClass(r.status) + '">' + r.status + '</span></div>';



  if (r.handler) html += '<div class="sc-detail-row"><span class="sc-detail-label">处理人</span><span class="sc-detail-val">' + Pages._supplyEsc(r.handler) + '</span></div>';



  if (r.result) html += '<div class="sc-detail-block"><span class="sc-detail-label">处理结果</span><div class="sc-detail-issue">' + Pages._supplyEsc(r.result) + '</div></div>';







  html += '<div class="sc-flow">';



  if (r.status === '待处理') {



    html += '<div class="sc-flow-form"><input class="form-input sc-input" id="sc-handler-' + id + '" placeholder="处理人姓名" value="' + Pages._supplyEsc(App.currentUser ? (App.currentUser.name || '') : '') + '"></div>';



    html += '<button class="btn sc-btn-main" onclick="Pages._supplyStart(\'' + id + '\')">开始处理</button>';



  } else if (r.status === '处理中') {



    html += '<div class="sc-flow-form"><input class="form-input sc-input" id="sc-handler-' + id + '" placeholder="处理人姓名" value="' + Pages._supplyEsc(r.handler || '') + '"></div>';



    html += '<div class="sc-flow-form"><textarea class="form-input sc-input sc-textarea" id="sc-result-' + id + '" placeholder="填写处理结果">' + Pages._supplyEsc(r.result || '') + '</textarea></div>';



    html += '<button class="btn sc-btn-done" onclick="Pages._supplyFinish(\'' + id + '\')">完成闭环</button>';



  } else {



    html += '<div class="sc-closed-tip">该问题已闭环，如需重新处理请上报新问题</div>';



  }



  html += '</div>';







  html += '<div style="margin-top:14px"><button class="btn btn-outline btn-sm" style="width:100%" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">关闭</button></div>';



  html += '</div>';







  document.querySelector('#modal-overlay .modal-box').innerHTML = html;



  document.getElementById('modal-overlay').classList.add('show');



};







Pages._supplyStart = function(id) {



  var all = App.getSupplyIssues() || [];



  var r = null;



  for (var i = 0; i < all.length; i++) { if (all[i].id === id) { r = all[i]; break; } }



  if (!r) return;



  var handler = document.getElementById('sc-handler-' + id) ? document.getElementById('sc-handler-' + id).value.trim() : '';



  r.status = '处理中';



  r.handler = handler || (App.currentUser ? (App.currentUser.name || '') : '');



  App.saveSupplyIssues(all);



  Pages._toast('已开始处理');



  Pages._supplyOpenDetail(id);



};







Pages._supplyFinish = function(id) {



  var all = App.getSupplyIssues() || [];



  var r = null;



  for (var i = 0; i < all.length; i++) { if (all[i].id === id) { r = all[i]; break; } }



  if (!r) return;



  var result = document.getElementById('sc-result-' + id) ? document.getElementById('sc-result-' + id).value.trim() : '';



  var handler = document.getElementById('sc-handler-' + id) ? document.getElementById('sc-handler-' + id).value.trim() : '';



  if (!result) {



    Pages._toast('请填写处理结果');



    return;



  }



  r.status = '已闭环';



  r.result = result;



  r.handler = handler || r.handler || (App.currentUser ? (App.currentUser.name || '') : '');



  r.closeDate = new Date().toISOString().slice(0, 10);



  App.saveSupplyIssues(all);



  Pages._toast('已闭环');



  Pages._supplyOpenDetail(id);



};







Pages._supplyOpenReport = function(tabId) {



  var cat = '';



  Pages._supplyTabs.forEach(function(t) { if (t.id === tabId) cat = t.category; });



  var html = '';



  html += '<div class="modal-header"><h3>上报问题</h3><span class="modal-close" onclick="document.getElementById(\'modal-overlay\').classList.remove(\'show\')">&times;</span></div>';



  html += '<div class="sc-report-form">';



  html += '<div class="sc-form-row"><label class="sc-form-label">环节</label><span class="sc-form-static">' + cat + '</span></div>';



  html += '<div class="sc-form-row"><label class="sc-form-label">反馈来源</label><input class="form-input sc-input" id="sc-r-source" placeholder="如：黄寺大街店 / 生产反馈"></div>';



  html += '<div class="sc-form-row"><label class="sc-form-label">产品</label><input class="form-input sc-input" id="sc-r-product" placeholder="如：小炒肉汁"></div>';



  html += '<div class="sc-form-row"><label class="sc-form-label">检查机会点</label><textarea class="form-input sc-input sc-textarea" id="sc-r-issue" placeholder="问题描述"></textarea></div>';



  html += '<div class="sc-form-row"><label class="sc-form-label">类型</label><input class="form-input sc-input" id="sc-r-type" placeholder="如：异物、少货、品质不佳"></div>';



  html += '<div class="sc-form-row"><label class="sc-form-label">备注</label><textarea class="form-input sc-input sc-textarea" id="sc-r-remark" placeholder="选填"></textarea></div>';



  html += '<button class="btn sc-btn-main" style="width:100%;margin-top:6px" onclick="Pages._supplyDoReport(\'' + cat + '\')">提交上报</button>';



  html += '</div>';



  document.querySelector('#modal-overlay .modal-box').innerHTML = html;



  document.getElementById('modal-overlay').classList.add('show');



};







Pages._supplyDoReport = function(cat) {



  var source = document.getElementById('sc-r-source') ? document.getElementById('sc-r-source').value.trim() : '';



  var product = document.getElementById('sc-r-product') ? document.getElementById('sc-r-product').value.trim() : '';



  var issue = document.getElementById('sc-r-issue') ? document.getElementById('sc-r-issue').value.trim() : '';



  var type = document.getElementById('sc-r-type') ? document.getElementById('sc-r-type').value.trim() : '';



  var remark = document.getElementById('sc-r-remark') ? document.getElementById('sc-r-remark').value.trim() : '';



  if (!source || !issue) {



    Pages._toast('请填写反馈来源和问题描述');



    return;



  }



  var all = App.getSupplyIssues() || [];



  var maxId = 0;



  all.forEach(function(r) {



    var n = parseInt(String(r.id).replace(/\D/g, ''), 10);



    if (!isNaN(n) && n > maxId) maxId = n;



  });



  var now = new Date();



  var dateStr = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');



  var item = {



    id: 'sp' + String(maxId + 1).padStart(4, '0'),



    category: cat,



    date: dateStr,



    source: source,



    product: product,



    issue: issue,



    type: type,



    remark: remark,



    status: '待处理',



    result: '',



    handler: ''



  };



  all.unshift(item);



  App.saveSupplyIssues(all);



  Pages._toast('上报成功');



  document.getElementById('modal-overlay').classList.remove('show');



  Pages.supplyChain();



};







Pages._toast = function(msg) {



  var t = document.getElementById('toast');



  if (!t) return;



  t.textContent = msg;



  t.classList.add('show');



  setTimeout(function() { t.classList.remove('show'); }, 2000);



};











/* ==================== 看板中心 · 差评看板 ==================== */



Pages._cType = function(c) {



  var t = (c.opportunity || '') + ' ' + (c.content || '');



  var rules = [



    ['服务态度', ['服务','态度','店员','员工','不理','冷漠','回应','语气']],



    ['出品/口味', ['咸','淡','味道','口味','好吃','难吃','菜','饭','汤','食材','变质','异味','口感','量少','不熟']],



    ['环境/卫生', ['卫生','干净','脏','油渍','餐具','桌面','地面','苍蝇','虫','头发']],



    ['出餐/配送', ['等','慢','上菜','外卖','漏送','打包','配送','迟到']]



  ];



  for (var i = 0; i < rules.length; i++) {



    for (var j = 0; j < rules[i][1].length; j++) {



      if (t.indexOf(rules[i][1][j]) >= 0) return rules[i][0];



    }



  }



  return '其他';



};







/* ===== 看板导出：全部历史数据 → Excel（多 sheet） ===== */
Pages._boardExportLabels = {
  dashboard: '看板中心', inspectionWorkbench: '稽核看板', complaintBoard: '差评看板',
  daily: '日报看板', penaltyBoard: '处罚看板', supplyChain: '供应链看板'
};
Pages._boardExportFields = {
  complaintBoard: {
    sheet: '差评',
    get: function() { return App.getComplaints() || []; },
    fields: [
      ['id','编号'], ['storeId','门店ID'], ['store','门店'], ['date','日期'], ['meal','餐段'],
      ['platform','平台'], ['content','反馈内容'], ['opportunity','机会点'],
      ['responsible','责任人'], ['responsibleTitle','责任人职级'], ['dutyManager','当班主管'],
      ['status','状态'], ['appealContent','申诉内容'], ['appealResult','申诉结果'],
      ['confirmStatus','确认状态'], ['confirmUserId','确认人ID'], ['confirmUserName','确认人'],
      ['confirmAt','确认时间'], ['confirmNote','确认备注']
    ]
  },
  penaltyBoard: {
    sheet: '处罚',
    get: function() { return App.getPenalties() || []; },
    fields: [
      ['id','编号'], ['storeId','门店ID'], ['store','门店'], ['region','区域'], ['district','行政区域'],
      ['manager','店长'], ['eventDate','事件日期'], ['event','事件'], ['category','类别'],
      ['level','级别'], ['source','来源'], ['inspector','稽核员'], ['personName','责任人'],
      ['personLevel','责任人职级'], ['personType','责任人类别'], ['penaltyPerson','处罚人'],
      ['penaltyManager','管理组处罚'], ['survey','调查'], ['suggestion','建议'],
      ['policyRef','制度依据'], ['dutyPerson','责任归属'], ['dutyManager','管理组责任'],
      ['dutyValue','责任金额'], ['dutyCoach','教练'], ['status','状态'],
      ['confirmStatus','确认状态'], ['confirmUserName','确认人'], ['confirmAt','确认时间'], ['confirmNote','确认备注']
    ]
  },
  supplyChain: {
    sheet: '供应链',
    get: function() { return App.getSupplyIssues() || []; },
    fields: [
      ['id','编号'], ['category','环节'], ['date','日期'], ['source','来源门店'],
      ['product','产品物料'], ['issue','问题描述'], ['type','问题类型'], ['remark','备注'],
      ['status','状态'], ['result','处理结果'], ['handler','处理人'], ['closeDate','闭环日期'],
      ['storeId','门店ID'], ['createdAt','创建时间']
    ]
  },
  daily: {
    sheet: '日报',
    get: function() {
      var out = [];
      (App.getDailyReports() || []).forEach(function(r) {
        (r.items || []).forEach(function(it) {
          out.push({ id: r.id, inspector: r.inspector, date: r.date, type: r.type,
                     store: it.store, score: it.score, findings: it.findings });
        });
      });
      return out;
    },
    fields: [
      ['id','报表编号'], ['inspector','稽核员'], ['date','日期'], ['type','类型'],
      ['store','门店'], ['score','得分'], ['findings','发现问题']
    ]
  },
  inspectionResults: {
    sheet: '稽核结果',
    get: function() { return App.getResults() || []; },
    fields: [
      ['id','编号'], ['store','门店'], ['storeId','门店ID'], ['inspector','稽核员'],
      ['date','日期'], ['score','得分'], ['maxScore','满分'], ['findings','发现问题'],
      ['archived','是否归档'], ['createdAt','创建时间']
    ]
  },
  inspectionIssues: {
    sheet: '整改问题',
    get: function() { return App.getIssues() || []; },
    fields: [
      ['id','编号'], ['resultId','关联结果'], ['store','门店'], ['storeId','门店ID'],
      ['category','类别'], ['description','描述'], ['score','扣分'], ['status','状态'],
      ['archived','是否归档'], ['createdAt','创建时间']
    ]
  }
};
Pages._boardExportDefs = function(boardId) {
  var F = Pages._boardExportFields;
  if (boardId === 'dashboard') return [F.complaintBoard, F.penaltyBoard, F.supplyChain, F.daily, F.inspectionResults, F.inspectionIssues];
  if (boardId === 'inspectionWorkbench') return [F.inspectionResults, F.inspectionIssues];
  return [F[boardId]].filter(Boolean);
};
Pages._boardExportXLS = function(boardId) {
  if (typeof XLSX === 'undefined') { App.toast('导出组件加载中，请稍后再试'); return; }
  var defs = Pages._boardExportDefs(boardId);
  if (!defs.length) { App.toast('该看板暂无导出定义'); return; }
  var storeMap = {};
  (App.getStores() || []).forEach(function(s) { if (s.id) storeMap[s.id] = s.name || ''; });
  var wb = XLSX.utils.book_new();
  var total = 0;
  var used = {};
  defs.forEach(function(def) {
    var list = def.get() || [];
    total += list.length;
    var rows = [def.fields.map(function(f) { return f[1]; })];
    list.forEach(function(r) {
      rows.push(def.fields.map(function(f) {
        var v = r[f[0]];
        if (f[0] === 'store' && !v && r.storeId) v = storeMap[r.storeId] || r.storeId;
        if (v === undefined || v === null) v = '';
        if (typeof v === 'object') { try { v = JSON.stringify(v); } catch (e) { v = ''; } }
        return v;
      }));
    });
    var name = def.sheet.replace(/[\\\/\?\*\[\]:]/g, '_').slice(0, 31);
    if (used[name]) { name = name.slice(0, 27) + '_' + (++used[name]); } else { used[name] = 1; }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  });
  var wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  var blob = new Blob([wbout], { type: 'application/octet-stream' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  var now = new Date();
  var label = Pages._boardExportLabels[boardId] || boardId;
  a.download = label + '_全部历史数据_' + now.getFullYear() + ('0' + (now.getMonth() + 1)).slice(-2) + ('0' + now.getDate()).slice(-2) + '.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(a.href); }, 1000);
  App.toast('已导出 ' + total + ' 条数据');
};
Pages._boardExportBtn = function(boardId) {
  return '<button type="button" class="bd-export-btn" onclick="Pages._boardExportXLS(\'' + boardId + '\')" title="导出该看板全部历史数据（Excel）">导出 Excel</button>';
};

Pages._bdTabs = function(activeId) {



  var tabs = [



    { id: 'dashboard', label: '看板中心' },



    { id: 'inspectionWorkbench', label: '稽核看板' },



    { id: 'complaintBoard', label: '差评看板' },



    { id: 'daily', label: '日报看板' },



    { id: 'penaltyBoard', label: '处罚看板' },



    { id: 'supplyChain', label: '供应链看板' }



  ];



  var html = '<div class="sub-tabbar bd-tabbar">';



  tabs.forEach(function(t) {



    html += '<div class="sub-tab-item' + (t.id === activeId ? ' active' : '') + '" onclick="Pages._gotoBoardTab(\'' + t.id + '\')">' + t.label + '</div>';



  });



  html += '</div>';

  html += '<div class="bd-export-bar">' + Pages._boardExportBtn(activeId) + '</div>';

  return html;



};








/* ===== v104: 区域教练按所属区域收口（通用辅助） ===== */
Pages._areaScope = function(user) {
  user = user || App.currentUser || {};
  var scoped = (user.role === '区域教练') && !!user.area;
  var all = App.getStores() || [];
  var byId = {}, byName = {}, ids = [], names = [];
  all.forEach(function(s) {
    if (!s) return;
    if (s.id) byId[s.id] = s;
    if (s.name) byName[s.name] = s;
  });
  if (!scoped) return { scoped: false, area: '', stores: all, storeIds: ids, storeNames: names, byId: byId, byName: byName };
  var list = all.filter(function(s) { return s && s.region === user.area; });
  list.forEach(function(s) {
    if (s.id) ids.push(s.id);
    if (s.name) names.push(s.name);
  });
  return { scoped: true, area: user.area, stores: list, storeIds: ids, storeNames: names, byId: byId, byName: byName };
};
Pages._recInArea = function(rec, scope) {
  scope = scope || Pages._areaScope();
  if (!scope || !scope.scoped) return true;
  if (!rec) return false;
  var id = rec.storeId || rec.store_id || '';
  if (id && scope.byId[id]) return scope.byId[id].region === scope.area;
  var nm = String(rec.store || rec.storeName || rec.store_name || rec.source || '').trim();
  if (!nm) return false;
  if (scope.byName[nm]) return scope.byName[nm].region === scope.area;
  for (var i = 0; i < scope.storeNames.length; i++) {
    if (nm.indexOf(scope.storeNames[i]) >= 0 || scope.storeNames[i].indexOf(nm) >= 0) return true;
  }
  return false;
};
Pages._areaStoreList = function(scope) {
  scope = scope || Pages._areaScope();
  return scope.scoped ? scope.stores : (App.getStores() || []);
};
/* ===== 看板区域/门店筛选（P1-02） ===== */
Pages._bdFilter = { region: '', stores: [] };
Pages._bdRegionOrder = ['经营一区','经营二区','经营三区','经营四区','经营五区','经营六区','经营七区','经营八区','经营九区','经营十区','训练店','上海'];
Pages._bdRegions = function() {
  var set = {}; var out = [];
  var _rs = Pages._areaScope();
  if (_rs.scoped) return [_rs.area];
  (App.getStores() || []).forEach(function(s) { if (s.region && !set[s.region]) { set[s.region] = 1; out.push(s.region); } });
  out.sort(function(a, b) {
    var ia = Pages._bdRegionOrder.indexOf(a), ib = Pages._bdRegionOrder.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b);
  });
  return out;
};
Pages._bdStoreMap = function() {
  var byId = {}, byName = {};
  (App.getStores() || []).forEach(function(s) {
    if (s.id) byId[s.id] = s;
    if (s.name) byName[s.name] = s;
  });
  return { byId: byId, byName: byName };
};
Pages._bdItemStore = function(r, map) {
  if (r.storeId && map.byId[r.storeId]) return map.byId[r.storeId].name;
  if (r.store) return r.store;
  if (r.source) return r.source;
  return '';
};
Pages._bdItemRegion = function(r, map) {
  if (r.region) return r.region;
  var name = Pages._bdItemStore(r, map);
  if (name && map.byName[name]) return map.byName[name].region || '';
  return '';
};
Pages._bdFilterApply = function(list) {
  var f = Pages._bdFilter;
  var _as = Pages._areaScope();
  var arr = list || [];
  /* v104: 区域教练仅可见本区域数据 */
  if (_as.scoped) arr = arr.filter(function(r) { return Pages._recInArea(r, _as); });
  if (!f.region && (!f.stores || !f.stores.length)) return arr;
  var map = Pages._bdStoreMap();
  return arr.filter(function(r) {
    if (f.region && Pages._bdItemRegion(r, map) !== f.region) return false;
    if (f.stores && f.stores.length && f.stores.indexOf(Pages._bdItemStore(r, map)) < 0) return false;
    return true;
  });
};
Pages._bdStoreList = function() {
  var f = Pages._bdFilter;
  var map = Pages._bdStoreMap();
  var names = Object.keys(map.byName).sort(function(a, b) { return a.localeCompare(b, 'zh'); });
  var _ss = Pages._areaScope();
  if (_ss.scoped) names = names.filter(function(n) { return (map.byName[n].region || '') === _ss.area; });
  if (!f.region) return names;
  return names.filter(function(n) { return (map.byName[n].region || '') === f.region; });
};
Pages._bdFilterBarHtml = function() {
  var f = Pages._bdFilter;
  var _bs = Pages._areaScope();
  if (_bs.scoped && f.region !== _bs.area) { f.region = _bs.area; f.stores = []; }
  var regions = Pages._bdRegions();
  var html = '<div class="bd-filter"><div class="bd-filter-row"><span class="bd-filter-label">区域</span>';
  html += '<select class="bd-filter-select" onchange="Pages._bdSetRegion(this.value)">';
  html += '<option value="">全部区域</option>';
  regions.forEach(function(r) { html += '<option value="' + r + '"' + (f.region === r ? ' selected' : '') + '>' + r + '</option>'; });
  html += '</select>';
  html += '<span class="bd-filter-label" style="margin-left:12px">门店</span>';
  html += '<div class="bd-filter-chips" id="bdFilterChips">';
  Pages._bdStoreList().forEach(function(n) {
    var on = f.stores.indexOf(n) >= 0;
    html += '<span class="bd-chip' + (on ? ' on' : '') + '" onclick="Pages._bdToggleStore(\'' + n.replace(/'/g, "\\'") + '\')">' + n + '</span>';
  });
  html += '</div>';
  if (f.region || f.stores.length) html += '<button class="bd-filter-clear" onclick="Pages._bdClearFilter()">清空筛选</button>';
  html += '</div></div>';
  return html;
};
Pages._bdSetRegion = function(v) {
  var _vs = Pages._areaScope();
  if (_vs.scoped) v = _vs.area;
  Pages._bdFilter.region = v;
  Pages._bdFilter.stores = [];
  Pages._bdRerenderBoard();
};
Pages._bdToggleStore = function(n) {
  var i = Pages._bdFilter.stores.indexOf(n);
  if (i >= 0) Pages._bdFilter.stores.splice(i, 1); else Pages._bdFilter.stores.push(n);
  Pages._bdRerenderBoard();
};
Pages._bdClearFilter = function() {
  Pages._bdFilter.region = '';
  Pages._bdFilter.stores = [];
  Pages._bdRerenderBoard();
};
Pages._bdRerenderBoard = function() {
  var h = location.hash || '';
  if (h.indexOf('complaintBoard') >= 0) Pages.complaintBoard();
  else if (h.indexOf('penaltyBoard') >= 0) Pages.penaltyBoard();
  else if (h.indexOf('supplyChain') >= 0) Pages.supplyChain();
};

/* ===== v94: 看板时间档位（今天/本月/今年/全部） ===== */
Pages._bdPeriod = { daily: 'today', complaintBoard: 'today', penaltyBoard: 'today', inspectionWorkbench: 'today', supplyChain: 'today' };
Pages._pdDate = function(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
Pages._pdToday = function() { return Pages._pdDate(new Date()); };
Pages._pdMonthKey = function() { return Pages._pdToday().substring(0, 7); };
Pages._pdYearKey = function() { return Pages._pdToday().substring(0, 4); };
Pages._pdLabel = function(period) { return ({ today: '今天', month: '本月', year: '今年', all: '全部' })[period] || '全部'; };
Pages._pdMatch = function(dateStr, period) {
  var ds = String(dateStr || '').substring(0, 10);
  if (period === 'today') return ds === Pages._pdToday();
  if (period === 'month') return ds.substring(0, 7) === Pages._pdMonthKey();
  if (period === 'year') return ds.substring(0, 4) === Pages._pdYearKey();
  return true;
};
Pages._pdFilter = function(list, dateFn, period) {
  var arr = list || [];
  if (!period || period === 'all') return arr;
  return arr.filter(function(r) { return Pages._pdMatch(dateFn ? dateFn(r) : (r && r.date), period); });
};
Pages._pdScope = function(period) {
  if (period === 'today') return Pages._pdToday() + ' 00:00 至今';
  if (period === 'month') return Pages._pdMonthKey().substring(0, 7) + '-01 至今';
  if (period === 'year') return Pages._pdYearKey() + '-01-01 至今';
  return '全部历史累计';
};
Pages._pdStatLabel = function(period, suffix, allSuffix) { return period === 'all' ? (allSuffix || ('累计' + suffix)) : (Pages._pdLabel(period) + suffix); };
Pages._pdGet = function(key) { return Pages._bdPeriod[key] || 'today'; };
Pages._pdSegHtml = function(key, color, dark) {
  var period = Pages._pdGet(key);
  var items = [['today', '今天'], ['month', '本月'], ['year', '今年'], ['all', '全部']];
  var html = '<div class="pd-seg' + (dark ? ' pd-seg-dark' : '') + '" style="--pd:' + (color || '#0ea5e9') + '">';
  items.forEach(function(it) {
    html += '<button type="button" class="pd-seg-btn' + (period === it[0] ? ' active' : '') + '" onclick="Pages._pdSetPeriod(\'' + key + '\',\'' + it[0] + '\')">' + it[1] + '</button>';
  });
  html += '<span class="pd-seg-scope">' + Pages._pdScope(period) + '</span>';
  html += '</div>';
  return html;
};
Pages._pdChip = function(key) { return '<span class="bd-scope-chip">' + Pages._pdLabel(Pages._pdGet(key)) + '</span>'; };
Pages._pdRerender = function(key) {
  if (key === 'daily') { Pages.daily(); return; }
  if (key === 'complaintBoard') { Pages.complaintBoard(); return; }
  if (key === 'penaltyBoard') { Pages.penaltyBoard(); return; }
  if (key === 'inspectionWorkbench') { Pages.inspectionWorkbench(); return; }
  if (key === 'supplyChain') { Pages.supplyChain(); return; }
  Pages.dashboard();
};
Pages._pdSetPeriod = function(key, period) {
  Pages._bdPeriod[key] = period;
  if (key === 'daily') Pages._dailyBoardPeriod = period;
  if (key === 'inspectionWorkbench') Pages._wbFilter.days = 0;
  Pages._pdRerender(key);
};

Pages._boardAcc = { complaintBoard: false, penaltyBoard: false };

Pages._bdMonths = function(records, dateKeyFn) {
  var months = [];
  var now = new Date();
  for (var i = 11; i >= 0; i--) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    months.push({ label: (d.getMonth() + 1) + '月', key: key, count: 0, amount: 0 });
  }
  var map = {};
  months.forEach(function(m){ map[m.key] = m; });
  records.forEach(function(r) {
    var k = (dateKeyFn(r) || '').substring(0, 7);
    if (map[k]) { map[k].count++; map[k].amount += Pages._pAmount(r); }
  });
  return months;
};

Pages._bdSegHtml = function(which, acc, color) {
  var onStyle = 'background:#fff;opacity:1;color:' + color;
  var offStyle = 'opacity:.8';
  return '<div style="display:flex;background:rgba(255,255,255,.28);border-radius:999px;padding:3px;flex:0 0 auto">' +
    '<span style="font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px;color:#fff;cursor:pointer;' + (acc ? offStyle : onStyle) + '" onclick="Pages._toggleBoardMode(\'' + which + '\')">本月</span>' +
    '<span style="font-size:12px;font-weight:800;padding:5px 12px;border-radius:999px;color:#fff;cursor:pointer;' + (acc ? onStyle : offStyle) + '" onclick="Pages._toggleBoardMode(\'' + which + '\')">累计</span></div>';
};

Pages._toggleBoardMode = function(which) {
  Pages._boardAcc[which] = !Pages._boardAcc[which];
  if (which === 'complaintBoard') Pages.complaintBoard();
  else Pages.penaltyBoard();
};

Pages._bdDays = function(records, dateKeyFn) {



  // 最近 10 天（含今日）



  var days = [];



  var now = new Date();



  for (var i = 9; i >= 0; i--) {



    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);



    days.push({ label: String(d.getDate()), key: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), count: 0, amount: 0 });



  }



  var map = {};



  days.forEach(function(dd){ map[dd.key] = dd; });



  records.forEach(function(r) {



    var k = dateKeyFn(r);



    if (map[k]) { map[k].count++; map[k].amount += Pages._pAmount(r); }



  });



  return days;



};







Pages._bdTrendHtml = function(days, color, valFn, valSuffix) {



  var max = 1;



  days.forEach(function(d){ var v = valFn(d); if (v > max) max = v; });



  var html = '<div class="bd-trend">';



  days.forEach(function(d) {



    var v = valFn(d);



    var h = Math.max(8, Math.round(v / max * 100));



    html += '<div class="bd-trend-col"><div class="bd-trend-bar-wrap"><div class="bd-trend-bar" style="height:' + h + '%;background:' + color + '"></div></div><div class="bd-trend-val">' + v + (valSuffix || '') + '</div><div class="bd-trend-label">' + d.label + '</div></div>';



  });



  html += '</div>';



  return html;



};







Pages._bdRankHtml = function(rows, color) {



  var medals = ['&#129351;', '&#129352;', '&#129353;'];



  var html = '<div class="bd-rank">';



  rows.forEach(function(r, i) {



    html += '<div class="bd-rank-row"><span class="bd-rank-idx" style="background:' + (i < 3 ? color + '1a' : '#f1f5f9') + ';color:' + (i < 3 ? color : '#94a3b8') + '">' + (i < 3 ? medals[i] : (i + 1)) + '</span><span class="bd-rank-name">' + r.name + '</span><span class="bd-rank-val" style="color:' + color + '">' + r.val + '</span></div>';



  });



  html += '</div>';



  return html;



};







Pages._bdTypeHtml = function(rows, color, valKey) {



  var total = 0;



  rows.forEach(function(r){ total += r.count; });



  if (total === 0) total = 1;



  var html = '<div class="bd-type">';



  rows.forEach(function(r) {



    var w = Math.max(6, Math.round(r.count / total * 100));



    html += '<div class="bd-type-row"><div class="bd-type-name">' + r.name + '</div><div class="bd-type-track"><div class="bd-type-fill" style="width:' + w + '%;background:' + color + '"></div></div><div class="bd-type-val">' + (valKey === 'amount' ? r.count + '笔 · ¥' + r.amount.toLocaleString() : r.count + '条') + '</div></div>';



  });



  html += '</div>';



  return html;



};







Pages._pAmount = function(p) {



  if (!p) return 0;



  var num = function(v) {



    if (typeof v === 'number') return v;



    if (typeof v === 'string') {



      var n = parseFloat(v.replace(/[^\d.]/g, ''));



      return isNaN(n) ? 0 : n;



    }



    return 0;



  };



  if (p.dutyValue !== '' && p.dutyValue !== undefined && p.dutyValue !== null) {



    var dv = num(p.dutyValue);



    if (dv > 0) return dv;



  }



  return num(p.penaltyPerson) + num(p.penaltyManager);



};







Pages.complaintBoard = function() {

  var el = document.getElementById('page-complaintBoard');

  if (!el) return;

  var user = App.currentUser;

  if (!user) return;

  if (!App.Permissions.canAccess(user.role, 'dashboard')) {

    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';

    return;

  }

  el.innerHTML = Pages._bdTabs('complaintBoard') + Pages._complaintBoardHtml();

};



Pages._complaintBoardHtml = function() {
  var complaints = Pages._bdFilterApply(App.getComplaints() || []);
  var period = Pages._pdGet('complaintBoard');
  var now = new Date();
  var curMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  var month = Pages._pdFilter(complaints, function(c){ return c.date || ''; }, period);
  var pending = month.filter(function(c){ return c.status === '待处理'; });
  var handled = month.filter(function(c){ return c.status !== '待处理'; });
  var rate = month.length ? Math.round(handled.length / month.length * 100) : 0;
  var days = (period === 'year' || period === 'all') ? Pages._bdMonths(month, function(c){ return c.date || ''; }) : Pages._bdDays(month, function(c){ return c.date || ''; });
  var storeCount = {};
  month.forEach(function(c){ storeCount[c.store] = (storeCount[c.store] || 0) + 1; });
  var storeRank = Object.keys(storeCount).map(function(k){ return { name: k, val: storeCount[k] + '条' }; }).sort(function(a, b){ return b.val.localeCompare(a.val) || b.val.length - a.val.length; }).slice(0, 5);
  var typeCount = {};
  month.forEach(function(c){ var t = Pages._cType(c); typeCount[t] = (typeCount[t] || 0) + 1; });
  var typeRows = Object.keys(typeCount).map(function(k){ return { name: k, count: typeCount[k] }; }).sort(function(a, b){ return b.count - a.count; });
  var latest = month.filter(function(c){ return c.status === '待处理'; }).sort(function(a, b){ return (b.date || '').localeCompare(a.date || ''); }).slice(0, 5);
  var segHtml = '';
  var html = '';
  html += Pages._bdTabs('complaintBoard');
  html += Pages._bdFilterBarHtml();
  html += Pages._pdSegHtml('complaintBoard', '#e0342c', false);
  html += '<div class="bd-wrap"><div class="bd-head" style="background:linear-gradient(135deg,#e0342c,#f87171)">';
  html += '<div class="bd-head-left"><div class="bd-title">差评看板' + Pages._pdChip('complaintBoard') + '</div><div class="bd-date">' + (period === 'all' ? '全部历史 · 含已闭环' : Pages._pdScope(period) + ' · 已闭环') + '</div></div>';
  html += '<div style="display:flex;align-items:center;gap:8px">' + segHtml + '<button class="bd-back" onclick="location.hash=\'#dashboard\'">看板中心</button></div></div>';
  html += '<div class="bd-stats">';
  html += '<div class="bd-stat" style="--bd:#e0342c"><div class="bd-stat-num">' + month.length + '</div><div class="bd-stat-label">' + Pages._pdStatLabel(period, '差评', '累计差评') + '</div></div>';
  html += '<div class="bd-stat" style="--bd:#f59e0b"><div class="bd-stat-num">' + pending.length + '</div><div class="bd-stat-label">待审核</div></div>';
  html += '<div class="bd-stat" style="--bd:#10b981"><div class="bd-stat-num">' + rate + '%</div><div class="bd-stat-label">' + (period === 'all' ? '历史处理率' : '处理率') + '</div></div>';
  html += '</div>';
  html += '<div class="bd-card"><div class="bd-card-title">' + ((period === 'year' || period === 'all') ? '近12个月差评趋势' : '近10天差评趋势') + '</div>' + Pages._bdTrendHtml(days, '#e0342c', function(d){ return d.count; }, '') + '</div>';
  html += '<div class="bd-card"><div class="bd-card-title">差评门店 TOP5</div><div style="padding:12px 16px" onclick="location.hash=\'#complaint\'">' + Pages._bdRankHtml(storeRank, '#e0342c') + '</div></div>';
  html += '<div class="bd-card"><div class="bd-card-title">差评类型分布</div><div style="padding:12px 16px">' + Pages._bdTypeHtml(typeRows, '#e0342c', 'count') + '</div></div>';
  html += '<div class="bd-card"><div class="bd-card-title">最新待审核差评</div><div class="bd-list">';
  if (latest.length === 0) {
    html += '<div class="bd-empty">' + '暂无待审核差评' + '</div>';
  }
  latest.forEach(function(c) {
    html += '<div class="bd-item" onclick="Pages.showComplaintDetail(\'' + c.id + '\')"><div class="bd-item-top"><span class="bd-item-title">' + c.store + ' · ' + c.meal + '</span><span class="bd-tag bd-tag-red">' + c.status + '</span></div><div class="bd-item-sub">' + (c.date || '') + ' · ' + (c.content || '') + '</div></div>';
  });
  html += '</div></div></div>';

  // v95: 逐店明细（谁家已闭环 / 谁家未闭环）
  html += Pages._bdPerStoreHtml('complaintBoard', month, {
    title: '差评 · 逐店闭环明细',
    color: '#e0342c',
    nameFn: function(c) { return c.store || '未知门店'; },
    statusFn: function(c) { return c.status; },
    titleFn: function(c) { return (c.meal ? c.meal + ' · ' : '') + (c.content || ''); },
    dateFn: function(c) { return c.date || ''; }
  });
  return html;
};







Pages.penaltyBoard = function() {

  var el = document.getElementById('page-penaltyBoard');

  if (!el) return;

  var user = App.currentUser;

  if (!user) return;

  if (!App.Permissions.canAccess(user.role, 'dashboard')) {

    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';

    return;

  }

  el.innerHTML = Pages._bdTabs('penaltyBoard') + Pages._penaltyBoardHtml();

};



Pages._penaltyBoardHtml = function() {
  var penalties = Pages._bdFilterApply(App.getPenalties() || []);
  var period = Pages._pdGet('penaltyBoard');
  var now = new Date();
  var curMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  var month = Pages._pdFilter(penalties, function(p){ return p.eventDate || ''; }, period);
  var totalAmount = 0;
  month.forEach(function(p){ totalAmount += Pages._pAmount(p); });
  var pendingFill = month.filter(function(p){ return p.status === '待补填'; });
  var days = (period === 'year' || period === 'all') ? Pages._bdMonths(month, function(p){ return p.eventDate || ''; }) : Pages._bdDays(month, function(p){ return p.eventDate || ''; });
  var typeRows = {};
  month.forEach(function(p) {
    var k = p.category || '其他';
    if (!typeRows[k]) typeRows[k] = { count: 0, amount: 0 };
    typeRows[k].count++;
    typeRows[k].amount += Pages._pAmount(p);
  });
  var typeList = Object.keys(typeRows).map(function(k){ return { name: k, count: typeRows[k].count, amount: typeRows[k].amount }; }).sort(function(a, b){ return b.count - a.count; });
  var storeRows = {};
  month.forEach(function(p) {
    var k = p.store || '未知门店';
    if (!storeRows[k]) storeRows[k] = { count: 0, amount: 0 };
    storeRows[k].count++;
    storeRows[k].amount += Pages._pAmount(p);
  });
  var storeRank = Object.keys(storeRows).map(function(k){ return { name: k, val: storeRows[k].count + '笔 · ¥' + storeRows[k].amount.toLocaleString() }; }).sort(function(a, b){ return b.val.length - a.val.length || b.val.localeCompare(a.val); }).slice(0, 5);
  var latest = month.slice().sort(function(a, b){ return (b.eventDate || '').localeCompare(a.eventDate || ''); }).slice(0, 5);
  var segHtml = '';
  var html = '';
  html += Pages._bdTabs('penaltyBoard');
  html += Pages._bdFilterBarHtml();
  html += Pages._pdSegHtml('penaltyBoard', '#7c3aed', false);
  html += '<div class="bd-wrap"><div class="bd-head" style="background:linear-gradient(135deg,#7c3aed,#a78bfa)">';
  html += '<div class="bd-head-left"><div class="bd-title">处罚看板' + Pages._pdChip('penaltyBoard') + '</div><div class="bd-date">' + (period === 'all' ? '全部历史' : Pages._pdScope(period)) + '</div></div>';
  html += '<div style="display:flex;align-items:center;gap:8px">' + segHtml + '<button class="bd-back" onclick="location.hash=\'#dashboard\'">看板中心</button></div></div>';
  html += '<div class="bd-stats">';
  html += '<div class="bd-stat" style="--bd:#7c3aed"><div class="bd-stat-num">' + month.length + '</div><div class="bd-stat-label">' + Pages._pdStatLabel(period, '处罚', '累计笔数') + '</div></div>';
  html += '<div class="bd-stat" style="--bd:#8b5cf6"><div class="bd-stat-num">¥' + totalAmount.toLocaleString() + '</div><div class="bd-stat-label">' + Pages._pdStatLabel(period, '处罚金额', '累计金额') + '</div></div>';
  html += '<div class="bd-stat" style="--bd:#f59e0b"><div class="bd-stat-num">' + pendingFill.length + '</div><div class="bd-stat-label">待补填</div></div>';
  html += '</div>';
  html += '<div class="bd-card"><div class="bd-card-title">处罚类型分布（含金额）</div><div style="padding:12px 16px">' + Pages._bdTypeHtml(typeList, '#7c3aed', 'amount') + '</div></div>';
  html += '<div class="bd-card"><div class="bd-card-title">处罚门店 TOP5</div><div style="padding:12px 16px" onclick="location.hash=\'#penalty\'">' + Pages._bdRankHtml(storeRank, '#7c3aed') + '</div></div>';
  html += '<div class="bd-card"><div class="bd-card-title">' + ((period === 'year' || period === 'all') ? '近12个月处罚金额趋势' : '近10天处罚金额趋势') + '</div>' + Pages._bdTrendHtml(days, '#8b5cf6', function(d){ return Math.round(d.amount); }, '') + '</div>';
  html += '<div class="bd-card"><div class="bd-card-title">最新处罚记录</div><div class="bd-list">';
  if (latest.length === 0) {
    html += '<div class="bd-empty">' + '暂无处罚记录' + '</div>';
  }
  latest.forEach(function(p) {
    var cls = p.status === '已闭环' ? 'bd-tag-green' : (p.status === '超时' ? 'bd-tag-red' : 'bd-tag-amber');
    html += '<div class="bd-item" onclick="Pages.showPenaltyDetail(\'' + p.id + '\')"><div class="bd-item-top"><span class="bd-item-title">' + p.store + ' · ' + (p.category || '') + '</span><span class="bd-tag ' + cls + '">' + p.status + '</span></div><div class="bd-item-sub">' + (p.eventDate || '') + ' · ' + (p.event || '') + '</div></div>';
  });
  html += '</div></div></div>';

  // v95: 逐店明细（谁家已闭环 / 谁家未闭环）
  html += Pages._bdPerStoreHtml('penaltyBoard', month, {
    title: '处罚 · 逐店闭环明细',
    color: '#7c3aed',
    nameFn: function(p) { return p.store || '未知门店'; },
    statusFn: function(p) { return p.status; },
    titleFn: function(p) { var a = Pages._pAmount(p); return (p.category || '') + ' · ' + (p.event || '') + (a ? '（¥' + a + '）' : ''); },
    dateFn: function(p) { return p.eventDate || ''; }
  });
  return html;
};







Pages.taskBoard = function() {

  var el = document.getElementById('page-taskBoard');

  if (!el) return;

  var user = App.currentUser;

  if (!user) return;

  if (!App.Permissions.canAccess(user.role, 'task') && !App.Permissions.canAccess(user.role, 'dashboard')) {

    el.innerHTML = '<div class="empty-state"><div class="empty-icon">&#128683;</div><div>当前角色无权限访问此页面</div></div>';

    return;

  }

  el.innerHTML = Pages._taskBoardHtml();

};



Pages._taskBoardHtml = function() {
var tasks = Pages._rectTasks();



  var done = tasks.filter(function(t){ return t.status === '已完成'; });



  var doing = tasks.filter(function(t){ return t.status === '进行中'; });



  var todo = tasks.filter(function(t){ return t.status === '待办'; });



  var rate = tasks.length ? Math.round(done.length / tasks.length * 100) : 0;







  var statusRows = [



    { name: '已完成', count: done.length },



    { name: '进行中', count: doing.length },



    { name: '待办', count: todo.length }



  ];



  var storeRows = {};



  tasks.forEach(function(t) {



    var k = t.store || '未分配';



    if (!storeRows[k]) storeRows[k] = { count: 0, done: 0 };



    storeRows[k].count++;



    if (t.status === '已完成') storeRows[k].done++;



  });



  var storeRank = Object.keys(storeRows).map(function(k){ return { name: k, val: storeRows[k].done + '/' + storeRows[k].count + ' 完成' }; }).sort(function(a, b){ return b.val.localeCompare(a.val); }).slice(0, 5);







  var today = new Date();



  var todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');



  var upcoming = tasks.filter(function(t){ return t.status !== '已完成' && (t.dueDate || '') >= todayStr; }).sort(function(a, b){ return (a.dueDate || '').localeCompare(b.dueDate || ''); }).slice(0, 5);







  var html = '';



  html += '<div class="bd-wrap"><div class="bd-head" style="background:linear-gradient(135deg,#059669,#34d399)">';



  html += '<div class="bd-head-left"><div class="bd-title">任务看板</div><div class="bd-date">' + todayStr + '</div></div>';



  html += '<button class="bd-back" onclick="location.hash=\'#task\'">任务列表</button></div>';



  html += '<div class="bd-stats">';



  html += '<div class="bd-stat" style="--bd:#059669"><div class="bd-stat-num">' + tasks.length + '</div><div class="bd-stat-label">任务总数</div></div>';



  html += '<div class="bd-stat" style="--bd:#f59e0b"><div class="bd-stat-num">' + doing.length + '</div><div class="bd-stat-label">进行中</div></div>';



  html += '<div class="bd-stat" style="--bd:#10b981"><div class="bd-stat-num">' + rate + '%</div><div class="bd-stat-label">完成率</div></div>';



  html += '</div>';



  html += '<div class="bd-card"><div class="bd-card-title">任务状态分布</div><div style="padding:12px 16px">' + Pages._bdTypeHtml(statusRows, '#059669', 'count') + '</div></div>';



  html += '<div class="bd-card"><div class="bd-card-title">各门店任务量排行</div><div style="padding:12px 16px">' + Pages._bdRankHtml(storeRank, '#059669') + '</div></div>';



  html += '<div class="bd-card"><div class="bd-card-title">即将到期任务</div><div class="bd-list">';



  if (upcoming.length === 0) {



    html += '<div class="bd-empty">暂无即将到期任务</div>';



  }



  upcoming.forEach(function(t) {



    html += '<div class="bd-item" onclick="Pages.showTaskDetail(\'' + t.id + '\')"><div class="bd-item-top"><span class="bd-item-title">' + (t.store ? '[' + t.store + '] ' : '') + t.title + '</span><span class="bd-tag bd-tag-amber">' + t.status + '</span></div><div class="bd-item-sub">' + t.person + ' · 截止 ' + t.dueDate + (t.priority === '高' ? ' · <span style="color:#e0342c">高优先级</span>' : '') + '</div></div>';



  });



  html += '</div></div></div>';







  return html;



};







/* P1-04: 离线整改队列自动重传触发 */
document.addEventListener('DOMContentLoaded', function() {
  if (window.addEventListener) {
    window.addEventListener('online', function() { Pages._corrQueueFlush(); });
    window.addEventListener('pageshow', function() { setTimeout(function() { Pages._corrQueueFlush(); }, 1500); });
  }
  setTimeout(function() { Pages._corrQueueFlush(); }, 3000);
});

/* ==================== 安装到桌面引导卡片（PWA） ==================== */
/* ===== v95: 逐店明细通用组件（五大看板共用） ===== */
Pages._bdOnlyOpen = { inspection: false, complaintBoard: false, daily: false, penaltyBoard: false, supplyChain: false };
Pages._bdPsdCache = {};
Pages._bdClosedWords = ['已闭环', '已整改', '已完成', '已处理', '已审核', '已通过', '已关闭', '已归档', '已验收', '已解决'];
Pages._bdIsClosed = function(s) { return Pages._bdClosedWords.indexOf(String(s == null ? '' : s).trim()) >= 0; };
Pages._bdEsc = function(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
};
Pages._bdToggleOnlyOpen = function(key) {
  Pages._bdOnlyOpen[key] = !Pages._bdOnlyOpen[key];
  Pages._bdRerenderBoardByKey(key);
};
Pages._bdRerenderBoardByKey = function(key) {
  if (key === 'inspection') Pages.inspectionWorkbench();
  else if (key === 'daily') Pages.daily();
  else if (key === 'complaintBoard') Pages.complaintBoard();
  else if (key === 'penaltyBoard') Pages.penaltyBoard();
  else if (key === 'supplyChain') Pages.supplyChain();
};

/* 逐店明细卡片：records 为原始记录数组，按门店聚合出「数量 / 已闭环 / 未闭环」 */
Pages._bdPerStoreHtml = function(key, records, opts) {
  opts = opts || {};
  var list = records || [];
  var bag = {}, order = [];
  list.forEach(function(r) {
    var nm = opts.nameFn ? opts.nameFn(r) : '';
    nm = String(nm == null ? '' : nm).trim() || '未标注门店';
    var st = opts.statusFn ? opts.statusFn(r) : (r && r.status);
    if (!bag[nm]) { bag[nm] = { name: nm, total: 0, open: 0, closed: 0, items: [] }; order.push(nm); }
    var g = bag[nm];
    g.total++;
    if (Pages._bdIsClosed(st)) g.closed++; else g.open++;
    g.items.push({
      title: (opts.titleFn ? opts.titleFn(r) : '') || '',
      status: st == null || st === '' ? '未闭环' : String(st),
      date: (opts.dateFn ? opts.dateFn(r) : ((r && (r.date || r.eventDate)) || '')) || ''
    });
  });
  var rows = order.map(function(n) { return bag[n]; });
  var openStores = 0, openTotal = 0, closedTotal = 0;
  rows.forEach(function(g) { if (g.open > 0) openStores++; openTotal += g.open; closedTotal += g.closed; });
  var onlyOpen = !!Pages._bdOnlyOpen[key];
  var shown = rows.filter(function(g) { return !onlyOpen || g.open > 0; });
  shown.sort(function(a, b) {
    if (b.open !== a.open) return b.open - a.open;
    if (b.total !== a.total) return b.total - a.total;
    return String(a.name).localeCompare(String(b.name), 'zh');
  });
  Pages._bdPsdCache[key] = rows;

  var color = opts.color || '#0ea5e9';
  var html = '<div class="bd-card psd-card" style="--psd:' + color + '">';
  html += '<div class="psd-head">';
  html += '<div class="psd-title">' + (opts.title || '逐店明细');
  html += '<span class="psd-sub">共 ' + rows.length + ' 家门店 · 未闭环 ' + openStores + ' 家 / ' + openTotal + ' 项 · 已闭环 ' + closedTotal + ' 项</span></div>';
  html += '<button class="psd-toggle' + (onlyOpen ? ' on' : '') + '" onclick="Pages._bdToggleOnlyOpen(\'' + key + '\')">' + (onlyOpen ? '显示全部' : '只看未闭环') + '</button>';
  html += '</div>';
  html += '<div class="psd-note">排序规则：未闭环数量由多到少；点门店行可查看该店全部明细。</div>';
  if (shown.length === 0) {
    html += '<div class="bd-empty" style="padding:14px 16px">' + (rows.length === 0 ? '暂无明细数据' : '当前筛选下没有未闭环门店') + '</div>';
  } else {
    html += '<div class="psd-list">';
    shown.forEach(function(g) {
      var i = rows.indexOf(g);
      var pct = g.total ? Math.round(g.closed / g.total * 100) : 0;
      html += '<div class="psd-row" onclick="Pages._bdOpenStoreItems(\'' + key + '\',' + i + ')">';
      html += '<div class="psd-line"><span class="psd-name">' + Pages._bdEsc(g.name) + '</span>';
      if (g.open > 0) html += '<span class="psd-badge psd-open">未闭环 ' + g.open + '</span>';
      else html += '<span class="psd-badge psd-done">已闭环</span>';
      html += '<span class="psd-num">共 ' + g.total + ' 项</span></div>';
      html += '<div class="psd-bar"><span style="width:' + pct + '%"></span></div>';
      html += '<div class="psd-meta">已闭环 ' + g.closed + ' · 未闭环 ' + g.open + ' · 闭环率 ' + pct + '%</div>';
      html += '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
};

/* 门店明细弹窗 */
Pages._bdOpenStoreItems = function(key, idx) {
  var rows = Pages._bdPsdCache[key] || [];
  var g = rows[idx];
  if (!g) return;
  var items = g.items.slice();
  items.sort(function(a, b) { return String(b.date).localeCompare(String(a.date)); });
  var html = '<div class="modal-box psd-modal">';
  html += '<div class="modal-title">' + Pages._bdEsc(g.name) + '<span class="psd-modal-sub">共 ' + g.total + ' 项 · 已闭环 ' + g.closed + ' · 未闭环 ' + g.open + '</span></div>';
  html += '<div class="psd-modal-body">';
  items.forEach(function(it) {
    var closed = Pages._bdIsClosed(it.status);
    html += '<div class="psd-mi">';
    html += '<div class="psd-mi-top"><span class="psd-tag ' + (closed ? 'psd-done' : 'psd-open') + '">' + Pages._bdEsc(it.status) + '</span><span class="psd-mi-date">' + Pages._bdEsc(it.date) + '</span></div>';
    if (it.title) html += '<div class="psd-mi-txt">' + Pages._bdEsc(it.title) + '</div>';
    html += '</div>';
  });
  if (items.length === 0) html += '<div class="bd-empty">暂无明细</div>';
  html += '</div>';
  html += '<div class="psd-modal-foot"><button class="btn btn-primary" onclick="Pages._closeModal()">关闭</button></div>';
  html += '</div>';
  Pages._openModalHtml(html);
};

/* 安装卡片在点击「安装」后按环境刷新 */
Pages.refreshInstallCard = function() {
  var old = document.getElementById('ic-card');
  var oldMini = document.getElementById('ic-mini');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  if (oldMini && oldMini.parentNode) oldMini.parentNode.removeChild(oldMini);
  var html = Pages._installCardHtml();
  if (!html) return;
  var wrap = document.getElementById('page-home') || document.body;
  var box = document.createElement('div');
  box.innerHTML = html;
  var node = box.firstChild;
  if (node) wrap.appendChild(node);
};

/* ==================== 安装到桌面引导卡片（PWA） ==================== */
Pages._installCardHtml = function() {
  var ic = window.Installer;
  if (!ic || !ic.shouldShow()) { return ''; }
  if (ic.dismissed && ic.dismissed()) {
    return '<div class="ic-mini" id="ic-mini" onclick="window.Installer.trigger()">'
      + '<span class="ic-mini-ico">\uD83D\uDCF2</span><span>安装到桌面</span>'
      + '<span class="ic-mini-go">立即安装 &#8250;</span></div>';
  }
  return '<div class="ic-card" id="ic-card">'
    + '<div class="ic-icon">\uD83D\uDCF2</div>'
    + '<div class="ic-main">'
    + '<div class="ic-title">安装到桌面，像 App 一样用</div>'
    + '<div class="ic-sub">' + (ic.hintText ? ic.hintText() : '全屏打开，启动更快') + '</div>'
    + '</div>'
    + '<button class="ic-btn" onclick="window.Installer.trigger()">安装</button>'
    + '<span class="ic-close" onclick="window.Installer.dismiss()">\u2715</span>'
    + '</div>';
};


/* =====================================================================
   v109 新增：责任人确认（处罚 / 差评）
   —— 待办口径：confirmStatus 缺失或 pending 的记录
   —— 店长处理：confirmed（确认无误 / 修改后确认）、disputed（有异议退回稽核）
   —— 区域经理视角：users.region 识别，仅本区域；无店长门店由区域经理兜底承接
   ===================================================================== */
Pages.RC = {
  /* ---- 基础口径 ---- */
  statusOf: function(rec) {
    var s = rec ? rec.confirmStatus : '';
    if (s === 'confirmed' || s === 'disputed') return s;
    return 'pending';
  },
  statusLabel: function(s) {
    if (s === 'confirmed') return '已确认';
    if (s === 'disputed') return '有异议';
    return '待确认';
  },
  statusPill: function(s) {
    if (s === 'confirmed') return 'rc-pill-green';
    if (s === 'disputed') return 'rc-pill-red';
    return 'rc-pill-amber';
  },
  kindLabel: function(kind) { return kind === 'complaint' ? '差评' : '处罚'; },
  kindClass: function(kind) { return kind === 'complaint' ? 'rc-kind-complaint' : 'rc-kind-penalty'; },
  srcOf: function(kind) { return (kind === 'complaint' ? App.getComplaints() : App.getPenalties()) || []; },
  find: function(kind, id) {
    var list = Pages.RC.srcOf(kind);
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return null;
  },
  /* ---- 统一「确认条目」结构 ---- */
  entry: function(kind, rec) {
    var base = {
      kind: kind, id: rec.id, storeId: rec.storeId || '', store: rec.store || '',
      status: Pages.RC.statusOf(rec),
      preset: '', presetTitle: '', title: '', meta: '', date: '', recorder: '',
      confirmUserName: rec.confirmUserName || '', confirmAt: rec.confirmAt || '', confirmNote: rec.confirmNote || ''
    };
    if (kind === 'complaint') {
      base.title = rec.content ? ('点评：' + rec.content) : '差评记录';
      base.meta = [rec.platform || '差评', rec.responsibleTitle || ''].filter(Boolean).join(' · ');
      base.date = rec.date || rec.eventDate || '';
      base.recorder = rec.recorder || rec.inspector || rec.creator || '';
      base.preset = rec.responsible || '';
      base.presetTitle = rec.responsibleTitle || '';
    } else {
      base.title = rec.event || '处罚记录';
      base.meta = [rec.category || '', rec.level || ''].filter(Boolean).join(' · ');
      base.date = rec.eventDate || rec.date || '';
      base.recorder = rec.recorder || rec.inspector || rec.creator || '';
      base.preset = rec.dutyPerson || '';
      base.presetTitle = rec.personLevel || rec.personType || '';
    }
    return base;
  },
  sortEntries: function(list) {
    return list.sort(function(a, b) {
      var pa = a.status === 'pending' ? 0 : 1, pb = b.status === 'pending' ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
  },
  entriesOfStore: function(storeId) {
    var out = [];
    Pages.RC.srcOf('penalty').forEach(function(r) { if (r && r.storeId === storeId) out.push(Pages.RC.entry('penalty', r)); });
    Pages.RC.srcOf('complaint').forEach(function(r) { if (r && r.storeId === storeId) out.push(Pages.RC.entry('complaint', r)); });
    return Pages.RC.sortEntries(out);
  },
  pendingOfStore: function(storeId) {
    return Pages.RC.entriesOfStore(storeId).filter(function(e) { return e.status === 'pending'; });
  },
  /* ---- 门店维度统计 ---- */
  storeStat: function(storeId) {
    var list = Pages.RC.entriesOfStore(storeId);
    var done = 0, pending = 0;
    list.forEach(function(e) { if (e.status === 'pending') pending++; else done++; });
    var level = 'none';
    if (list.length) level = (pending === 0) ? 'green' : (done === 0 ? 'red' : 'amber');
    return { total: list.length, done: done, pending: pending, level: level };
  },
  /* ---- 区域维度 ---- */
  storesOfRegion: function(region) {
    return (App.getStores() || []).filter(function(s) { return s && s.region === region; });
  },
  allRegions: function() {
    var seen = {}, out = [];
    (App.getStores() || []).forEach(function(s) {
      if (s && s.region && !seen[s.region]) { seen[s.region] = 1; out.push(s.region); }
    });
    return out;
  },
  regionSummary: function(region) {
    var stores = Pages.RC.storesOfRegion(region);
    var doneStore = 0, pendStore = 0, idle = 0, totRec = 0, doneRec = 0, pendRec = 0, rows = [];
    stores.forEach(function(s) {
      var st = Pages.RC.storeStat(s.id);
      rows.push({ id: s.id, name: s.name, manager: Pages.RC.storeManagerName(s), stat: st });
      if (st.total === 0) { idle++; return; }
      totRec += st.total; doneRec += st.done; pendRec += st.pending;
      if (st.pending === 0) doneStore++; else pendStore++;
    });
    rows.sort(function(a, b) {
      var pa = a.stat.pending > 0 ? 0 : 1, pb = b.stat.pending > 0 ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (b.stat.pending !== a.stat.pending) return b.stat.pending - a.stat.pending;
      return String(a.name || '').localeCompare(String(b.name || ''), 'zh');
    });
    var need = stores.length - idle;
    return {
      region: region, stores: stores, rows: rows, idle: idle, needStores: need, totalStore: stores.length,
      doneStore: doneStore, pendStore: pendStore,
      rate: need > 0 ? Math.round(doneStore / need * 100) : 100,
      totalRec: totRec, doneRec: doneRec, pendRec: pendRec
    };
  },
  storeManagerName: function(store) {
    if (!store) return '';
    var sid = String((typeof store === 'object' ? store.id : store) || '');
    if (!sid) return '';
    var hit = (App.getUsers() || []).filter(function(u) {
      return u && u.role === '店长' && String(u.storeId || '') === sid;
    });
    return hit.length ? (hit[0].name || '') : '';
  },
  storeById: function(storeId) {
    var hit = (App.getStores() || []).filter(function(s) { return s && String(s.id) === String(storeId); });
    return hit.length ? hit[0] : null;
  },
  /* ---- 权限（账号级作用域，不改权限矩阵） ---- */
  isRegionUser: function(user) { return !!(user && user.region); },
  me: function() {
    var u = App.currentUser || {};
    var region = u.region || '';
    if (!region && u.id) {
      var hit = (App.getUsers() || []).filter(function(x) { return x && String(x.id) === String(u.id); });
      if (hit.length && hit[0].region) region = hit[0].region;
    }
    return { id: u.id || '', name: u.name || '', user: u, role: u.role || '', storeId: u.storeId || '', store: u.store || '', region: region };
  },
  HQ_ROLES: ['admin', '总部', '总部经理'],
  scope: function() {
    var me = Pages.RC.me();
    if (me.role === '店长') return { type: 'store', storeId: me.storeId, region: '', role: me.role };
    if (me.region) return { type: 'region', region: me.region, storeId: '', role: me.role };
    if (Pages.RC.HQ_ROLES.indexOf(me.role) >= 0) return { type: 'all', region: '', storeId: '', role: me.role };
    return { type: 'none', region: '', storeId: '', role: me.role };
  },
  canViewStore: function(storeId) {
    var sc = Pages.RC.scope();
    if (sc.type === 'store') return String(sc.storeId) === String(storeId || '');
    if (sc.type === 'region') { var st = Pages.RC.storeById(storeId); return !!(st && st.region === sc.region); }
    return sc.type === 'all';
  },
  canHandle: function(storeId) {
    var sc = Pages.RC.scope();
    if (sc.type === 'store') return String(sc.storeId) === String(storeId || '');
    if (sc.type === 'region') { var st = Pages.RC.storeById(storeId); return !!(st && st.region === sc.region); }
    return false;
  },
  /* ---- 时间 ---- */
  nowText: function() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  },
  atText: function(v) {
    if (!v) return '';
    var s = String(v).replace('T', ' ');
    return s.length >= 16 ? s.slice(0, 16) : s;
  },
  /* ---- 写回（本地缓存 + 云端 upsert） ---- */
  save: async function(kind, id, payload) {
    var list = Pages.RC.srcOf(kind);
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) { target = list[i]; break; }
    }
    if (!target) { App.toast('未找到该记录，请刷新后重试'); return false; }
    var user = Pages.RC.me();
    target.confirmStatus = payload.status;
    target.confirmUserId = user.id || '';
    target.confirmUserName = user.name || '';
    target.confirmAt = new Date().toISOString();
    target.confirmNote = payload.note || '';
    if (payload.person) {
      if (kind === 'complaint') target.responsible = payload.person;
      else target.dutyPerson = payload.person;
    }
    try {
      if (kind === 'complaint') await App.saveComplaints(list); else await App.savePenalties(list);
      return true;
    } catch (e) {
      App.toast('提交失败：' + ((e && e.message) ? e.message : '未知错误'));
      return false;
    }
  }
};

/* ---- 属性/内联参数转义 ---- */
Pages._rcAt = function(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');
};

/* ============ 界面①：店长端首页「待我确认(N)」待办卡 ============ */
Pages._homeConfirmCard = function() {
  var me = Pages.RC.me();
  if (me.role !== '店长' || !me.storeId) return '';
  var pend = Pages.RC.pendingOfStore(me.storeId);
  var totalRec = Pages.RC.entriesOfStore(me.storeId).length;
  var h = '';
  h += '<div class="card rc-card">';
  h += '<div class="card-title"><span>待我确认</span><span class="rc-count-badge" onclick="Pages.openConfirmPage()">' + pend.length + '</span></div>';
  if (!pend.length) {
    h += '<div class="rc-empty">本店暂无待确认记录' + (totalRec ? '（' + totalRec + ' 条记录均已完成确认）' : '') + '</div>';
  } else {
    h += '<div class="rc-item-sub" style="margin:0 0 2px;">' + pend.length + ' 条记录待确认责任人</div>';
    pend.slice(0, 5).forEach(function(e) {
      h += '<div class="rc-item">';
      h += '<div class="rc-item-main">';
      h += '<div class="rc-item-title"><span class="rc-kind ' + Pages.RC.kindClass(e.kind) + '">' + Pages.RC.kindLabel(e.kind) + '</span>' + Pages.esc(e.title) + '</div>';
      h += '<div class="rc-item-sub">' + Pages.esc(e.meta || Pages.RC.kindLabel(e.kind)) + ' ｜ ' + Pages.esc(e.date) + '</div>';
      h += '</div>';
      h += '<div class="rc-go" onclick="event.stopPropagation();Pages.openConfirmPage(\'' + e.kind + '\',\'' + Pages._rcAt(e.id) + '\')">去确认</div>';
      h += '</div>';
    });
    if (pend.length > 5) {
      h += '<div class="rc-tip" onclick="Pages.openConfirmPage()">另有 ' + (pend.length - 5) + ' 条待确认记录，点击查看全部</div>';
    }
    h += '<div class="rc-tip">请在 24 小时内完成责任人确认；逾期未处理的记录将同步提醒区域经理。</div>';
  }
  h += '</div>';
  return h;
};

/* ============ 界面③：区域经理端首页「本区域确认进度」总览卡 ============ */
Pages._homeRegionConfirmCard = function() {
  var me = Pages.RC.me();
  if (!me.region) return '';
  var sum = Pages.RC.regionSummary(me.region);
  var h = '';
  h += '<div class="card rc-card">';
  h += '<div class="card-title"><span>本区域确认进度</span><span class="rc-badge-new">实时</span></div>';
  h += '<div class="rc-rate-row"><span class="rc-rate">' + sum.rate + '%</span><span class="rc-rate-label">门店确认完成率（' + sum.doneStore + '/' + sum.needStores + '）</span></div>';
  h += '<div class="progress-bar" style="margin-top:8px;"><div class="progress-fill" style="width:' + sum.rate + '%;background:var(--status-done);"></div></div>';
  h += '<div class="rc-grid">';
  h += '<div class="rc-cell"><div class="rc-cell-num" style="color:var(--status-done);">' + sum.doneStore + '</div><div class="rc-cell-label">已确认门店</div></div>';
  h += '<div class="rc-cell"><div class="rc-cell-num" style="color:var(--status-pending);">' + sum.pendStore + '</div><div class="rc-cell-label">待确认门店</div></div>';
  h += '<div class="rc-cell"><div class="rc-cell-num">' + sum.totalStore + '</div><div class="rc-cell-label">区域门店</div></div>';
  h += '</div>';
  h += '<div class="rc-sort-tip"><span>门店确认状态</span><span>未完成置顶</span></div>';
  if (!sum.rows.length) {
    h += '<div class="rc-empty">本区域暂无门店数据</div>';
  }
  sum.rows.forEach(function(r) {
    var st = r.stat;
    var pill = st.total === 0 ? 'rc-pill-gray' : (st.pending === 0 ? 'rc-pill-green' : (st.done === 0 ? 'rc-pill-red' : 'rc-pill-amber'));
    var label = st.total === 0 ? '暂无记录' : (st.pending === 0 ? '已确认' : '待确认 ' + st.pending);
    h += '<div class="rc-store" onclick="Pages.openRegionStore(\'' + Pages._rcAt(r.id) + '\')">';
    h += '<div class="rc-store-left">';
    h += '<div class="rc-store-name">' + Pages.esc(r.name || '') + '</div>';
    h += '<div class="rc-store-sub">' + (r.manager ? ('店长 ' + Pages.esc(r.manager)) : '无店长账号 · 区域兜底') + '</div>';
    h += '</div>';
    h += '<div class="rc-store-right"><span class="rc-pill ' + pill + '">' + label + '</span><span class="rc-num">' + st.done + '/' + st.total + '</span></div>';
    h += '</div>';
  });
  h += '<div class="rc-tip">本区域共 ' + sum.totalRec + ' 条记录：已确认 ' + sum.doneRec + ' 条，待确认 ' + sum.pendRec + ' 条' + (sum.idle ? ('；' + sum.idle + ' 家门店暂无记录') : '') + '。无店长账号门店的确认待办由你兜底承接，补入店长账号后自动转由店长处理。统计口径：仅计入门店归属已匹配的记录。</div>';
  h += '<div class="rc-go-ghost" onclick="location.hash=\'#regionConfirm\'">查看门店明细</div>';
  h += '</div>';
  return h;
};

/* ============ 页面跳转 ============ */
Pages.openConfirmPage = function(kind, id) {
  Pages._rcTarget = (kind && id) ? { kind: kind, id: id } : null;
  Pages._rcPersonDraft = '';
  Pages._rcRolePick = '';
  if (location.hash === '#confirm') Pages.confirm();
  else location.hash = '#confirm';
};
Pages.openRegionStore = function(storeId) {
  Pages._rcStorePick = storeId;
  if (location.hash === '#regionConfirm') Pages.regionConfirm();
  else location.hash = '#regionConfirm';
};

/* ============ 界面②：店长端 / 区域经理端 责任人确认页 ============ */
Pages.confirm = function() {
  var el = document.getElementById('page-confirm');
  if (!el) return;
  var user = Pages.RC.me();
  var t = Pages._rcTarget;
  if (t) {
    var rec = Pages.RC.find(t.kind, t.id);
    if (!rec) { Pages._rcTarget = null; App.toast('记录不存在或已删除'); }
    else if (!Pages.RC.canHandle(rec.storeId)) { Pages._rcTarget = null; App.toast('无权限处理该门店记录'); }
    else { el.innerHTML = Pages._rcDetailHtml(t.kind, t.id); return; }
  }
  el.innerHTML = Pages._rcListHtml(user);
};

/* ---- 待办列表（未指定单条时） ---- */
Pages._rcListHtml = function(user) {
  user = user || Pages.RC.me();
  var entries = [], scopeText = '';
  if (user.role === '店长' && user.storeId) {
    entries = Pages.RC.entriesOfStore(user.storeId);
    scopeText = (user.store || '本店') + ' · 待确认 ' + entries.filter(function(e) { return e.status === 'pending'; }).length + ' 条';
  } else if (user.region) {
    var ids = {};
    Pages.RC.storesOfRegion(user.region).forEach(function(s) { ids[s.id] = s.name; });
    ['penalty', 'complaint'].forEach(function(kind) {
      Pages.RC.srcOf(kind).forEach(function(r) {
        if (!r || !ids[r.storeId]) return;
        var e = Pages.RC.entry(kind, r);
        e.store = e.store || ids[r.storeId];
        entries.push(e);
      });
    });
    Pages.RC.sortEntries(entries);
    scopeText = user.region + ' · 待确认 ' + entries.filter(function(e) { return e.status === 'pending'; }).length + ' 条';
  } else {
    return '<div class="rc-empty">当前账号（' + Pages.esc(user.role || '未登录') + '）无责任人确认待办</div>';
  }
  var pend = entries.filter(function(e) { return e.status === 'pending'; });
  var done = entries.filter(function(e) { return e.status !== 'pending'; });
  var isRegion = !!user.region;
  var h = '';
  h += '<div class="alert-card">' + Pages.esc(scopeText) + '</div>';
  h += '<div class="section-title">待确认（' + pend.length + '）</div>';
  if (!pend.length) {
    h += '<div class="card"><div class="rc-empty">暂无待确认记录</div></div>';
  } else {
    h += '<div class="card">';
    pend.forEach(function(e) {
      h += '<div class="rc-item" onclick="Pages.openConfirmPage(\'' + e.kind + '\',\'' + Pages._rcAt(e.id) + '\')">';
      h += '<div class="rc-item-main">';
      h += '<div class="rc-item-title"><span class="rc-kind ' + Pages.RC.kindClass(e.kind) + '">' + Pages.RC.kindLabel(e.kind) + '</span>' + Pages.esc(e.title) + '</div>';
      h += '<div class="rc-item-sub">' + (isRegion ? (Pages.esc(e.store || '') + ' ｜ ') : '') + Pages.esc(e.meta || '') + ' ｜ ' + Pages.esc(e.date) + '</div>';
      h += '</div>';
      h += '<div class="rc-go">去确认</div>';
      h += '</div>';
    });
    h += '</div>';
  }
  if (done.length) {
    h += '<div class="section-title">已处理（' + done.length + '）</div>';
    h += '<div class="card">';
    done.slice(0, 10).forEach(function(e) {
      h += '<div class="rc-item" onclick="Pages.openConfirmPage(\'' + e.kind + '\',\'' + Pages._rcAt(e.id) + '\')">';
      h += '<div class="rc-item-main">';
      h += '<div class="rc-item-title"><span class="rc-kind ' + Pages.RC.kindClass(e.kind) + '">' + Pages.RC.kindLabel(e.kind) + '</span>' + Pages.esc(e.title) + '</div>';
      h += '<div class="rc-item-sub">' + (isRegion ? (Pages.esc(e.store || '') + ' ｜ ') : '') + '责任人 ' + Pages.esc(e.preset || '-') + ' ｜ ' + Pages.esc(Pages.RC.atText(e.confirmAt)) + '</div>';
      h += '</div>';
      h += '<span class="rc-pill ' + Pages.RC.statusPill(e.status) + '">' + Pages.RC.statusLabel(e.status) + '</span>';
      h += '</div>';
    });
    h += '</div>';
  }
  h += '<div class="rc-tip">' + (isRegion
    ? '你以区域经理身份查看本区域确认进度；无店长账号门店的记录由你兜底确认。'
    : '请在 24 小时内完成责任人确认；逾期未处理的记录将同步提醒区域经理。') + '</div>';
  return h;
};

/* ---- 单条确认详情 ---- */
Pages._rcDetailHtml = function(kind, id) {
  var rec = Pages.RC.find(kind, id);
  if (!rec) return '<div class="rc-empty">记录不存在</div>';
  var e = Pages.RC.entry(kind, rec);
  var store = Pages.RC.storeById(e.storeId);
  var region = store ? (store.region || '') : '';
  var h = '';
  h += '<div class="alert-card">' + Pages.esc(e.store || '') + '（' + Pages.esc(e.storeId || '') + '）<span class="rc-pill ' + Pages.RC.statusPill(e.status) + '" style="margin-left:8px;">' + Pages.RC.statusLabel(e.status) + '</span></div>';
  h += '<div class="section-title">记录详情</div>';
  h += '<div class="card">';
  h += '<div class="card-title">' + Pages.RC.kindLabel(kind) + '记录</div>';
  h += '<div class="rc-detail-row"><span class="rc-detail-label">门店</span><span class="rc-detail-val">' + Pages.esc(e.store || '-') + '（' + Pages.esc(e.storeId || '-') + '）</span></div>';
  h += '<div class="rc-detail-row"><span class="rc-detail-label">' + (kind === 'complaint' ? '内容' : '事件') + '</span><span class="rc-detail-val">' + Pages.esc(e.title) + '</span></div>';
  if (kind === 'complaint') {
    h += '<div class="rc-detail-row"><span class="rc-detail-label">来源</span><span class="rc-detail-val">' + Pages.esc(rec.platform || '-') + '</span></div>';
  } else {
    h += '<div class="rc-detail-row"><span class="rc-detail-label">分类</span><span class="rc-detail-val">' + Pages.esc(rec.category || '-') + '</span></div>';
    h += '<div class="rc-detail-row"><span class="rc-detail-label">级别</span><span class="rc-detail-val">' + Pages.esc(rec.level || '-') + '</span></div>';
  }
  h += '<div class="rc-detail-row"><span class="rc-detail-label">发生日期</span><span class="rc-detail-val">' + Pages.esc(e.date || '-') + '</span></div>';
  h += '<div class="rc-detail-row"><span class="rc-detail-label">录入人</span><span class="rc-detail-val">' + Pages.esc(e.recorder || '-') + '</span></div>';
  h += '</div>';

  h += '<div class="section-title">系统预设责任人</div>';
  h += '<div class="card">';
  if (e.preset) {
    h += '<div class="rc-preset"><div class="rc-preset-name">' + Pages.esc(e.preset) + '</div>';
    h += '<div class="rc-preset-note">' + (e.presetTitle ? Pages.esc(e.presetTitle) : (kind === 'complaint' ? '由差评责任判定带出' : '由门店在岗职级自动带出')) + '</div></div>';
  } else {
    h += '<div class="rc-preset" style="background:#FFFBEB;"><div class="rc-preset-name" style="color:var(--status-pending);">未预设</div>';
    h += '<div class="rc-preset-note">系统未带出责任人，请门店填写实际责任人后确认。</div></div>';
  }
  h += '</div>';

  if (e.status === 'pending') {
    h += '<div class="section-title">如需修改，填写实际责任人</div>';
    h += '<div class="card">';
    h += '<input class="form-input" id="rc-person-input" placeholder="请输入实际责任人姓名" value="' + Pages._rcAt(Pages._rcPersonDraft || '') + '">';
    h += '<div class="rc-role-chips">';
    ['店长', '厨务主管', '服务员', '收银员'].forEach(function(role) {
      h += '<span class="rc-role-chip' + (Pages._rcRolePick === role ? ' rc-role-chip-on' : '') + '" onclick="Pages.rcPickRole(\'' + role + '\')">' + role + '</span>';
    });
    h += '</div>';
    h += '<div class="rc-sec-title">备注 / 异议理由</div>';
    h += '<textarea class="form-textarea" id="rc-note-input" rows="2" placeholder="选填：说明修改原因；选择有异议并退回时必填"></textarea>';
    h += '</div>';
    h += '<div class="section-title">请选择处理方式</div>';
    h += '<div class="rc-actions">';
    h += '<div class="rc-action rc-action-main" onclick="Pages.submitRc(\'ok\')"><div class="rc-action-title">确认无误</div><div class="rc-action-desc">责任人即系统预设责任人，直接提交确认。</div></div>';
    h += '<div class="rc-action" onclick="Pages.submitRc(\'edit\')"><div class="rc-action-title">修改后确认</div><div class="rc-action-desc">按上方填写／选择实际责任人后提交，系统记录修改前后差异。</div></div>';
    h += '<div class="rc-action" onclick="Pages.submitRc(\'dispute\')"><div class="rc-action-title rc-danger">有异议，退回稽核</div><div class="rc-action-desc">责任人判定有误，退回后由录入稽核重新指派。</div></div>';
    h += '</div>';
    h += '<div class="rc-tip">确认结果实时同步至区域经理' + (region ? ('（' + Pages.esc(region) + '）') : '') + '。</div>';
  } else {
    h += '<div class="section-title">确认结果</div>';
    h += '<div class="card">';
    h += '<div class="rc-detail-row"><span class="rc-detail-label">处理方式</span><span class="rc-detail-val">' + Pages.RC.statusLabel(e.status) + '</span></div>';
    h += '<div class="rc-detail-row"><span class="rc-detail-label">确认人</span><span class="rc-detail-val">' + Pages.esc(e.confirmUserName || '-') + '</span></div>';
    h += '<div class="rc-detail-row"><span class="rc-detail-label">确认时间</span><span class="rc-detail-val">' + Pages.esc(Pages.RC.atText(e.confirmAt) || '-') + '</span></div>';
    h += '<div class="rc-detail-row"><span class="rc-detail-label">备注</span><span class="rc-detail-val">' + Pages.esc(e.confirmNote || '-') + '</span></div>';
    h += '</div>';
  }
  return h;
};

Pages.rcPickRole = function(role) {
  Pages._rcRolePick = (Pages._rcRolePick === role) ? '' : role;
  var box = document.getElementById('rc-person-input');
  if (box) Pages._rcPersonDraft = box.value || '';
  Pages.confirm();
};

/* ---- 三个操作提交 ---- */
Pages.submitRc = async function(action) {
  var t = Pages._rcTarget;
  if (!t) return;
  var rec = Pages.RC.find(t.kind, t.id);
  if (!rec) { App.toast('记录不存在'); return; }
  var e = Pages.RC.entry(t.kind, rec);
  if (!Pages.RC.canHandle(e.storeId)) { App.toast('无权限处理该门店记录'); return; }
  if (e.status !== 'pending') { App.toast('该记录已处理，无需重复提交'); return; }

  var personEl = document.getElementById('rc-person-input');
  var noteEl = document.getElementById('rc-note-input');
  var person = personEl ? String(personEl.value || '').trim() : '';
  var note = noteEl ? String(noteEl.value || '').trim() : '';
  var role = Pages._rcRolePick || '';
  var status = 'confirmed', writePerson = person, finalNote = '';
  var extra = role ? ('岗位：' + role) : '';

  if (action === 'ok') {
    var keeper = e.preset || person;
    if (!keeper) { App.toast('系统未预设责任人，请先填写实际责任人'); return; }
    writePerson = keeper;
    finalNote = ['确认无误', extra, note].filter(Boolean).join('｜');
  } else if (action === 'edit') {
    if (!person) { App.toast('请填写实际责任人'); return; }
    writePerson = person;
    finalNote = [e.preset ? ('预设：' + e.preset + ' → 实际：' + person) : ('填写实际责任人：' + person), extra, note].filter(Boolean).join('｜');
  } else {
    if (!note) { App.toast('请填写异议理由'); return; }
    status = 'disputed';
    writePerson = '';
    finalNote = ['有异议退回稽核', extra, note].filter(Boolean).join('｜');
  }

  var ok = await Pages.RC.save(t.kind, t.id, { status: status, person: writePerson, note: finalNote });
  if (!ok) return;
  App.toast(action === 'dispute' ? '已退回稽核' : '责任人确认已提交');
  Pages._rcTarget = null;
  Pages._rcPersonDraft = '';
  Pages._rcRolePick = '';
  if (location.hash === '#confirm') Pages.confirm();
};

/* ============ 界面④：区域经理端门店明细 ============ */
Pages.regionConfirm = function() {
  var el = document.getElementById('page-regionConfirm');
  if (!el) return;
  var user = Pages.RC.me();
  var sc = Pages.RC.scope();
  var regions = sc.type === 'region' ? [sc.region] : (sc.type === 'all' ? Pages.RC.allRegions() : []);
  if (!regions.length) { el.innerHTML = '<div class="rc-empty">当前账号（' + Pages.esc(user.role || '未知角色') + '）没有区域管理范围，无法查看门店确认明细。</div>'; return; }
  if (Pages._rcRegionPick && regions.indexOf(Pages._rcRegionPick) < 0) Pages._rcRegionPick = null;
  var region = Pages._rcRegionPick || regions[0];
  Pages._rcRegionPick = region;
  var sum = Pages.RC.regionSummary(region);
  var h = '';

  h += '<div class="alert-card">' + Pages.esc(region) + ' · ' + sum.totalStore + ' 家门店（待确认 ' + sum.pendStore + ' 家）</div>';
  h += '<div class="rc-filter">';
  regions.forEach(function(r) {
    h += '<span class="rc-filter-chip' + (r === region ? ' rc-filter-chip-on' : '') + '" onclick="Pages.rcPickRegion(\'' + Pages._rcAt(r) + '\')">' + Pages.esc(r) + '</span>';
  });
  h += '</div>';
  if (Pages._rcStorePick) {
    h += '<div class="rc-go-ghost" onclick="Pages.rcPickStore(\'\')">显示全部 ' + sum.totalStore + ' 家门店</div>';
  }
  h += '<div class="rc-tip" style="margin:0 0 12px;">排序：待确认门店置顶 ｜ 共 ' + sum.totalStore + ' 家门店，' + sum.pendStore + ' 家待确认</div>';

  var rows = sum.rows.filter(function(r) { return !Pages._rcStorePick || String(r.id) === String(Pages._rcStorePick); });
  if (!rows.length) h += '<div class="rc-empty">该区域暂无门店数据</div>';

  rows.forEach(function(r) {
    var st = r.stat;
    var pill = st.total === 0 ? 'rc-pill-gray' : (st.pending === 0 ? 'rc-pill-green' : (st.done === 0 ? 'rc-pill-red' : 'rc-pill-amber'));
    var label = st.total === 0 ? '暂无记录' : (st.pending === 0 ? '已完成' : '待确认 ' + st.pending);
    var canFallback = !r.manager && Pages.RC.canHandle(r.id) && st.pending > 0;
    h += '<div class="rc-store-box">';
    h += '<div class="rc-store-head">';
    h += '<div><span class="rc-store-head-name">' + Pages.esc(r.name || '') + '</span><span class="rc-store-id">' + Pages.esc(r.id || '') + '</span></div>';
    h += '<span class="rc-pill ' + pill + '">' + label + '</span>';
    h += '</div>';
    h += '<div class="rc-store-sub">' + (r.manager ? ('店长 ' + Pages.esc(r.manager)) : '无店长账号') + ' ｜ 本店记录 ' + st.total + ' 条 · 已确认 ' + st.done + ' 条</div>';
    var list = Pages.RC.entriesOfStore(r.id);
    if (!list.length) {
      h += '<div class="rc-empty" style="padding:12px 0;">本店暂无处罚 / 差评记录</div>';
    }
    list.forEach(function(e) {
      var cls = e.status === 'pending' ? 'rc-rec-pending' : (e.status === 'disputed' ? 'rc-rec-disputed' : 'rc-rec-done');
      h += '<div class="rc-rec ' + cls + '">';
      h += '<div class="rc-rec-title"><span class="rc-kind ' + Pages.RC.kindClass(e.kind) + '">' + Pages.RC.kindLabel(e.kind) + '</span>' + Pages.esc(e.title) + '</div>';
      h += '<div class="rc-rec-sub">' + Pages.esc(e.meta || '') + ' ｜ ' + Pages.esc(e.date) + '</div>';
      h += '<div class="rc-rec-sub">' + (e.status === 'pending'
        ? ('系统预设责任人：' + Pages.esc(e.preset || '未预设'))
        : ('责任人 ' + Pages.esc(e.preset || '-') + '（' + Pages.esc(e.confirmUserName || '') + '）｜ ' + Pages.esc(Pages.RC.atText(e.confirmAt)))) + '</div>';
      h += '<div class="rc-rec-act"><span class="rc-pill ' + Pages.RC.statusPill(e.status) + '">' + Pages.RC.statusLabel(e.status) + '</span>';
      if (e.status === 'pending' && canFallback) {
        h += ' <span class="rc-go" style="display:inline-block;" onclick="Pages.openConfirmPage(\'' + e.kind + '\',\'' + Pages._rcAt(e.id) + '\')">区域兜底确认</span>';
      }
      h += '</div></div>';
    });
    h += '</div>';
  });
  if (sum.idle) h += '<div class="rc-tip">另有 ' + sum.idle + ' 家门店暂无处罚 / 差评记录。</div>';
  el.innerHTML = h;
};

Pages.rcPickRegion = function(region) {
  Pages._rcRegionPick = region;
  Pages._rcStorePick = '';
  Pages.regionConfirm();
};
Pages.rcPickStore = function(storeId) {
  Pages._rcStorePick = storeId || '';
  Pages.regionConfirm();
};
