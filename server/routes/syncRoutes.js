import express from 'express';
import { getPreferences, getRevision, updatePreferences } from '../controllers/syncController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/', getRevision);
router.route('/preferences').get(getPreferences).patch(updatePreferences);

export default router;
