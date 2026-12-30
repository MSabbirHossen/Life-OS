import React, { useState, useEffect, useCallback } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { TimerControl } from '../components/TimerControl';
import { useNewEntry } from '../hooks/useNewEntry';
import { useTimer } from '../hooks/useTimer';
import { timerSpan } from '../utils/timer';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatDuration } from '../utils/hijri';
import { LogHeader, LogList, LogRow } from '../components/Log';
import { showTime } from '../utils/eventTime';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, More, NumberField, SuggestField } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { LoadingScreen } from '../components/LoadingScreen';
import { DateInput } from '../components/DateInput';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { getFormattedDate } from '../utils/dateHelpers';
import { PickerInput } from '../components/LocalInputs';
import {
  Clock,
  GraduationCap,
  ListTodo,
  Plus,
  Minus,
  Trash2,
  Edit2,
  ExternalLink,
  CheckCircle2,
  Circle,
  X,
} from 'lucide-react';

export const StudyTracker = ({ selectedDate }) => {
  const { t, language, num, percent, name } = useLanguage();
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();


  const [sessions, setSessions] = useState([]);
  // Study written on the Time page, without what a session already covers.
  const [timeStudy, setTimeStudy] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [goals, setGoals] = useState([]);
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Session Modal State
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState(null);
  const { timer, clear: clearTimer } = useTimer();
  const [fromTimer, setFromTimer] = useState(false); // The open form saves the timer.
  const [sessionDate, setSessionDate] = useState(activeDate);
  const [subject, setSubject] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [resource, setResource] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [progressPercent, setProgressPercent] = useState(0);
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [selectedHabitId, setSelectedHabitId] = useState('');
  const [notes, setNotes] = useState('');

  // Topic / Backlog Modal State
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [editingTopicId, setEditingTopicId] = useState(null);
  const [topicSubject, setTopicSubject] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicStatus, setTopicStatus] = useState('backlog');
  const [totalChapters, setTotalChapters] = useState('');
  const [completedChapters, setCompletedChapters] = useState('');
  const [subtopicsList, setSubtopicsList] = useState([]);
  const [newSubtopicInput, setNewSubtopicInput] = useState('');
  const [topicTargetDate, setTopicTargetDate] = useState('');
  const [topicGoalId, setTopicGoalId] = useState('');
  const [topicNotes, setTopicNotes] = useState('');
  // Which subject list is open: 'session', 'topic' or none.
  const [openSubjects, setOpenSubjects] = useState('');

  const [loadError, setLoadError] = useState(false);

  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [sessionsRes, timeRes, topicsRes, subjectsRes, goalsRes, habitsRes] = await Promise.all([
        api.get(`/study?date=${activeDate}`),
        // Older servers do not have this one.
        api.get(`/study/from-time?date=${activeDate}`).catch(() => ({ data: [] })),
        api.get('/study/topics'),
        api.get('/study/subjects'),
        api.get('/goals'),
        api.get('/habits'),
      ]);
      setSessions(sessionsRes.data || []);
      setTimeStudy(timeRes.data || []);
      setTopics(topicsRes.data || []);
      setSubjects(subjectsRes.data || []);
      setGoals(goalsRes.data || []);
      setHabits(habitsRes.data || []);
      setLoadError(false);
    } catch (err) {
      console.error('Failed to fetch study data', err);
      setLoadError(isLoadFailure(err));
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [activeDate]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);
  useSyncRefresh(() => fetchData(false), activeDate);

  // Helper to format current time as HH:MM
  const getCurrentTimeHHMM = () => {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // Auto-calculate duration whenever start or end time changes
  const calculateDurationFromTimes = (start, end) => {
    if (!start || !end) return;
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) return;

    let startTotal = startH * 60 + startM;
    let endTotal = endH * 60 + endM;
    if (endTotal < startTotal) {
      // Crossed midnight
      endTotal += 24 * 60;
    }
    const diff = endTotal - startTotal;
    if (diff > 0) {
      setDurationMinutes(diff);
    }
  };

  const handleStartTimeChange = (newStart) => {
    setStartTime(newStart);
    calculateDurationFromTimes(newStart, endTime);
  };

  const handleEndTimeChange = (newEnd) => {
    setEndTime(newEnd);
    calculateDurationFromTimes(startTime, newEnd);
  };

  const handleSetStartNow = () => {
    const now = getCurrentTimeHHMM();
    setStartTime(now);
    calculateDurationFromTimes(now, endTime);
  };

  const handleSetEndNow = () => {
    const now = getCurrentTimeHHMM();
    setEndTime(now);
    calculateDurationFromTimes(startTime, now);
  };

  const handleTopicSelectionInSession = (topicId) => {
    setSelectedTopicId(topicId);
    if (topicId) {
      const found = topics.find((t) => t._id === topicId);
      if (found) {
        if (!subject || subject === '') {
          setSubject(found.subject);
        }
        if (found.linkedGoalId) {
          setSelectedGoalId(found.linkedGoalId);
        }
      }
    }
  };

  const handleAddSubtopicToDraft = () => {
    if (!newSubtopicInput.trim()) return;
    setSubtopicsList((prev) => [...prev, { title: newSubtopicInput.trim(), completed: false }]);
    setNewSubtopicInput('');
  };

  // The parts, with the one still being typed.
  const draftSubtopics = () => (newSubtopicInput.trim() ? [...subtopicsList, { title: newSubtopicInput.trim(), completed: false }] : subtopicsList);

  const handleRemoveSubtopicFromDraft = (index) => {
    setSubtopicsList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const openCreateSessionModal = () => {
    setFromTimer(false);
    setEditingSessionId(null);
    setSessionDate(activeDate);
    setSubject('');
    setSelectedTopicId('');
    setResource('');
    setStartTime('');
    setEndTime('');
    setDurationMinutes(45);
    setProgressPercent(0);
    setSelectedGoalId('');
    setSelectedHabitId('');
    setNotes('');
    setIsSessionModalOpen(true);
  };

  useNewEntry((kind) => {
    openCreateSessionModal();
    if (kind !== 'timer' || !timer) return;
    const span = timerSpan(timer);
    setSessionDate(span.date);
    setStartTime(span.startTime);
    setEndTime(span.endTime);
    setDurationMinutes(span.minutes ?? '');
    setFromTimer(true);
  }, !loading);

  const handleEditSession = (sess) => {
    setFromTimer(false);
    setEditingSessionId(sess._id);
    setSessionDate(sess.date || activeDate);
    setSubject(sess.subject || '');
    setSelectedTopicId(sess.topicId ? (typeof sess.topicId === 'object' ? sess.topicId._id : sess.topicId) : '');
    setResource(sess.resource || '');
    setStartTime(sess.startTime || '');
    setEndTime(sess.endTime || '');
    setDurationMinutes(sess.durationMinutes || 45);
    setProgressPercent(sess.progressPercent || 0);
    setSelectedGoalId(sess.goalId ? (typeof sess.goalId === 'object' ? sess.goalId._id : sess.goalId) : '');
    setSelectedHabitId(sess.habitId ? (typeof sess.habitId === 'object' ? sess.habitId._id : sess.habitId) : '');
    setNotes(sess.notes || '');
    setIsSessionModalOpen(true);
  };

  const openCreateTopicModal = () => {
    setEditingTopicId(null);
    setTopicSubject('');
    setTopicTitle('');
    setTopicStatus('backlog');
    setTotalChapters('');
    setCompletedChapters('');
    setSubtopicsList([]);
    setNewSubtopicInput('');
    setTopicTargetDate('');
    setTopicGoalId('');
    setTopicNotes('');
    setIsTopicModalOpen(true);
  };

  const handleEditTopic = (top) => {
    setEditingTopicId(top._id);
    setTopicSubject(top.subject || '');
    setTopicTitle(top.title || '');
    setTopicStatus(top.status || 'backlog');
    setTotalChapters(top.totalChapters ?? '');
    setCompletedChapters(top.completedChapters ?? '');
    setSubtopicsList(Array.isArray(top.subtopics) ? top.subtopics : []);
    setNewSubtopicInput('');
    setTopicTargetDate(top.targetDate || '');
    setTopicGoalId(top.linkedGoalId ? (typeof top.linkedGoalId === 'object' ? top.linkedGoalId._id : top.linkedGoalId) : '');
    setTopicNotes(top.notes || '');
    setIsTopicModalOpen(true);
  };

  const handleCreateSession = async () => {
    if (!subject.trim()) return;

    const payload = {
      date: sessionDate || activeDate,
      subject: subject.trim(),
      resource: resource.trim(),
      // An empty value clears what was saved before.
      startTime,
      endTime,
      topicId: selectedTopicId,
      durationMinutes: Number(durationMinutes) || 45,
      progressPercent: Number(progressPercent) || 0,
      goalId: selectedGoalId,
      habitId: selectedHabitId,
      notes: notes.trim(),
    };

    if (!user) {
      const mockSession = {
        _id: editingSessionId || `guest-session-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingSessionId) {
        setSessions((prev) => prev.map((s) => (s._id === editingSessionId ? mockSession : s)));
        notifyGuestAction();
      } else {
        setSessions((prev) => [mockSession, ...prev]);
        notifyGuestAction();
      }
      if (fromTimer) clearTimer();
      setIsSessionModalOpen(false);
      setEditingSessionId(null);
      return;
    }

    try {
      if (editingSessionId) {
        const res = await api.put(`/study/${editingSessionId}`, payload);
        setIsSessionModalOpen(false);
        setEditingSessionId(null);
        if (res.data) {
          setSessions((prev) =>
            prev.map((s) => (s._id === editingSessionId ? res.data : s))
          );
        }
        notifyUpdated('Study session');
      } else {
        const res = await api.post('/study', payload);
        setIsSessionModalOpen(false);
        if (res.data) setSessions((prev) => [res.data, ...prev]);
        if (fromTimer) clearTimer();
        notifyCreated('Study session');
      }
      fetchData(false);
    } catch (err) {
      console.error('Failed to log study session', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleCreateTopic = async () => {
    if (!topicSubject.trim() || !topicTitle.trim()) return;

    const payload = {
      subject: topicSubject.trim(),
      title: topicTitle.trim(),
      status: topicStatus,
      totalChapters: Number(totalChapters) || 1,
      completedChapters: Number(completedChapters) || 0,
      subtopics: draftSubtopics(),
      targetDate: topicTargetDate,
      linkedGoalId: topicGoalId,
      notes: topicNotes.trim(),
    };

    if (!user) {
      const mockTopic = {
        _id: editingTopicId || `guest-topic-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      if (editingTopicId) {
        setTopics((prev) => prev.map((t) => (t._id === editingTopicId ? mockTopic : t)));
        notifyGuestAction();
      } else {
        setTopics((prev) => [mockTopic, ...prev]);
        notifyGuestAction();
      }
      setIsTopicModalOpen(false);
      setEditingTopicId(null);
      setTopicSubject('');
      setTopicTitle('');
      setTotalChapters('');
      setCompletedChapters('');
      setSubtopicsList([]);
      setNewSubtopicInput('');
      setTopicNotes('');
      return;
    }

    try {
      if (editingTopicId) {
        const res = await api.put(`/study/topics/${editingTopicId}`, payload);
        setIsTopicModalOpen(false);
        setEditingTopicId(null);
        if (res.data) {
          setTopics((prev) =>
            prev.map((t) => (t._id === editingTopicId ? res.data : t))
          );
        }
        notifyUpdated('Study topic');
      } else {
        const res = await api.post('/study/topics', payload);
        setIsTopicModalOpen(false);
        if (res.data) setTopics((prev) => [res.data, ...prev]);
        notifyCreated('Study topic');
      }
      setTopicSubject('');
      setTopicTitle('');
      setTotalChapters('');
      setCompletedChapters('');
      setSubtopicsList([]);
      setNewSubtopicInput('');
      setTopicNotes('');
      fetchData(false);
    } catch (err) {
      console.error('Failed to plan topic', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  // Stepper increment / decrement for chapters
  const handleDeltaChapter = async (topicId, delta) => {
    // Optimistic UI update
    setTopics((prev) =>
      prev.map((t) => {
        if (t._id !== topicId) return t;
        const total = t.totalChapters || 1;
        const newCompleted = Math.max(0, Math.min(total, (t.completedChapters || 0) + delta));
        let newStatus = t.status;
        if (newCompleted >= total) newStatus = 'completed';
        else if (newCompleted > 0 && t.status === 'backlog') newStatus = 'in_progress';
        return { ...t, completedChapters: newCompleted, status: newStatus };
      })
    );

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.put(`/study/topics/${topicId}`, { deltaChapter: delta });
      showSuccessToast(t(delta > 0 ? 'toast.chapterDone' : 'toast.chapterRemoved'));
      fetchData(false);
    } catch (err) {
      console.error('Failed to update chapter count', err);
      notifyError(err, t('toast.saveFailed'));
      fetchData(false);
    }
  };

  // Toggle subtopic completion
  const handleToggleSubtopic = async (topicId, subIndex) => {
    const topic = topics.find((t) => t._id === topicId);
    if (!topic || !topic.subtopics) return;

    const updatedSubtopics = topic.subtopics.map((st, idx) =>
      idx === subIndex ? { ...st, completed: !st.completed } : st
    );

    // Optimistic update
    setTopics((prev) =>
      prev.map((t) => (t._id === topicId ? { ...t, subtopics: updatedSubtopics } : t))
    );

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.put(`/study/topics/${topicId}`, { subtopics: updatedSubtopics });
      fetchData(false);
    } catch (err) {
      console.error('Failed to update subtopic', err);
      notifyError(err, t('toast.saveFailed'));
      fetchData(false);
    }
  };

  // Status Switch
  const handleUpdateTopicStatus = async (topicId, newStatus) => {
    setTopics((prev) =>
      prev.map((t) => (t._id === topicId ? { ...t, status: newStatus } : t))
    );

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.put(`/study/topics/${topicId}`, { status: newStatus });
      notifyUpdated('Study topic');
      fetchData(false);
    } catch (err) {
      console.error('Failed to update topic status', err);
      notifyError(err, t('toast.saveFailed'));
      fetchData(false);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    const confirmed = await confirmDelete('session', sessions.find((s) => s._id === sessionId)?.subject);
    if (!confirmed) return;

    setSessions((prev) => prev.filter((s) => s._id !== sessionId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/study/${sessionId}`);
      notifyDeleted('Study session');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete study session', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchData(false);
    }
  };

  const handleDeleteTopic = async (topicId) => {
    const confirmed = await confirmDelete('topic', topics.find((topic) => topic._id === topicId)?.title);
    if (!confirmed) return;

    setTopics((prev) => prev.filter((t) => t._id !== topicId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/study/topics/${topicId}`);
      notifyDeleted('Study topic');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete study topic', err);
      notifyError(err, t('toast.deleteFailed'));
      fetchData(false);
    }
  };


  const studyGoal = user?.dailyStudyMinutesGoal || 0; // From Settings.
  const totalMinutes = sessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0) + timeStudy.reduce((sum, l) => sum + l.studyMinutes, 0);
  const sessionCount = sessions.length + timeStudy.length;
  const completedTopics = topics.filter((t) => t.status === 'completed').length;

  const subjectField = (id, value, onChange) => {
    const query = value.trim().toLowerCase();
    return (
      <SuggestField
        label={t('study.subjectName')}
        placeholder={t('study.subjectPlaceholder', 'e.g. Arabic grammar')}
        value={value}
        onChange={onChange}
        suggestions={subjects.filter((s) => s.toLowerCase().includes(query) && s.toLowerCase() !== query)}
        open={openSubjects === id}
        onOpenChange={(open) => setOpenSubjects(open ? id : '')}
        onPick={onChange}
        required
        data-autofocus
      />
    );
  };

  const goalField = (value, onChange) =>
    goals.length > 0 && (
      <Field label={t('study.linkToGoal')} optional>
        <select value={value} onChange={(e) => onChange(e.target.value)} className="select-base">
          <option value="">{t('study.noneIndependent', 'None')}</option>
          {goals.map((g) => <option key={g._id} value={g._id}>{g.title}</option>)}
        </select>
      </Field>
    );

  const formatExternalUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `https://${url}`;
  };

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <BentoHeader
        title={t('growth.studyTitle', 'Study')}
        subtitle={formatLongDate(activeDate, language)}
        actions={
          <>
            <button type="button" onClick={openCreateTopicModal} className={`${pill.base} ${pill.surface} rounded-full`}>
              <ListTodo className="w-4 h-4" aria-hidden="true" />
              {t('growth.planTopic', 'Plan a topic')}
            </button>
            <button type="button" onClick={openCreateSessionModal} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('study.logSession', 'Log Session')}
            </button>
          </>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchData(false)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Tile tone="indigo" title={t('growth.studiedToday', 'Studied today')} className="col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big className="text-[3rem]">{formatDuration(totalMinutes, language)}</Big>
            <Meta className="pb-1">{t(sessionCount === 1 ? 'growth.sessionOne' : 'growth.sessions', '{n} sessions').replace('{n}', num(sessionCount))}</Meta>
          </div>
          {studyGoal > 0 && <Bar value={totalMinutes / studyGoal} color="currentColor" label={t('settings.dailyStudyTarget')} />}
          <Meta>
            {studyGoal > 0
              ? totalMinutes >= studyGoal
                ? t('growth.studyGoalDone').replace('{goal}', formatDuration(studyGoal, language))
                : t('growth.studyGoalLeft').replace('{left}', formatDuration(studyGoal - totalMinutes, language)).replace('{goal}', formatDuration(studyGoal, language))
              : t('growth.studyHint', 'Time you have logged today')}
          </Meta>
          <TimerControl page="/study" />
        </Tile>
        <Tile tone="teal" title={t('growth.topicsDone', 'Topics finished')}>
          <Big>{num(completedTopics)} / {num(topics.length)}</Big>
          <Bar value={topics.length ? completedTopics / topics.length : 0} color="var(--color-emerald-600)" label={t('growth.topicsDone', 'Topics finished')} />
        </Tile>
        <Tile title={t('growth.subjects', 'Subjects')}>
          <Big>{num(subjects.length)}</Big>
          <Meta className="mt-auto text-muted">{t('growth.subjectsHint', 'You are studying')}</Meta>
        </Tile>
      </div>

      <section className="space-y-3">
        <LogHeader
          title={t('study.topics')}
          action={<Button variant="secondary" size="sm" icon={Plus} onClick={openCreateTopicModal}>{t('common.add')}</Button>}
        />
        {topics.length === 0 ? (
          <Tile><Meta className="text-muted">{t('study.noTopics')}</Meta></Tile>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {topics.map((top) => {
              const total = top.totalChapters || 1;
              const done = top.completedChapters || 0;
              const subtopics = top.subtopics || [];
              return (
                <Tile key={top._id}>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 dir="auto" className="text-lg font-bold leading-snug text-start break-words">{top.title}</h3>
                      <Meta className="text-muted"><bdi>{name(top.subject)}</bdi></Meta>
                    </div>
                    <button type="button" onClick={() => handleEditTopic(top)} className="icon-btn" title={t('common.edit')} aria-label={`${t('common.edit')}: ${top.title}`}>
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => handleDeleteTopic(top._id)} className="icon-btn icon-btn-danger" title={t('common.delete')} aria-label={`${t('common.delete')}: ${top.title}`}>
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {top.notes && <p dir="auto" className="m-0 text-sm text-secondary">{top.notes}</p>}

                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                      <span className="text-sm">
                        <strong>{num(done)} / {num(total)}</strong> <span className="text-muted">{t('study.chapters')}</span>
                      </span>
                      <Bar value={done / total} label={t('study.chapters')} />
                    </div>
                    <button type="button" disabled={done <= 0} onClick={() => handleDeltaChapter(top._id, -1)} className={`${pill.base} ${pill.subtle} w-11 px-0 disabled:opacity-40 disabled:cursor-not-allowed`} title={t('study.chapterLess')} aria-label={t('study.chapterLess')}>
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button type="button" disabled={done >= total} onClick={() => handleDeltaChapter(top._id, 1)} className={`${pill.base} ${pill.primary} w-11 px-0 disabled:opacity-40 disabled:cursor-not-allowed`} title={t('study.chapterMore')} aria-label={t('study.chapterMore')}>
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {subtopics.length > 0 && (
                    <ul className="m-0 p-0 list-none flex flex-col max-h-44 overflow-y-auto" aria-label={t('study.subtopicsChecklist')}>
                      {subtopics.map((sub, index) => (
                        <li key={index}>
                          <button
                            type="button"
                            onClick={() => handleToggleSubtopic(top._id, index)}
                            aria-pressed={Boolean(sub.completed)}
                            className="w-full min-h-11 flex items-center gap-2.5 text-start text-sm font-semibold cursor-pointer"
                          >
                            {sub.completed ? (
                              <CheckCircle2 className="w-5 h-5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                            ) : (
                              <Circle className="w-5 h-5 shrink-0 text-muted" aria-hidden="true" />
                            )}
                            <bdi className={`min-w-0 break-words ${sub.completed ? 'line-through text-muted' : ''}`}>{sub.title}</bdi>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <Choices
                    as="segment"
                    className="mt-auto"
                    value={top.status}
                    onChange={(status) => handleUpdateTopicStatus(top._id, status)}
                    options={[
                      { value: 'backlog', label: t('study.backlog') },
                      { value: 'in_progress', label: t('study.inProgress') },
                      { value: 'completed', label: t('study.completed') },
                    ]}
                  />
                </Tile>
              );
            })}
          </div>
        )}
      </section>

      {/* Study Sessions List */}
      <div className="space-y-4">
        <LogHeader title={t('logs.sessions')} count={sessionCount} />

        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : sessionCount === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t('logs.noSessions')}
            description={t('logs.noSessionsHint')}
            actionText={t('logs.logSession')}
            onAction={openCreateSessionModal}
          />
        ) : (
          <LogList>
            {sessions.map((sess) => (
              <LogRow
                key={sess._id}
                icon={GraduationCap}
                tone="indigo"
                title={sess.subject}
                meta={[
                  sess.topicId?.title,
                  sess.startTime && sess.endTime && `${showTime(sess.startTime, language)} – ${showTime(sess.endTime, language)}`,
                  sess.progressPercent > 0 && t('logs.percentDone').replace('{n}', percent(sess.progressPercent)),
                ]}
                value={formatDuration(sess.durationMinutes, language)}
                note={sess.notes}
                onEdit={() => handleEditSession(sess)}
                onDelete={() => handleDeleteSession(sess._id)}
              >
                {sess.resource && (
                  <a
                    href={formatExternalUrl(sess.resource)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative z-10 self-start max-w-full min-h-8 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate" dir="ltr">{sess.resource}</span>
                  </a>
                )}
              </LogRow>
            ))}
            {timeStudy.map((log) => (
              <LogRow
                key={log._id}
                icon={Clock}
                tone="indigo"
                title={log.title || log.activity}
                meta={[
                  log.startTime && log.endTime && `${showTime(log.startTime, language)} – ${showTime(log.endTime, language)}`,
                  t('study.fromTime'),
                ]}
                value={formatDuration(log.studyMinutes, language)}
                note={log.notes}
                to="/time-tracker"
              />
            ))}
          </LogList>
        )}
      </div>

      {/* Log Session Modal */}
      <Modal
        isOpen={isSessionModalOpen}
        onClose={() => setIsSessionModalOpen(false)}
        title={editingSessionId ? t('study.updateSession') : t('study.logSession')}
        icon={GraduationCap}
        size="md"
      >
        <ModalForm onSubmit={handleCreateSession}>
          {subjectField('session', subject, setSubject)}

          {topics.length > 0 && (
            <Field label={t('study.attachTopic')} optional>
              <select value={selectedTopicId} onChange={(e) => handleTopicSelectionInSession(e.target.value)} className="select-base">
                <option value="">{t('study.noneIndependent', 'None')}</option>
                {topics.map((topic) => <option key={topic._id} value={topic._id}>{topic.subject}: {topic.title}</option>)}
              </select>
            </Field>
          )}

          <NumberField
            label={t('study.durationMinutes')}
            stepBy={5}
            min={1}
            step="1"
            inputMode="numeric"
            value={durationMinutes}
            onChange={setDurationMinutes}
            inputClassName="!text-lg !font-extrabold"
            required
          />
          <Choices
            className="-mt-2"
            as="strip"
            value={Number(durationMinutes)}
            onChange={setDurationMinutes}
            options={[15, 25, 45, 60, 90, 120].map((n) => ({ value: n, label: formatDuration(n, language) }))}
          />

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('study.startTime')} optional action={<LabelAction onClick={handleSetStartNow}>{t('form.now')}</LabelAction>}>
              <PickerInput type="time" value={startTime} onChange={(e) => handleStartTimeChange(e.target.value)} className="input-base" />
            </Field>
            <Field label={t('study.endTime')} optional action={<LabelAction onClick={handleSetEndNow}>{t('form.now')}</LabelAction>}>
              <PickerInput type="time" value={endTime} onChange={(e) => handleEndTimeChange(e.target.value)} className="input-base" />
            </Field>
          </div>

          <Field label={t('study.takeaways')} optional>
            <textarea rows={3} placeholder={t('study.takeawaysPlaceholder', 'What did you learn?')} value={notes} onChange={(e) => setNotes(e.target.value)} className="textarea-base" />
          </Field>

          <DateInput label={t('study.sessionDate')} value={sessionDate} onChange={setSessionDate} required />

          <More open={Boolean(editingSessionId && (resource || selectedGoalId))}>
            <Field label={`${t('form.progressDone')}: ${percent(progressPercent)}`}>
              <input type="range" min="0" max="100" step="5" value={progressPercent} onChange={(e) => setProgressPercent(e.target.value)} className="w-full h-6 accent-[var(--color-accent)] cursor-pointer" />
            </Field>
            <Field label={t('study.resourceLink')} optional>
              <input type="text" inputMode="url" placeholder={t('study.resourcePlaceholder', 'https://')} value={resource} onChange={(e) => setResource(e.target.value)} className="input-base" />
            </Field>
            {goalField(selectedGoalId, setSelectedGoalId)}
          </More>

          <ModalFooter submitLabel={editingSessionId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>

      {/* Plan Topic Modal */}
      <Modal
        isOpen={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        title={editingTopicId ? t('study.editTopicPlan') : t('study.planTopicBacklog')}
        subtitle={editingTopicId ? undefined : t('study.planTopicSubtitle')}
        icon={ListTodo}
        size="md"
      >
        <ModalForm onSubmit={handleCreateTopic}>
          {subjectField('topic', topicSubject, setTopicSubject)}

          <Field label={t('study.topicTitle')}>
            <input type="text" required placeholder={t('study.topicPlaceholder', 'e.g. Present tense verbs')} value={topicTitle} onChange={(e) => setTopicTitle(e.target.value)} className="input-base" />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <NumberField label={t('study.totalChapters')} stepBy={1} min={1} step="1" inputMode="numeric" placeholder="1" value={totalChapters} onChange={setTotalChapters} />
            <NumberField label={t('study.completedChapters')} stepBy={1} max={Number(totalChapters) || 1} step="1" inputMode="numeric" placeholder="0" value={completedChapters} onChange={setCompletedChapters} />
          </div>

          <div>
            <Field label={t('study.subtopicsChecklist')} optional action={newSubtopicInput.trim() && <LabelAction onClick={handleAddSubtopicToDraft}>{t('common.add')}</LabelAction>}>
              <input
                type="text"
                enterKeyHint="enter"
                placeholder={t('study.subtopicPlaceholder', 'e.g. Chapter 1 exercises')}
                value={newSubtopicInput}
                onChange={(e) => setNewSubtopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  handleAddSubtopicToDraft();
                }}
                className="input-base"
              />
            </Field>
            {subtopicsList.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-1.5">
                {subtopicsList.map((st, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2 ps-4 pe-1.5 py-1 rounded-2xl bg-subtle text-sm text-primary">
                    <span className="min-w-0 break-words">{st.title}</span>
                    <button type="button" onClick={() => handleRemoveSubtopicFromDraft(idx)} className="icon-btn icon-btn-danger shrink-0" aria-label={`${t('form.remove')}: ${st.title}`}>
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[13px] text-muted">{t('form.noParts')}</p>
            )}
          </div>

          <Choices
            label={t('study.initialStatus')}
            as="segment"
            value={topicStatus}
            onChange={setTopicStatus}
            options={[
              { value: 'backlog', label: t('study.backlog') },
              { value: 'in_progress', label: t('study.inProgress') },
              { value: 'completed', label: t('study.completed') },
            ]}
          />

          <More open={Boolean(editingTopicId && (topicTargetDate || topicGoalId || topicNotes))}>
            <DateInput label={t('study.targetDate')} optional value={topicTargetDate} onChange={setTopicTargetDate} quickToday={false} />
            {goalField(topicGoalId, setTopicGoalId)}
            <Field label={t('common.notes')} optional>
              <textarea rows={2} placeholder={t('form.anythingToRemember')} value={topicNotes} onChange={(e) => setTopicNotes(e.target.value)} className="textarea-base" />
            </Field>
          </More>

          <ModalFooter submitLabel={editingTopicId ? t('settings.saveChanges') : t('common.create')} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default StudyTracker;
