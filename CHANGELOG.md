# Changelog

All notable changes to Afnon LG Lite (Afnon for LG webOS, the LG Content Store app). Versions match `version`
in `app/appinfo.json`.

## [Unreleased]

Most of it from Afnon LG (the launcher), which has it from Afnon for Android.

### Fixed
- **Screen and text size** answers the remote. In 1.0.2 its keys went to the Settings rows hidden behind it, and could change the
  language or night mode unseen. It is the first screen of a new installation, and each OK laid another copy over Settings. An
  arrow at the end of a line no longer undoes a text size picked by hand. The pointer's first press on a choice that is lit
  already no longer closes the view.
- **The call to prayer:** as its screen comes up, the keys and the pointer do nothing for two and a half seconds, and no button
  is lit. They were meant for the app that was on, and an OK pressed just then stopped the adhan as it began. Then Stop is lit,
  as before. The time counts from when the screen is seen, also on a TV that is slow to bring Afnon to the front.
- **After the adhan, the TV goes back to what was on,** an app or an input, as the settings say. On webOS 5 it ended on Live TV or on
  Afnon's Home. Afnon also stays behind when you leave the call for another app and the service opens it again a few seconds later.
- **A spoken line no longer silences the radio or the live video for 25 seconds.** webOS 5 plays one sound at a time: it pauses the other
  one and leaves it paused. It is connected again as soon as the line has ended, in about two seconds.
- **The reminder before a prayer and the fasting cards** on Home wait the same way when they come up by themselves. An OK pressed
  just then closed them unread.
- **Today's prayers:** OK on a prayer opens its adhan's two choices, on the one it has now, so an extra OK never turns an adhan
  off. One OK used to, without a word, and the screen opens on the next prayer: a double press on Home's button cost its adhan.
  Sunrise, which has no adhan, no longer shows a bell to switch.
- **A change made just before Afnon is closed or left** now reaches the service that plays the adhan. It went a second and a half
  later, so an adhan switched off, then Back, Back, still sounded.
- **A double press** does only what its first press was for. For 0.4 seconds after a screen, a list, a card, the call to prayer or a
  dark screen comes or goes, OK and clicks do nothing. The time counts from when the new screen is drawn, however slow the TV. The
  second press used to reach what had just come up:
  - OK twice on Got it could stop the radio, on Dismiss switch every adhan off, and on Stop start the adhan again.
  - OK twice on Fasting reminders switched the first of them off, and on a region it picked a country, sometimes with its only
    city, unseen.
  - Back twice on Today's prayers closed Afnon, and a double click on its Home button turned night mode on.
  - After a card or a call that closes by itself, the pause is one second.
- **With the adhan switched off as a whole** (Settings → Reminders), Today's prayers shows every bell off and opens a prayer's list
  on "Adhan off". It showed the bells on. Switching one on there brings the adhan back for that prayer only.
- **With everything switched off, nothing sounds.** The adhan switched off last still sounded every day. Fasting reminders with
  nothing else on stopped after two notices.
- **A 30-minute reminder** no longer takes the place of an adhan. In the Nordic countries the two fall on the same minute on some days.
- **An adhan comes once, and only if it is on.** Moving a prayer's minutes just after its adhan called it again. A call that comes
  hours late (a TV may open its last app the way it was) opens Home.
- **Close the call screen: After adhan** also closes it a minute after Stop. It stayed until Back. When the adhan has ended, Dismiss is
  lit: OK used to start the whole adhan again.
- **The reminder before a prayer** says "Adhan off" for a prayer whose adhan is off, on Home and over other apps. On Home its minutes
  go on while it shows.
- **The adhan voices:** the list opens in silence, and a voice plays when the remote moves to it. It used to play the current
  adhan aloud as it opened, at any hour. The hints say that moving plays them.
- **Magic Remote:** the pointer lights and picks the rows of a list opened from Settings. It did neither. A list that opens under
  the pointer keeps its own focus until the pointer really moves. Until then a click on another row lights it, and one more picks it.
- **Settings:**
  - A click on the row being edited saves the new value. It dropped it.
  - The city you already have, picked again, keeps your calculation method and Asr school.
  - Room direction: OK on the untouched panel no longer saves north, and a direction can be set back to "Not set".
  - A verse on the dim screen no longer sets "Screen off while listening" to Never for good.
  - A new Hijri day reaches the fasting reminders at once, not the next time Afnon opens.
- **Magic Remote:** a section of Settings opens when the pointer rests on it, not when it crosses it on the way to a row. The tabs of
  the day in detail, the room direction and What's new answer a click. Moving the pointer no longer ends the black screen, which a
  key or a click does.
- **The radio** comes back after a new language, digits or text size. The station that plays isn't connected again when it is picked.
- **Until the TV's clock is set,** Home's button opens the TV's settings from the first second. Today's prayers came from the wrong clock.
- **Key hints** say what each key does there: on Home, on each button of a card, on Screen off, which also starts the radio, and in the
  lists that Back leads back from.
- A focused row is drawn over its neighbours. The next one covered the lower edge of its ring.
- Arabic: the two arrows in the key hints point outward, and the room direction's keys stand in their order. OK stood before 45°,
  and with Western digits the whole line was mixed up.
- Arabic on newer LG TVs: a hint's last letter no longer joins the next hint's first («حفظ» beside «رجوع»). webOS 5 shapes each by
  itself and never showed it.

## [1.0.2] - 2026-12-23

Most of it from Afnon LG (the launcher, 1.3 to 1.5), which has it from Afnon for Android; colours, verses and Indonesian from
Afnon for Android itself.

### Added
- **Voluntary fasts:** Settings → Reminders → Fasting reminders (White Days, Dhul-Hijjah, Arafah, Tasu'a and Ashura, Six of
  Shawwal, Mondays and Thursdays). A card with a hadith and its source after each prayer before the fast, a chip on Home,
  and a toast over other apps.
- **The day in detail,** from Today's prayers: the forbidden times, chosen and necessity times, Duha, midnight and the last
  third of the night, in three looks, each window with its hadith.
- Home counts the days to Ramadan from 1 Rajab.
- **68 more cities, now 260 in 49 countries:** the Nordic countries (Denmark, Sweden, Norway, Finland, Iceland;
  [#1](https://github.com/alequab/afnon-webos/issues/1)), 44 in Morocco on its Ministry of Habous's method, and eight in
  Canada. Where Isha or Maghrib comes after midnight in summer, Home counts down to it.
- Settings → Display: **screen and text size** (offered once on the first start), **seven colour schemes**, and what the
  **dim screen** shows: the next prayer, or the Quran's verses (Tanzil's text) in order, in order of revelation, or one a day.
- **Bahasa Indonesia** (What's new and the hadith stay in English).
- Oman's Quran radio.
- **A GitHub version** (`dev/boot.js`, `tools/build-dev.js`, `tools/publish.js`) for TVs in Developer Mode, without root: the
  same app, which updates itself from this repository's `updates` branch. Settings → Version & updates has the Stable and Test
  channels, and a log. A version that doesn't start gives way to the installed one. The store's package holds none of it.

### Changed
- **Faster, from Afnon LG 1.6.1.** Measured on a 65UN7240 (webOS 5):
  - Home shows 440 ms after the page starts, down from 569. Each font loads once instead of twice, and Home is laid out once.
  - A screen opened before opens again with 10 to 29 ms of work, down from 42 to 82. It stays laid out beside the stage.
    With every screen opened, the page uses 48 MB instead of 42.
  - Hijri dates come from Umm al-Qura's table instead of the engine's calendar, in the page and in the service.
    `tools/hijri-table.js` checks all 106,665 days.
  - The day in detail gives its picture's 8 MB back when it closes. Packages carry smaller scripts.
- The default radio station is Saudi Arabia's Holy Quran Radio. A station that is down gives way to the next.
- The live video connects again by itself after 2, 5 and 10 s, then OK tries again.
- Home's countdown is h:mm until the last 15 minutes; prayer times are larger; night mode is easier to read.
- On an FHD TV (1280×720) the page is scaled to fit.
- With the TV's clock not set for a minute, Home says what is paused and opens the TV's settings.

### Fixed
- Today's prayers: when the app opened straight into it, the words beside the times weren't in line. Indonesian's «BERIKUT» on
  Home could lose its last letter at the largest text size.
- An event a few seconds after another (the "time is ending" line after a reminder) was skipped, and spoken lines could overlap.
- Moving quickly between stations or adhan voices could stop the one just chosen.
- A stream that stops without an error is noticed after 20 s.
- The language could change by itself when the TV opened the app with its own launch parameters.
- The pointer: OK acts only on what is under it, and the wheel scrolls lists.
- From Afnon for Android's design review (its fork, 9a3b927):
  - Settings → Calculation method names only the prayers a method changes: most add a minute to Dhuhr alone, but the line
    said Dhuhr, Asr and Maghrib. The times themselves were right.
  - Ramadan: by day the arch says tomorrow's suhoor (none on the last day), Friday keeps Al-Kahf until Maghrib, and the
    evening before Ramadan no longer calls that Maghrib an iftar.
  - With the room direction set, the Qibla's number is how far to turn from the TV, as its needle and words.
  - Time left without seconds rounds up everywhere, as on Home.
  - After Maghrib a coming fast drops the weekday that the date beside it already shows.
  - Switches have an outline when off, and at night; the current window on the day in detail has an edge at night; night's
    gold and the dim screen's small text are a little brighter.
  - Lists longer than eight rows show the position. The radio card is lit only while the radio is on.
- From Afnon LG 1.6.0: a ° or + keeps its side of the number in Arabic, each colour scheme has a sample in its list, the
  focus ring shows on plaster cards, buttons' rings no longer touch, night's dim screen is clearer, the verses' lines are
  even and their text leaves memory afterwards, and the dim screen says when the TV's clock isn't set.

## [1.0.1] - 2026-10-31

### Changed
- The app is now called **Afnon LG Lite** (أفنون LG لايت). egyjs agreed to the Afnon LG name
  ([egyjs/afnon-android-tv-launcher#31](https://github.com/egyjs/afnon-android-tv-launcher/issues/31)); the
  rooted launcher is Afnon LG, and this store app is its Lite. The title on the TV, the What's new headings
  and the README, which also says that alequab maintains it, where to report LG bugs, and points to the
  launcher. The vendor is alequab. What's new says so.

## [1.0.0] - 2026-10-30

The version for the LG Content Store, with what Islamic Launcher for LG TV (up to its 1.2.0) has that a store
app can have.

### Added
- **Settings → Adjust the times** (from Islamic Launcher for LG TV): each of the six times moved by whole
  minutes, 30 earlier to 30 later, each row saying what the time is today with it. Home, Prayer day, the
  reminders and the adhan all follow it.
- **«أوشك وقت صلاة … على الانتهاء» in the page too,** with its row in Settings → Reminders (5 to 30 minutes
  before the current prayer's time ends, or off; 15 by default). Fajr ends at sunrise, Isha at Fajr. In front,
  the page says it after any line already playing; otherwise the service does.
- **Updates from the LG Content Store:** the TV's store installs updates (with its automatic updates on); Afnon
  never downloads or installs anything. Once a day it reads `store.json` in this repository, the version the
  store has, and when that is newer than its own it puts a gold dot on Settings and on What's new, and a line at
  the top of What's new whose OK opens the LG Content Store. `test=update` (`version=<x.y.z>` to pretend) tries it.
- **After a power cut,** while the TV's clock isn't set yet (`getSystemTime`'s `timeValid`), Home says «جارٍ
  ضبط الوقت…» instead of wrong times, and nothing is called or spoken. When the clock is set, or jumps by more
  than a minute, everything is worked out again and the service reschedules.
- **62 more cities, now 136 in 43 countries,** as in Afnon 0.4:
  - India, Pakistan, Bangladesh, Sri Lanka, the Maldives, Indonesia, Malaysia, Singapore, Brunei, Thailand,
    Japan, South Korea and Turkey.
  - The United Kingdom, France, Germany, the Netherlands, Belgium, Austria, Switzerland, Italy, Spain, and
    Bosnia and Herzegovina.
  - The United States, Canada, Kenya, Nigeria, South Africa, Australia and New Zealand.
  - Each city has its mosques' calculation method and its own time-zone rules, including summer time in North
    America, Europe, Australia and New Zealand.
- **Two Saudi Quran stations,** from the Saudi Broadcasting Authority's own streams (as Saudi Radio+ plays
  them): Holy Quran Radio and Nida Al-Islam Radio.
- **Settings → What's new,** a short list per release, in the app's language.
- **Live from Makkah and Madinah** (as on the TCL build):
  - A «مباشر» / Live pill on Home, beside night mode, picks Makkah or Madinah: the Saudi Broadcasting
    Authority's Quran and Sunnah channels on Aloula, H.264 over HLS in a plain `<video>`.
  - It plays in a 16:9 panel where the prayer strip and the radio card were; the arch, clock and dates stay.
    Under it: the place and state, Full screen, the other mosque, and Stop.
  - Full screen: ▲▼ open the quality list (360p, 480p, 1080p, with the data per hour); 480p at first, the
    choice remembered. Back leaves the list, then full screen, then stops the video.
  - Each start asks Aloula for a fresh address and plays the rendition's live list (three segments) rather
    than its six-hour DVR list. It stops on leaving Home or Afnon and with the radio, and the `<video>` is
    removed, so nothing stays in memory.
  - On the tested TV: playing in 2.8–3.7 s; about 57 MB more memory while it plays, all back when it stops.
  - `ares-launch … -p live=makkah|madinah|off` (with `quality=<height>`, `full=1`) tries it.

### Changed
- **From Afnon 0.7, in the shared prayer code:** the Oman Ministry of Awqaf's method (`OMAN_AWQAF`: 18°, +5
  minutes on Dhuhr, Asr and Maghrib, now named in Settings with its 5 minutes) and 56 more cities (192),
  Indonesia's in its three time zones.
- **The service warns before a prayer's time ends:** event `end` («أوشك وقت صلاة … على الانتهاء», clips
  `end_<prayer>`), `endRemind` minutes before Fajr's sunrise, the next prayer, or Isha's Fajr. On Friday it says
  Dhuhr's line, since Jumu'ah has no recording of its own. The spoken lines may be anyone's recordings; not in
  the repo.
- **Minutes added to each time:** the prayer code and the service take `adjust` (six minutes, -30 to 30) with
  the settings; the reminders and the adhan follow it.
- **The reminder before a prayer says «حان الآن موعد صلاة …»** (`BEFORE_AS_NOW`, in the page and the service),
  the maintainer's choice over «اقترب موعد صلاة …». Jumu'ah's lines are said with Dhuhr's recordings for now
  (`JUMUAH_CLIPS`), as in Islamic Launcher for LG TV.
- **The Hijri day begins at Maghrib:** from then until midnight the Hijri date and its weekday are the next
  day's, Ramadan's nights follow it, Jumu'ah names Dhuhr only until Friday's Maghrib, and the Surat al-Kahf line
  shows from Thursday's Maghrib to Friday's. The weekday moved from the Gregorian date to the Hijri one.
- **Settings keys** (the TCL build's fix): the arrows only move; OK opens a list, flips a switch, or starts
  editing a choice or a stepper, where ◀▶ change it, OK saves and Back cancels. «✓ تم الحفظ» shows for 2 s after
  each change. With the Magic Remote, − / + and a choice's parts act at once.
- **The Live pill plays Makkah at once;** with a mosque on, it goes to the buttons under the panel (Full
  screen, the other mosque, Stop).
- **Reminders aren't lost** when Afnon starts or comes back just as one begins (30 s of grace), after a change of
  minutes (5 → 10 → 5 reminds again), or after the page was closed (the service trusts its "in front" for 90 s,
  was 3 min).
- **Smaller fixes from the launcher:** holding Back or OK acts once; a countdown of 10 hours or more shrinks to fit
  the arch; the Magic Remote's pointer is no longer hidden; Arabic letters below the line (ي ج ع) are no longer
  clipped in one-line text; the focus ring in lists is no longer covered by the chosen item; Home's fonts start
  loading with the page.
- **Two more adhan voices,** 16 in all: «المسجد النبوي» (Madinah, Al-Masjid an-Nabawi) and «راغب مصطفى غلوش», the
  recordings meypod/al-azan uses. Like the others they aren't in the repo; `tools/fetch-adhans.ps1` downloads them.
- **Isha in Ramadan for the Saudi cities** (Umm al-Qura): 2 hours after Maghrib instead of 1½, from the first
  night of Ramadan to the last, as Saudi Arabia's calendar and [meypod/al-azan](https://github.com/meypod/al-azan)
  have it. The adhan comes at that time too.
- **Fajr and Isha in summer above 48°** (London, Birmingham, Manchester, Paris, Berlin, Frankfurt, Amsterdam,
  Brussels, Vienna): a seventh of the night from Maghrib and before sunrise, as al-azan has it, where these
  nights never get dark enough for the angles (London, 21 June: Isha 22:25 and Fajr 03:40, both 01:02 before).
  Every city now matches al-azan's times all year, except the Singapore method's, which round to the nearest
  minute as the Android app does.
- **Location is picked by region first** (Arab world, Asia, Europe, Americas, Africa, Oceania), then country (A
  to Z), then city, so no list is longer than 16. Back goes one step back.
- **Picking a city also sets its usual Asr school:** Hanafi for Pakistan, Bangladesh and most Indian cities,
  while Kerala and Chennai stay Shafi'i. The Asr row can still change it.
- **Arabic with Western digits: the big numbers in Marcellus,** as in English: Home's clock, the arch
  countdown, the call screen's time, the dim screen's clock, Today's prayers' times and the Qibla degrees.
  ص/م stay in Amiri. The countdown in Marcellus no longer shifts sideways each second.

### Removed
- **The Cairo Quran radio station.** The radio now starts on Nablus.
- **Turning the TV's panel off,** which a store app can't do: it went through the TV's own remote-control
  connection (with the TV's «Allow» prompt) or LG's private power service. Screen off and the dim screen's dark
  step are now Afnon's own black screen. `app/js/ssap.js` and its lgtv2 pairing manifest are gone, and so are the
  service's `screenOff` / `screenOn` and `test=lunaoff`.
- **The service no longer asks which app is in front** (a private call) and no longer opens another app for the
  call to prayer: Islamic Launcher for LG TV has its own service since its 1.1.0, so the call always opens Afnon.

## [0.1.0] - 2026-10-21

First version, following the Android app's features and look.

### Added
- **Home:**
  - The next prayer and a live countdown in the mihrab arch.
  - The day's six times.
  - The Hijri date above the Gregorian date.
  - A Quran verse with its reference in the app's digits.
- **Today's prayers:** an adhan bell per prayer, the Qibla dial and the room direction.
- **The adhan:**
  - It opens over other apps or an HDMI input at prayer time, through the TV's Activity Manager.
  - 14 voices plus a Fajr voice.
  - It closes when the adhan ends, or after 1, 5 or 10 minutes.
- **Reminders:**
  - 5–30 minutes before each prayer, as a TV notice with an optional spoken line.
  - «حان الآن موعد صلاة …» when a prayer's adhan is off.
  - Friday uses the Jumu'ah names and clips.
- **Friday and Ramadan modes.**
- **Quran radio:** 16 stations and reciters' channels.
- **Screen off while listening,** through the TV's own remote-control service, plus a dim screen while the
  radio plays.
- **Night mode,** from a button next to Settings or Settings → Display.
- **Locations:** 74 cities in 13 countries, each with its calculation method and its own time-zone rules, so
  the times are right whatever the TV's clock is set to.
- **Settings for all of the above:** location, method, Asr school, Hijri adjustment, voices, reminders,
  radio, language, digits and the 12/24-hour clock.
- **Tools:**
  - `tools/pack.ps1`, `tools/fetch-adhans.ps1` and `tools/make-voice.ps1`.
  - A desktop preview.
  - A comparison of every time against the Android app's adhan-java.

[Unreleased]: https://github.com/alequab/afnon-webos/compare/v1.0.1...HEAD
[1.0.1]: https://github.com/alequab/afnon-webos/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/alequab/afnon-webos/releases/tag/v1.0.0
[0.1.0]: https://github.com/alequab/afnon-webos/releases/tag/v0.1.0
