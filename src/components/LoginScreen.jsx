import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../store/useAuth';
import { useT } from '../i18n';
import LanguagePicker from './common/LanguagePicker';

const DEV_LOGIN_ENABLED = import.meta.env.VITE_DEV_LOGIN === 'true' || import.meta.env.DEV;
const LOGO_URL = './solarislogo.png';

function ParticleCanvas() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    const particles = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 1.5 + 0.3, a: Math.random() * 0.3 + 0.05,
    }));
    let animId;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(244, 244, 246, ${p.a})`; ctx.fill();
      }
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const d = Math.hypot(particles[i].x - particles[j].x, particles[i].y - particles[j].y);
          if (d < 100) {
            ctx.beginPath(); ctx.moveTo(particles[i].x, particles[i].y); ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(244, 244, 246, ${0.045 * (1 - d / 100)})`; ctx.lineWidth = 0.5; ctx.stroke();
          }
        }
      }
      animId = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={canvasRef} className="absolute inset-0" />;
}

function DiscordIcon() {
  return (
    <svg width="18" height="14" viewBox="0 0 71 55" fill="currentColor">
      <path d="M60.1 4.9A58.5 58.5 0 0 0 45.8 0a40 40 0 0 0-1.8 3.6 54 54 0 0 0-16 0A40 40 0 0 0 26.1 0 58.4 58.4 0 0 0 11.8 4.9C1.7 19.6-1 34 .3 48.1a58.9 58.9 0 0 0 17.9 9 42 42 0 0 0 3.7-5.9 38.4 38.4 0 0 1-5.8-2.8l1.4-1.1a42 42 0 0 0 35.9 0l1.4 1.1a38.3 38.3 0 0 1-5.9 2.8 42 42 0 0 0 3.7 5.9 58.7 58.7 0 0 0 17.9-9C72.4 34 69.4 19.7 60.1 4.9zM23.7 39.4c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2c3.5 0 6.5 3.2 6.4 7.2 0 4-2.9 7.2-6.4 7.2zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2c3.5 0 6.5 3.2 6.4 7.2 0 4-2.9 7.2-6.4 7.2z" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 21 21" fill="none">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48">
      <path fill="#4285F4" d="M45.5 24.6c0-1.6-.1-3.1-.4-4.6H24v8.7h12.1c-.5 2.8-2.1 5.2-4.5 6.8v5.7h7.3c4.3-3.9 6.6-9.7 6.6-16.6z"/>
      <path fill="#34A853" d="M24 46c6.1 0 11.2-2 14.9-5.4l-7.3-5.7c-2 1.3-4.6 2.1-7.6 2.1-5.8 0-10.8-3.9-12.5-9.2H4v5.9C7.7 41.5 15.3 46 24 46z"/>
      <path fill="#FBBC05" d="M11.5 27.8c-.5-1.3-.7-2.7-.7-4.1s.2-2.8.7-4.1v-5.9H4A22 22 0 0 0 2 24c0 3.6.9 7 2.5 10l7-5.2z" />
      <path fill="#EA4335" d="M24 9.5c3.3 0 6.2 1.1 8.5 3.3l6.4-6.4C34.8 2.9 29.7.8 24 .8 15.3.8 7.7 5.3 4 13.7l7.5 5.8C13.2 13.4 18.2 9.5 24 9.5z"/>
    </svg>
  );
}

const inputCls =
  'w-full rounded-lg border border-stroke bg-elevated px-3.5 py-2.5 text-[13px] text-ink outline-none ' +
  'transition-colors placeholder:text-ink-faint focus:border-stroke-focus disabled:opacity-50';

const socialBtnCls =
  'flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-stroke bg-elevated ' +
  'text-[12px] font-semibold text-ink-mid transition-colors hover:border-stroke-strong hover:text-ink disabled:opacity-50';

export default function LoginScreen({ onLogin }) {
  const t = useT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('idle'); 
  const [errorMsg, setErrorMsg] = useState('');

  const { emailLogin, exchange, oauthExchange, loginAsGuest, devLogin } = useAuth();

  const setErr = (msg) => { setStatus('error'); setErrorMsg(msg); };
  const clearErr = () => { setStatus('idle'); setErrorMsg(''); };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (status === 'loading') return;
    if (!email.trim() || !password) { setErr(t('login.errors.emailPasswordRequired')); return; }
    setStatus('loading'); setErrorMsg('');
    try {
      await emailLogin({ email: email.trim().toLowerCase(), password });
      onLogin();
    } catch (err) {
      const detail = err?.response?.data?.detail || '';
      if (detail === 'invalid_credentials') setErr(t('login.errors.invalidCredentials'));
      else if (err?.code === 'ERR_NETWORK' || err?.code === 'ECONNREFUSED') setErr(t('login.errors.serverUnreachable'));
      else setErr(t('login.errors.loginFailed', { detail: detail || err?.message || t('login.errors.unknown') }));
    }
  };

  const handleDiscordLogin = async () => {
    if (status === 'loading') return;
    setStatus('loading'); setErrorMsg('');
    try {
      const result = await window.electronAPI.auth.getCode();
      if (!result.success) {
        const MAP = { NOT_IN_GUILD: t('login.errors.notInGuild'), TIMEOUT: t('login.errors.timeout'), OAUTH_DENIED: t('login.errors.discordCancelled') };
        setErr(MAP[result.error] || t('login.errors.generic', { error: result.error }));
        return;
      }
      await exchange({ code: result.code, redirectUri: result.redirectUri, codeVerifier: result.codeVerifier, device: 'desktop' });
      onLogin();
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || '';
      if (detail.includes('not_in_guild')) setErr(t('login.errors.notInGuild'));
      else if (err?.code === 'ERR_NETWORK') setErr(t('login.errors.serverUnreachable'));
      else setErr(t('login.errors.discordFailed', { detail }));
    }
  };

  const handleMicrosoftLogin = async () => {
    if (status === 'loading') return;
    setStatus('loading'); setErrorMsg('');
    try {
      const result = await window.electronAPI.auth.microsoftLogin();
      if (!result.success) {
        if (result.error === 'CANCELLED') { setStatus('idle'); return; }
        if (result.error === 'NOT_CONFIGURED') setErr(t('login.errors.msNotConfiguredId'));
        else setErr(t('login.errors.msFailedDetail', { error: result.error }));
        return;
      }
      await oauthExchange({ provider: 'microsoft', code: result.code, redirectUri: result.redirectUri, codeVerifier: result.codeVerifier, device: 'desktop' });
      onLogin();
    } catch (err) {
      const detail = err?.response?.data?.detail || '';
      if (detail.includes('not_configured') || detail.includes('microsoft_not_configured')) setErr(t('login.errors.msNotConfigured'));
      else if (detail.includes('xbox') || detail.includes('xsts')) setErr(t('login.errors.xboxFailed'));
      else setErr(t('login.errors.msFailed'));
    }
  };

  const handleOAuth = async (provider) => {
    if (status === 'loading') return;
    setStatus('loading'); setErrorMsg('');
    try {
      const result = await window.electronAPI.auth.getCode(provider);
      if (!result.success) { setErr(t('login.errors.oauthCancelled', { provider })); return; }
      await oauthExchange({ provider, code: result.code, redirectUri: result.redirectUri, codeVerifier: result.codeVerifier, device: 'desktop' });
      onLogin();
    } catch (err) {
      const detail = err?.response?.data?.detail || '';
      if (detail.includes('not_configured')) setErr(t('login.errors.oauthNotConfigured', { provider }));
      else setErr(t('login.errors.oauthFailed', { provider }));
    }
  };

  const handleRegister = () => {
    window.electronAPI?.shell?.openExternal?.('https://example.com/register');
  };

  const handleDevLogin = async () => {
    if (status === 'loading') return;
    setStatus('loading'); setErrorMsg('');
    try {
      const username = window.prompt(t('login.devUsernamePrompt'), 'tester') || 'tester';
      await devLogin(username);
      onLogin();
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (err?.response?.status === 404) setErr(t('login.errors.devNotEnabled'));
      else if (err?.code === 'ERR_NETWORK') setErr(t('login.errors.backendDown'));
      else setErr(t('login.errors.devLogin', { detail: detail || err?.message }));
    }
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[10px] bg-canvas">
      <ParticleCanvas />
      {}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-white/[0.03] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-white/[0.025] blur-3xl" />

      {}
      <div className="titlebar-drag absolute inset-x-0 top-0 flex h-10 items-center justify-between px-3">
        <div className="titlebar-no-drag flex items-center gap-2">
          <button
            aria-label={t('common.close')}
            className="h-3 w-3 rounded-full bg-white/15 transition-colors hover:bg-danger"
            onClick={() => window.electronAPI.window.close()}
          />
          <button
            aria-label={t('common.minimize')}
            className="h-3 w-3 rounded-full bg-white/15 transition-colors hover:bg-white/40"
            onClick={() => window.electronAPI.window.minimize()}
          />
          <button
            aria-label={t('common.maximize')}
            className="h-3 w-3 rounded-full bg-white/15 transition-colors hover:bg-white/40"
            onClick={() => window.electronAPI.window.maximize()}
          />
        </div>
        {}
        <div className="titlebar-no-drag">
          <LanguagePicker variant="compact" align="end" />
        </div>
      </div>

      {}
      <motion.div
        className="relative z-10 w-full max-w-sm rounded-2xl border border-stroke bg-surface/80 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.6)] backdrop-blur-xl"
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.34, 1.1, 0.64, 1] }}
      >
        {}
        <div className="flex items-center justify-center gap-3 pb-6">
          <img
            src={LOGO_URL}
            alt="Solaris"
            className="h-11 w-11 object-contain grayscale"
            onError={e => { e.currentTarget.style.display = 'none'; }}
          />
          <div className="flex flex-col leading-tight">
            <span className="font-display text-[20px] font-bold tracking-tight text-ink">Solaris</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.32em] text-ink-dim">Launcher</span>
          </div>
        </div>

        {}
        <AnimatePresence>
          {status === 'error' && (
            <motion.div
              className="mb-4 flex items-center gap-2 overflow-hidden rounded-lg border border-danger/35 bg-danger/12 px-3 py-2"
              initial={{ opacity: 0, y: -6, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
            >
              <span className="text-[12px] text-danger">⚠</span>
              <span className="flex-1 text-[11.5px] leading-snug text-red-300">{errorMsg}</span>
              <button className="text-[14px] text-ink-dim hover:text-ink" onClick={clearErr}>×</button>
            </motion.div>
          )}
        </AnimatePresence>

        {}
        <form className="flex flex-col gap-3" onSubmit={handleEmailLogin} noValidate>
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-dim">{t('login.email')}</label>
            <input
              type="email"
              className={inputCls}
              placeholder={t('login.emailPlaceholder')}
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              disabled={status === 'loading'}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-dim">{t('login.password')}</label>
            <input
              type="password"
              className={inputCls}
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={status === 'loading'}
            />
          </div>

          <motion.button
            type="submit"
            disabled={status === 'loading'}
            whileTap={status !== 'loading' ? { scale: 0.98 } : {}}
            className="mt-1 flex h-10 items-center justify-center gap-2 rounded-lg bg-frost text-[13px] font-bold text-canvas transition-colors hover:bg-white disabled:opacity-60"
          >
            {status === 'loading'
              ? <><span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> {t('login.signingIn')}</>
              : t('login.signIn')
            }
          </motion.button>
        </form>

        {}
        <p className="pt-3 text-center text-[11.5px] text-ink-dim">
          {t('login.noAccount')}{' '}
          <button type="button" className="font-semibold text-ink-mid transition-colors hover:text-ink" onClick={handleRegister}>
            {t('login.register')}
          </button>
        </p>

        {}
        <div className="flex items-center gap-3 py-4">
          <span className="h-px flex-1 bg-stroke" />
          <span className="text-[10.5px] font-medium uppercase tracking-wide text-ink-faint">{t('login.or')}</span>
          <span className="h-px flex-1 bg-stroke" />
        </div>

        {}
        <div className="flex gap-2">
          <motion.button
            type="button"
            className={socialBtnCls}
            onClick={handleDiscordLogin}
            disabled={status === 'loading'}
            whileTap={{ scale: 0.96 }}
            aria-label={t('login.loginWithAria', { provider: 'Discord' })}
          >
            <DiscordIcon />
            <span>Discord</span>
          </motion.button>

          <motion.button
            type="button"
            className={socialBtnCls}
            onClick={handleMicrosoftLogin}
            disabled={status === 'loading'}
            whileTap={{ scale: 0.96 }}
            aria-label={t('login.loginWithAria', { provider: 'Microsoft' })}
          >
            <MicrosoftIcon />
            <span>Microsoft</span>
          </motion.button>

          <motion.button
            type="button"
            className={socialBtnCls}
            onClick={() => handleOAuth('google')}
            disabled={status === 'loading'}
            whileTap={{ scale: 0.96 }}
            aria-label={t('login.loginWithAria', { provider: 'Google' })}
          >
            <GoogleIcon />
            <span>Google</span>
          </motion.button>
        </div>

        {}
        <motion.button
          type="button"
          onClick={() => { loginAsGuest(); onLogin(); }}
          disabled={status === 'loading'}
          whileTap={{ scale: 0.98 }}
          className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-transparent text-[12px] font-medium text-ink-dim transition-colors hover:border-stroke hover:text-ink-mid disabled:opacity-50"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
          </svg>
          {t('login.playAsGuest')}
        </motion.button>

        {}
        {DEV_LOGIN_ENABLED && (
          <motion.button
            type="button"
            onClick={handleDevLogin}
            disabled={status === 'loading'}
            initial={{ opacity: 0.5 }}
            whileHover={{ opacity: 1 }}
            className="mt-1 w-full rounded-lg border border-dashed border-stroke-strong py-2 font-mono text-[10.5px] font-semibold text-ink-dim transition-colors hover:text-ink"
          >
            ⚡ DEV LOGIN
          </motion.button>
        )}
      </motion.div>

      <div className="absolute bottom-3 right-4 text-[10px] font-medium text-ink-faint">by yefeblgn</div>
    </div>
  );
}
