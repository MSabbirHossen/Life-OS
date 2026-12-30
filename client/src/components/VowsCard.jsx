import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSyncRefresh } from '../hooks/useSyncRefresh';
import { confirmDelete, notifyCreated, notifyDeleted, notifyError, notifyGuestAction, notifyUpdated, showSuccessToast } from '../utils/alerts';
import api, { getLocalCache, setLocalCache } from '../utils/api';
import { formatDisplayDate } from '../utils/dateHelpers';
import { prayerName } from '../utils/prayerTimes';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { DateInput } from './DateInput';
import { Field } from './FormKit';
import { LogList, LogRow, LogTick } from './Log';
import { Modal, ModalFooter, ModalForm } from './Modal';

const URL = '/islamic/vows';
const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Witr'];
const EMPTY = { title: '', targetDate: '', relatedSalah: 'All', notes: '' };

const titleOf = (vow) => vow.title || vow.description || '';
const isDone = (vow) => vow.status === 'Completed';

// The vows, with everything needed to add, change and tick them.
export const VowsCard = ({ className }) => {
  const { t, num } = useLanguage();
  const { user } = useAuth();
  const [vows, setVows] = useState(() => getLocalCache(URL)?.data || []);
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const set = (patch) => setForm((now) => ({ ...now, ...patch }));

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(URL);
      setLocalCache(URL, data || []);
      setVows(data || []);
    } catch (err) {
      console.error('Failed to fetch vows', err);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useSyncRefresh(load);

  const open = (vow) => {
    setEditingId(vow?._id || null);
    setForm(vow
      ? { title: titleOf(vow), targetDate: (vow.targetDate || '').split('T')[0], relatedSalah: vow.relatedSalah || 'All', notes: vow.notes || '' }
      : EMPTY);
    setIsOpen(true);
  };

  const put = (vow) => setVows((prev) => (prev.some((v) => v._id === vow._id) ? prev.map((v) => (v._id === vow._id ? { ...v, ...vow } : v)) : [vow, ...prev]));

  const save = async () => {
    const title = form.title.trim();
    if (!title) return;
    const payload = { ...form, title, description: title };

    if (!user) {
      put({ _id: editingId || `guest-vow-${Date.now()}`, ...(editingId ? {} : { status: 'Active' }), ...payload });
      setIsOpen(false);
      notifyGuestAction();
      return;
    }
    try {
      const { data } = editingId ? await api.put(`${URL}/${editingId}`, payload) : await api.post(URL, payload);
      put(data);
      setIsOpen(false);
      if (editingId) notifyUpdated('Vow');
      else notifyCreated('Vow');
    } catch (err) {
      console.error('Failed to save vow', err);
      notifyError(err, t('toast.saveFailed'));
    }
  };

  const toggle = async (vow) => {
    const isCompleted = !isDone(vow);
    put({ _id: vow._id, status: isCompleted ? 'Completed' : 'Active' });
    if (!user) {
      notifyGuestAction();
      return;
    }
    try {
      await api.put(`${URL}/${vow._id}`, { isCompleted });
      showSuccessToast(t(isCompleted ? 'toast.vowFulfilled' : 'toast.vowActive'));
    } catch (err) {
      console.error('Failed to toggle vow', err);
      notifyError(err, t('toast.saveFailed'));
      load();
    }
  };

  const remove = async (vow) => {
    const title = titleOf(vow);
    if (!(await confirmDelete('vow', title.length > 90 ? `${title.slice(0, 90).trim()}…` : title))) return;
    setVows((prev) => prev.filter((v) => v._id !== vow._id));
    if (!user) {
      notifyGuestAction();
      return;
    }
    try {
      await api.delete(`${URL}/${vow._id}`);
      notifyDeleted('Vow');
    } catch (err) {
      console.error('Failed to delete vow', err);
      notifyError(err, t('toast.deleteFailed'));
      load();
    }
  };

  return (
    <>
      <Card
        className={className}
        hover
        title={t('islamic.spiritualVows')}
        subtitle={t('islamic.spiritualVowsSubtitle')}
        icon={ShieldCheck}
        badge={vows.length > 0 && <Badge variant="amber" size="xs">{t('logs.vowsOpen').replace('{n}', num(vows.filter((v) => !isDone(v)).length))}</Badge>}
        action={<Button variant="secondary" size="xs" className="bg-subtle" onClick={() => open()}>+ {t('common.add')}</Button>}
      >
        {vows.length === 0 ? (
          <p className="text-sm text-muted py-2">{t('islamic.noVowsRecorded')}</p>
        ) : (
          <LogList inCard>
            {vows.map((vow) => (
              <LogRow
                key={vow._id}
                lead={<LogTick done={isDone(vow)} label={titleOf(vow)} onClick={() => toggle(vow)} />}
                done={isDone(vow)}
                title={titleOf(vow)}
                meta={[vow.targetDate && t('logs.finishBy').replace('{date}', formatDisplayDate(vow.targetDate))]}
                note={vow.notes}
                onEdit={() => open(vow)}
                onDelete={() => remove(vow)}
              />
            ))}
          </LogList>
        )}
      </Card>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t(editingId ? 'qada.editSpiritualVow' : 'qada.recordNewVow')}
        subtitle={t('islamic.vowSubtitle')}
        icon={ShieldCheck}
        tone="teal"
        size="md"
      >
        <ModalForm onSubmit={save}>
          <Field label={t('qada.vowDescriptionReq')}>
            <input type="text" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder={t('form.vowPlaceholder')} className="input-base" required data-autofocus />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5">
            <DateInput label={t('islamic.vowTargetDate')} optional value={form.targetDate} onChange={(targetDate) => set({ targetDate })} quickToday={false} />
            <Field label={t('qada.relatedSalah')}>
              <select value={form.relatedSalah} onChange={(e) => set({ relatedSalah: e.target.value })} className="select-base">
                <option value="All">{t('qada.allPrayers')}</option>
                {PRAYERS.map((p) => <option key={p} value={p}>{p === 'Witr' ? t('form.witr') : prayerName(p.toLowerCase(), t)}</option>)}
              </select>
            </Field>
          </div>
          <Field label={t('qada.vowNotes')} optional>
            <textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder={t('qada.vowNotesPlaceholder')} className="textarea-base" />
          </Field>
          <ModalFooter submitLabel={editingId ? t('settings.saveChanges') : undefined} />
        </ModalForm>
      </Modal>
    </>
  );
};

export default VowsCard;
