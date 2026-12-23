/*
 * Afnon LG: prayer times, places and local time, shared by the page (window.Prayer) and the service (require).
 * Times come from adhan-js with the same methods and parameters as the Android app's adhan-java 1.2.1, with two
 * rules from meypod/al-azan on top: Umm al-Qura's Isha in Ramadan and the high-latitude rule above 48°.
 * ES5 only: the page runs on Chromium 68, the service on Node 8.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./adhan.js'));
  else root.Prayer = factory(root.adhan);
})(this, function (adhan) {
  'use strict';

  var FAJR = 0, SUNRISE = 1, DHUHR = 2, ASR = 3, MAGHRIB = 4, ISHA = 5;

  // Prefs.METHODS order; the names are adhan-java's enum names (kept in settings, as on Android).
  var METHODS = ['EGYPTIAN', 'UMM_AL_QURA', 'MUSLIM_WORLD_LEAGUE', 'KARACHI', 'DUBAI', 'KUWAIT', 'QATAR',
    'NORTH_AMERICA', 'MOON_SIGHTING_COMMITTEE', 'SINGAPORE', 'OMAN_AWQAF', 'MOROCCO_HABOUS'];
  var JS_NAME = {
    EGYPTIAN: 'Egyptian', UMM_AL_QURA: 'UmmAlQura', MUSLIM_WORLD_LEAGUE: 'MuslimWorldLeague', KARACHI: 'Karachi',
    DUBAI: 'Dubai', KUWAIT: 'Kuwait', QATAR: 'Qatar', NORTH_AMERICA: 'NorthAmerica',
    MOON_SIGHTING_COMMITTEE: 'MoonsightingCommittee', SINGAPORE: 'Singapore'
  };

  /**
   * Prefs.CITIES: id, Arabic, English, country (Arabic, English), lat, lng, method, time zone and, where it isn't
   * Shafi'i, the Asr school. The zone is used when the TV itself reports GMT (as this LG does): the city's own
   * clock, from ZONES below. Picking a city also picks its method and Asr school, as Prefs.setCity does.
   */
  var EG = 'EGYPTIAN', MWL = 'MUSLIM_WORLD_LEAGUE', UQ = 'UMM_AL_QURA', DU = 'DUBAI', KA = 'KARACHI',
    SGP = 'SINGAPORE', NA = 'NORTH_AMERICA', MSC = 'MOON_SIGHTING_COMMITTEE';
  /** Oman's Ministry of Awqaf: 18° Fajr and Isha, +5 min on Dhuhr, Asr and Maghrib (Afnon 0.7's Method.OMAN_AWQAF). */
  var OM = 'OMAN_AWQAF';
  /** Morocco's Ministry of Habous: 19°/17°, Dhuhr +5 min, each city's own horizon (habous() below). */
  var MA = 'MOROCCO_HABOUS';
  /** Hanafi Asr (about an hour later), the usual school in Pakistan, Bangladesh and most of North India. */
  var HANAFI = 'hanafi';
  function c(id, ar, en, car, cen, lat, lng, method, zone, madhab) {
    return { id: id, ar: ar, en: en, countryAr: car, countryEn: cen, lat: lat, lng: lng, method: method, zone: zone,
      madhab: madhab || 'shafi' };
  }
  var CITIES = [
    c('cairo', 'القاهرة', 'Cairo', 'مصر', 'Egypt', 30.0444, 31.2357, EG, 'EG'),
    c('giza', 'الجيزة', 'Giza', 'مصر', 'Egypt', 30.0131, 31.2089, EG, 'EG'),
    c('alexandria', 'الإسكندرية', 'Alexandria', 'مصر', 'Egypt', 31.2001, 29.9187, EG, 'EG'),
    c('mansoura', 'المنصورة', 'Mansoura', 'مصر', 'Egypt', 31.0409, 31.3785, EG, 'EG'),
    c('tanta', 'طنطا', 'Tanta', 'مصر', 'Egypt', 30.7865, 31.0004, EG, 'EG'),
    c('portsaid', 'بورسعيد', 'Port Said', 'مصر', 'Egypt', 31.2653, 32.3019, EG, 'EG'),
    c('suez', 'السويس', 'Suez', 'مصر', 'Egypt', 29.9668, 32.5498, EG, 'EG'),
    c('asyut', 'أسيوط', 'Asyut', 'مصر', 'Egypt', 27.1783, 31.1859, EG, 'EG'),
    c('luxor', 'الأقصر', 'Luxor', 'مصر', 'Egypt', 25.6872, 32.6396, EG, 'EG'),
    c('aswan', 'أسوان', 'Aswan', 'مصر', 'Egypt', 24.0889, 32.8998, EG, 'EG'),
    c('makkah', 'مكة المكرمة', 'Makkah', 'السعودية', 'Saudi Arabia', 21.3891, 39.8579, UQ, 'SA'),
    c('madinah', 'المدينة المنورة', 'Madinah', 'السعودية', 'Saudi Arabia', 24.5247, 39.5692, UQ, 'SA'),
    c('riyadh', 'الرياض', 'Riyadh', 'السعودية', 'Saudi Arabia', 24.7136, 46.6753, UQ, 'SA'),
    c('jeddah', 'جدة', 'Jeddah', 'السعودية', 'Saudi Arabia', 21.5292, 39.1611, UQ, 'SA'),
    c('dammam', 'الدمام', 'Dammam', 'السعودية', 'Saudi Arabia', 26.4333, 50.1000, UQ, 'SA'),
    c('taif', 'الطائف', 'Taif', 'السعودية', 'Saudi Arabia', 21.2667, 40.4167, UQ, 'SA'),
    c('tabuk', 'تبوك', 'Tabuk', 'السعودية', 'Saudi Arabia', 28.3972, 36.5789, UQ, 'SA'),
    c('abha', 'أبها', 'Abha', 'السعودية', 'Saudi Arabia', 18.2167, 42.5000, UQ, 'SA'),
    c('dubai', 'دبي', 'Dubai', 'الإمارات', 'UAE', 25.2048, 55.2708, DU, 'AE'),
    c('abudhabi', 'أبو ظبي', 'Abu Dhabi', 'الإمارات', 'UAE', 24.4511, 54.3969, DU, 'AE'),
    c('sharjah', 'الشارقة', 'Sharjah', 'الإمارات', 'UAE', 25.3375, 55.4119, DU, 'AE'),
    c('alain', 'العين', 'Al Ain', 'الإمارات', 'UAE', 24.2075, 55.7447, DU, 'AE'),
    c('kuwait', 'الكويت', 'Kuwait City', 'الكويت', 'Kuwait', 29.3759, 47.9774, 'KUWAIT', 'KW'),
    c('doha', 'الدوحة', 'Doha', 'قطر', 'Qatar', 25.2854, 51.5310, 'QATAR', 'QA'),
    c('amman', 'عمّان', 'Amman', 'الأردن', 'Jordan', 31.9539, 35.9106, MWL, 'JO'),
    c('irbid', 'إربد', 'Irbid', 'الأردن', 'Jordan', 32.5556, 35.8500, MWL, 'JO'),
    c('zarqa', 'الزرقاء', 'Zarqa', 'الأردن', 'Jordan', 32.0833, 36.1000, MWL, 'JO'),
    c('aqaba', 'العقبة', 'Aqaba', 'الأردن', 'Jordan', 29.5322, 35.0061, MWL, 'JO'),
    c('jerusalem', 'القدس', 'Jerusalem', 'فلسطين', 'Palestine', 31.7789, 35.2256, MWL, 'PS'),
    c('ramallah', 'رام الله', 'Ramallah', 'فلسطين', 'Palestine', 31.8969, 35.2017, MWL, 'PS'),
    c('nablus', 'نابلس', 'Nablus', 'فلسطين', 'Palestine', 32.2211, 35.2608, MWL, 'PS'),
    c('hebron', 'الخليل', 'Hebron', 'فلسطين', 'Palestine', 31.5286, 35.0969, MWL, 'PS'),
    c('bethlehem', 'بيت لحم', 'Bethlehem', 'فلسطين', 'Palestine', 31.7044, 35.2064, MWL, 'PS'),
    c('jenin', 'جنين', 'Jenin', 'فلسطين', 'Palestine', 32.4611, 35.3000, MWL, 'PS'),
    c('tulkarm', 'طولكرم', 'Tulkarm', 'فلسطين', 'Palestine', 32.3111, 35.0308, MWL, 'PS'),
    c('qalqilya', 'قلقيلية', 'Qalqilya', 'فلسطين', 'Palestine', 32.1904, 34.9685, MWL, 'PS'),
    c('salfit', 'سلفيت', 'Salfit', 'فلسطين', 'Palestine', 32.0819, 35.1822, MWL, 'PS'),
    c('tubas', 'طوباس', 'Tubas', 'فلسطين', 'Palestine', 32.3222, 35.3686, MWL, 'PS'),
    c('jericho', 'أريحا', 'Jericho', 'فلسطين', 'Palestine', 31.8561, 35.4600, MWL, 'PS'),
    c('gaza', 'غزة', 'Gaza', 'فلسطين', 'Palestine', 31.5075, 34.4597, MWL, 'PS'),
    c('jabalia', 'جباليا', 'Jabalia', 'فلسطين', 'Palestine', 31.5281, 34.4831, MWL, 'PS'),
    c('deiralbalah', 'دير البلح', 'Deir al-Balah', 'فلسطين', 'Palestine', 31.4167, 34.3500, MWL, 'PS'),
    c('khanyunis', 'خان يونس', 'Khan Yunis', 'فلسطين', 'Palestine', 31.3444, 34.3031, MWL, 'PS'),
    c('rafah', 'رفح', 'Rafah', 'فلسطين', 'Palestine', 31.2725, 34.2586, MWL, 'PS'),
    c('beirut', 'بيروت', 'Beirut', 'لبنان', 'Lebanon', 33.8869, 35.5131, MWL, 'LB'),
    c('tripoli', 'طرابلس', 'Tripoli', 'لبنان', 'Lebanon', 34.4367, 35.8344, MWL, 'LB'),
    c('sidon', 'صيدا', 'Sidon', 'لبنان', 'Lebanon', 33.5606, 35.3758, MWL, 'LB'),
    c('tyre', 'صور', 'Tyre', 'لبنان', 'Lebanon', 33.2667, 35.2000, MWL, 'LB'),
    c('baalbek', 'بعلبك', 'Baalbek', 'لبنان', 'Lebanon', 34.0061, 36.2086, MWL, 'LB'),
    c('damascus', 'دمشق', 'Damascus', 'سوريا', 'Syria', 33.5131, 36.2919, MWL, 'SY'),
    c('aleppo', 'حلب', 'Aleppo', 'سوريا', 'Syria', 36.2000, 37.1600, MWL, 'SY'),
    c('homs', 'حمص', 'Homs', 'سوريا', 'Syria', 34.7333, 36.7167, MWL, 'SY'),
    c('hama', 'حماة', 'Hama', 'سوريا', 'Syria', 35.1350, 36.7500, MWL, 'SY'),
    c('latakia', 'اللاذقية', 'Latakia', 'سوريا', 'Syria', 35.5200, 35.7781, MWL, 'SY'),
    c('deirezzor', 'دير الزور', 'Deir ez-Zor', 'سوريا', 'Syria', 35.3333, 40.1500, MWL, 'SY'),
    c('baghdad', 'بغداد', 'Baghdad', 'العراق', 'Iraq', 33.3153, 44.3661, MWL, 'IQ'),
    c('basra', 'البصرة', 'Basra', 'العراق', 'Iraq', 30.5150, 47.8100, MWL, 'IQ'),
    c('mosul', 'الموصل', 'Mosul', 'العراق', 'Iraq', 36.3417, 43.1292, MWL, 'IQ'),
    c('erbil', 'أربيل', 'Erbil', 'العراق', 'Iraq', 36.1911, 44.0094, MWL, 'IQ'),
    c('najaf', 'النجف', 'Najaf', 'العراق', 'Iraq', 32.0290, 44.3396, MWL, 'IQ'),
    c('karbala', 'كربلاء', 'Karbala', 'العراق', 'Iraq', 32.6167, 44.0333, MWL, 'IQ'),
    c('kirkuk', 'كركوك', 'Kirkuk', 'العراق', 'Iraq', 35.4667, 44.4000, MWL, 'IQ'),
    c('sulaymaniyah', 'السليمانية', 'Sulaymaniyah', 'العراق', 'Iraq', 35.5500, 45.4333, MWL, 'IQ'),
    c('manama', 'المنامة', 'Manama', 'البحرين', 'Bahrain', 26.2167, 50.5833, MWL, 'BH'),
    c('muharraq', 'المحرق', 'Muharraq', 'البحرين', 'Bahrain', 26.2533, 50.6083, MWL, 'BH'),
    // Oman: the Ministry of Awqaf's method (Afnon 0.7). Muscat sits where the ministry's Muscat timetable matches.
    c('muscat', 'مسقط', 'Muscat', 'عُمان', 'Oman', 23.6139, 58.2800, OM, 'OM'),
    c('salalah', 'صلالة', 'Salalah', 'عُمان', 'Oman', 17.0197, 54.0897, OM, 'OM'),
    c('sohar', 'صحار', 'Sohar', 'عُمان', 'Oman', 24.3420, 56.7299, OM, 'OM'),
    c('nizwa', 'نزوى', 'Nizwa', 'عُمان', 'Oman', 22.9333, 57.5333, OM, 'OM'),
    c('barka', 'بركاء', 'Barka', 'عُمان', 'Oman', 23.6807, 57.8860, OM, 'OM'),
    c('rustaq', 'الرستاق', 'Rustaq', 'عُمان', 'Oman', 23.3908, 57.4244, OM, 'OM'),
    c('sur', 'صور', 'Sur', 'عُمان', 'Oman', 22.5667, 59.5289, OM, 'OM'),
    c('ibri', 'عبري', 'Ibri', 'عُمان', 'Oman', 23.2257, 56.5157, OM, 'OM'),
    c('buraimi', 'البريمي', 'Al Buraimi', 'عُمان', 'Oman', 24.2500, 55.7933, OM, 'OM'),
    c('khasab', 'خصب', 'Khasab', 'عُمان', 'Oman', 26.1800, 56.2400, OM, 'OM'),
    c('duqm', 'الدقم', 'Duqm', 'عُمان', 'Oman', 19.6667, 57.7050, OM, 'OM'),
    c('bahla', 'بهلاء', 'Bahla', 'عُمان', 'Oman', 22.9667, 57.3000, OM, 'OM'),
    c('ibra', 'إبراء', 'Ibra', 'عُمان', 'Oman', 22.6900, 58.5300, OM, 'OM'),
    c('samail', 'سمائل', 'Samail', 'عُمان', 'Oman', 23.3033, 57.9833, OM, 'OM'),
    c('adam', 'أدم', 'Adam', 'عُمان', 'Oman', 22.3799, 57.5260, OM, 'OM'),
    c('sanaa', 'صنعاء', 'Sanaa', 'اليمن', 'Yemen', 15.3500, 44.2000, MWL, 'YE'),
    c('aden', 'عدن', 'Aden', 'اليمن', 'Yemen', 12.8000, 45.0333, MWL, 'YE'),
    c('taiz', 'تعز', 'Taiz', 'اليمن', 'Yemen', 13.5789, 44.0219, MWL, 'YE'),
    c('hodeidah', 'الحديدة', 'Hodeidah', 'اليمن', 'Yemen', 14.8022, 42.9511, MWL, 'YE'),
    c('mukalla', 'المكلا', 'Mukalla', 'اليمن', 'Yemen', 14.5333, 49.1333, MWL, 'YE'),
    // Morocco, capital first, then by size, on the Ministry of Habous's timetable, each at the point its table matches
    // (within 7 km of the centre), so its horizon in HORIZON goes with it (Afnon 0.8).
    c('rabat', 'الرباط', 'Rabat', 'المغرب', 'Morocco', 34.0218, -6.8509, MA, 'MA'),
    c('casablanca', 'الدار البيضاء', 'Casablanca', 'المغرب', 'Morocco', 33.5945, -7.6600, MA, 'MA'),
    c('fes', 'فاس', 'Fes', 'المغرب', 'Morocco', 34.0347, -5.0162, MA, 'MA'),
    c('tangier', 'طنجة', 'Tangier', 'المغرب', 'Morocco', 35.7695, -5.8145, MA, 'MA'),
    c('marrakech', 'مراكش', 'Marrakech', 'المغرب', 'Morocco', 31.6258, -8.0242, MA, 'MA'),
    c('meknes', 'مكناس', 'Meknes', 'المغرب', 'Morocco', 33.8984, -5.5772, MA, 'MA'),
    c('oujda', 'وجدة', 'Oujda', 'المغرب', 'Morocco', 34.6779, -1.9343, MA, 'MA'),
    c('kenitra', 'القنيطرة', 'Kenitra', 'المغرب', 'Morocco', 34.2646, -6.6002, MA, 'MA'),
    c('agadir', 'أكادير', 'Agadir', 'المغرب', 'Morocco', 30.4205, -9.5639, MA, 'MA'),
    c('tetouan', 'تطوان', 'Tetouan', 'المغرب', 'Morocco', 35.5697, -5.3658, MA, 'MA'),
    c('safi', 'آسفي', 'Safi', 'المغرب', 'Morocco', 32.2994, -9.2445, MA, 'MA'),
    c('mohammedia', 'المحمدية', 'Mohammedia', 'المغرب', 'Morocco', 33.6958, -7.3893, MA, 'MA'),
    c('khouribga', 'خريبكة', 'Khouribga', 'المغرب', 'Morocco', 32.8856, -6.9088, MA, 'MA'),
    c('eljadida', 'الجديدة', 'El Jadida', 'المغرب', 'Morocco', 33.2433, -8.5088, MA, 'MA'),
    c('benimellal', 'بني ملال', 'Beni Mellal', 'المغرب', 'Morocco', 32.3342, -6.3583, MA, 'MA'),
    c('nador', 'الناظور', 'Nador', 'المغرب', 'Morocco', 35.1736, -2.9368, MA, 'MA'),
    c('taza', 'تازة', 'Taza', 'المغرب', 'Morocco', 34.2302, -4.0101, MA, 'MA'),
    c('settat', 'سطات', 'Settat', 'المغرب', 'Morocco', 33.0024, -7.6299, MA, 'MA'),
    c('berrechid', 'برشيد', 'Berrechid', 'المغرب', 'Morocco', 33.2677, -7.5811, MA, 'MA'),
    c('khemisset', 'الخميسات', 'Khemisset', 'المغرب', 'Morocco', 33.8303, -6.0776, MA, 'MA'),
    c('guelmim', 'كلميم', 'Guelmim', 'المغرب', 'Morocco', 28.9864, -10.0624, MA, 'MA'),
    c('laayoune', 'العيون', 'Laayoune', 'المغرب', 'Morocco', 27.1545, -13.2254, MA, 'MA'),
    c('berkane', 'بركان', 'Berkane', 'المغرب', 'Morocco', 34.9267, -2.3494, MA, 'MA'),
    c('taroudant', 'تارودانت', 'Taroudant', 'المغرب', 'Morocco', 30.4707, -8.8079, MA, 'MA'),
    c('ksarelkebir', 'القصر الكبير', 'Ksar El Kebir', 'المغرب', 'Morocco', 34.9991, -5.9098, MA, 'MA'),
    c('larache', 'العرائش', 'Larache', 'المغرب', 'Morocco', 35.1951, -6.1540, MA, 'MA'),
    c('sidislimane', 'سيدي سليمان', 'Sidi Slimane', 'المغرب', 'Morocco', 34.2599, -5.9523, MA, 'MA'),
    c('khenifra', 'خنيفرة', 'Khenifra', 'المغرب', 'Morocco', 32.9358, -5.6847, MA, 'MA'),
    c('errachidia', 'الرشيدية', 'Errachidia', 'المغرب', 'Morocco', 31.9291, -4.4491, MA, 'MA'),
    c('sidikacem', 'سيدي قاسم', 'Sidi Kacem', 'المغرب', 'Morocco', 34.2264, -5.7164, MA, 'MA'),
    c('tiznit', 'تزنيت', 'Tiznit', 'المغرب', 'Morocco', 29.6986, -9.7313, MA, 'MA'),
    c('ouarzazate', 'ورزازات', 'Ouarzazate', 'المغرب', 'Morocco', 30.9202, -6.9359, MA, 'MA'),
    c('dakhla', 'الداخلة', 'Dakhla', 'المغرب', 'Morocco', 23.6941, -15.9731, MA, 'MA'),
    c('essaouira', 'الصويرة', 'Essaouira', 'المغرب', 'Morocco', 31.5118, -9.7771, MA, 'MA'),
    c('alhoceima', 'الحسيمة', 'Al Hoceima', 'المغرب', 'Morocco', 35.2450, -3.9363, MA, 'MA'),
    c('ouazzane', 'وزان', 'Ouazzane', 'المغرب', 'Morocco', 34.7979, -5.5819, MA, 'MA'),
    c('tantan', 'طانطان', 'Tan-Tan', 'المغرب', 'Morocco', 28.4376, -11.1087, MA, 'MA'),
    c('sefrou', 'صفرو', 'Sefrou', 'المغرب', 'Morocco', 33.8249, -4.8483, MA, 'MA'),
    c('tinghir', 'تنغير', 'Tinghir', 'المغرب', 'Morocco', 31.5213, -5.5312, MA, 'MA'),
    c('midelt', 'ميدلت', 'Midelt', 'المغرب', 'Morocco', 32.6803, -4.7449, MA, 'MA'),
    c('azrou', 'آزرو', 'Azrou', 'المغرب', 'Morocco', 33.3942, -5.2263, MA, 'MA'),
    c('chefchaouen', 'شفشاون', 'Chefchaouen', 'المغرب', 'Morocco', 35.1688, -5.2683, MA, 'MA'),
    c('ifrane', 'يفرن', 'Ifrane', 'المغرب', 'Morocco', 33.5276, -5.1074, MA, 'MA'),
    c('zagora', 'زاكورة', 'Zagora', 'المغرب', 'Morocco', 30.3279, -5.8520, MA, 'MA'),
    // United States & Canada
    c('newyork', 'نيويورك', 'New York', 'الولايات المتحدة', 'United States', 40.7128, -74.0060, NA, 'ET'),
    // New York's times are up to 15 minutes off in Albany over the year (Afnon 0.7).
    c('albany', 'ألباني، نيويورك', 'Albany, NY', 'الولايات المتحدة', 'United States', 42.6526, -73.7562, NA, 'ET'),
    c('chicago', 'شيكاغو', 'Chicago', 'الولايات المتحدة', 'United States', 41.8781, -87.6298, NA, 'CT'),
    c('dallas', 'دالاس', 'Dallas', 'الولايات المتحدة', 'United States', 32.7767, -96.7970, NA, 'CT'),
    c('houston', 'هيوستن', 'Houston', 'الولايات المتحدة', 'United States', 29.7604, -95.3698, NA, 'CT'),
    c('losangeles', 'لوس أنجلوس', 'Los Angeles', 'الولايات المتحدة', 'United States', 34.0522, -118.2437, NA, 'PT'),
    c('toronto', 'تورونتو', 'Toronto', 'كندا', 'Canada', 43.6532, -79.3832, NA, 'ET'),
    c('montreal', 'مونتريال', 'Montreal', 'كندا', 'Canada', 45.5019, -73.5674, NA, 'ET'),
    c('calgary', 'كالغاري', 'Calgary', 'كندا', 'Canada', 51.0447, -114.0719, NA, 'AB'),
    c('ottawa', 'أوتاوا', 'Ottawa', 'كندا', 'Canada', 45.4215, -75.6972, NA, 'ET'),
    c('edmonton', 'إدمونتون', 'Edmonton', 'كندا', 'Canada', 53.5461, -113.4938, NA, 'AB'),
    c('winnipeg', 'وينيبيغ', 'Winnipeg', 'كندا', 'Canada', 49.8951, -97.1384, NA, 'MB'),
    c('mississauga', 'ميسيساغا', 'Mississauga', 'كندا', 'Canada', 43.5890, -79.6441, NA, 'ET'),
    c('vancouver', 'فانكوفر', 'Vancouver', 'كندا', 'Canada', 49.2827, -123.1207, NA, 'BC'),
    c('halifax', 'هاليفاكس', 'Halifax', 'كندا', 'Canada', 44.6488, -63.5752, NA, 'AT'),
    // India
    c('bangalore', 'بنغالور', 'Bengaluru', 'الهند', 'India', 12.9716, 77.5946, KA, 'IN', HANAFI),
    c('kozhikode', 'كوزيكود', 'Kozhikode', 'الهند', 'India', 11.2588, 75.7804, KA, 'IN'),
    c('mumbai', 'مومباي', 'Mumbai', 'الهند', 'India', 19.0760, 72.8777, KA, 'IN', HANAFI),
    c('delhi', 'دلهي', 'Delhi', 'الهند', 'India', 28.6139, 77.2090, KA, 'IN', HANAFI),
    c('hyderabad', 'حيدر أباد', 'Hyderabad', 'الهند', 'India', 17.3850, 78.4867, KA, 'IN', HANAFI),
    c('chennai', 'تشيناي', 'Chennai', 'الهند', 'India', 13.0827, 80.2707, KA, 'IN'),
    c('kolkata', 'كولكاتا', 'Kolkata', 'الهند', 'India', 22.5726, 88.3639, KA, 'IN', HANAFI),
    c('ahmedabad', 'أحمد أباد', 'Ahmedabad', 'الهند', 'India', 23.0225, 72.5714, KA, 'IN', HANAFI),
    c('pune', 'بونه', 'Pune', 'الهند', 'India', 18.5204, 73.8567, KA, 'IN', HANAFI),
    c('lucknow', 'لكهنؤ', 'Lucknow', 'الهند', 'India', 26.8467, 80.9462, KA, 'IN', HANAFI),
    c('srinagar', 'سرينغار', 'Srinagar', 'الهند', 'India', 34.0837, 74.7973, KA, 'IN', HANAFI),
    c('kochi', 'كوتشي', 'Kochi', 'الهند', 'India', 9.9312, 76.2673, KA, 'IN'),
    c('malappuram', 'ملابورام', 'Malappuram', 'الهند', 'India', 11.0510, 76.0711, KA, 'IN'),
    c('bhopal', 'بوبال', 'Bhopal', 'الهند', 'India', 23.2599, 77.4126, KA, 'IN', HANAFI),
    c('patna', 'باتنا', 'Patna', 'الهند', 'India', 25.5941, 85.1376, KA, 'IN', HANAFI),
    // Pakistan
    c('karachi', 'كراتشي', 'Karachi', 'باكستان', 'Pakistan', 24.8607, 67.0011, KA, 'PK', HANAFI),
    c('lahore', 'لاهور', 'Lahore', 'باكستان', 'Pakistan', 31.5204, 74.3587, KA, 'PK', HANAFI),
    c('islamabad', 'إسلام أباد', 'Islamabad', 'باكستان', 'Pakistan', 33.6844, 73.0479, KA, 'PK', HANAFI),
    c('rawalpindi', 'راولبندي', 'Rawalpindi', 'باكستان', 'Pakistan', 33.5651, 73.0169, KA, 'PK', HANAFI),
    c('peshawar', 'بيشاور', 'Peshawar', 'باكستان', 'Pakistan', 34.0151, 71.5249, KA, 'PK', HANAFI),
    // Bangladesh
    c('dhaka', 'دكا', 'Dhaka', 'بنغلاديش', 'Bangladesh', 23.8103, 90.4125, KA, 'BD', HANAFI),
    c('chittagong', 'شيتاغونغ', 'Chittagong', 'بنغلاديش', 'Bangladesh', 22.3569, 91.7832, KA, 'BD', HANAFI),
    // Sri Lanka & Maldives (Shafi'i, as are Kerala and Tamil Nadu above)
    c('colombo', 'كولمبو', 'Colombo', 'سريلانكا', 'Sri Lanka', 6.9271, 79.8612, KA, 'LK'),
    c('male', 'ماليه', 'Malé', 'المالديف', 'Maldives', 4.1755, 73.5093, MWL, 'MV'),
    // Southeast Asia. Indonesia, Singapore and Brunei use 20°/18°. Malaysia (JAKIM) moved Subuh to 18° in 2020;
    // Moon Sighting Committee comes within 2 minutes of e-solat for Kuala Lumpur (upstream's note, 2026-10-22).
    // Indonesia (Afnon 0.7: the province capitals and the big cities, largest first), each in its own zone: ID
    // Western (WIB, +7: Sumatra, Java, West and Central Kalimantan), IDC Central (WITA, +8: Bali, Nusa Tenggara,
    // South, East and North Kalimantan, Sulawesi), IDE Eastern (WIT, +9: Maluku, Papua).
    c('jakarta', 'جاكرتا', 'Jakarta', 'إندونيسيا', 'Indonesia', -6.2088, 106.8456, SGP, 'ID'),
    c('surabaya', 'سورابايا', 'Surabaya', 'إندونيسيا', 'Indonesia', -7.2575, 112.7521, SGP, 'ID'),
    c('bekasi', 'بيكاسي', 'Bekasi', 'إندونيسيا', 'Indonesia', -6.2383, 106.9756, SGP, 'ID'),
    c('bandung', 'باندونغ', 'Bandung', 'إندونيسيا', 'Indonesia', -6.9175, 107.6191, SGP, 'ID'),
    c('medan', 'ميدان', 'Medan', 'إندونيسيا', 'Indonesia', 3.5952, 98.6722, SGP, 'ID'),
    c('depok', 'ديبوك', 'Depok', 'إندونيسيا', 'Indonesia', -6.4025, 106.7942, SGP, 'ID'),
    c('tangerang', 'تانغيرانغ', 'Tangerang', 'إندونيسيا', 'Indonesia', -6.1783, 106.6319, SGP, 'ID'),
    c('palembang', 'باليمبانغ', 'Palembang', 'إندونيسيا', 'Indonesia', -2.9761, 104.7754, SGP, 'ID'),
    c('semarang', 'سمارانغ', 'Semarang', 'إندونيسيا', 'Indonesia', -6.9667, 110.4167, SGP, 'ID'),
    c('makassar', 'مكاسر', 'Makassar', 'إندونيسيا', 'Indonesia', -5.1477, 119.4327, SGP, 'IDC'),
    c('tangsel', 'جنوب تانغيرانغ', 'Tangerang Selatan', 'إندونيسيا', 'Indonesia', -6.2886, 106.7179, SGP, 'ID'),
    c('batam', 'باتام', 'Batam', 'إندونيسيا', 'Indonesia', 1.0456, 104.0305, SGP, 'ID'),
    c('bogor', 'بوغور', 'Bogor', 'إندونيسيا', 'Indonesia', -6.5950, 106.8166, SGP, 'ID'),
    c('pekanbaru', 'بيكانبارو', 'Pekanbaru', 'إندونيسيا', 'Indonesia', 0.5071, 101.4478, SGP, 'ID'),
    c('bandarlampung', 'باندار لامبونغ', 'Bandar Lampung', 'إندونيسيا', 'Indonesia', -5.4292, 105.2610, SGP, 'ID'),
    c('padang', 'بادانغ', 'Padang', 'إندونيسيا', 'Indonesia', -0.9471, 100.4172, SGP, 'ID'),
    c('malang', 'مالانغ', 'Malang', 'إندونيسيا', 'Indonesia', -7.9666, 112.6326, SGP, 'ID'),
    c('samarinda', 'ساماريندا', 'Samarinda', 'إندونيسيا', 'Indonesia', -0.5022, 117.1536, SGP, 'IDC'),
    c('denpasar', 'دينباسار', 'Denpasar', 'إندونيسيا', 'Indonesia', -8.6705, 115.2126, SGP, 'IDC'),
    c('banjarmasin', 'بانجارماسين', 'Banjarmasin', 'إندونيسيا', 'Indonesia', -3.3186, 114.5944, SGP, 'IDC'),
    c('serang', 'سيرانغ', 'Serang', 'إندونيسيا', 'Indonesia', -6.1200, 106.1503, SGP, 'ID'),
    c('pontianak', 'بونتياناك', 'Pontianak', 'إندونيسيا', 'Indonesia', -0.0263, 109.3425, SGP, 'ID'),
    c('balikpapan', 'باليكبابان', 'Balikpapan', 'إندونيسيا', 'Indonesia', -1.2379, 116.8529, SGP, 'IDC'),
    c('jambi', 'جامبي', 'Jambi', 'إندونيسيا', 'Indonesia', -1.6101, 103.6131, SGP, 'ID'),
    c('surakarta', 'سوراكارتا', 'Surakarta', 'إندونيسيا', 'Indonesia', -7.5755, 110.8243, SGP, 'ID'),
    c('manado', 'مانادو', 'Manado', 'إندونيسيا', 'Indonesia', 1.4748, 124.8421, SGP, 'IDC'),
    c('kupang', 'كوبانغ', 'Kupang', 'إندونيسيا', 'Indonesia', -10.1772, 123.6070, SGP, 'IDC'),
    c('mataram', 'ماتارام', 'Mataram', 'إندونيسيا', 'Indonesia', -8.5833, 116.1167, SGP, 'IDC'),
    c('yogyakarta', 'يوغياكارتا', 'Yogyakarta', 'إندونيسيا', 'Indonesia', -7.7956, 110.3695, SGP, 'ID'),
    c('jayapura', 'جايابورا', 'Jayapura', 'إندونيسيا', 'Indonesia', -2.5337, 140.7181, SGP, 'IDE'),
    c('bengkulu', 'بنغكولو', 'Bengkulu', 'إندونيسيا', 'Indonesia', -3.8004, 102.2655, SGP, 'ID'),
    c('palu', 'بالو', 'Palu', 'إندونيسيا', 'Indonesia', -0.8917, 119.8707, SGP, 'IDC'),
    c('ambon', 'أمبون', 'Ambon', 'إندونيسيا', 'Indonesia', -3.6954, 128.1814, SGP, 'IDE'),
    c('kendari', 'كنداري', 'Kendari', 'إندونيسيا', 'Indonesia', -3.9985, 122.5130, SGP, 'IDC'),
    c('cirebon', 'تشيريبون', 'Cirebon', 'إندونيسيا', 'Indonesia', -6.7320, 108.5523, SGP, 'ID'),
    c('bandaaceh', 'باندا آتشيه', 'Banda Aceh', 'إندونيسيا', 'Indonesia', 5.5483, 95.3238, SGP, 'ID'),
    c('pangkalpinang', 'بانغكال بينانغ', 'Pangkal Pinang', 'إندونيسيا', 'Indonesia', -2.1316, 106.1169, SGP, 'ID'),
    c('tanjungpinang', 'تانجونغ بينانغ', 'Tanjung Pinang', 'إندونيسيا', 'Indonesia', 0.9186, 104.4554, SGP, 'ID'),
    c('sorong', 'سورونغ', 'Sorong', 'إندونيسيا', 'Indonesia', -0.8762, 131.2558, SGP, 'IDE'),
    c('palangkaraya', 'بالانغكا رايا', 'Palangka Raya', 'إندونيسيا', 'Indonesia', -2.2136, 113.9108, SGP, 'ID'),
    c('gorontalo', 'غورونتالو', 'Gorontalo', 'إندونيسيا', 'Indonesia', 0.5435, 123.0568, SGP, 'IDC'),
    c('ternate', 'تيرناتي', 'Ternate', 'إندونيسيا', 'Indonesia', 0.7893, 127.3842, SGP, 'IDE'),
    c('tarakan', 'تاراكان', 'Tarakan', 'إندونيسيا', 'Indonesia', 3.3000, 117.6333, SGP, 'IDC'),
    c('mamuju', 'ماموجو', 'Mamuju', 'إندونيسيا', 'Indonesia', -2.6748, 118.8886, SGP, 'IDC'),
    c('manokwari', 'مانوكواري', 'Manokwari', 'إندونيسيا', 'Indonesia', -0.8615, 134.0620, SGP, 'IDE'),
    c('merauke', 'ميراوكي', 'Merauke', 'إندونيسيا', 'Indonesia', -8.4932, 140.4018, SGP, 'IDE'),
    c('nabire', 'نابيري', 'Nabire', 'إندونيسيا', 'Indonesia', -3.3667, 135.4833, SGP, 'IDE'),
    c('wamena', 'وامينا', 'Wamena', 'إندونيسيا', 'Indonesia', -4.0956, 138.9481, SGP, 'IDE'),
    c('kualalumpur', 'كوالالمبور', 'Kuala Lumpur', 'ماليزيا', 'Malaysia', 3.1390, 101.6869, MSC, 'MY'),
    c('penang', 'بينانغ', 'Penang', 'ماليزيا', 'Malaysia', 5.4164, 100.3327, MSC, 'MY'),
    c('singapore', 'سنغافورة', 'Singapore', 'سنغافورة', 'Singapore', 1.3521, 103.8198, SGP, 'SG'),
    c('brunei', 'بندر سري بكاوان', 'Bandar Seri Begawan', 'بروناي', 'Brunei', 4.9031, 114.9398, SGP, 'BN'),
    c('bangkok', 'بانكوك', 'Bangkok', 'تايلاند', 'Thailand', 13.7563, 100.5018, SGP, 'TH'),
    // East Asia
    c('tokyo', 'طوكيو', 'Tokyo', 'اليابان', 'Japan', 35.6762, 139.6503, MWL, 'JP'),
    c('seoul', 'سيول', 'Seoul', 'كوريا الجنوبية', 'South Korea', 37.5665, 126.9780, MWL, 'KR'),
    // Turkey: Diyanet's angles are MWL's; its safety minutes (temkin) aren't added, so Dhuhr, Asr and Maghrib come
    // 4 to 8 minutes before the mosques' (upstream's note).
    c('istanbul', 'إسطنبول', 'Istanbul', 'تركيا', 'Turkey', 41.0082, 28.9784, MWL, 'TR'),
    c('ankara', 'أنقرة', 'Ankara', 'تركيا', 'Turkey', 39.9334, 32.8597, MWL, 'TR'),
    // Europe
    c('london', 'لندن', 'London', 'المملكة المتحدة', 'United Kingdom', 51.5074, -0.1278, MWL, 'GB'),
    c('birmingham', 'برمنغهام', 'Birmingham', 'المملكة المتحدة', 'United Kingdom', 52.4862, -1.8904, MWL, 'GB'),
    c('manchester', 'مانشستر', 'Manchester', 'المملكة المتحدة', 'United Kingdom', 53.4808, -2.2426, MWL, 'GB'),
    c('paris', 'باريس', 'Paris', 'فرنسا', 'France', 48.8566, 2.3522, MWL, 'CE'),
    c('berlin', 'برلين', 'Berlin', 'ألمانيا', 'Germany', 52.5200, 13.4050, MWL, 'CE'),
    c('frankfurt', 'فرانكفورت', 'Frankfurt', 'ألمانيا', 'Germany', 50.1109, 8.6821, MWL, 'CE'),
    c('amsterdam', 'أمستردام', 'Amsterdam', 'هولندا', 'Netherlands', 52.3676, 4.9041, MWL, 'CE'),
    c('brussels', 'بروكسل', 'Brussels', 'بلجيكا', 'Belgium', 50.8503, 4.3517, MWL, 'CE'),
    c('vienna', 'فيينا', 'Vienna', 'النمسا', 'Austria', 48.2082, 16.3738, MWL, 'CE'),
    c('zurich', 'زيورخ', 'Zurich', 'سويسرا', 'Switzerland', 47.3769, 8.5417, MWL, 'CE'),
    c('rome', 'روما', 'Rome', 'إيطاليا', 'Italy', 41.9028, 12.4964, MWL, 'CE'),
    c('madrid', 'مدريد', 'Madrid', 'إسبانيا', 'Spain', 40.4168, -3.7038, MWL, 'CE'),
    c('sarajevo', 'سراييفو', 'Sarajevo', 'البوسنة والهرسك', 'Bosnia and Herzegovina', 43.8563, 18.4131, MWL, 'CE'),
    c('copenhagen', 'كوبنهاغن', 'Copenhagen', 'الدنمارك', 'Denmark', 55.6761, 12.5683, MWL, 'CE'),
    // The rest of the Nordic countries (issue #1), south of the Arctic Circle: beyond it the sun does not set in June.
    c('aarhus', 'آرهوس', 'Aarhus', 'الدنمارك', 'Denmark', 56.1629, 10.2039, MWL, 'CE'),
    c('odense', 'أودنسه', 'Odense', 'الدنمارك', 'Denmark', 55.4038, 10.4024, MWL, 'CE'),
    c('aalborg', 'ألبورغ', 'Aalborg', 'الدنمارك', 'Denmark', 57.0488, 9.9217, MWL, 'CE'),
    c('stockholm', 'ستوكهولم', 'Stockholm', 'السويد', 'Sweden', 59.3293, 18.0686, MWL, 'CE'),
    c('gothenburg', 'غوتنبرغ', 'Gothenburg', 'السويد', 'Sweden', 57.7089, 11.9746, MWL, 'CE'),
    c('malmo', 'مالمو', 'Malmö', 'السويد', 'Sweden', 55.6050, 13.0038, MWL, 'CE'),
    c('uppsala', 'أوبسالا', 'Uppsala', 'السويد', 'Sweden', 59.8586, 17.6389, MWL, 'CE'),
    c('oslo', 'أوسلو', 'Oslo', 'النرويج', 'Norway', 59.9139, 10.7522, MWL, 'CE'),
    c('bergen', 'بيرغن', 'Bergen', 'النرويج', 'Norway', 60.3913, 5.3221, MWL, 'CE'),
    c('trondheim', 'تروندهايم', 'Trondheim', 'النرويج', 'Norway', 63.4305, 10.3951, MWL, 'CE'),
    c('stavanger', 'ستافانغر', 'Stavanger', 'النرويج', 'Norway', 58.9700, 5.7331, MWL, 'CE'),
    c('helsinki', 'هلسنكي', 'Helsinki', 'فنلندا', 'Finland', 60.1699, 24.9384, MWL, 'FI'),
    c('tampere', 'تامبيره', 'Tampere', 'فنلندا', 'Finland', 61.4978, 23.7610, MWL, 'FI'),
    c('turku', 'توركو', 'Turku', 'فنلندا', 'Finland', 60.4518, 22.2666, MWL, 'FI'),
    c('reykjavik', 'ريكيافيك', 'Reykjavik', 'آيسلندا', 'Iceland', 64.1466, -21.9426, MWL, 'IS'),
    // Africa
    c('nairobi', 'نيروبي', 'Nairobi', 'كينيا', 'Kenya', -1.2921, 36.8219, MWL, 'KE'),
    c('lagos', 'لاغوس', 'Lagos', 'نيجيريا', 'Nigeria', 6.5244, 3.3792, MWL, 'NG'),
    c('johannesburg', 'جوهانسبرغ', 'Johannesburg', 'جنوب أفريقيا', 'South Africa', -26.2041, 28.0473, MWL, 'ZA'),
    // Oceania
    c('sydney', 'سيدني', 'Sydney', 'أستراليا', 'Australia', -33.8688, 151.2093, MWL, 'AU'),
    c('melbourne', 'ملبورن', 'Melbourne', 'أستراليا', 'Australia', -37.8136, 144.9631, MWL, 'AU'),
    c('auckland', 'أوكلاند', 'Auckland', 'نيوزيلندا', 'New Zealand', -36.8485, 174.7633, MWL, 'NZ')
  ];

  /**
   * Location's first step: each region's countries (English names, as in CITIES), in the order of Text.regions.
   * Every country in CITIES must be in exactly one region, or its cities can't be picked (Prefs.REGIONS).
   */
  var REGIONS = [
    ['Egypt', 'Saudi Arabia', 'UAE', 'Kuwait', 'Qatar', 'Jordan', 'Palestine', 'Lebanon', 'Syria', 'Iraq', 'Bahrain',
      'Oman', 'Yemen', 'Morocco'],
    ['India', 'Pakistan', 'Bangladesh', 'Sri Lanka', 'Maldives', 'Indonesia', 'Malaysia', 'Singapore', 'Brunei',
      'Thailand', 'Japan', 'South Korea', 'Turkey'],
    ['United Kingdom', 'France', 'Germany', 'Netherlands', 'Belgium', 'Austria', 'Switzerland', 'Italy', 'Spain',
      'Bosnia and Herzegovina', 'Denmark', 'Sweden', 'Norway', 'Finland', 'Iceland'],
    ['United States', 'Canada'],
    ['Kenya', 'Nigeria', 'South Africa'],
    ['Australia', 'New Zealand']
  ];

  /** The region (index into REGIONS) a city's country is in; -1 if it is in none. */
  function region(city) {
    for (var r = 0; r < REGIONS.length; r++) if (REGIONS[r].indexOf(city.countryEn) >= 0) return r;
    return -1;
  }

  function cityById(id) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === id) return CITIES[i];
    return CITIES[0];
  }

  // ---------------------------------------------------------------- local time

  /**
   * Standard offset in minutes and the summer-time rule, as of 2026: a country's code, or for the United States
   * and Canada the zone's (ET, CT, PT), and CE for the Central European countries. Written out rather than taken
   * from the engines' time-zone data: Chromium 68 and Node 8 predate Egypt's return to summer time (2023) and
   * Jordan's and Syria's move to +3 all year (2022). In 2026 (IANA tzdb 2026b to 2026f) British Columbia stayed on
   * -7, Alberta on -6 and Manitoba on -5 all year, and Morocco went back to GMT (decree 2.26.530, 20 September).
   */
  var ZONES = {
    EG: { std: 120, dst: 'egypt' }, SA: { std: 180 }, AE: { std: 240 }, KW: { std: 180 }, QA: { std: 180 },
    JO: { std: 180 }, PS: { std: 120, dst: 'palestine' }, LB: { std: 120, dst: 'lebanon' }, SY: { std: 180 },
    IQ: { std: 180 }, BH: { std: 180 }, OM: { std: 240 }, YE: { std: 180 },
    ET: { std: -300, dst: 'us' }, CT: { std: -360, dst: 'us' }, PT: { std: -480, dst: 'us' },
    AT: { std: -240, dst: 'us' }, MB: { std: -300 }, AB: { std: -360 }, BC: { std: -420 }, MA: { std: 0 },
    IN: { std: 330 }, PK: { std: 300 }, BD: { std: 360 }, LK: { std: 330 }, MV: { std: 300 }, ID: { std: 420 },
    IDC: { std: 480 }, IDE: { std: 540 },
    MY: { std: 480 }, SG: { std: 480 }, BN: { std: 480 }, TH: { std: 420 }, JP: { std: 540 }, KR: { std: 540 },
    TR: { std: 180 }, GB: { std: 0, dst: 'eu' }, CE: { std: 60, dst: 'eu' }, FI: { std: 120, dst: 'eu' }, IS: { std: 0 }, KE: { std: 180 }, NG: { std: 60 },
    ZA: { std: 120 }, AU: { std: 600, dst: 'australia' }, NZ: { std: 720, dst: 'newzealand' }
  };

  /** UTC ms of day `day` (1-based) of month `m` (0-based) in year y at the given UTC hour. */
  function utcAt(y, m, day, hour) { return Date.UTC(y, m, day, hour); }

  /** Day of month of the last given weekday (0 Sunday … 6 Saturday) of a month. */
  function lastWeekday(y, m, weekday) {
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    var wd = new Date(Date.UTC(y, m, last)).getUTCDay();
    return last - ((wd - weekday + 7) % 7);
  }

  /** Day of month of the first given weekday of a month. */
  function firstWeekday(y, m, weekday) {
    return 1 + ((weekday - new Date(Date.UTC(y, m, 1)).getUTCDay() + 7) % 7);
  }

  /** The last Saturday on or before the 30th. */
  function saturdayOnOrBefore30(y, m) {
    var wd = new Date(Date.UTC(y, m, 30)).getUTCDay();
    return 30 - ((wd - 6 + 7) % 7);
  }

  /**
   * Summer time [start, end) as UTC ms for a rule and year; std is the zone's standard offset in minutes. In the
   * southern rules the start (spring, October) comes after the end (autumn, April) of the same year.
   */
  function dstRange(rule, y, std) {
    var s = std * 60000, d = s + 3600000;
    if (rule === 'us') {
      // Second Sunday of March 02:00 (standard) to the first Sunday of November 02:00 (summer).
      return [utcAt(y, 2, firstWeekday(y, 2, 0) + 7, 2) - s, utcAt(y, 10, firstWeekday(y, 10, 0), 2) - d];
    }
    if (rule === 'eu') {
      // Last Sunday of March to the last Sunday of October, both 01:00 UTC.
      return [utcAt(y, 2, lastWeekday(y, 2, 0), 1), utcAt(y, 9, lastWeekday(y, 9, 0), 1)];
    }
    if (rule === 'australia') {
      // First Sunday of October 02:00 (standard); ends the first Sunday of April 03:00 (summer).
      return [utcAt(y, 9, firstWeekday(y, 9, 0), 2) - s, utcAt(y, 3, firstWeekday(y, 3, 0), 3) - d];
    }
    if (rule === 'newzealand') {
      // Last Sunday of September 02:00 (standard); ends the first Sunday of April 03:00 (summer).
      return [utcAt(y, 8, lastWeekday(y, 8, 0), 2) - s, utcAt(y, 3, firstWeekday(y, 3, 0), 3) - d];
    }
    if (rule === 'egypt') {
      // Last Friday of April 00:00 (+2) to the end of the last Thursday of October (24:00, +3).
      return [utcAt(y, 3, lastWeekday(y, 3, 5), 0) - 2 * 3600000, utcAt(y, 9, lastWeekday(y, 9, 4) + 1, 0) - 3 * 3600000];
    }
    if (rule === 'lebanon') {
      // Last Sunday of March 00:00 (+2) to the last Sunday of October 00:00 (+3).
      return [utcAt(y, 2, lastWeekday(y, 2, 0), 0) - 2 * 3600000, utcAt(y, 9, lastWeekday(y, 9, 0), 0) - 3 * 3600000];
    }
    // Palestine: the Saturday on or before 30 March 02:00 (+2) to the Saturday on or before 30 October 02:00 (+3).
    return [utcAt(y, 2, saturdayOnOrBefore30(y, 2), 2) - 2 * 3600000, utcAt(y, 9, saturdayOnOrBefore30(y, 9), 2) - 3 * 3600000];
  }

  /** Minutes east of UTC for a zone code at a moment. */
  function zoneOffset(zone, ms) {
    var z = ZONES[zone] || ZONES.EG;
    if (!z.dst) return z.std;
    var r = dstRange(z.dst, new Date(ms).getUTCFullYear(), z.std);
    // A southern summer runs over the new year: from this year's start, or until this year's end.
    var summer = r[0] < r[1] ? ms >= r[0] && ms < r[1] : ms >= r[0] || ms < r[1];
    return summer ? z.std + 60 : z.std;
  }

  /** The engine's time zone name, '' when it has none to tell. */
  function deviceZoneName() {
    try { return new Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  }

  /**
   * Whether the engine runs in a real local time zone. This LG's own zone was UTC ("Etc/GMT-0") until it was set,
   * and then the page and the service saw UTC too.
   */
  function deviceHasZone() {
    var name = deviceZoneName();
    if (name && /^(Etc\/)?(UTC|UCT|GMT|Universal|Zulu|Greenwich)([-+]?0)?$/i.test(name)) return false;
    if (name) return true;
    return new Date().getTimezoneOffset() !== 0 || new Date(Date.UTC(new Date().getUTCFullYear(), 6, 1)).getTimezoneOffset() !== 0;
  }

  /** The IANA zones of the cities' zones (Jerusalem as Palestine, as the city list has it). */
  var IANA = {
    'Africa/Cairo': 'EG', 'Egypt': 'EG', 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Kuwait': 'KW', 'Asia/Qatar': 'QA',
    'Asia/Amman': 'JO', 'Asia/Hebron': 'PS', 'Asia/Gaza': 'PS', 'Asia/Jerusalem': 'PS', 'Asia/Tel_Aviv': 'PS',
    'Israel': 'PS', 'Asia/Beirut': 'LB', 'Asia/Damascus': 'SY', 'Asia/Baghdad': 'IQ', 'Asia/Bahrain': 'BH',
    'Asia/Muscat': 'OM', 'Asia/Aden': 'YE',
    'America/New_York': 'ET', 'US/Eastern': 'ET', 'America/Toronto': 'ET', 'Canada/Eastern': 'ET',
    'America/Chicago': 'CT', 'US/Central': 'CT', 'America/Los_Angeles': 'PT', 'US/Pacific': 'PT',
    'America/Montreal': 'ET', 'America/Halifax': 'AT', 'America/Winnipeg': 'MB', 'America/Edmonton': 'AB',
    'America/Vancouver': 'BC', 'Africa/Casablanca': 'MA', 'Africa/El_Aaiun': 'MA', 'Europe/Copenhagen': 'CE',
    'Europe/Stockholm': 'CE', 'Europe/Oslo': 'CE', 'Europe/Helsinki': 'FI', 'Atlantic/Reykjavik': 'IS',
    'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD', 'Asia/Dacca': 'BD',
    'Asia/Colombo': 'LK', 'Indian/Maldives': 'MV', 'Asia/Jakarta': 'ID', 'Asia/Pontianak': 'ID',
    'Asia/Makassar': 'IDC', 'Asia/Ujung_Pandang': 'IDC', 'Asia/Jayapura': 'IDE', 'Asia/Kuala_Lumpur': 'MY',
    'Asia/Singapore': 'SG', 'Singapore': 'SG', 'Asia/Brunei': 'BN', 'Asia/Bangkok': 'TH', 'Asia/Tokyo': 'JP',
    'Japan': 'JP', 'Asia/Seoul': 'KR', 'Europe/Istanbul': 'TR', 'Asia/Istanbul': 'TR', 'Turkey': 'TR',
    'Europe/London': 'GB', 'Europe/Paris': 'CE', 'Europe/Berlin': 'CE', 'Europe/Amsterdam': 'CE',
    'Europe/Brussels': 'CE', 'Europe/Vienna': 'CE', 'Europe/Zurich': 'CE', 'Europe/Rome': 'CE', 'Europe/Madrid': 'CE',
    'Europe/Sarajevo': 'CE', 'Africa/Nairobi': 'KE', 'Africa/Lagos': 'NG', 'Africa/Johannesburg': 'ZA',
    'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Pacific/Auckland': 'NZ'
  };

  /**
   * The clock for a city on this device: the city's own rules (ZONES, current to 2026), whatever the TV says. This
   * LG first had no zone (UTC), then a fixed "GMT+3:00" (LG lists no zone for Palestine), which won't move to +2 in
   * the winter; a named zone can be years old in Chromium 68, Node 8 and the firmware. Only a TV set to a named
   * zone of another country keeps its own, as Android does: then the viewer lives by the clock the TV shows.
   * Every time is a UTC moment shifted by the chosen offset, so the TV's own offset is never added twice.
   */
  function clockFor(city) {
    var name = deviceZoneName();
    var named = /^[A-Za-z]+\/[A-Za-z_\-]+(\/[A-Za-z_\-]+)?$/.test(name) && !/^Etc\//.test(name);
    var other = named && deviceHasZone() && IANA[name] !== city.zone;
    return new Clock(city, other);
  }

  /**
   * A clock for a city: the TV's own time zone when it has one; when the TV says UTC (no zone set), the city's.
   * Its wall() gives the local wall time of a moment as UTC fields of a shifted Date.
   */
  function Clock(city, device) {
    this.city = city;
    // true (or a non-zero offset, as older callers pass): the device's own zone; else the city's.
    this.useDevice = device === true || (typeof device === 'number' && device !== 0);
  }
  Clock.prototype.offset = function (ms) {
    if (this.useDevice) return -new Date(ms).getTimezoneOffset();
    return zoneOffset(this.city.zone, ms);
  };
  /** A Date whose UTC fields are the local wall time of ms. */
  Clock.prototype.wall = function (ms) {
    return new Date(ms + this.offset(ms) * 60000);
  };
  /** UTC ms of local midnight that starts the local day containing ms, plus `days`. */
  Clock.prototype.dayStart = function (ms, days) {
    var w = this.wall(ms);
    var guess = Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + (days || 0));
    return guess - this.offset(guess) * 60000;
  };

  // ---------------------------------------------------------------- calculation

  function params(method, madhab) {
    var p;
    if (method === 'OMAN_AWQAF') {
      // Oman's Ministry of Awqaf publishes no parameters; these were fitted to its own timetable
      // (mara.gov.om/arabic/calendar_page1.asp): every prayer within about two minutes across 2026.
      p = new adhan.CalculationParameters('Other', 18, 18);
      p.methodAdjustments = { fajr: 0, sunrise: 0, dhuhr: 5, asr: 5, maghrib: 5, isha: 0 };
    } else if (method === 'MOROCCO_HABOUS') {
      // These only describe it, and stand in where the sun doesn't reach the angles: its times are habous()'s.
      p = new adhan.CalculationParameters('Other', 19, 17);
      p.methodAdjustments = { fajr: 0, sunrise: 0, dhuhr: 5, asr: 0, maghrib: 0, isha: 0 };
    } else p = adhan.CalculationMethod[JS_NAME[method] || JS_NAME.EGYPTIAN]();
    p.madhab = madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
    // adhan-java 1.2.1 rounds every method to the nearest minute (adhan-js rounds Singapore up).
    p.rounding = adhan.Rounding.Nearest;
    return p;
  }

  // ---------------------------------------------------------------- Morocco (Afnon's Habous.java)

  /**
   * Arc minutes below the horizon at sunrise and at Maghrib, per Moroccan city: the ministry gives each its own, lower
   * in the Atlas than on the coast. Fitted by Afnon to its October 2026 table at the points in CITIES.
   */
  var HORIZON = {
    rabat: [86, 97], casablanca: [92, 104], fes: [105, 115], tangier: [98, 109], marrakech: [112, 122],
    meknes: [111, 121], oujda: [117, 124], kenitra: [93, 104], agadir: [99, 110], tetouan: [109, 118],
    safi: [88, 100], mohammedia: [84, 96], khouribga: [121, 129], eljadida: [84, 96], benimellal: [131, 138],
    nador: [92, 103], taza: [122, 129], settat: [104, 114], berrechid: [95, 106], khemisset: [106, 116],
    guelmim: [115, 125], laayoune: [85, 99], berkane: [92, 103], taroudant: [99, 109], ksarelkebir: [88, 100],
    larache: [84, 95], sidislimane: [85, 95], khenifra: [126, 132], errachidia: [126, 132], sidikacem: [105, 115],
    tiznit: [99, 110], ouarzazate: [133, 137], dakhla: [89, 104], essaouira: [86, 99], alhoceima: [92, 102],
    ouazzane: [116, 124], tantan: [99, 111], sefrou: [126, 132], tinghir: [140, 143], midelt: [143, 145],
    azrou: [137, 141], chefchaouen: [130, 135], ifrane: [139, 143], zagora: [120, 127]
  };
  /** Seconds the ministry's current tables put Asr and Isha after the rules below. */
  var ASR_LATER = 12, ISHA_LATER = 3;
  var RAD = Math.PI / 180;
  function sin(d) { return Math.sin(d * RAD); }
  function cos(d) { return Math.cos(d * RAD); }
  function unwind(a) { return a - 360 * Math.floor(a / 360); }
  /** The sun at a Julian day: declination, right ascension, apparent sidereal time (Meeus, as adhan-js has them). */
  function sunAt(jd) {
    var T = (jd - 2451545) / 36525;
    var L0 = unwind(280.4664567 + 36000.76983 * T + 0.0003032 * T * T);
    var Lp = unwind(218.3165 + 481267.8813 * T);
    var node = unwind(125.04452 - 1934.136261 * T + 0.0020708 * T * T + T * T * T / 450000);
    var M = unwind(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
    var center = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) +
      0.000289 * sin(3 * M);
    var omega = 125.04 - 1934.136 * T;
    var lambda = unwind(L0 + center - 0.00569 - 0.00478 * sin(omega));
    var e0 = 23.439291 - 0.013004167 * T - 0.0000001639 * T * T + 0.0000005036 * T * T * T;
    var e = e0 + 0.00256 * cos(omega);
    var dPsi = -17.2 / 3600 * sin(node) - 1.32 / 3600 * sin(2 * L0) - 0.23 / 3600 * sin(2 * Lp) + 0.21 / 3600 * sin(2 * node);
    var dEps = 9.2 / 3600 * cos(node) + 0.57 / 3600 * cos(2 * L0) + 0.1 / 3600 * cos(2 * Lp) - 0.09 / 3600 * cos(2 * node);
    var theta = unwind(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - T * T * T / 38710000);
    return {
      dec: Math.asin(sin(e) * sin(lambda)) / RAD,
      ra: unwind(Math.atan2(cos(e) * sin(lambda), cos(lambda)) / RAD),
      sidereal: theta + dPsi * cos(e0 + dEps)
    };
  }
  /** Transit, and the hour (UTC) the sun stands at an altitude before or after it, for a calendar day. */
  function solarDay(lat, lng, y, m, d) {
    var jd = Date.UTC(y, m, d) / 86400000 + 2440587.5;
    var a = sunAt(jd - 1), b = sunAt(jd), c = sunAt(jd + 1);
    function between(y2, y1, y3, n, angles) {
      var p = y2 - y1, q = y3 - y2;
      if (angles) { p = unwind(p); q = unwind(q); }
      return y2 + n / 2 * (p + q + n * (q - p));
    }
    function hourAngleAt(n) { return unwind(b.sidereal + 360.985647 * n) + lng - unwind(between(b.ra, a.ra, c.ra, n, true)); }
    var m0 = (b.ra - lng - b.sidereal) / 360;
    m0 -= Math.floor(m0);
    var H = hourAngleAt(m0);
    H -= 360 * Math.round(H / 360);
    return {
      jd: jd, transit: (m0 - H / 360) * 24,
      hourAngle: function (altitude, after) {
        var h0 = Math.acos((sin(altitude) - sin(lat) * sin(b.dec)) / (cos(lat) * cos(b.dec))) / RAD;
        var n = after ? m0 + h0 / 360 : m0 - h0 / 360, at = hourAngleAt(n), dec = between(b.dec, a.dec, c.dec, n);
        var h = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(at)) / RAD;
        return (n + (h - altitude) / (360 * cos(dec) * cos(lat) * sin(at))) * 24;
      }
    };
  }
  /**
   * Morocco's Ministry of Habous, whose rules Afnon recovered from its published tables (98.8% of October 2026's times
   * on the minute, the rest one off): Fajr 19° with its seconds dropped; sunrise and Maghrib at the city's horizon;
   * Dhuhr transit + 5 min; Asr with the sun's declination at Asr itself; Isha 17°; all but Fajr rounded. UTC ms, or
   * null where the sun doesn't reach those angles.
   */
  function habous(lat, lng, y, m, d, hanafi, horizon) {
    var s = solarDay(lat, lng, y, m, d), h = s.transit + 3;
    for (var i = 0; i < 3; i++) {
      var noon = Math.abs(lat - sunAt(s.jd + h / 24).dec);
      h = s.hourAngle(Math.atan(1 / ((hanafi ? 2 : 1) + Math.tan(noon * RAD))) / RAD, true);
    }
    var hours = [s.hourAngle(-19, false), s.hourAngle(-horizon[0] / 60, false), s.transit + 5 / 60, h + ASR_LATER / 3600,
      s.hourAngle(-horizon[1] / 60, true), s.hourAngle(-17, true) + ISHA_LATER / 3600];
    var out = [];
    for (i = 0; i < 6; i++) {
      if (isNaN(hours[i])) return null;
      var ms = Date.UTC(y, m, d) + Math.round(hours[i] * 3600000);
      out.push(Math.floor((i === FAJR ? ms : ms + 30000) / 60000) * 60000);
    }
    return out;
  }

  /**
   * Umm al-Qura's month lengths from 1300 to 1600 AH, as ICU has them: three hex digits a year, one bit a month from
   * Muharram, set for 30 days; UMM_FIRST is 1 Muharram 1300 in days since 1970. Asking Intl took 0.2 ms a date and 40 ms
   * the first time on the TV. tools/hijri-table.js prints this table and checks every day of it against Intl.
   */
  var UMM_FIRST = -31826, UMM_YEAR = 1300, UMM = '5552ab9372b657636cb55aaa95649e95d2ba5b53aab4ba9652e2ad56db5a752f25e8ad16a56ab56b4da9b92b2564ba9b35a6d95d4' +
    'da5d4aa955369752f46e96d46a953525d4bd9ba3b4b69b2aa554ada5d2da6d9eaae94d2ac564aea6d56ad55d4aa9352ba5b53a6b5' +
    'ea9d52d29a554ad56daea6e4ed1da2aaa95a2da5b9bb27646c95552ab4dbaba5b4da9d52aa592d26d8ed2daad5aa5a4b4979372b6' +
    '975d69d52c9592b25b4db9d55d2da5d4aa9554daad3aabd2bc4b89a9552d5adb6a6d4dc9d92aa69562ae56d36ab55aaa94d49d95d' +
    '2ba5b55aad55a9a92e26e55dada6d46a5b27a4d4ad56db5a754f49e92d26a563566b5baab92b2568ba9b55aada5b4da9b52a9a536' +
    '276575af26d46a95552ad4bd9ba574b69b52a9552da5d4daad96b2e95e2ac9692eaad56ad65d4ad1562bc5b53a6b5db2d64d29a55' +
    '4ad96daea6e8ed1da4d4aa6a2da5b9b72b686d16554ab95b2ba5b5da9d52ca694e46e95d4daad5aaaa4d49b9374b6975d6ad52aa5' +
    '94b2ab55bad95d2dc5d92b25555ab55b4ba97a2745593aab4d69d65d2ba5b4aa954ad15d2dd9da5b45a952d25b8b717656db6aaca' +
    'a9652b15b2bb5b6daab94d46a8d52da9d55a755749f13e4aa965566b5baab94';
  /** The year last asked for (its place in the table, first day, next year's first day): the search starts there. */
  var ummY = 0, ummFrom = UMM_FIRST, ummTo = UMM_FIRST + ummDays(0);
  function ummMonths(y) { return parseInt(UMM.substr(y * 3, 3), 16); }
  function ummDays(y) { for (var b = ummMonths(y), n = 348; b; b &= b - 1) n++; return n; }
  /** The date of a day (since 1970) from the table, or null outside it. */
  function ummAlQura(day) {
    while (day < ummFrom) { if (!ummY) return null; ummTo = ummFrom; ummFrom -= ummDays(--ummY); }
    while (day >= ummTo) { if ((ummY + 2) * 3 > UMM.length) return null; ummFrom = ummTo; ummTo += ummDays(++ummY); }
    var b = ummMonths(ummY), d = day - ummFrom, m = 0;
    for (; d >= 29 + (b >> m & 1); m++) d -= 29 + (b >> m & 1);
    return { day: d + 1, month: m, year: UMM_YEAR + ummY };
  }

  var hijriFmt;
  /**
   * The Umm al-Qura date of a calendar day (month 0-based; the day may run past the month's end), as Android's ICU
   * IslamicCalendar gives it: {day, month (0 = Muharram), year}. Outside the table's years the engine's own calendar;
   * where it has none (Node 8's small ICU), the tabular (Kuwaiti) one, at most a day off.
   */
  function hijriOf(y, m, d) {
    var known = ummAlQura(Math.floor(Date.UTC(y, m, d) / 86400000));
    if (known) return known;
    try {
      if (hijriFmt === undefined) hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' });
      if (hijriFmt) {
        var o = {};
        hijriFmt.formatToParts(new Date(Date.UTC(y, m, d, 12))).forEach(function (p) { o[p.type] = parseInt(p.value, 10); });
        if (o.month) return { day: o.day, month: o.month - 1, year: o.year };
      }
    } catch (e) { hijriFmt = null; }
    var jd = Math.floor(Date.UTC(y, m, d) / 86400000) + 2440588;
    var l = jd - 1948440 + 10632, n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var mo = Math.floor((24 * l) / 709);
    return { day: l - Math.floor((709 * mo) / 24), month: mo - 1, year: 30 * n + j - 30 };
  }
  /** The Umm al-Qura month, 1–12. */
  function hijriMonth(y, m, d) {
    return hijriOf(y, m, d).month + 1;
  }

  /**
   * Days until 1 Ramadan in Rajab and Sha'ban (1 on the day before it), else -1; y, m, d is the calendar day whose
   * Hijri date is on screen, with Settings' adjustment, so the two agree (Afnon's PrayerDay.daysToRamadan).
   */
  function daysToRamadan(y, m, d) {
    var month = hijriOf(y, m, d).month;
    if (month !== 6 && month !== 7) return -1;
    for (var n = 1; n < 62; n++) if (hijriOf(y, m, d + n).month === 8) return n;
    return -1;
  }

  // ---------------------------------------------------------------- voluntary fasts (Afnon's Fasts.java)

  /** Kinds; each but Thursday has its switch bit, and Thursday shares Monday's. */
  var WHITE_DAYS = 0, DHUL_HIJJAH = 1, ARAFAH = 2, TASUA = 3, ASHURA = 4, SHAWWAL = 5, MONDAY = 6, THURSDAY = 7;
  var FAST_SWITCHES = 7;
  /** All on, Monday and Thursday too (the user's choice, 2026-11-25; Afnon leaves those two off). */
  var FAST_DEFAULT = 127;
  /** A fast's card comes this long after each prayer's time, so the call and the prayer come first. */
  var FAST_AFTER_PRAYER_MS = 10 * 60000;
  /** The five prayers whose time brings a fast's card (Sunrise is not one). */
  var FAST_PRAYERS = [FAJR, DHUHR, ASR, MAGHRIB, ISHA];
  var MUHARRAM = 0, SHABAN = 7, RAMADAN = 8, SHAWWAL_M = 9, DHU_AL_HIJJAH = 11;

  function on(bits, kind) { return (bits & (1 << kind)) !== 0; }
  /**
   * The fast on this Hijri date (month 0-based) and weekday (0 = Sunday) among the switched-on bits; -1 if none. No
   * reminder for Eid, the Days of Tashriq, Ramadan or the day of doubt.
   */
  function fastKind(month, day, weekday, bits) {
    if (month === RAMADAN) return -1;
    if (month === SHAWWAL_M && day === 1) return -1;
    if (month === DHU_AL_HIJJAH && day >= 10 && day <= 13) return -1;
    if (month === SHABAN && day >= 29) return -1;
    if (month === DHU_AL_HIJJAH && day === 9 && on(bits, ARAFAH)) return ARAFAH;
    if (month === MUHARRAM && day === 10 && on(bits, ASHURA)) return ASHURA;
    // Fasting the 9th with Ashura is the Sunnah, so the Ashura switch brings Tasu'a's evening too.
    if (month === MUHARRAM && day === 9 && (on(bits, TASUA) || on(bits, ASHURA))) return TASUA;
    if (month === DHU_AL_HIJJAH && day <= 8 && on(bits, DHUL_HIJJAH)) return DHUL_HIJJAH;
    // Once, the evening before the first day they can be fasted, not every night of the month.
    if (month === SHAWWAL_M && day === 2 && on(bits, SHAWWAL)) return SHAWWAL;
    if (day >= 13 && day <= 15 && on(bits, WHITE_DAYS)) return WHITE_DAYS;
    if (weekday === 1 && on(bits, MONDAY)) return MONDAY;
    if (weekday === 4 && on(bits, MONDAY)) return THURSDAY;
    return -1;
  }
  /**
   * The latest of the five prayers whose time was FAST_AFTER_PRAYER_MS ago or more (an index), or -1. times are the
   * day's moments; after Isha its Fajr may be tomorrow's, so Isha's slot lasts until midnight.
   */
  function fastSlot(times, nowMs) {
    for (var i = FAST_PRAYERS.length - 1; i >= 0; i--) {
      var p = FAST_PRAYERS[i];
      if (times[p] + FAST_AFTER_PRAYER_MS <= nowMs) return p;
    }
    return -1;
  }
  /**
   * A fast as its card, Home's chip and the dim screen show it: the fast's Hijri date and weekday (0 = Sunday), and
   * whether it is also a Monday or Thursday (one fast, both intentions; whatever that switch says). key is its
   * Hijri date; slotKey the date and the prayer ("eve" for the quiet ones, "today" before its Fajr).
   */
  function fastInfo(kind, h, weekday, slot) {
    var key = h.year + '-' + h.month + '-' + h.day;
    return {
      kind: kind, day: h.day, month: h.month, year: h.year, weekday: weekday,
      also: !fastQuiet(kind) && (weekday === 1 || weekday === 4),
      key: key, slotKey: key + ':' + slot
    };
  }
  /**
   * Afnon's Fasts.next: the fast of the calendar day after this moment's, if its card is due after prayer slot (a
   * fastSlot), or null. Each of the five prayers before its suhoor brings one: Fajr, Dhuhr and Asr of the day
   * before, then Maghrib and Isha of its evening, so the second White Day's start after Fajr of the first. Monday
   * and Thursday are quiet: once, after Maghrib. hijriAdjust is Settings' ±days. moment is that day's Dhuhr: in a
   * northern summer Isha itself can be past midnight, on the next calendar day.
   */
  function fastDue(clock, moment, slot, hijriAdjust, bits) {
    if (slot < 0) return null;
    var w = clock.wall(moment);
    var h = hijriOf(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + 1 + (hijriAdjust | 0));
    var weekday = (w.getUTCDay() + 1) % 7, kind = fastKind(h.month, h.day, weekday, bits);
    if (kind < 0) return null;
    if (fastQuiet(kind)) return slot >= MAGHRIB ? fastInfo(kind, h, weekday, 'eve') : null;
    return fastInfo(kind, h, weekday, String(slot));
  }
  /** Monday and Thursday: a smaller card, with no extra lines. */
  function fastQuiet(kind) { return kind === MONDAY || kind === THURSDAY; }
  /** The row of dots under the title: [how many, which is tomorrow (-1 none)], or null. */
  function fastDots(kind, hijriDay) {
    switch (kind) {
      case WHITE_DAYS: return [3, hijriDay - 13];
      case DHUL_HIJJAH: return [9, hijriDay - 1];
      case ARAFAH: return [9, 8];
      case TASUA: return [2, 0];
      case ASHURA: return [2, 1];
      case SHAWWAL: return [6, -1];
      default: return null;
    }
  }
  /** Each kind's [Hijri day, month], for the test hook. */
  var FAST_SAMPLE = [[13, 6], [3, 11], [9, 11], [9, 0], [10, 0], [2, 9], [20, 1], [23, 1]];

  /** Angles for Text.methodAngles: fajr, isha and the Isha interval in minutes (0 when by angle). */
  function angles(method) {
    var p = params(method, 'shafi');
    // add: the minutes the method adds to Dhuhr, Asr and Maghrib; most add one to Dhuhr alone.
    var a = p.methodAdjustments || {};
    return { fajr: p.fajrAngle, isha: p.ishaAngle, interval: p.ishaInterval,
      add: [a.dhuhr | 0, a.asr | 0, a.maghrib | 0], habous: method === 'MOROCCO_HABOUS',
      // Its Isha is 120 minutes after Maghrib in Ramadan (times).
      ummAlQura: method === 'UMM_AL_QURA' };
  }

  /**
   * The six times (UTC ms) for a local calendar day y, m (0-based), d, as adhan-java's DateComponents does:
   * the calendar day only, whatever the engine's own zone. Whole minutes: where the high-latitude rule sets Fajr
   * or Isha (Manchester in June), adhan-js's rounding keeps half a second. cityId gives Morocco's method its horizon
   * (elsewhere the standard 50').
   */
  function times(lat, lng, method, madhab, y, m, d, adjust, cityId) {
    if (method === 'MOROCCO_HABOUS') {
      var h = habous(lat, lng, y, m, d, madhab === 'hanafi', HORIZON[cityId] || [50, 50]);
      if (h) return h.map(function (x, i) { return x + (adjust ? adjust[i] | 0 : 0) * 60000; });
    }
    var p = params(method, madhab);
    // Minutes to add to each time (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha), to match a mosque's timetable.
    if (adjust) {
      p.adjustments = { fajr: adjust[0] | 0, sunrise: adjust[1] | 0, dhuhr: adjust[2] | 0, asr: adjust[3] | 0,
        maghrib: adjust[4] | 0, isha: adjust[5] | 0 };
    }
    // Umm al-Qura's Isha is 2 hours after Maghrib in Ramadan, not 1½ (as Saudi Arabia's calendar has it, and
    // meypod/al-azan applies it). An evening belongs to the next Hijri day, so this starts with the first night
    // of Ramadan (the first tarawih) and ends before the night of Eid.
    if (method === 'UMM_AL_QURA' && hijriMonth(y, m, d + 1) === 9) p.ishaInterval = 120;
    var co = new adhan.Coordinates(lat, lng);
    // Where summer nights never get dark enough for Fajr's and Isha's angles (above 48°: London, Paris, Berlin…),
    // a seventh of the night after Maghrib and before sunrise, as al-azan does, close to the mosques' timetables;
    // adhan's default, the middle of the night, put both near 1 a.m. Below 48° nothing changes.
    p.highLatitudeRule = adhan.HighLatitudeRule.recommended(co);
    var t = new adhan.PrayerTimes(co, new Date(y, m, d, 12), p);
    return [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map(function (x) {
      return Math.floor(x.getTime() / 60000) * 60000;
    });
  }

  /** The six times for the local day containing ms (+ days), in a clock's zone; s: { method, madhab, adjust }. */
  function timesFor(s, clock, ms, days) {
    var w = clock.wall(clock.dayStart(ms, days || 0) + 12 * 3600000);
    var city = clock.city, method = s.method || city.method;
    var y = w.getUTCFullYear(), m = w.getUTCMonth(), d = w.getUTCDate();
    // The same few days are asked for every minute and on every screen: each is worked out once.
    var key = [city.id, city.lat, city.lng, method, s.madhab, y, m, d, s.adjust].join();
    if (!known[key]) {
      if (++knownCount > 40) { known = {}; knownCount = 1; }
      known[key] = times(city.lat, city.lng, method, s.madhab, y, m, d, s.adjust, city.id);
    }
    return known[key].slice();
  }
  var known = {}, knownCount = 0;

  function qibla(lat, lng) {
    return adhan.Qibla(new adhan.Coordinates(lat, lng));
  }

  /** Whether the moment falls on a Friday in the clock's zone. */
  function isFriday(clock, ms) {
    return clock.wall(ms).getUTCDay() === 5;
  }

  return {
    FAJR: FAJR, SUNRISE: SUNRISE, DHUHR: DHUHR, ASR: ASR, MAGHRIB: MAGHRIB, ISHA: ISHA,
    METHODS: METHODS, CITIES: CITIES, REGIONS: REGIONS, region: region, ZONES: ZONES, cityById: cityById,
    Clock: Clock, zoneOffset: zoneOffset,
    deviceHasZone: deviceHasZone, deviceZoneName: deviceZoneName, clockFor: clockFor,
    times: times, timesFor: timesFor, qibla: qibla, angles: angles, isFriday: isFriday, hijriOf: hijriOf, daysToRamadan: daysToRamadan, solarDay: solarDay,
    WHITE_DAYS: WHITE_DAYS, DHUL_HIJJAH: DHUL_HIJJAH, ARAFAH: ARAFAH, TASUA: TASUA, ASHURA: ASHURA,
    SHAWWAL_FAST: SHAWWAL, MONDAY: MONDAY, THURSDAY: THURSDAY, FAST_SWITCHES: FAST_SWITCHES, FAST_DEFAULT: FAST_DEFAULT,
    FAST_AFTER_PRAYER_MS: FAST_AFTER_PRAYER_MS, FAST_PRAYERS: FAST_PRAYERS, FAST_SAMPLE: FAST_SAMPLE,
    fastKind: fastKind, fastSlot: fastSlot, fastInfo: fastInfo, fastDue: fastDue, fastQuiet: fastQuiet, fastDots: fastDots
  };
});
