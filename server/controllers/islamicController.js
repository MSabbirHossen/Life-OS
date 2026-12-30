import { syncAutoHabits, syncSalah } from '../utils/autoHabits.js';
import { missedCounts, setOwed, withMissed } from '../utils/qada.js';
import { SalahLog } from '../models/SalahLog.js';
import { SalahVow } from '../models/SalahVow.js';
import { QuranLog } from '../models/QuranLog.js';
import { AdhkarLog } from '../models/AdhkarLog.js';
import { DhikrCount } from '../models/DhikrCount.js';
import { HadithLog } from '../models/HadithLog.js';
import { QadaLog } from '../models/QadaLog.js';
import { IslamicFast } from '../models/IslamicFast.js';

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Witr'];

// --- Daily 5 Salah ---

export const getSalahLogs = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'Date parameter required' });

    const logs = await SalahLog.find({ userId: req.user._id, date });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch salah logs' });
  }
};

export const logSalah = async (req, res) => {
  try {
    const { date, salah, prayerName, status } = req.body;
    const name = prayerName || salah;
    if (!date || !name || !status) {
      return res.status(400).json({ message: 'Date, prayer name, and status are required' });
    }

    // Taking the mark back leaves nothing recorded.
    if (status === 'pending' || status === 'unlogged') {
      await SalahLog.deleteOne({ userId: req.user._id, date, salah: name });
      await syncSalah(req.user._id, name, date);
      return res.json({ date, salah: name, status: 'pending' });
    }

    // Saying "missed" again changes nothing.
    if (status === 'missed') {
      const same = await SalahLog.findOne({ userId: req.user._id, date, salah: name, status });
      if (same) return res.json(same);
    }

    const log = await SalahLog.findOneAndUpdate(
      { userId: req.user._id, date, salah: name },
      { status, inQada: status === 'missed' },
      { new: true, upsert: true }
    );
    await syncSalah(req.user._id, name, date);

    res.json(log);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to log salah' });
  }
};

export const getSalahSummary = async (req, res) => {
  try {
    const { date } = req.query;
    const allLogs = await SalahLog.find({ userId: req.user._id });
    const todayLogs = date ? await SalahLog.find({ userId: req.user._id, date }) : [];

    const expected = 5;
    const completed = todayLogs.filter((l) => l.status === 'onTime' || l.status === 'jamaah' || l.status === 'late' || l.status === 'qada').length;
    const remaining = Math.max(0, expected - completed);

    const counts = {
      onTime: allLogs.filter((l) => l.status === 'onTime').length,
      jamaah: allLogs.filter((l) => l.status === 'jamaah').length,
      late: allLogs.filter((l) => l.status === 'late').length,
      missed: allLogs.filter((l) => l.status === 'missed').length,
      qada: allLogs.filter((l) => l.status === 'qada').length,
    };

    res.json({
      expected,
      completed,
      remaining,
      counts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch salah summary' });
  }
};

// --- Qada (Missing & Make-up) Prayers ---

export const getQadaLogs = async (req, res) => {
  try {
    let qadaRecords = await QadaLog.find({ userId: req.user._id });

    // Initialize all 5 prayers if not existing
    if (qadaRecords.length < 5) {
      const missing = PRAYERS.filter((p) => !qadaRecords.some((q) => q.prayerName === p));
      try {
        await QadaLog.insertMany(
          missing.map((prayerName) => ({ userId: req.user._id, prayerName, totalOwed: 0, totalCompleted: 0 })),
          { ordered: false }
        );
      } catch (err) {
        // A simultaneous request already created some of these records
        if (err.code !== 11000) throw err;
      }
      qadaRecords = await QadaLog.find({ userId: req.user._id });
    }

    const counts = await missedCounts(req.user._id);
    res.json(qadaRecords.map((record) => withMissed(record, counts)));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch Qada logs' });
  }
};

// `totalOwed` sets the whole amount owed, `addOwed` adds to it.
export const updateQada = async (req, res) => {
  try {
    const { prayerName, prayers, totalOwed, addOwed, incrementCompleted, setCompleted } = req.body;
    const amounts = [totalOwed, addOwed, incrementCompleted, setCompleted].filter((n) => n !== undefined);
    if (amounts.some((n) => !Number.isFinite(Number(n)))) {
      return res.status(400).json({ message: 'Amount must be a positive number' });
    }

    // Several prayers at once: a list, or 'All'.
    const list = [prayers, prayerName].find(Array.isArray) || (prayerName === 'All' ? PRAYERS : null);
    if (!list && !prayerName) return res.status(400).json({ message: 'Prayer name is required' });

    const counts = await missedCounts(req.user._id);
    const updated = [];
    for (const name of list || [prayerName]) {
      const record =
        (await QadaLog.findOne({ userId: req.user._id, prayerName: name })) ||
        new QadaLog({ userId: req.user._id, prayerName: name, totalOwed: 0, totalCompleted: 0 });

      if (totalOwed !== undefined) await setOwed(record, Math.max(0, Number(totalOwed)), counts);
      if (addOwed) record.totalOwed = Math.max(0, record.totalOwed + Number(addOwed));
      if (incrementCompleted) record.totalCompleted = Math.max(0, record.totalCompleted + Number(incrementCompleted));
      if (setCompleted !== undefined) record.totalCompleted = Math.max(0, Number(setCompleted));
      await record.save();
      updated.push(withMissed(record, counts));
    }
    res.json(list ? updated : updated[0]);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update Qada record' });
  }
};

// --- Hadith Logs ---

export const getHadithLogs = async (req, res) => {
  try {
    const hadiths = await HadithLog.find({ userId: req.user._id }).sort({ date: -1, createdAt: -1 });
    res.json(hadiths);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch hadith logs' });
  }
};

// A verse or hadith marked as read in the app says which one it is ('quran-261') and when.
const readMark = ({ verseItem, readAt }) =>
  /^[a-z]{1,20}-\d{1,6}$/.test(verseItem) && Number.isFinite(readAt) ? { verseItem, readAt } : null;

// Two devices can mark the same text on the same day: it stays one entry.
const findMarked = (Model, userId, date, mark) =>
  mark ? Model.findOne({ userId, date, verseItem: mark.verseItem }) : null;

// Everything marked as read, on any device.
export const getReadMarks = async (req, res) => {
  try {
    const filter = { userId: req.user._id, verseItem: { $exists: true } };
    const lists = await Promise.all([QuranLog, HadithLog].map((Model) => Model.find(filter).select('verseItem readAt').lean()));
    res.json(lists.flat().map((e) => ({ id: e._id, item: e.verseItem, at: e.readAt })));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch read verses' });
  }
};

export const createHadithLog = async (req, res) => {
  try {
    const { date, text, narrator, reference, bookRef, reflection } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Hadith text is required' });

    const day = date || new Date().toISOString().split('T')[0];
    const mark = readMark(req.body);
    const marked = await findMarked(HadithLog, req.user._id, day, mark);
    if (marked) return res.json(marked);

    const hadith = await HadithLog.create({
      userId: req.user._id,
      date: day,
      ...mark,
      text: text.trim(),
      narrator: narrator?.trim() || '',
      reference: (reference !== undefined ? reference : bookRef)?.trim() || '',
      reflection: reflection?.trim() || '',
    });
    await syncAutoHabits(req.user._id, ['hadith'], [day]);

    res.status(201).json(hadith);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to log hadith' });
  }
};

export const updateHadithLog = async (req, res) => {
  try {
    const hadith = await HadithLog.findOne({ _id: req.params.id, userId: req.user._id });
    if (!hadith) return res.status(404).json({ message: 'Hadith log not found' });

    const { date, text, narrator, reference, bookRef, reflection } = req.body;
    const oldDate = hadith.date;
    if (date) hadith.date = date;
    if (text) hadith.text = text.trim();
    if (narrator !== undefined) hadith.narrator = narrator.trim();
    const ref = reference !== undefined ? reference : bookRef;
    if (ref !== undefined) hadith.reference = ref.trim();
    if (reflection !== undefined) hadith.reflection = reflection.trim();

    Object.assign(hadith, readMark(req.body));

    await hadith.save();
    await syncAutoHabits(req.user._id, ['hadith'], [oldDate, hadith.date]);
    res.json(hadith);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update hadith' });
  }
};

export const deleteHadithLog = async (req, res) => {
  try {
    const hadith = await HadithLog.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!hadith) return res.status(404).json({ message: 'Hadith log not found' });
    await syncAutoHabits(req.user._id, ['hadith'], [hadith.date]);
    res.json({ message: 'Hadith deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete hadith' });
  }
};

// --- Vows (Nazr & Commitments) ---

export const getVows = async (req, res) => {
  try {
    const vows = await SalahVow.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json(vows);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch vows' });
  }
};

export const createVow = async (req, res) => {
  try {
    const { description, targetDate, title, relatedSalah, notes } = req.body;
    const vowTitle = description?.trim() || title?.trim();
    if (!vowTitle) return res.status(400).json({ message: 'Vow description is required' });

    const vow = await SalahVow.create({
      userId: req.user._id,
      title: vowTitle,
      relatedSalah: relatedSalah || 'All',
      startDate: targetDate || new Date().toISOString().split('T')[0],
      targetDate: targetDate || '',
      notes: notes?.trim() || '',
    });

    res.status(201).json(vow);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to create vow' });
  }
};

export const updateVow = async (req, res) => {
  try {
    const vow = await SalahVow.findOne({ _id: req.params.id, userId: req.user._id });
    if (!vow) return res.status(404).json({ message: 'Vow not found' });

    const { title, description, targetDate, relatedSalah, notes, isCompleted, status } = req.body;
    const vowTitle = title?.trim() || description?.trim();
    if (vowTitle) vow.title = vowTitle;
    if (targetDate !== undefined) vow.targetDate = targetDate;
    if (relatedSalah !== undefined) vow.relatedSalah = relatedSalah;
    if (notes !== undefined) vow.notes = notes.trim();

    if (isCompleted !== undefined) {
      vow.status = isCompleted ? 'Completed' : 'Active';
    } else if (status) {
      vow.status = status;
    }

    await vow.save();
    res.json(vow);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update vow' });
  }
};

export const deleteVow = async (req, res) => {
  try {
    const vow = await SalahVow.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!vow) return res.status(404).json({ message: 'Vow not found' });
    res.json({ message: 'Vow deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete vow' });
  }
};

// --- Quran & Adhkar ---

// Single verses are logged with 0 pages; without a number, a reading counts as one page.
const pagesOf = (value) => (value === 0 || value === '0' ? 0 : Number(value) || 1);

export const getQuranLogs = async (req, res) => {
  try {
    const { date } = req.query;
    const filter = { userId: req.user._id };
    if (date) filter.date = date;

    const logs = await QuranLog.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch Quran logs' });
  }
};

export const logQuran = async (req, res) => {
  try {
    const { date, surahName, surah, pagesRead, ayatsRead, notes } = req.body;
    if (!date) return res.status(400).json({ message: 'Date is required' });

    const name = (surahName !== undefined ? surahName : surah)?.trim() || '';
    const mark = readMark(req.body);
    const marked = await findMarked(QuranLog, req.user._id, date, mark);
    if (marked) return res.json(marked);

    const log = await QuranLog.create({
      userId: req.user._id,
      date,
      ...mark,
      surah: name,
      surahName: name,
      pagesRead: pagesOf(pagesRead),
      ayatsRead: ayatsRead !== undefined ? ayatsRead : 0,
      notes: notes?.trim() || '',
    });
    await syncAutoHabits(req.user._id, ['quran'], [date]);

    res.status(201).json(log);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to log Quran' });
  }
};

export const updateQuranLog = async (req, res) => {
  try {
    const log = await QuranLog.findOne({ _id: req.params.id, userId: req.user._id });
    if (!log) return res.status(404).json({ message: 'Quran log not found' });

    const { date, surahName, surah, pagesRead, ayatsRead, notes } = req.body;
    const oldDate = log.date;
    if (date) log.date = date;
    const name = (surahName !== undefined ? surahName : surah);
    if (name !== undefined) {
      log.surah = name.trim();
      log.surahName = name.trim();
    }
    if (pagesRead !== undefined) log.pagesRead = pagesOf(pagesRead);
    if (ayatsRead !== undefined) log.ayatsRead = ayatsRead;
    Object.assign(log, readMark(req.body));
    if (notes !== undefined) log.notes = notes.trim();

    await log.save();
    await syncAutoHabits(req.user._id, ['quran'], [oldDate, log.date]);
    res.json(log);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update Quran log' });
  }
};

export const deleteQuranLog = async (req, res) => {
  try {
    const log = await QuranLog.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!log) return res.status(404).json({ message: 'Quran log not found' });
    await syncAutoHabits(req.user._id, ['quran'], [log.date]);
    res.json({ message: 'Quran log deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete Quran log' });
  }
};

export const getAdhkarLog = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'Date is required' });

    const log = await AdhkarLog.findOne({ userId: req.user._id, date });
    res.json(log || { date, morningCompleted: false, eveningCompleted: false });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch Adhkar' });
  }
};

export const logAdhkar = async (req, res) => {
  try {
    const { date, morningCompleted, eveningCompleted } = req.body;
    if (!date) return res.status(400).json({ message: 'Date is required' });

    const log = await AdhkarLog.findOneAndUpdate(
      { userId: req.user._id, date },
      {
        morningCompleted: morningCompleted !== undefined ? morningCompleted : false,
        eveningCompleted: eveningCompleted !== undefined ? eveningCompleted : false,
      },
      { new: true, upsert: true }
    );

    res.json(log);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to log Adhkar' });
  }
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DHIKR_SETS = ['morning', 'evening', 'prayer', 'sleep', 'any'];

// { set: { dhikr: times } } with only known sets, plain names and real numbers; null if it is not that.
const cleanSaid = (said) => {
  if (!said || typeof said !== 'object' || Array.isArray(said)) return null;
  const clean = {};
  for (const [set, dhikrs] of Object.entries(said)) {
    if (!DHIKR_SETS.includes(set) || !dhikrs || typeof dhikrs !== 'object') return null;
    const entries = Object.entries(dhikrs);
    if (entries.length > 50) return null;
    for (const [id, times] of entries) {
      if (!/^[A-Za-z]{1,30}$/.test(id) || !Number.isInteger(times) || times < 0 || times > 1000000) return null;
    }
    const kept = entries.filter(([, times]) => times > 0);
    if (kept.length) clean[set] = Object.fromEntries(kept);
  }
  return clean;
};

// One device's whole total for a day; replaces what that device sent before.
export const saveDhikrCounts = async (req, res) => {
  try {
    const { date, device } = req.body;
    const said = cleanSaid(req.body.said);
    if (!DAY.test(date) || !/^[a-z0-9]{8,32}$/.test(device) || !said) {
      return res.status(400).json({ message: 'Invalid dhikr counts' });
    }

    const save = () =>
      DhikrCount.updateOne({ userId: req.user._id, date, device }, { $set: { said } }, { upsert: true });
    // Two first sends at once: the second finds the document the first one made.
    await save().catch((error) => (error.code === 11000 ? save() : Promise.reject(error)));

    res.json({ date, said });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to save dhikr counts' });
  }
};

// Each day with something said or ticked, newest first.
export const getDhikrHistory = async (req, res) => {
  try {
    const { from, to } = req.query;
    if (!DAY.test(from) || !DAY.test(to)) return res.status(400).json({ message: 'from and to are required' });

    const query = { userId: req.user._id, date: { $gte: from, $lte: to } };
    const [counts, logs] = await Promise.all([DhikrCount.find(query).lean(), AdhkarLog.find(query).lean()]);

    const days = new Map();
    const dayOf = (date) => {
      if (!days.has(date)) days.set(date, { date, morning: false, evening: false, said: {} });
      return days.get(date);
    };
    for (const log of logs) {
      if (!log.morningCompleted && !log.eveningCompleted) continue;
      const day = dayOf(log.date);
      day.morning ||= log.morningCompleted;
      day.evening ||= log.eveningCompleted;
    }
    for (const { date, said } of counts) {
      for (const [set, dhikrs] of Object.entries(said || {})) {
        const total = (dayOf(date).said[set] ||= {});
        for (const [id, times] of Object.entries(dhikrs)) total[id] = (total[id] || 0) + times;
      }
    }

    res.json([...days.values()].sort((a, b) => (a.date < b.date ? 1 : -1)));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch dhikr history' });
  }
};

// --- Islamic Fast Tracker (Sawm / Siyam) ---

export const getIslamicFasts = async (req, res) => {
  try {
    const { date, year, limit } = req.query;
    const query = { userId: req.user._id };
    if (date) query.date = date;
    else if (year) query.date = new RegExp(`^${year}`);

    const fasts = await IslamicFast.find(query)
      .sort({ date: -1 })
      .limit(limit ? Number(limit) : 100);

    res.json(fasts);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch Islamic fasts' });
  }
};

export const logIslamicFast = async (req, res) => {
  try {
    const { date, type, status, suhoorTime, iftarTime, notes } = req.body;
    if (!date) return res.status(400).json({ message: 'Date is required' });

    if (status === 'none') {
      await IslamicFast.findOneAndDelete({ userId: req.user._id, date });
      return res.json({ message: 'Fast removed for date', date });
    }

    const fast = await IslamicFast.findOneAndUpdate(
      { userId: req.user._id, date },
      {
        type: type || 'sunnah_mon_thu',
        status: status || 'completed',
        suhoorTime: suhoorTime || '',
        iftarTime: iftarTime || '',
        notes: notes !== undefined ? notes : '',
      },
      { new: true, upsert: true }
    );

    res.json(fast);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to log Islamic fast' });
  }
};

export const deleteIslamicFast = async (req, res) => {
  try {
    const fast = await IslamicFast.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!fast) return res.status(404).json({ message: 'Islamic fast log not found' });
    res.json({ message: 'Islamic fast log deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete Islamic fast' });
  }
};

export const getIslamicFastsSummary = async (req, res) => {
  try {
    const allFasts = await IslamicFast.find({ userId: req.user._id });

    const completedFasts = allFasts.filter((f) => f.status === 'completed');
    const ramadanFasts = completedFasts.filter((f) => f.type === 'ramadan').length;
    const sunnahMonThu = completedFasts.filter((f) => f.type === 'sunnah_mon_thu').length;
    const ayyamAlBeed = completedFasts.filter((f) => f.type === 'ayyam_al_beed').length;
    const ashuraFasts = completedFasts.filter((f) => f.type === 'ashura').length;
    const arafahFasts = completedFasts.filter((f) => f.type === 'arafah').length;
    const shawwalFasts = completedFasts.filter((f) => f.type === 'shawwal').length;
    const qadaFasts = completedFasts.filter((f) => f.type === 'qada').length;
    const nazrFasts = completedFasts.filter((f) => f.type === 'nazr').length;
    const naflFasts = completedFasts.filter((f) => f.type === 'nafl').length;

    const sunnahTotal = sunnahMonThu + ayyamAlBeed + ashuraFasts + arafahFasts + shawwalFasts + naflFasts;

    res.json({
      totalCompleted: completedFasts.length,
      ramadanCount: ramadanFasts,
      sunnahCount: sunnahTotal,
      qadaCount: qadaFasts,
      nazrCount: nazrFasts,
      breakdown: {
        ramadan: ramadanFasts,
        sunnah_mon_thu: sunnahMonThu,
        ayyam_al_beed: ayyamAlBeed,
        ashura: ashuraFasts,
        arafah: arafahFasts,
        shawwal: shawwalFasts,
        qada: qadaFasts,
        nazr: nazrFasts,
        nafl: naflFasts,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch fasting summary' });
  }
};

