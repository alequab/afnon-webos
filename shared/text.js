/*
 * Afnon LG Lite: every interface string in Arabic and English, from the Android app's Text.java (verbatim), plus the
 * few the LG version needs (marked "LG"). Shared by the page (window.Text) and the service (require). ES5.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Text = factory();
})(this, function () {
  'use strict';

  /** ar: Arabic, else English; id: Bahasa Indonesia, which takes English's layout and any string it has none for. */
  function Text(ar, eastern, id) {
    this.ar = ar;
    this.id = !!id && !ar;
    if (this.id) for (var k in ID) this[k] = ID[k];
    /** Eastern Arabic digits (٠١٢٣). Its own setting; defaults to on in Arabic. */
    this.eastern = eastern;
    this.cityName = '';
  }
  var T = Text.prototype;

  T.d = function (s) {
    s = String(s);
    if (!this.eastern) return s;
    // "·" beside Eastern digits reads as a zero (٠); Arabic punctuation takes its own comma instead.
    s = s.split(' · ').join('، ');
    return s.replace(/[0-9]/g, function (c) { return String.fromCharCode(0x0660 + (c.charCodeAt(0) - 48)); });
  };

  /**
   * A °, + or − keeps its side of the number in an Arabic line («°135» otherwise), between left-to-right marks: Chromium
   * 68 turned the digits round inside the isolates Afnon uses.
   */
  T.signs = function (s) { return this.ar ? String(s).replace(/[°+−-]/g, '\u200e$&\u200e') : String(s); };

  /** The " · " between parts of a line; a comma where "·" would sit beside Eastern digits. */
  T.sep = function () { return this.d(' · '); };

  // The verse reference follows the digits setting like every other number (Text.java wrote it in Eastern digits).
  T.ref = function () { return this.d(this.ar ? 'النساء 103' : 'An-Nisa 4:103'); };
  T.nextPrayer = function () { return this.ar ? 'الصلاة القادمة' : 'NEXT PRAYER'; };
  T.today = function () { return this.ar ? 'مواقيت اليوم والقبلة' : 'Today & Qibla'; };
  T.settings = function () { return this.ar ? 'الإعدادات' : 'Settings'; };
  T.city = function () { return this.cityName; };
  T.ampm = function (am) { return this.ar ? (am ? 'ص' : 'م') : (am ? 'AM' : 'PM'); };
  T.adhanAt = function () { return this.ar ? 'الأذان' : 'Adhan at'; };
  T.nowTag = function () { return this.ar ? 'الآن' : 'NOW'; };
  T.nextTag = function () { return this.ar ? 'التالية' : 'NEXT'; };
  T.jumuahLabel = function () { return this.ar ? 'صلاة الجمعة' : "JUMU'AH"; };
  T.jumuah = function () { return this.ar ? 'الجمعة' : "Jumu'ah"; };
  T.kahf = function () { return this.ar ? 'سورة الكهف اليوم' : 'Surat Al-Kahf today'; };
  T.iftarIn = function () { return this.ar ? 'الإفطار بعد' : 'IFTAR IN'; };
  T.iftar = function () { return this.ar ? 'الإفطار' : 'Iftar'; };
  T.iftarTag = function () { return this.ar ? 'الإفطار' : 'IFTAR'; };
  T.suhoorTag = function () { return this.ar ? 'الإمساك' : 'SUHOOR'; };
  // A voluntary fast tomorrow (Prayer.fastKind), said the evening before (Afnon's TCL build).
  T.fastLabel = function () { return this.ar ? 'تذكير بالصيام' : 'FASTING REMINDER'; };
  /** hijriDay is the fast's: the White Days are named first, second and last. */
  T.fastTitle = function (kind, hijriDay) {
    var ar = this.ar;
    switch (kind) {
      case 0:
        if (hijriDay === 13) return ar ? 'غدًا أول الأيام البيض' : 'First White Day tomorrow';
        if (hijriDay === 14) return ar ? 'غدًا ثاني الأيام البيض' : 'Second White Day tomorrow';
        return ar ? 'غدًا آخر الأيام البيض' : 'Last White Day tomorrow';
      case 1: return ar ? 'غدًا من أيام ذي الحجة' : 'Dhul-Hijjah fast tomorrow';
      case 2: return ar ? 'غدًا يوم عرفة' : 'Arafah fast tomorrow';
      case 3: return ar ? 'غدًا يوم تاسوعاء' : "Tasu'a fast tomorrow";
      case 4: return ar ? 'غدًا يوم عاشوراء' : 'Ashura fast tomorrow';
      case 5: return ar ? 'تبدأ غدًا ست من شوال' : 'Six of Shawwal tomorrow';
      case 6: return ar ? 'غدًا صيام الاثنين' : "Monday's fast tomorrow";
      default: return ar ? 'غدًا صيام الخميس' : "Thursday's fast tomorrow";
    }
  };
  /** A line under the title, beside the dots; null for none. */
  T.fastDetail = function (kind, hijriDay) {
    var ar = this.ar;
    switch (kind) {
      case 1: return this.d(ar ? 'اليوم ' + hijriDay + ' من 9، وآخرها يوم عرفة' : 'Day ' + hijriDay + ' of 9, ending with Arafah');
      case 2: return ar ? 'لغير الحاج' : 'For those not on Hajj';
      case 3: return ar ? 'وبعده يوم عاشوراء' : 'Ashura the day after';
      case 5: return ar ? 'ستة أيام، متتابعة أو متفرقة، حتى آخر شوال' : 'Six days, together or apart, by the end of Shawwal';
      default: return null;
    }
  };
  /**
   * The hadith on the fast's virtue, as Afnon has it (checked word for word in the Shamela library: Humaidi's al-Jam'
   * bayna al-Sahihayn, Sunan al-Tirmidhi), and its source; English gives the meaning. Monday and Thursday (LG, not in
   * Afnon; checked in Shamela 2026-12-09): Monday from Sahih Muslim 1162 (Abu Qatada; Turkish ed. 3/167), Thursday
   * from Sunan al-Tirmidhi 747 (Abu Hurayra; Bashar ed. 2/114, which al-Tirmidhi calls «حسن غريب»).
   */
  T.fastVirtue = function (kind) {
    var ar = this.ar;
    switch (kind) {
      case 0: return ar ? '«إذا صمت من الشهر ثلاثة أيام فصم ثلاث عشرة وأربع عشرة وخمس عشرة»'
        : '“If you fast three days of the month, fast the 13th, 14th and 15th.”';
      case 1: return ar ? '«ما العمل في أيام أفضل منها في هذه»'
        : '“No deeds on other days are better than deeds on these.”';
      case 2: return ar ? '«صيام يوم عرفة، أحتسب على الله أن يكفر السنة التي قبله، والسنة التي بعده»'
        : '“Fasting the day of Arafah, I hope from Allah, expiates the year before it and the year after it.”';
      case 3: return ar ? '«لئن بقيت إلى قابل لأصومن التاسع»'
        : '“If I live until next year, I will fast the ninth.”';
      case 4: return ar ? '«صيام يوم عاشوراء، أحتسب على الله أن يكفر السنة التي قبله»'
        : '“Fasting the day of Ashura, I hope from Allah, expiates the year before it.”';
      case 5: return ar ? '«من صام رمضان ثم أتبعه ستا من شوال، كان كصيام الدهر»'
        : '“Whoever fasts Ramadan and follows it with six of Shawwal, it is as fasting the whole year.”';
      case 6: return ar ? '«ذاك يوم ولدت فيه، ويوم بعثت، أو أنزل علي فيه»'
        : '“That is a day on which I was born, and a day on which I was sent, or revelation came to me.”';
      case 7: return ar ? '«تعرض الأعمال يوم الاثنين والخميس، فأحب أن يعرض عملي وأنا صائم»'
        : '“Deeds are presented on Monday and Thursday, and I love that my deeds be presented while I am fasting.”';
      default: return null;
    }
  };
  T.fastSource = function (kind) {
    if (kind === 0 || kind === 7) return this.ar ? 'رواه الترمذي' : 'al-Tirmidhi';
    if (kind === 1) return this.ar ? 'رواه البخاري' : 'al-Bukhari';
    return this.ar ? 'رواه مسلم' : 'Muslim';
  };
  /** The fast's weekday and Hijri date («الاثنين 13 جمادى الآخرة»), at the start of the card's last row. */
  T.fastDate = function (weekday, hijriDay, hijriMonth) {
    return this.d(this.weekdays()[weekday] + ' ' + hijriDay + ' ' + this.hijriMonths()[hijriMonth]);
  };
  /**
   * Home's chip, the dim screen and the card's title: which fast and which day of it, with its weekday while it is
   * tomorrow («غدًا الاثنين: ثاني الأيام البيض»), or «اليوم» from midnight until its Fajr (Afnon's Text.fastHome). A
   * null weekday leaves it out: after Maghrib the date beside it already carries that weekday.
   */
  T.fastHome = function (kind, hijriDay, weekday, tomorrow) {
    var ar = this.ar, name;
    switch (kind) {
      case 0:
        name = hijriDay === 13 ? (ar ? 'أول الأيام البيض' : 'First White Day')
          : hijriDay === 14 ? (ar ? 'ثاني الأيام البيض' : 'Second White Day') : (ar ? 'آخر الأيام البيض' : 'Last White Day');
        break;
      case 1: name = this.d(ar ? 'صيام ' + hijriDay + ' ذي الحجة' : hijriDay + ' Dhul-Hijjah fast'); break;
      case 2: name = ar ? 'يوم عرفة' : 'Arafah fast'; break;
      case 3: name = ar ? 'يوم تاسوعاء' : "Tasu'a fast"; break;
      case 4: name = ar ? 'يوم عاشوراء' : 'Ashura fast'; break;
      case 5: name = ar ? 'ست من شوال' : 'Six of Shawwal'; break;
      case 6: name = ar ? 'صيام الاثنين' : "Monday's fast"; break;
      default: name = ar ? 'صيام الخميس' : "Thursday's fast";
    }
    // Monday's and Thursday's own fast: the weekday is already its name.
    var weekly = kind === 6 || kind === 7 || weekday == null, wd = weekday == null ? '' : this.weekdays()[weekday];
    if (ar) return (tomorrow ? (weekly ? 'غدًا: ' : 'غدًا ' + wd + ': ') : 'اليوم: ') + name;
    // English abbreviates the weekday, so a title fits one line.
    wd = wd.slice(0, 3);
    return name + (tomorrow ? (weekly ? ' tomorrow' : ' tomorrow, ' + wd) : ' today');
  };
  /**
   * A fast that falls on a Monday or Thursday: one fast, both intentions. Ibn Baz, asked whether one may intend the
   * Monday and a White Day together, answered for voluntary fasts «وافق خيرًا على خير» (Fatawa Nur ala al-Darb,
   * ed. al-Shuway'ir, 16/434-435; checked in the Shamela library for Afnon).
   */
  T.fastBoth = function (weekday) {
    var wd = this.weekdays()[weekday];
    return this.ar ? 'يوافق يوم ' + wd + '، فاجمع فيه بين النيتين' : 'Also a ' + wd + ': one fast, both intentions';
  };
  T.fastBothSource = function () {
    return this.ar ? '«وافق خيرًا على خير» ابن باز، فتاوى نور على الدرب' : '“Good upon good”: Ibn Baz, Fatawa Nur ala al-Darb';
  };
  /** Home's chip, in the hints: what OK on it does. */
  T.fastChip = function () { return this.ar ? 'تذكير الصيام' : 'Fasting reminder'; };
  /** The service's toast while another app is in front (f: Prayer.fastInfo). */
  T.toastFast = function (f, suhoor) {
    return this.fastHome(f.kind, f.day, f.weekday, true) + this.sep() + this.suhoorEnds(suhoor);
  };
  T.fastRow = function () { return this.ar ? 'تذكير الصيام' : 'Fasting reminders'; };
  T.fastHelp = function () { return this.ar ? 'بعد كل صلاة قبل الصيام، والاثنين والخميس بعد المغرب' : 'After each prayer before it; Mon and Thu after Maghrib'; };
  /** The row's list, in the order of the switch bits. */
  T.fastSwitches = function () {
    return this.ar ? [this.d('الأيام البيض (13 و14 و15)'), this.d('أيام ذي الحجة (1 إلى 8)'), 'يوم عرفة', 'تاسوعاء', 'عاشوراء', 'ست من شوال', 'الاثنين والخميس']
                   : ['White Days (13, 14, 15)', 'Days of Dhul-Hijjah (1 to 8)', 'Day of Arafah', "Tasu'a", 'Ashura', 'Six of Shawwal', 'Mondays and Thursdays'];
  };
  /** How many are on, as the row's value. */
  T.fastValue = function (n, all) {
    if (n === 0) return this.ar ? 'متوقف' : 'Off';
    if (n === all) return this.ar ? 'الكل' : 'All';
    return this.d(this.ar ? n + ' من ' + all : n + ' of ' + all);
  };
  T.hintToggle = function () { return this.ar ? 'OK  تشغيل/إيقاف' : 'OK  On/off'; };
  T.hintDone = function () { return this.ar ? 'رجوع  تم' : 'Back  Done'; };
  /** A Ramadan day, after its Fajr: the suhoor meant is tomorrow's. */
  T.suhoorTomorrow = function (time) { return this.d((this.ar ? 'سحور الغد حتى ' : "Tomorrow's suhoor ends ") + time); };
  T.suhoorEnds = function (time) { return this.d(this.ar ? 'السحور حتى ' + time : 'Suhoor ends ' + time); };

  T.hintOk = function (what) { return 'OK  ' + what; };

  /**
   * "in 27 min". Arabic counts take their proper forms: دقيقة واحدة، دقيقتين، ٣–١٠ دقائق، ١١+ دقيقة. An hour or
   * more reads as h:mm, as on Prayer day.
   */
  T.inMinutes = function (minutes, hoursAndMinutes) {
    if (minutes >= 60) return this.in(hoursAndMinutes);
    if (!this.ar) return this.d('in ' + minutes + ' min');
    if (minutes <= 1) return 'بعد دقيقة واحدة';
    if (minutes === 2) return 'بعد دقيقتين';
    return this.d('بعد ' + minutes + (minutes <= 10 ? ' دقائق' : ' دقيقة'));
  };

  // Reminder and call to prayer
  T.apLabel = function () { return this.ar ? 'اقتربت الصلاة' : 'PRAYER APPROACHING'; };
  /** "Asr in 13 minutes". */
  T.apTitle = function (prayer, minutes, hoursAndMinutes) {
    if (!this.ar && minutes < 60) return this.d(prayer + ' in ' + minutes + (minutes === 1 ? ' minute' : ' minutes'));
    return prayer + ' ' + this.inMinutes(minutes, hoursAndMinutes);
  };
  /** silent: that prayer's adhan is off, which Home's arch says too. */
  T.apSub = function (time, silent) { return this.adhanLine(time, silent) + this.d(this.ar ? ' · رجوع للإغلاق' : ' · Back to dismiss'); };
  T.adhanLine = function (time, silent) { return this.d(silent ? time + this.sep() + this.bell(false) : (this.ar ? 'الأذان ' : 'Adhan at ') + time); };
  T.apOk = function () { return this.ar ? 'حسنًا' : 'Got it'; };
  T.nowLabel = function () { return this.ar ? 'حان الآن وقت صلاة' : "IT'S TIME FOR"; };
  T.play = function () { return this.ar ? 'تشغيل الأذان' : 'Play adhan'; };
  T.stop = function () { return this.ar ? 'إيقاف الأذان' : 'Stop adhan'; };
  T.dismiss = function () { return this.ar ? 'إغلاق' : 'Dismiss'; };

  // LG: the system toast over other apps carries the reminder (one line) and the start of a prayer whose adhan is off.
  T.toastReminder = function (prayer, minutes, hoursAndMinutes, time, silent) {
    return this.apTitle(prayer, minutes, hoursAndMinutes) + this.sep() + this.adhanLine(time, silent);
  };
  T.toastNow = function (prayer, time) {
    return (this.ar ? 'حان الآن وقت صلاة ' + prayer : "It's time for " + prayer) + this.sep() + this.d(time);
  };

  // Radio
  T.radio = function () { return this.ar ? 'الإذاعة' : 'Radio'; };
  T.station = function (s) { return this.d(this.ar ? s.ar : s.en); };
  T.stationWhere = function (s) { return this.d(this.ar ? s.whereAr : s.whereEn); };
  /** A station in a list: its name and place, since several are called إذاعة القرآن الكريم. */
  T.stationChoice = function (s) { return s.reciter ? this.station(s) : this.station(s) + this.sep() + this.stationWhere(s); };
  T.stationRow = function () { return this.ar ? 'المحطة' : 'Station'; };
  T.stationGroups = function () {
    return this.ar ? ['إذاعات القرآن الكريم', 'القرّاء'] : ['Quran radio stations', 'Reciters'];
  };
  T.radioStatus = function (s) {
    switch (s) {
      case 2: return this.ar ? 'على الهواء' : 'On air';
      case 1: return this.ar ? 'جارٍ الاتصال…' : 'Connecting…';
      case 3: return this.ar ? 'انقطع البث · نعيد المحاولة' : 'Signal lost · retrying';
      case 4: return this.ar ? 'متوقفة للأذان' : 'Paused for the adhan';
      default: return this.ar ? 'متوقفة' : 'Off';
    }
  };
  T.radioPlay = function () { return this.ar ? 'تشغيل' : 'Play'; };
  T.radioStop = function () { return this.ar ? 'إيقاف' : 'Stop'; };
  T.screenOff = function () { return this.ar ? 'إطفاء الشاشة' : 'Screen off'; };
  // Live from Makkah and Madinah: Home's Live pill, its list and the video panel.
  T.live = function () { return this.ar ? 'مباشر' : 'Live'; };
  T.liveTitle = function () { return this.ar ? 'الحرمان الشريفان' : 'Makkah & Madinah'; };
  /** In the order of Live.CHANNELS: Makkah, Madinah. */
  T.livePlaces = function () { return this.ar ? ['مكة المكرمة', 'المدينة المنورة'] : ['Makkah', 'Madinah']; };
  /** Live.CONNECTING, PLAYING, FAILED. */
  /** dropped: connecting again after a stream that had played. */
  T.liveStatus = function (s, dropped) {
    if (s === 1 && dropped) return this.ar ? 'انقطع البث، جارٍ إعادة الاتصال…' : 'Dropped, reconnecting…';
    if (s === 2) return this.ar ? 'على الهواء' : 'On air';
    if (s === 3) return this.ar ? 'تعذّر تشغيل البث' : "Couldn't play the live stream";
    return this.ar ? 'جارٍ الاتصال…' : 'Connecting…';
  };
  T.liveNote = function () {
    return this.ar ? 'بث مباشر من قناتي القرآن الكريم والسنة النبوية على منصة الأولى · يتوقف عند مغادرة الرئيسية'
      : 'Live from the Quran and Sunnah channels on Aloula · stops when you leave Home';
  };
  T.fullScreen = function () { return this.ar ? 'ملء الشاشة' : 'Full screen'; };
  T.fullScreenHint = function () {
    return this.ar ? 'رجوع للخروج من ملء الشاشة     ▲▼  الجودة' : 'Back to exit full screen     ▲▼  Quality';
  };
  T.quality = function () { return this.ar ? 'الجودة' : 'Quality'; };
  /** A rendition in the quality list: "480p · ~750 MB/h", its data per hour from its bits per second. */
  T.qualityItem = function (height, bitsPerSecond) {
    var mb = bitsPerSecond * 3600 / 8 / 1e6, gb = mb >= 1000;
    var n = gb ? (mb / 1000).toFixed(1) : String(Math.round(mb / 10) * 10);
    if (this.eastern) n = n.replace('.', '٫');
    // In Arabic «نحو», not "~": an Arabic word between the Latin runs keeps "1080p · نحو 4.8 جيجا/ساعة" in order
    // from the right (Chromium 68 ignores the isolate marks).
    var size = height ? height + 'p' : '—';
    if (this.ar) return this.d(size + ' · نحو ' + n + (gb ? ' جيجا/ساعة' : ' ميجا/ساعة'));
    return this.d(size + ' · ~' + n + (gb ? ' GB/h' : ' MB/h'));
  };
  T.screenOffNote = function () {
    return this.d(this.ar ? 'الشاشة مطفأة والإذاعة تعمل · اضغط أي زر للعودة' : 'Screen off, radio playing · press any key to come back');
  };
  T.radioDarkRow = function () { return this.ar ? 'إطفاء الشاشة أثناء الاستماع' : 'Screen off while listening'; };
  T.radioDarkHelp = function () {
    return this.d(this.ar ? 'تستمر الإذاعة · أي زر يعيد الشاشة'
                          : 'The radio plays on · any key wakes it');
  };
  T.radioDarkChoices = function () {
    return this.ar ? ['مع شاشة التوقف', 'بعدها بـ 15 د', 'أبدًا'] : ['With screensaver', '15 min later', 'Never'];
  };
  // LG: night mode, a dimmer and warmer look (Home's moon button and Settings → Display).
  T.nightRow = function () { return this.ar ? 'الوضع الليلي' : 'Night mode'; };
  T.nightHelp = function () { return this.ar ? 'ألوان أهدأ وأخفت للمشاهدة ليلًا' : 'Calmer, dimmer colours for watching at night'; };
  T.nightOn = function () { return this.ar ? 'تشغيل الوضع الليلي' : 'Turn on night mode'; };
  T.nightOff = function () { return this.ar ? 'إيقاف الوضع الليلي' : 'Turn off night mode'; };

  // LG: Afnon is an app here, not the home screen, so the radio lives while Afnon is open.
  T.radioNoteLg = function () {
    return this.d(this.ar ? 'تعمل ما دام أفنون مفتوحًا · تتوقف عند الخروج منه'
                          : 'Plays while Afnon is open · stops when you leave it');
  };
  T.hintClose = function () { return this.ar ? 'رجوع  إغلاق' : 'Back  Close'; };
  T.sectionRadio = function () { return this.ar ? 'الإذاعة' : 'Radio'; };
  T.radioRowHelp = function (s) { return this.stationWhere(s) + (this.ar ? ' · تحتاج إلى الإنترنت' : ' · needs the internet'); };
  T.afterAdhanRow = function () { return this.ar ? 'بعد الأذان' : 'After the adhan'; };
  T.afterAdhanHelp = function () { return this.ar ? 'تتوقف الإذاعة أثناء الأذان ثم…' : 'The radio pauses for the adhan, then…'; };
  T.afterAdhanChoices = function () { return this.ar ? ['تُستأنف', 'تبقى متوقفة'] : ['Resumes', 'Stays off']; };

  T.nowHint = function (minutes) {
    if (minutes === 0) return this.ar ? 'رجوع للإغلاق · يُغلق تلقائيًا بعد الأذان' : 'Back to dismiss · closes by itself after the adhan';
    return this.d(this.ar ? 'رجوع للإغلاق · يُغلق تلقائيًا بعد ' + (minutes === 1 ? 'دقيقة' : minutes + ' دقائق')
                          : 'Back to dismiss · closes by itself after ' + minutes + ' min');
  };
  T.callCloseRow = function () { return this.ar ? 'إغلاق شاشة الأذان' : 'Close the call screen'; };
  T.callCloseHelp = function () { return this.ar ? 'ثم تعود إلى ما كنت تشاهده' : 'Then back to what you were watching'; };
  T.callCloseChoices = function () {
    return this.ar ? ['بعد الأذان', '1 د', '5 د', '10 د'] : ['After adhan', '1 min', '5 min', '10 min'];
  };
  T.voiceRow = function () { return this.ar ? 'صوت الأذان' : 'Adhan voice'; };
  T.voiceHelp = function () { return this.ar ? 'لكل الصلوات عدا الفجر · يُسمع عند التنقل في القائمة' : 'Every prayer but Fajr · plays as you move through the list'; };
  T.fajrVoiceRow = function () { return this.ar ? 'أذان الفجر' : 'Fajr adhan'; };
  T.fajrVoiceHelp = function () { return this.ar ? 'يُفضَّل أذان فيه «الصلاة خير من النوم»' : 'Best with “prayer is better than sleep”'; };

  T.back = function () { return this.ar ? 'رجوع' : 'Back'; };
  T.cancel = function () { return this.ar ? 'إلغاء' : 'Cancel'; };
  T.hintOpen = function () { return this.ar ? 'OK  فتح' : 'OK  Open'; };

  // Prayer day
  T.dayTitle = function () { return this.ar ? 'مواقيت اليوم' : "Today's prayers"; };
  T.home = function () { return this.ar ? 'الرئيسية' : 'Home'; };
  T.school = function (madhab) {
    if (madhab === 'hanafi') return this.ar ? 'العصر: الحنفي' : 'Asr: Hanafi';
    return this.ar ? 'العصر: الجمهور (شافعي)' : 'Asr: standard (Shafi‘i)';
  };

  T.methodName = function (m) {
    switch (m) {
      case 'UMM_AL_QURA': return this.ar ? 'أم القرى، مكة المكرمة' : 'Umm al-Qura, Makkah';
      case 'MUSLIM_WORLD_LEAGUE': return this.ar ? 'رابطة العالم الإسلامي' : 'Muslim World League';
      case 'KARACHI': return this.ar ? 'جامعة العلوم الإسلامية، كراتشي' : 'University of Islamic Sciences, Karachi';
      case 'DUBAI': return this.ar ? 'دبي' : 'Dubai';
      case 'KUWAIT': return this.ar ? 'الكويت' : 'Kuwait';
      case 'QATAR': return this.ar ? 'قطر' : 'Qatar';
      case 'NORTH_AMERICA': return this.ar ? 'الجمعية الإسلامية لأمريكا الشمالية' : 'ISNA, North America';
      case 'MOON_SIGHTING_COMMITTEE': return this.ar ? 'لجنة رؤية الهلال' : 'Moonsighting Committee';
      case 'SINGAPORE': return this.ar ? 'سنغافورة' : 'Singapore';
      case 'OMAN_AWQAF': return this.ar ? 'وزارة الأوقاف والشؤون الدينية، سلطنة عُمان' : 'Ministry of Awqaf, Oman';
      case 'MOROCCO_HABOUS': return this.ar ? 'وزارة الأوقاف والشؤون الإسلامية، المملكة المغربية' : 'Ministry of Habous, Morocco';
      default: return this.ar ? 'الهيئة المصرية العامة للمساحة' : 'Egyptian General Authority of Survey';
    }
  };

  /** "Fajr angle 19.5° · Isha 17.5°", or Isha as minutes after Maghrib where the method fixes it that way. a: Prayer.angles(). */
  T.methodAngles = function (a) {
    var fajr = (this.ar ? 'زاوية الفجر ' : 'Fajr angle ') + this.signs(a.fajr + '°');
    var isha = a.interval > 0
      ? (this.ar ? 'العشاء بعد المغرب بـ ' + a.interval + ' دقيقة' : 'Isha ' + a.interval + ' min after Maghrib') + (a.ummAlQura ? (this.ar ? ' (120 في رمضان)' : ' (120 in Ramadan)') : '')
      : (this.ar ? 'العشاء ' : 'Isha ') + this.signs(a.isha + '°');
    // The minutes a method adds, naming only the prayers it changes; in words before the number in Arabic, so no sign
    // lands on the wrong side.
    var add = a.add, ar = this.ar, names = this.prayerNames(), extra = '';
    function min(n) { return ar ? 'بزيادة ' + (n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتين' : n + (n <= 10 ? ' دقائق' : ' دقيقة')) : '+' + n + ' min'; }
    if (add[0] && add[0] === add[1] && add[0] === add[2]) extra = (ar ? ' · الظهر والعصر والمغرب ' : ' · Dhuhr, Asr and Maghrib ') + min(add[0]);
    else for (var i = 0; i < 3; i++) if (add[i]) extra += ' · ' + names[2 + i] + ' ' + min(add[i]);
    if (a.habous) extra += ar ? ' · أفق كل مدينة' : " · each city's horizon";
    return this.d(fajr + ' · ' + isha + extra);
  };

  // Settings
  T.sectionPrayer = function () { return this.ar ? 'مواقيت الصلاة' : 'Prayer times'; };
  T.sectionReminders = function () { return this.ar ? 'التنبيهات والأذان' : 'Reminders & adhan'; };
  T.sectionDisplay = function () { return this.ar ? 'العرض واللغة' : 'Display & language'; };
  T.sectionNews = function () { return this.ar ? 'ما الجديد' : "What's new"; };
  /** A release's heading on the What's new page: «الإصدار 1.1.1» / "Version 1.1.1", in the chosen digits. */
  T.newsVersion = function (version) {
    return (this.ar ? 'أفنون LG لايت ' : 'Afnon LG Lite ') +(this.eastern ? this.d(version).replace(/\./g, '٫') : version);
  };
  /**
   * Settings → What's new, newest release first: each group is a version (its heading, newsVersion), then a few
   * short lines, the same lines in the same order in both languages. Each line goes through d(), so its numbers
   * follow the digits setting. Each release puts its group on top.
   */
  T.news = function () {
    if (this.ar) return [
      ['1.0.3',
        'الأذان: ضغطة بالخطأ لم تعد توقفه عند بدايته',
        'بعد الأذان يعود التلفاز إلى ما كنت تشاهده',
        'مواقيت اليوم: زر OK على الصلاة يفتح خيارين لأذانها، مفعّل أو متوقف',
        'ضغط الزر مرتين لم يعد يشغّل شيئًا أو يوقفه بالخطأ',
        'إذا أوقفت الأذان كله ظهر ذلك في مواقيت اليوم، ولم يُسمع منه شيء',
        'الإذاعة والبث المباشر يعودان فور انتهاء التذكير الصوتي',
        'أصوات الأذان لا تُسمع إلا حين تنتقل إليها',
        'مؤشر Magic Remote يعمل في قوائم الإعدادات',
        'حجم الشاشة والخط يستجيب لجهاز التحكم'],
      ['1.0.2',
        'تذكير بصيام التطوع بعد كل صلاة تسبقه، بحديث في فضله، وعدّ الأيام إلى رمضان',
        'تفاصيل اليوم: أوقات النهي، ووقتا الاختيار والاضطرار، والضحى والثلث الآخر من الليل',
        '260 مدينة، منها الدول الإسكندنافية والمغرب بطريقة وزارة الأوقاف، وإذاعة القرآن الكريم من عُمان',
        'سبعة ألوان، وحجم للخط بحسب شاشتك وبُعد مكان جلوسك',
        'آيات القرآن الكريم على الشاشة الخافتة، بترتيب المصحف أو النزول، أو آية اليوم',
        'اللغة الإندونيسية',
        'الإذاعة والبث المباشر يعودان وحدهما إذا انقطعا، والوضع الليلي أوضح للقراءة',
        'أفنون يفتح أسرع، والتنقل بين شاشاته أسرع'],
      ['1.0.1',
        'الاسم الآن أفنون LG لايت، بموافقة egyjs صاحب أفنون'],
      ['1.0.0',
        '192 مدينة تُختار بالمنطقة ثم الدولة ثم المدينة، ولكل مدينة مذهب العصر المعتاد فيها',
        'طريقة وزارة الأوقاف العُمانية، والعشاء في رمضان بعد المغرب بساعتين لمدن أم القرى',
        'تعديل كل وقت بالدقائق: الإعدادات ← تعديل المواقيت',
        'تنبيه بالصوت قبل خروج وقت الصلاة',
        'التاريخ الهجري واليوم يتغيّران عند المغرب، والجمعة حتى مغربها',
        'بث مباشر من مكة المكرمة والمدينة المنورة: زر «مباشر» يشغّل مكة المكرمة مباشرة',
        'من السعودية: إذاعة القرآن الكريم وإذاعة نداء الإسلام، وصوتا أذان جديدان',
        'في الإعدادات: OK للتعديل ثم OK للحفظ، مع علامة «تم الحفظ»',
        'بعد انقطاع الكهرباء لا تظهر المواقيت قبل ضبط ساعة التلفاز',
        'يخبرك أفنون حين يصل إصدار أحدث إلى متجر LG',
        'مع الأرقام اللاتينية، الأرقام الكبيرة بخط Marcellus',
        'هذه الصفحة: ما الجديد في كل إصدار'],
      ['0.1.0',
        'أول إصدار لتلفاز LG: الصلاة القادمة والعدّ التنازلي في المحراب، ومواقيت اليوم والقبلة',
        'الأذان في وقته فوق أي تطبيق أو مدخل HDMI',
        'التنبيه قبل الصلاة نصًّا وصوتًا',
        'إذاعات القرآن الكريم، وإطفاء الشاشة أثناء الاستماع',
        'الوضع الليلي']
    ];
    return [
      ['1.0.3',
        'The call to prayer: an accidental press no longer stops the adhan as it begins',
        'After the adhan, the TV goes back to what you were watching',
        "Today's prayers: OK on a prayer opens the two choices for its adhan, on or off",
        'A double press no longer starts or stops something by mistake',
        "With the adhan switched off, Today's prayers says so, and nothing sounds",
        'The radio and the live video come back at once after a spoken reminder',
        'The adhan voices play only when you move to them',
        "Magic Remote's pointer works in the lists of Settings",
        'Screen and text size answers the remote'],
      ['1.0.2',
        'Reminders of voluntary fasts after each prayer before them, with a hadith, and the days to Ramadan',
        'The day in detail: the forbidden times, chosen and necessity times, Duha and the last third of the night',
        "260 cities, with the Nordic countries, and Morocco on its ministry's method; Oman's Quran radio",
        'Seven colour schemes, and a text size for your screen and how far away you sit',
        'Quran verses on the dim screen: in order, in order of revelation, or a verse of the day',
        'Bahasa Indonesia',
        'The radio and the live video come back by themselves after a drop, and night mode is easier to read',
        'Afnon opens faster, and its screens switch faster'],
      ['1.0.1',
        "Now called Afnon LG Lite, with the agreement of egyjs, Afnon's creator"],
      ['1.0.0',
        '192 cities, picked by region, then country, then city, each on its usual Asr school',
        "Oman's Ministry of Awqaf method, and Isha two hours after Maghrib in Ramadan for Umm al-Qura cities",
        'Each time adjustable by minutes: Settings → Adjust the times',
        "A spoken warning before a prayer's time ends",
        "The Hijri date and weekday turn at Maghrib, and Jumu'ah lasts until its Maghrib",
        'Live from Makkah and Madinah: the Live button plays Makkah at once',
        'From Saudi Arabia: Holy Quran Radio and Nida Al-Islam Radio, and two more adhan voices',
        'In Settings, OK edits and OK saves, with a ✓ Saved mark',
        "After a power cut, no times until the TV's clock is set",
        'Afnon tells you when the LG Content Store has a newer version',
        'With Latin digits in Arabic, the big numbers in Marcellus',
        "This page: what's new in each release"],
      ['0.1.0',
        'The first version for LG TVs: the next prayer and countdown in the mihrab, today\'s prayers and the Qibla',
        'The adhan at prayer time, over any app or HDMI input',
        'Reminders before each prayer, on screen and spoken',
        'Quran radio, and the screen off while you listen',
        'Night mode']
    ];
  };
  T.preview = function () { return this.ar ? 'العصر اليوم بهذه الإعدادات' : 'Asr today with these settings'; };
  T.location = function () { return this.ar ? 'الموقع' : 'Location'; };
  T.country = function () { return this.ar ? 'الدولة' : 'Country'; };
  T.region = function () { return this.ar ? 'المنطقة' : 'Region'; };
  /** Location's first step, in the order of Prayer.REGIONS. */
  T.regions = function () {
    return this.ar ? ['الدول العربية', 'آسيا', 'أوروبا', 'الأمريكتان', 'أفريقيا', 'أوقيانوسيا']
      : ['Arab world', 'Asia', 'Europe', 'Americas', 'Africa', 'Oceania'];
  };
  T.locationHelp = function (lat, lng) {
    var ns = lat >= 0 ? (this.ar ? 'ش' : 'N') : (this.ar ? 'ج' : 'S');
    var ew = lng >= 0 ? (this.ar ? 'ق' : 'E') : (this.ar ? 'غ' : 'W');
    return this.d(this.signs(Math.abs(lat).toFixed(2) + '°') + ' ' + ns + ' · ' + this.signs(Math.abs(lng).toFixed(2) + '°') + ' ' + ew
      + (this.ar ? ' · يُختار من القائمة' : ' · chosen from the list'));
  };
  T.place = function (city, country) { return city + (this.ar ? '، ' : ', ') + country; };
  T.method = function () { return this.ar ? 'طريقة الحساب' : 'Calculation method'; };
  T.asrSchool = function () { return this.ar ? 'مذهب العصر' : 'Asr school'; };
  T.asrSchoolHelp = function () { return this.ar ? 'يغيّر وقت العصر فقط' : 'Only changes the Asr time'; };
  T.asrSchools = function () { return this.ar ? ['الجمهور', 'الحنفي'] : ['Standard', 'Hanafi']; };
  T.hijriAdjust = function () { return this.ar ? 'تعديل التاريخ الهجري' : 'Hijri date adjustment'; };
  T.hijriToday = function (date) { return (this.ar ? 'اليوم: ' : 'Today: ') + date; };
  T.days = function (n) {
    var sign = n > 0 ? '+' : '';
    if (!this.ar) return this.d(sign + n + (Math.abs(n) === 1 ? ' day' : ' days'));
    return this.d(sign + n + (Math.abs(n) === 2 ? ' يومان' : ' يوم'));
  };
  T.roomRow = function () { return this.roomTitle(); };
  T.roomHelp = function () { return this.ar ? 'لمعرفة القبلة بالنسبة لمكان جلوسك' : 'So the Qibla is shown from where you sit'; };
  T.notSet = function () { return this.ar ? 'لم يُحدَّد' : 'Not set'; };
  T.remind = function () { return this.ar ? 'التنبيه قبل الصلاة' : 'Remind me before prayer'; };
  T.remindHelp = function () { return this.ar ? 'على الرئيسية وفوق الفيديو' : 'On Home and over video'; };
  T.remindChoices = function () {
    return this.ar ? ['5 د', '10 د', '15 د', '20 د', '30 د', 'إيقاف'] : ['5 min', '10 min', '15 min', '20 min', '30 min', 'Off'];
  };
  T.remindVoiceRow = function () { return this.ar ? 'تذكير صوتي' : 'Spoken reminder'; };
  // The reminder plays «حان الآن موعد صلاة …» (BEFORE_AS_NOW in app.js and the service), as Afnon's TCL build says.
  T.remindVoiceHelp = function () { return this.ar ? '«حان الآن موعد صلاة …» مع التذكير' : 'Says «حان الآن موعد صلاة …» with the reminder'; };
  T.endRemindRow = function () { return this.ar ? 'تنبيه قبل خروج الوقت' : 'Before the time ends'; };
  T.endRemindHelp = function () {
    return this.ar ? '«أوشك وقت صلاة … على الانتهاء»، قبل نهاية وقت الصلاة الحالية'
                   : "Says «أوشك وقت صلاة … على الانتهاء» before the current prayer's time ends";
  };
  T.announceRow = function () { return this.ar ? 'إعلان دخول الوقت' : 'Announce the time'; };
  T.announceHelp = function () {
    return this.ar ? '«حان الآن موعد صلاة …» للصلاة التي أذانها متوقف' : "Says «حان الآن موعد صلاة …» when a prayer's adhan is off";
  };
  T.adhanRow = function () { return this.ar ? 'الأذان' : 'Adhan'; };
  T.adhanHelp = function () { return this.ar ? 'يُشغَّل عند دخول الوقت · يمكن إيقافه لكل صلاة' : 'Plays when the time begins · can be muted per prayer'; };
  T.language = function () { return this.ar ? 'اللغة' : 'Language'; };
  T.languageHelp = function () { return this.ar ? '«التلفاز» يتبع لغة التلفاز' : '“TV” follows the TV\'s language'; };
  T.languages = function () { return this.ar ? ['التلفاز', 'العربية', 'English', 'Indonesia'] : ['TV', 'العربية', 'English', 'Indonesia']; };
  T.digits = function () { return this.ar ? 'الأرقام' : 'Digits'; };
  T.clockRow = function () { return this.ar ? 'الساعة' : 'Clock'; };
  T.clockHelp = function () { return this.ar ? '«التلفاز» يتبع إعداد الوقت في التلفاز' : '“TV” follows the TV\'s time setting'; };
  T.clocks = function () { return this.ar ? ['التلفاز', '12 س', '24 س'] : ['TV', '12 h', '24 h']; };
  T.hintMove = function () { return this.ar ? '▲▼  تنقل' : '▲▼  Move'; };
  /** ◀▶ point outward in an Arabic line too: without the marks the two change places there («▶◀»). */
  T.arrows = function (s) { return this.ar ? '\u200e' + s + '\u200e' : s; };
  /** The adhan voices: moving plays them. */
  T.hintListen = function () { return this.ar ? '▲▼  استماع' : '▲▼  Listen'; };
  T.hintChange = function () { return this.arrows('◀▶') + (this.ar ? '  تغيير القيمة' : '  Change value'); };
  T.hintChoose = function () { return this.ar ? 'OK  اختيار' : 'OK  Choose'; };
  T.hintBackMenu = function () { return this.ar ? 'رجوع  القائمة' : 'Back  Menu'; };
  T.qibla = function () { return this.ar ? 'القبلة' : 'QIBLA'; };
  T.north = function () { return this.ar ? 'الشمال ▲' : '▲ North'; };
  T.qiblaHint = function () { return this.ar ? 'وجّه الشمال على البوصلة نحو الشمال الحقيقي' : 'Line up the compass north with true north'; };
  T.bellToggle = function () { return this.ar ? 'تشغيل/إيقاف الأذان لهذه الصلاة' : 'Adhan on/off for this prayer'; };
  T.hintBackHome = function () { return this.ar ? 'رجوع  الرئيسية' : 'Back  Home'; };
  T.bell = function (on) { return this.ar ? (on ? 'الأذان مفعّل' : 'الأذان متوقف') : (on ? 'Adhan on' : 'Adhan off'); };
  T.rowNow = function () { return this.ar ? 'الآن' : 'now'; };
  /** Sunrise is masculine in Arabic (الشروق مضى); the prayers are feminine (الصلاة مضت). */
  T.passed = function (sunrise) { return this.ar ? (sunrise ? 'مضى' : 'مضت') : 'passed'; };
  T.in = function (duration) { return this.d(this.ar ? 'بعد ' + duration : 'in ' + duration); };

  /** "South-east · from Cairo" for a bearing in degrees from true north. */
  T.qiblaDirection = function (bearing) { return this.octant(bearing) + (this.ar ? ' · من ' : ' · from ') + this.city(); };

  function sector(degrees) { return Math.round((((degrees % 360) + 360) % 360) / 45) % 8; }

  T.octant = function (bearing) {
    var names = this.ar ? ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب']
                        : ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'];
    return names[sector(bearing)];
  };

  /** Where the Qibla is for someone facing the TV, from its angle clockwise from straight ahead. */
  T.qiblaRelative = function (clockwise) {
    var where = this.ar
      ? ['أمامك', 'أمامك إلى اليمين', 'على يمينك', 'خلفك إلى اليمين', 'خلفك', 'خلفك إلى اليسار', 'على يسارك', 'أمامك إلى اليسار']
      : ['ahead of you', 'ahead, to your right', 'to your right', 'behind, to your right', 'behind you',
         'behind, to your left', 'to your left', 'ahead, to your left'];
    return (this.ar ? 'القبلة ' : 'Qibla is ') + where[sector(clockwise)];
  };

  /** "North-west · 320°". */
  T.bearingLabel = function (degrees) { return this.d(this.octant(degrees) + ' · ' + this.signs(degrees + '°')); };
  T.facingLine = function (facing) { return (this.ar ? 'تجلس مواجهًا: ' : 'You face: ') + this.bearingLabel(facing); };
  T.tvMarker = function () { return this.ar ? 'التلفاز ▲' : '▲ TV'; };
  T.roomButton = function (set) { return this.ar ? (set ? 'تغيير اتجاه الغرفة' : 'حدّد اتجاه الغرفة') : (set ? 'Change room direction' : 'Set room direction'); };
  T.roomTitle = function () { return this.ar ? 'اتجاه الغرفة' : 'Room direction'; };
  T.roomTip = function () {
    return this.ar ? 'قف مواجهًا للتلفاز، وافتح تطبيق البوصلة في هاتفك وأمسكه مستويًا أمامك، ثم اضبط الرقم هنا على ما تقرؤه. يكفي ذلك مرة واحدة ما دام التلفاز في مكانه.'
                   : 'Stand facing the TV, open the compass app on your phone and hold it flat in front of you, then set the number here to what it reads. Once is enough while the TV stays where it is.';
  };
  T.roomKeys = function () {
    // \u200f ends each part: without it the arrows, the degrees and OK make one left-to-right run, and change places.
    return this.d(this.ar ? this.arrows('◀ ▶') + '\u200f  ' + this.signs('5°') + '\u200f     ▲ ▼  ' + this.signs('45°') + '\u200f     OK  حفظ     رجوع  إلغاء'
      : '◀ ▶  5°     ▲ ▼  45°     OK  Save     Back  Cancel');
  };
  T.hintQibla = function () { return this.ar ? '◀  القبلة' : '▶  Qibla'; };
  T.hintTimes = function () { return this.ar ? '▶  المواقيت' : '◀  Times'; };
  // LG: Home's courtyard keys toward the radio card and Settings.
  T.hintRadio = function () { return this.ar ? '◀  الإذاعة' : '▶  Radio'; };

  /** Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha. */
  T.prayerNames = function () {
    return this.ar ? ['الفجر', 'الشروق', 'الظهر', 'العصر', 'المغرب', 'العشاء']
                   : ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  };

  T.hijriMonths = function () {
    return this.ar ? ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
                      'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة']
                   : ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula',
                      'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', 'Dhu al-Qadah',
                      'Dhu al-Hijjah'];
  };
  T.hijriSuffix = function () { return this.ar ? ' هـ' : ' AH'; };

  // ---------------------------------------------------------------- The day in detail (Afnon's DayTimesActivity)

  /**
   * Arabic and English for the day-in-detail screen, by key, from Afnon's Text.java (day-times 0a4ec8a). The hadith
   * excerpts ("q.<id>") were matched word for word in Shamela there; keep them as they are.
   */
  var DAY = {
    "title": ["تفاصيل اليوم", "The day in detail"],
    "open": ["تفاصيل اليوم", "Day in detail"],
    "fajr": ["وقت الفجر", "Fajr time"],
    "fajr.why": ["من طلوع الفجر الصادق حتى الشروق", "From true dawn until sunrise"],
    "afterFajr": ["نهي بعد صلاة الفجر", "Forbidden after Fajr prayer"],
    "afterFajr.why": ["لا نافلة بعد أن تصلّي الفجر حتى تطلع الشمس", "No voluntary prayer after Fajr until sunrise"],
    "sunrise": ["نهي عند الشروق", "Forbidden at sunrise"],
    "sunrise.why": ["حين تطلع الشمس حتى ترتفع قيد رمح · ≈ ربع ساعة، تقدير ابن عثيمين", "From sunrise until the sun is a spear's length up · ≈ 15 min, Ibn Uthaymeen's estimate"],
    "duha": ["الضحى", "Duha"],
    "duha.why": ["لا فريضة، والنافلة جائزة", "No obligatory prayer; voluntary prayer is allowed"],
    "zenith": ["نهي عند الزوال", "Forbidden at the zenith"],
    "zenith.why": ["حين يقوم قائم الظهيرة حتى تميل الشمس · ≈ عشر دقائق، تقدير ابن عثيمين", "While the sun stands at its height, until it turns · ≈ 10 min, Ibn Uthaymeen's estimate"],
    "dhuhr": ["وقت الظهر", "Dhuhr time"],
    "dhuhr.why": ["من الزوال حتى دخول العصر", "From noon until Asr begins"],
    "asr": ["العصر · وقت الاختيار", "Asr · chosen time"],
    "asr.why": ["صلِّها قبل أن تصفرّ الشمس", "Pray it before the sun turns yellow"],
    "afterAsr": ["نهي بعد صلاة العصر", "Forbidden after Asr prayer"],
    "afterAsr.why": ["لا نافلة بعد أن تصلّي العصر حتى تغرب الشمس", "No voluntary prayer after Asr until sunset"],
    "yellow": ["العصر · وقت الاضطرار", "Asr · necessity time"],
    "yellow.why": ["وقت نهي، ولا تؤخَّر العصر إليه إلا لعذر · يبدأ حين يبقى قدر رمح، ≈ ربع ساعة", "A forbidden time: delay Asr to it only with an excuse · it starts a spear's length before sunset, ≈ 15 min"],
    "maghrib": ["وقت المغرب", "Maghrib time"],
    "maghrib.why": ["من الغروب حتى مغيب الشفق", "From sunset until the twilight is gone"],
    "isha": ["العشاء · وقت الاختيار", "Isha · chosen time"],
    "isha.why": ["حتى نصف الليل", "Until the middle of the night"],
    "ishaNeed": ["العشاء · وقت الاضطرار", "Isha · necessity time"],
    "ishaNeed.why": ["من نصف الليل حتى الفجر، لا تؤخَّر إليه إلا لعذر", "Midnight to Fajr: only with an excuse"],
    "q.fajr": ["وَوَقْتُ صَلَاةِ الصُّبْحِ مِنْ طُلُوعِ الْفَجْرِ. مَا لَمْ تَطْلُعِ الشَّمْسُ", "وَوَقْتُ صَلَاةِ الصُّبْحِ مِنْ طُلُوعِ الْفَجْرِ. مَا لَمْ تَطْلُعِ الشَّمْسُ"],
    "src.fajr": ["مسلم 612", "Muslim 612"],
    "q.afterFajr": ["لَا صَلَاةَ بَعْدَ الصُّبْحِ حَتَّى تَرْتَفِعَ الشَّمْسُ", "لَا صَلَاةَ بَعْدَ الصُّبْحِ حَتَّى تَرْتَفِعَ الشَّمْسُ"],
    "src.afterFajr": ["البخاري 586", "al-Bukhari 586"],
    "q.sunrise": ["حِينَ تَطْلُعُ الشَّمْسُ بَازِغَةً حَتَّى تَرْتَفِعَ", "حِينَ تَطْلُعُ الشَّمْسُ بَازِغَةً حَتَّى تَرْتَفِعَ"],
    "src.sunrise": ["مسلم 831", "Muslim 831"],
    "q.duha": ["ثُمَّ صَلِّ. فَإِنَّ الصَّلَاةَ مَشْهُودَةٌ مَحْضُورَةٌ. حَتَّى يَسْتَقِلَّ الظِّلُّ بِالرُّمْحِ", "ثُمَّ صَلِّ. فَإِنَّ الصَّلَاةَ مَشْهُودَةٌ مَحْضُورَةٌ. حَتَّى يَسْتَقِلَّ الظِّلُّ بِالرُّمْحِ"],
    "src.duha": ["مسلم 832", "Muslim 832"],
    "q.zenith": ["وَحِينَ يَقُومُ قَائِمُ الظَّهِيرَةِ حَتَّى تَمِيلَ الشَّمْسُ", "وَحِينَ يَقُومُ قَائِمُ الظَّهِيرَةِ حَتَّى تَمِيلَ الشَّمْسُ"],
    "src.zenith": ["مسلم 831", "Muslim 831"],
    "q.dhuhr": ["وَقْتُ الظُّهْرِ إِذَا زَالَتِ الشَّمْسُ", "وَقْتُ الظُّهْرِ إِذَا زَالَتِ الشَّمْسُ"],
    "src.dhuhr": ["مسلم 612", "Muslim 612"],
    "q.asr": ["وَوَقْتُ الْعَصْرِ مَا لَمْ تَصْفَرَّ الشَّمْسُ", "وَوَقْتُ الْعَصْرِ مَا لَمْ تَصْفَرَّ الشَّمْسُ"],
    "src.asr": ["مسلم 612", "Muslim 612"],
    "q.afterAsr": ["وَلَا صَلَاةَ بَعْدَ الْعَصْرِ حَتَّى تَغِيبَ الشَّمْسُ", "وَلَا صَلَاةَ بَعْدَ الْعَصْرِ حَتَّى تَغِيبَ الشَّمْسُ"],
    "src.afterAsr": ["البخاري 586", "al-Bukhari 586"],
    "q.yellow": ["وَحِينَ تَضَيَّفُ الشَّمْسُ للغروب حتى تغرب", "وَحِينَ تَضَيَّفُ الشَّمْسُ للغروب حتى تغرب"],
    "src.yellow": ["مسلم 831", "Muslim 831"],
    "q.maghrib": ["وَوَقْتُ صَلَاةِ الْمَغْرِبِ مَا لَمْ يَغِبْ الشَّفَقُ", "وَوَقْتُ صَلَاةِ الْمَغْرِبِ مَا لَمْ يَغِبْ الشَّفَقُ"],
    "src.maghrib": ["مسلم 612", "Muslim 612"],
    "q.isha": ["وَوَقْتُ صَلَاةِ الْعِشَاءِ إِلَى نِصْفِ اللَّيْلِ الأَوْسَطِ", "وَوَقْتُ صَلَاةِ الْعِشَاءِ إِلَى نِصْفِ اللَّيْلِ الأَوْسَطِ"],
    "src.isha": ["مسلم 612", "Muslim 612"],
    "q.ishaNeed": ["إِنَّمَا التَّفْرِيطُ عَلَى مَنْ لَمْ يُصَلِّ الصَّلَاةَ حَتَّى يَجِيءَ وَقْتُ الصَّلَاةِ الأُخْرَى", "إِنَّمَا التَّفْرِيطُ عَلَى مَنْ لَمْ يُصَلِّ الصَّلَاةَ حَتَّى يَجِيءَ وَقْتُ الصَّلَاةِ الأُخْرَى"],
    "src.ishaNeed": ["مسلم 681", "Muslim 681"],
    "q.lastThird": ["حِينَ يَبْقَى ثُلُثُ اللَّيْلِ الْآخِرُ، يَقُولُ: مَنْ يَدْعُونِي فَأَسْتَجِيبَ لَهُ", "حِينَ يَبْقَى ثُلُثُ اللَّيْلِ الْآخِرُ، يَقُولُ: مَنْ يَدْعُونِي فَأَسْتَجِيبَ لَهُ"],
    "src.lastThird": ["البخاري 1145", "al-Bukhari 1145"],
    "s.duha": ["الضحى · نافلة", "Duha"],
    "s.dhuhr": ["الظهر", "Dhuhr"],
    "s.asr": ["اختيار", "Chosen"],
    "s.maghrib": ["المغرب", "Maghrib"],
    "s.isha": ["العشاء · اختيار", "Isha · chosen"],
    "s.ishaNeed": ["اضطرار", "Necessity"],
    "s.fajr": ["الفجر", "Fajr"],
    "half": ["نصف الليل", "Midnight"],
    "lastThird": ["الثلث الآخر", "Last third"],
    "lastThird.row": ["الثلث الآخر من الليل", "Last third of the night"],
    "lastThird.why": ["وقت قيام الليل", "The time for night prayer"],
    "c.sunrise": ["نهي · الشروق", "Sunrise"],
    "c.zenith": ["نهي · الزوال", "Zenith"],
    "c.yellow": ["نهي · الاصفرار", "Yellowing"],
    "sunUp": ["ارتفاع الشمس", "Sun up"],
    "yellowing": ["الاصفرار", "Yellowing"],
    "zenithMark": ["الزوال", "Zenith"],
    "pageDuha": ["الشروق والضحى", "Sunrise & Duha"],
    "chosen": ["وقت الاختيار", "Chosen time"],
    "need": ["وقت الاضطرار", "Necessity time"],
    "needForbidden": ["وقت الاضطرار · نهي", "Necessity · forbidden"],
    "left": ["باقٍ %s", "%s left"],
    "until": ["حتى %s", "until %s"],
    "from": ["من %s", "from %s"],
    "passed": ["مضى اليوم", "Passed today"],
    "nowAt": ["الآن %s", "Now %s"],
    "leftUntil": ["باقٍ، حتى %s", "left, until %s"],
    "r.now": ["نهي الآن %s، حتى %s", "Forbidden now, %s, until %s"],
    "r.next": ["لا نهي الآن · التالي %s، %s", "Not forbidden now · next %s, %s"],
    "r.afterFajr": ["بعد صلاة الفجر", "after Fajr prayer"],
    "r.sunrise": ["عند الشروق", "at sunrise"],
    "r.zenith": ["عند الزوال", "at the zenith"],
    "r.afterAsr": ["بعد صلاة العصر", "after Asr prayer"],
    "r.yellow": ["عند اصفرار الشمس", "as the sun yellows"],
    "look0": ["نصف دائرة", "Half circle"],
    "look1": ["صلاة بصلاة", "One prayer at a time"],
    "look2": ["شريط اليوم", "Day band"],
    "hintLook": ["OK  الشكل التالي: %s", "OK  Next look: %s"],
    "hintMoveLR": ["\u200e◀ ▶\u200e  التنقّل", "◀ ▶  Move"],
    "hintPrayer": ["\u200e◀ ▶\u200e  الصلاة السابقة والتالية", "◀ ▶  Previous and next prayer"],
    "hintBack": ["رجوع  مواقيت اليوم", "Back  Today's prayers"],
    "hintNow": ["رجوع  الآن", "Back  Now"],
    "hintDetails": ["تفاصيل اليوم: أوقات النهي والاختيار", "Day in detail: forbidden and chosen times"]
  };

  /** The day in detail (DAY), by key; a key left out (the hadiths, in Arabic) is the same as in English. */
  var DAY_ID = {
    "title": "Rincian hari ini", "open": "Rincian",
    "fajr": "Waktu Subuh", "fajr.why": "Dari terbit fajar sadik sampai matahari terbit",
    "afterFajr": "Terlarang setelah Subuh", "afterFajr.why": "Tidak ada salat sunah setelah Subuh sampai matahari terbit",
    "sunrise": "Terlarang saat matahari terbit",
    "sunrise.why": "Dari terbit sampai matahari setinggi tombak · ≈ 15 mnt, perkiraan Ibnu Utsaimin",
    "duha": "Duha", "duha.why": "Tidak ada salat wajib; salat sunah boleh",
    "zenith": "Terlarang saat istiwa",
    "zenith.why": "Saat matahari tepat di puncak sampai tergelincir · ≈ 10 mnt, perkiraan Ibnu Utsaimin",
    "dhuhr": "Waktu Zuhur", "dhuhr.why": "Dari matahari tergelincir sampai masuk Asar",
    "asr": "Asar · waktu ikhtiar", "asr.why": "Kerjakan sebelum matahari menguning",
    "afterAsr": "Terlarang setelah Asar", "afterAsr.why": "Tidak ada salat sunah setelah Asar sampai matahari terbenam",
    "yellow": "Asar · waktu darurat",
    "yellow.why": "Waktu terlarang: menunda Asar sampai sini hanya karena uzur · mulai saat matahari setinggi tombak, ≈ 15 mnt",
    "maghrib": "Waktu Magrib", "maghrib.why": "Dari matahari terbenam sampai hilang mega merah",
    "isha": "Isya · waktu ikhtiar", "isha.why": "Sampai tengah malam",
    "ishaNeed": "Isya · waktu darurat", "ishaNeed.why": "Tengah malam sampai Subuh: hanya karena uzur",
    "s.duha": "Duha", "s.dhuhr": "Zuhur", "s.asr": "Ikhtiar", "s.maghrib": "Magrib", "s.isha": "Isya · ikhtiar",
    "s.ishaNeed": "Darurat", "s.fajr": "Subuh",
    "half": "Tengah malam", "lastThird": "Sepertiga akhir", "lastThird.row": "Sepertiga malam terakhir",
    "lastThird.why": "Waktu salat malam", "c.sunrise": "Terbit", "c.zenith": "Istiwa", "c.yellow": "Menguning",
    "sunUp": "Matahari naik", "yellowing": "Menguning", "zenithMark": "Istiwa", "pageDuha": "Terbit & Duha",
    "chosen": "Waktu ikhtiar", "need": "Waktu darurat", "needForbidden": "Darurat · terlarang",
    "left": "sisa %s", "until": "hingga %s", "from": "dari %s", "passed": "Sudah lewat", "nowAt": "Kini %s",
    "leftUntil": "tersisa, hingga %s", "r.now": "Kini terlarang, %s, hingga %s", "r.next": "Tidak terlarang · berikutnya %s, %s",
    "r.afterFajr": "setelah Subuh", "r.sunrise": "saat terbit", "r.zenith": "saat istiwa", "r.afterAsr": "setelah Asar",
    "r.yellow": "saat menguning", "look0": "Setengah lingkaran", "look1": "Salat demi salat", "look2": "Pita hari",
    "hintLook": "OK  Tampilan berikutnya: %s", "hintMoveLR": "◀ ▶  Pindah", "hintPrayer": "◀ ▶  Salat sebelum dan sesudahnya",
    "hintBack": "Kembali  Jadwal hari ini", "hintNow": "Kembali  Kini", "hintDetails": "Rincian: waktu terlarang dan waktu ikhtiar"
  };


  /** A day-in-detail string; each %s is filled in turn from the arguments, in this screen's digits. */
  T.day = function (key) {
    var v = DAY[key], s = this.id && DAY_ID[key] || (v ? v[this.ar ? 0 : 1] : key), args = Array.prototype.slice.call(arguments, 1), i = 0;
    return this.d(s.replace(/%s/g, function () { return args[i++]; }));
  };

  // LG: Gregorian dates as Android's SimpleDateFormat("EEEE d MMMM yyyy") gives them (ar-EG, en-GB).
  // A newer version in the LG Content Store (What's new's first line; OK opens the store).
  T.updateReady = function (version) {
    return this.ar ? 'إصدار أحدث في متجر LG: ' + version : 'Newer in the LG Content Store: ' + version;
  }
  T.updateHow = function () {
    return this.ar ? 'اضغط OK لفتح متجر LG، ثم حدِّث أفنون LG لايت منه' : 'Press OK to open the LG Content Store, then update Afnon LG Lite there';
  }
  T.lgStore = function () { return this.ar ? 'متجر LG' : 'LG Content Store'; };
  T.weekdays = function () {
    return this.ar ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
                   : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  };
  T.months = function () {
    return this.ar ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
                   : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  };

  // ---------------------------------------------------------------- adjusting the times (Settings → Prayer times)

  /** Home while the TV's clock isn't set yet (after a power cut, until LG's time server answers). */
  T.tryAgain = function () { return this.ar ? 'حاول مجددًا' : 'Try again'; };
  /** Home's countdown to Ramadan, from 1 Rajab: one and two in words, 3-10 أيام, 11 and up يومًا. */
  T.ramadanIn = function (days) {
    if (!this.ar) return days === 1 ? 'Ramadan tomorrow' : this.d('Ramadan in ' + days + ' days');
    if (days === 1) return 'رمضان غدًا';
    if (days === 2) return 'رمضان بعد يومين';
    return this.d('رمضان بعد ' + days + (days <= 10 ? ' أيام' : ' يومًا'));
  };
  // The TV's clock still isn't set a minute after the launcher opened.
  T.clockWrongTitle = function () { return this.ar ? 'ساعة التلفاز غير مضبوطة' : "The TV's clock isn't set"; };
  T.clockWrongBody = function () {
    return this.ar ? 'توقفت مواقيت الصلاة والأذان حتى تُضبط. يضبطها التلفاز وحده حين يتصل بالإنترنت، أو تُضبط يدويًا من إعداداته.'
      : 'Prayer times and the adhan are paused until it is. The TV sets it by itself once it is online, or set it by hand in its settings.';
  };
  T.clockSet = function () { return this.ar ? 'إعدادات التلفاز' : 'TV settings'; };



  // Settings → Display: the text size for where the viewer sits.
  T.sizeRow = function () { return this.ar ? 'حجم الشاشة والخط' : 'Screen and text size'; };
  T.sizeHelp = function () {
    return this.ar ? 'حجم الخط يُقترح من حجم الشاشة وبُعد مكان الجلوس' : 'The text size is suggested from the screen size and how far away you sit';
  };
  T.screenSizeRow = function () { return this.ar ? 'حجم الشاشة' : 'Screen size'; };
  T.screenSizeHelp = function () { return this.ar ? 'قطرها بالبوصة، كما على علبة التلفاز' : "Its diagonal in inches, as on the TV's box"; };
  T.screenSizeDetected = function (n) {
    return this.ar ? this.d('يقول التلفاز إن قطره ' + n + ' بوصة، ويمكن تغييره') : 'The TV says it is ' + n + '″; change it if not';
  };
  /** Without isolates: Chromium 68 turned the digits round inside them («″23» for 32″). A choice is its own ltr box. */
  T.inches = function (n, andUp) { return this.d(n + '″' + (andUp ? '+' : '')); };
  T.distanceRow = function () { return this.ar ? 'بُعد مكان الجلوس' : 'Seat distance'; };
  T.distanceHelp = function () { return this.ar ? 'من الشاشة، تقريبًا' : 'From the screen, roughly'; };
  T.meters = function (n, andUp) {
    if (this.ar) return this.d(n + ' م') + (andUp ? ' فأكثر' : '');
    return n + (andUp ? '+' : '') + ' m';
  };
  T.textSizeRow = function () { return this.ar ? 'حجم الخط' : 'Text size'; };
  T.textSizes = function () { return this.ar ? ['عادي', 'كبير', 'الأكبر'] : ['Normal', 'Large', 'Largest']; };
  T.textSizeHelp = function (s) {
    return (this.ar ? 'المقترح لهذه الشاشة والمسافة: ' : 'Suggested for this screen and distance: ') + s;
  };
  T.homePreview = function () { return this.ar ? 'معاينة الرئيسية' : 'Home preview'; };




  T.settingTime = function () { return this.ar ? 'جارٍ ضبط الوقت…' : 'Setting the time…'; };
  T.sectionAdjust = function () { return this.ar ? 'تعديل المواقيت' : 'Adjust the times'; };
  /** A time's adjustment between its − and + buttons: "+2", "0", "-3" (minutes). */
  T.minutesSigned = function (n) { return this.d(n > 0 ? '+' + n : String(n)); };
  /** Under each time's name: what it is today with the adjustment, and what the buttons do. */
  T.adjustTimeHelp = function (time) {
    return this.d(this.ar ? 'اليوم ' + time + ' · بالدقائق، حتى 30 قبله أو بعده'
                          : 'Today ' + time + ' · in minutes, up to 30 earlier or later');
  };
  // Settings keys (the TCL build's fix): the arrows only move, OK edits, then OK saves or Back cancels.
  T.hintEdit = function () { return this.ar ? 'OK  تعديل' : 'OK  Edit'; };
  T.hintSwitch = function () { return this.ar ? 'OK  تشغيل/إيقاف' : 'OK  On/Off'; };
  T.hintSave = function () { return this.ar ? 'OK  حفظ' : 'OK  Save'; };
  T.hintBackCancel = function () { return this.ar ? 'رجوع  إلغاء' : 'Back  Cancel'; };
  T.saved = function () { return this.ar ? '✓  تم الحفظ' : '✓  Saved'; };




  // ---------------------------------------------------------------- shared formatting (Screen.java)

  function two(n) { return n < 10 ? '0' + n : String(n); }

  /** mm:ss under an hour; above it h:mm:ss, or h:mm without seconds. Western digits; pass through d(). */
  Text.duration = function (seconds, withSeconds) {
    var h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
    if (h === 0) return two(m) + ':' + two(s);
    return withSeconds ? h + ':' + two(m) + ':' + two(s) : h + ':' + two(m);
  };

  /** As duration without seconds, rounded up to the minute as Home's arch is, so no two places disagree. */
  Text.durationUp = function (seconds) {
    return Text.duration(seconds >= 3600 ? Math.ceil(seconds / 60) * 60 : seconds, false);
  };

  /** Seconds from now until a moment, rounded up, never negative (Screen.secondsUntil). */
  Text.secondsUntil = function (whenMs, nowMs) {
    return Math.max(0, Math.floor((whenMs - nowMs + 999) / 1000));
  };

  /**
   * A clock time from a wall Date (UTC fields are the local time): {hm, marker}; marker is empty in 24-hour.
   * In 12-hour the page draws the marker (ص/م, AM/PM) smaller, as Android's RelativeSizeSpan does.
   */
  T.clockParts = function (wall, h24) {
    var h = wall.getUTCHours(), m = wall.getUTCMinutes();
    if (h24) return { hm: this.d(two(h) + ':' + two(m)), marker: '' };
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return { hm: this.d(h12 + ':' + two(m)), marker: this.ampm(h < 12) };
  };
  /** The same as running text: "3:52 م". */
  T.clock = function (wall, h24) {
    var p = this.clockParts(wall, h24);
    return p.marker ? p.hm + ' ' + p.marker : p.hm;
  };

  /** "Wednesday 21 October 2026" in the screen's language and digits, from a wall Date. */
  T.gregorian = function (wall) {
    return this.d(this.weekdays()[wall.getUTCDay()] + ' ' + wall.getUTCDate() + ' ' + this.months()[wall.getUTCMonth()] + ' ' + wall.getUTCFullYear());
  };
  /** The Gregorian date without its weekday: the weekday goes with the Hijri date, which turns at Maghrib. */
  T.gregorianDate = function (wall) {
    return this.d(wall.getUTCDate() + ' ' + this.months()[wall.getUTCMonth()] + ' ' + wall.getUTCFullYear());
  };

  // ---------------------------------------------------------------- colours, the dim screen's verses

  T.themeRow = function () { return this.ar ? 'الألوان' : 'Colours'; };
  T.themeHelp = function () { return this.ar ? 'للوضع الليلي ألوانه الخاصة' : 'Night mode keeps its own colours'; };
  /** In THEMES' order (app.js). */
  T.themes = function () {
    return this.ar ? ['لازوردي', 'زمردي', 'زمردي داكن', 'فيروزي', 'عنابي', 'برقوقي', 'أسود الكسوة']
      : ['Lapis', 'Emerald', 'Deep emerald', 'Turquoise', 'Burgundy', 'Plum', 'Kiswa black'];
  };
  /** Settings → Display → Dim screen: what it shows while the radio plays (Afnon's screensaver, here the app's own). */
  T.saverRow = function () { return this.ar ? 'الشاشة الخافتة' : 'Dim screen'; };
  T.saverHelp = function () { return this.ar ? this.d('تظهر بعد 5 دقائق من تشغيل الإذاعة') : 'Comes up after 5 minutes of radio'; };
  T.savers = function () {
    return this.ar ? ['الصلاة القادمة', 'آيات القرآن بترتيب المصحف', 'آيات القرآن بترتيب النزول', 'آية اليوم']
      : ['Next prayer', 'Quran, first surah to last', 'Quran, in order of revelation', 'Verse of the day'];
  };
  T.saverStart = function () { return this.ar ? 'البدء من' : 'Start from'; };
  T.saverResume = function (surah, ayah) { return (this.ar ? 'المتابعة من ' : 'Carry on from ') + this.verseRef(surah, ayah); };
  T.surahName = function (surah) { return (this.ar ? SURAH_AR : SURAH_EN)[surah - 1]; };
  T.surahChoice = function (surah) { return this.d(surah + '. ' + this.surahName(surah)); };
  T.saverTimeRow = function () { return this.ar ? 'الوقت والصلاة القادمة تحت الآية' : 'Time and next prayer under the verse'; };
  T.saverTimeHelp = function () { return this.ar ? 'عند الإيقاف تظهر الآية وحدها' : 'Off: the verse alone'; };
  /** A verse's reference, as the arch's (ref): "Al-Baqarah 2:255", «البقرة ٢٥٥». */
  T.verseRef = function (surah, ayah) {
    return this.d(this.ar ? this.surahName(surah) + ' ' + ayah : this.surahName(surah) + ' ' + surah + ':' + ayah);
  };
  // Surah names: Tanzil's metadata (CC BY 3.0), the Arabic in their standard spelling; Indonesian as Kemenag spells them.
  var SURAH_AR = [
    'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال', 'التوبة', 'يونس',
    'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه', 'الأنبياء', 'الحج',
    'المؤمنون', 'النور', 'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم', 'لقمان', 'السجدة',
    'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر', 'فصلت', 'الشورى', 'الزخرف', 'الدخان',
    'الجاثية', 'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق', 'الذاريات', 'الطور', 'النجم', 'القمر', 'الرحمن',
    'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة', 'الصف', 'الجمعة', 'المنافقون', 'التغابن', 'الطلاق',
    'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح', 'الجن', 'المزمل', 'المدثر', 'القيامة', 'الإنسان',
    'المرسلات', 'النبأ', 'النازعات', 'عبس', 'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق',
    'الأعلى', 'الغاشية', 'الفجر', 'البلد', 'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر',
    'البينة', 'الزلزلة', 'العاديات', 'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون',
    'الكوثر', 'الكافرون', 'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس'
  ];
  var SURAH_EN = [
    'Al-Fatihah', 'Al-Baqarah', 'Ali \'Imran', 'An-Nisa', 'Al-Ma\'idah', 'Al-An\'am', 'Al-A\'raf', 'Al-Anfal',
    'At-Tawbah', 'Yunus', 'Hud', 'Yusuf', 'Ar-Ra\'d', 'Ibrahim', 'Al-Hijr', 'An-Nahl', 'Al-Isra', 'Al-Kahf',
    'Maryam', 'Ta-Ha', 'Al-Anbiya', 'Al-Hajj', 'Al-Mu\'minun', 'An-Nur', 'Al-Furqan', 'Ash-Shu\'ara',
    'An-Naml', 'Al-Qasas', 'Al-\'Ankabut', 'Ar-Rum', 'Luqman', 'As-Sajdah', 'Al-Ahzab', 'Saba', 'Fatir',
    'Ya-Sin', 'As-Saffat', 'Sad', 'Az-Zumar', 'Ghafir', 'Fussilat', 'Ash-Shura', 'Az-Zukhruf', 'Ad-Dukhan',
    'Al-Jathiyah', 'Al-Ahqaf', 'Muhammad', 'Al-Fath', 'Al-Hujurat', 'Qaf', 'Adh-Dhariyat', 'At-Tur', 'An-Najm',
    'Al-Qamar', 'Ar-Rahman', 'Al-Waqi\'ah', 'Al-Hadid', 'Al-Mujadilah', 'Al-Hashr', 'Al-Mumtahanah', 'As-Saff',
    'Al-Jumu\'ah', 'Al-Munafiqun', 'At-Taghabun', 'At-Talaq', 'At-Tahrim', 'Al-Mulk', 'Al-Qalam', 'Al-Haqqah',
    'Al-Ma\'arij', 'Nuh', 'Al-Jinn', 'Al-Muzzammil', 'Al-Muddaththir', 'Al-Qiyamah', 'Al-Insan', 'Al-Mursalat',
    'An-Naba', 'An-Nazi\'at', '\'Abasa', 'At-Takwir', 'Al-Infitar', 'Al-Mutaffifin', 'Al-Inshiqaq', 'Al-Buruj',
    'At-Tariq', 'Al-A\'la', 'Al-Ghashiyah', 'Al-Fajr', 'Al-Balad', 'Ash-Shams', 'Al-Layl', 'Ad-Duha',
    'Ash-Sharh', 'At-Tin', 'Al-\'Alaq', 'Al-Qadr', 'Al-Bayyinah', 'Az-Zalzalah', 'Al-\'Adiyat', 'Al-Qari\'ah',
    'At-Takathur', 'Al-\'Asr', 'Al-Humazah', 'Al-Fil', 'Quraysh', 'Al-Ma\'un', 'Al-Kawthar', 'Al-Kafirun',
    'An-Nasr', 'Al-Masad', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas'
  ];
  var SURAH_ID = [
    'Al-Fatihah', 'Al-Baqarah', 'Ali \'Imran', 'An-Nisa\'', 'Al-Ma\'idah', 'Al-An\'am', 'Al-A\'raf',
    'Al-Anfal', 'At-Taubah', 'Yunus', 'Hud', 'Yusuf', 'Ar-Ra\'d', 'Ibrahim', 'Al-Hijr', 'An-Nahl', 'Al-Isra\'',
    'Al-Kahf', 'Maryam', 'Taha', 'Al-Anbiya\'', 'Al-Hajj', 'Al-Mu\'minun', 'An-Nur', 'Al-Furqan',
    'Asy-Syu\'ara\'', 'An-Naml', 'Al-Qasas', 'Al-\'Ankabut', 'Ar-Rum', 'Luqman', 'As-Sajdah', 'Al-Ahzab',
    'Saba\'', 'Fatir', 'Yasin', 'As-Saffat', 'Sad', 'Az-Zumar', 'Gafir', 'Fussilat', 'Asy-Syura', 'Az-Zukhruf',
    'Ad-Dukhan', 'Al-Jasiyah', 'Al-Ahqaf', 'Muhammad', 'Al-Fath', 'Al-Hujurat', 'Qaf', 'Az-Zariyat', 'At-Tur',
    'An-Najm', 'Al-Qamar', 'Ar-Rahman', 'Al-Waqi\'ah', 'Al-Hadid', 'Al-Mujadalah', 'Al-Hasyr', 'Al-Mumtahanah',
    'As-Saff', 'Al-Jumu\'ah', 'Al-Munafiqun', 'At-Tagabun', 'At-Talaq', 'At-Tahrim', 'Al-Mulk', 'Al-Qalam',
    'Al-Haqqah', 'Al-Ma\'arij', 'Nuh', 'Al-Jinn', 'Al-Muzzammil', 'Al-Muddassir', 'Al-Qiyamah', 'Al-Insan',
    'Al-Mursalat', 'An-Naba\'', 'An-Nazi\'at', '\'Abasa', 'At-Takwir', 'Al-Infitar', 'Al-Mutaffifin',
    'Al-Insyiqaq', 'Al-Buruj', 'At-Tariq', 'Al-A\'la', 'Al-Gasyiyah', 'Al-Fajr', 'Al-Balad', 'Asy-Syams',
    'Al-Lail', 'Ad-Duha', 'Asy-Syarh', 'At-Tin', 'Al-\'Alaq', 'Al-Qadr', 'Al-Bayyinah', 'Az-Zalzalah',
    'Al-\'Adiyat', 'Al-Qari\'ah', 'At-Takasur', 'Al-\'Asr', 'Al-Humazah', 'Al-Fil', 'Quraisy', 'Al-Ma\'un',
    'Al-Kausar', 'Al-Kafirun', 'An-Nasr', 'Al-Lahab', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas'
  ];

  /** A city and its country in the page's language (Prayer.CITIES). */
  T.cityOf = function (c) { return this.ar ? c.ar : c.en; };
  T.countryOf = function (c) { return this.ar ? c.countryAr : c.countryEn; };

  // ---------------------------------------------------------------- Bahasa Indonesia (Afnon's TextId.java)

  var ID_COUNTRIES = {
    'Egypt': 'Mesir', 'Saudi Arabia': 'Arab Saudi', 'UAE': 'Uni Emirat Arab', 'Jordan': 'Yordania',
    'Palestine': 'Palestina', 'Syria': 'Suriah', 'Iraq': 'Irak', 'Yemen': 'Yaman', 'Morocco': 'Maroko',
    'Canada': 'Kanada', 'United States': 'Amerika Serikat', 'United Kingdom': 'Inggris', 'Turkey': 'Turki',
    'Germany': 'Jerman', 'Switzerland': 'Swiss', 'Spain': 'Spanyol', 'South Korea': 'Korea Selatan',
    'South Africa': 'Afrika Selatan', 'Singapore': 'Singapura', 'New Zealand': 'Selandia Baru',
    'Netherlands': 'Belanda', 'Maldives': 'Maladewa', 'Japan': 'Jepang', 'Italy': 'Italia',
    'France': 'Prancis', 'Bosnia and Herzegovina': 'Bosnia dan Herzegovina', 'Belgium': 'Belgia',
    'Sweden': 'Swedia', 'Norway': 'Norwegia', 'Finland': 'Finlandia', 'Iceland': 'Islandia'
  };
  var ID_CITIES = { 'Cairo': 'Kairo', 'Alexandria': 'Iskandariah', 'Jerusalem': 'Yerusalem', 'Damascus': 'Damaskus', 'Baghdad': 'Bagdad', 'Kuwait City': 'Kota Kuwait', 'Singapore': 'Singapura' };

  /**
   * Every string that has an Indonesian one (DAY_ID has the day in detail); the rest stay English: What's new, stations'
   * and voices' names, and the hadith. Prayer and Hijri month names follow Kemenag/KBBI spelling.
   */
  var ID = {
    cityOf: function (c) { return ID_CITIES[c.en] || c.en; },
    countryOf: function (c) { return ID_COUNTRIES[c.countryEn] || c.countryEn; },
    nextPrayer: function () { return 'SALAT BERIKUTNYA'; },
    today: function () { return 'Hari ini & Kiblat'; },
    settings: function () { return 'Pengaturan'; },
    adhanAt: function () { return 'Azan pukul'; },
    nowTag: function () { return 'KINI'; },
    nextTag: function () { return 'BERIKUT'; },
    jumuahLabel: function () { return 'SALAT JUMAT'; },
    jumuah: function () { return 'Jumat'; },
    kahf: function () { return 'Surah Al-Kahfi hari ini'; },
    iftarIn: function () { return 'BERBUKA DALAM'; },
    iftar: function () { return 'Berbuka'; },
    iftarTag: function () { return 'BERBUKA'; },
    suhoorTag: function () { return 'IMSAK'; },
    suhoorEnds: function (time) { return this.d('Sahur hingga ' + time); },
    suhoorTomorrow: function (time) { return this.d('Sahur besok hingga ' + time); },
    ramadanIn: function (days) { return days === 1 ? 'Ramadan besok' : this.d('Ramadan ' + days + ' hari lagi'); },
    inMinutes: function (minutes, hm) { return minutes >= 60 ? this.in(hm) : this.d('dalam ' + minutes + ' mnt'); },
    in: function (duration) { return this.d('dalam ' + duration); },

    apLabel: function () { return 'SALAT SEGERA TIBA'; },
    apTitle: function (prayer, minutes, hm) {
      return minutes < 60 ? this.d(prayer + ' dalam ' + minutes + ' menit') : prayer + ' ' + this.inMinutes(minutes, hm);
    },
    apSub: function (time, silent) { return this.adhanLine(time, silent) + ' · Kembali untuk menutup'; },
    adhanLine: function (time, silent) { return this.d(silent ? time + ' · ' + this.bell(false) : 'Azan ' + time); },
    apOk: function () { return 'Oke'; },
    nowLabel: function () { return 'TELAH MASUK WAKTU'; },
    play: function () { return 'Putar azan'; },
    stop: function () { return 'Hentikan azan'; },
    dismiss: function () { return 'Tutup'; },
    toastReminder: function (prayer, minutes, hm, time, silent) { return this.apTitle(prayer, minutes, hm) + this.sep() + this.adhanLine(time, silent); },
    toastNow: function (prayer, time) { return 'Telah masuk waktu ' + prayer + this.sep() + this.d(time); },

    fastLabel: function () { return 'PENGINGAT PUASA'; },
    fastTitle: function (kind, hijriDay) {
      return [hijriDay === 13 ? 'Besok Ayyamul Bidh hari pertama' : hijriDay === 14 ? 'Besok Ayyamul Bidh hari kedua' : 'Besok Ayyamul Bidh hari terakhir',
        'Besok puasa Zulhijah', 'Besok puasa Arafah', 'Besok puasa Tasua', 'Besok puasa Asyura', 'Besok mulai enam hari Syawal',
        'Besok puasa Senin', 'Besok puasa Kamis'][kind];
    },
    fastDetail: function (kind, hijriDay) {
      switch (kind) {
        case 1: return this.d('Hari ke-' + hijriDay + ' dari 9, berakhir dengan Arafah');
        case 2: return 'Bagi yang tidak berhaji';
        case 3: return 'Lusa hari Asyura';
        case 5: return 'Enam hari, berurutan atau terpisah, hingga akhir Syawal';
        default: return null;
      }
    },
    fastHome: function (kind, hijriDay, weekday, tomorrow) {
      var name = [this.d('Ayyamul Bidh ' + hijriDay), this.d('Puasa ' + hijriDay + ' Zulhijah'), 'Puasa Arafah', 'Puasa Tasua', 'Puasa Asyura',
        'Enam hari Syawal', 'Puasa Senin', 'Puasa Kamis'][kind];
      return name + (tomorrow ? ' besok' + (kind < 6 && weekday != null ? ', ' + this.weekdays()[weekday] : '') : ' hari ini');
    },
    fastBoth: function (weekday) { return 'Bertepatan hari ' + this.weekdays()[weekday] + ': satu puasa, dua niat'; },
    fastChip: function () { return 'Pengingat puasa'; },
    fastRow: function () { return 'Pengingat puasa'; },
    fastHelp: function () { return 'Setelah tiap salat sebelumnya; Senin dan Kamis setelah Magrib'; },
    fastSwitches: function () {
      return ['Ayyamul Bidh (13, 14, 15)', 'Hari Zulhijah (1 hingga 8)', 'Hari Arafah', 'Tasua', 'Asyura', 'Enam hari Syawal', 'Senin dan Kamis'];
    },
    fastValue: function (n, all) { return n === 0 ? 'Mati' : n === all ? 'Semua' : this.d(n + ' dari ' + all); },
    hintToggle: function () { return 'OK  Nyala/Mati'; },
    hintDone: function () { return 'Kembali  Selesai'; },

    stationWhere: function (s) {
      if (s.reciter) return this.d('Tilawah 24 jam');
      if (s.id === 'jordan') return 'Yordania';
      if (s.id === 'ksa_quran' || s.id === 'ksa_nida') return 'Arab Saudi';
      return this.d(s.whereEn);
    },
    stationRow: function () { return 'Stasiun'; },
    stationGroups: function () { return ["Radio Al-Qur'an", 'Qari']; },
    radioStatus: function (s) {
      return s === 2 ? 'Mengudara' : s === 1 ? 'Menghubungkan…' : s === 3 ? 'Siaran terputus · mencoba lagi' : s === 4 ? 'Dijeda untuk azan' : 'Mati';
    },
    radioPlay: function () { return 'Putar'; },
    radioStop: function () { return 'Hentikan'; },
    screenOff: function () { return 'Matikan layar'; },
    radioNoteLg: function () { return 'Diputar selama Afnon terbuka, berhenti saat Anda keluar'; },
    screenOffNote: function () { return this.d('Layar menjadi hitam, radio tetap diputar · tekan tombol apa saja untuk kembali'); },
    radioRowHelp: function (s) { return this.stationWhere(s) + ' · perlu internet'; },
    afterAdhanRow: function () { return 'Setelah azan'; },
    afterAdhanHelp: function () { return 'Radio dijeda selama azan, lalu…'; },
    afterAdhanChoices: function () { return ['Lanjut', 'Tetap mati']; },
    live: function () { return 'Langsung'; },
    liveTitle: function () { return 'Makkah & Madinah'; },
    liveStatus: function (s, dropped) {
      return s === 1 && dropped ? 'Terputus, menghubungkan lagi…' : s === 2 ? 'Mengudara' : s === 3 ? 'Siaran langsung tidak dapat diputar' : 'Menghubungkan…';
    },
    tryAgain: function () { return 'Coba lagi'; },

    nowHint: function (minutes) {
      return this.d('Kembali untuk menutup · tertutup sendiri setelah ' + (minutes ? minutes + ' mnt' : 'azan'));
    },
    callCloseRow: function () { return 'Tutup layar azan'; },
    callCloseHelp: function () { return 'Lalu kembali ke tontonan Anda'; },
    callCloseChoices: function () { return ['Setelah azan', '1 mnt', '5 mnt', '10 mnt']; },
    voiceRow: function () { return 'Suara azan'; },
    voiceHelp: function () { return 'Semua salat kecuali Subuh · diputar saat Anda bergerak di daftar'; },
    fajrVoiceRow: function () { return 'Azan Subuh'; },
    fajrVoiceHelp: function () { return 'Sebaiknya yang memuat “salat lebih baik daripada tidur”'; },

    dayTitle: function () { return 'Jadwal salat hari ini'; },
    home: function () { return 'Beranda'; },
    cancel: function () { return 'Batal'; },
    methodName: function (m) {
      return { UMM_AL_QURA: 'Umm al-Qura, Makkah', MUSLIM_WORLD_LEAGUE: 'Liga Muslim Dunia', KARACHI: 'Universitas Ilmu-Ilmu Islam, Karachi',
        DUBAI: 'Dubai', KUWAIT: 'Kuwait', QATAR: 'Qatar', NORTH_AMERICA: 'ISNA, Amerika Utara', MOON_SIGHTING_COMMITTEE: 'Moonsighting Committee',
        SINGAPORE: 'Singapura (MUIS)', OMAN_AWQAF: 'Kementerian Wakaf dan Urusan Agama, Oman',
        MOROCCO_HABOUS: 'Kementerian Habous dan Urusan Islam, Maroko' }[m] || 'Otoritas Survei Umum Mesir';
    },
    sectionPrayer: function () { return 'Jadwal salat'; },
    sectionAdjust: function () { return 'Sesuaikan waktu'; },
    adjustTimeHelp: function (time) { return this.d('Hari ini ' + time + ' · dalam menit, hingga 30 lebih awal atau lebih lambat'); },
    sectionReminders: function () { return 'Pengingat & azan'; },
    sectionDisplay: function () { return 'Tampilan & bahasa'; },
    sectionNews: function () { return 'Yang baru'; },
    preview: function () { return 'Asar hari ini dengan pengaturan ini'; },
    location: function () { return 'Lokasi'; },
    country: function () { return 'Negara'; },
    region: function () { return 'Wilayah'; },
    regions: function () { return ['Dunia Arab', 'Asia', 'Eropa', 'Amerika', 'Afrika', 'Oseania']; },
    locationHelp: function (lat, lng) {
      return this.d(Math.abs(lat).toFixed(2) + '° ' + (lat >= 0 ? 'LU' : 'LS') + ' · ' + Math.abs(lng).toFixed(2) + '° ' + (lng >= 0 ? 'BT' : 'BB') + ' · dipilih dari daftar');
    },
    method: function () { return 'Metode perhitungan'; },
    asrSchool: function () { return 'Mazhab Asar'; },
    asrSchoolHelp: function () { return 'Hanya mengubah waktu Asar'; },
    asrSchools: function () { return ['Jumhur', 'Hanafi']; },
    hijriAdjust: function () { return 'Penyesuaian tanggal Hijriah'; },
    hijriToday: function (date) { return 'Hari ini: ' + date; },
    days: function (n) { return this.d((n > 0 ? '+' : '') + n + ' hari'); },
    roomHelp: function () { return 'Agar arah Kiblat dihitung dari tempat Anda duduk'; },
    notSet: function () { return 'Belum diatur'; },
    remind: function () { return 'Ingatkan sebelum salat'; },
    remindHelp: function () { return 'Di Beranda dan di atas aplikasi lain'; },
    remindChoices: function () { return ['5 mnt', '10 mnt', '15 mnt', '20 mnt', '30 mnt', 'Mati']; },
    remindVoiceRow: function () { return 'Pengingat suara'; },
    remindVoiceHelp: function () { return 'Mengucapkan «حان الآن موعد صلاة …» bersama pengingat'; },
    announceRow: function () { return 'Umumkan masuk waktu'; },
    announceHelp: function () { return 'Mengucapkan «حان الآن موعد صلاة …» saat azan salat itu dimatikan'; },
    adhanRow: function () { return 'Azan'; },
    adhanHelp: function () { return 'Diputar saat masuk waktu · bisa dimatikan per salat'; },
    language: function () { return 'Bahasa'; },
    languageHelp: function () { return '“TV” mengikuti bahasa TV'; },
    digits: function () { return 'Angka'; },
    clockRow: function () { return 'Jam'; },
    clockHelp: function () { return '“TV” mengikuti pengaturan waktu TV'; },
    clocks: function () { return ['TV', '12 j', '24 j']; },
    themeRow: function () { return 'Warna'; },
    themeHelp: function () { return 'Mode malam punya warnanya sendiri'; },
    themes: function () { return ['Lazuardi', 'Zamrud', 'Zamrud tua', 'Pirus', 'Merah anggur', 'Ungu plum', 'Hitam kiswah']; },
    nightRow: function () { return 'Mode malam'; },
    nightHelp: function () { return 'Warna lebih tenang dan redup untuk menonton di malam hari'; },
    nightOn: function () { return 'Nyalakan mode malam'; },
    nightOff: function () { return 'Matikan mode malam'; },
    saverRow: function () { return 'Layar redup'; },
    saverHelp: function () { return 'Muncul setelah radio diputar 5 menit'; },
    savers: function () { return ['Salat berikutnya', "Al-Qur'an, urutan mushaf", "Al-Qur'an, urutan turunnya", 'Ayat hari ini']; },
    saverStart: function () { return 'Mulai dari'; },
    saverResume: function (surah, ayah) { return 'Lanjutkan dari ' + this.verseRef(surah, ayah); },
    surahName: function (surah) { return SURAH_ID[surah - 1]; },
    saverTimeRow: function () { return 'Waktu dan salat berikutnya di bawah ayat'; },
    saverTimeHelp: function () { return 'Jika mati, hanya ayat yang tampil'; },
    sizeRow: function () { return 'Ukuran layar dan teks'; },
    sizeHelp: function () { return 'Ukuran teks disarankan dari ukuran layar dan jarak duduk Anda'; },
    screenSizeRow: function () { return 'Ukuran layar'; },
    screenSizeHelp: function () { return 'Diagonalnya dalam inci, seperti di kotak TV'; },
    screenSizeDetected: function (n) { return 'Menurut TV ' + n + '″; ubah jika tidak sesuai'; },
    distanceRow: function () { return 'Jarak duduk'; },
    distanceHelp: function () { return 'Dari layar, kira-kira'; },
    textSizeRow: function () { return 'Ukuran teks'; },
    textSizes: function () { return ['Normal', 'Besar', 'Terbesar']; },
    textSizeHelp: function (s) { return 'Disarankan untuk layar dan jarak ini: ' + s; },
    homePreview: function () { return 'Pratinjau Beranda'; },
    settingTime: function () { return 'Mengatur waktu…'; },
    clockWrongTitle: function () { return 'Jam TV belum diatur'; },
    clockWrongBody: function () {
      return 'Jadwal salat dan azan dijeda sampai jam diatur. TV mengaturnya sendiri saat terhubung ke internet, atau atur di pengaturannya.';
    },
    clockSet: function () { return 'Pengaturan TV'; },

    hintRadio: function () { return '▶  Radio'; },
    hintClose: function () { return 'Kembali  Tutup'; },
    liveNote: function () { return "Langsung dari kanal Al-Qur'an dan Sunnah di Aloula · berhenti saat Anda meninggalkan Beranda"; },
    fullScreen: function () { return 'Layar penuh'; },
    fullScreenHint: function () { return '▲▼  Kualitas     Kembali  Keluar'; },
    quality: function () { return 'Kualitas'; },
    radioDarkRow: function () { return 'Matikan layar saat mendengarkan'; },
    radioDarkHelp: function () { return this.d('Radio tetap diputar · tombol apa saja menyalakannya'); },
    radioDarkChoices: function () { return ['Langsung', '+15 mnt', 'Tidak']; },
    endRemindRow: function () { return 'Sebelum waktu habis'; },
    endRemindHelp: function () { return 'Mengucapkan «أوشك وقت صلاة … على الانتهاء» sebelum waktu salat habis'; },
    school: function (madhab) { return madhab === 'hanafi' ? 'Asar: Hanafi' : "Asar: jumhur (Syafi'i)"; },
    methodAngles: function (a) {
      var isha = a.interval > 0 ? 'Isya ' + a.interval + ' mnt setelah Magrib' + (a.ummAlQura ? ' (120 saat Ramadan)' : '') : 'Isya ' + a.isha + '°';
      var add = a.add, names = this.prayerNames(), extra = '';
      if (add[0] && add[0] === add[1] && add[0] === add[2]) extra = ' · Zuhur, Asar, Magrib +' + add[0] + ' mnt';
      else for (var i = 0; i < 3; i++) if (add[i]) extra += ' · ' + names[2 + i] + ' +' + add[i] + ' mnt';
      if (a.habous) extra += ' · ufuk tiap kota';
      return this.d('Subuh ' + a.fajr + '° · ' + isha + extra);
    },
    hintOpen: function () { return 'OK  Buka'; },
    hintMove: function () { return '▲▼  Pindah'; },
    hintListen: function () { return '▲▼  Dengarkan'; },
    hintChange: function () { return '◀▶  Ubah nilai'; },
    hintChoose: function () { return 'OK  Pilih'; },
    hintBackMenu: function () { return 'Kembali  Menu'; },
    hintEdit: function () { return 'OK  Ubah'; },
    hintSwitch: function () { return 'OK  Nyala/Mati'; },
    hintSave: function () { return 'OK  Simpan'; },
    hintBackCancel: function () { return 'Kembali  Batal'; },
    hintBackHome: function () { return 'Kembali  Beranda'; },
    hintQibla: function () { return '▶  Kiblat'; },
    hintTimes: function () { return '◀  Jadwal'; },
    saved: function () { return '✓  Tersimpan'; },

    qibla: function () { return 'KIBLAT'; },
    north: function () { return '▲ Utara'; },
    qiblaHint: function () { return 'Samakan utara pada kompas dengan utara sejati'; },
    bellToggle: function () { return 'Azan nyala/mati untuk salat ini'; },
    bell: function (on) { return on ? 'Azan nyala' : 'Azan mati'; },
    rowNow: function () { return 'sekarang'; },
    passed: function () { return 'lewat'; },
    qiblaDirection: function (bearing) { return this.octant(bearing) + ' · dari ' + this.city(); },
    octant: function (b) { return ['Utara', 'Timur laut', 'Timur', 'Tenggara', 'Selatan', 'Barat daya', 'Barat', 'Barat laut'][sector(b)]; },
    qiblaRelative: function (cw) {
      return 'Kiblat ' + ['di depan Anda', 'di depan, ke kanan', 'di sebelah kanan Anda', 'di belakang, ke kanan', 'di belakang Anda',
        'di belakang, ke kiri', 'di sebelah kiri Anda', 'di depan, ke kiri'][sector(cw)];
    },
    facingLine: function (facing) { return 'Anda menghadap: ' + this.bearingLabel(facing); },
    roomButton: function (isSet) { return isSet ? 'Ubah arah ruangan' : 'Atur arah ruangan'; },
    roomTitle: function () { return 'Arah ruangan'; },
    roomTip: function () {
      return 'Berdirilah menghadap TV, buka aplikasi kompas di ponsel dan pegang mendatar di depan Anda, lalu atur angka di sini sesuai yang terbaca. Cukup sekali selama posisi TV tidak berubah.';
    },
    roomKeys: function () { return '◀ ▶  5°     ▲ ▼  45°     OK  Simpan     Kembali  Batal'; },

    prayerNames: function () { return ['Subuh', 'Terbit', 'Zuhur', 'Asar', 'Magrib', 'Isya']; },
    weekdays: function () { return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']; },
    months: function () {
      return ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    },
    hijriMonths: function () {
      return ['Muharam', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jumadilawal', 'Jumadilakhir', 'Rajab', 'Syakban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'];
    },
    hijriSuffix: function () { return ' H'; }
  };

  return Text;
});
