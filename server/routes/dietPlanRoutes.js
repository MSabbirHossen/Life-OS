import express from 'express';
import { eatMeal, swapLine } from '../controllers/dietPlanController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// The plan itself is made, changed and ended together with the workouts: planRoutes.js.
router.use(protect);
router.put('/weeks/:id/days/:date/meals/:slot', eatMeal);
router.put('/weeks/:id/days/:date/swap', swapLine);

export default router;
