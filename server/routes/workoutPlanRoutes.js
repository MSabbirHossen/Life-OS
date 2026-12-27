import express from 'express';
import {
  createPlan, endPlan, getPlan, planNextWeek, previewPlan, saveDay, swapExercise, updateSettings,
} from '../controllers/workoutPlanController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Guests see what a plan looks like.
router.post('/preview', previewPlan);

router.use(protect);
router.route('/').get(getPlan).post(createPlan).delete(endPlan);
router.put('/settings', updateSettings);
router.post('/next', planNextWeek);
router.put('/weeks/:id/days/:date', saveDay);
router.put('/weeks/:id/days/:date/swap', swapExercise);

export default router;
