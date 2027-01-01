const SEED = [],
  cats = ['产品方向', '技术路线', '研究评测', '赛事筹备'],
  states = ['待开始', '进行中', '受阻', '已完成'],
  landscape =
    '<svg viewBox="0 0 360 115" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke="#295796" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 79H351M94 92V16h8v76m156 0V16h8v76M23 78Q66 67 94 22M102 22Q180 114 258 22M266 22Q294 67 337 78"/><path stroke-width="1.8" d="M55 64v15m21-32v32m52-31v31m26-16v16m26-11v11m26-16v16m26-31v31m52-32v32m21-15v15"/><path d="M85 92h26m138 0h26"/><path stroke="#8ba4c6" stroke-width="2" d="M45 97h25m60 0h34m28 0h38m60 0h25M98 105h16m48 0h34m48 0h16"/></svg>',
  local = false;
const $ = s => document.querySelector(s),
  app = $('#app'),
  dlg = $('#dialog'),
  toast = $('#toast');
const paths = {
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 2.83q-1 .35-1 1.67M12 17h.01',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  chat: 'M5 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-5 4v-4a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3ZM7 9h8M7 13h5',
  check:
    'M20 12v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h10M8 11l4 4 9-10',
  cal: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4M17 3v4M3 10h18M7 14h2M13 14h2M7 17h2',
  users:
    'M3 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3q5 3 0 7m0 4q4 1 4 6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  down: 'M6 9l6 6 6-6',
  plus: 'M5 12h14M12 5v14',
  x: 'M6 6l12 12M18 6 6 18',
  flag: 'M5 22V4Q8 1 13 4t8 0v10q-3 3-8 0t-8 0',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  code: 'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  lab: 'M8 2h8M10 2v7L4 19q-1 3 2 3h12q3 0 2-3L14 9V2M7 14h10',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l4 2',
  edit: 'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  done: 'M5 12l5 5L20 6',
  pin: 'M14 3l7 7-3 1-5 5v4l-9-9h4l5-5zM9 15l-6 6',
  vote: 'M4 20V10m8 10V4m8 16v-7',
  bell: 'M5 10a7 7 0 1 1 14 0q0 5 2 7H3q2-2 2-7Zm5 10q2 3 4 0',
  target:
    'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
};
function ico(k, w = 18) {
  return `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
}
const esc = x =>
  String(x ?? '').replace(
    /[<>&"']/g,
    q =>
      ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[
        q
      ]
  );
let rows = SEED.map(x=>({...x})),
  me = 'guest',
  page = 0,
  filter = '全部',
  person = '',
  query = '',
  stack = [],
  busy = false,
  loading = false,
  failed = false,
  timer,
  imports = [],
  snapshot = 0;
const sectionState = new Map();
const nav = ['工作台', '讨论区', '任务', '会议与日程', '团队'],
  icons = ['grid', 'chat', 'check', 'cal', 'users'],
  kindNames = {
    topic: '讨论',
    task: '任务',
    person: '成员',
    goal: '阶段目标',
    meet: '会议',
    note: '观点',
    idea: '方案',
    decision: '决策',
  };
const now = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10);
const id = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), n =>
    n.toString(16).padStart(2, '0')
  ).join('');
const item = k => rows.find(r => r.id === k),
  name = k => item(k)?.title || '未分配',
  byDate = (a, b) =>
    (a.date || '9999').localeCompare(b.date || '9999') ||
    (a.time || '').localeCompare(b.time || ''),
  newest = (a, b) => b.updated - a.updated;
const list = k => rows.filter(x => x.kind === k && !x.hidden),
  children = (x, k) =>
    list(k)
      .filter(r => r.parent === x.id)
      .sort(newest);
const date = d => (d ? `${+d.slice(5, 7)}月${+d.slice(8)}日` : '未定日期'),
  stamp = r => date(new Date(r.updated + 28800000).toISOString().slice(0, 10)),
  done = t => ['已完成', '已结束'].includes(t.status);
const tasks = () => list('task').sort(byDate),
  events = () => [...list('meet'), ...list('goal')].sort(byDate);
const guest = () => true;
const guestActions = new Set(['page','view','filter','search','profile','activity','close','retry','logout']);
const canUse = cmd => !guest() || guestActions.has(cmd.split(':')[0]);
function btn(cmd, html, cls = '', label = '') {
  if (!canUse(cmd)) return '';
  return `<button type="button" data-c="${esc(cmd)}" class="${cls}" ${cmd==='page:'+page&&cls==='on'?'aria-current="page"':cmd.startsWith('filter:')?'aria-pressed="'+(cls==='active')+'"':''} ${label ? `aria-label="${esc(label)}" title="${esc(label)}"` : ''}>${html}</button>`;
}
const plus = (cmd, label) => btn(cmd, ico('plus', 18) + label, 'primary'),
  empty = t => `<div class="empty">${esc(t)}</div>`;
const av = (k, sz = 30) =>
  `<span class="avatar ${/^p[0-4]$/.test(k) ? k : ''}" style="--size:${sz}px" title="${esc(name(k))}">${esc(k ? name(k)[0] : '?')}</span>`;
function tabs(items) {
  const short={'产品方向':'产品','技术路线':'技术','研究评测':'研究','赛事筹备':'赛事','已决策':'决策','阶段目标':'目标'};
  return `<div class="tabs">${items.map(t=>btn('filter:'+t,short[t]?'<span class="long">'+t+'</span><span class="short">'+short[t]+'</span>':t,filter===t?'active':'',t)).join('')}</div>`;
}
const pill = (label, n = 0) => `<span class="pill c${n}">${esc(label)}</span>`;
const head = (title, right = '', count = '') =>
  `<div class="heading"><h2>${title}${count !== '' ? ` <span class="count">${count}</span>` : ''}</h2>${right}</div>`;
function banner() {
  const due = item('submit');
  return `<section class="hero"><div class="art">${landscape}</div><div class="inside"><div class="contest">neXus AI for Good 2027</div><h1>团队工作台</h1><div class="line heroInfo">${btn(
    'page:4',
    `<span class="group">${list('person')
      .map(p => av(p.id, 27))
      .join('')}</span>分工`,
    'line'
  )}${due && !due.hidden ? '<i></i>' + btn('view:submit', ico('cal', 17) + (due.date === '2027-01-09' ? '1 月 10 日前提交' : date(due.date) + '提交'), 'line') : ''}</div></div></section>`;
}
function topicCard(x) {
  const comments = children(x, 'note'),
    plans = children(x, 'idea'),
    dec = children(x, 'decision')[0],
    latest = [x, ...comments, ...plans, ...children(x, 'decision')].sort(
      newest
    )[0];
  return btn(
    'view:' + x.id,
    `<span class="topicText"><span class="byline"><span>${esc(x.cat)}</span>${dec?'<b>已决策</b>':''}<time>${stamp(latest)}</time></span><strong>${esc(x.title)}</strong><span class="excerpt">${esc(x.text || '等待团队补充观点')}</span>${plans.length||comments.length?'<span class="engagement">'+[plans.length?plans.length+' 个方案':'',comments.length?comments.length+' 条观点':''].filter(Boolean).join(' · ')+'</span>':''}</span>`,
    'topic'
  );
}
function discussion() {
  const activity = x =>
    Math.max(
      x.updated,
      ...rows
        .filter(a => a.parent === x.id && !a.hidden && a.kind !== 'task')
        .map(a => a.updated)
    );
  let all = list('topic')
    .filter(
      x =>
        filter === '全部' ||
        x.cat === filter ||
        (filter === '已决策' && children(x, 'decision').length)
    )
    .sort((a, b) => activity(b) - activity(a));
  const summary=page===0;
  const listHtml=(summary?all.slice(0,3):all).map(topicCard).join('');
  return `<section class="panel discuss">${head(summary?'最近讨论':'讨论区',summary?btn('page:1','查看全部','allTopics'):'')}${summary?'':tabs(['全部',...cats,'已决策'])}${listHtml||empty('暂无相关讨论')}</section>`;
}
function taskRow(x, small = false) {
  let checked = done(x);
  return `<div class="taskrow ${checked ? 'completed' : ''}">${btn('toggle:' + x.id, `<span>${checked ? ico('done', 13) : ''}</span>`, 'circle', (checked ? '重新打开' : '完成') + x.title)}${btn('view:' + x.id, `<span class="grow"><strong>${esc(x.title)}</strong>${small ? '' : `<span class="meta">${pill(x.status, [4, 0, 3, 2][states.indexOf(x.status)])}<span class="${x.date && x.date < now() && !checked ? 'late' : ''}">${date(x.date)}</span>${x.goal ? `<span>${esc(name(x.goal))}</span>` : ''}</span>`}</span>${small ? '' : `<span class="who">${esc(name(x.owner))}</span>`}${av(x.owner, 27)}`, 'taskopen')}</div>`;
}
function eventRow(x, small = false) {
  const goal = x.kind === 'goal',
    linked = tasks().filter(t => t.goal === x.id);
  return btn(
    'view:' + x.id,
    `<span class="day ${goal ? '' : 'meeting'}"><b>${+x.date.slice(8)}</b>${+x.date.slice(5, 7)}月</span><span class="grow"><strong>${esc(x.title)}</strong><span class="meta">${goal ? '阶段目标' : esc(x.time || '会议')} · ${esc(x.status)}${!small && linked.length ? ' · ' + linked.filter(done).length + '/' + linked.length + ' 项完成' : ''}</span></span>${!small ? pill(x.date, goal ? 0 : 1) : ''}`,
    'event'
  );
}
function overview() {
  const todo = tasks().filter(x => !done(x)),
    soon = events().filter(x => !done(x)).sort((a,b)=>Number(a.date < now())-Number(b.date < now())||byDate(a,b));
  return (
    banner() +
    `<div class="columns">${discussion()}<aside><section class="panel side">${head('待办任务', btn('new:task', ico('plus', 21), 'icon', '添加任务'), todo.length)}${
      todo
        .slice(0, 3)
        .map(x => taskRow(x, true))
        .join('') || empty('所有任务都已完成')
    }${btn('page:2', '查看全部任务', 'endlink')}</section><section class="panel side">${head('近期日程', btn('page:3', ico('cal', 20), 'icon', '查看日程'))}${
      soon
        .slice(0, 3)
        .map(x => eventRow(x, true))
        .join('') || empty('还没有新的安排')
    }${btn('page:3', '查看全部日程', 'endlink')}</section></aside></div>`
  );
}
function select(name, opts, val) {
  return `<select aria-label="按负责人筛选" name="${name}">${opts
    .map(v => {
      let [k, t] = Array.isArray(v) ? v : [v, v];
      return `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(t)}</option>`;
    })
    .join('')}</select>`;
}
const people = () => list('person').map(x => [x.id, x.title]);
function tasksPage() {
  let all = tasks().filter(t => !person || (t.owner || 'none') === person),
    complete = all.filter(done).length,
    show = all.filter(
      x =>
        filter === '全部' ||
        (filter === '未完成' && !done(x)) ||
        x.status === filter
    );
  return `<section class="panel wide">${head('任务清单', plus('new:task', '添加任务'))}<div class="between"><div class="line">${select('assignee', [['', '全部成员'], ...people(), ['none', '未分配']], person)}<span class="muted">已完成 ${complete} / ${all.length}</span></div>${btn('mine', person === me ? '查看团队' : '只看我的', 'link')}</div><progress aria-label="任务完成进度" value="${complete}" max="${all.length || 1}"></progress>${tabs(['未完成', '全部', ...states])}${show.map(x => taskRow(x)).join('') || empty('当前筛选下没有任务')}</section>`;
}
function schedule() {
  let a = events()
    .filter(
      x =>
        filter === '全部' ||
        (filter === '待推进' && !done(x)) ||
        (filter === '已结束' && done(x)) ||
        kindNames[x.kind] === filter
    )
    .sort((a, b) => Number(done(a)) - Number(done(b)) || byDate(a, b));
  return `<section class="panel wide">${head('会议与日程', `<div class="line">${btn('new:goal', '新建目标', 'ghost')}${plus('new:meet', '安排会议')}</div>`)}${tabs(['全部', '待推进', '会议', '阶段目标', '已结束'])}${a.map(x => eventRow(x)).join('') || empty('暂无日程')}</section>`;
}
function team() {
  return `<section class="panel wide team">${head('团队成员', '', '5')}<p>围绕教育公平，以主动式 Tutor Agent 和 CRP（认知推理外显）帮助学生说出判断、独立解题。</p>${list(
    'person'
  )
    .map(x =>
      btn(
        'view:' + x.id,
        `${av(x.id, 46)}<span class="grow"><strong>${esc(x.title)}</strong><b>${esc(x.cat)}</b><span>${esc(x.bio || x.text)}</span>${x.skills ? `<span class="skill">${esc(x.skills)}</span>` : ''}</span><span class="link">${tasks().filter(t => t.owner === x.id && !done(t)).length} 项待办</span><svg class="disclose" aria-hidden="true" fill="none" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'member'
      )
    )
    .join('')}</section>`;
}
function render() {
  if (!rows.length) {
    app.innerHTML = `<main class="wrap"><section class="panel wide">暂时无法读取记录。${btn('retry', '重试', 'link')}</section></main>`;
    return;
  }
  let navline = nav
    .map((n, i) =>
      btn(
        'page:' + i,
        ico(icons[i]) + `<span>${n}</span>`,
        page === i ? 'on' : ''
      )
    )
    .join('');
  app.innerHTML = `<header><div class="wrap top">${btn('page:0', 'ThinkBridge', 'brand')}<nav>${navline}</nav><div class="tools">${btn('tour', ico('help', 18) + '<span>新手教程</span>', 'guideBtn', '新手教程')}${btn('search', ico('search', 21), 'icon', '搜索全站')}${btn('activity', ico('bell', 21), 'icon', '最近动态')}<i></i>${guest() ? btn('profile', '访客只读', 'guestTag', '访客 · 只读，打开账号菜单') : btn('profile', av(me, 34) + ico('down', 16), 'line', '当前账号 ' + name(me))}</div></div></header><main class="wrap">${failed ? `<div class="warning">同步失败，数据可能已过期。${btn('retry', '重新同步', 'link')}</div>` : ''}${[overview, discussion, tasksPage, schedule, team][page]()}<footer><span>1 月 1 日更新成员与选拔结果</span> · <a href="https://thinkbridge-unupa7.v2.appdeploy.ai/" rel="noreferrer">成员进入协作站</a></footer></main><div class="bottom" role="navigation" aria-label="主导航">${navline.replace('<span>会议与日程</span>','<span>日程</span>')}</div>`;
}

function tell(t) {
  if (dlg.open) dlg.append(toast);
  else document.body.append(toast);
  toast.textContent = t;
  toast.className = 'show';
  clearTimeout(timer);
  timer = setTimeout(() => (toast.className = ''), 3500);
}
function modal(title, content) {
  document.body.append(toast);
  dlg.innerHTML = `<div class="modalhead"><h2>${esc(title)}</h2>${btn('close', ico('x', 22), 'icon', '关闭')}</div><div class="body">${content}</div>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function dismiss() {
  stack = [];
  dlg.close();
}
function back() {
  stack.pop();
  if (stack.length) show(stack[stack.length-1]);
  else dismiss();
}
function open(s) {
  stack.push(s);
  show(s);
}
function block(t, v) {
  return v
    ? `<section class="block"><h3>${t}</h3><p>${esc(v)}</p></section>`
    : '';
}
function note(x) {
  return `<div class="note">${av(x.by)}<div class="grow"><div class="meta"><b>${esc(name(x.by))}</b>${x.cat ? esc(x.cat) : stamp(x)}${x.v && x.by === me ? btn('edit:' + x.id, '编辑', 'link') : ''}</div><p>${esc(x.title)}</p></div></div>`;
}
function linked(x) {
  let a = tasks().filter(t =>
    x.kind === 'person'
      ? t.owner === x.id
      : t.goal === x.id || t.parent === x.id
  );
  return `<section class="block">${head('关联任务', btn('new:task:' + x.id, ico('plus', 16) + '添加任务', 'link'), a.length)}${a.map(t => taskRow(t)).join('')}</section>`;
}
function replies(x){
  return '<section class="block">'+head('观点与补充','',children(x,'note').length)+children(x,'note').reverse().map(note).join('')+'</section>';
}
function detail(x) {
  if (!x || x.hidden) {
    dismiss();
    return;
  }
  let k = x.kind,
    html = `<div class="between">${pill(x.cat || x.status || kindNames[k], k === 'meet' ? 1 : 0)}${k === 'person' && x.id !== me ? '' : btn('edit:' + x.id, ico('edit', 15) + (k === 'person' ? '编辑资料' : '编辑'), 'link')}</div><h2 class="title">${k === 'person' ? av(x.id, 45) : ''}${esc(x.title)}</h2>`;
  if (k === 'topic') {
    let plans = children(x, 'idea'),
      decs = children(x, 'decision');
    html += `<p>${esc(x.text)}</p><div class="meta">${x.by ? esc(name(x.by)) + ' 发起' : '启动会议题'} · ${stamp(x)}</div><section class="block">${head('方案对比', btn('new:idea:' + x.id, ico('plus', 16) + '添加方案', 'link'))}<div class="compare">${plans.map(a => `<article><strong>${esc(a.title)}</strong><p>${esc(a.text)}</p>${a.reason ? `<b>成本与风险</b><p>${esc(a.reason)}</p>` : ''}<div class="between"><small>${esc(a.by ? name(a.by) : '建议方案')}</small>${btn('edit:' + a.id, '编辑', 'link')}</div>${btn('adopt:' + a.id, '以此记录决策', 'ghost')}</article>`).join('') || empty('还没有提案')}</div></section>
 <section class="block">${head('决策记录', btn('new:decision:' + x.id, ico('plus', 16) + '记录决策', 'link'))}${decs.map((a, i) => `<article class="decision"><div class="meta">${i ? '历史决定' : '当前决定'} · ${esc(name(a.by))} · ${stamp(a)}</div><strong>${esc(a.title)}</strong><p>依据　${esc(a.reason)}</p>${a.text ? `<p>方案快照　${esc(a.text)}</p>` : ''}${a.next ? `<p>下一步　${esc(a.next)}</p>` : ''}${btn('from:' + a.id, '转为任务', 'link')}</article>`).join('') || `<p>尚未决定</p>`}</section>`;
  } else if (k === 'person') {
    html +=
      block('职责', x.text);
    if (!guest()) html +=
      block('自我介绍', x.bio || '待本人补充') +
      block('能力与经验', x.skills || '待本人补充') +
      block('近期可投入时间', x.next);
  } else if (k === 'task') {
    html +=
      `<div class="line">${av(x.owner)}${esc(name(x.owner))} · ${esc(x.date || '暂未设截止日')}</div>` +
      block('任务说明与验收要求', x.text) +
      block('进展与下一步', x.next);
    for (let key of [x.parent, x.goal])
      if (item(key) && !item(key).hidden)
        html += btn('view:' + key, esc(name(key)), 'chip');
    if (!guest()) html +=
      `<div class="steps">${states.map(s => btn('status:' + x.id + ':' + s, s, x.status === s ? 'primary' : 'ghost')).join('')}</div>` +
      (x.owner === me ? '' : btn('claim:' + x.id, '由我负责', 'link'));
    if (!x.v) html += `<p class="muted">建议分工与日期，待团队确认。</p>`;
  } else {
    html +=
      `<div class="meta">${ico('cal', 16)}${esc(x.date)} ${esc(x.time || '')}${x.owner ? ' · ' + esc(name(x.owner)) : ''}</div>` +
      block(k === 'meet' ? '会议议程' : '目标与验收标准', x.text) +
      block(k === 'meet' ? '会议结论' : '阶段成果', x.reason) +
      block('下一步', x.next);
    if (!x.v && x.id !== 'kick')
      html += `<p class="muted">团队内部建议排期</p>`;
    if (x.next) html += btn('from:' + x.id, '把下一步转为任务', 'ghost');
  }
  if (k !== 'task') html += linked(x);
  if (k !== 'person') html += replies(x);
  modal(kindNames[k] + '详情', html);
}
function result(a) {
  return btn(
    'view:' + a.id,
    `${pill(kindNames[a.kind], a.kind === 'task' ? 2 : 0)}<span class="grow">${esc(a.title)}</span><small>${stamp(a)}</small>`,
    'result'
  );
}
function search(q) {
  let res = rows
    .filter(
      x =>
        !x.hidden &&
        Object.values(x).join(' ').toLowerCase().includes(q.toLowerCase())
    )
    .sort(newest);
  $('#results').innerHTML = res.map(result).join('') || empty('没有匹配的内容');
}
function show(cmd) {
  if (!canUse(cmd)) return;
  const [op, k, ref] = cmd.split(':'),
    x = item(k);
  if (op === 'view') {
    if (x && ['idea', 'note', 'decision'].includes(x.kind))
      detail(item(x.parent));
    else detail(x);
  }
  if (op === 'search') {
    modal(
      '搜索团队空间',
      `<input id="q" placeholder="搜索讨论、任务、会议或成员" value="${esc(query)}"><div id="results"></div>`
    );
    search(query);
    $('#q').focus();
  }
  if (op === 'profile') accessPanel();
  if (op === 'activity')
    modal(
      '最近动态',
      btn('mail','邮箱通知','endlink') + (rows
        .filter(x => x.v && !x.hidden)
        .sort(newest)
        .slice(0, 40)
        .map(result)
        .join('') || empty('暂时没有新动态'))
    );
}
function accessPanel(){
  modal('访客 · 只读','<p>2027 年 1 月 1 日更新了成员与选拔结果，其他内容来自 2026 年 12 月 27 日的团队记录。访客页不实时同步。</p><a class="endlink" href="https://thinkbridge-unupa7.v2.appdeploy.ai/" rel="noreferrer">成员进入协作站</a>'+btn('logout','退出登录','endlink danger'))
}
document.addEventListener('input',e=>{if(e.target.id==='q')search(query=e.target.value)});
document.addEventListener('change',e=>{if(e.target.name==='assignee'){person=e.target.value;render()}});
document.addEventListener('click',async e=>{
  if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}
  const cmd=e.target.closest('[data-c]')?.dataset.c;
  if(!cmd||!canUse(cmd))return;
  const [op,k]=cmd.split(':');
  if(op==='page'){
    const target=Number(k);
    if(target===page){dismiss();window.scrollTo(0,0);return}
    sectionState.set(page,{filter,person,top:window.scrollY,tabs:$('.tabs')?.scrollLeft||0});
    const previous=sectionState.get(target);
    page=target;person=previous?.person||'';filter=previous?.filter||(page===2?'未完成':'全部');
    dismiss();render();
    if($('.tabs'))$('.tabs').scrollLeft=previous?.tabs||0;
    window.scrollTo(0,previous?.top||0);
  }
  else if(op==='filter'){filter=k;render();$('.tabs')?.querySelector('.active')?.focus({preventScroll:true})}
  else if(op==='close')back();
  else if(op==='retry')location.reload();
  else if(op==='logout'){
    try {await post('/logout',{});location.replace('/')} catch {tell('退出失败，请重试')}
  }
  else {if(op==='search')query='';open(cmd)}
});
dlg.addEventListener('cancel',e=>{e.preventDefault();back()});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
async function post(path,body){
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json();
  if(!r.ok)throw Error(data.message||'连接失败，请重试');
  return data;
}
function login(){
 app.innerHTML='<div class="portal"><main><strong>ThinkBridge</strong>'+landscape+
 '<h1>访客登录</h1><p>用邮箱验证码查看团队讨论、任务和日程。</p>'+
 '<form id="enter"><label for="email">邮箱地址</label><input required type="email" id="email" autocomplete="email" placeholder="name@example.com" maxlength="254">'+
 '<div id="codeBox" hidden><label for="otp">六位验证码</label><input type="text" inputmode="numeric" id="otp" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></div>'+
 '<button class="primary" id="go">获取验证码</button><button id="again" hidden type="button" class="link">更换邮箱或重新发送</button>'+
 '<output role="status" aria-live="polite"></output><small>获取验证码即同意由 <a href="https://www.descope.com/privacy" rel="noreferrer" target="_blank">Descope</a> 验证邮箱。无需密码，仅限浏览。</small></form>'+
 '<a class="memberLink" href="https://thinkbridge-unupa7.v2.appdeploy.ai/" rel="noreferrer">进入团队协作站<svg class="disclose" aria-hidden="true" fill="none" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></a></main></div>';
 const email=$('#email'),submit=$('#go'),code=$('#otp'),again=$('#again'),out=$('output');
 let challenge='';
 function state(value){
  challenge=value;
  email.readOnly=code.required=!!value;
  $('#codeBox').hidden=again.hidden=!value;
  submit.textContent=value?'验证并进入':'获取验证码';
  out.dataset.tone='info';
  code.value='';out.textContent=value?'验证码已发送，5 分钟内有效。未收到请检查垃圾邮件。':'';
  (value?code:email).focus();
 }
 again.onclick=()=>state('');
 $('#enter').onsubmit=async e=>{
   e.preventDefault();
   if(submit.disabled)return;
   submit.disabled=again.disabled=true;
   out.textContent='';out.dataset.tone='info';
   submit.setAttribute('aria-busy','true');
   submit.textContent=challenge?'正在验证…':'正在发送…';
   email.readOnly=true; out.textContent=challenge?'验证中…':'正在发送…';
   try{
     if(!challenge){
       const sent=await post('/send',{email:email.value.trim()});
       state(sent.challenge);
     }else {
       await post('/verify',{challenge,email:email.value.trim(),code:code.value});
       location.replace('/');
     }
   } catch(err){out.dataset.tone='error';out.textContent=err.message||'请检查网络并重试';email.readOnly=!!challenge}
   finally{submit.removeAttribute('aria-busy');submit.textContent=challenge?'验证并进入':'获取验证码';submit.disabled=again.disabled=false}
 }
}
async function main(){
 try{
   const response=await fetch('/board',{cache:'no-store'});
   if(response.status===401){
     const state=await response.json();
     login();
     if(state.ready===false) {
       $('#enter').innerHTML='<p style="padding:15px;border-radius:12px;border:1px solid #b8c0ce;background:#f6f4ed">访客验证码服务待启用，请稍后再来。团队成员可继续使用原站。</p><a href="/">刷新状态</a>';
     }
     return;
   }
   if(!response.ok)throw Error();
   const data=await response.json();
   rows=data.rows;render();
   const expires=data.expires;
   const check=()=>{if(Date.now()>=expires)location.replace('/')};
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
   setTimeout(check,Math.max(1000,expires-Date.now()+1000));
 }catch{
   app.innerHTML='<div class="portal"><main><h1>暂时无法连接</h1><p>请检查网络后重试。</p><a href="/">重新加载</a></main></div>';
 }
}
main();