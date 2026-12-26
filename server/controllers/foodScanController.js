import { User } from '../models/User.js';
import { ScanError, readImage, scanFood } from '../utils/foodScan.js';

// Every scan costs money, so each account gets a fixed number per day (UTC).
const DAILY_SCANS = 30;

const takeScan = async (userId) => {
  const day = new Date().toISOString().slice(0, 10);
  await User.updateOne({ _id: userId, 'foodScans.day': { $ne: day } }, { $set: { foodScans: { day, count: 0 } } });
  const { modifiedCount } = await User.updateOne(
    { _id: userId, 'foodScans.day': day, 'foodScans.count': { $lt: DAILY_SCANS } },
    { $inc: { 'foodScans.count': 1 } }
  );
  return modifiedCount === 1;
};

// Only estimates: nothing is logged until the user confirms, and the photo is not kept.
export const scanFoodPhoto = async (req, res) => {
  try {
    const source = readImage(req.body?.image);
    if (!source) throw new ScanError(400, 'unreadable', 'Send a JPEG, PNG or WebP photo.');
    if (!(await takeScan(req.user._id))) {
      throw new ScanError(429, 'limit', `You have used today's ${DAILY_SCANS} scans. Try again tomorrow.`);
    }
    res.json({ foods: await scanFood(source, req.body.language) });
  } catch (error) {
    if (!(error instanceof ScanError)) console.error('[Food Scan]:', error);
    res.status(error instanceof ScanError ? error.status : 500).json({
      code: error.code || 'unavailable',
      message: error instanceof ScanError ? error.message : 'Failed to scan the photo',
    });
  }
};
