import express from 'express';
import {
  createPlan, eatMeal, endPlan, getPlan, planNextWeek, previewPlan, swapLine, updateSettings,
} from '../controllers/dietPlanController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Guests see what a plan looks like.
router.post('/preview', previewPlan);

router.use(protect);
router.route('/').get(getPlan).post(createPlan).delete(endPlan);
router.put('/settings', updateSettings);
router.post('/next', planNextWeek);
router.put('/weeks/:id/days/:date/meals/:slot', eatMeal);
router.put('/weeks/:id/days/:date/swap', swapLine);

export default router;
