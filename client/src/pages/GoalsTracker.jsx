import React, { useState, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Tile, Big, Meta, Bar, BentoHeader } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate } from '../utils/hijri';
import { Card } from '../components/Card';
import { Modal, ModalFooter, ModalForm } from '../components/Modal';
import { Choices, Field, NumberField } from '../components/FormKit';
import { EmptyState } from '../components/EmptyState';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import api from '../utils/api';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { notifyCreated, notifyUpdated, notifyDeleted, notifyError, confirmDelete, notifyGuestAction } from '../utils/alerts';
import { useAuth } from '../context/AuthContext';
import { toggle } from '../config/moods';
import { categoryOf } from '../utils/habits';
import { DateInput } from '../components/DateInput';
import {
  Target,
  Plus,
  Trash2,
  Edit2,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Check,
} from 'lucide-react';

const CATEGORIES = ['Health', 'Career', 'Learning', 'Spiritual', 'Financial', 'Personal'];

export const GoalsTracker = () => {
  const { t, language, num, percent, name } = useLanguage();
  const { user } = useAuth();
  const [goals, setGoals] = useState([]);
  const [availableHabits, setAvailableHabits] = useState([]);
  const [loading, setLoading] = useState(true);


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

  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const [goalsRes, habitsRes] = await Promise.all([
        api.get('/goals'),
        api.get('/habits'),
      ]);
      setGoals(goalsRes.data || []);
      setAvailableHabits(habitsRes.data || []);
    } catch (err) {
      console.error('Failed to fetch goals data', err);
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

  const filteredGoals = goals.filter((g) => {
    if (filterType === 'all') return true;
    const gType = g.type?.replace('-', '_');
    return gType === filterType;
  });

  const avgProgress =
    goals.length > 0
      ? Math.round(goals.reduce((sum, g) => sum + (g.progressPercent || 0), 0) / goals.length)
      : 0;

  const achievedCount = goals.filter((g) => (g.progressPercent || 0) >= 100).length;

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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Tile tone="indigo" title={t('growth.avgProgress', 'Average progress')} className="col-span-2">
          <Big className="text-[3rem]">{num(avgProgress)}%</Big>
          <Bar value={avgProgress / 100} height={12} label={t('growth.avgProgress', 'Average progress')} />
          <Meta>{t('growth.acrossGoals', 'Across {n} goals').replace('{n}', num(goals.length))}</Meta>
        </Tile>
        <Tile title={t('growth.activeGoals', 'Active goals')}>
          <Big>{num(goals.length - achievedCount)}</Big>
          <Meta className="mt-auto text-muted">{t('growth.inProgress', 'Still in progress')}</Meta>
        </Tile>
        <Tile tone="teal" title={t('growth.achieved', 'Achieved')}>
          <Big>{num(achievedCount)}</Big>
          <Meta className="mt-auto">{t('growth.achievedHint', 'Goals at 100%')}</Meta>
        </Tile>
      </div>

      {/* Goals Filter Tabs & Grid */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex bg-surface card-shadow p-1 rounded-full">
            <button
              onClick={() => setFilterType('all')}
              className={`h-9 px-4 text-[13px] font-semibold rounded-full transition-colors cursor-pointer ${
                filterType === 'all'
                  ? 'bg-accent text-[var(--color-on-accent)]'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {t('common.all')} ({num(goals.length)})
            </button>
            <button
              onClick={() => setFilterType('short_term')}
              className={`h-9 px-4 text-[13px] font-semibold rounded-full transition-colors cursor-pointer ${
                filterType === 'short_term'
                  ? 'bg-accent text-[var(--color-on-accent)]'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {t('goals.shortTerm')}
            </button>
            <button
              onClick={() => setFilterType('long_term')}
              className={`h-9 px-4 text-[13px] font-semibold rounded-full transition-colors cursor-pointer ${
                filterType === 'long_term'
                  ? 'bg-accent text-[var(--color-on-accent)]'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {t('goals.longTerm')}
            </button>
          </div>
          <span className="text-xs font-semibold text-secondary">{t(filteredGoals.length === 1 ? 'goals.countOne' : 'goals.count').replace('{n}', num(filteredGoals.length))}</span>
        </div>

        {loading ? (
          <LoadingScreen fullScreen={false} size="md" />
        ) : filteredGoals.length === 0 ? (
          <EmptyState
            icon={Target}
            title={t('goals.noGoalsFound')}
            description={t('goals.noGoalsDesc')}
            actionText={t('goals.addGoal')}
            onAction={openCreateModal}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredGoals.map((goal) => (
              <Card
                key={goal._id}
                hover
                bottomMeta={
                  goal.targetDate && (
                    <span className="flex items-center gap-1.5 text-[13px] text-secondary font-medium">
                      <Calendar className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
                      {t('goals.targetDate')}: {formatLongDate(goal.targetDate.slice(0, 10), language, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  )
                }
                bottomAction={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEditGoal(goal)}
                      className="icon-btn"
                      title={t('common.edit')}
                      aria-label={t('common.edit')}
                    >
                      <Edit2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal._id)}
                      className="icon-btn icon-btn-danger"
                      title={t('common.delete')}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-4 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={goal.type?.includes('long') ? 'purple' : 'primary'} size="xs" dot>
                      {goal.type?.includes('long') ? t('goals.longTerm') : t('goals.shortTerm')}
                    </Badge>
                    <Badge variant="neutral" size="xs">
                      {name(goal.category)}
                    </Badge>
                  </div>

                  <h3 className="text-base font-extrabold text-primary tracking-tight">{goal.title}</h3>

                  {goal.description && (
                    <p className="text-xs text-secondary font-medium leading-relaxed">
                      {goal.description}
                    </p>
                  )}

                  {/* Progress Gauge */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-secondary flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-accent" />
                        {t('goals.overallProgress')}
                      </span>
                      <span className="text-accent font-extrabold">{percent(goal.progressPercent)}</span>
                    </div>
                    <div className="w-full h-2.5 bg-subtle rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all duration-500"
                        style={{ width: `${goal.progressPercent || 0}%` }}
                      />
                    </div>
                    {goal.targetCompletions && (
                      <div className="flex items-center justify-between text-[13px] text-secondary font-medium">
                        <span>{t('goals.habitConsistency')}</span>
                        <span>{num(goal.totalCompletedCount)} / {num(goal.targetCompletions || 30)} {t('common.days')}</span>
                      </div>
                    )}
                  </div>

                  {/* Linked Habits Status */}
                  {goal.linkedHabitIds && goal.linkedHabitIds.length > 0 && (
                    <div className="pt-2 border-t border-subtle space-y-1.5">
                      <div className="flex items-center justify-between text-[13px] font-bold">
                        <span className="text-secondary flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          {t('goals.todaysLinkedHabits')}
                        </span>
                        <span className={goal.todayLinkedHabitsCompleted >= goal.todayLinkedHabitsTotal ? 'text-emerald-500' : 'text-primary'}>
                          {num(goal.todayLinkedHabitsCompleted)} / {num(goal.todayLinkedHabitsTotal || goal.linkedHabitIds.length)} {t('goals.done')}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {goal.linkedHabitIds.map((h) => {
                          const hId = h._id?.toString() || h.toString();
                          const isDoneToday = goal.todayCompletedHabitIds?.includes(hId);
                          return (
                            <span
                              key={hId}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xl text-xs font-bold border ${
                                isDoneToday
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                  : 'bg-subtle text-secondary border-theme'
                              }`}
                            >
                              {isDoneToday && <Check className="w-2.5 h-2.5 text-emerald-500" />}
                              {h.name || t('goals.habit')}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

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
