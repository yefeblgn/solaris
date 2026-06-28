import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/tr';
import 'dayjs/locale/de';
import 'dayjs/locale/ru';
import 'dayjs/locale/ja';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/ar';
import 'dayjs/locale/az';
import { useLang } from '../../i18n';

dayjs.extend(relativeTime);

const DAYJS_LOCALE = { tr: 'tr', en: 'en', de: 'de', ru: 'ru', ja: 'ja', zh: 'zh-cn', ar: 'ar', az: 'az' };

export default function LastSeen({ at, className = '' }) {
  const lang = useLang();
  if (!at) return null;
  const text = dayjs(at).locale(DAYJS_LOCALE[lang] || 'en').fromNow();
  return (
    <span
      className={`last-seen ${className}`}
      style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', whiteSpace: 'nowrap' }}
    >
      {text}
    </span>
  );
}
