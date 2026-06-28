'use strict';

const http = require('http');
const crypto = require('crypto');
const { shell } = require('electron');

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1503086617416695983';
const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID || '';
const MICROSOFT_TENANT = process.env.MICROSOFT_TENANT_ID || 'consumers';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';

const OAUTH_TIMEOUT_MS = 5 * 60 * 1000;
const OAUTH_PORT = 7634;
const OAUTH_REDIRECT_URI = `http://localhost:${OAUTH_PORT}/callback`;

function base64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generatePKCE() {
  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

function waitForOAuthCode() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();

    const timeout = setTimeout(() => {
      try { server.close(); } catch {}
      reject(new Error('TIMEOUT'));
    }, OAUTH_TIMEOUT_MS);

    server.on('request', (req, res) => {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname !== '/callback') { res.writeHead(404); res.end(); return; }

      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');

      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Solaris Launcher — Giriş Başarılı</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            matteblack: '#0a0a0a',
            cardblack: '#141414',
            bordergray: '#222222'
          }
        }
      }
    }
  </script>
  <script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
</head>
<body class="bg-matteblack text-white font-sans flex items-center justify-center min-h-screen select-none overflow-hidden">
  <div id="root" class="w-full max-w-md p-4 z-10"></div>

  <script>
    const e = React.createElement;

    function LoginCallbackPage() {
      const [seconds, setSeconds] = React.useState(5);
      const isError = ${error ? 'true' : 'false'};

      React.useEffect(() => {
        const interval = setInterval(() => {
          setSeconds(prev => {
            if (prev <= 1) {
              clearInterval(interval);
              try { window.close(); } catch (err) { console.error(err); }
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        return () => clearInterval(interval);
      }, []);

      const handleManualClose = () => {
        try { window.close(); } catch (err) { console.error(err); }
      };

      return e('div', { className: 'flex flex-col items-center w-full' },
        e('div', { className: 'w-full bg-cardblack border border-bordergray rounded-[24px] p-10 text-center shadow-2xl flex flex-col items-center' },
          // Icon
          e('div', { className: 'w-16 h-16 rounded-full flex items-center justify-center mb-6 ' + 
            (isError ? 'bg-red-500/10 border border-red-500/20 text-red-500' : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-500') },
            isError 
              ? e('svg', { width: '28', height: '28', fill: 'none', stroke: 'currentColor', strokeWidth: '2.5', viewBox: '0 0 24 24' },
                  e('path', { strokeLinecap: 'round', strokeLinejoin: 'round', d: 'M6 18L18 6M6 6l12 12' }))
              : e('svg', { width: '28', height: '28', fill: 'none', stroke: 'currentColor', strokeWidth: '2.5', viewBox: '0 0 24 24' },
                  e('path', { strokeLinecap: 'round', strokeLinejoin: 'round', d: 'M5 13l4 4L19 7' }))
          ),

          // Title
          e('h1', { className: 'text-2xl font-bold tracking-tight mb-3 text-white' }, 
            isError ? 'Giriş Başarısız' : 'Giriş Başarılı'
          ),

          // Message
          e('p', { className: 'text-sm text-[#888888] leading-relaxed mb-8 px-2' },
            isError 
              ? 'Yetkilendirme sırasında bir sorun oluştu. Lütfen launcher ekranından tekrar deneyin.'
              : 'Giriş işleminiz tamamlandı. Bu pencereyi kapatıp Solaris Launcher\\'a dönebilirsiniz.'
          ),

          // Action button
          e('button', { 
            onClick: handleManualClose,
            className: 'w-full py-3 px-5 rounded-xl text-sm font-semibold transition-all ' +
              (isError 
                ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20' 
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20')
          }, 'Pencereyi Kapat'),

          // Countdown
          e('div', { className: 'text-[11px] text-[#555555] font-mono mt-6' },
            seconds > 0 
              ? 'Sekme ' + seconds + ' saniye içinde otomatik kapatılacak...'
              : 'Tarayıcı güvenlik politikası nedeniyle sekme otomatik kapanmazsa kapat butonuna tıklayabilirsiniz.'
          )
        )
      );
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    root.render(e(LoginCallbackPage));
  </script>
</body>
</html>`;

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);

      clearTimeout(timeout);
      try { server.close(); } catch {}

      if (error) reject(new Error(`OAUTH_ERROR:${error}`));
      else if (code) resolve(code);
      else reject(new Error('NO_CODE'));
    });

    server.on('error', (err) => {
      clearTimeout(timeout);
      reject(new Error(`PORT_IN_USE:${err.code}`));
    });

    server.listen(OAUTH_PORT, '127.0.0.1');
  });
}

function buildDiscordUrl(challenge) {
  if (!DISCORD_CLIENT_ID || /^YOUR_|^\s*$/.test(DISCORD_CLIENT_ID)) return null;
  const p = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: OAUTH_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify email guilds',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'none',
  });
  return `https://discord.com/api/oauth2/authorize?${p}`;
}

function buildMicrosoftUrl(challenge) {
  if (!MICROSOFT_CLIENT_ID) return null;
  const p = new URLSearchParams({
    client_id: MICROSOFT_CLIENT_ID,
    redirect_uri: OAUTH_REDIRECT_URI,
    response_type: 'code',
    scope: 'XboxLive.signin offline_access',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `https://login.microsoftonline.com/${MICROSOFT_TENANT}/oauth2/v2.0/authorize?${p}`;
}

function buildGoogleUrl(challenge) {
  if (!GOOGLE_CLIENT_ID) return null;
  const p = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: OAUTH_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid profile email',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    access_type: 'offline',
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function getCode(provider = 'discord') {
  const { verifier, challenge } = generatePKCE();

  let authUrl;
  if (provider === 'microsoft') {
    authUrl = buildMicrosoftUrl(challenge);
    if (!authUrl) return { success: false, error: 'NOT_CONFIGURED', message: 'MICROSOFT_CLIENT_ID ayarlı değil.' };
  } else if (provider === 'google') {
    authUrl = buildGoogleUrl(challenge);
    if (!authUrl) return { success: false, error: 'NOT_CONFIGURED', message: 'GOOGLE_CLIENT_ID ayarlı değil.' };
  } else {
    
    authUrl = buildDiscordUrl(challenge);
    if (!authUrl) return { success: false, error: 'NOT_CONFIGURED', message: 'DISCORD_CLIENT_ID ayarlı değil.' };
  }

  try {
    shell.openExternal(authUrl);
    const code = await waitForOAuthCode();
    return { success: true, code, redirectUri: OAUTH_REDIRECT_URI, codeVerifier: verifier };
  } catch (err) {
    console.error(`[Auth] getCode(${provider}) error:`, err.message);
    if (err.message === 'TIMEOUT') return { success: false, error: 'TIMEOUT' };
    if (err.message?.startsWith('OAUTH_ERROR')) return { success: false, error: 'OAUTH_DENIED' };
    if (err.message?.startsWith('PORT_IN_USE')) return { success: false, error: 'PORT_IN_USE' };
    return { success: false, error: 'NETWORK_ERROR', message: err.message };
  }
}

module.exports = { getCode };
