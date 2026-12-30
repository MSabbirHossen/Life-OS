// What the server answers when something fails, in the reader's language. The
// server writes English; a message missing here gives '' in Bangla and Arabic,
// so the caller shows its own text instead.

const gone = {
  en: "This isn't there any more. Refresh the page.",
  bn: 'এটি আর নেই। পেজটি রিফ্রেশ করুন।',
  ar: 'لم يعد هذا موجودًا. حدّث الصفحة.',
};
const missing = {
  en: 'Something is missing. Fill in the empty fields.',
  bn: 'কিছু বাদ পড়েছে। খালি ঘরগুলো পূরণ করুন।',
  ar: 'هناك خانة ناقصة. املأ الخانات الفارغة.',
};
const google = {
  en: "Google sign-in didn't work. Try again, or sign in with email.",
  bn: 'গুগল দিয়ে সাইন ইন হয়নি। আবার চেষ্টা করুন, অথবা ইমেইল দিয়ে সাইন ইন করুন।',
  ar: 'تعذّر تسجيل الدخول بحساب غوغل. حاول مرة أخرى، أو سجّل الدخول بالبريد الإلكتروني.',
};
const later = {
  en: "Life OS isn't answering right now. Try again in a moment.",
  bn: 'লাইফ ওএস এখন সাড়া দিচ্ছে না। একটু পরে আবার চেষ্টা করুন।',
  ar: 'لايف أو إس لا يستجيب الآن. حاول بعد قليل.',
};
const signInAgain = {
  en: 'You were signed out. Sign in again.',
  bn: 'আপনি সাইন আউট হয়ে গেছেন। আবার সাইন ইন করুন।',
  ar: 'انتهت جلستك. سجّل الدخول من جديد.',
};

const MESSAGES = [
  [/^Invalid email or password/, {
    en: "That email and password don't match.",
    bn: 'ইমেইল বা পাসওয়ার্ড ঠিক নেই।',
    ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  }],
  [/^An account already exists/, {
    en: 'There is already an account with this email. Sign in instead.',
    bn: 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। সাইন ইন করুন।',
    ar: 'يوجد حساب بهذا البريد من قبل. سجّل الدخول.',
  }],
  [/registered using Google/, {
    en: 'You opened this account with Google. Choose “Continue with Google”.',
    bn: 'এই অ্যাকাউন্ট গুগল দিয়ে খোলা। “গুগল দিয়ে চালিয়ে যান” বেছে নিন।',
    ar: 'فُتح هذا الحساب بغوغل. اختر «المتابعة بحساب غوغل».',
  }],
  [/already linked to a different Google/, {
    en: 'This email belongs to another Google account.',
    bn: 'এই ইমেইল অন্য একটি গুগল অ্যাকাউন্টের সঙ্গে যুক্ত।',
    ar: 'هذا البريد مرتبط بحساب غوغل آخر.',
  }],
  [/^Password must be at least 8/, {
    en: 'The password needs at least 8 characters.',
    bn: 'পাসওয়ার্ডে অন্তত ৮টি অক্ষর দিন।',
    ar: 'اجعل كلمة المرور ٨ أحرف على الأقل.',
  }],
  [/^The current password is not right/, {
    en: "The current password isn't right.",
    bn: 'এখনকার পাসওয়ার্ড ঠিক হয়নি।',
    ar: 'كلمة المرور الحالية غير صحيحة.',
  }],
  [/^That is not the email of this account/, {
    en: "That isn't the email of this account.",
    bn: 'এটি এই অ্যাকাউন্টের ইমেইল নয়।',
    ar: 'هذا ليس بريد هذا الحساب.',
  }],
  [/^Password must be at least 6/, {
    en: 'The password needs at least 6 characters.',
    bn: 'পাসওয়ার্ডে অন্তত ৬টি অক্ষর লাগবে।',
    ar: 'يجب أن تتكون كلمة المرور من ٦ أحرف على الأقل.',
  }],
  [/^Too many authentication attempts/, {
    en: 'Too many tries. Wait 15 minutes, then try again.',
    bn: 'অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।',
    ar: 'محاولات كثيرة. انتظر ١٥ دقيقة ثم حاول مرة أخرى.',
  }],
  [/^Amount must be a positive/, {
    en: 'Enter an amount above zero.',
    bn: 'শূন্যের চেয়ে বেশি পরিমাণ লিখুন।',
    ar: 'اكتب مبلغًا أكبر من صفر.',
  }],
  [/^Choose a valid date range/, {
    en: 'The first date must come before the last one.',
    bn: 'শুরুর তারিখ শেষের তারিখের আগে হতে হবে।',
    ar: 'يجب أن يسبق تاريخ البداية تاريخ النهاية.',
  }],
  [/^These events could not be read/, {
    en: "These events couldn't be read.",
    bn: 'ইভেন্টগুলো পড়া যায়নি।',
    ar: 'تعذّرت قراءة هذه المواعيد.',
  }],
  [/^This import could not be finished/, {
    en: "Not everything was imported. Try again.",
    bn: 'সব আনা যায়নি। আবার চেষ্টা করুন।',
    ar: 'لم يكتمل الاستيراد. حاول مرة أخرى.',
  }],
  [/^Google account email is not verified/, {
    en: "Google hasn't confirmed this email yet. Confirm it with Google first.",
    bn: 'গুগলে এই ইমেইল এখনো যাচাই হয়নি। আগে গুগলে যাচাই করুন।',
    ar: 'لم تؤكد غوغل هذا البريد بعد. أكّده لدى غوغل أولًا.',
  }],
  [/^A medical issue needs a doctor/, {
    en: 'With a medical issue, please see a doctor. This diet plan is not for you.',
    bn: 'শারীরিক সমস্যা থাকলে ডাক্তার দেখান। এই খাবারের পরিকল্পনা আপনার জন্য নয়।',
    ar: 'مع وجود مشكلة صحية راجع طبيبًا. خطة الطعام هذه لا تناسبك.',
  }],
  [/^The diet planner is for adults/, {
    en: 'The diet planner is for people aged 18 and over.',
    bn: 'খাবারের পরিকল্পনা ১৮ বছর বা তার বেশি বয়সীদের জন্য।',
    ar: 'خطة الطعام لمن بلغ ١٨ عامًا فأكثر.',
  }],
  [/^Losing weight from 65/, {
    en: 'From 65, talk to a doctor before losing weight. You can choose “Keep my weight and eat better”.',
    bn: '৬৫ বছর বা তার বেশি হলে ওজন কমানোর আগে ডাক্তারের সঙ্গে কথা বলুন। “ওজন ঠিক রেখে ভালো খাওয়া” বেছে নিতে পারেন।',
    ar: 'من سن ٦٥ تحدث إلى طبيب قبل إنقاص الوزن. يمكنك اختيار «الحفاظ على وزني مع أكل أفضل».',
  }],
  [/^A very low weight needs a doctor/, {
    en: 'Your weight is very low for your height. Please see a doctor before you change how you eat.',
    bn: 'উচ্চতার তুলনায় আপনার ওজন খুব কম। খাওয়ার নিয়ম বদলানোর আগে ডাক্তার দেখান।',
    ar: 'وزنك منخفض جدًا بالنسبة إلى طولك. راجع طبيبًا قبل أن تغيّر طريقة أكلك.',
  }],
  [/^This diet week is not over/, {
    en: 'This week is not over yet. You can plan the next one on its last day.',
    bn: 'এ সপ্তাহ এখনো শেষ হয়নি। শেষ দিনে পরের সপ্তাহ সাজাতে পারবেন।',
    ar: 'لم ينتهِ هذا الأسبوع بعد. يمكنك تخطيط الأسبوع التالي في آخر يوم منه.',
  }],
  [/^This meal is still to come/, {
    en: 'This meal is on a later day. Tick it when you have eaten it.',
    bn: 'এই খাবার সামনের কোনো দিনের। খাওয়ার পরে টিক দিন।',
    ar: 'هذه الوجبة ليوم قادم. علّمها بعد أن تأكلها.',
  }],
  [/^The planner is for people aged 16/, {
    en: 'The planner is for people aged 16 and over.',
    bn: 'এই পরিকল্পনা ১৬ বছর বা তার বেশি বয়সীদের জন্য।',
    ar: 'الخطة لمن بلغ ١٦ عامًا فأكثر.',
  }],
  [/^Losing weight under 18/, {
    en: 'Under 18, talk to a doctor before losing weight. You can choose “Get fit and healthy”.',
    bn: '১৮ বছরের কম হলে ওজন কমানোর আগে ডাক্তারের সঙ্গে কথা বলুন। “ফিট ও সুস্থ থাকা” বেছে নিতে পারেন।',
    ar: 'قبل سن ١٨ تحدث إلى طبيب قبل إنقاص الوزن. يمكنك اختيار «اللياقة والصحة».',
  }],
  [/^Check the body details/, {
    en: 'Check the age, height and weight.',
    bn: 'বয়স, উচ্চতা ও ওজন ঠিক আছে কি না দেখুন।',
    ar: 'تحقق من العمر والطول والوزن.',
  }],
  [/^That weight is too low/, {
    en: 'That weight is too low to be healthy at your height. Choose another goal or a higher target.',
    bn: 'আপনার উচ্চতায় এই ওজন সুস্থ থাকার জন্য খুব কম। অন্য লক্ষ্য বা বেশি ওজন বেছে নিন।',
    ar: 'هذا الوزن أقل من الصحي بالنسبة إلى طولك. اختر هدفًا آخر أو وزنًا أعلى.',
  }],
  [/^The target weight must be lower/, {
    en: 'To lose fat, the target must be lower than your weight now.',
    bn: 'চর্বি কমাতে লক্ষ্য ওজন এখনকার ওজনের চেয়ে কম হতে হবে।',
    ar: 'لخسارة الدهون يجب أن يكون الهدف أقل من وزنك الآن.',
  }],
  [/^The target weight must be higher/, {
    en: 'To build muscle, the target must be higher than your weight now.',
    bn: 'পেশি বাড়াতে লক্ষ্য ওজন এখনকার ওজনের চেয়ে বেশি হতে হবে।',
    ar: 'لبناء العضلات يجب أن يكون الهدف أعلى من وزنك الآن.',
  }],
  [/^Choose between 2 and 6 training days/, {
    en: 'Choose 2 to 6 days.',
    bn: '২ থেকে ৬ দিন বেছে নিন।',
    ar: 'اختر من يومين إلى ٦ أيام.',
  }],
  [/^This week is not finished/, {
    en: 'This week is not over yet. Finish or skip the open days first.',
    bn: 'এ সপ্তাহ এখনো শেষ হয়নি। আগে বাকি দিনগুলো শেষ করুন বা বাদ দিন।',
    ar: 'لم ينتهِ هذا الأسبوع بعد. أكمل الأيام المتبقية أو تخطَّها أولًا.',
  }],
  [/^This (week|day) is closed/, {
    en: 'This part of the plan can no longer be changed.',
    bn: 'পরিকল্পনার এই অংশ আর বদলানো যাবে না।',
    ar: 'لم يعد بالإمكان تغيير هذا الجزء من الخطة.',
  }],
  [/^This day already has handwriting/, {
    en: 'This day already has handwriting. Open that entry to add to it.',
    bn: 'এই দিনে আগেই হাতের লেখা আছে। যোগ করতে সেই লেখাটি খুলুন।',
    ar: 'لهذا اليوم كتابة بخط اليد من قبل. افتح تلك التدوينة لتضيف إليها.',
  }],
  [/^Handwriting could not be read/, {
    en: "Your handwriting couldn't be saved. Try again.",
    bn: 'হাতের লেখা সেভ হয়নি। আবার চেষ্টা করুন।',
    ar: 'تعذّر حفظ خط يدك. حاول مرة أخرى.',
  }],
  [/Google|invalid_token/, google],
  [/^(Session ended|Not authorized|User no longer exists)/, signInAgain],
  [/temporarily unavailable|Database connection|not available right now/, later],
  [/not found$/, gone],
  [/(is|are) required$|^Date parameter required|^Please provide|^Invalid user data|^No settings to save/, missing],
];

const known = (message) => MESSAGES.find(([pattern]) => pattern.test(message || ''))?.[1];

export const serverMessage = (language, message) => {
  const text = known(message);
  if (text) return text[language] || text.en;
  return language === 'en' ? message || '' : '';
};
