// Names the app itself brings along: foods, exercises, money categories,
// journal questions. They are saved in English, so that a record means the same
// in every language, and translated only when shown: English: [Bangla, Arabic].
import { formatMoney } from '../utils/hijri.js';

const FOODS = {
  'Chicken Breast': ['মুরগির বুকের মাংস', 'صدر دجاج'],
  'Chicken Breast (Cooked, Skinless)': ['মুরগির বুকের মাংস (রান্না করা, চামড়া ছাড়া)', 'صدر دجاج (مطبوخ، بلا جلد)'],
  'Chicken Thigh (Cooked)': ['মুরগির রান (রান্না করা)', 'فخذ دجاج (مطبوخ)'],
  'Boiled Egg': ['সিদ্ধ ডিম', 'بيض مسلوق'],
  'Egg White (Boiled)': ['ডিমের সাদা অংশ (সিদ্ধ)', 'بياض البيض (مسلوق)'],
  'Salmon Fillet (Grilled)': ['স্যামন মাছ (গ্রিল করা)', 'فيليه سلمون (مشوي)'],
  'Tuna Canned in Water': ['পানিতে রাখা টিনজাত টুনা', 'تونة معلبة بالماء'],
  'Lean Beef Steak (Cooked)': ['চর্বি ছাড়া গরুর মাংস (রান্না করা)', 'لحم بقري قليل الدهن (مطبوخ)'],
  'Ground Beef (90/10 Lean)': ['গরুর কিমা (কম চর্বির)', 'لحم بقري مفروم (قليل الدهن)'],
  'Whey Protein Scoop': ['এক স্কুপ হুই প্রোটিন', 'مغرفة بروتين مصل اللبن'],
  'Greek Yogurt (Plain, Non-fat)': ['গ্রিক দই (চিনি ও চর্বি ছাড়া)', 'زبادي يوناني (سادة، بلا دسم)'],
  'Cottage Cheese (Low-fat)': ['ছানা (কম চর্বির)', 'جبن قريش (قليل الدسم)'],
  'Tofu (Firm)': ['টফু (শক্ত)', 'توفو (متماسك)'],
  'White Rice (Cooked)': ['সাদা ভাত', 'أرز أبيض (مطبوخ)'],
  'Brown Rice': ['লাল চালের ভাত', 'أرز بني'],
  'Brown Rice (Cooked)': ['লাল চালের ভাত', 'أرز بني (مطبوخ)'],
  'Rolled Oats (Raw)': ['ওটস (কাঁচা)', 'شوفان (نيء)'],
  Oatmeal: ['ওটমিল', 'عصيدة الشوفان'],
  'Oatmeal (Cooked with water)': ['ওটমিল (পানিতে রান্না)', 'عصيدة الشوفان (بالماء)'],
  'Sweet Potato (Baked)': ['মিষ্টি আলু (পোড়ানো)', 'بطاطا حلوة (مشوية)'],
  'Boiled Potato': ['সিদ্ধ আলু', 'بطاطس مسلوقة'],
  'Whole Wheat Roti / Chapati': ['আটার রুটি', 'خبز شباتي من القمح الكامل'],
  'Whole Grain Bread Slice': ['এক টুকরা লাল পাউরুটি', 'شريحة خبز حبوب كاملة'],
  'Pasta (Cooked)': ['পাস্তা (রান্না করা)', 'معكرونة (مطبوخة)'],
  'Quinoa (Cooked)': ['কিনোয়া (রান্না করা)', 'كينوا (مطبوخة)'],
  Avocado: ['অ্যাভোকাডো', 'أفوكادو'],
  'Almonds (Raw)': ['কাঠবাদাম', 'لوز (نيء)'],
  Walnuts: ['আখরোট', 'جوز'],
  'Olive Oil': ['জলপাই তেল', 'زيت زيتون'],
  'Peanut Butter (Natural)': ['চিনাবাদামের মাখন', 'زبدة الفول السوداني (طبيعية)'],
  Banana: ['কলা', 'موز'],
  'Apple (Medium)': ['আপেল (মাঝারি)', 'تفاحة (متوسطة)'],
  Orange: ['কমলা', 'برتقال'],
  Blueberries: ['ব্লুবেরি', 'توت أزرق'],
  Strawberries: ['স্ট্রবেরি', 'فراولة'],
  'Watermelon Slice': ['এক ফালি তরমুজ', 'شريحة بطيخ'],
  'Medjool Date': ['মেদজুল খেজুর', 'تمر مجدول'],
  'Piaju (Lentil Fritter)': ['পেঁয়াজু', 'بياجو (فطائر عدس مقلية)'],
  'Beguni (Eggplant Fritter)': ['বেগুনি', 'بيغوني (باذنجان مقلي)'],
  'Chola Bhuna (Chickpea Curry)': ['ছোলা ভুনা', 'حمص مطبوخ بالبهارات'],
  'Haleem (Mixed Meat & Lentils)': ['হালিম', 'حليم (لحم وعدس)'],
  'Rooh Afza with Water': ['রুহ আফজা শরবত', 'شراب روح أفزا بالماء'],
  'Milk (Whole, Cow)': ['গরুর দুধ (সর তোলা নয়)', 'حليب بقري (كامل الدسم)'],
  'Food Item': ['খাবার', 'طعام'],
};

const EXERCISES = {
  'Barbell Bench Press': ['বারবেল বেঞ্চ প্রেস', 'ضغط الصدر بالبار'],
  'Incline Dumbbell Press': ['ইনক্লাইন ডাম্বেল প্রেস', 'ضغط صدر مائل بالدمبل'],
  'Decline Bench Press': ['ডিক্লাইন বেঞ্চ প্রেস', 'ضغط صدر منحدر لأسفل'],
  'Dumbbell Flyes': ['ডাম্বেল ফ্লাই', 'تفتيح الصدر بالدمبل'],
  'Push-ups': ['বুকডন', 'تمرين الضغط'],
  'Dips (Chest / Triceps)': ['ডিপস (বুক ও ট্রাইসেপস)', 'المتوازي (صدر وترايسبس)'],
  'Cable Crossover': ['কেবল ক্রসওভার', 'تفتيح الصدر بالكابل'],
  'Machine Chest Press': ['মেশিনে চেস্ট প্রেস', 'ضغط الصدر بالجهاز'],
  'Deadlift (Conventional)': ['ডেডলিফট', 'الرفعة الميتة'],
  'Barbell Bent-Over Row': ['বারবেল রো', 'تجديف بالبار منحنيًا'],
  'Pull-ups / Chin-ups': ['পুল-আপ', 'تمرين العقلة'],
  'Lat Pulldown': ['ল্যাট পুলডাউন', 'سحب علوي للظهر'],
  'Seated Cable Row': ['বসে কেবল রো', 'تجديف بالكابل جالسًا'],
  'Single-Arm Dumbbell Row': ['এক হাতে ডাম্বেল রো', 'تجديف بالدمبل بذراع واحدة'],
  'T-Bar Row': ['টি-বার রো', 'تجديف بالبار الأرضي'],
  'Face Pulls': ['ফেস পুল', 'سحب الكابل نحو الوجه'],
  'Barbell Back Squat': ['বারবেল স্কোয়াট', 'سكوات خلفي بالبار'],
  'Front Squat': ['সামনে বার রেখে স্কোয়াট', 'سكوات أمامي'],
  'Romanian Deadlift (RDL)': ['রোমানিয়ান ডেডলিফট', 'الرفعة الميتة الرومانية'],
  'Leg Press': ['লেগ প্রেস', 'ضغط الساقين'],
  'Walking Dumbbell Lunges': ['ডাম্বেল নিয়ে লাঞ্জ', 'طعن بالمشي مع الدمبل'],
  'Lying Hamstring Leg Curl': ['শুয়ে লেগ কার্ল', 'ثني الساقين مستلقيًا'],
  'Leg Extension': ['লেগ এক্সটেনশন', 'مد الساقين'],
  'Hip Thrust (Barbell)': ['বারবেল হিপ থ্রাস্ট', 'دفع الورك بالبار'],
  'Standing Calf Raises': ['দাঁড়িয়ে কাফ রেইজ', 'رفع السمانة واقفًا'],
  'Overhead Barbell Shoulder Press (OHP)': ['বারবেল শোল্ডার প্রেস', 'ضغط الكتف بالبار'],
  'Seated Dumbbell Shoulder Press': ['বসে ডাম্বেল শোল্ডার প্রেস', 'ضغط الكتف بالدمبل جالسًا'],
  'Dumbbell Lateral Raises': ['ডাম্বেল ল্যাটারাল রেইজ', 'رفع جانبي بالدمبل'],
  'Barbell Bicep Curl': ['বারবেল বাইসেপ কার্ল', 'ثني البايسبس بالبار'],
  'Dumbbell Hammer Curl': ['ডাম্বেল হ্যামার কার্ল', 'ثني المطرقة بالدمبل'],
  'Triceps Cable Rope Pushdown': ['ট্রাইসেপস পুশডাউন', 'دفع الترايسبس بالحبل'],
  'Skull Crushers (EZ Bar)': ['শুয়ে ট্রাইসেপস এক্সটেনশন', 'تمديد الترايسبس مستلقيًا'],
  'Plank (Timed)': ['প্ল্যাঙ্ক', 'البلانك'],
  'Hanging Leg Raises': ['ঝুলে পা তোলা', 'رفع الساقين معلقًا'],
  'Ab Wheel Rollout': ['অ্যাব হুইল', 'عجلة البطن'],
  'Cable Woodchoppers': ['কেবল উডচপার', 'لف الجذع بالكابل'],
  'Outdoor Running': ['বাইরে দৌড়', 'الجري في الهواء الطلق'],
  'Outdoor Running (6 mph / 10 km/h)': ['বাইরে দৌড় (ঘণ্টায় ১০ কিমি)', 'الجري في الهواء الطلق (١٠ كم/س)'],
  'Treadmill Jogging (5 mph / 8 km/h)': ['ট্রেডমিলে জগিং (ঘণ্টায় ৮ কিমি)', 'هرولة على السير (٨ كم/س)'],
  'Incline Treadmill Walking': ['ঢালু ট্রেডমিলে হাঁটা', 'المشي على سير مائل'],
  'Stationary Cycling': ['ব্যায়ামের সাইকেল', 'دراجة ثابتة'],
  'Stationary Cycling (Moderate)': ['ব্যায়ামের সাইকেল (মাঝারি গতি)', 'دراجة ثابتة (متوسط)'],
  'Stationary Cycling (Vigorous)': ['ব্যায়ামের সাইকেল (জোরে)', 'دراجة ثابتة (شديد)'],
  'Rowing Machine (Moderate)': ['রোয়িং মেশিন (মাঝারি গতি)', 'جهاز التجديف (متوسط)'],
  'Rowing Machine (Vigorous HIIT)': ['রোয়িং মেশিন (জোরে)', 'جهاز التجديف (شديد)'],
  'Elliptical Trainer': ['ইলিপটিক্যাল মেশিন', 'جهاز الإليبتيكال'],
  'StairMaster / Stepmill': ['সিঁড়ি ভাঙার মেশিন', 'جهاز صعود الدرج'],
  'Jump Rope (Skipping)': ['দড়িলাফ', 'نط الحبل'],
  'HIIT Circuit (Burpees, Mountain Climbers)': ['অল্প সময়ে জোরালো ব্যায়াম (বার্পি, মাউন্টেন ক্লাইম্বার)', 'تمارين متقطعة شديدة (بيربي وتسلق الجبل)'],
  'Swimming (Freestyle / Front Crawl)': ['সাঁতার', 'السباحة الحرة'],
  'Football / Soccer': ['ফুটবল', 'كرة القدم'],
  'Badminton / Tennis': ['ব্যাডমিন্টন বা টেনিস', 'الريشة أو التنس'],
  'Boxing / Heavy Bag Training': ['বক্সিং', 'الملاكمة'],
  'Yoga (Vinyasa Flow)': ['ইয়োগা', 'اليوغا'],
};

const NAMES = {
  'React 19': ['রিঅ্যাক্ট ১৯', 'رياكت ١٩'],
  'Next.js 14': ['নেক্সট জেএস ১৪', 'نكست جي إس ١٤'],
  'Node.js': ['নোড জেএস', 'نود جي إس'],
  Express: ['এক্সপ্রেস', 'إكسبريس'],
  'MongoDB / Prisma': ['মঙ্গোডিবি / প্রিজমা', 'مونغو دي بي / بريزما'],
  'Tailwind CSS': ['টেইলউইন্ড সিএসএস', 'تيلويند سي إس إس'],
  'Exploratory Training Academy': ['এক্সপ্লোরেটরি ট্রেনিং একাডেমি', 'أكاديمية التدريب الاستكشافي'],
  'Part-time Coder': ['পার্ট-টাইম কোডার', 'مبرمج بدوام جزئي'],
  ...FOODS,
  ...EXERCISES,

  // Money: spending
  'Food & Dining': ['খাবার', 'الطعام'],
  Breakfast: ['সকালের নাস্তা', 'الفطور'],
  Lunch: ['দুপুরের খাবার', 'الغداء'],
  Dinner: ['রাতের খাবার', 'العشاء'],
  Snack: ['হালকা নাস্তা', 'وجبة خفيفة'],
  Sahri: ['সাহরি', 'السحور'],
  Iftar: ['ইফতার', 'الإفطار'],
  Groceries: ['বাজার-সদাই', 'البقالة'],
  Restaurants: ['রেস্তোরাঁ', 'المطاعم'],
  'Coffee & Snacks': ['চা-কফি ও নাস্তা', 'القهوة والوجبات الخفيفة'],
  Delivery: ['খাবার ডেলিভারি', 'توصيل الطعام'],
  'Religion & Deen': ['দ্বীনি খরচ', 'الدين والعبادة'],
  'Umrah & Hajj': ['উমরাহ ও হজ', 'العمرة والحج'],
  Fitra: ['ফিতরা', 'زكاة الفطر'],
  Zakat: ['যাকাত', 'الزكاة'],
  Sadaqah: ['সদকা', 'الصدقة'],
  'Islamic Books': ['ইসলামি বই', 'كتب إسلامية'],
  Donations: ['দান', 'التبرعات'],
  'Giving Loan & Qard Hasan': ['ধার ও করজে হাসানা দেওয়া', 'إقراض وقرض حسن'],
  'Qard Hasan (Karze Hasana)': ['করজে হাসানা', 'قرض حسن'],
  'Giving Personal Loan': ['কাউকে ধার দেওয়া', 'إقراض شخص'],
  'Giving Family/Friends Loan': ['পরিবার বা বন্ধুকে ধার দেওয়া', 'إقراض الأهل أو الأصدقاء'],
  'Business Loan Disbursed': ['ব্যবসার জন্য ধার দেওয়া', 'إقراض لعمل تجاري'],
  'Emergency Lending': ['জরুরি ধার দেওয়া', 'إقراض طارئ'],
  'Technology & Cloud': ['প্রযুক্তি', 'التقنية'],
  'Cloud & Hosting': ['ক্লাউড ও হোস্টিং', 'الاستضافة والسحابة'],
  'AI Tools': ['এআই টুল', 'أدوات الذكاء الاصطناعي'],
  'Software Subscriptions': ['সফটওয়্যারের সাবস্ক্রিপশন', 'اشتراكات البرامج'],
  'Hardware & Gadgets': ['যন্ত্রপাতি ও গ্যাজেট', 'الأجهزة'],
  Domains: ['ডোমেইন', 'النطاقات'],
  'Housing & Rent': ['বাসা ও ভাড়া', 'السكن والإيجار'],
  Rent: ['বাসা ভাড়া', 'الإيجار'],
  Maintenance: ['মেরামত', 'الصيانة'],
  Furniture: ['আসবাব', 'الأثاث'],
  'Home Improvement': ['ঘরের কাজ', 'تحسين المنزل'],
  'Bills & Utilities': ['বিল', 'الفواتير'],
  Electricity: ['বিদ্যুৎ', 'الكهرباء'],
  Water: ['পানি', 'الماء'],
  Internet: ['ইন্টারনেট', 'الإنترنت'],
  'Mobile Recharge': ['মোবাইল রিচার্জ', 'شحن الهاتف'],
  Gas: ['গ্যাস', 'الغاز'],
  Transportation: ['যাতায়াত', 'المواصلات'],
  Fuel: ['জ্বালানি', 'الوقود'],
  'Public Transit': ['বাস ও ট্রেন', 'النقل العام'],
  'Taxi/Rideshare (Uber)': ['ট্যাক্সি বা উবার', 'تاكسي أو أوبر'],
  'Vehicle Maintenance': ['গাড়ি মেরামত', 'صيانة السيارة'],
  'Shopping & Apparel': ['কেনাকাটা', 'التسوق'],
  Clothing: ['জামাকাপড়', 'الملابس'],
  Electronics: ['ইলেকট্রনিকস', 'الإلكترونيات'],
  'Personal Care': ['নিজের যত্ন', 'العناية الشخصية'],
  Accessories: ['টুকিটাকি অনুষঙ্গ', 'الإكسسوارات'],
  'Health & Fitness': ['স্বাস্থ্য ও ব্যায়াম', 'الصحة واللياقة'],
  'Gym & Training': ['জিম ও প্রশিক্ষণ', 'النادي والتدريب'],
  Medical: ['চিকিৎসা', 'العلاج'],
  Pharmacy: ['ওষুধ', 'الأدوية'],
  Supplements: ['সাপ্লিমেন্ট', 'المكملات الغذائية'],
  'Education & Courses': ['পড়াশোনা ও কোর্স', 'التعليم والدورات'],
  Books: ['বই', 'الكتب'],
  'Courses & Certifications': ['কোর্স ও সনদ', 'الدورات والشهادات'],
  Tuition: ['পড়ার খরচ', 'الرسوم الدراسية'],
  'Software Tools': ['সফটওয়্যার', 'البرامج'],
  'Gifts & Family': ['উপহার ও পরিবার', 'الهدايا والعائلة'],
  'Family Support': ['পরিবারের সহায়তা', 'دعم العائلة'],
  Gifts: ['উপহার', 'الهدايا'],
  Celebrations: ['অনুষ্ঠান', 'المناسبات'],
  'Other Expense': ['অন্যান্য খরচ', 'مصروفات أخرى'],
  Miscellaneous: ['বিবিধ', 'متفرقات'],
  Uncategorized: ['ক্যাটেগরি ছাড়া', 'بلا تصنيف'],
  // Money: income
  Salary: ['বেতন', 'الراتب'],
  'Full-time': ['পূর্ণকালীন চাকরি', 'دوام كامل'],
  'Part-time': ['খণ্ডকালীন চাকরি', 'دوام جزئي'],
  Bonus: ['বোনাস', 'مكافأة'],
  'Salary & Wages': ['বেতন ও মজুরি', 'الراتب والأجور'],
  'Monthly Salary': ['মাসিক বেতন', 'الراتب الشهري'],
  'Bonus & Incentives': ['বোনাস', 'المكافآت والحوافز'],
  Overtime: ['ওভারটাইম', 'العمل الإضافي'],
  Allowances: ['ভাতা', 'البدلات'],
  Allowance: ['ভাতা', 'بدل'],
  'Freelance & Business': ['ফ্রিল্যান্স ও ব্যবসা', 'العمل الحر والتجارة'],
  'Client Projects': ['ক্লায়েন্টের কাজ', 'مشاريع العملاء'],
  Consulting: ['পরামর্শ দেওয়া', 'الاستشارات'],
  Sales: ['বিক্রি', 'المبيعات'],
  'Digital Sales': ['অনলাইন বিক্রি', 'المبيعات الرقمية'],
  'Contract Work': ['চুক্তিভিত্তিক কাজ', 'عمل بعقد'],
  'Loan Payback & Return': ['ধার ফেরত পাওয়া', 'استرداد القروض'],
  'Loan Repayment Received (Payback)': ['ধারের টাকা ফেরত', 'سداد قرض مستلم'],
  'Qard Hasan (Karze Hasana) Returned': ['করজে হাসানা ফেরত', 'استرداد قرض حسن'],
  'Personal Loan Payback': ['ব্যক্তিগত ধার ফেরত', 'استرداد قرض شخصي'],
  'Refunds & Reimbursements': ['টাকা ফেরত', 'المبالغ المستردة'],
  Refund: ['টাকা ফেরত', 'مبلغ مسترد'],
  'Investments & Dividends': ['বিনিয়োগ ও লভ্যাংশ', 'الاستثمارات والأرباح'],
  Investment: ['বিনিয়োগ', 'الاستثمار'],
  Dividends: ['লভ্যাংশ', 'توزيعات الأرباح'],
  'Stock Dividends': ['শেয়ারের লভ্যাংশ', 'أرباح الأسهم'],
  Crypto: ['ক্রিপ্টো', 'العملات الرقمية'],
  Stocks: ['শেয়ার', 'الأسهم'],
  'Real Estate': ['জমি ও বাড়ি', 'العقارات'],
  'Profit Share': ['লাভের অংশ', 'حصة من الأرباح'],
  'Real Estate / Rent': ['জমি, বাড়ি বা ভাড়া', 'العقارات أو الإيجار'],
  'Savings Profit': ['সঞ্চয়ের মুনাফা', 'أرباح المدخرات'],
  'Gift & Support': ['উপহার ও সহায়তা', 'الهدايا والدعم'],
  'Family Gift': ['পরিবারের উপহার', 'هدية من العائلة'],
  'Financial Aid': ['আর্থিক সহায়তা', 'مساعدة مالية'],
  'Other Income': ['অন্যান্য আয়', 'دخل آخر'],
  'Account Transfer': ['অ্যাকাউন্ট বদল', 'تحويل بين الحسابات'],
  'Currency Exchange': ['মুদ্রা বিনিময়', 'صرف عملات'],
  Transfer: ['স্থানান্তর', 'تحويل'],
  Savings: ['সঞ্চয়', 'المدخرات'],
  'Investment Account': ['বিনিয়োগ অ্যাকাউন্ট', 'حساب الاستثمار'],
  'Cash Withdrawal': ['নগদ তোলা', 'سحب نقدي'],
  // Money: ways to pay
  Cash: ['নগদ', 'نقدًا'],
  'Bank Transfer': ['ব্যাংক', 'تحويل بنكي'],
  'Debit Card': ['ডেবিট কার্ড', 'بطاقة خصم'],
  'Credit Card': ['ক্রেডিট কার্ড', 'بطاقة ائتمان'],
  'Mobile Wallet (bKash/Nagad)': ['বিকাশ বা নগদ অ্যাপ', 'محفظة الهاتف'],
  'Mobile Banking (bKash/Nagad)': ['বিকাশ বা নগদ অ্যাপ', 'محفظة الهاتف'],
  'Account/Transfer': ['অ্যাকাউন্ট', 'حساب'],
  Other: ['অন্যান্য', 'أخرى'],

  // Goals and time
  Health: ['স্বাস্থ্য', 'الصحة'],
  Career: ['ক্যারিয়ার', 'العمل'],
  Learning: ['শেখা', 'التعلّم'],
  Spiritual: ['দ্বীন', 'العبادة'],
  Financial: ['টাকা-পয়সা', 'المال'],
  Personal: ['ব্যক্তিগত', 'شخصي'],
  Work: ['কাজ', 'العمل'],
  Study: ['পড়াশোনা', 'الدراسة'],
  Fitness: ['ব্যায়াম', 'الرياضة'],
  Islamic: ['ইবাদত', 'العبادات'],
  'Personal Task': ['নিজের কাজ', 'مهام شخصية'],
  Social: ['মানুষের সঙ্গে', 'اجتماعي'],
  Sleep: ['ঘুম', 'النوم'],
  'Time Waste': ['নষ্ট সময়', 'وقت ضائع'],

  // Journal: kinds of question and the tags added by themselves
  gratitude: ['কৃতজ্ঞতা', 'الامتنان'],
  growth: ['নিজেকে গড়া', 'تطوير الذات'],
  deen: ['দ্বীন', 'الدين'],
  productivity: ['কাজ', 'الإنجاز'],
  relationships: ['সম্পর্ক', 'العلاقات'],
  mindset: ['মনের অবস্থা', 'الحالة النفسية'],
  discipline: ['নিয়মানুবর্তিতা', 'الانضباط'],
  '#study': ['#পড়াশোনা', '#دراسة'],
  '#fitness': ['#ব্যায়াম', '#رياضة'],
  '#islamic': ['#ইবাদত', '#عبادة'],
  '#finance': ['#টাকা', '#مال'],
  '#productivity': ['#কাজ', '#إنجاز'],

  // Journal questions
  'What went well today?': ['আজ কী ভালো হয়েছে?', 'ما الذي سار جيدًا اليوم؟'],
  'What was the hardest decision you made today?': ['আজ সবচেয়ে কঠিন সিদ্ধান্ত কোনটি ছিল?', 'ما أصعب قرار اتخذته اليوم؟'],
  'Name three things you are thankful for.': ['তিনটি জিনিসের নাম লিখুন, যার জন্য আপনি কৃতজ্ঞ।', 'اذكر ثلاثة أشياء تشكر الله عليها.'],
  'How was your salah today?': ['আজ আপনার সালাত কেমন হয়েছে?', 'كيف كانت صلاتك اليوم؟'],
  'What did you finish today?': ['আজ কী শেষ করেছেন?', 'ماذا أنهيت اليوم؟'],
  'Who did you spend time with today?': ['আজ কার সঙ্গে সময় কাটিয়েছেন?', 'مع من قضيت وقتك اليوم؟'],
  'What would make tomorrow easier?': ['কী করলে আগামীকাল সহজ হবে?', 'ما الذي يجعل الغد أسهل؟'],
  'What is your main intention for tomorrow?': ['আগামীকালের জন্য আপনার প্রধান নিয়ত কী?', 'ما نيتك الأولى للغد؟'],
  'What would you do differently today?': ['আজকের দিন আবার পেলে কী অন্যভাবে করতেন?', 'ما الذي كنت ستفعله اليوم بطريقة مختلفة؟'],
  'What tired you out today?': ['আজ কীসে ক্লান্ত হয়েছেন?', 'ما الذي أتعبك اليوم؟'],
  'What did you learn about yourself today?': ['আজ নিজের সম্পর্কে কী জানলেন?', 'ماذا عرفت عن نفسك اليوم؟'],
  'What did not go to plan today?': ['আজ কোনটি পরিকল্পনামতো হয়নি?', 'ما الذي لم يسر كما خططت اليوم؟'],
  'What do you often forget to be thankful for?': ['কোন জিনিসের শুকরিয়া আদায় করতে প্রায়ই ভুলে যান?', 'ما النعمة التي تنسى شكرها كثيرًا؟'],
  'What are you worried about?': ['কী নিয়ে চিন্তায় আছেন?', 'ما الذي يقلقك؟'],
  'How did you feel today, and why?': ['আজ কেমন লেগেছে, আর কেন?', 'كيف كان شعورك اليوم، ولماذا؟'],
  'What did you learn today?': ['আজ কী শিখলেন?', 'ماذا تعلمت اليوم؟'],
  'What did you do for your health today?': ['আজ নিজের স্বাস্থ্যের জন্য কী করেছেন?', 'ماذا فعلت لصحتك اليوم؟'],
  'When were you patient today?': ['আজ কখন ধৈর্য ধরেছেন?', 'متى صبرت اليوم؟'],
  'Which ayah or hadith did you think about today?': ['আজ কোন আয়াত বা হাদিস নিয়ে ভেবেছেন?', 'أي آية أو حديث تأملت فيه اليوم؟'],
  'What do you need to do first tomorrow?': ['আগামীকাল সবার আগে কী করতে হবে?', 'ما أول ما عليك فعله غدًا؟'],
  'What did you try for the first time?': ['প্রথমবারের মতো কী করে দেখলেন?', 'ما الذي جربته لأول مرة؟'],
  'How much time did you spend on your phone?': ['ফোনে কতটা সময় গেছে?', 'كم من الوقت قضيت على هاتفك؟'],
  'What made you laugh today?': ['আজ কীসে হেসেছেন?', 'ما الذي أضحكك اليوم؟'],
  'What have you been putting off?': ['কোন কাজটা ফেলে রেখেছেন?', 'ما الأمر الذي تؤجله؟'],
  'What did you spend money on today? Was it worth it?': ['আজ কীসে টাকা খরচ করেছেন? খরচটা কি ঠিক ছিল?', 'على ماذا أنفقت اليوم؟ وهل كان يستحق؟'],
  'What did you enjoy today?': ['আজ কী উপভোগ করেছেন?', 'ما الذي استمتعت به اليوم؟'],
  'What conversation do you remember from today?': ['আজকের কোন কথাবার্তা মনে আছে?', 'أي حديث دار اليوم ما زلت تذكره؟'],
  'Did you get enough rest?': ['যথেষ্ট বিশ্রাম পেয়েছেন?', 'هل أخذت قسطًا كافيًا من الراحة؟'],
  'What did you do today even though you did not feel like it?': ['ইচ্ছা না থাকলেও আজ কোন কাজটা করেছেন?', 'ما الذي فعلته اليوم رغم أنك لم ترغب فيه؟'],
  'What do you want to remember about today?': ['আজকের কোন কথাটা মনে রাখতে চান?', 'ما الذي تريد أن تتذكره من هذا اليوم؟'],
};

const COLUMN = { bn: 0, ar: 1 };
const squash = (text) => String(text ?? '').trim().toLowerCase();

const byEnglish = new Map(Object.entries(NAMES).map(([en, names]) => [squash(en), names]));
const byName = Object.fromEntries(
  Object.entries(COLUMN).map(([lang, i]) => {
    const map = new Map();
    for (const [en, names] of Object.entries(NAMES)) if (!map.has(squash(names[i]))) map.set(squash(names[i]), en);
    return [lang, map];
  })
);

const known = (language, name) => byEnglish.get(squash(name))?.[COLUMN[language]];

/** A built-in name in the reader's language. Anything the user wrote stays as it is. */
export const nameOf = (language, name) => {
  if (!name || !(language in COLUMN)) return name;
  const whole = known(language, name);
  if (whole) return whole;
  // "Food & Dining (Lunch)": a category with its kind.
  const [, first, second] = /^(.+?) \((.+)\)$/.exec(name) || [];
  if (first && known(language, first)) return `${known(language, first)} (${known(language, second) || second})`;
  // Titles the server writes for money that moved: "Transfer: Cash → Bank Transfer"
  // and "Exchange: 100 USD → 12000 BDT".
  const [, move, from, to] = /^(Transfer|Exchange): (.+) → (.+)$/.exec(name) || [];
  if (!move) return name;
  const side = (text) => {
    const [, amount, currency] = /^([\d.]+) ([A-Z]{3})$/.exec(text) || [];
    return currency ? formatMoney(amount, currency, language) : known(language, text) || text;
  };
  const title = known(language, move === 'Transfer' ? 'Transfer' : 'Currency Exchange');
  return `${title}: ${side(from)} ${language === 'ar' ? '←' : '→'} ${side(to)}`;
};

/** The saved (English) name for one shown or typed in the reader's language. */
export const englishName = (language, text) => byName[language]?.get(squash(text)) || text;

/**
 * The words to search for: what the reader typed and the English names it
 * stands for, as the foods and exercises are listed in English. `kind` is
 * 'foods' or 'exercises'.
 */
export const searchWords = (language, text, kind) => {
  const query = squash(text);
  if (!(language in COLUMN)) return [text.trim()];
  const names = Object.entries(kind === 'foods' ? FOODS : EXERCISES)
    .filter(([, translated]) => squash(translated[COLUMN[language]]).includes(query))
    .map(([en]) => en);
  return [text.trim(), ...names.slice(0, 4)];
};
