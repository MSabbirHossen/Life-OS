import express from 'express';
import {
  getJournalPrompt,
  getJournalQuestion,
  getJournalEntries,
  getJournalInk,
  createJournalEntry,
  updateJournalEntry,
  deleteJournalEntry,
} from '../controllers/journalController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/prompt', getJournalPrompt);
router.get('/question', getJournalQuestion);
router.route('/').get(getJournalEntries).post(createJournalEntry);
router.get('/:id/ink', getJournalInk);
router.route('/:id').put(updateJournalEntry).delete(deleteJournalEntry);

export default router;
