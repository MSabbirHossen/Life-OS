import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, User, ArrowRight, Eye, EyeOff, Check, ShieldCheck, Moon, Sprout, HeartPulse, Download } from 'lucide-react';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { serverMessage } from '../i18n/serverMessages';
import { showSuccessToast, showErrorToast } from '../utils/alerts';
import { OfflineBanner } from '../components/OfflineBanner';
import { DOWNLOAD_PATH } from '../config/appDownload';
import { isNativeApp, isIosApp, hasNativeLayout } from '../utils/platform';
import { getGoogleIdToken, googleErrorMessage } from '../utils/nativeGoogle';
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';

// Official Google 'G' Logo SVG
const GoogleIcon = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
    />
  </svg>
);

// Client-side Password Strength Evaluator
const evaluatePasswordStrength = (pwd) => {
  if (!pwd) {
    return {
      score: 0,
      label: 'short',
      textColor: 'text-muted',
      barColor: 'bg-subtle',
      hasMinLength: false,
      hasUppercase: false,
      hasNumber: false,
      hasSpecial: false,
    };
  }

  const hasMinLength = pwd.length >= 8;
  const hasUppercase = /[A-Z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

  let score = 0;
  if (hasMinLength) score += 1;
  if (hasUppercase) score += 1;
  if (hasNumber) score += 1;
  if (hasSpecial) score += 1;

  let label = 'weak';
  let textColor = 'text-rose-500';
  let barColor = 'bg-rose-500';

  if (score === 2) {
    label = 'fair';
    textColor = 'text-amber-500';
    barColor = 'bg-amber-500';
  } else if (score === 3) {
    label = 'good';
    textColor = 'text-indigo-500';
    barColor = 'bg-indigo-500';
  } else if (score >= 4) {
    label = 'strong';
    textColor = 'text-emerald-500';
    barColor = 'bg-emerald-500';
  }

  return {
    score,
    label,
    textColor,
    barColor,
    hasMinLength,
    hasUppercase,
    hasNumber,
    hasSpecial,
  };
};

export const Auth = () => {
  const { pathname } = useLocation();
  const [isLogin, setIsLogin] = useState(pathname !== '/register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const { login, register, loginWithGoogle } = useAuth();
  const { effectiveTheme } = useTheme();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const googleBtnContainerRef = useRef(null);
  const tokenClientRef = useRef(null);
  const isGoogleIdInitializedRef = useRef(false);
  // Google's callbacks are set up once, but should answer in the language chosen now.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  // Google blocks its web sign-in inside the Android WebView, so the app opens
  // the phone's own account picker instead. Both use the web client ID.
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  // iOS also needs its own client ID, here and in Info.plist (docs/mobile/IOS-SETUP.md).
  const showGoogleSignIn = !isNativeApp
    || Boolean(googleClientId && (!isIosApp || import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID));

  // Real-time password strength calculation
  const pwdStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  // Handle detailed auth errors with actionable messages
  const handleAuthError = (err) => {
    console.error('Authentication Error:', err);
    const msg = err.response
      ? serverMessage(language, err.response.data?.message) || t('auth.failed')
      : t('auth.offline');
    setError(msg);
    showErrorToast(msg, t('toast.signInFailed'));
  };

  // Handle Google Token Response from background Google Sign-In button
  const handleGoogleCredentialResponse = async (response) => {
    if (!response?.credential) return;
    setGoogleLoading(true);
    setError('');
    try {
      await loginWithGoogle({
        credential: response.credential,
        name: name?.trim() || undefined,
      });
      showSuccessToast(t('toast.signedIn'));
      navigate('/dashboard');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCredentialResponseRef = useRef(handleGoogleCredentialResponse);
  useEffect(() => {
    handleCredentialResponseRef.current = handleGoogleCredentialResponse;
  });

  // Initialize Google Identity Services & OAuth2 Token Client
  useEffect(() => {
    if (!googleClientId || isNativeApp) return;

    const setupGoogle = () => {
      // 1. Initialize OAuth2 Token Client (opens Google account chooser popup on button click)
      if (window.google?.accounts?.oauth2 && !tokenClientRef.current) {
        try {
          tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
            client_id: googleClientId,
            scope: 'email profile openid',
            callback: async (tokenResponse) => {
              if (tokenResponse?.error) {
                console.warn('[Google OAuth Response Error]:', tokenResponse);
                const closed = ['popup_closed_by_user', 'access_denied'].includes(tokenResponse.error);
                setError(tRef.current(closed ? 'auth.googleClosed' : 'auth.googleFailed'));
                setGoogleLoading(false);
                return;
              }
              if (tokenResponse?.access_token) {
                setGoogleLoading(true);
                setError('');
                try {
                  await loginWithGoogle({
                    accessToken: tokenResponse.access_token,
                    name: name?.trim() || undefined,
                  });
                  navigate('/dashboard');
                } catch (err) {
                  handleAuthError(err);
                } finally {
                  setGoogleLoading(false);
                }
              }
            },
            error_callback: (err) => {
              console.warn('[Google OAuth Error Callback]:', err);
              setGoogleLoading(false);
              setError(tRef.current(err?.type === 'popup_closed' ? 'auth.googleClosed' : 'auth.googleBlocked'));
            },
          });
        } catch (e) {
          console.warn('[Google OAuth2 init error]:', e);
        }
      }

      // 2. Initialize Identity Services (ID Token / One Tap in background)
      if (window.google?.accounts?.id) {
        try {
          if (!isGoogleIdInitializedRef.current) {
            window.google.accounts.id.initialize({
              client_id: googleClientId,
              callback: (res) => handleCredentialResponseRef.current?.(res),
              auto_select: false,
              use_fedcm_for_prompt: false,
            });
            isGoogleIdInitializedRef.current = true;
          }

          if (googleBtnContainerRef.current) {
            googleBtnContainerRef.current.innerHTML = '';
            const isDark = effectiveTheme === 'dark' || document.documentElement.getAttribute('data-theme') === 'dark';
            window.google.accounts.id.renderButton(googleBtnContainerRef.current, {
              theme: isDark ? 'filled_black' : 'outline',
              size: 'large',
              width: 380,
              shape: 'rectangular',
              text: isLogin ? 'signin_with' : 'signup_with',
              logo_alignment: 'left',
              locale: language,
            });
          }
        } catch (e) {
          console.warn('Google Identity initialization notice:', e);
        }
      }
    };

    if (window.google?.accounts) {
      setupGoogle();
    } else {
      const timer = setInterval(() => {
        if (window.google?.accounts) {
          clearInterval(timer);
          setupGoogle();
        }
      }, 300);
      return () => clearInterval(timer);
    }
  }, [googleClientId, isLogin, effectiveTheme, language]);

  // Android app: get an ID token from the phone's account picker
  const handleNativeGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const credential = await getGoogleIdToken(GoogleSignIn, googleClientId);
      if (credential) await handleGoogleCredentialResponse({ credential });
    } catch (err) {
      console.error('[Google native sign-in]:', err?.code, err?.message);
      const msg = t(...googleErrorMessage(err));
      setError(msg);
      showErrorToast(msg, t('toast.signInFailed'));
    } finally {
      setGoogleLoading(false);
    }
  };

  // Google button click handler (uses OAuth2 token client popup)
  const handleGoogleClick = () => {
    setError('');
    if (!googleClientId) {
      setError(t('auth.googleOff'));
      return;
    }

    if (isNativeApp) {
      handleNativeGoogleSignIn();
      return;
    }

    if (tokenClientRef.current) {
      try {
        setGoogleLoading(true);
        tokenClientRef.current.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('Token client request failed:', err);
      }
    }

    // Fallback: trigger click on background rendered Google button if present
    const renderedBtn = googleBtnContainerRef.current?.querySelector('div[role="button"]');
    if (renderedBtn) {
      renderedBtn.click();
      return;
    }

    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    } else {
      setError(t('auth.googleWait'));
    }
  };

  // Email/Password Submit with Client-side validation
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Strong password confirmation on registration
    if (!isLogin) {
      if (!pwdStrength.hasMinLength) {
        setError(t('auth.passwordShort'));
        return;
      }
      if (pwdStrength.score < 3) {
        setError(t('auth.passwordWeak'));
        return;
      }
    }

    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
        showSuccessToast(t('toast.signedIn'));
      } else {
        await register(name, email, password);
        showSuccessToast(t('toast.accountCreated'));
      }
      navigate('/');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen min-h-screen flex items-center justify-center p-3 sm:p-6 bg-[var(--color-bg)] relative overflow-hidden">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-4 relative z-10">
      {/* Brand tile (desktop) */}
      <div className="hidden lg:flex flex-col justify-between rounded-2xl bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)] p-8 xl:p-10">
        <div className="flex items-center gap-2.5"><Logo size="md" /><span className="font-heading text-lg font-extrabold">{t('common.appName')}</span></div>
        <div className="space-y-6">
          <h2 className="font-heading text-4xl xl:text-5xl font-extrabold leading-[1.05] tracking-tight">
            {t('auth.heroTitle', 'Keep track of your day.')}
          </h2>
          <p className="text-[var(--tile-ink-muted)] text-base max-w-sm">
            {t('auth.heroText', 'Salah, habits, health, money and journal in one app.')}
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[rgba(76,196,174,0.16)] text-[#8FE0D0] p-4">
              <Moon className="w-5 h-5 mb-6" aria-hidden="true" />
              <span className="font-heading font-bold">{t('spaces.deen', 'Deen')}</span>
            </div>
            <div className="rounded-xl bg-[rgba(143,132,245,0.18)] text-indigo-300 p-4">
              <Sprout className="w-5 h-5 mb-6" aria-hidden="true" />
              <span className="font-heading font-bold">{t('spaces.growth', 'Growth')}</span>
            </div>
            <div className="rounded-xl bg-[rgba(240,140,100,0.16)] text-[#F7B898] p-4">
              <HeartPulse className="w-5 h-5 mb-6" aria-hidden="true" />
              <span className="font-heading font-bold">{t('spaces.body', 'Body')}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full max-w-md lg:max-w-none mx-auto bg-surface rounded-2xl p-5 sm:p-8 xl:p-10 card-shadow animate-in fade-in zoom-in-95 duration-200">
        {/* Header Branding */}
        <div className="text-center mb-5 sm:mb-6">
          <div className="flex justify-center mb-4 lg:hidden">
            <Logo size="lg" />
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-primary tracking-tight">
            {isLogin ? t('auth.welcomeBack') : t('auth.signUpTitle')}
          </h1>
          <p className="text-sm text-muted mt-1.5">
            {isLogin
              ? showGoogleSignIn
                ? t('auth.signInSubtitle')
                : t('auth.signInSubtitleEmail', 'Sign in with your email and password')
              : t('auth.signUpSubtitle')}
          </p>
        </div>

        {/* Tab Switcher: Sign In vs Create Account */}
        <div className="flex bg-subtle p-1 rounded-full mb-5">
          <button
            type="button"
            onClick={() => {
              setIsLogin(true);
              setError('');
            }}
            className={`flex-1 h-10 text-sm font-bold rounded-full transition-colors cursor-pointer ${isLogin
                ? 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]'
                : 'text-secondary hover:text-primary'
              }`}
          >
            {t('common.signIn')}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsLogin(false);
              setError('');
            }}
            className={`flex-1 h-10 text-sm font-bold rounded-full transition-colors cursor-pointer ${!isLogin
                ? 'bg-[var(--tile-ink-bg)] text-[var(--tile-ink-fg)]'
                : 'text-secondary hover:text-primary'
              }`}
          >
            {t('auth.registerBtn')}
          </button>
        </div>

        {hasNativeLayout && <OfflineBanner />}

        {error && (
          <div role="alert" className="mb-5 p-3.5 rounded-2xl bg-[var(--tone-coral-bg)] text-sm text-[var(--tone-coral-fg)] font-semibold flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {showGoogleSignIn && (
          <>
            {/* --- GOOGLE AUTHENTICATION SECTION --- */}
            <div className="space-y-3">
              {/* "Continue with Google" button */}
              <button
                type="button"
                id="google-auth-button"
                onClick={handleGoogleClick}
                disabled={googleLoading}
                aria-label={t('auth.googleSignIn')}
                className="w-full h-12 flex items-center justify-center gap-3 px-5 rounded-full bg-subtle hover:bg-[var(--color-surface-active)] active:scale-[0.99] text-primary font-semibold text-sm sm:text-base transition-colors duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group relative overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
              >

                {googleLoading ? (
                  <Logo size="xs" loading={true} />
                ) : (
                  <div className="shrink-0 transition-transform duration-200 group-hover:scale-110">
                    <GoogleIcon />
                  </div>
                )}

                <span className="font-semibold tracking-tight text-primary">
                  {googleLoading
                    ? t('auth.googleOpening')
                    : t('auth.googleSignIn')}
                </span>
              </button>

              {/* Hidden GSI container for background service initialization */}
              <div
                ref={googleBtnContainerRef}
                aria-hidden="true"
                className="hidden"
              />
            </div>

            {/* Divider */}
            <div className="relative my-5 flex items-center justify-center">
              <div className="w-full border-t border-theme" />
              <span className="absolute bg-surface px-3 text-[13px] font-semibold text-muted">
                {t('auth.orEmail')}
              </span>
            </div>
          </>
        )}

        {/* --- EMAIL & PASSWORD FORM --- */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-xs font-bold text-secondary mb-1.5">
                {t('auth.name')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  type="text"
                  required
                  placeholder={t('auth.namePlaceholder')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-base input-with-icon-left"
                  style={{ paddingLeft: '2.75rem' }}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('auth.email')}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <input
                type="email"
                required
                placeholder={t('auth.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-base input-with-icon-left"
                style={{ paddingLeft: '2.75rem' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('auth.password')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setIsPasswordFocused(true)}
                onBlur={() => setIsPasswordFocused(false)}
                className="input-base input-with-icon-left input-with-icon-right"
                style={{ paddingLeft: '2.75rem', paddingRight: '2.75rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-primary cursor-pointer p-1 z-10"
                title={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {isLogin && (
              <details className="mt-1.5 text-sm">
                <summary className="inline-flex items-center min-h-9 font-bold text-accent cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  {t('auth.forgot')}
                </summary>
                <p className="m-0 p-3 rounded-2xl bg-subtle text-secondary leading-relaxed">
                  {t(showGoogleSignIn ? 'auth.forgotHelp' : 'auth.forgotHelpWeb')}
                </p>
              </details>
            )}

            {/* Password strength checks (Create Account tab) */}
            {!isLogin && (password.length > 0 || isPasswordFocused) && (
              <div className="mt-2.5 p-3 rounded-2xl bg-subtle space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="flex items-center justify-between text-[13px] font-semibold">
                  <span className="text-secondary">{t('auth.strength')}</span>
                  <span className={`font-bold transition-colors duration-200 ${pwdStrength.textColor}`}>
                    {t(`auth.strengths.${pwdStrength.label}`)}
                  </span>
                </div>

                {/* 4-Segment Animated Progress Bar */}
                <div className="grid grid-cols-4 gap-1.5 h-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-full rounded-full transition-all duration-300 ${pwdStrength.score >= step ? pwdStrength.barColor : 'bg-subtle'
                        }`}
                    />
                  ))}
                </div>

                {/* Validation Criteria Checkpoints */}
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1 text-[13px]">
                  <div
                    className={`flex items-center gap-1.5 transition-colors duration-150 ${pwdStrength.hasMinLength ? 'text-emerald-500 font-medium' : 'text-secondary'
                      }`}
                  >
                    <Check className={`w-3 h-3 ${pwdStrength.hasMinLength ? 'text-emerald-500 stroke-[3]' : 'opacity-30'}`} />
                    <span>{t('auth.rules.length')}</span>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 transition-colors duration-150 ${pwdStrength.hasUppercase ? 'text-emerald-500 font-medium' : 'text-secondary'
                      }`}
                  >
                    <Check className={`w-3 h-3 ${pwdStrength.hasUppercase ? 'text-emerald-500 stroke-[3]' : 'opacity-30'}`} />
                    <span>{t('auth.rules.uppercase')}</span>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 transition-colors duration-150 ${pwdStrength.hasNumber ? 'text-emerald-500 font-medium' : 'text-secondary'
                      }`}
                  >
                    <Check className={`w-3 h-3 ${pwdStrength.hasNumber ? 'text-emerald-500 stroke-[3]' : 'opacity-30'}`} />
                    <span>{t('auth.rules.number')}</span>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 transition-colors duration-150 ${pwdStrength.hasSpecial ? 'text-emerald-500 font-medium' : 'text-secondary'
                      }`}
                  >
                    <Check className={`w-3 h-3 ${pwdStrength.hasSpecial ? 'text-emerald-500 stroke-[3]' : 'opacity-30'}`} />
                    <span>{t('auth.rules.symbol')}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              icon={ArrowRight}
              iconPosition="right"
              className="w-full font-bold "
            >
              {isLogin ? t('auth.loginBtn') : t('auth.registerBtn')}
            </Button>
          </div>
        </form>

        {/* Continue without an account */}
        <div className="mt-5 pt-5 border-t border-subtle text-center">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-full h-11 px-4 rounded-full bg-[var(--tone-indigo-bg)] text-[var(--tone-indigo-fg)] hover:opacity-90 active:scale-[0.99] font-semibold text-sm transition-colors duration-200 flex items-center justify-center gap-2 group cursor-pointer"
          >
            <span>{t('auth.withoutAccount')}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
          <p className="text-[13px] text-muted mt-2 font-medium">
            {t('auth.notSaved')}
          </p>
          {!isNativeApp && (
            <Link to={DOWNLOAD_PATH} className="mt-3 min-h-11 px-3 inline-flex items-center gap-2 text-sm font-semibold text-accent no-underline hover:underline">
              <Download className="w-4 h-4" aria-hidden="true" />
              {t('nav.download')}
            </Link>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default Auth;
