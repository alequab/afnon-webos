# LG Content Store listing

Seller Lounge, as entered for 1.0.1 (2026-10-31, submitted 2026-11-01):

- **File:** Web, chipset All, platform 2020 and later, SDK 5.0.0, 1920×1080, version 1.0.1.
- **Countries:** all where the LG store is available, except mainland China (China, CNTV, WASU) and Russia
  (LG asks for a Russian title and description); Hong Kong and Taiwan kept. **Languages:** Arabic, English.
- **Service Info:** Life → Religion; General Audiences everywhere (Brazil self-check: All); no adult content;
  contact https://github.com/alequab/afnon-webos/issues; privacy policy `PRIVACY.md`; no data collected or shared.
- **Feature Info:** no device requirements; both the Magic and the general remote.
- **Test Info:** `ux-scenario.pdf` (made from `ux-scenario.html` with headless Edge `--print-to-pdf`); test account
  and voucher not applicable. The note for the tester is **not kept in a draft**: enter it again, under "Other
  Information", right before Submit (below).

## Note for the tester (Test Info → Other Information)

```
- Desired platform: 2020 and later models (webOS 5 and above).
- Desired launch: as soon as QA passes. First submission of this app.
- No log-in, no in-app purchase, no ads; no personal data is collected (privacy policy: github.com/alequab/afnon-webos/blob/main/PRIVACY.md).
- First use: Settings (gear) > Prayer times > Location to choose a city. The prayer times work without the internet; the radio and the live video need it.
- To see the adhan quickly: Settings > Adjust the times, move the next prayer so it falls one or two minutes from now, then press Home or open another app. The adhan screen opens over it at that minute (see section 4 of the UX scenario).
- The app is Arabic first (right to left), with English in Settings > Display & language.
```

What goes into Seller Lounge (Display Info) for Afnon LG Lite. No emojis (Seller Lounge refuses them); 50 to
4,000 bytes per description. The images next to this file are the store's: `icon-400.png` and the five
1920×1080 screenshots (`tools/icon.ps1`, and the preview with `?shot=1` in headless Edge).

## English (default)

**Title:** Afnon LG Lite

**Description:**

Afnon LG Lite brings the prayer day to your LG TV: the next prayer and a live countdown inside a mihrab arch,
the six prayer times of the day, the Hijri and Gregorian dates, and the Qibla from your city.

- The adhan at prayer time, over any app or HDMI input, with 16 voices and a special one for Fajr.
- A reminder before each prayer, on screen and spoken, and a warning before the current prayer's time ends.
- Each time can be adjusted by minutes.
- Friday and Ramadan modes: Jumu'ah, iftar and suhoor.
- Quran radio stations, and live video from Makkah and Madinah.
- 192 cities in 43 countries, each with the calculation method its mosques use. The times are calculated on
  the TV, without the internet.
- Arabic first, with English. Night mode, and a dim screen while you listen.

No accounts, ads or tracking. Afnon LG Lite is the LG version of Afnon by egyjs, maintained by alequab.

## Arabic

**Title:** أفنون LG لايت

**Description:**

أفنون LG لايت يجعل يوم الصلاة على شاشة تلفاز LG: الصلاة القادمة وعدّ تنازلي داخل محراب، ومواقيت اليوم الستة،
والتاريخان الهجري والميلادي، واتجاه القبلة من مدينتك.

- الأذان في وقته فوق أي تطبيق أو مدخل HDMI، بستة عشر صوتًا وصوت خاص للفجر.
- تنبيه قبل كل صلاة على الشاشة وبالصوت، وتنبيه قبل خروج وقت الصلاة الحالية.
- تعديل كل وقت بالدقائق.
- الجمعة ورمضان: صلاة الجمعة والإفطار والسحور.
- إذاعات القرآن الكريم، والبث المباشر من مكة المكرمة والمدينة المنورة.
- ١٩٢ مدينة في ٤٣ دولة، لكل مدينة طريقة الحساب المعتادة فيها. تُحسب المواقيت على التلفاز دون إنترنت.
- العربية أولًا ومعها الإنجليزية. الوضع الليلي، وشاشة خافتة أثناء الاستماع.

لا حسابات ولا إعلانات ولا تتبّع. أفنون LG لايت نسخة LG من أفنون الذي أنشأه egyjs، ويصونه alequab.

## For 1.0.2 (not submitted)

These lines replace or join the ones above when 1.0.2 goes to LG. The package is the one `tools/release.ps1` makes. The
screenshots, `ux-scenario.html` and its PDF still show 1.0.1.

**English**

- 260 cities in 49 countries, each with the calculation method its mosques use. The times are calculated on the TV,
  without the internet. (replaces the 192 cities)
- Reminders of voluntary fasts, with a hadith, and the days to Ramadan.
- The day in detail: the forbidden times, chosen and necessity times, Duha, and the last third of the night.
- Quran verses on the dim screen, seven colour schemes, and a text size for your screen.
- Arabic first, with English and Indonesian. (replaces "Arabic first, with English")

**Arabic**

- ٢٦٠ مدينة في ٤٩ دولة، لكل مدينة طريقة الحساب المعتادة فيها. تُحسب المواقيت على التلفاز دون إنترنت. (بدل ١٩٢ مدينة)
- تذكير بصيام التطوع بحديث في فضله، وعدّ الأيام إلى رمضان.
- تفاصيل اليوم: أوقات النهي، ووقتا الاختيار والاضطرار، والضحى والثلث الآخر من الليل.
- آيات القرآن الكريم على الشاشة الخافتة، وسبعة ألوان، وحجم للخط يناسب شاشتك.
- العربية أولًا ومعها الإنجليزية والإندونيسية. (بدل «العربية أولًا ومعها الإنجليزية»)
