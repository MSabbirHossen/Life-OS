// Every question the journal can ask: [English, Bangla, Arabic]. After a change run
//   node scripts/journal/build.mjs
//
// - `step` ends every answer in that area with a small plan: what, and when.
// - `day` questions are asked from Saturday to Thursday, `week` questions on Friday.
// - Add new questions at the end of a list: the place in the list is their id.
// - When you drop or reword one, move the old text to RETIRED, or older answers lose
//   their translation.
// - Everyone who uses the app sees these. Nothing private goes in here.
export const AREAS = {
  deen: {
    name: ['deen', 'দ্বীন', 'الدين'],
    step: ['What will you do for your deen tomorrow, and after which salah?', 'দ্বীনের জন্য আগামীকাল কী করবেন, আর কোন সালাতের পর?', 'ماذا ستفعل لدينك غدًا، وبعد أي صلاة؟'],
    day: [
      ['Which salah did you pray with the most focus today, and which one did you rush?', 'আজ কোন সালাতে সবচেয়ে বেশি মন ছিল, আর কোনটি তাড়াহুড়া করে পড়েছেন?', 'في أي صلاة كنت أكثر خشوعًا اليوم، وأيها استعجلت فيها؟'],
      ['Which ayah or hadith did you act on today?', 'আজ কোন আয়াত বা হাদিসের উপর আমল করেছেন?', 'بأي آية أو حديث عملت اليوم؟'],
      ['What is your main intention for tomorrow?', 'আগামীকালের জন্য আপনার প্রধান নিয়ত কী?', 'ما نيتك الأولى للغد؟'],
      ['What did you do today only for the sake of Allah?', 'আজ শুধু আল্লাহর জন্য কী করেছেন?', 'ماذا فعلت اليوم لوجه الله وحده؟'],
      ['What do you want to ask Allah for tonight?', 'আজ রাতে আল্লাহর কাছে কী চাইবেন?', 'ماذا تريد أن تسأل الله الليلة؟'],
      ['What pulled you away from Allah today?', 'আজ কীসে আল্লাহর স্মরণ থেকে দূরে সরে গেছেন?', 'ما الذي أبعدك عن ذكر الله اليوم؟'],
    ],
    week: [
      ['Which act of worship was steady this week, and which one slipped?', 'এই সপ্তাহে কোন ইবাদত নিয়মিত হয়েছে, আর কোনটি ছুটে গেছে?', 'أي عبادة داومت عليها هذا الأسبوع، وأيها قصّرت فيها؟'],
      ['What did you learn from the Quran this week, and what will you change because of it?', 'এই সপ্তাহে কুরআন থেকে কী শিখেছেন, আর সে কারণে কী বদলাবেন?', 'ماذا تعلمت من القرآن هذا الأسبوع، وما الذي ستغيره بسببه؟'],
    ],
  },
  study: {
    name: ['study', 'পড়াশোনা', 'الدراسة'],
    step: ['What will you study tomorrow, when and where?', 'আগামীকাল কী পড়বেন, কখন আর কোথায়?', 'ماذا ستدرس غدًا، ومتى وأين؟'],
    day: [
      ['What did you learn today that you could explain to someone else?', 'আজ এমন কী শিখেছেন, যা অন্য কাউকে বুঝিয়ে বলতে পারবেন?', 'ماذا تعلمت اليوم وتستطيع أن تشرحه لغيرك؟'],
      ['Which subject are you avoiding, and what is the first small step?', 'কোন বিষয়টা এড়িয়ে যাচ্ছেন, আর শুরু করার প্রথম ছোট ধাপ কী?', 'أي مادة تتهرب منها، وما أول خطوة صغيرة فيها؟'],
      ['When did you use a language you are still learning today?', 'যে ভাষা এখনো শিখছেন, আজ সেটা কখন ব্যবহার করেছেন?', 'متى استعملت اليوم لغة ما زلت تتعلمها؟'],
      ['What did AI help you with today, and could you explain it yourself?', 'আজ এআই কোন কাজে সাহায্য করেছে, আর সেটা কি নিজে বুঝিয়ে বলতে পারবেন?', 'فيمَ ساعدك الذكاء الاصطناعي اليوم، وهل تستطيع أن تشرحه بنفسك؟'],
      ['If you had an exam tomorrow, what would worry you most?', 'কাল পরীক্ষা হলে কোন বিষয়টা নিয়ে সবচেয়ে বেশি চিন্তা হতো?', 'لو كان عندك اختبار غدًا، فما أكثر ما يقلقك فيه؟'],
      ['What did you not understand today, and who or what can clear it up?', 'আজ কোন বিষয়টা বোঝেননি, আর কার বা কীসের সাহায্যে সেটা পরিষ্কার হবে?', 'ما الذي لم تفهمه اليوم، ومن أو ما الذي يوضحه لك؟'],
    ],
    week: [
      ['What did you study this week that you can still recall without looking?', 'এই সপ্তাহে যা পড়েছেন, তার কতটুকু না দেখে বলতে পারবেন?', 'ما الذي درسته هذا الأسبوع وما زلت تتذكره دون أن تنظر؟'],
      ['Which subject needs more of your time next week?', 'আগামী সপ্তাহে কোন বিষয়ে বেশি সময় দেওয়া দরকার?', 'أي مادة تحتاج إلى وقت أكثر منك الأسبوع القادم؟'],
    ],
  },
  career: {
    name: ['career', 'ক্যারিয়ার', 'العمل'],
    step: ['Which piece of work will you finish next, and when will you start?', 'এরপর কোন কাজটা শেষ করবেন, আর কখন শুরু করবেন?', 'أي عمل ستنهيه بعد ذلك، ومتى ستبدأ؟'],
    day: [
      ['What did you do today to get closer to the work you want?', 'যে কাজ করতে চান, তার দিকে এগোতে আজ কী করেছেন?', 'ماذا فعلت اليوم لتقترب من العمل الذي تريده؟'],
      ['What did you make today that someone else can see or use?', 'আজ এমন কী বানিয়েছেন, যা অন্য কেউ দেখতে বা ব্যবহার করতে পারবে?', 'ماذا صنعت اليوم مما يستطيع غيرك أن يراه أو يستعمله؟'],
      ['What did you call done today, and how do you know it is?', 'আজ কোন কাজকে শেষ বলেছেন, আর কীভাবে জানেন যে সত্যিই শেষ?', 'ما الذي قلت إنه انتهى اليوم، وكيف تأكدت من ذلك؟'],
      ['What were you stuck on today, and what got you moving again?', 'আজ কোথায় আটকে গিয়েছিলেন, আর কীভাবে আবার এগোলেন?', 'أين توقفت في عملك اليوم، وما الذي جعلك تتقدم من جديد؟'],
      ['What feedback did you get lately, and what will you do with it?', 'সম্প্রতি নিজের কাজ নিয়ে কী মতামত পেয়েছেন, আর তা দিয়ে কী করবেন?', 'ما الملاحظات التي وصلتك مؤخرًا على عملك، وماذا ستفعل بها؟'],
      ['Which part of your work could you explain to an employer today?', 'নিজের কাজের কোন অংশটা আজই কোনো নিয়োগদাতাকে বুঝিয়ে বলতে পারবেন?', 'أي جزء من عملك تستطيع أن تشرحه اليوم لصاحب عمل؟'],
    ],
    week: [
      ['Who could you show your work to this week?', 'এই সপ্তাহে নিজের কাজ কাকে দেখাতে পারেন?', 'لمن يمكنك أن تعرض عملك هذا الأسبوع؟'],
      ['Who did you work with lately, and what did you learn from them?', 'সম্প্রতি কার সঙ্গে মিলে কাজ করেছেন, আর তাঁর কাছ থেকে কী শিখেছেন?', 'مع من عملت مؤخرًا، وماذا تعلمت منه؟'],
    ],
  },
  health: {
    name: ['health', 'স্বাস্থ্য', 'الصحة'],
    step: ['What will you do for your body tomorrow, and right after what?', 'শরীরের জন্য আগামীকাল কী করবেন, আর ঠিক কোন কাজের পর?', 'ماذا ستفعل لجسمك غدًا، وبعد أي شيء مباشرة؟'],
    day: [
      ['What did you do for your health today?', 'আজ নিজের স্বাস্থ্যের জন্য কী করেছেন?', 'ماذا فعلت لصحتك اليوم؟'],
      ['What did you eat today when you were not hungry?', 'ক্ষুধা না থাকলেও আজ কী খেয়েছেন?', 'ماذا أكلت اليوم وأنت غير جائع؟'],
      ['How did you sleep last night, and how did it change your day?', 'গত রাতে ঘুম কেমন হয়েছে, আর দিনটার উপর তার কী প্রভাব পড়েছে?', 'كيف كان نومك البارحة، وكيف أثّر في يومك؟'],
      ['Did your body tell you something today that you should not ignore?', 'আজ শরীর কি এমন কিছু জানিয়েছে, যা অবহেলা করা ঠিক নয়?', 'هل نبّهك جسمك اليوم إلى شيء لا ينبغي أن تهمله؟'],
      ['What would make it easier to exercise tomorrow?', 'কী করলে কাল ব্যায়াম করা সহজ হবে?', 'ما الذي يسهّل عليك التمرين غدًا؟'],
      ['When did you have the most energy today, and when the least?', 'আজ কখন সবচেয়ে বেশি শক্তি পেয়েছেন, আর কখন সবচেয়ে কম?', 'متى كنت أكثر نشاطًا اليوم، ومتى كنت أقل؟'],
    ],
    week: [
      ['On how many days did you exercise this week, and what stopped you on the others?', 'এই সপ্তাহে কয় দিন ব্যায়াম করেছেন, আর বাকি দিনগুলোতে কী বাধা ছিল?', 'كم يومًا تمرنت هذا الأسبوع، وما الذي منعك في الأيام الأخرى؟'],
      ['Which food set you back this week, and what will you eat instead?', 'এই সপ্তাহে কোন খাবারটা আপনাকে পিছিয়ে দিয়েছে, আর তার বদলে কী খাবেন?', 'أي طعام أخّرك هذا الأسبوع، وماذا ستأكل بدلًا منه؟'],
    ],
  },
  money: {
    name: ['money', 'টাকাপয়সা', 'المال'],
    step: ['What will you do the next time you want to buy something you do not need?', 'পরের বার অদরকারি কিছু কিনতে ইচ্ছা হলে কী করবেন?', 'ماذا ستفعل في المرة القادمة إذا أردت شراء شيء لا تحتاجه؟'],
    day: [
      ['What did you spend money on today? Was it worth it?', 'আজ কীসে টাকা খরচ করেছেন? খরচটা কি ঠিক ছিল?', 'على ماذا أنفقت اليوم؟ وهل كان يستحق؟'],
      ['What did you decide not to buy today?', 'আজ কোন জিনিসটা না কেনার সিদ্ধান্ত নিয়েছেন?', 'ما الذي قررت ألا تشتريه اليوم؟'],
      ['What did you do today to earn more or save more?', 'আয় বা সঞ্চয় বাড়াতে আজ কী করেছেন?', 'ماذا فعلت اليوم لتزيد دخلك أو ادخارك؟'],
      ['Did you write down everything you spent today? What is missing?', 'আজকের সব খরচ কি লিখেছেন? কোনটা বাদ গেছে?', 'هل كتبت كل ما أنفقته اليوم؟ وما الذي نسيته؟'],
      ['Do you owe anyone, or does anyone owe you? What is the next step?', 'কারও কাছে কি দেনা বা পাওনা আছে? এরপর কী করবেন?', 'هل عليك دين أو لك دين عند أحد؟ وما الخطوة التالية؟'],
      ['Which cost is coming soon, and are you ready for it?', 'সামনে কোন খরচ আসছে, আর তার জন্য কি প্রস্তুত?', 'أي مصروف قادم قريبًا، وهل أنت مستعد له؟'],
    ],
    week: [
      ['When did you last give sadaqah, and who could you help next?', 'শেষ কবে সদকা দিয়েছেন, আর এরপর কাকে সাহায্য করতে পারেন?', 'متى تصدقت آخر مرة، ومن يمكنك أن تساعده بعد ذلك؟'],
      ['What are you saving for, and how close are you?', 'কীসের জন্য টাকা জমাচ্ছেন, আর কতটা এগিয়েছেন?', 'لماذا تدّخر المال، وكم بقي لك؟'],
    ],
  },
  relationships: {
    name: ['relationships', 'সম্পর্ক', 'العلاقات'],
    step: ['Who will you contact tomorrow, and when?', 'আগামীকাল কার সঙ্গে যোগাযোগ করবেন, আর কখন?', 'بمن ستتواصل غدًا، ومتى؟'],
    day: [
      ['Who did you give your full attention to today?', 'আজ কাকে পুরো মনোযোগ দিয়েছেন?', 'من الذي أعطيته كل انتباهك اليوم؟'],
      ['What conversation do you remember from today?', 'আজকের কোন কথাবার্তা মনে আছে?', 'أي حديث دار اليوم ما زلت تذكره؟'],
      ['Who do you need to thank, call or say sorry to?', 'কাকে ধন্যবাদ দেওয়া, ফোন করা বা দুঃখিত বলা দরকার?', 'من الذي عليك أن تشكره أو تتصل به أو تعتذر إليه؟'],
      ['What did you do today that a good spouse or parent would do?', 'একজন ভালো জীবনসঙ্গী বা বাবা-মা যেমন করেন, আজ তেমন কী করেছেন?', 'ماذا فعلت اليوم مما يفعله الزوج الصالح أو الوالد الصالح؟'],
      ['Who did you really listen to today, and what did they need?', 'আজ কার কথা মন দিয়ে শুনেছেন, আর তাঁর কী দরকার ছিল?', 'لمن استمعت حقًا اليوم، وماذا كان يحتاج؟'],
      ['Who shared good news with you lately, and how did you answer?', 'সম্প্রতি কে আপনাকে ভালো খবর দিয়েছেন, আর আপনি কী বলেছেন?', 'من أخبرك بخبر سار مؤخرًا، وكيف كان ردك؟'],
    ],
    week: [
      ['When did you last talk with your family, and how are they?', 'পরিবারের সঙ্গে শেষ কবে কথা হয়েছে, আর তাঁরা কেমন আছেন?', 'متى تحدثت مع أهلك آخر مرة، وكيف حالهم؟'],
      ['Which relationship needs more of your time?', 'কোন সম্পর্কে আরও সময় দেওয়া দরকার?', 'أي علاقة تحتاج إلى وقت أكثر منك؟'],
    ],
  },
  service: {
    name: ['service', 'মানুষের সেবা', 'خدمة الناس'],
    step: ['Who will you help tomorrow, and how?', 'আগামীকাল কাকে সাহায্য করবেন, আর কীভাবে?', 'من ستساعد غدًا، وكيف؟'],
    day: [
      ['Who did you help today?', 'আজ কাকে সাহায্য করেছেন?', 'من ساعدت اليوم؟'],
      ['What did you teach or explain to someone today?', 'আজ কাউকে কী শিখিয়েছেন বা বুঝিয়ে দিয়েছেন?', 'ماذا علّمت أحدًا أو شرحت له اليوم؟'],
      ['What problem did you see today that you could help solve?', 'আজ এমন কোন সমস্যা দেখেছেন, যার সমাধানে আপনি সাহায্য করতে পারেন?', 'أي مشكلة رأيتها اليوم ويمكنك أن تساعد في حلها؟'],
      ['Who makes your life easier, and what can you do for them?', 'কে আপনার জীবন সহজ করেন, আর তাঁর জন্য আপনি কী করতে পারেন?', 'من يسهّل عليك حياتك، وماذا يمكنك أن تفعل له؟'],
      ['Who asked you for something today, and how did you answer?', 'আজ কে আপনার কাছে কিছু চেয়েছেন, আর আপনি কী বলেছেন?', 'من طلب منك شيئًا اليوم، وكيف كان ردك؟'],
      ['Who could have used your help today, and did you notice in time?', 'আজ কার আপনার সাহায্য দরকার ছিল, আর তা কি সময়মতো খেয়াল করেছেন?', 'من كان يحتاج إلى مساعدتك اليوم، وهل انتبهت في الوقت المناسب؟'],
    ],
    week: [
      ['Who are you guiding now, and what is their next step?', 'এখন কাকে পথ দেখাচ্ছেন, আর তাঁর পরের ধাপ কী?', 'من ترشد الآن، وما خطوته التالية؟'],
      ['How did what you know help your community this week?', 'আপনার জানা কোন বিষয় এই সপ্তাহে আশপাশের মানুষের কাজে লেগেছে?', 'كيف نفع علمك من حولك هذا الأسبوع؟'],
    ],
  },
  character: {
    name: ['character', 'চরিত্র', 'الأخلاق'],
    step: ['What will you do the next time you feel angry or rushed?', 'পরের বার রাগ বা তাড়াহুড়া হলে কী করবেন?', 'ماذا ستفعل في المرة القادمة إذا غضبت أو استعجلت؟'],
    day: [
      ['When were you patient today?', 'আজ কখন ধৈর্য ধরেছেন?', 'متى صبرت اليوم؟'],
      ['Which promise did you keep today, and which one is still open?', 'আজ কোন কথা রেখেছেন, আর কোনটা রাখা এখনো বাকি?', 'أي وعد وفيت به اليوم، وأي وعد ما زال عليك؟'],
      ['When was it hard to be honest today, and what did you do?', 'আজ কখন সৎ থাকা কঠিন ছিল, আর তখন কী করেছেন?', 'متى صعب عليك الصدق اليوم، وماذا فعلت؟'],
      ['What did you say today that you wish you had not?', 'আজ এমন কী বলেছেন, যা না বললেই ভালো হতো?', 'ماذا قلت اليوم وتتمنى لو أنك لم تقله؟'],
      ['When did someone last correct you, and how did you take it?', 'শেষ কবে কেউ আপনার ভুল ধরিয়ে দিয়েছেন, আর আপনি সেটা কীভাবে নিয়েছেন?', 'متى صحّح لك أحد خطأً آخر مرة، وكيف تقبلت ذلك؟'],
      ['Who did you judge too quickly today?', 'আজ কাকে না বুঝেই বিচার করে ফেলেছেন?', 'على من تسرعت في الحكم اليوم؟'],
    ],
    week: [
      ['Which good trait do you want to have, and when did you show it this week?', 'কোন ভালো গুণটা নিজের মধ্যে চান, আর এই সপ্তাহে কখন তা দেখিয়েছেন?', 'أي خلق حسن تريد أن تتحلى به، ومتى ظهر منك هذا الأسبوع؟'],
      ['Which mistake did you repeat this week, and what happens just before it?', 'এই সপ্তাহে কোন ভুলটা আবার করেছেন, আর ঠিক তার আগে কী হয়?', 'أي خطأ كررته هذا الأسبوع، وما الذي يحدث قبله مباشرة؟'],
    ],
  },
  discipline: {
    name: ['discipline', 'নিয়মানুবর্তিতা', 'الانضباط'],
    step: ['What will you do first tomorrow, and at what time?', 'আগামীকাল সবার আগে কী করবেন, আর কয়টায়?', 'ما أول شيء ستفعله غدًا، وفي أي ساعة؟'],
    day: [
      ['What did you do today even though you did not feel like it?', 'ইচ্ছা না থাকলেও আজ কোন কাজটা করেছেন?', 'ما الذي فعلته اليوم رغم أنك لم ترغب فيه؟'],
      ['What have you been putting off, and what can you do about it in ten minutes?', 'কোন কাজটা ফেলে রেখেছেন, আর দশ মিনিটে তার কতটুকু করতে পারেন?', 'ما الأمر الذي تؤجله، وماذا يمكنك أن تنجز منه في عشر دقائق؟'],
      ['What did you start but not finish? Will you finish it or let it go?', 'কোন কাজটা শুরু করে শেষ করেননি? শেষ করবেন, নাকি ছেড়ে দেবেন?', 'ما الذي بدأته ولم تكمله؟ هل ستكمله أم تتركه؟'],
      ['What took your time today and gave nothing back?', 'আজ কোন কাজে সময় গেছে, কিন্তু কোনো লাভ হয়নি?', 'ما الذي أخذ وقتك اليوم بلا فائدة؟'],
      ['What is the one thing you must do tomorrow?', 'আগামীকাল কোন একটা কাজ করতেই হবে?', 'ما الشيء الواحد الذي لا بد أن تفعله غدًا؟'],
      ['When were you most focused today, and what made it possible?', 'আজ কখন সবচেয়ে বেশি মনোযোগ ছিল, আর কীভাবে তা সম্ভব হয়েছে?', 'متى كنت أكثر تركيزًا اليوم، وما الذي ساعدك على ذلك؟'],
    ],
    week: [
      ['Did your time this week go to what matters most to you?', 'এই সপ্তাহের সময় কি সবচেয়ে জরুরি কাজে গেছে?', 'هل ذهب وقتك هذا الأسبوع إلى أهم ما عندك؟'],
      ['Which plan did you keep this week, and which one did you drop?', 'এই সপ্তাহে কোন পরিকল্পনা ধরে রেখেছেন, আর কোনটা ছেড়ে দিয়েছেন?', 'أي خطة التزمت بها هذا الأسبوع، وأيها تركت؟'],
    ],
  },
  mindset: {
    name: ['mindset', 'মনের অবস্থা', 'الحالة النفسية'],
    step: ['If tomorrow gets hard, what will you do?', 'আগামীকাল কঠিন হয়ে গেলে কী করবেন?', 'إذا صعب عليك يوم غد، فماذا ستفعل؟'],
    day: [
      ['How did you feel today, and why?', 'আজ কেমন লেগেছে, আর কেন?', 'كيف كان شعورك اليوم، ولماذا؟'],
      ['What are you worried about, and which part of it can you change?', 'কী নিয়ে চিন্তায় আছেন, আর তার কোন অংশ বদলানো আপনার হাতে?', 'ما الذي يقلقك، وأي جزء منه تستطيع تغييره؟'],
      ['What tired you out today, and what gave you energy?', 'আজ কীসে ক্লান্ত হয়েছেন, আর কীসে শক্তি পেয়েছেন?', 'ما الذي أتعبك اليوم، وما الذي أعطاك نشاطًا؟'],
      ['What did not go to plan today, and what will you try next time?', 'আজ কোনটি পরিকল্পনামতো হয়নি, আর পরের বার কী করে দেখবেন?', 'ما الذي لم يسر كما خططت اليوم، وماذا ستجرب في المرة القادمة؟'],
      ['Who did you compare yourself with lately, and did it help you?', 'সম্প্রতি নিজেকে কার সঙ্গে তুলনা করেছেন, আর তাতে কি লাভ হয়েছে?', 'بمن قارنت نفسك مؤخرًا، وهل أفادك ذلك؟'],
      ['What would you say to a friend who had the same day as you?', 'কোনো বন্ধুর দিনটা ঠিক আপনার মতো গেলে তাঁকে কী বলতেন?', 'ماذا كنت ستقول لصديق مرّ بمثل يومك؟'],
    ],
    week: [
      ['Which thought kept coming back this week, and is it true?', 'এই সপ্তাহে কোন চিন্তাটা বারবার এসেছে, আর সেটা কি সত্যি?', 'أي فكرة ظلت تعود إليك هذا الأسبوع، وهل هي صحيحة؟'],
      ['What did you handle better this week than you used to?', 'এই সপ্তাহে কোন বিষয়টা আগের চেয়ে ভালোভাবে সামলেছেন?', 'ما الذي تعاملت معه هذا الأسبوع أفضل من قبل؟'],
    ],
  },
  gratitude: {
    name: ['gratitude', 'কৃতজ্ঞতা', 'الامتنان'],
    step: ['Who will you thank tomorrow, and for what?', 'আগামীকাল কাকে ধন্যবাদ দেবেন, আর কীসের জন্য?', 'من ستشكر غدًا، وعلى ماذا؟'],
    day: [
      ['Name three things you are thankful for.', 'তিনটি জিনিসের নাম লিখুন, যার জন্য আপনি কৃতজ্ঞ।', 'اذكر ثلاثة أشياء تشكر الله عليها.'],
      ['What went well today, and what did you do to help it?', 'আজ কী ভালো হয়েছে, আর তাতে আপনার কী ভূমিকা ছিল?', 'ما الذي سار جيدًا اليوم، وما دورك فيه؟'],
      ['What do you often forget to be thankful for?', 'কোন জিনিসের শুকরিয়া আদায় করতে প্রায়ই ভুলে যান?', 'ما النعمة التي تنسى شكرها كثيرًا؟'],
      ['What made you laugh today?', 'আজ কীসে হেসেছেন?', 'ما الذي أضحكك اليوم؟'],
      ['What do you have now that you once made dua for?', 'এখন আপনার এমন কী আছে, যার জন্য একসময় দোয়া করতেন?', 'ما الذي عندك الآن وكنت تدعو الله به من قبل؟'],
      ['Who made your day better, and have you told them?', 'কে আপনার দিনটা ভালো করেছেন, আর তাঁকে কি তা জানিয়েছেন?', 'من جعل يومك أفضل، وهل أخبرته بذلك؟'],
    ],
    week: [
      ['Which hard thing this week had some good in it?', 'এই সপ্তাহের কোন কঠিন বিষয়ের মধ্যেও ভালো কিছু ছিল?', 'أي أمر صعب هذا الأسبوع كان فيه خير؟'],
      ['Which blessing would you miss most if it were gone tomorrow?', 'কোন নিয়ামতটা কাল না থাকলে সবচেয়ে বেশি অভাব বোধ করবেন?', 'أي نعمة ستفتقدها أكثر من غيرها لو زالت غدًا؟'],
    ],
  },
  growth: {
    name: ['growth', 'নিজেকে গড়া', 'تطوير الذات'],
    step: ['What small thing will you do differently tomorrow, and when?', 'আগামীকাল কোন ছোট কাজটা অন্যভাবে করবেন, আর কখন?', 'ما الشيء الصغير الذي ستفعله غدًا بطريقة مختلفة، ومتى؟'],
    day: [
      ['What did you do today that the person you want to become would do?', 'যেমন মানুষ হতে চান, আজ তেমন মানুষের মতো কোন কাজটা করেছেন?', 'ماذا فعلت اليوم مما يفعله الشخص الذي تريد أن تكونه؟'],
      ['What would you do differently if you had today again?', 'আজকের দিনটা আবার পেলে কী অন্যভাবে করতেন?', 'لو عاد هذا اليوم، فما الذي ستفعله بطريقة مختلفة؟'],
      ['What was the hardest decision you made today?', 'আজ সবচেয়ে কঠিন সিদ্ধান্ত কোনটি ছিল?', 'ما أصعب قرار اتخذته اليوم؟'],
      ['What did you learn about yourself today?', 'আজ নিজের সম্পর্কে কী জানলেন?', 'ماذا عرفت عن نفسك اليوم؟'],
      ['What do you want to remember about today?', 'আজকের কোন কথাটা মনে রাখতে চান?', 'ما الذي تريد أن تتذكره من هذا اليوم؟'],
      ['What did you do today that scared you a little?', 'আজ এমন কী করেছেন, যা করতে একটু ভয় লাগছিল?', 'ماذا فعلت اليوم وكنت خائفًا منه قليلًا؟'],
    ],
    week: [
      ['What should you say no to, so that the important things get your time?', 'জরুরি কাজে সময় দিতে কোন কাজে না বলা দরকার?', 'ما الذي ينبغي أن ترفضه ليبقى وقتك لما هو أهم؟'],
      ['What can you do now that you could not do three months ago?', 'তিন মাস আগে পারতেন না, এমন কী এখন পারেন?', 'ما الذي تستطيع فعله الآن ولم تكن تستطيعه قبل ثلاثة أشهر؟'],
    ],
  },
};

// Asked only when their day comes; server/utils/questionRules.js says when.
// `Before` is the evening before an event, `After` the day it ends. Hijri days can
// be a day later than the calendar here, so none of these says "today is Eid".
export const OCCASIONS = {
  ramadanSoon: ['deen', 'Ramadan is near. What will you get ready before it comes?', 'রমজান কাছে এসে গেছে। তার আগে কী কী গুছিয়ে নেবেন?', 'اقترب رمضان. ماذا ستجهّز قبل أن يأتي؟'],
  ramadanStart: ['deen', 'What do you want to be different in you by the end of this Ramadan?', 'এই রমজান শেষে নিজের মধ্যে কোন পরিবর্তনটা দেখতে চান?', 'ما الذي تريد أن يتغير فيك مع نهاية رمضان هذا؟'],
  ramadanLastTen: ['deen', 'How will you spend the last ten nights of Ramadan?', 'রমজানের শেষ দশ রাত কীভাবে কাটাবেন?', 'كيف ستقضي العشر الأواخر من رمضان؟'],
  ramadanEnd: ['deen', 'Which habit from this Ramadan will you keep after it?', 'এই রমজানের কোন অভ্যাসটা পরেও ধরে রাখবেন?', 'أي عادة من رمضان هذا ستحافظ عليها بعده؟'],
  eid: ['relationships', 'What do you want to remember from this Eid?', 'এই ঈদের কোন কথাটা মনে রাখতে চান?', 'ما الذي تريد أن تتذكره من هذا العيد؟'],
  dhulHijjah: ['deen', 'Which good deed will you do more of in the first ten days of Dhul Hijjah?', 'জিলহজের প্রথম দশ দিনে কোন নেক আমলটা বেশি করবেন?', 'أي عمل صالح ستكثر منه في عشر ذي الحجة؟'],
  arafah: ['deen', 'The day of Arafah is near. What will you ask Allah for?', 'আরাফার দিন কাছে এসে গেছে। আল্লাহর কাছে কী চাইবেন?', 'اقترب يوم عرفة. ماذا ستسأل الله فيه؟'],
  hijriYear: ['deen', 'A new Hijri year has come. What will you leave behind for the sake of Allah?', 'নতুন হিজরি বছর এসেছে। আল্লাহর জন্য কোন কাজটা ছেড়ে দেবেন?', 'بدأ عام هجري جديد. ما الذي ستتركه لله؟'],
  ashura: ['deen', 'Ashura is near. Will you fast, and who could you ask to join you?', 'আশুরা কাছে এসে গেছে। রোজা রাখবেন কি, আর সঙ্গে কাকে ডাকতে পারেন?', 'اقترب يوم عاشوراء. هل ستصوم، ومن يمكنك أن تدعوه ليصوم معك؟'],
  monthEnd: ['growth', 'What went better this month than last month, and what did not?', 'গত মাসের চেয়ে এই মাসে কী ভালো হয়েছে, আর কী হয়নি?', 'ما الذي تحسّن هذا الشهر عن الشهر الماضي، وما الذي لم يتحسّن؟'],
  yearEnd: ['growth', 'What are you proud of from this year, and what will you not repeat?', 'এই বছরের কোন কাজটা নিয়ে আপনি খুশি, আর কোনটা আর করবেন না?', 'بأي شيء تفخر من هذا العام، وما الذي لن تكرره؟'],
  yearStart: ['discipline', 'If only one thing went well this year, what should it be?', 'এই বছর যদি একটা কাজই ভালোভাবে হয়, সেটা কী হওয়া উচিত?', 'لو نجح أمر واحد فقط هذا العام، فماذا تريد أن يكون؟'],

  examBefore: ['study', 'Your exam is tomorrow. What will you go over tonight, and when will you sleep?', 'আগামীকাল পরীক্ষা। আজ রাতে কী ঝালিয়ে নেবেন, আর কখন ঘুমাবেন?', 'امتحانك غدًا. ماذا ستراجع الليلة، ومتى ستنام؟'],
  examAfter: ['study', 'How did the exam go, and how will you prepare for the next one?', 'পরীক্ষা কেমন হলো, আর পরেরটার প্রস্তুতি কীভাবে নেবেন?', 'كيف كان الامتحان، وكيف ستستعد للامتحان القادم؟'],
  interviewBefore: ['career', 'What should they know about you after the interview tomorrow?', 'আগামীকালের ইন্টারভিউ থেকে তাঁরা আপনার সম্পর্কে কী জানবেন বলে চান?', 'ماذا تريد أن يعرفوا عنك في مقابلة الغد؟'],
  interviewAfter: ['career', 'What went well in the interview, and which answer would you change?', 'ইন্টারভিউতে কী ভালো হয়েছে, আর কোন উত্তরটা বদলাতে চান?', 'ما الذي سار جيدًا في المقابلة، وأي إجابة كنت ستغيّرها؟'],
  meetingBefore: ['career', 'What do you want to get out of the meeting tomorrow?', 'আগামীকালের মিটিং থেকে কী পেতে চান?', 'ما الذي تريد أن تخرج به من اجتماع الغد؟'],
  meetingAfter: ['career', 'What was decided in the meeting, and what is your part?', 'মিটিংয়ে কী ঠিক হলো, আর আপনার কাজ কোনটা?', 'ماذا تقرر في الاجتماع، وما دورك أنت؟'],
  deadlineBefore: ['discipline', 'Something is due tomorrow. What is still missing?', 'আগামীকাল একটা কাজ জমা দেওয়ার শেষ দিন। আর কী বাকি আছে?', 'عندك عمل موعده غدًا. ما الذي ما زال ناقصًا؟'],
  deadlineAfter: ['discipline', 'Did you finish on time, and what helped or held you up?', 'সময়মতো শেষ করতে পেরেছেন? কীসে সুবিধা হয়েছে, আর কীসে দেরি হয়েছে?', 'هل أنهيت العمل في موعده؟ ما الذي ساعدك، وما الذي أخّرك؟'],
  tripBefore: ['discipline', 'You are travelling tomorrow. What do you still have to do before you go?', 'আগামীকাল সফর। যাওয়ার আগে আর কী কী করা বাকি?', 'ستسافر غدًا. ما الذي بقي عليك فعله قبل السفر؟'],
  tripAfter: ['gratitude', 'What do you want to remember from this trip?', 'এই সফরের কোন কথাটা মনে রাখতে চান?', 'ما الذي تريد أن تتذكره من هذه الرحلة؟'],
  familyBefore: ['relationships', 'What can you do to make tomorrow a good day for the people you love?', 'আপনজনদের জন্য আগামীকালের দিনটা সুন্দর করতে কী করতে পারেন?', 'ماذا يمكنك أن تفعل ليكون الغد يومًا جميلًا لمن تحب؟'],
  familyAfter: ['relationships', 'Who were you happy to see today, and did you tell them?', 'আজ কাকে দেখে ভালো লেগেছে, আর তাঁকে কি তা বলেছেন?', 'من سررت برؤيته اليوم، وهل أخبرته بذلك؟'],
  doctorBefore: ['health', 'What do you want to ask the doctor tomorrow?', 'আগামীকাল ডাক্তারকে কী জিজ্ঞেস করবেন?', 'ماذا تريد أن تسأل الطبيب غدًا؟'],
  doctorAfter: ['health', 'What did the doctor say, and what will you do about it?', 'ডাক্তার কী বললেন, আর এখন আপনি কী করবেন?', 'ماذا قال الطبيب، وماذا ستفعل الآن؟'],

  hardDays: ['mindset', 'The last few days were hard. Who can you talk to about it?', 'গত কয়েকটা দিন কঠিন গেছে। এ নিয়ে কার সঙ্গে কথা বলতে পারেন?', 'كانت الأيام الأخيرة صعبة. مع من يمكنك أن تتحدث عنها؟'],
  planCheck: ['discipline', 'Did you do what you planned last time, and what helped or got in the way?', 'গতবারের পরিকল্পনাটা কি করতে পেরেছেন? কীসে সুবিধা হয়েছে, আর কীসে বাধা এসেছে?', 'هل فعلت ما خططت له في المرة الماضية؟ ما الذي ساعدك، وما الذي أعاقك؟'],
};

// No longer asked, but still in older entries: [area, English, Bangla, Arabic].
export const RETIRED = [
  ['gratitude', 'What went well today?', 'আজ কী ভালো হয়েছে?', 'ما الذي سار جيدًا اليوم؟'],
  ['deen', 'How was your salah today?', 'আজ আপনার সালাত কেমন হয়েছে?', 'كيف كانت صلاتك اليوم؟'],
  ['discipline', 'What did you finish today?', 'আজ কী শেষ করেছেন?', 'ماذا أنهيت اليوم؟'],
  ['relationships', 'Who did you spend time with today?', 'আজ কার সঙ্গে সময় কাটিয়েছেন?', 'مع من قضيت وقتك اليوم؟'],
  ['growth', 'What would make tomorrow easier?', 'কী করলে আগামীকাল সহজ হবে?', 'ما الذي يجعل الغد أسهل؟'],
  ['growth', 'What would you do differently today?', 'আজকের দিন আবার পেলে কী অন্যভাবে করতেন?', 'ما الذي كنت ستفعله اليوم بطريقة مختلفة؟'],
  ['mindset', 'What tired you out today?', 'আজ কীসে ক্লান্ত হয়েছেন?', 'ما الذي أتعبك اليوم؟'],
  ['mindset', 'What did not go to plan today?', 'আজ কোনটি পরিকল্পনামতো হয়নি?', 'ما الذي لم يسر كما خططت اليوم؟'],
  ['mindset', 'What are you worried about?', 'কী নিয়ে চিন্তায় আছেন?', 'ما الذي يقلقك؟'],
  ['study', 'What did you learn today?', 'আজ কী শিখলেন?', 'ماذا تعلمت اليوم؟'],
  ['deen', 'Which ayah or hadith did you think about today?', 'আজ কোন আয়াত বা হাদিস নিয়ে ভেবেছেন?', 'أي آية أو حديث تأملت فيه اليوم؟'],
  ['discipline', 'What do you need to do first tomorrow?', 'আগামীকাল সবার আগে কী করতে হবে?', 'ما أول ما عليك فعله غدًا؟'],
  ['growth', 'What did you try for the first time?', 'প্রথমবারের মতো কী করে দেখলেন?', 'ما الذي جربته لأول مرة؟'],
  ['discipline', 'How much time did you spend on your phone?', 'ফোনে কতটা সময় গেছে?', 'كم من الوقت قضيت على هاتفك؟'],
  ['discipline', 'What have you been putting off?', 'কোন কাজটা ফেলে রেখেছেন?', 'ما الأمر الذي تؤجله؟'],
  ['gratitude', 'What did you enjoy today?', 'আজ কী উপভোগ করেছেন?', 'ما الذي استمتعت به اليوم؟'],
  ['health', 'Did you get enough rest?', 'যথেষ্ট বিশ্রাম পেয়েছেন?', 'هل أخذت قسطًا كافيًا من الراحة؟'],
];
