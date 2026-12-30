import { Review } from '../models/Review.js';
import { Journal } from '../models/Journal.js';
import { TimeLog } from '../models/TimeLog.js';
import { CalendarEvent } from '../models/CalendarEvent.js';
import { StudySession } from '../models/StudySession.js';
import { StudyTopic } from '../models/StudyTopic.js';
import { Meal } from '../models/Meal.js';
import { Workout } from '../models/Workout.js';
import { WorkoutType } from '../models/WorkoutType.js';
import { WorkoutPlan, WorkoutPlanWeek } from '../models/WorkoutPlan.js';
import { DietPlan, DietPlanWeek } from '../models/DietPlan.js';
import { BodyMetric } from '../models/BodyMetric.js';
import { WaterLog } from '../models/WaterLog.js';
import { FoodItem } from '../models/FoodItem.js';
import { Transaction } from '../models/Transaction.js';
import { SalahLog } from '../models/SalahLog.js';
import { SalahVow } from '../models/SalahVow.js';
import { QuranLog } from '../models/QuranLog.js';
import { AdhkarLog } from '../models/AdhkarLog.js';
import { DhikrCount } from '../models/DhikrCount.js';
import { IslamicFast } from '../models/IslamicFast.js';
import { QadaLog } from '../models/QadaLog.js';
import { HadithLog } from '../models/HadithLog.js';
import { Habit } from '../models/Habit.js';
import { HabitLog } from '../models/HabitLog.js';
import { Goal } from '../models/Goal.js';

export const getReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ userId: req.user._id }).sort({ periodIdentifier: -1 });
    res.json(reviews);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch reviews' });
  }
};

export const createOrUpdateReview = async (req, res) => {
  try {
    const { type, periodIdentifier, startDate, endDate, whatWentWell, whatDidnt, howToImprove, actionItems } = req.body;
    if (!type || !periodIdentifier) {
      return res.status(400).json({ message: 'Review type and period identifier are required' });
    }

    const review = await Review.findOneAndUpdate(
      { userId: req.user._id, type, periodIdentifier },
      { startDate, endDate, whatWentWell, whatDidnt, howToImprove, actionItems },
      { new: true, upsert: true }
    );

    res.json(review);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to save review' });
  }
};

export const deleteReview = async (req, res) => {
  try {
    const review = await Review.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }
    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete review' });
  }
};

// Export all user data to single JSON object
export const exportUserDataJson = async (req, res) => {
  try {
    const userId = req.user._id;

    const [
      journals,
      timeLogs,
      studies,
      studyTopics,
      meals,
      workouts,
      workoutTypes,
      bodyMetrics,
      waterLogs,
      foodItems,
      transactions,
      salahLogs,
      salahVows,
      quranLogs,
      adhkarLogs,
      dhikrCounts,
      fasts,
      qadaLogs,
      hadithLogs,
      habits,
      habitLogs,
      goals,
      reviews,
      calendarEvents,
      workoutPlans,
      workoutPlanWeeks,
      dietPlans,
      dietPlanWeeks,
    ] = await Promise.all([
      Journal.find({ userId }).select('+ink'),
      TimeLog.find({ userId }),
      StudySession.find({ userId }),
      StudyTopic.find({ userId }),
      Meal.find({ userId }),
      Workout.find({ userId }),
      WorkoutType.find({ userId }),
      BodyMetric.find({ userId }),
      WaterLog.find({ userId }),
      FoodItem.find({ userId }),
      Transaction.find({ userId }),
      SalahLog.find({ userId }),
      SalahVow.find({ userId }),
      QuranLog.find({ userId }),
      AdhkarLog.find({ userId }),
      DhikrCount.find({ userId }),
      IslamicFast.find({ userId }),
      QadaLog.find({ userId }),
      HadithLog.find({ userId }),
      Habit.find({ userId }),
      HabitLog.find({ userId }),
      Goal.find({ userId }),
      Review.find({ userId }),
      CalendarEvent.find({ userId }),
      WorkoutPlan.find({ userId }),
      WorkoutPlanWeek.find({ userId }),
      DietPlan.find({ userId }),
      DietPlanWeek.find({ userId }),
    ]);

    const fullBackupPayload = {
      exportMetadata: {
        userId,
        userName: req.user.name,
        userEmail: req.user.email,
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
      },
      journals,
      timeLogs,
      studies,
      studyTopics,
      meals,
      workouts,
      workoutTypes,
      bodyMetrics,
      waterLogs,
      foodItems,
      transactions,
      salahLogs,
      salahVows,
      quranLogs,
      adhkarLogs,
      dhikrCounts,
      fasts,
      qadaLogs,
      hadithLogs,
      habits,
      habitLogs,
      goals,
      reviews,
      calendarEvents,
      workoutPlans,
      workoutPlanWeeks,
      dietPlans,
      dietPlanWeeks,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=lifeos-backup-${new Date().toISOString().split('T')[0]}.json`);
    res.send(JSON.stringify(fullBackupPayload, null, 2));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to export user data' });
  }
};
