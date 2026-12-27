'use strict';
/* AMYL Coffee · 约课本地预览
   Data lives in this browser's localStorage only. No backend, no network. */
(function () {
  const STORE_KEY = 'amyl.lessonbooking.v1';
  const HOST_TZ = 'Australia/Melbourne';
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  function detectRole() {
    const marked = document.body && document.body.dataset.role;
    if (marked === 'teacher' || marked === 'student' || marked === 'chooser') return marked;
    if (/\/teacher(?:\/|$)/.test(location.pathname)) return 'teacher';
    if (/\/student(?:\/|$)/.test(location.pathname)) return 'student';
    return 'chooser';
  }
  const ROLE = detectRole();
  const IS_TEACHER = ROLE === 'teacher';
  const IS_STUDENT = ROLE === 'student';
  const IS_CHOOSER = ROLE === 'chooser';
  const ASSET = (IS_TEACHER || IS_STUDENT) ? '../' : '';

  /* ---------- storage ---------- */
  const mem = {};
  const storage = {
    ok: (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch { return false; } })(),
    get(k) { try { return this.ok ? localStorage.getItem(k) : mem[k] ?? null; } catch { return mem[k] ?? null; } },
    set(k, v) { try { if (this.ok) localStorage.setItem(k, v); else mem[k] = v; } catch { mem[k] = v; } }
  };

  const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  function parsePrice(v) {
    if (v === '' || v == null) return null;
    const n = typeof v === 'number' ? v : Number(String(v).trim());
    if (!Number.isFinite(n) || n < 0 || n > 99999) return null;
    return Math.round(n * 100) / 100;
  }
  function normalizeSignup(r, idx, seats, price) {
    const wait = idx >= seats;
    const amount = r && r.amount != null ? parsePrice(r.amount) : (wait ? 0 : (price || 0));
    return {
      name: r && r.name,
      at: (r && r.at) || Date.now(),
      status: (r && r.status) || (wait ? 'waitlist' : 'settled'),
      amount: amount == null ? 0 : amount,
      settledAt: (r && r.settledAt) || (!wait ? ((r && r.at) || Date.now()) : null)
    };
  }
  function normalizeSheet(s) {
    if (!s || typeof s !== 'object') return s;
    if (s.example && (s.price == null || s.price === '')) {
      s.price = s.id === 'example-sheet-latte' ? 68 : 48;
    }
    s.price = parsePrice(s.price);
    s.currency = s.currency || 'AUD';
    const seats = Number(s.seats) || 0;
    s.signups = Array.isArray(s.signups) ? s.signups.map((r, i) => normalizeSignup(r, i, seats, s.price)) : [];
    return s;
  }
  function reindexSignups(s) {
    s.signups.forEach((r, i) => {
      if (i < s.seats) {
        if (r.status === 'waitlist') {
          r.status = 'promoted';
          r.amount = 0;
          r.settledAt = Date.now();
        }
      } else {
        r.status = 'waitlist';
        r.amount = 0;
        r.settledAt = null;
      }
    });
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, cl = 'ic') => '<svg class="' + cl + '" aria-hidden="true"><use href="#' + n + '"/></svg>';
  const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

  function hashPw(pw, salt) {
    let h = 5381;
    const s = salt + '::' + pw;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(16);
  }

  /* ---------- examples (clearly labelled 示例; not real class dates) ---------- */
  function examples() {
    return {
      polls: [
        {
          id: 'example-poll-filter', example: true, course: 'filter',
          title: '手冲咖啡入门 · 约时间', titleEn: 'Pour-over Essentials · Time poll',
          place: '墨尔本 · 线下小班', placeEn: 'Melbourne · in person, small group',
          slotMinutes: 60, dates: ['2027-01-09', '2027-01-10', '2027-01-11'],
          startHour: 10, endHour: 16, tz: HOST_TZ, visibility: 'everyone',
          owner: 'Amy L', createdAt: 1,
          responses: [
            { name: '示例学员 A', slots: ['2027-01-09|10:00', '2027-01-09|11:00', '2027-01-10|13:00', '2027-01-10|14:00', '2027-01-11|14:00'] },
            { name: '示例学员 B', slots: ['2027-01-09|11:00', '2027-01-10|14:00', '2027-01-10|15:00', '2027-01-11|10:00'] },
            { name: '示例学员 C', slots: ['2027-01-10|13:00', '2027-01-10|14:00', '2027-01-11|14:00', '2027-01-11|15:00'] },
            { name: '示例学员 D', slots: ['2027-01-09|14:00', '2027-01-10|14:00', '2027-01-10|15:00'] }
          ]
        },
        {
          id: 'example-poll-latte', example: true, course: 'latte',
          title: '圣诞拉花工坊 · 约时间', titleEn: 'Festive Latte Art · Time poll',
          place: '线上', placeEn: 'Online',
          slotMinutes: 120, dates: ['2027-01-16', '2027-01-17'],
          startHour: 9, endHour: 17, tz: HOST_TZ, visibility: 'everyone',
          owner: 'Amy L', createdAt: 2,
          responses: [
            { name: '示例学员 B', slots: ['2027-01-16|13:00', '2027-01-17|09:00'] },
            { name: '示例学员 E', slots: ['2027-01-16|09:00', '2027-01-16|13:00', '2027-01-17|13:00'] },
            { name: '示例学员 F', slots: ['2027-01-17|09:00', '2027-01-17|13:00'] }
          ]
        }
      ],
      sheets: [
        {
          id: 'example-sheet-cupping', example: true, course: 'cupping',
          title: '咖啡风味杯测 · 结算', titleEn: 'Sensory Cupping · Checkout',
          date: '2027-01-23', time: '14:00', duration: 75,
          place: '墨尔本', placeEn: 'Melbourne', seats: 6, price: 48, currency: 'AUD',
          details: '示例结算课次：并排品尝三支来自不同产区的咖啡，练习闻香、破渣和啜吸。示例价格仅用于演示买单结算。',
          detailsEn: 'Example checkout class: taste three coffees side by side and practise smelling, breaking the crust and slurping. The example price is only for this checkout preview.',
          owner: 'Amy L', createdAt: 3,
          signups: [
            { name: '示例学员 A', at: 1, status: 'settled', amount: 48 },
            { name: '示例学员 C', at: 2, status: 'settled', amount: 48 },
            { name: '示例学员 D', at: 3, status: 'settled', amount: 48 }
          ]
        },
        {
          id: 'example-sheet-latte', example: true, course: 'latte',
          title: '圣诞拉花工坊 · 结算', titleEn: 'Festive Latte Art · Checkout',
          date: '2027-01-24', time: '10:30', duration: 120,
          place: '墨尔本', placeEn: 'Melbourne', seats: 4, price: 68, currency: 'AUD',
          details: '示例结算课次：从打出细腻奶泡开始，练习融合、摆动与收尾。名额满后按顺序进入候补。示例价格仅用于演示买单结算。',
          detailsEn: 'Example checkout class: texture silky milk and practise the pour. When seats are full, later names join the waitlist in order. The example price is only for this checkout preview.',
          owner: 'Amy L', createdAt: 4,
          signups: [
            { name: '示例学员 A', at: 1, status: 'settled', amount: 68 },
            { name: '示例学员 B', at: 2, status: 'settled', amount: 68 },
            { name: '示例学员 E', at: 3, status: 'settled', amount: 68 },
            { name: '示例学员 F', at: 4, status: 'settled', amount: 68 },
            { name: '示例学员 G', at: 5, status: 'waitlist', amount: 0 },
            { name: '示例学员 C', at: 6, status: 'waitlist', amount: 0 }
          ]
        }
      ]
    };
  }

  function load() {
    let d = null;
    try { d = JSON.parse(storage.get(STORE_KEY) || 'null'); } catch { d = null; }
    if (!d || typeof d !== 'object') d = {};
    const ex = examples();
    d.polls = Array.isArray(d.polls) ? d.polls : ex.polls;
    d.sheets = (Array.isArray(d.sheets) ? d.sheets : ex.sheets).map(normalizeSheet);
    d.accounts = Array.isArray(d.accounts) ? d.accounts : [];
    d.likes = Array.isArray(d.likes) ? d.likes : [];
    d.owned = Array.isArray(d.owned) ? d.owned : [];
    d.lang = d.lang === 'en' ? 'en' : 'zh';
    d.session = d.session || null;
    d.viewerTz = d.viewerTz || HOST_TZ;
    d.myNames = d.myNames && typeof d.myNames === 'object' ? d.myNames : {};
    return d;
  }
  let db = load();
  function save() { storage.set(STORE_KEY, JSON.stringify(db)); }

  const COURSES = [
    { id: 'filter', title: '手冲咖啡入门', en: 'Pour-over Essentials', fr: 'Café Filtre', duration: 90, photo: 0,
      detail: '用同一支咖啡豆做两次 V60 手冲，比较研磨粗细与注水节奏带来的甜感变化。课后带走自己调好的冲煮配方。',
      description: 'Brew the same coffee twice with a V60. Taste how grind size and pouring rhythm change the sweetness, and take home your own recipe.' },
    { id: 'latte', title: '圣诞拉花工坊', en: 'Festive Latte Art', fr: 'Art du Latte', duration: 120, photo: 1,
      detail: '从打出细腻奶泡开始，练习融合、摆动与收尾。先倒一颗爱心，再用层叠叶片画一棵圣诞树。',
      description: 'Texture silky milk and practise the height, flow and finish of a pour. Start with a heart, then build a little Christmas tree from layered leaves.' },
    { id: 'cupping', title: '咖啡风味杯测', en: 'Sensory Cupping', fr: 'Dégustation', duration: 75, photo: 2,
      detail: '并排品尝三支来自不同产区的咖啡，练习闻香、破渣和啜吸。在杯测表上记下温度降低时出现的果香与甜感。',
      description: 'Taste three coffees side by side. Learn to smell the grounds, break the crust and slurp, then record how the fruit and sweetness change as each bowl cools.' }
  ];
  const courseOf = (id) => COURSES.find((c) => c.id === id);

  /* ---------- i18n ---------- */
  const S = {
    notice: ['新一期课程尚未开放报名', 'Bookings for our next workshops are not open yet.'],
    navHome: ['首页', 'Home'], navCourses: ['咖啡课程', 'Classes'], navBook: ['课程预约', 'Booking'], navFaq: ['常见问题', 'FAQ'],
    saved: ['我的收藏', 'Saved'], login: ['登录', 'Sign in'], menu: ['菜单', 'Menu'],
    tagline: ['圣诞限定咖啡工坊', 'Christmas Coffee Workshops'], browse: ['浏览课程', 'Explore classes'],
    featured: ['精选课程', 'Featured classes'],
    approx: ['约 ', 'Approx. '], mins: [' 分钟', ' min'], melbourne: ['墨尔本', 'Melbourne'],
    closed: ['暂未开放报名', 'Bookings not open yet'], details: ['课程详情', 'Details'],
    bookTitle: ['约课', 'Book a class'],
    pollKind: ['时间投票', 'Time poll'], sheetKind: ['结算课次', 'Checkout class'],
    pollLead: ['时间还没定？一起找出大家都方便的时间。', 'Time not decided yet? Find a time everyone can make.'],
    pollDesc: ['Amy L 列出候选日期和时段，学员打开链接、填写名字，勾选自己有空的时段。颜色越深，有空的人越多；人最多的时段会被标出。', 'Amy L lists candidate days and time slots. Students open the link, enter a name and tick the slots they are free. Darker cells mean more people are free, and the fullest slot is marked.'],
    pollSteps: [['发起：课程名、地点或线上、时段长度、日期、最早和最晚时间', 'Create: class name, place or online, slot length, dates, earliest and latest hour'], ['分享一个链接给学员', 'Share one link with students'], ['查看结果，颜色最深的就是最合适的时间', 'Read the result: the darkest slot is the best time']],
    sheetLead: ['时间和地点已定，学员买单结算后保留名额。', 'Time and place are set. A seat is held after checkout.'],
    sheetDesc: ['Amy L 设定课程、日期、时间、地点、名额和价格。学员核对订单后确认结算；名额满后，之后的名字按顺序进入候补名单，不会记为已付款名额。', 'Amy L sets the class, date, time, place, seats and price. Students review the order and confirm checkout. When seats are full, later names join the waitlist and are not recorded as a paid seat.'],
    sheetSteps: [['发起：课程名、日期、时间、地点、名额、价格、说明', 'Create: class name, date, time, place, seats, price, details'], ['分享一个链接给学员', 'Share one link with students'], ['满员后进入候补，有人取消时按顺序递补', 'When full, new names wait; if someone cancels, the first on the waitlist moves up']],
    seeExamples: ['查看示例', 'See examples'], createPoll: ['发起时间投票', 'Create a time poll'], createSheet: ['创建结算课次', 'Create a checkout class'],
    exPolls: ['示例时间投票', 'Example time polls'], exSheets: ['示例结算课次', 'Example checkout classes'],
    example: ['示例', 'Example'], exampleNote: ['标有「示例」的课程、日期和价格只用于演示本地预览，不是正式排期或真实学费。', 'Items marked “Example”, including dates and prices, are for this local preview only. They are not a published schedule or real tuition.'],
    respondents: [' 人已回复', ' replied'], signed: [' 人已结算', ' settled'], seatsLeft: ['剩余 ', ''], seatsLeft2: [' 个名额', ' seats left'], full: ['已满员', 'Full'], waitN: [' 人候补', ' on waitlist'],
    localNote: ['本地预览：所有投票和结算只保存在当前浏览器里，不会同步到其他设备，也不会发送邮件。结算页只是预览，不会收取真实款项，也不会收集银行卡信息。', 'Local preview: polls and checkouts are saved only in this browser. They do not sync to other devices, and nothing is emailed. Checkout is a preview: no real payment is taken and no card details are collected.'],
    reservations: ['课程预约', 'Reservations'], soon: ['下期课程，敬请期待', 'More dates coming soon'],
    soonText: ['你可以先收藏感兴趣的课程。开放报名后，这里会显示 Humanitix 活动链接。', 'Save your favourite classes. Humanitix links will appear here when bookings open.'],
    viewCourses: ['查看课程', 'Explore classes'], haveTicket: ['已经有票了？', 'Already have a ticket?'],
    ticketText: ['按票面信息保存上课时间。添加日历不会占用名额，也不会产生费用。', 'Save the time printed on your ticket. A calendar entry does not reserve a place or take payment.'],
    addCal: ['添加到 Google 日历', 'Add to Google Calendar'],
    onsite: ['站内约课', 'Book on this site'], onsiteText: ['时间未定用「时间投票」，时间已定用「买单结算」。', 'Use a time poll when the time is open, or checkout when it is fixed.'],
    goBooking: ['前往约课', 'Go to booking'],
    calTitle: ['课程日历', 'Class calendar'], melbTime: ['墨尔本当地时间', 'Melbourne time'], today: ['今天', 'Today'],
    prevM: ['上个月', 'Previous month'], nextM: ['下个月', 'Next month'],
    noDay: ['当日暂无课程', 'No classes on this day'], noMonth: ['本月暂无排期', 'No dates this month'],
    calNote: ['新场次公布后，上课日期将标上红点。', 'New class dates will be marked with a red dot.'],
    faq: ['常见问题', 'Questions'],
    footNote: ['本地预览 · 数据只保存在这台设备的浏览器里', 'Local preview · data stays in this browser on this device'],
    reset: ['恢复示例课程', 'Restore example lessons'],
    back: ['返回首页', 'Back to home'], copyLink: ['复制链接', 'Copy link'], copied: ['链接已复制', 'Link copied'],
    copyStudent: ['复制学员链接', 'Copy student link'],
    shareHint: ['把这个链接发给学员即可打开这一页。本地预览中，对方需要在同一浏览器里才能看到数据。', 'Send this link to students to open this page. In this local preview, others only see the data in the same browser.'],
    shareHintTeacher: ['这是学员版链接。发给学员后，他们会打开学生版页面来勾选时间或买单结算。本地预览中，对方需要在同一浏览器里才能看到数据。', 'This is the student link. Students open the student page to mark times or check out. In this local preview, others only see the data in the same browser.'],
    roleStudent: ['学生版', 'Student'], roleTeacher: ['教师版', 'Teacher'],
    toTeacher: ['教师版', 'Teacher version'], toStudent: ['学生版', 'Student version'],
    teacherLead: ['点选日历上的日期，直接发布当天的上课时间。学员会在学生版日历里看到这些时间。', 'Pick a date on the calendar and publish that day’s class time. Students see the published times on the student calendar.'],
    teacherNote: ['教师版和学员版分开。本页只是本地预览里的教师入口，没有密码保护。', 'Teacher and student versions are separate. This page is a local preview entrance for the teacher and is not password-protected.'],
    studentLead: ['在日历上选择已发布的上课时间，然后买单结算。', 'Choose a published class time on the calendar, then check out.'],
    goCourses: ['浏览课程', 'Explore classes'],
    teacherOnly: ['这一页属于教师版。', 'This page belongs to the teacher version.'],
    chooseTitle: ['请选择入口', 'Choose a version'],
    chooseLead: ['教师版用来发布上课时间，学生版用来选时间上课。', 'Teachers publish class times. Students choose a time and book a class.'],
    teacherChoice: ['发布上课时间，并在日历上查看已发布的场次。', 'Publish class times and see them on the calendar.'],
    studentChoice: ['在日历上选择上课时间并买单结算。', 'Choose a class time on the calendar and check out.'],
    enterTeacher: ['进入教师版', 'Open teacher version'],
    enterStudent: ['进入学生版', 'Open student version'],
    backChoice: ['重新选择', 'Choose again'],
    publishDay: ['发布这一天的上课时间', 'Publish a class time for this day'],
    publishBtn: ['发布到日历', 'Publish to calendar'],
    publishedOk: ['已发布到日历', 'Published to the calendar'],
    bookTime: ['去结算', 'Check out'],
    pickTime: ['选择上课时间', 'Choose a class time'],
    calTeacherHint: ['点选日期后，可在下方发布当天的课程、时间、名额和价格。', 'Select a date, then publish the class, time, seats and price below.'],
    calStudentHint: ['点选有红点的日期，选择上课时间后买单结算。', 'Select a date with a red dot, then choose a class time to check out.'],
    yourName: ['你的名字', 'Your name'], namePh: ['填写名字', 'Enter your name'],
    saveAvail: ['保存我的时间', 'Save my availability'], savedAvail: ['已保存你的空闲时间', 'Your availability is saved'],
    needName: ['请先填写名字。', 'Please enter your name first.'],
    tickHint: ['点击格子勾选你有空的时段，再保存。再次点击可取消。', 'Tap the slots you are free, then save. Tap again to untick.'],
    showTz: ['显示时区', 'Show times in'], hostTz: ['课程时区', 'Class time zone'],
    results: ['投票结果', 'Results'], people: ['参与的人', 'People'],
    best: ['目前最合适的时间', 'Best time so far'], noVotes: ['还没有人投票。', 'No votes yet.'],
    leadMark: ['人最多', 'Most free'], mineMark: ['我的选择', 'My picks'], hidden: ['结果仅发起人可见。', 'Results are visible only to the organiser.'],
    unlock: ['我是发起人', 'I am the organiser'],
    lessonName: ['课程名称', 'Class name'], place: ['地点或线上', 'Place or online'], slotLen: ['时段长度', 'Slot length'],
    dates: ['候选日期', 'Candidate dates'], addDate: ['添加日期', 'Add date'], earliest: ['最早开始', 'Earliest start'], latest: ['最晚结束', 'Latest end'],
    visibility: ['结果可见范围', 'Who can see results'], visAll: ['所有人可见', 'Everyone'], visOwner: ['仅发起人可见', 'Organiser only'],
    minutes: [' 分钟', ' min'], create: ['创建并生成链接', 'Create and get link'],
    needTitle: ['请填写课程名称。', 'Please enter a class name.'], needDates: ['请至少添加一个日期。', 'Add at least one date.'],
    badHours: ['最晚结束时间要晚于最早开始时间，并至少容纳一个时段。', 'The latest end must be after the earliest start and fit at least one slot.'],
    date: ['日期', 'Date'], time: ['时间', 'Time'], seats: ['名额', 'Seats'], priceLabel: ['价格（澳元）', 'Price (AUD)'],
    detailLabel: ['课程说明', 'Details'], duration: ['时长（分钟）', 'Duration (minutes)'],
    remaining: ['剩余名额', 'Seats left'], confirmed: ['已结算', 'Settled'], waitlist: ['候补名单', 'Waitlist'],
    signUp: ['确认结算', 'Confirm checkout'], signedOk: ['结算完成，已为你保留名额。', 'Checkout complete. Your seat is held.'],
    waitOk: ['名额已满，你已加入候补名单。候补不会记为已付款名额。', 'Seats are full. You are on the waitlist. A waitlist place is not a paid seat.'],
    dupName: ['这个名字已经结算或候补了。', 'This name is already checked out or on the waitlist.'],
    cancel: ['取消', 'Cancel'], none: ['暂无', 'None yet'],
    seatsBad: ['名额请填写 1 到 200 之间的整数。', 'Enter a whole number of seats from 1 to 200.'],
    priceBad: ['请填写 0 到 99999 之间的价格。', 'Enter a price from 0 to 99999.'],
    examplePrice: ['示例价格', 'Example price'],
    checkoutKind: ['买单结算', 'Checkout'],
    checkoutTitle: ['核对订单', 'Review order'],
    checkoutLead: ['请核对课程、日期、时间和金额，填写名字后确认结算。', 'Review the class, date, time and amount, enter your name, then confirm checkout.'],
    previewPay: ['这是预览结算：不会收取真实款项，也不会收集银行卡号或其他支付信息。确认后，这笔预约只记在当前浏览器里。', 'This is a preview checkout: no real payment is taken, and no card number or other payment details are collected. After you confirm, the booking is stored only in this browser.'],
    orderClass: ['课程', 'Class'], orderDate: ['日期', 'Date'], orderTime: ['时间', 'Time'], orderPrice: ['单价', 'Price'],
    orderTotal: ['合计', 'Total'], confirmCheckout: ['确认结算', 'Confirm checkout'],
    receiptTitle: ['结算完成', 'Checkout complete'],
    receiptLead: ['这笔预约已在本浏览器记为已结算。', 'This booking is recorded as settled in this browser.'],
    receiptPreview: ['预览记录：没有发生真实付款，也没有收集银行卡信息。', 'Preview record: no real payment was taken, and no card details were collected.'],
    backToClass: ['返回课次', 'Back to class'],
    goCheckout: ['去结算', 'Go to checkout'],
    joinWait: ['加入候补', 'Join waitlist'],
    waitLead: ['名额已满。加入候补不会占用已付款名额，也不会结算。', 'This class is full. Joining the waitlist does not hold a paid seat and does not check out.'],
    needPrice: ['教师尚未设定价格，暂时不能结算。', 'The teacher has not set a price yet, so checkout is not available.'],
    settledStatus: ['已结算', 'Settled'], waitStatus: ['候补', 'Waitlist'], promotedStatus: ['候补递补', 'Moved up from waitlist'],
    bookingStatus: ['状态', 'Status'],
    settledAmount: ['结算金额', 'Amount'], settledSum: ['已结算合计', 'Settled total'],
    fullCheckout: ['名额已满，不能确认已付款名额。你可以返回课次加入候补。', 'This class is full, so a paid seat cannot be confirmed. Go back to the class to join the waitlist.'],
    teacherBookHint: ['学员买单结算后，这里会显示名字、状态和金额。', 'After a student checks out, their name, status and amount appear here.'],
    needDateTime: ['请填写日期和时间。', 'Please enter the date and time.'],
    account: ['账户', 'Account'], displayName: ['显示名称', 'Display name'], password: ['密码', 'Password'],
    register: ['注册', 'Create account'], logout: ['退出登录', 'Sign out'],
    acctHint: ['只需要显示名称和密码，不需要邮箱。账户只保存在这台设备的浏览器里。', 'Only a display name and a password are needed, no email. The account is stored only in this browser on this device.'],
    acctExists: ['这个名称已经注册，请直接登录。', 'This name is already registered. Please sign in.'],
    badLogin: ['名称或密码不正确。', 'Name or password is incorrect.'],
    needAcct: ['请填写显示名称和密码（至少 4 位）。', 'Enter a display name and a password of at least 4 characters.'],
    welcome: ['已登录：', 'Signed in: '], loggedOut: ['已退出登录', 'Signed out'],
    mine: ['我的课程', 'My lessons'], mineHint: ['这里列出你在这个浏览器里创建的课程，以及示例课程。', 'Lessons created in this browser, plus the examples.'],
    open: ['打开', 'Open'], remove: ['删除', 'Delete'], confirmDel: ['确定删除这个课程吗？', 'Delete this lesson?'],
    notFound: ['没有找到这个课程。它可能是在别的浏览器里创建的，本地预览的数据不会跨设备同步。', 'This lesson was not found. It may have been created in another browser; local preview data does not sync across devices.'],
    savedEmpty: ['还没有收藏的课程。', 'No saved classes yet.'],
    savedOn: ['已加入我的收藏', 'Saved'], savedOff: ['已移出收藏', 'Removed from saved'],
    close: ['关闭', 'Close'],
    calDialog: ['请按票面填写墨尔本当地日期、开始时间与时长。此操作只生成 Google 日历链接，不会完成报名。', 'Enter the Melbourne date, start time and duration from your ticket. This only prepares a Google Calendar link and does not book a place.'],
    openGcal: ['打开 Google 日历', 'Open Google Calendar'],
    tzNote: ['时间按所选时区显示。', 'Times are shown in the selected time zone.'],
    created: ['已创建', 'Created'],
    ownerOnly: ['仅发起人可见', 'Organiser only'],
    you: ['（我）', ' (me)'],
    promoted: ['已取消，候补第一位已递补。', 'Cancelled. The first person on the waitlist moved up.'],
    cancelled: ['已取消预约', 'Booking cancelled'],
    restored: ['示例课程已恢复', 'Example lessons restored'],
    votes: [' 人有空', ' free'],
    slotOf: ['时段', 'Slot'],
    placeOnline: ['线上', 'Online'],
    host: ['发起人', 'Organiser'],
    editMine: ['修改我的时间', 'Edit my availability'],
    linkLabel: ['分享链接', 'Share link'],
    newPollTitle: ['发起时间投票', 'Create a time poll'],
    newSheetTitle: ['创建结算课次', 'Create a checkout class'],
    coursePick: ['关联课程（可选）', 'Related class (optional)'],
    noneOpt: ['不关联', 'None'],
    lockedHint: ['结果仅发起人可见。学员版不会显示这些结果。', 'Results are visible only to the organiser. The student version does not show them.']
  };
  const t = (k) => (S[k] ? S[k][db.lang === 'en' ? 1 : 0] : k);
  const L = (zh, en) => (db.lang === 'en' ? en : zh);
  const titleOf = (x) => (db.lang === 'en' && x.titleEn ? x.titleEn : x.title);
  const placeOf = (x) => (db.lang === 'en' && x.placeEn ? x.placeEn : x.place) || '';
  function money(n) {
    const v = parsePrice(n);
    if (v == null) return L('价格待定', 'Price not set');
    return 'A$' + (Number.isInteger(v) ? String(v) : v.toFixed(2));
  }
  function priceText(s) {
    const label = money(s && s.price);
    return s && s.example && parsePrice(s.price) != null ? t('examplePrice') + ' ' + label : label;
  }
  function settledTotal(s) {
    return confirmedOf(s).reduce((sum, r) => sum + (r.status === 'settled' ? (parsePrice(r.amount) || 0) : 0), 0);
  }
  function statusLabel(r) {
    if (r.status === 'waitlist') return t('waitStatus');
    if (r.status === 'promoted') return t('promotedStatus');
    return t('settledStatus');
  }

  /* ---------- dates & time zones ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  function partsIn(ms, tz) {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return { date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute };
  }
  function zonedToUtc(date, time, tz) {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    let guess = Date.UTC(y, m - 1, d, hh, mm);
    for (let i = 0; i < 3; i++) {
      const p = partsIn(guess, tz);
      const [py, pm, pd] = p.date.split('-').map(Number);
      const [ph, pmi] = p.time.split(':').map(Number);
      const asUtc = Date.UTC(py, pm - 1, pd, ph, pmi);
      const diff = asUtc - guess;
      if (!diff) break;
      guess -= diff;
    }
    return guess;
  }
  function convert(date, time, fromTz, toTz) {
    if (fromTz === toTz) return { date, time };
    return partsIn(zonedToUtc(date, time, fromTz), toTz);
  }
  function addMin(time, mins) {
    const [h, m] = time.split(':').map(Number);
    const v = h * 60 + m + mins;
    return pad(Math.floor(v / 60) % 24) + ':' + pad(v % 60);
  }
  function fmtDate(date, opts) {
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat(db.lang === 'en' ? 'en-AU' : 'zh-CN', Object.assign({ timeZone: 'UTC' }, opts || { month: 'short', day: 'numeric', weekday: 'short' })).format(dt);
  }
  function fmtLong(date) {
    return fmtDate(date, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
  }
  function melbourneToday() { return partsIn(Date.now(), HOST_TZ).date; }

  function slotRows(poll) {
    const rows = [];
    for (let m = poll.startHour * 60; m + poll.slotMinutes <= poll.endHour * 60; m += poll.slotMinutes) rows.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));
    return rows;
  }

  /* ---------- routing ---------- */
  function siteRootPath() {
    let p = location.pathname || '/';
    p = p.replace(/\/(?:teacher|student)(?:\/index\.html)?\/?$/, '/');
    if (/\/index\.html$/.test(p)) p = p.replace(/\/index\.html$/, '/');
    if (!p.endsWith('/')) p += '/';
    return p;
  }
  function roleHref(role) {
    if (location.protocol === 'file:') {
      if (role === 'chooser') return IS_CHOOSER ? './index.html' : '../index.html';
      if (IS_CHOOSER) return role + '/index.html';
      return (ROLE === role ? './' : '../' + role + '/') + 'index.html';
    }
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.pathname = role === 'chooser' ? siteRootPath() : siteRootPath() + role + '/';
    return u.href;
  }
  function studentPageUrl(kind, id) {
    const route = '#/' + kind + '/' + encodeURIComponent(id);
    if (location.protocol === 'file:') {
      if (IS_STUDENT) return './index.html' + route;
      if (IS_CHOOSER) return 'student/index.html' + route;
      return '../student/index.html' + route;
    }
    const u = new URL(location.href);
    u.pathname = siteRootPath() + 'student/';
    u.search = '';
    u.hash = route;
    return u.href;
  }
  function otherRoleHref() {
    return roleHref(IS_TEACHER ? 'student' : 'teacher');
  }
  function chooserLessonRedirect() {
    if (!IS_CHOOSER) return false;
    const q = new URLSearchParams(location.search);
    const h = location.hash || '';
    let kind = '', id = '';
    if (q.get('poll')) { kind = 'poll'; id = q.get('poll'); }
    else if (q.get('sheet')) { kind = 'sheet'; id = q.get('sheet'); }
    else {
      const m = h.match(/^#\/(poll|sheet)\/([^/?#]+)/);
      if (m) { kind = m[1]; id = decodeURIComponent(m[2]); }
    }
    if (!kind) return false;
    location.replace(studentPageUrl(kind, id));
    return true;
  }
  function parseRoute() {
    const q = new URLSearchParams(location.search);
    if (q.get('poll')) return { name: 'poll', id: q.get('poll') };
    if (q.get('sheet')) return { name: 'sheet', id: q.get('sheet') };
    const h = location.hash || '';
    const m = h.match(/^#\/(poll|sheet|checkout|receipt)\/([^/?#]+)/);
    if (m) return { name: m[1], id: decodeURIComponent(m[2]) };
    const mc = h.match(/^#\/course\/([^/?#]+)/);
    if (mc) return { name: 'course', id: decodeURIComponent(mc[1]) };
    const m2 = h.match(/^#\/(new-poll|new-sheet|account|mine)(?:\?([^#]*))?/);
    if (m2) {
      const course = new URLSearchParams(m2[2] || '').get('course') || '';
      return { name: m2[1], course: courseOf(course) ? course : '' };
    }
    const sec = h.match(/^#\/?(courses|booking|schedule|faq|home)?$/);
    return { name: 'home', section: sec && sec[1] ? sec[1] : '' };
  }
  function linkFor(kind, id) {
    return studentPageUrl(kind, id);
  }
  function teacherBlocked(name) {
    return !IS_TEACHER && (name === 'new-poll' || name === 'new-sheet' || name === 'mine');
  }

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('up');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('up'), 2200);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }

  /* ---------- chrome ---------- */
  function renderChrome(route) {
    document.documentElement.lang = db.lang === 'en' ? 'en' : 'zh-Hans';
    const nav = IS_CHOOSER ? [] : IS_TEACHER
      ? [
          ['#/', t('navHome'), route.name === 'home'],
          ['#/schedule', t('calTitle'), route.section === 'schedule'],
          ['#/new-poll', t('createPoll'), route.name === 'new-poll'],
          ['#/mine', t('mine'), route.name === 'mine']
        ]
      : [
          ['#/', t('navHome'), route.name === 'home'],
          ['#/courses', t('navCourses'), route.name === 'course'],
          ['#/schedule', t('calTitle'), route.section === 'schedule'],
          ['#/booking', t('navBook'), ['poll', 'sheet', 'checkout', 'receipt'].includes(route.name)]
        ];
    $('#nav').innerHTML = nav.map(([href, label, on]) => '<a href="' + href + '"' + (on ? ' class="active"' : '') + '>' + label + '</a>').join('');
    $('#lang span').textContent = db.lang === 'en' ? '中' : 'EN';
    $('#lang').setAttribute('aria-label', db.lang === 'en' ? '切换为中文' : 'Switch to English');
    $('#my span').textContent = t('saved');
    $('#acctLink').textContent = db.session ? db.session : t('login');
    $('#menuBtn').setAttribute('aria-label', t('menu'));
    $('#footStatus').textContent = L('圣诞咖啡工坊', 'Christmas Coffee Workshops');
    $('#footNote').textContent = t('footNote');
    $('#resetBtn').textContent = t('reset');
    const sw = $('#roleSwitch');
    if (sw && !IS_CHOOSER) {
      sw.href = otherRoleHref();
      sw.textContent = IS_TEACHER ? t('toStudent') : t('toTeacher');
    }
    const choice = $('#choiceLink');
    if (choice) {
      choice.href = roleHref('chooser');
      choice.textContent = t('backChoice');
    }
    document.querySelectorAll('header .logo').forEach((el) => {
      let badge = el.querySelector('.rolebadge');
      if (IS_CHOOSER) { if (badge) badge.remove(); return; }
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'rolebadge';
        el.appendChild(badge);
      }
      badge.textContent = IS_TEACHER ? t('roleTeacher') : t('roleStudent');
    });
    document.title = IS_TEACHER
      ? (db.lang === 'en' ? 'Amylcoffee.com · Teacher · Booking' : 'Amylcoffee.com · 教师版 · 约课')
      : IS_STUDENT
        ? (db.lang === 'en' ? 'Amylcoffee.com · Student · Booking' : 'Amylcoffee.com · 学生版 · 约课')
        : (db.lang === 'en' ? 'Amylcoffee.com · Choose a version' : 'Amylcoffee.com · 选择教师版或学生版');
  }

  const head = (zh, en, fr) => '<div class="head">' + icon('sprig', 'twig') + '<h2>' + L(zh, en) + '</h2>' + icon('sprig', 'twig') + '</div><p class="french">' + fr + '</p>';
  const photo = (c) => '<span class="photo" style="--x:' + (c ? c.photo * 50 : 0) + '%" aria-hidden="true"></span>';
  const exBadge = (x) => (x.example ? '<span class="example">' + t('example') + '</span>' : '');

  /* ---------- home ---------- */
  let calMonth = null; // {y, m}
  let calSel = null;

  function lessonItem(kind, x) {
    const c = courseOf(x.course);
    let meta = '';
    if (kind === 'poll') meta = x.responses.length + t('respondents') + ' · ' + x.slotMinutes + t('minutes');
    else {
      const conf = confirmedOf(x).length;
      const left = Math.max(0, x.seats - conf);
      meta = fmtDate(x.date) + ' ' + x.time + ' · ' + priceText(x) + ' · ' + (left ? t('seatsLeft') + left + t('seatsLeft2') : t('full'));
    }
    return '<a class="lesson" href="#/' + kind + '/' + encodeURIComponent(x.id) + '">'
      + (c ? photo(c) : '<span class="glyph">' + icon(kind === 'poll' ? 'calendar' : 'ticket') + '</span>')
      + '<span class="grow"><span class="kind">' + (kind === 'poll' ? t('pollKind') : t('sheetKind')) + '</span>'
      + '<h4>' + esc(titleOf(x)) + ' ' + exBadge(x) + '</h4><p>' + esc(meta) + (placeOf(x) ? ' · ' + esc(placeOf(x)) : '') + '</p>'
      + '<span class="rowgo">' + L('打开', 'Open') + '</span></span></a>';
  }

  function smallCalendar() {
    return '<div class="sidecal" id="schedule"><div id="workshopCalendar"><p class="sidecal-title">' + t('calTitle') + '<small>' + t('melbTime') + '</small></p>'
      + '<div id="monthView">' + monthHtml() + '</div><div id="dayPlan">' + dayPlanHtml() + '</div></div></div>';
  }
  function sheetsOn(date) {
    return db.sheets.filter((s) => s.date === date).slice().sort((a, b) => String(a.time).localeCompare(String(b.time)));
  }
  function ensureCal() {
    const today = melbourneToday();
    if (!calMonth) {
      const upcoming = db.sheets.map((s) => s.date).filter(Boolean).sort();
      const pick = upcoming.find((d) => d >= today) || upcoming[0] || today;
      const [y, m] = pick.split('-').map(Number);
      calMonth = { y, m };
      calSel = pick;
    }
    if (!calSel) calSel = today;
  }

  function bookStack(courseId) {
    if (!IS_TEACHER) {
      return '<div class="stack">'
        + '<a class="primary" href="#/schedule">' + t('pickTime') + '</a>'
        + '<a class="primary" href="#/courses">' + t('goCourses') + '</a>'
        + '<p class="stacknote">' + t('studentLead') + '</p>'
        + '</div>';
    }
    const q = courseId ? '?course=' + courseId : '';
    return '<div class="stack">'
      + '<a class="primary" href="#/schedule">' + t('publishDay') + '</a>'
      + '<a class="primary" href="#/new-poll' + q + '">' + t('createPoll') + '</a>'
      + '<p class="stacknote">' + t('calTeacherHint') + '</p>'
      + '</div>';
  }

  function courseRows() {
    return '<div class="courselist">' + COURSES.map((c) => '<a class="courserow" href="#/course/' + c.id + '">'
      + '<span class="thumb">' + photo(c) + '</span>'
      + '<span class="grow"><span class="rowtitle">' + esc(L(c.title, c.en)) + '</span> <span class="fr">' + c.fr + '</span>'
      + '<span class="rowmeta">' + t('approx') + c.duration + t('mins') + ' · ' + t('melbourne') + ' · ' + t('closed') + '</span>'
      + '<span class="rowgo">' + t('details') + '</span></span></a>').join('') + '</div>';
  }

  function renderChooser() {
    app.className = 'home';
    app.innerHTML = '<div class="parisbanner" role="img" aria-label="' + L('巴黎雪景：圣诞树、埃菲尔铁塔与 Amyl Coffee 咖啡馆', 'Paris in the snow: a Christmas tree, the Eiffel Tower and the Amyl Coffee café') + '"></div>'
      + '<section class="topblock homeintro wrap" id="home">'
      + '<div class="topinfo">'
      + '<img class="script" src="' + ASSET + 'assets/title-script.webp" width="2172" height="724" alt="Amylcoffee.com">'
      + '<h1>' + t('chooseTitle') + '</h1>'
      + '<p class="summary">' + t('chooseLead') + '</p>'
      + '</div></section>'
      + '<section class="wrap choicewrap" id="choose">'
      + '<div class="choices">'
      + '<a class="choice" href="' + roleHref('teacher') + '"><span class="overline">' + t('roleTeacher') + '</span><h3>' + t('roleTeacher') + '</h3>'
      + '<p class="desc">' + t('teacherChoice') + '</p><span class="primary">' + t('enterTeacher') + '</span></a>'
      + '<a class="choice" href="' + roleHref('student') + '"><span class="overline">' + t('roleStudent') + '</span><h3>' + t('roleStudent') + '</h3>'
      + '<p class="desc">' + t('studentChoice') + '</p><span class="primary">' + t('enterStudent') + '</span></a>'
      + '</div>'
      + '<p class="localnote">' + t('exampleNote') + '<br>' + t('localNote') + '<br>' + t('teacherNote') + '</p>'
      + '</section>';
  }

  function renderHome() {
    if (IS_CHOOSER) { renderChooser(); return; }
    app.className = 'home';
    const polls = db.polls.map((p) => lessonItem('poll', p)).join('') || '<p class="empty">' + t('none') + '</p>';
    const sheets = db.sheets.map((s) => lessonItem('sheet', s)).join('') || '<p class="empty">' + t('none') + '</p>';
    app.innerHTML = '<div class="parisbanner" role="img" aria-label="' + L('巴黎雪景：圣诞树、埃菲尔铁塔与 Amyl Coffee 咖啡馆', 'Paris in the snow: a Christmas tree, the Eiffel Tower and the Amyl Coffee café') + '"></div>'
      + '<section class="topblock homeintro wrap" id="home">'
      + '<div class="topinfo">'
      + '<img class="script" src="' + ASSET + 'assets/title-script.webp" width="2172" height="724" alt="Amylcoffee.com">'
      + '<h1>' + (IS_TEACHER ? t('roleTeacher') + ' · ' + t('tagline') : t('roleStudent') + ' · ' + t('tagline')) + '</h1>'
      + '<p class="summary">' + (IS_TEACHER ? t('teacherLead') : t('studentLead')) + '</p>'
      + '<p class="status"><span class="statuspair"><span>' + L('报名状态', 'Bookings') + '</span><b>' + t('closed') + '</b></span></p>'
      + bookStack() + '</div></section>'

      + '<section class="lower wrap">'
      + '<div class="intro"><h2>' + L('圣诞咖啡工坊', 'Christmas Coffee Workshops') + ' <span>INTRODUCTION.</span></h2>'
      + '<ul>'
      + '<li>' + L('三门小班课：手冲咖啡入门、圣诞拉花工坊、咖啡风味杯测。', 'Three small-group classes: Pour-over Essentials, Festive Latte Art and Sensory Cupping.') + '</li>'
      + '<li>' + (IS_TEACHER ? t('calTeacherHint') : t('calStudentHint')) + '</li>'
      + '<li>' + L('时间投票：Amy L 列出候选日期和时段，学员勾选自己有空的时间，找出大家都方便的时段。', 'Time poll: Amy L lists candidate days and slots; students tick when they are free to find a time that suits everyone.') + '</li>'
      + '<li>' + L('已发布的课次在学生版买单结算。名额满后进入候补，候补不会记为已付款名额。', 'Published classes are checked out on the student page. When a class is full, later names join the waitlist and are not recorded as a paid seat.') + '</li>'
      + (IS_TEACHER ? '<li>' + t('teacherNote') + '</li>' : '')
      + '</ul>'
      + '<p class="actions-inline"><a href="#/poll/example-poll-filter">' + t('pollKind') + ' · ' + t('seeExamples') + '</a><a href="#/sheet/example-sheet-latte">' + t('sheetKind') + ' · ' + t('seeExamples') + '</a>'
      + (IS_TEACHER ? '<a href="#/mine">' + t('mine') + '</a>' : '') + '</p>'
      + '</div>'
      + smallCalendar()
      + '</section>'

      + '<section class="courses wrap" id="courses"><h2>' + t('navCourses') + '</h2>' + courseRows() + '</section>'

      + '<section class="booking wrap" id="booking"><h2>' + (IS_TEACHER ? t('mine') : t('bookTitle')) + '</h2>'
      + '<div class="subhead"><h3>' + t('pollKind') + '</h3>' + (IS_TEACHER ? '<a href="#/new-poll">' + t('createPoll') + '</a>' : '') + '</div><div class="lessonlist">' + polls + '</div>'
      + '<div class="subhead"><h3>' + t('sheetKind') + '</h3>' + (IS_TEACHER ? '<a href="#/new-sheet">' + t('createSheet') + '</a>' : '') + '</div><div class="lessonlist">' + sheets + '</div>'
      + '<p class="localnote">' + t('exampleNote') + '<br>' + t('localNote') + (IS_TEACHER ? '<br>' + t('teacherNote') : '') + '</p>'
      + '</section>';
  }

  const POINTS = {
    filter: {
      zh: ['用同一支咖啡豆做两次 V60 手冲', '比较研磨粗细与注水节奏带来的甜感变化', '课后带走自己调好的冲煮配方'],
      en: ['Brew the same coffee twice with a V60', 'Taste how grind size and pouring rhythm change the sweetness', 'Take home your own recipe']
    },
    latte: {
      zh: ['从打出细腻奶泡开始', '练习融合、摆动与收尾', '先倒一颗爱心，再用层叠叶片画一棵圣诞树'],
      en: ['Start by texturing silky milk', 'Practise the height, flow and finish of a pour', 'Pour a heart, then build a little Christmas tree from layered leaves']
    },
    cupping: {
      zh: ['并排品尝三支来自不同产区的咖啡', '练习闻香、破渣和啜吸', '在杯测表上记下温度降低时出现的果香与甜感'],
      en: ['Taste three coffees side by side', 'Practise smelling the grounds, breaking the crust and slurping', 'Record how the fruit and sweetness change as each bowl cools']
    }
  };

  function renderCourse(id) {
    const c = courseOf(id);
    app.className = 'course';
    if (!c) { app.innerHTML = notFound(); return; }
    const pts = POINTS[c.id][db.lang === 'en' ? 'en' : 'zh'];
    app.innerHTML = '<p class="wrap crumbwrap"><a class="crumb" href="#/courses">' + icon('next') + t('navCourses') + '</a></p>'
      + '<section class="topblock wrap">'
      + '<figure class="topphoto coursepic">' + photo(c) + '</figure>'
      + '<div class="topinfo">'
      + '<h1>' + esc(L(c.title, c.en)) + '</h1>'
      + '<p class="summary"><span class="fr">' + c.fr + '</span> · ' + esc(L(c.detail, c.description)) + '</p>'
      + '<p class="status"><span class="statuspair"><span>' + L('时长', 'Duration') + '</span><b>' + t('approx') + c.duration + t('mins') + '</b></span><span class="sep">·</span><span class="statuspair"><span>' + L('报名状态', 'Bookings') + '</span><b>' + t('closed') + '</b></span></p>'
      + bookStack(c.id) + '</div></section>'
      + '<section class="lower wrap">'
      + '<div class="intro"><h2>' + esc(L(c.title, c.en)) + ' <span>INTRODUCTION.</span></h2>'
      + '<ul>' + pts.map((x) => '<li>' + esc(x) + '</li>').join('')
      + '<li>' + t('approx').trim() + ' ' + c.duration + t('mins') + ' · ' + t('melbourne') + '</li>'
      + '<li>' + t('closed') + ' · ' + t('soon') + '</li></ul>'
      + '<div class="othercourses"><h3>' + L('其他课程', 'Other classes') + '</h3>'
      + COURSES.filter((o) => o.id !== c.id).map((o) => '<a href="#/course/' + o.id + '">' + esc(L(o.title, o.en)) + ' <span class="fr">' + o.fr + '</span></a>').join('')
      + '</div></div>'
      + smallCalendar()
      + '</section>';
  }

  function monthHtml() {
    const today = melbourneToday();
    ensureCal();
    const { y, m } = calMonth;
    const first = new Date(Date.UTC(y, m - 1, 1));
    const lead = (first.getUTCDay() + 6) % 7; // Monday first
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const wd = db.lang === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['一', '二', '三', '四', '五', '六', '日'];
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const ds = y + '-' + pad(m) + '-' + pad(d);
      const has = sheetsOn(ds).length > 0;
      cells += '<button type="button" class="mday' + (ds === today ? ' is-today' : '') + (has ? ' has-class' : '') + '" data-day="' + ds + '" aria-pressed="' + (ds === calSel) + '"><span>' + d + '</span>'
        + (has ? '<i><b></b></i>' : '') + '</button>';
    }
    const label = db.lang === 'en' ? new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first) : y + '年' + m + '月';
    return '<div class="month-rail"><button type="button" class="month-turn" data-month="-1" aria-label="' + t('prevM') + '">' + icon('prev') + '</button><strong>' + label + '</strong>'
      + '<button type="button" class="month-turn" data-month="1" aria-label="' + t('nextM') + '">' + icon('next') + '</button><button type="button" class="month-today" data-month="0">' + t('today') + '</button></div>'
      + '<div class="month-days weekdays">' + wd.map((w) => '<span>' + w + '</span>').join('') + '</div><div class="month-days">' + cells + '</div>'
      + '<div class="month-key"><span><i></i>' + L('有课程', 'Class scheduled') + '</span><span><i></i>' + t('today') + '</span></div>';
  }
  function dayPlanHtml() {
    ensureCal();
    const list = sheetsOn(calSel);
    const items = list.map((s) => {
      const left = Math.max(0, s.seats - confirmedOf(s).length);
      const priced = parsePrice(s.price) != null;
      const action = IS_TEACHER ? t('open') : (!left ? t('joinWait') : (priced ? t('bookTime') : t('open')));
      return '<div class="plan-item"><div class="plan-course"><strong>' + esc(titleOf(s)) + '</strong> ' + exBadge(s)
        + '<time>' + esc(s.time) + '</time></div>'
        + '<p class="plan-meta">' + esc(placeOf(s) || '—') + ' · ' + esc(priceText(s)) + ' · ' + (left ? t('seatsLeft') + left + t('seatsLeft2') : t('full')) + '</p>'
        + '<a class="plan-book" href="#/' + (!IS_TEACHER && left && priced ? 'checkout' : 'sheet') + '/' + encodeURIComponent(s.id) + '">' + action + '</a></div>';
    }).join('');
    let extra = '';
    if (IS_TEACHER) {
      extra = '<form class="calpublish" id="calPublish" novalidate>'
        + '<h4>' + t('publishDay') + '</h4>'
        + '<p class="hintline">' + fmtLong(calSel) + ' · ' + t('melbTime') + '</p>'
        + '<label class="f" for="calCourse">' + t('coursePick') + '</label><select class="f" id="calCourse">' + courseOptions('') + '</select>'
        + '<label class="f" for="calTitle">' + t('lessonName') + '</label><input class="f" id="calTitle" maxlength="80">'
        + '<div class="row2"><div><label class="f" for="calTime">' + t('time') + '</label><input class="f" type="time" id="calTime"></div>'
        + '<div><label class="f" for="calSeats">' + t('seats') + '</label><input class="f" type="number" id="calSeats" min="1" max="200" value="6"></div></div>'
        + '<label class="f" for="calPrice">' + t('priceLabel') + '</label><input class="f" type="number" id="calPrice" min="0" max="99999" step="0.01" inputmode="decimal" placeholder="0">'
        + '<label class="f" for="calPlace">' + t('place') + '</label><input class="f" id="calPlace" maxlength="80" placeholder="' + L('例如：墨尔本 / 线上', 'e.g. Melbourne / Online') + '">'
        + '<label class="f" for="calDur">' + t('duration') + '</label><input class="f" type="number" id="calDur" min="15" max="480" placeholder="90">'
        + '<label class="f" for="calDet">' + t('detailLabel') + '</label><textarea class="f" id="calDet" rows="3" maxlength="600"></textarea>'
        + '<div class="btnrow"><button type="submit" class="primary">' + t('publishBtn') + '</button><span class="err" id="calErr"></span></div></form>';
    } else if (!list.length) {
      extra = '<div class="plan-blank"><h4>' + t('noDay') + '</h4><p>' + t('calNote') + '</p></div>';
    }
    return '<p class="plan-date">' + fmtLong(calSel) + '</p>'
      + extra
      + (list.length ? items : (IS_TEACHER ? '<p class="hintline">' + t('noDay') + '</p>' : ''));
  }

  /* ---------- poll ---------- */
  const draft = {}; // pollId -> {name, slots:Set}
  function canSeePollResults(p) {
    if (IS_TEACHER) return true;
    return p.visibility !== 'owner';
  }
  function pollCounts(p) {
    const counts = {};
    p.responses.forEach((r) => r.slots.forEach((s) => { counts[s] = (counts[s] || 0) + 1; }));
    return counts;
  }

  function renderPoll(id) {
    app.className = 'page';
    const p = db.polls.find((x) => x.id === id);
    if (!p) { app.innerHTML = notFound(); return; }
    const rows = slotRows(p);
    const counts = pollCounts(p);
    const showResults = canSeePollResults(p);
    let max = 0;
    Object.values(counts).forEach((v) => { if (v > max) max = v; });
    const leaders = [];
    if (showResults && max > 0) p.dates.forEach((d) => rows.forEach((r) => { const k = d + '|' + r; if (counts[k] === max) leaders.push(k); }));

    if (!draft[p.id]) {
      const myName = db.myNames[p.id] || db.session || '';
      const prev = p.responses.find((r) => norm(r.name) === norm(myName));
      draft[p.id] = { name: myName, slots: new Set(prev ? prev.slots : []) };
    }
    const dr = draft[p.id];
    const vtz = db.viewerTz || HOST_TZ;

    const tzOptions = tzList().map((z) => '<option value="' + z + '"' + (z === vtz ? ' selected' : '') + '>' + z.replace(/_/g, ' ') + '</option>').join('');

    let thead = '<tr><th class="timecol" scope="col">' + (vtz === p.tz ? '' : '') + '</th>' + p.dates.map((d) => {
      const lead = leaders.some((k) => k.startsWith(d + '|'));
      return '<th scope="col"' + (lead ? ' class="leadcol"' : '') + '>' + fmtDate(d, { month: 'numeric', day: 'numeric' }) + '<small>' + fmtDate(d, { weekday: 'short' }) + '</small></th>';
    }).join('') + '</tr>';

    let body = rows.map((r) => {
      const conv = convert(p.dates[0], r, p.tz, vtz);
      const label = conv.time + (conv.date !== p.dates[0] ? '<small>' + fmtDate(conv.date, { month: 'numeric', day: 'numeric' }) + '</small>' : '');
      return '<tr><th class="timecol" scope="row">' + label + '</th>' + p.dates.map((d) => {
        const k = d + '|' + r;
        const n = counts[k] || 0;
        const lvl = showResults ? Math.min(6, max ? Math.ceil((n / Math.max(max, 1)) * 6) : 0) : 0;
        const mine = !IS_TEACHER && dr.slots.has(k);
        const lead = leaders.includes(k);
        const cd = convert(d, r, p.tz, vtz);
        const who = showResults ? p.responses.filter((x) => x.slots.includes(k)).map((x) => x.name).join('、') : '';
        const aria = fmtDate(d) + ' ' + r + (showResults ? ' · ' + n + t('votes') : '') + (who ? ' · ' + who : '');
        if (IS_TEACHER) {
          return '<td><span class="cell ro h' + (n && showResults ? lvl : 0) + (lead ? ' lead' : '') + '" aria-label="' + esc(aria) + '" title="' + esc(aria) + '">'
            + (showResults && n ? '<span class="n">' + n + '</span>' : '') + (lead ? '<span class="star" aria-hidden="true">★</span>' : '')
            + (vtz !== p.tz && cd.date !== d ? '<small class="dd">' + fmtDate(cd.date, { day: 'numeric' }) + '</small>' : '')
            + '</span></td>';
        }
        return '<td><button type="button" class="cell h' + (n && showResults ? lvl : 0) + (mine ? ' mine' : '') + (lead ? ' lead' : '') + '" data-slot="' + k + '" aria-pressed="' + mine + '" aria-label="' + esc(aria) + '" title="' + esc(aria) + '">'
          + (showResults && n ? '<span class="n">' + n + '</span>' : '') + (lead ? '<span class="star" aria-hidden="true">★</span>' : '')
          + (vtz !== p.tz && cd.date !== d ? '<small class="dd">' + fmtDate(cd.date, { day: 'numeric' }) + '</small>' : '')
          + '</button></td>';
      }).join('') + '</tr>';
    }).join('');

    const bestText = leaders.length
      ? leaders.map((k) => { const [d, r] = k.split('|'); const cd = convert(d, r, p.tz, vtz); return fmtDate(cd.date) + ' ' + cd.time + '–' + addMin(cd.time, p.slotMinutes); }).join(L('；', '; '))
      : t('noVotes');

    const people = p.responses.map((r) => '<li' + (norm(r.name) === norm(dr.name) && dr.name ? ' class="me"' : '') + '>' + esc(r.name) + '</li>').join('');

    app.innerHTML = '<a class="crumb" href="#/">' + icon('next') + t('back') + '</a>'
      + '<div class="pagehead"><div><span class="kind">' + t('pollKind') + '</span>'
      + '<h1>' + esc(titleOf(p)) + ' ' + exBadge(p) + '</h1>'
      + '<p class="meta"><span>' + icon('pin') + esc(placeOf(p) || '—') + '</span><span>' + icon('clock') + p.slotMinutes + t('minutes') + '</span><span>' + icon('people') + p.responses.length + t('respondents') + '</span><span>' + t('host') + '：' + esc(p.owner || 'Amy L') + '</span>'
      + (p.visibility === 'owner' ? '<span class="example">' + t('ownerOnly') + '</span>' : '') + '</p></div>'
      + '<div class="actions"><button type="button" class="secondary" data-copy="poll:' + esc(p.id) + '">' + (IS_TEACHER ? t('copyStudent') : t('copyLink')) + '</button></div></div>'
      + (p.example ? '<p class="notice-inline">' + t('exampleNote') + '</p>' : '')
      + '<div class="layout"><div>'
      + '<div class="panel">'
      + (IS_TEACHER
        ? '<div class="toolbar"><div class="field"><label class="f" for="vtz">' + t('showTz') + '</label><select class="f" id="vtz">' + tzOptions + '</select></div></div>'
          + '<p class="hintline">' + t('results') + (vtz !== p.tz ? ' ' + t('tzNote') + '（' + esc(p.tz) + ' → ' + esc(vtz) + '）' : '') + '</p>'
        : '<div class="toolbar"><div class="field"><label class="f" for="pname">' + t('yourName') + '</label><input class="f" id="pname" maxlength="40" value="' + esc(dr.name) + '" placeholder="' + t('namePh') + '" autocomplete="name"></div>'
          + '<div class="field"><label class="f" for="vtz">' + t('showTz') + '</label><select class="f" id="vtz">' + tzOptions + '</select></div></div>'
          + '<p class="hintline">' + t('tickHint') + (vtz !== p.tz ? ' ' + t('tzNote') + '（' + esc(p.tz) + ' → ' + esc(vtz) + '）' : '') + '</p>')
      + '<div class="legend">' + (showResults ? '<span><i class="h1"></i><i class="h3"></i><i class="h6"></i>' + L('有空人数由少到多', 'Fewer → more people free') + '</span><span><i class="lead-key"></i>★ ' + t('leadMark') + '</span>' : '') + (IS_TEACHER ? '' : '<span><i class="mine-key"></i>' + t('mineMark') + '</span>') + '</div>'
      + '<div class="gridwrap"><table class="grid"><thead>' + thead + '</thead><tbody>' + body + '</tbody></table></div>'
      + (IS_TEACHER ? '' : '<div class="btnrow"><button type="button" class="primary" id="savePoll">' + t('saveAvail') + '</button><span class="err" id="pollErr"></span></div>')
      + (showResults ? '<div class="best">' + icon('star') + '<span>' + t('best') + '：<b>' + esc(bestText) + '</b>' + (leaders.length ? ' · ' + max + t('votes') : '') + '</span></div>' : '<div class="locked">' + t('hidden') + '<br><span class="hintline">' + t('lockedHint') + '</span></div>')
      + '</div></div>'
      + '<aside class="side"><div class="panel"><h3>' + t('people') + '</h3>' + (showResults ? (people ? '<ul class="people">' + people + '</ul>' : '<p class="hintline">' + t('noVotes') + '</p>') : '<p class="hintline">' + t('hidden') + '</p>') + '</div>'
      + sharePanel('poll', p.id) + '</aside></div>';
  }

  function tzList() {
    const base = [HOST_TZ, 'Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Asia/Singapore', 'Europe/Paris', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Pacific/Auckland'];
    let local = '';
    try { local = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
    if (local && !base.includes(local)) base.unshift(local);
    if (db.viewerTz && !base.includes(db.viewerTz)) base.unshift(db.viewerTz);
    return base;
  }

  function sharePanel(kind, id) {
    const link = linkFor(kind, id);
    return '<div class="panel"><h3>' + t('linkLabel') + '</h3><div class="sharebox"><input readonly value="' + esc(link) + '" aria-label="' + t('linkLabel') + '" onclick="this.select()"><button type="button" class="smallbtn" data-copy="' + kind + ':' + esc(id) + '">' + (IS_TEACHER ? t('copyStudent') : t('copyLink')) + '</button></div><p class="hintline">' + (IS_TEACHER ? t('shareHintTeacher') : t('shareHint')) + '</p></div>';
  }
  function notFound() {
    return '<a class="crumb" href="#/">' + icon('next') + t('back') + '</a><div class="empty">' + t('notFound') + '</div>';
  }

  /* ---------- sheet ---------- */
  function confirmedOf(s) { return s.signups.slice(0, s.seats); }
  function waitOf(s) { return s.signups.slice(s.seats); }
  function mySheetNames(s) { return [].concat(db.myNames[s.id] || []); }
  function findSignup(s, name) { return s.signups.find((x) => norm(x.name) === norm(name)); }

  function renderSheet(id) {
    app.className = 'page';
    const s = db.sheets.find((x) => x.id === id);
    if (!s) { app.innerHTML = notFound(); return; }
    const conf = confirmedOf(s), wait = waitOf(s);
    const left = Math.max(0, s.seats - conf.length);
    const myNames = mySheetNames(s);
    const isMine = (n) => myNames.some((m) => norm(m) === norm(n));
    const li = (r) => '<li' + (!IS_TEACHER && isMine(r.name) ? ' class="me"' : '') + '><span class="who">' + esc(r.name) + (!IS_TEACHER && isMine(r.name) ? t('you') : '')
      + '</span><span class="bookmeta">' + esc(statusLabel(r)) + (IS_TEACHER || isMine(r.name) ? ' · ' + esc(r.status === 'settled' ? money(r.amount) : money(0)) : '') + '</span>'
      + (!IS_TEACHER && isMine(r.name) ? '<button type="button" class="rm" data-cancel="' + esc(r.name) + '">' + t('cancel') + '</button>' : '') + '</li>';
    const pct = Math.min(100, Math.round((conf.length / s.seats) * 100));
    const det = db.lang === 'en' && s.detailsEn ? s.detailsEn : s.details;
    const priced = parsePrice(s.price) != null;
    let studentPanel = '';
    if (!IS_TEACHER) {
      if (!left) {
        studentPanel = '<div class="panel"><h3>' + t('joinWait') + '</h3>'
          + '<p class="hintline">' + t('waitLead') + '</p>'
          + '<label class="f" for="sname">' + t('yourName') + '</label><input class="f" id="sname" maxlength="40" placeholder="' + t('namePh') + '" autocomplete="name">'
          + '<div class="btnrow"><button type="button" class="primary" id="doWait">' + t('joinWait') + '</button><span class="err" id="sheetErr"></span></div></div>';
      } else if (!priced) {
        studentPanel = '<div class="panel"><h3>' + t('checkoutKind') + '</h3><p class="hintline">' + t('needPrice') + '</p></div>';
      } else {
        studentPanel = '<div class="panel"><h3>' + t('checkoutKind') + '</h3>'
          + '<p class="orderprice">' + esc(priceText(s)) + '</p>'
          + '<p class="hintline">' + t('checkoutLead') + '</p>'
          + '<div class="btnrow"><a class="primary" href="#/checkout/' + encodeURIComponent(s.id) + '">' + t('goCheckout') + '</a></div>'
          + '<p class="hintline">' + t('previewPay') + '</p></div>';
      }
    }
    app.innerHTML = '<a class="crumb" href="#/">' + icon('next') + t('back') + '</a>'
      + '<div class="pagehead"><div><span class="kind">' + t('sheetKind') + '</span>'
      + '<h1>' + esc(titleOf(s)) + ' ' + exBadge(s) + '</h1>'
      + '<p class="meta"><span>' + icon('calendar') + fmtLong(s.date) + '</span><span>' + icon('clock') + s.time + (s.duration ? ' · ' + s.duration + t('minutes') : '') + ' · ' + t('melbTime') + '</span><span>' + icon('pin') + esc(placeOf(s) || '—') + '</span><span>' + icon('ticket') + esc(priceText(s)) + '</span><span>' + t('host') + '：' + esc(s.owner || 'Amy L') + '</span></p></div>'
      + '<div class="actions"><button type="button" class="secondary" data-copy="sheet:' + esc(s.id) + '">' + (IS_TEACHER ? t('copyStudent') : t('copyLink')) + '</button></div></div>'
      + (s.example ? '<p class="notice-inline">' + t('exampleNote') + '</p>' : '')
      + '<div class="layout"><div>'
      + studentPanel
      + (IS_TEACHER ? '<p class="hintline">' + t('teacherBookHint') + '</p>' : '')
      + '<div class="panel"><h3>' + t('confirmed') + ' <span class="status' + (left ? '' : ' full') + '">' + (left ? t('seatsLeft') + left + t('seatsLeft2') : t('full')) + '</span></h3>'
      + (conf.length ? '<ol class="namelist booked">' + conf.map(li).join('') + '</ol>' : '<p class="hintline">' + t('none') + '</p>') + '</div>'
      + '<div class="panel"><h3>' + t('waitlist') + (wait.length ? ' · ' + wait.length + t('waitN') : '') + '</h3>'
      + (wait.length ? '<ol class="namelist wait booked">' + wait.map(li).join('') + '</ol>' : '<p class="hintline">' + t('none') + '</p>') + '</div>'
      + (det ? '<div class="panel"><h3>' + t('detailLabel') + '</h3><p class="details-text">' + esc(det) + '</p></div>' : '')
      + '</div>'
      + '<aside class="side"><div class="panel"><h3>' + L('名额与结算', 'Seats and checkout') + '</h3><div class="seatbar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>'
      + '<div class="seatnums"><div><b>' + left + '</b><span>' + t('remaining') + '</span></div><div><b>' + conf.length + '/' + s.seats + '</b><span>' + t('confirmed') + '</span></div><div><b>' + wait.length + '</b><span>' + t('waitlist') + '</span></div></div>'
      + '<p class="sumline"><span>' + t('orderPrice') + '</span><b>' + esc(priceText(s)) + '</b></p>'
      + (IS_TEACHER ? '<p class="sumline"><span>' + t('settledSum') + '</span><b>' + esc(money(settledTotal(s))) + '</b></p>' : '')
      + '</div>'
      + sharePanel('sheet', s.id) + '</aside></div>';
  }

  function renderCheckout(id) {
    app.className = 'page';
    const s = db.sheets.find((x) => x.id === id);
    if (!s) { app.innerHTML = notFound(); return; }
    if (IS_TEACHER) { location.hash = '#/sheet/' + encodeURIComponent(id); return; }
    const left = Math.max(0, s.seats - confirmedOf(s).length);
    const priced = parsePrice(s.price) != null;
    const mine = mySheetNames(s)[0] || db.session || '';
    if (!left) {
      app.innerHTML = '<a class="crumb" href="#/sheet/' + encodeURIComponent(s.id) + '">' + icon('next') + t('backToClass') + '</a>'
        + '<div class="pagehead"><div><span class="kind">' + t('checkoutKind') + '</span><h1>' + t('full') + '</h1></div></div>'
        + '<div class="panel checkout"><p class="notice-inline">' + t('fullCheckout') + '</p>'
        + '<div class="btnrow"><a class="primary" href="#/sheet/' + encodeURIComponent(s.id) + '">' + t('backToClass') + '</a></div></div>';
      return;
    }
    if (!priced) {
      app.innerHTML = '<a class="crumb" href="#/sheet/' + encodeURIComponent(s.id) + '">' + icon('next') + t('backToClass') + '</a>'
        + '<div class="pagehead"><div><span class="kind">' + t('checkoutKind') + '</span><h1>' + t('checkoutTitle') + '</h1></div></div>'
        + '<div class="panel checkout"><p class="hintline">' + t('needPrice') + '</p></div>';
      return;
    }
    app.innerHTML = '<a class="crumb" href="#/sheet/' + encodeURIComponent(s.id) + '">' + icon('next') + t('backToClass') + '</a>'
      + '<div class="pagehead"><div><span class="kind">' + t('checkoutKind') + '</span>'
      + '<h1>' + t('checkoutTitle') + ' ' + exBadge(s) + '</h1>'
      + '<p class="meta"><span>' + esc(titleOf(s)) + '</span></p></div></div>'
      + (s.example ? '<p class="notice-inline">' + t('exampleNote') + '</p>' : '')
      + '<div class="panel checkout">'
      + '<p class="notice-inline previewpay">' + t('previewPay') + '</p>'
      + '<p class="hintline">' + t('checkoutLead') + '</p>'
      + '<dl class="orderlist">'
      + '<div><dt>' + t('orderClass') + '</dt><dd>' + esc(titleOf(s)) + '</dd></div>'
      + '<div><dt>' + t('orderDate') + '</dt><dd>' + esc(fmtLong(s.date)) + '</dd></div>'
      + '<div><dt>' + t('orderTime') + '</dt><dd>' + esc(s.time) + (s.duration ? ' · ' + s.duration + t('minutes') : '') + ' · ' + t('melbTime') + '</dd></div>'
      + '<div><dt>' + t('place') + '</dt><dd>' + esc(placeOf(s) || '—') + '</dd></div>'
      + '<div><dt>' + t('orderPrice') + '</dt><dd>' + esc(priceText(s)) + '</dd></div>'
      + '</dl>'
      + '<label class="f" for="cname">' + t('yourName') + '</label><input class="f" id="cname" maxlength="40" value="' + esc(mine) + '" placeholder="' + t('namePh') + '" autocomplete="name">'
      + '<p class="sumline total"><span>' + t('orderTotal') + '</span><b>' + esc(priceText(s)) + '</b></p>'
      + '<div class="btnrow"><button type="button" class="primary" id="doCheckout">' + t('confirmCheckout') + '</button><span class="err" id="checkErr"></span></div>'
      + '</div>';
  }

  function renderReceipt(id) {
    app.className = 'page';
    const s = db.sheets.find((x) => x.id === id);
    if (!s) { app.innerHTML = notFound(); return; }
    const names = mySheetNames(s);
    const rec = names.map((n) => findSignup(s, n)).filter(Boolean).find((r) => r.status === 'settled' || r.status === 'promoted');
    if (!rec) {
      app.innerHTML = '<a class="crumb" href="#/sheet/' + encodeURIComponent(s.id) + '">' + icon('next') + t('backToClass') + '</a>'
        + '<div class="empty">' + t('notFound') + '</div>';
      return;
    }
    app.innerHTML = '<a class="crumb" href="#/sheet/' + encodeURIComponent(s.id) + '">' + icon('next') + t('backToClass') + '</a>'
      + '<div class="pagehead"><div><span class="kind">' + t('checkoutKind') + '</span>'
      + '<h1>' + t('receiptTitle') + ' ' + exBadge(s) + '</h1></div></div>'
      + '<div class="panel checkout receiptok">'
      + '<p class="notice-inline previewpay">' + t('receiptPreview') + '</p>'
      + '<p class="hintline">' + t('receiptLead') + '</p>'
      + '<dl class="orderlist">'
      + '<div><dt>' + t('orderClass') + '</dt><dd>' + esc(titleOf(s)) + '</dd></div>'
      + '<div><dt>' + t('orderDate') + '</dt><dd>' + esc(fmtLong(s.date)) + '</dd></div>'
      + '<div><dt>' + t('orderTime') + '</dt><dd>' + esc(s.time) + ' · ' + t('melbTime') + '</dd></div>'
      + '<div><dt>' + t('yourName') + '</dt><dd>' + esc(rec.name) + '</dd></div>'
      + '<div><dt>' + t('bookingStatus') + '</dt><dd>' + esc(statusLabel(rec)) + '</dd></div>'
      + '<div><dt>' + t('orderTotal') + '</dt><dd>' + esc(money(rec.amount)) + '</dd></div>'
      + '</dl>'
      + '<div class="btnrow"><a class="primary" href="#/sheet/' + encodeURIComponent(s.id) + '">' + t('backToClass') + '</a>'
      + '<a class="secondary" href="#/schedule">' + t('calTitle') + '</a></div></div>';
  }

  /* ---------- create forms ---------- */
  let newDates = [];
  function requestedCourse() {
    const r = parseRoute();
    return r.course || '';
  }
  function courseOptions(selected) {
    return '<option value="">' + t('noneOpt') + '</option>' + COURSES.map((c) => '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(L(c.title, c.en)) + '</option>').join('');
  }

  function renderNewPoll() {
    app.className = 'page';
    const picked = requestedCourse();
    const pickedCourse = courseOf(picked);
    const hours = [];
    for (let h = 6; h <= 23; h++) hours.push(h);
    const opt = (h) => '<option value="' + h + '">' + pad(h) + ':00</option>';
    app.innerHTML = '<a class="crumb" href="#/">' + icon('next') + t('back') + '</a>'
      + '<div class="pagehead"><div><span class="kind">' + t('pollKind') + '</span><h1>' + t('newPollTitle') + '</h1></div></div>'
      + '<form class="panel form" id="pollForm" novalidate>'
      + '<label class="f" for="fTitle">' + t('lessonName') + '</label><input class="f" id="fTitle" maxlength="80" value="' + (pickedCourse ? esc(L(pickedCourse.title, pickedCourse.en)) : '') + '">'
      + '<div class="row2"><div><label class="f" for="fPlace">' + t('place') + '</label><input class="f" id="fPlace" maxlength="80" placeholder="' + L('例如：墨尔本 / 线上', 'e.g. Melbourne / Online') + '"></div>'
      + '<div><label class="f" for="fCourse">' + t('coursePick') + '</label><select class="f" id="fCourse">' + courseOptions(picked) + '</select></div></div>'
      + '<div class="row3"><div><label class="f" for="fLen">' + t('slotLen') + '</label><select class="f" id="fLen">' + [15, 30, 45, 60, 90, 120].map((n) => '<option value="' + n + '"' + (n === 60 ? ' selected' : '') + '>' + n + t('minutes') + '</option>').join('') + '</select></div>'
      + '<div><label class="f" for="fStart">' + t('earliest') + '</label><select class="f" id="fStart">' + hours.map(opt).join('') + '</select></div>'
      + '<div><label class="f" for="fEnd">' + t('latest') + '</label><select class="f" id="fEnd">' + hours.concat([24]).map((h) => '<option value="' + h + '">' + pad(h) + ':00</option>').join('') + '</select></div></div>'
      + '<label class="f" for="fDate">' + t('dates') + '</label><div class="dateadd"><input class="f" type="date" id="fDate"><button type="button" class="smallbtn" id="addDate">' + t('addDate') + '</button></div>'
      + '<div class="chips" id="dateChips">' + chipsHtml() + '</div>'
      + '<label class="f">' + t('visibility') + '</label><div class="radios"><label><input type="radio" name="vis" value="everyone" checked>' + t('visAll') + '</label><label><input type="radio" name="vis" value="owner">' + t('visOwner') + '</label></div>'
      + '<p class="hintline">' + t('hostTz') + '：' + HOST_TZ + (db.session ? ' · ' + t('host') + '：' + esc(db.session) : '') + '</p>'
      + '<div class="btnrow"><button type="submit" class="primary">' + t('create') + '</button><span class="err" id="formErr"></span></div></form>';
    $('#fStart').value = '10';
    $('#fEnd').value = '17';
  }
  function chipsHtml() {
    return newDates.map((d) => '<span class="chip">' + fmtDate(d) + '<button type="button" data-rmdate="' + d + '" aria-label="' + L('移除 ', 'Remove ') + d + '">×</button></span>').join('');
  }

  function renderNewSheet() {
    app.className = 'page';
    const picked = requestedCourse();
    const pickedCourse = courseOf(picked);
    app.innerHTML = '<a class="crumb" href="#/">' + icon('next') + t('back') + '</a>'
      + '<div class="pagehead"><div><span class="kind">' + t('sheetKind') + '</span><h1>' + t('newSheetTitle') + '</h1></div></div>'
      + '<form class="panel form" id="sheetForm" novalidate>'
      + '<label class="f" for="gTitle">' + t('lessonName') + '</label><input class="f" id="gTitle" maxlength="80" value="' + (pickedCourse ? esc(L(pickedCourse.title, pickedCourse.en)) : '') + '">'
      + '<div class="row2"><div><label class="f" for="gCourse">' + t('coursePick') + '</label><select class="f" id="gCourse">' + courseOptions(picked) + '</select></div>'
      + '<div><label class="f" for="gPlace">' + t('place') + '</label><input class="f" id="gPlace" maxlength="80"></div></div>'
      + '<div class="row3"><div><label class="f" for="gDate">' + t('date') + '</label><input class="f" type="date" id="gDate"></div>'
      + '<div><label class="f" for="gTime">' + t('time') + '</label><input class="f" type="time" id="gTime"></div>'
      + '<div><label class="f" for="gSeats">' + t('seats') + '</label><input class="f" type="number" id="gSeats" min="1" max="200" value="6"></div></div>'
      + '<label class="f" for="gPrice">' + t('priceLabel') + '</label><input class="f" type="number" id="gPrice" min="0" max="99999" step="0.01" inputmode="decimal" placeholder="0">'
      + '<label class="f" for="gDur">' + t('duration') + '</label><input class="f" type="number" id="gDur" min="15" max="480" placeholder="90">'
      + '<label class="f" for="gDet">' + t('detailLabel') + '</label><textarea class="f" id="gDet" rows="4" maxlength="600"></textarea>'
      + '<p class="hintline">' + t('melbTime') + (db.session ? ' · ' + t('host') + '：' + esc(db.session) : '') + '</p>'
      + '<div class="btnrow"><button type="submit" class="primary">' + t('create') + '</button><span class="err" id="formErr"></span></div></form>';
  }

  /* ---------- account / mine ---------- */
  function renderAccount() {
    app.className = 'page';
    if (db.session) {
      app.innerHTML = '<div class="pagehead"><div><span class="kind">' + t('account') + '</span><h1>' + t('welcome') + esc(db.session) + '</h1></div></div>'
        + '<div class="panel form"><p class="hintline">' + t('acctHint') + '</p><div class="btnrow"><a class="secondary" href="#/mine">' + t('mine') + '</a><button type="button" class="primary" id="logoutBtn">' + t('logout') + '</button></div></div>';
      return;
    }
    app.innerHTML = '<div class="pagehead"><div><span class="kind">' + t('account') + '</span><h1>' + t('login') + ' / ' + t('register') + '</h1></div></div>'
      + '<form class="panel form" id="acctForm" novalidate><p class="hintline">' + t('acctHint') + '</p>'
      + '<label class="f" for="aName">' + t('displayName') + '</label><input class="f" id="aName" maxlength="40" autocomplete="username">'
      + '<label class="f" for="aPw">' + t('password') + '</label><input class="f" id="aPw" type="password" maxlength="72" autocomplete="current-password">'
      + '<div class="btnrow"><button type="submit" class="primary" data-mode="login">' + t('login') + '</button><button type="button" class="secondary" id="regBtn">' + t('register') + '</button><span class="err" id="acctErr"></span></div></form>';
  }

  function renderMine() {
    app.className = 'page';
    const row = (kind, x) => '<tr><td><span class="kind">' + (kind === 'poll' ? t('pollKind') : t('sheetKind')) + '</span></td><td><a href="#/' + kind + '/' + encodeURIComponent(x.id) + '">' + esc(titleOf(x)) + '</a> ' + exBadge(x) + '</td>'
      + '<td>' + (x.example ? '' : '<button type="button" class="rm" data-del="' + kind + ':' + esc(x.id) + '">' + t('remove') + '</button>') + '</td></tr>';
    app.innerHTML = '<div class="pagehead"><div><span class="kind">' + t('mine') + '</span><h1>' + t('mine') + '</h1><p class="meta">' + t('mineHint') + '</p></div>'
      + '<div class="actions"><a class="primary" href="#/new-poll">' + t('createPoll') + '</a><a class="secondary" href="#/new-sheet">' + t('createSheet') + '</a></div></div>'
      + '<div class="panel"><table class="mine-table"><tbody>' + db.polls.map((p) => row('poll', p)).join('') + db.sheets.map((s) => row('sheet', s)).join('') + '</tbody></table></div>'
      + '<p class="localnote">' + t('localNote') + '</p>';
  }

  /* ---------- dialogs ---------- */
  const dialog = $('#popup');
  function openDialog(title, html) {
    $('#contents').innerHTML = '<div class="closing"><h2 id="dlgTitle">' + title + '</h2><button type="button" class="close" data-close aria-label="' + t('close') + '">' + icon('close') + '</button></div>' + html;
    if (!dialog.open) dialog.showModal();
  }
  function savedDialog() {
    const list = COURSES.filter((c) => db.likes.includes(c.id));
    openDialog(t('saved'), list.length ? list.map((c) => '<div class="ticket"><div class="mini">' + photo(c) + '<div><h3>' + esc(L(c.title, c.en)) + '</h3><p>' + c.fr + '</p></div></div></div>').join('') : '<p class="emptytext">' + t('savedEmpty') + '</p>');
  }
  function detailDialog(id) {
    const c = courseOf(id);
    openDialog(t('details'), '<div class="mini">' + photo(c) + '<div><h3>' + esc(L(c.title, c.en)) + '</h3><p>' + c.fr + ' · ' + t('approx') + c.duration + t('mins') + '</p></div></div>'
      + '<p class="description">' + esc(L(c.detail, c.description)) + '</p><p class="statusline"><span class="mark"></span>' + t('closed') + '</p>');
  }
  function gcalDialog(id) {
    openDialog(t('addCal'), '<p class="dialogtext">' + t('calDialog') + '</p>'
      + '<label for="gcCourse">' + L('课程', 'Class') + '</label><select id="gcCourse">' + COURSES.map((c) => '<option value="' + c.id + '"' + (c.id === id ? ' selected' : '') + '>' + esc(L(c.title, c.en)) + '</option>').join('') + '</select>'
      + '<label for="gcDate">' + L('上课日期', 'Class date') + '</label><input type="date" id="gcDate">'
      + '<div class="calendarbox"><div><label for="gcTime">' + L('开始时间', 'Start time') + '</label><input type="time" id="gcTime"></div><div><label for="gcDur">' + t('duration') + '</label><input type="number" id="gcDur" min="1" max="1440" value="' + ((courseOf(id) || {}).duration || 90) + '"></div></div>'
      + '<p class="err" id="gcErr"></p><button type="button" class="primary wide" id="gcGo">' + t('openGcal') + '</button>');
  }

  /* ---------- render ---------- */
  let lastRoute = '';
  function render(scroll) {
    if (chooserLessonRedirect()) return;
    const r = parseRoute();
    if (IS_CHOOSER && r.name !== 'home') {
      location.hash = '';
      return;
    }
    if (teacherBlocked(r.name)) {
      location.hash = '#/';
      return;
    }
    renderChrome(r);
    if (r.name === 'home') renderHome();
    else if (r.name === 'course') renderCourse(r.id);
    else if (r.name === 'poll') renderPoll(r.id);
    else if (r.name === 'sheet') renderSheet(r.id);
    else if (r.name === 'checkout') renderCheckout(r.id);
    else if (r.name === 'receipt') renderReceipt(r.id);
    else if (r.name === 'new-poll') renderNewPoll();
    else if (r.name === 'new-sheet') renderNewSheet();
    else if (r.name === 'account') renderAccount();
    else if (r.name === 'mine') renderMine();
    $('#nav').classList.remove('open');
    if (r.name === 'home' && r.section && r.section !== 'home') {
      const el = document.getElementById(r.section) || document.getElementById(r.section === 'schedule' ? 'workshopCalendar' : r.section);
      if (el) el.scrollIntoView({ block: 'start' });
    } else if (scroll) window.scrollTo(0, 0);
    lastRoute = r.name + (r.id || '');
  }

  /* ---------- events ---------- */
  window.addEventListener('hashchange', () => {
    const r = parseRoute();
    const key = r.name + (r.id || '');
    render(key !== lastRoute);
  });

  $('#lang').addEventListener('click', () => { db.lang = db.lang === 'en' ? 'zh' : 'en'; save(); render(false); });
  $('#my').addEventListener('click', savedDialog);
  $('#menuBtn').addEventListener('click', () => {
    const n = $('#nav');
    const open = !n.classList.contains('open');
    n.classList.toggle('open', open);
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  });
  $('#resetBtn').addEventListener('click', () => {
    const ex = examples();
    db.polls = db.polls.filter((p) => !p.example).concat(ex.polls);
    db.sheets = db.sheets.filter((s) => !s.example).concat(ex.sheets);
    Object.keys(draft).forEach((k) => { if (k.startsWith('example-')) delete draft[k]; });
    save(); render(false); toast(t('restored'));
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); });

  document.addEventListener('click', async (e) => {
    const el = e.target.closest('button, a');
    if (!el) return;
    if (el.dataset.like) {
      const id = el.dataset.like;
      const on = db.likes.includes(id);
      db.likes = on ? db.likes.filter((x) => x !== id) : db.likes.concat(id);
      save(); render(false); toast(on ? t('savedOff') : t('savedOn'));
      return;
    }
    if (el.dataset.detail) { detailDialog(el.dataset.detail); return; }
    if (el.hasAttribute('data-gcal')) { gcalDialog(el.dataset.gcal); return; }
    if (el.id === 'gcGo') {
      const c = courseOf($('#gcCourse').value);
      const d = $('#gcDate').value, tm = $('#gcTime').value, dur = parseInt($('#gcDur').value, 10);
      if (!d || !tm) { $('#gcErr').textContent = L('请填写票面日期和时间。', 'Enter the date and time from your ticket.'); return; }
      if (!Number.isInteger(dur) || dur < 1 || dur > 1440) { $('#gcErr').textContent = L('请填写 1 至 1440 之间的整数分钟。', 'Enter a whole number between 1 and 1440 minutes.'); return; }
      const from = new Date(zonedToUtc(d, tm, HOST_TZ));
      const to = new Date(+from + dur * 60000);
      const stamp = (x) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
      const url = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'AMYL Coffee · ' + L(c.title, c.en), dates: stamp(from) + '/' + stamp(to), ctz: HOST_TZ }).toString();
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (el.dataset.copy) {
      const [kind, id] = el.dataset.copy.split(':');
      const ok = await copyText(linkFor(kind, id));
      toast(ok ? t('copied') : linkFor(kind, id));
      return;
    }
    if (el.dataset.month !== undefined) {
      const dir = Number(el.dataset.month);
      if (dir === 0) { const [y, m] = melbourneToday().split('-').map(Number); calMonth = { y, m }; calSel = melbourneToday(); }
      else {
        let m = calMonth.m + dir, y = calMonth.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
        calMonth = { y, m };
        const today = melbourneToday();
        const prefix = y + '-' + pad(m);
        if (!calSel || calSel.slice(0, 7) !== prefix) calSel = today.slice(0, 7) === prefix ? today : prefix + '-01';
      }
      $('#monthView').innerHTML = monthHtml(); $('#dayPlan').innerHTML = dayPlanHtml();
      return;
    }
    if (el.dataset.day) { calSel = el.dataset.day; $('#monthView').innerHTML = monthHtml(); $('#dayPlan').innerHTML = dayPlanHtml(); return; }

    const r = parseRoute();
    if (el.dataset.slot && r.name === 'poll' && !IS_TEACHER) {
      const dr = draft[r.id];
      const k = el.dataset.slot;
      if (dr.slots.has(k)) dr.slots.delete(k); else dr.slots.add(k);
      const nameEl = $('#pname'); if (nameEl) dr.name = nameEl.value;
      renderPoll(r.id);
      return;
    }
    if (el.id === 'savePoll' && r.name === 'poll' && !IS_TEACHER) {
      const p = db.polls.find((x) => x.id === r.id);
      const name = $('#pname').value.trim().replace(/\s+/g, ' ');
      if (!name) { $('#pollErr').textContent = t('needName'); $('#pname').focus(); return; }
      const dr = draft[p.id];
      dr.name = name;
      const slots = Array.from(dr.slots);
      const i = p.responses.findIndex((x) => norm(x.name) === norm(name));
      if (i >= 0) p.responses[i] = { name, slots }; else p.responses.push({ name, slots });
      db.myNames[p.id] = name;
      save(); renderPoll(p.id); toast(t('savedAvail'));
      return;
    }
    if (el.id === 'doWait' && r.name === 'sheet' && !IS_TEACHER) {
      const s = db.sheets.find((x) => x.id === r.id);
      const name = $('#sname').value.trim().replace(/\s+/g, ' ');
      if (!name) { $('#sheetErr').textContent = t('needName'); $('#sname').focus(); return; }
      if (s.signups.some((x) => norm(x.name) === norm(name))) { $('#sheetErr').textContent = t('dupName'); return; }
      if (s.signups.length < s.seats) { location.hash = '#/checkout/' + encodeURIComponent(s.id); return; }
      s.signups.push({ name, at: Date.now(), status: 'waitlist', amount: 0, settledAt: null });
      db.myNames[s.id] = [].concat(db.myNames[s.id] || []).concat(name);
      save(); renderSheet(s.id); toast(t('waitOk'));
      return;
    }
    if (el.id === 'doCheckout' && r.name === 'checkout' && !IS_TEACHER) {
      const s = db.sheets.find((x) => x.id === r.id);
      if (!s) return;
      const name = $('#cname').value.trim().replace(/\s+/g, ' ');
      if (!name) { $('#checkErr').textContent = t('needName'); $('#cname').focus(); return; }
      if (parsePrice(s.price) == null) { $('#checkErr').textContent = t('needPrice'); return; }
      if (s.signups.some((x) => norm(x.name) === norm(name))) { $('#checkErr').textContent = t('dupName'); return; }
      if (confirmedOf(s).length >= s.seats) { $('#checkErr').textContent = t('fullCheckout'); return; }
      const amount = parsePrice(s.price);
      s.signups.push({ name, at: Date.now(), status: 'settled', amount, settledAt: Date.now() });
      db.myNames[s.id] = [].concat(db.myNames[s.id] || []).concat(name);
      save(); location.hash = '#/receipt/' + encodeURIComponent(s.id);
      return;
    }
    if (el.dataset.cancel && r.name === 'sheet' && !IS_TEACHER) {
      const s = db.sheets.find((x) => x.id === r.id);
      const idx = s.signups.findIndex((x) => norm(x.name) === norm(el.dataset.cancel));
      if (idx < 0) return;
      const wasConfirmed = idx < s.seats;
      const hadWait = s.signups.length > s.seats;
      s.signups.splice(idx, 1);
      reindexSignups(s);
      db.myNames[s.id] = [].concat(db.myNames[s.id] || []).filter((m) => norm(m) !== norm(el.dataset.cancel));
      save(); renderSheet(s.id); toast(wasConfirmed && hadWait ? t('promoted') : t('cancelled'));
      return;
    }
    if (el.id === 'addDate') {
      const v = $('#fDate').value;
      if (v && !newDates.includes(v)) { newDates.push(v); newDates.sort(); }
      $('#dateChips').innerHTML = chipsHtml();
      return;
    }
    if (el.dataset.rmdate) { newDates = newDates.filter((d) => d !== el.dataset.rmdate); $('#dateChips').innerHTML = chipsHtml(); return; }
    if (el.id === 'regBtn') { registerAccount(); return; }
    if (el.id === 'logoutBtn') { db.session = null; save(); render(false); toast(t('loggedOut')); return; }
    if (el.dataset.del) {
      if (!IS_TEACHER) return;
      if (!confirm(t('confirmDel'))) return;
      const [kind, id] = el.dataset.del.split(':');
      if (kind === 'poll') db.polls = db.polls.filter((x) => x.id !== id); else db.sheets = db.sheets.filter((x) => x.id !== id);
      save(); render(false);
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'vtz') { db.viewerTz = e.target.value; save(); const r = parseRoute(); const n = $('#pname'); if (n && draft[r.id]) draft[r.id].name = n.value; renderPoll(r.id); }
    if (e.target.id === 'gCourse') { const c = courseOf(e.target.value); if (c && !$('#gTitle').value) $('#gTitle').value = L(c.title, c.en); }
    if (e.target.id === 'fCourse') { const c = courseOf(e.target.value); if (c && !$('#fTitle').value) $('#fTitle').value = L(c.title, c.en); }
    if (e.target.id === 'calCourse') {
      const c = courseOf(e.target.value);
      if (c) {
        if (!$('#calTitle').value) $('#calTitle').value = L(c.title, c.en);
        if ($('#calDur') && !$('#calDur').value) $('#calDur').value = String(c.duration);
      }
    }
    if (e.target.id === 'pname' && !IS_TEACHER) {
      const r = parseRoute();
      const p = db.polls.find((x) => x.id === r.id);
      if (!p) return;
      const name = e.target.value.trim().replace(/\s+/g, ' ');
      const prev = p.responses.find((x) => norm(x.name) === norm(name));
      draft[p.id] = { name, slots: new Set(prev ? prev.slots : []) };
      renderPoll(p.id);
      const n = $('#pname'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }
  });
  document.addEventListener('input', (e) => {
    const r = parseRoute();
    if (e.target.id === 'pname' && !IS_TEACHER && draft[r.id]) draft[r.id].name = e.target.value;
  });

  function registerAccount() {
    const name = $('#aName').value.trim().replace(/\s+/g, ' ');
    const pw = $('#aPw').value;
    if (!name || pw.length < 4) { $('#acctErr').textContent = t('needAcct'); return; }
    if (db.accounts.some((a) => norm(a.name) === norm(name))) { $('#acctErr').textContent = t('acctExists'); return; }
    const salt = Math.random().toString(36).slice(2, 10);
    db.accounts.push({ name, salt, hash: hashPw(pw, salt) });
    db.session = name; save(); render(false); toast(t('welcome') + name);
  }

  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'pollForm') {
      if (!IS_TEACHER) return;
      const title = $('#fTitle').value.trim();
      const typed = $('#fDate').value;
      if (typed && !newDates.includes(typed)) { newDates.push(typed); newDates.sort(); }
      const start = Number($('#fStart').value), end = Number($('#fEnd').value), len = Number($('#fLen').value);
      if (!title) { $('#formErr').textContent = t('needTitle'); return; }
      if (!newDates.length) { $('#formErr').textContent = t('needDates'); return; }
      if (end * 60 - start * 60 < len) { $('#formErr').textContent = t('badHours'); $('#dateChips').innerHTML = chipsHtml(); return; }
      const id = uid('poll');
      db.polls.push({ id, example: false, course: $('#fCourse').value || '', title, titleEn: '', place: $('#fPlace').value.trim(), placeEn: '',
        slotMinutes: len, dates: newDates.slice(), startHour: start, endHour: end, tz: HOST_TZ,
        visibility: (f.querySelector('input[name="vis"]:checked') || {}).value || 'everyone',
        owner: db.session || 'Amy L', createdAt: Date.now(), responses: [] });
      db.owned.push(id);
      newDates = [];
      save(); location.hash = '#/poll/' + id; toast(t('created'));
    }
    if (f.id === 'calPublish') {
      if (!IS_TEACHER) return;
      const course = $('#calCourse').value;
      const picked = courseOf(course);
      const title = $('#calTitle').value.trim() || (picked ? L(picked.title, picked.en) : '');
      const seats = Number($('#calSeats').value);
      const price = parsePrice($('#calPrice').value);
      if (!title) { $('#calErr').textContent = t('needTitle'); return; }
      if (!$('#calTime').value) { $('#calErr').textContent = t('needDateTime'); return; }
      if (!Number.isInteger(seats) || seats < 1 || seats > 200) { $('#calErr').textContent = t('seatsBad'); return; }
      if (price == null) { $('#calErr').textContent = t('priceBad'); return; }
      const id = uid('sheet');
      const dur = Number($('#calDur').value) || (picked ? picked.duration : null);
      db.sheets.push({ id, example: false, course: course || '', title, titleEn: '', date: calSel, time: $('#calTime').value, duration: dur,
        place: $('#calPlace').value.trim(), placeEn: '', seats, price, currency: 'AUD', details: $('#calDet').value.trim(), detailsEn: '', owner: db.session || 'Amy L', createdAt: Date.now(), signups: [] });
      db.owned.push(id);
      save();
      $('#monthView').innerHTML = monthHtml();
      $('#dayPlan').innerHTML = dayPlanHtml();
      toast(t('publishedOk'));
      return;
    }
    if (f.id === 'sheetForm') {
      if (!IS_TEACHER) return;
      const title = $('#gTitle').value.trim();
      const seats = Number($('#gSeats').value);
      const price = parsePrice($('#gPrice').value);
      if (!title) { $('#formErr').textContent = t('needTitle'); return; }
      if (!$('#gDate').value || !$('#gTime').value) { $('#formErr').textContent = t('needDateTime'); return; }
      if (!Number.isInteger(seats) || seats < 1 || seats > 200) { $('#formErr').textContent = t('seatsBad'); return; }
      if (price == null) { $('#formErr').textContent = t('priceBad'); return; }
      const id = uid('sheet');
      const dur = Number($('#gDur').value) || null;
      db.sheets.push({ id, example: false, course: $('#gCourse').value || '', title, titleEn: '', date: $('#gDate').value, time: $('#gTime').value, duration: dur,
        place: $('#gPlace').value.trim(), placeEn: '', seats, price, currency: 'AUD', details: $('#gDet').value.trim(), detailsEn: '', owner: db.session || 'Amy L', createdAt: Date.now(), signups: [] });
      db.owned.push(id);
      save(); location.hash = '#/sheet/' + id; toast(t('created'));
    }
    if (f.id === 'acctForm') {
      const name = $('#aName').value.trim().replace(/\s+/g, ' ');
      const pw = $('#aPw').value;
      const a = db.accounts.find((x) => norm(x.name) === norm(name));
      if (!a || a.hash !== hashPw(pw, a.salt)) { $('#acctErr').textContent = t('badLogin'); return; }
      db.session = a.name; save(); render(false); toast(t('welcome') + a.name);
    }
  });

  render(false);
})();
