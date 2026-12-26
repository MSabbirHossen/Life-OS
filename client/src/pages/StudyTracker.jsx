import React, { useState, useEffect, useCallback } from 'react';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber, formatDuration } from '../utils/hijri';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, LabelAction, More, NumberField, SuggestField } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import { DateInput } from '../components/DateInput';
import api from '../utils/api';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, showSuccessToast, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { getFormattedDate } from '../utils/dateHelpers';
import {
  GraduationCap,
  Plus,
  Minus,
  Clock,
  Trash2,
  Edit2,
  ExternalLink,
  ListTodo,
  CheckCircle2,
  Circle,
  Bookmark,
  X,
} from 'lucide-react';

export const StudyTracker = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const num = (n) => formatNumber(n, language);
  const { user } = useAuth();
  const activeDate = selectedDate || getFormattedDate();


  const [sessions, setSessions] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [goals, setGoals] = useState([]);
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Session Modal State
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [sessionDate, setSessionDate] = useState(activeDate);
  const [subject, setSubject] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [resource, setResource] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [progressPercent, setProgressPercent] = useState(50);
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
      const [sessionsRes, topicsRes, subjectsRes, goalsRes, habitsRes] = await Promise.all([
        api.get(`/study?date=${activeDate}`),
        api.get('/study/topics'),
        api.get('/study/subjects'),
        api.get('/goals'),
        api.get('/habits'),
      ]);
      setSessions(sessionsRes.data || []);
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
    setEditingSessionId(null);
    setSessionDate(activeDate);
    setSubject('');
    setSelectedTopicId('');
    setResource('');
    setStartTime('');
    setEndTime('');
    setDurationMinutes(45);
    setProgressPercent(50);
    setSelectedGoalId('');
    setSelectedHabitId('');
    setNotes('');
    setIsSessionModalOpen(true);
  };

  const handleEditSession = (sess) => {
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
        notifyGuestAction('Study session', 'updated');
      } else {
        setSessions((prev) => [mockSession, ...prev]);
        notifyGuestAction('Study session', 'logged');
      }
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
        notifyCreated('Study session');
      }
      fetchData(false);
    } catch (err) {
      console.error('Failed to log study session', err);
      notifyError(err, 'Failed to save study session');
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
        notifyGuestAction('Study topic', 'updated');
      } else {
        setTopics((prev) => [mockTopic, ...prev]);
        notifyGuestAction('Study topic', 'created');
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
      notifyError(err, 'Failed to save topic');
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
      notifyGuestAction('Topic progress', delta > 0 ? '+1 Chapter completed' : 'progress adjusted');
      return;
    }

    try {
      await api.put(`/study/topics/${topicId}`, { deltaChapter: delta });
      showSuccessToast(
        delta > 0 ? 'Chapter finished' : 'Chapter removed',
        'Topic Progress'
      );
      fetchData(false);
    } catch (err) {
      console.error('Failed to update chapter count', err);
      notifyError(err, 'Failed to update chapter progress');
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
      notifyGuestAction('Subtopic', 'toggled');
      return;
    }

    try {
      await api.put(`/study/topics/${topicId}`, { subtopics: updatedSubtopics });
      fetchData(false);
    } catch (err) {
      console.error('Failed to update subtopic', err);
      notifyError(err, 'Failed to update subtopic');
      fetchData(false);
    }
  };

  // Status Switch
  const handleUpdateTopicStatus = async (topicId, newStatus) => {
    setTopics((prev) =>
      prev.map((t) => (t._id === topicId ? { ...t, status: newStatus } : t))
    );

    if (!user) {
      notifyGuestAction('Topic status', `changed to ${newStatus.replace('_', ' ')}`);
      return;
    }

    try {
      await api.put(`/study/topics/${topicId}`, { status: newStatus });
      showSuccessToast(
        `Status updated to ${newStatus.replace('_', ' ')}`,
        'Topic Status'
      );
      fetchData(false);
    } catch (err) {
      console.error('Failed to update topic status', err);
      notifyError(err, 'Failed to update topic status');
      fetchData(false);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    const confirmed = await confirmDelete('session', sessions.find((s) => s._id === sessionId)?.subject);
    if (!confirmed) return;

    setSessions((prev) => prev.filter((s) => s._id !== sessionId));

    if (!user) {
      notifyGuestAction('Study session', 'deleted');
      return;
    }

    try {
      await api.delete(`/study/${sessionId}`);
      notifyDeleted('Study session');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete study session', err);
      notifyError(err, 'Failed to delete study session');
      fetchData(false);
    }
  };

  const handleDeleteTopic = async (topicId) => {
    const confirmed = await confirmDelete('topic', topics.find((topic) => topic._id === topicId)?.title);
    if (!confirmed) return;

    setTopics((prev) => prev.filter((t) => t._id !== topicId));

    if (!user) {
      notifyGuestAction('Study topic', 'deleted');
      return;
    }

    try {
      await api.delete(`/study/topics/${topicId}`);
      notifyDeleted('Study topic');
      fetchData(false);
    } catch (err) {
      console.error('Failed to delete study topic', err);
      notifyError(err, 'Failed to delete study topic');
      fetchData(false);
    }
  };


  const totalMinutes = sessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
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
            <Meta className="pb-1">{t(sessions.length === 1 ? 'growth.sessionOne' : 'growth.sessions', '{n} sessions').replace('{n}', num(sessions.length))}</Meta>
          </div>
          <Meta>{t('growth.studyHint', 'Time you have logged today')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('growth.topicsDone', 'Topics finished')}>
          <Big>{num(completedTopics)} / {num(topics.length)}</Big>
          <Bar value={topics.length ? completedTopics / topics.length : 0} color="#0F7A6B" label={t('growth.topicsDone', 'Topics finished')} />
        </Tile>
        <Tile title={t('growth.subjects', 'Subjects')}>
          <Big>{num(subjects.length)}</Big>
          <Meta className="mt-auto text-muted">{t('growth.subjectsHint', 'You are studying')}</Meta>
        </Tile>
      </div>

      {/* Chapter & Topic Backlog Planning Section */}
      <Card
        hover
        title="Chapters and topics"
        subtitle="Tick off topics as you finish them"
        icon={ListTodo}
        action={
          <Button variant="outline" size="xs" icon={Plus} onClick={openCreateTopicModal} className="text-xs font-bold">
            Add
          </Button>
        }
      >
        {topics.length === 0 ? (
          <div className="p-3.5 sm:p-4 text-center text-xs text-secondary bg-subtle/50 rounded-2xl border border-dashed border-theme mt-1">
            No topics planned yet. Tap "Add" to plan what you want to study.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5 mt-2">
            {topics.map((top) => {
              const statusColors = {
                backlog: 'warning',
                in_progress: 'primary',
                completed: 'success',
              };

              const totalCh = top.totalChapters || 1;
              const compCh = top.completedChapters || 0;
              const remainingCh = Math.max(0, totalCh - compCh);
              const chapterPercent = Math.min(100, Math.round((compCh / totalCh) * 100));

              return (
                <div
                  key={top._id}
                  className="p-4 rounded-[22px] bg-subtle flex flex-col justify-between space-y-3.5 transition-all duration-200 hover:border-accent/40 shadow-sm"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="purple" size="xs">
                        {top.subject}
                      </Badge>
                      <Badge variant={statusColors[top.status] || 'neutral'} size="xs" dot>
                        {{ backlog: 'To do', in_progress: 'In progress', completed: 'Done' }[top.status] || top.status}
                      </Badge>
                    </div>

                    <h4 className="text-sm font-bold text-primary tracking-tight">{top.title}</h4>
                    {top.notes && <p className="text-xs text-secondary font-medium">{top.notes}</p>}

                    {/* Chapter Counter & Steppers */}
                    <div className="p-2.5 rounded-2xl bg-subtle space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-secondary">Chapters</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-primary">
                            {compCh} / {totalCh}
                          </span>
                          <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${remainingCh === 0
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-400'
                            }`}>
                            {remainingCh === 0 ? 'Completed' : `${remainingCh} left`}
                          </span>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden /50">
                        <div
                          className="h-full bg-accent rounded-full transition-all duration-300"
                          style={{ width: `${chapterPercent}%` }}
                        />
                      </div>

                      {/* Quick Chapter Stepper Buttons */}
                      <div className="pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={compCh <= 0}
                            onClick={() => handleDeltaChapter(top._id, -1)}
                            className="justify-center px-2 py-1 rounded-xl bg-surface hover:bg-rose-500/10 text-secondary hover:text-rose-600 /60 text-xs font-bold transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-0.5"
                            title="One chapter fewer"
                          >
                            <Minus className="w-3 h-3" /> 1 chapter
                          </button>
                          <button
                            type="button"
                            disabled={compCh >= totalCh}
                            onClick={() => handleDeltaChapter(top._id, 1)}
                            className="justify-center px-2 py-1 rounded-xl bg-accent/10 hover:bg-accent text-accent hover:text-white border border-accent/20 text-xs font-bold transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-0.5"
                            title="One chapter more"
                          >
                            <Plus className="w-3 h-3" /> 1 chapter
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Sub-topics Checklist */}
                    {top.subtopics && top.subtopics.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[13px] font-bold text-secondary">
                          Parts ({top.subtopics.filter((s) => s.completed).length}/{top.subtopics.length})
                        </div>
                        <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                          {top.subtopics.map((sub, sIdx) => (
                            <div
                              key={sIdx}
                              onClick={() => handleToggleSubtopic(top._id, sIdx)}
                              className="flex items-center gap-2 p-1.5 rounded-xl bg-surface/80 hover:bg-surface border border-theme/40 text-xs cursor-pointer transition-colors"
                            >
                              {sub.completed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-secondary shrink-0" />
                              )}
                              <span
                                className={`truncate font-medium ${sub.completed ? 'line-through text-secondary' : 'text-primary'
                                  }`}
                              >
                                {sub.title}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-theme/50 gap-2 flex-wrap">
                    <div className="flex items-center gap-1 bg-subtle p-0.5 rounded-2xl /40">
                      <button
                        onClick={() => handleUpdateTopicStatus(top._id, 'backlog')}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all duration-150 ${top.status === 'backlog'
                          ? 'bg-amber-600 text-white shadow-sm'
                          : 'bg-surface text-secondary hover:text-primary'
                          }`}
                      >
                        To do
                      </button>
                      <button
                        onClick={() => handleUpdateTopicStatus(top._id, 'in_progress')}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all duration-150 ${top.status === 'in_progress'
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-surface text-secondary hover:text-primary'
                          }`}
                      >
                        In progress
                      </button>
                      <button
                        onClick={() => handleUpdateTopicStatus(top._id, 'completed')}
                        className={`px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all duration-150 ${top.status === 'completed'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-surface text-secondary hover:text-primary'
                          }`}
                      >
                        Done
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditTopic(top)}
                        className="icon-btn"
                        title="Edit Topic"
                        aria-label="Edit Topic"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(top._id)}
                        className="icon-btn icon-btn-danger"
                        title="Delete Topic"
                        aria-label="Delete Topic"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Study Sessions List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-primary tracking-tight">Today's Study Sessions</h2>
          <span className="text-xs font-semibold text-secondary">{sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}</span>
        </div>

        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No study sessions logged today"
            description="Add a study session and it will show here."
            actionText="Log Study Session"
            onAction={openCreateSessionModal}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {sessions.map((sess) => (
              <Card
                key={sess._id}
                hover
                bottomMeta={
                  sess.startTime && sess.endTime && (
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-secondary">
                      <Clock className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                      {sess.startTime} – {sess.endTime}
                    </span>
                  )
                }
                bottomAction={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEditSession(sess)}
                      className="icon-btn"
                      title="Edit Session"
                      aria-label="Edit Session"
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(sess._id)}
                      className="icon-btn icon-btn-danger"
                      title="Delete Session"
                      aria-label="Delete Session"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-3.5 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="purple" size="sm" dot>
                      {sess.subject}
                    </Badge>
                    <div className="text-right">
                      <span className="text-xs font-extrabold text-accent block">
                        {Math.floor(sess.durationMinutes / 60)}h {sess.durationMinutes % 60}m
                      </span>
                    </div>
                  </div>

                  {/* Topic Badge if applicable */}
                  {sess.topicId && (
                    <div className="flex items-center gap-1.5 text-xs text-secondary bg-subtle p-2 rounded-2xl /50">
                      <Bookmark className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate font-medium text-primary">
                        Plan: {typeof sess.topicId === 'object' ? sess.topicId.title : 'Topic'}
                      </span>
                    </div>
                  )}

                  {/* External Resource Link */}
                  {sess.resource && (
                    <div className="flex items-center gap-1.5 text-xs text-secondary font-medium">
                      <a
                        href={formatExternalUrl(sess.resource)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-accent hover:underline font-bold truncate max-w-full"
                        title="Open link"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sess.resource}</span>
                      </a>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[13px] font-bold text-secondary">
                      <span>Completion</span>
                      <span className="text-primary">{sess.progressPercent}%</span>
                    </div>
                    <div className="w-full h-2 bg-subtle rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all duration-500"
                        style={{ width: `${sess.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {sess.notes && (
                    <p className="text-xs text-secondary font-medium leading-relaxed bg-subtle p-2.5 rounded-2xl">
                      {sess.notes}
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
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
              <input type="time" value={startTime} onChange={(e) => handleStartTimeChange(e.target.value)} className="input-base" />
            </Field>
            <Field label={t('study.endTime')} optional action={<LabelAction onClick={handleSetEndNow}>{t('form.now')}</LabelAction>}>
              <input type="time" value={endTime} onChange={(e) => handleEndTimeChange(e.target.value)} className="input-base" />
            </Field>
          </div>

          <Field label={t('study.takeaways')} optional>
            <textarea rows={3} placeholder={t('study.takeawaysPlaceholder', 'What did you learn?')} value={notes} onChange={(e) => setNotes(e.target.value)} className="textarea-base" />
          </Field>

          <DateInput label={t('study.sessionDate')} value={sessionDate} onChange={setSessionDate} required />

          <More open={Boolean(editingSessionId && (resource || selectedGoalId))}>
            <Field label={`${t('form.progressDone')}: ${num(progressPercent)}%`}>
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
