import express from 'express';
import { getFood, listFoods } from '../controllers/foodController.js';

// Reference data that is the same for everyone, so guests can use it too.
const router = express.Router();
router.get('/', listFoods);
router.get('/:id', getFood);

export default router;
