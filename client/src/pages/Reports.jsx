import React, { useState, useEffect } from 'react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { Badge } from '../components/Badge';
import { LoadingScreen } from '../components/LoadingScreen';
import api from '../utils/api';
import { notifyCreated, notifyDeleted, notifyError, showSuccessToast, confirmDelete } from '../utils/alerts';
import { DateInput } from '../components/DateInput';
import { formatDisplayDate, getFormattedDate } from '../utils/dateHelpers';
import { Tile, Big, Meta, BentoHeader, WeekBars } from '../components/Bento';
import { pill } from '../components/bentoStyles';
import { formatLongDate, formatNumber, formatDuration, formatMoney } from '../utils/hijri';
import { useWeekSummary } from '../hooks/useWeekSummary';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  FileText,
  Download,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const Reports = ({ selectedDate }) => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const num = (n) => formatNumber(n, language);
  const weekEnd = selectedDate || getFormattedDate();
  const { days: week, loading: weekLoading } = useWeekSummary(weekEnd);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [type, setType] = useState('weekly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [whatWentWell, setWhatWentWell] = useState('');
  const [whatDidntGoWell, setWhatDidntGoWell] = useState('');
  const [howToImprove, setHowToImprove] = useState('');
  const [actionItems, setActionItems] = useState('');

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/reviews');
      setReviews(res.data || []);
    } catch (err) {
      console.error('Failed to fetch reviews', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleCreateReview = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reports/reviews', {
        type,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        whatWentWell: whatWentWell.trim(),
        whatDidntGoWell: whatDidntGoWell.trim(),
        howToImprove: howToImprove.trim(),
        actionItems: actionItems.trim(),
      });
      notifyCreated(`${type === 'monthly' ? 'Monthly' : 'Weekly'} Review`);
      setIsModalOpen(false);
      setWhatWentWell('');
      setWhatDidntGoWell('');
      setHowToImprove('');
      setActionItems('');
      fetchReviews();
    } catch (err) {
      console.error('Failed to save review', err);
      notifyError(err, 'Failed to save review');
    }
  };

  const handleExportData = async () => {
    setExportLoading(true);
    try {
      const res = await api.get('/backup/export');
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(res.data, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', `lifeos-backup-${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showSuccessToast('JSON Backup downloaded successfully!', 'Export Completed');
    } catch (err) {
      console.error('Failed to export data', err);
      notifyError(err, 'Failed to export backup data');
    } finally {
      setExportLoading(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!reviewId) return;
    const confirmed = await confirmDelete('Review');
    if (!confirmed) return;

    try {
      await api.delete(`/reports/reviews/${reviewId}`);
      notifyDeleted('Review');
      fetchReviews();
    } catch (err) {
      console.error('Failed to delete review', err);
      notifyError(err, 'Failed to delete review');
    }
  };

  // Week totals for the tiles.
  const dayLabels = week.map((d) => formatLongDate(d.date, language, { weekday: 'narrow' }));
  const totalPrayers = week.reduce((sum, d) => sum + d.prayers, 0);
  const habitDays = week.filter((d) => d.habitsActive > 0);
  const habitRate = habitDays.length
    ? Math.round((habitDays.reduce((sum, d) => sum + d.habitsDone / d.habitsActive, 0) / habitDays.length) * 100)
    : 0;
  const totalFocus = week.reduce((sum, d) => sum + d.focusMinutes, 0);
  const totalStudy = week.reduce((sum, d) => sum + d.studyMinutes, 0);
  const maxFocus = Math.max(0, ...week.map((d) => d.focusMinutes));
  const totalSpent = week.reduce((sum, d) => sum + d.spent, 0);
  const weekCurrency = (week.find((d) => d.currency)?.currency || user?.currency || localStorage.getItem('lifeos_currency') || 'USD').toUpperCase();
  const eatingDays = week.filter((d) => d.kcalIn > 0);
  const avgKcal = eatingDays.length ? Math.round(eatingDays.reduce((sum, d) => sum + d.kcalIn, 0) / eatingDays.length) : 0;
  const totalBurned = week.reduce((sum, d) => sum + d.kcalBurned, 0);

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <BentoHeader
        title={t('insights.title', 'Insights')}
        subtitle={t('insights.range', '{from} – {to}')
          .replace('{from}', formatLongDate(week[0].date, language, { day: 'numeric', month: 'short' }))
          .replace('{to}', formatLongDate(week[6].date, language, { day: 'numeric', month: 'short' }))}
        actions={
          <>
            <button type="button" onClick={handleExportData} disabled={exportLoading} className={`${pill.base} ${pill.surface} rounded-full disabled:opacity-60`}>
              <Download className="w-4 h-4" aria-hidden="true" />
              {t('insights.export', 'Export data')}
            </button>
            <button type="button" onClick={() => setIsModalOpen(true)} className={`${pill.base} ${pill.primary} rounded-full`}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('insights.newReview', 'New review')}
            </button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary">{t('insights.week', 'Your week')}</h2>
        {weekLoading && <span className="text-sm text-muted">{t('common.loading', 'Loading...')}</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile tone="ink" title={t('today.salah', 'Salah')} className="sm:col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big>{num(totalPrayers)} / {num(35)}</Big>
            <Meta className="pb-1">{t('insights.prayersWeek', 'prayers this week')}</Meta>
          </div>
          <WeekBars values={week.map((d) => d.prayers / 5)} labels={dayLabels} color="#3DBFA8" title={t('insights.prayersWeek', 'prayers this week')} />
        </Tile>

        <Tile tone="indigo" title={t('insights.habits', 'Habits')} className="sm:col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big>{habitDays ? `${num(habitRate)}%` : '—'}</Big>
            <Meta className="pb-1">{habitDays ? t('insights.habitsRate', 'of habits done on average') : t('today.noHabits', 'No habits yet')}</Meta>
          </div>
          <WeekBars values={week.map((d) => (d.habitsActive ? d.habitsDone / d.habitsActive : 0))} labels={dayLabels} title={t('insights.habits', 'Habits')} />
        </Tile>

        <Tile title={t('today.focus', 'Focus & study')} className="sm:col-span-2">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <Big>{formatDuration(totalFocus, language)}</Big>
            <Meta className="pb-1 text-muted">
              {t('insights.studyPart', '{s} of it study').replace('{s}', formatDuration(totalStudy, language))}
            </Meta>
          </div>
          <WeekBars values={week.map((d) => (maxFocus ? d.focusMinutes / maxFocus : 0))} labels={dayLabels} color="#7B6FF0" title={t('today.focus', 'Focus & study')} />
        </Tile>

        <Tile tone="coral" title={t('insights.spent', 'Spent')}>
          <Big className="break-all">{formatMoney(totalSpent, weekCurrency, language, 0)}</Big>
          <Meta className="mt-auto">
            {t('insights.perDay', '{n} a day on average').replace('{n}', formatMoney(totalSpent / 7, weekCurrency, language, 0))}
          </Meta>
        </Tile>

        <Tile tone="teal" title={t('insights.eating', 'Eating')}>
          <Big>{num(avgKcal)}</Big>
          <Meta className="mt-auto">
            {t('insights.kcalDay', 'kcal a day on logged days · {b} burned this week').replace('{b}', num(totalBurned))}
          </Meta>
        </Tile>
      </div>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary">{t('insights.reviews', 'Reviews')}</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Tile title={t('insights.allReviews', 'All reviews')}>
          <Big>{num(reviews.length)}</Big>
        </Tile>
        <Tile title={t('insights.weekly', 'Weekly')}>
          <Big>{num(reviews.filter((r) => r.type === 'weekly').length)}</Big>
        </Tile>
        <Tile title={t('insights.monthly', 'Monthly')}>
          <Big>{num(reviews.filter((r) => r.type === 'monthly').length)}</Big>
        </Tile>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-primary tracking-tight">{t('reports.retrospectiveArchive')}</h2>
          <span className="text-xs font-semibold text-secondary">{reviews.length} {t('reports.reviewsCount')}</span>
        </div>

        {loading ? (
          <LoadingScreen fullScreen={false} message="Loading reports & retrospectives..." size="md" />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t('reports.noReviewsYet')}
            description={t('reports.noReviewsDesc')}
            actionText={t('reports.writeRetrospective')}
            onAction={() => setIsModalOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {reviews.map((rev) => (
              <Card
                key={rev._id}
                hover
                bottomAction={
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleDeleteReview(rev._id)}
                      className="p-1.5 rounded-lg bg-surface border border-theme text-secondary hover:text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/10 shadow-xs transition-all cursor-pointer"
                      title={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-4 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={rev.type === 'monthly' ? 'purple' : 'primary'} size="sm" dot>
                      {rev.type === 'monthly' ? t('reports.monthlyReview') : t('reports.weeklyReview')}
                    </Badge>
                    <span className="text-xs font-bold text-secondary">
                      {rev.startDate ? `${formatDisplayDate(rev.startDate)} — ` : ''}
                      {formatDisplayDate(rev.endDate || rev.createdAt)}
                    </span>
                  </div>

                  {/* Reflection Blocks */}
                  {rev.whatWentWell && (
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('reports.whatWentWellTitle')}
                      </span>
                      <p className="text-xs text-primary font-medium leading-relaxed bg-subtle p-2.5 rounded-xl border border-theme">
                        {rev.whatWentWell}
                      </p>
                    </div>
                  )}

                  {rev.whatDidntGoWell && (
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-[var(--color-danger)] flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {t('reports.whatDidntGoWellTitle')}
                      </span>
                      <p className="text-xs text-primary font-medium leading-relaxed bg-subtle p-2.5 rounded-xl border border-theme">
                        {rev.whatDidntGoWell}
                      </p>
                    </div>
                  )}

                  {rev.howToImprove && (
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-accent flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> {t('reports.howToImproveTitle')}
                      </span>
                      <p className="text-xs text-primary font-medium leading-relaxed bg-subtle p-2.5 rounded-xl border border-theme">
                        {rev.howToImprove}
                      </p>
                    </div>
                  )}

                  {rev.actionItems && (
                    <div className="pt-2 border-t border-subtle">
                      <span className="text-[11px] font-bold text-secondary uppercase tracking-wider block mb-1">
                        {t('reports.actionItems')}
                      </span>
                      <p className="text-xs text-secondary font-medium">{rev.actionItems}</p>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Retrospective Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('reports.newReview')}
        subtitle={t('reports.newReviewSubtitle')}
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleCreateReview} className="space-y-4 pb-1">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Left Column: Cycle, Dates & Wins */}
            <div className="md:col-span-6 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">
                    {t('reports.reviewCycle')}
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="select-base text-xs"
                  >
                    <option value="weekly">{t('reports.weekly')}</option>
                    <option value="monthly">{t('reports.monthly')}</option>
                  </select>
                </div>

                <DateInput
                  label={t('reports.startDate')}
                  value={startDate}
                  onChange={setStartDate}
                />

                <DateInput
                  label={t('reports.endDate')}
                  value={endDate}
                  onChange={setEndDate}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 1. {t('reports.whatWentWell')}
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={t('reports.whatWentWellPlaceholder')}
                  value={whatWentWell}
                  onChange={(e) => setWhatWentWell(e.target.value)}
                  className="textarea-base text-xs min-h-[90px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-secondary uppercase tracking-wider mb-1.5">
                  {t('reports.actionItems')} ({t('common.optional')})
                </label>
                <input
                  type="text"
                  placeholder={t('reports.actionItemsPlaceholder')}
                  value={actionItems}
                  onChange={(e) => setActionItems(e.target.value)}
                  className="input-base text-xs"
                />
              </div>
            </div>

            {/* Right Column: Challenges & Solutions */}
            <div className="md:col-span-6 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[var(--color-danger)] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> 2. {t('reports.whatDidntGoWell')}
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={t('reports.whatDidntGoWellPlaceholder')}
                  value={whatDidntGoWell}
                  onChange={(e) => setWhatDidntGoWell(e.target.value)}
                  className="textarea-base text-xs min-h-[90px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-accent uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> 3. {t('reports.howToImprove')}
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={t('reports.howToImprovePlaceholder')}
                  value={howToImprove}
                  onChange={(e) => setHowToImprove(e.target.value)}
                  className="textarea-base text-xs min-h-[90px]"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-subtle mt-1">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary">
              {t('reports.saveReview')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Reports;
