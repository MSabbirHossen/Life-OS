import express from 'express';
import { getEvents, createEvent, updateEvent, deleteEvent, completeEvent, importEvents, finishImport } from '../controllers/calendarController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.route('/events').get(getEvents).post(createEvent);
router.route('/events/:id').put(updateEvent).delete(deleteEvent);
router.post('/events/:id/done', completeEvent);
router.post('/import', importEvents);
router.post('/import/finish', finishImport);

export default router;
