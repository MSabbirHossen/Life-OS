import express from 'express';
import { getExercise, listExercises } from '../controllers/exerciseController.js';

// Reference data that is the same for everyone, so guests can use it too.
const router = express.Router();
router.get('/', listExercises);
router.get('/:id', getExercise);

export default router;
