import React, { useState, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { GoalRow } from '../components/GoalRow';
import { getFormattedDate } from '../utils/dateHelpers';
import { byFinishDate, isReached } from '../utils/goals';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, NumberField } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { LoadingScreen } from '../components/LoadingScreen';
import { LoadErrorNotice } from '../components/LoadErrorNotice';
import { isLoadFailure } from '../utils/loadError';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { toggle } from '../config/moods';
import { categoryOf } from '../utils/habits';
import { DateInput } from '../components/DateInput';
import { Target, Plus } from 'lucide-react';

const CATEGORIES = ['Health', 'Career', 'Learning', 'Spiritual', 'Family & home', 'Financial', 'Personal'];

export const GoalsTracker = () => {
  const { t, num, name } = useLanguage();
  const { user } = useAuth();
  const [goals, setGoals] = useState([]);
  const [availableHabits, setAvailableHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openGoalId, setOpenGoalId] = useState(null);

  // Filter State
  const [filterType, setFilterType] = useState('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState(null);

  // Form State
  const [title, setTitle] = useState('');
  const [type, setType] = useState('short_term');
  const [category, setCategory] = useState('Career');
  const [targetDate, setTargetDate] = useState('');
  const [targetCompletions, setTargetCompletions] = useState(30);
  const [description, setDescription] = useState('');
  const [linkedHabits, setLinkedHabits] = useState([]);
  const [habitSearch, setHabitSearch] = useState('');

  const [loadError, setLoadError] = useState(false);
  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [goalsRes, habitsRes] = await Promise.all([
        api.get('/goals'),
        api.get('/habits'),
      ]);
      setGoals(goalsRes.data || []);
      setLoadError(false);
      setAvailableHabits(habitsRes.data || []);
    } catch (err) {
      console.error('Failed to fetch goals data', err);
      setLoadError(isLoadFailure(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);
  useSyncRefresh(() => fetchData(false));

  const openCreateModal = () => {
    setEditingGoalId(null);
    setTitle('');
    setType('short_term');
    setCategory('Career');
    setTargetDate('');
    setTargetCompletions(30);
    setDescription('');
    setLinkedHabits([]);
    setHabitSearch('');
    setIsModalOpen(true);
  };

  const handleEditGoal = (goal) => {
    setEditingGoalId(goal._id);
    setTitle(goal.title || '');
    setType(goal.type || 'short_term');
    setCategory(goal.category || 'Career');
    setTargetDate(goal.targetDate || '');
    setTargetCompletions(goal.targetCompletions || 30);
    setDescription(goal.description || '');
    setLinkedHabits(
      Array.isArray(goal.linkedHabitIds)
        ? goal.linkedHabitIds.map((h) => (typeof h === 'object' && h._id ? h._id : h))
        : []
    );
    setHabitSearch('');
    setIsModalOpen(true);
  };

  const handleCreateGoal = async () => {
    if (!title.trim()) return;

    const payload = {
      title: title.trim(),
      type,
      category,
      targetDate,
      targetCompletions: Number(targetCompletions) || 30,
      description: description.trim(),
      linkedHabits,
    };

    if (!user) {
      const mockGoal = {
        _id: editingGoalId || `guest-goal-${Date.now()}`,
        ...payload,
        progressPercent: 0,
        completedCount: 0,
        createdAt: new Date().toISOString(),
      };
      if (editingGoalId) {
        setGoals((prev) => prev.map((g) => (g._id === editingGoalId ? mockGoal : g)));
        notifyGuestAction();
      } else {
        setGoals((prev) => [mockGoal, ...prev]);
        notifyGuestAction();
      }
      setIsModalOpen(false);
      setEditingGoalId(null);
      setTitle('');
      setDescription('');
      setTargetDate('');
      setTargetCompletions(30);
      setLinkedHabits([]);
      setHabitSearch('');
      return;
    }

    try {
      if (editingGoalId) {
        await api.put(`/goals/${editingGoalId}`, payload);
        notifyUpdated('Goal');
      } else {
        await api.post('/goals', payload);
        notifyCreated('Goal');
      }

      setIsModalOpen(false);
      setEditingGoalId(null);
      setTitle('');
      setDescription('');
      setTargetDate('');
      setTargetCompletions(30);
      setLinkedHabits([]);
      setHabitSearch('');
      fetchData();
    } catch (err) {
      console.error('Failed to save goal', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  // Finished by hand, or taken back so its habits count again.
  const handleMarkGoal = async (goal, done) => {
    const change = { manualProgressPercent: done ? 100 : null, status: done ? 'completed' : 'active' };
    if (!user) {
      setGoals((prev) => prev.map((g) => (g._id === goal._id ? { ...g, ...change, progressPercent: done ? 100 : 0 } : g)));
      notifyGuestAction();
      return;
    }
    try {
      await api.put(`/goals/${goal._id}`, change);
      notifyUpdated('Goal');
      fetchData(false);
    } catch (err) {
      console.error('Failed to mark goal', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const handleDeleteGoal = async (targetId) => {
    const isConfirmed = await confirmDelete('goal', goals.find((g) => g._id === targetId)?.title);
    if (!isConfirmed) return;

    setGoals((prev) => prev.filter((g) => g._id !== targetId));

    if (!user) {
      notifyGuestAction();
      return;
    }

    try {
      await api.delete(`/goals/${targetId}`);
      notifyDeleted('Goal');
      fetchData();
    } catch (err) {
      console.error('Failed to delete goal', err);
      notifyError(err, t('toast.deleteFailed'));
    }
  };

  const search = habitSearch.trim().toLowerCase();
  const shownHabits = availableHabits.filter((h) => h.name.toLowerCase().includes(search));

  const today = getFormattedDate();
  const typeOf = (g) => (g.type?.includes('long') ? 'long_term' : 'short_term');
  const hasBothTypes = new Set(goals.map(typeOf)).size > 1;
  const shownType = hasBothTypes ? filterType : 'all';
  const shownGoals = goals.filter((g) => shownType === 'all' || typeOf(g) === shownType).sort(byFinishDate);
  const going = shownGoals.filter((g) => !isReached(g));
  const reached = shownGoals.filter(isReached);

  const goalList = (list) => (
    <ul className="bg-surface card-shadow rounded-[24px] sm:rounded-[28px] divide-y divide-theme overflow-hidden">
      {list.map((goal) => (
        <GoalRow
          key={goal._id}
          goal={goal}
          habits={availableHabits}
          today={today}
          open={openGoalId === goal._id}
          onToggle={() => setOpenGoalId(openGoalId === goal._id ? null : goal._id)}
          onMark={(done) => handleMarkGoal(goal, done)}
          onEdit={() => handleEditGoal(goal)}
          onDelete={() => handleDeleteGoal(goal._id)}
        />
      ))}
    </ul>
  );

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      <BentoHeader
        title={t('growth.goalsTitle', 'Goals')}
        subtitle={t('growth.goalsSubtitle', 'What you are working towards.')}
        actions={
          <button type="button" onClick={openCreateModal} className={`${pill.base} ${pill.primary} rounded-full`}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('goals.addGoal', 'New goal')}
          </button>
        }
      />

      {loadError && <LoadErrorNotice onRetry={() => fetchData(false)} />}

      {hasBothTypes && (
        <div className="flex w-fit max-w-full bg-surface card-shadow p-1 rounded-full touch-scroll-x no-scrollbar">
          {[
            ['all', t('common.all')],
            ['short_term', t('goals.shortTerm')],
            ['long_term', t('goals.longTerm')],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilterType(value)}
              aria-pressed={shownType === value}
              className={`h-10 px-4 text-sm font-semibold whitespace-nowrap rounded-full transition-colors cursor-pointer ${
                shownType === value ? 'bg-accent text-[var(--color-on-accent)]' : 'text-secondary hover:text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <LoadingScreen fullScreen={false} size="md" />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title={t('goals.noGoalsFound')}
          description={t('goals.noGoalsDesc')}
          actionText={t('goals.addGoal')}
          onAction={openCreateModal}
        />
      ) : (
        <>
          {going.length > 0 && goalList(going)}
          {reached.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-primary">{t('growth.achieved')}</h2>
              {goalList(reached)}
            </section>
          )}
        </>
      )}

      {/* Goal Creator / Editor Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingGoalId ? t('goals.editGoal') : t('goals.addGoal')} icon={Target} size="md">
        <ModalForm onSubmit={handleCreateGoal}>
          <Field label={t('goals.goalTitle', 'Goal')}>
            <input type="text" required placeholder={t('form.goalPlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} className="input-base" data-autofocus />
          </Field>

          <Choices label={t('common.category')} value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: name(c) }))} />

          <Choices
            label={t('goals.horizonType')}
            as="segment"
            value={type}
            onChange={setType}
            options={[
              { value: 'short_term', label: t('goals.shortTerm') },
              { value: 'long_term', label: t('goals.longTerm') },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <DateInput label={t('goals.targetDate')} optional value={targetDate} onChange={setTargetDate} quickToday={false} />
            <NumberField label={t('form.goalDays')} unit={t('form.days')} stepBy={5} min={1} max={365} step="1" inputMode="numeric" value={targetCompletions} onChange={setTargetCompletions} />
          </div>

          {availableHabits.length === 0 ? (
            <p className="p-4 rounded-[20px] bg-subtle text-sm text-secondary">{t('goals.noHabitsToLink')}</p>
          ) : (
            <div className="flex flex-col gap-3">
              {availableHabits.length > 6 && (
                <Field label={t('form.searchHabits')}>
                  <input type="search" value={habitSearch} onChange={(e) => setHabitSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} className="input-base" data-untracked />
                </Field>
              )}
              <Choices
                label={linkedHabits.length ? `${t('goals.linkHabits')} (${num(linkedHabits.length)})` : t('goals.linkHabits')}
                optional={!linkedHabits.length}
                as="cards"
                columns="sm:grid-cols-2"
                value={linkedHabits}
                onChange={(id) => setLinkedHabits(toggle(linkedHabits, id))}
                options={shownHabits.map((h) => ({ value: h._id, label: h.name, desc: t(`habits.categories.${categoryOf(h)}`, h.category) }))}
                hint={shownHabits.length ? undefined : t('form.noHabitFound')}
              />
            </div>
          )}

          <Field label={t('common.notes')} optional>
            <textarea rows={2} placeholder={t('form.anythingToRemember')} value={description} onChange={(e) => setDescription(e.target.value)} className="textarea-base" />
          </Field>

          <ModalFooter submitLabel={editingGoalId ? t('settings.saveChanges') : t('common.create')} />
        </ModalForm>
      </Modal>
    </div>
  );
};

export default GoalsTracker;
