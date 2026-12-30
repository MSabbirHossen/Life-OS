import { SalahLog } from '../models/SalahLog.js';

// Prayers marked "missed" are owed too. They are counted when the totals are
// read, not added to QadaLog, so changing the mark takes them back out.
// Marks made before this existed have no `inQada` and stay out: the user may
// have entered those by hand already.
const COUNTED = { status: 'missed', inQada: true };

export const missedCounts = async (userId) => {
  const logs = await SalahLog.find({ userId, ...COUNTED }).select('salah').lean();
  return logs.reduce((counts, { salah }) => ({ ...counts, [salah]: (counts[salah] || 0) + 1 }), {});
};

// A QadaLog as the app shows it: what was entered plus what was marked missed.
export const withMissed = (record, counts) => {
  const obj = record.toObject();
  return { ...obj, totalOwed: obj.totalOwed + (counts[obj.prayerName] || 0) };
};

// Makes `total` the whole amount owed. The missed marks are part of it from now
// on, so they stop counting by themselves.
export const setOwed = async (record, total, counts) => {
  const missed = counts[record.prayerName] || 0;
  if (total === record.totalOwed + missed) return;
  record.totalOwed = total;
  if (!missed) return;
  await SalahLog.updateMany({ userId: record.userId, salah: record.prayerName, ...COUNTED }, { inQada: false });
  delete counts[record.prayerName];
};
