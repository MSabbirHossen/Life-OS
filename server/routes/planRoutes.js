import express from 'express';
import { changePlan, createPlan, endPlan, getPlan, planNextWeek, previewPlan } from '../controllers/planController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Guests see what a plan looks like.
router.post('/preview', previewPlan);

router.use(protect);
router.route('/').get(getPlan).post(createPlan).put(changePlan).delete(endPlan);
router.post('/next', planNextWeek);

export default router;
