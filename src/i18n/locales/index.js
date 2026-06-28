

import common from '../ns/common';
import lang from '../ns/lang';
import login from '../ns/login';
import app from '../ns/app';
import layout from '../ns/layout';
import settings from '../ns/settings';
import home from '../ns/home';
import mods from '../ns/mods';
import servers from '../ns/servers';
import quests from '../ns/quests';
import news from '../ns/news';
import personalization from '../ns/personalization';
import profile from '../ns/profile';
import chat from '../ns/chat';
import groups from '../ns/groups';
import voice from '../ns/voice';
import friends from '../ns/friends';
import admin from '../ns/admin';
import ban from '../ns/ban';
import afk from '../ns/afk';
import gamesettings from '../ns/gamesettings';
import misc from '../ns/misc';

const NAMESPACES = {
  common, lang, login, app, layout, settings, home, mods, servers, quests, news,
  personalization, profile, chat, groups, voice, friends, admin, ban, afk, gamesettings, misc,
};

const LANGS = ['tr', 'en', 'de', 'ru', 'ja', 'zh', 'ar', 'az'];

export const messages = Object.fromEntries(
  LANGS.map((code) => [
    code,
    Object.fromEntries(
      Object.entries(NAMESPACES).map(([ns, mod]) => [ns, (mod && mod[code]) || {}]),
    ),
  ]),
);

export default messages;
