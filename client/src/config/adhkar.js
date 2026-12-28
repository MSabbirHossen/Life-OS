// The daily adhkar. Every text and count was checked against the source named beside
// it in SETS. Only adhkar that the scholars listed for that hadith grade sahih or hasan
// are here: some well-known ones (Hasbiyallah 7 times, Raditu billah 3 times) are left
// out because they are graded weak. tests/adhkar.test.mjs compares the texts from the
// Quran, Bukhari and Muslim with the ones in public/verses.

// `ar` is a list: the parts of one dhikr, each on its own line.
export const DHIKR = {
  kursi: {
    name: { en: 'Ayat al-Kursi', bn: 'আয়াতুল কুরসি', ar: 'آية الكرسي' },
    ar: [
      'ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَـٰوَٰتِ وَمَا فِى ٱلْأَرْضِ ۗ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ ۚ وَسِعَ كُرْسِيُّهُ ٱلسَّمَـٰوَٰتِ وَٱلْأَرْضَ ۖ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا ۚ وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ',
    ],
    en: 'Allah: there is no god but Him, the Ever-Living, who sustains everything. Neither drowsiness nor sleep overtakes Him. All that is in the heavens and on the earth is His. No one can plead with Him except by His leave. He knows what is before them and behind them, and they grasp nothing of His knowledge but what He wills. His Kursi spans the heavens and the earth, and keeping them does not tire Him. He is the Most High, the Most Great.',
    bn: 'আল্লাহ, তিনি ছাড়া কোনো ইলাহ নেই, তিনি চিরঞ্জীব, সবকিছুর ধারক। তন্দ্রা বা ঘুম তাঁকে ছোঁয় না। আসমান ও জমিনে যা আছে সবই তাঁর। তাঁর অনুমতি ছাড়া কে তাঁর কাছে সুপারিশ করবে? তাদের সামনে ও পেছনে যা আছে তিনি জানেন, আর তিনি যতটুকু চান তার বাইরে তাঁর জ্ঞানের কিছুই তারা পায় না। তাঁর কুরসি আসমান ও জমিন জুড়ে, এ দুটি রক্ষা করা তাঁকে ক্লান্ত করে না। তিনি সুউচ্চ, মহান।',
  },
  quls: {
    name: { en: 'Al-Ikhlas, Al-Falaq and An-Nas', bn: 'ইখলাস, ফালাক ও নাস', ar: 'الإخلاص والمعوذتان' },
    ar: [
      'قُلْ هُوَ ٱللَّهُ أَحَدٌ ۝ ٱللَّهُ ٱلصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ ٱلنَّفَّـٰثَـٰتِ فِى ٱلْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
      'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ ۝ مَلِكِ ٱلنَّاسِ ۝ إِلَـٰهِ ٱلنَّاسِ ۝ مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ ۝ ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ ۝ مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ',
    ],
    en: 'Read all three surahs, then count one.',
    bn: 'তিনটি সূরাই পড়ুন, তারপর একবার গুনুন।',
  },
  baqarah: {
    name: { en: 'Last two verses of Al-Baqarah', bn: 'সূরা বাকারার শেষ দুই আয়াত', ar: 'خواتيم سورة البقرة' },
    ar: [
      'ءَامَنَ ٱلرَّسُولُ بِمَآ أُنزِلَ إِلَيْهِ مِن رَّبِّهِۦ وَٱلْمُؤْمِنُونَ ۚ كُلٌّ ءَامَنَ بِٱللَّهِ وَمَلَـٰٓئِكَتِهِۦ وَكُتُبِهِۦ وَرُسُلِهِۦ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِّن رُّسُلِهِۦ ۚ وَقَالُوا۟ سَمِعْنَا وَأَطَعْنَا ۖ غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ ٱلْمَصِيرُ ۝ لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَآ إِن نَّسِينَآ أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَآ إِصْرًا كَمَا حَمَلْتَهُۥ عَلَى ٱلَّذِينَ مِن قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِۦ ۖ وَٱعْفُ عَنَّا وَٱغْفِرْ لَنَا وَٱرْحَمْنَآ ۚ أَنتَ مَوْلَىٰنَا فَٱنصُرْنَا عَلَى ٱلْقَوْمِ ٱلْكَـٰفِرِينَ',
    ],
    en: 'The Messenger and the believers believe in what was sent down from their Lord. “We hear and we obey. Forgive us, our Lord.” Allah asks of no soul more than it can bear. “Our Lord, do not hold us to account if we forget or slip. Pardon us, forgive us and have mercy on us.”',
    bn: 'রাসূল ও মুমিনেরা তাঁদের রবের কাছ থেকে যা নাজিল হয়েছে তাতে ঈমান এনেছেন। “আমরা শুনলাম ও মানলাম। হে আমাদের রব, ক্ষমা করুন।” আল্লাহ কাউকে তার সাধ্যের বেশি ভার দেন না। “হে আমাদের রব, ভুলে গেলে বা ভুল করলে আমাদের ধরবেন না। আমাদের মাফ করুন, ক্ষমা করুন, দয়া করুন।”',
  },
  istighfar: {
    name: { en: 'Astaghfirullah', bn: 'আস্তাগফিরুল্লাহ', ar: 'أستغفر الله' },
    ar: [
      'أَسْتَغْفِرُ اللَّهَ',
    ],
    en: 'I ask Allah to forgive me.',
    bn: 'আমি আল্লাহর কাছে ক্ষমা চাই।',
  },
  salam: {
    name: { en: 'Allahumma antas-salam', bn: 'আল্লাহুম্মা আনতাস সালাম', ar: 'اللهم أنت السلام' },
    ar: [
      'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ ذَا الْجَلَالِ وَالْإِكْرَامِ',
    ],
    en: 'O Allah, You are Peace and peace comes from You. Blessed are You, Lord of majesty and honour.',
    bn: 'হে আল্লাহ, আপনিই শান্তি, শান্তি আপনার কাছ থেকেই আসে। আপনি বরকতময়, হে মহিমা ও সম্মানের মালিক।',
  },
  mani: {
    name: { en: 'Allahumma la mani‘a', bn: 'আল্লাহুম্মা লা মানিআ', ar: 'اللهم لا مانع لما أعطيت' },
    ar: [
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
    ],
    en: 'There is no god but Allah alone, with no partner. His is the kingdom and His is the praise, and He is able to do all things. O Allah, no one can hold back what You give or give what You hold back, and no one’s wealth can help them against You.',
    bn: 'আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একা, তাঁর কোনো শরিক নেই। রাজত্ব তাঁরই, প্রশংসাও তাঁরই, আর তিনি সবকিছুর ওপর ক্ষমতাবান। হে আল্লাহ, আপনি যা দেন তা কেউ আটকাতে পারে না, আপনি যা আটকান তা কেউ দিতে পারে না, আর আপনার সামনে কারও সম্পদ তার কাজে আসে না।',
  },
  hawlTahlil: {
    name: { en: 'La hawla wa la quwwata', bn: 'লা হাওলা ওয়ালা কুওয়াতা', ar: 'لا حول ولا قوة إلا بالله' },
    ar: [
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ، وَلَا نَعْبُدُ إِلَّا إِيَّاهُ، لَهُ النِّعْمَةُ وَلَهُ الْفَضْلُ وَلَهُ الثَّنَاءُ الْحَسَنُ، لَا إِلَٰهَ إِلَّا اللَّهُ مُخْلِصِينَ لَهُ الدِّينَ وَلَوْ كَرِهَ الْكَافِرُونَ',
    ],
    en: 'There is no god but Allah alone, with no partner. His is the kingdom and His is the praise, and He is able to do all things. There is no power or strength except through Allah. We worship none but Him. His are the blessings, the favour and the best praise. We keep our faith sincerely for Him, even if the disbelievers dislike it.',
    bn: 'আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একা, তাঁর কোনো শরিক নেই। রাজত্ব তাঁরই, প্রশংসাও তাঁরই, আর তিনি সবকিছুর ওপর ক্ষমতাবান। আল্লাহ ছাড়া কোনো শক্তি বা সামর্থ্য নেই। আমরা শুধু তাঁরই ইবাদত করি। নিয়ামত, অনুগ্রহ ও উত্তম প্রশংসা তাঁরই। আমরা একনিষ্ঠভাবে তাঁরই দ্বীন মানি, কাফেররা অপছন্দ করলেও।',
  },
  subhan: {
    name: { en: 'SubhanAllah', bn: 'সুবহানাল্লাহ', ar: 'سبحان الله' },
    ar: [
      'سُبْحَانَ اللَّهِ',
    ],
    en: 'Glory be to Allah.',
    bn: 'আল্লাহ পবিত্র।',
  },
  hamd: {
    name: { en: 'Alhamdulillah', bn: 'আলহামদুলিল্লাহ', ar: 'الحمد لله' },
    ar: [
      'الْحَمْدُ لِلَّهِ',
    ],
    en: 'All praise is for Allah.',
    bn: 'সব প্রশংসা আল্লাহর।',
  },
  akbar: {
    name: { en: 'Allahu Akbar', bn: 'আল্লাহু আকবার', ar: 'الله أكبر' },
    ar: [
      'اللَّهُ أَكْبَرُ',
    ],
    en: 'Allah is the greatest.',
    bn: 'আল্লাহ সবচেয়ে বড়।',
  },
  tahlil: {
    name: { en: 'La ilaha illallahu wahdah', bn: 'লা ইলাহা ইল্লাল্লাহু ওয়াহদাহ', ar: 'لا إله إلا الله وحده' },
    ar: [
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    ],
    en: 'There is no god but Allah alone, with no partner. His is the kingdom and His is the praise, and He is able to do all things.',
    bn: 'আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একা, তাঁর কোনো শরিক নেই। রাজত্ব তাঁরই, প্রশংসাও তাঁরই, আর তিনি সবকিছুর ওপর ক্ষমতাবান।',
  },
  ainni: {
    name: { en: 'Allahumma a‘inni', bn: 'আল্লাহুম্মা আইন্নি', ar: 'اللهم أعني على ذكرك' },
    ar: [
      'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
    ],
    en: 'O Allah, help me to remember You, to thank You and to worship You well.',
    bn: 'হে আল্লাহ, আপনাকে স্মরণ করতে, আপনার শোকর করতে ও সুন্দরভাবে আপনার ইবাদত করতে আমাকে সাহায্য করুন।',
  },
  asbahna: {
    name: { en: 'Asbahna wa asbahal-mulk', bn: 'আসবাহনা ওয়া আসবাহাল মুলক', ar: 'أصبحنا وأصبح الملك لله' },
    ar: [
      'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    ],
    en: 'We have reached the morning, and the whole kingdom belongs to Allah. Praise be to Allah. There is no god but Allah alone, with no partner. His is the kingdom and His is the praise, and He is able to do all things. My Lord, I ask You for the good of this day and what follows it, and seek refuge in You from its evil and the evil that follows it. I seek refuge in You from laziness and the misery of old age, from punishment in the Fire and in the grave.',
    bn: 'আমরা সকালে পৌঁছেছি, আর পুরো রাজত্ব আল্লাহর। সব প্রশংসা আল্লাহর। আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একা, তাঁর কোনো শরিক নেই। রাজত্ব তাঁরই, প্রশংসাও তাঁরই, আর তিনি সবকিছুর ওপর ক্ষমতাবান। হে আমার রব, এই দিনের ও এর পরের কল্যাণ চাই, আর এর ও এর পরের অনিষ্ট থেকে আশ্রয় চাই। অলসতা ও বার্ধক্যের কষ্ট থেকে, জাহান্নামের ও কবরের আজাব থেকে আপনার আশ্রয় চাই।',
  },
  amsayna: {
    name: { en: 'Amsayna wa amsal-mulk', bn: 'আমসাইনা ওয়া আমসাল মুলক', ar: 'أمسينا وأمسى الملك لله' },
    ar: [
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
    ],
    en: 'We have reached the evening, and the whole kingdom belongs to Allah. Praise be to Allah. There is no god but Allah alone, with no partner. His is the kingdom and His is the praise, and He is able to do all things. My Lord, I ask You for the good of this night and what follows it, and seek refuge in You from its evil and the evil that follows it. I seek refuge in You from laziness and the misery of old age, from punishment in the Fire and in the grave.',
    bn: 'আমরা সন্ধ্যায় পৌঁছেছি, আর পুরো রাজত্ব আল্লাহর। সব প্রশংসা আল্লাহর। আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একা, তাঁর কোনো শরিক নেই। রাজত্ব তাঁরই, প্রশংসাও তাঁরই, আর তিনি সবকিছুর ওপর ক্ষমতাবান। হে আমার রব, এই রাতের ও এর পরের কল্যাণ চাই, আর এর ও এর পরের অনিষ্ট থেকে আশ্রয় চাই। অলসতা ও বার্ধক্যের কষ্ট থেকে, জাহান্নামের ও কবরের আজাব থেকে আপনার আশ্রয় চাই।',
  },
  bikaMorning: {
    name: { en: 'Allahumma bika asbahna', bn: 'আল্লাহুম্মা বিকা আসবাহনা', ar: 'اللهم بك أصبحنا' },
    ar: [
      'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
    ],
    en: 'O Allah, by You we reach the morning and by You the evening, by You we live and by You we die, and to You we will be raised.',
    bn: 'হে আল্লাহ, আপনার দয়ায় আমরা সকালে পৌঁছি, আপনার দয়ায় সন্ধ্যায়, আপনার ইচ্ছায় বাঁচি ও মরি, আর আপনার কাছেই আমাদের উঠতে হবে।',
  },
  bikaEvening: {
    name: { en: 'Allahumma bika amsayna', bn: 'আল্লাহুম্মা বিকা আমসাইনা', ar: 'اللهم بك أمسينا' },
    ar: [
      'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ',
    ],
    en: 'O Allah, by You we reach the evening and by You the morning, by You we live and by You we die, and to You is the return.',
    bn: 'হে আল্লাহ, আপনার দয়ায় আমরা সন্ধ্যায় পৌঁছি, আপনার দয়ায় সকালে, আপনার ইচ্ছায় বাঁচি ও মরি, আর আপনার কাছেই ফিরে যেতে হবে।',
  },
  sayyid: {
    name: { en: 'Sayyid al-istighfar', bn: 'সাইয়িদুল ইস্তিগফার', ar: 'سيد الاستغفار' },
    ar: [
      'اللَّهُمَّ أَنْتَ رَبِّي، لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    ],
    en: 'O Allah, You are my Lord. There is no god but You. You made me and I am Your servant, and I keep my promise to You as well as I can. I seek refuge in You from the evil I have done. I admit Your blessings on me and I admit my sin, so forgive me, for no one forgives sins but You.',
    bn: 'হে আল্লাহ, আপনি আমার রব। আপনি ছাড়া কোনো ইলাহ নেই। আপনি আমাকে সৃষ্টি করেছেন, আমি আপনার বান্দা, সাধ্যমতো আপনার সঙ্গে করা অঙ্গীকার মেনে চলি। আমার কাজের অনিষ্ট থেকে আপনার আশ্রয় চাই। আমার ওপর আপনার নিয়ামত স্বীকার করি, আমার পাপও স্বীকার করি। আমাকে ক্ষমা করুন, আপনি ছাড়া কেউ পাপ ক্ষমা করে না।',
  },
  afiyah: {
    name: { en: 'Allahumma inni as’alukal-‘afwa', bn: 'আল্লাহুম্মা ইন্নি আসআলুকাল আফওয়া', ar: 'اللهم إني أسألك العفو والعافية' },
    ar: [
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، وَاحْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي، وَعَنْ يَمِينِي وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي',
    ],
    en: 'O Allah, I ask You for pardon and well-being in this life and the next, in my faith, my worldly life, my family and my wealth. O Allah, cover my faults and calm my fears. Guard me from in front and behind, from my right and my left and from above, and I seek refuge in You from being struck down from below.',
    bn: 'হে আল্লাহ, দুনিয়া ও আখিরাতে ক্ষমা ও নিরাপত্তা চাই, আমার দ্বীন, দুনিয়া, পরিবার ও সম্পদে ক্ষমা ও নিরাপত্তা চাই। হে আল্লাহ, আমার দোষ ঢেকে রাখুন, ভয় দূর করুন। সামনে, পেছনে, ডানে, বামে ও ওপর থেকে আমাকে রক্ষা করুন, আর নিচ থেকে হঠাৎ ধ্বংস হওয়া থেকে আপনার আশ্রয় চাই।',
  },
  alim: {
    name: { en: 'Allahumma ‘alimal-ghayb', bn: 'আল্লাহুম্মা আলিমাল গাইব', ar: 'اللهم عالم الغيب والشهادة' },
    ar: [
      'اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ',
    ],
    en: 'O Allah, Knower of the unseen and the seen, Maker of the heavens and the earth, Lord and Owner of everything, I bear witness that there is no god but You. I seek refuge in You from the evil of my own self and from the evil of Satan and the shirk he calls to.',
    bn: 'হে আল্লাহ, গোপন ও প্রকাশ্য সবকিছুর জ্ঞানী, আসমান ও জমিনের স্রষ্টা, সবকিছুর রব ও মালিক, আমি সাক্ষ্য দিচ্ছি আপনি ছাড়া কোনো ইলাহ নেই। আমার নিজের অনিষ্ট থেকে, শয়তান ও তার শিরকের অনিষ্ট থেকে আপনার আশ্রয় চাই।',
  },
  bismillah: {
    name: { en: 'Bismillahil-ladhi la yadurr', bn: 'বিসমিল্লাহিল্লাজি লা ইয়াদুররু', ar: 'بسم الله الذي لا يضر' },
    ar: [
      'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    ],
    en: 'In the name of Allah, with whose name nothing on earth or in heaven can do harm. He hears all and knows all.',
    bn: 'আল্লাহর নামে, যাঁর নামের সঙ্গে আসমান ও জমিনের কিছুই ক্ষতি করতে পারে না। তিনি সব শোনেন, সব জানেন।',
  },
  bihamdihi: {
    name: { en: 'SubhanAllahi wa bihamdihi', bn: 'সুবহানাল্লাহি ওয়া বিহামদিহি', ar: 'سبحان الله وبحمده' },
    ar: [
      'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    ],
    en: 'Glory and praise be to Allah.',
    bn: 'আল্লাহ পবিত্র, সব প্রশংসা তাঁরই।',
  },
  adada: {
    name: { en: 'SubhanAllahi … ‘adada khalqih', bn: 'সুবহানাল্লাহি … আদাদা খালকিহ', ar: 'سبحان الله وبحمده عدد خلقه' },
    ar: [
      'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    ],
    en: 'Glory and praise be to Allah, as many times as the number of His creation, as much as pleases Him, as the weight of His Throne and the ink of His words.',
    bn: 'আল্লাহর পবিত্রতা ও প্রশংসা, তাঁর সৃষ্টির সংখ্যার সমান, তাঁর সন্তুষ্টির সমান, তাঁর আরশের ওজনের সমান ও তাঁর কথার কালির সমান।',
  },
  kalimat: {
    name: { en: 'A‘udhu bikalimatillah', bn: 'আউজু বিকালিমাতিল্লাহ', ar: 'أعوذ بكلمات الله التامات' },
    ar: [
      'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    ],
    en: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    bn: 'আল্লাহর পূর্ণাঙ্গ কথার আশ্রয় চাই, তিনি যা সৃষ্টি করেছেন তার অনিষ্ট থেকে।',
  },
  janbi: {
    name: { en: 'Bismika rabbi', bn: 'বিসমিকা রব্বি', ar: 'باسمك ربي وضعت جنبي' },
    ar: [
      'بِاسْمِكَ رَبِّ وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، إِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ',
    ],
    en: 'In Your name, my Lord, I lie down and by You I get up. If You keep my soul, have mercy on it. If You send it back, guard it as You guard Your righteous servants.',
    bn: 'হে আমার রব, আপনার নামে শুলাম, আপনার সাহায্যেই উঠব। আমার প্রাণ রেখে দিলে তার ওপর দয়া করুন, ফিরিয়ে দিলে তাকে রক্ষা করুন, যেভাবে আপনার নেক বান্দাদের রক্ষা করেন।',
  },
  qini: {
    name: { en: 'Allahumma qini ‘adhabak', bn: 'আল্লাহুম্মা কিনি আজাবাকা', ar: 'اللهم قني عذابك' },
    ar: [
      'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ',
    ],
    en: 'O Allah, protect me from Your punishment on the day You raise Your servants.',
    bn: 'হে আল্লাহ, যেদিন আপনি আপনার বান্দাদের ওঠাবেন, সেদিন আমাকে আপনার আজাব থেকে বাঁচান।',
  },
  amutu: {
    name: { en: 'Bismika Allahumma', bn: 'বিসমিকা আল্লাহুম্মা', ar: 'باسمك اللهم أموت وأحيا' },
    ar: [
      'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    ],
    en: 'In Your name, O Allah, I die and I live.',
    bn: 'হে আল্লাহ, আপনার নামেই আমি মরি ও বাঁচি।',
  },
  tawbah: {
    name: { en: 'Astaghfirullaha wa atubu ilayh', bn: 'আস্তাগফিরুল্লাহা ওয়া আতুবু ইলাইহি', ar: 'أستغفر الله وأتوب إليه' },
    ar: [
      'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    ],
    en: 'I ask Allah to forgive me and I turn back to Him.',
    bn: 'আমি আল্লাহর কাছে ক্ষমা চাই ও তাঁর কাছেই ফিরে আসি।',
  },
  azim: {
    name: { en: 'SubhanAllahil-‘Azim', bn: 'সুবহানাল্লাহিল আজিম', ar: 'سبحان الله العظيم' },
    ar: [
      'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    ],
    en: 'Glory and praise be to Allah. Glory be to Allah, the Most Great.',
    bn: 'আল্লাহ পবিত্র, সব প্রশংসা তাঁরই। মহান আল্লাহ পবিত্র।',
  },
  hawl: {
    name: { en: 'La hawla wa la quwwata illa billah', bn: 'লা হাওলা ওয়ালা কুওয়াতা ইল্লা বিল্লাহ', ar: 'لا حول ولا قوة إلا بالله' },
    ar: [
      'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    ],
    en: 'There is no power or strength except through Allah.',
    bn: 'আল্লাহ ছাড়া কোনো শক্তি বা সামর্থ্য নেই।',
  },
  salawat: {
    name: { en: 'Salawat', bn: 'দরুদ', ar: 'الصلاة على النبي ﷺ' },
    ar: [
      'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
    ],
    en: 'O Allah, send blessings on Muhammad ﷺ.',
    bn: 'হে আল্লাহ, মুহাম্মদ ﷺ-এর ওপর রহমত বর্ষণ করুন।',
  },
};

// [dhikr, times, book, number]. 0 times: the hadith sets no number.
export const SETS = {
  prayer: [
    ['istighfar', 3, 'muslim', 591],
    ['salam', 1, 'muslim', 591],
    ['mani', 1, 'muslim', 593],
    ['hawlTahlil', 1, 'muslim', 594],
    ['subhan', 33, 'muslim', 597],
    ['hamd', 33, 'muslim', 597],
    ['akbar', 33, 'muslim', 597],
    ['tahlil', 1, 'muslim', 597],
    ['kursi', 1, 'hisn', 71],
    ['quls', 1, 'abudawud', 1523],
    ['ainni', 1, 'abudawud', 1522],
  ],
  morning: [
    ['kursi', 1, 'hisn', 75],
    ['quls', 3, 'abudawud', 5082],
    ['asbahna', 1, 'muslim', 2723],
    ['bikaMorning', 1, 'abudawud', 5068],
    ['sayyid', 1, 'bukhari', 6306],
    ['afiyah', 1, 'ibnmajah', 3871],
    ['alim', 1, 'tirmidhi', 3392],
    ['bismillah', 3, 'tirmidhi', 3388],
    ['tahlil', 1, 'abudawud', 5077],
    ['adada', 3, 'muslim', 2726],
    ['bihamdihi', 100, 'muslim', 2692],
  ],
  evening: [
    ['kursi', 1, 'hisn', 75],
    ['quls', 3, 'abudawud', 5082],
    ['amsayna', 1, 'muslim', 2723],
    ['bikaEvening', 1, 'ibnmajah', 3868],
    ['sayyid', 1, 'bukhari', 6306],
    ['afiyah', 1, 'ibnmajah', 3871],
    ['alim', 1, 'tirmidhi', 3392],
    ['bismillah', 3, 'tirmidhi', 3388],
    ['kalimat', 3, 'tirmidhi', 3604],
    ['tahlil', 1, 'abudawud', 5077],
    ['bihamdihi', 100, 'muslim', 2692],
  ],
  sleep: [
    ['kursi', 1, 'bukhari', 2311],
    ['baqarah', 1, 'bukhari', 5009],
    ['quls', 3, 'bukhari', 5017],
    ['janbi', 1, 'bukhari', 6320],
    ['qini', 1, 'tirmidhi', 3398],
    ['subhan', 33, 'bukhari', 5362],
    ['hamd', 33, 'bukhari', 5362],
    ['akbar', 34, 'bukhari', 5362],
    ['amutu', 1, 'bukhari', 6324],
  ],
  any: [
    ['bihamdihi', 100, 'bukhari', 6405],
    ['tahlil', 100, 'bukhari', 6403],
    ['tawbah', 100, 'muslim', 2702],
    ['azim', 0, 'bukhari', 6682],
    ['hawl', 0, 'bukhari', 6384],
    ['salawat', 0, 'muslim', 408],
  ],
};

// The order the sets are shown in.
export const SET_ORDER = ['morning', 'evening', 'prayer', 'sleep', 'any'];
