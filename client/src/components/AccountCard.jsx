import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Trash2, User } from 'lucide-react';
import { Card } from './Card';
import { Button } from './Button';
import { Modal, ModalFooter, ModalForm } from './Modal';
import { Field, FormError } from './FormKit';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { serverMessage } from '../i18n/serverMessages';
import { showSuccessToast } from '../utils/alerts';

// Your name and email, with the password and deleting the account.
export const AccountCard = ({ name, onName }) => {
  const { t, language } = useLanguage();
  const { user, changePassword, deleteAccount, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(null); // 'password' | 'delete'
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const show = (dialog) => {
    setCurrent('');
    setNext('');
    setEmail('');
    setError('');
    setOpen(dialog);
  };
  const close = () => setOpen(null);

  const problem = (err) =>
    err.response ? serverMessage(language, err.response.data?.message) || t('toast.saveFailed') : t('toast.offlineText');

  const savePassword = async () => {
    setError('');
    if (next.length < 8) {
      setError(t('auth.passwordShort'));
      return;
    }
    try {
      await changePassword(current, next);
      close();
      showSuccessToast(t('account.passwordChanged'));
    } catch (err) {
      setError(problem(err));
      // The time after a Google sign-in is over: ask for the current one now.
      if (err.response?.status === 400 && !user.asksPassword) refreshUser();
    }
  };

  const remove = async () => {
    setError('');
    try {
      await deleteAccount(user.hasPassword ? { password: current } : { email });
      close();
      navigate('/', { replace: true });
      showSuccessToast(t('account.deleted'));
    } catch (err) {
      setError(problem(err));
    }
  };

  return (
    <Card title={t('settings.userProfile')} subtitle={t('settings.userProfileSubtitle')} icon={User}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t('settings.fullName')}>
            <input type="text" autoComplete="name" value={name} onChange={(e) => onName(e.target.value)} className="input-base" />
          </Field>
          {user && (
            <Field label={t('settings.emailAddress')}>
              <input type="email" readOnly value={user.email || ''} dir="ltr" className="input-base opacity-70 rtl:text-end" />
            </Field>
          )}
        </div>
        {user && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="!bg-subtle" icon={KeyRound} onClick={() => show('password')}>
              {t(user.hasPassword === false ? 'account.setPassword' : 'account.changePassword')}
            </Button>
            <Button variant="ghost" className="!text-[var(--color-danger)]" icon={Trash2} onClick={() => show('delete')}>
              {t('account.delete')}
            </Button>
          </div>
        )}
      </div>

      <Modal
        isOpen={open === 'password'}
        onClose={close}
        title={t(user?.hasPassword === false ? 'account.setPassword' : 'account.changePassword')}
        icon={KeyRound}
        size="sm"
      >
        <ModalForm onSubmit={savePassword}>
          <input type="email" autoComplete="username" readOnly hidden value={user?.email || ''} />
          {user?.asksPassword !== false && (
            <Field label={t('account.current')} hint={t('account.forgotHint')}>
              <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className="input-base" data-autofocus />
            </Field>
          )}
          <Field label={t('account.new')} hint={t('auth.rules.length')}>
            <input type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} className="input-base" data-autofocus />
          </Field>
          {user?.hasPassword !== false && <p className="m-0 text-sm text-muted">{t('account.otherDevices')}</p>}
          <FormError>{error}</FormError>
          <ModalFooter />
        </ModalForm>
      </Modal>

      <Modal isOpen={open === 'delete'} onClose={close} title={t('account.deleteTitle')} icon={Trash2} tone="coral" size="sm">
        <ModalForm onSubmit={remove}>
          <p className="m-0 text-base text-secondary leading-relaxed">{t('account.deleteText')}</p>
          {user?.hasPassword ? (
            <Field label={t('account.current')}>
              <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className="input-base" data-autofocus />
            </Field>
          ) : (
            <Field label={t('account.typeEmail')} hint={user?.email}>
              <input type="email" autoComplete="off" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-base" data-autofocus />
            </Field>
          )}
          <FormError>{error}</FormError>
          <ModalFooter submitLabel={t('account.deleteForever')} submitVariant="danger" />
        </ModalForm>
      </Modal>
    </Card>
  );
};

export default AccountCard;
