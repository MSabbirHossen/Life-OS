import express from 'express';
import { getQuestion, getRandomQuestion, getTodaysQuestion, listQuestions } from '../controllers/journalQuestionController.js';

// Reference data that is the same for everyone, so guests can use it too.
const router = express.Router();
router.get('/', listQuestions);
router.get('/today', getTodaysQuestion);
router.get('/random', getRandomQuestion);
router.get('/:id', getQuestion);

export default router;
