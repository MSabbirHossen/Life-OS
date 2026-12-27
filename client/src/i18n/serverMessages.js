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
