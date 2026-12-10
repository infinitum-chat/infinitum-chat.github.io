import { app as fbApp, auth, db, googleProvider, VAPID_KEY, PUSH_URL, CLOUDINARY_CLOUD, CLOUDINARY_PRESET, getMessaging, getToken, deleteToken, pushSupported } from './firebase.js?v=1.0.19';
import { BACKEND, PB_ADDR as PB_BASE, pbLogin, pbLogout, pbDeleteAccount, pbCall, pbBeacon, pbUpload } from './db.js?v=1.0.19';
import {
  onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithPopup, signInWithRedirect, signInWithCredential, GoogleAuthProvider, signOut,
  sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup,
  updatePassword, verifyBeforeUpdateEmail, deleteUser
} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, query, where, orderBy,
  limit, onSnapshot, serverTimestamp, writeBatch, arrayUnion, arrayRemove, deleteField, Timestamp, runTransaction
} from './db.js?v=1.0.19';

import { LEGAL_DOCS, LEGAL_DEFAULT, loadLegal, openLegal, renderLegalText, initCookies } from './legal.js?v=1.2.2';
import { createStreakr } from './streakr.js?v=2.3.0t';
import { createAdminTools, ADM_IC } from './admin-tools.js?v=2.0.13';
import { createLastfm } from './lastfm.js?v=2.0.3f';
import './fs-idle.js?v=1.2.20';
import { createCalls } from './call.js?v=2.2.2t';
import { createVoice, VIC } from './voice.js?v=2.2.5t';
import { dockRefresh } from './dock.js?v=2.0.8';
import { createTickets } from './tickets.js?v=1.2.7';
import { createForum } from './forum.js?v=1.3.3';
import { createPolls } from './polls.js?v=1.2.18';
import { createStudio } from './studio.js?v=2.2.8t';   // v2.0.0 pb125: de tekenstudio (Sparks -> Maken); pb151: zit nu in de editor zelf
import { createSched } from './sched.js?v=1.2.17';
import { ZM, zp, zvw, zvh, zrect, zsrect, zset, zmeasure } from './zoom.js?v=1.2.18';
import { createGifs, GIF_TEXT, isGifUrl, gifUrl } from './gif.js?v=1.2.17';
import { createEmbeds } from './embed.js?v=2.0.5';
import { buildVoiceSettings } from './audio-settings.js?v=1.3.4';
import { onFx, loadFx, syncFx, fxIsDefault, fxHasLocal, applyRemoteFx } from './audio-fx.js?v=1.3.4';
import { ICON as EMOJI_ICON, loadEmoji, createEmojiPicker, attachEmojiSuggest, replaceShortcodes, hasShortcode } from './emoji.js?v=1.2.17';

const APP_VERSION = 'v2.2.1';
// telefoon of tablet? Niet alleen op de aanwijzer vertrouwen: sommige Samsung-telefoons (en geïnstalleerde apps) melden hover/fine pointer
const IS_MOBILE = (() => {
  const ua = navigator.userAgent || '';
  if (navigator.userAgentData?.mobile) return true;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true;       // iPad in desktopmodus
  if (matchMedia('(hover: none) and (pointer: coarse)').matches) return true;
  // alleen als de hoofdaanwijzer een vinger is (een touch-laptop met muis/touchpad blijft een pc)
  return navigator.maxTouchPoints > 1 && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
})();
// v1.0 pb51: de knop in Admin -> Mensen opent alleen nog Firebase Authentication (inlogaccounts); de rest van de data staat in PocketBase
const FIREBASE_OVERVIEW = 'https://console.firebase.google.com/u/0/project/chat-a5794/authentication/users';
// PocketBase-beheer van dit project en het logo ervan (witte versie, wordt op een donker vlak getoond)
const PB_ADMIN = () => String(PB_BASE || '').replace(/\/+$/, '');
const PB_LOGO = () => PB_ADMIN() + '/_/images/logo_white.svg';
const firestoreUserUrl = (uid) => PB_ADMIN() ? `${PB_ADMIN()}/_/#/collections?collection=users&recordId=${encodeURIComponent(uid)}` : `https://console.firebase.google.com/u/0/project/chat-a5794/firestore/databases/-default-/data/~2Fusers~2F${encodeURIComponent(uid)}`;
document.querySelectorAll('.app-ver').forEach(el => { el.textContent = 'Infinitum ' + APP_VERSION; });

initCookies();   // cookievenster (blokkeert de pagina tot er een keuze is gemaakt)

/* =====================  webapp: service worker, schermhoogte, installeren  ===================== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker:', e)));
}
/* v1.2.2: grootte van de hele interface (per apparaat, bijv. op de telefoon kleiner of groter). Via CSS zoom op <html>. */
const UI_SCALE = {
  KEY: 'inf-ui-scale', MIN: 75, MAX: 130,
  get() { const v = +localStorage.getItem(this.KEY); return v >= this.MIN && v <= this.MAX ? v : 100; },
  // v1.2.3: zie js/zoom.js (meet hoe de browser met de zoom omgaat, en de echte notch/home-balk)
  apply(v = this.get()) { zset(v / 100); dispatchEvent(new Event('resize')); },
  set(v) { v = Math.round(Math.min(this.MAX, Math.max(this.MIN, v)) / 5) * 5; try { v === 100 ? localStorage.removeItem(this.KEY) : localStorage.setItem(this.KEY, v); } catch {} this.apply(v); return v; }
};
UI_SCALE.apply();
// echte zichtbare hoogte (ook als op de telefoon het toetsenbord omhoog komt)
{
  const vv = window.visualViewport;
  // De app vult normaal gewoon het hele scherm (CSS). Alleen als het toetsenbord open is, krimpt hij mee met het zichtbare vak.
  let base = 0;
  const editing = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  const fit = () => {
    const r = document.documentElement, hgt = vv ? vv.height : innerHeight;
    base = Math.max(base, hgt, innerHeight);
    const kb = editing() && base - hgt > 120;
    r.dataset.kb = kb ? '1' : '';
    const z = ZM.z;   // v1.2.2: met zoom op <html> zijn css-pixels groter, dus de hoogte delen
    r.style.setProperty('--app-h', hgt / z + 'px');
    r.style.setProperty('--app-top', (vv ? vv.offsetTop : 0) / z + 'px');
    if (!kb && window.scrollY) window.scrollTo(0, 0);
    // v1.2.3: iOS 26-bug in een geïnstalleerde webapp: zie styles.css (html min-height). Daarvoor de schermhoogte in app-pixels.
    r.style.setProperty('--ios-h', screen.height / z + 'px');
  };
  vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
  addEventListener('resize', () => { zmeasure(); fit(); });
  addEventListener('pageshow', () => { zmeasure(); fit(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { zmeasure(); fit(); } });
  addEventListener('orientationchange', () => { base = 0; setTimeout(() => { zmeasure(); fit(); }, 250); });
  document.addEventListener('focusin', () => setTimeout(fit, 60));
  document.addEventListener('focusout', () => { setTimeout(fit, 60); setTimeout(() => { if (!editing()) window.scrollTo(0, 0); fit(); }, 350); });
  fit();
  // niet in- of uitzoomen (iPhone: knijpen en dubbeltikken)
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
}
const INST = { ev: null };
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INST.ev = e; if (typeof S !== 'undefined' && S.tab === 'settings') renderSettings(); });
window.addEventListener('appinstalled', () => { INST.ev = null; if (typeof S !== 'undefined' && S.tab === 'settings') renderSettings(); });

/* =====================  helpers  ===================== */
const $ = (sel, root = document) => root.querySelector(sel);

// Kleine DOM-bouwer. Tekst gaat altijd via textContent (geen XSS); `html` alleen voor eigen iconen.
function h(tag, props, ...kids) {
  if (props == null || typeof props !== 'object' || props.nodeType || Array.isArray(props)) {
    kids.unshift(props); props = {};
  }
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {   // geneste lijsten (bijv. [kop, [schakelaars...]]) volledig platmaken, anders verschijnt "[object HTMLLabelElement]"
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  quests: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/>'),
  shop: svg('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  leaderboard: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4"/>'),
  inventory: svg('<path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5v-9z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  star: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  plusTilt: svg('<g transform="rotate(15 12 12)"><path d="M12 4v16M4 12h16"/></g>'),
  diamond: svg('<path d="M6.5 3h11L22 9.2 12 21 2 9.2z"/><path d="M2 9.2h20M9.5 3 8 9.2 12 21l4-11.8L14.5 3"/>'),
  reply: svg('<polyline points=\"9 17 4 12 9 7\"/><path d=\"M20 18v-2a4 4 0 0 0-4-4H4\"/>'),
  pencil: svg('<path d=\"M12 20h9\"/><path d=\"M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z\"/>'),
  pin: svg('<path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>'),
  download: svg('<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>'),
  zoomIn: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>'),
  zoomOut: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M8 11h6"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  send: '<svg viewBox="0 0 24 24"><path d="M3.2 11.4 20.4 3.3c.9-.4 1.7.5 1.3 1.3L13.6 21.8c-.4.9-1.7.8-1.9-.2l-1.6-6.5L3.5 13.3c-1-.2-1.2-1.5-.3-1.9z" fill="url(#gradSend)"/></svg>',
  logout: svg('<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
  more: svg('<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  link: svg('<path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 4.43"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.33-1.33"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  monitor: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  palette: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.5-1.9-.3-1 .4-2.1 1.5-2.1H17a4 4 0 0 0 4-4c0-5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  upload: svg('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),
  lock: svg('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
  music: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  bell: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 9H3c0-1 3-2 3-9z"/><path d="M10 21a2 2 0 0 0 4 0"/>'),
  smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>'),
  up: svg('<path d="M6 15l6-6 6 6"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  fwd: svg('<polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>'),
  phone: svg('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  callIc: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),   // pb135: gesprek in de chat
  hash: svg('<path d="M5 9h14M4 15h14M10 3 8 21M16 3l-2 18"/>'),
  at: svg('<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'),
  emoji: EMOJI_ICON.emoji,
  image: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-8 9"/>'),
  ticket: svg('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M13 6v2M13 11v2M13 16v2"/>'),
  // v1.2 ideeënkanaal
  bulb: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>'),
  thumbUp: svg('<path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3z"/><path d="M7 10l4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.4 7A2 2 0 0 1 17.6 21H7"/>'),
  thumbDown: svg('<path d="M7 14V3H4a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3z"/><path d="M7 14l4 7a2 2 0 0 0 3-2l-1-5h6a2 2 0 0 0 2-2.3l-1.4-7A2 2 0 0 0 17.6 3H7"/>'),
  comment: svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>'),
  tack: svg('<path d="M9 3h6l-1 6 4 4H6l4-4-1-6z"/><path d="M12 13v8"/>'),
  megaphone: svg('<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>'),
  crown: svg('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>'),
  flag: svg('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
  ban: svg('<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')
};

function hash(s) { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; }
const PROF = {};   // uid -> profieldata (live voor vrienden, eenmalig opgehaald voor anderen)
// alleen echte jpeg-data-urls of hex-kleuren komen ooit in CSS terecht
const IMG_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, HEX_RE = /^#[0-9a-fA-F]{6}$/;
const safeImg = (s) => (typeof s === 'string' && IMG_RE.test(s)) ? s : '';
const safeBanner = (s) => (typeof s === 'string' && (HEX_RE.test(s) || IMG_RE.test(s))) ? s : '';
const gradFor = (id) => { const hu = hash(id) % 360; return `linear-gradient(135deg,hsl(${hu} 80% 62%),hsl(${(hu + 70) % 360} 80% 52%))`; };
const letterOf = (name) => (String(name || '?').trim()[0] || '?').toUpperCase();
function paintAvatar(el) {
  const pid = el.dataset.uid || el.dataset.pic;
  const src = pid && safeImg(PROF[pid]?.avatar);
  if (src) { el.style.background = `center / cover no-repeat url("${src}")`; el.textContent = ''; }
  else { el.style.background = gradFor(el.dataset.gid); el.textContent = el.dataset.ch; }
  avBorder(el, el.dataset.pic);   // Sparks stap 12: profielrand (alleen bij avatars van gebruikers)
}
// isUser = true: toont de profielfoto (als die er is) en opent bij klikken het profiel
// plain = wel de profielfoto tonen, maar niet klikbaar (bijv. in een keuzelijst)
function avatar(id, name, size = 40, isUser = false, plain = false) {
  const el = h('span', { class: 'avatar', style: `--s:${size}px`, 'data-gid': id, 'data-ch': letterOf(name), 'data-uid': isUser && !plain ? id : null, 'data-pic': isUser ? id : null });
  paintAvatar(el);
  return el;
}
let avRaf = 0;
function refreshAvatars() {
  cancelAnimationFrame(avRaf);
  avRaf = requestAnimationFrame(() => {
    document.querySelectorAll('.avatar[data-gid]').forEach(paintAvatar);
    document.querySelectorAll('.bubble[data-bub]').forEach(paintBubble);   // Sparks stap 13: chatwolkjes (hangen ook van iemands profiel af)
    document.querySelectorAll('.pf-track[data-ms]').forEach((c) => skinTrack(c, c.dataset.ms));   // stap 14: muziekstatus-skins
    document.querySelectorAll('.cm[data-uid]').forEach((c) => skinCm(c, c.dataset.uid));
    document.querySelectorAll('[data-sa]').forEach((c) => saItem(c, c.dataset.sa));   // stap 15: sidebar-animaties
  });
}
function loadProfiles(uids) {
  for (const u of new Set(uids)) {
    if (!u || u in PROF) continue;
    PROF[u] = null;
    getDoc(doc(db, 'users', u)).then(s => { PROF[u] = s.exists() ? s.data() : null; onProfChange(u); }).catch(() => {});
  }
}

// avatar met presence-bolletje; de kleur wordt live bijgewerkt door renderPresence()
function dotted(uid, name, size = 40) {
  const d = h('i', { class: 'dot', 'data-uid': uid });
  setDot(d);
  return h('span', { class: 'av-wrap', style: `--s:${size}px` }, avatar(uid, name, size, true), d);
}

const tf = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
const df = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
function dayLabel(d) {
  const now = new Date();
  if (dayKey(d) === dayKey(now)) return 'Vandaag';
  if (dayKey(d) === dayKey(new Date(now - 864e5))) return 'Gisteren';
  return df.format(d);
}

function toast(text) {
  const t = h('div', { class: 'toast', text });
  // v0.33: in volledig scherm ligt #toasts achter de stream; dan komt de melding in het fullscreen-element zelf
  const fe = document.fullscreenElement || document.querySelector('.pfs');
  if (fe) { t.classList.add('in-fs'); fe.append(t); } else $('#toasts').append(t);
  setTimeout(() => t.remove(), 3800);
}

// onSnapshot met automatisch opnieuw proberen. Een tijdelijke fout (vlak na inloggen, even geen verbinding, regels die net
// bijwerken) beëindigt een gewone luisteraar voorgoed; deze probeert het tot 3x opnieuw en meldt pas daarna iets.
function watch(name, q, next) {
  let stop = () => {}, dead = false;
  const start = (n) => {
    stop = onSnapshot(q, snap => { n = 0; next(snap); }, e => {
      console.error(name, e);
      if (dead) return;
      if (n < 3) setTimeout(() => { if (!dead) start(n + 1); }, 1000 * (n + 1));
      else toast(`${fbErr(e)} (${name})`);
    });
  };
  start(0);
  return () => { dead = true; stop(); };
}

function fbErr(e) {
  if (e?.pb) return e.message;   // PocketBase: de server geeft zelf een Nederlandse uitleg
  const c = e?.code || '';
  if (c.includes('permission-denied')) return 'Firestore weigerde dit verzoek (permission-denied). Probeer het zo nog eens. Blijft dit gebeuren, controleer dan of de nieuwste firestore.rules zijn gepubliceerd.';
  if (c.includes('not-found')) return 'Je Firestore-database bestaat nog niet (not-found). Maak hem aan in de Firebase Console: Build → Firestore Database → Database maken.';
  if (c.includes('unavailable')) return 'Geen verbinding met Firebase.';
  return (e?.message || 'Er ging iets mis.') + (c ? ` (${c})` : '');
}
function authErr(e) {
  switch (e?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Onjuiste e-mail of wachtwoord.';
    case 'auth/email-already-in-use': return 'Dit e-mailadres is al in gebruik.';
    case 'auth/weak-password': return 'Kies een wachtwoord van minimaal 6 tekens.';
    case 'auth/invalid-email': return 'Dit e-mailadres klopt niet.';
    case 'auth/too-many-requests': return 'Te veel pogingen. Probeer het later opnieuw.';
    case 'auth/operation-not-allowed': return 'Deze inlogmethode staat nog uit in de Firebase Console (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain': return `Het domein "${location.hostname}" staat niet bij de toegestane domeinen. Open de site via localhost, of voeg dit domein toe in Firebase Console → Authentication → Instellingen → Geautoriseerde domeinen.`;
    case 'auth/network-request-failed': return 'Netwerkfout — controleer je internetverbinding.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request': return '';
    default: return fbErr(e);
  }
}

/* =====================  tiers: Infinitum / Infinitum+ / Infinitum Prime  =====================
   Het tier van iemand staat in het profiel: users/{uid}.tier = "plus" of "prime" (leeg = gewoon Infinitum).
   Je zet het zelf per persoon in de Firebase Console; gebruikers kunnen het niet zelf wijzigen (zie firestore.rules). */
const TIERS = {
  free:  { name: 'Infinitum',       logo: 'assets/infinitum-logo.svg',       icon: 'assets/favicon.svg' },
  plus:  { name: 'Infinitum+',      logo: 'assets/infinitum-logo-plus.svg',  icon: 'assets/favicon-plus.svg' },
  prime: { name: 'Infinitum Prime', logo: 'assets/infinitum-logo-prime.svg', icon: 'assets/favicon-prime.svg' }
};
const tierKey = (p) => (p && (p.tier === 'plus' || p.tier === 'prime') ? p.tier : 'free');
const myTier = () => TIERS[tierKey(S.profile)];
// zet favicon + alle zichtbare tier-logo's op het tier van de ingelogde gebruiker
function applyTier() {
  const t = myTier();
  const link = document.getElementById('favicon');
  if (link && link.getAttribute('href') !== t.icon) link.setAttribute('href', t.icon);
  document.querySelectorAll('img[data-tier-logo]').forEach(i => { if (i.getAttribute('src') !== t.logo) i.setAttribute('src', t.logo); });
}

/* =====================  state  ===================== */
const S = {
  me: null, profile: null, tab: 'dms',
  friendships: [], meta: {}, metaUnsub: {},
  servers: [], activeDm: null, activeServer: null, activeChannel: null, channels: {}, channelsFor: null,
  chat: null, unsub: {}, pendingName: null, started: false,
  metaSeen: {}, reqSeen: null, settingsSeeded: false
};

/* typ-indicator: staat aan tenzij config/features.typingIndicators op false staat */
const TY = { enabled: true, ttl: 6000, every: 3000 };
/* leesbewijzen: aan tenzij config/features.readReceipts op false staat EN jij ze niet zelf uitzet (Instellingen -> Privacy) */
const RR = { enabled: true, every: 3000 };

/* abonnementen: de functielijst staat in Firestore (collectie `features`), prijzen in config/plans */
const FEATURES = [];
/* v0.18: geblokkeerde gebruikers (blocks/<jij>_<ander>, alleen jij leest ze) */
const BLK = { list: [], set: new Set(), ready: false };
const isBlocked = (uid) => BLK.set.has(uid);
const PLANCFG = {};
const SUB = { mine: null, pending: [] };
let plansView = null;
let adminView = null;
/* v1.0.55: pincode voor het admin panel (alleen PocketBase). Alleen in het geheugen: een pagina verversen of uitloggen vergrendelt weer. */
const PIN = { ok: false, isDefault: false };   // wie Admin verlaat, moet de volgende keer weer zijn pincode invullen
const DEFAULT_FEATURES = [
  { id: 'd1', name: 'Berichten, vrienden en servers', free: true, plus: true, prime: true, order: 1 },
  { id: 'd2', name: 'Banner met eigen kleur', free: true, plus: true, prime: true, order: 2 },
  { id: 'd2b', name: 'Banner met eigen afbeelding', free: false, plus: true, prime: true, order: 3 },
  { id: 'd3', name: 'Grotere bestanden versturen', free: false, plus: false, prime: true, order: 4 },
  { id: 'd4', name: 'Exclusieve emoji en badges', free: false, plus: false, prime: true, order: 5 },
  { id: 'd5', name: 'Streakr-foto’s 2x bekijken (gratis: 1x)', free: false, plus: true, prime: true, order: 6 },
  { id: 'd5b', name: 'Streakr-foto’s 3x bekijken', free: false, plus: false, prime: true, order: 6.5 },
  { id: 'd2d', name: 'Foto’s downloaden', free: false, plus: false, prime: true, order: 3.6 },
  { id: 'd7', name: 'Bellen (spraakoproepen in DM’s)', free: false, plus: false, prime: true, order: 8 },
  { id: 'd6', name: 'Streaks herstellen (3 herstellers, +1 bij 100, 300, 500… dagen)', free: false, plus: false, prime: true, order: 7 }
];

const pairId = (a, b) => [a, b].sort().join('_');
const accepted = () => S.friendships.filter(f => f.status === 'accepted');
const incoming = () => S.friendships.filter(f => f.status === 'pending' && f.requester !== S.me.uid);
const outgoing = () => S.friendships.filter(f => f.status === 'pending' && f.requester === S.me.uid);
const otherId = (f) => f.users.find(u => u !== S.me.uid);
const otherName = (f) => PROF[otherId(f)]?.username || (f.names && f.names[otherId(f)]) || 'Onbekend';
const dmInfo = (id) => { const f = accepted().find(x => x.id === id); return f ? { uid: otherId(f), name: otherName(f) } : null; };
const serverInfo = (id) => S.servers.find(s => s.id === id) || null;
const setView = (v) => { $('#app').dataset.view = v; };

/* =====================  inloggen  ===================== */
let mode = 'login';
function setMode(m) {
  mode = m;
  document.querySelectorAll('#authSeg button').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  $('#userField').hidden = m !== 'signup';
  $('#agreeField').hidden = m !== 'signup';
  $('#aForgot').hidden = m === 'signup';
  $('#aSubmit').textContent = m === 'signup' ? 'Account maken' : 'Inloggen';
  $('#aPass').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
  $('#aErr').textContent = '';
}
$('#authSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });
$('#logoutBtn').innerHTML = I.logout;

/* =====================  Sparks stap 6: uitnodigen (v1.0.41)  =====================
   Je persoonlijke link is  <adres van de app>?uitnodiging=<jouw gebruikers-id>  (te vinden op Sparks -> Quests).
   Opent iemand die link, dan bewaren we de code in localStorage en halen we hem uit de adresbalk. Maakt die persoon daarna een account (of logt hij in met Google)
   en is zijn profiel er, dan meldt de app dat aan de server (POST /api/sparks-invite). De server koppelt het nieuwe account aan jou en schrijft jou je Sparks bij
   (pb_hooks/lib/invite19.js): één keer per nieuw account, niet voor jezelf, alleen voor echt nieuwe accounts. De app doet alleen de melding; hij bepaalt niets. */
const INV_KEY = 'infinitum-invite', INV_RE = /^[A-Za-z0-9_-]{1,64}$/, INV = { busy: false };
const inviteCode = () => { try { return localStorage.getItem(INV_KEY) || ''; } catch { return ''; } };
const inviteDrop = () => { try { localStorage.removeItem(INV_KEY); } catch {} };
(function inviteCapture() {
  try {
    const u = new URL(location.href), c = u.searchParams.get('uitnodiging');
    if (c === null) return;
    u.searchParams.delete('uitnodiging');
    history.replaceState(null, '', u.pathname + u.search + u.hash);   // de code staat niet meer in de adresbalk (de rest van het adres blijft)
    if (INV_RE.test(c)) localStorage.setItem(INV_KEY, c);
  } catch {}
})();
// Wie zonder account via een uitnodiging komt, ziet meteen "Account maken" in plaats van "Inloggen"
const inviteShowSignup = () => { if (inviteCode()) setMode('signup'); };
// Het (nieuwe) account aan de uitnodiger koppelen. Een definitief antwoord van de server (ook "niet geldig" of "niet nieuw") ruimt de code op; bij een netwerkfout proberen we het de volgende keer weer.
async function inviteClaim() {
  if (BACKEND !== 'pocketbase' || !S.me || INV.busy) return;
  const code = inviteCode();
  if (!code) return;
  if (code === S.me.uid) { inviteDrop(); return; }   // je eigen link telt nooit
  INV.busy = true;
  try {
    const r = await pbCall('/api/sparks-invite', { code });
    if (r?.reason !== 'retry') inviteDrop();
  } catch (e) {
    if (e?.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) inviteDrop();
  }
  INV.busy = false;
}

$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#aErr'), btn = $('#aSubmit');
  err.textContent = '';
  const email = $('#aMail').value.trim(), pass = $('#aPass').value;
  if (!email || !pass) { err.textContent = 'Vul je e-mail en wachtwoord in.'; return; }
  if (mode === 'signup' && !$('#aAgree').checked) { err.textContent = 'Ga akkoord met de voorwaarden om een account te maken.'; return; }
  btn.disabled = true;
  try {
    if (mode === 'signup') {
      const name = $('#aUser').value.trim();
      if (!/^[A-Za-z0-9_.]{2,20}$/.test(name)) throw { code: 'x', message: 'Gebruikersnaam: 2–20 tekens, alleen letters, cijfers, _ en .' };
      try {
        const taken = await getDoc(doc(db, 'usernames', name.toLowerCase()));
        if (taken.exists()) throw { code: 'x', message: 'Deze gebruikersnaam is al bezet.' };
      } catch (pre) {
        if (pre.code === 'x') throw pre;
        console.warn('Gebruikersnaam-check overgeslagen:', pre); // Firestore-problemen worden hierna netjes gemeld
      }
      S.pendingName = { email: email.toLowerCase(), name };
      await createUserWithEmailAndPassword(auth, email, pass);
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (ex) {
    S.pendingName = null;
    err.textContent = ex.code === 'x' ? ex.message : authErr(ex);
  } finally { btn.disabled = false; }
});

$('#aGoogle').addEventListener('click', async () => {
  $('#aErr').textContent = '';
  if (mode === 'signup' && !$('#aAgree').checked) { $('#aErr').textContent = 'Ga akkoord met de voorwaarden om verder te gaan.'; return; }
  // desktopapp: inloggen gebeurt in je gewone browser (de app krijgt het resultaat via een infinitum://-link terug)
  if (window.infinitumDesktop?.googleLogin) { window.infinitumDesktop.googleLogin(); $('#aErr').textContent = 'Log in via je browser en kom daarna terug naar de app…'; return; }
  try { await signInWithPopup(auth, googleProvider); }
  catch (ex) {
    if (ex.code === 'auth/popup-blocked') {
      try { await signInWithRedirect(auth, googleProvider); return; } catch (e2) { ex = e2; }
    }
    console.error(ex);
    $('#aErr').textContent = authErr(ex);
  }
});
window.infinitumDesktop?.onGoogleCredential?.(async (c) => {
  if (!c || c.error) { $('#aErr').textContent = (c && c.error) || 'Inloggen mislukt.'; return; }
  try { await signInWithCredential(auth, GoogleAuthProvider.credential(c.idToken, c.accessToken)); }
  catch (ex) { console.error(ex); $('#aErr').textContent = authErr(ex); }
});
$('#aForgot').addEventListener('click', () => openForgot($('#aMail').value.trim()));
$('#logoutBtn').addEventListener('click', async () => {
  PIN.ok = false;
  if (setTimer) saveSetNow();
  await Promise.race([deviceLogout(), new Promise(r => setTimeout(r, 1500))]);   // dit apparaat uit je lijst   // wachtende instellingen eerst naar Firebase
  await Promise.race([pushDetach(), new Promise(r => setTimeout(r, 1500))]);   // geen meldingen van dit account meer op dit toestel
  await Promise.race([presenceGoOffline(), new Promise(r => setTimeout(r, 1500))]); // meteen offline tonen
  await Promise.race([LFM.clear(), new Promise(r => setTimeout(r, 1500))]);   // v0.36: muziekstatus meteen weg
  signOut(auth);
});

// Maakt (atomair) profiel + unieke gebruikersnaam aan bij de eerste keer.
async function ensureProfile(user) {
  const ref = doc(db, 'users', user.uid);
  if ((await getDoc(ref)).exists()) return;

  const pend = S.pendingName && S.pendingName.email === (user.email || '').toLowerCase() ? S.pendingName.name : null;
  let base = (pend || user.displayName || (user.email || 'user').split('@')[0] || 'user')
    .replace(/[^A-Za-z0-9_.]/g, '').slice(0, 16);
  if (base.length < 2) base = 'user' + Math.floor(Math.random() * 90 + 10);

  let name = base;
  for (let i = 0; i < 8; i++) {
    const lower = name.toLowerCase();
    if ((await getDoc(doc(db, 'usernames', lower))).exists()) {
      name = base.slice(0, 15) + Math.floor(Math.random() * 900 + 100);
      continue;
    }
    const batch = writeBatch(db);
    batch.set(doc(db, 'usernames', lower), { uid: user.uid });
    batch.set(ref, { username: name, usernameLower: lower, status: '', tier: 'free', createdAt: serverTimestamp() });
    await batch.commit(); // echte fouten (regels / database ontbreekt) komen hier naar boven
    S.pendingName = null;
    if (pend && name.toLowerCase() !== pend.toLowerCase()) toast(`"${pend}" was al bezet — je bent ${name} geworden.`);
    return;
  }
  throw new Error('Kon geen vrije gebruikersnaam vinden.');
}

/* pb129: het opstartscherm (zie web.html). Was je de vorige keer ingelogd, dan staat bij het laden html.booting: het logo met een animatie in plaats
   van het inlogscherm. Het gaat weg zodra de app er is (bootDone) of als je toch niet (meer) ingelogd bent (bootCancel). Kan de app de server niet
   bereiken, dan blijft het staan en probeert hij het opnieuw (na 2, 4, 8, 15 en daarna elke 30 s, en meteen als je internet terugkomt);
   eerder werd je dan uitgelogd. */
window.__infBoot = true;
const BOOT = { n: 0, timer: 0, slow: 0, wait: 0, user: null };
// pb133: wat er binnen moet zijn voordat het opstartscherm weggaat (zie bootWhenReady)
const READY = { profile: false, settings: false, friends: false, servers: false };
const booting = () => document.documentElement.classList.contains('booting');
const bootMsg = (t, acts) => { const m = $('#bootMsg'); if (m) m.textContent = t; const a = $('#bootActs'); if (a) a.hidden = !acts; };
function bootDone() {
  try { localStorage.setItem('infinitum-signed-in', '1'); } catch {}
  clearTimeout(BOOT.timer); clearTimeout(BOOT.slow); clearTimeout(BOOT.wait); BOOT.n = 0; BOOT.user = null;
  if (!booting()) return;
  $('#boot')?.classList.add('boot-out');
  setTimeout(() => {   // pb134: eerst het logo weg, dan de app (die tot nu toe onzichtbaar was) zacht tevoorschijn
    const r = document.documentElement;
    r.classList.add('boot-fade'); r.classList.remove('booting'); $('#boot')?.classList.remove('boot-out');
    setTimeout(() => r.classList.remove('boot-fade'), 450);
  }, 380);
}
function bootCancel() {
  try { localStorage.removeItem('infinitum-signed-in'); } catch {}
  clearTimeout(BOOT.timer); clearTimeout(BOOT.slow); clearTimeout(BOOT.wait); BOOT.n = 0; BOOT.user = null;
  document.documentElement.classList.remove('booting');
}
// pb133: het opstartscherm blijft staan tot alles er echt is: je profiel (dus het goede logo: gratis, Plus of Prime), je instellingen,
// je vrienden en servers, en van elke chat het laatste bericht (anders springen de chats nog van plek). Daarna wachten we tot de
// zijbalk, de titel en je naam 0,3 s niet meer veranderen (ongelezen-getallen die nog binnenkomen) en de logo-plaatjes geladen zijn.
// Duurt het langer dan 8 s, dan gaat het scherm toch weg: de app werkt dan gewoon verder.
function bootWhenReady() {
  if (!booting()) { bootDone(); return; }
  const t0 = Date.now(); let last = null, since = 0;
  const check = () => {
    if (!S.started) return;   // intussen uitgelogd: bootCancel regelt het scherm
    const base = READY.profile && READY.settings && READY.friends && READY.servers && accepted().every(f => S.metaSeen[f.id]);
    const sig = sideSig + '|' + document.title + '|' + ($('#meName')?.textContent || '');
    if (sig !== last) { last = sig; since = Date.now(); }
    const logos = [...document.querySelectorAll('img[data-tier-logo]')].every(i => i.complete);
    if ((base && logos && Date.now() - since >= 300) || Date.now() - t0 > 8000) { bootDone(); return; }
    BOOT.wait = setTimeout(check, 60);
  };
  check();
}
// geen verbinding (netwerk of de server ligt eruit) = opnieuw proberen; andere fouten (bijv. geweigerd) = gewoon de foutmelding en uitloggen
const bootRetryable = (e) => !navigator.onLine || e?.status === 0 || e?.status >= 500 || /unavailable|network-request-failed|deadline-exceeded/.test(e?.code || '');
function bootRetry(user) {
  const wait = [2, 4, 8, 15][BOOT.n] || 30;
  BOOT.n++; BOOT.user = user;
  let left = wait;
  const tick = () => {
    if (BOOT.user !== user) return;
    if (left <= 0) { bootMsg('Verbinding maken…'); BOOT.user = null; startSession(user); return; }
    $('#bootRetry').hidden = false;
    bootMsg((navigator.onLine ? 'Geen verbinding met de server.' : 'Je bent offline.') + ' Opnieuw proberen over ' + left + ' s…', true);
    left--; BOOT.timer = setTimeout(tick, 1000);
  };
  tick();
}
$('#bootRetry')?.addEventListener('click', () => { const u = BOOT.user; if (!u) return; clearTimeout(BOOT.timer); bootMsg('Verbinding maken…'); startSession(u); });
$('#bootOut')?.addEventListener('click', () => { BOOT.user = null; clearTimeout(BOOT.timer); bootCancel(); signOut(auth).catch(() => {}); });
addEventListener('online', () => { const u = BOOT.user; if (u && booting()) { clearTimeout(BOOT.timer); bootMsg('Verbinding maken…'); startSession(u); } });

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    bootCancel();   // pb129: niet (meer) ingelogd: het inlogscherm
    teardown();
    pbLogout();
    $('#app').hidden = true; $('#auth').hidden = false;
    inviteShowSignup();   // v1.0.41
    return;
  }
  if (S.started && S.me?.uid === user.uid) return;
  S.me = user;
  startSession(user);
});
async function startSession(user) {
  if (S.started || auth.currentUser?.uid !== user.uid) return;
  BOOT.user = null;
  clearTimeout(BOOT.slow);
  if (booting()) BOOT.slow = setTimeout(() => {   // pas na een paar seconden tekst: meestal is de app er dan al
    bootMsg('Verbinding maken met de server…');
    BOOT.slow = setTimeout(() => { $('#bootRetry').hidden = true; bootMsg('Verbinding maken duurt langer dan normaal…', true); }, 9500);   // dan kun je wel uitloggen
  }, 2500);
  try { await pbLogin(user); await ensureProfile(user); }   // stap 9: bij ?backend=pocketbase eerst een PocketBase-sessie openen
  catch (e) {
    console.error(e);
    clearTimeout(BOOT.slow);
    if (booting() && bootRetryable(e)) { bootRetry(user); return; }   // pb129: niet uitloggen, maar opnieuw proberen
    bootCancel();
    $('#aErr').textContent = fbErr(e);
    await signOut(auth);
    return;
  }
  clearTimeout(BOOT.slow);
  if (!(await deviceStart(user))) return;   // dit apparaat is op afstand uitgelogd
  S.started = true;
  startListeners();
  LFM.start();
  inviteClaim();   // v1.0.41: kwam dit account via een uitnodigingslink? Dan koppelt de server het nu (profiel is er al)
  sparksStart();
  $('#auth').hidden = true; $('#app').hidden = false;
  setTab('dms');
  pushRefresh();
  applyOpen();
  bootWhenReady();   // pb129: het opstartscherm weg (en onthouden dat je ingelogd bent); pb133: pas als alles er is
}

/* =====================  realtime  ===================== */
function startListeners() {
  const uid = S.me.uid;
  S.unsub.profile = onSnapshot(doc(db, 'users', uid), s => { READY.profile = true; S.profile = s.data() || null; PROF[uid] = S.profile; applyTier(); applyAppearance(); renderUserCard(); refreshAvatars(); },
    e => console.error(e));

  // jouw instellingen (thema, meldingen, privacy): Firestore -> settings -> <jouw uid>
  S.unsub.settings = onSnapshot(doc(db, 'settings', uid), s => {
    READY.settings = true;
    LFM.settingsLoaded();
    if (!s.exists()) {
      // eerste keer: zet de huidige (lokale) instellingen in je account
      if (!s.metadata.fromCache && !S.settingsSeeded) { S.settingsSeeded = true; saveSetNow(); }
      return;
    }
    if (s.metadata.hasPendingWrites || setTimer) return;   // eigen wijziging die nog onderweg is
    const sd = s.data();
    const next = mergeCfg(sd);
    // pb62: staat er in je account nog een oude muziekbron (Last.fm, Discord, ListenBrainz) of 'ook offline tonen'? Eenmalig opruimen.
    const oldL = sd && sd.lastfm;
    if (oldL && !S.lfmCleaned && (oldL.user || oldL.dc || oldL.lb || oldL.bg || (oldL.src && oldL.src !== 'desktop'))) { S.lfmCleaned = true; next.lastfm = { ...next.lastfm, user: '', bg: false }; setTimeout(saveSet, 0); }
    // account heeft nog geen prestatiekeuze (oudere versie)? Dan blijft de keuze van dit apparaat staan en gaat die naar je account
    if (!['auto', 'on', 'off'].includes(sd?.perf)) { next.perf = CFG.perf; if (CFG.perf !== 'auto' && !S.perfSeeded) { S.perfSeeded = true; saveSet(); } }
    // v1.0.19: spraak & geluid. Account heeft nog niets? Dan gaan de instellingen van dit apparaat (als die afwijken van de standaard) naar je account.
    if (!next.voicefx) {
      if (!S.fxSeeded) { S.fxSeeded = true; if (fxHasLocal() && !fxIsDefault(loadFx())) { next.voicefx = syncFx(loadFx()); CFG.voicefx = next.voicefx; saveSet(); } }
    } else if (JSON.stringify(next.voicefx) !== JSON.stringify(syncFx(loadFx()))) applyRemoteFx(next.voicefx);   // gewijzigd op een ander apparaat
    if (JSON.stringify(next) === JSON.stringify(CFG)) return;
    const lfmChanged = JSON.stringify(next.lastfm) !== JSON.stringify(CFG.lastfm);
    Object.assign(CFG, next);
    if (lfmChanged) LFM.refresh();   // op een ander apparaat gekoppeld/ontkoppeld
    cacheLook(); applyAppearance(); applyPerf(); applyProfileClick(); syncReadWatch(); syncPcWatch(); renderSidebar();
    if (S.tab === 'settings') renderSettings();
  }, e => console.error(e));

  S.unsub.friends = watch('vrienden', query(collection(db, 'friendships'), where('users', 'array-contains', uid)), snap => {
    READY.friends = true;
    S.friendships = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    syncChatMeta(); syncUnread(); scheduleWatch(); checkNewRequests();
    renderTabs(); scheduleSidebar();
    if (S.tab === 'friends') renderFriendList();
    if (S.tab === 'streakr') STK.fill();
    if (S.tab === 'dms') {
      if (S.activeDm && !dmInfo(S.activeDm)) { S.activeDm = null; showMain(); }
    }
  });

  S.unsub.servers = watch('servers', query(collection(db, 'servers'), where('members', 'array-contains', uid)), snap => {
    READY.servers = true;
    S.servers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    ensureOfficial(); syncChannels(); syncSrvUnread();
    if (!INS.asked && spaPb() && S.servers.some(s => s.ownerId === uid)) { INS.asked = true; setTimeout(inspBootCheck, 4000); }   // pb178
    if (S.activeServer && !serverInfo(S.activeServer)) {
      S.activeServer = null; S.activeChannel = null; syncChannels();
      if (S.tab === 'servers') showMain();
    } else if (S.chat?.type === 'server') srvChanged();
    ssView?.render(); scheduleSidebar(); scheduleWatch(); refreshInvites();
  });

  // noodschakelaar: Firestore -> config -> features -> typingIndicators (true/false)
  S.unsub.config = onSnapshot(doc(db, 'config', 'features'), s => {
    TY.enabled = s.exists() ? s.data().typingIndicators !== false : true;
    RR.enabled = s.exists() ? s.data().readReceipts !== false : true;
    VOICE.setEnabled(s.exists() ? s.data().voice !== false : true);   // v0.20: noodschakelaar voor spraakkanalen (config/features.voice)
    CALLS.setEnabled(s.exists() ? s.data().calls !== false : true);   // v0.19: noodschakelaar voor bellen
    if (S.chat) { TY.enabled ? startTypingWatch() : stopTypingWatch(); renderTyping(); syncReadWatch(); }
  }, () => { TY.enabled = false; RR.enabled = false; stopTypingWatch(); renderTyping(); syncReadWatch(); });

  // alle badges (klein): Firestore -> badges -> <badge-id>
  S.unsub.badges = onSnapshot(collection(db, 'badges'), snap => {
    BADGES.length = 0;
    snap.forEach(d => BADGES.push({ id: d.id, ...d.data() }));
    syncModWatch(); syncRptWatch(); syncSubsWatch(); renderPremiumBadge(); renderTabs(); plansView?.render(); ensureOfficial(); syncSrvUnread(); if (S.chat?.type === 'server') srvChanged();
    if (S.tab === 'settings') paintCredits();
  }, () => {});

  // functies per abonnement: Firestore -> features -> <id> { name, free, plus, prime, order }
  S.unsub.features = onSnapshot(collection(db, 'features'), snap => {
    FEATURES.length = 0;
    snap.forEach(d => FEATURES.push({ id: d.id, ...d.data() }));
    plansView?.render();
  }, () => {});
  // prijzen (optioneel): Firestore -> config -> plans -> plusPrice / primePrice
  S.unsub.plans = onSnapshot(doc(db, 'config', 'plans'), s => {
    for (const k of Object.keys(PLANCFG)) delete PLANCFG[k];
    if (s.exists()) Object.assign(PLANCFG, s.data());
    plansView?.render();
  }, () => {});
  introCheck();   // v1.0: welkomstvideo (als je hem nog niet zag); werkt de eerste keer ook zonder inloggen
  // Sparks-schakelaar: config/sparks { modOnly } (standaard true = alleen moderators; false = iedereen)
  S.unsub.sparksCfg = onSnapshot(doc(db, 'config', 'sparks'), s => {
    SPK.modOnly = s.exists() ? s.data().modOnly !== false : true;
    SPK.badge = s.exists() ? s.data().badge !== false : true;   // Sparks stap 16
    renderTabs();
    if (S.tab === 'sparks' && !sparksVisible()) setTab('dms');
    SPK.subs.forEach(f => f());
  }, () => {});
  // Kaart-schakelaar: config/map { modOnly } (standaard true = alleen moderators; false = iedereen). Alleen PocketBase.
  S.unsub.mapCfg = onSnapshot(doc(db, 'config', 'map'), s => {
    MAP.modOnly = s.exists() ? s.data().modOnly !== false : true;
    MAP.cfg = s.exists() ? s.data() : {};   // stap 10: ook de limieten (ttlH, minEvery) uit Admin -> Kaart
    renderTabs();
    if (S.tab === 'map' && !mapVisible()) setTab('dms');
    mapRefInit();   // stap 5: automatisch verversen starten (of stoppen als Kaart dicht is)
    MAP.subs.forEach(f => f());
  }, () => {});
  // mijn eigen abonnementsaanvraag
  S.unsub.sub = onSnapshot(doc(db, 'subscriptions', uid), s => {
    SUB.mine = s.exists() ? s.data({ serverTimestamps: 'estimate' }) : null;
    plansView?.render();
  }, () => {});

  S.unsub.blocks = onSnapshot(query(collection(db, 'blocks'), where('blocker', '==', uid)), snap => {
    BLK.list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    BLK.set = new Set(BLK.list.map(b => b.blocked)); BLK.ready = true;
    if (S.tab === 'friends') renderFriendList();
    if (S.chat?.type === 'server' && S.chat.byId) renderMessages(Object.values(S.chat.byId).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
  }, () => {});

  STK.start();
  CALLS.start();
  startInbox(uid);
  startModWatch(uid);
  startSpamWatch(uid);
  startPresence();
  syncPcWatch();
}

function syncChatMeta() {
  const ids = new Set(accepted().map(f => f.id));
  for (const id of Object.keys(S.metaUnsub)) {
    if (!ids.has(id)) { S.metaUnsub[id](); delete S.metaUnsub[id]; delete S.meta[id]; delete S.metaSeen[id]; }
  }
  for (const id of ids) {
    if (S.metaUnsub[id]) continue;
    S.metaUnsub[id] = onSnapshot(doc(db, 'chats', id), s => {
      const prev = S.meta[id], cur = s.data() || null;
      S.meta[id] = cur;
      // nieuw bericht van de ander (niet bij het eerste laden, niet als je dat gesprek open hebt)
      if (S.metaSeen[id] && cur && !s.metadata.hasPendingWrites && cur.lastUid && cur.lastUid !== S.me?.uid) {
        const before = prev?.lastAt?.toMillis?.() || 0, now = cur.lastAt?.toMillis?.() || 0;
        const open = isOpenDm(id);   // pb128: ook de chat die openstaat geeft een melding als je niet meekijkt (de desktopapp is altijd "zichtbaar")
        if (now > before && !open) {
          const f = accepted().find(x => x.id === id);
          notify('dm', f ? otherName(f) : 'Nieuw bericht', cur.lastText || '', () => {
            S.activeDm = id; S.tab = 'dms'; renderTabs(); renderSidebar(); showMain();
          }, 'dm:' + id, f ? { uid: otherId(f), name: otherName(f) } : null);
        }
      }
      S.metaSeen[id] = true;
      scheduleSidebar();
    }, () => { S.metaSeen[id] = true; });   // pb133: ook bij een fout telt hij als geladen (anders wacht het opstartscherm onnodig)
  }
}

function unsubChat() { for (const x of S.chat?.att || []) if (x.url) URL.revokeObjectURL(x.url); $('#app').dataset.chat = ''; S.chat?.pollUnsub?.(); clearTimeout(S.chat?.pollT); stopTypingWatch(); stopReadWatch(); clearTimeout(S.chat?.typeT); S.unsub.chat?.(); S.unsub.chat = null; S.chat = null; scheduleWatch(); }
function teardown() {
  LFM.stop();
  STK.stop();
  CALLS.stop();
  VOICE.stop();
  stopPresence();
  unsubChat();
  for (const k of ['blocks', 'rpt', 'rptdone', 'profile', 'friends', 'servers', 'channels', 'config', 'badges', 'features', 'plans', 'sub', 'mods', 'settings', 'subs', 'upg', 'inbox', 'mod', 'spam', 'modp', 'modlog', 'spamlog', 'spamlocks', 'dev', 'devs', 'sparksCfg', 'mapCfg']) { S.unsub[k]?.(); S.unsub[k] = null; }
  clearInterval(CALLQ.timer); CALLQ.timer = 0;
  SPK.modOnly = true; SPK.badge = true; QST.data = null; QST.err = ''; QST.at = 0; clearInterval(QST.timer); QST.timer = 0;
  try { window.infinitumDesktop?.setBadge?.(0); } catch {}
  for (const t of [...NT.keys()]) ntClose(t);   // pb128
  SHOP.data = null; schemeSet(null); LB.data = null; LB.err = ''; CR.data = null; CR.close?.(); CR.edit = null; CR.drafts = null; RV.data = null;   // Sparks stap 11: het kleurenschema hoort bij het account dat uitlogt
  BLK.list = []; BLK.set = new Set(); BLK.ready = false; RPT.open = []; RPT.done = []; RPT.doneReady = false;
  clearTimeout(MOD.timer); MOD.me = null; SPAM.me = null; SPAM.localUntil = 0; SPAM.hist = []; $('#banScreen')?.remove();
  deviceStop();
  adminView = null; INBOX.list = []; INBOX.ready = false;
  BADGES.length = 0; FEATURES.length = 0; SUB.mine = null; SUB.pending = []; SUBS.list = []; SUBS.ready = false;
  resetPrivateCfg();
  for (const k of Object.keys(PLANCFG)) delete PLANCFG[k];
  PCQ.unsub?.(); PCQ.unsub = null; PCQ.data = null;
  stopUnread(); stopAdminWatch(); renderPremiumBadge();
  Object.values(S.metaUnsub).forEach(u => u());
  Object.assign(S, { me: null, profile: null, friendships: [], meta: {}, metaUnsub: {}, servers: [], activeDm: null, activeServer: null, activeChannel: null, channels: {}, channelsFor: null, officialTried: false, started: false, tab: 'dms', metaSeen: {}, reqSeen: null, settingsSeeded: false });
  for (const k of Object.keys(PROF)) delete PROF[k];
  clearInterval(MAPR.timer); MAPR.timer = 0; MAPR.last = 0; MAPR.fails = 0; MAPR.busy = false;
  SPK.last = 0; MAP.st = null; MAP.err = ''; MAP.ov = null; MAP.ovErr = ''; MAP.sel = ''; MAP.fitted = false;
  applyTier();   // favicon terug naar gewoon Infinitum
  $('#main').replaceChildren(); $('#sideList').replaceChildren(); $('#sideFoot').replaceChildren();
}

/* =====================  tabs + zijbalk  ===================== */
$('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) setTab(b.dataset.tab); });

// instellingen / admin / meldingen: op de telefoon eerst de zijbalk (categorieën) tonen, pas na een tik de inhoud
// pb131: klik je nog een keer op DM's of Servers terwijl daar een chat (of kanaal) open staat, dan laden we die niet opnieuw:
// alles blijft staan zoals het was (berichten, scrollpositie, wat je aan het typen was)
// pb132: hetzelfde als je in de zijbalk nog een keer op de DM of het kanaal klikt waar je al in zit
function chatOpenNow() {
  if (mainKey !== mainKeyOf()) return false;
  if (S.tab === 'dms') return !!S.activeDm && S.chat?.type === 'dm' && S.chat.id === S.activeDm;
  if (S.tab === 'servers') return !!S.activeServer && !!S.activeChannel && !!$('#chatHead');
  return false;
}
function setTab(t) { if (t === 'requests') t = 'friends'; if (t === 'sparks' && !sparksVisible()) t = 'dms'; if (t === 'map' && !mapVisible()) t = 'dms';
  if (t === S.tab && chatOpenNow()) { renderTabs(); renderSidebar(); return; }
  S.tab = t; renderTabs(); renderSidebar(true); showMain(['settings', 'admin', 'inbox', 'sparks', 'map'].includes(t) ? 'list' : undefined); }

function renderTabs() {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === S.tab));
  // Sparks: moderators zien de tab altijd; andere gebruikers alleen als een moderator dat aanzet (Admin -> Sparks, config/sparks)
  const spk = document.querySelector('.tab[data-tab="sparks"]');
  if (spk) spk.hidden = !sparksVisible();
  const mp = document.querySelector('.tab[data-tab="map"]');   // Kaart: zelfde regel als Sparks (config/map)
  if (mp) mp.hidden = !mapVisible();
  const n = S.me ? incoming().length : 0;
  const bd = $('#reqBadge'); bd.hidden = !n; bd.textContent = n;
  STK.paintBadge();
  $('#settingsBtn').classList.toggle('active', S.tab === 'settings');
  $('#adminBtn')?.classList.toggle('active', S.tab === 'admin');
  $('#inboxBtn')?.classList.toggle('active', S.tab === 'inbox');
}

function renderUserCard() {
  const p = S.profile;
  $('#meAvatar').replaceChildren(dotted(S.me.uid, p?.username, 46));
  $('#meName').textContent = p?.username || '…';
  const me = $('.sidebar > .me');   // v1.3.3: eigen muziek op een eigen regel over de hele breedte (ook onder de knoppen door), niet meer ingeklemd naast de knoppen
  if (me && !me.querySelector('.act')) me.append(LFM.actEl(S.me.uid, 'me-act'));
  if (me) saItem(me, S.me.uid);   // Sparks stap 15: je eigen kaart in dezelfde stijl als anderen jouw chat zien
  LFM.paintAll();
}

let sideRaf = 0;
function scheduleSidebar() { cancelAnimationFrame(sideRaf); sideRaf = requestAnimationFrame(() => renderSidebar()); }

// zachte inschuif-animatie voor de zijbalk bij het wisselen van tabblad (de .swap-klasse gaat daarna weer weg)
function swapAnim(...els) {
  els.forEach(el => {
    [...el.children].slice(0, 16).forEach((c, i) => c.style.setProperty('--i', i));
    el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
    clearTimeout(el._swapT); el._swapT = setTimeout(() => el.classList.remove('swap'), 800);
  });
}

let sideSig = '';
// pb130: welke soort zijbalk er staat. DM's, Friends en Streakr delen dezelfde chatlijst: wissel je daartussen,
// of klik je nog een keer op het tabblad waar je al bent, dan schuift de zijbalk niet opnieuw in.
let sideKind = '';
const sideKindOf = (t) => ['dms', 'friends', 'streakr'].includes(t) ? 'dms' : t;
function renderSidebar(animate = false) {
  if (!S.me) return;
  syncVoiceWatch();
  const list = $('#sideList'), foot = $('#sideFoot');
  const kind = sideKindOf(S.tab), fresh = kind !== sideKind;
  sideKind = kind;
  if (S.tab === 'settings') {
    $('#sideTitle').textContent = 'Instellingen';
    if (list.dataset.mode === 'settings') return;   // niet opnieuw opbouwen: anders raak je de zoekbalk kwijt tijdens het typen
    list.dataset.mode = 'settings'; sideSig = '';
    buildSettingsNav(list, foot);
    swapAnim(list, foot);
    return;
  }
  if (S.tab === 'admin' || S.tab === 'inbox' || S.tab === 'sparks' || S.tab === 'map') {
    $('#sideTitle').textContent = S.tab === 'admin' ? 'Admin' : S.tab === 'sparks' ? 'Sparks' : S.tab === 'map' ? 'Kaart' : 'Meldingen';
    const first = list.dataset.mode !== S.tab;
    list.dataset.mode = S.tab; sideSig = '';
    buildPageNav(list, foot);
    if (first) swapAnim(list, foot);
    return;
  }
  const had = list.dataset.mode; delete list.dataset.mode;
  // eerst "ernaast" opbouwen: is het resultaat identiek aan wat er al staat, dan laten we de zijbalk met rust (geen geflikker)
  const nl = document.createElement('div'), nf = document.createElement('div');
  fillSidebar(nl, nf);
  const sig = S.tab + '\n' + nl.innerHTML + '\n' + nf.innerHTML;
  if (sig === sideSig && !animate && !had) return;
  sideSig = sig;
  list.replaceChildren(...nl.childNodes); foot.replaceChildren(...nf.childNodes);
  if ((animate || had) && fresh) swapAnim(list, foot);
}

/* --- chats vastpinnen (v0.14): max. 3 directe berichten bovenaan de lijst; opgeslagen in settings/{uid}.pins --- */
const MAX_PINS = 3;
const pinnedIds = () => (CFG.pins || []).filter(id => accepted().some(f => f.id === id)).slice(0, MAX_PINS);
const isPinned = (id) => pinnedIds().includes(id);
function togglePin(id) {
  const cur = pinnedIds();
  if (cur.includes(id)) CFG.pins = cur.filter(x => x !== id);
  else {
    if (cur.length >= MAX_PINS) { toast(`Je kunt maximaal ${MAX_PINS} chats vastpinnen. Maak er eerst een los.`); return; }
    CFG.pins = [...cur, id];
  }
  saveSet(); renderSidebar();
}
// rechtermuisknop (pc) of lang indrukken (telefoon) op een chat in de lijst
function pinMenu(item, f) {
  const items = (x, y) => openCtx(x, y, [{ icon: I.pin, label: isPinned(f.id) ? 'Losmaken' : 'Vastpinnen', run: () => togglePin(f.id) }]);
  item.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); items(e.clientX, e.clientY); });
  let t = 0, start = null, fired = 0;
  const cancel = () => { clearTimeout(t); t = 0; };
  item.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const p = e.touches[0]; start = { x: p.clientX, y: p.clientY }; cancel();
    t = setTimeout(() => { fired = Date.now(); navigator.vibrate?.(15); items(start.x, start.y); }, 450);
  }, { passive: true });
  item.addEventListener('touchmove', e => { const p = e.touches[0]; if (start && (Math.abs(p.clientX - start.x) > 10 || Math.abs(p.clientY - start.y) > 10)) cancel(); }, { passive: true });
  item.addEventListener('touchend', e => { cancel(); if (Date.now() - fired < 800 && e.cancelable) e.preventDefault(); }, { passive: false });
  item.addEventListener('touchcancel', cancel, { passive: true });
}

function fillSidebar(list, foot) {
  if (S.tab === 'servers') { fillServerSidebar(list, foot); return; }

  $('#sideTitle').textContent = 'Directe berichten';
  const when = (f) => S.meta[f.id]?.lastAt?.toMillis?.() || 0;
  const pins = pinnedIds();
  const friends = [...accepted()].sort((a, b) => {
    const pa = pins.indexOf(a.id), pb = pins.indexOf(b.id);
    if (pa >= 0 || pb >= 0) return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);   // vastgepind: bovenaan, in de volgorde van vastpinnen
    return when(b) - when(a) || otherName(a).localeCompare(otherName(b));
  });
  if (!friends.length) list.append(h('p', { class: 'hint', text: 'Nog geen vrienden. Voeg iemand toe via het tabblad Friends.' }));
  for (const f of friends) {
    const m = S.meta[f.id], pinned = pins.includes(f.id);
    const preview = m?.lastText ? (m.lastUid === S.me.uid ? 'Jij: ' : '') + m.lastText : 'Begin een gesprek';
    const item = h('button', {
      class: 'item' + (S.activeDm === f.id && S.tab === 'dms' ? ' active' : '') + (unreadOf(f.id) ? ' has-unread' : '') + (pinned ? ' pinned' : ''),
      onclick: () => { if (S.tab === 'dms' && S.activeDm === f.id && chatOpenNow()) { setView('main'); return; }   // pb132: zit je er al in: niet opnieuw laden
        S.activeDm = f.id; if (S.tab !== 'dms') { S.tab = 'dms'; renderTabs(); } renderSidebar(); showMain(); }
    },
      dotted(otherId(f), otherName(f), 42),
      h('span', { class: 'item-text' }, h('b', { text: otherName(f) }), h('small', { text: preview })),
      STK.chip(f.id, otherId(f)),
      unreadBadge(f.id),
      h('span', { class: 'pin-btn' + (pinned ? ' on' : ''), role: 'button', 'aria-label': pinned ? 'Losmaken' : 'Vastpinnen', title: pinned ? 'Losmaken' : 'Vastpinnen (max. ' + MAX_PINS + ')', html: I.pin,
        onclick: e => { e.stopPropagation(); e.preventDefault(); togglePin(f.id); } }),
      LFM.actEl(otherId(f), 'item-act'));   // v1.3.3: eigen regel over de hele breedte (ook onder de streak en het speldje door)
    saItem(item, otherId(f));   // Sparks stap 15: de achtergrond van deze chat in de stijl van die persoon
    pinMenu(item, f);
    list.append(item);
  }
}

/* =====================  hoofdvlak  ===================== */
// pb130: zit je al in dit scherm (nog een keer op het tabblad, de server of het onderdeel geklikt), dan komt het hoofdvlak
// niet opnieuw binnenschuiven: de inkom-animaties (rise/pop) springen meteen naar het eind
let mainKey = '';
const ENTER_ANIMS = ['rise', 'pop'];
function mainKeyOf() {
  return S.tab + '|' + (S.tab === 'dms' ? S.activeDm || '' : S.tab === 'servers' ? (S.activeServer || '') + '/' + (S.activeChannel || '') : NAV[S.tab] || '');
}
function showMain(pageView) {
  const before = mainKey;
  showMainView(pageView);
  CALLS.refresh(); dockRefresh();   // v2.0.2 pb144: in de chat met degene met wie je belt staat het gesprek bovenin; het telefoonbalkje volgt mee
  mainKey = mainKeyOf();
  if (mainKey === before) $('#main').getAnimations({ subtree: true }).forEach(a => { if (ENTER_ANIMS.includes(a.animationName)) a.finish(); });
}
function showMainView(pageView) {
  unsubChat();
  const keep = () => pageView || $('#app').dataset.view || 'main';   // pagina's: gevraagde weergave, anders de huidige laten staan
  if (S.tab === 'admin' && BADGES.length && !isAdmin()) { S.tab = 'dms'; renderTabs(); renderSidebar(true); }
  if (S.tab === 'sparks' && BADGES.length && !sparksVisible()) { S.tab = 'dms'; renderTabs(); renderSidebar(true); }
  if (S.tab === 'map' && BADGES.length && !mapVisible()) { S.tab = 'dms'; renderTabs(); renderSidebar(true); }
  if (S.tab !== 'admin' && adminView) { adminView = null; syncSubsWatch(); }
  if (S.tab !== 'admin' && PIN.ok) PIN.ok = false;   // Admin verlaten = meteen weer vergrendeld
  $('#app').toggleAttribute('data-map', S.tab === 'map');   // Kaart: de zijbalk links weg, de kaart krijgt de hele pagina
  $('#app').toggleAttribute('data-lock', S.tab === 'admin' && pinLockedNow());   // pb162: Admin vergrendeld: alleen de pincode, geen zijbalk
  if (S.tab === 'friends') { renderFriends(); setView('main'); return; }
  if (S.tab === 'streakr') { STK.render(); setView('main'); return; }
  if (S.tab === 'settings') { renderSettings(); setView(keep()); return; }
  if (S.tab === 'admin') { renderAdmin(); setView(pinLockedNow() ? 'main' : keep()); return; }   // vergrendeld: ook op de telefoon meteen de pincode
  if (S.tab === 'inbox') { renderInbox(); setView(keep()); return; }
  if (S.tab === 'sparks') { renderSparks(); setView(keep()); return; }
  if (S.tab === 'map') { renderMap(); setView('main'); return; }
  const type = S.tab === 'dms' ? 'dm' : 'server';
  if (type === 'server' && !S.activeServer && S.servers.length && matchMedia('(min-width: 801px)').matches) {   // desktop: meteen de officiële (of eerste) server openen
    S.activeServer = (S.servers.find(x => x.official) || [...S.servers].sort((a, b) => a.name.localeCompare(b.name))[0]).id; renderSidebar();
  }
  const id = type === 'dm' ? S.activeDm : S.activeServer;
  if (type === 'server' && id && serverInfo(id)) {
    syncChannels();
    const ch = S.activeChannel && chanById(serverInfo(id), S.activeChannel);
    if (ch && canView(serverInfo(id), ch) && ch.type === 'voice') { unsubChat(); TICKETS.close(); FORUM.close(); openVoiceRoom(serverInfo(id), ch); setView('main'); return; }
    if (ch && canView(serverInfo(id), ch) && ch.type === 'tickets') { unsubChat(); FORUM.close(); openTicketRoom(serverInfo(id), ch); setView('main'); return; }
    if (ch && canView(serverInfo(id), ch) && ch.type === 'forum') { unsubChat(); TICKETS.close(); openForumRoom(serverInfo(id), ch); setView('main'); return; }
    if (ch && canView(serverInfo(id), ch)) { TICKETS.close(); FORUM.close(); openChat('server', id); setView('main'); return; }
    S.activeChannel = null; renderEmpty('channel'); setView('list'); autoPickChannel(); return;
  }
  if (id && (type === 'dm' ? dmInfo(id) : serverInfo(id))) { openChat(type, id); setView('main'); }
  else { renderEmpty(type); setView('list'); }
}

function renderEmpty(type) {
  $('#main').replaceChildren(h('div', { class: 'empty' },
    h('img', { src: myTier().logo, alt: myTier().name, 'data-tier-logo': true }),
    h('h2', { text: type === 'dm' ? 'Kies een gesprek' : type === 'channel' ? 'Kies een kanaal' : 'Kies een server' }),
    h('p', { text: type === 'dm' ? 'Selecteer een vriend links om te chatten.' : type === 'channel' ? 'Selecteer links een kanaal van deze server.' : 'Selecteer een server links, of maak er zelf een.' })));
}

function buildHead(type, id) {
  const back = h('button', {
    class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': 'Terug',
    onclick: () => { if (type === 'dm') S.activeDm = null; else S.activeChannel = null; renderSidebar(); showMain(); }
  });
  const head = h('div', { class: 'chat-head', id: 'chatHead' }, back);

  if (type === 'dm') {
    const i = dmInfo(id);
    head.append(dotted(i.uid, i.name, 42), h('div', { class: 'grow' }, h('h2', { text: i.name }), h('small', { id: 'peerStatus' }), LFM.actEl(i.uid, 'head-act')), CALLS.button(i.uid, i.name, id), STK.cameraBtn(i.uid),
      h('button', { class: 'icon-btn', type: 'button', html: I.more, title: 'Meer', 'aria-label': 'Meer opties', onclick: ev => { ev.stopPropagation(); const r = zsrect(ev.currentTarget); openUserMenu(r.right - 190 * ZM.z, r.bottom + 6, i.uid, i.name); } }));
    getDoc(doc(db, 'users', i.uid)).then(s => {
      const el = $('#peerStatus'); if (el && s.exists()) { el.dataset.st = s.data().status || ''; renderPresence(); }
    }).catch(() => {});
  } else {
    const s = serverInfo(id), ch = chanById(s, S.activeChannel) || { name: 'algemeen', type: 'text' };
    head.append(...[
      srvAvatar(s, 42),
      h('div', { class: 'grow' }, h('h2', { class: 'ch-title' }, h('span', { class: 'ch-ic', html: ch.type === 'announce' ? I.megaphone : I.hash }), ch.name),
        h('small', { id: 'srvMeta', text: s.name + ' · ' + srvMetaText(s) })),
      h('button', { class: 'ghost sm', type: 'button', onclick: openMembers, text: 'Leden' }),
      s.official ? null : h('button', { class: 'ghost sm', type: 'button', text: 'Uitnodigen', title: 'Vrienden uitnodigen', onclick: () => openInvite(s) }),
      anyManage(s) ? h('button', { class: 'icon-btn', type: 'button', html: I.gear, title: 'Serverinstellingen', 'aria-label': 'Serverinstellingen', onclick: () => openServerSettings() }) : null,
      s.official ? null : h('button', {
        class: 'icon-btn', type: 'button', html: s.ownerId === S.me.uid ? I.trash : I.logout,
        title: s.ownerId === S.me.uid ? 'Server verwijderen' : 'Server verlaten', 'aria-label': s.ownerId === S.me.uid ? 'Server verwijderen' : 'Server verlaten',
        onclick: () => s.ownerId === S.me.uid ? deleteServer(s) : leaveServer(s)
      })].filter(Boolean));   // geen null meegeven: append(null) zet de tekst "null" in de kop
  }
  return head;
}

/* --- v0.20: spraakkanaal (in plaats van een chat) --- */
function openVoiceRoom(s, ch) {
  const back = h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': 'Terug', onclick: () => { S.activeChannel = null; renderSidebar(); showMain(); } });
  const head = h('div', { class: 'chat-head', id: 'chatHead' }, back, srvAvatar(s, 42),
    h('div', { class: 'grow' }, h('h2', { class: 'ch-title' }, h('span', { class: 'ch-ic', html: VIC.speaker }), ch.name), h('small', { text: s.name + ' · spraakkanaal' })),
    h('button', { class: 'ghost sm', type: 'button', text: 'Uitnodigen', title: 'Vrienden uitnodigen voor dit spraakkanaal', onclick: () => openInvite(s, ch) }),
    hasPerm(s, 'manageChannels') ? h('button', { class: 'icon-btn', type: 'button', html: I.gear, title: 'Kanaalinstellingen', 'aria-label': 'Kanaalinstellingen', onclick: () => openServerSettings('channels', { kind: 'chan', id: ch.id }) }) : null);
  const body = VOICE.room(s, ch, { canJoin: canSend(s, ch), canMod: canMod(s, ch), canActOn: (uid) => canActOn(s, uid) });
  $('#main').replaceChildren(head, body);
}
/* --- v1.2: ticketkanaal (support-tickets, zie js/tickets.js) --- */
let TK_PENDING = '';   // na een melding of de homepage: welk ticket ('new' = formulier) we openen zodra het kanaal er staat
function openTicketRoom(s, ch) {
  const back = h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': 'Terug', onclick: () => { S.activeChannel = null; TICKETS.close(); renderSidebar(); showMain(); } });
  const head = h('div', { class: 'chat-head', id: 'chatHead' }, back, srvAvatar(s, 42),
    h('div', { class: 'grow' }, h('h2', { class: 'ch-title' }, h('span', { class: 'ch-ic', html: I.ticket }), ch.name), h('small', { text: s.name + ' · tickets' })),
    hasPerm(s, 'manageChannels') ? h('button', { class: 'icon-btn', type: 'button', html: I.gear, title: 'Kanaalinstellingen', 'aria-label': 'Kanaalinstellingen', onclick: () => openServerSettings('channels', { kind: 'chan', id: ch.id }) }) : null);
  const p = TK_PENDING; TK_PENDING = '';
  if (BACKEND !== 'pocketbase') { $('#main').replaceChildren(head, h('div', { class: 'empty' }, h('h2', { text: 'Tickets werken alleen met de nieuwe database' }))); return; }
  $('#main').replaceChildren(head, TICKETS.open(s, ch, { ticket: p && p !== 'new' ? p : null, compose: p === 'new' }));
}
// naar een ticketkanaal gaan (en een ticket of het formulier openen)
function goTicket(sid, cid, tid, tries = 0) {
  if (!S.me) return;
  if (!serverInfo(sid)) { if (tries < 12) setTimeout(() => goTicket(sid, cid, tid, tries + 1), 400); return; }
  TK_PENDING = tid || '';
  if (S.tab === 'servers' && S.activeServer === sid && S.activeChannel === cid && TICKETS.isOpen(sid, cid)) { TK_PENDING = ''; TICKETS.show(tid || null); return; }
  S.activeServer = sid; S.activeChannel = cid; S.tab = 'servers'; renderTabs(); renderSidebar(true); showMain();
}
/* --- v1.2 pb87: ideeënkanaal (kanaalsoort forum, zie js/forum.js) --- */
let FO_PENDING = '';   // na een melding: welke post we openen zodra het kanaal er staat
function openForumRoom(s, ch) {
  const back = h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': 'Terug', onclick: () => { S.activeChannel = null; FORUM.close(); renderSidebar(); showMain(); } });
  const head = h('div', { class: 'chat-head', id: 'chatHead' }, back, srvAvatar(s, 42),
    h('div', { class: 'grow' }, h('h2', { class: 'ch-title' }, h('span', { class: 'ch-ic', html: I.bulb }), ch.name), h('small', { text: s.name + ' · posts' })),
    hasPerm(s, 'manageChannels') ? h('button', { class: 'icon-btn', type: 'button', html: I.gear, title: 'Kanaalinstellingen', 'aria-label': 'Kanaalinstellingen', onclick: () => openServerSettings('channels', { kind: 'chan', id: ch.id }) }) : null);
  const p = FO_PENDING; FO_PENDING = '';
  if (BACKEND !== 'pocketbase') { $('#main').replaceChildren(head, h('div', { class: 'empty' }, h('h2', { text: 'Ideeënkanalen werken alleen met de nieuwe database' }))); return; }
  $('#main').replaceChildren(head, FORUM.open(s, ch, { post: p || null }));
  markSeenChan(s.id, ch.id);   // pb179: nieuwe posts gezien
}
function goForum(sid, cid, pid, tries = 0) {
  if (!S.me) return;
  if (!serverInfo(sid)) { if (tries < 12) setTimeout(() => goForum(sid, cid, pid, tries + 1), 400); return; }
  FO_PENDING = pid || '';
  if (S.tab === 'servers' && S.activeServer === sid && S.activeChannel === cid && FORUM.isOpen(sid, cid)) { FO_PENDING = ''; FORUM.show(pid || null); return; }
  S.activeServer = sid; S.activeChannel = cid; S.tab = 'servers'; renderTabs(); renderSidebar(true); showMain();
}
/* v1.2: de homepage (knop Support) opent web.html#support: naar het ticketkanaal van de officiële server, met het formulier voor een nieuw ticket. */
let SUPPORT_WANT = /^#support$/i.test(location.hash) || (() => { try { return sessionStorage.getItem('inf-support') === '1'; } catch { return false; } })();
if (/^#support$/i.test(location.hash)) { try { sessionStorage.setItem('inf-support', '1'); history.replaceState(null, '', location.pathname + location.search); } catch {} }
function maybeSupport() {
  if (!SUPPORT_WANT || !S.me) return;
  const s = serverInfo(OFFICIAL), list = SU.ch[OFFICIAL];
  if (!s || list === undefined) return;   // nog niet geladen
  SUPPORT_WANT = false; try { sessionStorage.removeItem('inf-support'); } catch {}
  const ch = list.find(c => c.type === 'tickets' && canView(s, c));
  if (!ch) { toast('Er is nog geen supportkanaal. Stel je vraag in de officiële server.'); applyOpen(`server:${OFFICIAL}`); return; }
  goTicket(OFFICIAL, ch.id, 'new');
}

// welke spraakkanalen van de actieve server moet de zijbalk volgen (wie zit erin)?
function syncVoiceWatch() {
  const s = S.tab === 'servers' ? serverInfo(S.activeServer) : null;
  VOICE.watch(s ? chanList(s).filter(c => c.type === 'voice' && canView(s, c)).map(c => ({ sid: s.id, cid: c.id })) : []);
}

function openChat(type, id) {
  unsubChat();
  const col = type === 'dm' ? collection(db, 'chats', id, 'messages') : chanMsgCol(id, S.activeChannel);
  $('#app').dataset.chat = '1';
  S.chat = { type, id, cid: type === 'server' ? S.activeChannel : null, col, first: true, seen: {}, lastPing: 0, lastId: null, reads: {}, newest: null, markedId: null, lastRead: 0, lastMineAt: 0 };
  // v1.2.2: welke berichten ongelezen waren op het moment van openen: precies dezelfde lijst als het bolletje/getal in de zijbalk.
  // Boven het eerste daarvan komt de streep "Nieuwe berichten" en daar opent de chat. Geen ongelezen berichten = gewoon onderaan.
  try {
    const um = type === 'dm' ? UNREAD.ids[id] : SU.ids[chKey(id, S.chat.cid)];
    S.chat.unreadIds = um?.size ? new Set(um.keys()) : null;
  } catch { S.chat.unreadIds = null; }
  S.chat.toUnread = !!S.chat.unreadIds;
  const name = type === 'dm' ? dmInfo(id).name : serverInfo(id).name;
  const chName = type === 'server' ? '#' + (chanById(serverInfo(id), S.activeChannel)?.name || 'algemeen') : '';

  const ta = h('textarea', {
    id: 'msgInput', name: 'chat-bericht', rows: 1, maxlength: 2000,
    autocomplete: 'off', 'data-form-type': 'other', 'data-lpignore': 'true', 'data-1p-ignore': 'true',
    placeholder: type === 'dm' ? `Bericht aan ${name}` : `Bericht in ${chName}`,
    enterkeyhint: IS_MOBILE ? 'enter' : 'send'   // pb138: op een telefoon is Enter een nieuwe regel (versturen met de knop)
  });
  ta.dataset.ph = ta.placeholder;
  const emojiSug = attachEmojiSuggest(ta);   // :naam aanvullen en :naam: omzetten
  const emojiBtn = h('button', { class: 'icon-btn attach emoji-btn', type: 'button', title: 'Emoji', 'aria-label': 'Emoji kiezen', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', html: I.emoji,
    onmousedown: e => e.preventDefault(),   // het invoerveld houdt zijn cursor/selectie
    onclick: () => { if (!ta.disabled) emojiPicker.toggle(); } });
  // v1.2.2 pb101: tabblad GIF in de emoji-kiezer (alleen met PocketBase: de server moet GIPHY-adressen goedkeuren)
  const emojiPicker = createEmojiPicker({ ta, button: emojiBtn, touch: IS_MOBILE,
    gif: BACKEND === 'pocketbase' ? (o) => GIFS.panel({ ...o, onSend: (g) => sendGif(g) }) : null });
  const doSend = async () => {
    let text = ta.value.trim();
    const c = S.chat;
    if (!c) return;
    if (c.att?.length && !c.editing) { sendAttachments(c, ta); return; }   // v2.1.0 pb171: bijlagen (zoals Discord)
    if (!text) return;
    if (hasShortcode(text)) { try { await loadEmoji(); text = replaceShortcodes(text); } catch { /* emojilijst niet te laden: tekst blijft zoals getypt */ } }   // :sob: -> 😭 (ook bij geplakte tekst)
    emojiPicker.close();
    if (c.editing) {   // bericht bewerken: opslaan
      const id = c.editing, old = c.byId?.[id];
      cancelCompose();
      if (old && old.text !== text) await editMessage(id, text);
      return;
    }
    const reply = c.replyTo, noEmb = !!c.embOff;
    ta.value = ''; ta.style.height = 'auto'; c.replyTo = null; paintCompose();
    try { await sendMessage(text, reply, false, c, null, noEmb); }
    catch (e) { ta.value = text; if (S.chat === c) { c.replyTo = reply; c.embOff = noEmb; paintCompose(); } toast(fbErr(e)); }
  };
  ta.addEventListener('input', () => {
    ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
    if (ta.value.trim()) pingTyping();
    if (type === 'server') mentionSuggest(ta);
    clearTimeout(embPreT); embPreT = setTimeout(paintEmbPre, 350);   // v2.1.2: linkvoorbeeld boven de typbalk
  });
  ta.addEventListener('paste', e => {   // v2.1.0 pb171: foto's en bestanden plakken (Ctrl+V) -> bijlagen boven de typbalk
    const fs = [...(e.clipboardData?.files || [])];
    if (fs.length) { e.preventDefault(); addAttachments(fs); }
  });
  ta.addEventListener('keydown', e => {
    if (emojiSug.key(e)) return;
    if (type === 'server' && mentionKey(e, ta)) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase(), w = { b: '**', i: '*', u: '__' }[k];
      if (w) { e.preventDefault(); wrapSel(ta, w); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !IS_MOBILE) { e.preventDefault(); doSend(); }   // pb138: telefoon/tablet: Enter = nieuwe regel
    else if (e.key === 'Escape' && (S.chat?.editing || S.chat?.replyTo)) { e.preventDefault(); cancelCompose(); }
  });

  $('#main').replaceChildren(
    buildHead(type, id),
    ...(type === 'dm' ? [h('div', { class: 'call-inline', 'data-call-host': id })] : []),   // v2.0.2 pb144: hier komt het gesprek als je met deze persoon belt
    h('div', { class: 'msgs', id: 'msgList' }),
    h('div', { class: 'typing', id: 'typingBar', 'aria-live': 'polite' }),
    h('div', { class: 'sched-bar', id: 'schedBar', hidden: true }),
    h('div', { class: 'cbar', id: 'cbar', hidden: true }),
    h('div', { class: 'emb-pre', id: 'embPre', hidden: true }),
    h('div', { class: 'att-tray', id: 'attTray', hidden: true }),
    h('div', { class: 'composer' },
      attachBtn(type, id, ta),
      emojiBtn,
      h('div', { class: 'box' }, fmtBar(ta), ta, h('div', { class: 'mn-pop', id: 'mnPop', hidden: true }), emojiSug.el),
      h('button', { class: 'glow send', type: 'button', title: 'Versturen', 'aria-label': 'Versturen', html: I.send,
        onclick: () => { const kb = IS_MOBILE && document.activeElement === ta; doSend(); if (kb) ta.focus({ preventScroll: true }); } }),   // pb138: toetsenbord blijft open
      emojiPicker.el));
  if (IS_MOBILE) mobileCompose(ta, $('#msgList'));

  if (BACKEND === 'pocketbase') { SCHED.watch(); SCHED.paintBar(); }   // v1.2.2 pb101: ingeplande berichten in dit gesprek
  let primed = false;
  const PAGE = 50;
  const c0 = S.chat;
  c0.limit = PAGE; c0.hasMore = false; c0.loadingMore = false;
  const subscribe = (lim) => { S.unsub.chat?.(); S.unsub.chat = watch('berichten', query(col, orderBy('createdAt', 'desc'), limit(lim)), onMsgs, lim); };
  // omhoog scrollen = oudere berichten bijladen (telkens PAGE erbij)
  c0.more = () => {
    if (S.chat !== c0 || !c0.hasMore || c0.loadingMore) return;
    const list = $('#msgList'); if (!list) return;
    c0.loadingMore = true; c0.anchor = { h: list.scrollHeight, t: list.scrollTop };
    c0.limit += PAGE; subscribe(c0.limit);
  };
  const onMsgs = snap => {
    if (S.chat !== c0) return;
    // servermeldingen: alleen voor de server die open staat terwijl je tabblad op de achtergrond is
    if (primed && type === 'server' && !snap.metadata.hasPendingWrites && !(isVisible() && document.hasFocus())) {
      for (const ch of snap.docChanges()) {
        const m = ch.type === 'added' ? ch.doc.data({ serverTimestamps: 'estimate' }) : null;
        const at = `server:${id}:${c0.cid || GENERAL}`;
        if (m && m.uid !== S.me.uid && chanAlert(id, S.activeChannel)) notify('channel', `${m.name || 'Onbekend'} in ${name} ${chName}`, m.text, () => applyOpen(at), at, { uid: m.uid, name: m.name });
        else if (m && m.uid !== S.me.uid && !mentionsMe(serverInfo(id), m) && !serverInfo(id)?.official) notify('server', `${m.name || 'Onbekend'} in ${name} ${chName}`, m.text, () => applyOpen(at), at, { uid: m.uid, name: m.name });
      }
    }
    primed = true;
    const msgs = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).reverse();
    c0.hasMore = snap.docs.length >= c0.limit;
    c0.lastMsgs = msgs;
    renderMessages(msgs);
    if (type === 'server') { const k = [...new Set(msgs.map(m => m.uid))].sort().join(','); if (k !== c0.authKey) { c0.authKey = k; scheduleWatch(); } }
  };
  subscribe(c0.limit);
  // v1.2.2: polls in dit kanaal (staan tussen de berichten op het moment dat ze gemaakt zijn; werken live bij)
  if (type === 'server') c0.pollUnsub = POLLS.watchChannel(id, S.activeChannel || GENERAL, (polls) => { if (S.chat !== c0) return; c0.polls = polls; if (c0.lastMsgs) renderMessages(c0.lastMsgs); });
  $('#msgList').addEventListener('scroll', e => {
    const l = e.target;
    c0.stick = l.scrollHeight - l.scrollTop - l.clientHeight < 140;   // onderaan = nieuwe foto's laten meescrollen; omhoog gescrold = niet storen
    if (l.scrollTop < 120 && !(c0.noMoreUntil > Date.now())) c0.more?.();
  }, { passive: true });

  chatDropZone();   // v2.1.0 pb171: foto's en bestanden naar het gesprek slepen
  if (matchMedia('(min-width: 801px)').matches) ta.focus();
  applyModLock();
  if (type === 'server') applyComposerAccess();
  scheduleWatch(); renderPresence();
  startTypingWatch();
  syncReadWatch();
}

/* =====================  leesbewijzen  ===================== */
// Per gesprek: <chat of server>/reads/<uid> met { at } = het moment waarop jij voor het laatst alles las.
// Eén schrijfactie per 3 s, alleen als er iets nieuws van een ander is en het tabblad open + actief is.
// Een bericht is gelezen door iemand als diens `at` na het bericht ligt. Het oogje staat onder je laatste bericht.
function startReadWatch() {
  const c = S.chat;
  if (!rrOn() || !c || c.readUnsub) return;
  c.readsCol = collection(c.col.parent, 'reads');
  c.readUnsub = onSnapshot(c.readsCol, snap => {
    if (S.chat !== c) return;
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { delete c.reads[ch.doc.id]; continue; }
      c.reads[ch.doc.id] = ch.doc.data({ serverTimestamps: 'estimate' }).at?.toMillis?.() || 0;
    }
    updateReceipt();
  }, () => {});
}

function stopReadWatch() {
  const c = S.chat;
  if (!c) return;
  clearTimeout(c.readT);
  c.readUnsub?.(); c.readUnsub = null;
  c.reads = {};
}

function syncReadWatch() {
  if (!S.chat) return;
  if (rrOn()) { startReadWatch(); markRead(); } else stopReadWatch();
  updateReceipt();
}

function markRead() {
  const c = S.chat;
  if (!rrOn() || !c?.readsCol || !c.newest || c.newest.uid === S.me.uid || c.markedId === c.newest.id + ':' + c.newest.ver) return;
  if (!isVisible() || !document.hasFocus() || activeManual() === 'invisible') return;
  clearTimeout(c.readT);
  const wait = c.lastRead + RR.every - Date.now();
  if (wait > 0) { c.readT = setTimeout(markRead, wait); return; }
  c.markedId = c.newest.id + ':' + c.newest.ver; c.lastRead = Date.now();
  setDoc(doc(c.readsCol, S.me.uid), { at: serverTimestamp() }).catch(() => { if (S.chat === c) c.markedId = null; });
}
window.addEventListener('focus', () => markRead());
document.addEventListener('visibilitychange', () => markRead());

// Elke lezer krijgt zijn eigen plek: onder jouw laatste bericht dat hij/zij gelezen had (createdAt <= zijn `at`).
// Stuur je iets nieuws, dan blijft het oogje dus staan tot die persoon het gesprek weer opent en doorleest.
// In servers staan er meerdere oogjes onder elkaar: elk met het aantal mensen dat precies tot daar las.
function updateReceipt() {
  const c = S.chat;
  if (!c) return;
  document.querySelectorAll('#msgList .receipt').forEach(el => el.replaceChildren());
  if (!rrOn() || !c.mine?.length) { reopenWho(); return; }
  const allowed = new Set(c.type === 'dm' ? [dmInfo(c.id)?.uid] : (serverInfo(c.id)?.members || []));
  const groups = new Map();   // bericht-id -> [uid, ...]
  for (const [u, at] of Object.entries(c.reads)) {
    if (u === S.me.uid || !allowed.has(u) || !at) continue;
    let hit = null;
    for (const m of c.mine) { if (m.ms <= at) hit = m; else break; }
    if (!hit) continue;
    if (!groups.has(hit.id)) groups.set(hit.id, []);
    groups.get(hit.id).push(u);
  }
  for (const [id, users] of groups) {
    const el = document.querySelector(`#msgList .receipt[data-mid="${CSS.escape(id)}"]`);
    if (!el) continue;
    const names = users.map(u => PROF[u]?.username).filter(Boolean).slice(0, 10).join(', ');
    const rc = h('span', {
      class: 'rcpt', title: c.type === 'server' ? null : (names ? 'Gelezen door ' + names : 'Gelezen'),
      'aria-label': c.type === 'server' ? `Gelezen door ${users.length}` : 'Gelezen'
    }, h('span', { class: 'rcpt-ic', html: I.eye }), c.type === 'server' ? h('b', { text: String(users.length) }) : null);
    // v0.14: in servers klapt er een vakje uit met iedereen die het las (naam + profielfoto)
    if (c.type === 'server') {
      const ordered = [...users].sort((a, b) => (c.reads[b] || 0) - (c.reads[a] || 0));
      bindWho(rc, 'r:' + id, () => ({ title: `Gelezen door ${ordered.length}`, ids: ordered }), true);
      rc.classList.add('who-t');
    }
    el.append(rc);
  }
  reopenWho();
}

/* =====================  "wie?"-vakje (v0.14): gelezen door / reageerde met  =====================
   Pc: muis erboven (of Tab) = vakje met namen + kleine profielfoto's. Telefoon: tik op het oogje, of houd een reactie ingedrukt. */
let whoEl = null, whoKey = '', whoT = 0;
function closeWho() { clearTimeout(whoT); whoEl?.remove(); whoEl = null; whoKey = ''; }
function openWho(anchor) {
  closeWho();
  const { title, ids } = anchor._who();
  loadProfiles(ids);
  const rows = ids.map(u => {
    const known = PROF[u]?.username || NAME[u] || (u === S.me.uid ? S.profile?.username : '');
    const nm = h('span', { class: 'who-n', text: known || '…' });
    const av = avatar(u, known || '?', 24, true, true);
    if (!known) nameOf(u).then(n => { nm.textContent = n; av.dataset.ch = letterOf(n); paintAvatar(av); });
    return h('div', { class: 'who-row' }, av, nm);
  });
  whoEl = h('div', { class: 'who', role: 'tooltip' }, h('div', { class: 'who-h', text: title }), h('div', { class: 'who-list' }, rows));
  whoKey = anchor.dataset.who;
  document.body.append(whoEl);
  const r = zrect(anchor), w = zrect(whoEl);   // v1.2.3: in app-pixels (GUI-schaal, zie js/zoom.js)
  let top = r.top - w.height - 8; if (top < 8) top = Math.min(r.bottom + 8, zvh() - w.height - 8);
  whoEl.style.top = Math.max(8, top) + 'px';
  whoEl.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w.width / 2, zvw() - w.width - 8)) + 'px';
  whoEl.addEventListener('mouseenter', () => clearTimeout(whoT));
  whoEl.addEventListener('mouseleave', () => { whoT = setTimeout(closeWho, 160); });
}
// info() geeft { title, ids }. tapOpens: tikken opent/sluit het vakje (oogje); anders houd je lang ingedrukt (reactie: tikken wisselt je reactie)
function bindWho(el, key, info, tapOpens = false) {
  el.dataset.who = key; el._who = info;
  if (tapOpens) { el.tabIndex = 0; el.setAttribute('role', 'button'); }
  const hover = matchMedia('(hover: hover)');
  el.addEventListener('mouseenter', () => { if (!hover.matches) return; clearTimeout(whoT); whoT = setTimeout(() => openWho(el), 120); });
  el.addEventListener('mouseleave', () => { clearTimeout(whoT); whoT = setTimeout(closeWho, 160); });
  el.addEventListener('focus', () => { if (tapOpens && whoKey !== key && el.matches(':focus-visible')) openWho(el); });   // alleen met het toetsenbord
  el.addEventListener('blur', () => { if (tapOpens) closeWho(); });
  if (tapOpens) el.addEventListener('click', e => { e.stopPropagation(); clearTimeout(whoT); if (whoKey === key) closeWho(); else openWho(el); });
  else {
    let t = 0, fired = 0;
    el.addEventListener('touchstart', () => { clearTimeout(t); t = setTimeout(() => { fired = Date.now(); navigator.vibrate?.(15); openWho(el); }, 400); }, { passive: true });
    for (const ev of ['touchmove', 'touchcancel']) el.addEventListener(ev, () => clearTimeout(t), { passive: true });
    el.addEventListener('touchend', e => { clearTimeout(t); if (Date.now() - fired < 800 && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', e => { if (matchMedia('(hover: none)').matches) e.preventDefault(); });
  }
}
// na elke herbouw van de berichtenlijst: het open vakje volgt zijn nieuwe element, of verdwijnt
function reopenWho() {
  if (!whoEl) return;
  const el = whoKey && document.querySelector(`[data-who="${CSS.escape(whoKey)}"]`);
  if (el?._who) openWho(el); else closeWho();
}
document.addEventListener('click', e => { if (whoEl && !whoEl.contains(e.target) && !e.target.closest?.('[data-who]')) closeWho(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeWho(); });
document.addEventListener('scroll', e => { if (whoEl && !whoEl.contains(e.target)) closeWho(); }, true);

/* =====================  typ-indicator  ===================== */
// Per gesprek: <chat of server>/typing/<uid> met { at }. Eén schrijfactie per 3 s zolang je typt,
// niets bij stoppen of versturen (de indicator verloopt vanzelf na 6 s of zodra er een bericht komt).
function pingTyping() {
  const c = S.chat;
  if (!TY.enabled || !c?.typingCol || activeManual() === 'invisible') return;
  const now = Date.now();
  if (now - c.lastPing < TY.every) return;
  c.lastPing = now;
  setDoc(doc(c.typingCol, S.me.uid), { at: serverTimestamp() }).catch(() => {});
}

function startTypingWatch() {
  const c = S.chat;
  if (!TY.enabled || !c || c.typingUnsub) return;
  c.typingCol = collection(c.col.parent, 'typing');
  let primed = false;
  c.typingUnsub = onSnapshot(c.typingCol, snap => {
    if (S.chat !== c) return;
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed' || ch.doc.id === S.me.uid || ch.doc.metadata.hasPendingWrites) continue;
      const at = ch.doc.data({ serverTimestamps: 'estimate' }).at?.toMillis?.() || 0;
      if (!primed && Date.now() - at > TY.ttl) continue;   // oud document bij het openen
      c.seen[ch.doc.id] = Date.now();
      loadProfiles([ch.doc.id]);
    }
    primed = true;
    renderTyping();
  }, () => {});
}

function stopTypingWatch() {
  const c = S.chat;
  if (!c) return;
  c.typingUnsub?.(); c.typingUnsub = null;
  c.seen = {};
}

function renderTyping() {
  const el = $('#typingBar'), c = S.chat;
  if (!el || !c) return;
  clearTimeout(c.typeT);
  const now = Date.now(), names = [];
  let next = Infinity;
  if (TY.enabled) {
    for (const [u, t] of Object.entries(c.seen)) {
      const left = t + TY.ttl - now;
      if (left <= 0) { delete c.seen[u]; continue; }
      next = Math.min(next, left);
      names.push(PROF[u]?.username || 'Iemand');
    }
  }
  if (!names.length) { el.replaceChildren(); return; }
  const text = names.length === 1 ? `${names[0]} is aan het typen…`
    : names.length === 2 ? `${names[0]} en ${names[1]} zijn aan het typen…`
    : 'Meerdere mensen zijn aan het typen…';
  el.replaceChildren(h('span', { class: 'tdots' }, h('i'), h('i'), h('i')), h('span', { text }));
  c.typeT = setTimeout(renderTyping, next + 50);
}

/* Typen buiten de typbalk: de balk blijft met rust gelaten als je ernaast klikt,
   maar zodra je begint te typen springt de cursor automatisch terug in de chatbalk.
   Niet als je al in een ander invoerveld zit (status, zoeken, dialoog, enz.). */
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.isComposing) return;
  const ta = $('#msgInput');
  if (!S.chat || !ta || !ta.isConnected || $('#app').hidden) return;
  if (document.activeElement === ta) return;
  if (document.querySelector('dialog[open]')) return;

  const a = document.activeElement;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;

  const paste = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'v';
  const typing = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
  if (!paste && !typing) return;
  // spatie activeert een knop die focus heeft; die niet afpakken
  if (e.key === ' ' && a && /^(BUTTON|A|SUMMARY)$/.test(a.tagName)) return;

  ta.focus(); // geen preventDefault: het teken landt hierna vanzelf in de balk
});

function renderMessages(msgs) {
  const list = $('#msgList'); if (!list || !S.chat) return;
  const c = S.chat;
  const nearBottom = c.first || list.scrollHeight - list.scrollTop - list.clientHeight < 140;
  const keepTop = list.scrollTop;
  const lastNew = msgs[msgs.length - 1];
  const sentByMe = !!lastNew && lastNew.uid === S.me.uid && c.lastId && lastNew.id !== c.lastId;   // net zelf verstuurd: altijd naar onder
  const shown = c.shown || (c.shown = new Set());
  loadProfiles(msgs.flatMap(m => [m.uid, ...(m.mentions?.users || [])]));
  list.replaceChildren();
  if (c.hasMore) list.append(h('p', { class: 'older', text: 'Oudere berichten laden…' }));
  if (!msgs.length) list.append(h('p', { class: 'start', text: c.type === 'server' ? 'Dit is het begin van dit kanaal. Zeg hallo!' : 'Dit is het begin van jullie gesprek. Zeg hallo!' }));

  const lastMine = [...msgs].reverse().find(x => x.uid === S.me.uid && !x.call);   // pb135: een gesprek is geen eigen bericht (geen gelezen-oogje)
  const srvOpen = c.type === 'server' ? serverInfo(c.id) : null, chOpen = srvOpen ? chanById(srvOpen, c.cid) : null;
  const news = chOpen?.type === 'announce', showWho = news && chOpen.showAuthor !== false;
  list.classList.toggle('news-list', !!news);
  let prev = null;
  // v1.2.2: eerste ongelezen bericht. Alleen berichten die bij het openen ongelezen waren (c.unreadIds), en nooit van vóór
  // je eigen laatste bericht: wat er vóór jouw antwoord stond heb je gelezen. Zelf iets sturen haalt de streep weg.
  if (sentByMe) { c.unreadIds = null; c.toUnread = false; }
  let firstUnread = null;
  if (c.unreadIds) {
    let lastMineIdx = -1;
    msgs.forEach((x, i) => { if (x.uid === S.me.uid) lastMineIdx = i; });
    firstUnread = msgs.find((x, i) => i > lastMineIdx && x.uid !== S.me.uid && c.unreadIds.has(x.id)) || null;
  }
  let unreadEl = null;
  // v1.2.2: polls van dit kanaal tussen de berichten zetten, op het moment dat ze gemaakt zijn (oudere dan wat er geladen is: nog niet)
  let items = msgs;
  if (c.type === 'server' && c.polls?.size) {
    const since = c.hasMore && msgs.length ? (msgs[0].createdAt?.toMillis?.() || 0) : 0;
    const ps = [...c.polls.values()].filter(p => p.createdAt >= since).map(p => ({ __poll: p, id: 'poll_' + p.id, createdAt: Timestamp.fromMillis(p.createdAt || Date.now()) }));
    if (ps.length) items = [...msgs, ...ps].sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
    // een poll die later vanzelf sluit: dan opnieuw tekenen
    clearTimeout(c.pollT);
    const next = Math.min(...[...c.polls.values()].map(p => p.endsAt).filter(t => t > Date.now()));
    if (Number.isFinite(next)) c.pollT = setTimeout(() => { if (S.chat === c && c.lastMsgs) renderMessages(c.lastMsgs); }, Math.min(next - Date.now() + 500, 2 ** 31 - 1));
  }
  for (const m of items) {
    const d = m.createdAt?.toDate?.() || new Date();
    const newDay = !prev || dayKey(prev.d) !== dayKey(d);
    if (m.__poll) {
      if (newDay) list.append(h('div', { class: 'day', text: dayLabel(d) }));
      const sv = serverInfo(c.id), chx = sv && chanById(sv, c.cid || GENERAL);
      list.append(h('div', { class: 'poll-row', 'data-pid': m.__poll.id }, POLLS.card(m.__poll, { canMod: !!(sv && chx && canMod(sv, chx)) })));
      prev = { uid: '__poll', d };
      continue;
    }
    if (m === firstUnread) { unreadEl = h('div', { class: 'unread-line', role: 'separator', 'aria-label': 'Nieuwe berichten' }, h('span', { text: 'Nieuwe berichten' })); list.append(unreadEl); if (prev) prev = { ...prev, brk: true }; }
    if (newDay) list.append(h('div', { class: 'day', text: dayLabel(d) }));
    if (m.call && c.type === 'dm') {   // v2.0.1 pb135: een gesprek (zoals Discord): geen gewoon bericht, maar een regel in het midden
      list.append(callRow(m, d));
      prev = { uid: '__call', d }; shown.add(m.id);
      continue;
    }
    const grouped = !news && !newDay && !prev.brk && prev.uid === m.uid && d - prev.d < 5 * 60000;
    const mine = m.uid === S.me.uid;
    const srv = c.type === 'server' ? serverInfo(c.id) : null, pinged = !mine && srv && mentionsMe(srv, m);
    const fresh = !c.first && !c.anchor && !shown.has(m.id) ? ' new' : '';
    const uname = PROF[m.uid]?.username || m.name || 'Onbekend';
    if (c.type === 'server' && !mine && isBlocked(m.uid) && !c.revealed?.has(m.id)) {   // v0.18: bericht van iemand die je blokkeerde
      list.append(h('div', { class: 'blocked-row', 'data-bid': m.id }, h('span', { class: 'bl-ic', html: I.ban }), h('span', { text: 'Bericht van een geblokkeerde gebruiker' }),
        h('button', { class: 'linkish', type: 'button', text: 'Toch tonen', onclick: () => { (c.revealed ||= new Set()).add(m.id); renderMessages(Object.values(c.byId).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0))); } })));
      prev = null; shown.add(m.id);
      continue;
    }
    if (news) {
      // nieuwskanaal: elk bericht groot en in het midden; de moderator bepaalt of je de afzender ziet
      list.append(h('div', { class: `msg news${pinged ? ' mention-me mk-' + pinged : ''}${fresh}`, 'data-mid': m.id },
        h('div', { class: 'news-card' },
          showWho ? h('div', { class: 'news-who' }, avatar(m.uid, uname, 30, true), h('b', { text: uname, style: roleColorStyle(srv, m.uid) }), rankTag(srv, m.uid)) : null,
          h('div', { class: 'bubble news-text' }, m.fwd ? h('span', { class: 'fwd', html: I.fwd + 'Doorgestuurd' }) : null, m.replyTo ? quoteEl(m.replyTo) : null, msgContent(m, srv), m.editedAt ? h('small', { class: 'edited', text: ' (bewerkt)' }) : null),
          msgEmbeds(m),
          h('div', { class: 'news-foot' }, h('time', { text: tf.format(d) })),
          h('div', { class: 'bwrap' },
            h('button', { class: 'icon-btn emo-btn', type: 'button', title: 'Emoji reageren', 'aria-label': 'Emoji reageren', html: I.smile,
              onclick: ev => { ev.stopPropagation(); const r = zsrect(ev.currentTarget); openPicker(m, r.left, r.bottom + 6); } }),
            reactionsEl(m)),
          mine ? h('div', { class: 'receipt', 'data-mid': m.id }) : null)));
      prev = { uid: m.uid, d };
      shown.add(m.id);
      continue;
    }
    const eo = !m.invite && !m.image ? emojiOnlyCount(m.text) : 0;
    const media = (m.invite ? ' is-invite has-media' : m.image ? ' has-media' : '') + (eo ? (eo <= 3 ? ' emoji-only' : ' emoji-only emoji-many') : '');
    const bub = h('div', { class: 'bubble' + media }, m.fwd ? h('span', { class: 'fwd', html: I.fwd + 'Doorgestuurd' }) : null, m.replyTo ? quoteEl(m.replyTo) : null, msgContent(m, srv), m.editedAt ? h('small', { class: 'edited', text: ' (bewerkt)' }) : null);
    if (!media) { bub.dataset.bub = m.uid; paintBubble(bub); }   // Sparks stap 13: de chatwolk-achtergrond van de afzender (niet bij foto's, uitnodigingen en losse emoji)
    list.append(h('div', { class: `msg ${mine ? 'mine' : 'theirs'}${grouped ? ' grouped' : ''}${pinged ? ' mention-me mk-' + pinged : ''}${fresh}`, 'data-mid': m.id, 'data-ts': d.getTime() },
      !mine && h('div', { class: 'msg-av' }, grouped ? null : avatar(m.uid, uname, 34, true)),
      h('div', { class: 'msg-body' },
        !grouped && h('div', { class: 'meta' }, !mine && h('b', { text: uname, style: srv ? roleColorStyle(srv, m.uid) : null }), srv ? rankTag(srv, m.uid) : null, h('time', { text: tf.format(d) })),
        h('div', { class: 'bwrap' },
          bub,
          h('button', { class: 'icon-btn emo-btn', type: 'button', title: 'Emoji reageren', 'aria-label': 'Emoji reageren', html: I.smile,
            onclick: ev => { ev.stopPropagation(); const r = zsrect(ev.currentTarget); openPicker(m, r.left, r.bottom + 6); } }),
          !mine && h('button', { class: 'icon-btn react-btn', type: 'button', title: 'Reageren', 'aria-label': 'Reageren op dit bericht', html: I.reply, onclick: () => startReply(m) }),
          reactionsEl(m)),
        msgEmbeds(m),
        mine ? h('div', { class: 'receipt', 'data-mid': m.id }) : null)));
    prev = { uid: m.uid, d };
    shown.add(m.id);
  }
  if (c.toUnread && unreadEl && !c.anchor) {   // v1.2.2: openen bij de eerste ongelezen berichten, niet helemaal onderaan
    c.toUnread = false; c.stick = false;
    let stop = false;
    const quit = () => { stop = true; };
    for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown']) list.addEventListener(ev, quit, { once: true, passive: true });
    const go = () => {
      if (stop || S.chat !== c) return;
      const ln = list.querySelector('.unread-line'); if (!ln) return;
      c.noMoreUntil = Date.now() + 600;   // niet meteen oudere berichten bijladen omdat wij zelf naar boven sprongen
      list.scrollTop = Math.max(0, list.scrollTop + zrect(ln).top - zrect(list).top - 16);
    };
    go(); requestAnimationFrame(go); setTimeout(go, 150);
  } else if (c.anchor) {   // oudere berichten erbij: blijf op dezelfde plek staan
    list.scrollTop = c.anchor.t + (list.scrollHeight - c.anchor.h);
    c.anchor = null; c.loadingMore = false;
  } else if (nearBottom || sentByMe) {
    const down = () => { list.scrollTop = list.scrollHeight; };
    c.stick = true;
    down(); requestAnimationFrame(down);
    // foto's en andere late inhoud: nog even onderaan blijven terwijl de chat zijn definitieve hoogte krijgt
    for (const ms of [120, 400, 1000]) setTimeout(() => { if (S.chat === c && c.stick) down(); }, ms);
  } else list.scrollTop = keepTop;
  if (msgs.length) c.toUnread = false;   // alleen bij het eerste (volledige) lijstje naar de streep springen
  c.first = false;

  const last = msgs[msgs.length - 1];
  S.chat.newest = last ? { id: last.id, uid: last.uid, ver: last.editedAt?.toMillis?.() || 0 } : null;
  S.chat.lastMillis = last?.createdAt?.toMillis?.() || 0;
  S.chat.lastMineAt = lastMine?.createdAt?.toMillis?.() || 0;
  S.chat.byId = Object.fromEntries(msgs.map(x => [x.id, x]));
  // oplopend. Alleen het allernieuwste bericht van het gesprek telt na een bewerking opnieuw (editedAt): dan gaat het oogje
  // terug naar het vorige bericht tot de lezer het aangepaste bericht weer heeft gelezen.
  S.chat.mine = msgs.filter(x => x.uid === S.me.uid && !x.call).map(x => ({ id: x.id, ms: (x.id === last?.id && x.editedAt?.toMillis?.()) || x.createdAt?.toMillis?.() || Date.now() }));
  markRead(); updateReceipt(); seenOpenDm(); seenOpenChan(); reopenWho();
  if (c.type === 'dm') STK.decorateChat();   // streakrs tussen de berichten
  if (last && last.id !== S.chat.lastId) {
    if (S.chat.lastId && last.uid !== S.me.uid) delete S.chat.seen[last.uid];
    S.chat.lastId = last.id;
    renderTyping();
  }
}

/* v2.0.1 pb135: gesprekken in de DM, zoals Discord. De server zet ze erin (dmMessages.call = { id, st, t0, end?, dur? }):
   live   "thijs is aan het bellen · 03:12" met Deelnemen (zolang je er zelf niet in zit; wie ophing kan binnen 5 minuten terugkomen)
   ended  "Gesprek · 12 minuten"      missed  de beller ziet "Niet opgenomen", de ander "Gemist gesprek van thijs" */
function callDur(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  if (m < 1) return 'minder dan een minuut';
  const hr = Math.floor(m / 60), mm = m % 60, mt = mm === 1 ? '1 minuut' : mm + ' minuten';
  return !hr ? mt : mm ? hr + ' uur en ' + mt : hr + ' uur';
}
const callClock = (t0) => {
  const s = Math.max(0, Math.floor((Date.now() - (Number(t0) || Date.now())) / 1000)), hr = Math.floor(s / 3600), mm = String(Math.floor(s / 60) % 60).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return hr ? `${hr}:${mm}:${ss}` : `${mm}:${ss}`;
};
function callRow(m, d) {
  const k = m.call || {}, mine = m.uid === S.me.uid, who = PROF[m.uid]?.username || m.name || 'Iemand';
  const row = h('div', { class: 'call-row cr-' + (k.st === 'live' ? 'live' : k.st === 'missed' ? 'missed' : 'ended') + (k.st === 'missed' && !mine ? ' cr-me' : ''), 'data-mid': m.id });
  const ic = h('span', { class: 'cr-ic', html: I.callIc });
  if (k.st === 'live') {
    const join = h('button', { class: 'cr-join', type: 'button', text: 'Deelnemen', onclick: () => {
      const i = dmInfo(S.chat?.id || ''); CALLS.rejoin(String(k.id || ''), i?.name || who);
    } });
    join.hidden = CALLS.inCallId() === k.id;
    row.append(ic, h('span', { class: 'cr-tx' }, h('b', { text: mine ? 'Jij bent' : who + ' is' }), ' aan het bellen · ', h('span', { class: 'cr-t', 'data-t0': String(Number(k.t0) || d.getTime()), 'data-cid': String(k.id || ''), text: callClock(k.t0 || d.getTime()) })), join);
    startCallTick();
  } else if (k.st === 'missed') {
    row.append(ic, h('span', { class: 'cr-tx', text: mine ? 'Niet opgenomen' : 'Gemist gesprek van ' + who }));
  } else {
    row.append(ic, h('span', { class: 'cr-tx', text: 'Gesprek · ' + callDur(Number(k.dur) || 0) }));
  }
  row.append(h('time', { text: tf.format(d) }));
  return row;
}
// de lopende tijd bij een live gesprek (en Deelnemen verbergen zodra je er zelf in zit); stopt vanzelf als er geen live gesprek meer in beeld is
let callTickT = 0;
function startCallTick() {
  if (callTickT) return;
  callTickT = setInterval(() => {
    const els = document.querySelectorAll('#msgList .call-row.cr-live');
    if (!els.length) { clearInterval(callTickT); callTickT = 0; return; }
    const inId = CALLS.inCallId();
    for (const r of els) {
      const t = r.querySelector('.cr-t'), b = r.querySelector('.cr-join');
      if (t) t.textContent = callClock(+t.dataset.t0);
      if (b) b.hidden = !!t && inId === t.dataset.cid;
    }
  }, 1000);
}

/* pb138: typen op een telefoon of tablet (iPhone, iPad, Android; app en browser)
   - tik je op de typbalk, dan sta je onderaan in de chat (ook terwijl het toetsenbord omhoog komt);
   - stond je onderaan en verandert de hoogte (toetsenbord open/dicht, typbalk groeit), dan blijf je onderaan;
   - het toetsenbord blijft open als je op iets in de chat tikt (versturen, reageren, lang indrukken, emoji…): het invoerveld houdt de focus;
   - de chat omlaag vegen (je vinger naar beneden) sluit het toetsenbord, zoals in iMessage en WhatsApp. */
function mobileCompose(ta, list) {
  if (!ta || !list) return;
  const bottom = () => { list.scrollTop = list.scrollHeight; };
  list._atBottom = true;
  list.addEventListener('scroll', () => { list._atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 48; }, { passive: true });
  try { new ResizeObserver(() => { if (list._atBottom) bottom(); }).observe(list); } catch {}
  ta.addEventListener('focus', () => {
    const c = S.chat; if (c) c.stick = true;
    list._atBottom = true; bottom();
    for (const ms of [80, 200, 350, 600, 900]) setTimeout(() => { if (document.activeElement === ta && list._atBottom) bottom(); }, ms);   // het toetsenbord schuift nog omhoog
  });
  let y0 = null, x0 = 0;
  list.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; } }, { passive: true });
  list.addEventListener('touchmove', (e) => {
    if (y0 == null || document.activeElement !== ta) return;
    const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (dy > 40 && dy > dx * 1.5) { y0 = null; ta.blur(); }
  }, { passive: true });
  list.addEventListener('touchend', () => { y0 = null; }, { passive: true });
}
// tikken terwijl je typt: de focus (en dus het toetsenbord) niet afpakken, behalve bij een ander invoerveld of in een venster
if (IS_MOBILE) document.addEventListener('mousedown', (e) => {
  const ta = document.getElementById('msgInput');
  if (!ta || document.activeElement !== ta) return;
  const t = e.target;
  if (!t || !t.closest || t.closest('input, textarea, select, [contenteditable="true"], dialog, label')) return;
  e.preventDefault();
}, true);

async function sendMessage(text, reply, fwd = false, target = S.chat, extra = null, noEmbed = false) {
  const c = target; if (!c) return;
  const lock = modStatus(); if (lock) throw new Error(modLockText(lock));   // v0.12: time-out of ban (v0.18: ook spam-time-out)
  const spam = spamCheck(text, c, extra, fwd);   // v0.18: spamdetectie
  if (spam) { await spamTrip(spam); throw new Error(modLockText(modStatus() || { kind: 'spam', until: Date.now() + SPAM_MIN * 60000, reason: spam.reason })); }
  const batch = writeBatch(db);
  const data = { uid: S.me.uid, name: S.profile?.username || 'Onbekend', text, createdAt: serverTimestamp() };
  if (c.type === 'server' && !fwd && !extra?.invite) { const mn = await parseMentions(serverInfo(c.id), text); if (mn) data.mentions = mn; }
  if (fwd) data.fwd = true;
  if (extra) Object.assign(data, extra);   // { invite } of { image }
  if (noEmbed && BACKEND === 'pocketbase') data.noEmbed = true;   // v2.1.2: linkvoorbeeld weggeklikt vóór het versturen
  if (reply) data.replyTo = { id: String(reply.id), uid: String(reply.uid), name: String(reply.name).slice(0, 20), text: String(reply.text).slice(0, 100), ...(reply.snap ? { snap: true } : {}) };   // snap: reactie op een streakr
  const msgRef = doc(c.col);
  batch.set(msgRef, data);
  if (c.type === 'dm') {
    batch.set(doc(db, 'chats', c.id), { lastText: (extra?.invite ? (extra.invite.cid ? '🔊 Uitnodiging spraakkanaal' : '✉️ Serveruitnodiging') : text).slice(0, 80), lastUid: S.me.uid, lastAt: serverTimestamp() }, { merge: true });
  }
  await batch.commit();
  spamNote(text, c, extra, fwd);
  pushPing(c.type === 'dm' ? { type: 'dm', chatId: c.id, mid: msgRef.id } : { type: 'server', sid: c.id, cid: c.cid || GENERAL, mid: msgRef.id });
}

// v1.2.2 pb101: een GIF uit de kiezer versturen (een fotobericht met een GIPHY-adres; antwoorden op een bericht kan ook)
async function sendGif(g) {
  const c = S.chat; if (!c) return;
  if ($('#msgInput')?.disabled) { toast('Je mag hier geen berichten sturen.'); return; }
  const reply = c.replyTo; c.replyTo = null; paintCompose();
  try { await sendMessage(GIF_TEXT, reply, false, c, { image: { url: gifUrl(g.id), w: Math.round(g.w) || 0, h: Math.round(g.h) || 0 } }); }
  catch (e) { if (S.chat === c && reply) { c.replyTo = reply; paintCompose(); } toast(e?.message || fbErr(e)); }
}

/* =====================  berichtinhoud: opmaak, serveruitnodigingen en foto's  ===================== */
const IMG_TEXT = '📷 Foto';          // tekst van een foto zonder bijschrift (voor meldingen en voorbeelden)
const isMediaText = (t) => t === IMG_TEXT || t === GIF_TEXT;   // v1.2.2: een GIF heeft ook geen bijschrift
const MAX_UP = 10 * 1024 * 1024;     // zelfde grens als in worker.js
const MEDIA_BASE = PUSH_URL ? PUSH_URL.replace(/\/$/, '') + '/m/' : '';          // oude foto's (R2 via de Worker) blijven werken
const CLD_BASE = CLOUDINARY_CLOUD ? 'https://res.cloudinary.com/' + CLOUDINARY_CLOUD + '/image/upload/' : '';
const safeMedia = (u) => {
  if (typeof u !== 'string') return '';
  if (CLD_BASE && u.startsWith(CLD_BASE) && /^[A-Za-z0-9_\-./]+$/.test(u.slice(CLD_BASE.length)) && !u.includes('..')) return u;
  if (MEDIA_BASE && u.startsWith(MEDIA_BASE) && /^[A-Za-z0-9_\-./]+$/.test(u.slice(MEDIA_BASE.length))) return u;
  if (isGifUrl(u)) return u;   // v1.2.2: GIF's van GIPHY
  return '';
};
// in het gesprek tonen we een nette, snelle versie (max. 1280 px breed); "Origineel openen" geeft het volledige bestand
const thumbUrl = (u) => (CLD_BASE && u.startsWith(CLD_BASE) && !/\.gif$/i.test(u)) ? CLD_BASE + 'c_limit,w_1280,f_auto,q_auto/' + u.slice(CLD_BASE.length) : u;

// bericht met alleen emoji (max. 10, spaties mogen): geeft het aantal, anders 0
const EMOJI_SEG = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u;
const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function emojiOnlyCount(text) {
  const t = String(text || '').trim();
  if (!t || t.length > 120 || !SEGMENTER) return 0;
  let n = 0;
  for (const { segment } of SEGMENTER.segment(t)) {
    if (!segment.trim()) continue;
    if (!EMOJI_SEG.test(segment)) return 0;
    if (++n > 10) return 0;
  }
  return n;
}
// v1.3.4: linkvoorbeelden onder een bericht (zoals Discord), zie js/embed.js. Blijft de chat onderaan staan als hij daar al stond.
function msgEmbeds(m) {
  if (m.noEmbed || m.invite || !m.text || !/https?:\/\/|www\./i.test(m.text) || (m.image && isMediaText(m.text))) return null;
  const el = EMB.block(m.text, richText(m.text), () => { const c = S.chat, list = $('#msgList'); if (c?.stick && list && el && list.contains(el)) list.scrollTop = list.scrollHeight; });
  return el;
}
function msgContent(m, srv) {
  if (m.invite) return inviteCard(m.invite);
  const out = [];
  // v2.1.0 pb171: zoals Discord: eerst de tekst, daaronder de bijlage
  if (m.file) { if (m.text !== FILE_TEXT) out.push(h('div', { class: 'cap top' }, richText(m.text, srv, m))); out.push(fileCard(m.file)); return out; }
  if (m.image) { if (!isMediaText(m.text)) out.push(h('div', { class: 'cap top' }, richText(m.text, srv, m))); out.push(imageEl(m.image, m)); return out; }
  out.push(richText(m.text, srv, m));
  return out;
}

/* --- serveruitnodiging: een kaartje met servericoon, naam en een Join-knop --- */
function inviteCard(iv) {
  if (iv?.cid) return voiceInviteCard(iv);
  const sid = String(iv?.sid || ''), name = String(iv?.name || 'Server');
  const member = S.servers.some(x => x.id === sid);
  const ic = safeImg(iv?.icon);
  const av = ic ? h('span', { class: 'avatar', style: `--s:56px;background:center / cover no-repeat url("${ic}")` }) : avatar(sid, name, 56);
  const btn = h('button', { class: member ? 'ghost sm' : 'glow sm', type: 'button', text: member ? 'Open server' : 'Join',
    onclick: (e) => { e.stopPropagation(); joinServer(sid, e.currentTarget); } });
  return h('div', { class: 'inv' },
    h('small', { class: 'inv-lbl', text: 'Je bent uitgenodigd voor een server' }),
    h('div', { class: 'inv-row' }, av, h('div', { class: 'inv-t' }, h('b', { text: name }), h('small', { text: member ? 'Je zit al in deze server' : 'Klik op Join om lid te worden' })), btn));
}
// v0.20: uitnodiging voor een spraakkanaal: kaartje met een Deelnemen-knop (eerst lid worden van de server als dat nog niet zo is)
function voiceInviteCard(iv) {
  const sid = String(iv.sid || ''), cid = String(iv.cid || ''), name = String(iv.name || 'Server'), cname = String(iv.cname || 'spraak');
  const member = S.servers.some(x => x.id === sid);
  const ic = safeImg(iv.icon);
  const av = ic ? h('span', { class: 'avatar', style: `--s:56px;background:center / cover no-repeat url("${ic}")` }) : avatar(sid, name, 56);
  const btn = h('button', { class: 'glow sm', type: 'button', text: 'Deelnemen',
    onclick: async (e) => {
      e.stopPropagation(); const b = e.currentTarget; b.disabled = true;
      try {
        if (!S.servers.some(x => x.id === sid)) await updateDoc(doc(db, 'servers', sid), { members: arrayUnion(S.me.uid) });
        gotoVoice(sid, cid, true);
      } catch (er) { toast(/permission|not-found/.test(er.code || '') ? 'Deze uitnodiging werkt niet meer.' : fbErr(er)); }
      b.disabled = false;
    } });
  return h('div', { class: 'inv inv-voice' },
    h('small', { class: 'inv-lbl', text: 'Uitnodiging voor een spraakkanaal' }),
    h('div', { class: 'inv-row' }, av, h('div', { class: 'inv-t' }, h('b', { class: 'inv-vn' }, h('span', { class: 'inv-ic', html: VIC.speaker }), cname), h('small', { text: `in ${name}${member ? '' : ' · je wordt lid van de server'}` })), btn));
}
// naar een spraakkanaal (en eventueel meteen meedoen); wacht even tot de kanalenlijst binnen is
function gotoVoice(sid, cid, autoJoin) {
  closeDialog();
  S.tab = 'servers'; S.activeServer = sid; S.activeChannel = cid; syncChannels();
  renderTabs(); renderSidebar(true); showMain();
  if (!autoJoin) return;
  let tries = 0;
  const go = () => {
    const s = serverInfo(sid), ch = s && S.channels[sid] ? chanById(s, cid) : null;
    if (ch && !ch.pending) {
      if (ch.type !== 'voice') return toast('Dit is geen spraakkanaal meer.');
      if (!canSend(s, ch)) return toast('Je mag in dit kanaal niet meedoen.');
      showMain(); VOICE.join(sid, cid, { name: ch.name, sname: s.name, limit: ch.userLimit });
    } else if (++tries < 25) setTimeout(go, 200);
    else toast('Het spraakkanaal kon niet worden geopend.');
  };
  go();
}
function openServerById(sid) {
  closeDialog();
  S.tab = 'servers'; S.activeServer = sid; S.activeChannel = null; syncChannels();
  renderTabs(); renderSidebar(true); showMain();
}
async function joinServer(sid, btn) {
  if (!sid || sid.includes('/')) return;
  if (S.servers.some(x => x.id === sid)) { openServerById(sid); return; }
  if (btn) btn.disabled = true;
  try {
    await updateDoc(doc(db, 'servers', sid), { members: arrayUnion(S.me.uid) });
    toast('Je zit nu in de server.');
    openServerById(sid);
  } catch (e) {
    toast(/permission|not-found/.test(e.code || '') ? 'Deze uitnodiging werkt niet meer: de server bestaat niet meer.' : fbErr(e));
    if (btn) btn.disabled = false;
  }
}
// kaartjes bijwerken zodra je lid bent geworden of de serverlijst verandert
function refreshInvites() {
  const c = S.chat;
  if (!c?.byId || !Object.values(c.byId).some(m => m.invite)) return;
  renderMessages(Object.values(c.byId).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
}
// de uitnodigingsknop in de serverkop: kies vrienden, ze krijgen een kaartje in hun DM
// v2.0.2 pb141: met een zoekveld; wie je het laatst sprak staat bovenaan, wie al in de server zit onderaan
function openInvite(s, vch = null) {
  const sent = new Set(), busy = new Set();
  const when = (f) => S.meta[f.id]?.lastAt?.toMillis?.() || 0;
  const isIn = (f) => s.members.includes(otherId(f));
  const list = h('div', { class: 'fwd-list ivp-list' });
  const search = h('input', { class: 'inp ivp-search', type: 'search', placeholder: 'Zoek een vriend…', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Zoek een vriend', oninput: () => paint() });
  const row = (f) => {
    const uid = otherId(f), n = otherName(f), inSrv = !vch && isIn(f), did = sent.has(f.id), wait = busy.has(f.id);
    const sub = inSrv ? 'Zit al in de server' : did ? 'Uitnodiging verstuurd' : vch && isIn(f) ? 'Zit in de server' : when(f) ? 'Gesproken ' + ivAgo(when(f)) : 'Vriend';
    return h('div', { class: 'item ivp-row' + (inSrv ? ' ivp-in' : '') }, dotted(uid, n, 36), h('span', { class: 'item-text' }, h('b', { text: n }), h('small', { text: sub })),
      h('button', { class: did || inSrv ? 'ghost sm' : 'glow sm', type: 'button', disabled: inSrv || did || wait, text: inSrv ? 'Lid' : did ? 'Verstuurd ✓' : wait ? 'Bezig…' : 'Uitnodigen',
        onclick: async () => {
          busy.add(f.id); paint();
          try { await sendInvite(s, { type: 'dm', id: f.id, cid: null, col: collection(db, 'chats', f.id, 'messages') }, vch); sent.add(f.id); }
          catch (e) { toast(fbErr(e)); }
          busy.delete(f.id); paint();
        } }));
  };
  const head = (t) => h('small', { class: 'ivp-head', text: t });
  function paint() {
    const q = search.value.trim().toLowerCase();
    const all = accepted().filter(f => !q || otherName(f).toLowerCase().includes(q));
    const byRecent = (a, b) => when(b) - when(a) || otherName(a).localeCompare(otherName(b));
    const out = all.filter(f => vch || !isIn(f)), inside = vch ? [] : all.filter(isIn).sort(byRecent);
    const recent = out.filter(when).sort(byRecent), rest = out.filter(f => !when(f)).sort(byRecent);
    const nodes = [];
    if (recent.length) nodes.push(head(q ? 'Gevonden' : 'Recent'), ...recent.map(row));
    if (rest.length) nodes.push(head(recent.length || q ? 'Andere vrienden' : 'Vrienden'), ...rest.map(row));
    if (inside.length) nodes.push(head('Zitten al in de server'), ...inside.map(row));
    if (!nodes.length) nodes.push(h('p', { class: 'hint', text: accepted().length ? `Geen vriend gevonden met "${search.value.trim()}".` : 'Je hebt nog geen vrienden om uit te nodigen. Voeg eerst vrienden toe bij Friends.' }));
    list.replaceChildren(...nodes);
  }
  paint();
  const here = S.chat?.type === 'server' && S.chat.id === s.id ? S.chat : null;
  const ic = safeImg(s.icon);
  const av = ic ? h('span', { class: 'avatar', style: `--s:44px;background:center / cover no-repeat url("${ic}")` }) : avatar(s.id, s.name, 44);
  openDialog(
    h('div', { class: 'ivp-top' }, av, h('div', { class: 'ivp-tt' },
      h('h3', { text: vch ? `Uitnodigen voor 🔊 ${vch.name}` : `Uitnodigen voor ${s.name}` }),
      h('small', { text: vch ? `Spraakkanaal in ${s.name}` : `${s.members.length} ${s.members.length === 1 ? 'lid' : 'leden'}` }))),
    h('p', { class: 'sub', text: vch ? 'Je vriend krijgt een melding en een uitnodigingskaartje in zijn DM’s en kan met één klik meedoen aan het spraakkanaal.' : 'Je vriend krijgt een uitnodigingskaartje met de naam en het icoon van de server en kan er met één klik op Join in.' }),
    accepted().length > 6 ? search : null,
    list,
    h('div', { class: 'dlg-actions' },
      !vch && here && canSend(s, chanById(s, here.cid) || {}) ? h('button', { class: 'ghost', type: 'button', text: 'Kaartje in dit kanaal plaatsen', onclick: async () => { try { await sendInvite(s, here); closeDialog(); } catch (e) { toast(fbErr(e)); } } }) : null,
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Klaar' })));
  if (!IS_MOBILE && search.isConnected) search.focus();
}
const ivAgo = (ts) => { const m = Math.max(0, Math.floor((Date.now() - ts) / 60000)), d = Math.floor(m / 1440);
  return m < 1 ? 'zojuist' : m < 60 ? m + ' min geleden' : m < 1440 ? Math.floor(m / 60) + ' uur geleden' : d === 1 ? 'gisteren' : d < 7 ? d + ' dagen geleden' : 'op ' + new Date(ts).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }); };
// v2.0.2 pb141: een servericoon is een hele afbeelding. Een server van vóór pb141 laat maar 3000 tekens toe in een uitnodiging;
// lukt het daarom niet met icoon, dan sturen we hem zonder (het kaartje toont dan de eerste letter van de server).
async function sendInvite(s, target, vch = null) {
  const text = vch ? `${S.profile?.username || 'Iemand'} nodigt je uit voor spraakkanaal 🔊 ${vch.name} in ${s.name}` : 'Uitnodiging voor server ' + s.name;
  const inv = (icon) => ({ invite: { sid: s.id, name: s.name, ...(icon && safeImg(s.icon) ? { icon: s.icon } : {}), ...(vch ? { cid: vch.id, cname: vch.name } : {}) } });
  try { await sendMessage(text, null, false, target, inv(true)); }
  catch (e) { if (e?.status === 400 && safeImg(s.icon)) await sendMessage(text, null, false, target, inv(false)); else throw e; }
}

/* --- foto's: altijd het originele bestand (scherp), opgeslagen bij Cloudinary, niet in Firestore --- */
function imageEl(im, m = null) {
  const src = safeMedia(im?.url);
  if (!src) return h('i', { class: 'img-bad', text: 'Foto niet beschikbaar' });
  const w = Math.round(+im.w) || 0, hh = Math.round(+im.h) || 0;
  // v0.12: de plek van de foto is al bekend voor hij geladen is (anders groeit de chat nadat je naar onder was gescrold)
  let box = null;
  if (w > 0 && hh > 0) {
    const sc = Math.min(1, 440 / w, 380 / hh);
    box = `width:${Math.round(w * sc)}px;aspect-ratio:${w} / ${hh};height:auto`;
  }
  const img = h('img', { class: 'chat-img' + (isGifUrl(src) ? ' gif' : ''), src: thumbUrl(src), alt: isGifUrl(src) ? 'GIF' : 'Foto', loading: 'lazy', decoding: 'async', width: w > 0 ? w : null, height: hh > 0 ? hh : null, style: box,
    onclick: (e) => { e.stopPropagation(); openLightbox(src, m); } });
  // een foto die pas na het tekenen laadt duwt de berichten omhoog: stond je onderaan, blijf dan onderaan
  const stick = () => { const c = S.chat, list = $('#msgList'); if (c?.stick && list && list.contains(img)) list.scrollTop = list.scrollHeight; };
  img.addEventListener('load', stick); img.addEventListener('error', stick);
  return img;
}
const hiRes = (src) => CLD_BASE && src.startsWith(CLD_BASE) && !/\.gif$/i.test(src) ? CLD_BASE + 'c_limit,w_2560,f_auto,q_auto/' + src.slice(CLD_BASE.length) : src;
// Inzoomen, slepen en doorsturen kan voor iedereen; downloaden is er alleen met Infinitum Prime (knop in de viewer).
function openLightbox(src, m = null) { openViewer(src, m); }
// Cloudinary: fl_attachment laat de browser het originele bestand downloaden (zonder CORS-gedoe)
async function downloadImage(src) {
  const a = h('a', { rel: 'noopener', download: 'infinitum-foto' });
  const click = () => { document.body.append(a); a.click(); a.remove(); };
  if (CLD_BASE && src.startsWith(CLD_BASE)) { a.href = CLD_BASE + 'fl_attachment/' + src.slice(CLD_BASE.length); click(); return; }
  try {
    const r = await fetch(src); if (!r.ok) throw 0;
    const b = await r.blob(), ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[b.type] || 'jpg';
    a.href = URL.createObjectURL(b); a.download = 'infinitum-foto.' + ext; click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch { window.open(src, '_blank', 'noopener'); }
}
function openViewer(src, m) {
  const MAXZ = 8;
  const img = h('img', { class: 'lbx-img', src: hiRes(src), alt: 'Foto', draggable: 'false' });
  const stage = h('div', { class: 'lbx-stage' }, img);
  const label = h('span', { class: 'lbx-z', text: '100%' });
  let z = 1, x = 0, y = 0;
  const apply = () => {
    // de foto mag niet helemaal uit beeld geschoven worden
    const sw = stage.clientWidth, sh = stage.clientHeight, nw = img.naturalWidth || sw, nh = img.naturalHeight || sh;
    const fit = Math.min(sw / nw, sh / nh), dw = nw * fit * z, dh = nh * fit * z;
    const mx = Math.max(0, (dw - sw) / 2), my = Math.max(0, (dh - sh) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
    img.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    label.textContent = Math.round(z * 100) + '%';
    stage.classList.toggle('zoomed', z > 1.01);
  };
  // zoom rond een punt (cx, cy = afstand tot het midden van het venster), zodat de plek onder je muis/vingers blijft staan
  const zoomAt = (nz, cx = 0, cy = 0) => {
    nz = Math.min(MAXZ, Math.max(1, nz));
    const k = nz / z; x = cx - (cx - x) * k; y = cy - (cy - y) * k; z = nz;
    if (z === 1) { x = 0; y = 0; }
    apply();
  };
  const rel = (e) => { const r = zrect(stage); return [zp(e.clientX) - r.left - r.width / 2, zp(e.clientY) - r.top - r.height / 2]; };   // app-pixels
  stage.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = rel(e); zoomAt(z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), cx, cy); }, { passive: false });
  stage.addEventListener('dblclick', e => { const [cx, cy] = rel(e); z > 1.01 ? zoomAt(1) : zoomAt(2.5, cx, cy); });
  // slepen (1 vinger/muis) en knijpen (2 vingers)
  const ptrs = new Map(); let pinch = null;
  stage.addEventListener('pointerdown', e => { stage.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, [zp(e.clientX), zp(e.clientY)]); if (ptrs.size === 2) pinch = null; stage.classList.add('grabbing'); });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const ex = zp(e.clientX), ey = zp(e.clientY), [px, py] = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [ex, ey]);
    if (ptrs.size === 1) { if (z > 1.01) { x += ex - px; y += ey - py; apply(); } return; }
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = zrect(stage);
      const cx = (a[0] + b[0]) / 2 - r.left - r.width / 2, cy = (a[1] + b[1]) / 2 - r.top - r.height / 2;
      if (pinch) { zoomAt(z * d / pinch.d, cx, cy); x += cx - pinch.cx; y += cy - pinch.cy; apply(); }
      pinch = { d, cx, cy };
    }
  });
  const up = e => { ptrs.delete(e.pointerId); pinch = null; if (!ptrs.size) stage.classList.remove('grabbing'); };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  img.addEventListener('load', apply);

  const btn = (ic, title, fn) => h('button', { class: 'icon-btn', type: 'button', html: ic, title, 'aria-label': title, onclick: fn });
  const canFwd = !!m && !m.invite && !!m.id && !!S.chat;
  const bar = h('div', { class: 'lbx-bar' },
    btn(I.zoomOut, 'Uitzoomen (-)', () => zoomAt(z / 1.5)), label, btn(I.zoomIn, 'Inzoomen (+)', () => zoomAt(z * 1.5)),
    h('button', { class: 'ghost sm', type: 'button', text: 'Passend', onclick: () => zoomAt(1) }),
    h('span', { class: 'grow' }),
    btn(I.download, tierAtLeast('prime') ? 'Downloaden' : 'Downloaden (Prime)', () => tierAtLeast('prime') ? downloadImage(src) : askUpgrade('prime', 'Foto’s downloaden')),
    canFwd ? btn(I.fwd, 'Doorsturen', () => openForward(m)) : null,
    h('button', { class: 'ghost sm', type: 'button', onclick: closeDialog, text: 'Sluiten' }));
  openDialog(stage, bar);
  dlg.classList.add('lightbox', 'lbx');
  const key = (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(z * 1.5); }
    else if (e.key === '-') { e.preventDefault(); zoomAt(z / 1.5); }
    else if (e.key === '0') { e.preventDefault(); zoomAt(1); }
  };
  dlg.addEventListener('keydown', key);
  dlg.addEventListener('close', () => dlg.removeEventListener('keydown', key), { once: true });
}
async function prepareImage(file) {
  let bmp = null;
  try { bmp = await createImageBitmap(file); } catch {}
  if (!bmp) throw new Error('Dit bestand kan ik niet als afbeelding lezen.');
  const okType = /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  if (okType && file.size <= MAX_UP) { const r = { blob: file, type: file.type, w: bmp.width, h: bmp.height }; bmp.close?.(); return r; }
  // te groot of een ander formaat (bijv. HEIC): omzetten naar JPEG met zo min mogelijk kwaliteitsverlies
  let scale = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
  for (const q of [0.95, 0.9, 0.85, 0.8, 0.75]) {
    const w = Math.max(1, Math.round(bmp.width * scale)), hh = Math.max(1, Math.round(bmp.height * scale));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
    cv.getContext('2d').drawImage(bmp, 0, 0, w, hh);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= MAX_UP) { bmp.close?.(); return { blob, type: 'image/jpeg', w, h: hh }; }
    scale *= 0.85;
  }
  bmp.close?.();
  throw new Error('Deze foto is te groot (max. 10 MB).');
}
async function uploadMedia(blob, type) {
  if (!CLOUDINARY_CLOUD || !CLOUDINARY_PRESET) throw new Error('Foto’s versturen is nog niet ingesteld (CLOUDINARY_CLOUD en CLOUDINARY_PRESET in js/firebase.js).');
  if (!auth.currentUser) throw new Error('Je bent niet ingelogd.');
  const fd = new FormData();
  fd.append('file', blob, 'foto.' + ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[type] || 'jpg'));
  fd.append('upload_preset', CLOUDINARY_PRESET);
  let r;
  try { r = await fetch('https://api.cloudinary.com/v1_1/' + encodeURIComponent(CLOUDINARY_CLOUD) + '/image/upload', { method: 'POST', body: fd }); }
  catch { throw new Error('Geen verbinding met de uploadserver.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.secure_url) throw new Error(j?.error?.message ? 'Uploaden mislukt: ' + j.error.message : 'Uploaden mislukt.');
  if (!safeMedia(j.secure_url)) throw new Error('De uploadserver gaf een onverwacht adres terug.');
  return j.secure_url;
}
function openPhotoSend(file) {
  const c = S.chat; if (!c) return;
  if ($('#msgInput')?.disabled) { toast('Je mag hier geen berichten sturen.'); return; }
  if (!/^image\//.test(file.type || '')) { toast('Kies een afbeelding (jpg, png, webp of gif).'); return; }
  const url = URL.createObjectURL(file);
  const cap = h('input', { class: 'inp', maxlength: 500, placeholder: 'Bijschrift (optioneel)' });
  const err = h('p', { class: 'err' });
  const send = h('button', { class: 'glow', type: 'button', text: 'Versturen' });
  const close = () => { URL.revokeObjectURL(url); closeDialog(); };
  const go = async () => {
    send.disabled = true; send.textContent = 'Uploaden…'; err.textContent = '';
    try {
      const p = await prepareImage(file);
      const link = await uploadMedia(p.blob, p.type);
      const reply = c.replyTo; c.replyTo = null; paintCompose();
      await sendMessage(cap.value.trim() || IMG_TEXT, reply, false, c, { image: { url: link, w: p.w, h: p.h } });
      close();
    } catch (e) { err.textContent = e.message || fbErr(e); send.disabled = false; send.textContent = 'Versturen'; }
  };
  send.onclick = go;
  cap.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  openDialog(h('h3', { text: 'Foto versturen' }), h('img', { class: 'lb-prev', src: url, alt: 'Voorbeeld' }), cap, err,
    h('p', { class: 'hint', text: 'De foto wordt in originele kwaliteit verstuurd.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: close, text: 'Annuleren' }), send));
  cap.focus();
}

/* =====================  v2.1.0 pb170: bestanden versturen  =====================
   Vanaf Infinitum+ (10 MB), Prime 20 MB, moderators 100 MB (en iets meer mag: tot 110 MB). Het bestand gaat naar PocketBase (POST /api/chat-file),
   daarna een gewoon bericht met file: { id }; de server vult naam, grootte, verloopdatum en adres in. Na 3 dagen is het bestand weg. */
const FILE_TEXT = '📎 Bestand';
const FILE_ICON = svg('<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>');
const FILE_WARN = svg('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>');
const FMB = 1024 * 1024;
const fileLimit = () => isMod() ? 110 * FMB : tierAtLeast('prime') ? 20 * FMB : tierAtLeast('plus') ? 10 * FMB : 0;
const fileLimitText = () => isMod() ? '100 MB' : tierAtLeast('prime') ? '20 MB' : '10 MB';
const RISKY_EXT = /\.(exe|msi|msp|bat|cmd|com|scr|pif|cpl|ps1|psm1|psd1|vb|vbs|vbe|js|jse|mjs|wsf|wsh|wsc|hta|jar|apk|xapk|aab|ipa|appx|appxbundle|msix|msixbundle|sh|bash|zsh|csh|command|tool|app|dmg|pkg|mpkg|deb|rpm|run|bin|elf|out|lnk|url|scf|inf|reg|iso|img|vhd|vhdx|docm|dotm|xlsm|xltm|xlam|pptm|potm|ppam|html?|xhtml|mht|mhtml|svg|dll|sys|drv|ocx|py|pyw|pyc|rb|pl|php|lua|ahk|au3|gadget|application|msc|chm)$/i;   // zelfde lijst als de server (lib/files170.js)
const fmtBytes = (n) => { n = +n || 0; return n >= FMB ? (n / FMB).toFixed(n >= 10 * FMB ? 0 : 1).replace('.', ',') + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' kB' : n + ' bytes'; };
const fileExpired = (f) => !!f?.removed || !(+f?.exp > Date.now());
const fileUrl = (f) => (PB_BASE && typeof f?.path === 'string' && /^\/api\/files\/chatFiles\/[A-Za-z0-9]{5,40}\/[A-Za-z0-9_.-]{1,250}$/.test(f.path)) ? PB_BASE.replace(/\/$/, '') + f.path : '';
const fileLeft = (f) => { const ms = (+f?.exp || 0) - Date.now(), hrs = Math.ceil(ms / 36e5); if (ms > 5 * 365 * 864e5) return 'blijft bewaard'; return hrs > 36 ? 'nog ' + Math.ceil(hrs / 24) + ' dagen' : hrs > 1 ? 'nog ' + hrs + ' uur' : 'nog even'; };
function pickAnyFile() {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.onchange = () => res(inp.files[0] || null);
    inp.addEventListener('cancel', () => res(null));
    inp.click();
  });
}
const DL_BUSY = new Set();
function downloadChatFile(f) {
  const u = fileUrl(f); if (!u) return;
  // v2.1.0 pb172: PocketBase zet een willekeurige code achter de bestandsnaam. Daarom halen we het bestand zelf op
  // en slaan het op onder de oorspronkelijke naam. Lukt ophalen niet, dan gewoon via de link (met de naam van PocketBase).
  const name = String(f.name || 'bestand').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(0, 200) || 'bestand';
  const save = (href) => { const a = h('a', { href, download: name, rel: 'noopener' }); document.body.append(a); a.click(); a.remove(); };
  const go = async () => {
    if (DL_BUSY.has(u)) return;
    DL_BUSY.add(u);
    const slow = setTimeout(() => toast('“' + name + '” wordt gedownload…'), 600);
    try {
      const r = await fetch(u, { mode: 'cors', credentials: 'omit' });
      if (!r.ok) throw new Error('status ' + r.status);
      const url = URL.createObjectURL(await r.blob());
      save(url); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      console.warn('[bestand] zelf ophalen mislukt, via de link:', e);
      const a = h('a', { href: u + '?download=1', download: name, rel: 'noopener', target: '_blank' }); document.body.append(a); a.click(); a.remove();
    } finally { clearTimeout(slow); DL_BUSY.delete(u); }
  };
  if (!f.risky) { go(); return; }
  openDialog(h('h3', { text: 'Pas op met dit bestand' }),
    h('p', { class: 'sub', text: '“' + String(f.name || 'bestand') + '” is een soort bestand dat je computer of telefoon kan besmetten (bijvoorbeeld een programma of script). Open het alleen als je de afzender vertrouwt en weet wat het is.' }),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow danger', type: 'button', onclick: () => { closeDialog(); go(); }, text: 'Toch downloaden' })));
}
// v2.1.0 pb173: audio en video uit een bestand meteen in de chat afspelen (zonder downloaden)
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|weba)$/i, VIDEO_EXT = /\.(mp4|m4v|webm|mov|ogv)$/i;
const PLAY_I = svg('<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>'), PAUSE_I = svg('<path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor" stroke="none"/>');
const fmtDur = (t) => { t = Math.max(0, Math.floor(+t || 0)); const m = Math.floor(t / 60), s = t % 60; return m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + String(s).padStart(2, '0') : m + ':' + String(s).padStart(2, '0'); };
// er speelt er steeds maar één tegelijk
function soloPlay(el) { document.querySelectorAll('.fc-media audio, .fc-media video').forEach(x => { if (x !== el && !x.paused) x.pause(); }); }
function audioPlayer(src, name) {
  const au = h('audio', { preload: 'metadata', src });
  const btn = h('button', { class: 'fa-play', type: 'button', html: PLAY_I, title: 'Afspelen', 'aria-label': 'Afspelen: ' + name });
  const fill = h('i'), knob = h('b'), bar = h('div', { class: 'fa-bar', role: 'slider', tabindex: 0, 'aria-label': 'Positie', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, fill, knob);
  const time = h('small', { class: 'fa-time', text: '0:00' });
  const paint = () => {
    const d = au.duration, pct = isFinite(d) && d > 0 ? au.currentTime / d * 100 : 0;
    fill.style.width = pct + '%'; knob.style.left = pct + '%'; bar.setAttribute('aria-valuenow', Math.round(pct));
    time.textContent = (au.currentTime > 0 || !au.paused ? fmtDur(au.currentTime) + ' / ' : '') + (isFinite(d) ? fmtDur(d) : '0:00');
  };
  const set = (pl) => { btn.innerHTML = pl ? PAUSE_I : PLAY_I; btn.title = pl ? 'Pauzeren' : 'Afspelen'; btn.setAttribute('aria-label', (pl ? 'Pauzeren: ' : 'Afspelen: ') + name); wrap.classList.toggle('on', pl); };
  btn.onclick = (e) => { e.stopPropagation(); if (au.paused) { soloPlay(au); au.play().catch(() => toast('Dit geluidsbestand kan je browser niet afspelen. Download het om te luisteren.')); } else au.pause(); };
  const seek = (e) => { const r = bar.getBoundingClientRect(), d = au.duration; if (!isFinite(d) || !r.width) return; au.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * d; paint(); };
  bar.addEventListener('pointerdown', (e) => { e.stopPropagation(); seek(e); bar.setPointerCapture(e.pointerId); const mv = (ev) => seek(ev), up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); }; bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); });
  bar.addEventListener('keydown', (e) => { if (!isFinite(au.duration)) return; if (e.key === 'ArrowRight') { au.currentTime = Math.min(au.duration, au.currentTime + 5); e.preventDefault(); } else if (e.key === 'ArrowLeft') { au.currentTime = Math.max(0, au.currentTime - 5); e.preventDefault(); } paint(); });
  au.addEventListener('timeupdate', paint); au.addEventListener('loadedmetadata', paint); au.addEventListener('durationchange', paint);
  au.addEventListener('play', () => set(true)); au.addEventListener('pause', () => set(false)); au.addEventListener('ended', () => { set(false); au.currentTime = 0; paint(); });
  au.addEventListener('error', () => { wrap.classList.add('bad'); time.textContent = 'Kan niet afspelen'; });
  const wrap = h('div', { class: 'fc-media fc-audio', onclick: (e) => e.stopPropagation() }, au, btn, bar, time, fileVolume(au));
  return wrap;
}
/* v2.1.6: volume bij een geluidsbestand. Een luidsprekertje met erboven een verticale schuif: met een muis verschijnt hij als je erover gaat
   (klikken = geluid aan/uit), op een telefoon tik je op het luidsprekertje. Het volume geldt voor alle geluidsbestanden en wordt onthouden. */
const FA_VOL = 'inf.fileVol';
const faVolGet = () => { const v = parseFloat(localStorage.getItem(FA_VOL)); return isFinite(v) ? Math.min(1, Math.max(0, v)) : 1; };
function fileVolume(au) {
  au.volume = faVolGet();
  const fill = h('i'), knob = h('b');
  const bar = h('div', { class: 'fa-vbar', role: 'slider', tabindex: 0, 'aria-label': 'Volume', 'aria-orientation': 'vertical', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill, knob);
  const btn = h('button', { class: 'fa-vb', type: 'button' });
  const box = h('div', { class: 'fa-vol' }, btn, h('div', { class: 'fa-vpop' }, bar));
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const paint = () => {
    const v = au.muted ? 0 : au.volume, pct = Math.round(v * 100);
    fill.style.height = pct + '%'; knob.style.bottom = pct + '%'; bar.setAttribute('aria-valuenow', pct);
    btn.innerHTML = v === 0 ? VIC.volumeOff : VIC.volume;
    const t = hover ? (v === 0 ? 'Geluid aan' : 'Dempen') + ' (volume ' + pct + '%)' : 'Volume (' + pct + '%)';
    btn.title = t; btn.setAttribute('aria-label', t);
  };
  const setVol = (v) => { v = Math.min(1, Math.max(0, Math.round(v * 100) / 100)); au.volume = v; au.muted = false; try { localStorage.setItem(FA_VOL, String(v)); } catch { /* privé-venster */ }
    for (const el of PLAYERS.values()) { const a = el.querySelector('audio'); if (a && a !== au) a.volume = v; }   // de andere geluidsbestanden ook
    paint(); };
  const fromY = (e) => { const r = bar.getBoundingClientRect(); if (r.height) setVol((r.bottom - e.clientY) / r.height); };
  bar.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault(); fromY(e); bar.setPointerCapture(e.pointerId);
    const mv = (ev) => fromY(ev), up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
    bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  });
  bar.addEventListener('keydown', (e) => {
    const d = { ArrowUp: .1, ArrowRight: .1, ArrowDown: -.1, ArrowLeft: -.1 }[e.key];
    if (d) { e.preventDefault(); setVol((au.muted ? 0 : au.volume) + d); }
  });
  // telefoon: tikken opent/sluit de schuif; tikken ergens anders sluit hem
  const outside = (e) => { if (!box.contains(e.target)) { box.classList.remove('open'); document.removeEventListener('pointerdown', outside, true); } };
  btn.onclick = (e) => {
    e.stopPropagation();
    if (hover) { if (au.muted || au.volume === 0) { au.muted = false; if (au.volume === 0) setVol(faVolGet() || .5); } else au.muted = true; paint(); return; }
    const on = box.classList.toggle('open');
    if (on) document.addEventListener('pointerdown', outside, true); else document.removeEventListener('pointerdown', outside, true);
  };
  au.addEventListener('volumechange', paint);
  paint();
  return box;
}
function videoPlayer(src) {
  const v = h('video', { controls: true, preload: 'metadata', playsinline: true, src: src + '#t=0.1' });
  v.addEventListener('play', () => soloPlay(v));
  v.addEventListener('error', () => { wrap.replaceChildren(h('small', { class: 'fa-time', text: 'Deze video kan je browser niet afspelen. Download hem om te kijken.' })); });
  const wrap = h('div', { class: 'fc-media fc-video', onclick: (e) => e.stopPropagation() }, v);
  return wrap;
}
function fileCard(f) {
  const card = fileCardBase(f);
  const name = String(f?.name || ''), u = f?.id && !fileExpired(f) ? fileUrl(f) : '';
  if (!u || f.risky) return card;
  const kind = AUDIO_EXT.test(name) ? 'a' : VIDEO_EXT.test(name) ? 'v' : '';
  if (!kind) return card;
  // de chat tekent de berichten bij elke wijziging opnieuw: dezelfde speler hergebruiken, zodat afspelen gewoon doorloopt
  const key = kind + ':' + u;
  let pl = PLAYERS.get(key);
  if (!pl) {
    pl = kind === 'a' ? audioPlayer(u, name) : videoPlayer(u);
    PLAYERS.set(key, pl);
    if (PLAYERS.size > 60) for (const [k, el] of PLAYERS) { if (PLAYERS.size <= 60) break; const m = el.querySelector('audio, video'); if (el.isConnected || (m && !m.paused)) continue; PLAYERS.delete(k); }
  }
  card.classList.add('has-player'); card.append(pl);
  return card;
}
const PLAYERS = new Map();
function fileCardBase(f) {
  const name = String(f?.name || 'bestand').slice(0, 200), gone = fileExpired(f) || !fileUrl(f);
  const ext = (name.match(/\.([A-Za-z0-9]{1,6})$/) || [])[1] || '';
  return h('div', { class: 'file-card' + (gone ? ' gone' : '') + (f?.risky ? ' risky' : '') },
    h('span', { class: 'fc-ic', html: f?.risky ? FILE_WARN : FILE_ICON }, ext ? h('small', { text: ext.toUpperCase() }) : null),
    h('div', { class: 'fc-txt' },
      h('b', { text: name, title: name }),
      h('small', { text: f?.removed ? 'Verwijderd door een moderator' : gone ? 'Bestand verlopen' : fmtBytes(f.size) + ' · ' + fileLeft(f) + (f.risky ? ' · kan gevaarlijk zijn' : '') })),
    gone ? null : h('button', { class: 'icon-btn fc-dl', type: 'button', title: 'Downloaden', 'aria-label': 'Downloaden: ' + name, html: I.download, onclick: (e) => { e.stopPropagation(); downloadChatFile(f); } }));
}
function openFileSend(file) {
  const c = S.chat; if (!c) return;
  if ($('#msgInput')?.disabled) { toast('Je mag hier geen berichten sturen.'); return; }
  const max = fileLimit(), tooBig = file.size > max, risky = RISKY_EXT.test(file.name || '');
  const cap = h('input', { class: 'inp', maxlength: 500, placeholder: 'Bericht erbij (optioneel)' });
  const err = h('p', { class: 'err', text: tooBig ? 'Dit bestand is ' + fmtBytes(file.size) + '. Je mag hooguit ' + fileLimitText() + ' versturen' + (isMod() ? '.' : tierAtLeast('prime') ? '.' : ' (Prime: 20 MB).') : file.size === 0 ? 'Dit bestand is leeg.' : '' });
  const bar = h('i'), prog = h('div', { class: 'fs-prog', hidden: true }, bar);
  const send = h('button', { class: 'glow', type: 'button', text: 'Versturen', disabled: tooBig || file.size === 0 });
  let up = null;
  const close = () => { if (up) up.abort(); closeDialog(); };
  const go = async () => {
    if (send.disabled) return;
    send.disabled = true; send.textContent = 'Uploaden…'; err.textContent = ''; prog.hidden = false; bar.style.width = '0%';
    try {
      const fd = new FormData();
      fd.append('scope', c.type === 'dm' ? 'dm' : 'chan');
      fd.append('ref', c.type === 'dm' ? c.id : c.id + '_' + (c.cid || GENERAL));
      fd.append('file', file, file.name || 'bestand');
      up = pbUpload('/api/chat-file', fd, (p) => { bar.style.width = Math.round(p * 100) + '%'; });
      const j = await up.promise; up = null;
      send.textContent = 'Versturen…';
      const reply = c.replyTo; c.replyTo = null; paintCompose();
      await sendMessage(cap.value.trim() || FILE_TEXT, reply, false, c, { file: { id: String(j.id), name: String(j.name || ''), size: +j.size || 0, risky: !!j.risky, exp: +j.exp || 0, path: String(j.path || '') } });
      closeDialog();
    } catch (e) {
      up = null; if (e?.aborted) return;
      err.textContent = e.message || fbErr(e); send.disabled = false; send.textContent = 'Opnieuw proberen'; prog.hidden = true;
    }
  };
  send.onclick = go;
  cap.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  const preview = fileCard({ name: file.name, size: file.size, exp: Date.now() + 3 * 864e5, risky, path: '/api/files/chatFiles/voorbeeld/x' });
  preview.querySelector('.fc-dl')?.remove();
  openDialog(h('h3', { text: 'Bestand versturen' }), preview, cap, prog, err,
    h('p', { class: 'hint', text: 'Het bestand blijft 3 dagen staan en wordt daarna automatisch verwijderd. Jij mag tot ' + fileLimitText() + ' versturen.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: close, text: 'Annuleren' }), send));
  cap.focus();
}

/* =====================  v2.1.0 pb171: bijlagen zoals Discord  =====================
   Sleep, plak (Ctrl+V) of kies via het plusje foto's en bestanden: ze komen als bijlagen boven de typbalk (met voorbeeld en een kruisje).
   Bij versturen gaat elke bijlage als eigen bericht (de server kent één foto of bestand per bericht); je tekst staat bij de eerste.
   Foto's gaan zoals altijd naar Cloudinary (voor iedereen), andere bestanden naar PocketBase (vanaf Infinitum+, zie hierboven). */
const ATT_MAX = 10;
const isImgFile = (f) => /^image\/(jpeg|png|webp|gif|heic|heif|avif|bmp)$/i.test(f?.type || '');
function pickFiles(accept) {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.multiple = true; if (accept) inp.accept = accept;
    inp.onchange = () => res([...(inp.files || [])]);
    inp.addEventListener('cancel', () => res([]));
    inp.click();
  });
}
function addAttachments(files) {
  const c = S.chat, ta = $('#msgInput');
  if (!c || !ta) return;
  if (ta.disabled) { toast('Je mag hier geen berichten sturen.'); return; }
  if (c.editing) { toast('Je bewerkt een bericht. Rond dat eerst af.'); return; }
  c.att = c.att || [];
  let upsell = false, big = [], full = false;
  for (const f of files) {
    if (!f) continue;
    if (c.att.length >= ATT_MAX) { full = true; break; }
    const img = isImgFile(f);
    if (!img) {
      if (fileLimit() <= 0) { upsell = true; continue; }
      if (f.size > fileLimit()) { big.push(f.name || 'bestand'); continue; }
      if (!f.size) { toast('“' + (f.name || 'bestand') + '” is leeg.'); continue; }
    }
    c.att.push({ id: Math.random().toString(36).slice(2), file: f, img, url: img ? URL.createObjectURL(f) : '', risky: !img && RISKY_EXT.test(f.name || ''), p: -1 });
  }
  if (big.length) toast((big.length === 1 ? '“' + big[0] + '” is' : big.length + ' bestanden zijn') + ' te groot (hooguit ' + fileLimitText() + ').');
  if (full) toast('Hooguit ' + ATT_MAX + ' bijlagen tegelijk.');
  if (upsell) askUpgrade('plus', 'Bestanden versturen');
  paintAtt();
  ta.focus({ preventScroll: true });
}
function dropAtt(c, id) {
  const i = (c.att || []).findIndex(a => a.id === id); if (i < 0) return;
  const [a] = c.att.splice(i, 1); if (a.url) URL.revokeObjectURL(a.url);
  if (S.chat === c) paintAtt();
}
function paintAtt() {
  const tray = $('#attTray'), c = S.chat;
  if (!tray || !c) return;
  const list = c.att || [];
  tray.hidden = !list.length;
  tray.replaceChildren(...list.map(a => {
    const name = a.file.name || (a.img ? 'afbeelding' : 'bestand'), ext = (name.match(/\.([A-Za-z0-9]{1,6})$/) || [])[1] || '';
    const busy = a.p >= 0;
    return h('div', { class: 'att-it' + (a.img ? ' img' : '') + (a.risky ? ' risky' : '') + (busy ? ' busy' : ''), title: name },
      a.img ? h('img', { src: a.url, alt: name }) : h('span', { class: 'att-ic', html: a.risky ? FILE_WARN : FILE_ICON }, ext ? h('small', { text: ext.toUpperCase() }) : null),
      h('span', { class: 'att-n', text: name }),
      h('small', { class: 'att-s', text: busy ? (a.p >= 1 ? 'Versturen…' : Math.round(a.p * 100) + '%') : fmtBytes(a.file.size) }),
      busy ? h('i', { class: 'att-bar', style: 'width:' + Math.round(Math.max(.03, a.p) * 100) + '%' }) : null,
      busy ? null : h('button', { class: 'att-x', type: 'button', title: 'Weghalen', 'aria-label': 'Bijlage weghalen: ' + name, html: I.x, onclick: () => dropAtt(c, a.id) }));
  }));
}
async function sendAttachments(c, ta) {
  if (c.attBusy) return;
  c.attBusy = true;
  let text = ta.value.trim();
  if (text && hasShortcode(text)) { try { await loadEmoji(); text = replaceShortcodes(text); } catch { /* laat zo */ } }
  const reply = c.replyTo, noEmb = !!c.embOff;
  ta.value = ''; ta.style.height = 'auto'; c.replyTo = null; paintCompose();
  let first = true;
  try {
    for (const a of [...c.att]) {
      a.p = 0; if (S.chat === c) paintAtt();
      const tick = (p) => { a.p = p; if (S.chat === c) paintAtt(); };
      const cap = first ? text : '';
      if (a.img) {
        const pi = await prepareImage(a.file); tick(.5);
        const link = await uploadMedia(pi.blob, pi.type); tick(1);
        await sendMessage(cap || IMG_TEXT, first ? reply : null, false, c, { image: { url: link, w: pi.w, h: pi.h } }, first && noEmb);
      } else {
        const fd = new FormData();
        fd.append('scope', c.type === 'dm' ? 'dm' : 'chan');
        fd.append('ref', c.type === 'dm' ? c.id : c.id + '_' + (c.cid || GENERAL));
        fd.append('file', a.file, a.file.name || 'bestand');
        a.up = pbUpload('/api/chat-file', fd, tick);
        const j = await a.up.promise; a.up = null; tick(1);
        await sendMessage(cap || FILE_TEXT, first ? reply : null, false, c, { file: { id: String(j.id), name: String(j.name || ''), size: +j.size || 0, risky: !!j.risky, exp: +j.exp || 0, path: String(j.path || '') } }, first && noEmb);
      }
      first = false;
      dropAtt(c, a.id);
    }
  } catch (e) {
    for (const a of c.att || []) a.p = -1;
    if (first && S.chat === c) { if (!ta.value) ta.value = text; c.replyTo = reply; c.embOff = noEmb; paintCompose(); }   // er is nog niets verstuurd: tekst terug
    if (S.chat === c) paintAtt();
    if (!e?.aborted) toast(e?.message || fbErr(e));
  } finally { c.attBusy = false; }
}
// slepen naar het gesprek: een laag "Loslaten om te uploaden" over de chat (één keer aanzetten, #main blijft bestaan)
function chatDropZone() {
  const main = $('#main'); if (!main || main.dataset.dropOn) return;
  main.dataset.dropOn = '1';
  const ok = (e) => !!S.chat && !!$('#msgInput') && [...(e.dataTransfer?.types || [])].includes('Files');
  let depth = 0;
  const ov = () => main.querySelector(':scope > .drop-ov') || main.appendChild(h('div', { class: 'drop-ov' }, h('div', { class: 'drop-card' },
    h('span', { html: FILE_ICON }), h('b', { text: 'Loslaten om te uploaden' }),
    h('small', { text: fileLimit() > 0 ? 'Foto’s en bestanden (tot ' + fileLimitText() + ')' : 'Foto’s (bestanden kan vanaf Infinitum+)' }))));
  const hide = () => { depth = 0; main.querySelector(':scope > .drop-ov')?.remove(); };
  main.addEventListener('dragenter', e => { if (!ok(e)) return; e.preventDefault(); depth++; ov(); });
  main.addEventListener('dragover', e => { if (!ok(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  main.addEventListener('dragleave', e => { if (!ok(e)) return; if (--depth <= 0) hide(); });
  main.addEventListener('drop', e => { if (!ok(e)) return; e.preventDefault(); hide(); addAttachments([...(e.dataTransfer.files || [])]); });
}

function openForward(m) {
  const text = String(m.text || '');
  // v0.14: foto's doorsturen (voor iedereen): alleen het adres wordt gekopieerd, het bestand zelf blijft één keer bij Cloudinary staan
  const extra = m.image && safeMedia(m.image.url) ? { image: { url: m.image.url, w: Math.round(+m.image.w) || 0, h: Math.round(+m.image.h) || 0 } } : null;
  const rows = [];
  const send = async (type, id, name) => {
    let cid = null;
    if (type === 'server') { cid = sendableChannel(serverInfo(id)); if (!cid) { toast('Je mag in deze server nergens berichten sturen.'); return; } }
    const col = type === 'dm' ? collection(db, 'chats', id, 'messages') : chanMsgCol(id, cid);
    try { await sendMessage(text, null, true, { type, id, cid, col }, extra); closeDialog(); toast('Doorgestuurd naar ' + name + '.'); }
    catch (e) { toast(fbErr(e)); }
  };
  for (const f of accepted()) {
    const n = otherName(f);
    rows.push(h('button', { class: 'item', type: 'button', onclick: () => send('dm', f.id, n) },
      dotted(otherId(f), n, 36), h('span', { class: 'item-text' }, h('b', { text: n }), h('small', { text: 'Direct bericht' }))));
  }
  for (const sv of [...S.servers].sort((a, b) => a.name.localeCompare(b.name))) {
    rows.push(h('button', { class: 'item', type: 'button', onclick: () => send('server', sv.id, sv.name) },
      avatar(sv.id, sv.name, 36), h('span', { class: 'item-text' }, h('b', { text: sv.name }), h('small', { text: 'Server' }))));
  }
  openDialog(
    h('h3', { text: 'Bericht doorsturen' }),
    extra ? h('img', { class: 'lb-prev', src: thumbUrl(extra.image.url), alt: 'Foto' }) : h('p', { class: 'sub', text: snippet(text, 120) }),
    extra && !isMediaText(text) ? h('p', { class: 'sub', text: snippet(text, 120) }) : null,
    h('div', { class: 'fwd-list' }, rows.length ? rows : h('p', { class: 'hint', text: 'Je hebt nog geen chats om naar door te sturen.' })),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' })));
}

async function deleteMessage(id) {
  try { await deleteDoc(doc(S.chat.col, id)); } catch (e) { toast(fbErr(e)); }
}

/* =====================  reageren, bewerken en het rechtermuisknop-menu  ===================== */
// Reageren = een bericht citeren (opgeslagen als `replyTo` in het nieuwe bericht). Bewerken kan alleen bij je eigen berichten
// (`text` + `editedAt`). Rechtermuisknop op een bericht: Reageren (alle berichten), Bewerken + Verwijderen (alleen van jou).
const snippet = (t, n = 100) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };

function paintCompose() {
  const bar = $('#cbar'), c = S.chat;
  if (!bar || !c) return;
  const x = h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': 'Annuleren', onclick: cancelCompose });
  if (c.editing) {
    bar.replaceChildren(h('span', { class: 'cbar-ic', html: I.pencil }),
      h('span', { class: 'cbar-t' }, h('b', { text: 'Bericht bewerken' }), h('small', { text: 'Enter = opslaan · Esc = annuleren' })), x);
  } else if (c.replyTo) {
    bar.replaceChildren(h('span', { class: 'cbar-ic', html: I.reply }),
      h('span', { class: 'cbar-t' }, h('b', { text: 'Reageren op ' + c.replyTo.name }), h('small', { text: c.replyTo.text })), x);
  } else bar.replaceChildren();
  bar.hidden = !(c.editing || c.replyTo);
  paintEmbPre();
}
/* v2.1.2: het linkvoorbeeld al vóór het versturen, boven de typbalk (net als bijlagen). Met het kruisje gaat het bericht zonder voorbeeld
   (noEmbed, zie pb175); dat geldt tot het bericht weg is of er geen link meer in staat. Alleen in PocketBase-modus (daar bestaat noEmbed). */
let embPreT = 0;
function paintEmbPre() {
  clearTimeout(embPreT);
  const box = $('#embPre'), ta = $('#msgInput'), c = S.chat;
  if (!box || !ta || !c) return;
  const text = ta.value.trim();
  const links = BACKEND === 'pocketbase' && !c.editing && text && /https?:\/\/|www\./i.test(text) ? EMB.linksOf(text, richText(text)) : [];
  if (!links.length) c.embOff = false;
  if (!links.length || c.embOff) { box.hidden = true; box.replaceChildren(); box._key = ''; return; }
  const key = links.join(' ');
  if (box._key === key) return;   // zelfde links: laten staan (geen geflikker bij elke letter)
  box._key = key;
  const blk = EMB.block(text, richText(text), () => { box.hidden = blk.hidden || !blk.querySelector('.emb'); });
  box.replaceChildren(blk, h('button', { class: 'att-x emb-pre-x', type: 'button', title: 'Zonder linkvoorbeeld versturen', 'aria-label': 'Zonder linkvoorbeeld versturen', html: I.x,
    onclick: () => { c.embOff = true; paintEmbPre(); ta.focus({ preventScroll: true }); } }));
  box.hidden = blk.hidden || !blk.querySelector('.emb');
}
function cancelCompose() {
  const c = S.chat, ta = $('#msgInput');
  if (!c) return;
  if (c.editing && ta) { ta.value = ''; ta.style.height = 'auto'; }
  c.editing = null; c.replyTo = null; paintCompose();
}
function startReply(m) {
  const c = S.chat, ta = $('#msgInput');
  if (!c || !m) return;
  if (c.editing && ta) { ta.value = ''; ta.style.height = 'auto'; }
  c.editing = null;
  const name = m.uid === S.me.uid ? (S.profile?.username || m.name) : (PROF[m.uid]?.username || m.name);
  c.replyTo = { id: m.id, uid: m.uid, name: String(name || 'Onbekend').slice(0, 20), text: snippet(m.text) };
  paintCompose(); ta?.focus();
}
function startEdit(m) {
  const c = S.chat, ta = $('#msgInput');
  if (!c || !ta || !m || m.uid !== S.me.uid) return;
  c.replyTo = null; c.editing = m.id;
  ta.value = m.text; ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  paintCompose(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
}
async function editMessage(id, text) {
  try { await updateDoc(doc(S.chat.col, id), { text, editedAt: serverTimestamp() }); }
  catch (e) { toast(fbErr(e)); }
}
function quoteEl(r) {
  if (r.snap) {   // reactie op een streakr: "Gereageerd op streakr", klik = naar het streakr-blokje in de chat
    const who = r.uid === S.me?.uid ? 'Jouw streakr' : 'Streakr van ' + String(PROF[r.uid]?.username || r.name || 'Onbekend');
    return h('button', { class: 'quote snap', type: 'button', title: 'Naar de streakr', onclick: () => STK.jumpToSnap(r.id) },
      h('b', {}, h('img', { class: 'quote-fl', src: 'assets/streakr-flame.svg', alt: '' }), 'Gereageerd op streakr'), h('span', { class: 'quote-t', text: who }));
  }
  return h('button', { class: 'quote', type: 'button', title: 'Naar het originele bericht', onclick: () => jumpTo(r.id) },
    h('b', { text: String(r.name || 'Onbekend') }), h('span', { class: 'quote-t', text: String(r.text || '') }));
}
function jumpTo(id) {
  const el = document.querySelector(`#msgList .msg[data-mid="${CSS.escape(String(id))}"]`);
  if (!el) { toast('Dat bericht staat te ver terug om te tonen.'); return; }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

let ctxEl = null;
function closeCtx() { ctxEl?.remove(); ctxEl = null; }
// pb139: een zwevend menu (position: fixed) op schermplek x, y zetten, binnen wat je echt ziet.
// Is op een telefoon het toetsenbord open, dan schuift de browser de pagina omhoog: 'fixed' telt dan niet meer vanaf de
// bovenkant van het scherm en het zichtbare stuk is kleiner. Dan meten we waar 'top: 0' echt staat en houden we het menu
// binnen de app (die dan precies het zichtbare vak boven het toetsenbord vult), anders verdween het boven in beeld.
function placeFixed(el, x, y) {
  el.style.left = '0px'; el.style.top = '0px';
  el.style.animation = 'none';   // meten zonder het 'pop'-effect (dat schaalt het menu even kleiner)
  const app = document.documentElement.dataset.kb === '1' && document.querySelector('.app');
  const box = app ? zrect(app) : { left: 0, top: 0, right: zvw(), bottom: zvh() };
  // past het niet in het kleine vak boven het toetsenbord, dan kun je in het menu scrollen
  if (app && zrect(el).height > box.bottom - box.top - 16) { el.style.maxHeight = box.bottom - box.top - 16 + 'px'; el.style.overflowY = 'auto'; }
  const r = zrect(el);
  el.style.animation = '';
  const L = Math.max(box.left + 8, Math.min(zp(x), box.right - r.width - 8));
  const T = Math.max(box.top + 8, Math.min(zp(y), box.bottom - r.height - 8));
  el.style.left = L - r.left + 'px';
  el.style.top = T - r.top + 'px';
}
function openCtx(x, y, items) {
  closeCtx();
  ctxEl = h('div', { class: 'ctx', role: 'menu' }, items.map(it => h('button', {
    class: 'ctx-i' + (it.danger ? ' danger' : ''), type: 'button', role: 'menuitem',
    onclick: e => { e.stopPropagation(); closeCtx(); it.run(); }
  }, h('span', { class: 'ctx-ic', html: it.icon }), it.label)));
  document.body.append(ctxEl);
  // x, y zijn schermcoördinaten (clientX/Y); v1.2.3: omrekenen naar app-pixels, anders staat het menu bij een andere GUI-schaal ernaast
  placeFixed(ctxEl, x, y);
  // pb138: typ je op een telefoon, dan houdt het invoerveld de focus (anders gaat het toetsenbord dicht)
  if (!(IS_MOBILE && document.activeElement?.id === 'msgInput')) ctxEl.querySelector('button')?.focus();
}
document.addEventListener('click', closeCtx);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCtx(); });
window.addEventListener('resize', closeCtx);
document.addEventListener('scroll', closeCtx, true);
function showMsgMenu(el, x, y) {
  const m = S.chat?.byId?.[el.dataset.mid];
  if (!m) return false;
  const items = [
    { icon: I.reply, label: 'Reageren', run: () => startReply(m) },
    { icon: I.smile, label: 'Emoji reageren', run: () => openPicker(m, x, y) },
    { icon: I.copy, label: 'Bericht kopiëren', run: () => copyText(m.text) },
    { icon: I.fwd, label: 'Doorsturen', run: () => openForward(m) }
  ];
  if (m.invite) items.splice(2, 2);   // geen tekst om te kopiëren of door te sturen
  else if (m.file) {   // v2.1.0 pb170: een bestand kun je niet doorsturen (het verloopt), wel downloaden
    if (m.text === FILE_TEXT) items.splice(2, 2); else items.splice(3, 1);   // zonder bericht erbij: niets te kopiëren
    const u = fileUrl(m.file);
    if (u && !fileExpired(m.file)) items.push({ icon: I.download, label: 'Bestand downloaden', run: () => downloadChatFile(m.file) });
  }
  else if (m.image) {
    items.splice(2, 1);   // foto: niet kopiëren, wel doorsturen + downloaden (Infinitum+)
    const prime = tierAtLeast('prime'), src = safeMedia(m.image.url);
    items.find(i => i.label === 'Doorsturen').label = 'Foto doorsturen';
    if (src) items.splice(3, 0, { icon: I.download, label: prime ? 'Foto downloaden' : 'Foto downloaden · Prime', run: () => prime ? downloadImage(src) : askUpgrade('prime', 'Foto’s downloaden') });
  }
  if (m.uid === S.me.uid && !m.invite && !m.image && !m.file) items.push({ icon: I.pencil, label: 'Bewerken', run: () => startEdit(m) });
  // v2.1.1 pb175: linkvoorbeelden weghalen (of terugzetten), voor iedereen. Afzender; in een server ook wie berichten mag beheren en moderators
  if (BACKEND === 'pocketbase' && (m.uid === S.me.uid || (S.chat.type === 'server' && (canModerateHere() || isMod())))) {
    if (m.noEmbed) items.push({ icon: I.link, label: 'Embeds terugzetten', run: () => setNoEmbed(m, false) });
    else if (el.querySelector('.embeds:not([hidden]) .emb')) items.push({ icon: I.link, label: 'Embeds verwijderen', run: () => setNoEmbed(m, true) });
  }
  if (m.uid === S.me.uid || canModerateHere()) items.push({ icon: I.trash, label: 'Verwijderen', danger: true, run: () => deleteMessage(m.id) });
  if (m.uid !== S.me.uid) {   // v0.18: melden en blokkeren
    items.push({ icon: I.flag, label: 'Bericht melden', danger: true, run: () => openReportMessage(m) });
    if (S.chat.type === 'server') items.push({ icon: I.ban, label: isBlocked(m.uid) ? 'Deblokkeren' : 'Gebruiker blokkeren', danger: !isBlocked(m.uid), run: () => isBlocked(m.uid) ? unblockUser(m.uid) : confirmBlock(m.uid, PROF[m.uid]?.username || m.name) });
  }
  openCtx(x, y, items);
  return true;
}
// v2.1.1 pb175: linkvoorbeelden van een bericht weghalen of terugzetten (de server controleert wie het mag; iedereen ziet het daarna zo)
async function setNoEmbed(m, on) {
  const c = S.chat;
  if (!c) return;
  try {
    await pbCall('/api/message-noembed', { coll: c.type === 'server' ? 'channelMessages' : 'dmMessages', id: m.id, on });
    m.noEmbed = on;
    if (S.chat === c) renderMessages(Object.values(c.byId).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
  } catch (e) { toast(e?.message || 'Dat lukte niet.'); }
}
// v1.2: dubbelklikken opent hetzelfde menu als de rechtermuisknop, overal waar een rechtermuisknopmenu is.
// We sturen een nagemaakt 'contextmenu'-event naar hetzelfde element; opent er een menu (preventDefault), dan halen we de tekstselectie weg.
// Niet in invoervelden (woord selecteren) en niet waar dubbelklikken al iets doet (inzoomen op foto's/kaart, video, streaks).
document.addEventListener('dblclick', e => {
  if (e.button !== 0 || e.defaultPrevented) return;
  const t = e.target;
  if (!(t instanceof Element)) return;
  if (t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .lbx-stage, .stk-stage, .smap, .leaflet-container, video, canvas, iframe, .ctx')) return;
  const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, button: 2, buttons: 2, view: window });
  t.dispatchEvent(ev);
  if (ev.defaultPrevented) { e.preventDefault(); try { getSelection()?.removeAllRanges(); } catch {} }
});
document.addEventListener('contextmenu', e => {
  const el = e.target.closest?.('#msgList .msg');
  if (!el || !S.chat) { closeCtx(); return; }
  if (showMsgMenu(el, e.clientX, e.clientY)) e.preventDefault();
});
// telefoon: lang op een bericht drukken opent hetzelfde menu
{
  let t = 0, start = null, fired = 0;
  const cancel = () => { clearTimeout(t); t = 0; };
  document.addEventListener('touchstart', e => {
    const el = e.target.closest?.('#msgList .msg');
    if (!el || !S.chat || e.touches.length !== 1 || e.target.closest('button, a')) return;
    const p = e.touches[0]; start = { x: p.clientX, y: p.clientY };
    cancel();
    t = setTimeout(() => { if (showMsgMenu(el, start.x, start.y)) { fired = Date.now(); navigator.vibrate?.(15); } }, 450);
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    const p = e.touches[0];
    if (start && (Math.abs(p.clientX - start.x) > 10 || Math.abs(p.clientY - start.y) > 10)) cancel();
  }, { passive: true });
  document.addEventListener('touchend', e => { cancel(); if (Date.now() - fired < 800 && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchcancel', cancel, { passive: true });
}

async function copyText(t) {
  const text = String(t ?? '');
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0;top:0;left:0' }); ta.value = text;
    document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }
  toast('Bericht gekopieerd.');
}

/* =====================  emoji-reacties  ===================== */
// Opgeslagen op het berichtdocument: reactions = { [uid]: ['up','heart', ...] }. Tellen doet de client.
// v1.2.2: reageren kan met elke emoji (via het plusje). Een nieuwe emoji wordt als het teken zelf bewaard ('🤣'); de oude vaste
// reacties houden hun naam ('up' = 👍), zodat oude en nieuwe reacties samen tellen. Hooguit 20 verschillende emoji per bericht.
const REACTS = { up: '👍', heart: '❤️', laugh: '😂', wow: '😮', sad: '😢', fire: '🔥', party: '🎉', eyes: '👀' };
const REACT_CH = Object.fromEntries(Object.entries(REACTS).map(([k, e]) => [e.replace(/️/g, ''), k]));
const REACT_MAX_KINDS = 20, REACT_MAX_MINE = 20, REACT_QUICK = 8, RUSE_KEY = 'inf-react-use';
const reactKey = (ch) => REACT_CH[String(ch).replace(/️/g, '')] || ch;
const isReactKey = (k) => !!REACTS[k] || (typeof k === 'string' && k.length > 0 && k.length <= 32 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(k) && !/[\p{L}\s<>]/u.test(k));
const reactEm = (k) => REACTS[k] || k;
// hoe vaak jij een emoji gebruikte (op dit apparaat): de vaakst gebruikte staan vooraan in de balk
const reactUse = () => { try { const o = JSON.parse(localStorage.getItem(RUSE_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
function bumpReact(k) {
  const o = reactUse(), n = Array.isArray(o[k]) ? +o[k][0] || 0 : 0;
  o[k] = [n + 1, Date.now()];
  const keep = Object.entries(o).filter(([x, v]) => isReactKey(x) && Array.isArray(v)).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, 60);
  try { localStorage.setItem(RUSE_KEY, JSON.stringify(Object.fromEntries(keep))); } catch { /* opslag geblokkeerd */ }
}
function quickReacts() {
  const o = reactUse();
  const used = Object.keys(o).filter(k => isReactKey(k) && Array.isArray(o[k])).sort((a, b) => o[b][0] - o[a][0] || o[b][1] - o[a][1]);
  return [...new Set([...used, ...Object.keys(REACTS)])].slice(0, REACT_QUICK);
}
// alle soorten emoji op een bericht, in de volgorde waarin ze erbij kwamen
function reactKinds(m) {
  const out = [];
  for (const arr of Object.values(m.reactions || {})) if (Array.isArray(arr)) for (const k of arr) if (isReactKey(k) && !out.includes(k)) out.push(k);
  return out;
}
let pickEl = null;
function closePicker() { pickEl?.remove(); pickEl = null; }
document.addEventListener('click', e => { if (pickEl && !pickEl.contains(e.target)) closePicker(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePicker(); });
// pb135: alleen dicht als JIJ scrolt. Reageert iemand anders tegelijk, dan wordt het bericht opnieuw getekend en schuift de lijst
// vanzelf een stukje mee (of naar onderen): dat 'scroll'-event sloot het balkje eerst ook, terwijl je net een emoji wilde kiezen.
let pickKeyAt = 0;
const pickScroll = (e) => { if (pickEl && !pickEl.contains(e.target)) closePicker(); };
document.addEventListener('wheel', pickScroll, { capture: true, passive: true });
document.addEventListener('touchmove', pickScroll, { capture: true, passive: true });
document.addEventListener('keydown', () => { pickKeyAt = Date.now(); }, true);
document.addEventListener('scroll', () => { if (Date.now() - pickKeyAt < 1000) closePicker(); }, true);   // scrollen met de toetsen (pijltjes, Page Down)
// save(next) = eigen opslag (ideeënkanaal); zonder save gaat het naar het open chatbericht
function openPicker(m, x, y, save) {
  closeCtx(); closePicker(); RX?.close();
  const mine = m.reactions?.[S.me.uid] || [];
  const more = h('button', { class: 'rpick-b rpick-more', type: 'button', html: I.plus, title: 'Meer emoji', 'aria-label': 'Meer emoji kiezen',
    onclick: ev => { ev.stopPropagation(); const r = zrect(pickEl); closePicker(); openReactMore(m, r, save); } });
  pickEl = h('div', { class: 'rpick', role: 'menu' }, quickReacts().map(k => h('button', {
    class: 'rpick-b' + (mine.includes(k) ? ' on' : ''), type: 'button', text: reactEm(k), 'aria-label': 'Reageer met ' + reactEm(k),
    onclick: ev => { ev.stopPropagation(); closePicker(); toggleReaction(m, k, save); }
  })), more);
  document.body.append(pickEl);
  placeFixed(pickEl, x, y);   // x, y: schermcoördinaten
}
// het plusje: de volledige emojikiezer (zoeken, categorieën, recent gebruikt) op de plek van de balk
let RX = null;
async function openReactMore(m, r, save) {
  if (!RX) {
    RX = createEmojiPicker({ touch: IS_MOBILE, label: 'Kies een emoji om mee te reageren', onPick: (ch) => { const t = RX.msg, sv = RX.save; RX.msg = null; RX.save = null; if (t) toggleReaction(t, reactKey(ch), sv); } });
    RX.el.classList.add('rx-pop');
    document.body.append(RX.el);
  }
  RX.msg = m; RX.save = save || null;
  const place = () => {
    const vw = zvw(), vh = zvh(), w = Math.min(360, vw - 20);   // r en alles hier in app-pixels
    RX.el.style.width = w + 'px';
    RX.el.style.left = Math.max(10, Math.min(r.left, vw - w - 10)) + 'px';
    const hh = zrect(RX.el).height || 400;
    const below = r.top + 4, above = r.bottom - hh - 4;
    RX.el.style.top = Math.max(10, below + hh <= vh - 10 ? below : above >= 10 ? above : vh - hh - 10) + 'px';
  };
  const p = RX.open(); place(); await p; if (RX.isOpen()) place();
}
async function toggleReaction(m, key, save) {
  const c = S.chat, me = S.me.uid; if ((!c && !save) || !isReactKey(key)) return;
  const cur = Array.isArray(m.reactions?.[me]) ? m.reactions[me] : [];
  const adding = !cur.includes(key);
  if (adding) {
    const kinds = reactKinds(m);
    if (!kinds.includes(key) && kinds.length >= REACT_MAX_KINDS) { toast(`Er staan al ${REACT_MAX_KINDS} verschillende emoji op dit bericht. Kies er een die er al staat.`); return; }
    if (cur.length >= REACT_MAX_MINE) { toast(`Je kunt met hooguit ${REACT_MAX_MINE} emoji op één bericht reageren.`); return; }
    bumpReact(key);
  }
  const next = adding ? [...cur, key] : cur.filter(k => k !== key);
  try { if (save) await save(next); else await updateDoc(doc(c.col, m.id), { [`reactions.${me}`]: next.length ? next : deleteField() }); }
  catch (e) { toast(fbErr(e)); }
}
function reactionsEl(m, save) {
  const counts = {};
  for (const arr of Object.values(m.reactions || {})) if (Array.isArray(arr)) for (const k of arr) if (isReactKey(k)) counts[k] = (counts[k] || 0) + 1;
  const keys = reactKinds(m);
  if (!keys.length) return null;
  const mine = m.reactions?.[S.me.uid] || [];
  return h('div', { class: 'reacts' }, keys.map(k => {
    const b = h('button', {
      class: 'react' + (mine.includes(k) ? ' on' : ''), type: 'button', 'aria-label': `${reactEm(k)} ${counts[k]}`,
      onclick: () => toggleReaction(m, k, save)
    }, h('span', { text: reactEm(k) }), counts[k] > 1 ? h('b', { text: String(counts[k]) }) : null);
    // v0.14: muis erboven (of lang indrukken) = wie reageerde er met deze emoji
    bindWho(b, `x:${m.id}:${k}`, () => ({
      title: `${reactEm(k)}  ${counts[k]} ${counts[k] === 1 ? 'reactie' : 'reacties'}`,
      ids: Object.entries(m.reactions || {}).filter(([, arr]) => Array.isArray(arr) && arr.includes(k)).map(([u]) => u)
    }));
    return b;
  }));
}

/* =====================  vrienden  ===================== */
async function addFriend(raw) {
  const name = raw.trim();
  if (!/^[A-Za-z0-9_.]{2,20}$/.test(name)) return { ok: false, text: 'Dat is geen geldige gebruikersnaam.' };
  const lower = name.toLowerCase();
  if (lower === S.profile?.usernameLower) return { ok: false, text: 'Jezelf toevoegen gaat helaas niet.' };
  try {
    const u = await getDoc(doc(db, 'usernames', lower));
    if (!u.exists()) return { ok: false, text: 'Geen gebruiker gevonden met die naam.' };
    const other = u.data().uid;
    if (isBlocked(other)) return { ok: false, text: 'Je hebt deze persoon geblokkeerd. Deblokkeer hem of haar eerst (onderaan op deze pagina).' };
    const prof = await getDoc(doc(db, 'users', other));
    if (!prof.exists()) return { ok: false, text: 'Geen gebruiker gevonden met die naam.' };
    const id = pairId(S.me.uid, other);
    const ex = S.friendships.find(f => f.id === id);
    if (ex?.status === 'accepted') return { ok: false, text: 'Jullie zijn al vrienden.' };
    if (ex) return { ok: false, text: ex.requester === S.me.uid ? 'Je hebt al een verzoek gestuurd.' : 'Die persoon heeft jou al een verzoek gestuurd — kijk bij Requests.' };
    const [a, b] = [S.me.uid, other].sort();
    await setDoc(doc(db, 'friendships', id), {
      users: [a, b], requester: S.me.uid, status: 'pending',
      names: { [S.me.uid]: S.profile.username, [other]: prof.data().username },
      createdAt: serverTimestamp()
    });
    pushPing({ type: 'friend', id });
    return { ok: true, text: `Verzoek verstuurd naar ${prof.data().username}!` };
  } catch (e) { return { ok: false, text: String(e?.code || '').includes('permission-denied') ? 'Dit verzoek kon niet worden verstuurd.' : fbErr(e) }; }   // v0.18: ook als de ander jou blokkeerde (dat zie je niet)
}

function renderFriends() {
  const inp = h('input', { class: 'inp', id: 'addInp', maxlength: 20, placeholder: 'Gebruikersnaam toevoegen…', autocomplete: 'off' });
  const msg = h('p', { class: 'note' });
  const go = async () => {
    msg.className = 'note'; msg.textContent = '';
    const r = await addFriend(inp.value);
    msg.textContent = r.text; msg.className = 'note ' + (r.ok ? 'ok' : 'bad');
    if (r.ok) inp.value = '';
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  // v0.13: vrienden en verzoeken staan op één pagina (verzoeken verschijnen alleen als er iets openstaat)
  $('#main').replaceChildren(h('div', { class: 'pane' },
    h('h2', { text: 'Friends' }),
    h('p', { class: 'sub', text: 'Voeg iemand toe met zijn of haar gebruikersnaam. Verzoeken die je krijgt of verstuurt staan hieronder.' }),
    h('div', { class: 'addrow' }, inp, h('button', { class: 'glow', type: 'button', onclick: go, text: 'Verzoek sturen' })),
    msg,
    h('div', { id: 'reqIn' }), h('div', { id: 'reqOut' }),
    h('h3', { class: 'sec', id: 'friendCount' }),
    h('div', { id: 'friendList' }),
    h('div', { id: 'blockList' })));
  renderFriendList();
}

function renderFriendList() {
  const box = $('#friendList'); if (!box) return;
  renderRequestLists(); renderBlockList();
  const fr = [...accepted()].sort((a, b) => otherName(a).localeCompare(otherName(b)));
  $('#friendCount').textContent = `Alle vrienden — ${fr.length}`;
  box.replaceChildren(...(fr.length ? fr.map(f => h('div', { class: 'row' },
    dotted(otherId(f), otherName(f), 42),
    h('span', { class: 'item-text' }, h('b', { text: otherName(f) })),
    h('div', { class: 'row-actions' },
      h('button', {
        class: 'btn-ok', type: 'button', text: 'Bericht',
        onclick: () => { S.activeDm = f.id; S.tab = 'dms'; renderTabs(); renderSidebar(); showMain(); }
      }),
      h('button', { class: 'icon-btn', type: 'button', html: I.flag, title: 'Melden', 'aria-label': 'Gebruiker melden', onclick: () => openReportUser(otherId(f), otherName(f)) }),
      h('button', { class: 'icon-btn', type: 'button', html: I.ban, title: 'Blokkeren', 'aria-label': 'Gebruiker blokkeren', onclick: () => confirmBlock(otherId(f), otherName(f)) }),
      h('button', { class: 'icon-btn', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': 'Vriend verwijderen', onclick: () => removeFriend(f) })
      ))) : [h('p', { class: 'hint', text: 'Nog geen vrienden — stuur hierboven een verzoek.' })]));
}

function renderRequestLists() {
  const rin = $('#reqIn'), rout = $('#reqOut'); if (!rin || !rout) return;
  const inc = incoming(), out = outgoing();
  loadProfiles([...inc, ...out].map(otherId));
  const section = (title, rows) => rows.length ? [h('h3', { class: 'sec', text: `${title} — ${rows.length}` }), ...rows] : [];

  rin.replaceChildren(...section('Binnenkomende verzoeken', inc.map(f => h('div', { class: 'row' },
    avatar(otherId(f), otherName(f), 42, true),
    h('span', { class: 'item-text' }, h('b', { text: otherName(f) }), h('small', { text: 'wil vrienden worden' })),
    h('div', { class: 'row-actions' },
      h('button', {
        class: 'btn-ok', type: 'button', text: 'Accepteren',
        onclick: async () => { try { await updateDoc(doc(db, 'friendships', f.id), { status: 'accepted' }); toast(`Jij en ${otherName(f)} zijn nu vrienden!`); } catch (e) { toast(fbErr(e)); } }
      }),
      h('button', { class: 'icon-btn', type: 'button', html: I.ban, title: 'Blokkeren', 'aria-label': 'Gebruiker blokkeren', onclick: () => confirmBlock(otherId(f), otherName(f)) }),
      h('button', {
        class: 'btn-no', type: 'button', text: 'Weigeren',
        onclick: async () => { try { await deleteDoc(doc(db, 'friendships', f.id)); } catch (e) { toast(fbErr(e)); } }
      }))))));

  rout.replaceChildren(...section('Verstuurde verzoeken', out.map(f => h('div', { class: 'row' },
    avatar(otherId(f), otherName(f), 42, true),
    h('span', { class: 'item-text' }, h('b', { text: otherName(f) }), h('small', { text: 'wacht op antwoord' })),
    h('div', { class: 'row-actions' },
      h('button', {
        class: 'btn-no', type: 'button', text: 'Annuleren',
        onclick: async () => { try { await deleteDoc(doc(db, 'friendships', f.id)); } catch (e) { toast(fbErr(e)); } }
      }))))));
}

/* =====================  servers 2.0: kanalen, rollen, rechten en mentions  =====================
   Firestore:
   servers/{sid}  { name, icon, ownerId, members[], official, roles{id:{name,color,perms[],pos}}, permIdx{perm:[roleId]}, mroles{uid:[roleId]} }
     - `roles.everyone` is de rol die iedereen heeft; `permIdx` is een index (recht -> rollen) zodat de beveiligingsregels rechten kunnen controleren
     - de officiële server heeft id `official`; beheerd door iedereen met de moderator-badge
   servers/{sid}/channels/{cid}  { name, type: text|announce, pos, acl{view[],send[],manage[]} }   (acl-doelen: rol-id, 'u:<uid>' of 'everyone')
   Berichten: kanaal `general` staat op servers/{sid}/messages (zoals vroeger), andere kanalen op servers/{sid}/channels/{cid}/messages.
   Berichten met mentions hebben `mentions: { everyone, roles[], users[] }`. De Cloud Function maakt meldingen aan. */
const dlg = $('#dlg');
const openDialog = (...nodes) => { dlg.classList.remove('wide', 'plans', 'admin', 'bgs', 'srvset', 'lightbox', 'lbx'); dlg.replaceChildren(h('div', { class: 'dlg-in' }, ...nodes)); if (!dlg.open) dlg.showModal(); };
const closeDialog = () => { if (dlg.open) dlg.close(); };
dlg.addEventListener('click', e => { if (e.target === dlg) closeDialog(); });

const OFFICIAL = 'official', GENERAL = 'general';
const PERMS = [
  ['admin', 'Beheerder', 'Alle rechten, ook in alle kanalen'],
  ['manageServer', 'Server beheren', 'Naam en icoon van de server wijzigen'],
  ['manageChannels', 'Kanalen beheren', 'Kanalen maken, hernoemen, ordenen, verwijderen en hun rechten instellen'],
  ['manageRoles', 'Rollen beheren', 'Rollen maken, aanpassen, verwijderen en toewijzen'],
  ['manageMessages', 'Berichten beheren', 'Berichten van anderen verwijderen'],
  ['kick', 'Leden verwijderen', 'Leden uit de server zetten'],
  ['mentionAll', '@everyone en rollen vermelden', 'Iedereen of een hele rol in één keer taggen']
];
const PERM_KEYS = PERMS.map(p => p[0]);
const ACL_KEYS = ['view', 'send', 'manage'];
const NAME_RE = /^[A-Za-z0-9_.\-]{1,20}$/;
const COLORS = ['#7c5cff', '#ff62d3', '#38bdf8', '#34d399', '#ffc857', '#fb923c', '#f87171', '#a3a3a3'];

const chanMsgCol = (sid, cid) => (!cid || cid === GENERAL) ? collection(db, 'servers', sid, 'messages') : collection(db, 'servers', sid, 'channels', cid, 'messages');
const defaultRoles = () => ({
  everyone: { name: 'everyone', color: '', perms: [], pos: 0 },
  r_admin: { name: 'Beheerder', color: '#ff62d3', perms: PERM_KEYS.slice(), pos: 90 },
  r_mod: { name: 'Moderator', color: '#38bdf8', perms: ['manageMessages', 'kick', 'mentionAll'], pos: 50 }
});
const buildIdx = (roles) => Object.fromEntries(PERM_KEYS.map(p => [p, Object.entries(roles).filter(([, r]) => (r.perms || []).includes(p)).map(([id]) => id)]));
const rolesOf = (s) => ({ everyone: defaultRoles().everyone, ...(s.roles || {}) });

/* --- rechten (dezelfde logica staat in firestore.rules; de regels zijn leidend) --- */
const isSupUid = (s, uid) => s.official
  ? BADGES.some(b => (b.id === 'moderator' || b.id === 'admin') && Array.isArray(b.users) && b.users.includes(uid))
  : s.ownerId === uid;
const srvSuper = (s) => !!s && isSupUid(s, S.me.uid);
const heldRoles = (s, uid) => ((s.mroles && s.mroles[uid]) || []).filter(r => s.roles?.[r] && r !== 'everyone');
const myRoleIds = (s, uid = S.me.uid) => [...heldRoles(s, uid), 'everyone'];
const hasPerm = (s, p, uid = S.me.uid) => !!s && (isSupUid(s, uid) || myRoleIds(s, uid).some(r => (s.permIdx?.[p] || []).includes(r) || (s.permIdx?.admin || []).includes(r)));
const anyManage = (s) => ['manageServer', 'manageChannels', 'manageRoles', 'kick'].some(p => hasPerm(s, p));
const topPos = (s, uid) => isSupUid(s, uid) ? Infinity : Math.max(0, ...heldRoles(s, uid).map(r => s.roles[r].pos || 0));
const topRole = (s, uid) => heldRoles(s, uid).map(r => s.roles[r]).sort((a, b) => (b.pos || 0) - (a.pos || 0))[0] || null;
const safeColor = (c) => HEX_RE.test(c || '') ? c : '';
const roleColorStyle = (s, uid) => { const c = safeColor(topRole(s, uid)?.color); return c ? `color:${c}` : null; };
function rankOf(s, uid) {
  if (isSupUid(s, uid)) return 'owner';
  if (hasPerm(s, 'admin', uid)) return 'admin';
  return ['manageServer', 'manageChannels', 'manageRoles', 'manageMessages', 'kick'].some(p => hasPerm(s, p, uid)) ? 'mod' : '';
}
const rankTag = (s, uid) => { const r = rankOf(s, uid); return r ? h('span', { class: 'rank rk-' + r, text: r === 'owner' ? (s.official ? 'Moderator' : 'Eigenaar') : r === 'admin' ? 'Beheerder' : 'Moderator' }) : null; };
const canActOn = (s, uid) => uid !== S.me.uid && !isSupUid(s, uid) && (srvSuper(s) || topPos(s, uid) < topPos(s, S.me.uid));

/* --- kanalen --- */
// v1.2: icoon van een kanaal (tickets = support-tickets)
const chIcon = (c) => c.type === 'announce' ? I.megaphone : c.type === 'voice' ? VIC.speaker : c.type === 'tickets' ? I.ticket : c.type === 'forum' ? I.bulb : I.hash;
function chanList(s) {
  const list = [...(S.channels[s.id] || [])];
  if (!list.some(c => c.id === GENERAL)) list.push({ id: GENERAL, name: 'algemeen', type: 'text', pos: -1, virtual: true });
  return list.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0) || String(a.name).localeCompare(String(b.name)));
}
function chanById(s, cid) {
  if (!s || !cid) return null;
  const c = chanList(s).find(x => x.id === cid);
  if (c) return c;
  return S.channels[s.id] === undefined && s.id === S.activeServer ? { id: cid, name: '…', type: 'text', pending: true } : null;   // kanalen nog niet geladen
}
const aclHit = (s, list) => Array.isArray(list) && list.some(t => t === 'everyone' || t === 'u:' + S.me.uid || myRoleIds(s).includes(t));
const canView = (s, ch) => hasPerm(s, 'admin') || !ch.acl?.view || aclHit(s, ch.acl.view);
const canSend = (s, ch) => hasPerm(s, 'admin') || (canView(s, ch) && (!ch.acl?.send || aclHit(s, ch.acl.send)));
const canMod = (s, ch) => hasPerm(s, 'manageMessages') || aclHit(s, ch.acl?.manage);
const sendableChannel = (s) => { const l = chanList(s).filter(c => canSend(s, c)); return (l.find(c => c.id === GENERAL) || l[0])?.id || null; };
function canModerateHere() { const c = S.chat; if (c?.type !== 'server') return false; const s = serverInfo(c.id), ch = chanById(s, c.cid); return !!s && !!ch && canMod(s, ch); }

function syncChannels() {
  const sid = S.activeServer;
  if (S.channelsFor === sid) return;
  S.unsub.channels?.(); S.unsub.channels = null; S.channelsFor = sid;
  if (!sid) return;
  S.unsub.channels = watch('kanalen', collection(db, 'servers', sid, 'channels'), snap => {
    S.channels[sid] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    chanChanged();
  });
}
function chanChanged() {
  const s = serverInfo(S.activeServer); scheduleSidebar(); syncVoiceWatch();
  if (!s || S.tab !== 'servers') { ssView?.render(); return; }
  if (S.activeChannel) {
    const ch = chanById(s, S.activeChannel);
    if (!ch || !canView(s, ch)) { S.activeChannel = null; showMain(); }
    else if (ch.type === 'tickets') { if (!TICKETS.isOpen(s.id, ch.id)) showMain(); }
    else if (ch.type === 'forum') { if (!FORUM.isOpen(s.id, ch.id)) showMain(); }
    else if (S.chat?.type !== 'server' || S.chat.cid !== S.activeChannel) showMain();
    else srvChanged();
  } else autoPickChannel();
  ssView?.render();
}
function autoPickChannel() {
  const s = serverInfo(S.activeServer);
  if (!s || S.activeChannel || S.tab !== 'servers' || S.channels[s.id] === undefined || !matchMedia('(min-width: 801px)').matches) return;
  const ch = chanList(s).find(c => c.type !== 'voice' && c.type !== 'tickets' && c.type !== 'forum' && canView(s, c)) || chanList(s).find(c => (c.type === 'forum' || c.type === 'tickets') && canView(s, c));
  if (ch) { S.activeChannel = ch.id; renderSidebar(); showMain(); }
}
// de serverdocument is veranderd (rollen, naam, leden): kop, invoer en rechten bijwerken
function srvChanged() {
  const c = S.chat; if (c?.type !== 'server') return;
  const s = serverInfo(c.id); if (!s) return;
  const ch = chanById(s, c.cid);
  if (!ch || !canView(s, ch)) { S.activeChannel = null; showMain(); return; }
  $('#chatHead')?.replaceWith(buildHead('server', c.id));
  applyComposerAccess();
  if (c.byId) renderMessages(Object.values(c.byId).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
  ssView?.render();
}
function applyComposerAccess() {
  const c = S.chat; if (c?.type !== 'server') return;
  const s = serverInfo(c.id), ch = chanById(s, c.cid), ta = $('#msgInput'); if (!s || !ch || !ta) return;
  const lock = modStatus(), ok = canSend(s, ch) && !lock;
  ta.disabled = !ok;
  ta.placeholder = lock ? modLockText(lock) : ok ? `Bericht in #${ch.name}` : 'Je mag in dit kanaal geen berichten sturen.';
  $('.composer')?.classList.toggle('locked', !ok);
  const b = $('.composer .send'); if (b) b.disabled = !ok;
}

/* --- zijbalk --- */
function srvAvatar(s, size = 40) {
  const ic = safeImg(s.icon);
  return ic ? h('span', { class: 'avatar', style: `--s:${size}px;background:center / cover no-repeat url("${ic}")` }) : avatar(s.id, s.name, size);
}
function selectServer(id) {
  S.activeServer = id; S.activeChannel = null; syncChannels();
  renderSidebar(); showMain();
}
// v2.2.1: de servers staan op één rij die je naar links en rechts scrolt (geen nieuwe regel meer). Pijltjes laten zien dat er nog meer is
// (en scrollen met een klik); het muiswiel scrolt de rij ook opzij, zodat het op een computer net zo makkelijk gaat als op een telefoon.
function srvRailWrap(rail) {
  const nav = (dir) => h('button', { class: 'srv-nav ' + dir, type: 'button', tabindex: -1, html: I.back, title: dir === 'l' ? 'Naar links' : 'Naar rechts', 'aria-label': dir === 'l' ? 'Servers naar links' : 'Servers naar rechts',
    onclick: () => rail.scrollBy({ left: (dir === 'l' ? -1 : 1) * Math.max(120, rail.clientWidth * .8), behavior: 'smooth' }) });
  const L = nav('l'), R = nav('r'), wrap = h('div', { class: 'srv-rail-wrap' }, rail, L, R);
  const upd = () => {
    const max = rail.scrollWidth - rail.clientWidth;
    S.srvScroll = rail.scrollLeft;
    wrap.classList.toggle('can-l', rail.scrollLeft > 2);
    wrap.classList.toggle('can-r', rail.scrollLeft < max - 2);
  };
  rail.addEventListener('scroll', upd, { passive: true });
  rail.addEventListener('wheel', (e) => {   // gewoon scrollen (omhoog/omlaag) schuift de rij opzij, zolang er iets te schuiven is
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || rail.scrollWidth <= rail.clientWidth) return;
    const max = rail.scrollWidth - rail.clientWidth, next = Math.max(0, Math.min(max, rail.scrollLeft + e.deltaY));
    if (next === rail.scrollLeft) return;   // aan het eind: laat de pagina zelf verder scrollen
    e.preventDefault(); rail.scrollLeft = next;
  }, { passive: false });
  try { new ResizeObserver(upd).observe(rail); } catch {}
  // na opnieuw tekenen dezelfde plek houden; de actieve server altijd in beeld
  requestAnimationFrame(() => {
    rail.scrollLeft = S.srvScroll || 0;
    const a = rail.querySelector('.srv-ic.active');
    if (a) { const r = rail.getBoundingClientRect(), b = a.getBoundingClientRect(); if (b.left < r.left + 24 || b.right > r.right - 24) rail.scrollLeft += b.left - r.left - (r.width - b.width) / 2; }
    upd();
  });
  return wrap;
}
function fillServerSidebar(list, foot) {
  $('#sideTitle').textContent = 'Servers';
  const servers = [...S.servers].sort((a, b) => (b.official ? 1 : 0) - (a.official ? 1 : 0) || a.name.localeCompare(b.name));
  if (!servers.length) list.append(h('p', { class: 'hint', text: 'Je zit nog in geen enkele server. Vraag een vriend om je uit te nodigen: je krijgt dan een kaartje in je DM’s met een Join-knop. Of maak zelf een server met het plusje.' }));
  // v2.2.1: "Server maken" is een plusje achter je servers (zoals Discord), voor iedereen hetzelfde; zonder Infinitum+ zie je pas na het klikken dat het een upgrade vraagt
  const addSrv = h('button', { class: 'srv-ic srv-add', type: 'button', title: 'Server maken', 'aria-label': 'Server maken', onclick: openCreateServer }, h('span', { class: 'srv-add-in', html: I.plus }));
  const rail = h('div', { class: 'srv-rail' }, servers.map(s => {
    const u = srvUnreadInfo(s.id);
    return h('button', {
      class: 'srv-ic' + (S.activeServer === s.id ? ' active' : '') + (u.any ? ' has-unread' : ''), type: 'button', title: s.name,
      'aria-label': s.name + (u.mentions ? `, ${u.mentions} vermelding${u.mentions === 1 ? '' : 'en'}` : u.any ? ', ongelezen berichten' : ''),
      onclick: () => selectServer(s.id),
      oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); openCtx(e.clientX, e.clientY, [{ icon: I.check || I.eye, label: 'Alles als gelezen markeren', run: () => markServerRead(s.id) }]); }
    }, srvAvatar(s, 46), s.official ? h('i', { class: 'srv-star', html: I.star }) : null,
      u.mentions ? h('span', { class: 'unread srv-badge', text: unreadText(u.mentions) }) : null);
  }), addSrv);
  list.append(srvRailWrap(rail));
  const s = serverInfo(S.activeServer);
  if (s) {
    const n = s.members.length;
    list.append(h('div', { class: 'srv-head' },
      h('span', { class: 'item-text' }, h('b', { text: s.name }), h('small', { text: `${n} ${n === 1 ? 'lid' : 'leden'}${s.official ? ' · Officieel' : ''}` })),
      anyManage(s) ? h('button', { class: 'icon-btn', type: 'button', html: I.gear, title: 'Serverinstellingen', 'aria-label': 'Serverinstellingen', onclick: () => openServerSettings() }) : null));
    for (const ch of chanList(s)) {
      if (!canView(s, ch)) continue;
      const voice = ch.type === 'voice', tix = ch.type === 'tickets', fo = ch.type === 'forum', un = voice ? 0 : tix ? TICKETS.unread(s.id, ch.id) : chanUnread(s.id, ch.id),   /* pb179: ook ideeën- en ticketkanalen krijgen het witte streepje */ mn = voice ? 0 : fo ? FORUM.unread(s.id, ch.id) : tix ? TICKETS.unread(s.id, ch.id) : chanMentions(s.id, ch.id);
      list.append(h('button', { class: 'item chan' + (S.activeChannel === ch.id ? ' active' : '') + (un ? ' has-unread' : ''), type: 'button',
        'aria-label': ch.name + (mn ? (tix ? `, ${mn} ticket${mn === 1 ? '' : 's'} met iets nieuws` : fo ? `, ${mn} nieuwe reactie${mn === 1 ? '' : 's'}` : `, ${mn} vermelding${mn === 1 ? '' : 'en'}`) : un ? ', ongelezen' : ''),
        onclick: () => { if (S.activeChannel === ch.id && chatOpenNow()) { setView('main'); return; } S.activeChannel = ch.id; renderSidebar(); showMain(); } },   // pb132: zit je er al in: niet opnieuw laden
        h('span', { class: 'ch-ic', html: chIcon(ch) }),
        h('span', { class: 'item-text' }, h('b', { text: ch.name })),
        ch.acl?.view ? h('span', { class: 'ch-lock', html: I.lock, title: 'Beperkte rechten' }) : null,
        mn ? h('span', { class: 'unread', text: unreadText(mn) }) : null));
      if (ch.type === 'voice') { const vl = VOICE.sideList(s.id, ch.id); if (vl) list.append(vl); }
    }
    if (hasPerm(s, 'manageChannels')) list.append(h('button', { class: 'ghost sm chan-add', type: 'button', html: I.plus + '<span>Kanaal maken</span>', onclick: () => openServerSettings('channels', { kind: 'chan', id: null }) }));
  }
}

/* --- servers maken, joinen, verlaten, verwijderen + de officiële server --- */
const newServerDoc = (name) => { const roles = defaultRoles(); return { name, ownerId: S.me.uid, members: [S.me.uid], createdAt: serverTimestamp(), roles, permIdx: buildIdx(roles), mroles: {} }; };
/* v2.2.0 pb178: wie een server maakt (of al een server heeft) gaat akkoord dat moderators servers mogen inspecteren. Zie ook Admin -> Servers. */
const INS = { ok: null, asked: false };
const INS_TEXT = 'Moderators van Infinitum mogen elke server inspecteren om te controleren of de veiligheidsregels worden nageleefd (bijvoorbeeld geen haat, pesten, oplichting, geweld of ongepaste inhoud). Tijdens een inspectie zien ze alle kanalen en berichten, ook kanalen die verborgen zijn, en kunnen ze berichten verwijderen die de regels breken.';
const INS_TEXT2 = 'Een moderator kan dezelfde server hooguit één keer per week inspecteren, en jij krijgt altijd een melding als dat gebeurt.';
function inspAcceptDialog(then, atOpen) {
  const btn = h('button', { class: 'glow', type: 'button', text: 'Akkoord' });
  btn.onclick = async () => {
    btn.disabled = true;
    try { await pbCall('/api/inspect-accept', {}); INS.ok = true; closeDialog(); if (then) then(); else toast('Bedankt! Je bent akkoord met de serverregels.'); }
    catch (e) { btn.disabled = false; toast(e?.message || 'Dat lukte niet.'); }
  };
  openDialog(h('h3', { class: 'ins-h' }, h('span', { html: I.shield }), 'Serverregels: inspecties door moderators'),
    h('p', { class: 'sub', text: atOpen ? 'Je hebt een eigen server. Er is een nieuwe regel voor servers: lees hem en ga akkoord.' : 'Voordat je een server maakt, ga je akkoord met deze regel.' }),
    h('div', { class: 'ins-rule' }, h('p', { text: INS_TEXT }), h('p', { text: INS_TEXT2 })),
    h('div', { class: 'dlg-actions' }, atOpen ? null : h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), btn));
}
// bij het openen van de app: wie een eigen server heeft en nog niet akkoord ging, krijgt de vraag (1 keer per keer openen)
function inspBootCheck(tries = 0) {
  if (!spaPb() || INS.ok) return;
  if (dlg.open) { if (tries < 12) setTimeout(() => inspBootCheck(tries + 1), 5000); return; }   // eerst een andere vraag (bv. voorwaarden) laten afhandelen
  pbCall('/api/inspect-status', {}).then((r) => {
    INS.ok = !!r?.accepted;
    if (r?.needsAccept) { if (dlg.open) setTimeout(() => inspBootCheck(tries + 1), 5000); else inspAcceptDialog(null, true); }
  }).catch(() => {});
}
function openCreateServer() {
  if (!tierAtLeast('plus')) { askUpgrade('plus', 'Een eigen server maken'); return; }
  if (spaPb() && INS.ok !== true) {   // pb178: eerst akkoord (de server weigert het maken anders ook)
    pbCall('/api/inspect-status', {}).then((r) => { INS.ok = !!r?.accepted; if (INS.ok) openCreateServer(); else inspAcceptDialog(openCreateServer, false); })
      .catch((e) => toast(e?.message || 'Dat lukte niet.'));
    return;
  }
  const inp = h('input', { class: 'inp', maxlength: 30, placeholder: 'Naam van de server' });
  const err = h('p', { class: 'err' });
  const go = async () => {
    const name = inp.value.trim();
    if (!name) { err.textContent = 'Geef de server een naam.'; return; }
    try {
      const ref = await addDoc(collection(db, 'servers'), newServerDoc(name));
      closeDialog(); S.activeServer = ref.id; S.activeChannel = null; syncChannels(); renderSidebar(); showMain();
    } catch (e) { err.textContent = fbErr(e); }
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  openDialog(h('h3', { text: 'Server maken' }), h('p', { class: 'sub', text: 'Een eigen plek met kanalen en rollen. Je krijgt automatisch een kanaal #algemeen en de rollen Beheerder en Moderator.' }), inp, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), h('button', { class: 'glow', type: 'button', onclick: go, text: 'Maken' })));
  inp.focus();
}
async function leaveServer(s) {
  if (s.official || !confirm(`Server "${s.name}" verlaten?`)) return;
  try { await updateDoc(doc(db, 'servers', s.id), { members: arrayRemove(S.me.uid), [`mroles.${S.me.uid}`]: deleteField() }); }
  catch (e) { toast(fbErr(e)); }
}
async function deleteServer(s) {
  if (s.official || !confirm(`Server "${s.name}" voor iedereen verwijderen?`)) return;
  try {
    const batch = writeBatch(db);
    for (const c of (S.channels[s.id] || [])) batch.delete(doc(db, 'servers', s.id, 'channels', c.id));
    batch.delete(doc(db, 'servers', s.id));
    await batch.commit(); closeDialog();
  } catch (e) { toast(fbErr(e)); }
}
// Iedereen is automatisch lid van de officiële server. Bestaat hij nog niet, dan maakt de eerste moderator die inlogt hem aan.
async function ensureOfficial() {
  if (!S.me || S.servers.some(x => x.id === OFFICIAL) || S.officialTried === 'busy') return;
  const prev = S.officialTried;
  if (!prev) {
    S.officialTried = 'busy';
    try { await updateDoc(doc(db, 'servers', OFFICIAL), { members: arrayUnion(S.me.uid) }); S.officialTried = 'done'; return; }
    catch (e) { S.officialTried = 'missing'; }
  }
  if (isAdmin() && BADGES.length && S.officialTried === 'missing') {
    S.officialTried = 'busy';
    try {
      await setDoc(doc(db, 'servers', OFFICIAL), { ...newServerDoc('Infinitum'), official: true });
      await setDoc(doc(db, 'servers', OFFICIAL, 'channels', 'nieuws'), { name: 'nieuws', type: 'announce', pos: 1, acl: { send: [] }, createdAt: serverTimestamp() });
      S.officialTried = 'done';
    } catch (e) { console.error('Officiële server aanmaken mislukt', e); S.officialTried = 'missing'; }
  } else if (S.officialTried === 'missing') {
    // bestaat de officiële server nog niet, dan niet elke minuut een (mislukte) schrijfactie doen: steeds langer wachten, max. 15 min
    S.officialDelay = Math.min((S.officialDelay || 30000) * 2, 900000);
    setTimeout(() => { if (S.me && S.officialTried === 'missing') { S.officialTried = false; ensureOfficial(); } }, S.officialDelay);
  }
}

/* --- mentions --- */
const MN_RE = /@([A-Za-z0-9_.\-]+)/g;
// Alle @vermeldingen in een tekst. Een punt of streepje aan het eind hoort bij de zin ("Hoi @henk.") en niet bij de naam:
// elke vermelding heeft daarom een lijst `cands` met de volledige en de ingekorte naam (langste eerst).
// Een @ midden in een woord (bijv. een e-mailadres) telt niet.
function mentionTokens(text) {
  const out = [];
  for (const x of String(text || '').matchAll(MN_RE)) {
    if (x.index > 0 && /[A-Za-z0-9_.\-]/.test(text[x.index - 1])) continue;
    const full = x[1], short = full.replace(/[.\-]+$/, '');
    const cands = [full.toLowerCase()];
    if (short && short !== full) cands.push(short.toLowerCase());
    out.push({ start: x.index, cands, lens: [x[0].length, short ? short.length + 1 : 0] });
  }
  return out;
}
// v1.2: kwam een bericht binnen zonder `mentions` (bijv. omdat de server dat veld niet bewaart), dan zag niemand dat hij genoemd was:
// geen teller, geen melding, geen markering. Dan lezen we de vermeldingen uit de tekst zelf, met dezelfde regels als bij versturen:
// @gebruikersnaam van een lid, en @everyone / @rol alleen als de afzender het recht `mentionAll` heeft.
function textMentions(s, m) {
  const text = String(m?.text || '');
  if (!s || !text.includes('@')) return null;
  const mn = { everyone: false, roles: [], users: [] }, all = !!m.uid && hasPerm(s, 'mentionAll', m.uid);
  const byName = {};
  for (const u of s.members || []) { const n = PROF[u]?.username || NAME[u]; if (n) byName[String(n).toLowerCase()] = u; }
  if (S.me && S.profile?.username) byName[String(S.profile.username).toLowerCase()] = S.me.uid;   // jezelf altijd herkennen, ook als de ledenlijst nog laadt
  for (const t of mentionTokens(text).slice(0, 24)) {
    for (const l of t.cands) {
      if (l === 'everyone') { if (all) { mn.everyone = true; break; } continue; }
      const rid = all ? roleIdByName(s, l) : null;
      if (rid) { if (!mn.roles.includes(rid)) mn.roles.push(rid); break; }
      const u = byName[l];
      if (u && u !== m.uid) { if (!mn.users.includes(u)) mn.users.push(u); break; }
    }
  }
  return mn.everyone || mn.roles.length || mn.users.length ? mn : null;
}
const msgMentions = (s, m) => (m?.mentions && typeof m.mentions === 'object') ? m.mentions : textMentions(s, m);
function mentionsMe(s, m) {
  const mn = msgMentions(s, m); if (!s || !mn) return '';
  if (mn.users?.includes(S.me.uid)) return 'user';
  if (mn.roles?.some(r => myRoleIds(s).includes(r))) return 'role';
  return mn.everyone ? 'all' : '';
}
const roleIdByName = (s, l) => Object.keys(s.roles || {}).find(r => r !== 'everyone' && String(s.roles[r].name || '').toLowerCase() === l);
function mentionPieces(s, mn, text) {
  text = String(text || '');
  if (!mn) return [text];
  const users = {};
  for (const u of mn.users || []) { const n = PROF[u]?.username || NAME[u]; if (n) users[n.toLowerCase()] = u; }
  const out = []; let last = 0;
  for (const t of mentionTokens(text)) {
    if (t.start < last) continue;
    let node = null, len = 0;
    for (let i = 0; i < t.cands.length && !node; i++) {
      const l = t.cands[i];
      if (l === 'everyone' && mn.everyone) node = h('span', { class: 'mn mn-all', text: '@' + l });
      else {
        const rid = (mn.roles || []).find(r => s.roles?.[r] && String(s.roles[r].name || '').toLowerCase() === l);
        if (rid) node = h('span', { class: 'mn mn-role', style: safeColor(s.roles[rid].color) ? `--rc:${s.roles[rid].color}` : null, text: '@' + l });
        else if (users[l]) node = h('span', { class: 'mn mn-user' + (users[l] === S.me.uid ? ' me' : ''), text: '@' + l });
      }
      if (node) len = t.lens[i];
    }
    if (!node) continue;
    // de tekst zoals de afzender hem typte (hoofdletters) tonen
    node.textContent = text.slice(t.start, t.start + len);
    if (t.start > last) out.push(text.slice(last, t.start));
    out.push(node); last = t.start + len;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/* =====================  tekstopmaak (zoals Discord) + klikbare links  =====================
   **dik**  *schuin* of _schuin_  __onderstreept__  ~~doorgestreept~~  `code`  ```codeblok```  ||spoiler||
   # groot  ## middel  ### kleiner  (aan het begin van een regel)   -# klein   > citaat   - lijstje   \* = het teken zelf
   Alles wordt als DOM-knopen opgebouwd (nooit als HTML), dus een bericht kan geen script of HTML bevatten. */
const URL_RE = /^(?:https?:\/\/|www\.)[^\s<>]+/i;
function cleanUrl(raw) {
  let u = raw;
  for (;;) {
    if (/[.,;:!?'"\]}*_~]$/.test(u)) u = u.slice(0, -1);
    else if (u.endsWith(')') && (u.match(/\(/g) || []).length < (u.match(/\)/g) || []).length) u = u.slice(0, -1);
    else break;
  }
  return u;
}
function linkNode(raw) {
  const href = /^www\./i.test(raw) ? 'https://' + raw : raw;
  try { const u = new URL(href); if (u.protocol !== 'https:' && u.protocol !== 'http:') return null; } catch { return null; }
  return h('a', { class: 'lnk', href, target: '_blank', rel: 'noopener noreferrer nofollow', text: raw, onclick: e => e.stopPropagation() });
}
const FMT = [['**', 'strong'], ['__', 'u'], ['~~', 's'], ['||', 'spoiler'], ['*', 'em'], ['_', 'em']];
function findClose(str, d, from) {
  let j = from;
  while ((j = str.indexOf(d, j)) !== -1) {
    if (j === from || /\s/.test(str[j - 1])) { j++; continue; }
    if (d.length === 1 && (str[j + 1] === d || str[j - 1] === d)) { j++; continue; }
    if (d.length === 2 && (d[0] === '*' || d[0] === '_')) while (str[j + 2] === d[0]) j++;   // ***x***: de laatste twee tekens sluiten
    return j;
  }
  return -1;
}
const fmtNode = (kind, kids) => kind === 'spoiler'
  ? h('span', { class: 'spoiler', title: 'Klik om te tonen', onclick: e => { e.stopPropagation(); e.currentTarget.classList.toggle('open'); } }, kids)
  : h(kind, {}, kids);
function inlineNodes(str, leaf) {
  const out = []; let buf = '', i = 0;
  const flush = () => { if (buf) { out.push(...leaf(buf)); buf = ''; } };
  while (i < str.length) {
    const ch = str[i];
    if (ch === '\\' && i + 1 < str.length && /[\\`*_~|>#\-@.\[\]()!]/.test(str[i + 1])) { buf += str[i + 1]; i += 2; continue; }
    if ((ch === 'h' || ch === 'H' || ch === 'w' || ch === 'W') && !/[A-Za-z0-9]/.test(str[i - 1] || '')) {
      const m = str.slice(i).match(URL_RE);
      if (m) { const raw = cleanUrl(m[0]), n = raw.length > 7 ? linkNode(raw) : null; if (n) { flush(); out.push(n); i += raw.length; continue; } }
    }
    if (ch === '`') {
      const j = str.indexOf('`', i + 1);
      if (j > i + 1) { flush(); out.push(h('code', { class: 'ic', text: str.slice(i + 1, j) })); i = j + 1; continue; }
    }
    let done = false;
    for (const [d, kind] of FMT) {
      if (!str.startsWith(d, i) || (d.length === 1 && str[i + 1] === d)) continue;
      const from = i + d.length;
      if (from >= str.length || /\s/.test(str[from])) continue;
      const j = findClose(str, d, from);
      if (j < 0) continue;
      if (d === '_' && (/[A-Za-z0-9]/.test(str[i - 1] || '') || /[A-Za-z0-9]/.test(str[j + 1] || ''))) continue;   // snake_case blijft staan
      flush(); out.push(fmtNode(kind, inlineNodes(str.slice(from, j), leaf)));
      i = j + d.length; done = true; break;
    }
    if (done) continue;
    buf += ch; i++;
  }
  flush();
  return out;
}
function richText(text, s, m) {
  const mn = s ? msgMentions(s, m) : null;
  const leaf = (str) => mn ? mentionPieces(s, mn, str) : [str];
  const lines = String(text || '').split('\n'), out = [];
  let para = [];
  const flushPara = () => { if (para.length) { out.push(...inlineNodes(para.join('\n'), leaf)); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (ln.startsWith('```')) {
      const code = []; let j = i + 1;
      while (j < lines.length && !lines[j].startsWith('```')) code.push(lines[j++]);
      flushPara(); out.push(h('pre', { class: 'cb' }, h('code', { text: code.join('\n') })));
      i = j; continue;
    }
    let x;
    if ((x = ln.match(/^(#{1,3}) +(\S.*)$/))) { flushPara(); out.push(h('div', { class: 'md-h md-h' + x[1].length }, inlineNodes(x[2], leaf))); continue; }
    if ((x = ln.match(/^-# +(\S.*)$/))) { flushPara(); out.push(h('div', { class: 'md-sub' }, inlineNodes(x[1], leaf))); continue; }
    if (/^> ?\S/.test(ln)) {
      const q = [ln.replace(/^> ?/, '')];
      while (i + 1 < lines.length && /^> ?\S/.test(lines[i + 1])) q.push(lines[++i].replace(/^> ?/, ''));
      flushPara(); out.push(h('div', { class: 'md-q' }, inlineNodes(q.join('\n'), leaf))); continue;
    }
    if ((x = ln.match(/^[-*] +(\S.*)$/))) { flushPara(); out.push(h('div', { class: 'md-li' }, h('i', { text: '•' }), h('span', {}, inlineNodes(x[1], leaf)))); continue; }
    para.push(ln);
  }
  flushPara();
  return out;
}
// knoppen B / I / ... boven het invoerveld (zelfde als de Discord-tekens, handig op de telefoon)
function wrapSel(ta, left, right = left) {
  const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, sel = v.slice(a, b);
  ta.value = v.slice(0, a) + left + sel + right + v.slice(b);
  ta.focus();
  if (sel) ta.setSelectionRange(a + left.length, b + left.length); else ta.setSelectionRange(a + left.length, a + left.length);
  ta.dispatchEvent(new Event('input'));
}
function prefixLine(ta, pre) {
  const a = ta.selectionStart, v = ta.value, ls = v.lastIndexOf('\n', a - 1) + 1;
  ta.value = v.slice(0, ls) + pre + v.slice(ls);
  ta.focus(); ta.setSelectionRange(a + pre.length, a + pre.length);
  ta.dispatchEvent(new Event('input'));
}
/* v1.2: dezelfde typbalk als in de gewone chat (emoji-knop, opmaak bij selecteren, :naam-aanvullen, ronde verstuurknop), voor tickets en het ideeënkanaal.
   Zonder foto's en @vermeldingen. onSend(tekst) geeft een promise; het veld wordt meteen leeg en de tekst komt terug als het mislukt. */
// v1.2.2: foto en poll achter één plusje, zodat het links van de typbalk niet te vol wordt.
// v1.2.2 pb101: ook in DM's, met "Bericht inplannen" (servers: foto, poll, inplannen; DM's: foto, inplannen).
function attachBtn(type, id, ta) {
  const photo = async () => { if (ta.disabled) return; const fs = await pickFiles('image/*'); if (fs.length) addAttachments(fs); };
  if (BACKEND !== 'pocketbase')
    return h('button', { class: 'icon-btn attach', type: 'button', title: 'Foto versturen', 'aria-label': 'Foto versturen', html: I.image, onclick: photo });
  const poll = () => { if (ta.disabled) { toast('Je mag hier geen berichten sturen.'); return; } POLLS.openCreate(id, S.chat?.cid || GENERAL, chanById(serverInfo(id), S.chat?.cid)?.name || 'algemeen'); };
  const plan = () => {
    if (ta.disabled) { toast('Je mag hier geen berichten sturen.'); return; }
    const t = schedTarget(); if (!t) return;
    if (t.bad) { toast(t.bad); return; }
    const typed = ta.value.trim();
    SCHED.openNew(t, { text: typed, onDone: () => { if (ta.isConnected && ta.value.trim() === typed) { ta.value = ''; ta.dispatchEvent(new Event('input')); } } });
  };
  // v2.1.0 pb170: een bestand versturen (vanaf Infinitum+, moderators tot ~100 MB)
  const upFile = async () => {
    if (ta.disabled) { toast('Je mag hier geen berichten sturen.'); return; }
    if (fileLimit() <= 0) { askUpgrade('plus', 'Bestanden versturen'); return; }
    const fs = await pickFiles(''); if (fs.length) addAttachments(fs);
  };
  const items = [{ icon: I.image, label: 'Foto versturen', run: photo }, { icon: FILE_ICON, label: 'Bestand uploaden', run: upFile }];
  if (type === 'server') items.push({ icon: POLLS.ICON, label: 'Poll maken', run: poll });
  items.push({ icon: SCHED.ICON, label: 'Bericht inplannen', run: plan });
  const b = h('button', { class: 'icon-btn attach add-btn', type: 'button', title: 'Toevoegen', 'aria-label': type === 'server' ? 'Foto, bestand, poll of ingepland bericht toevoegen' : 'Foto, bestand of ingepland bericht toevoegen', 'aria-haspopup': 'menu', html: I.plus,
    onclick: (e) => {
      e.stopPropagation();
      if (ctxEl && b.classList.contains('on')) { closeCtx(); return; }
      const r = zsrect(b);
      openCtx(r.left, r.top, items);
      if (!ctxEl) return;
      ctxEl.classList.add('add-menu');
      ctxEl.style.top = Math.max(8, zp(r.top) - zrect(ctxEl).height - 8) + 'px';
      b.classList.add('on'); b.setAttribute('aria-expanded', 'true');
      const el = ctxEl, mo = new MutationObserver(() => { if (!el.isConnected) { b.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); mo.disconnect(); } });
      mo.observe(document.body, { childList: true });
    } });
  return b;
}
function miniComposer({ placeholder = '', value = '', max = 2000, onInput, onSend, label = 'Versturen' } = {}) {
  const ta = h('textarea', { rows: 1, maxlength: max, autocomplete: 'off', 'data-form-type': 'other', 'data-lpignore': 'true', 'data-1p-ignore': 'true', placeholder, 'aria-label': placeholder || 'Bericht' });
  ta.value = value || '';
  ta.dataset.ph = placeholder;
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
  const emojiSug = attachEmojiSuggest(ta);
  const emojiBtn = h('button', { class: 'icon-btn attach emoji-btn', type: 'button', title: 'Emoji', 'aria-label': 'Emoji kiezen', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', html: I.emoji,
    onmousedown: e => e.preventDefault(), onclick: () => { if (!ta.disabled) picker.toggle(); } });
  const picker = createEmojiPicker({ ta, button: emojiBtn, touch: IS_MOBILE });
  let busy = false;
  const send = h('button', { class: 'glow send', type: 'button', title: label, 'aria-label': label, html: I.send });
  const go = async () => {
    const typed = ta.value.trim();
    if (!typed || busy) return;
    busy = true; ta.value = ''; grow(); onInput?.('');
    let text = typed;
    if (hasShortcode(text)) { try { await loadEmoji(); text = replaceShortcodes(text); } catch { /* tekst blijft zoals getypt */ } }   // :sob: -> 😭
    try { await onSend(text); }
    catch { if (!ta.value) { ta.value = typed; grow(); onInput?.(typed); } }
    busy = false;
    if (ta.isConnected) ta.focus();
  };
  send.onclick = go;
  ta.addEventListener('input', () => { grow(); onInput?.(ta.value); });
  ta.addEventListener('keydown', e => {
    if (emojiSug.key(e)) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const w = { b: '**', i: '*', u: '__' }[e.key.toLowerCase()];
      if (w) { e.preventDefault(); wrapSel(ta, w); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(); }
  });
  const el = h('div', { class: 'composer mini' }, emojiBtn, h('div', { class: 'box' }, fmtBar(ta), ta, emojiSug.el), send, picker.el);
  if (ta.value) setTimeout(grow, 0);
  return { el, ta, focus: () => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } };
}

function fmtBar(ta) {
  // focus en selectie moeten in het invoerveld blijven als je op een knop tikt/klikt
  const keep = e => e.preventDefault();
  const b = (label, title, run, cls = '') => h('button', { type: 'button', class: 'fmt-b ' + cls, title, 'aria-label': title, html: label, onmousedown: keep, onpointerdown: keep, onclick: run });
  const bar = h('div', { class: 'fmt-bar', hidden: true, role: 'toolbar', 'aria-label': 'Tekst opmaken' },
    b('B', 'Dik (Ctrl+B)', () => wrapSel(ta, '**'), 'f-b'), b('I', 'Schuin (Ctrl+I)', () => wrapSel(ta, '*'), 'f-i'),
    b('U', 'Onderstreept (Ctrl+U)', () => wrapSel(ta, '__'), 'f-u'), b('S', 'Doorgestreept', () => wrapSel(ta, '~~'), 'f-s'),
    b('Groot', 'Grote tekst', () => prefixLine(ta, '# '), 'f-big'), b('&lt;/&gt;', 'Code', () => wrapSel(ta, '`'), 'f-c'),
    b('❝', 'Citaat', () => prefixLine(ta, '> ')));
  // v0.12: de balk staat er niet meer altijd, maar verschijnt alleen als er tekst geselecteerd is (zweeft boven het veld: geen ruimteverlies op de telefoon)
  const sync = () => { bar.hidden = !(document.activeElement === ta && !ta.disabled && ta.selectionEnd > ta.selectionStart); };
  const onSel = () => { if (!bar.isConnected) { document.removeEventListener('selectionchange', onSel); return; } sync(); };
  document.addEventListener('selectionchange', onSel);
  for (const ev of ['select', 'keyup', 'mouseup', 'touchend', 'input', 'focus', 'blur']) ta.addEventListener(ev, () => setTimeout(sync, 0));
  return bar;
}
const UNAME = new Map();   // gebruikersnaam (klein) -> uid, zodat dezelfde naam niet steeds opnieuw wordt opgezocht
async function uidByName(s, l) {
  for (const u of s.members) if ((PROF[u]?.username || NAME[u] || '').toLowerCase() === l) return u;
  if (!/^[a-z0-9_.]{2,20}$/.test(l)) return null;   // zo'n gebruikersnaam kan niet bestaan: geen lees-actie nodig
  let u = UNAME.get(l);
  if (u === undefined) {
    try { const d = await getDoc(doc(db, 'usernames', l)); u = d.exists() ? d.data().uid : null; UNAME.set(l, u); } catch { return null; }
  }
  return u && s.members.includes(u) ? u : null;
}
async function parseMentions(s, text) {
  if (!s || !text.includes('@')) return null;
  const mn = { everyone: false, roles: [], users: [] }, all = hasPerm(s, 'mentionAll');
  const seen = new Set();
  for (const t of mentionTokens(text).slice(0, 24)) {
    for (const l of t.cands) {
      if (seen.has(l)) break;
      let hit = false;
      if (l === 'everyone') { if (all) { mn.everyone = true; hit = true; } }
      else {
        const rid = all ? roleIdByName(s, l) : null;   // zonder het recht is `@rolnaam` gewone tekst (maar `@gebruikersnaam` werkt wel)
        if (rid) { if (mn.roles.length < 10 && !mn.roles.includes(rid)) mn.roles.push(rid); hit = true; }
        else {
          const u = await uidByName(s, l);
          if (u && u !== S.me.uid) { if (mn.users.length < 20 && !mn.users.includes(u)) mn.users.push(u); hit = true; }
        }
      }
      if (hit) { seen.add(l); break; }
    }
  }
  return mn.everyone || mn.roles.length || mn.users.length ? mn : null;
}
// automatisch aanvullen na een @
function mentionSuggest(ta) {
  const pop = $('#mnPop'), s = serverInfo(S.chat?.id); if (!pop || !s) return;
  const m = ta.value.slice(0, ta.selectionStart).match(/(?:^|\s)@([A-Za-z0-9_.\-]*)$/);
  if (!m) { pop.hidden = true; return; }
  const q = m[1].toLowerCase(), items = [];
  if (hasPerm(s, 'mentionAll')) {
    if ('everyone'.startsWith(q)) items.push({ label: 'everyone', sub: 'Iedereen in deze server', cls: 'mn-all' });
    for (const [id, r] of Object.entries(s.roles || {})) if (id !== 'everyone' && r.name.toLowerCase().startsWith(q)) items.push({ label: r.name, sub: 'Rol', cls: 'mn-role', color: safeColor(r.color) });
  }
  for (const u of s.members) {
    if (items.length >= 8) break;
    const n = PROF[u]?.username || NAME[u];
    if (n && u !== S.me.uid && n.toLowerCase().startsWith(q)) items.push({ label: n, sub: 'Lid', cls: 'mn-user' });
  }
  if (!items.length) { pop.hidden = true; return; }
  pop._items = items.slice(0, 8); pop._idx = 0; pop._start = ta.selectionStart - m[1].length - 1; pop._ta = ta;
  paintPop(pop);
}
function paintPop(pop) {
  pop.replaceChildren(...pop._items.map((it, i) => h('button', { type: 'button', class: 'mn-opt' + (i === pop._idx ? ' on' : ''),
    onmousedown: (e) => { e.preventDefault(); pickMention(pop, i); } },
    h('span', { class: 'mn ' + it.cls, style: it.color ? `--rc:${it.color}` : null, text: '@' + it.label }), h('small', { text: it.sub }))));
  pop.hidden = false;
}
function pickMention(pop, i) {
  const ta = pop._ta, it = pop._items[i]; if (!ta || !it) return;
  const end = ta.selectionStart, ins = '@' + it.label + ' ';
  ta.value = ta.value.slice(0, pop._start) + ins + ta.value.slice(end);
  ta.selectionStart = ta.selectionEnd = pop._start + ins.length; pop.hidden = true; ta.focus();
  ta.dispatchEvent(new Event('input'));
}
function mentionKey(e, ta) {
  const pop = $('#mnPop'); if (!pop || pop.hidden || !pop._items) return false;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { pop._idx = (pop._idx + (e.key === 'ArrowDown' ? 1 : pop._items.length - 1)) % pop._items.length; paintPop(pop); e.preventDefault(); return true; }
  if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMention(pop, pop._idx); return true; }
  if (e.key === 'Escape') { pop.hidden = true; e.preventDefault(); return true; }
  return false;
}

/* --- ledenlijst (voor iedereen) --- */
async function openMembers() {
  const c = S.chat; if (c?.type !== 'server') return;
  const s0 = serverInfo(c.id); if (!s0) return;
  const rank = { online: 0, dnd: 1, idle: 2, offline: 3 }, grp = { owner: 0, admin: 1, mod: 2, '': 3 };
  const list = h('div', { class: 'mlist' });
  const render = () => {
    const s = serverInfo(c.id); if (!s) return;
    const rows = s.members.slice(0, 200).map(u => ({ u, n: NAME[u] || PROF[u]?.username || (u === S.me.uid ? S.profile?.username : '') || '…', st: presState(u), g: rankOf(s, u) }))
      .sort((a, b) => grp[a.g] - grp[b.g] || rank[a.st] - rank[b.st] || a.n.localeCompare(b.n));
    list.replaceChildren(...rows.map(r => h('div', { class: 'row', style: 'cursor:pointer', onclick: () => { closeDialog(); openProfile(r.u); } },
      dotted(r.u, r.n, 40),
      h('span', { class: 'item-text' }, h('b', { style: roleColorStyle(s, r.u), text: r.n + (r.u === S.me.uid ? ' (jij)' : '') }), LFM.actEl(r.u, 'row-act')),
      rankTag(s, r.u))));
  };
  membersView = { render };
  openDialog(h('h3', { text: 'Leden' }), h('p', { class: 'sub', text: s0.name + (s0.members.length > 200 ? ` · eerste 200 van ${s0.members.length}` : '') }), list,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' })));
  render();
  await Promise.all(s0.members.slice(0, 200).map(nameOf));
  if (membersView) render();
}

/* --- serverinstellingen: overzicht, kanalen, rollen, leden --- */
let ssView = null;
const tgl = (label, sub, checked, on, disabled) => {
  const cb = h('input', { type: 'checkbox' }); cb.checked = !!checked; cb.disabled = !!disabled;
  cb.addEventListener('change', () => on(cb.checked));
  return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: label }), sub ? h('small', { text: sub }) : null), cb, h('i'));
};
const roleChip = (s, rid) => { const r = s.roles?.[rid]; return r ? h('span', { class: 'rchip', style: safeColor(r.color) ? `--rc:${r.color}` : null, text: r.name }) : null; };

function openServerSettings(tab, sub) {
  const s = serverInfo(S.activeServer); if (!s || !anyManage(s)) return;
  const tabs = ssTabs(s);
  ssView = { sid: s.id, tab: tab && tabs.some(t => t[0] === tab) ? tab : tabs[0][0], sub: sub || null, q: '' };
  ssView.render = () => renderSS();
  openDialog(); dlg.classList.add('wide', 'srvset');
  renderSS();
}
const ssTabs = (s) => [
  hasPerm(s, 'manageServer') && ['overview', 'Overzicht'], hasPerm(s, 'manageChannels') && ['channels', 'Kanalen'],
  hasPerm(s, 'manageRoles') && ['roles', 'Rollen'], (hasPerm(s, 'kick') || hasPerm(s, 'manageRoles')) && ['members', 'Leden']
].filter(Boolean);
function renderSS() {
  if (!ssView) return;
  const s = serverInfo(ssView.sid);
  if (!s || !dlg.open) { ssView = null; return; }
  const tabs = ssTabs(s);
  if (!tabs.length) { closeDialog(); return; }
  if (!tabs.some(t => t[0] === ssView.tab)) ssView.tab = tabs[0][0];
  const body = ssView.sub ? (ssView.sub.kind === 'chan' ? ssChannelEditor(s, ssView.sub.id) : ssView.sub.kind === 'role' ? ssRoleEditor(s, ssView.sub.id) : ssMemberRoles(s, ssView.sub.id))
    : { overview: ssOverview, channels: ssChannels, roles: ssRoles, members: ssMembers }[ssView.tab](s);
  const sel = dlg.querySelector('.ss-body'), scroll = sel ? sel.scrollTop : 0;
  const viewKey = ssView.tab + '|' + (ssView.sub ? ssView.sub.kind + ':' + ssView.sub.id : ''), sameView = ssView.key === viewKey; ssView.key = viewKey;
  dlg.replaceChildren(h('div', { class: 'dlg-in' },
    h('h3', { text: 'Serverinstellingen' }), h('p', { class: 'sub', text: s.name }),
    ssView.sub ? null : h('div', { class: 'seg ss-seg', style: `grid-template-columns:repeat(${tabs.length},1fr)` }, tabs.map(([id, t]) => h('button', { type: 'button', class: id === ssView.tab ? 'active' : '', text: t, onclick: () => { ssView.tab = id; renderSS(); } }))),
    h('div', { class: 'ss-body' }, body),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: ssView.sub ? 'Terug' : 'Sluiten', onclick: () => { if (ssView.sub) { ssView.sub = null; ssView.draft = null; renderSS(); } else closeDialog(); } }))));
  const nb = dlg.querySelector('.ss-body'); if (nb && sameView) nb.scrollTop = scroll;   // ook in de kanaal- en roleditor niet naar boven springen
}
const upd = async (s, data, ok) => { try { await updateDoc(doc(db, 'servers', s.id), data); if (ok) toast(ok); return true; } catch (e) { toast(fbErr(e)); return false; } };

function ssOverview(s) {
  const name = h('input', { class: 'inp', maxlength: 30, value: s.name });
  let icon = s.icon || '';
  const prev = h('span', { class: 'ss-icon' });
  const paint = () => prev.replaceChildren(srvAvatar({ ...s, icon }, 64));
  paint();
  const pick = async () => { const f = await pickFile(); if (!f) return; const r = await openCropper(f, 128, 128, { round: true, maxLen: 30000, title: 'Servericoon bijsnijden' }); if (r) { icon = r; paint(); } };
  const save = h('button', { class: 'glow', type: 'button', text: 'Opslaan', onclick: async () => {
    const n = name.value.trim(); if (!n) { toast('Geef de server een naam.'); return; }
    await upd(s, { name: n, icon: icon || deleteField() }, 'Server opgeslagen.');
  } });
  return h('div', {}, h('span', { class: 'set-lbl', text: 'Naam en icoon' }),
    h('div', { class: 'ss-row' }, prev, h('div', { class: 'ss-col' }, name, h('div', { class: 'ss-row' },
      h('button', { class: 'ghost sm', type: 'button', text: 'Icoon kiezen', onclick: pick }), h('button', { class: 'ghost sm', type: 'button', text: 'Icoon wissen', onclick: () => { icon = ''; paint(); } })))),
    h('div', { class: 'dlg-actions' }, save),
    h('span', { class: 'set-lbl', text: 'Uitnodigen' }),
    h('div', { class: 'ss-row' }, h('button', { class: 'glow sm', type: 'button', text: 'Vrienden uitnodigen', onclick: () => openInvite(s) })),
    !s.official && s.ownerId === S.me.uid ? [h('span', { class: 'set-lbl', text: 'Gevaarlijk' }), h('button', { class: 'ghost sm danger', type: 'button', text: 'Server verwijderen', onclick: () => deleteServer(s) })] : null,
    s.official ? h('p', { class: 'hint', text: 'Dit is de officiële server: alleen gebruikers met de moderatorbadge beheren hem, en iedereen is er automatisch lid van.' }) : null);
}

async function saveChannelOrder(s, order) {
  try {
    const batch = writeBatch(db);
    order.forEach((c, i) => {
      const ref = doc(db, 'servers', s.id, 'channels', c.id);
      if (c.virtual) batch.set(ref, { name: c.name, type: c.type, pos: i, createdAt: serverTimestamp() });
      else if (c.pos !== i) batch.update(ref, { pos: i });
    });
    await batch.commit();
  } catch (e) { toast(fbErr(e)); }
}
function ssChannels(s) {
  const list = chanList(s);
  return h('div', {}, h('span', { class: 'set-lbl', text: 'Kanalen' }),
    list.map((c, i) => h('div', { class: 'ss-item' },
      h('span', { class: 'ch-ic', html: chIcon(c) }),
      h('span', { class: 'item-text' }, h('b', { text: c.name }), h('small', { text: (c.type === 'announce' ? 'Nieuwskanaal' : c.type === 'voice' ? 'Spraakkanaal' : c.type === 'tickets' ? 'Ticketkanaal (support)' : c.type === 'forum' ? 'Ideeënkanaal (posts)' : 'Tekstkanaal') + (c.acl?.view ? ' · privé' : '') })),
      h('button', { class: 'icon-btn', type: 'button', html: I.up, disabled: i === 0, 'aria-label': 'Omhoog', onclick: () => { const o = [...list]; [o[i - 1], o[i]] = [o[i], o[i - 1]]; saveChannelOrder(s, o); } }),
      h('button', { class: 'icon-btn', type: 'button', html: I.down, disabled: i === list.length - 1, 'aria-label': 'Omlaag', onclick: () => { const o = [...list]; [o[i + 1], o[i]] = [o[i], o[i + 1]]; saveChannelOrder(s, o); } }),
      h('button', { class: 'icon-btn', type: 'button', html: I.pencil, 'aria-label': 'Bewerken', onclick: () => { ssView.sub = { kind: 'chan', id: c.id }; renderSS(); } }),
      c.id === GENERAL ? null : h('button', { class: 'icon-btn', type: 'button', html: I.trash, 'aria-label': 'Verwijderen', onclick: async () => {
        if (!confirm(`Kanaal #${c.name} verwijderen?`)) return;
        try { await deleteDoc(doc(db, 'servers', s.id, 'channels', c.id)); } catch (e) { toast(fbErr(e)); }
      } }))),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'glow', type: 'button', html: I.plus + 'Kanaal maken', onclick: () => { ssView.sub = { kind: 'chan', id: null }; renderSS(); } })));
}

// naam -> rol of gebruiker (voor de kanaalrechten)
async function resolveTarget(s, raw) {
  const l = String(raw || '').trim().replace(/^@/, '').toLowerCase(); if (!l) return null;
  if (l === 'everyone') return { id: 'everyone', label: '@everyone' };
  const rid = Object.keys(s.roles || {}).find(r => r !== 'everyone' && s.roles[r].name.toLowerCase() === l);
  if (rid) return { id: rid, label: '@' + s.roles[rid].name };
  const u = await uidByName(s, l);
  return u ? { id: 'u:' + u, label: '@' + (PROF[u]?.username || NAME[u] || l) } : null;
}
const targetLabel = (s, t) => t === 'everyone' ? '@everyone' : t.startsWith('u:') ? '@' + (PROF[t.slice(2)]?.username || NAME[t.slice(2)] || 'gebruiker') : s.roles?.[t] ? '@' + s.roles[t].name : '@(verwijderde rol)';

function ssChannelEditor(s, cid) {
  const cur = cid ? chanList(s).find(c => c.id === cid) : null;
  const st = ssView.draft && ssView.draft.cid === cid ? ssView.draft : (ssView.draft = {
    cid, name: cur?.name || '', type: cur?.type || 'text', showAuthor: cur?.showAuthor !== false, notifyAll: cur?.notifyAll === true, userLimit: cur?.userLimit || 8,
    acl: { view: cur?.acl?.view ? [...cur.acl.view] : null, send: cur?.acl?.send ? [...cur.acl.send] : null, manage: cur?.acl?.manage ? [...cur.acl.manage] : null }
  });
  const name = h('input', { class: 'inp', maxlength: 30, value: st.name, placeholder: 'kanaalnaam', oninput: () => { st.name = name.value; } });
  const type = h('select', { class: 'inp', onchange: () => { st.type = type.value; if (st.type === 'announce' && st.acl.send === null && !cur) st.acl.send = []; renderSS(); } },
    h('option', { value: 'text', text: 'Tekstkanaal' }), h('option', { value: 'announce', text: 'Nieuwskanaal (grote berichten in het midden, alleen beheerders sturen)' }),
    h('option', { value: 'voice', text: 'Spraakkanaal (praten met meerdere mensen, max. 8)' }),
    h('option', { value: 'tickets', text: 'Ticketkanaal (support: leden stellen privé een vraag aan het team)' }),
    h('option', { value: 'forum', text: 'Ideeënkanaal (posts met duimpjes en reacties, zoals een forum)' }));
  type.value = st.type;
  const roleOpts = Object.entries(s.roles || {}).filter(([id]) => id !== 'everyone').sort((x, y) => (y[1].pos || 0) - (x[1].pos || 0));
  st.pend = st.pend || {};
  const permBlock = (key, title, offText, onText) => {
    const custom = st.acl[key] !== null, list = st.acl[key] || [];
    const sel = h('select', { class: 'inp', onchange: () => { st.acl[key] = sel.value === 'custom' ? [] : null; renderSS(); } },
      h('option', { value: 'all', text: offText }), h('option', { value: 'custom', text: onText }));
    sel.value = custom ? 'custom' : 'all';
    const add = h('input', { class: 'inp', value: st.pend[key] || '', placeholder: 'Los lid toevoegen: @gebruikersnaam + Enter', oninput: () => { st.pend[key] = add.value; }, onkeydown: async (e) => {
      if (e.key !== 'Enter') return; e.preventDefault();
      const t = await resolveTarget(s, add.value);
      if (!t || t.id === 'everyone') { toast('Geen lid of rol met die naam gevonden.'); return; }
      if (!st.acl[key].includes(t.id)) st.acl[key].push(t.id);
      st.pend[key] = ''; renderSS();
    } });
    const users = list.filter(t => t.startsWith('u:'));
    return h('div', { class: 'ss-perm' }, h('b', { text: title }), sel,
      custom ? [
        roleOpts.length ? h('small', { class: 'hint', text: 'Kies de rollen:' }) : h('small', { class: 'hint', text: 'Er zijn nog geen rollen; maak ze bij het tabblad Rollen.' }),
        roleOpts.map(([id, r]) => tgl(r.name, null, list.includes(id), (on) => { st.acl[key] = on ? [...new Set([...st.acl[key], id])] : st.acl[key].filter(x => x !== id); })),
        users.length ? h('div', { class: 'ss-chips' }, users.map(t => h('span', { class: 'rchip' }, targetLabel(s, t), h('button', { type: 'button', class: 'rchip-x', 'aria-label': 'Verwijderen', text: '×', onclick: () => { st.acl[key] = st.acl[key].filter(x => x !== t); renderSS(); } })))) : null,
        add] : null);
  };
  const save = h('button', { class: 'glow', type: 'button', text: cid ? 'Opslaan' : 'Maken', onclick: async () => {
    const nm = st.name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_\-äëïöüéèà]/g, '').slice(0, 30);
    if (!nm) { toast('Geef het kanaal een naam (letters, cijfers, - of _).'); return; }
    if (chanList(s).some(c => c.id !== cid && c.name === nm)) { toast('Die kanaalnaam bestaat al.'); return; }
    for (const k of ['view', 'send', 'manage']) {   // tekst die nog niet met Enter was toegevoegd, alsnog meenemen
      const raw = (st.pend[k] || '').trim();
      if (raw && st.acl[k] !== null) {
        const t = await resolveTarget(s, raw);
        if (!t || t.id === 'everyone') { toast(`“${raw}” is geen lid of rol van deze server.`); return; }
        if (!st.acl[k].includes(t.id)) st.acl[k].push(t.id);
      }
    }
    if (st.acl.view !== null && !st.acl.view.length && !confirm('Er is geen enkele rol of lid gekozen die dit kanaal mag zien: alleen beheerders zien het dan. Doorgaan?')) return;
    const acl = Object.fromEntries(Object.entries(st.acl).filter(([, v]) => v !== null));
    const hasAcl = Object.keys(acl).length > 0;
    const lim = Math.max(2, Math.min(8, Math.round(+st.userLimit) || 8));
    const vx = st.type === 'voice' ? { userLimit: lim } : (st.notifyAll && st.type !== 'tickets' && st.type !== 'forum' ? { notifyAll: true } : {});
    try {
      const col = collection(db, 'servers', s.id, 'channels');
      if (!cid) await addDoc(col, { name: nm, type: st.type, ...vx, ...(st.type === 'announce' ? { showAuthor: st.showAuthor } : {}), pos: chanList(s).length + 1, ...(hasAcl ? { acl } : {}), createdAt: serverTimestamp() });
      else if (cur.virtual) await setDoc(doc(col, cid), { name: nm, type: st.type, ...vx, ...(st.type === 'announce' ? { showAuthor: st.showAuthor } : {}), pos: -1, ...(hasAcl ? { acl } : {}), createdAt: serverTimestamp() });
      else await updateDoc(doc(col, cid), { name: nm, type: st.type, notifyAll: st.type !== 'voice' && st.type !== 'tickets' && st.type !== 'forum' && st.notifyAll ? true : deleteField(), showAuthor: st.type === 'announce' ? st.showAuthor : deleteField(), userLimit: st.type === 'voice' ? lim : deleteField(), acl: hasAcl ? acl : deleteField() });
      ssView.draft = null; ssView.sub = null; renderSS(); toast('Kanaal opgeslagen.');
    } catch (e) { toast(fbErr(e)); }
  } });
  return h('div', {}, h('span', { class: 'set-lbl', text: cid ? 'Kanaal bewerken' : 'Nieuw kanaal' }), name, type,
    st.type === 'voice' ? [h('span', { class: 'set-lbl', text: 'Spraakkanaal' }),
      h('label', { class: 'ss-perm' }, h('b', { text: 'Maximaal aantal deelnemers' }),
        h('input', { class: 'inp', type: 'number', min: 2, max: 8, value: st.userLimit, oninput: (e) => { st.userLimit = e.target.value; } }),
        h('small', { class: 'hint', text: 'Tussen 2 en 8: het geluid gaat rechtstreeks tussen de deelnemers, dus meer dan 8 is te zwaar voor de toestellen.' }))] : null,
    st.type === 'announce' ? [h('span', { class: 'set-lbl', text: 'Nieuwskanaal' }),
      tgl('Toon wie het bericht stuurde', 'Uit = lezers zien alleen het nieuws, zonder naam of foto van de afzender.', st.showAuthor, (on) => { st.showAuthor = on; })] : null,
    st.type === 'tickets' ? [h('span', { class: 'set-lbl', text: 'Ticketkanaal' }),
      h('p', { class: 'hint', text: 'Leden openen hier een ticket met hun vraag. Alleen de opener en het team zien een ticket. Het team = de eigenaar en iedereen met een rol die "Beheerder" of "Berichten beheren" heeft. Is de vraag opgelost, dan handelt de opener of het team het ticket af: het gesprek wordt dan verwijderd. "Wie mag dit kanaal bekijken?" bepaalt wie tickets kan openen.' })] : null,
    st.type === 'forum' ? [h('span', { class: 'set-lbl', text: 'Ideeënkanaal' }),
      h('p', { class: 'hint', text: 'Leden plaatsen hier een post (titel + tekst), bijvoorbeeld een idee. Iedereen die het kanaal ziet kan duimpje omhoog of omlaag geven en eronder reageren. Wie berichten mag sturen (zie Rechten hieronder) mag posten en reageren. Het team (Berichten beheren) kan een status zetten, vastzetten en verwijderen.' })] : null,
    st.type !== 'voice' && st.type !== 'tickets' && st.type !== 'forum' ? [h('span', { class: 'set-lbl', text: 'Meldingen' }),
      tgl('Iedereen krijgt bij elk bericht een melding', 'Aan = iedereen die dit kanaal mag zien krijgt een melding bij elk nieuw bericht, ook zonder @vermelding en ook als diegene meldingen voor servers of vermeldingen uit heeft staan (alleen Niet storen blijft gelden).', st.notifyAll, (on) => { st.notifyAll = on; })] : null,
    h('span', { class: 'set-lbl', text: 'Rechten in dit kanaal' }),
    permBlock('view', 'Wie mag dit kanaal bekijken?', 'Alle leden', 'Alleen geselecteerde rollen/leden'),
    st.type === 'voice'
      ? permBlock('send', 'Wie mag deelnemen en praten?', 'Alle leden die het kanaal zien', 'Alleen geselecteerde rollen/leden')
      : permBlock('send', 'Wie mag berichten sturen?', 'Alle leden die het kanaal zien', 'Alleen geselecteerde rollen/leden'),
    st.type === 'voice'
      ? permBlock('manage', 'Wie mag deelnemers dempen of uit het kanaal zetten?', 'Alleen rollen met “Berichten beheren”', 'Ook geselecteerde rollen/leden')
      : permBlock('manage', 'Wie mag berichten beheren (verwijderen)?', 'Alleen rollen met “Berichten beheren”', 'Ook geselecteerde rollen/leden'),
    h('div', { class: 'dlg-actions' }, save));
}

function ssRoles(s) {
  const roles = rolesOf(s), me = topPos(s, S.me.uid);
  const rows = Object.entries(roles).sort((a, b) => (b[1].pos || 0) - (a[1].pos || 0));
  const movable = rows.filter(([id, r]) => id !== 'everyone' && (srvSuper(s) || (r.pos || 0) < me));
  const swap = async (id, dir) => {
    const i = movable.findIndex(x => x[0] === id), j = i + dir; if (j < 0 || j >= movable.length) return;
    await upd(s, { [`roles.${movable[i][0]}.pos`]: movable[j][1].pos, [`roles.${movable[j][0]}.pos`]: movable[i][1].pos });
  };
  return h('div', {}, h('span', { class: 'set-lbl', text: 'Rollen' }),
    h('p', { class: 'hint', text: 'Hoger in de lijst = meer gezag. Je kunt alleen rollen beheren die lager staan dan jouw hoogste rol.' }),
    rows.map(([id, r]) => {
      const mv = movable.findIndex(x => x[0] === id), n = id === 'everyone' ? s.members.length : Object.values(s.mroles || {}).filter(a => a.includes(id)).length;
      const editable = id === 'everyone' ? hasPerm(s, 'manageRoles') : (srvSuper(s) || (r.pos || 0) < me);
      return h('div', { class: 'ss-item' },
        h('span', { class: 'rdot', style: safeColor(r.color) ? `background:${r.color}` : null }),
        h('span', { class: 'item-text' }, h('b', { text: id === 'everyone' ? '@everyone' : r.name }), h('small', { text: `${n} ${n === 1 ? 'lid' : 'leden'} · ${(r.perms || []).length} rechten` })),
        id !== 'everyone' && mv >= 0 ? [h('button', { class: 'icon-btn', type: 'button', html: I.up, disabled: mv === 0, 'aria-label': 'Omhoog', onclick: () => swap(id, -1) }),
          h('button', { class: 'icon-btn', type: 'button', html: I.down, disabled: mv === movable.length - 1, 'aria-label': 'Omlaag', onclick: () => swap(id, 1) })] : null,
        editable ? h('button', { class: 'icon-btn', type: 'button', html: I.pencil, 'aria-label': 'Bewerken', onclick: () => { ssView.sub = { kind: 'role', id }; renderSS(); } }) : null);
    }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'glow', type: 'button', html: I.plus + 'Rol maken', onclick: () => { ssView.sub = { kind: 'role', id: null }; renderSS(); } })));
}
function ssRoleEditor(s, rid) {
  const roles = rolesOf(s), cur = rid ? roles[rid] : null, isEv = rid === 'everyone';
  const st = ssView.draft && ssView.draft.rid === rid ? ssView.draft : (ssView.draft = { rid, name: cur?.name || '', color: safeColor(cur?.color) || COLORS[0], perms: [...(cur?.perms || [])] });
  const iAmAdmin = hasPerm(s, 'admin');
  const name = h('input', { class: 'inp', maxlength: 20, value: st.name, disabled: isEv, placeholder: 'rolnaam (zonder spaties)', oninput: () => { st.name = name.value; } });
  const color = h('input', { type: 'color', value: st.color, class: 'ss-color', onchange: () => { st.color = color.value; renderSS(); } });
  const save = h('button', { class: 'glow', type: 'button', text: rid ? 'Opslaan' : 'Maken', onclick: async () => {
    const nm = st.name.trim();
    if (!isEv && (!NAME_RE.test(nm) || ['everyone', 'here'].includes(nm.toLowerCase()))) { toast('Rolnaam: 1–20 tekens, letters/cijfers/_ . - (geen spaties), niet “everyone”.'); return; }
    if (Object.entries(roles).some(([id, r]) => id !== rid && r.name.toLowerCase() === nm.toLowerCase())) { toast('Die rolnaam bestaat al.'); return; }
    const id = rid || 'r_' + Math.random().toString(36).slice(2, 9);
    if (!rid && Object.keys(roles).length >= 24) { toast('Maximaal 24 rollen per server.'); return; }
    const role = { name: isEv ? 'everyone' : nm, color: isEv ? '' : st.color, perms: st.perms.filter(p => PERM_KEYS.includes(p)), pos: cur?.pos ?? 10 };
    const data = {};
    if (!rid) {
      // een nieuwe rol komt onderaan; alle rollen krijgen een eigen volgnummer zodat omhoog/omlaag schuiven altijd werkt
      // (vroeger kregen alle nieuwe rollen hetzelfde nummer en bleef schuiven zonder effect)
      const order = Object.entries(roles).filter(([r]) => r !== 'everyone').sort((a, b) => (b[1].pos || 0) - (a[1].pos || 0));
      order.push([id, role]);
      order.forEach(([r, x], i) => { const pos = (order.length - i) * 10; if (r === id) role.pos = pos; else if ((x.pos || 0) !== pos) data[`roles.${r}.pos`] = pos; });
    }
    const next = { ...roles, [id]: role };
    data[`roles.${id}`] = role; data.permIdx = buildIdx(next);
    if (await upd(s, data, 'Rol opgeslagen.')) { ssView.draft = null; ssView.sub = null; renderSS(); }
  } });
  const del = rid && !isEv ? h('button', { class: 'ghost sm danger', type: 'button', text: 'Rol verwijderen', onclick: async () => {
    if (!confirm(`Rol “${cur.name}” verwijderen? Leden raken deze rol kwijt.`)) return;
    const next = { ...roles }; delete next[rid];
    const data = { [`roles.${rid}`]: deleteField(), permIdx: buildIdx(next) };
    for (const [u, a] of Object.entries(s.mroles || {})) if (a.includes(rid)) { const f = a.filter(x => x !== rid); data[`mroles.${u}`] = f.length ? f : deleteField(); }
    if (await upd(s, data, 'Rol verwijderd.')) {
      ssView.draft = null; ssView.sub = null; renderSS();
      // de rol ook uit de kanaalrechten halen (anders blijft er een "verwijderde rol" staan); lukt dit niet (geen recht Kanalen beheren), dan is dat niet erg
      const hit = (S.channels[s.id] || []).filter(c => ACL_KEYS.some(k => c.acl?.[k]?.includes(rid)));
      if (hit.length) {
        try {
          const b = writeBatch(db);
          for (const c of hit) b.update(doc(db, 'servers', s.id, 'channels', c.id), { acl: Object.fromEntries(ACL_KEYS.filter(k => Array.isArray(c.acl?.[k])).map(k => [k, c.acl[k].filter(x => x !== rid)])) });
          await b.commit();
        } catch (e) { console.warn('Kanaalrechten opschonen mislukt', e); }
      }
    }
  } }) : null;
  return h('div', {}, h('span', { class: 'set-lbl', text: isEv ? 'Rechten van iedereen' : rid ? 'Rol bewerken' : 'Nieuwe rol' }),
    isEv ? h('p', { class: 'hint', text: '@everyone is iedereen in de server. Rechten die je hier aanzet, gelden voor alle leden.' }) : [name,
      h('div', { class: 'ss-row' }, color, COLORS.map(c => h('button', { type: 'button', class: 'ss-sw' + (c === st.color ? ' on' : ''), style: `background:${c}`, 'aria-label': c, onclick: () => { st.color = c; renderSS(); } })))],
    h('span', { class: 'set-lbl', text: 'Rechten' }),
    PERMS.map(([k, t, d]) => tgl(t, d, st.perms.includes(k), (on) => { st.perms = on ? [...new Set([...st.perms, k])] : st.perms.filter(x => x !== k); },
      k === 'admin' && !iAmAdmin ? true : false)),
    k_note(iAmAdmin), h('div', { class: 'dlg-actions' }, del, save));
}
const k_note = (a) => a ? null : h('p', { class: 'hint', text: 'Alleen een beheerder kan het recht “Beheerder” aan een rol geven of weghalen.' });

function ssMembers(s) {
  const q = (ssView.q || '').toLowerCase();
  const box = h('div', { class: 'mlist ss-mlist' });
  const search = h('input', { class: 'inp', placeholder: 'Zoek een lid op naam…', value: ssView.q || '', oninput: () => { ssView.q = search.value; fillRows(); } });
  const fillRows = async () => {
    const qq = (ssView.q || '').trim().toLowerCase();
    let uids = s.members.slice(0, 150);
    if (qq) {
      uids = s.members.filter(u => (PROF[u]?.username || NAME[u] || '').toLowerCase().includes(qq)).slice(0, 60);
      if (!uids.length && qq.length >= 2) { const u = await uidByName(s, qq); if (u) uids = [u]; }
    }
    await Promise.all(uids.map(nameOf));
    if (!box.isConnected && !box.parentNode) { /* dialoog is intussen vervangen */ }
    box.replaceChildren(...(uids.length ? uids : []).map(u => {
      const n = NAME[u] || PROF[u]?.username || '…', act = canActOn(s, u);
      return h('div', { class: 'row ss-mrow' }, dotted(u, n, 38),
        h('span', { class: 'item-text' }, h('b', { style: roleColorStyle(s, u), text: n + (u === S.me.uid ? ' (jij)' : '') }), h('span', { class: 'ss-chips' }, rankTag(s, u), heldRoles(s, u).map(r => roleChip(s, r)))),
        (act || srvSuper(s)) && hasPerm(s, 'manageRoles') ? h('button', { class: 'ghost sm', type: 'button', text: 'Rollen', onclick: () => { ssView.sub = { kind: 'mroles', id: u }; renderSS(); } }) : null,
        act && hasPerm(s, 'kick') && !s.official ? h('button', { class: 'ghost sm danger', type: 'button', text: 'Verwijderen', onclick: async () => {
          if (!confirm(`${n} uit de server zetten?`)) return;
          await upd(s, { members: arrayRemove(u), [`mroles.${u}`]: deleteField() }, n + ' is uit de server gezet.');
        } }) : null);
    }));
    if (!uids.length) box.replaceChildren(h('p', { class: 'hint', text: qq ? 'Geen lid gevonden.' : 'Geen leden.' }));
  };
  fillRows();
  return h('div', {}, h('span', { class: 'set-lbl', text: `Leden (${s.members.length})` }), search, box,
    s.members.length > 150 && !q ? h('p', { class: 'hint', text: 'De eerste 150 leden worden getoond; gebruik het zoekveld voor de rest.' }) : null);
}
function ssMemberRoles(s, uid) {
  const n = NAME[uid] || PROF[uid]?.username || 'lid', mine = topPos(s, S.me.uid), iAmAdmin = hasPerm(s, 'admin');
  const have = new Set(heldRoles(s, uid));
  const avail = Object.entries(s.roles || {}).filter(([id, r]) => id !== 'everyone' && (srvSuper(s) || (r.pos || 0) < mine) && (iAmAdmin || !(r.perms || []).includes('admin')))
    .sort((a, b) => (b[1].pos || 0) - (a[1].pos || 0));
  return h('div', {}, h('span', { class: 'set-lbl', text: 'Rollen van ' + n }),
    avail.length ? avail.map(([id, r]) => tgl(r.name, (r.perms || []).length + ' rechten', have.has(id), async (on) => {
      on ? have.add(id) : have.delete(id);
      const list = [...have, ...heldRoles(s, uid).filter(x => !avail.some(a => a[0] === x))];
      await upd(s, { [`mroles.${uid}`]: list.length ? [...new Set(list)] : deleteField() });
    })) : h('p', { class: 'hint', text: 'Er zijn geen rollen die jij mag toewijzen.' }));
}


/* =====================  online / inactief / offline  =====================
   - presence/{uid}          { state, lastSeen }   publiek leesbaar voor ingelogde gebruikers (per uid, niet opvraagbaar als lijst)
   - presenceSettings/{uid}  { mode, until }       alleen jijzelf (handmatige status, until = 0 betekent voor altijd)
   Schrijven gebeurt zuinig: alleen bij een echte statuswijziging (met minimale tussentijd) of als hartslag. */
const HEARTBEAT = IS_MOBILE ? 60000 : 120000;   // pc: elke 2 min een hartslag; telefoon elke minuut (de pushserver slaat een push over zolang de app open staat: hartslag < 100 s oud)
const MIN_GAP   = 20000;    // nooit vaker dan 1 write per 20 s (rules staan 15 s toe)
const STALE     = 270000;   // geen hartslag in 4,5 min -> bij anderen offline
const PEER_TTL  = 190000;   // andere tabbladen van jezelf (zelfde browser)
// v0.14: op de pc tel je ook als "weg" zodra je 5 minuten niets doet (muis, toetsen, scrollen), ook al blijft het tabblad open staan.
// Daardoor krijg je dan weer meldingen op je telefoon (de pushserver kijkt alleen of je pc 'online' is) en zien vrienden je als inactief.
// Niet op de telefoon: daar blijft "app open" gelden, anders krijg je dubbele meldingen.
const IDLE_AFTER = IS_MOBILE ? Infinity : 5 * 60000;
const LABEL = { online: 'Online', idle: 'Inactief', dnd: 'Niet storen', offline: 'Offline' };
const MODES = [
  ['auto', 'Online', 'Automatisch: online als je de site bekijkt, inactief op de achtergrond'],
  ['idle', 'Inactief', 'Je staat als inactief, ook als je de site bekijkt'],
  ['dnd', 'Niet storen', 'Anderen zien dat je even niet gestoord wilt worden'],
  ['invisible', 'Onzichtbaar', 'Je lijkt offline voor anderen']
];
const DURS = [[15, '15 minuten'], [60, '1 uur'], [480, '8 uur'], [1440, '24 uur'], [0, 'Voor altijd']];
const MODE_KEYS = new Set(MODES.map(m => m[0]));

const P = { data: {}, mob: {}, unsub: {} };   // presence van anderen: data = pc (presence/<uid>), mob = telefoon (presence/<uid>_m)
const NAME = {};                     // uid -> gebruikersnaam (voor de ledenlijst)
const pres = {
  on: false, id: '', settings: { mode: 'auto', until: 0 }, peers: new Map(),
  published: null, lastAt: 0, fails: 0, timer: 0, ping: 0, tick: 0, bc: null, unsubSet: null, lastInput: 0, lastVis: null
};
let membersView = null, watchT = 0;

/* --- eigen handmatige status --- */
function activeManual() {
  const s = pres.settings;
  if (!s || !MODE_KEYS.has(s.mode) || s.mode === 'auto') return null;
  if (s.until && s.until <= Date.now()) return null;   // verlopen -> weer automatisch
  return s.mode;
}
const manualState = () => { const m = activeManual(); return m === 'invisible' ? 'offline' : m; };
const manualExpiry = () => (activeManual() && pres.settings.until) || 0;

/* --- weergave --- */
const RANK = { online: 0, dnd: 1, idle: 2, offline: 3 };
function docState(p) {
  if (!p || p.state === 'offline') return 'offline';
  const ls = p.lastSeen?.toMillis?.();
  if (ls && Date.now() - ls > STALE) return 'offline';
  return p.state;
}
function presState(uid) {
  if (uid === S.me?.uid) return manualState() || 'online';
  const a = docState(P.data[uid]), b = docState(P.mob[uid]);
  return RANK[b] < RANK[a] ? b : a;
}
// 'mobile' als de beste status van een telefoon komt (en niet van een pc)
function presDevice(uid) {
  if (uid === S.me?.uid) return IS_MOBILE ? 'mobile' : 'desktop';
  return RANK[docState(P.mob[uid])] < RANK[docState(P.data[uid])] ? 'mobile' : 'desktop';
}
// v1.3.4: op het profiel staat niet meer "Op telefoon" of "Op pc" als tekst: alleen je eigen status, met het bolletje (of telefoon-icoontje) ervoor
function paintPfState(el) {
  const uid = el.dataset.uid, st = presState(uid), txt = el.dataset.st || '';
  const ic = sIcon(st); if (st !== 'offline' && presDevice(uid) === 'mobile') ic.dataset.dev = 'mobile';
  el.replaceChildren(...(st === 'offline' ? [] : [ic]), txt);
  el.hidden = !txt;
}
function setDot(d) {
  const uid = d.dataset.uid, st = presState(uid);
  d.className = 'dot s-' + st;
  d.dataset.dev = st !== 'offline' && presDevice(uid) === 'mobile' ? 'mobile' : '';   // telefoon-icoontje i.p.v. bolletje
}
const sIcon = (st) => h('i', { class: 'sdot s-' + st });   // simpel gekleurd rondje
function pbadge(uid) { const st = presState(uid); return h('span', { class: 'pbadge s-' + st, 'data-uid': uid, text: LABEL[st] }); }
const ownLabel = () => activeManual() === 'invisible' ? 'Onzichtbaar' : LABEL[presState(S.me.uid)];
const PRES_CAP = 40;   // zoveel leden van één server volg je live (status); daarboven geen aantal online (scheelt veel Firestore-lezingen)
function srvMetaText(s) {
  const n = s.members.length, base = `${n} ${n === 1 ? 'lid' : 'leden'}`;
  return n > PRES_CAP ? base : `${base} · ${s.members.filter(u => presState(u) !== 'offline').length} online`;
}
function renderPresence() {
  if (!S.me) return;
  document.querySelectorAll('.dot[data-uid]').forEach(setDot);
  for (const sel of ['.pbadge', '.plabel']) {
    document.querySelectorAll(sel + '[data-uid]').forEach(el => {
      const st = presState(el.dataset.uid);
      el.className = sel.slice(1) + ' s-' + st; el.textContent = LABEL[st];
    });
  }
  const pill = $('#statusBtn');
  if (pill) {
    pill.replaceChildren(sIcon(presState(S.me.uid)), ownLabel());
    pill.title = statusSummary();
  }
  const c = S.chat;
  if (c?.type === 'dm') {
    const el = $('#peerStatus'), i = dmInfo(c.id);
    if (el && i) {
      const st = presState(i.uid);
      el.textContent = el.dataset.st || '';   // v1.3.3: alleen de eigen status; online/inactief/niet storen/offline zie je aan het bolletje bij de foto
    }
  } else if (c?.type === 'server') {
    const el = $('#srvMeta'), s = serverInfo(c.id);
    if (el && s) el.textContent = srvMetaText(s);
  }
  document.querySelectorAll('.pf-state[data-uid]').forEach(paintPfState);
  membersView?.render();
  LFM.paintAll();
}

/* --- presence van anderen volgen: vrienden + de leden van de server die je nu open hebt --- */
function scheduleWatch() { clearTimeout(watchT); watchT = setTimeout(syncPresenceWatch, 0); }
function syncPresenceWatch() {
  if (!S.me) return;
  const want = new Set(accepted().map(otherId));
  if (S.chat?.type === 'server') {
    const sv = serverInfo(S.chat.id);
    if (sv) {
      // Elk gevolgd lid kost 3 luisteraars (+ een lezing bij elke hartslag). Kleine server: iedereen. Grote server: alleen wie je nu
      // ziet (schrijvers van de geladen berichten), aangevuld tot PRES_CAP.
      if (sv.members.length <= PRES_CAP) sv.members.forEach(u => want.add(u));
      else {
        const pick = new Set(Object.values(S.chat.byId || {}).map(m => m.uid).filter(u => sv.members.includes(u)));
        for (const u of sv.members) { if (pick.size >= PRES_CAP) break; pick.add(u); }
        [...pick].slice(0, PRES_CAP).forEach(u => want.add(u));
      }
    }
  }
  want.delete(S.me.uid);
  for (const u of Object.keys(P.unsub)) {
    if (!want.has(u)) { P.unsub[u](); delete P.unsub[u]; delete P.data[u]; delete P.mob[u]; }
  }
  for (const u of want) {
    if (P.unsub[u]) continue;
    const offP = onSnapshot(doc(db, 'presence', u),
      s => { P.data[u] = s.exists() ? s.data() : null; renderPresence(); }, () => {});
    const offM = onSnapshot(doc(db, 'presence', u + '_m'),
      s => { P.mob[u] = s.exists() ? s.data() : null; renderPresence(); }, () => {});
    const offU = onSnapshot(doc(db, 'users', u),
      s => { PROF[u] = s.exists() ? s.data() : null; onProfChange(u); }, () => {});
    P.unsub[u] = () => { offP(); offM(); offU(); };
  }
  renderPresence();
}

/* --- eigen status publiceren (alleen de "leider"-tab schrijft, zodat meerdere tabs elkaar niet tegenwerken) --- */
const isVisible = () => document.visibilityState === 'visible';
const userIdle = () => Date.now() - pres.lastInput > IDLE_AFTER;
const isActive = () => isVisible() && !userIdle();   // zichtbaar én recent iets gedaan
function announce() { pres.bc?.postMessage({ id: pres.id, vis: isActive() }); }
// invoer van de gebruiker: was je 'weg', dan meteen weer online
let lastInputAt = 0;
function onInput() {
  const now = Date.now();
  if (now - lastInputAt < 1000) return;   // niet op elke muisbeweging rekenen
  lastInputAt = now;
  const wasIdle = userIdle();
  pres.lastInput = now;
  if (wasIdle) { announce(); reconcile(); renderPresence(); liveActive(); }
}
const INPUT_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'focus'];
function onPeer(e) {
  const m = e.data;
  if (!m?.id || m.id === pres.id) return;
  if (m.bye) pres.peers.delete(m.id);
  else {
    const isNew = !pres.peers.has(m.id);
    pres.peers.set(m.id, { vis: !!m.vis, t: Date.now() });
    if (isNew) announce();
  }
  reconcile();
}

async function writeState(state) {
  pres.published = state; pres.lastAt = Date.now();
  try {
    await setDoc(doc(db, 'presence', S.me.uid + (IS_MOBILE ? '_m' : '')), { state, lastSeen: serverTimestamp() });
    pres.fails = 0;
  } catch (e) {
    console.error(e);
    pres.published = null; pres.fails++;
    if (pres.fails === 3) toast(fbErr(e));
    reconcile();   // opnieuw proberen na de minimale tussentijd
  }
}

function reconcile() {
  clearTimeout(pres.timer);
  if (!pres.on || !S.me) return;
  const now = Date.now(), vis = isActive();
  if (vis !== pres.lastVis) { pres.lastVis = vis; announce(); }
  const live = [...pres.peers].filter(([, p]) => now - p.t < PEER_TTL);
  const anyVis = vis || live.some(([, p]) => p.vis);
  const pool = anyVis
    ? [...(vis ? [pres.id] : []), ...live.filter(([, p]) => p.vis).map(([id]) => id)]
    : [pres.id, ...live.map(([id]) => id)];
  if (pool.sort()[0] !== pres.id) {                      // een andere tab regelt het schrijven
    pres.published = null;
    pres.timer = setTimeout(reconcile, 60000);
    return;
  }
  const state = manualState() || (anyVis ? 'online' : 'idle');
  const gap = pres.fails >= 3 ? HEARTBEAT : MIN_GAP;
  let wait;
  if (state !== pres.published) wait = pres.lastAt + gap - now;              // echte wijziging
  else if (state === 'offline') wait = Infinity;                              // onzichtbaar: geen hartslag nodig
  else wait = pres.lastAt + HEARTBEAT - now;                                  // hartslag
  if (wait <= 0) { writeState(state); wait = state === 'offline' ? Infinity : HEARTBEAT; }
  if (vis && IDLE_AFTER < Infinity) wait = Math.min(wait, pres.lastInput + IDLE_AFTER - now + 100);   // op dat moment word je 'inactief'
  const exp = manualExpiry();
  if (exp) wait = Math.min(wait, exp - now + 100);                            // handmatige status verloopt
  if (wait < Infinity) pres.timer = setTimeout(reconcile, Math.max(wait, 500));
}

const onVis = () => { const wasIdle = userIdle(); if (isVisible()) pres.lastInput = Date.now(); announce(); reconcile(); renderPresence(); if (IS_MOBILE || wasIdle) liveActive(); else liveBeat(); };
const onHide = () => pres.bc?.postMessage({ id: pres.id, bye: true });
const onShow = (e) => { if (e.persisted) { pres.published = null; announce(); reconcile(); } };

function startPresence() {
  if (pres.on || !S.me) return;
  Object.assign(pres, {
    on: true, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    settings: { mode: 'auto', until: 0 }, peers: new Map(), published: null, lastAt: 0, fails: 0, lastInput: Date.now(), lastVis: null
  });
  if (IDLE_AFTER < Infinity) for (const ev of INPUT_EVENTS) window.addEventListener(ev, onInput, { passive: true, capture: true });
  try { pres.bc = new BroadcastChannel('infinitum-presence-' + S.me.uid); pres.bc.onmessage = onPeer; }
  catch { pres.bc = null; }
  // pas schrijven nadat je instellingen binnen zijn (anders zou "onzichtbaar" even als online lekken)
  pres.unsubSet = onSnapshot(doc(db, 'presenceSettings', S.me.uid),
    s => { pres.settings = s.data() || { mode: 'auto', until: 0 }; renderPresence(); reconcile(); },
    () => reconcile());
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);
  announce();
  liveStart();
  pres.ping = setInterval(announce, 60000);
  pres.tick = setInterval(renderPresence, 30000);        // verlopen hartslagen -> offline tonen
}

function stopPresence() {
  liveStop();
  pres.on = false;
  clearTimeout(pres.timer); clearInterval(pres.ping); clearInterval(pres.tick);
  for (const ev of INPUT_EVENTS) window.removeEventListener(ev, onInput, { capture: true });
  document.removeEventListener('visibilitychange', onVis);
  window.removeEventListener('pagehide', onHide);
  window.removeEventListener('pageshow', onShow);
  onHide();
  try { pres.bc?.close(); } catch {}
  pres.bc = null; pres.peers = new Map();
  pres.unsubSet?.(); pres.unsubSet = null;
  clearTimeout(watchT);
  for (const u of Object.keys(P.unsub)) { P.unsub[u](); delete P.unsub[u]; }
  P.data = {}; P.mob = {};
  for (const k of Object.keys(NAME)) delete NAME[k];
  membersView = null;
}

/* =====================  zit je achter je pc of in de app? (v0.14)  =====================
   Los van je status (online, onzichtbaar, niet storen...) schrijft elk toestel in liveness/<uid> een eigen hartslag.
   De pushserver (worker.js / functions) stuurt géén melding naar je telefoon zolang je achter je pc zit (app open, laatste 5 min iets gedaan)
   of zolang je in de app op je telefoon zit; dus ook niet als je op onzichtbaar/offline staat. Ga je van je pc af (5 min niets doen),
   dan krijg je op je telefoon één melding met het aantal ongelezen berichten dat nog openstaat.
   Een pc die uit gaat of in slaapstand komt kan dat niet melden: de hartslag verloopt dan na 4,5 min en meldingen komen weer gewoon binnen. */
const LIVE = { on: false, last: 0, timer: 0, away: false, tm: 0 };
const unreadTotal = () => {
  let n = 0;
  for (const x of Object.values(UNREAD.ids)) n += x?.size || 0;
  for (const x of Object.values(SU.ids)) n += x?.size || 0;
  return n;
};
function liveBeat(force = false) {
  if (!LIVE.on || !S.me) return;
  clearTimeout(LIVE.timer);
  const now = Date.now(), gap = now - LIVE.last;
  if (gap < 16000) { LIVE.timer = setTimeout(() => liveBeat(force), 16000 - gap + 200); return; }   // regels: max. 1 write per 15 s
  LIVE.last = now;
  const away = !IS_MOBILE && userIdle();
  setDoc(doc(db, 'liveness', S.me.uid), IS_MOBILE ? { phAt: serverTimestamp(), phVis: isVisible() } : { pcAt: serverTimestamp(), pcAway: away }, { merge: true }).catch(() => {});
  if (!away) sparksSeen();
  if (!IS_MOBILE && away && !LIVE.away) {   // net van je pc af: één melding op je telefoon met wat er nog openstaat
    LIVE.away = true;
    const n = unreadTotal();
    if (n > 0 && CFG.notif.pcQuiet !== false && manualState() !== 'dnd') pushPing({ type: 'digest', n });
  }
  // volgende hartslag, of het moment waarop je 'weg' bent
  let wait = HEARTBEAT;
  if (!IS_MOBILE && !away) wait = Math.min(wait, pres.lastInput + IDLE_AFTER - now + 500);
  LIVE.timer = setTimeout(() => liveBeat(), Math.max(wait, 1000));
}
function liveActive() {   // aangeroepen bij invoer na een pauze en als het tabblad zichtbaar wordt
  if (!LIVE.on) return;
  LIVE.away = false;
  liveBeat(true);
}
function liveStart() { LIVE.on = true; LIVE.away = false; LIVE.last = 0; liveBeat(true); }
function liveStop() { LIVE.on = false; clearTimeout(LIVE.timer); LIVE.timer = 0; }

async function presenceGoOffline() {
  if (!pres.on || !S.me) return;
  const uid = S.me.uid;
  stopPresence();
  try { await setDoc(doc(db, 'presence', uid + (IS_MOBILE ? '_m' : '')), { state: 'offline', lastSeen: serverTimestamp() }); } catch {}
  try { await setDoc(doc(db, 'liveness', uid), IS_MOBILE ? { phAt: serverTimestamp(), phVis: false } : { pcAt: serverTimestamp(), pcAway: true }, { merge: true }); } catch {}
  try { await updateDoc(doc(db, 'sparks', uid), { last_online_at: serverTimestamp() }); } catch {}
}

/* --- eigen status kiezen (klik op je avatar linksboven) --- */
function statusSummary() {
  const m = activeManual();
  if (!m) return 'Nu: automatisch (online als je de site bekijkt, inactief op de achtergrond).';
  const u = pres.settings.until, name = MODES.find(x => x[0] === m)[1];
  if (!u) return `Nu: ${name}, voor altijd.`;
  const d = new Date(u);
  return `Nu: ${name} tot ${dayKey(d) === dayKey(new Date()) ? '' : 'morgen '}${tf.format(d)}.`;
}

function openStatusPicker() {
  if (!S.me) return;
  let sel = activeManual() || 'auto';
  const list = h('div');
  const select = h('select', { class: 'inp' }, ...DURS.map(([m, t]) => h('option', { value: m, text: t })));
  select.value = '60';
  const durRow = h('label', { class: 'field' }, h('span', { text: 'Hoelang?' }), select);
  const err = h('p', { class: 'err' });
  const render = () => {
    list.replaceChildren(...MODES.map(([k, t, d]) => h('button', {
      class: 'item' + (sel === k ? ' active' : ''), type: 'button', onclick: () => { sel = k; render(); }
    },
      sIcon(k === 'auto' ? 'online' : k === 'invisible' ? 'offline' : k),
      h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })))));
    durRow.hidden = sel === 'auto';
  };
  const go = async () => {
    const mins = +select.value;
    const until = sel === 'auto' || !mins ? 0 : Date.now() + mins * 60000;
    try { await setDoc(doc(db, 'presenceSettings', S.me.uid), { mode: sel, until }); closeDialog(); }
    catch (e) { err.textContent = fbErr(e); }
  };
  openDialog(
    h('h3', { text: 'Jouw status' }),
    h('p', { class: 'sub', text: statusSummary() }),
    list, durRow, err,
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow', type: 'button', onclick: go, text: 'Opslaan' })));
  render();
}

// status-knop onder je naam (linksboven)
const statusBtn = h('button', { class: 'status-pill', id: 'statusBtn', type: 'button', onclick: openStatusPicker });
$('#meName').after(statusBtn);

/* --- ledenlijst van de open server --- */
async function nameOf(uid) {
  if (PROF[uid]?.username) return PROF[uid].username;
  if (NAME[uid]) return NAME[uid];
  if (uid === S.me.uid) return S.profile?.username || 'Jij';
  const f = accepted().find(x => x.users.includes(uid));
  if (f?.names?.[uid]) return (NAME[uid] = f.names[uid]);
  try { const d = await getDoc(doc(db, 'users', uid)); return (NAME[uid] = d.data()?.username || 'Onbekend'); }
  catch { return 'Onbekend'; }
}

dlg.addEventListener('close', () => { membersView = null; plansView = null; ssView = null; });

/* =====================  instellingen, meldingen & profiel  =====================
   Instellingen (thema, achtergrond, meldingen, privacy) staan in Firestore: settings/{uid}, dus op al je apparaten hetzelfde.
   In localStorage staat alleen een kopie van thema + achtergrond, zodat de pagina niet even in het verkeerde thema flitst.
   Profielgegevens (foto, banner, bio, links) staan in users/{uid}. */
const SET_KEY = 'infinitum-settings';
// tier: 'free' = voor iedereen, 'plus' = Infinitum+ (en Prime), 'prime' = alleen Infinitum Prime
const BGS = [
  { id: 'cosmos',  name: 'Kosmos',        file: 'hero-background.svg', tier: 'free' },
  { id: 'aurora',  name: 'Aurora',        file: 'bg-aurora.svg',       tier: 'free' },
  { id: 'sunset',  name: 'Zonsondergang', file: 'bg-sunset.svg',       tier: 'free' },
  { id: 'ocean',   name: 'Oceaan',        file: 'bg-ocean.svg',        tier: 'free' },
  { id: 'nevel',   name: 'Nevel',         file: 'bg-nevel.svg',        tier: 'plus' },
  { id: 'neon',    name: 'Neon Stad',     file: 'bg-neon.svg',         tier: 'plus' },
  { id: 'bergen',  name: 'Bergen',        file: 'bg-bergen.svg',       tier: 'plus' },
  { id: 'kristal', name: 'Kristal',       file: 'bg-kristal.svg',      tier: 'plus' },
  { id: 'melkweg', name: 'Gouden Melkweg', file: 'bg-melkweg.svg',     tier: 'prime' },
  { id: 'aarde',   name: 'Aarde',          file: 'bg-aarde.svg',        tier: 'prime' }
];
const CUSTOM_BG = { id: 'custom', name: 'Eigen achtergrond', tier: 'plus' };   // eigen upload (Infinitum+), staat als afbeelding in settings/{uid}.customBg
const CUSTOM_KEY = 'infinitum-custombg';   // lokale kopie, zodat je eigen achtergrond direct zichtbaar is
const CUSTOM_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const CUSTOM_MAX = 260000;
const validCustom = (s) => typeof s === 'string' && s.length <= CUSTOM_MAX && CUSTOM_RE.test(s);
const TIER_RANK = { free: 0, plus: 1, prime: 2 };
const tierAtLeast = (t) => TIER_RANK[tierKey(S.profile)] >= TIER_RANK[t];
const bgInfo = (id) => BGS.find(b => b.id === id) || (id === 'custom' ? CUSTOM_BG : null);
// mag je deze achtergrond gebruiken? Zolang het profiel nog niet geladen is vertrouwen we de bewaarde keuze.
const bgAllowed = (id) => { const b = bgInfo(id); return !!b && (!S.profile || tierAtLeast(b.tier)); };
const DEF_CFG = { theme: 'dark', bg: 'cosmos', perf: 'auto', voicefx: null, customBg: '', profileClick: true, pins: [], privacy: { readReceipts: true }, lastfm: { user: '', show: true, prompt: 'ask', bg: false, src: '' }, notif: { desktop: false, sound: true, dm: true, server: true, mention: true, requests: true, preview: true, pcQuiet: true } };
const cloneDef = () => JSON.parse(JSON.stringify(DEF_CFG));
// bouwt een geldige instellingen-set uit onbekende data (Firestore of de oude localStorage-versie)
function mergeCfg(r) {
  r = r && typeof r === 'object' ? r : {};
  const o = cloneDef();
  if (['dark', 'light', 'system'].includes(r.theme)) o.theme = r.theme;
  if (validCustom(r.customBg)) o.customBg = r.customBg;
  if (r.voicefx && typeof r.voicefx === 'object' && !Array.isArray(r.voicefx)) o.voicefx = syncFx(r.voicefx);   // v1.0.19 spraak & geluid (microfoon, ruisonderdrukking)
  if (['auto', 'on', 'off'].includes(r.perf)) o.perf = r.perf;   // v1.0.13 prestatiemodus (lichte modus)
  if (BGS.some(b => b.id === r.bg) || (r.bg === 'custom' && o.customBg)) o.bg = r.bg;
  if (typeof r.profileClick === 'boolean') o.profileClick = r.profileClick;
  if (Array.isArray(r.pins)) o.pins = [...new Set(r.pins.filter(x => typeof x === 'string' && x && x.length <= 80))].slice(0, MAX_PINS);
  if (typeof r.privacy?.readReceipts === 'boolean') o.privacy.readReceipts = r.privacy.readReceipts;
  // pb62 muziekstatus: alleen nog de desktopapp. Oude bronnen (Last.fm, Discord, ListenBrainz) en 'ook offline tonen' worden genegeerd.
  if (typeof r.lastfm?.show === 'boolean') o.lastfm.show = r.lastfm.show;
  if (r.lastfm?.prompt === 'never') o.lastfm.prompt = 'never';
  if (r.lastfm?.src === 'desktop') o.lastfm.src = 'desktop';
  for (const k of Object.keys(o.notif)) if (typeof r.notif?.[k] === 'boolean') o.notif[k] = r.notif[k];
  return o;
}
const CFG = (() => {
  try {
    const r = JSON.parse(localStorage.getItem(SET_KEY) || '{}');
    r.customBg = localStorage.getItem(CUSTOM_KEY) || '';
    r.perf = localStorage.getItem('infinitum-perf') || 'auto';   // lokale kopie van de prestatiekeuze
    return mergeCfg(r);
  } catch { return cloneDef(); }
})();
function resetPrivateCfg() { const d = cloneDef(); CFG.profileClick = d.profileClick; CFG.privacy = d.privacy; CFG.notif = d.notif; CFG.lastfm = d.lastfm; CFG.voicefx = d.voicefx; }

const cacheLook = () => {
  try { localStorage.setItem(SET_KEY, JSON.stringify({ theme: CFG.theme, bg: CFG.bg })); } catch {}
  try { CFG.perf === 'auto' ? localStorage.removeItem('infinitum-perf') : localStorage.setItem('infinitum-perf', CFG.perf); } catch {}   // index.html leest dit meteen bij het laden
  try { CFG.customBg ? localStorage.setItem(CUSTOM_KEY, CFG.customBg) : localStorage.removeItem(CUSTOM_KEY); } catch {}
};
let setTimer = 0;
function saveSetNow() {
  clearTimeout(setTimer); setTimer = 0;
  if (S.profile && !bgAllowed(CFG.bg)) CFG.bg = 'cosmos';   // abonnement weg? Dan terug naar een gratis achtergrond
  cacheLook();
  if (!S.me) return;
  const data = {
    theme: CFG.theme, bg: CFG.bg, perf: CFG.perf, profileClick: CFG.profileClick, pins: (CFG.pins || []).slice(0, MAX_PINS),
    privacy: { readReceipts: CFG.privacy.readReceipts }, notif: { ...CFG.notif }
  };
  if (CFG.voicefx) data.voicefx = { ...CFG.voicefx };
  if (CFG.customBg && (!S.profile || tierAtLeast('plus'))) data.customBg = CFG.customBg;
  // pb62: altijd meesturen, ook als er niets (meer) gekoppeld is. Anders bleef bij Ontkoppelen de oude koppeling in je account staan en kwam die terug.
  data.lastfm = { user: '', show: CFG.lastfm.show, prompt: CFG.lastfm.prompt, bg: false };
  if (CFG.lastfm.src === 'desktop') data.lastfm.src = 'desktop';
  setDoc(doc(db, 'settings', S.me.uid), data).catch(e => toast(fbErr(e)));
}
// wijzigingen worden even gebundeld (bespaart schrijfacties op de gratis Firebase-versie)
const saveSet = () => { cacheLook(); clearTimeout(setTimer); setTimer = setTimeout(saveSetNow, 700); };
// v1.0.19: elke wijziging in Instellingen -> Spraak & geluid gaat (gebundeld) naar je account; de gekozen microfoon blijft op dit toestel
onFx((fx) => { if (!S.me) return; const v = syncFx(fx); if (JSON.stringify(v) === JSON.stringify(CFG.voicefx)) return; CFG.voicefx = v; saveSet(); });

// klik op een profielfoto in de zijbalk opent het profiel (instelbaar bij Instellingen -> Profielen)
const rrOn = () => RR.enabled && CFG.privacy.readReceipts;
const applyProfileClick = () => { document.documentElement.dataset.pfclick = CFG.profileClick ? '1' : ''; };
applyProfileClick();

const lightMq = matchMedia('(prefers-color-scheme: light)');
function applyAppearance() {
  const r = document.documentElement;
  const theme = CFG.theme === 'system' ? (lightMq.matches ? 'light' : 'dark') : CFG.theme;
  r.dataset.theme = theme;
  let bg = bgAllowed(CFG.bg) && (CFG.bg !== 'custom' || CFG.customBg) ? CFG.bg : 'cosmos';
  if (bg === 'custom') r.style.setProperty('--bg-custom', `url("${CFG.customBg}")`); else r.style.removeProperty('--bg-custom');
  r.dataset.bg = bg;
  const sch = applyScheme();   // Sparks stap 11: een kleurenschema uit de shop gaat boven het gewone thema
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', sch ? sch.vars['--sch-base'] : theme === 'light' ? '#eef0ff' : '#050816');
  refreshAvatars();   // Sparks stap 13+: de leesbare tekstkleur op wolkjes en namen hangt af van het thema of schema
}
lightMq.addEventListener?.('change', () => { if (CFG.theme === 'system') applyAppearance(); });

/* --- prestatiemodus (v1.0.13) ---
   De keuze (auto / aan / uit) staat in je account (settings/{uid}.perf) en dus op al je apparaten; een lokale kopie in localStorage
   zorgt dat index.html hem meteen toepast. 'auto' beslist per apparaat: aan bij weinig geheugen/processorkernen,
   databesparing of "minder beweging" in het systeem. Wil je op één apparaat altijd licht draaien, kies dan 'Aan'. */
const perfPref = () => CFG.perf;
function perfSlow() {
  const cn = navigator.connection || {};
  return !!cn.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !!(navigator.deviceMemory && navigator.deviceMemory <= 4) || !!(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
}
const perfOn = () => CFG.perf === 'on' || (CFG.perf === 'auto' && perfSlow());
function applyPerf() { document.documentElement.dataset.perf = perfOn() ? '1' : ''; if (document.documentElement.dataset.scheme) setTimeout(applyScheme); }   // het schema-paneel is in de prestatiemodus minder doorschijnend (later: applyPerf draait al tijdens het laden)
function setPerfPref(v) { CFG.perf = v; saveSet(); applyPerf(); }
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyPerf);
applyPerf();

$('#settingsBtn').innerHTML = I.gear;
$('#settingsBtn').addEventListener('click', () => {
  // in de instellingen? Dan terug naar waar je was (tabblad + open gesprek blijven bewaard)
  if (S.tab === 'settings') setTab(S.prevTab && S.prevTab !== 'settings' ? S.prevTab : 'dms');
  else { S.prevTab = S.tab; setTab('settings'); }
});

/* --- meldingen --- */
let audioCtx;
function beep() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    [[880, 0], [1175, .11]].forEach(([f, d]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(.12, t + d + .01);
      g.gain.exponentialRampToValueAtTime(.001, t + d + .22);
      o.connect(g).connect(audioCtx.destination);
      o.start(t + d); o.stop(t + d + .25);
    });
  } catch {}
}
const canDesktop = () => 'Notification' in window && Notification.permission === 'granted';

/* Zit je op de pc (online, recente hartslag in presence/<uid>)? Dan houdt de telefoon zich stil (instelbaar: Instellingen -> Meldingen).
   De pushserver (worker.js / functions) doet hetzelfde voor pushmeldingen; dit stuk is voor meldingen die de app zelf toont. */
const PCQ = { unsub: null, data: null };
const pcActive = () => {
  const d = PCQ.data, t = d?.pcAt?.toMillis?.() || 0;
  return !!d && !d.pcAway && Date.now() - t < 270000;   // pc open en de laatste 5 min iets gedaan, ongeacht je status
};
function syncPcWatch() {
  const want = !!S.me && IS_MOBILE && CFG.notif.pcQuiet !== false;
  if (want && !PCQ.unsub) PCQ.unsub = onSnapshot(doc(db, 'liveness', S.me.uid), s => { PCQ.data = s.exists() ? s.data() : null; }, () => {});
  else if (!want && PCQ.unsub) { PCQ.unsub(); PCQ.unsub = null; PCQ.data = null; }
}
const phoneQuiet = () => IS_MOBILE && CFG.notif.pcQuiet !== false && pcActive();

// kind: 'dm' | 'server' | 'requests'. Bij "Niet storen" komt er niets binnen.
// meldingsicoon: profielfoto van de afzender, anders een gekleurde vlak met zijn/haar letter (net als in de app), anders het logo.
// Altijd met dezelfde afgeronde hoeken als de avatars in de app (.avatar: 30%).
const NOTIF_LOGO = 'assets/icons/icon-192.png';
async function notifIcon(from) {
  try {
    if (!from || !from.uid) return NOTIF_LOGO;
    const N = 128, r = N * 0.3;
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d');
    g.beginPath(); g.moveTo(r, 0); g.arcTo(N, 0, N, N, r); g.arcTo(N, N, 0, N, r); g.arcTo(0, N, 0, 0, r); g.arcTo(0, 0, N, 0, r); g.closePath(); g.clip();
    const pic = safeImg(PROF[from.uid]?.avatar);
    if (pic) {
      const img = new Image(); img.src = pic; await img.decode();
      const m = Math.min(img.naturalWidth, img.naturalHeight);
      g.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, N, N);
    } else {
      if (!(from.uid in PROF)) loadProfiles([from.uid]);   // voor de volgende melding
      const hu = hash(from.uid) % 360, gr = g.createLinearGradient(0, 0, N, N);
      gr.addColorStop(0, `hsl(${hu} 80% 62%)`); gr.addColorStop(1, `hsl(${(hu + 70) % 360} 80% 52%)`);
      g.fillStyle = gr; g.fillRect(0, 0, N, N);
      g.fillStyle = '#fff'; g.font = '700 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(letterOf(from.name), N / 2, N / 2 + 3);
    }
    return c.toDataURL('image/png');
  } catch { return NOTIF_LOGO; }
}
/* pb128: één melding per chat (tag infinitum-dm:<id> of infinitum-server:<server>:<kanaal>). Lees je die chat (hier of op een ander apparaat),
   dan halen we de melding weg, ook uit het meldingencentrum van Windows/macOS (desktopapp 1.1.17) en van de browser. */
const NT = new Map(), NT_OBJ = new Map();   // tag -> { seen: had de chat al ongelezen berichten na de melding }, en losse Notification-objecten
const ntTag = (open, kind) => { const m = /^server:([^:]+):(.*)$/.exec(open || ''); return 'infinitum-' + (m ? `server:${m[1]}:${m[2] && m[2] !== 'undefined' ? m[2] : GENERAL}` : open || kind); };
const ntUnread = (tag) => { const o = tag.slice(10), m = /^server:([^:]+):(.*)$/.exec(o); return o.startsWith('dm:') ? unreadOf(o.slice(3)) : m ? chanUnread(m[1], m[2]) : -1; };   // -1 = geen chat
async function ntClose(tag) {
  NT.delete(tag);
  try { NT_OBJ.get(tag)?.close(); } catch {}
  NT_OBJ.delete(tag);
  try { const reg = await navigator.serviceWorker?.getRegistration?.(); for (const n of (await reg?.getNotifications?.({ tag })) || []) n.close(); } catch {}
}
function ntSync() {   // bij elke verandering in ongelezen: is een chat met een melding nu gelezen, dan de melding weg
  for (const [tag, x] of NT) { const u = ntUnread(tag); if (u > 0) x.seen = true; else if (u === 0 && x.seen) ntClose(tag); }
}
function notify(kind, title, body, go, open = '', from = null) {
  if ((kind !== 'channel' && !CFG.notif[kind]) || manualState() === 'dnd' || phoneQuiet()) return;   // 'channel' (kanaalmeldingen van admins) staat altijd aan
  if (CFG.notif.sound) beep();
  const text = CFG.notif.preview ? body : 'Nieuw bericht';
  if (isVisible() && document.hasFocus()) { toast(`${title}: ${text}`); return; }
  if (CFG.notif.desktop && canDesktop() && !localStorage.getItem('infinitum-push')) {
    const tag = ntTag(open, kind), opts = { body: text, icon: NOTIF_LOGO, badge: 'assets/icons/badge-96.png', tag, data: { open } };
    if (ntUnread(tag) >= 0) NT.set(tag, { seen: ntUnread(tag) > 0 });
    (async () => {
      opts.icon = await notifIcon(from);
      try { const reg = await navigator.serviceWorker?.ready; if (reg?.showNotification) { await reg.showNotification(title, opts); return; } } catch {}
      try { const n = new Notification(title, opts); NT_OBJ.set(tag, n); n.onclick = () => { window.focus(); go?.(); n.close(); }; } catch {}
    })();
  }
}
function checkNewRequests() {
  if (!S.me) return;
  const inc = incoming();
  if (S.reqSeen) {
    for (const f of inc) if (!S.reqSeen.has(f.id)) notify('requests', otherName(f), 'wil vrienden worden', () => setTab('friends'), 'requests', { uid: otherId(f), name: otherName(f) });
  }
  S.reqSeen = new Set(inc.map(f => f.id));
}
async function showSwNotification(title, body, open = '', tag = 'infinitum-test') {
  const reg = await navigator.serviceWorker?.ready;
  if (!reg?.showNotification) throw new Error('Geen service worker');
  await reg.showNotification(title, { body, icon: 'assets/icons/icon-192.png', badge: 'assets/icons/badge-96.png', tag, data: { open } });
}
async function testNotify() {
  if (CFG.notif.sound) beep();
  if (!canDesktop()) { toast('Zo zien je meldingen eruit. (Zet bureaubladmeldingen of pushmeldingen aan om ook echte meldingen te krijgen.)'); return; }
  try { await showSwNotification(myTier().name, 'Zo zien je meldingen eruit.'); }
  catch (e) { console.warn(e); try { new Notification(myTier().name, { body: 'Zo zien je meldingen eruit.', icon: myTier().icon }); } catch { toast('Melding tonen mislukt.'); } }
}
const permText = () => !('Notification' in window) ? 'Je browser ondersteunt geen bureaubladmeldingen.'
  : Notification.permission === 'denied' ? 'Meldingen zijn geblokkeerd in je browser. Sta ze toe via het slotje naast de adresbalk.'
  : Notification.permission === 'granted' ? 'De browser geeft toestemming voor bureaubladmeldingen.'
  : 'De browser vraagt toestemming zodra je bureaubladmeldingen aanzet.';

/* --- webapp installeren + pushmeldingen (ook als de app dicht is of je telefoon op slot zit) ---
   Per toestel: een FCM-token in Firestore -> pushTokens/<token> { uid, ua, updatedAt }. De Cloud Function (map functions/)
   stuurt daar een bericht naartoe bij een nieuw bericht, vriendschapsverzoek of melding. */

// Vraagt de push-dienst (Cloudflare Worker) een melding te sturen. Mislukt dit, dan merkt de gebruiker er niets van.
async function pushPing(payload) {
  if (!PUSH_URL || !auth.currentUser) return null;
  try {
    const idt = await auth.currentUser.getIdToken();
    const r = await fetch(PUSH_URL.replace(/\/$/, '') + '/notify', {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idt },
      body: JSON.stringify(BACKEND === 'pocketbase' ? { ...payload, backend: 'pocketbase' } : payload)   // stap 10: de Worker leest dan PocketBase
    });
    return await r.json().catch(() => null);
  } catch (e) { console.warn('Pushmelding aanvragen mislukt:', e); return null; }
}
const PUSH_FLAG = 'infinitum-push';
const PUSH = { token: '', busy: false };
const pushReady = () => !!VAPID_KEY;

async function pushRegister() {
  const reg = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(fbApp), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error('Geen pushtoken ontvangen.');
  await setDoc(doc(db, 'pushTokens', token), { uid: S.me.uid, ua: navigator.userAgent.slice(0, 120), updatedAt: serverTimestamp() });
  PUSH.token = token;
  try { localStorage.setItem(PUSH_FLAG, token); } catch {}
  return token;
}
async function pushEnable() {
  if (!pushReady()) throw new Error('Pushmeldingen zijn nog niet ingesteld (VAPID-sleutel ontbreekt in js/firebase.js).');
  if (!(await pushSupported())) throw new Error(isIOS() && !isStandalone()
    ? 'Op iPhone/iPad werken pushmeldingen alleen als je Infinitum eerst op je beginscherm zet (Deel → Zet op beginscherm).'
    : 'Deze browser ondersteunt geen pushmeldingen.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Toestemming geweigerd. Sta meldingen toe in de instellingen van je browser of telefoon.');
  await pushRegister();
  CFG.notif.desktop = true; saveSet();
}
async function pushDisable() {
  const token = PUSH.token || localStorage.getItem(PUSH_FLAG) || '';
  try { if (token) await deleteDoc(doc(db, 'pushTokens', token)); } catch {}
  try { await deleteToken(getMessaging(fbApp)); } catch {}
  PUSH.token = ''; try { localStorage.removeItem(PUSH_FLAG); } catch {}
}
// bij uitloggen: dit toestel koppelt los van dit account (token blijft bestaan voor de volgende login)
async function pushDetach() {
  const token = PUSH.token || localStorage.getItem(PUSH_FLAG) || '';
  if (!token || !S.me) return;
  try { await deleteDoc(doc(db, 'pushTokens', token)); } catch {}
}
// bij elke start: token vernieuwen en aan het huidige account koppelen
async function pushRefresh() {
  try {
    if (!pushReady() || !localStorage.getItem(PUSH_FLAG) || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (!(await pushSupported())) return;
    await pushRegister();
  } catch (e) { console.warn('Push vernieuwen mislukt:', e); }
}

// naar een gesprek e.d. springen vanuit een melding ("dm:<id>", "server:<id>", "inbox", "requests", "admin")
let pendingOpen = (() => {
  try { const q = new URLSearchParams(location.search).get('open'); if (q) { history.replaceState(null, '', location.pathname); return q; } } catch {}
  return '';
})();
function applyOpen(target = pendingOpen, tries = 0) {
  if (!target || !S.me) return;
  pendingOpen = '';
  const [kind, id, cid, tid] = String(target).split(':');
  if (kind === 'ticket') { goTicket(id, cid, tid, tries); return; }
  if (kind === 'forum') { goForum(id, cid, tid, tries); return; }
  if (kind === 'dm' || kind === 'server') {
    const ready = kind === 'dm' ? !!dmInfo(id) : !!serverInfo(id);
    if (!ready) { if (tries < 12) setTimeout(() => applyOpen(target, tries + 1), 400); return; }
    if (kind === 'dm') S.activeDm = id; else { S.activeServer = id; S.activeChannel = cid || null; }
    S.tab = kind === 'dm' ? 'dms' : 'servers'; renderTabs(); renderSidebar(true); showMain();
  } else if (kind === 'inbox') { goPage('inbox'); setView('main'); }
  else if (kind === 'requests') setTab('friends');
  else if (kind === 'streakr') setTab('streakr');
  else if (kind === 'sparks') { if (sparksVisible()) { NAV.sparks = 'quests'; setTab('sparks'); } }   // v1.3.4: melding "Binnenkort gaan er Sparks af"
  else if (kind === 'admin') { goPage('admin', 'requests'); setView('main'); }
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'open') { pendingOpen = e.data.open || ''; applyOpen(); } });

const INSTALL_VID = 'https://infinitum-chat.github.io/vids/installeren.html';   // uitlegvideo bij "Installeer Infinitum als app"
function appItem(item) {
  const box = h('div', { class: 'app-card' });
  const tx = h('div', { class: 'tog-text' });
  const vidBtn = () => h('button', { class: 'ghost sm app-vid', type: 'button', text: 'Bekijk de uitleg (video)', onclick: () => openIntro(INSTALL_VID, false, 'Uitleg: Infinitum installeren') });
  const ios = isIOS();
  if (isStandalone()) {
    tx.append(h('b', { text: 'Infinitum is geïnstalleerd' }), h('small', { text: 'Je gebruikt Infinitum als app op dit toestel.' }));
    box.append(tx);
  } else if (INST.ev) {
    tx.append(h('b', { text: 'Installeer Infinitum als app' }), h('small', { text: 'Eigen icoon op je beginscherm, schermvullend en met pushmeldingen.' }), vidBtn());
    box.append(tx, h('button', { class: 'glow sm', type: 'button', text: 'Installeren', onclick: async () => {
      const ev = INST.ev; if (!ev) return;
      ev.prompt(); try { await ev.userChoice; } catch {}
      INST.ev = null; renderSettings();
    } }));
  } else {
    tx.append(h('b', { text: 'Installeer Infinitum als app' }), h('small', { text: 'Eigen icoon op je beginscherm, schermvullend en met pushmeldingen.' }),
      h('ol', { class: 'app-steps' },
        ios
          ? [h('li', {}, 'Open deze site in ', h('b', { text: 'Safari' }), '.'), h('li', {}, 'Tik op ', h('b', { text: 'Deel' }), ' (vierkantje met pijl).'), h('li', {}, 'Kies ', h('b', { text: 'Zet op beginscherm' }), ' en tik op Voeg toe.')]
          : [h('li', {}, 'Open het menu van je browser (', h('b', { text: '⋮' }), ').'), h('li', {}, 'Kies ', h('b', { text: 'App installeren' }), ' of ', h('b', { text: 'Toevoegen aan startscherm' }), '.')]),
      vidBtn());
    box.append(tx);
  }
  return item('app installeren beginscherm download telefoon', true, box);
}

function pushItem(item, permNote) {
  const cb = h('input', { type: 'checkbox' });
  const small = h('small', { text: 'Krijg een melding bij nieuwe berichten, ook als Infinitum dicht is of je scherm op slot zit. Geldt alleen voor dit toestel.' });
  const note = h('p', { class: 'perm-note' });
  const on = !!localStorage.getItem(PUSH_FLAG) && 'Notification' in window && Notification.permission === 'granted';
  cb.checked = on;
  if (!pushReady()) note.textContent = 'Nog niet ingesteld: de beheerder moet eerst de VAPID-sleutel in js/firebase.js plakken (zie README).';
  else if (isIOS() && !isStandalone()) note.textContent = 'Op iPhone/iPad werken pushmeldingen alleen nadat je Infinitum op je beginscherm hebt gezet (zie hierboven).';
  cb.addEventListener('change', async () => {
    if (PUSH.busy) { cb.checked = !cb.checked; return; }
    PUSH.busy = true; cb.disabled = true; note.textContent = '';
    try {
      if (cb.checked) { await pushEnable(); note.textContent = 'Pushmeldingen staan aan op dit toestel.'; }
      else { await pushDisable(); note.textContent = 'Pushmeldingen staan uit op dit toestel.'; }
    } catch (e) { cb.checked = !cb.checked; note.textContent = e?.message || 'Er ging iets mis.'; }
    finally { PUSH.busy = false; cb.disabled = false; }
  });
  const row = h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'Pushmeldingen op dit toestel' }), small), cb, h('i'));
  const test = h('button', { class: 'ghost sm', type: 'button', text: 'Testpush via de server sturen', onclick: async () => {
    if (!PUSH.token && !localStorage.getItem(PUSH_FLAG)) { note.textContent = 'Zet eerst pushmeldingen aan.'; return; }
    if (!PUSH_URL) { note.textContent = 'De pushserver is nog niet ingesteld: de beheerder moet PUSH_URL in js/firebase.js invullen.'; return; }
    note.textContent = 'Bezig…';
    const r = await pushPing({ type: 'test' });
    if (!r) note.textContent = 'Geen antwoord van de pushserver. Controleer PUSH_URL en of de Worker draait.';
    else if (!r.ok) note.textContent = 'Niet verstuurd: ' + (r.reason || 'onbekende reden');
    else note.textContent = `Testpush onderweg naar ${r.tokens} toestel${r.tokens === 1 ? '' : 'len'}: je krijgt hem binnen een paar seconden. Sluit de app of vergrendel je scherm voor de echte test.`;
  } });
  return item('push meldingen notificaties telefoon achtergrond app test', false, row, note, test);
}

/* --- achtergronden: popup met meer, upgrade-vraag en eigen upload --- */
function askUpgrade(tier, what) {
  const t = TIERS[tier];
  openDialog(
    h('h3', { text: `${t.name} nodig` }),
    h('p', { class: 'sub', text: `${what} is er voor leden met ${t.name}. Bekijk de abonnementen of vraag gratis een upgrade aan.` }),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' }),
      h('button', { class: 'glow', type: 'button', onclick: () => openPlans(), text: 'Bekijk abonnementen' })));
}

async function pickCustomBg(after) {
  if (!tierAtLeast('plus')) { askUpgrade('plus', 'Een eigen achtergrond uploaden'); return; }
  const file = await pickFile();
  if (!file) return;
  if (!file.type.startsWith('image/')) { toast('Kies een afbeelding (jpg, png, webp of gif).'); return; }
  const s = await openCropper(file, 1280, 720, { maxLen: 240000, title: 'Achtergrond bijsnijden' });
  if (!s) return;
  CFG.customBg = s; CFG.bg = 'custom';
  saveSet(); applyAppearance(); after?.();
  toast('Je eigen achtergrond staat aan.');
}

function openBgPicker(after) {
  const tiles = [];
  const paint = () => tiles.forEach(([b, el]) => el.classList.toggle('active', CFG.bg === b.id));
  const tile = (b) => {
    const ok = tierAtLeast(b.tier);
    const el = h('button', {
      class: 'bg-opt bgp-tile' + (b.tier === 'prime' ? ' prime' : '') + (ok ? '' : ' locked'),
      type: 'button', title: b.name, 'aria-label': b.name + (ok ? '' : ' (vergrendeld)'),
      onclick: () => {
        if (!bgAllowed(b.id)) { askUpgrade(b.tier, `De achtergrond "${b.name}"`); return; }
        CFG.bg = b.id; saveSet(); applyAppearance(); paint(); after?.();
      }
    },
      h('span', { class: 'bg-thumb', style: `background-image:url(assets/${b.file})` }, ok ? null : h('span', { class: 'bg-lock', html: I.lock })),
      h('span', { class: 'bg-name' }, b.name));
    tiles.push([b, el]);
    return el;
  };
  const group = (tier, text, list, cls = '') => h('section', { class: 'bgp-group' },
    h('p', { class: 'bgp-head' }, h('img', { src: TIERS[tier].icon, alt: '' }), h('span', { text }),
      tierAtLeast(tier) ? null : h('span', { class: 'tier-chip', text: 'Vergrendeld' })),
    h('div', { class: 'bg-grid bgp-grid ' + cls }, list.map(tile)));
  openDialog(
    h('h3', { text: 'Meer achtergronden' }),
    h('p', { class: 'sub', text: 'Kies een ingebouwde achtergrond. Vergrendelde achtergronden horen bij een abonnement.' }),
    group('plus', 'Infinitum+', BGS.filter(b => b.tier === 'plus')),
    group('prime', 'Infinitum Prime', BGS.filter(b => b.tier === 'prime'), 'one'),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' })));
  dlg.classList.add('wide', 'bgs');
  paint();
}

/* --- instellingenpagina --- */
function renderSettings() {
  const THEMES = [['dark', 'Donker', I.moon], ['light', 'Licht', I.sun], ['system', 'Systeem', I.monitor]];
  const mark = () => {
    themeBtns.forEach((el, i) => el.classList.toggle('active', THEMES[i][0] === CFG.theme));
    paintBgs();
  };
  const themeBtns = THEMES.map(([k, t, ic]) => h('button', {
    class: 'opt', type: 'button',
    onclick: () => { CFG.theme = k; saveSet(); applyAppearance(); mark(); }
  }, h('span', { class: 'opt-ic', html: ic }), t));

  // prestaties (v1.0.13): bewaard in je account
  const PERFS = [['auto', 'Automatisch'], ['on', 'Aan'], ['off', 'Uit']];
  const perfNote = h('p', { class: 'hint' });
  const scaleCard = (() => {
    const val = h('b', { class: 'sc-val' }), inp = h('input', { class: 'sc-range', type: 'range', min: UI_SCALE.MIN, max: UI_SCALE.MAX, step: 5, 'aria-label': 'Grootte van de interface' });
    const reset = h('button', { class: 'ghost sm sc-reset', type: 'button', text: 'Standaard' });
    const show = (v) => { val.textContent = v + '%'; inp.value = v; inp.style.setProperty('--sp', ((v - UI_SCALE.MIN) / (UI_SCALE.MAX - UI_SCALE.MIN) * 100) + '%'); reset.disabled = v === 100; };
    let live = UI_SCALE.get(); show(live);
    // tijdens schuiven alleen het getal; bij loslaten pas toepassen (anders verspringt de schuif onder je vinger)
    inp.addEventListener('input', () => show(+inp.value));
    inp.addEventListener('change', () => { live = UI_SCALE.set(+inp.value); show(live); });
    reset.addEventListener('click', () => { live = UI_SCALE.set(100); show(live); });
    const step = (d) => h('button', { class: 'sc-step', type: 'button', text: d < 0 ? 'A' : 'A', 'aria-label': d < 0 ? 'Kleiner' : 'Groter', onclick: () => { live = UI_SCALE.set(UI_SCALE.get() + d); show(live); } });
    const small = step(-5), big = step(5); small.classList.add('sc-sm'); big.classList.add('sc-lg');
    return h('div', { class: 'sc-card' }, h('div', { class: 'sc-top' }, h('p', { class: 'set-lbl', text: 'Grootte van de interface' }), val),
      h('div', { class: 'sc-row' }, small, inp, big), h('div', { class: 'sc-foot' }, h('p', { class: 'hint', text: 'Maak alles kleiner of groter. Geldt alleen op dit apparaat.' }), reset));
  })();
  const markPerf = () => {
    perfBtns.forEach((el, i) => el.classList.toggle('active', PERFS[i][0] === perfPref()));
    perfNote.textContent = perfPref() === 'auto'
      ? (perfSlow() ? 'Je apparaat lijkt wat trager: de lichte modus staat nu automatisch aan.' : 'Je apparaat lijkt snel genoeg: alle animaties staan aan.')
      : perfPref() === 'on' ? 'Lichte modus aan: geen animaties, geen wazige vlakken en een stilstaande achtergrond.' : 'Lichte modus uit: alle animaties en effecten staan aan.';
  };
  const perfBtns = PERFS.map(([k, t]) => h('button', { class: 'opt', type: 'button', onclick: () => { setPerfPref(k); markPerf(); } }, t));
  markPerf();

  // de gratis achtergronden (+ je eigen upload, als je die hebt), met daaronder "meer" en "uploaden"
  const bgGrid = h('div', { class: 'bg-grid' });
  const bgActs = h('div', { class: 'bg-acts' });
  const bgNote = h('p', { class: 'hint bg-note' });
  const pick = (id) => { CFG.bg = id; saveSet(); applyAppearance(); mark(); };
  function paintBgs() {
    const list = BGS.filter(b => b.tier === 'free');
    if (CFG.customBg) list.push(CUSTOM_BG);
    bgGrid.replaceChildren(...list.map(b => h('button', {
      class: 'bg-opt' + (CFG.bg === b.id ? ' active' : ''), type: 'button', title: b.name,
      onclick: () => (bgAllowed(b.id) ? pick(b.id) : askUpgrade(b.tier, 'Je eigen achtergrond'))
    }, h('span', { class: 'bg-thumb', style: b.id === 'custom' ? `background-image:url("${CFG.customBg}")` : `background-image:url(assets/${b.file})` }),
       h('span', { class: 'bg-name', text: b.name }))));
    const cur = bgInfo(CFG.bg);
    bgNote.hidden = !cur || cur.tier === 'free' || cur.id === 'custom';
    if (!bgNote.hidden) bgNote.textContent = `Gekozen: ${cur.name} (${TIERS[cur.tier].name})`;
    bgActs.replaceChildren(
      h('button', { class: 'ghost sm bg-act', type: 'button', onclick: () => openBgPicker(mark) },
        h('span', { class: 'ic', html: I.palette }), 'Meer achtergronden'),
      h('button', { class: 'ghost sm bg-act', type: 'button', onclick: () => pickCustomBg(mark) },
        h('span', { class: 'ic', html: I.upload }), 'Eigen achtergrond uploaden',
        h('span', { class: 'tier-chip', text: 'Plus' })),
      CFG.customBg ? h('button', { class: 'ghost sm bg-act', type: 'button', onclick: () => {
        CFG.customBg = ''; if (CFG.bg === 'custom') CFG.bg = 'cosmos';
        saveSet(); applyAppearance(); mark();
      } }, h('span', { class: 'ic', html: I.trash }), 'Eigen achtergrond verwijderen') : null);
  }
  paintBgs();

  const permNote = h('p', { class: 'perm-note', text: permText() });
  const tog = (key, title, desc, onChange) => {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = !!CFG.notif[key];
    cb.addEventListener('change', async () => {
      if (onChange && !(await onChange(cb.checked))) { cb.checked = !cb.checked; return; }
      CFG.notif[key] = cb.checked; saveSet();
    });
    return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: title }), h('small', { text: desc })), cb, h('i'));
  };
  const askDesktop = async (on) => {
    if (!on) return true;
    if (!('Notification' in window)) { permNote.textContent = permText(); return false; }
    let p = Notification.permission;
    if (p === 'default') { try { p = await Notification.requestPermission(); } catch {} }
    permNote.textContent = permText();
    return p === 'granted';
  };

  const profTog = (() => {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = !!CFG.profileClick;
    cb.addEventListener('change', () => { CFG.profileClick = cb.checked; saveSet(); applyProfileClick(); });
    return h('label', { class: 'tog' },
      h('span', { class: 'tog-text' },
        h('b', { text: 'Profiel openen via de zijbalk' }),
        h('small', { text: 'Klik op de profielfoto van een vriend in de lijst links om meteen zijn of haar profiel te openen. Uit = de foto opent gewoon het gesprek.' })),
      cb, h('i'));
  })();

  const rrTog = (() => {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = !!CFG.privacy.readReceipts;
    cb.addEventListener('change', () => { CFG.privacy.readReceipts = cb.checked; saveSet(); syncReadWatch(); });
    return h('label', { class: 'tog' },
      h('span', { class: 'tog-text' },
        h('b', { text: 'Leesbewijzen' }),
        h('small', { text: 'Laat anderen met een oogje zien dat je hun bericht hebt gelezen. Uit = jij ziet ook niet wie jouw berichten leest.' })),
      cb, h('i'));
  })();

  // elk zoekbaar blokje is een .set-item; elke categorie een .set-sec (zie filterSettings)
  const item = (keys, wide, ...kids) => {
    const el = h('div', { class: 'set-item' + (wide ? ' wide' : '') }, ...kids);
    el.dataset.q = (keys + ' ' + el.textContent).toLowerCase();
    return el;
  };
  const sec = (id, title, ...items) => {
    const el = h('section', { class: 'set-card set-sec', id: 'set-' + id, 'data-sec': id }, h('h3', { text: title }), h('div', { class: 'set-items' }, ...items));
    el.dataset.q = title.toLowerCase();
    return el;
  };
  const dnd = h('div', {}, permNote,
    h('button', { class: 'ghost sm', type: 'button', onclick: testNotify, text: 'Testmelding sturen' }),
    h('p', { class: 'perm-note', text: 'Staat je status op "Niet storen", dan krijg je geen meldingen.' }));

  const keep = document.querySelector('.pane.settings')?.scrollTop || 0;
  const empty = h('p', { class: 'hint', id: 'setEmpty', text: 'Niets gevonden. Probeer een ander woord.' });
  empty.hidden = true;
  const pane = h('div', { class: 'pane settings' },
    h('div', { class: 'set-head' },
      h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': 'Terug', onclick: () => setView('list') }),
      h('div', {},
        h('h2', { text: 'Instellingen' }),
        h('p', { class: 'sub', text: 'Deze instellingen worden bij je account bewaard en gelden op al je apparaten.' }))),
    empty,
    sec('weergave', 'Weergave',
      item('thema donker licht systeem uiterlijk', true, h('p', { class: 'set-lbl', text: 'Thema' }), h('div', { class: 'opts' }, themeBtns),
        SCH.uid && SCH.uid === S.me?.uid ? h('p', { class: 'hint', text: `Je gebruikt nu het kleurenschema “${SCH.name}” uit de Sparks-shop. Dat gaat voor op het thema en de achtergrond hier; leg het af in Sparks → Inventory om deze weer te gebruiken.` }) : null),
      item('grootte interface schaal zoom gui scale kleiner groter tekst telefoon', true, scaleCard),
      item('achtergrond eigen upload plus prime meer ' + BGS.map(b => b.name).join(' '), true, h('p', { class: 'set-lbl', text: 'Achtergrond' }), bgGrid, bgNote, bgActs),
      item('prestaties licht modus animaties trage apparaten snelheid performance batterij besparen minder beweging', true,
        h('p', { class: 'set-lbl', text: 'Prestaties (lichte modus)' }),
        h('div', { class: 'opts' }, perfBtns),
        perfNote,
        h('p', { class: 'hint', text: 'Wordt bij je account bewaard en geldt op al je apparaten (Automatisch kiest per apparaat). Zet animaties en wazige vlakken uit en laat de bewegende Prime-achtergronden stilstaan, zodat de site soepeler loopt.' }))),
    sec('profielen', 'Profielen',
      item('profiel foto zijbalk', false, profTog),
      item('profiel foto banner bio links tip', false, h('p', { class: 'hint', text: 'Tip: klik op je profielfoto linksboven om je foto, banner, bio en links aan te passen.' }))),
    LFM.settingsSec(sec, item),
    sec('account', 'Account', ...accountItems(item)),
    sec('apparaten', 'Apparaten', item('apparaten sessies ingelogd uitloggen telefoon pc', true, devicesBox())),
    sec('privacy', 'Privacy',
      item('privacy leesbewijzen oogje gelezen', false, rrTog)),
    sec('meldingen', 'Meldingen',
      item('', false, tog('desktop', 'Bureaubladmeldingen', 'Een melding van je browser als de site op de achtergrond staat.', askDesktop)),
      item('', false, tog('dm', 'Directe berichten', 'Een melding bij een nieuw bericht of een nieuwe streakr van een vriend.')),
      item('', false, tog('server', 'Servers', 'Een melding bij nieuwe berichten in (niet-officiële) servers.')),
      item('', false, tog('mention', 'Vermeldingen', 'Een melding als iemand jou, een rol van jou of @everyone tagt.')),
      item('', false, tog('requests', 'Verzoeken', 'Een melding bij een vriendschapsverzoek, een abonnementsaanvraag (moderators), als jouw aanvraag is beoordeeld, en bij Kaart: aankomst en vertrek van vrienden die je volgt.')),
      item('', false, tog('sound', 'Geluid', 'Een kort geluidje bij elke melding.')),
      item('', false, tog('preview', 'Berichttekst tonen', 'Uit = je ziet alleen dat er een bericht is, niet wat erin staat.')),
      item('pc computer telefoon push stil', false, tog('pcQuiet', 'Geen meldingen op telefoon als je op de pc zit', 'Zolang je Infinitum op je computer open hebt staan en daar iets doet, krijg je op je telefoon geen meldingen, ook niet als je op onzichtbaar of offline staat. Ga je van je pc af (5 minuten niets doen), dan krijg je op je telefoon één melding met hoeveel berichten je nog open hebt staan, en daarna komen nieuwe berichten gewoon binnen.', async (on) => { CFG.notif.pcQuiet = on; syncPcWatch(); return true; })),
      item('testmelding toestemming niet storen', true, dnd)),
    sec('spraak', 'Spraak & geluid',
      item('spraak geluid microfoon ruis ruisonderdrukking krisp discord noise suppression gevoeligheid stem bellen echo volume ai', true, buildVoiceSettings(h))),
    sec('app', 'App & pushmeldingen', appItem(item), pushItem(item, permNote)),
    sec('juridisch', 'Voorwaarden en privacy',
      item('algemene voorwaarden privacybeleid huisregels cookies juridisch', true,
        h('div', { class: 'set-legal' }, LEGAL_DOCS.map(d => h('a', { href: '#', 'data-legal': d.id, text: d.title })),
          h('a', { href: '#', text: 'Cookie-keuze wijzigen', onclick: (e) => { e.preventDefault(); try { localStorage.removeItem('infinitum-cookies'); } catch {} initCookies(); } })))),
    sec('credits', 'Credits',
      Object.assign(item('credits moderators admins team beheer', true,
        h('p', { class: 'sub', text: 'Deze moderators houden Infinitum in goede banen: ze beoordelen abonnementsaanvragen en beheren de community.' }),
        h('div', { class: 'credit-list', id: 'creditsList' })), {})));
  $('#main').replaceChildren(pane);
  pane.addEventListener('scroll', () => {
    const secs = [...pane.querySelectorAll('.set-sec:not([hidden])')];
    if (!secs.length) return;
    const top = zrect(pane).top;
    let cur = secs[0].dataset.sec;
    for (const x of secs) if (zrect(x).top - top <= 70) cur = x.dataset.sec;
    if (pane.scrollHeight - pane.scrollTop - pane.clientHeight < 4) cur = secs[secs.length - 1].dataset.sec;
    if (cur !== SET_UI.active) { SET_UI.active = cur; markNav(); }
  }, { passive: true });
  pane.scrollTop = keep;
  mark(); paintCredits(); filterSettings(); markNav();
}

/* --- instellingen: zijbalk (categorieën + zoeken + credits) --- */
const SET_SECS = [
  { id: 'weergave', title: 'Weergave', ic: I.palette, d: 'Thema, achtergrond en prestaties' },
  { id: 'profielen', title: 'Profielen', ic: I.user, d: 'Profielfoto in de zijbalk' },
  { id: 'muziek', title: 'Muziekstatus', ic: I.music, d: 'Spotify of Apple Music via de desktopapp' },
  { id: 'account', title: 'Account', ic: I.user, d: 'E-mail, wachtwoord en verwijderen' },
  { id: 'apparaten', title: 'Apparaten', ic: I.phone, d: 'Waar je bent ingelogd' },
  { id: 'privacy', title: 'Privacy', ic: I.lock, d: 'Leesbewijzen' },
  { id: 'meldingen', title: 'Meldingen', ic: I.bell, d: 'Geluid, bureaublad en servers' },
  { id: 'spraak', title: 'Spraak & geluid', ic: I.mic, d: 'Microfoon, ruisonderdrukking en gevoeligheid' },
  { id: 'app', title: 'App', ic: I.phone, d: 'Installeren en pushmeldingen' },
  { id: 'juridisch', title: 'Voorwaarden', ic: I.lock, d: 'Voorwaarden, privacy en cookies' }
];
const SET_UI = { q: '', active: 'weergave' };

function markNav() {
  document.querySelectorAll('.set-nav, .set-credits').forEach(b => b.classList.toggle('active', b.dataset.sec === SET_UI.active));
}

// zoeken: toont alleen de blokjes die passen; een categorie waarvan de titel past blijft helemaal zichtbaar
function filterSettings() {
  const pane = document.querySelector('.pane.settings');
  if (!pane) return;
  const q = SET_UI.q.trim().toLowerCase();
  const hit = {};
  let any = false;
  pane.querySelectorAll('.set-sec').forEach(x => {
    const titleHit = !q || x.dataset.q.includes(q);
    let shown = 0;
    x.querySelectorAll('.set-item').forEach(it => { const ok = titleHit || it.dataset.q.includes(q); it.hidden = !ok; if (ok) shown++; });
    x.hidden = !shown;
    hit[x.dataset.sec] = shown > 0;
    if (shown) any = true;
  });
  const em = $('#setEmpty'); if (em) em.hidden = any;
  document.querySelectorAll('.set-nav, .set-credits').forEach(b => b.classList.toggle('dim', !hit[b.dataset.sec]));
}

function goSection(id) {
  const pane0 = document.querySelector('.pane.settings');
  if (!pane0) renderSettings();
  setView('main');
  const pane = document.querySelector('.pane.settings'), x = document.getElementById('set-' + id);
  if (!pane || !x) return;
  if (x.hidden) {   // zit weggefilterd door de zoekbalk: zoekopdracht wissen
    SET_UI.q = ''; const inp = document.querySelector('.set-search'); if (inp) inp.value = '';
    filterSettings();
  }
  SET_UI.active = id; markNav();
  pane.scrollTo({ top: pane.scrollTop + zrect(x).top - zrect(pane).top - 12, behavior: 'smooth' });
}

function buildSettingsNav(list, foot) {
  const search = h('input', { class: 'inp set-search', type: 'search', placeholder: 'Zoeken in instellingen…', autocomplete: 'off', 'aria-label': 'Zoeken in instellingen' });
  search.value = SET_UI.q;
  search.addEventListener('input', () => { SET_UI.q = search.value; filterSettings(); });
  list.replaceChildren(search, ...SET_SECS.map(c => h('button', { class: 'item set-nav', type: 'button', 'data-sec': c.id, onclick: () => goSection(c.id) },
    h('span', { class: 'set-ic', html: c.ic }),
    h('span', { class: 'item-text' }, h('b', { text: c.title }), h('small', { text: c.d })))));
  foot.replaceChildren(h('button', { class: 'ghost set-credits', type: 'button', 'data-sec': 'credits', text: 'Credits', onclick: () => goSection('credits') }));
  markNav();
}

// credits: de moderators (= admins), live uit de badges
const creditUids = () => [...new Set(BADGES.filter(b => b.id === 'moderator' || b.id === 'admin').flatMap(b => Array.isArray(b.users) ? b.users : []))];
function paintCredits() {
  const box = $('#creditsList');
  if (!box || !S.me) return;
  const ids = creditUids();
  loadProfiles(ids.filter(u => u !== S.me.uid));
  if (!ids.length) { box.replaceChildren(h('p', { class: 'hint', text: 'Er zijn nog geen moderators ingesteld.' })); return; }
  box.replaceChildren(...ids.map(u => {
    const p = u === S.me.uid ? S.profile : PROF[u];
    const name = p?.username || '…';
    return h('div', { class: 'credit' }, avatar(u, name, 44, true),
      h('span', { class: 'item-text' }, h('b', { text: name }), h('small', { text: 'Moderator' })));
  }));
}

/* --- links als knop (link-icoon + favicon + naam) --- */
const BRAND = {
  youtube: 'YouTube', youtu: 'YouTube', github: 'GitHub', instagram: 'Instagram', tiktok: 'TikTok', twitter: 'X', x: 'X',
  twitch: 'Twitch', discord: 'Discord', spotify: 'Spotify', linkedin: 'LinkedIn', reddit: 'Reddit', facebook: 'Facebook',
  steam: 'Steam', steampowered: 'Steam', soundcloud: 'SoundCloud', pinterest: 'Pinterest', snapchat: 'Snapchat',
  telegram: 'Telegram', whatsapp: 'WhatsApp', paypal: 'PayPal', patreon: 'Patreon', kick: 'Kick', roblox: 'Roblox',
  bsky: 'Bluesky', bluesky: 'Bluesky'
};
function parseLink(raw) {
  let s = String(raw || '').trim();
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  const parts = host.split('.');
  let base = parts[parts.length - 2];
  if (parts.length > 2 && parts[parts.length - 1].length === 2 && ['co', 'com', 'org', 'net', 'gov', 'ac'].includes(base)) base = parts[parts.length - 3];
  const name = BRAND[base] || (base[0].toUpperCase() + base.slice(1));
  return { href: u.href, host, name };
}
function linkChip(l, onRemove) {
  const info = parseLink(l);   // altijd opnieuw controleren: alleen http(s)-links worden ooit een <a>
  if (!info) return null;
  const inner = [
    h('span', { class: 'lk', html: I.link }),
    h('img', {
      class: 'fav', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer',
      onerror: e => e.target.remove(),
      src: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(info.host)}&sz=64`
    }),
    h('span', { text: info.name })
  ];
  if (!onRemove) return h('a', { class: 'linkbtn', href: info.href, target: '_blank', rel: 'noopener noreferrer nofollow', title: info.href }, ...inner);
  // in de profiel-editor: de link zelf is klikbaar (opent in een nieuw tabblad), het kruisje verwijdert hem
  return h('span', { class: 'linkbtn editable' },
    h('a', { class: 'lb-open', href: info.href, target: '_blank', rel: 'noopener noreferrer nofollow', title: 'Openen: ' + info.href }, ...inner),
    h('button', { class: 'lk-x', type: 'button', html: I.x, 'aria-label': 'Link verwijderen', onclick: onRemove }));
}

/* --- reageren op profielwijzigingen van anderen (naam/foto) --- */
function onProfChange(u) {
  refreshAvatars(); scheduleSidebar(); LFM.paintAll();
  if (S.tab === 'settings') paintCredits();
  if (S.tab === 'friends') renderFriendList();
  if (S.chat?.type === 'dm' && dmInfo(S.chat.id)?.uid === u) {
    const old = $('#chatHead');
    if (old) { old.replaceWith(buildHead('dm', S.chat.id)); renderPresence(); }
  }
}

/* --- afbeeldingen: kiezen, slepen-en-neerzetten, bijsnijden (slepen + zoomen) --- */
// `tier` (optioneel): het abonnement van de eigenaar. Een bannerafbeelding is een Infinitum+-functie; zonder Plus/Prime tonen we alleen kleuren.
const imgBg = (src, id, tier) => {
  const b = safeBanner(src);
  if (HEX_RE.test(b)) return b;
  if (b && tier && tier === 'free') return gradFor(id);
  return b ? `center / cover no-repeat url("${b}")` : gradFor(id);
};
function paintBig(el, src, id, name) {
  const s = safeImg(src);
  el.style.background = s ? `center / cover no-repeat url("${s}")` : gradFor(id);
  el.textContent = s ? '' : letterOf(name);
  avBorder(el, id);   // Sparks stap 12: ook de grote avatar op het profiel
}
function pickFile() {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => res(inp.files[0] || null);
    inp.addEventListener('cancel', () => res(null));
    inp.click();
  });
}
function dropTarget(el, onFile) {
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  el.addEventListener('dragover', e => { stop(e); el.classList.add('drop'); });
  el.addEventListener('dragleave', e => { stop(e); el.classList.remove('drop'); });
  el.addEventListener('drop', e => {
    stop(e); el.classList.remove('drop');
    const f = [...(e.dataTransfer?.files || [])].find(x => x.type.startsWith('image/'));
    if (f) onFile(f); else toast('Sleep een afbeelding (jpg, png, webp of gif).');
  });
}

// Toont de afbeelding in een vak ter grootte van het resultaat: sleep om te verplaatsen, zoom met schuifbalk of muiswiel.
async function openCropper(file, outW, outH, { round = false, maxLen = 140000, title = '' } = {}) {
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch { toast('Die afbeelding kon niet worden geladen.'); return null; }

  return new Promise(resolve => {
    const VW = Math.max(160, Math.min(round ? 280 : 460, zvw() - 100));
    const VH = Math.round(VW * outH / outW);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cv = h('canvas', { class: 'crop-cv' + (round ? ' round' : '') });
    cv.width = VW * dpr; cv.height = VH * dpr; cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
    const ctx = cv.getContext('2d');

    const base = Math.max(VW / bmp.width, VH / bmp.height);   // minimale schaal: de afbeelding vult het vak
    let zoom = 1, ox = (VW - bmp.width * base) / 2, oy = (VH - bmp.height * base) / 2;
    const slider = h('input', { type: 'range', min: 1, max: 4, step: .01, value: 1, 'aria-label': 'Zoom' });
    const clamp = () => {
      ox = Math.min(0, Math.max(VW - bmp.width * base * zoom, ox));
      oy = Math.min(0, Math.max(VH - bmp.height * base * zoom, oy));
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0b1030'; ctx.fillRect(0, 0, VW, VH);
      ctx.drawImage(bmp, ox, oy, bmp.width * base * zoom, bmp.height * base * zoom);
    };
    const setZoom = (z, cx = VW / 2, cy = VH / 2) => {
      z = Math.min(4, Math.max(1, z));
      const k = z / zoom;
      ox = cx - (cx - ox) * k; oy = cy - (cy - oy) * k; zoom = z;
      clamp(); slider.value = z; draw();
    };
    slider.addEventListener('input', () => setZoom(+slider.value));

    let drag = null;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); drag = { x: zp(e.clientX), y: zp(e.clientY), ox, oy }; });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      ox = drag.ox + zp(e.clientX) - drag.x; oy = drag.oy + zp(e.clientY) - drag.y;
      clamp(); draw();
    });
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const r = zrect(cv);
      setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), zp(e.clientX) - r.left, zp(e.clientY) - r.top);
    }, { passive: false });

    // het resultaat is precies wat je in het vak ziet
    const render = () => {
      const o = document.createElement('canvas'); o.width = outW; o.height = outH;
      const c = o.getContext('2d'), k = outW / VW;
      c.fillStyle = '#0b1030'; c.fillRect(0, 0, outW, outH);
      c.drawImage(bmp, ox * k, oy * k, bmp.width * base * zoom * k, bmp.height * base * zoom * k);
      for (const q of [.88, .75, .6, .45, .3]) {
        const s = o.toDataURL('image/jpeg', q);
        if (s.length <= maxLen) return s;
      }
      return null;
    };

    const dl = document.createElement('dialog');
    dl.className = 'crop-dlg';
    const done = (v) => { if (dl.open) dl.close(); dl.remove(); bmp.close?.(); resolve(v); };
    dl.addEventListener('cancel', e => { e.preventDefault(); done(null); });
    dl.append(h('div', { class: 'dlg-in' },
      h('h3', { text: title || (round ? 'Profielfoto bijsnijden' : 'Banner bijsnijden') }),
      h('p', { class: 'sub', text: 'Sleep de afbeelding om hem te verplaatsen en zoom met de schuifbalk of het muiswiel.' }),
      h('div', { class: 'crop-stage' }, cv),
      h('label', { class: 'crop-zl' }, h('span', { text: 'Zoom' }), slider),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: () => done(null) }),
        h('button', { class: 'glow', type: 'button', text: 'Gebruiken', onclick: () => {
          const s = render();
          if (!s) { toast('Die afbeelding is te groot. Probeer een kleinere.'); return; }
          done(s);
        } }))));
    document.body.append(dl);
    dl.showModal();
    draw();
  });
}

/* --- eigen profiel bewerken (klik op je profielfoto) --- */
/* --- badges ---
   Definities staan in Firestore (collectie `badges`). Een badge met auto = 'memberSince' toont de dag waarop het account is gemaakt
   (users/{uid}.createdAt). De badges `plus` en `prime` (id, of veld auto = 'plus' / 'prime') zijn automatisch: ze staan er zolang het tier van
   die persoon plus / prime is en verdwijnen vanzelf als het tier weggaat. Alle andere badges tonen we als de uid in het veld `users` (array) staat. */
const BADGES = [];
const BADGE_ICONS = ['shield', 'calendar', 'star', 'diamond', 'plusTilt'];
// v1.0.14: vaste volgorde + eigen SVG-icoon voor de basisbadges, ook als in de collectie `badges` een emoji of een andere naam/volgorde staat.
// Volgorde: Lid sinds, Moderator, Plus, Prime, daarna de rest (op hun eigen `order`).
const BADGE_FIXED = {
  memberSince: { order: 1, icon: 'calendar' },
  moderator: { order: 2, icon: 'shield' },
  admin: { order: 2, icon: 'shield' },
  plus: { order: 3, icon: 'plusTilt' },
  prime: { order: 4, icon: 'diamond', name: 'Prime', description: 'Heeft Prime' }
};
const badgeFix = (b) => { const f = BADGE_FIXED[b.auto] || BADGE_FIXED[b.id]; return f ? { ...b, ...f } : b; };
const dateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
// v1.0: de drie automatische badges werken ook als hun definitie niet in de database staat (bijv. niet meegekomen naar PocketBase).
// Staat er wel een definitie in `badges`, dan wint die (naam, kleur, icoon, volgorde).
const AUTO_BADGES = [
  { id: 'memberSince', auto: 'memberSince', name: 'Lid sinds', description: 'De dag waarop dit account is gemaakt', color: '#4aa8ff', icon: 'calendar', order: 90 },
  { id: 'plus', auto: 'plus', name: 'Infinitum+', description: 'Heeft Infinitum+', color: '#f5b942', icon: 'plusTilt', order: 91 },
  { id: 'prime', auto: 'prime', name: 'Prime', description: 'Heeft Prime', color: '#b07cff', icon: 'diamond', order: 92 }
];
const badgeDefs = () => [...BADGES, ...AUTO_BADGES.filter(d => !BADGES.some(b => b.id === d.id || b.auto === d.auto))];
function badgeChips(uid, prof) {
  const out = [];
  const list = badgeDefs().map(badgeFix).sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99) || String(a.name).localeCompare(String(b.name)));
  for (const b of list) {
    let extra = '';
    const tierAuto = ['plus', 'prime'].includes(b.auto) ? b.auto : ['plus', 'prime'].includes(b.id) ? b.id : '';
    if (tierAuto) {
      if (tierKey(prof) !== tierAuto) continue;
    } else if (b.auto === 'memberSince') {
      const t = prof?.createdAt?.toDate?.();
      if (!t) continue;
      extra = dateFmt.format(t);
    } else if (!(Array.isArray(b.users) && b.users.includes(uid))) continue;
    const color = HEX_RE.test(b.color) ? b.color : '#7c5cff';
    const ic = BADGE_ICONS.includes(b.icon)
      ? h('span', { class: 'bd-ic', html: I[b.icon] })
      : h('span', { class: 'bd-ic', text: String(b.icon || '★').slice(0, 4) });
    out.push(h('span', { class: 'badge', style: `--c:${color}`, title: String(b.description || b.name || '') },
      ic, h('b', { text: String(b.name || 'Badge') }), extra ? h('small', { text: extra }) : null));
  }
  const mus = LFM.badge(uid, prof);   // v0.36: muziekbadge (vanaf 1 nummer dat Infinitum registreerde); klikken toont uren en nummers
  if (mus) out.push(mus);
  const stk = STK.badge(uid);   // v0.13: Streakr-badge met je plek in de top 10
  if (stk) out.push(stk);
  const sb = sbBadge(uid, prof);   // Sparks stap 16: Sparks-badge met saldo en plek in de top 20
  if (sb) out.push(sb);
  return out;
}

function openProfileEditor() {
  const p = S.profile || {}, uid = S.me.uid, name = p.username || '?';
  const d = {
    avatar: safeImg(p.avatar), banner: safeBanner(p.banner), bio: p.bio || '', status: p.status || '',
    links: (p.links || []).filter(l => parseLink(l))
  };
  const myBadges = badgeChips(uid, p);
  const lockedUntil = (p.usernameChangedAt?.toMillis?.() || 0) + 7 * 864e5;
  const locked = lockedUntil > Date.now();
  const err = h('p', { class: 'err' });

  // Bannerafbeelding = Infinitum+ (en Prime). Gratis kun je alleen een kleur kiezen.
  const plus = tierAtLeast('plus');
  const needPlus = () => toast('Een bannerafbeelding is er voor Infinitum+. Gratis kun je een kleur kiezen.');
  const setBanner = async (file) => {
    if (!tierAtLeast('plus')) { needPlus(); return; }
    const s = await openCropper(file, 720, 240, { maxLen: 140000 }); if (s) { d.banner = s; paint(); }
  };
  const setAvatar = async (file) => { const s = await openCropper(file, 160, 160, { round: true, maxLen: 38000 }); if (s) { d.avatar = s; paint(); } };
  const choose = (fn) => async () => { const f = await pickFile(); if (f) fn(f); };

  const banner = h('button', { class: 'pf-banner', type: 'button', title: plus ? 'Klik of sleep een afbeelding' : 'Klik om een bannerkleur te kiezen',
    onclick: () => { if (plus) choose(setBanner)(); else color.click(); } },
    h('span', { class: 'pf-cta', text: plus ? 'Klik of sleep een afbeelding' : 'Klik om een kleur te kiezen' }));
  dropTarget(banner, setBanner);
  const av = h('span', { class: 'avatar big', style: '--s:88px' });
  const avBtn = h('button', { class: 'pf-av', type: 'button', title: 'Klik of sleep een afbeelding', onclick: choose(setAvatar) },
    av, h('span', { class: 'pf-cta', text: 'Wijzig' }));
  dropTarget(avBtn, setAvatar);

  const rmAv = h('button', { class: 'ghost sm', type: 'button', text: 'Foto verwijderen', onclick: () => { d.avatar = ''; paint(); } });
  const rmBanner = h('button', { class: 'ghost sm', type: 'button', text: 'Banner leegmaken', onclick: () => { d.banner = ''; paint(); } });

  // bannerkleur
  const color = h('input', { type: 'color', class: 'pf-color', title: 'Kies een kleur', 'aria-label': 'Bannerkleur' });
  color.value = HEX_RE.test(d.banner) ? d.banner : '#7c5cff';
  const useColor = (c) => { color.value = c; d.banner = c; paint(); };
  color.addEventListener('input', () => useColor(color.value));
  const swatches = ['#7c5cff', '#ff62d3', '#ffc857', '#38bdf8', '#43d17a', '#ff4d5e', '#1b1f3b'].map(c =>
    h('button', { class: 'sw', type: 'button', title: c, 'aria-label': 'Kleur ' + c, style: `background:${c}`, onclick: () => useColor(c) }));

  const paint = () => {
    banner.style.background = imgBg(d.banner, uid + 'b', tierKey(S.profile));
    paintBig(av, d.avatar, uid, name);
    rmAv.hidden = !d.avatar; rmBanner.hidden = !d.banner;
  };

  const nameInp = h('input', { class: 'inp', maxlength: 20, autocomplete: 'off', spellcheck: 'false' });
  nameInp.value = name; nameInp.disabled = locked;
  const nameNote = h('small', {
    class: 'count left',
    text: locked ? `Je kunt je naam weer wijzigen vanaf ${df.format(new Date(lockedUntil))}.` : 'Je kunt je gebruikersnaam één keer per week wijzigen.'
  });
  const statusInp = h('input', { class: 'inp', maxlength: 40, autocomplete: 'off', placeholder: 'Wat ben je aan het doen?' });
  statusInp.value = d.status;

  const ta = h('textarea', { class: 'inp', rows: 3, maxlength: 200, placeholder: 'Vertel iets over jezelf…' });
  ta.value = d.bio;
  const cnt = h('small', { class: 'count' });
  const upd = () => { cnt.textContent = `${ta.value.length}/200`; };
  ta.addEventListener('input', upd); upd();

  const chips = h('div', { class: 'chips' });
  const renderLinks = () => chips.replaceChildren(...d.links.map((l, i) => linkChip(l, () => { d.links.splice(i, 1); renderLinks(); })));
  const linkInp = h('input', { class: 'inp', maxlength: 200, autocomplete: 'off', placeholder: 'https://youtube.com/@jouwkanaal' });
  const note = h('p', { class: 'note' });
  const addLink = () => {
    note.className = 'note'; note.textContent = '';
    const bad = (t) => { note.textContent = t; note.className = 'note bad'; };
    const info = parseLink(linkInp.value);
    if (!info || info.href.length > 200) return bad('Dat is geen geldige link.');
    if (d.links.length >= 6) return bad('Je kunt maximaal 6 links toevoegen.');
    if (d.links.includes(info.href)) return bad('Deze link staat er al.');
    d.links.push(info.href); linkInp.value = ''; renderLinks();
  };
  linkInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } });

  const save = h('button', { class: 'glow', type: 'button', text: 'Opslaan' });
  save.onclick = async () => {
    err.textContent = '';
    const newName = nameInp.value.trim();
    const rename = !locked && newName !== name;
    if (rename) {
      if (!/^[A-Za-z0-9_.]{2,20}$/.test(newName)) { err.textContent = 'Gebruikersnaam: 2–20 tekens, alleen letters, cijfers, _ en .'; return; }
      if (!confirm(`Je wordt "${newName}". Daarna kun je je naam een week lang niet meer wijzigen. Doorgaan?`)) return;
    }
    save.disabled = true;
    try {
      const batch = writeBatch(db);
      const upd = { status: statusInp.value.trim().slice(0, 40), bio: ta.value.trim().slice(0, 200), avatar: d.avatar, banner: d.banner, links: d.links };
      if (rename) {
        const oldL = p.usernameLower || name.toLowerCase(), lower = newName.toLowerCase();
        if (lower !== oldL) {
          if ((await getDoc(doc(db, 'usernames', lower))).exists()) { err.textContent = 'Deze gebruikersnaam is al bezet.'; return; }
          batch.delete(doc(db, 'usernames', oldL));
          batch.set(doc(db, 'usernames', lower), { uid });
        }
        Object.assign(upd, { username: newName, usernameLower: lower, usernameChangedAt: serverTimestamp() });
      }
      batch.update(doc(db, 'users', uid), upd);
      await batch.commit();
      closeDialog(); toast(rename ? `Je heet nu ${newName}.` : 'Profiel opgeslagen.');
    } catch (e) { err.textContent = fbErr(e); }
    finally { save.disabled = false; }
  };

  openDialog(
    h('h3', { text: 'Jouw profiel' }),
    banner,
    h('div', { class: 'pf-row' }, avBtn, h('div', { class: 'pf-rm' }, rmAv)),
    h('div', { class: 'pf-bar' },
      h('button', { class: 'ghost sm' + (plus ? '' : ' locked'), type: 'button', onclick: plus ? choose(setBanner) : needPlus },
        h('span', { text: 'Bannerafbeelding kiezen' }), plus ? null : h('span', { class: 'tier-chip', text: 'Plus' })),
      h('label', { class: 'pf-colorl' }, plus ? 'of kleur' : 'Kleur', color),
      swatches, rmBanner),
    plus ? null : h('p', { class: 'hint pf-plus' }, 'Met Infinitum+ gebruik je ook een afbeelding als banner. ',
      h('button', { class: 'linkish', type: 'button', text: 'Bekijk Infinitum+', onclick: () => openPlans() })),
    myBadges.length ? h('div', { class: 'pf-sec' }, h('h4', { text: 'Badges' }), h('div', { class: 'chips' }, myBadges)) : null,
    LFM.profileBlock(uid, p),
    h('label', { class: 'lbl', text: 'Gebruikersnaam' }), nameInp, nameNote,
    h('label', { class: 'lbl', text: 'Status' }), statusInp,
    h('label', { class: 'lbl', text: 'Bio' }), ta, cnt,
    h('div', { class: 'pf-links' },
      h('h4', { text: 'Links' }),
      h('p', { class: 'sub', text: 'Plak een link naar een andere site. Hij verschijnt in je profiel als knop met het logo van de site.' }),
      h('div', { class: 'addrow' }, linkInp, h('button', { class: 'ghost', type: 'button', onclick: addLink, text: 'Toevoegen' })),
      note, chips),
    err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), save));
  dlg.classList.add('wide');
  paint(); renderLinks();
}

/* --- profiel van een ander bekijken --- */
// pb156: de inhoud van een profielvenster (ook voor de editor: daar in een voorbeeld-scène, zie crScene). o = { mine, f, friendBtn }
function pfNodes(uid, d, o = {}) {
  const { mine, f, friendBtn } = o;
  const links = (d.links || []).map(l => linkChip(l)).filter(Boolean);
  const badges = badgeChips(uid, d);
  const av = h('span', { class: 'avatar big', style: '--s:88px' });
  paintBig(av, d.avatar, uid, d.username);
  const pt = ptOf(d);
  return [
    (() => { const own = safeBanner(d.banner), b = h('div', { class: 'pf-banner view', style: 'background:' + (pt?.banner && !own ? pt.banner : imgBg(d.banner, uid + 'b', tierKey(d))) }); if (pt?.art2 && !own) artSet(b, 'ban', pt.art2); return b; })(),   // pb125: getekende banner (alleen zonder eigen banner)
    h('div', { class: 'pf-row' }, av,
      mine ? h('button', { class: 'icon-btn pf-edit', type: 'button', html: I.pencil, title: 'Profiel bewerken', 'aria-label': 'Profiel bewerken', onclick: () => openProfileEditor() }) : null),   // v0.36
    h('h3', { text: d.username }),
    (() => { const el = h('p', { class: 'pf-state', 'data-uid': uid, 'data-st': d.status || '' }); paintPfState(el); return el; })(),   // v1.3.3: ook op welk apparaat
    d.bio ? h('p', { class: 'pf-bio', text: d.bio }) : null,
    LFM.profileBlock(uid, d),
    badges.length ? h('div', { class: 'pf-sec pf-badges' }, h('h4', { text: 'Badges' }), h('div', { class: 'chips' }, badges)) : null,
    links.length ? h('div', { class: 'pf-sec pf-links' }, h('h4', { text: 'Links' }), h('div', { class: 'chips' }, links)) : null,
    mine ? h('p', { class: 'hint pf-hint', text: 'Zo zien anderen jouw profiel. Bewerken kan met het potloodje.' }) : null,
    h('div', { class: 'dlg-actions' },
      friendBtn ? (friendBtn.classList.add('pf-friend'), friendBtn) : null,   // pb166: klassen voor de onderdelen (Sparks-editor: los te slepen)
      f && !mine ? h('button', { class: 'btn-ok pf-msg', type: 'button', text: 'Bericht', onclick: () => { closeDialog(); S.activeDm = f.id; S.tab = 'dms'; renderTabs(); renderSidebar(); showMain(); } }) : null,
      h('button', { class: 'ghost pf-close', type: 'button', onclick: closeDialog, text: 'Sluiten' })),
    mine ? null : h('div', { class: 'pf-more' },   // v0.18
      f ? h('button', { class: 'linkish', type: 'button', text: 'Vriend verwijderen', onclick: () => removeFriend(f) }) : null,
      isBlocked(uid) ? h('button', { class: 'linkish', type: 'button', text: 'Deblokkeren', onclick: () => { unblockUser(uid); closeDialog(); } }) : h('button', { class: 'linkish danger', type: 'button', text: 'Blokkeren', onclick: () => confirmBlock(uid, d.username) }),
      h('button', { class: 'linkish danger', type: 'button', text: 'Melden', onclick: () => openReportUser(uid, d.username) }))];
}
async function openProfile(uid) {
  await STK.loadTop().catch(() => {});
  const mine = uid === S.me.uid;   // je eigen profiel zie je hier precies zoals anderen het zien; bewerken kan met het potloodje
  let d = PROF[uid];
  try { const s = await getDoc(doc(db, 'users', uid)); if (s.exists()) d = s.data(); } catch {}
  if (!d) { toast('Profiel niet gevonden.'); return; }
  if (mine) d = tryProf(d);   // pb155: Preview van een item op je eigen profiel
  const f = accepted().find(x => otherId(x) === uid), st = presState(uid);
  const pt = ptOf(d);   // Sparks stap 10: profielthema (voor iedereen zichtbaar)
  // v1.2.2: nog geen vrienden? Dan een knop om een verzoek te sturen (of een binnengekomen verzoek te accepteren)
  let friendBtn = null;
  if (!mine && !f && !isBlocked(uid)) {
    const pend = S.friendships.find(x => x.id === pairId(S.me.uid, uid));
    if (pend && pend.requester === S.me.uid) friendBtn = h('button', { class: 'ghost', type: 'button', disabled: true, text: 'Verzoek verstuurd' });
    else if (pend) friendBtn = h('button', { class: 'btn-ok', type: 'button', text: 'Verzoek accepteren', onclick: async () => {
      try { await updateDoc(doc(db, 'friendships', pend.id), { status: 'accepted' }); toast(`Jij en ${d.username} zijn nu vrienden!`); closeDialog(); } catch (e) { toast(fbErr(e)); } } });
    else friendBtn = h('button', { class: 'btn-ok', type: 'button', text: 'Vriend toevoegen', onclick: async () => {
      friendBtn.disabled = true; friendBtn.textContent = 'Versturen…';
      const r = await addFriend(d.username); toast(r.text);
      if (r.ok) friendBtn.textContent = 'Verzoek verstuurd'; else { friendBtn.disabled = false; friendBtn.textContent = 'Vriend toevoegen'; } } });
  }
  openDialog(...pfNodes(uid, d, { mine, f, friendBtn }));
  dlg.classList.add('wide');
  if (pt) applyProfileTheme(dlg.firstElementChild, pt);   // de kaart zelf (.dlg-in); bij de volgende dialoog is die weer weg
}

// klik op een profielfoto (niet die in knoppen/dialogen) opent het profiel
document.addEventListener('click', e => {
  const a = e.target.closest('.avatar[data-uid]');
  if (!a || !S.me || a.closest('.item, dialog, .sidebar > .me')) return;
  openProfile(a.dataset.uid);
});

// de kaart linksboven (foto + naam) opent je eigen profiel zoals anderen het zien; met het potloodje daar ga je naar bewerken (v0.36)
document.querySelector('.sidebar > .me')?.addEventListener('click', e => {
  if (!S.me || e.target.closest('button')) return;
  openProfile(S.me.uid);
});

// zijbalk (DM-lijst): foto aanklikken opent het profiel i.p.v. het gesprek, tenzij uitgezet in de instellingen
document.addEventListener('click', e => {
  if (!CFG.profileClick || !S.me) return;
  const a = e.target.closest('#sideList .item .avatar[data-uid]');
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  openProfile(a.dataset.uid);
}, true);

/* =====================  ongelezen berichten (rode teller bij DM's)  =====================
   Per vriend luisteren we naar de (max. 10) berichten van na het laatste moment dat je dat gesprek las.
   Dat moment bewaren we per apparaat in localStorage, dus het werkt ook als je leesbewijzen uit hebt staan. */
const UNREAD = { on: false, unsub: {}, ids: {} };
let LR = {};
const NEW_DEVICE_BACK = 7 * 864e5;   // v1.2: zo ver kijkt een nieuw apparaat terug naar ongelezen berichten en vermeldingen
const lrKey = () => 'infinitum-lastread-' + S.me.uid;
const saveLR = () => { try { localStorage.setItem(lrKey(), JSON.stringify(LR)); } catch {} };
// v0.16: "gelezen tot" ook in de cloud (readState/<uid>), zodat wat je op het ene apparaat las op de andere niet ongelezen blijft
const LRC = { unsub: null, dirty: new Set(), timer: 0, ready: false };
const lrCloudKey = (k) => k.replace(/\//g, '|');
const lrLocalKey = (k) => k.replace(/\|/g, '/');
function cloudLR(key) {
  if (!S.me || !key || key[0] === '_') return;
  LRC.dirty.add(key);
  clearTimeout(LRC.timer);
  LRC.timer = setTimeout(flushLR, 1200);
}
function flushLR() {
  if (!S.me || !LRC.dirty.size) return;
  const r = {};
  for (const k of LRC.dirty) if (LR[k]) r[lrCloudKey(k)] = LR[k];
  LRC.dirty.clear();
  if (Object.keys(r).length) setDoc(doc(db, 'readState', S.me.uid), { r }, { merge: true }).catch(() => {});
}
function applyRemoteLR(r) {
  let changed = false;
  for (const [ck, v] of Object.entries(r || {})) {
    if (typeof v !== 'number') continue;
    const k = lrLocalKey(ck);
    if (v <= (LR[k] || 0)) continue;
    LR[k] = v; changed = true;
    const dm = UNREAD.ids[k];
    if (dm) for (const [mid, t] of [...dm]) if (t <= v) dm.delete(mid);
    const sm = SU.ids[k];
    if (sm) for (const [mid, x] of [...sm]) if (x.t <= v) sm.delete(mid);
  }
  if (changed) { saveLR(); renderUnread(); }
}
function startLRCloud() {
  if (LRC.unsub || !S.me) return;
  LRC.ready = false;
  LRC.unsub = onSnapshot(doc(db, 'readState', S.me.uid), s => { if (s.exists()) applyRemoteLR(s.data().r); LRC.ready = true; }, () => { LRC.ready = true; });
  // wat dit apparaat al wist (bijv. offline gelezen) ook naar de cloud
  for (const k of Object.keys(LR)) if (k[0] !== '_') LRC.dirty.add(k);
  if (LRC.dirty.size) { clearTimeout(LRC.timer); LRC.timer = setTimeout(flushLR, 4000); }
}
// v1.2.3: wat je las meteen versturen als je de app wegklikt (op een telefoon wordt een wachtende timer dan vaak nooit meer uitgevoerd),
// en bij terugkomen opnieuw ophalen wat je ondertussen op een ander apparaat las (de live-verbinding kan in de achtergrond zijn weggevallen)
let lrPulled = 0;
function pullLR() {
  if (!S.me || !LRC.unsub || Date.now() - lrPulled < 4000) return;
  lrPulled = Date.now();
  getDoc(doc(db, 'readState', S.me.uid)).then(s => { if (s.exists()) applyRemoteLR(s.data().r); }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(LRC.timer); flushLR(); } else pullLR(); });
window.addEventListener('pagehide', () => { clearTimeout(LRC.timer); flushLR(); });
window.addEventListener('focus', pullLR);
function stopLRCloud() { flushLR(); LRC.unsub?.(); LRC.unsub = null; clearTimeout(LRC.timer); LRC.dirty.clear(); }
const lastReadOf = (id) => Math.max(LR[id] || 0, LR._since || 0);
const unreadOf = (id) => UNREAD.ids[id]?.size || 0;
const unreadText = (n) => (n > 9 ? '9+' : String(n));
function unreadBadge(id) {
  const n = unreadOf(id);
  return n ? h('span', { class: 'unread', 'aria-label': `${n} ongelezen`, text: unreadText(n) }) : null;
}
function renderUnread() {
  const total = Object.values(UNREAD.ids).reduce((a, m) => a + m.size, 0);
  const bd = $('#dmBadge');
  if (bd) { bd.hidden = !total; bd.textContent = unreadText(total); }
  // servers: alleen vermeldingen krijgen een teller (net als Discord); gewoon ongelezen is een wit randje
  const mentions = totalMentions(), sb = $('#srvBadge');
  if (sb) { sb.hidden = !mentions; sb.textContent = unreadText(mentions); }
  const all = total + mentions;
  document.title = all ? `(${unreadText(all)}) Infinitum` : 'Infinitum';
  try { window.infinitumDesktop?.setBadge?.(all); } catch {}   // pb128: hetzelfde getal op het Dock-icoon (Mac) of de taakbalk (Windows), desktopapp 1.1.17
  ntSync();
  scheduleSidebar();
}
const isOpenDm = (id) => S.tab === 'dms' && S.activeDm === id && S.chat?.type === 'dm' && S.chat.id === id && isVisible() && document.hasFocus();
function markSeen(id) {
  const m = UNREAD.ids[id];
  const t = Math.max(S.chat?.id === id ? (S.chat.lastMillis || 0) : 0, ...(m ? [...m.values()] : [0]));
  const had = m?.size;
  if (t > (LR[id] || 0)) { LR[id] = t; saveLR(); cloudLR(id); }
  if (m) m.clear();
  if (had) renderUnread();
  if (NT.has('infinitum-dm:' + id)) ntClose('infinitum-dm:' + id);   // pb128
}
function seenOpenDm() { const c = S.chat; if (c?.type === 'dm' && isOpenDm(c.id)) markSeen(c.id); }
window.addEventListener('focus', seenOpenDm);
document.addEventListener('visibilitychange', seenOpenDm);

function loadLR() {
  if (UNREAD.on) return;
  UNREAD.on = true;
  try { LR = JSON.parse(localStorage.getItem(lrKey()) || '{}') || {}; } catch { LR = {}; }
  // v1.2: op een apparaat waar je nog nooit was ingelogd telde alles van vóór het inloggen niet mee: wie je noemde of een bericht stuurde
  // terwijl je weg was, zag je dan nooit. Nu kijken we 7 dagen terug; wat je op een ander apparaat al las, komt via readState (cloud) en blijft gelezen.
  if (!LR._since) { LR._since = Date.now() - NEW_DEVICE_BACK; saveLR(); }
  startLRCloud();
}

function syncUnread() {
  if (!S.me) return;
  loadLR();
  const ids = new Set(accepted().map(f => f.id));
  for (const id of Object.keys(UNREAD.unsub)) {
    if (!ids.has(id)) { UNREAD.unsub[id](); delete UNREAD.unsub[id]; delete UNREAD.ids[id]; }
  }
  for (const id of ids) {
    if (UNREAD.unsub[id]) continue;
    UNREAD.ids[id] = new Map();
    const q = query(collection(db, 'chats', id, 'messages'),
      where('createdAt', '>', Timestamp.fromMillis(lastReadOf(id))), orderBy('createdAt', 'desc'), limit(10));
    UNREAD.unsub[id] = onSnapshot(q, snap => {
      const m = UNREAD.ids[id]; if (!m) return;
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed') { m.delete(ch.doc.id); continue; }
        const d = ch.doc.data({ serverTimestamps: 'estimate' });
        if (d.uid === S.me?.uid) continue;
        if (d.call && d.call.st !== 'missed') { m.delete(ch.doc.id); continue; }   // pb135: alleen een gemist gesprek telt als ongelezen
        const t = d.createdAt?.toMillis?.() || Date.now();
        if (t > lastReadOf(id)) m.set(ch.doc.id, t);
      }
      if (isOpenDm(id)) markSeen(id); else renderUnread();
    }, () => {});
  }
  renderUnread();
}
function stopUnread() {
  for (const u of Object.values(UNREAD.unsub)) u();
  stopLRCloud();
  UNREAD.unsub = {}; UNREAD.ids = {}; UNREAD.on = false;
  stopSrvUnread();
  LR = {};
  renderUnread();
}

/* =====================  ongelezen in servers (Discord-stijl)  =====================
   - Kanaal met nieuwe berichten (van anderen) die je nog niet zag: wit randje aan de zijkant van het kanaal; de server in de balk krijgt ook een randje.
   - Berichten waarin jij (of je rol, of @everyone) genoemd wordt: een rode teller op het tabblad Servers, op de server en op het kanaal waar het vandaan komt.
     Dit staat dus niet meer in het meldingencentrum (de bel).
   Net als bij DM's luisteren we per kanaal naar de (max. 20) berichten van na het laatste moment dat je dat kanaal las; dat moment staat per apparaat
   in localStorage. Alleen kanalen die je mag zien worden gevolgd. */
const SU = { chUnsub: {}, ch: {}, msgUnsub: {}, ids: {}, since: 0 };
// v0.34 kanaalmeldingen: kanaal-instelling `notifyAll` (Serverinstellingen -> Kanalen -> kanaal bewerken): iedereen krijgt bij elk bericht een melding
const chanAlert = (sid, cid) => !!SU.ch[sid]?.find(c => c.id === cid)?.notifyAll;
const SU_MAX = 60;       // maximaal zoveel kanalen tegelijk volgen (houdt het aantal Firestore-luisteraars beperkt)
const SU_LIMIT = 20;
const chKey = (sid, cid) => sid + '/' + (cid || GENERAL);
const lastReadChan = (key) => Math.max(LR[key] || 0, LR._ssince || 0);
const chanUnread = (sid, cid) => SU.ids[chKey(sid, cid)]?.size || 0;
const chanMentions = (sid, cid) => { let n = 0; for (const x of SU.ids[chKey(sid, cid)]?.values() || []) if (x.m) n++; return n; };
// v1.2.2: alleen kanalen die nog bestaan en die je mag zien tellen mee (een verwijderd kanaal liet anders een 1 staan die je niet weg kreeg)
function suLive(k) {
  const i = k.indexOf('/'), sid = k.slice(0, i), cid = k.slice(i + 1), s = serverInfo(sid);
  if (!s || S.channels[sid] === undefined) return true;   // kanalen van die server nog niet geladen: gewoon meetellen
  const ch = chanList(s).find(x => x.id === cid);
  return !!ch && canView(s, ch);
}
// v1.2.2: rechtermuisknop op een server -> alles als gelezen markeren
function markServerRead(sid) {
  for (const k of Object.keys(SU.ids)) if (k.startsWith(sid + '/')) { const cid = k.slice(sid.length + 1); markSeenChan(sid, cid); SU.ids[k]?.clear?.(); }
  FORUM.clearServer?.(sid);
  renderUnread(); renderSidebar();
  toast('Alles in deze server is als gelezen gemarkeerd.');
}
function srvUnreadInfo(sid) {
  let any = TICKETS.unread(sid) > 0, mentions = TICKETS.unread(sid) + FORUM.unread(sid);   // pb179: nieuw ticket = ook een streepje bij de server
  for (const [k, m] of Object.entries(SU.ids)) {
    if (!k.startsWith(sid + '/') || !m.size || !suLive(k)) continue;
    any = true;
    for (const x of m.values()) if (x.m) mentions++;
  }
  return { any, mentions };
}
function totalMentions() {
  let n = TICKETS.unreadAll() + FORUM.unreadAll();
  for (const [k, m] of Object.entries(SU.ids)) if (suLive(k)) for (const x of m.values()) if (x.m) n++;
  return n;
}
const isOpenChan = (sid, cid) => {
  const c = S.chat;
  return S.tab === 'servers' && S.activeServer === sid && c?.type === 'server' && c.id === sid && chKey(sid, c.cid) === chKey(sid, cid) && isVisible() && document.hasFocus();
};
function markSeenChan(sid, cid) {
  const key = chKey(sid, cid), m = SU.ids[key], c = S.chat;
  const open = c?.type === 'server' && c.id === sid && chKey(sid, c.cid) === key;
  const t = Math.max(open ? (c.lastMillis || 0) : 0, ...(m ? [...m.values()].map(x => x.t) : [0]));
  const had = m?.size;
  if (t > (LR[key] || 0)) { LR[key] = t; saveLR(); cloudLR(key); }
  if (m) m.clear();
  if (had) renderUnread();
  { const tag = ntTag(`server:${sid}:${cid}`); if (NT.has(tag)) ntClose(tag); }   // pb128
}
function seenOpenChan() { const c = S.chat; if (c?.type === 'server' && isOpenChan(c.id, c.cid)) markSeenChan(c.id, c.cid); const v = S.activeServer && S.activeChannel; if (v && forumOpenNow(S.activeServer, S.activeChannel)) markSeenChan(S.activeServer, S.activeChannel); }
window.addEventListener('focus', seenOpenChan);
document.addEventListener('visibilitychange', seenOpenChan);

function dropServerUnread(sid) {
  SU.chUnsub[sid]?.(); delete SU.chUnsub[sid]; delete SU.ch[sid];
  for (const k of Object.keys(SU.msgUnsub)) if (k.startsWith(sid + '/')) { SU.msgUnsub[k](); delete SU.msgUnsub[k]; delete SU.ids[k]; }
}
function stopSrvUnread() {
  TICKETS.stop(); FORUM.close(); SCHED.stop(); GIFS.stop();
  for (const u of Object.values(SU.chUnsub)) u();
  for (const u of Object.values(SU.msgUnsub)) u();
  SU.chUnsub = {}; SU.ch = {}; SU.msgUnsub = {}; SU.ids = {};
}

// welke servers en kanalen volgen we? (kanalenlijst per server + een luisteraar per kanaal dat je mag zien)
function syncSrvUnread() {
  if (!S.me) return;
  loadLR();
  if (!LR._ssince) { LR._ssince = Date.now() - NEW_DEVICE_BACK; saveLR(); }   // nieuw apparaat: 7 dagen terug (zie loadLR)
  TICKETS.start();
  const sids = new Set(S.servers.map(s => s.id));
  for (const sid of Object.keys(SU.chUnsub)) if (!sids.has(sid)) dropServerUnread(sid);
  for (const sid of sids) {
    if (SU.chUnsub[sid]) continue;
    SU.chUnsub[sid] = onSnapshot(collection(db, 'servers', sid, 'channels'), snap => {
      SU.ch[sid] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      syncSrvMsgs();
    }, () => { SU.ch[sid] = []; syncSrvMsgs(); });
  }
  syncSrvMsgs();
}

/* v1.2: vermeldingen die je miste terwijl je offline was (of de app dicht had).
   Bij het eerste laden van een kanaal kwam er geen melding, dus wie je noemde terwijl je weg was, zag je pas aan het bolletje.
   Nu verzamelen we bij het eerste laden de ongelezen vermeldingen die we nog niet gemeld hadden en melden ze één keer.
   Welke al gemeld zijn, staat per account in localStorage (zodat je bij elke herstart niet dezelfde melding krijgt). */
const MISSED = { list: [], t: 0, wait: null, tries: 0 };
const mentKey = () => 'inf-ment-seen-' + (S.me?.uid || '');
function mentSeen() {
  try { return new Set(JSON.parse(localStorage.getItem(mentKey()) || '[]')); } catch { return new Set(); }
}
function mentMark(ids) {
  if (!S.me || !ids.length) return;
  const seen = [...mentSeen()].filter(x => !ids.includes(x));
  seen.push(...ids);
  try { localStorage.setItem(mentKey(), JSON.stringify(seen.slice(-300))); } catch {}
}
function queueMissed(x) {
  if (MISSED.list.some(y => y.id === x.id)) return;
  MISSED.list.push(x);
  clearTimeout(MISSED.t);
  MISSED.t = setTimeout(announceMissed, 1500);   // even wachten tot alle kanalen binnen zijn: dan één melding in plaats van tien
}
function announceMissed() {
  // eerst weten wat je op andere apparaten al gelezen hebt (readState), anders melden we iets dat je al zag
  if (!LRC.ready && MISSED.tries++ < 8) { clearTimeout(MISSED.t); MISSED.t = setTimeout(announceMissed, 1000); return; }
  MISSED.tries = 0;
  const seen = mentSeen();
  const list = MISSED.list.filter(x => !seen.has(x.id) && x.t > lastReadChan(chKey(x.sid, x.cid)) && !isOpenChan(x.sid, x.cid));
  if (!list.length) { MISSED.list = []; return; }
  // kijk je niet en kunnen er geen bureaubladmeldingen komen? Dan wachten tot je terug bent, anders zie je de melding nooit
  const canShow = (isVisible() && document.hasFocus()) || (CFG.notif.desktop && canDesktop() && !localStorage.getItem('infinitum-push'));
  if (!canShow) {
    if (!MISSED.wait) {
      MISSED.wait = () => { if (isVisible() && document.hasFocus()) { removeEventListener('focus', MISSED.wait); document.removeEventListener('visibilitychange', MISSED.wait); MISSED.wait = null; setTimeout(announceMissed, 400); } };
      addEventListener('focus', MISSED.wait); document.addEventListener('visibilitychange', MISSED.wait);
    }
    return;
  }
  MISSED.list = [];
  mentMark(list.map(x => x.id));
  if (!CFG.notif.mention || manualState() === 'dnd') return;
  list.sort((a, b) => b.t - a.t);
  const x = list[0], open = `server:${x.sid}:${x.cid}`, go = () => applyOpen(open);
  if (list.length === 1) {
    notify('mention', `${x.name || 'Iemand'} noemde je in ${x.srv} #${x.ch} terwijl je weg was`, x.text || '', go, open, { uid: x.uid, name: x.name });
  } else {
    const who = [...new Set(list.map(y => y.name || 'Iemand'))];
    const names = who.length <= 3 ? who.join(', ') : `${who.slice(0, 2).join(', ')} en ${who.length - 2} anderen`;
    notify('mention', `Je bent ${list.length} keer genoemd terwijl je weg was`, `Door ${names}. Laatste in ${x.srv} #${x.ch}: ${x.text || ''}`, go, open, { uid: x.uid, name: x.name });
  }
}

function syncSrvMsgs() {
  if (!S.me) return;
  const want = new Map();
  for (const s of S.servers) {
    if (SU.ch[s.id] === undefined) continue;   // kanalen nog niet binnen
    const list = [...SU.ch[s.id]];
    if (!list.some(c => c.id === GENERAL)) list.push({ id: GENERAL, name: 'algemeen', type: 'text' });
    for (const ch of list) {
      if (want.size >= SU_MAX) break;
      if (ch.type !== 'voice' && ch.type !== 'tickets' && canView(s, ch)) want.set(chKey(s.id, ch.id), { sid: s.id, cid: ch.id, forum: ch.type === 'forum' });   // pb179: ideeënkanaal: nieuwe posts
    }
  }
  let changed = false;
  for (const k of Object.keys(SU.msgUnsub)) {
    if (!want.has(k)) { SU.msgUnsub[k](); delete SU.msgUnsub[k]; delete SU.ids[k]; changed = true; }
  }
  for (const [key, { sid, cid, forum }] of want) {
    if (SU.msgUnsub[key]) continue;
    SU.ids[key] = new Map();
    if (forum) { SU.msgUnsub[key] = watchForumNew(key, sid, cid); changed = true; continue; }
    let primed = false;
    const q = query(chanMsgCol(sid, cid), where('createdAt', '>', Timestamp.fromMillis(lastReadChan(key))), orderBy('createdAt', 'desc'), limit(SU_LIMIT));
    SU.msgUnsub[key] = onSnapshot(q, snap => {
      const m = SU.ids[key]; if (!m) return;
      const s = serverInfo(sid);
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed') { m.delete(ch.doc.id); continue; }
        if (ch.doc.metadata.hasPendingWrites) continue;   // jouw eigen bericht dat nog onderweg is
        const d = ch.doc.data({ serverTimestamps: 'estimate' });
        if (d.uid === S.me?.uid) continue;
        const t = d.createdAt?.toMillis?.() || Date.now();
        if (t <= lastReadChan(key)) continue;
        const mention = !!(s && mentionsMe(s, d)), alert = chanAlert(sid, cid);   // alert = kanaalmelding van een admin: telt voor iedereen als melding
        const isNew = !m.has(ch.doc.id);
        m.set(ch.doc.id, { t, m: mention || alert });
        // eerste keer laden: een vermelding van terwijl je weg was (nog niet gemeld) komt in de rij voor één samenvattende melding
        if (!primed && mention && !isOpenChan(sid, cid)) {
          queueMissed({ id: ch.doc.id, sid, cid, t, uid: d.uid, name: d.name, text: d.text || '', srv: s?.name || 'een server', ch: (SU.ch[sid]?.find(x => x.id === cid)?.name) || 'algemeen' });
        }
        if (primed && isNew && mention) mentMark([ch.doc.id]);   // live gemeld: niet nog een keer bij de volgende start
        // een nieuwe vermelding terwijl je dat kanaal niet open hebt: toast / bureaubladmelding (niet bij het eerste laden)
        if (primed && isNew && ch.type === 'added' && (mention || alert) && !isOpenChan(sid, cid)) {
          const chName = (SU.ch[sid]?.find(x => x.id === cid)?.name) || 'algemeen';
          if (mention) notify(alert ? 'channel' : 'mention', `${d.name || 'Iemand'} noemde je in ${s?.name || 'een server'} #${chName}`, d.text || '', () => applyOpen(`server:${sid}:${cid}`), `server:${sid}:${cid}`, { uid: d.uid, name: d.name });
          else notify('channel', `${d.name || 'Iemand'} in ${s?.name || 'een server'} #${chName}`, d.text || '', () => applyOpen(`server:${sid}:${cid}`), `server:${sid}:${cid}`, { uid: d.uid, name: d.name });
        }
      }
      primed = true;
      if (isOpenChan(sid, cid)) markSeenChan(sid, cid); else renderUnread();
    }, () => {});
    changed = true;
  }
  if (changed) renderUnread();
  maybeSupport();
}

/* pb179: ideeënkanaal: een nieuwe post van iemand anders sinds je het kanaal voor het laatst open had = wit streepje (net als een nieuw bericht).
   Reacties op je eigen posts blijven via de teller (FORUM.unread) gaan. */
function watchForumNew(key, sid, cid) {
  const q = query(collection(db, 'servers', sid, 'channels', cid, 'posts'), where('createdAt', '>', lastReadChan(key)), limit(SU_LIMIT));
  return onSnapshot(q, snap => {
    const m = SU.ids[key]; if (!m) return;
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') { m.delete(ch.doc.id); continue; }
      const d = ch.doc.data();
      if (d.uid === S.me?.uid) continue;
      const t = Number(d.createdAt) || Date.now();
      if (t > lastReadChan(key)) m.set(ch.doc.id, { t, m: false });
    }
    if (forumOpenNow(sid, cid)) markSeenChan(sid, cid); else renderUnread();
  }, () => {});
}
const forumOpenNow = (sid, cid) => S.tab === 'servers' && S.activeServer === sid && FORUM.isOpen(sid, cid) && isVisible() && document.hasFocus();

/* =====================  abonnementen: Infinitum / Infinitum+ / Infinitum Prime  =====================
   - Functies per versie: Firestore -> features -> <id> { name, free, plus, prime, order }  (true = vinkje, false = kruis, tekst = die tekst)
   - Prijzen (optioneel): Firestore -> config -> plans { plusPrice, primePrice }
   - Aanvragen: Firestore -> subscriptions -> <uid> { username, tier, status: pending | approved | rejected, ... }
   - Moderators = de uid's in het veld `users` van het badge-document met id `moderator`.
   - Admins = dezelfde uid's als de moderators (badge-document `moderator`): beoordelen, abonnees beheren, de tabel aanpassen, eigen aanvraag goedkeuren.
   - Besluiten (goedkeuren, afwijzen, direct wijzigen) komen in subscriptions/<uid> te staan, met een optioneel bericht in `note`. */
const TIER_ORDER = ['free', 'plus', 'prime'];
const hasBadgeUser = (id) => !!S.me && BADGES.some(b => b.id === id && Array.isArray(b.users) && b.users.includes(S.me.uid));
const isAdmin = () => hasBadgeUser('moderator') || hasBadgeUser('admin');   // de moderator-badge is de admin-badge
const isMod = isAdmin;
const othersPending = () => SUB.pending.filter(r => r.uid !== S.me?.uid);   // niemand beoordeelt zijn eigen aanvraag
/* v0.12: elke moderator stemt 1x (goedkeuren of afwijzen). 2 stemmen dezelfde kant = besluit; 1-1 = de 3e moderator beslist.
   Stemmen: subscriptions/<uid>.votes { <modUid>: { v: 'approve'|'reject', byName, at, note } } + tellers yes / no.
   Oude aanvragen met `step1` tellen als 1 goedkeuring. */
const subVotes = (r) => {
  const out = { ...(r?.votes || {}) };
  if (r?.step1?.by && !out[r.step1.by]) out[r.step1.by] = { v: 'approve', byName: r.step1.byName, at: r.step1.at, note: r.step1.note || '' };
  return out;
};
const subTally = (r) => {
  const v = Object.values(subVotes(r));
  return { yes: v.filter(x => x.v === 'approve').length, no: v.filter(x => x.v === 'reject').length, total: v.length };
};
const hasVoted = (r, uid = S.me?.uid) => !!uid && !!subVotes(r)[uid];
// aanvragen waar JIJ nog iets mee moet: niet van jezelf, en niet als jij al gestemd hebt
const needsMe = () => othersPending().filter(r => !hasVoted(r));

function renderPremiumBadge() {
  const btn = $('#adminBtn'), mod = !!S.me && isMod();
  if (btn) {
    btn.hidden = !mod;
    const n = mod ? needsMe().length + RPT.open.length : 0, el = $('#admBadge');
    el.hidden = !n; el.textContent = unreadText(n);
  }
  const ib = $('#inboxBadge');
  if (ib) { const u = S.me ? unreadInbox() : 0; ib.hidden = !u; ib.textContent = unreadText(u); }
  if (S.tab === 'admin' || S.tab === 'inbox') scheduleSidebar();
}

// melding: toast als je kijkt, anders een bureaubladmelding
function inform(title, text, go = openPlans) {
  if (manualState() === 'dnd') return;
  if (isVisible() && document.hasFocus()) { toast(`${title}: ${text}`); return; }
  notify('requests', title, text, go);
}

// moderators luisteren naar alle openstaande aanvragen
function syncModWatch() {
  const want = isMod();
  if (want && !S.unsub.mods) {
    let primed = false;
    S.unsub.mods = onSnapshot(query(collection(db, 'subscriptions'), where('status', '==', 'pending')), snap => {
      SUB.pending = snap.docs.map(d => ({ uid: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
      if (primed) {
        for (const ch of snap.docChanges()) {
          if (ch.type !== 'added' || ch.doc.metadata.hasPendingWrites || ch.doc.id === S.me?.uid) continue;
          const d = ch.doc.data();
          inform(d.username || 'Iemand', `vraagt ${TIERS[d.tier]?.name || 'een abonnement'} aan — bekijk het formulier bij Admin.`, () => goPage('admin', 'requests'));
        }
      }
      primed = true;
      renderPremiumBadge(); adminView?.render(); plansView?.render();
    }, () => {});
  } else if (!want && S.unsub.mods) {
    S.unsub.mods(); S.unsub.mods = null; SUB.pending = [];
    renderPremiumBadge(); adminView?.render(); plansView?.render();
  }
}

async function requestTier(tier) {
  if (!S.me || tierKey(S.profile) === tier || !TIERS[tier] || tier === 'free') return;
  try {
    await setDoc(doc(db, 'subscriptions', S.me.uid), { username: S.profile?.username || 'Onbekend', tier, status: 'pending', requestedAt: serverTimestamp() });
    pushPing({ type: 'sub' });
    toast(`Aanvraag voor ${TIERS[tier].name} verstuurd. Een moderator keurt hem binnenkort goed.`);
  } catch (e) { toast(fbErr(e)); }
}
async function cancelRequest() {
  try { await deleteDoc(doc(db, 'subscriptions', S.me.uid)); toast('Aanvraag geannuleerd.'); }
  catch (e) { toast(fbErr(e)); }
}
async function decideRequest(r, ok, btns, note) {
  const msg = String(note || '').trim().slice(0, 200);
  if (r.uid === S.me?.uid) { toast('Je kunt je eigen aanvraag niet beoordelen.'); return; }
  if (hasVoted(r)) { toast('Jij hebt al gestemd op deze aanvraag.'); return; }
  if (!ok && msg.length < 5) { toast('Schrijf bij een afwijzing een korte reden voor de gebruiker (minimaal 5 tekens).'); return; }
  const t = subTally(r);
  const yes = t.yes + (ok ? 1 : 0), no = t.no + (ok ? 0 : 1);
  const decided = yes >= 2 || no >= 2;                 // 2 stemmen dezelfde kant = besluit (bij 1-1 beslist deze 3e stem)
  btns.forEach(b => { b.disabled = true; });
  try {
    const batch = writeBatch(db);
    const nref = doc(collection(db, 'notifications'));
    const tname = TIERS[r.tier]?.name;
    const me = String(S.profile?.username || 'Moderator').slice(0, 20);
    const vote = { v: ok ? 'approve' : 'reject', byName: me, at: serverTimestamp(), note: msg };
    const upd = { ['votes.' + S.me.uid]: vote, yes, no };   // puntpad: alleen jouw eigen stem wordt toegevoegd, de rest blijft ongemoeid
    if (decided) {
      Object.assign(upd, { status: yes >= 2 ? 'approved' : 'rejected', decidedBy: S.me.uid, decidedAt: serverTimestamp(), note: msg });
      batch.update(doc(db, 'subscriptions', r.uid), upd);
      if (yes >= 2) batch.update(doc(db, 'users', r.uid), { tier: r.tier });
      batch.set(nref, notifDoc(r.uid, yes >= 2 ? 'sub_approved' : 'sub_rejected',
        yes >= 2 ? `${tname} is geactiveerd` : `Je aanvraag voor ${tname} is afgewezen`,
        msg || (yes >= 2 ? 'Twee moderators hebben je aanvraag goedgekeurd. Veel plezier!' : 'Twee moderators hebben je aanvraag afgewezen. Je kunt over 7 dagen opnieuw aanvragen.')));
    } else {
      batch.update(doc(db, 'subscriptions', r.uid), upd);
      // tussenstand: bewust neutraal, zonder te zeggen wie wat stemde
      const left = 2 - (t.total + 1);
      batch.set(nref, notifDoc(r.uid, 'sub_progress', `Je aanvraag voor ${tname} is bekeken door ${t.total + 1} moderator${t.total + 1 === 1 ? '' : 's'}`,
        left > 0 ? 'Er is nog een tweede beoordeling nodig. Je krijgt een melding zodra er een besluit is.' : 'Een volgende moderator beslist. Je krijgt een melding zodra er een besluit is.'));
    }
    await batch.commit();
    pushPing({ type: 'inbox', nid: nref.id });
    const who = r.username || 'gebruiker';
    toast(decided ? (yes >= 2 ? `${who} heeft nu ${tname}.` : `Aanvraag van ${who} afgewezen.`)
      : t.total + 1 >= 2 ? `Stem opgeslagen voor ${who}. Het staat 1-1: een derde moderator beslist.` : `Stem opgeslagen voor ${who}. Er is nog een tweede stem nodig.`);
  } catch (e) { toast(fbErr(e)); btns.forEach(b => { b.disabled = false; }); }
}

// admin: het abonnement van iemand direct wijzigen of stopzetten (tier = 'free'), met een optioneel bericht
async function adminSetTier(u, tier, note, btns) {
  btns.forEach(b => { b.disabled = true; });
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'subscriptions', u.uid), {
      username: String(u.username || 'Onbekend').slice(0, 20), tier, status: 'approved',
      decidedBy: S.me.uid, decidedAt: serverTimestamp(), note: String(note || '').trim().slice(0, 200)
    });
    batch.update(doc(db, 'users', u.uid), { tier });
    const msg = String(note || '').trim().slice(0, 200);
    const nref = doc(collection(db, 'notifications'));
    batch.set(nref, notifDoc(u.uid, 'sub_changed',
      tier === 'free' ? 'Je abonnement is stopgezet' : `Je hebt nu ${TIERS[tier].name}`,
      msg || (tier === 'free' ? 'Een moderator heeft je abonnement stopgezet.' : 'Een moderator heeft je abonnement gewijzigd.')));
    await batch.commit();
    pushPing({ type: 'inbox', nid: nref.id });
    toast(tier === 'free' ? `Abonnement van ${u.username || 'gebruiker'} is stopgezet.` : `${u.username || 'Gebruiker'} heeft nu ${TIERS[tier].name}.`);
    return true;
  } catch (e) { toast(fbErr(e)); btns.forEach(b => { b.disabled = false; }); return false; }
}

// admin-paneel: live lijst van alle mensen + recent beoordeelde aanvragen (alleen zolang het paneel openstaat)
const SUBS = { list: [], ready: false };
const UPG = { done: [], ready: false, view: 'open' };
function stopAdminWatch() {
  S.unsub.subs?.(); S.unsub.subs = null; SUBS.list = []; SUBS.ready = false;
  S.unsub.upg?.(); S.unsub.upg = null; UPG.done = []; UPG.ready = false;
  S.unsub.modp?.(); S.unsub.modp = null; S.unsub.modlog?.(); S.unsub.modlog = null; MODV.list = []; MODV.log = []; MODV.paint = null; MODV.top = null; clearInterval(MODV.tick);
  stopRptPanel();
}
function syncSubsWatch() {
  const want = !!adminView && !!S.me && isAdmin();
  if (!want) { if (S.unsub.subs || S.unsub.upg) stopAdminWatch(); return; }
  if (!S.unsub.subs) {
    S.unsub.subs = onSnapshot(query(collection(db, 'users'), orderBy('usernameLower'), limit(500)), snap => {
      SUBS.list = snap.docs.map(d => { PROF[d.id] = d.data(); return { uid: d.id, ...d.data() }; });
      SUBS.ready = true;
      refreshAvatars(); adminView?.render();
    }, e => toast(fbErr(e)));
  }
  if (!S.unsub.upg) {
    S.unsub.upg = onSnapshot(query(collection(db, 'subscriptions'), where('status', 'in', ['approved', 'rejected']), limit(40)), snap => {
      UPG.done = snap.docs.map(d => ({ uid: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).filter(r => r.requestedAt);
      UPG.ready = true; adminView?.render();
    }, e => toast(fbErr(e)));
  }
}

function featureCell(v, cur) {
  const c = cur ? ' cur' : '';
  if (v === true) return h('div', { class: 'pg-c yes' + c, html: I.check, role: 'img', 'aria-label': 'Inbegrepen' });
  if (typeof v === 'string' && v.trim()) return h('div', { class: 'pg-c txt' + c, text: v.trim().slice(0, 30) });
  return h('div', { class: 'pg-c no' + c, html: I.x, role: 'img', 'aria-label': 'Niet inbegrepen' });
}

function planAction(t, mine, sub) {
  if (mine === t) return h('span', { class: 'pg-tag ok', text: 'Jouw abonnement' });
  if (t === 'free') return null;
  if (sub?.status === 'pending' && sub.tier === t) {
    return h('div', { class: 'pg-pend' }, h('span', { class: 'pg-tag', text: 'In behandeling' }),
      h('button', { class: 'linkish', type: 'button', text: 'Annuleren', onclick: cancelRequest }));
  }
  const again = sub?.status === 'rejected' && sub.tier === t;
  return h('button', { class: 'glow sm', type: 'button', text: again ? 'Opnieuw aanvragen' : 'Aanvragen', onclick: () => { location.href = 'upgrade.html?tier=' + t; } });
}

const featSort = (a, b) => (Number.isFinite(+a.order) ? +a.order : 999) - (Number.isFinite(+b.order) ? +b.order : 999) || String(a.name).localeCompare(String(b.name));
const featureRows = () => [...(FEATURES.length ? FEATURES : DEFAULT_FEATURES)].filter(f => f && f.name).sort(featSort);

// admin: de tabel "welke functie zit in welk abonnement" aanpassen (Firestore -> features)
function buildFeatureEditor(onDone) {
  const seeded = !FEATURES.length;   // nog niets in Firestore: dan slaan we alle standaardrijen op
  const rows = featureRows().map(f => ({ id: f.id, orig: f, name: String(f.name), free: f.free, plus: f.plus, prime: f.prime }));
  const gone = [];
  const list = h('div', { class: 'fe-list' });
  const err = h('p', { class: 'err' });
  const mode = (v) => v === true ? 'yes' : (typeof v === 'string' && v.trim() ? 'txt' : 'no');
  const norm = (v) => v === true ? true : (typeof v === 'string' && v.trim() ? v.trim().slice(0, 30) : false);

  const cell = (r, t) => {
    const sel = h('select', { class: 'inp fe-sel', 'aria-label': TIERS[t].name },
      h('option', { value: 'yes', text: 'Ja' }), h('option', { value: 'no', text: 'Nee' }), h('option', { value: 'txt', text: 'Tekst' }));
    const txt = h('input', { class: 'inp fe-txt', maxlength: 30, placeholder: 'bijv. 10 MB', autocomplete: 'off' });
    sel.value = mode(r[t]); txt.value = typeof r[t] === 'string' ? r[t] : '';
    const box = h('div', { class: 'fe-cell' }, h('small', { class: 'fe-lab', text: TIERS[t].name }), sel, txt);
    const sync = () => { txt.hidden = sel.value !== 'txt'; r[t] = sel.value === 'yes' ? true : sel.value === 'no' ? false : txt.value; box.dataset.v = sel.value; };   // pb158: kleur per keuze
    sel.addEventListener('change', sync); txt.addEventListener('input', sync); sync();
    return box;
  };

  const paint = () => {
    list.replaceChildren(...rows.map((r, i) => {
      const nm = h('input', { class: 'inp fe-name', maxlength: 60, autocomplete: 'off', placeholder: 'Naam van de functie' });
      nm.value = r.name; nm.addEventListener('input', () => { r.name = nm.value; });
      const move = (d) => () => { const j = i + d; if (j < 0 || j >= rows.length) return; [rows[i], rows[j]] = [rows[j], rows[i]]; paint(); };
      // pb158: één regel per functie, met de versies als kolommen (op een telefoon weer onder elkaar)
      return h('div', { class: 'fe-row', role: 'row' },
        h('span', { class: 'fe-nr', text: String(i + 1) }), nm,
        ...TIER_ORDER.map(t => cell(r, t)),
        h('div', { class: 'fe-acts' },
          h('button', { class: 'ghost sm', type: 'button', html: I.up, title: 'Omhoog', 'aria-label': 'Omhoog', disabled: i === 0, onclick: move(-1) }),
          h('button', { class: 'ghost sm', type: 'button', html: I.down, title: 'Omlaag', 'aria-label': 'Omlaag', disabled: i === rows.length - 1, onclick: move(1) }),
          h('button', { class: 'btn-no', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': 'Functie verwijderen',
            onclick: () => { const [x] = rows.splice(i, 1); if (x.id) gone.push(x.id); paint(); } })));
    }));
    count.textContent = rows.length === 1 ? '1 functie' : rows.length + ' functies';
  };
  const count = h('small', { class: 'fe-count' });
  const head = h('div', { class: 'fe-head', role: 'row', 'aria-hidden': 'true' }, h('span', { text: '#' }), h('span', { text: 'Functie' }), ...TIER_ORDER.map(t => h('span', { text: TIERS[t].name })), h('span'));

  const close = () => onDone?.();
  const add = h('button', { class: 'ghost sm', type: 'button', text: '+ Functie toevoegen', onclick: () => {
    rows.push({ id: null, orig: null, name: '', free: false, plus: false, prime: false }); paint();
    list.lastElementChild?.querySelector('.fe-name')?.focus();
  } });
  const cancel = h('button', { class: 'ghost', type: 'button', text: 'Annuleren', onclick: close });
  const save = h('button', { class: 'glow', type: 'button', text: 'Tabel opslaan' });
  save.onclick = async () => {
    err.textContent = '';
    if (rows.some(r => !r.name.trim())) { err.textContent = 'Elke functie heeft een naam nodig.'; return; }
    save.disabled = true;
    try {
      const ops = [];
      rows.forEach((r, i) => {
        const data = { name: r.name.trim().slice(0, 60), order: i + 1, free: norm(r.free), plus: norm(r.plus), prime: norm(r.prime) };
        const o = r.orig;
        const same = !seeded && o && o.name === data.name && +o.order === data.order && norm(o.free) === data.free && norm(o.plus) === data.plus && norm(o.prime) === data.prime;
        if (same) return;
        ops.push(setDoc(doc(db, 'features', r.id || doc(collection(db, 'features')).id), data));
      });
      for (const id of gone) ops.push(deleteDoc(doc(db, 'features', id)));
      await Promise.all(ops);
      toast('Tabel opgeslagen.');
      close();
    } catch (e) { err.textContent = fbErr(e); }
    finally { save.disabled = false; }
  };

  paint();
  return h('div', { class: 'fe' },
    h('div', { class: 'adm-card-h fe-h' }, h('span', { class: 'set-ic', html: ADM_TABLE }), h('span', { class: 'item-text' }, h('b', { text: 'Tabel bewerken' }),
      h('small', { text: 'Kies per versie of de functie erbij zit (Ja), niet erbij zit (Nee) of een eigen tekst heeft, zoals "10 MB". Met de pijltjes verander je de volgorde.' })), count),
    h('div', { class: 'fe-table', role: 'table', 'aria-label': 'Functies per versie' }, head, list),
    h('div', { class: 'fe-foot' }, add, err, h('div', { class: 'dlg-actions' }, cancel, save)));
}

// admin: abonnement van één gebruiker wijzigen (v1.0 pb48: staat nu in het ⋮-menu van Mensen, niet meer in de rij zelf)
function openTierDialog(u) {
  const cur = tierKey(u), shown = u.username || 'gebruiker';
  const sel = h('select', { class: 'inp', 'aria-label': 'Abonnement van ' + shown },
    TIER_ORDER.map(t => h('option', { value: t, text: t === 'free' ? 'Gratis (stopzetten)' : TIERS[t].name })));
  sel.value = cur;
  const note = h('textarea', { class: 'inp', rows: 2, maxlength: 200, placeholder: 'Bericht aan de gebruiker (optioneel), bijvoorbeeld waarom je het abonnement wijzigt' });
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-ok', type: 'button', text: 'Toepassen' });
  go.onclick = async () => {
    err.textContent = '';
    if (sel.value === cur) { err.textContent = 'Kies eerst een ander abonnement.'; return; }
    if (await adminSetTier(u, sel.value, note.value, [go])) closeDialog();
  };
  openDialog(h('h3', { text: `Abonnement van ${shown}` }),
    h('p', { class: 'sub', text: `Nu: ${TIERS[cur].name}. De gebruiker krijgt een melding met jouw bericht.` }),
    h('label', { class: 'lbl', text: 'Nieuw abonnement' }), sel,
    h('label', { class: 'lbl', text: 'Bericht (optioneel)' }), note, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}

// admin: één abonnee in de lijst; alle acties zitten in het ⋮-menu
function subscriberRow(u) {
  const cur = tierKey(u);
  const copy = h('button', { class: 'uid-copy', type: 'button', html: I.copy, title: 'User-ID kopiëren', 'aria-label': 'User-ID van ' + (u.username || 'gebruiker') + ' kopiëren',
    onclick: async () => { try { await navigator.clipboard.writeText(u.uid); toast('User-ID gekopieerd.'); } catch { toast('User-ID: ' + u.uid); } } });
  // ⋮-menu: abonnement wijzigen, profiel resetten, moderatie, account verwijderen
  const moreBtn = h('button', { class: 'icon-btn more-btn', type: 'button', html: I.more, title: 'Meer opties', 'aria-label': 'Meer opties voor ' + (u.username || 'gebruiker'),
    onclick: e => {
      e.stopPropagation();
      const r = zsrect(moreBtn);
      const items = [{ icon: I.star, label: 'Abonnement wijzigen…', run: () => openTierDialog(u) },
        { icon: I.user, label: 'Profiel resetten', run: () => openResetDialog(u) }];
      if (PB_ADMIN()) items.push({ icon: `<img class="pb-ic" src="${PB_LOGO()}" alt="" width="18" height="18">`, label: 'Openen in PocketBase', run: () => window.open(firestoreUserUrl(u.uid), '_blank', 'noopener,noreferrer') });
      if (!(u.uid === S.me.uid || isModUid(u.uid))) {
        items.push({ icon: I.shield, label: 'Moderatie', run: () => openModDialog(u) });
        items.push({ icon: I.trash, label: 'Account verwijderen…', danger: true, run: () => ADMT.openDeleteUser(u) });
      }
      openCtx(r.right - 200 * ZM.z, r.bottom + 4, items);
    } });
  // v1.0 pb49: compacte kaart, zodat er meerdere naast elkaar passen (zie .pp-grid in styles.css)
  const isMod = BADGES.some(b => b.id === 'moderator' && Array.isArray(b.users) && b.users.includes(u.uid));
  return h('div', { class: 'pp-card' },
    avatar(u.uid, u.username, 40, true),
    h('div', { class: 'pp-main' },
      h('div', { class: 'pp-top' }, h('b', { text: u.username || 'Onbekend' }), cur !== 'free' ? h('span', { class: 'pp-tier ' + cur, text: TIERS[cur].name }) : null, isMod ? h('span', { class: 'pp-tier mod', text: 'moderator' }) : null),
      h('div', { class: 'pp-id' }, h('code', { class: 'uid', text: u.uid }), copy)),
    moreBtn);
}

function buildPlans() {
  const mine = tierKey(S.profile), sub = SUB.mine, out = [];

  // status voor de gebruiker zelf
  const subName = sub ? (TIERS[sub.tier]?.name || 'abonnement') : '';
  let st;
  if (sub?.status === 'pending') {
    const t = subTally(sub);
    st = ['pend', t.yes === 1 && t.no === 1
      ? `Je aanvraag voor ${subName} is door 2 moderators bekeken en de stand is gelijk. Een derde moderator beslist.`
      : t.total
        ? `Je aanvraag voor ${subName} is door ${t.total} moderator${t.total === 1 ? '' : 's'} bekeken. Er is nog een tweede beoordeling nodig.`
        : `Je aanvraag voor ${subName} is verstuurd. Moderators gaan hem beoordelen.`];
  }
  else if (sub?.status === 'rejected' && mine !== sub.tier) st = ['bad', `Je aanvraag voor ${subName} is afgewezen. Je kunt hem opnieuw aanvragen.`];
  else if (sub?.status === 'approved' && sub.tier === 'free' && mine === 'free') st = ['info', 'Je abonnement is stopgezet. Je gebruikt nu het gratis Infinitum.'];
  else if (mine !== 'free') st = ['ok', `Je hebt ${TIERS[mine].name}. Je abonnement is geactiveerd.`];
  else st = ['info', 'Je gebruikt nu het gratis Infinitum. Je abonnement is nog niet geactiveerd.'];
  const showNote = sub && sub.status !== 'pending' && sub.note && (sub.status === 'approved' ? sub.tier === mine : mine !== sub.tier);
  out.push(h('p', { class: 'plan-status ' + st[0] }, st[1], showNote ? h('span', { class: 'plan-note', text: 'Bericht van de moderator: ' + sub.note }) : null));

  // vergelijking
  {
    const rows = featureRows();
    const grid = h('div', { class: 'plan-grid' }, h('div', { class: 'pg-h pg-corner' }));
    for (const t of TIER_ORDER) {
      grid.append(h('div', { class: 'pg-h' + (mine === t ? ' cur' : '') },
        h('img', { class: 'pg-ic', src: TIERS[t].icon, alt: '' }),
        h('b', { text: TIERS[t].name }),
        h('small', { text: t === 'free' ? 'Gratis' : String(PLANCFG[t + 'Price'] || '') })));
    }
    for (const f of rows) {
      grid.append(h('div', { class: 'pg-f', text: String(f.name) }));
      for (const t of TIER_ORDER) grid.append(featureCell(f[t], mine === t));
    }
    grid.append(h('div', { class: 'pg-a pg-corner' }));
    for (const t of TIER_ORDER) grid.append(h('div', { class: 'pg-a' + (mine === t ? ' cur' : '') }, planAction(t, mine, sub)));
    out.push(h('div', { class: 'plan-scroll' }, grid));
  }

  if (spaPb() && sparksVisible()) out.push(h('div', { class: 'plan-buy' }, h('span', { class: 'item-text' }, h('b', { text: 'Of koop het met Sparks' }), h('small', { text: 'Voor een week, een maand of langer, en zonder te wachten op een beoordeling.' })),
    h('button', { class: 'glow sm', type: 'button', text: 'Bekijk prijzen', onclick: () => { closeDialog(); NAV.sparks = 'plans'; setTab('sparks'); } })));   // pb169
  out.push(h('p', { class: 'plan-how', text: 'Zo werkt het: klik bij een versie op Aanvragen en vul het formulier in. Moderators stemmen over je aanvraag. Bij twee keer goedkeuren wordt je abonnement geactiveerd, bij twee keer afwijzen niet. Staat het 1-1, dan beslist een derde moderator. De voortgang zie je op de aanvraagpagina.' }));

  return out;
}

/* =====================  meldingen (inbox), voor iedereen  =====================
   Firestore -> notifications -> <id> { uid (ontvanger), type, title, text, by, byName, createdAt, read }
   Moderators maken ze aan bij een besluit of een profielwijziging; bij een aanvraag maakt de aanvrager er zelf een. */
const INBOX = { list: [], ready: false };
const NAV = { admin: 'overview', inbox: 'all', sparks: 'quests', map: 'map' };
const PAGES = ['settings', 'admin', 'inbox'];
const unreadInbox = () => INBOX.list.filter(n => !n.read).length;
const NT_ICON = { sub_request: I.star, sub_progress: I.check, sub_approved: I.check, sub_rejected: I.x, sub_changed: I.star, profile_reset: I.user, message: I.bell, mention: I.at,
  mod_warning: I.shield, mod_inspect: I.shield, mod_timeout: I.lock, mod_ban: I.x, mod_lifted: I.check, mod_sparks: I.diamond, shop_sub: I.palette, report_result: I.flag, report_takeover: I.flag, place: I.pin, place_req: I.pin, place_ok: I.check, place_mod: I.pin, plan_renewed: I.star, plan_ended: I.star, plan_soon: I.star, plan_won: I.star };
const ntIsMap = (n) => /^place(_|$)/.test(String(n.type || ''));   // stap 7: aankomst, vertrek en verzoeken van Kaart
const NT_FILTERS = [
  { id: 'all', title: 'Alles', d: 'Alle meldingen', ic: I.bell },
  { id: 'unread', title: 'Ongelezen', d: 'Nog niet gelezen', ic: I.eye },
  { id: 'sub', title: 'Abonnement', d: 'Aanvragen en besluiten', ic: I.star },
  { id: 'profile', title: 'Profiel', d: 'Wijzigingen door een moderator', ic: I.user },
  { id: 'mod', title: 'Moderatie', d: 'Waarschuwingen, time-outs, bans en meldingen', ic: I.shield },
  { id: 'map', title: 'Kaart', d: 'Aankomst, vertrek en verzoeken', ic: I.pin }
];
// v0.37 Sparks: menu in de zijbalk (voorlopig lege pagina's met een titel)
const SPARK_SECS = [
  { id: 'quests', title: 'Quests', d: 'Opdrachten om Sparks te verdienen', ic: I.quests, sub: 'Voltooi opdrachten en verdien Sparks. Sparks zijn alleen cosmetisch: ze geven geen voordeel in de app.' },
  { id: 'shop', title: 'Shop', d: 'Besteed je Sparks aan cosmetische items', ic: I.shop, sub: 'Koop cosmetische items met je Sparks. Ze geven geen voordeel in de app; ze maken het alleen mooier.' },
  { id: 'plans', title: 'Plus & Prime', d: 'Koop Plus of Prime met Sparks', ic: I.star, sub: 'Koop Infinitum+ of Infinitum Prime met je Sparks: voor een week, een maand of langer. Hoe langer, hoe voordeliger. Je kiest zelf of het vanzelf verlengt.' },
  { id: 'create', title: 'Maken', d: 'Ontwerp je eigen item', ic: I.palette, sub: 'Ontwerp je eigen item voor de shop en verdien Sparks als iemand het koopt.' },
  { id: 'leaderboard', title: 'Leaderboard', d: 'De top van Infinitum', ic: I.leaderboard, sub: 'De top 20 van heel Infinitum, van altijd: wie de meeste Sparks heeft en wie de meeste quests voltooide.' },
  { id: 'inventory', title: 'Inventory', d: 'Jouw verzamelde items', ic: I.inventory, sub: 'Al je items. Rust ze uit of leg ze af; per categorie is er één tegelijk uitgerust.' }
];
const ntMatch = (n, f) => f === 'all' || (f === 'unread' && !n.read) || (f === 'sub' && (String(n.type).startsWith('sub_') || String(n.type).startsWith('plan_'))) || (f === 'profile' && n.type === 'profile_reset') || (f === 'mod' && (String(n.type).startsWith('mod_') || n.type === 'report_result' || n.type === 'report_takeover')) || (f === 'map' && ntIsMap(n));

const notifDoc = (uid, type, title, text) => ({
  uid, type, title: String(title).slice(0, 80), text: String(text || '').slice(0, 400),
  by: S.me.uid, byName: String(S.profile?.username || 'Moderator').slice(0, 20), createdAt: serverTimestamp(), read: false
});


/* =====================  moderatie (v0.12): waarschuwing -> time-out -> ban  =====================
   moderation/<uid>  { warns, timeouts, timeoutAt, timeoutHours, banned, last: { kind, reasons, note, at }, updatedAt }   (jijzelf + admins lezen, alleen admins schrijven)
   modLog/<id>       { uid, name, kind, reasons, note, hours, by, byName, at }                                           (alleen admins: wie, wat en waarom)
   De gebruiker krijgt een ANONIEME melding (mod_warning / mod_timeout / mod_ban / mod_lifted) in zijn meldingencentrum.
   v1.3.4 (Sparks stap 8): ook "Sparks afhalen" als straf. Dat doet de server (POST /api/sparks-penalty): het saldo komt nooit onder 0, en wie, bij wie, hoeveel, reden
   en wanneer staan in modLog (kind 'sparks', met sparks = echt afgehaald en asked = ingevuld). De gebruiker krijgt de anonieme melding mod_sparks. Alleen PocketBase.
   Geen verplichte trap meer: een time-out of ban kan altijd, ook bij 0 waarschuwingen en 0 time-outs (ook in firestore.rules). */
const MOD = { me: null, timer: 0 };
const MOD_REASONS = ['Spam of reclame', 'Beledigen, pesten of intimideren', 'Haat of discriminatie', 'Ongepaste of schokkende inhoud',
  'Oplichting of verdacht gedrag', 'Doen alsof je iemand anders bent', 'Persoonlijke gegevens van anderen delen', 'Andere huisregels overtreden'];
const MOD_HOURS = [[1, '1 uur'], [6, '6 uur'], [24, '24 uur'], [72, '3 dagen'], [168, '7 dagen']];
const timeoutEnd = (m) => { const t = m?.timeoutAt?.toMillis?.() || 0; return t && m.timeoutHours > 0 ? t + m.timeoutHours * 36e5 : 0; };
// { kind: 'ban' } | { kind: 'timeout', until } | null
function modStatus(m) {
  if (m === undefined) return modStatus(MOD.me) || spamStatus();   // v0.18: zonder argument telt ook een automatische spam-time-out mee
  if (!m) return null;
  if (m.banned) return { kind: 'ban' };
  const end = timeoutEnd(m);
  return end > Date.now() ? { kind: 'timeout', until: end } : null;
}
const modWhen = (ms) => { const d = new Date(ms); return `${dayLabel(d)} ${tf.format(d)}`; };
const modLockText = (st) => st.kind === 'ban' ? 'Je account is geblokkeerd.'
  : st.kind === 'spam' ? `Time-out wegens spam tot ${tf.format(new Date(st.until))}. ${st.reason || ''}`.trim()
  : `Je hebt een time-out tot ${modWhen(st.until)}. Je kunt nu geen berichten sturen.`;
const isModUid = (uid) => BADGES.some(b => b.id === 'moderator' && Array.isArray(b.users) && b.users.includes(uid));

function startModWatch(uid) {
  MOD.me = null;
  S.unsub.mod = onSnapshot(doc(db, 'moderation', uid), s => {
    MOD.me = s.exists() ? s.data({ serverTimestamps: 'estimate' }) : null;
    applyModState();
  }, () => {});
}
function applyModState() {
  clearTimeout(MOD.timer);
  const st = modStatus();
  if (st?.kind === 'timeout' || st?.kind === 'spam') {   // time-out loopt af: invoer weer vrijgeven
    const spam = st.kind === 'spam';
    MOD.timer = setTimeout(() => { applyModState(); if (spam && !modStatus()) toast('Je time-out wegens spam is voorbij. Je kunt weer berichten sturen.'); }, Math.min(st.until - Date.now() + 500, 2 ** 31 - 1));
  }
  paintBan(st?.kind === 'ban');
  applyModLock();
}
// berichtenveld vergrendelen tijdens een time-out (of ban); daarna weer vrijgeven
function applyModLock() {
  const ta = $('#msgInput'); if (!ta || !S.chat) return;
  if (S.chat.type === 'server') { applyComposerAccess(); return; }
  const lock = modStatus();
  ta.disabled = !!lock;
  ta.placeholder = lock ? modLockText(lock) : (ta.dataset.ph || ta.placeholder);
  $('.composer')?.classList.toggle('locked', !!lock);
  const b = $('.composer .send'); if (b) b.disabled = !!lock;
}
// ban: de app is niet meer te gebruiken; de reden staat erbij en uitloggen kan
function paintBan(on) {
  let el = $('#banScreen');
  const app = $('#app');
  if (!on) { el?.remove(); if (app) app.inert = false; return; }
  const last = MOD.me?.last || {}, why = [Array.isArray(last.reasons) && last.reasons.length ? last.reasons.join(', ') : '', last.note || ''].filter(Boolean).join(' — ');
  closeDialog();
  if (app) app.inert = true;
  const box = h('div', { class: 'ban-in' },
    h('span', { class: 'ban-ic', html: I.x }),
    h('h2', { text: 'Je account is geblokkeerd' }),
    h('p', { text: 'Een moderator heeft je account geblokkeerd omdat de huisregels zijn overtreden. Je kunt Infinitum niet meer gebruiken.' }),
    why ? h('p', { class: 'ban-why' }, h('b', { text: 'Reden: ' }), why) : null,
    h('button', { class: 'ghost', type: 'button', text: 'Uitloggen', onclick: () => $('#logoutBtn').click() }));
  if (!el) { el = h('div', { id: 'banScreen', class: 'ban-screen', role: 'alert' }); document.body.append(el); }
  el.replaceChildren(box);
}

// de anonieme melding: afzender is altijd "Moderatie", nooit de moderator zelf
const modNotifDoc = (uid, type, title, text) => ({
  uid, type, title: String(title).slice(0, 80), text: String(text || '').slice(0, 400),
  by: 'moderation', byName: 'Moderator', createdAt: serverTimestamp(), read: false
});
const modBody = (reasons, note) => [reasons.length ? 'Reden: ' + reasons.join(', ') + '.' : '', note ? (reasons.length ? 'Toelichting: ' : 'Reden: ') + note : ''].filter(Boolean).join('\n');

async function applyModAction(u, kind, { reasons, note, hours }) {
  const ref = doc(db, 'moderation', u.uid);
  const prevSnap = await getDoc(ref), prev = prevSnap.exists() ? prevSnap.data() : {};
  const warns = prev.warns || 0, tos = prev.timeouts || 0;
  const data = { warns: warns + (kind === 'warn' ? 1 : 0), timeouts: tos + (kind === 'timeout' ? 1 : 0), banned: kind === 'ban', updatedAt: serverTimestamp(),
    last: { kind, reasons, note, at: serverTimestamp() } };
  if (kind === 'timeout') { data.timeoutAt = serverTimestamp(); data.timeoutHours = hours; }
  else {
    if (prev.timeoutAt) data.timeoutAt = prev.timeoutAt;
    data.timeoutHours = kind === 'lift' ? 0 : (prev.timeoutHours || 0);
    if (!prev.timeoutAt && !data.timeoutHours) delete data.timeoutHours;
  }
  const name = String(u.username || 'Onbekend').slice(0, 20);
  const body = modBody(reasons, note), label = (MOD_HOURS.find(x => x[0] === hours) || [0, ''])[1];
  const n = {
    warn: ['mod_warning', 'Waarschuwing van de moderators', `Dit is een waarschuwing. Gaat het nog een keer mis, dan kan een time-out of ban volgen.\n\n${body}`],
    timeout: ['mod_timeout', `Je hebt een time-out van ${label}`, `Je kunt tot ${modWhen(Date.now() + hours * 36e5)} geen berichten sturen. Gaat het daarna weer mis, dan kan een ban volgen.\n\n${body}`],
    ban: ['mod_ban', 'Je account is geblokkeerd', `Je kunt Infinitum niet meer gebruiken.\n\n${body}`],
    lift: ['mod_lifted', 'Je beperking is opgeheven', 'Een moderator heeft je time-out of ban opgeheven. Houd je aan de huisregels.']
  }[kind];
  const batch = writeBatch(db), nref = doc(collection(db, 'notifications'));
  batch.set(ref, data);
  batch.set(doc(collection(db, 'modLog')), { uid: u.uid, name, kind, reasons, note, hours: kind === 'timeout' ? hours : 0,
    by: S.me.uid, byName: String(S.profile?.username || 'Moderator').slice(0, 20), at: serverTimestamp() });
  batch.set(nref, modNotifDoc(u.uid, n[0], n[1], n[2]));
  await batch.commit();
  pushPing({ type: 'inbox', nid: nref.id });
  toast({ warn: `${name} is anoniem gewaarschuwd.`, timeout: `${name} heeft een time-out van ${label}.`, ban: `${name} is geband.`, lift: `De beperking van ${name} is opgeheven.` }[kind]);
}

// de stand van één persoon ophalen (zoals vroeger in openModDialog)
async function loadModState(uid) {
  // v1.0 pb47: de moderatielijst (/api/mod-admin) is de bron van de waarheid: dezelfde lijst als in Admin -> Moderatie, die wel de echte stand toont.
  // Een rechtstreeks getDoc geeft een moderator bij PocketBase niets (of een leeg record) terug, waardoor alles op 0 stond en Opheffen uit stond.
  let st = null;
  try { const all = await getDocs(collection(db, 'moderation')); const m = all.docs.find(d => d.id === uid || d.data()?.uid === uid); st = m ? m.data() : null; } catch (_) {}
  if (!st) { const sn = await getDoc(doc(db, 'moderation', uid)); st = sn.exists() ? sn.data() : null; }
  return st;
}
const modStandText = (st) => {
  const warns = st?.warns || 0, tos = st?.timeouts || 0, cur = modStatus(st);
  return `${st?.banned ? 'Geband' : cur ? `Time-out tot ${modWhen(cur.until)}` : 'Geen beperking'} · ${warns} waarschuwing${warns === 1 ? '' : 'en'} · ${tos} time-out${tos === 1 ? '' : 's'}`;
};
const MOD_KIND_GO = { warn: 'Anoniem waarschuwen', timeout: 'Time-out geven', ban: 'Ban geven', lift: 'Opheffen', sparks: 'Sparks afhalen', none: 'Verder zonder straf' };
// pb159: wat er gedaan is, in één zin (voor stap 3 van een melding en de reactie aan de andere moderators)
function modSumText(s) {
  if (!s) return '';
  const what = { warn: 'Anoniem gewaarschuwd', timeout: `Time-out van ${(MOD_HOURS.find(x => x[0] === s.hours) || [0, s.hours + ' uur'])[1]} gegeven`, ban: 'Geband',
    lift: 'Beperking opgeheven', sparks: `${nlNum(s.taken || 0)} Sparks afgehaald`, none: 'Geen (extra) straf gegeven' }[s.kind] || s.kind;
  return [what + (s.deleted ? ' en het bericht verwijderd' : '') + '.', s.reasons?.length ? 'Reden: ' + s.reasons.join(', ') + '.' : '', s.note ? 'Toelichting: ' + s.note : ''].filter(Boolean).join(' ');
}

/* pb159: het formulier van Modereren, los gebouwd zodat het zowel in de dialoog als in stap 2 van een melding werkt.
   Wat je invult blijft in deze elementen staan, ook als je tussen stappen heen en weer gaat. */
function buildModForm(u, st, { pre, none } = {}) {
  const warns = st?.warns || 0, tos = st?.timeouts || 0, cur = modStatus(st);
  const kinds = [
    ...(none ? [{ id: 'none', t: 'Geen straf', d: 'Je straft deze persoon niet, bijvoorbeeld omdat er geen overtreding is.', ok: true }] : []),
    { id: 'warn', t: 'Waarschuwing', d: 'Anonieme waarschuwing in het meldingencentrum van de gebruiker.', ok: !st?.banned, why: 'Deze gebruiker is al geband.' },
    { id: 'timeout', t: 'Tijdelijke time-out', d: 'De gebruiker kan een tijd geen berichten sturen.', ok: !st?.banned, why: 'Deze gebruiker is al geband.' },
    { id: 'ban', t: 'Ban', d: 'Het account wordt geblokkeerd.', ok: !st?.banned, why: 'Deze gebruiker is al geband.' },
    { id: 'lift', t: 'Opheffen', d: 'Beëindig de huidige time-out of ban.', ok: !!cur, why: 'Er is niets om op te heffen.' },
    { id: 'sparks', t: 'Sparks afhalen', d: 'Straf met een reden; het saldo komt nooit onder 0.', ok: spaPb(), why: 'Dit werkt alleen met PocketBase.' }
  ];
  let kind = kinds.find(k => k.id === pre && k.ok)?.id || (st?.banned ? 'lift' : tos >= 1 ? 'ban' : warns >= 1 ? 'timeout' : 'warn');
  const f = { onChange: null };
  const radios = kinds.map(k => {
    const r = h('input', { type: 'radio', name: 'modkind', value: k.id, disabled: !k.ok });
    r.checked = k.id === kind;
    r.addEventListener('change', () => { kind = k.id; sync(); });
    return h('label', { class: 'up-check rs-opt' + (k.ok ? '' : ' off'), title: k.ok ? '' : k.why }, r,
      h('span', { class: 'item-text' }, h('b', { text: k.t }), h('small', { text: k.ok ? k.d : k.why })));
  });
  const boxes = MOD_REASONS.map(t => { const cb = h('input', { type: 'checkbox', value: t }); return h('label', { class: 'up-check' }, cb, h('span', { text: t })); });
  const hoursSel = h('select', { class: 'inp', 'aria-label': 'Duur van de time-out' }, MOD_HOURS.map(([v, l]) => h('option', { value: String(v), text: l })));
  hoursSel.value = '24';
  const note = h('textarea', { class: 'inp', rows: 2, maxlength: 200, placeholder: 'Extra toelichting aan de gebruiker (optioneel als je een reden aanvinkt)' });
  const reasonBox = h('div', {}, h('label', { class: 'lbl', text: 'Reden (vink aan wat past)' }), h('div', { class: 'mod-reasons' }, boxes), h('label', { class: 'lbl', text: 'Toelichting' }), note);
  const hoursBox = h('div', {}, h('label', { class: 'lbl', text: 'Duur van de time-out' }), hoursSel);
  // Sparks stap 8: hoeveel Sparks eraf; het huidige saldo wordt opgehaald zodra je deze optie kiest
  const amount = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', placeholder: 'Bijv. 50', 'aria-label': 'Aantal Sparks om af te halen' });
  const balHint = h('small', { class: 'hint mod-spk-bal' });
  let bal = null, balAsked = false;
  const sparksBox = h('div', {}, h('label', { class: 'lbl', text: 'Aantal Sparks' }), amount, balHint);
  const paintBal = () => { balHint.textContent = bal == null ? 'Saldo ophalen…' : 'Huidig saldo: ' + spaSparks(bal) + '.' + (bal ? ' Vul je meer in, dan gaat het saldo naar 0.' : ' Er is niets af te halen.'); };
  const loadBal = async () => {
    if (balAsked) return; balAsked = true; paintBal();
    try { bal = (await pbCall('/api/sparks-penalty', { action: 'balance', uid: u.uid })).balance; paintBal(); }
    catch (e) { balHint.textContent = e?.message || 'Saldo ophalen mislukt.'; }
  };
  const sync = () => {
    reasonBox.hidden = kind === 'lift' || kind === 'none'; hoursBox.hidden = kind !== 'timeout'; sparksBox.hidden = kind !== 'sparks';
    if (kind === 'sparks') loadBal();
    f.onChange?.();
  };
  f.nodes = [...radios, sparksBox, reasonBox, hoursBox];
  f.kind = () => kind;
  f.label = () => MOD_KIND_GO[kind];
  f.cls = () => kind === 'ban' || kind === 'sparks' ? 'btn-no' : 'btn-ok';
  // uitvoeren; geeft een samenvatting terug, null als je annuleert, en gooit een Error met een nette tekst
  f.run = async () => {
    const reasons = boxes.map(l => l.firstChild).filter(c => c.checked).map(c => c.value), txt = note.value.trim().slice(0, 200);
    if (kind === 'none') return { kind };
    if (kind !== 'lift' && !reasons.length && txt.length < 5) throw new Error('Vink minstens één reden aan of schrijf een toelichting (minimaal 5 tekens).');
    if (kind === 'ban' && !confirm(`${u.username || 'Deze gebruiker'} echt bannen? Het account is daarna geblokkeerd.`)) return null;
    if (kind === 'sparks') {
      const n = Number(amount.value);
      if (amount.value === '' || !Number.isInteger(n) || n < 1) throw new Error('Vul een geheel aantal Sparks in (minimaal 1).');
      if (bal === 0) throw new Error('Deze gebruiker heeft geen Sparks.');
      let r;
      try { r = await pbCall('/api/sparks-penalty', { action: 'take', uid: u.uid, amount: n, reasons, note: txt }); }
      catch (e) { throw new Error(e?.message || 'Sparks afhalen mislukt.'); }
      toast(`${u.username || 'Gebruiker'}: ${spaSparks(r.taken).replace('✦ ', '−✦ ')} afgehaald. Saldo nu ${spaSparks(r.balance)}.`);
      return { kind, reasons, note: txt, taken: r.taken };
    }
    const s = { kind, reasons: kind === 'lift' ? [] : reasons, note: kind === 'lift' ? '' : txt, hours: +hoursSel.value };
    try { await applyModAction(u, kind, s); } catch (e) { throw new Error(fbErr(e)); }
    return s;
  };
  sync();
  return f;
}

async function openModDialog(u, pre) {
  if (u.uid === S.me.uid || isModUid(u.uid)) { toast('Je kunt jezelf of een andere moderator niet modereren.'); return; }
  let st = null;
  try { st = await loadModState(u.uid); } catch (e) { toast(fbErr(e)); return; }
  const f = buildModForm(u, st, { pre });
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-ok', type: 'button' });
  f.onChange = () => { go.textContent = f.label(); go.className = f.cls(); };
  f.onChange();
  go.onclick = async () => {
    err.textContent = ''; go.disabled = true;
    try { if (await f.run()) { closeDialog(); return; } } catch (e) { err.textContent = e.message; }
    go.disabled = false;
  };
  openDialog(
    h('h3', { text: `${u.username || 'Gebruiker'} modereren` }),
    h('p', { class: 'sub', text: `${modStandText(st)}. De gebruiker ziet de reden in zijn meldingen, maar nooit welke moderator het deed.` }),
    ...f.nodes, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}

// hoe lang een straf nog duurt
function modLeft(until) {
  const m = Math.max(1, Math.ceil((until - Date.now()) / 60000));
  if (m < 60) return `nog ${m} min`;
  const hrs = Math.floor(m / 60);
  if (hrs < 48) return `nog ${hrs} u${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
  return `nog ${Math.round(hrs / 24)} dagen`;
}

/* Admin -> Moderatie (pb159): één pagina met bovenaan tellers, zoeken met snelle acties en wie nu een straf heeft,
   en daaronder tabbladen: Rapporten, Mensen, Logboek en Spam. (Rapporten was eerst een eigen onderdeel.) */
const MODV = { list: [], log: [], ready: false, paint: null, tab: 'reports', tick: 0 };
const MOD_IC = { log: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), find: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>') };
const MOD_TABS = [['reports', 'Rapporten', I.flag], ['people', 'Mensen', I.user], ['log', 'Logboek', MOD_IC.log], ['spam', 'Spam', I.megaphone]];
function buildModPanel() {
  const find = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek een gebruiker op naam of user-ID…', autocomplete: 'off', 'aria-label': 'Zoek een gebruiker' });
  const hits = h('div', { class: 'mod-hits' }), statsEl = h('div', { class: 'mod-stats' }), activeEl = h('div'), listEl = h('div'), logEl = h('div');
  const nameOf = (uid) => SUBS.list.find(u => u.uid === uid)?.username || PROF[uid]?.username || 'Onbekend';
  const KIND = { warn: 'waarschuwing', timeout: 'time-out', ban: 'ban', lift: 'opgeheven', sparks: 'Sparks afgehaald' };
  // Sparks stap 8: hoeveel er echt af ging (en wat er gevraagd werd, als het saldo lager was)
  const spk = (l) => l.kind !== 'sparks' ? '' : ` (${spaSparks(Number(l.sparks) || 0).replace('✦ ', '−✦ ')}${Number(l.asked) > Number(l.sparks) ? ', gevraagd ' + nlNum(Number(l.asked)) : ''})`;
  const btn = (text, cls, onclick) => h('button', { class: cls + ' sm', type: 'button', text, onclick });
  const row = (u, sub, ...acts) => h('div', { class: 'row plan-req sub-row' }, avatar(u.uid, u.username, 36, true),
    h('span', { class: 'item-text' }, h('b', { text: u.username || 'Onbekend' }), h('small', { text: sub })),
    h('div', { class: 'row-actions' }, ...(acts.length ? acts : [btn('Modereren', 'ghost', () => openModDialog(u))])));
  const spamLive = () => Object.entries(SPAMV.locks || {}).map(([uid, k]) => ({ uid, k, until: (k?.at?.toMillis?.() || 0) + (k?.minutes || SPAM_MIN) * 60000 })).filter(x => x.until > Date.now());
  const lift = (u) => async (e) => {
    if (!confirm(`De beperking van ${u.username || 'deze gebruiker'} opheffen? De gebruiker krijgt hiervan een melding.`)) return;
    const b = e.currentTarget; b.disabled = true;
    try { await applyModAction(u, 'lift', { reasons: [], note: '', hours: 0 }); } catch (er) { toast(fbErr(er)); b.disabled = false; }
  };
  const liftSpam = (x) => async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { await deleteDoc(doc(db, 'spamLocks', x.uid)); toast(`Spam-time-out van ${x.k?.name || nameOf(x.uid)} opgeheven.`); } catch (er) { toast(fbErr(er)); b.disabled = false; }
  };
  const tabBar = h('div', { class: 'spa-tabs mod-tabs', role: 'tablist', 'aria-label': 'Onderdelen van Moderatie' });
  const parts = {};
  const tabText = (id, title) => id === 'reports' && RPT.open.length ? `${title} (${RPT.open.length})` : title;
  const show = (id) => {
    MODV.tab = id;
    MOD_TABS.forEach(([tid, title], i) => { parts[tid].hidden = tid !== id; const t = tabBar.children[i]; t.classList.toggle('on', tid === id); t.setAttribute('aria-selected', String(tid === id)); t.lastChild.textContent = tabText(tid, title); });
  };
  const goTab = (id) => { show(id); tabBar.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const paintTop = () => {
    const now = new Date(), today = (t) => { const d = t?.toDate?.(); return d && d.toDateString() === now.toDateString(); };
    const tos = MODV.list.filter(m => !m.banned && modStatus(m)?.kind === 'timeout'), bans = MODV.list.filter(m => m.banned), sp = spamLive();
    const review = RPT.open.filter(r => r.status === 'review').length;
    const stat = (n, t, d, tone, tab) => h('button', { class: 'ov-tile mod-stat ' + (n ? tone : 'ok'), type: 'button', onclick: () => goTab(tab) },
      h('b', { text: String(n) }), h('span', { text: t }), h('small', { text: d }));
    statsEl.replaceChildren(
      stat(RPT.open.length, 'Open rapporten', review ? `${review} in behandeling` : RPT.open.length ? 'nog niemand mee bezig' : 'niets open', 'warn', 'reports'),
      stat(tos.length + sp.length, 'Actieve time-outs', sp.length ? `${sp.length} wegens spam` : 'nu geldig', 'warn', 'people'),
      stat(bans.length, 'Bans', 'accounts geblokkeerd', 'bad', 'people'),
      stat(SPAMV.log.filter(l => today(l.at)).length, 'Spam vandaag', 'automatisch gedetecteerd', 'warn', 'spam'));
    // wie nu een straf heeft: eerst wat het eerst afloopt, bans onderaan
    const act = [
      ...tos.map(m => ({ u: { uid: m.uid, username: nameOf(m.uid) }, until: modStatus(m).until, why: m.last, kind: 'timeout' })),
      ...sp.map(x => ({ u: { uid: x.uid, username: x.k?.name || nameOf(x.uid) }, until: x.until, why: { note: x.k?.reason }, kind: 'spam', x })),
      ...bans.map(m => ({ u: { uid: m.uid, username: nameOf(m.uid) }, until: Infinity, why: m.last, kind: 'ban' }))
    ].sort((a, b) => a.until - b.until);
    const whyText = (w) => [Array.isArray(w?.reasons) ? w.reasons.join(', ') : '', w?.note || ''].filter(Boolean).join(' — ');
    activeEl.replaceChildren(h('h4', { class: 'plans-sec', text: `Actieve straffen — ${act.length}` }),
      ...(!act.length ? [h('p', { class: 'hint', text: 'Niemand heeft nu een time-out of ban.' })] : act.map(a => {
        const head = a.kind === 'ban' ? 'Ban · blijft tot je hem opheft' : `${a.kind === 'spam' ? 'Spam-time-out' : 'Time-out'} · ${modLeft(a.until)} (tot ${modWhen(a.until)})`;
        const why = whyText(a.why);
        return h('div', { class: 'row plan-req sub-row mod-active ' + a.kind }, avatar(a.u.uid, a.u.username, 36, true),
          h('span', { class: 'item-text' }, h('b', { text: a.u.username || 'Onbekend' }), h('small', { text: head + (why ? ' · ' + why : '') })),
          h('div', { class: 'row-actions' }, btn('Opheffen', 'ghost', a.kind === 'spam' ? liftSpam(a.x) : lift(a.u))));
      })));
    MOD_TABS.forEach(([tid, title], i) => { const t = tabBar.children[i]; if (t) t.lastChild.textContent = tabText(tid, title); });
  };
  MODV.top = paintTop;
  const paintHits = () => {
    const q = find.value.trim().toLowerCase();
    const found = q.length < 2 ? [] : SUBS.list.filter(u => u.uid !== S.me.uid && !isModUid(u.uid) && (String(u.username || '').toLowerCase().includes(q) || String(u.uid).toLowerCase().includes(q))).slice(0, 8);
    hits.replaceChildren(...found.map(u => {
      const m = MODV.list.find(x => x.uid === u.uid);
      return row(u, m ? modStandText(m) : TIERS[tierKey(u)].name,
        btn('Waarschuwen', 'ghost', () => openModDialog(u, 'warn')), btn('Time-out', 'ghost', () => openModDialog(u, 'timeout')),
        btn('Ban', 'btn-no', () => openModDialog(u, 'ban')), btn('Meer…', 'ghost', () => openModDialog(u)));
    }), ...(q.length >= 2 && !found.length ? [h('p', { class: 'hint', text: SUBS.ready ? 'Niemand gevonden.' : 'Laden…' })] : []));
  };
  const paint = () => {
    paintHits(); paintTop();
    const lst = [...MODV.list].sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
    listEl.replaceChildren(h('p', { class: 'hint', text: 'Iedereen die ooit een waarschuwing, time-out of ban kreeg, met de huidige stand. Nieuwste bovenaan.' }),
      ...(!lst.length ? [h('p', { class: 'hint', text: 'Nog niemand gewaarschuwd.' })] : lst.map(m => row({ uid: m.uid, username: nameOf(m.uid) }, modStandText(m)))));
    logEl.replaceChildren(h('p', { class: 'hint', text: 'Elke actie van een moderator: wie, wat, bij wie en waarom. Alleen moderators zien dit.' }),
      ...(!MODV.ready ? [h('p', { class: 'hint', text: 'Laden…' })] : !MODV.log.length ? [h('p', { class: 'hint', text: 'Nog geen acties.' })]
        : MODV.log.map(l => h('div', { class: 'row upg-done mod-log ' + (l.kind || '') },
          h('span', { class: 'mod-kind', text: KIND[l.kind] || l.kind }),
          h('span', { class: 'item-text' },
            h('b', { text: `${l.name || 'Onbekend'}${l.kind === 'timeout' ? ` · ${(MOD_HOURS.find(x => x[0] === l.hours) || [0, l.hours + ' uur'])[1]}` : ''}${spk(l)}` }),
            h('small', { text: `door ${l.byName || 'moderator'} · ${fmtWhen(l.at)}${l.reasons?.length ? ' · ' + l.reasons.join(', ') : ''}${l.note ? ' · ' + l.note : ''}` }))))));
  };
  find.addEventListener('input', paintHits);
  MODV.paint = paint;
  S.unsub.modp?.(); S.unsub.modlog?.(); MODV.ready = false;
  S.unsub.modp = onSnapshot(collection(db, 'moderation'), snap => { MODV.list = snap.docs.map(d => ({ uid: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); paint(); }, e => toast(fbErr(e)));
  S.unsub.modlog = onSnapshot(query(collection(db, 'modLog'), orderBy('at', 'desc'), limit(40)), snap => {
    MODV.log = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); MODV.ready = true; paint();
  }, e => toast(fbErr(e)));
  parts.reports = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Rapporten' }, buildReportsPanel());
  parts.people = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Mensen' }, listEl);
  parts.log = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Logboek' }, logEl);
  parts.spam = h('section', { class: 'mod-part', role: 'tabpanel', 'aria-label': 'Spam' }, buildSpamPanel());
  tabBar.append(...MOD_TABS.map(([id, title, ic]) => h('button', { class: 'spa-tab', type: 'button', role: 'tab', onclick: () => show(id) }, h('span', { html: ic }), h('span', { text: title }))));
  // de resterende tijd van time-outs bijwerken zolang deze pagina openstaat
  clearInterval(MODV.tick); MODV.tick = setInterval(() => { if (MODV.top === paintTop && document.contains(statsEl)) { paintTop(); RPT.paint?.(); } else clearInterval(MODV.tick); }, 30000);
  paint();
  show(MOD_TABS.some(t => t[0] === MODV.tab) ? MODV.tab : 'reports');
  return h('div', { class: 'mod-page' },
    statsEl,
    h('div', { class: 'adm-card mod-quick' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: MOD_IC.find }), h('span', { class: 'item-text' }, h('b', { text: 'Iemand modereren' }), h('small', { text: 'Zoek een gebruiker en waarschuw, geef een time-out of ban direct. De gebruiker ziet nooit welke moderator het deed.' }))),
      find, hits),
    h('div', { class: 'adm-card mod-act' }, activeEl),
    tabBar, ...MOD_TABS.map(([id]) => parts[id]));
}

/* =====================  spamdetectie (v0.18): automatische time-out van 2 minuten  =====================
   Detectie gebeurt in de app (sendMessage). Bij spam krijgt de gebruiker 2 minuten time-out, met uitleg waarom, en komt er een
   regel in het spam-logboek voor moderators (Admin -> Moderatie) met wie, wat, wanneer en de exacte berichten.
   spamLocks/<uid>  { at, minutes, rule, reason, name }                      (jijzelf + admins lezen; jij schrijft, alleen als de vorige afgelopen is; admins mogen opheffen)
   spamLog/<id>     { uid, name, rule, reason, msgs: [{ text, where, at, sent }], minutes, at }   (alleen admins lezen; jij maakt hem aan samen met de lock)
   Tijdens de time-out weigert firestore.rules ook echt nieuwe berichten (spamLocked()). Moderators zijn uitgezonderd van detectie.
   Drempels aanpassen: SPAM_RULES hieronder (n berichten binnen ms milliseconden). De duur (SPAM_MIN) staat ook in firestore.rules. */
const SPAM_MIN = 2;
const SPAM_RULES = {
  flood:     { name: 'Te veel berichten achter elkaar', n: 6, ms: 8000 },
  herhaling: { name: 'Hetzelfde bericht herhaald', n: 4, ms: 30000 },
  links:     { name: 'Veel berichten met links', n: 5, ms: 60000 }
};
const SPAM = { me: null, hist: [], localUntil: 0, committed: false };
const SPAM_LINK = /https?:\/\/|www\.|discord\.gg\//i;
const spamNorm = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();

function spamStatus() {
  const d = SPAM.me, at = d?.at?.toMillis?.() || 0;
  const end = Math.max(SPAM.localUntil, at ? at + (d.minutes || SPAM_MIN) * 60000 : 0);
  if (end <= Date.now()) return null;
  return { kind: 'spam', until: end, reason: d?.reason || SPAM.reason || '' };
}
function startSpamWatch(uid) {
  SPAM.me = null; SPAM.localUntil = 0; SPAM.committed = false; SPAM.hist = [];
  S.unsub.spam = onSnapshot(doc(db, 'spamLocks', uid), s => {
    SPAM.me = s.exists() ? s.data({ serverTimestamps: 'estimate' }) : null;
    if (!SPAM.me && SPAM.committed) { SPAM.localUntil = 0; SPAM.committed = false; }   // een moderator heeft de time-out opgeheven
    applyModState();
  }, () => {});
}
function spamWhere(c) {
  try {
    if (c.type === 'dm') return 'DM met ' + (dmInfo(c.id)?.name || 'onbekend');
    const s = serverInfo(c.id);
    return `${s?.name || 'Server'} › #${chanById(s, c.cid)?.name || 'algemeen'}`;
  } catch { return 'Onbekend gesprek'; }
}
const spamLabel = (text, extra) => String(extra?.image ? `[foto] ${text}` : extra?.invite ? '[serveruitnodiging]' : text).slice(0, 300);
const spamEntry = (text, c, extra, fwd, t = Date.now()) => ({ t, key: (extra || fwd) ? '' : spamNorm(text), link: SPAM_LINK.test(String(text)), where: spamWhere(c), text: spamLabel(text, extra) });

// onthoud een verstuurd bericht (alleen de laatste minuut)
function spamNote(text, c, extra, fwd) {
  const now = Date.now();
  SPAM.hist = SPAM.hist.filter(x => now - x.t < 60000);
  SPAM.hist.push(spamEntry(text, c, extra, fwd, now));
}
// null = in orde; anders { rule, reason, msgs } (msgs = de berichten die samen de spam vormen, het nieuwe bericht laatst)
function spamCheck(text, c, extra, fwd) {
  if (isModUid(S.me.uid)) return null;
  const now = Date.now();
  SPAM.hist = SPAM.hist.filter(x => now - x.t < 60000);
  const cur = spamEntry(text, c, extra, fwd, now), all = [...SPAM.hist, cur];
  const within = (ms) => all.filter(x => now - x.t <= ms);
  let rule = null, set = [];
  const fl = within(SPAM_RULES.flood.ms);
  if (fl.length >= SPAM_RULES.flood.n) { rule = 'flood'; set = fl; }
  if (!rule && cur.key.length >= 3) {
    const rp = within(SPAM_RULES.herhaling.ms).filter(x => x.key === cur.key);
    if (rp.length >= SPAM_RULES.herhaling.n) { rule = 'herhaling'; set = rp; }
  }
  if (!rule && cur.link) {
    const lk = within(SPAM_RULES.links.ms).filter(x => x.link);
    if (lk.length >= SPAM_RULES.links.n) { rule = 'links'; set = lk; }
  }
  if (!rule) return null;
  const n = set.length, secs = Math.max(1, Math.round((now - set[0].t) / 1000));
  const reason = ({
    flood: `Je stuurde ${n} berichten in ${secs} seconden.`,
    herhaling: `Je stuurde hetzelfde bericht ${n} keer in ${secs} seconden.`,
    links: `Je stuurde ${n} berichten met een link in ${secs} seconden.`
  })[rule];
  return { rule, reason, msgs: set.slice(-12).map(x => ({ text: x.text, where: x.where, at: x.t, sent: x !== cur })) };
}
async function spamTrip(hit) {
  const me = S.me.uid, name = String(S.profile?.username || 'Onbekend').slice(0, 20);
  SPAM.localUntil = Date.now() + SPAM_MIN * 60000; SPAM.reason = hit.reason; SPAM.hist = [];
  applyModState();
  spamDialog(hit);
  try {   // lock + logboekregel samen (de regels controleren dat ze bij elkaar horen)
    const batch = writeBatch(db);
    batch.set(doc(db, 'spamLocks', me), { at: serverTimestamp(), minutes: SPAM_MIN, rule: hit.rule, reason: hit.reason, name });
    batch.set(doc(collection(db, 'spamLog')), { uid: me, name, rule: hit.rule, reason: hit.reason, msgs: hit.msgs, minutes: SPAM_MIN, at: serverTimestamp() });
    await batch.commit();
    SPAM.committed = true;
  } catch (e) { console.error('Spam-time-out niet opgeslagen (is de nieuwste firestore.rules gepubliceerd?):', e); }   // lokaal geldt de time-out toch
}
function spamDialog(hit) {
  const until = Date.now() + SPAM_MIN * 60000;
  openDialog(
    h('h3', { text: `Time-out van ${SPAM_MIN} minuten: spam gedetecteerd` }),
    h('p', { class: 'sub', text: 'Infinitum zag automatisch dat je mogelijk spamt, dus je kunt even geen berichten sturen. Zo blijft het gesprek prettig voor iedereen.' }),
    h('div', { class: 'spam-why' },
      h('p', {}, h('b', { text: 'Waarom: ' }), `${SPAM_RULES[hit.rule].name}. ${hit.reason}`),
      h('p', {}, h('b', { text: 'Je kunt weer typen om: ' }), tf.format(new Date(until)))),
    h('p', { class: 'hint', text: 'Moderators kunnen in hun logboek zien dat dit gebeurde en welke berichten daarvoor zorgden. Gaat het goed, dan hoef je niets te doen.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'glow', type: 'button', text: 'Begrepen', onclick: closeDialog })));
}

// Admin -> Moderatie: spam-logboek (wie, wat, wanneer + de exacte berichten) en actieve time-outs
const SPAMV = { log: [], locks: {}, ready: false, paint: null };
function buildSpamPanel() {
  const box = h('div');
  const paint = () => {
    const live = (l) => { const k = SPAMV.locks[l.uid], a = k?.at?.toMillis?.(), b = l.at?.toMillis?.(); return !!(k && a && a === b && a + (k.minutes || SPAM_MIN) * 60000 > Date.now()); };
    box.replaceChildren(
      h('p', { class: 'hint', text: `Wie meer dan een paar berichten te snel, steeds hetzelfde of vooral links stuurt, krijgt automatisch ${SPAM_MIN} minuten time-out. Hier staat wie, wat, wanneer en welke berichten precies.` }),
      ...(!SPAMV.ready ? [h('p', { class: 'hint', text: 'Laden…' })] : !SPAMV.log.length ? [h('p', { class: 'hint', text: 'Nog geen spam gedetecteerd.' })]
        : SPAMV.log.map(l => {
          const msgs = Array.isArray(l.msgs) ? l.msgs : [];
          const lift = live(l) ? h('button', { class: 'ghost sm', type: 'button', text: 'Time-out opheffen', onclick: async (e) => {
            e.currentTarget.disabled = true;
            try { await deleteDoc(doc(db, 'spamLocks', l.uid)); toast(`Spam-time-out van ${l.name || 'gebruiker'} opgeheven.`); } catch (er) { toast(fbErr(er)); e.currentTarget.disabled = false; }
          } }) : null;
          return h('div', { class: 'row upg-done spam-row' },
            h('span', { class: 'item-text' },
              h('b', { text: `${l.name || 'Onbekend'} — spam, ${l.minutes || SPAM_MIN} min time-out${live(l) ? ' (loopt nog)' : ''}` }),
              h('small', { text: `${fmtWhen(l.at)} · ${(SPAM_RULES[l.rule] || {}).name || l.rule} · ${l.reason || ''} · user-ID ${l.uid}` }),
              h('details', { class: 'spam-msgs' },
                h('summary', { text: `${msgs.length} bericht${msgs.length === 1 ? '' : 'en'} bekijken` }),
                ...msgs.map(m => h('div', { class: 'spam-msg' },
                  h('small', { text: `${modWhen(+m.at || 0)} · ${m.where || ''}${m.sent === false ? ' · NIET verstuurd (geblokkeerd)' : ''}` }),
                  h('p', { text: String(m.text || '') }))))),
            lift ? h('div', { class: 'row-actions' }, lift) : null);
        })));
    MODV.top?.();   // pb159: tellers en actieve straffen bovenaan bijwerken
  };
  SPAMV.paint = paint; SPAMV.ready = false;
  S.unsub.spamlog?.(); S.unsub.spamlocks?.();
  S.unsub.spamlog = onSnapshot(query(collection(db, 'spamLog'), orderBy('at', 'desc'), limit(40)), snap => {
    SPAMV.log = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); SPAMV.ready = true; paint();
  }, e => toast(fbErr(e)));
  S.unsub.spamlocks = onSnapshot(collection(db, 'spamLocks'), snap => {
    SPAMV.locks = Object.fromEntries(snap.docs.map(d => [d.id, d.data({ serverTimestamps: 'estimate' })])); paint();
  }, () => {});
  paint();
  return box;
}

function startInbox(uid) {
  let primed = false;
  S.unsub.inbox = onSnapshot(query(collection(db, 'notifications'), where('uid', '==', uid), limit(200)), snap => {
    // Vermeldingen staan niet meer in het meldingencentrum: die krijgen een teller bij Servers → server → kanaal (zie syncSrvMsgs).
    // Oude vermeldingsmeldingen (en die van een oudere Worker) ruimen we stilletjes op.
    // v1.2: meldingen van tickets (type 'ticket') zijn alleen voor de pushmelding; die hebben hun eigen tellers. Na 2 minuten (de Worker heeft ze dan gelezen) weg.
    // v1.2.1: meldingen van het ideeënkanaal (type 'forum') tellen mee bij Servers (zie FORUM.setNotes) en verdwijnen als je de post opent; na 30 dagen ruimen we ze op.
    const old = snap.docs.filter(d => { const x = d.data(), age = Date.now() - (x.createdAt?.toMillis?.() || Date.now()); return x.type === 'mention' || (x.type === 'ticket' && age > 120000) || (x.type === 'forum' && age > 30 * 864e5); });
    if (old.length) {
      const b = writeBatch(db); old.slice(0, 400).forEach(d => b.delete(d.ref));
      b.commit().catch(() => {});
    }
    FORUM.setNotes(snap.docs.filter(d => d.data().type === 'forum' && !old.includes(d)).map(d => { const [, sid, cid, pid] = String(d.data().open || '').split(':'); return { id: d.id, sid, cid, pid }; }));
    renderUnread(); scheduleSidebar();
    INBOX.list = snap.docs.filter(d => !['mention', 'ticket', 'forum'].includes(d.data().type)).map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    INBOX.ready = true;
    if (primed) {
      for (const ch of snap.docChanges()) {
        if (ch.type !== 'added' || ch.doc.metadata.hasPendingWrites) continue;
        const d = ch.doc.data();
        if (d.type === 'forum') { const [, sid, cid, pid] = String(d.open || '').split(':'); if (!FORUM.viewing(sid, cid, pid)) inform(d.title || 'Nieuwe reactie', d.text || '', () => applyOpen(d.open)); continue; }
        if (d.type !== 'sub_request' && d.type !== 'mention' && d.type !== 'ticket') inform(d.title || 'Melding', d.text || '', () => (ntIsMap(d) ? mapOpenNotif(d) : d.type === 'report_takeover' ? (MODV.tab = 'reports', RPT.view = 'open', goPage('admin', 'mod')) : goPage('inbox')));
        if (ntIsMap(d) && S.tab === 'map') mapOvLoad();   // Kaart staat open: het paneel Meldingen meteen bijwerken
      }
    }
    primed = true;
    renderPremiumBadge();
    if (S.tab === 'inbox') inboxRender();
  }, e => console.error(e));
}

// pagina's (Admin, Meldingen) werken net als de instellingen: terug naar waar je was met dezelfde knop
function goPage(tab, sec) {
  if (sec) NAV[tab] = sec;
  if (S.tab === tab) { renderSidebar(); showMain(); return; }
  S.prevTab = PAGES.includes(S.tab) ? (PAGES.includes(S.prevTab) || !S.prevTab ? 'dms' : S.prevTab) : S.tab;
  setTab(tab);
}
function togglePage(tab) {
  if (S.tab === tab) setTab(S.prevTab && !PAGES.includes(S.prevTab) ? S.prevTab : 'dms');
  else goPage(tab);
}

// gedeelde zijbalk voor Admin en Meldingen
function buildPageNav(list, foot) {
  const admin = S.tab === 'admin';
  const items = admin ? ADM_SECS.map(x => ({ ...x, badge: x.id === 'requests' ? needsMe().length : x.id === 'mod' ? RPT.open.length : 0 }))
    : S.tab === 'sparks' ? SPARK_SECS.map(x => ({ ...x, badge: 0 }))
    : S.tab === 'map' ? MAP_SECS.map(x => ({ ...x, badge: 0 }))
    : NT_FILTERS.map(x => ({ ...x, badge: x.id === 'unread' ? unreadInbox() : 0 }));
  list.replaceChildren(...items.map(x => h('button', {
    class: 'item set-nav' + (NAV[S.tab] === x.id ? ' active' : ''), type: 'button',
    onclick: () => { NAV[S.tab] = x.id; renderSidebar(); showMain('main'); }
  },
    h('span', { class: 'set-ic', html: x.ic }),
    h('span', { class: 'item-text' }, h('b', { text: x.title }), h('small', { text: x.d })),
    x.badge ? h('span', { class: 'unread', text: unreadText(x.badge) }) : null)));
  foot.replaceChildren();
}

const pageHead = (title, sub) => h('div', { class: 'set-head' },
  h('button', { class: 'icon-btn back', type: 'button', html: I.back, 'aria-label': 'Terug', onclick: () => setView('list') }),
  h('div', {}, h('h2', { text: title }), h('p', { class: 'sub', text: sub })));

async function ntMark(list) {
  const todo = list.filter(n => !n.read).slice(0, 400);
  if (!todo.length) return;
  try { const b = writeBatch(db); todo.forEach(n => b.update(doc(db, 'notifications', n.id), { read: true })); await b.commit(); }
  catch (e) { toast(fbErr(e)); }
}
async function ntDelete(list) {
  try { const b = writeBatch(db); list.slice(0, 400).forEach(n => b.delete(doc(db, 'notifications', n.id))); await b.commit(); }
  catch (e) { toast(fbErr(e)); }
}

function inboxRender() {
  const box = $('#ntList'); if (!box) return;
  const f = NAV.inbox, rows = INBOX.list.filter(n => ntMatch(n, f));
  const bar = $('#ntBar');
  if (bar) bar.replaceChildren(
    h('button', { class: 'ghost sm', type: 'button', text: 'Alles als gelezen', disabled: !rows.some(n => !n.read), onclick: () => ntMark(rows) }),
    h('button', { class: 'ghost sm', type: 'button', text: 'Alles wissen', disabled: !rows.length, onclick: () => { if (confirm(`${rows.length} melding${rows.length === 1 ? '' : 'en'} wissen?`)) ntDelete(rows); } }));
  if (!INBOX.ready) { box.replaceChildren(h('p', { class: 'hint', text: 'Laden…' })); return; }
  if (!rows.length) { box.replaceChildren(h('p', { class: 'hint', text: f === 'unread' ? 'Je hebt alles gelezen. 🎉' : 'Hier staan nog geen meldingen.' })); return; }
  const out = []; let day = '';
  for (const n of rows) {
    const d = n.createdAt?.toDate?.() || new Date();
    const dk = dayKey(d);
    if (dk !== day) { day = dk; out.push(h('h4', { class: 'plans-sec', text: dayLabel(d) })); }
    const from = n.type === 'sub_request' ? 'Jij' : ntIsMap(n) ? 'Kaart' : n.type === 'shop_sub' || String(n.type).startsWith('plan_') ? 'Sparks' : n.type === 'mention' ? (n.byName || 'Iemand') : (String(n.type).startsWith('mod_') || n.type === 'report_result') ? 'Moderatie' : `Moderator ${n.byName || ''}`.trim();   // moderatiemeldingen zijn anoniem
    out.push(h('div', {
      class: 'nt-card' + (n.read ? '' : ' new'), role: 'button', tabindex: '0',
      onclick: () => { if (!n.read) updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {}); if (n.type === 'mention' && n.open) applyOpen(n.open); if (n.type === 'shop_sub' && sparksVisible()) { NAV.sparks = 'create'; CR.data = null; setTab('sparks'); } if (String(n.type).startsWith('plan_') && sparksVisible()) { NAV.sparks = 'plans'; PLN.data = null; setTab('sparks'); } },   // pb120: een Kaart-melding aanklikken = gelezen; naar de kaart gaat met Bekijken
      onkeydown: (e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!n.read) updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {}); if (n.type === 'mention' && n.open) applyOpen(n.open); if (n.type === 'shop_sub' && sparksVisible()) { NAV.sparks = 'create'; CR.data = null; setTab('sparks'); } if (String(n.type).startsWith('plan_') && sparksVisible()) { NAV.sparks = 'plans'; PLN.data = null; setTab('sparks'); } } }
    },
      h('span', { class: 'nt-ic t-' + n.type, html: NT_ICON[n.type] || I.bell }),
      h('div', { class: 'nt-text' },
        h('b', { text: n.title || 'Melding' }),
        n.text ? h('p', { text: n.text }) : null,
        h('small', { text: `${from} · ${tf.format(d)}` }),
        ntIsMap(n) ? h('div', { class: 'nt-acts' }, h('button', { class: 'ghost sm', type: 'button', text: 'Bekijken',
          title: n.type === 'place_req' ? 'Naar Kaart → Meldingen' : 'Op de kaart naar ' + (n.byName || 'deze vriend'),
          onclick: (e) => { e.stopPropagation(); if (!n.read) updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {}); mapOpenNotif(n); } })) : null),
      h('button', {
        class: 'icon-btn', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': 'Melding verwijderen',
        onclick: (e) => { e.stopPropagation(); deleteDoc(doc(db, 'notifications', n.id)).catch(err => toast(fbErr(err))); }
      })));
  }
  box.replaceChildren(...out);
}

function renderInbox() {
  const f = NT_FILTERS.find(x => x.id === NAV.inbox) || NT_FILTERS[0];
  $('#main').replaceChildren(h('div', { class: 'pane inboxpg' },
    pageHead('Meldingen', 'Alles wat moderators, abonnementen en Kaart naar jou sturen, zodat je het kunt terugzien. ' + f.d + '.'),
    h('div', { class: 'nt-bar', id: 'ntBar' }),
    h('div', { id: 'ntList' })));
  inboxRender();
}

function renderSparks() {
  const sec = SPARK_SECS.find(x => x.id === NAV.sparks) || SPARK_SECS[0];
  SHOP.paints.clear();   // v1.3.4: alleen de open pagina tekent mee bij nieuwe shopgegevens
  $('#main').replaceChildren(h('div', { class: 'pane sparkspg' }, pageHead(sec.title, sec.sub),
    sec.id === 'quests' ? buildQuests() : sec.id === 'shop' ? buildShop() : sec.id === 'inventory' ? buildInventory() : sec.id === 'leaderboard' ? buildLeaderboard() : sec.id === 'create' ? buildCreate() : sec.id === 'plans' ? buildSparkPlans() : null));
  if (sec.id === 'quests') questsSync();
}

/* =====================  Kaart, stap 1: fundament, privacy en verberg-schakelaar (v1.0.43)  =====================
   Kaart laat je later je locatie met vrienden delen. In deze stap staat alleen de basis: de schakelaar (Admin -> Kaart, zoals bij Sparks), het uitlegscherm met toestemming en het wissen van je gegevens.
   De schakelaar is config/map { modOnly }: standaard true = alleen moderators zien het tabblad; false = iedereen. Staat Kaart voor iemand uit, dan doet ook de server niets voor die persoon.
   Alle locatiegegevens staan in collecties die voor de API dicht zijn (locSettings, locPositions, locShares); de app praat alleen met POST /api/map-me (jouw status, toestemming, stoppen). Alleen PocketBase. */
const MAP = { modOnly: true, subs: new Set(), st: null, busy: false, err: '', geo: false, geoErr: '', tick: 0, ov: null, ovErr: '', ovBusy: false, sel: '', fitted: false, gm: null, allowBusy: {}, focus: '', panel: null, audBusy: false, edit: null, focusFk: '', pausing: false, stopGen: 0, plEdit: null, plBusy: false, plGeo: false, plErr: '', pick: false, wBusy: false, wFriend: '', wPlace: '' };
const mapVisible = () => !!S.me && BACKEND === 'pocketbase' && (isMod() || MAP.modOnly === false);   // moderators altijd; anderen alleen als de schakelaar aan staat
const MAP_SECS = [
  { id: 'map', title: 'Kaart', d: 'Je locatie delen met vrienden', ic: I.pin, sub: 'Deel je locatie alleen met vrienden die jij kiest. Je bepaalt zelf wie, en je kunt altijd stoppen.' },
  { id: 'privacy', title: 'Privacy', d: 'Wat wordt bewaard en alles wissen', ic: I.lock, sub: 'Locatie is gevoelige informatie. Hier zie je wat Infinitum bewaart en wis je het met één klik.' }
];
async function mapLoad(force) {
  if (BACKEND !== 'pocketbase' || !S.me || MAP.busy || (MAP.st && !force)) return;
  MAP.busy = true;
  try { MAP.st = await pbCall('/api/map-me', { action: 'get', dev: deviceId() }); MAP.err = ''; }
  catch (e) { MAP.err = e?.message || 'Laden mislukt.'; }
  MAP.busy = false; mapPaint(true);
  if (MAP.st && MAP.st.open && MAP.st.enabled) mapOvLoad();
}
async function mapAct(action, extra) {
  if (MAP.busy) return false;
  MAP.busy = true; mapPaint();
  let ok = false;
  try { MAP.st = await pbCall('/api/map-me', Object.assign({ action, dev: deviceId() }, extra || {})); MAP.err = ''; ok = true; mapPushIds(MAP.st && MAP.st.notify); }
  catch (e) { MAP.err = e?.message || 'Dat lukte niet.'; toast(MAP.err); }
  MAP.busy = false;
  if (ok && action === 'stop') { MAP.ov = null; MAP.sel = ''; MAP.fitted = false; MAP.panel = null; MAP.edit = null; MAP.plEdit = null; MAP.pick = false; }
  if (ok && action === 'consent') MAP.panel = 'me';
  if (ok && (action === 'stop' || action === 'clear')) { mapRefSave({ every: 0, open: false }); mapRefArm(); }   // positie gewist of alles gestopt: dan stopt ook het automatisch verversen (de server doet dat voor al je apparaten)
  mapPaint();
  if (ok && action === 'consent') mapOvLoad();
  return ok;
}
/* Stap 2: je eigen positie delen (handmatig). De browser vraagt zelf om toestemming; we sturen alleen lat, lng en nauwkeurigheid. De server zet de tijd en laat de positie na 2 uur verlopen. */
const mapAgo = (ts) => { const m = Math.max(0, Math.floor((Date.now() - ts) / 60000)); return m < 1 ? 'zojuist' : m < 60 ? m + ' min geleden' : Math.floor(m / 60) + ' uur geleden'; };
const mapDist = (m) => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
/* pb74: in de desktopapp (Windows en Mac) komt de locatie van het systeem zelf. Gaat het mis, dan zeggen we waar je het aanzet, met een knop erheen.
   De desktopapp 1.1.7 zet de locatiedienst van het systeem aan; oudere versies konden op Windows nooit een locatie bepalen. */
const mapDesk = () => { const d = window.infinitumDesktop; return d && d.isDesktop ? (d.platform === 'darwin' ? 'mac' : d.platform === 'win32' ? 'win' : 'other') : ''; };
const mapDeskOld = () => !!mapDesk() && mapDesk() !== 'other' && typeof window.infinitumDesktop.openLocationSettings !== 'function';
const MAP_DESK_WHERE = { mac: 'Systeeminstellingen > Privacy en beveiliging > Locatievoorzieningen', win: 'Instellingen > Privacy en beveiliging > Locatie' };
function mapGeoErr(e) {
  const code = e && e.code, dk = mapDesk();
  if (dk === 'mac' || dk === 'win') {
    const old = mapDeskOld() ? ' Werk ook de desktopapp bij (versie 1.1.7 of nieuwer): oudere versies kunnen je locatie niet bepalen.' : '';
    if (code === 1) return (dk === 'mac' ? 'Je Mac geeft je locatie niet aan Infinitum. Zet Locatievoorzieningen aan, en Infinitum in de lijst daaronder (' + MAP_DESK_WHERE.mac + ').'
      : 'Windows geeft je locatie niet aan Infinitum. Zet bij ' + MAP_DESK_WHERE.win + ' zowel "Locatievoorzieningen" als "Desktop-apps toegang geven tot je locatie" aan.') + ' Probeer het daarna opnieuw.' + old;
    const tech = e && e.message && /\(/.test(e.message) ? ' Technisch: ' + String(e.message).replace(/^[^(]*\(/, '').replace(/\)\s*$/, '').slice(0, 160) : '';   // 1.1.8: de echte fout van het systeem (voor als je het doorgeeft)
    return (dk === 'mac' ? 'Je Mac kon je locatie niet bepalen. Zet wifi aan, en zet Infinitum aan bij Locatievoorzieningen (' + MAP_DESK_WHERE.mac + '). Staat hij daar al aan? Zet hem uit en weer aan en start Infinitum opnieuw: na een update van de app herkende macOS een oude toestemming soms niet (vanaf versie 1.1.8 blijft die bewaard).'
      : 'Windows kon je locatie niet bepalen. Zet wifi aan en controleer de locatie-instellingen (' + MAP_DESK_WHERE.win + '). Een pc zonder wifi kan zijn locatie meestal niet bepalen.') + old + tech;
  }
  return code === 1 ? 'Toegang tot je locatie is geweigerd. Sta het toe in je browser (het slotje naast het adres) en probeer het opnieuw.'
    : code === 3 ? 'Je locatie bepalen duurde te lang. Probeer het opnieuw, liefst buiten of met wifi aan.'
    : code === 2 && window.infinitumDesktop ? 'Dit apparaat ondersteunt locatie niet in de app.'
    : code === 2 ? 'Je locatie is nu niet beschikbaar. Controleer of locatie aan staat op je apparaat.' : 'Je locatie bepalen lukte niet.';
}
// knop "Open locatie-instellingen" (alleen in de desktopapp 1.1.7+ op Windows en Mac), onder een foutmelding over locatie
const mapDeskFix = () => (window.infinitumDesktop && typeof window.infinitumDesktop.openLocationSettings === 'function')
  ? h('div', { class: 'map-acts' }, h('button', { class: 'ghost sm', type: 'button', text: 'Open locatie-instellingen', onclick: () => { try { window.infinitumDesktop.openLocationSettings(); } catch {} } })) : null;
const mapIsWinPc = () => /Windows/i.test(navigator.userAgent) && !/Phone|Mobile|Tablet/i.test(navigator.userAgent);
const MAP_COARSE = (acc) => 'Je computer gaf alleen een grove schatting (ongeveer ' + mapDist(acc) + ' ernaast). Zet wifi aan' + (mapDesk() ? ' en controleer de locatie-instellingen (' + (MAP_DESK_WHERE[mapDesk()] || '') + ')' : '') + ' en probeer het opnieuw. Een pc zonder wifi kan zijn locatie meestal niet bepalen.';
async function mapShare() {
  if (MAP.busy || MAP.geo) return;
  MAP.geoErr = '';
  if (!navigator.geolocation || window.isSecureContext === false) { MAP.geoErr = 'Deze browser kan je locatie hier niet bepalen (daarvoor is een beveiligde https-verbinding nodig).'; mapPaint(); return; }
  const gen = MAP.stopGen;
  MAP.geo = true; mapPaint();
  let pos = null;
  try { pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })); }
  catch (e) { MAP.geoErr = mapGeoErr(e); }
  MAP.geo = false;
  if (!pos || gen !== MAP.stopGen) { mapPaint(); return; }   // "Stop alles nu" ingedrukt terwijl de locatie werd bepaald: dan delen we niets meer
  const c = pos.coords;
  // Windows-pc (geen laptop): geen gps en geen wifi-positie, dus de "locatie" is een grove gok via het IP-adres (kilometers ernaast). Die gebruiken we niet.
  if (mapIsWinPc() && c.accuracy > 2000) { MAP.geoErr = MAP_COARSE(c.accuracy); mapPaint(); return; }
  if (await mapAct('share', Object.assign({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy }, await mapExtraBody(c)))) toast('Je locatie is gedeeld.');
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') mapRefTick(true); });   // stap 5: meteen verversen als je de app opent of ernaar terugkeert
window.addEventListener('pageshow', e => { if (e.persisted) mapRefTick(true); });
window.addEventListener('online', () => mapRefTick(false));
let mapBox = null, mapDrawer = null, mapCardEl = null, mapChipEl = null, mapRailBtns = {}, mapStopBtn = null;
/* Kaart over de hele pagina: de kaart vult het hoofdvlak; links staat een balk met knopjes die elk een zijbalk (paneel) over de kaart uitklappen.
   Eén paneel tegelijk; nog een keer op hetzelfde knopje (of op het kruisje, of Escape) klapt hem weer in. */
const MAPI = {
  friends: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.5 14.2a6.5 6.5 0 0 1 3 5.8"/>'),
  fit: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  stop: svg('<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1"/>'),
  places: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>')
};
const MAP_PANELS = [
  { id: 'friends', label: 'Delen', ic: MAPI.friends },
  { id: 'me', label: 'Locatie', ic: I.pin },
  { id: 'places', label: 'Plaatsen', ic: MAPI.places },
  { id: 'alerts', label: 'Meldingen', ic: I.bell },
  { id: 'privacy', label: 'Privacy', ic: I.lock }
];
/* pb119: tabjes bovenaan een zijbalk, zodat je niet door één lange lijst hoeft te scrollen. Korte namen; Privacy is één tekst en heeft er geen. */
const MAP_SUBS = {
  friends: [{ id: 'who', t: 'Wie' }, { id: 'lists', t: 'Lijsten' }, { id: 'prec', t: 'Precisie' }],
  me: [{ id: 'now', t: 'Nu' }, { id: 'ref', t: 'Verversen' }, { id: 'extra', t: 'Extra\'s' }],
  places: [{ id: 'list', t: 'Mijn plaatsen' }, { id: 'new', t: 'Nieuw' }],
  alerts: [{ id: 'followers', t: 'Volgers' }, { id: 'following', t: 'Ik volg' }, { id: 'ask', t: 'Vragen' }]
};
const mapSub = (panel) => { const l = MAP_SUBS[panel]; if (!l) return ''; const v = MAP.sub && MAP.sub[panel]; return l.some(x => x.id === v) ? v : l[0].id; };
function mapSetSub(panel, id) { MAP.sub = Object.assign({}, MAP.sub, { [panel]: id }); }
function mapGoSub(id) {   // een tabje kiezen (en de focus erop houden)
  if (!MAP.panel || mapSub(MAP.panel) === id) return;
  mapSetSub(MAP.panel, id); MAP.edit = null; mapPaint();
  const t = mapDrawer && mapDrawer.querySelector('.map-tab.on'); if (t) t.focus({ preventScroll: true });
}
/* pb75: typ je in een tekstveld in de zijbalk (naam van een plaats of lijst), dan bouwt een verversing op de achtergrond (posities van vrienden,
   elke 30 s) de zijbalk NIET opnieuw op. Anders werd het veld waarin je typt vervangen: op een telefoon klapte het toetsenbord dan weg of knipperde het.
   De verversing wordt ingehaald zodra je het veld verlaat. De kaart zelf (markers) wordt wel meteen bijgewerkt. */
const mapTyping = () => { const a = document.activeElement; return !!a && !!mapDrawer && mapDrawer.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|email|url|tel|number|)$/i.test(a.getAttribute('type') || ''))); };
function mapToggle(id) { MAP.pick = false; MAP.panel = !id || MAP.panel === id ? null : id; mapPaint(); }
function mapPaint(bg) {
  if (!mapBox || !mapBox.isConnected) return;
  const gate = mapGate();   // uitleg / laden / niet beschikbaar: dan staat de zijbalk altijd open en zijn de knopjes weg
  if (gate) MAP.pick = false;
  const open = !!gate || !!MAP.panel;
  const hold = bg === true && open && !gate && mapTyping();   // pb75: achtergrondverversing tijdens het typen: zijbalk laten staan (zie mapTyping)
  MAP.dirty = hold;
  mapBox.classList.toggle('gated', !!gate);
  mapBox.toggleAttribute('data-panel', open);
  for (const pn of MAP_PANELS) { const b = mapRailBtns[pn.id], on = !gate && MAP.panel === pn.id; b.classList.toggle('on', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); }
  const nr = gate ? 0 : mapWatchReqs().length;   // verzoeken aan jou: een rood getal op Meldingen en op het tabje Volgers
  { const nb = mapRailBtns.alerts && mapRailBtns.alerts.querySelector('.map-rb-n'); if (nb) { nb.textContent = nr ? String(Math.min(nr, 99)) : ''; nb.hidden = !nr; mapRailBtns.alerts.title = nr ? 'Meldingen: ' + nr + (nr === 1 ? ' verzoek' : ' verzoeken') + ' aan jou' : 'Meldingen'; } }
  mapDrawer.classList.toggle('open', open); mapDrawer.inert = !open;   // eerst open (niet meer inert), anders kan een veld erin de focus niet krijgen
  if (open && !hold) {   // alleen opnieuw opbouwen als hij open is: tijdens het inklappen blijft de inhoud staan
    const tabNow = gate ? '' : MAP.panel + '/' + mapSub(MAP.panel), sc = tabNow === MAP.shownTab ? mapDrawer.scrollTop : 0;   // ander onderdeel of tabje: bovenaan beginnen
    MAP.shownTab = tabNow;
    const ae = document.activeElement, fk = MAP.focusFk || (ae && mapDrawer.contains(ae) && ae.dataset ? ae.dataset.fk || '' : '');   // een veld in de zijbalk houdt de focus (en wat je typte) bij een verversing
    const fsel = ae && ae.dataset && ae.dataset.fk === fk && typeof ae.selectionStart === 'number' ? [ae.selectionStart, ae.selectionEnd] : null;
    MAP.focusFk = '';
    const title = gate ? 'Kaart' : MAP_PANELS.find(x => x.id === MAP.panel).label;
    const subs = gate ? null : MAP_SUBS[MAP.panel], cur = subs ? mapSub(MAP.panel) : '';
    const tabs = !subs ? null : h('div', { class: 'map-tabs', role: 'tablist', 'aria-label': title }, ...subs.map((x, i) => {
      const on = x.id === cur, badge = MAP.panel === 'alerts' && x.id === 'followers' && nr;
      return h('button', { class: 'map-tab' + (on ? ' on' : ''), type: 'button', role: 'tab', id: 'map-tab-' + x.id, 'aria-selected': on ? 'true' : 'false', 'aria-controls': 'map-tabpanel', tabindex: on ? '0' : '-1',
        onclick: () => mapGoSub(x.id),
        onkeydown: (e) => {   // pijltjes links en rechts wisselen van tabje
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!d) return; e.preventDefault(); mapGoSub(subs[(i + d + subs.length) % subs.length].id);
        } },
        h('span', { text: x.t }), badge ? h('span', { class: 'map-tab-n', text: String(Math.min(nr, 99)), 'aria-label': nr + (nr === 1 ? ' verzoek' : ' verzoeken') }) : null);
    }));
    mapDrawer.replaceChildren(
      h('div', { class: 'map-dr-hd' + (tabs ? ' tabbed' : '') }, h('div', { class: 'map-dr-top' }, h('b', { text: title }), gate ? null : h('button', { class: 'icon-btn', type: 'button', html: I.x, 'aria-label': 'Sluiten', onclick: () => mapToggle(null) })), tabs),
      h('div', { class: 'map-tabpanel', id: 'map-tabpanel', role: tabs ? 'tabpanel' : null, 'aria-labelledby': tabs ? 'map-tab-' + cur : null }, ...(gate || mapPanelBody(MAP.panel)).filter(Boolean)));
    mapDrawer.scrollTop = sc;
    if (fk) { const el = [...mapDrawer.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk); if (el && !el.disabled) { el.focus({ preventScroll: true }); if (fsel && el.setSelectionRange) el.setSelectionRange(fsel[0], fsel[1]); } }
  }
  const n = mapPoints().filter(x => !x.me).length;
  const chip = gate || MAP.pick ? '' : MAP.ovErr ? MAP.ovErr : !MAP.ov ? 'Je vrienden laden…' : n ? '' : 'Op dit moment deelt geen van je vrienden een positie met jou.';
  mapChipEl.replaceChildren(...(chip ? [h('span', { class: 'panel map-chip', text: chip })] : []));
  if (mapStopBtn) mapStopBtn.disabled = MAP.pausing;
  const card = gate ? null : MAP.pick ? mapPickCard() : mapSelCard();
  mapCardEl.replaceChildren(...(card ? [card] : []));
  mapMarkers();
  mapFitOverlay();
  if (MAP.focus) { const el = [...mapBox.querySelectorAll('input[data-allow]')].find(x => x.dataset.allow === MAP.focus); if (el) el.focus(); MAP.focus = ''; }
}
/* pb122: het info-kaartje (onderaan) en het chipje (bovenaan) blijven op hun plek als je een zijbalk opent; ze schuiven alleen opzij als de zijbalk ze anders zou bedekken. */
function mapFitOverlay() {
  if (!mapBox || !mapDrawer || !mapBox.isConnected) return;
  const W = mapBox.clientWidth, desk = matchMedia('(min-width: 801px)').matches;
  const dr = desk && mapBox.hasAttribute('data-panel') ? mapDrawer.offsetLeft + mapDrawer.offsetWidth + 12 : 0;
  for (const [wrap, cls, l, r, max] of [[mapCardEl, 'shift-card', 80, 10, 460], [mapChipEl, 'shift-chip', 80, 56, 0]]) {
    const c = wrap && wrap.firstElementChild;
    const cw = !c ? 0 : max ? Math.min(max, W - l - r) : c.offsetWidth;   // de breedte die hij zonder opschuiven heeft
    const d = dr && c ? dr - (l + (W - l - r - cw) / 2) : 0;   // zoveel px zou de zijbalk hem bedekken
    const fits = d > 0 && W - l - r - 2 * d >= cw;   // past hij nog als hij precies zo ver opschuift?
    wrap.style.paddingLeft = fits ? 2 * d + 'px' : '';   // net genoeg opzij (het midden schuift d op)
    mapBox.classList.toggle(cls, d > 0 && !fits);   // geen plek: dan in het vrije stuk naast de zijbalk
  }
}
function mapGate() {
  const st = MAP.st;
  if (BACKEND !== 'pocketbase') return [h('p', { class: 'hint', text: 'Kaart werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' })];
  if (!st) return [h('p', { class: 'hint', text: MAP.err || 'Laden…' }), MAP.err ? h('button', { class: 'glow sm', type: 'button', text: 'Opnieuw proberen', onclick: () => mapLoad(true) }) : null];
  if (!st.open) return [h('p', { class: 'hint', text: 'Kaart is op dit moment niet beschikbaar.' })];
  if (!st.enabled) {
    const go = h('button', { class: 'glow', type: 'button', disabled: MAP.busy, text: 'Ik begrijp het en zet Kaart aan', onclick: () => mapAct('consent') });
    return [h('div', { class: 'panel map-pnl map-intro' },
      h('b', { class: 'qst-t', text: 'Eerst even uitleg' }),
      h('p', { class: 'cl-d', text: 'Met Kaart kun je je locatie delen met vrienden, en zie jij waar zij zijn als zij dat willen.' }),
      h('ul', { class: 'map-list' },
        h('li', { text: 'Niets wordt gedeeld totdat jij dat zelf doet. Delen staat standaard uit.' }),
        h('li', { text: 'Alleen vrienden kunnen je locatie zien, en alleen de vrienden die jij kiest: per persoon, via een lijst of al je vrienden. Of niemand (spookmodus). Per persoon kies je ook hoe precies: exact, ongeveer of alleen de stad.' }),
        h('li', { text: 'Met "Stop alles nu" stop je in één tik: je positie wordt gewist en niemand ziet je.' }),
        h('li', { text: 'We bewaren alleen je laatste positie, geen geschiedenis. Hij verloopt vanzelf.' }),
        h('li', { text: 'Je kunt plaatsen opslaan, zoals Thuis of School. Die zijn privé, tenzij je de naam deelt.' }),
        h('li', { text: 'Je kunt altijd stoppen en alles wissen, onder Privacy.' }),
        h('li', { text: 'Het kan niet op de achtergrond: een locatie wordt alleen bijgewerkt als Infinitum open staat.' })),
      h('p', { class: 'hint', text: 'Een locatie is persoonsgegevens. Deel hem alleen met mensen die je vertrouwt.' }),
      go)];
  }
  return null;
}
function mapPanelBody(id) {
  const st = MAP.st;
  if (id === 'privacy') {
    const stop = h('button', { class: 'glow sm danger', type: 'button', disabled: MAP.busy, text: 'Stop alles en wis mijn locatiegegevens', onclick: async () => {
      if (!confirm('Kaart voor jou uitzetten en al je locatiegegevens wissen (ook je plaatsen)? Anderen zien je locatie dan niet meer. Je kunt later opnieuw toestemming geven.')) return;
      if (await mapAct('stop')) toast('Kaart staat uit en je locatiegegevens zijn gewist.');
    } });
    return [
      h('div', { class: 'panel map-pnl' },
        h('b', { class: 'qst-t', text: 'Wat Infinitum bewaart' }),
        h('p', { class: 'cl-d', text: 'Alleen je laatste positie, met hoe nauwkeurig die is en wanneer hij gemeten is. Er is geen geschiedenis: een nieuwe positie vervangt de vorige. Een positie wordt na ' + mapHours(mapTtlH()) + ' automatisch gewist.' }),
        h('p', { class: 'cl-d', text: 'Verder bewaren we of je toestemming gaf, met wie je deelt (per persoon, via een lijst of alle vrienden, of niemand) en hoe precies (exact, ongeveer of alleen de stad), je lijsten met de vrienden die erop staan en op welke apparaten je automatisch verversen aanzette (alleen een willekeurig apparaat-id, geen naam). Standaard deel je met niemand.' }),
        h('p', { class: 'cl-d', text: 'Je plaatsen (naam, midden en straal) staan ook op de server, want daar wordt bepaald of je bij een plaats bent. Alleen jij ziet ze. Deel je een plaats, dan krijgt een vriend alleen de naam, alleen als je daar nu bent en alleen als hij je exact ziet. De plek en de straal krijgt hij nooit.' }),
        h('p', { class: 'cl-d', text: 'Extra\'s (standaard uit): staat Batterij aan, dan bewaren we bij je laatste positie het batterijniveau (afgerond op 5%) en of je oplaadt. Staan Onderweg of Stil sinds aan, dan alleen of je bij de laatste meting onderweg was en sinds wanneer je stilstaat, geen eerdere posities. Het verdwijnt met je positie.' }),
        h('p', { class: 'cl-d', text: 'Aankomst- en vertrekmeldingen: we bewaren wie welke plaats van wie volgt (of het vroeg), en per gevolgde plaats alleen of je er bij de laatste melding was en wanneer. Geen geschiedenis van waar je was. De meldingen zelf komen in de meldingen (de bel) van de volger.' }),
        h('p', { class: 'cl-d', text: 'Je locatie wordt niet getoond aan mensen die geen vriend van je zijn, ook niet aan mensen uit dezelfde server.' })),
      h('div', { class: 'panel map-pnl' },
        h('b', { class: 'qst-t', text: 'Snel stoppen, of alles stoppen en wissen' }),
        h('p', { class: 'cl-d', text: '"Stop alles nu" (onder Delen en in de balk links) wist alleen je positie, zet automatisch verversen uit en zet spookmodus aan. Je toestemming, lijsten, plaatsen en keuzes blijven staan.' }),
        h('p', { class: 'cl-d', text: 'Dit wist je positie, je deelkeuzes, je lijsten, je plaatsen, wat je volgt en wie jou volgt, en het automatisch verversen en zet Kaart voor jou uit. Je account en je andere gegevens blijven zoals ze zijn. Wis je je account, dan wordt dit ook gewist.' }),
        stop)
    ];
  }
  const sub = mapSub(id);
  if (id === 'me') return [sub === 'ref' ? mapRefBox(st) : sub === 'extra' ? mapExtrasBox(st) : mapMePanel(st)];
  if (id === 'places') return [mapPlacesPanel(sub)];
  if (id === 'alerts') return [mapAlertsPanel(sub)];
  return [mapFriendsPanel(st, sub)];
}
function mapMePanel(st) {
  const pos = st.position && st.position.expires_at > Date.now() ? st.position : null;
  const busy = MAP.busy || MAP.geo;
  const share = h('button', { class: 'glow', type: 'button', disabled: busy, text: MAP.geo ? 'Locatie bepalen…' : pos ? 'Werk mijn locatie bij' : 'Deel nu mijn locatie', onclick: mapShare });
  const clear = pos ? h('button', { class: 'ghost', type: 'button', disabled: busy, text: 'Wis mijn positie', onclick: async () => { if (await mapAct('clear')) toast('Je positie is gewist.'); } }) : null;
  const time = (ms) => new Date(ms).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  const nAllow = MAP.ov ? MAP.ov.friends.filter(mapSees).length : 0;
  return h('div', { class: 'panel map-pnl map-me' },
    h('b', { class: 'qst-t', text: 'Jouw locatie' }),
    pos
      ? h('div', { class: 'map-status' },
          h('p', { class: 'cl-d' }, h('b', { text: 'Gedeeld · ' + mapAgo(pos.ts) + (mapHere() ? ' · bij ' + mapHere().name : '') })),
          mapHere() ? h('p', { class: 'cl-d', text: mapHere().shared ? 'Je bent bij ' + mapHere().name + '. Vrienden die je exact zien, zien "bij ' + mapHere().name + '".' : 'Je bent bij ' + mapHere().name + '. Deze plaats is privé: vrienden zien alleen je positie, niet de naam.' }) : null,
          h('p', { class: 'cl-d', text: 'Nauwkeurigheid ongeveer ' + mapDist(pos.accuracy) + '. Verloopt om ' + time(pos.expires_at) + ', daarna wordt hij automatisch gewist.' }),
          mapExtraText(pos.extras) ? h('p', { class: 'cl-d', text: 'Vrienden zien ook: ' + mapExtraText(pos.extras) + '.' }) : null,
          pos.accuracy > 1000 ? h('p', { class: 'hint', text: 'Dit is een grove schatting (waarschijnlijk via wifi of je netwerk). Probeer buiten of met GPS aan voor een betere.' }) : null)
      : h('p', { class: 'cl-d', text: 'Je deelt op dit moment geen positie.' }),
    MAP.geoErr ? h('p', { class: 'map-err', role: 'alert', text: MAP.geoErr }) : null,
    MAP.geoErr ? mapDeskFix() : null,
    h('div', { class: 'map-acts' }, share, clear),
    h('p', { class: 'hint', text: 'Je browser vraagt zelf om toestemming voor je locatie. ' + (nAllow ? (nAllow === 1 ? '1 vriend mag' : nAllow + ' vrienden mogen') + ' je positie zien zolang hij gedeeld is.' : 'Op dit moment ziet niemand je positie. Kies bij Delen wie je positie mag zien.') }),
    h('small', { class: 'qst-inv-n', text: 'Kaart staat aan sinds ' + new Date(st.consented_at || Date.now()).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) + '. Je kunt alles wissen onder Privacy.' }));
}

/* Stap 5: verversen (zelf kiezen). Je kiest per apparaat hoe vaak je positie vanzelf wordt bijgewerkt: handmatig, of elke 5, 15, 30 of 60 minuten, en/of meteen als je Infinitum opent.
   - Dit werkt alleen zolang Infinitum open staat (een web-app mag niet op de achtergrond je locatie doorgeven). Op een telefoon alleen als de app zichtbaar is.
   - Telefoon: dit kan altijd. Computer: alleen op een apparaat dat je locatie echt kan bepalen (meestal een laptop met wifi of gps). Geeft de computer alleen een grove gok via het netwerk (meer dan 2 km ernaast) of lukt het niet, dan zetten we het daar uit.
   - Automatisch verversen begint nooit vanzelf: je zet het zelf aan (dan vraagt de browser om toestemming en testen we meteen of het apparaat werkt). De server onthoudt per apparaat-id dat je het aanzette,
     neemt automatische posities alleen van die apparaten aan en begrenst ze tot eens per minuut. Wis je je positie of stop je alles, dan stopt het automatisch verversen overal.
   - De keuze staat in localStorage (per apparaat en per account); de server kent alleen het willekeurige apparaat-id. */
const MAP_EVERY = [0, 5, 15, 30, 60];
// stap 10: de limieten uit Admin -> Kaart (de server stuurt ze mee in je status; anders uit config/map)
const mapTtlH = () => { const t = MAP.st && MAP.st.ttl_ms; return t > 0 ? Math.max(1, Math.round(t / 3600000)) : mapCfgLim().ttlH; };
const mapMinEvery = () => { const m = MAP.st && MAP.st.min_every_min; return MAP_MIN_EVERY.includes(m) ? m : mapCfgLim().minEvery; };
const MAPR = { busy: false, last: 0, fails: 0, timer: 0, mem: {} };
const mapIsPhone = () => { const ua = navigator.userAgent || ''; return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); };
const mapRefKey = () => 'infinitum-map-refresh-' + (S.me ? S.me.uid : '');
function mapRefCfg() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(mapRefKey()) || 'null'); } catch {}
  if (!c || typeof c !== 'object') c = MAPR.mem[mapRefKey()] || {};
  return { every: MAP_EVERY.includes(c.every) ? c.every : 0, open: c.open === true, works: c.works === true ? true : c.works === false ? false : null };
}
function mapRefSave(patch) {
  const c = Object.assign(mapRefCfg(), patch);
  MAPR.mem[mapRefKey()] = c;   // als opslag geblokkeerd is, blijft de keuze in elk geval zolang deze pagina open staat
  try { localStorage.setItem(mapRefKey(), JSON.stringify(c)); } catch {}
  return c;
}
const mapRefOn = (c) => !!c && (c.every > 0 || c.open === true);
// 1.1.8: een Mac (in de desktopapp) telt als apparaat dat zijn locatie kan bepalen (wifi-locatie via Locatievoorzieningen), net als een telefoon.
// Mislukt het daar, dan is dat meestal een toestemming of een tijdelijke fout, niet "geen locatie": we zetten het dan nooit blijvend uit.
const mapLocOk = () => mapIsPhone() || mapDesk() === 'mac';
const mapRefOkHere = (c) => mapLocOk() || (c || mapRefCfg()).works !== false;   // computers die geen echte locatie geven doen niet mee
const mapRefWanted = () => { if (!S.me || !mapVisible()) return false; const c = mapRefCfg(); return mapRefOn(c) && mapRefOkHere(c); };
const mapGetFix = (maxAge) => new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: maxAge || 0 }));
const MAP_NOWORK = 'Dit apparaat bepaalt je locatie niet nauwkeurig genoeg (het is waarschijnlijk een computer zonder gps of wifi-locatie). Automatisch verversen werkt hier daarom niet; op een laptop of telefoon wel. Handmatig delen kan nog.';
function mapRefArm() {   // de klok zetten (of stoppen) die elke 30 seconden kijkt of het tijd is voor een verversing
  clearInterval(MAPR.timer); MAPR.timer = 0;
  if (!mapRefWanted()) return;
  MAPR.timer = setInterval(() => mapRefTick(false), 30000);
}
async function mapRefOff(msg) {   // automatisch verversen op dit apparaat uit, ook op de server
  mapRefSave({ every: 0, open: false }); mapRefArm();
  try { MAP.st = await pbCall('/api/map-me', { action: 'auto', dev: deviceId(), on: false }); } catch {}
  if (msg) toast(msg);
  mapPaint();
}
async function mapRefInit() {   // na het inloggen en als de Kaart-schakelaar verandert
  mapRefArm();
  if (mapRefWanted()) mapRefTick(true);
}
async function mapRefTick(onOpen) {
  if (MAPR.busy || MAP.busy || MAP.geo || !mapRefWanted() || !navigator.onLine) return;
  if (mapIsPhone() && document.visibilityState !== 'visible') return;   // een telefoon bepaalt zijn locatie alleen als de app zichtbaar is
  const now = Date.now();
  if (MAPR.last && now - MAPR.last < 45000) return;   // niet vaker dan eens per 45 seconden proberen (scheelt accu; de server begrenst ook)
  if (!MAP.st) { await mapLoad(); if (!MAP.st || !mapRefWanted()) return; }
  if (!MAP.st.open || !MAP.st.enabled || !MAP.st.auto) { mapRefSave({ every: 0, open: false }); mapRefArm(); mapPaint(); return; }   // de server weet er niet (meer) van: ergens gewist of gestopt
  const c = mapRefCfg(), ref = Math.max(MAPR.last, MAP.st.position ? MAP.st.position.ts : 0);
  const due = c.every > 0 && (!MAP.st.position || now - ref >= Math.max(c.every, mapMinEvery()) * 60000);   // stap 10: nooit vaker dan Admin -> Kaart toestaat
  if (!(onOpen && c.open) && !due) return;
  await mapRefRun();
}
async function mapRefRun() {
  MAPR.busy = true; MAPR.last = Date.now();
  const phone = mapIsPhone(), gen = MAP.stopGen;
  let pos = null, err = null;
  try { pos = await mapGetFix(30000); } catch (e) { err = e; }   // een meting van de laatste 30 seconden mag hergebruikt worden
  if (gen !== MAP.stopGen) { MAPR.busy = false; return; }   // "Stop alles nu" ingedrukt: niets meer sturen
  if (!pos) {
    MAPR.fails++;
    if (err && err.code === 1) await mapRefOff('Toegang tot je locatie is geweigerd. Automatisch verversen is uitgezet.');
    else if (!mapLocOk() && err && err.code === 2 && MAPR.fails >= 2) { mapRefSave({ works: false }); await mapRefOff('Dit apparaat kan je locatie niet bepalen. Automatisch verversen is hier uitgezet.'); }
    MAPR.busy = false; return;   // anders: stil, de volgende keer opnieuw
  }
  MAPR.fails = 0;
  const c = pos.coords;
  if (!phone && c.accuracy > 2000) {
    if (mapLocOk()) { MAPR.busy = false; return; }   // Mac: deze grove meting niet delen, de volgende keer opnieuw
    mapRefSave({ works: false }); await mapRefOff('Dit apparaat geeft alleen een grove locatie. Automatisch verversen is hier uitgezet.'); MAPR.busy = false; return;
  }
  if (!phone) mapRefSave({ works: true });
  try { MAP.st = await pbCall('/api/map-me', Object.assign({ action: 'share', src: 'auto', dev: deviceId(), lat: c.latitude, lng: c.longitude, accuracy: c.accuracy }, await mapExtraBody(c))); MAP.err = ''; mapPushIds(MAP.st && MAP.st.notify); }
  catch (e) { if (e && e.status === 403) await mapRefOff(null); /* niet (meer) toegestaan: uit en stil; andere fouten (geen verbinding): stil, volgende keer opnieuw */ }
  MAPR.busy = false;
  if (mapBox && mapBox.isConnected) { mapPaint(true); if (MAP.st && MAP.st.enabled) mapOvLoad(); }
}
/* Een keuze in het scherm: aanzetten test eerst of dit apparaat echt een locatie kan geven, vraagt de browser om toestemming, meldt het apparaat aan bij de server en deelt meteen een eerste positie. */
async function mapRefSet(patch) {
  if (MAP.busy || MAP.geo || MAPR.busy) { mapPaint(); return false; }
  const old = mapRefCfg(), nw = Object.assign({}, old, patch), was = mapRefOn(old), isOn = mapRefOn(nw);
  MAP.geoErr = '';
  if (isOn && !was) {
    if (!navigator.geolocation || window.isSecureContext === false) { MAP.geoErr = 'Deze browser kan je locatie hier niet bepalen (daarvoor is een beveiligde https-verbinding nodig).'; mapPaint(); return false; }
    const gen = MAP.stopGen;
    MAP.geo = true; mapPaint();
    let pos = null, err = null;
    try { pos = await mapGetFix(0); } catch (e) { err = e; MAP.geoErr = mapGeoErr(e); }
    MAP.geo = false;
    if (gen !== MAP.stopGen) { mapPaint(); return false; }   // "Stop alles nu" ingedrukt: niet alsnog aanzetten
    if (!pos) { if (!mapLocOk() && err && err.code === 2) mapRefSave({ works: false }); mapPaint(); return false; }
    if (!mapIsPhone()) {
      if (pos.coords.accuracy > 2000) { if (mapLocOk()) { MAP.geoErr = MAP_COARSE(pos.coords.accuracy); mapPaint(); return false; } mapRefSave({ works: false }); MAP.geoErr = MAP_NOWORK; mapPaint(); return false; }
      nw.works = true;
    }
    if (!(await mapAct('auto', { on: true }))) { mapPaint(); return false; }
    mapRefSave(nw); MAPR.last = Date.now(); mapRefArm();
    try { MAP.st = await pbCall('/api/map-me', Object.assign({ action: 'share', src: 'auto', dev: deviceId(), lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }, await mapExtraBody(pos.coords))); } catch (e) { toast(e?.message || 'Je locatie delen lukte niet.'); }
    toast('Automatisch verversen staat aan.'); mapPaint(); if (MAP.st && MAP.st.enabled) mapOvLoad();
    return true;
  }
  if (!isOn && was) { if (!(await mapAct('auto', { on: false }))) return false; mapRefSave(nw); mapRefArm(); toast('Automatisch verversen staat uit.'); mapPaint(); return true; }
  mapRefSave(nw); mapRefArm(); mapPaint(); return true;
}
function mapRefBox(st) {
  const c = mapRefCfg(), phone = mapIsPhone(), blocked = !mapLocOk() && c.works === false, busy = MAP.busy || MAP.geo || MAPR.busy;
  const every = MAP_EVERY.map(m => {
    const tooFast = m > 0 && m < mapMinEvery();   // stap 10: sneller dan Admin -> Kaart toestaat
    const r = h('input', { type: 'radio', name: 'map-every', value: String(m), disabled: busy || (blocked && m > 0) || tooFast, 'data-fk': 'ref-every-' + m });
    r.checked = c.every === m;
    r.addEventListener('change', () => mapRefSet({ every: m }));
    return h('label', { class: 'map-mode' + (c.every === m ? ' on' : '') }, r, h('span', { class: 'item-text' },
      h('b', { text: m === 0 ? 'Handmatig' : 'Elke ' + m + ' minuten' }),
      m === 0 ? h('small', { text: 'Alleen als je zelf op de knop drukt.' }) : tooFast ? h('small', { text: 'Niet beschikbaar: hooguit elke ' + mapMins(mapMinEvery()) + '.' }) : null));
  });
  const ob = h('input', { type: 'checkbox', disabled: busy || blocked, 'data-fk': 'ref-open' }); ob.checked = c.open;
  ob.addEventListener('change', () => mapRefSet({ open: ob.checked }));
  const on = mapRefOn(c) && !!(st && st.auto);
  const parts = [c.every > 0 ? 'elke ' + c.every + ' minuten' : '', c.open ? 'meteen bij openen' : ''].filter(Boolean);
  return h('div', { class: 'panel map-pnl map-ref' },
    h('b', { class: 'qst-t', text: 'Verversen' }),
    h('p', { class: 'cl-d', text: on ? 'Aan op dit apparaat: ' + parts.join(' en ') + '.' : 'Automatisch verversen staat uit op dit apparaat.' }),
    h('div', { class: 'map-modes', role: 'radiogroup', 'aria-label': 'Hoe vaak wordt je positie bijgewerkt' }, every),
    h('label', { class: 'map-mode map-ref-open' + (c.open ? ' on' : '') }, ob, h('span', { class: 'item-text' },
      h('b', { text: 'Meteen verversen als ik Infinitum open' }),
      h('small', { text: 'Elke keer dat je ' + (phone ? 'de app' : 'Infinitum') + ' opent of ernaar terugkeert.' }))),
    blocked ? h('p', { class: 'map-err', role: 'alert', text: MAP_NOWORK }) : null,
    blocked ? mapDeskFix() : null,
    blocked ? h('div', { class: 'map-acts' }, h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Opnieuw testen', onclick: () => { mapRefSave({ works: null }); mapPaint(); } })) : null,
    !phone && !blocked ? h('p', { class: 'hint', text: 'Op een computer werkt dit alleen als hij je locatie echt kan bepalen, meestal een laptop met wifi of gps. Dat testen we meteen als je het aanzet.' }) : null,
    h('p', { class: 'hint', text: (phone ? 'Dit werkt alleen als de app open en zichtbaar is: is het scherm uit of de app dicht, dan wordt er niets bijgewerkt. ' : 'Dit werkt alleen zolang Infinitum open staat en je online bent. ') + 'Je positie blijft ' + mapHours(mapTtlH()) + ' staan en wordt bij elke verversing vervangen. De server neemt hooguit eens per ' + (mapMinEvery() === 1 ? 'minuut' : mapMins(mapMinEvery())) + ' een nieuwe positie aan. Je positie wissen of alles stoppen zet het automatisch verversen overal uit.' }));
}

/* Stap 3: kaart met vrienden. Een eigen, kleine kaartweergave (geen bibliotheek): OpenStreetMap-tegels, slepen, in- en uitzoomen (knoppen, scrollwiel, twee vingers) en markers met avatars.
   Let op: de tegels komen van tile.openstreetmap.org, dus je browser maakt verbinding met OpenStreetMap (zie de bronvermelding op de kaart). */
const mapName = (uid) => PROF[uid]?.username || ((S.friendships || []).find(f => f.users && f.users.includes(uid))?.names || {})[uid] || 'Vriend';
function mapRouteUrl(lat, lng) {
  const ua = navigator.userAgent || '', la = Number(lat).toFixed(5), ln = Number(lng).toFixed(5);
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return `https://maps.apple.com/?daddr=${la},${ln}&dirflg=d`;
  if (/Android/.test(ua)) return `geo:0,0?q=${la},${ln}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${la}%2C${ln}`;   // pb119: computer (website en desktopapp): Google Maps
}
/* Stap 12: kaartthema's. Dezelfde OpenStreetMap-tegels, met een ander kleurfilter (geen extra kaartdienst, dus geen nieuwe verbindingen).
   De keuze geldt per apparaat (localStorage). "Automatisch" volgt het thema van Infinitum: donker thema = donkere kaart. */
const MAP_THEMES = [
  { id: 'std', t: 'Standaard', d: 'De gewone OpenStreetMap-kaart.' },
  { id: 'auto', t: 'Automatisch', d: 'Donker als Infinitum donker is, anders standaard.' },
  { id: 'dark', t: 'Donker', d: 'Rustig voor je ogen, vooral \'s avonds.' },
  { id: 'gray', t: 'Grijs', d: 'Zonder kleuren, zodat je vrienden opvallen.' },
  { id: 'soft', t: 'Zacht', d: 'Lichte, gedempte kleuren.' },
  { id: 'sat', t: 'Satelliet', d: 'Luchtfoto\'s met plaatsnamen, van Esri (je browser maakt dan verbinding met Esri).' }
];
/* Tegelbronnen. Alleen Satelliet gebruikt een andere dienst: luchtfoto's van Esri (World Imagery) met daarover de plaatsnamen en grenzen (World Boundaries and Places).
   Let op: Esri gebruikt de volgorde z/y/x in het adres. De bronvermelding op de kaart wisselt mee. */
const MAP_ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const MAP_SRC = {
  osm: { tile: (k) => `https://tile.openstreetmap.org/${k.z}/${k.x}/${k.y}.png`, attr: '© OpenStreetMap-bijdragers', href: 'https://www.openstreetmap.org/copyright' },
  sat: { tile: (k) => `${MAP_ESRI}World_Imagery/MapServer/tile/${k.z}/${k.y}/${k.x}`, over: (k) => `${MAP_ESRI}Reference/World_Boundaries_and_Places/MapServer/tile/${k.z}/${k.y}/${k.x}`,
    attr: 'Luchtfoto\'s © Esri, Maxar, Earthstar Geographics', href: 'https://www.esri.com/en-us/legal/terms/full-master-agreement' }
};
const mapSrcOf = (theme) => MAP_SRC[theme === 'sat' ? 'sat' : 'osm'];
const MAP_THEME_KEY = 'inf-map-theme';
const mapThemeGet = () => { try { const v = localStorage.getItem(MAP_THEME_KEY); return MAP_THEMES.some(x => x.id === v) ? v : 'std'; } catch { return MAP.themeMem || 'std'; } };
const mapThemeSet = (v) => { MAP.themeMem = v; try { localStorage.setItem(MAP_THEME_KEY, v); } catch {} };
const MAP_PL_KEY = 'inf-map-places';   // pb119: de cirkels van je plaatsen ook tonen als Plaatsen dicht is (per apparaat, standaard uit)
const mapPlShowGet = () => { try { return localStorage.getItem(MAP_PL_KEY) === '1'; } catch { return !!MAP.plShowMem; } };
const mapPlShowSet = (on) => { MAP.plShowMem = on; try { localStorage.setItem(MAP_PL_KEY, on ? '1' : '0'); } catch {} };
const mapThemeEff = (v) => v === 'auto' ? (document.documentElement.dataset.theme === 'light' ? 'std' : 'dark') : v;   // het thema dat echt getoond wordt
/* pb119: vloeiende kaart. Zoomen gaat geleidelijk (ook tussen de zoomniveaus in) en blijft daarna op een heel niveau staan, zodat de tegels scherp zijn.
   Tegels van het vorige niveau blijven (vergroot of verkleind) staan tot de nieuwe binnen zijn, en nieuwe tegels faden in: geen flits van lege vlakken meer.
   Na het slepen glijdt de kaart nog even door; naar een vriend of plaats beweegt hij in plaats van te springen. Alles wordt per beeldje (requestAnimationFrame) getekend. */
function mapSlippy() {
  const T = 256, MINZ = 2, MAXZ = 18;
  let lat = 52.2, lng = 5.3, z = 7, w = 0, ht = 0, pendingFit = null, moved = 0, markers = [], onPick = null, selId = '', places = [], pickR = 0, mkSig = '', plSig = '';
  let raf = 0, last = 0, fly = null, zt = null, glide = null, pinch = null, snapT = 0, trail = [], onTap = null, downOn = null;
  const clusters = new Map();   // pb122: groepjes van mensen die op het scherm (bijna) op elkaar staan; sleutel = de ids
  let openKey = '';             // het groepje dat is uitgeklapt
  const tiles = new Map(), ptrs = new Map();
  const clEl = h('div', { class: 'smap-marks smap-cls' });   // pb122: de groepjes, boven de losse markers
  const tilesEl = h('div', { class: 'smap-tiles' }), markEl = h('div', { class: 'smap-marks' }), placeEl = h('div', { class: 'smap-places', 'aria-hidden': 'true' });   // stap 6: je eigen plaatsen (alleen voor jou)
  const pickRing = h('i', { class: 'smap-pick-r' }), pickEl = h('div', { class: 'smap-pick', hidden: true, 'aria-hidden': 'true' }, pickRing, h('span', { class: 'smap-pick-x' }));   // het richtkruis om een plaats te kiezen
  const mkBtn = (txt, label, fn) => h('button', { class: 'smap-btn', type: 'button', text: txt, 'aria-label': label, title: label, onclick: fn });
  let src = mapSrcOf(mapThemeEff(mapThemeGet()));   // stap 12: welke tegeldienst (OpenStreetMap of, bij Satelliet, Esri)
  const attrEl = h('a', { class: 'smap-attr', href: src.href, target: '_blank', rel: 'noopener noreferrer', text: src.attr });
  // stap 12: knop en keuzelijstje voor het kaartthema
  const themeMenu = h('div', { class: 'smap-thm', hidden: true, role: 'menu', 'aria-label': 'Kaartthema' });
  const paintTheme = () => {
    const cur = mapThemeGet();
    el.dataset.mapTheme = mapThemeEff(cur);
    const nsrc = mapSrcOf(mapThemeEff(cur));
    if (nsrc !== src) { src = nsrc; attrEl.href = src.href; attrEl.textContent = src.attr; for (const t of tiles.values()) t.im.remove(); tiles.clear(); render(); }   // andere dienst: alle tegels opnieuw
    themeMenu.replaceChildren(h('b', { class: 'smap-thm-h', text: 'Kaartthema' }), ...MAP_THEMES.map(x => h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(x.id === cur), class: 'smap-thm-o' + (x.id === cur ? ' on' : ''),
      onclick: () => { mapThemeSet(x.id); paintTheme(); themeMenu.hidden = true; el.focus(); } }, h('span', { text: x.t }), h('small', { text: x.d }))),
      h('b', { class: 'smap-thm-h smap-thm-h2', text: 'Weergave' }),
      h('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(mapPlShowGet()), class: 'smap-thm-o smap-thm-cb' + (mapPlShowGet() ? ' on' : ''),
        onclick: () => { mapPlShowSet(!mapPlShowGet()); paintTheme(); mapMarkers(); } },
        h('span', { text: (mapPlShowGet() ? '☑ ' : '☐ ') + 'Plaatsen tonen' }), h('small', { text: 'De oranje cirkels van je plaatsen, ook als Plaatsen dicht is.' })));
  };
  const themeBtn = mkBtn('◐', 'Kaartthema en weergave', () => { themeMenu.hidden = !themeMenu.hidden; if (!themeMenu.hidden) paintTheme(); });
  themeBtn.setAttribute('aria-haspopup', 'true'); themeBtn.classList.add('smap-thm-btn');
  const el = h('div', { class: 'smap', tabindex: '0', role: 'application', 'aria-label': 'Kaart met je vrienden. Sleep om te verschuiven, gebruik plus en min om te zoomen.' },
    tilesEl, placeEl, markEl, clEl, pickEl,
    h('div', { class: 'smap-zoom' }, mkBtn('+', 'Inzoomen', () => zoomAt(1, w / 2, ht / 2)), mkBtn('−', 'Uitzoomen', () => zoomAt(-1, w / 2, ht / 2)), themeBtn),
    themeMenu,
    attrEl);
  const proj = (la, ln, zz) => { const n = T * 2 ** zz, sn = Math.sin(Math.max(-85.05112878, Math.min(85.05112878, la)) * Math.PI / 180); return { x: (ln + 180) / 360 * n, y: (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * n }; };
  const unproj = (x, y, zz) => { const n = T * 2 ** zz; return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, lng: x / n * 360 - 180 }; };
  const mPerPx = (la, zz) => 156543.03392 * Math.cos(la * Math.PI / 180) / 2 ** zz;
  const clampZ = (v) => Math.max(MINZ, Math.min(MAXZ, v));
  const wrapLng = (v) => ((v + 540) % 360) - 180;
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };   // volgende beeldje tekenen (hooguit één keer per beeldje)
  const stopMotion = () => { fly = null; glide = null; };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;   // minder beweging gevraagd: springen in plaats van glijden
  function render() {
    w = el.clientWidth; ht = el.clientHeight;
    if (!w || !ht) return;
    if (pendingFit) { const pf = pendingFit; pendingFit = null; fit(pf, true); return; }
    const tz = clampZ(Math.round(z)), s = 2 ** (z - tz), c = proj(lat, lng, tz);
    const x0 = Math.floor((c.x - w / 2 / s) / T), x1 = Math.floor((c.x + w / 2 / s) / T), y0 = Math.floor((c.y - ht / 2 / s) / T), y1 = Math.floor((c.y + ht / 2 / s) / T);
    const need = new Set(), back = new Set();
    let allOk = true;
    const want = (L, xa, xb, ya, yb, set, base) => {
      const nL = 2 ** L;
      for (let y = Math.max(0, ya); y <= Math.min(nL - 1, yb); y++) for (let x = xa; x <= xb; x++) {
        const tk = { z: L, x: ((x % nL) + nL) % nL, y };
        for (const [k2, url, ov] of [[`${L}/${x}/${y}`, src.tile, false], src.over && base ? [`${L}/${x}/${y}+`, src.over, true] : null].filter(Boolean)) {   // Satelliet: plaatsnamen erover
          set.add(k2);
          let t = tiles.get(k2);
          if (!t) {
            const im = h('img', { class: 'smap-tile' + (ov ? ' smap-ov' : ''), alt: '', draggable: 'false', decoding: 'async' });
            t = { L, x, y, ov, ok: false, im };
            im.onload = () => { t.ok = true; im.classList.add('ok'); kick(); };
            im.onerror = () => { t.ok = true; kick(); };   // een tegel die niet bestaat, houdt de rest niet tegen
            im.src = url(tk); tilesEl.append(im); tiles.set(k2, t);
          }
          if (base && !t.ok && !ov) allOk = false;
        }
      }
    };
    want(tz, x0, x1, y0, y1, need, true);
    if (tz > MINZ) {   // het niveau eronder, twee keer zo ruim, als achtergrond: dan is er bij uitzoomen meteen iets te zien in plaats van een leeg vlak
      const pz = tz - 1, sp = 2 ** (z - pz), cp = proj(lat, lng, pz);
      want(pz, Math.floor((cp.x - w / sp) / T), Math.floor((cp.x + w / sp) / T), Math.floor((cp.y - ht / sp) / T), Math.floor((cp.y + ht / sp) / T), back, false);
    }
    const cs = {};
    for (const [k, t] of tiles) {
      const sL = 2 ** (z - t.L), cL = cs[t.L] || (cs[t.L] = proj(lat, lng, t.L)), sz = T * sL;
      const tx = (t.x * T - cL.x) * sL + w / 2, ty = (t.y * T - cL.y) * sL + ht / 2;
      const keep = t.L === tz ? need.has(k) : back.has(k) || (!allOk && t.ok && Math.abs(t.L - tz) <= 4 && tx < w && ty < ht && tx + sz > 0 && ty + sz > 0);   // oude tegels alleen als achtergrond tot de nieuwe er zijn
      if (!keep) { t.im.remove(); tiles.delete(k); continue; }
      t.im.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${(sz + 0.6) / T})`;   // +0,6 px: geen naadjes tussen tegels tijdens het zoomen
      t.im.style.zIndex = (t.L === tz ? 20 : 10 - Math.abs(t.L - tz)) + (t.ov ? 1 : 0);
    }
    const cz = proj(lat, lng, z), tlx = cz.x - w / 2, tly = cz.y - ht / 2;
    const groups = [];   // pb122: wie op het scherm minder dan CL_R px van een groepje af staat, hoort erbij
    for (const m of markers) {
      const p = proj(m.lat, m.lng, z), x = p.x - tlx, y = p.y - tly;
      const g = groups.find(q => Math.hypot(q.x - x, q.y - y) < CL_R);
      if (g) { g.list.push(m); g.x += (x - g.x) / g.list.length; g.y += (y - g.y) / g.list.length; } else groups.push({ x, y, list: [m] });
      m.sx = x; m.sy = y;
    }
    const keep = new Set();
    for (const g of groups) {
      if (g.list.length === 1) {
        const m = g.list[0], r = (m.accuracy || 0) / mPerPx(m.lat, z);
        m.node.style.display = '';
        m.node.style.transform = `translate3d(${m.sx}px,${m.sy}px,0)`;
        m.acc.style.display = r > 24 ? '' : 'none';
        if (r > 24) { const d = Math.min(2 * r, 4000); m.acc.style.width = m.acc.style.height = d + 'px'; }
        continue;
      }
      for (const m of g.list) m.node.style.display = 'none';
      const key = g.list.map(m => m.id).sort().join(',');
      keep.add(key);
      let c = clusters.get(key);
      if (!c) { c = clusterNode(g.list, key); clusters.set(key, c); clEl.append(c.node); }
      c.node.style.transform = `translate3d(${g.x}px,${g.y}px,0)`;
      c.node.classList.toggle('below', g.y < 250);   // bovenaan de kaart: het lijstje onder het groepje
      c.node.classList.toggle('at-l', g.x < 130); c.node.classList.toggle('at-r', g.x > w - 130);
    }
    for (const [k, c] of clusters) if (!keep.has(k)) { c.node.remove(); clusters.delete(k); }
    if (openKey && !clusters.has(openKey) && !fly && !zt) openKey = '';   // het groepje viel uit elkaar (ingezoomd): dicht (niet tijdens het inzoomen erheen)
    for (const [k, c] of clusters) c.node.classList.toggle('open', k === openKey);
    for (const pl of places) {
      const p = proj(pl.lat, pl.lng, z), r = Math.max(7, Math.min(2000, pl.radius / mPerPx(pl.lat, z)));   // ook ver uitgezoomd nog een rondje dat je ziet
      pl.node.style.transform = `translate3d(${p.x - tlx}px,${p.y - tly}px,0)`;
      pl.ring.style.width = pl.ring.style.height = 2 * r + 'px';
      pl.lbl.style.transform = `translate(-50%, ${-r - 20}px)`;
    }
    if (!pickEl.hidden) { const d = Math.max(8, Math.min(4000, 2 * pickR / mPerPx(lat, z))); pickRing.style.width = pickRing.style.height = d + 'px'; }
  }
  function panBy(dx, dy) { const c = proj(lat, lng, z), n = T * 2 ** z, q = unproj(c.x - dx, Math.max(0, Math.min(n, c.y - dy)), z); lat = q.lat; lng = wrapLng(q.lng); }
  function setZ(nz, px, py) {   // zoom naar nz; het punt onder (px, py) blijft op zijn plek
    const c = proj(lat, lng, z), g = unproj(c.x - w / 2 + px, c.y - ht / 2 + py, z), q = proj(g.lat, g.lng, nz), u = unproj(q.x - px + w / 2, q.y - py + ht / 2, nz);
    z = nz; lat = u.lat; lng = wrapLng(u.lng);
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(64, now - last) : 16; last = now;
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.dur), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      const u = unproj(fly.a.x + (fly.b.x - fly.a.x) * e, fly.a.y + (fly.b.y - fly.a.y) * e, 0);
      z = fly.a.z + (fly.b.z - fly.a.z) * e; lat = u.lat; lng = wrapLng(u.lng);
      if (k >= 1) fly = null;
    }
    if (zt) {
      const f = calm() ? 1 : 1 - Math.exp(-dt / 70), nz = Math.abs(zt.target - z) < 0.003 ? zt.target : z + (zt.target - z) * f;
      setZ(nz, zt.ax, zt.ay);
      if (nz === zt.target) zt = null;
    }
    if (glide) {
      panBy(glide.vx * dt, glide.vy * dt);
      const d = Math.exp(-dt / 325); glide.vx *= d; glide.vy *= d;
      if (Math.hypot(glide.vx, glide.vy) < 0.02) glide = null;
    }
    render();
    if (fly || zt || glide) kick(); else last = 0;
  }
  function zoomAt(dz, px, py) {   // knoppen, toetsen en een dubbele tik: een heel niveau, vloeiend
    fly = null;
    const target = clampZ(Math.round(zt ? zt.target : z) + dz);
    zt = { target, ax: px, ay: py }; kick();
  }
  function flyTo(la, ln, zz) {
    const nz = clampZ(zz);
    if (!w || !ht) { pendingFit = null; lat = la; lng = ln; z = nz; render(); return; }   // nog geen afmeting: een uitgesteld "alles in beeld" mag dit niet overschrijven
    glide = null; zt = null;
    const a0 = proj(lat, lng, 0), b0 = proj(la, ln, 0);
    if (Math.abs(b0.x - a0.x) > T / 2) b0.x += a0.x > b0.x ? T : -T;   // de korte kant om de wereld
    const far = Math.hypot(b0.x - a0.x, b0.y - a0.y) * 2 ** Math.min(z, nz) > 3 * Math.max(w, ht);
    if (far || calm()) { fly = null; lat = la; lng = ln; z = nz; kick(); return; }   // heel ver weg: springen (een vlucht zou alleen maar vegen)
    fly = { t0: performance.now(), dur: 450, a: { x: a0.x, y: a0.y, z }, b: { x: b0.x, y: b0.y, z: nz } };
    kick();
  }
  function panTo(la, ln) { flyTo(la, ln, Math.round(zt ? zt.target : z)); }
  function setView(la, ln, zz) { flyTo(la, ln, Math.round(zz)); }
  const zoomFor = (la, radius) => { let zz = MAXZ - 1; while (zz > MINZ && 2.6 * radius / mPerPx(la, zz) > Math.max(120, Math.min(w || 400, ht || 400))) zz--; return zz; };   // zo ver ingezoomd dat een cirkel met deze straal nog ruim in beeld past
  function setPlaces(list) {   // [{ id, name, lat, lng, radius, draft }]
    const sig = JSON.stringify(list.map(p => [p.id, p.name, p.lat, p.lng, p.radius, !!p.draft]));
    if (sig !== plSig) {   // alleen opnieuw opbouwen als er echt iets veranderde (anders knippert het)
      plSig = sig; placeEl.replaceChildren(); places = [];
      for (const pl of list) {
        const ring = h('i', { class: 'smap-pl-c' }), lbl = h('span', { class: 'smap-pl-l', text: pl.name || 'Nieuwe plaats' });
        const node = h('div', { class: 'smap-pl' + (pl.draft ? ' draft' : '') }, ring, lbl);
        placeEl.append(node); places.push({ ...pl, node, ring, lbl });
      }
    }
    kick();
  }
  function setPick(on, radius) { pickEl.hidden = !on; pickR = radius || 0; el.classList.toggle('picking', !!on); kick(); }
  function fit(pts, jump) {
    if (!w || !ht) { pendingFit = pts; return; }
    let la = 52.2, ln = 5.3, zz = 7;
    if (pts.length === 1) { la = pts[0].lat; ln = pts[0].lng; zz = 15; }
    else if (pts.length) for (let k = MAXZ - 2; k >= MINZ; k--) {
      const ps = pts.map(p => proj(p.lat, p.lng, k)), xs = ps.map(p => p.x), ys = ps.map(p => p.y);
      const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
      if (bw <= w - 110 && bh <= ht - 110 || k === MINZ) { const u = unproj((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, k); zz = k; la = u.lat; ln = u.lng; break; }
    }
    if (jump) { stopMotion(); zt = null; lat = la; lng = ln; z = zz; render(); } else flyTo(la, ln, zz);
  }
  const CL_R = 44;
  function clusterClick(list, key) {   // pb124: inzoomen tot iedereen los staat (en nog in beeld is); staan ze op dezelfde plek, dan meteen het lijstje
    const span = (k) => { const ps = list.map(m => proj(m.lat, m.lng, k)), xs = ps.map(q => q.x), ys = ps.map(q => q.y); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; };
    let k = MAXZ - 1;
    for (; k > MINZ; k--) { const [bw, bh] = span(k); if (bw <= w - 110 && bh <= ht - 110) break; }
    const [bw, bh] = span(k), cur = zt ? zt.target : z;
    const ps = list.map(m => proj(m.lat, m.lng, k)), xs = ps.map(q => q.x), ys = ps.map(q => q.y);
    const u = unproj((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, k);
    if (Math.hypot(bw, bh) < CL_R) { openKey = key; flyTo(u.lat, u.lng, Math.max(Math.round(cur), k)); return; }   // pb126: op dezelfde plek: inzoomen op ze én het lijstje
    if (k <= cur + 0.01) { openKey = key; kick(); return; }
    openKey = ''; flyTo(u.lat, u.lng, k);
  }
  const clHash = (id) => { let x = 0; for (const ch of String(id)) x = (x * 31 + ch.charCodeAt(0)) | 0; return x; };   // vaste "willekeurige" volgorde: springt niet bij elke verversing
  function clusterNode(list, key) {
    const n = list.length, sel = list.some(m => m.id === selId);
    const faces = n > 3 ? [...list].sort((a, b) => clHash(a.id) - clHash(b.id)).slice(0, 3) : list;
    const names = list.map(m => m.me ? 'Jij' : (m.who || m.name));
    const btn = h('button', { class: 'smap-cl-btn', type: 'button', 'aria-expanded': 'false', 'aria-label': n + ' mensen hier: ' + names.join(', ') + '. Klik om ze te zien.', title: names.join(', '),
      onclick: () => { if (moved > 6) return; if (openKey === key) { openKey = ''; kick(); } else clusterClick(list, key); } },
      ...faces.map(m => h('span', { class: 'smap-cl-av' + (m.me ? ' you' : '') + (m.id === selId ? ' sel' : '') }, m.el.cloneNode(true))),
      n > 3 ? h('span', { class: 'smap-cl-more', text: '+' + (n - 3), 'aria-hidden': 'true' }) : null);
    const pop = h('div', { class: 'smap-cl-pop', role: 'list' }, ...list.map(m => h('button', { class: 'smap-cl-it' + (m.id === selId ? ' sel' : ''), type: 'button', role: 'listitem',
      onclick: () => { openKey = ''; kick(); if (onPick) onPick(m.id); } },
      h('span', { class: 'smap-cl-av' + (m.me ? ' you' : '') }, m.el.cloneNode(true)),
      h('span', { class: 'smap-cl-t' }, h('b', { text: m.me ? 'Jij' : (m.who || m.name) }), m.place ? h('small', { text: 'bij ' + m.place }) : m.me ? h('small', { text: 'snelle instellingen' }) : null))));
    const node = h('div', { class: 'smap-mk smap-cl' + (sel ? ' sel' : '') }, btn,
      h('span', { class: 'smap-lbl', text: n <= 3 ? names.join(', ') : n + ' mensen' }), pop);
    new MutationObserver(() => btn.setAttribute('aria-expanded', node.classList.contains('open') ? 'true' : 'false')).observe(node, { attributes: true, attributeFilter: ['class'] });
    return { node };
  }
  function setMarkers(list, sel, pick) {
    onPick = pick;
    const sig = (sel || '') + '|' + list.map(m => [m.id, m.name, m.label || '', m.me ? 1 : 0, m.el ? m.el.outerHTML : ''].join('\u0001')).join('\u0002');
    if (sig === mkSig) {   // dezelfde mensen: alleen de posities bijwerken, de avatars blijven staan (geen geknipper elke 30 seconden)
      list.forEach((m, i) => { Object.assign(markers[i], { lat: m.lat, lng: m.lng, accuracy: m.accuracy }); });
      kick(); return;
    }
    mkSig = sig; markEl.replaceChildren(); markers = []; selId = sel || '';
    clEl.replaceChildren(); clusters.clear();   // groepjes opnieuw opbouwen (andere mensen of een andere keuze); een open groepje blijft open
    for (const m of list) {
      const acc = h('i', { class: 'smap-acc' });
      const pin = m.me ? h('button', { class: 'smap-pin me', type: 'button', 'aria-label': 'Jij: snelle instellingen', title: 'Jij: snelle instellingen', onclick: () => { if (moved > 6) return; if (onPick) onPick(m.id); } }, m.el) : h('button', { class: 'smap-pin', type: 'button', 'aria-label': m.label || m.name, title: m.label || m.name, onclick: () => { if (moved > 6) return; if (onPick) onPick(m.id); } }, m.el);
      const node = h('div', { class: 'smap-mk' + (m.id === selId ? ' sel' : '') + (m.me ? ' me' : '') }, acc, pin, h('span', { class: 'smap-lbl', text: m.name }));
      markEl.append(node); markers.push({ ...m, node, acc });
    }
    kick();
  }
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = () => { const [a, b] = [...ptrs.values()], r = zrect(el); return { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top }; };
  const pinchStart = () => { pinch = ptrs.size === 2 ? { d0: dist() || 1, z0: z, m: mid() } : null; };
  const snap = (px, py) => { const target = clampZ(Math.round(zt ? zt.target : z)); if (target !== z) { zt = { target, ax: px, ay: py }; kick(); } };   // na knijpen of scrollen terug naar een heel niveau: scherpe tegels
  el.addEventListener('pointerdown', e => { if (e.target.closest('.smap-zoom, .smap-attr, .smap-thm')) return; if (!themeMenu.hidden) themeMenu.hidden = true;
    stopMotion(); ptrs.set(e.pointerId, { x: zp(e.clientX), y: zp(e.clientY) }); moved = 0; trail = []; downOn = ptrs.size === 1 ? e.target : null; pinchStart(); if (pinch) zt = null; el.classList.add('drag'); });
  const onMove = e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const ex = zp(e.clientX), ey = zp(e.clientY), dx = ex - p.x, dy = ey - p.y; p.x = ex; p.y = ey; moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 1) { panBy(dx, dy); const t = performance.now(); trail.push({ t, x: ex, y: ey }); while (trail.length > 2 && t - trail[0].t > 100) trail.shift(); }
    else if (ptrs.size === 2 && pinch) { const m = mid(); panBy(m.x - pinch.m.x, m.y - pinch.m.y); pinch.m = m; setZ(clampZ(pinch.z0 + Math.log2(dist() / pinch.d0)), m.x, m.y); }   // knijpen: vloeiend zoomen en tegelijk schuiven
    kick();
  };
  const onUp = e => {
    if (!ptrs.has(e.pointerId)) return;
    const wasPinch = ptrs.size === 2 && pinch, m = wasPinch ? mid() : null;
    ptrs.delete(e.pointerId);
    if (wasPinch) { pinch = null; trail = []; snap(m.x, m.y); const q = [...ptrs.values()][0]; if (q) trail = [{ t: performance.now(), x: q.x, y: q.y }]; }
    if (!ptrs.size) {
      el.classList.remove('drag');
      const t = performance.now(), a = trail[0], b = trail[trail.length - 1];
      if (!wasPinch && a && b && b.t > a.t && t - b.t < 60) {   // losgelaten tijdens het slepen: nog even doorglijden
        let vx = (b.x - a.x) / (b.t - a.t), vy = (b.y - a.y) / (b.t - a.t); const sp = Math.hypot(vx, vy);
        if (sp > 0.25 && !calm()) { if (sp > 3) { vx *= 3 / sp; vy *= 3 / sp; } glide = { vx, vy }; kick(); }
      }
      trail = [];
      if (!wasPinch && moved <= 6 && downOn && !downOn.closest('.smap-pin, .smap-cl')) { if (openKey) { openKey = ''; kick(); } else if (onTap) onTap(); }   // één tik op een leeg stuk kaart (niet slepen): eerst een open groepje dicht, anders niemand meer gekozen
      downOn = null;
    }
  };
  window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', e => { if (e.target.closest('.smap-thm, .smap-cl-pop')) return;   // in het themamenu gewoon scrollen
    e.preventDefault(); stopMotion();
    const r = zrect(el), px = zp(e.clientX) - r.left, py = zp(e.clientY) - r.top;
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    const dz = e.ctrlKey ? -d / 60 : -Math.max(-120, Math.min(120, d)) / 120;   // ctrl = knijpen op een trackpad; een muiswieltik is ongeveer één niveau
    zt = { target: clampZ((zt ? zt.target : z) + dz), ax: px, ay: py }; kick();
    clearTimeout(snapT); snapT = setTimeout(() => snap(px, py), 200);
  }, { passive: false });
  el.addEventListener('dblclick', e => { if (e.target.closest('.smap-zoom, .smap-attr, .smap-thm, .smap-pin')) return; const r = zrect(el); zoomAt(e.shiftKey ? -1 : 1, zp(e.clientX) - r.left, zp(e.clientY) - r.top); });
  el.addEventListener('keydown', e => {
    const k = e.key, step = 120 / 325;   // een pijltje: 120 px glijden
    if (k === 'ArrowLeft') glide = { vx: step, vy: 0 }; else if (k === 'ArrowRight') glide = { vx: -step, vy: 0 }; else if (k === 'ArrowUp') glide = { vx: 0, vy: step }; else if (k === 'ArrowDown') glide = { vx: 0, vy: -step };
    else if (k === '+' || k === '=') zoomAt(1, w / 2, ht / 2); else if (k === '-') zoomAt(-1, w / 2, ht / 2); else return;
    if (glide && calm()) { panBy(glide.vx * 325, glide.vy * 325); glide = null; }
    fly = null; kick(); e.preventDefault();
  });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => kick()) : null;
  if (ro) ro.observe(el);
  // stap 12: thema meteen toepassen; bij "Automatisch" meeveranderen als je het thema van Infinitum wisselt. Escape sluit het keuzelijstje.
  paintTheme();
  const themeObs = new MutationObserver(() => { if (mapThemeGet() === 'auto') el.dataset.mapTheme = mapThemeEff('auto'); });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !themeMenu.hidden) { themeMenu.hidden = true; themeBtn.focus(); e.stopPropagation(); } }, true);
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && openKey) { const c = clusters.get(openKey); openKey = ''; kick(); if (c) c.node.querySelector('.smap-cl-btn').focus(); e.stopPropagation(); } }, true);   // Escape klapt een groepje in   // ook als de focus op de knop staat
  const destroy = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); if (ro) ro.disconnect(); themeObs.disconnect(); if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(snapT); };
  return { el, setMarkers, setPlaces, setPick, setView, onTap: (fn) => { onTap = fn; }, zoomFor, fit, panTo, destroy, zoomAt, state: () => ({ lat, lng: wrapLng(lng), z, w, ht }), moved: () => moved };
}
function mapPin(uid, name, size) { return avatar(uid, name, size, true, true); }
function mapPoints() {
  const st = MAP.st, now = Date.now(), pts = [];
  const mine = st && st.position && st.position.expires_at > now ? st.position : null;
  const hereP = mine ? mapHere() : null;
  if (mine) pts.push({ id: S.me.uid, name: hereP ? 'Jij · ' + hereP.name : 'Jij', who: S.profile?.username || 'Jij', me: true, lat: mine.lat, lng: mine.lng, accuracy: mine.accuracy, ts: mine.ts });
  for (const f of (MAP.ov ? MAP.ov.friends : [])) if (f.position && f.position.expires_at > now) {
    const plc = typeof f.position.place === 'string' && f.position.place ? f.position.place : '';   // stap 6: de naam van een gedeelde plaats waar de vriend nu is
    const xt = mapExtraText(f.position.extras);   // stap 8: batterij, onderweg, stil sinds (alleen wat de vriend aanzette)
    pts.push({ id: f.uid, name: mapName(f.uid) + (plc ? ' · ' + plc : ''), who: mapName(f.uid), place: plc, xt, label: mapName(f.uid) + ', ' + (plc ? 'bij ' + plc + ', ' : '') + mapAgo(f.position.ts) + (f.position.precision && f.position.precision !== 'exact' ? ' (grove positie)' : '') + (xt ? ', ' + xt : ''), lat: f.position.lat, lng: f.position.lng, accuracy: f.position.accuracy, ts: f.position.ts, prec: f.position.precision || 'exact' });
  }
  return pts;
}
function mapMarkers() {
  const gm = MAP.gm; if (!gm || !gm.el.isConnected) return;
  const pts = mapPoints();
  gm.setMarkers(pts.map(p => ({ ...p, el: mapPin(p.id, p.who || p.name, 38) })), MAP.sel, mapSelect);
  const E = MAP.plEdit, own = (MAP.ov && Array.isArray(MAP.ov.places) ? MAP.ov.places : []).filter(p => !E || p.id !== E.id);
  const plOn = MAP.panel === 'places' || !!E || MAP.pick || mapPlShowGet();   // pb119: cirkels alleen als Plaatsen open is, of met Weergave -> Plaatsen tonen
  gm.setPlaces(!plOn ? [] : [...own, ...(E && E.lat != null && !MAP.pick ? [{ id: E.id || 'new', name: E.name.trim() || 'Nieuwe plaats', lat: E.lat, lng: E.lng, radius: E.radius, draft: true }] : [])]);
  gm.setPick(MAP.pick && !!E, E ? E.radius : 0);
  if (MAP.focusUid && MAP.ov) {   // pb120: vanuit een melding: naar die vriend (in plaats van alles in beeld)
    const uid = MAP.focusUid; MAP.focusUid = ''; MAP.fitted = true;
    if (pts.some(x => x.id === uid && !x.me)) { mapSelect(uid); return; }
    toast(mapName(uid) + ' deelt op dit moment geen positie met je.');
  }
  if (!MAP.fitted && (MAP.ov || (MAP.st && MAP.st.enabled && !MAP.ovBusy && MAP.ovErr))) { gm.fit(pts); MAP.fitted = true; }
}
function mapSelect(uid) {   // pb119: iemand kiezen zoomt naar hem in; een tik op een leeg stuk kaart haalt de keuze weg
  MAP.sel = uid || '';
  const p = MAP.sel && mapPoints().find(x => x.id === uid);
  if (p && MAP.gm) {
    const st = MAP.gm.state(), want = p.prec && p.prec !== 'exact' ? MAP.gm.zoomFor(p.lat, Math.max(p.accuracy || 0, 500)) : 16;   // grove positie: niet dieper dan het gebied
    MAP.gm.setView(p.lat, p.lng, Math.max(Math.round(st.z), want));
  }
  if (MAP.sel && matchMedia('(max-width: 800px)').matches) MAP.panel = null;   // telefoon: zijbalk dicht, dan zie je de vriend op de kaart
  mapPaint();
}
async function mapOvLoad() {
  if (BACKEND !== 'pocketbase' || !MAP.st || !MAP.st.open || !MAP.st.enabled || MAP.ovBusy) return;
  MAP.ovBusy = true;
  try { MAP.ov = await pbCall('/api/map-me', { action: 'overview' }); MAP.ovErr = ''; loadProfiles(MAP.ov.friends.map(f => f.uid)); }
  catch (e) { MAP.ovErr = e?.message || 'Je vrienden laden mislukte.'; }
  MAP.ovBusy = false; mapPaint(true);
}
async function mapAllow(uid, on) {
  const f = MAP.ov && MAP.ov.friends.find(x => x.uid === uid);
  if (!f || MAP.allowBusy[uid]) return;
  MAP.allowBusy[uid] = true; const old = f.allowed; f.allowed = on; MAP.focus = uid; mapPaint();
  try { await pbCall('/api/map-me', { action: 'allow', uid, allowed: on }); toast(on ? `${mapName(uid)} mag je locatie nu zien.` : `${mapName(uid)} ziet je locatie niet meer.`); }
  catch (e) { const g = MAP.ov && MAP.ov.friends.find(x => x.uid === uid); if (g) g.allowed = old; toast(e?.message || 'Dat lukte niet.'); }
  delete MAP.allowBusy[uid]; MAP.focus = uid; mapPaint();
}
function mapSelCard() {
  if (MAP.sel && S.me && MAP.sel === S.me.uid) return mapMeCard();
  const sel = MAP.sel && mapPoints().find(x => x.id === MAP.sel && !x.me);
  if (!sel) return null;
  return h('div', { class: 'panel map-sel' },
    avatar(sel.id, sel.who || sel.name, 40, true, true),
    h('div', { class: 'map-sel-t' }, h('b', { text: sel.who || sel.name }), h('small', { text: mapAgo(sel.ts) + ' · ' + (sel.place ? 'bij ' + sel.place : mapPosNote(sel.prec, sel.accuracy)) + (sel.xt ? ' · ' + sel.xt : '') })),
    h('div', { class: 'map-acts' },
      h('button', { class: 'ghost sm', type: 'button', text: 'Profiel', onclick: () => openProfile(sel.id) }),
      (() => { const fr = (S.friendships || []).find(x => x.users && x.users.includes(sel.id) && x.status === 'accepted'); return fr ? h('button', { class: 'ghost sm', type: 'button', text: 'Bericht', onclick: () => { S.activeDm = fr.id; S.tab = 'dms'; renderTabs(); renderSidebar(true); showMain(); } }) : null; })(),
      mapWatchable(sel.id).length ? h('button', { class: 'ghost sm', type: 'button', text: 'Melding', title: 'Een melding vragen als ' + (sel.who || sel.name) + ' bij een plaats aankomt of vertrekt', onclick: () => { MAP.wFriend = sel.id; MAP.wPlace = ''; MAP.panel = 'alerts'; mapSetSub('alerts', 'ask'); mapPaint(); } }) : null,
      sel.prec === 'exact' ? h('a', { class: 'ghost sm map-lnk', href: mapRouteUrl(sel.lat, sel.lng), target: '_blank', rel: 'noopener noreferrer', text: 'Route' }) : null));   // bij een grove positie zou een route je naar het midden van een gebied sturen: dan geen route
}
/* pb120: op jezelf klikken op de kaart: je status en de knoppen die je het vaakst nodig hebt. */
function mapMeCard() {
  const st = MAP.st, pos = st && st.position && st.position.expires_at > Date.now() ? st.position : null;
  if (!pos) return null;
  const here = mapHere(), n = MAP.ov ? MAP.ov.friends.filter(mapSees).length : 0, ghost = mapMode() === 'nobody', busy = MAP.busy || MAP.geo;
  const time = new Date(pos.expires_at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  const every = mapRefCfg().every;
  const open = (panel, sub) => { if (sub) mapSetSub(panel, sub); MAP.pick = false; MAP.panel = panel; mapPaint(); const t = mapDrawer && mapDrawer.querySelector('.map-tab.on'); if (t) t.focus({ preventScroll: true }); };   // focus in de zijbalk: dan sluit Escape hem weer
  return h('div', { class: 'panel map-sel map-me-card' },
    avatar(S.me.uid, S.profile?.username || 'Jij', 40, true, true),
    h('div', { class: 'map-sel-t' },
      h('b', { text: 'Jij' + (here ? ' · bij ' + here.name : '') }),
      h('small', { text: 'Gedeeld ' + mapAgo(pos.ts) + ' · verloopt om ' + time + ' · ' + (ghost ? 'spookmodus: niemand ziet je' : n ? (n === 1 ? '1 vriend ziet je' : n + ' vrienden zien je') : 'niemand ziet je') }),
      h('small', { text: every ? 'Ververst elke ' + every + ' min zolang Infinitum open staat' : 'Ververst alleen als je zelf bijwerkt' })),
    MAP.geoErr ? h('p', { class: 'map-err', role: 'alert', text: MAP.geoErr }) : null,
    h('div', { class: 'map-acts' },
      h('button', { class: 'glow sm', type: 'button', disabled: busy, text: MAP.geo ? 'Bepalen…' : 'Bijwerken', onclick: mapShare }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Wie ziet mij', onclick: () => open('friends', 'who') }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Verversen', onclick: () => open('me', 'ref') }),
      h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Wis', title: 'Je positie wissen', onclick: async () => { if (await mapAct('clear')) { MAP.sel = ''; toast('Je positie is gewist.'); mapPaint(); } } }),
      h('button', { class: 'ghost sm danger', type: 'button', disabled: MAP.pausing, text: 'Stop', title: 'Stop alles nu: je positie wissen, automatisch verversen uit en spookmodus aan', onclick: mapPause })));
}
/* Stap 8: extra's bij je positie, elk apart aan/uit en standaard uit: batterij, "onderweg" en "stil sinds…".
   - Wie ze ziet, verandert niet: alleen vrienden die je positie al zien. De server geeft alleen de extra's door die jij aanzette (zie lib/map20.js).
   - Batterij: de app stuurt het niveau alleen mee als Batterij aan staat (navigator.getBattery; iPhone en Safari hebben dat niet).
   - Onderweg en stil sinds bepaalt de server uit je vorige en je nieuwe meting; de app stuurt hooguit de snelheid die de gps zelf meldt mee. */
const MAP_EXTRAS = [
  { id: 'battery', t: 'Batterij', d: 'Vrienden zien hoe vol je batterij is (afgerond op 5%) en of je oplaadt.' },
  { id: 'moving', t: 'Onderweg', d: 'Vrienden zien "onderweg" als je tussen twee metingen duidelijk verplaatst bent (sneller dan wandelen) of als je gps dat meldt.' },
  { id: 'still', t: 'Stil sinds…', d: 'Vrienden zien bijvoorbeeld "stil sinds 14:05" als je minstens 10 minuten op dezelfde plek bent.' }
];
const mapBatteryOk = () => typeof navigator.getBattery === 'function';
async function mapExtraBody(coords) {   // wat er bij het delen extra mee gaat: alleen wat aan staat
  const ex = (MAP.st && MAP.st.extras) || {}, o = {};
  if (ex.battery && mapBatteryOk()) {
    try {
      const b = await Promise.race([navigator.getBattery(), new Promise(r => setTimeout(() => r(null), 1500))]);
      if (b && typeof b.level === 'number' && isFinite(b.level)) { o.battery = b.level; o.charging = !!b.charging; }
    } catch (e) { /* geen batterij: dan niets */ }
  }
  if ((ex.moving || ex.still) && coords && typeof coords.speed === 'number' && isFinite(coords.speed) && coords.speed >= 0) o.speed = coords.speed;
  return o;
}
function mapStillTime(ms) {
  const d = new Date(ms), now = new Date(), t = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return t;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  return (d.toDateString() === y.toDateString() ? 'gisteren ' : d.toLocaleDateString('nl-NL', { weekday: 'short' }) + ' ') + t;
}
function mapExtraText(x) {   // "batterij 55% (laadt op) · stil sinds 14:05" of ''
  if (!x || typeof x !== 'object') return '';
  const out = [];
  if (typeof x.battery === 'number' && x.battery >= 0 && x.battery <= 100) out.push('batterij ' + Math.round(x.battery) + '%' + (x.charging ? ' (laadt op)' : ''));
  if (x.moving === true) out.push('onderweg');
  else if (typeof x.still_since === 'number' && x.still_since > 0) out.push('stil sinds ' + mapStillTime(x.still_since));
  return out.join(' · ');
}
async function mapExtrasSet(id, on) {
  if (MAP.exBusy) return;
  MAP.exBusy = true; MAP.focusFk = 'ex-' + id; mapPaint();
  try {
    const r = await pbCall('/api/map-me', { action: 'extras', [id]: on });
    if (MAP.st && r && r.extras) MAP.st.extras = r.extras;
    const t = MAP_EXTRAS.find(x => x.id === id).t;
    toast(on ? t + ' staat aan: vrienden die je positie zien, zien dit bij je volgende positie.' : t + ' staat uit: niemand ziet dit meer.');
  } catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  MAP.exBusy = false; MAP.focusFk = 'ex-' + id; mapPaint();
  if (MAP.st && MAP.st.enabled) mapOvLoad();
}
function mapExtrasBox(st) {
  const head = h('b', { class: 'qst-t', text: "Extra's bij je positie" });
  if (!st || !st.extras) return h('div', { class: 'panel map-pnl' }, head, h('p', { class: 'map-err', role: 'alert', text: "De server kent deze extra's nog niet. Werk eerst PocketBase bij (zie de LEESMIJ)." }));   // nieuwe site, oude server
  const rows = MAP_EXTRAS.map(x => {
    const cb = h('input', { type: 'checkbox', disabled: !!MAP.exBusy, 'data-fk': 'ex-' + x.id }); cb.checked = st.extras[x.id] === true;
    cb.addEventListener('change', () => mapExtrasSet(x.id, cb.checked));
    const note = x.id === 'battery' && !mapBatteryOk() ? ' Deze browser geeft je batterij niet door (iPhone en Safari doen dat niet): dan zien vrienden niets.' : '';
    return h('label', { class: 'map-mode' + (cb.checked ? ' on' : '') }, cb, h('span', { class: 'item-text' }, h('b', { text: x.t }), h('small', { text: x.d + note })));
  });
  return h('div', { class: 'panel map-pnl' }, head,
    h('p', { class: 'cl-d', text: 'Elk apart aan of uit, standaard uit. Alleen vrienden die je positie al zien, zien dit, en alleen bij een positie die je deelt.' }),
    h('div', { class: 'map-modes' }, rows),
    h('p', { class: 'hint', text: 'Onderweg en stil sinds werken het best met automatisch verversen (hierboven): ze worden bepaald door je laatste twee metingen. Zet je iets uit, dan ziet niemand het meer, meteen.' }));
}
/* Stap 4 (blok 1 en 2): met wie delen. Vier opties (iedereen, een lijst, bepaalde mensen, niemand = spookmodus) en eigen deellijsten.
   De server beslist wie je ziet (zie lib/map20.js); hier staat alleen het scherm. Standaard is "Bepaalde mensen" zonder iemand aangezet, dus niemand ziet iets. */
const MAP_MODES = [
  { id: 'everyone', t: 'Al mijn vrienden', d: 'Iedereen met wie je bevriend bent, ook vrienden die je later toevoegt.' },
  { id: 'list', t: 'Een lijst', d: 'Alleen vrienden op de lijsten die jij aanzet, zoals Beste vrienden of Familie.' },
  { id: 'people', t: 'Bepaalde mensen', d: 'Alleen de vrienden die jij hieronder per persoon aanzet.' },
  { id: 'nobody', t: 'Niemand (spookmodus)', d: 'Niemand ziet je positie. Jij ziet vrienden die hun positie met jou delen nog wel.' }
];
const MAP_PRESETS = ['Beste vrienden', 'Familie'];
const mapMode = () => (MAP.ov && MAP.ov.audience && MAP.ov.audience.mode) || (MAP.st && MAP.st.mode) || 'people';
/* Ziet deze vriend jouw positie volgens de gekozen modus? (voor het scherm; de server doet de echte controle) */
function mapSees(f) {
  const a = MAP.ov && MAP.ov.audience; if (!a) return !!f.allowed;
  return a.mode === 'everyone' ? true : a.mode === 'nobody' ? false : a.mode === 'list' ? a.lists.some(l => l.active && l.members.includes(f.uid)) : !!f.allowed;
}
async function mapAud(action, extra) {   // een keuze over met wie je deelt naar de server; geeft het antwoord terug (of null bij een fout)
  if (MAP.audBusy) return null;
  MAP.audBusy = true; mapPaint();
  let res = null;
  try { res = await pbCall('/api/map-me', Object.assign({ action }, extra || {})); }
  catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  MAP.audBusy = false;
  if (res && Array.isArray(res.lists) && MAP.ov) { MAP.ov.audience = { mode: res.mode, lists: res.lists, precision_default: res.precision_default || 'exact', precs: res.precs || {} }; if (MAP.st) MAP.st.mode = res.mode; }
  mapPaint();
  if (res) mapOvLoad();   // opnieuw ophalen wie jou ziet en wiens positie je ziet
  return res;
}
async function mapSetMode(mode) {
  if (MAP.audBusy || mode === mapMode()) return;
  if (mode === 'everyone') {
    const n = MAP.ov ? MAP.ov.friends.length : 0;
    if (!confirm((n ? `Al je ${n} vrienden` : 'Al je vrienden') + ' kunnen je positie zien zolang je hem deelt, ook vrienden die je later toevoegt. Doorgaan?')) { mapPaint(); return; }
  }
  const res = await mapAud('mode', { mode });
  if (res) { MAP.edit = null; toast(mode === 'nobody' ? 'Spookmodus aan: niemand ziet je positie.' : 'Je deelt nu met: ' + MAP_MODES.find(m => m.id === mode).t.toLowerCase() + '.'); }
}
function mapEditList(l, preset) {
  MAP.edit = l ? { id: l.id, name: l.name, members: new Set(l.members), active: l.active } : { id: null, name: preset || '', members: new Set(), active: true };
  MAP.focusFk = 'ed-name'; mapPaint();
}
const mapFriendRows = () => (MAP.ov ? MAP.ov.friends.slice() : []).sort((a, b) => (b.position ? 1 : 0) - (a.position ? 1 : 0) || mapName(a.uid).localeCompare(mapName(b.uid), 'nl'));
function mapListEditor(aud) {
  const E = MAP.edit, fr = mapFriendRows().sort((a, b) => mapName(a.uid).localeCompare(mapName(b.uid), 'nl'));
  const name = h('input', { class: 'inp', type: 'text', maxlength: 30, value: E.name, placeholder: 'Naam van de lijst', autocomplete: 'off', 'aria-label': 'Naam van de lijst', 'data-fk': 'ed-name' });
  name.addEventListener('input', () => { E.name = name.value; });
  const act = h('input', { type: 'checkbox', 'data-fk': 'ed-active' }); act.checked = !!E.active; act.addEventListener('change', () => { E.active = act.checked; });
  const rows = fr.map(f => {
    const cb = h('input', { type: 'checkbox', 'data-fk': 'ed-m-' + f.uid, 'aria-label': mapName(f.uid) + ' op de lijst' }); cb.checked = E.members.has(f.uid);
    cb.addEventListener('change', () => { cb.checked ? E.members.add(f.uid) : E.members.delete(f.uid); });
    return h('label', { class: 'map-mode map-ed-m' }, cb, avatar(f.uid, mapName(f.uid), 28, true, true), h('span', { class: 'item-text' }, h('b', { text: mapName(f.uid) })));
  });
  return h('div', { class: 'map-ed' },
    h('b', { text: E.id ? 'Lijst bewerken' : 'Nieuwe lijst' }),
    name,
    h('label', { class: 'map-mode' }, act, h('span', { class: 'item-text' }, h('b', { text: 'Deze lijst mag mijn locatie zien' }), h('small', { text: 'Uit: de lijst bestaat, maar niemand erop ziet je positie.' }))),
    h('small', { class: 'qst-inv-n', text: 'Wie staat op deze lijst?' }),
    rows.length ? h('div', { class: 'map-frs' }, rows) : h('p', { class: 'hint', text: 'Je hebt nog geen vrienden om op een lijst te zetten.' }),
    h('div', { class: 'map-acts' },
      h('button', { class: 'glow sm', type: 'button', disabled: MAP.audBusy, text: 'Opslaan', onclick: async () => {
        if (!E.name.trim()) { toast('Geef de lijst een naam.'); MAP.focusFk = 'ed-name'; mapPaint(); return; }
        const res = await mapAud('list-save', { id: E.id || undefined, name: E.name, members: [...E.members], active: E.active });
        if (res) { MAP.edit = null; mapPaint(); toast('Lijst "' + res.saved.name + '" opgeslagen.'); }
      } }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { MAP.edit = null; mapPaint(); } })));
}
function mapListSection(aud) {
  if (MAP.edit) return mapListEditor(aud);
  const lists = aud.lists;
  const rows = lists.map(l => {
    const cb = h('input', { type: 'checkbox', disabled: MAP.audBusy, 'data-fk': 'la-' + l.id, 'aria-label': 'Laat de lijst ' + l.name + ' mijn locatie zien' }); cb.checked = !!l.active;
    cb.addEventListener('change', () => mapAud('list-active', { id: l.id, active: cb.checked }));
    const n = l.members.length;
    return h('div', { class: 'map-ls' },
      h('label', { class: 'map-mode map-ls-main' }, cb, h('span', { class: 'item-text' }, h('b', { text: l.name }), h('small', { text: (n === 1 ? '1 vriend' : n + ' vrienden') + (l.active ? ' · mag je positie zien' : ' · staat uit') }))),
      n ? mapPrecSelect('lp-' + l.id, 'Hoe precies de leden van ' + l.name + ' je zien', '', [{ v: '', t: 'Nauwkeurigheid voor de leden…' }, { v: 'default', t: 'Standaard (' + mapPrecShort(mapPrecDef()) + ')' }, ...MAP_PRECS.map(x => ({ v: x.id, t: x.t }))], v => mapSetPrecList(l, v)) : null,
      h('div', { class: 'map-acts' },
        h('button', { class: 'ghost sm', type: 'button', disabled: MAP.audBusy, text: 'Bewerk', 'aria-label': 'Lijst ' + l.name + ' bewerken', onclick: () => mapEditList(l) }),
        h('button', { class: 'ghost sm danger', type: 'button', disabled: MAP.audBusy, text: 'Wis', 'aria-label': 'Lijst ' + l.name + ' wissen', onclick: async () => {
          if (!confirm('De lijst "' + l.name + '" wissen? De vrienden zelf blijven gewoon je vrienden.')) return;
          if (await mapAud('list-delete', { id: l.id })) toast('Lijst gewist.');
        } })));
  });
  const full = lists.length >= 10;
  const presets = MAP_PRESETS.filter(n => !lists.some(l => l.name.toLowerCase() === n.toLowerCase()));
  const anyOn = lists.some(l => l.active && l.members.length);
  return h('div', { class: 'map-lists' },
    h('b', { text: 'Jouw lijsten' }),
    rows.length ? h('div', { class: 'map-frs' }, rows) : h('p', { class: 'hint', text: 'Je hebt nog geen lijsten. Maak er een en kies wie erop staat.' }),
    !anyOn ? h('p', { class: 'hint', text: 'Zolang geen enkele aangezette lijst iemand bevat, ziet niemand je positie.' }) : null,
    full ? h('p', { class: 'hint', text: 'Je hebt het maximum van 10 lijsten bereikt.' })
      : h('div', { class: 'map-acts' },
          h('button', { class: 'glow sm', type: 'button', disabled: MAP.audBusy, text: 'Nieuwe lijst', onclick: () => mapEditList(null) }),
          ...presets.map(n => h('button', { class: 'ghost sm', type: 'button', disabled: MAP.audBusy, text: '+ ' + n, onclick: () => mapEditList(null, n) }))));
}
function mapPeopleSection() {
  const fr = mapFriendRows(), now = Date.now();
  const rows = fr.map(f => {
    const live = f.position && f.position.expires_at > now;
    const cb = h('input', { type: 'checkbox', 'data-allow': f.uid, disabled: !!MAP.allowBusy[f.uid], 'aria-label': 'Laat ' + mapName(f.uid) + ' mijn locatie zien' });
    cb.checked = !!f.allowed;
    cb.addEventListener('change', () => mapAllow(f.uid, cb.checked));
    return h('div', { class: 'map-fr' },
      h('button', { class: 'map-fr-who', type: 'button', disabled: !live, onclick: () => mapSelect(f.uid) },
        avatar(f.uid, mapName(f.uid), 36, true, true),
        h('span', { class: 'map-fr-t' }, h('b', { text: mapName(f.uid) }),
          h('small', { text: live ? mapAgo(f.position.ts) + ' · ' + (typeof f.position.place === 'string' && f.position.place ? 'bij ' + f.position.place : mapPosNote(f.position.precision, f.position.accuracy)) + (mapExtraText(f.position.extras) ? ' · ' + mapExtraText(f.position.extras) : '') : f.shares_me ? 'Deelt nu geen positie' : 'Deelt niet met jou' }))),
      h('label', { class: 'up-check rs-opt map-fr-sw' }, cb, h('span', { class: 'item-text' }, h('small', { text: f.allowed ? 'Ziet jou' : 'Ziet jou niet' }))));
  });
  return !fr.length ? h('p', { class: 'hint', text: 'Je hebt nog geen vrienden. Voeg vrienden toe via het tabblad Vrienden.' })
    : h('div', { class: 'map-people' }, h('b', { text: 'Per persoon' }), h('div', { class: 'map-frs' }, rows));
}
/* Stap 4 (rest): nauwkeurigheid per persoon en "Stop alles nu".
   Hoe precies een vriend je ziet: exact, ongeveer (~1 km) of alleen de stad (~10 km). Per persoon, per lijst in één keer, of als standaard voor iedereen zonder eigen keuze.
   De SERVER maakt de positie grover voordat hij naar de vriend gaat (zie lib/map20.js): de exacte plek wordt nooit verstuurd naar iemand met een grovere keuze. Hier staat alleen het scherm.
   "Stop alles nu" is de noodknop: positie wissen, automatisch verversen uit en spookmodus aan. Toestemming, lijsten en keuzes blijven bewaard. */
const MAP_PRECS = [
  { id: 'exact', t: 'Exact', s: 'exact', d: 'Precies waar je bent.' },
  { id: 'approx', t: 'Ongeveer (~1 km)', s: 'ongeveer', d: 'Een gebied van ongeveer 1 km: niet je straat of huis.' },
  { id: 'city', t: 'Alleen de stad (~10 km)', s: 'alleen de stad', d: 'Een groot gebied van ongeveer 10 km.' }
];
const mapAudInfo = () => (MAP.ov && MAP.ov.audience) || { mode: 'people', lists: [], precision_default: 'exact', precs: {} };
const mapPrecDef = () => { const d = mapAudInfo().precision_default; return d === undefined ? 'exact' : MAP_PRECS.some(x => x.id === d) ? d : 'city'; };   // een server zonder deze stap geeft alles exact; een onbekende waarde telt als de grofste (zoals op de server)
const mapPrecOwn = uid => { const p = mapAudInfo().precs || {}; return Object.prototype.hasOwnProperty.call(p, uid) ? p[uid] : null; };
const mapPrecOf = uid => mapPrecOwn(uid) || mapPrecDef();
const mapPrecShort = id => (MAP_PRECS.find(x => x.id === id) || MAP_PRECS[2]).s;
const mapPosNote = (prec, acc) => prec === 'approx' ? 'ongeveer-positie (~1 km)' : prec === 'city' ? 'alleen de stad (~10 km)' : 'ongeveer ' + mapDist(acc);
function mapPrecSelect(fk, label, value, opts, onPick) {
  const sel = h('select', { class: 'inp map-psel', 'data-fk': fk, 'aria-label': label },   // niet uitgeschakeld tijdens het opslaan: dan blijft de focus (toetsenbord) staan; een tweede keuze tijdens het opslaan wordt door mapAud genegeerd
    ...opts.map(o => h('option', { value: o.v, text: o.t })));
  sel.value = value;
  sel.addEventListener('change', () => onPick(sel.value, sel));
  return sel;
}
async function mapSetPrec(uid, v) {
  if (v === (mapPrecOwn(uid) || 'default')) return;   // niets veranderd
  const res = await mapAud('prec', { uid, precision: v });
  if (res) toast(mapName(uid) + ' ziet je nu ' + (v === 'default' ? 'volgens de standaard (' + mapPrecShort(mapPrecDef()) + ')' : mapPrecShort(v)) + '.');
}
async function mapSetPrecDef(v) {
  if (v === mapPrecDef()) return;
  if (v === 'exact' && !confirm('Alle vrienden zonder eigen keuze zien je dan exact. Doorgaan?')) { mapPaint(); return; }
  const res = await mapAud('prec-default', { precision: v });
  if (res) toast('Standaard: vrienden zonder eigen keuze zien je ' + mapPrecShort(v) + '.');
}
async function mapSetPrecList(l, v) {
  if (!v) return;
  const n = l.members.length;
  if (v === 'exact' && !confirm('De ' + (n === 1 ? 'vriend' : n + ' vrienden') + ' op de lijst "' + l.name + '" zien je dan exact. Doorgaan?')) { mapPaint(); return; }
  const res = await mapAud('prec-list', { id: l.id, precision: v });
  if (res) toast((res.applied === 1 ? '1 vriend' : res.applied + ' vrienden') + ' van "' + l.name + '": ' + (v === 'default' ? 'volgens de standaard' : mapPrecShort(v)) + '.');
}
/* Het blok "Hoe precies": de standaard en per persoon wie je nu ziet. */
function mapPrecSection() {
  if (mapAudInfo().precision_default === undefined) return h('div', { class: 'map-prec' }, h('b', { text: 'Hoe precies' }), h('p', { class: 'map-err', role: 'alert', text: 'De server kent nog geen nauwkeurigheid per persoon: vrienden zien je nu exact. Werk eerst PocketBase bij (zie de LEESMIJ).' }));   // nieuwe site, oude server
  const aud = mapAudInfo(), fr = mapFriendRows().filter(mapSees).sort((a, b) => mapName(a.uid).localeCompare(mapName(b.uid), 'nl'));
  const def = mapPrecDef();
  const rows = fr.map(f => {
    const own = mapPrecOwn(f.uid);
    const sel = mapPrecSelect('pr-' + f.uid, 'Hoe precies ' + mapName(f.uid) + ' je ziet', own || 'default',
      [{ v: 'default', t: 'Standaard (' + mapPrecShort(def) + ')' }, ...MAP_PRECS.map(x => ({ v: x.id, t: x.t }))], v => mapSetPrec(f.uid, v));
    return h('div', { class: 'map-fr map-pr-row' },
      h('div', { class: 'map-fr-who' }, avatar(f.uid, mapName(f.uid), 32, true, true), h('span', { class: 'map-fr-t' }, h('b', { text: mapName(f.uid) }), h('small', { text: 'Ziet je ' + mapPrecShort(mapPrecOf(f.uid)) }))),
      sel);
  });
  return h('div', { class: 'map-prec' },
    h('b', { text: 'Hoe precies' }),
    h('p', { class: 'cl-d', text: 'Kies hoe precies een vriend je ziet. Bij ongeveer of alleen de stad krijgt hij een groter gebied te zien; je exacte plek wordt dan niet eens naar hem gestuurd.' }),
    h('div', { class: 'map-pr-def' },
      h('div', { class: 'item-text' }, h('b', { text: 'Standaard voor al je vrienden' }), h('small', { text: MAP_PRECS.find(x => x.id === def).d })),
      mapPrecSelect('pr-def', 'Standaard nauwkeurigheid voor al je vrienden', def, MAP_PRECS.map(x => ({ v: x.id, t: x.t })), mapSetPrecDef)),
    rows.length ? h('div', { class: 'map-frs' }, h('small', { class: 'qst-inv-n', text: 'Per persoon (alleen vrienden die je nu zien)' }), ...rows)
      : h('p', { class: 'hint', text: 'Zodra iemand je positie mag zien, kun je hier voor hem een eigen nauwkeurigheid kiezen.' }));
}
/* "Stop alles nu": werkt altijd, ook als er iets anders bezig is. Eerst lokaal stoppen (ook zonder verbinding), dan de server. */
async function mapPause() {
  if (MAP.pausing) return;
  MAP.pausing = true; MAP.stopGen++;
  mapRefSave({ every: 0, open: false }); mapRefArm();   // lokaal meteen uit, ook als de server niet bereikbaar is
  mapPaint();
  let res = null;
  try { res = await pbCall('/api/map-me', { action: 'pause', dev: deviceId() }); }
  catch (e) { toast((e?.message || 'Dat lukte niet.') + ' Druk nog een keer op "Stop alles nu".'); }
  MAP.pausing = false;
  if (res) {
    MAP.st = res; MAP.err = ''; MAP.sel = ''; MAP.edit = null;
    if (MAP.ov) { MAP.ov.me = null; if (MAP.ov.audience) MAP.ov.audience.mode = 'nobody'; }
    toast('Gestopt. Je positie is gewist en niemand ziet je. Kies bij Delen later weer met wie je wilt delen.');
  }
  mapPaint();
  if (res) mapOvLoad();
}
function mapFriendsPanel(st, sub) {
  const head = h('b', { class: 'qst-t', text: sub === 'lists' ? 'Jouw lijsten' : sub === 'prec' ? 'Hoe precies' : 'Wie mag jouw locatie zien' });
  if (!MAP.ov) return h('div', { class: 'panel map-pnl' }, head, h('p', { class: 'hint', text: MAP.ovErr || 'Laden…' }));
  const aud = MAP.ov.audience || { mode: 'people', lists: [] }, mode = aud.mode, fr = MAP.ov.friends;
  if (sub === 'lists') return h('div', { class: 'panel map-pnl' },
    mode !== 'list' && !MAP.edit ? h('p', { class: 'hint', text: 'Je lijsten tellen pas mee als je bij Wie kiest voor "Een lijst". Je kunt ze hier alvast maken.' }) : null,
    mapListSection(aud));
  if (sub === 'prec') return h('div', { class: 'panel map-pnl' },
    mode === 'nobody' ? h('p', { class: 'hint', text: 'Je staat in spookmodus: niemand ziet je. Kies bij Wie met wie je deelt; daarna kies je hier hoe precies.' })
      : !fr.length ? h('p', { class: 'hint', text: 'Je hebt nog geen vrienden. Voeg vrienden toe via het tabblad Vrienden.' })
      : mapPrecSection());
  const radios = MAP_MODES.map(m => {
    const r = h('input', { type: 'radio', name: 'map-mode', value: m.id, disabled: MAP.audBusy, 'data-fk': 'mode-' + m.id });
    r.checked = mode === m.id;
    r.addEventListener('change', () => mapSetMode(m.id));
    return h('label', { class: 'map-mode' + (mode === m.id ? ' on' : '') }, r, h('span', { class: 'item-text' }, h('b', { text: m.t }), h('small', { text: m.d })));
  });
  const n = fr.filter(mapSees).length;
  const sum = !fr.length ? '' : mode === 'nobody' ? 'Spookmodus: niemand ziet je positie.' : n ? (n === 1 ? '1 van je ' + fr.length + ' vrienden' : n + ' van je ' + fr.length + ' vrienden') + ' kan je positie zien zolang je hem deelt.' : 'Op dit moment ziet niemand je positie.';
  const lOn = aud.lists.filter(l => l.active).length;
  const body = mode === 'list' ? h('div', { class: 'map-acts map-go' }, h('p', { class: 'hint', text: lOn ? (lOn === 1 ? '1 lijst staat aan.' : lOn + ' lijsten staan aan.') + ' Lijsten maken en aanzetten doe je bij Lijsten.' : 'Er staat nog geen lijst aan. Maak er een of zet er een aan bij Lijsten.' }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Naar Lijsten', onclick: () => mapGoSub('lists') }))
    : mode === 'people' ? mapPeopleSection()
    : mode === 'everyone' ? h('p', { class: 'hint', text: 'Al je vrienden zien je positie, ook nieuwe vrienden. Wil je dat niet meer, kies dan een andere optie hierboven.' })
    : h('p', { class: 'hint', text: 'Je positie is voor niemand zichtbaar. Je lijsten en aangezette personen blijven bewaard en werken weer als je een andere optie kiest.' });
  return h('div', { class: 'panel map-pnl' }, head,
    h('p', { class: 'cl-d', text: 'Alleen vrienden kunnen je positie zien, en alleen zolang je hem gedeeld hebt en hij niet verlopen is. Een wijziging werkt meteen.' }),
    h('div', { class: 'map-stop' },
      h('button', { class: 'glow sm danger', type: 'button', disabled: MAP.pausing, 'data-fk': 'stop-now', text: MAP.pausing ? 'Bezig met stoppen…' : 'Stop alles nu', onclick: mapPause }),
      h('small', { text: 'Wist je positie, zet automatisch verversen uit en zet spookmodus aan. Je lijsten en keuzes blijven bewaard.' })),
    h('div', { class: 'map-modes', role: 'radiogroup', 'aria-label': 'Met wie deel je je locatie' }, radios),
    sum ? h('p', { class: 'cl-d map-sum', text: sum }) : null,
    body);
}
/* Stap 6: plaatsen. Eigen plaatsen met een straal (Thuis, School, Werk). Ben je daar, dan zie je de plaatsnaam in plaats van coordinaten.
   - Een plaats is privé: alleen jij ziet hem, met een cirkel op je eigen kaart. Deel je een plaats, dan krijgt een vriend alleen de NAAM,
     alleen als je daar nu bent en alleen als hij je exact ziet. De server beslist dat (zie lib/map20.js); hier staat alleen het scherm.
   - Een plek kies je met je huidige locatie (die wordt daarbij niet gedeeld) of door de kaart onder een richtkruis te schuiven. */
const MAP_PL_PRESETS = ['Thuis', 'School', 'Werk'];
const MAP_PL_RADII = [50, 100, 200, 500, 1000, 2000];
const mapHere = () => { const p = MAP.st && MAP.st.position; if (p && p.place !== undefined) return p.place || null; return (MAP.ov && MAP.ov.here) || null; };   // de plaats waar jij nu bent (of null)
const mapPlaces = () => (MAP.ov && Array.isArray(MAP.ov.places) ? MAP.ov.places : []);
async function mapPlaceAct(action, extra) {   // een keuze over je plaatsen naar de server; geeft het antwoord terug (of null bij een fout)
  if (MAP.plBusy) return null;
  MAP.plBusy = true; mapPaint();
  let res = null;
  try { res = await pbCall('/api/map-me', Object.assign({ action }, extra || {})); }
  catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  MAP.plBusy = false;
  if (res && Array.isArray(res.places) && MAP.ov) {
    MAP.ov.places = res.places; MAP.ov.here = res.here || null;
    if (MAP.st && MAP.st.position) MAP.st.position.place = res.here || null;
  }
  mapPaint();
  if (res) mapOvLoad();
  return res;
}
function mapEditPlace(pl, preset) {
  MAP.plErr = ''; MAP.pick = false; mapSetSub('places', pl ? 'list' : 'new');
  MAP.plEdit = pl ? { id: pl.id, name: pl.name, lat: pl.lat, lng: pl.lng, radius: pl.radius, shared: !!pl.shared, acc: null }
    : { id: null, name: preset || '', lat: null, lng: null, radius: preset === 'Thuis' ? 100 : 200, shared: false, acc: null };
  if (pl) mapShowPlace(pl, true);
  MAP.focusFk = 'pl-name'; mapPaint();
}
function mapShowPlace(pl, keepPanel) {
  if (!MAP.gm || pl.lat == null) return;
  MAP.gm.setView(pl.lat, pl.lng, MAP.gm.zoomFor(pl.lat, pl.radius));
  if (!keepPanel && matchMedia('(max-width: 800px)').matches) { MAP.panel = null; mapPaint(); }   // telefoon: zijbalk dicht, dan zie je de plaats
}
async function mapPlaceFromHere() {   // je huidige locatie als midden van de plaats; dit deelt je locatie NIET
  const E = MAP.plEdit; if (!E || MAP.plGeo) return;
  MAP.plErr = '';
  if (!navigator.geolocation || window.isSecureContext === false) { MAP.plErr = 'Deze browser kan je locatie hier niet bepalen (daarvoor is een beveiligde https-verbinding nodig). Kies de plek op de kaart.'; mapPaint(); return; }
  MAP.plGeo = true; mapPaint();
  let pos = null;
  try { pos = await mapGetFix(30000); } catch (e) { MAP.plErr = mapGeoErr(e); }
  MAP.plGeo = false;
  if (pos && MAP.plEdit === E) {
    const c = pos.coords;
    E.lat = Math.round(c.latitude * 1e5) / 1e5; E.lng = Math.round(c.longitude * 1e5) / 1e5; E.acc = c.accuracy;
    if (c.accuracy > 500) MAP.plErr = 'Je locatie is maar ongeveer ' + mapDist(c.accuracy) + ' nauwkeurig. Controleer de cirkel op de kaart, of kies de plek op de kaart.';
    mapShowPlace(E, true);
  }
  mapPaint();
}
function mapPickStart() {
  const E = MAP.plEdit; if (!E || !MAP.gm) return;
  const mine = MAP.st && MAP.st.position && MAP.st.position.expires_at > Date.now() ? MAP.st.position : null;
  const c = E.lat != null ? E : mine;
  if (c) MAP.gm.setView(c.lat, c.lng, MAP.gm.zoomFor(c.lat, E.radius));
  else { const st = MAP.gm.state(); if (st.z < 12) MAP.gm.setView(st.lat, st.lng, 12); }
  MAP.pick = true; MAP.panel = null; mapPaint();
  MAP.gm.el.focus({ preventScroll: true });   // met de pijltjestoetsen kun je de kaart ook verschuiven
}
function mapPickDone(take) {
  const E = MAP.plEdit;
  if (take && E && MAP.gm) { const st = MAP.gm.state(); E.lat = Math.round(st.lat * 1e5) / 1e5; E.lng = Math.round(st.lng * 1e5) / 1e5; E.acc = null; MAP.plErr = ''; }
  MAP.pick = false; MAP.panel = 'places'; MAP.focusFk = take ? 'pl-save' : 'pl-pick'; mapPaint();
}
function mapPickCard() {
  const E = MAP.plEdit; if (!E) return null;
  return h('div', { class: 'panel map-sel map-pick', role: 'dialog', 'aria-label': 'Plek kiezen' },
    h('div', { class: 'map-sel-t' }, h('b', { text: 'Waar is ' + (E.name.trim() || 'de plaats') + '?' }),
      h('small', { text: 'Schuif de kaart tot het kruisje op de goede plek staat. De cirkel is de straal (' + mapDist(E.radius) + ').' })),
    h('div', { class: 'map-acts' },
      h('button', { class: 'glow sm', type: 'button', text: 'Hier', onclick: () => mapPickDone(true) }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => mapPickDone(false) })));
}
async function mapPlaceShare(pl, on) {
  const nf = mapFollowersOf(pl.id).length;
  if (!on && nf && !confirm(nf === 1 ? 'Er volgt iemand deze plaats. Die krijgt dan geen meldingen meer, en moet het opnieuw vragen als je de naam later weer deelt. Doorgaan?' : nf + ' mensen volgen deze plaats. Zij krijgen dan geen meldingen meer, en moeten het opnieuw vragen als je de naam later weer deelt. Doorgaan?')) { mapPaint(); return; }
  if (on && !confirm('Vrienden die je exact zien, zien dan "bij ' + pl.name + '" als je daar bent. De plek zelf en de straal zien ze niet. Doorgaan?')) { mapPaint(); return; }
  const res = await mapPlaceAct('place-share', { id: pl.id, shared: on });
  if (res) toast(on ? 'De naam "' + pl.name + '" wordt nu gedeeld met vrienden die je exact zien.' : '"' + pl.name + '" is weer privé.');
}
function mapPlaceEditor() {
  const E = MAP.plEdit, busy = MAP.plBusy || MAP.plGeo;
  const name = h('input', { class: 'inp', type: 'text', maxlength: 30, value: E.name, placeholder: 'Naam, bijvoorbeeld Thuis', autocomplete: 'off', 'aria-label': 'Naam van de plaats', 'data-fk': 'pl-name' });
  name.addEventListener('input', () => { E.name = name.value; });
  const radii = MAP_PL_RADII.includes(E.radius) ? MAP_PL_RADII : [...MAP_PL_RADII, E.radius].sort((a, b) => a - b);
  const rad = mapPrecSelect('pl-r', 'Straal van de plaats', String(E.radius), radii.map(m => ({ v: String(m), t: mapDist(m) })), v => { E.radius = Number(v); mapPaint(); });
  const sh = h('input', { type: 'checkbox', 'data-fk': 'pl-shared' }); sh.checked = !!E.shared; sh.addEventListener('change', () => { E.shared = sh.checked; });
  const where = E.lat == null ? 'Nog niet gekozen.' : 'Gekozen: zie de cirkel op de kaart.' + (E.acc ? ' (Je locatie van zojuist, ongeveer ' + mapDist(E.acc) + ' nauwkeurig.)' : '');
  return h('div', { class: 'map-ed' },
    h('b', { text: E.id ? 'Plaats aanpassen' : 'Nieuwe plaats' }),
    name,
    h('small', { class: 'qst-inv-n', text: 'Waar is het?' }),
    h('p', { class: 'cl-d', text: where }),
    h('div', { class: 'map-acts' },
      h('button', { class: 'ghost sm', type: 'button', disabled: busy, 'data-fk': 'pl-here', text: MAP.plGeo ? 'Locatie bepalen…' : 'Mijn huidige locatie', onclick: mapPlaceFromHere }),
      h('button', { class: 'ghost sm', type: 'button', disabled: busy, 'data-fk': 'pl-pick', text: 'Kies op de kaart', onclick: mapPickStart })),
    h('p', { class: 'hint', text: 'Je huidige locatie gebruiken deelt je locatie niet; hij wordt alleen het midden van deze plaats.' }),
    h('div', { class: 'map-pr-def' }, h('div', { class: 'item-text' }, h('b', { text: 'Straal' }), h('small', { text: 'Binnen deze afstand van het midden ben je "bij ' + (E.name.trim() || 'de plaats') + '".' })), rad),
    h('label', { class: 'map-mode' }, sh, h('span', { class: 'item-text' }, h('b', { text: 'Deel de naam met vrienden die je exact zien' }), h('small', { text: 'Uit: alleen jij ziet deze plaats. Aan: zij zien "bij ' + (E.name.trim() || 'deze plaats') + '" als je daar bent, niet de plek of de straal.' }))),
    MAP.plErr ? h('p', { class: 'map-err', role: 'alert', text: MAP.plErr }) : null,
    MAP.plErr ? mapDeskFix() : null,
    h('div', { class: 'map-acts' },
      h('button', { class: 'glow sm', type: 'button', disabled: busy, 'data-fk': 'pl-save', text: 'Opslaan', onclick: async () => {
        if (!E.name.trim()) { toast('Geef de plaats een naam.'); MAP.focusFk = 'pl-name'; mapPaint(); return; }
        if (E.lat == null) { toast('Kies eerst waar de plaats is.'); MAP.focusFk = 'pl-pick'; mapPaint(); return; }
        if (E.shared && !(E.id && (mapPlaces().find(p => p.id === E.id) || {}).shared) && !confirm('Vrienden die je exact zien, zien dan "bij ' + E.name.trim() + '" als je daar bent. Doorgaan?')) return;
        const res = await mapPlaceAct('place-save', { id: E.id || undefined, name: E.name, lat: E.lat, lng: E.lng, radius: E.radius, shared: !!E.shared });
        if (res && MAP.plEdit === E) { MAP.plEdit = null; MAP.plErr = ''; mapPaint(); toast('Plaats "' + res.saved.name + '" opgeslagen.'); }
      } }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { MAP.plEdit = null; MAP.plErr = ''; MAP.pick = false; mapPaint(); } })));
}
function mapPlacesPanel(sub) {
  const head = h('b', { class: 'qst-t', text: sub === 'new' ? 'Nieuwe plaats' : 'Jouw plaatsen' });
  if (!MAP.ov) return h('div', { class: 'panel map-pnl' }, head, h('p', { class: 'hint', text: MAP.ovErr || 'Laden…' }));
  if (!Array.isArray(MAP.ov.places)) return h('div', { class: 'panel map-pnl' }, head, h('p', { class: 'map-err', role: 'alert', text: 'De server kent nog geen plaatsen. Werk eerst PocketBase bij (zie de LEESMIJ).' }));   // nieuwe site, oude server
  if (MAP.plEdit) return h('div', { class: 'panel map-pnl' }, mapPlaceEditor());
  const places = mapPlaces(), here = mapHere(), max = MAP.ov.max_places || 20;
  const rows = places.map(pl => {
    const cb = h('input', { type: 'checkbox', disabled: MAP.plBusy, 'data-fk': 'ps-' + pl.id, 'aria-label': 'Deel de naam ' + pl.name + ' met vrienden die je exact zien' }); cb.checked = !!pl.shared;
    cb.addEventListener('change', () => mapPlaceShare(pl, cb.checked));
    return h('div', { class: 'map-ls map-pl' },
      h('div', { class: 'item-text' }, h('b', { text: pl.name + (here && here.id === pl.id ? ' · je bent hier' : '') }), h('small', { text: 'Straal ' + mapDist(pl.radius) + ' · ' + (pl.shared ? 'naam gedeeld' : 'privé') + (mapFollowersOf(pl.id).length ? ' · ' + mapFollowersOf(pl.id).length + (mapFollowersOf(pl.id).length === 1 ? ' volger' : ' volgers') : '') })),
      h('label', { class: 'map-mode map-pl-sh' }, cb, h('span', { class: 'item-text' }, h('small', { text: 'Naam delen met vrienden die je exact zien' }))),
      h('div', { class: 'map-acts' },
        h('button', { class: 'ghost sm', type: 'button', text: 'Toon', 'aria-label': 'Toon ' + pl.name + ' op de kaart', onclick: () => mapShowPlace(pl) }),
        h('button', { class: 'ghost sm', type: 'button', disabled: MAP.plBusy, text: 'Bewerk', 'aria-label': pl.name + ' bewerken', onclick: () => mapEditPlace(pl) }),
        h('button', { class: 'ghost sm danger', type: 'button', disabled: MAP.plBusy, text: 'Wis', 'aria-label': pl.name + ' wissen', onclick: async () => {
          if (!confirm('De plaats "' + pl.name + '" wissen?' + (mapFollowersOf(pl.id).length ? ' Wie hem volgt, krijgt dan geen meldingen meer.' : ''))) return;
          if (await mapPlaceAct('place-delete', { id: pl.id })) toast('Plaats gewist.');
        } })));
  });
  const presets = MAP_PL_PRESETS.filter(n => !places.some(p => p.name.toLowerCase() === n.toLowerCase()));
  if (sub === 'new') return h('div', { class: 'panel map-pnl' }, head,
    h('p', { class: 'cl-d', text: 'Sla een plek op zoals Thuis, School of Werk, met een straal. Ben je daar, dan zie je de naam in plaats van coördinaten.' }),
    places.length >= max ? h('p', { class: 'hint', text: 'Je hebt het maximum van ' + max + ' plaatsen bereikt. Wis er eerst een bij Mijn plaatsen.' })
      : h('div', { class: 'map-acts' },
          h('button', { class: 'glow sm', type: 'button', disabled: MAP.plBusy, text: 'Nieuwe plaats', onclick: () => mapEditPlace(null) }),
          ...presets.map(n => h('button', { class: 'ghost sm', type: 'button', disabled: MAP.plBusy, text: '+ ' + n, onclick: () => mapEditPlace(null, n) }))),
    h('p', { class: 'hint', text: 'Plaatsen zijn privé: alleen jij ziet ze. Deel je de naam, dan zien alleen vrienden die je exact zien "bij Thuis", en alleen als je daar nu bent. Wie je ongeveer of alleen de stad ziet, krijgt de naam niet: dat zou preciezer zijn dan je koos.' }));
  return h('div', { class: 'panel map-pnl' }, head,
    here ? h('p', { class: 'cl-d map-sum', text: 'Je bent nu bij ' + here.name + '.' }) : null,
    rows.length ? h('div', { class: 'map-frs' }, rows) : h('div', { class: 'map-acts map-go' }, h('p', { class: 'hint', text: 'Je hebt nog geen plaatsen.' }),
      h('button', { class: 'ghost sm', type: 'button', text: 'Maak er een', onclick: () => mapGoSub('new') })));
}
/* Stap 7: aankomst- en vertrekmeldingen. "Meld me als Sam bij Thuis aankomt of vertrekt."
   - Jij vraagt het, Sam staat het toe (of niet). Sam ziet altijd wie hem volgt en bij welke plaats, en jullie kunnen het allebei stoppen.
   - Je kiest uit de plaatsen die Sam deelt, en alleen als Sam jou exact laat zien. Je krijgt alleen de NAAM, nooit de plek.
   - De server beslist wanneer iemand aankomt of vertrekt (met een marge op de rand en minstens 10 minuten tussen twee meldingen) en maakt de melding.
     De app van wie zich verplaatst vraagt daarna de Worker om de push (type inbox, de bestaande pushlaag); zie lib/map20.js. */
const mapWatches = () => (MAP.ov && MAP.ov.watches) || null;
const mapWatchReqs = () => { const w = mapWatches(); return w ? w.followers.filter(x => x.status === 'pending') : []; };
const mapFollowersOf = (pid) => { const w = mapWatches(); return w ? w.followers.filter(x => x.status === 'active' && x.place && x.place.id === pid) : []; };
const mapWatchable = (uid) => { const f = MAP.ov && MAP.ov.friends.find(x => x.uid === uid); return f && Array.isArray(f.watchable) ? f.watchable.filter(n => typeof n === 'string') : []; };
function mapPushIds(ids) { if (Array.isArray(ids)) for (const nid of ids.slice(0, 20)) if (typeof nid === 'string' && nid) pushPing({ type: 'inbox', nid }); }
async function mapWatchAct(action, extra) {   // een keuze over volgen naar de server; geeft het antwoord terug (of null bij een fout)
  if (MAP.wBusy) return null;
  MAP.wBusy = true; mapPaint();
  let res = null;
  try { res = await pbCall('/api/map-me', Object.assign({ action }, extra || {})); }
  catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  MAP.wBusy = false;
  if (res && Array.isArray(res.following) && MAP.ov) MAP.ov.watches = { following: res.following, followers: res.followers, gap_ms: res.gap_ms, max: res.max };
  if (res && res.nid) mapPushIds([res.nid]);
  mapPaint();
  if (res) mapOvLoad();
  return res;
}
/* pb120: Bekijken bij een Kaart-melding. Aankomst, vertrek en "vindt het goed": de kaart openen en op die vriend inzoomen.
   Een verzoek aan jou: naar Kaart -> Meldingen -> Volgers, want daar kies je of het goed is. */
function mapOpenNotif(n) {
  if (n.type === 'place_mod') { if (!mapVisible()) { goPage('inbox'); return; } MAP.panel = null; if (S.tab === 'map') mapPaint(); else setTab('map'); return; }   // pb165: een moderator stopte je delen: naar Kaart
  if (n.type === 'place_req' || !n.by) { mapOpenAlerts(); return; }
  if (!mapVisible()) { goPage('inbox'); return; }
  MAP.focusUid = n.by; MAP.panel = null;
  if (S.tab === 'map') mapMarkers(); else setTab('map');
}
function mapOpenAlerts() {   // vanuit een melding (de bel of een melding in de app) naar Kaart -> Meldingen
  if (!mapVisible()) { goPage('inbox'); return; }
  MAP.panel = 'alerts'; mapSetSub('alerts', 'followers');
  if (S.tab === 'map') mapPaint(); else setTab('map');
}
const MAP_WHY = { hidden: 'krijgt nu niets: met wie je deelt laat hem je positie niet zien', prec: 'krijgt nu niets: hij ziet je niet exact', off: 'krijgt nu niets: Kaart staat bij hem uit', 'owner-off': 'krijgt nu niets: Kaart staat bij jou uit', unshared: 'krijgt nu niets: je deelt de naam van deze plaats niet', friend: 'krijgt nu niets: jullie zijn geen vrienden meer' };
const mapDay = (ms) => new Date(ms).toLocaleString('nl-NL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
function mapAlertsPanel(sub) {
  const head = h('b', { class: 'qst-t', text: sub === 'following' ? 'Jij volgt' : sub === 'ask' ? 'Een melding vragen' : 'Wie jou volgt' });
  if (!MAP.ov) return h('div', { class: 'panel map-pnl' }, head, h('p', { class: 'hint', text: MAP.ovErr || 'Laden…' }));
  const w = mapWatches();
  if (!w) return h('div', { class: 'panel map-pnl' }, head, h('p', { class: 'map-err', role: 'alert', text: 'De server kent deze meldingen nog niet. Werk eerst PocketBase bij (zie de LEESMIJ).' }));   // nieuwe site, oude server
  const busy = MAP.wBusy, reqs = w.followers.filter(x => x.status === 'pending'), fol = w.followers.filter(x => x.status === 'active');
  const row = (uid, title, sub, ...btns) => h('div', { class: 'map-ls map-w' },
    avatar(uid, mapName(uid), 32, true, true),
    h('div', { class: 'item-text' }, h('b', { text: title }), h('small', { text: sub })),
    h('div', { class: 'map-acts' }, ...btns));
  const btn = (text, cls, onclick, label) => h('button', { class: cls + ' sm', type: 'button', disabled: busy, text, 'aria-label': label || text, onclick });
  const out = [head];
  if (sub === 'followers') {
    out.push(h('p', { class: 'cl-d', text: 'Vrienden die een melding krijgen als jij bij een van je plaatsen aankomt of vertrekt. Dat kan alleen als jij het toestaat.' }));
    if (reqs.length) out.push(h('h4', { class: 'map-h4', text: 'Verzoeken aan jou' }), h('div', { class: 'map-frs' }, reqs.map(x => row(x.uid, mapName(x.uid), 'wil een melding als je bij ' + x.place.name + ' aankomt of vertrekt',
      btn('Toestaan', 'glow', async () => {
        if (!confirm(mapName(x.uid) + ' krijgt dan een melding als je bij ' + x.place.name + ' aankomt of vertrekt, zolang hij je exact mag zien. Hij ziet nooit waar ' + x.place.name + ' ligt. Je kunt het altijd stoppen. Toestaan?')) return;
        if (await mapWatchAct('watch-answer', { id: x.id, accept: true })) toast(mapName(x.uid) + ' volgt nu ' + x.place.name + '.');
      }, mapName(x.uid) + ' toestaan'),
      btn('Weigeren', 'ghost', async () => { if (await mapWatchAct('watch-answer', { id: x.id, accept: false })) toast('Geweigerd. ' + mapName(x.uid) + ' kan het pas over 24 uur opnieuw vragen.'); }, mapName(x.uid) + ' weigeren')))));

    if (reqs.length) out.push(h('h4', { class: 'map-h4', text: 'Volgt je al' }));
    out.push(fol.length ? h('div', { class: 'map-frs' }, fol.map(x => row(x.uid, mapName(x.uid) + ' · ' + x.place.name, x.live ? 'krijgt een melding bij aankomst en vertrek' : (MAP_WHY[x.why] || 'krijgt nu niets'),
      btn('Stoppen', 'ghost danger', async () => {
        if (!confirm(mapName(x.uid) + ' krijgt dan geen meldingen meer over ' + x.place.name + '. Hij kan het pas over 24 uur opnieuw vragen. Stoppen?')) return;
        if (await mapWatchAct('watch-stop', { id: x.id })) toast(mapName(x.uid) + ' volgt ' + x.place.name + ' niet meer.');
      }, mapName(x.uid) + ' laten stoppen met volgen van ' + x.place.name))))
      : h('p', { class: 'hint', text: 'Niemand volgt jou.' }));
  }

  if (sub === 'following') {
    out.push(h('p', { class: 'cl-d', text: 'Je krijgt een melding als deze vrienden bij hun plaats aankomen of vertrekken. Iets nieuws vragen doe je bij Vragen.' }));
    const now = Date.now();
    out.push(w.following.length ? h('div', { class: 'map-frs' }, w.following.map(x => {
      const nm = mapName(x.uid);
      const sub = x.status === 'pending' ? 'gevraagd, wacht op ' + nm
        : x.status === 'active' ? (x.live ? 'je krijgt een melding bij aankomst en vertrek' : 'even niets: ' + nm + ' laat je nu niet exact zien waar hij is')
        : 'niet toegestaan' + (x.retry_at > now ? ' · opnieuw vragen kan vanaf ' + mapDay(x.retry_at) : '');
      const lbl = x.status === 'pending' ? 'Intrekken' : x.status === 'active' ? 'Stoppen' : 'Weghalen';
      return row(x.uid, nm + ' · ' + x.place, sub, btn(lbl, 'ghost', async () => {
        if (x.status === 'active' && !confirm('Geen meldingen meer over ' + nm + ' bij ' + x.place + '?')) return;
        if (await mapWatchAct('watch-stop', { id: x.id })) toast(x.status === 'active' ? 'Je volgt ' + nm + ' bij ' + x.place + ' niet meer.' : x.status === 'pending' ? 'Verzoek ingetrokken.' : 'Weggehaald.');
      }, lbl + ': ' + nm + ' bij ' + x.place));
    })) : h('p', { class: 'hint', text: 'Je volgt nog niemand.' }));
  }

  if (sub === 'ask') {
    out.push(h('p', { class: 'cl-d', text: 'Krijg een melding als een vriend bij een van zijn plaatsen aankomt of vertrekt. Dat kan alleen als die vriend het goed vindt, en hij ziet altijd dat jij het volgt.' }));

    // een melding vragen: kies een vriend en een van zijn gedeelde plaatsen (die je nog niet volgt of vroeg)
    const taken = (uid) => w.following.filter(x => x.uid === uid).map(x => x.place);
    const cands = MAP.ov.friends.map(f => ({ uid: f.uid, places: mapWatchable(f.uid).filter(n => !taken(f.uid).includes(n)) })).filter(f => f.places.length)
      .sort((a, b) => mapName(a.uid).localeCompare(mapName(b.uid), 'nl'));
    if (!cands.length) out.push(h('p', { class: 'hint', text: 'Je kunt nu niemand iets vragen. Dat kan als een vriend de naam van een plaats deelt (bij Plaatsen) en jou exact laat zien waar hij is.' }));
    else {
      if (!cands.some(c => c.uid === MAP.wFriend)) MAP.wFriend = cands[0].uid;
      const cur = cands.find(c => c.uid === MAP.wFriend);
      if (!cur.places.includes(MAP.wPlace)) MAP.wPlace = cur.places[0];
      const fsel = mapPrecSelect('w-friend', 'Vriend', MAP.wFriend, cands.map(c => ({ v: c.uid, t: mapName(c.uid) })), v => { MAP.wFriend = v; MAP.wPlace = ''; MAP.focusFk = 'w-friend'; mapPaint(); });
      const psel = mapPrecSelect('w-place', 'Plaats', MAP.wPlace, cur.places.map(n => ({ v: n, t: n })), v => { MAP.wPlace = v; });
      const nm = mapName(cur.uid);
      out.push(h('div', { class: 'map-ed map-wreq' },
        h('div', { class: 'map-pr-def' }, h('div', { class: 'item-text' }, h('b', { text: 'Wie' })), fsel),
        h('div', { class: 'map-pr-def' }, h('div', { class: 'item-text' }, h('b', { text: 'Bij welke plaats' })), psel),
        h('div', { class: 'map-acts' }, h('button', { class: 'glow sm', type: 'button', disabled: busy, 'data-fk': 'w-ask', text: 'Vraag het aan ' + nm, onclick: async () => {
          const place = MAP.wPlace || psel.value;
          if (await mapWatchAct('watch-request', { uid: cur.uid, place })) toast('Gevraagd. ' + nm + ' krijgt een melding en kiest zelf of het goed is.');
        } })),
        h('p', { class: 'hint', text: nm + ' ziet dat jij dit vraagt, en later ook dat jij het volgt.' })));
  }
  out.push(h('p', { class: 'hint', text: 'Een melding komt alleen als Infinitum bij je vriend open staat en zijn locatie bijwerkt: een web-app kan je locatie niet op de achtergrond doorgeven. Tussen twee meldingen over dezelfde plaats zit minstens ' + Math.round((w.gap_ms || 600000) / 60000) + ' minuten, zodat het niet heen en weer gaat op de rand. Pushmeldingen hiervan krijg je als "Verzoeken" aan staat bij Instellingen → Meldingen.' }));
  }
  return h('div', { class: 'panel map-pnl' }, ...out);
}
function renderMap() {
  if (MAP.gm) { MAP.gm.destroy(); MAP.gm = null; }
  MAP.sel = ''; MAP.fitted = false; MAP.ovErr = ''; MAP.geoErr = ''; MAP.pick = false; MAP.plErr = '';
  MAP.gm = mapSlippy();
  MAP.gm.onTap(() => { if (MAP.sel && !MAP.pick) { MAP.sel = ''; mapPaint(); } });   // één tik op de kaart: niemand meer gekozen
  mapRailBtns = {};
  const rail = h('nav', { class: 'panel map-rail', 'aria-label': 'Kaartmenu' });
  for (const pn of MAP_PANELS) {
    const b = h('button', { class: 'map-rb', type: 'button', title: pn.label, 'aria-expanded': 'false', onclick: () => mapToggle(pn.id) },
      h('span', { class: 'map-rb-ic', html: pn.ic }), h('span', { class: 'map-rb-t', text: pn.label }),
      pn.id === 'alerts' ? h('span', { class: 'map-rb-n', hidden: true }) : null);
    mapRailBtns[pn.id] = b; rail.append(b);
  }
  rail.append(h('span', { class: 'map-rail-sep', 'aria-hidden': 'true' }),
    h('button', { class: 'map-rb', type: 'button', title: 'Alles in beeld', onclick: () => MAP.gm && MAP.gm.fit(mapPoints()) },
      h('span', { class: 'map-rb-ic', html: MAPI.fit }), h('span', { class: 'map-rb-t', text: 'In beeld' })));
  mapStopBtn = h('button', { class: 'map-rb map-rb-stop', type: 'button', title: 'Stop alles nu: je positie wissen en niemand laten zien', 'aria-label': 'Stop alles nu', onclick: mapPause },
    h('span', { class: 'map-rb-ic', html: MAPI.stop }), h('span', { class: 'map-rb-t', text: 'Stop' }));
  rail.append(mapStopBtn);
  mapDrawer = h('aside', { class: 'panel map-drawer', 'aria-label': 'Kaart-zijbalk' });
  mapDrawer.addEventListener('focusout', () => setTimeout(() => { if (MAP.dirty && !mapTyping()) mapPaint(); }, 0));   // pb75: een uitgestelde verversing inhalen
  mapChipEl = h('div', { class: 'map-chipwrap' });
  mapCardEl = h('div', { class: 'map-cardwrap' });
  mapBox = h('div', { class: 'pane mappg mapfull' }, h('div', { class: 'map-stage' }, MAP.gm.el), rail, mapChipEl, mapCardEl, mapDrawer);
  mapBox.addEventListener('keydown', e => { if (e.key === 'Escape' && MAP.pick) { mapPickDone(false); return; } if (e.key === 'Escape' && MAP.panel) { const id = MAP.panel; mapToggle(null); if (mapRailBtns[id]) mapRailBtns[id].focus(); } });
  $('#main').replaceChildren(mapBox);
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => mapFitOverlay()).observe(mapBox);   // ander venster: opnieuw kijken of het kaartje opzij moet
  mapPaint(); mapLoad(true);
  if (!MAP.tick) MAP.tick = setInterval(() => {   // "x min geleden" en het verlopen bijhouden zolang de pagina open staat
    if (!mapBox || !mapBox.isConnected) { clearInterval(MAP.tick); MAP.tick = 0; return; }
    if (MAP.st && MAP.st.enabled && !MAP.busy && !MAP.geo) mapOvLoad(); else if (MAP.st && MAP.st.position && !MAP.busy && !MAP.geo) mapPaint(true);
  }, 30000);
}

// Admin -> Kaart: dezelfde schakelaar als bij Sparks, maar dan voor Kaart (config/map); uitzetten wist ook de posities van gewone gebruikers
function buildMapSwitch() {
  const box = h('div', { class: 'panel' });
  let saving = false;
  const paint = () => {
    if (BACKEND !== 'pocketbase') { box.replaceChildren(h('p', { class: 'hint', text: 'Kaart werkt alleen met PocketBase.' })); return; }
    const everyone = MAP.modOnly === false;
    const cb = h('input', { type: 'checkbox' });
    cb.checked = everyone; cb.disabled = saving;
    cb.addEventListener('change', async () => {
      if (saving) return;
      if (!cb.checked && !confirm('Kaart weer uitzetten voor iedereen? Alle posities en deellijsten van gewone gebruikers worden dan gewist.')) { cb.checked = true; return; }
      saving = true; paint();
      try {
        await setDoc(doc(db, 'config', 'map'), { modOnly: !cb.checked, updatedAt: serverTimestamp(), by: S.me.uid });
        toast(cb.checked ? 'Kaart is nu zichtbaar voor iedereen.' : 'Kaart is nu alleen nog voor moderators. Posities van gewone gebruikers zijn gewist.');
      } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
      saving = false; paint();
    });
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Kaart is nog in aanbouw. Standaard zien alleen moderators het tabblad. Staat het uit, dan werkt het ook niet aan de serverkant: er wordt dan geen locatie gedeeld, ontvangen of bewaard. Zet je het uit nadat het aan stond, dan worden alle posities van gewone gebruikers meteen gewist.' }),
      h('label', { class: 'up-check rs-opt' }, cb,
        h('span', { class: 'item-text' },
          h('b', { text: 'Kaart tonen aan iedereen' }),
          h('small', { text: everyone ? 'Aan: alle gebruikers zien het Kaart-tabblad.' : 'Uit: alleen moderators zien het Kaart-tabblad.' }))));
  };
  MAP.subs.add(paint);
  paint();
  return box;
}

/* Stap 10: Admin -> Kaart. Naast de schakelaar: limieten (bewaartijd en minimale verversing), gebruiksinzicht (alleen aantallen) en "Wis alle posities".
   Alles via POST /api/map-admin (alleen moderators); de server controleert de waarden zelf ook. */
const MAP_TTL_H = [1, 2, 3, 4, 6, 8, 12, 24];
const MAP_MIN_EVERY = [1, 5, 15, 30, 60];
const MAPA = { stats: null, err: '', busy: false };
const mapCfgLim = () => {
  const c = MAP.cfg || {};
  return { ttlH: Number.isInteger(c.ttlH) && c.ttlH >= 1 && c.ttlH <= 24 ? c.ttlH : 2, minEvery: MAP_MIN_EVERY.includes(c.minEvery) ? c.minEvery : 1 };
};
const mapHours = (n) => n === 1 ? '1 uur' : n + ' uur';
const mapMins = (n) => n === 1 ? '1 minuut' : n + ' minuten';
/* pb165: Admin -> Kaart opnieuw: status met cijfers, "Mensen" (wie Kaart gebruikt en hoe, nooit waar), limieten en de gevarenzone.
   Mensen komt van POST /api/map-admin { action: "people" }; "Delen stoppen" bij één persoon is { action: "person-pause", uid }. */
const MAPA_IC = {
  pin: svg('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  people: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.6.2 4.4 1.9 5 5.4"/>'),
  sliders: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  warn: svg('<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>'),
  find: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')
};
const MAPA_MODE = { everyone: 'Alle vrienden', people: 'Bepaalde mensen', list: 'Lijsten', nobody: 'Niemand (spookmodus)' };
const MAPA_PREC = { exact: 'Exact', approx: 'Ongeveer (~1 km)', city: 'Alleen de stad' };
const MAPA_EXTRA = { battery: 'batterij', moving: 'onderweg', still: 'stil sinds' };
Object.assign(MAPA, { people: null, total: 0, pErr: '', q: '', filter: 'all', pausing: '' });
function buildMapAdmin() {
  if (BACKEND !== 'pocketbase') return buildMapSwitch();
  const box = h('div', { class: 'adm-cards mapa2' });
  const statusCard = h('div', { class: 'adm-card' }), peopleCard = h('div', { class: 'adm-card' }), limCard = h('div', { class: 'adm-card' }), wipeCard = h('div', { class: 'adm-card mapa-danger' });
  const errEl = h('p', { class: 'map-err', role: 'alert' });
  let saving = false;
  const call = async (body) => {
    MAPA.busy = true; MAPA.err = ''; paint();
    let r = null;
    try { r = await pbCall('/api/map-admin', body); if (r && r.stats) MAPA.stats = r.stats; else if (r && body.action === 'stats') MAPA.stats = r; if (r && Array.isArray(r.people)) { MAPA.people = r.people; MAPA.total = r.total || r.people.length; MAPA.pErr = ''; } }
    catch (e) { MAPA.err = e?.message || 'Dat lukte niet.'; if (body.action === 'people') MAPA.pErr = /Onbekende actie/.test(MAPA.err) ? 'De server kent dit nog niet. Werk eerst PocketBase bij.' : MAPA.err; }
    MAPA.busy = false; paint();
    return r;
  };
  const refresh = () => Promise.all([call({ action: 'stats' }), call({ action: 'people' })]);
  const head = (ic, t, d, ...extra) => h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })), ...extra);

  // 1. status: schakelaar en cijfers
  const paintStatus = () => {
    const everyone = MAP.modOnly === false, st = MAPA.stats, n = (x) => nlNum(x || 0);
    const cb = h('input', { type: 'checkbox' }); cb.checked = everyone; cb.disabled = saving;
    cb.addEventListener('change', async () => {
      if (saving) return;
      if (!cb.checked && !confirm('Kaart weer uitzetten voor iedereen? Alle posities en deellijsten van gewone gebruikers worden dan gewist.')) { cb.checked = true; return; }
      saving = true; paint();
      try {
        await setDoc(doc(db, 'config', 'map'), { modOnly: !cb.checked, updatedAt: serverTimestamp(), by: S.me.uid });
        toast(cb.checked ? 'Kaart is nu zichtbaar voor iedereen.' : 'Kaart is nu alleen nog voor moderators. Posities van gewone gebruikers zijn gewist.');
      } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
      saving = false; paint(); refresh();
    });
    const tile = (v, t, d, tone) => h('div', { class: 'ov-tile ' + (tone || '') }, h('b', { text: v }), h('span', { text: t }), h('small', { text: d }));
    const kids = [
      head(MAPA_IC.pin, 'Kaart', 'Locatie delen met vrienden. Standaard alleen voor moderators.',
        h('span', { class: 'intro-pill ' + (everyone ? 'on' : 'off'), text: everyone ? 'Voor iedereen' : 'Alleen moderators' })),
      h('label', { class: 'up-check' }, cb, h('span', { class: 'item-text' }, h('b', { text: 'Kaart tonen aan iedereen' }),
        h('small', { text: everyone ? 'Aan: alle gebruikers zien het Kaart-tabblad.' : 'Uit: alleen moderators zien het Kaart-tabblad en kunnen het gebruiken. Zet je het uit nadat het aan stond, dan worden de posities van gewone gebruikers meteen gewist.' })))
    ];
    if (st) {
      kids.push(h('div', { class: 'ov-tiles' },
        tile(n(st.users_on), 'Kaart aan', 'gaven toestemming', 'ok'),
        tile(n(st.sharing_now), 'Delen nu', 'een positie die nog staat', st.sharing_now ? 'warn' : ''),
        tile(n(st.shared_last_hour), 'Afgelopen uur', 'deelden hun positie'),
        tile(n(st.auto_users), 'Automatisch verversen', n(st.auto_devices) + (st.auto_devices === 1 ? ' apparaat' : ' apparaten'))));
      const m = st.modes || {}, tot = ['everyone', 'people', 'list', 'nobody'].reduce((a, k) => a + (m[k] || 0), 0);
      if (tot) kids.push(h('div', { class: 'mapa-mix' }, h('small', { text: 'Met wie delen ze' }),
        h('div', { class: 'mapa-bar' }, ...['everyone', 'people', 'list', 'nobody'].filter(k => m[k]).map(k => h('i', { class: 'mm-' + k, style: `flex:${m[k]}`, title: MAPA_MODE[k] + ': ' + m[k] }))),
        h('div', { class: 'mapa-leg' }, ...['everyone', 'people', 'list', 'nobody'].map(k => h('span', {}, h('i', { class: 'mm-' + k }), MAPA_MODE[k] + ' ', h('b', { text: n(m[k]) }))))));
      kids.push(h('div', { class: 'mapa-small' },
        ...[['Plaatsen', st.places], ['Deellijsten', st.lists], ['Toegestane vrienden', st.allowed], ['Aankomstmeldingen', st.watches_active], ['Gevraagd', st.watches_pending]]
          .map(([k, v]) => h('span', {}, k + ' ', h('b', { text: n(v) })))));
    } else kids.push(h('p', { class: 'hint', text: MAPA.busy ? 'Cijfers laden…' : 'Geen cijfers.' }));
    kids.push(h('div', { class: 'mapa-foot' }, h('small', { class: 'hint', text: st ? 'Bijgewerkt om ' + tf.format(new Date(st.at || Date.now())) + '.' : '' }),
      h('button', { class: 'ghost sm', type: 'button', text: MAPA.busy ? 'Bezig…' : 'Vernieuwen', disabled: MAPA.busy, onclick: refresh })));
    statusCard.replaceChildren(...kids);
  };

  // 2. mensen
  const list = h('div', { class: 'mapa-list' }), countEl = h('small', { class: 'mapa-count' });
  const search = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op naam…', autocomplete: 'off', 'aria-label': 'Zoek een persoon', value: MAPA.q });
  search.addEventListener('input', () => { MAPA.q = search.value; paintList(); });
  const segBox = h('div', { class: 'mod-seg', role: 'group', 'aria-label': 'Welke mensen' });
  const FILTERS = [['all', 'Iedereen', () => true], ['sharing', 'Delen nu', p => p.sharing], ['on', 'Kaart aan', p => p.on], ['off', 'Kaart uit', p => !p.on]];
  const pause = async (p) => {
    if (!confirm(`Het delen van ${p.name} stoppen?\n\nZijn of haar positie wordt gewist, automatisch verversen gaat uit en ${p.name} komt op spookmodus (niemand ziet hem of haar). Toestemming, lijsten en plaatsen blijven. ${p.name} krijgt hier een melding over, zonder jouw naam.`)) return;
    MAPA.pausing = p.uid; paintList();
    const r = await call({ action: 'person-pause', uid: p.uid });
    MAPA.pausing = '';
    if (r?.ok) { toast(`Delen van ${p.name} is gestopt.`); if (r.nid) pushPing({ type: 'inbox', nid: r.nid }); }
    paint();
  };
  const row = (p) => {
    const status = p.sharing ? ['Deelt nu', 'on', p.last_ts ? mapAgo(p.last_ts) : ''] : p.on ? ['Aan', 'idle', 'deelt nu niets'] : ['Uit', 'off', p.consented_at ? 'zette Kaart uit' : 'nooit aangezet'];
    const chips = [];
    if (p.on) {
      chips.push(['Delen met', MAPA_MODE[p.mode] + (p.mode === 'people' ? ` (${p.allowed})` : p.mode === 'list' ? ` (${p.lists})` : '')]);
      chips.push(['Nauwkeurig', MAPA_PREC[p.prec] || p.prec]);
      if (p.auto) chips.push(['Verversen', `automatisch op ${p.auto} ${p.auto === 1 ? 'apparaat' : 'apparaten'}`]);
      if (p.extras?.length) chips.push(['Extra', p.extras.map(x => MAPA_EXTRA[x] || x).join(', ')]);
      if (p.places) chips.push(['Plaatsen', String(p.places)]);
      if (p.following || p.followers) chips.push(['Meldingen', `volgt ${p.following} · gevolgd door ${p.followers}`]);
    }
    if (!p.open) chips.push(['Let op', 'Kaart staat voor deze persoon dicht']);
    const canPause = p.on && (p.sharing || p.auto > 0);   // alleen als er echt iets gedeeld wordt of automatisch ververst
    return h('div', { class: 'mapa-row' + (p.sharing ? ' live' : '') },
      avatar(p.uid, p.name, 40, true),
      h('div', { class: 'mapa-main' },
        h('div', { class: 'mapa-name' }, h('b', { text: p.name }), p.mod ? h('span', { class: 'mapa-mod', text: 'Moderator' }) : null,
          h('span', { class: 'mapa-st ' + status[1], text: status[0] }), status[2] ? h('small', { text: status[2] }) : null),
        chips.length ? h('div', { class: 'mapa-chips' }, ...chips.map(([k, v]) => h('span', { class: 'mapa-chip' }, h('small', { text: k }), v))) : null),
      canPause ? h('button', { class: 'ghost sm mapa-stop', type: 'button', disabled: MAPA.busy || MAPA.pausing === p.uid, text: MAPA.pausing === p.uid ? 'Bezig…' : 'Delen stoppen', onclick: () => pause(p) }) : null);
  };
  const paintList = () => {
    const all = MAPA.people || [];
    segBox.replaceChildren(...FILTERS.map(([id, t, fn]) => h('button', { class: 'mod-seg-b' + (MAPA.filter === id ? ' on' : ''), type: 'button', text: `${t} — ${all.filter(fn).length}`, onclick: () => { MAPA.filter = id; paintList(); } })));
    const q = MAPA.q.trim().toLowerCase(), fn = (FILTERS.find(f => f[0] === MAPA.filter) || FILTERS[0])[2];
    const rows = all.filter(fn).filter(p => !q || p.name.toLowerCase().includes(q));
    countEl.textContent = MAPA.people ? `${rows.length} van ${MAPA.total}${MAPA.total > all.length ? ' (de eerste ' + all.length + ')' : ''}` : '';
    list.replaceChildren(...(MAPA.pErr ? [h('p', { class: 'map-err', role: 'alert', text: MAPA.pErr })]
      : !MAPA.people ? [h('p', { class: 'hint', text: 'Laden…' })]
      : rows.length ? rows.map(row) : [h('p', { class: 'mapa-empty', text: all.length ? 'Niemand gevonden.' : 'Nog niemand heeft Kaart gebruikt.' })]));
  };
  const paintPeople = () => {
    peopleCard.replaceChildren(
      head(MAPA_IC.people, 'Mensen', 'Wie Kaart gebruikt en hoe. Je ziet nooit wáár iemand is: geen locatie en geen namen van plaatsen.'),
      h('div', { class: 'mapa-tools' }, h('div', { class: 'mapa-search' }, h('span', { html: MAPA_IC.find }), search), segBox),
      countEl, list);
    paintList();
  };

  // 3. limieten
  const paintLimits = () => {
    const cur = mapCfgLim();
    const ttl = h('select', { class: 'inp', 'aria-label': 'Bewaartijd', disabled: MAPA.busy }, ...MAP_TTL_H.map(n => h('option', { value: String(n), text: mapHours(n) + (n === 2 ? ' (standaard)' : '') })));
    if (!MAP_TTL_H.includes(cur.ttlH)) ttl.append(h('option', { value: String(cur.ttlH), text: mapHours(cur.ttlH) }));
    ttl.value = String(cur.ttlH);
    const ev = h('select', { class: 'inp', 'aria-label': 'Minimale verversing', disabled: MAPA.busy }, ...MAP_MIN_EVERY.map(n => h('option', { value: String(n), text: n === 1 ? 'Geen extra grens (eens per minuut, standaard)' : 'Hooguit elke ' + mapMins(n) })));
    ev.value = String(cur.minEvery);
    const save = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan', disabled: true, onclick: async () => {
      const ttlH = Number(ttl.value), minEvery = Number(ev.value);
      if (ttlH < cur.ttlH && !confirm('Bewaartijd korter maken naar ' + mapHours(ttlH) + '? Posities die al langer staan, verdwijnen dan meteen.')) return;
      const r = await call({ action: 'limits', ttlH, minEvery });
      if (r && r.data) { MAP.cfg = Object.assign({}, MAP.cfg, r.data); toast('Limieten opgeslagen.' + (r.purged ? ' ' + r.purged + (r.purged === 1 ? ' positie is' : ' posities zijn') + ' meteen verlopen.' : '')); paint(); call({ action: 'people' }); }
    } });
    const dirty = () => { save.disabled = MAPA.busy || (Number(ttl.value) === cur.ttlH && Number(ev.value) === cur.minEvery); };
    ttl.addEventListener('change', dirty); ev.addEventListener('change', dirty);
    limCard.replaceChildren(
      head(MAPA_IC.sliders, 'Limieten', `Nu: posities blijven ${mapHours(cur.ttlH)} staan, automatisch verversen ${cur.minEvery === 1 ? 'hooguit eens per minuut' : 'hooguit elke ' + mapMins(cur.minEvery)}.`),
      h('div', { class: 'mapa-grid' },
        h('label', { class: 'intro-lbl' }, h('small', { text: 'Bewaartijd: hoe lang een gedeelde positie blijft staan' }), ttl),
        h('label', { class: 'intro-lbl' }, h('small', { text: 'Minimale verversing: hoe vaak automatisch verversen hooguit mag' }), ev)),
      h('p', { class: 'hint', text: 'Gebruikers zien snellere keuzes dan niet meer, en de server slaat te snelle automatische posities over. Handmatig delen blijft gewoon werken. Een kortere bewaartijd geldt meteen, ook voor posities die er al staan.' }),
      h('div', { class: 'map-acts' }, save));
  };

  // 4. gevarenzone
  const paintWipe = () => {
    wipeCard.replaceChildren(
      head(MAPA_IC.warn, 'Alle posities wissen', 'Wist de positie van iedereen (ook van moderators) en zet automatisch verversen overal uit, zodat posities niet meteen terugkomen. Toestemming, deellijsten, plaatsen en meldingen blijven staan. Handig bij een probleem.'),
      h('div', { class: 'map-acts' }, h('button', { class: 'glow sm danger', type: 'button', text: 'Wis alle posities', disabled: MAPA.busy, onclick: async () => {
        if (!confirm('Echt de positie van iedereen wissen? Dit kan niet ongedaan worden gemaakt.')) return;
        const r = await call({ action: 'wipe-positions' });
        if (r) { toast((r.wiped === 1 ? '1 positie' : nlNum(r.wiped || 0) + ' posities') + ' gewist' + (r.auto_off ? '; automatisch verversen staat bij ' + nlNum(r.auto_off) + (r.auto_off === 1 ? ' persoon' : ' mensen') + ' uit.' : '.')); call({ action: 'people' }); }
      } })));
  };
  const paint = () => {
    if (!box.isConnected && box.dataset.on) { MAP.subs.delete(paint); return; }   // pagina weg: niet meer bijwerken
    paintStatus(); paintPeople(); paintLimits(); paintWipe(); errEl.textContent = MAPA.err; errEl.hidden = !MAPA.err;
  };
  MAP.subs.add(paint);
  paint();
  box.append(errEl, statusCard, peopleCard, limCard, wipeCard);
  requestAnimationFrame(() => { box.dataset.on = '1'; });
  if (!MAPA.busy) refresh();
  return box;
}

/* =====================  Sparks (v0.37, stap 1: fundament)  =====================
   Cosmetische valuta (zoals Orbs bij Discord): geen enkel functievoordeel.
   Firestore -> sparks -> <uid> { sparks_balance (geheel getal, nooit onder 0), quests_completed (teller), last_online_at }
   Je maakt je eigen document aan met 0 / 0. Saldo en quests kun je zelf niet wijzigen (firestore.rules), alleen last_online_at. */
const SPK = { last: 0, modOnly: true, badge: true, subs: new Set() };   // badge: Sparks-badge op profielen tonen (stap 16; config/sparks.badge)
const sparksVisible = () => !!S.me && (isMod() || SPK.modOnly === false);   // moderators altijd; anderen alleen als de schakelaar aan staat

// Admin -> Sparks: knopje om Sparks voor alle gebruikers te tonen of alleen voor moderators
function buildSparksAdmin() {
  const box = h('div', { class: 'spa-gen' });
  let saving = false;
  // config/sparks wordt in zijn geheel geschreven: beide schakelaars gaan altijd samen mee
  const save = async (patch, msg) => {
    if (saving) return;
    saving = true; paint();
    try {
      await setDoc(doc(db, 'config', 'sparks'), { modOnly: SPK.modOnly !== false, badge: SPK.badge !== false, ...patch, updatedAt: serverTimestamp(), by: S.me.uid });
      toast(msg);
    } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
    saving = false; paint();
  };
  const paint = () => {
    const everyone = SPK.modOnly === false, badge = SPK.badge !== false;
    const cb = h('input', { type: 'checkbox' });
    cb.checked = everyone; cb.disabled = saving;
    cb.addEventListener('change', () => save({ modOnly: !cb.checked }, cb.checked ? 'Sparks is nu zichtbaar voor iedereen.' : 'Sparks is nu alleen nog zichtbaar voor moderators.'));
    const cb2 = h('input', { type: 'checkbox' });   // Sparks stap 16
    cb2.checked = badge; cb2.disabled = saving;
    cb2.addEventListener('change', () => save({ badge: cb2.checked }, cb2.checked ? 'De Sparks-badge staat weer op profielen.' : 'De Sparks-badge is nu verborgen.'));
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Sparks is nog in aanbouw. Standaard zien alleen moderators het tabblad. Zet dit aan om het voor alle gebruikers te tonen.' }),
      h('label', { class: 'tog' },
        h('span', { class: 'tog-text' },
          h('b', { text: 'Sparks tonen aan iedereen' }),
          h('small', { text: everyone ? 'Aan: alle gebruikers zien het Sparks-tabblad.' : 'Uit: alleen moderators zien het Sparks-tabblad.' })), cb, h('i')),
      h('label', { class: 'tog' },
        h('span', { class: 'tog-text' },
          h('b', { text: 'Sparks-badge op profielen tonen' }),
          h('small', { text: badge ? 'Aan: wie een Sparks-badge draagt, toont zijn saldo en plek in de top 20 (alleen aan wie Sparks ziet' + (everyone ? ').' : ', nu dus alleen moderators).') : 'Uit: niemand ziet Sparks-badges; wie er een heeft, houdt hem in zijn inventory.' })), cb2, h('i')));
  };
  SPK.subs.add(paint);
  paint();
  return box;
}
/* =====================  Quests (v1.0.35, Sparks stap 2)  =====================
   De quests staan in PocketBase (collectie `quests`: title, description, type, target, reward, active) en zijn voor iedereen hetzelfde.
   De server (POST /api/quests-sync) telt jouw voortgang, rondt voltooide quests af (Sparks bijschrijven, quests_completed +1; elke quest maar één keer per gebruiker)
   en geeft de actieve quests terug. Daarom zit dit alleen in PocketBase-modus; de app zelf schrijft hier niets. */
const QST = { data: null, err: '', busy: false, at: 0, timer: 0 };
const QST_EVERY = 30000;   // zolang de pagina openstaat elke 30 s opnieuw tellen
// per type: label op het kaartje en de eenheid achter de voortgang
const QST_TYPES = {
  call_time: { label: 'Bellen', unit: 'min bellen' }, streak: { label: 'Streak', unit: 'dagen streak' }, music_time: { label: 'Muziek', unit: 'min muziek' },
  new_artists: { label: 'Artiesten', unit: 'nieuwe artiesten' }, tracks_listened: { label: 'Nummers', unit: 'nummers' }, invites: { label: 'Uitnodigen', unit: 'uitnodigingen' },
  // Kaart stap 12: de server telt alleen hoe vaak, niet waar
  place_arrivals: { label: 'Kaart: aankomen', unit: 'keer aangekomen bij een plaats' }, places_created: { label: 'Kaart: plaatsen', unit: 'nieuwe plaatsen' }
};
const nlNum = (n) => Number(n).toLocaleString('nl-NL');

/* Sparks stap 6: je persoonlijke uitnodigingslink (adres van de app + ?uitnodiging=<jouw gebruikers-id>) met een kopieerknop en het aantal vrienden dat je uitnodigde.
   Het blok wordt één keer gebouwd en bij elke verversing (elke 30 s) alleen bijgewerkt, zodat je niet je selectie in het linkveld kwijtraakt. */
const inviteLink = () => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('uitnodiging', S.me.uid); return u.toString(); };
async function inviteCopy(link, input) {
  let ok = false;
  try { await navigator.clipboard.writeText(link); ok = true; }
  catch { try { input.focus(); input.select(); ok = document.execCommand('copy'); } catch {} }
  if (!ok) { try { input.focus(); input.select(); } catch {} }
  toast(ok ? 'Link gekopieerd.' : 'Kopiëren lukte niet: kopieer de link uit het veld.');
}
function buildInviteBox() {
  const link = inviteLink();
  const input = h('input', { class: 'inp', type: 'text', readonly: true, value: link, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Jouw uitnodigingslink' });
  input.addEventListener('focus', () => input.select());
  const copy = h('button', { class: 'glow sm', type: 'button', text: 'Kopieer', onclick: () => inviteCopy(link, input) });
  const intro = h('p', { class: 'cl-d' }), count = h('small', { class: 'qst-inv-n' });
  const update = (d) => {
    const r = Math.max(0, Math.floor(Number(d?.invite_reward) || 0));
    intro.textContent = r > 0
      ? 'Deel je persoonlijke link. Voor elke vriend die via jouw link een account maakt, krijg je ✦ ' + nlNum(r) + (r === 1 ? ' Spark' : ' Sparks') + '.'
      : 'Deel je persoonlijke link met vrienden die nog geen account hebben.';
    const n = Number(d?.invited);
    count.hidden = !Number.isFinite(n);
    if (Number.isFinite(n)) count.textContent = nlNum(n) + ' uitgenodigde ' + (n === 1 ? 'vriend' : 'vrienden');
  };
  const el = h('div', { class: 'panel qst-inv' }, h('b', { class: 'qst-t', text: 'Nodig vrienden uit' }), intro, h('div', { class: 'qst-inv-row' }, input, copy), count);
  return { el, update };
}

function buildQuests() {
  const box = h('div', { class: 'qst' });
  const inv = S.me ? buildInviteBox() : null;
  const paint = () => {
    const d = QST.data;
    if (BACKEND !== 'pocketbase') return box.replaceChildren(h('p', { class: 'hint', text: 'Quests werken alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' }));
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: QST.err || 'Quests laden…' }));
    const todo = d.quests.filter(q => !q.done), fin = d.quests.filter(q => q.done);
    const card = (q) => {
      const t = QST_TYPES[q.type] || { label: q.type, unit: '' };
      const pct = q.done ? 100 : Math.min(100, Math.floor(q.progress / q.target * 100));
      return h('div', { class: 'panel qst-card' + (q.done ? ' done' : '') },
        h('div', { class: 'qst-top' },
          h('span', { class: 'qst-tag', text: t.label }),
          h('span', { class: 'qst-rw', title: 'Beloning', text: '✦ ' + nlNum(q.reward) + (q.reward === 1 ? ' Spark' : ' Sparks') })),
        h('b', { class: 'qst-t', text: q.title }),
        q.description ? h('p', { class: 'cl-d', text: q.description }) : null,
        h('div', { class: 'gauge-bar qst-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(q.target), 'aria-valuenow': String(q.done ? q.target : q.progress) }, h('i', { style: 'width:' + pct + '%' })),
        h('div', { class: 'qst-foot' },
          h('small', { text: nlNum(q.done ? q.target : q.progress) + ' / ' + nlNum(q.target) + ' ' + t.unit }),
          q.done ? h('span', { class: 'qst-ok', html: I.check + '<span>Voltooid</span>' }) : h('small', { text: pct + '%' })));
    };
    box.replaceChildren(...[
      h('div', { class: 'qst-sum' },
        h('span', {}, h('b', { text: '✦ ' + nlNum(d.balance) }), ' Sparks'),
        Number.isFinite(d.streak) ? h('span', { class: 'qst-streak' }, h('b', { text: nlNum(d.streak) }), d.streak === 1 ? ' dag streak' : ' dagen streak') : null,
        h('span', {}, h('b', { text: nlNum(d.quests_completed) }), d.quests_completed === 1 ? ' quest voltooid' : ' quests voltooid')),
      inv ? (inv.update(d), inv.el) : null,
      !d.quests.length ? h('p', { class: 'hint', text: 'Er zijn nu geen quests. Kom later nog eens kijken.' }) : null,
      todo.length ? h('div', { class: 'qst-list' }, ...todo.map(card)) : null,
      fin.length ? h('h3', { class: 'qst-h', text: 'Voltooid' }) : null,
      fin.length ? h('div', { class: 'qst-list' }, ...fin.map(card)) : null].filter(Boolean));   // (replaceChildren zet null om in de tekst "null")
  };
  QST.paint = paint;
  paint();
  return box;
}
const questsOpen = () => S.me && S.tab === 'sparks' && NAV.sparks === 'quests';
async function questsSync() {
  if (BACKEND !== 'pocketbase' || !S.me || QST.busy) return;
  if (!QST.timer) QST.timer = setInterval(() => { if (!questsOpen()) { clearInterval(QST.timer); QST.timer = 0; } else if (!document.hidden) questsSync(); }, QST_EVERY);
  if (Date.now() - QST.at < 4000) return;   // niet vaker dan om de paar seconden (bijv. bij heen en weer klikken)
  QST.busy = true; const me = S.me.uid;
  try {
    const r = await pbCall('/api/quests-sync', {});
    if (!S.me || S.me.uid !== me) return;
    QST.data = r; QST.err = ''; QST.at = Date.now();
    for (const c of r.completed || []) toast('Quest voltooid: ' + c.title + ' · +' + nlNum(c.reward) + (c.reward === 1 ? ' Spark' : ' Sparks'));
  } catch (e) { if (!QST.data) QST.err = e?.message || 'Quests laden mislukt.'; }
  QST.busy = false;
  if (questsOpen()) QST.paint?.();
}
const SPK_EVERY = 10 * 60000;   // last_online_at hooguit elke 10 min bijwerken
const sparksBalance = (d) => Math.max(0, Math.floor(Number(d?.sparks_balance) || 0));   // nooit onder 0
async function sparksStart() {
  if (!S.me) return;
  sparksOnline(); callQuestStart();
  shopLoad();   // v1.3.4 (Sparks stap 11): je kleurenschema staat in je inventory; zo is het op elk apparaat meteen hetzelfde
  const ref = doc(db, 'sparks', S.me.uid);
  try {
    SPK.last = Date.now();
    if ((await getDoc(ref)).exists()) await updateDoc(ref, { last_online_at: serverTimestamp() });
    else await setDoc(ref, { sparks_balance: 0, quests_completed: 0, last_online_at: serverTimestamp() });
  } catch (e) { console.error('Sparks:', e); }
}
function sparksSeen() {
  if (!S.me) return;
  const now = Date.now();
  if (now - SPK.last < SPK_EVERY) return;
  SPK.last = now;
  sparksOnline();
  updateDoc(doc(db, 'sparks', S.me.uid), { last_online_at: serverTimestamp() }).catch(() => {});
}

/* =====================  Sparks stap 4: streak en call-tijd voor quests (v1.0.37)  =====================
   Alleen PocketBase-modus; de server telt (POST /api/sparks-online en /api/sparks-call, zie pb_hooks/lib/activity17.js) en de app meldt alleen.
   - Online-streak: bij het opstarten en daarna hooguit elke 10 min (samen met last_online_at) melden we dat je online bent; de server telt per dag in Nederlandse tijd.
   - Call-tijd: elke minuut dat je in een echt gesprek zit meldt de app dat 1 minuut. Een gesprek telt niet mee als
       - je er (nog) alleen in zit: een DM-gesprek dat nog overgaat, of een spraakkanaal waar je met niemand verbonden bent;
       - je geluid uit hebt staan (je hoort niemand);
       - je gedempt bent én al een tijd niets op je pc hebt gedaan (AFK).
     Praat je wel, dan ben je niet gedempt en telt het gewoon door, ook zonder toetsenbord of muis. Op de telefoon is "AFK" niet te zien; daar telt alleen het eerste en tweede. */
const CALLQ = { timer: 0, every: 60000 };
const sparksOnline = () => { if (BACKEND === 'pocketbase' && S.me) pbCall('/api/sparks-online', {}).catch(() => {}); };   // geen Sparks voor jou, of geen verbinding: dan telt het niet, zonder melding
function callQuestActive() {
  const a = VOICE.activity() || CALLS.activity();
  if (!a || a.others < 1 || a.deaf) return false;
  return !(a.muted && !IS_MOBILE && userIdle());
}
function callQuestStart() {
  if (BACKEND !== 'pocketbase' || CALLQ.timer) return;
  CALLQ.timer = setInterval(() => { if (S.me && callQuestActive()) pbCall('/api/sparks-call', {}).catch(() => {}); }, CALLQ.every);
}

/* =====================  Admin -> Sparks > Quests en Sparks > Events (v1.0.36, Sparks stap 3)  =====================
   Moderators maken hier quests en events aan, bewerken ze, zetten ze aan of uit en verwijderen ze. Alles gaat via de server (POST /api/sparks-admin, alleen moderators),
   dus alleen in PocketBase-modus. Elk antwoord van de server is de volledige lijst { quests, events }; het scherm tekent zich daaruit opnieuw.
   Events bestaan alleen als je ze hier maakt (er zit er niets standaard in). Een event heeft een naam, start, einde en een bonus: dubbele Sparks of eigen extra quests.
   Extra quests horen bij één event en staan in dat event; de gewone lijst bij Sparks > Quests toont alleen quests zonder event. */
const SPA = { data: null, err: '', busy: false, loading: false, paint: null, paints: [], edit: null, evEdit: null };
// v1.0.42: alle Sparks-onderdelen staan op één adminpagina; elk onderdeel meldt zijn tekenfunctie aan, en nieuwe gegevens tekenen ze allemaal opnieuw
const spaReg = (paint) => { SPA.paints.push(paint); SPA.paint = () => SPA.paints.forEach(f => f()); };
const SPA_UNITS = { call_time: 'minuten', streak: 'dagen', music_time: 'minuten', new_artists: 'aantal', tracks_listened: 'aantal', invites: 'aantal', place_arrivals: 'aantal', places_created: 'aantal' };
const SPA_BONUS = { double_sparks: 'Dubbele Sparks', extra_quests: 'Eigen extra quests' };
const spaWhen = (t) => { const d = new Date(t); return df.format(d) + ' ' + tf.format(d); };
const spaLocal = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const spaPb = () => BACKEND === 'pocketbase';
const spaSparks = (n) => '✦ ' + nlNum(n) + (n === 1 ? ' Spark' : ' Sparks');

async function spaLoad() {
  if (!spaPb() || SPA.busy || SPA.loading) return;
  SPA.loading = true;
  try { SPA.data = await pbCall('/api/sparks-admin', { action: 'list' }); SPA.err = ''; }
  catch (e) { if (!SPA.data) SPA.err = e?.message || 'Laden mislukt.'; }
  SPA.loading = false;
  SPA.paint?.();
}
// Eén wijziging naar de server. Bij succes: `after` (formulier sluiten) en het scherm opnieuw tekenen. Bij een fout blijft alles staan zoals het was, zodat niets wat je typte verloren gaat.
async function spaSave(body, msg, after) {
  if (SPA.busy) return false;
  SPA.busy = true;
  try {
    SPA.data = await pbCall('/api/sparks-admin', body); SPA.err = '';
    SPA.busy = false; after?.(); SPA.paint?.(); if (msg) toast(msg);
    return true;
  } catch (e) { SPA.busy = false; toast(e?.message || 'Opslaan mislukt.'); return false; }
}
const spaField = (label, input) => h('label', { class: 'intro-lbl' }, h('small', { text: label }), input);
const spaNote = (err) => h('p', { class: 'hint', text: spaPb() ? (err || 'Laden…') : 'Dit werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' });

// formulier voor een nieuwe (q = null) of bestaande quest; evId = het event waar een nieuwe extra quest bij hoort ('' = gewone quest)
function spaQuestForm(q, evId) {
  const title = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Zeven dagen op rij', autocomplete: 'off', 'aria-label': 'Titel' }); title.value = q?.title || '';
  const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 2, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = q?.description || '';
  const type = h('select', { class: 'inp', 'aria-label': 'Type' }, ...Object.keys(QST_TYPES).map(k => h('option', { value: k, text: QST_TYPES[k].label })));
  type.value = q?.type || 'streak';
  const target = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Doel' }); target.value = q ? String(q.target) : '';
  const reward = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Beloning in Sparks' }); reward.value = q ? String(q.reward) : '';
  const tl = h('small'), onType = () => { tl.textContent = 'Doel (in ' + SPA_UNITS[type.value] + ')'; };
  type.addEventListener('change', onType); onType();
  const on = h('input', { type: 'checkbox' }); on.checked = !!q?.active;
  const go = h('button', { class: 'glow sm', type: 'button', text: q ? 'Opslaan' : 'Quest aanmaken' });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SPA.edit = null; SPA.paint?.(); } });
  go.onclick = async () => {
    const t = title.value.trim(), n = Number(target.value), r = Number(reward.value);
    if (!t) { toast('Geef de quest een titel.'); return; }
    if (target.value === '' || !Number.isInteger(n) || n < 1) { toast('Het doel is een geheel getal vanaf 1.'); return; }
    if (reward.value === '' || !Number.isInteger(r) || r < 0) { toast('De beloning is een geheel getal vanaf 0.'); return; }
    go.disabled = cancel.disabled = true;
    const ok = await spaSave({ action: 'quest-save', id: q?.id, title: t, description: desc.value.trim(), type: type.value, target: n, reward: r, active: on.checked, event: q ? undefined : (evId || undefined) },
      q ? 'Quest opgeslagen.' : 'Quest aangemaakt.', () => { SPA.edit = null; });
    if (!ok) go.disabled = cancel.disabled = false;
  };
  return h('div', { class: 'panel spa-form' },
    spaField('Titel', title), spaField('Omschrijving', desc),
    h('div', { class: 'spa-row' }, spaField('Type', type), h('label', { class: 'intro-lbl' }, tl, target), spaField('Beloning (Sparks)', reward)),
    h('label', { class: 'up-check rs-opt' }, on, h('span', { class: 'item-text' }, h('b', { text: 'Aan' }), h('small', { text: 'Uit: de quest bestaat wel, maar niemand ziet hem.' }))),
    h('div', { class: 'intro-acts' }, go, cancel));
}

function spaQuestCard(q) {
  if (SPA.edit === q.id) return spaQuestForm(q, q.event);
  const t = QST_TYPES[q.type] || { label: q.type, unit: '' };
  const tog = h('button', { class: 'ghost sm', type: 'button', text: q.active ? 'Zet uit' : 'Zet aan',
    onclick: () => spaSave({ action: 'quest-active', id: q.id, active: !q.active }, q.active ? 'Quest staat uit.' : 'Quest staat aan.') });
  const edit = h('button', { class: 'ghost sm', type: 'button', text: 'Bewerken', onclick: () => { SPA.edit = q.id; SPA.paint?.(); } });
  const del = h('button', { class: 'ghost sm danger', type: 'button', text: 'Verwijderen', onclick: () => {
    if (!confirm(`Quest “${q.title}” verwijderen? Al verdiende Sparks blijven bij de gebruikers staan.`)) return;
    spaSave({ action: 'quest-delete', id: q.id }, 'Quest verwijderd.');
  } });
  return h('div', { class: 'panel spa-card' + (q.active ? '' : ' off') },
    h('div', { class: 'qst-top' }, h('span', { class: 'qst-tag', text: t.label }), h('span', { class: 'lg-chip' + (q.active ? ' ok' : ''), text: q.active ? 'Aan' : 'Uit' })),
    h('b', { class: 'qst-t', text: q.title }),
    q.description ? h('p', { class: 'cl-d', text: q.description }) : null,
    h('div', { class: 'qst-foot' }, h('small', { text: nlNum(q.target) + ' ' + t.unit }), h('span', { class: 'qst-rw', title: 'Beloning', text: spaSparks(q.reward) })),
    h('div', { class: 'cl-act' }, tog, edit, del));
}

function buildSparksQuestsAdmin() {
  const box = h('div', { class: 'spa' });
  SPA.edit = null; SPA.evEdit = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    const qs = d.quests.filter(q => !q.event);
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'Quests zijn voor iedereen hetzelfde. Een nieuwe quest staat standaard uit: zet hem aan als hij klaar is. Verwijder je een quest, dan blijven al verdiende Sparks bij de gebruikers staan.' }),
      SPA.edit === 'new' ? spaQuestForm(null, '') : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuwe quest', onclick: () => { SPA.edit = 'new'; paint(); } })),
      qs.length ? h('div', { class: 'qst-list' }, ...qs.map(spaQuestCard)) : h('p', { class: 'hint', text: 'Er zijn nog geen quests.' })].filter(Boolean));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

function spaEventForm(ev) {
  const name = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Winterfeest', autocomplete: 'off', 'aria-label': 'Naam van het event' }); name.value = ev?.name || '';
  const t0 = new Date(); t0.setMinutes(0, 0, 0); t0.setHours(t0.getHours() + 1);
  const start = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Start' }); start.value = spaLocal(ev ? ev.start : t0.getTime());
  const end = h('input', { class: 'inp', type: 'datetime-local', 'aria-label': 'Einde' }); end.value = spaLocal(ev ? ev.end : t0.getTime() + 7 * 864e5);
  const bonus = h('select', { class: 'inp', 'aria-label': 'Bonus' }, ...Object.keys(SPA_BONUS).map(k => h('option', { value: k, text: SPA_BONUS[k] })));
  bonus.value = ev?.bonus || 'double_sparks';
  const go = h('button', { class: 'glow sm', type: 'button', text: ev ? 'Opslaan' : 'Event aanmaken' });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SPA.evEdit = null; SPA.paint?.(); } });
  go.onclick = async () => {
    const n = name.value.trim(), a = new Date(start.value).getTime(), b = new Date(end.value).getTime();
    if (!n) { toast('Geef het event een naam.'); return; }
    if (!isFinite(a) || !isFinite(b)) { toast('Vul een start en een einde in.'); return; }
    if (b <= a) { toast('Het einde moet na de start liggen.'); return; }
    go.disabled = cancel.disabled = true;
    const ok = await spaSave({ action: 'event-save', id: ev?.id, name: n, start: a, end: b, bonus: bonus.value }, ev ? 'Event opgeslagen.' : 'Event aangemaakt.', () => { SPA.evEdit = null; });
    if (!ok) go.disabled = cancel.disabled = false;
  };
  return h('div', { class: 'panel spa-form' },
    spaField('Naam', name),
    h('div', { class: 'spa-row' }, spaField('Start', start), spaField('Einde', end), spaField('Bonus', bonus)),
    h('div', { class: 'intro-acts' }, go, cancel));
}

function spaEventCard(ev, quests) {
  if (SPA.evEdit === ev.id) return spaEventForm(ev);
  const now = Date.now(), st = now < ev.start ? ['Gepland', 'warn'] : now < ev.end ? ['Bezig', 'ok'] : ['Afgelopen', ''];
  const extra = ev.bonus === 'extra_quests';
  const edit = h('button', { class: 'ghost sm', type: 'button', text: 'Bewerken', onclick: () => { SPA.evEdit = ev.id; SPA.paint?.(); } });
  const del = h('button', { class: 'ghost sm danger', type: 'button', text: 'Verwijderen', onclick: () => {
    if (!confirm(`Event “${ev.name}” verwijderen?` + (quests.length ? ` De ${quests.length === 1 ? 'extra quest' : quests.length + ' extra quests'} van dit event gaan ook weg.` : '') + ' Al verdiende Sparks blijven bij de gebruikers staan.')) return;
    spaSave({ action: 'event-delete', id: ev.id }, 'Event verwijderd.');
  } });
  return h('div', { class: 'panel spa-ev' },
    h('div', { class: 'qst-top' }, h('b', { class: 'qst-t', text: ev.name }), h('span', { class: 'lg-chip ' + st[1], text: st[0] })),
    h('p', { class: 'cl-d', text: spaWhen(ev.start) + ' tot ' + spaWhen(ev.end) }),
    h('div', {}, h('span', { class: 'qst-tag', text: SPA_BONUS[ev.bonus] || ev.bonus })),
    extra ? h('div', { class: 'spa-evq' },
      h('h4', { class: 'qst-h', text: 'Extra quests' }),
      quests.length ? h('div', { class: 'qst-list' }, ...quests.map(spaQuestCard)) : h('p', { class: 'hint', text: 'Dit event heeft nog geen extra quests.' }),
      SPA.edit === 'new:' + ev.id ? spaQuestForm(null, ev.id)
        : h('div', { class: 'spa-acts' }, h('button', { class: 'ghost sm', type: 'button', text: 'Extra quest toevoegen', onclick: () => { SPA.edit = 'new:' + ev.id; SPA.paint?.(); } }))) : null,
    h('div', { class: 'cl-act' }, edit, del));
}

function buildSparksEventsAdmin() {
  const box = h('div', { class: 'spa' });
  SPA.edit = null; SPA.evEdit = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'Een event is tijdelijk: het heeft een start, een einde en een bonus. Events bestaan alleen als je ze hier aanmaakt. Let op: de bonus gaat pas gelden in de volgende stap; tot dan worden events alleen bewaard.' }),
      SPA.evEdit === 'new' ? spaEventForm(null) : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuw event', onclick: () => { SPA.evEdit = 'new'; paint(); } })),
      d.events.length ? h('div', { class: 'spa-evs' }, ...d.events.map(ev => spaEventCard(ev, d.quests.filter(q => q.event === ev.id)))) : h('p', { class: 'hint', text: 'Er zijn nog geen events.' })].filter(Boolean));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

// v1.0.42: Admin -> Sparks: alles op één pagina (zichtbaarheid, quests, events, uitnodigen; v1.3.4: inactiviteit en shop)
function buildSparksAllAdmin() {
  SPA.paints = []; SPA.paint = null;
  // pb157: overzichtelijker: één onderdeel tegelijk, met tabbladen bovenaan (alles wordt wel meteen gebouwd, zodat het blijft laden en bijwerken)
  const PARTS = [
    ['algemeen', 'Algemeen', I.gear, 'Wie het Sparks-tabblad ziet en of de Sparks-badge op profielen staat.', buildSparksAdmin],
    ['quests', 'Quests', I.quests, 'Opdrachten waarmee iedereen Sparks verdient.', buildSparksQuestsAdmin],
    ['events', 'Events', I.calendar, 'Tijdelijke acties met een start, een einde en een bonus.', buildSparksEventsAdmin],
    ['uitnodigen', 'Uitnodigen', I.user, 'Hoeveel Sparks je krijgt voor een uitgenodigde vriend.', buildSparksInviteAdmin],
    ['inactiviteit', 'Inactiviteit', I.moon, 'Wat er afgaat als iemand een week niet online komt.', buildSparksDecayAdmin],
    ['shop', 'Shop', I.shop, 'De items in de shop, de streak-hersteller en de prijzen.', buildSparksShopAdmin],
    ['editor', 'Editor', I.palette, 'Ontwerpen van gebruikers beoordelen, instellingen en de AI-ontwerper.', buildCreatorAdmin]];
  if (!PARTS.some(p => p[0] === SPA.part)) SPA.part = 'algemeen';
  const bar = h('div', { class: 'spa-tabs', role: 'tablist', 'aria-label': 'Onderdelen van Sparks' });
  const secs = PARTS.map(([id, title, ic, d, build]) => h('section', { class: 'spa-part panel', id: 'spa-' + id, role: 'tabpanel', 'aria-label': title },
    h('div', { class: 'spa-part-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), h('small', { text: d }))), build()));
  const show = (id) => {
    SPA.part = id;
    PARTS.forEach(([pid], i) => { secs[i].hidden = pid !== id; const t = bar.children[i]; t.classList.toggle('on', pid === id); t.setAttribute('aria-selected', String(pid === id)); });
    requestAnimationFrame(() => { const t = bar.querySelector('.on'); if (t) bar.scrollLeft = t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2; });   // telefoon: het gekozen tabblad in beeld
  };
  bar.append(...PARTS.map(([id, title, ic]) => h('button', { class: 'spa-tab', type: 'button', role: 'tab', onclick: () => { show(id); bar.closest('.panel, main')?.scrollTo?.({ top: 0 }); } }, h('span', { html: ic }), title)));
  show(SPA.part);
  return h('div', { class: 'spa-all' }, bar, ...secs);
}

// Sparks stap 6: Admin -> Sparks > Uitnodigen: het aantal Sparks per uitgenodigde vriend (0 = geen Sparks, de uitnodiging telt dan wel mee)
function buildSparksInviteAdmin() {
  const box = h('div', { class: 'spa' });
  SPA.edit = null; SPA.evEdit = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    const amount = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Beloning per uitgenodigde vriend in Sparks' }); amount.value = String(Math.max(0, Math.floor(Number(d.inviteReward) || 0)));
    const go = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan' });
    go.onclick = async () => {
      const n = Number(amount.value);
      if (amount.value === '' || !Number.isInteger(n) || n < 0) { toast('De beloning is een geheel getal vanaf 0.'); return; }
      go.disabled = true;
      const ok = await spaSave({ action: 'invite-reward', reward: n }, 'Beloning opgeslagen.');
      if (!ok) go.disabled = false;
    };
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Iedereen heeft een persoonlijke uitnodigingslink (te vinden op Sparks -> Quests). Maakt een nieuw account via die link zijn account af, dan krijgt de uitnodiger dit aantal Sparks. Een nieuw account levert maar één keer iets op, nooit voor jezelf en alleen voor echt nieuwe accounts. Staat het op 0, dan krijgt niemand Sparks, maar de uitnodiging telt wel mee voor het aantal vrienden en voor quests van het type Uitnodigen.' }),
      h('div', { class: 'panel spa-form' }, spaField('Beloning per uitgenodigde vriend (Sparks)', amount), h('div', { class: 'intro-acts' }, go)));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

// Sparks stap 7 (v1.3.4): Admin -> Sparks > Inactiviteit. Wie een week niet online komt verliest Sparks, elke extra week meer (oplopend); het saldo komt nooit onder 0.
// De server rekent het uit (pb_hooks/lib/sparks38.js, elk uur) en logt alles; hier staan de bedragen en de laatste afschrijvingen en meldingen.
function buildSparksDecayAdmin() {
  const box = h('div', { class: 'spa' });
  let draft = null;
  const paint = () => {
    const d = SPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SPA.err));
    if (!d.decay) return box.replaceChildren(h('p', { class: 'hint', text: 'De server kent dit onderdeel nog niet: zet eerst de server-update van Sparks stap 7 (pb103) op PocketBase.' }));
    const c = draft || (draft = { ...d.decay.config });
    const pct = c.mode !== 'fixed';
    const num = (key, label) => {
      const el = h('input', { class: 'inp', type: 'number', min: 0, max: pct ? 100 : 1000000, step: 1, inputmode: 'numeric', 'aria-label': label });
      el.value = String(c[key]);
      el.oninput = () => { c[key] = el.value === '' ? '' : Number(el.value); preview.textContent = previewText(); };
      return spaField(label + (pct ? ' (%)' : ' (Sparks)'), el);
    };
    const on = h('input', { type: 'checkbox' }); on.checked = !!c.on;
    on.onchange = () => { c.on = on.checked; paint(); };
    const mode = h('select', { class: 'inp', 'aria-label': 'Hoe er Sparks afgaan' },
      h('option', { value: 'percent', text: 'Een percentage van het saldo' }), h('option', { value: 'fixed', text: 'Een vast aantal Sparks' }));
    mode.value = pct ? 'percent' : 'fixed';
    mode.onchange = () => { c.mode = mode.value; if (c.mode === 'percent') for (const k of ['first', 'step', 'max']) c[k] = Math.min(100, Number(c[k]) || 0); paint(); };
    const warn = h('select', { class: 'inp', 'aria-label': 'Melding na hoeveel dagen' }, ...[1, 2, 3, 4, 5, 6].map(n => h('option', { value: String(n), text: n + (n === 1 ? ' dag' : ' dagen') + ' zonder online' })));
    warn.value = String(c.warn_days || 6);
    warn.onchange = () => { c.warn_days = Number(warn.value); };
    const previewText = () => {
      const f = Number(c.first) || 0, st = Number(c.step) || 0, mx = Math.max(f, Number(c.max) || 0), u = pct ? '%' : ' Sparks';
      const wk = []; for (let k = 1; k <= 4; k++) wk.push('week ' + k + ': ' + nlNum(Math.min(mx, f + (k - 1) * st)) + u);
      return 'Per week zonder online: ' + wk.join(' · ') + (f + 4 * st > mx ? '' : ' · …') + '; nooit meer dan ' + nlNum(mx) + u + ' per week.';
    };
    const preview = h('p', { class: 'hint spa-dec-prev', text: previewText() });
    const go = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan' });
    go.onclick = async () => {
      const body = { action: 'decay-save', on: !!c.on, mode: pct ? 'percent' : 'fixed', first: Number(c.first), step: Number(c.step), max: Number(c.max), warn_days: Number(c.warn_days) };
      for (const k of ['first', 'step', 'max']) if (c[k] === '' || !Number.isInteger(body[k]) || body[k] < 0 || (pct && body[k] > 100)) { toast(pct ? 'Vul gehele percentages van 0 tot 100 in.' : 'Vul gehele aantallen vanaf 0 in.'); return; }
      if (body.max < body.first) { toast('Maximaal per week moet minstens zo hoog zijn als de eerste week.'); return; }
      go.disabled = true;
      const ok = await spaSave(body, 'Inactiviteit opgeslagen.', () => { draft = null; });
      if (!ok) go.disabled = false;
    };
    const log = d.decay.log || [];
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Komt iemand minstens één keer per week online, dan gebeurt er niets. Is iemand bijna een week niet online geweest, dan krijgt hij een pushmelding: "Binnenkort gaan er Sparks af, kom online om ze te behouden." Na een volle week zonder online gaan er Sparks af, en elke extra week meer. Het saldo komt nooit onder 0. Er telt alleen tijd vanaf het moment dat je dit aanzet: wie al lang weg was, verliest niets met terugwerkende kracht.' }),
      h('div', { class: 'panel spa-form' },
        h('label', { class: 'up-check rs-opt' }, on, h('span', { class: 'item-text' }, h('b', { text: 'Sparks laten afgaan bij inactiviteit' }), h('small', { text: c.on ? 'Aan: de server controleert dit elk uur.' : 'Uit: niemand verliest Sparks.' }))),
        spaField('Hoe er Sparks afgaan', mode),
        h('div', { class: 'spa-row' }, num('first', 'Eerste week'), num('step', 'Elke week erbij'), num('max', 'Maximaal per week')),
        spaField('Melding sturen na', warn),
        preview,
        h('div', { class: 'intro-acts' }, go)),
      h('h4', { class: 'spa-dec-h', text: 'Laatste afschrijvingen en meldingen' }),
      log.length ? h('div', { class: 'spa-dec-log' }, ...log.map(x => h('div', { class: 'spa-dec-it' + (x.reason === 'warn' ? ' warn' : '') },
        h('b', { text: x.name || x.uid }),
        h('span', { text: x.reason === 'warn' ? 'melding gestuurd (week ' + x.week + ' komt eraan)' : spaSparks(Math.abs(x.delta)).replace('✦ ', '−✦ ') + ' (week ' + x.week + ') · saldo ' + nlNum(x.balance) }),
        h('time', { text: spaWhen(x.at) }))))
        : h('p', { class: 'hint', text: 'Nog niets: er is nog niemand een week weggebleven.' }));
  };
  spaReg(paint); paint(); spaLoad();
  return box;
}

/* =====================  Shop en inventory (v1.3.4, Sparks stap 9)  =====================
   Alles is cosmetisch. De items staan in PocketBase (collectie `shopItems`) en worden beheerd in Admin -> Sparks > Shop; er zitten standaard geen items in.
   Kopen, uitrusten en afleggen doet de server (POST /api/shop): de Sparks gaan eraf via de centrale Sparks-functie, het saldo komt nooit onder 0,
   en per categorie kan er maar één item uitgerust zijn. De categorieën zijn voor nu een lege structuur: wat een item echt doet (de "effect-data")
   bouwen we in de volgende stappen, één categorie per keer. Alleen PocketBase. */
// zeldzaamheid, van laag naar hoog (Sparkling is het hoogst); elke heeft een eigen kleur (styles.css: .rar-<id>)
const RARITY = [
  { id: 'common', t: 'Common' }, { id: 'uncommon', t: 'Uncommon' }, { id: 'rare', t: 'Rare' }, { id: 'epic', t: 'Epic' },
  { id: 'mythic', t: 'Mythic' }, { id: 'legendary', t: 'Legendary' }, { id: 'sparkling', t: 'Sparkling' }
];
const rarRank = (id) => Math.max(0, RARITY.findIndex(r => r.id === id));
const rarName = (id) => (RARITY.find(r => r.id === id) || RARITY[0]).t;
/* v2.1.1 pb176: elk item hoort bij een abonnement (Gratis, Infinitum+, Prime), met per abonnement een laagste en hoogste zeldzaamheid
   (instellingen in Admin -> Sparks > Editor; de server rekent alles na). Kopen kan alleen met dat abonnement of hoger. */
const SHOP_TIERS = [{ id: 'free', t: 'Gratis' }, { id: 'plus', t: 'Infinitum+' }, { id: 'prime', t: 'Prime' }];
const TIER_RAR_DEF = { free: [0, 2], plus: [3, 4], prime: [5, 6] };
const tierRg = (rg) => (rg && rg.free && rg.plus && rg.prime ? rg : TIER_RAR_DEF);
const tierRars = (rg, t) => { const r = tierRg(rg)[t] || [0, 6]; return RARITY.slice(r[0], r[1] + 1); };
const tierFits = (rg, t, rar) => tierRars(rg, t).some(r => r.id === rar);
const tierForRar = (rg, rar) => (SHOP_TIERS.find(t => tierFits(rg, t.id, rar)) || SHOP_TIERS[2]).id;
const tierShort = (t) => (t === 'plus' ? 'Plus' : t === 'prime' ? 'Prime' : 'Gratis');
const tierTag = (t) => (t === 'plus' || t === 'prime' ? h('span', { class: 'tier-tag tier-' + t, text: tierShort(t) }) : null);
const tierRange = (rg, t) => { const l = tierRars(rg, t); return l.length ? (l.length === 1 ? l[0].t : l[0].t + ' t/m ' + l[l.length - 1].t) : '—'; };
/* een keuze voor abonnement + zeldzaamheid (de zeldzaamheid alleen binnen het abonnement). allowed = zeldzaamheden die überhaupt mogen (editor). */
function tierPicker(rg, tier, rar, onChange, allowed) {
  const ts = h('select', { class: 'inp', 'aria-label': 'Abonnement' }, ...SHOP_TIERS.map(t => h('option', { value: t.id, text: t.t + ' (' + tierRange(rg, t.id) + ')' })));
  const rs = h('select', { class: 'inp', 'aria-label': 'Zeldzaamheid' });
  const fill = (want) => {
    const list = tierRars(rg, ts.value).filter(r => !allowed || allowed.includes(r.id));
    rs.replaceChildren(...list.map(r => h('option', { value: r.id, text: r.t })));
    rs.value = list.some(r => r.id === want) ? want : (list[0]?.id || '');
  };
  ts.value = SHOP_TIERS.some(t => t.id === tier) && tierFits(rg, tier, rar) ? tier : tierForRar(rg, rar || 'common');
  fill(rar);
  ts.onchange = () => { fill(rs.value); onChange?.(ts.value, rs.value); };
  rs.onchange = () => onChange?.(ts.value, rs.value);
  return { ts, rs, tier: () => ts.value, rar: () => rs.value };
}
const SHOP_CATS = [
  { id: 'profile_theme', t: "Profielthema's", ic: I.user },
  { id: 'site_theme', t: 'Website-kleurenschema’s', ic: I.palette },
  { id: 'profile_border', t: 'Profielranden', ic: I.crown },
  { id: 'sparks_badge', t: 'Sparks-badge', ic: I.star },
  { id: 'chat_bubble', t: 'Chatwolk-achtergrond', ic: I.comment },
  { id: 'music_skin', t: 'Muziekstatus-skins', ic: I.music },
  { id: 'sidebar_anim', t: 'Sidebar-animaties', ic: I.monitor }
];
const shopCat = (id) => SHOP_CATS.find(c => c.id === id) || { id, t: id, ic: I.inventory };
const SHOP = { data: null, err: '', busy: false, loading: false, cat: 'all', sort: 'rarity', paints: new Set() };
const shopPaint = () => SHOP.paints.forEach(f => f());
const shopOwned = (id) => SHOP.data?.owned?.find(x => x.id === id) || null;

async function shopLoad() {
  if (!spaPb() || !S.me || SHOP.loading) return;
  SHOP.loading = true;
  try { shopSet(await pbCall('/api/shop', { action: 'list' })); SHOP.err = ''; }
  catch (e) {
    SHOP.err = e?.status === 404 ? 'De shop staat nog niet op de server (server-update Sparks stap 9 nodig).' : (e?.message || 'De shop laden mislukt.');
    if ((e?.status === 403 || e?.status === 404) && SCH.uid) schemeSet(null);   // geen Sparks (meer) voor jou: dan ook geen schema; zonder verbinding blijft het bewaarde staan
  }
  SHOP.loading = false;
  shopPaint();
}
function shopSet(d) {
  if (!Array.isArray(d?.items) || !Array.isArray(d?.owned)) throw new Error('De shop staat nog niet op de server (server-update Sparks stap 9 nodig).');
  SHOP.data = d;
  if (QST.data && Number.isFinite(d?.balance)) QST.data.balance = d.balance;   // het saldo bij Quests loopt mee
  if (d.cosmetics && S.me && PROF[S.me.uid]) { PROF[S.me.uid].cosmetics = d.cosmetics; refreshAvatars(); }   // stap 10: wat je uitrustte meteen op je eigen profiel
  const sch = d.owned.find(x => x.category === 'site_theme' && x.equipped) || null;   // stap 11: jouw kleurenschema (alleen voor jou)
  const mine = SCH.uid && SCH.uid === S.me?.uid;
  if (schKey(sch) !== (mine ? schKey(SCH) : '') || (SCH.uid && !mine)) schemeSet(sch);   // alleen als er iets veranderde (of de bewaarde kopie van een ander account is)
}
// kopen, uitrusten of afleggen; het antwoord is de hele nieuwe stand (items, inventory, saldo)
async function shopAct(action, item, extra) {
  if (SHOP.busy) return null;
  SHOP.busy = true; shopPaint();
  let r = null;
  try { r = await pbCall('/api/shop', { action, item, ...(extra || {}) }); shopSet(r); }
  catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  SHOP.busy = false; shopPaint();
  return r;
}

// het plaatje van een item, of (zonder plaatje) het icoon van de categorie in de kleur van de zeldzaamheid
function shopArt(it, big) {
  const fx = FX_PREVIEW[it.category];   // stap 10+: een profielthema (enz.) laat het effect zelf zien
  if (fx) return h('div', { class: 'shop-art fx' + (big ? ' big' : '') }, fx(it, big));
  const url = safeMedia(it.image || '');
  const icon = () => h('span', { class: 'shop-art-ic', html: shopCat(it.category).ic });
  if (!url) return h('div', { class: 'shop-art' + (big ? ' big' : '') }, icon());
  const img = h('img', { src: big ? url : thumbUrl(url), alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => img.replaceWith(icon()));   // plaatje weg of kapot: dan het icoon
  return h('div', { class: 'shop-art' + (big ? ' big' : '') }, img);
}
const rarTag = (id) => h('span', { class: 'rar-tag', text: rarName(id) });
const shopPrice = (n) => n === 0 ? 'Gratis' : spaSparks(n);
// editor: wat jij nu betaalt (korting voor iedereen, of je eigen korting als maker); een oudere server kent `pay` niet
const shopPay = (it) => Number.isFinite(it.pay) ? it.pay : it.price;
const shopPriceEl = (it) => it.off ? h('span', { class: 'shop-pr' }, h('s', { text: shopPrice(it.price) }), h('b', { text: shopPrice(shopPay(it)) })) : h('span', { class: 'qst-rw', text: shopPrice(it.price) });
const shopOffTag = (it) => it.off ? h('span', { class: 'lg-chip ok shop-off', text: it.why === 'own' ? 'Jouw ontwerp −' + it.off + '%' : '−' + it.off + '%' }) : null;
const shopBy = (it) => it.creator ? h('small', { class: 'shop-by', text: 'door ' + (it.creator === S.me?.uid ? 'jou' : it.creatorName || 'een gebruiker') }) : null;

// waarom je iets (niet) kunt kopen: { can, text }
function shopBuyState(it) {
  const bal = SHOP.data?.balance || 0;
  if (shopOwned(it.id)) return { can: false, owned: true, text: 'In bezit' };
  if (it.tier && it.tier !== 'free' && !tierAtLeast(it.tier)) return { can: false, tier: it.tier, text: 'Alleen ' + tierShort(it.tier), why: it.tier === 'plus' ? 'Vanaf Infinitum+.' : 'Alleen met Prime.' };   // pb176
  const pay = shopPay(it);
  if (bal < pay) return { can: false, text: 'Te weinig Sparks', why: 'Je komt ' + spaSparks(pay - bal) + ' tekort.' };
  return { can: true, text: pay === 0 ? 'Gratis nemen' : 'Kopen' };
}
async function shopBuy(it, after) {
  const r = await shopAct('buy', it.id, Number.isFinite(it.pay) ? { pay: it.pay } : null);   // editor: de prijs die je zag (veranderde die net, dan weigert de server)
  if (!r) return false;
  if (it.creator && it.creator !== S.me?.uid) CR.data = null;
  toast('Gekocht: ' + it.name + '. Je vindt het in je inventory.');
  after?.();
  return true;
}

// voorbeeld van één item (groot), met de koopknop
/* pb155: Preview: een item even in de echte app zien, alleen voor jou en zonder iets te kopen of op te slaan. De shop of editor gaat opzij; bovenaan staat
   een balk met Terug. Profielthema, rand, Sparks-badge en muziekstatus: je eigen profiel (met een voorbeeldnummer als je nu niets luistert). Kleurenschema:
   de hele app. Chatwolk: een chat van jou. Sidebar-animatie: je eigen kaart linksboven in de zijbalk (zo zien anderen jouw chat). */
const TRY = { cat: '', data: null, prof: null, saved: undefined, sch: null, tab: '', dm: '', dlg: false, back: null, bar: null };
const tryActive = (cat) => !!TRY.cat && (!cat || TRY.cat === cat);
// je eigen profiel zoals openProfile het van de server haalt, met het item van de preview erop
function tryProf(d) {
  if (!tryActive() || TRY.cat === 'site_theme') return d;
  const o = { ...d, cosmetics: { ...(d.cosmetics || {}), [TRY.cat]: { data: TRY.data } } };
  if (TRY.cat === 'music_skin' && !LFM.activityOf?.(S.me.uid, d, true)) o.activity = { k: 'music', t: 'Titel van het nummer', a: 'Artiest', at: Date.now() - 84000, d: 221000, p: 0, pl: true };
  return o;
}
function fxTry(cat, data, name, back) {
  if (!S.me) return;
  fxTryEnd(true);
  const me = S.me.uid;
  Object.assign(TRY, { cat, data, back: back || null, tab: S.tab, dm: S.activeDm, view: $('#app')?.dataset.view, dlg: false });
  if (cat === 'site_theme') { TRY.sch = { uid: SCH.uid, id: SCH.id, name: SCH.name, data: SCH.data }; SCH.uid = me; SCH.id = 'preview'; SCH.name = name; SCH.data = data; applyAppearance(); }
  else {
    const prof = PROF[me] || (PROF[me] = { ...(S.profile || {}) });
    TRY.prof = prof; TRY.saved = prof.cosmetics;
    prof.cosmetics = { ...(prof.cosmetics || {}), [cat]: { data } };
    refreshAvatars();
  }
  closeDialog();
  document.documentElement.classList.add('fx-try');
  const bar = (inDlg) => h('div', { class: 'fx-try-bar' + (inDlg ? ' in' : ''), role: 'status' }, h('span', { class: 'fx-try-t' }, h('b', { text: 'Preview: ' + (name || shopCat(cat).t) }),
    h('small', { text: 'Zo ziet het er echt uit. Alleen jij ziet dit; er verandert niets.' })), h('button', { class: 'glow sm fx-try-end', type: 'button', text: 'Terug', onclick: () => fxTryEnd() }));
  TRY.bar = bar(false);
  document.body.append(TRY.bar);
  document.addEventListener('keydown', tryKey, true);
  if (['profile_theme', 'profile_border', 'sparks_badge', 'music_skin'].includes(cat)) {
    TRY.dlg = true;
    // (het profiel is een venster bovenop alles: daar komt de balk ook in, zodat Terug te bereiken is)
    openProfile(me).then(() => { if (tryActive(cat) && dlg.open) { dlg.querySelector('.dlg-in')?.prepend(bar(true)); dlg.querySelector('.fx-try-end')?.focus(); } });
  }
  else if (cat === 'chat_bubble' || cat === 'site_theme') {   // pb156: ook het kleurenschema in een chat, zodat je alle onderdelen ziet (berichten, typvak, kopbalk)
    const f = (S.activeDm && dmInfo(S.activeDm) && S.activeDm) || accepted()[0]?.id;
    if (f) { S.activeDm = f; setTab('dms'); }
    else if (cat === 'chat_bubble') toast('Je hebt nog geen chat om het in te laten zien; je ziet het wel in het voorbeeld in de shop.');
  }
  else if (cat === 'sidebar_anim') {
    if (!matchMedia('(min-width: 801px)').matches) setView('list');
    document.querySelector('.sidebar .me')?.scrollIntoView({ block: 'nearest' });
  }
  setTimeout(() => { if (!dlg.open) TRY.bar?.querySelector('button')?.focus(); }, 50);
}
function tryKey(e) { if (e.key === 'Escape' && tryActive() && !dlg.open) { e.preventDefault(); e.stopPropagation(); fxTryEnd(); } }
// de preview stoppen en alles terugzetten; quiet = meteen een nieuwe preview (niet terug naar de shop of editor)
function fxTryEnd(quiet) {
  if (!TRY.cat) return;
  const t = { ...TRY }, me = S.me?.uid;
  TRY.cat = ''; TRY.data = null;
  document.removeEventListener('keydown', tryKey, true);
  TRY.bar?.remove(); TRY.bar = null;
  document.documentElement.classList.remove('fx-try');
  if (t.cat === 'site_theme' && t.sch) { if (SCH.id === 'preview') Object.assign(SCH, t.sch); applyAppearance(); }
  else if (t.prof) { if (PROF[me] === t.prof) { if (t.saved === undefined) delete t.prof.cosmetics; else t.prof.cosmetics = t.saved; } refreshAvatars(); }
  TRY.prof = null; TRY.sch = null;
  if (t.dlg) closeDialog();
  if ((t.cat === 'chat_bubble' || t.cat === 'site_theme') && S.tab !== t.tab) { S.activeDm = t.dm; setTab(t.tab); if (t.view) setView(t.view); }   // pb156: op de telefoon ook weer het scherm van daarvoor
  if (!quiet) t.back?.();
}
function openShopPreview(it) {
  const st = shopBuyState(it), bal = SHOP.data?.balance || 0;
  const pay = shopPay(it);
  const go = h('button', { class: 'glow', type: 'button', text: st.can ? st.text + (pay ? ' voor ' + spaSparks(pay) : '') : st.tier ? 'Bekijk ' + TIERS[st.tier].name : st.text, disabled: !(st.can || st.tier) || SHOP.busy });
  go.onclick = async () => { if (st.tier) { askUpgrade(st.tier, 'Dit item'); return; } go.disabled = true; if (!await shopBuy(it, closeDialog)) go.disabled = false; };   // pb176: zonder het abonnement: naar de upgrade
  openDialog(
    h('div', { class: 'shop-pv rar-' + it.rarity },
      shopArt(it, true),
      h('div', { class: 'shop-pv-top' }, rarTag(it.rarity), tierTag(it.tier), h('span', { class: 'shop-cat', text: shopCat(it.category).t })),
      h('h3', { text: it.name }),
      it.description ? h('p', { class: 'sub', text: it.description }) : null,
      it.creator ? h('p', { class: 'shop-pv-by', text: 'Ontworpen door ' + (it.creator === S.me?.uid ? 'jou' : it.creatorName || 'een gebruiker') + '. De maker krijgt een deel van wat je betaalt.' }) : null,
      h('p', { class: 'shop-pv-price' }, it.off ? h('s', { text: shopPrice(it.price) + ' ' }) : null, h('b', { text: shopPrice(pay) }), shopOffTag(it),
        h('small', { text: st.owned ? ' · Dit item zit al in je inventory.' : st.can ? ' · Saldo daarna: ' + spaSparks(bal - pay) : ' · ' + st.why })),
      it.why === 'sale' && it.sale ? h('small', { class: 'hint', text: 'Korting tot ' + new Date(it.sale.until).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.' }) : null,
      h('p', { class: 'hint', text: 'Alles in de shop is cosmetisch: het geeft geen voordeel in de app. ' + (FX_WHAT[it.category] || 'Wat dit item doet, komt er in een volgende update bij; je kunt het nu al kopen en uitrusten.') })),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: st.can ? 'Annuleren' : 'Sluiten' }),
      FX_PREVIEW[it.category] ? h('button', { class: 'ghost shop-try', type: 'button', text: 'Preview', title: 'Bekijk hoe het er echt uitziet in Infinitum (alleen voor jou)',
        onclick: () => fxTry(it.category, it.data, it.name, () => openShopPreview(it)) }) : null, go));   // pb155
}

function shopCard(it) {
  const st = shopBuyState(it);
  const buy = h('button', { class: (st.can ? 'glow' : 'ghost') + ' sm' + (st.tier ? ' tier-btn tier-' + st.tier : ''), type: 'button', text: st.text, disabled: !(st.can || st.tier) || SHOP.busy, title: st.why || '' });
  buy.onclick = (ev) => { ev.stopPropagation(); openShopPreview(it); };
  return h('div', { class: 'panel shop-card rar-' + it.rarity + (st.owned ? ' owned' : '') + (st.tier ? ' locked' : ''), role: 'button', tabindex: '0', 'aria-label': it.name + ', ' + rarName(it.rarity) + ', ' + shopPrice(it.price),
    onclick: () => openShopPreview(it), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openShopPreview(it); } } },
    shopArt(it),
    h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(it.rarity), tierTag(it.tier)), shopPriceEl(it)),
    h('b', { class: 'qst-t', text: it.name }),
    it.off || it.creator ? h('div', { class: 'shop-meta' }, shopOffTag(it), shopBy(it)) : null,
    h('div', { class: 'shop-foot' }, st.owned ? h('span', { class: 'qst-ok', html: I.check + '<span>In bezit</span>' }) : st.why ? h('small', { class: 'shop-short', text: st.why }) : h('span'), buy));
}
// knopjes per categorie (Alles + de 7), met het aantal items
function shopCatBar(list, onPick) {
  const n = (id) => list.filter(x => id === 'all' || x.category === id).length;
  return h('div', { class: 'shop-cats', role: 'tablist', 'aria-label': 'Categorie' }, ...[{ id: 'all', t: 'Alles' }, ...SHOP_CATS].map(c =>
    h('button', { class: 'shop-chip' + (SHOP.cat === c.id ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(SHOP.cat === c.id), onclick: () => { SHOP.cat = c.id; onPick(); } },
      c.t, h('span', { class: 'shop-n', text: String(n(c.id)) }))));
}
const shopBalance = () => h('div', { class: 'qst-sum' }, h('span', {}, h('b', { text: '✦ ' + nlNum(SHOP.data?.balance || 0) }), ' Sparks'),
  h('span', {}, h('b', { text: nlNum(SHOP.data?.owned?.length || 0) }), (SHOP.data?.owned?.length === 1 ? ' item' : ' items') + ' in je inventory'));

function buildShop() {
  const box = h('div', { class: 'qst shop' });
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'De shop werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' }));
    const d = SHOP.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: SHOP.err || 'Shop laden…' }));
    const cats = SHOP.cat === 'all' ? SHOP_CATS : SHOP_CATS.filter(c => c.id === SHOP.cat);
    const secs = cats.map(c => {
      const items = d.items.filter(x => x.category === c.id);
      if (!items.length && SHOP.cat === 'all') return null;
      return h('section', { class: 'shop-sec' },
        h('h3', { class: 'qst-h shop-h' }, h('span', { class: 'shop-h-ic', html: c.ic }), c.t),
        items.length ? h('div', { class: 'shop-grid' }, ...items.map(shopCard)) : h('p', { class: 'hint', text: 'In deze categorie zijn nog geen items. Kom later nog eens kijken.' }));
    }).filter(Boolean);
    box.replaceChildren(...[shopBalance(), srhCard(), shopCatBar(d.items, paint),
      !d.items.length ? h('p', { class: 'hint', text: 'De shop is nog leeg. Binnenkort komen hier de eerste items.' }) : null,
      ...secs].filter(Boolean));
  };
  SHOP.paints.add(paint);
  paint(); shopLoad(); srhLoad();
  return box;
}

/* v2.0.1 pb136: streak-herstellers kopen met Sparks (bovenaan in Sparks -> Shop). Iedereen voor wie Sparks aan staat kan ze kopen; kopen kan zolang je er
   (gratis met Prime + gekocht) minder dan 5 hebt. De server (POST /api/streak-restorers) rekent alles na. Vanaf de Streakr-pagina kom je hier via "Kopen met Sparks". */
const SRH = { d: null, busy: false, focus: false };
async function srhLoad() {
  if (!spaPb() || !S.me) return;
  try { SRH.d = await pbCall('/api/streak-restorers', { action: 'info' }); } catch { SRH.d = null; }   // oude server: dan staat de kaart er niet
  shopPaint();
  if (SRH.focus && SRH.d) {   // van de Streakr-pagina hierheen gestuurd: de kaart in beeld en even oplichten
    SRH.focus = false;
    requestAnimationFrame(() => { const el = $('#shopRestorers'); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('srh-flash'); setTimeout(() => el.classList.remove('srh-flash'), 1800); });
  }
}
function srhCard() {
  const d = SRH.d; if (!d) return null;
  // pb137: altijd klikbaar; kan het niet (te weinig Sparks, al 5), dan legt een venster uit waarom
  const buy = h('button', { class: (d.canBuy ? 'glow' : 'ghost') + ' sm', type: 'button', text: 'Kopen', disabled: SRH.busy, title: d.why || '' });
  buy.onclick = () => srhAsk();
  const have = d.prime ? `Je hebt er nu ${d.left}: ${d.free} gratis met Prime en ${d.bought} gekocht.` : `Je hebt er nu ${d.left}.`;
  return h('section', { class: 'shop-sec', id: 'shopRestorers' },
    h('h3', { class: 'qst-h shop-h' }, h('img', { class: 'srh-h-ic', src: 'assets/streakr-flame.svg', alt: '' }), 'Streak-herstellers'),
    h('div', { class: 'panel srh-card' },
      h('img', { class: 'srh-ic', src: 'assets/streakr-flame.svg', alt: '' }),
      h('div', { class: 'srh-tx' }, h('b', { text: 'Streak-hersteller' }),
        h('small', { text: `Is een streak afgelopen? Met een hersteller komt hij terug (binnen 3 dagen). ${have} Kopen kan zolang je er minder dan ${d.max} hebt.` }),
        d.why ? h('small', { class: 'shop-short', text: d.why }) : null),
      h('div', { class: 'srh-buy' }, h('b', { class: 'srh-price', text: spaSparks(d.price) }), buy)));
}
// pb137: kopen kan niet: zeggen waarom (en hoe je aan Sparks komt)
function srhCant(d) {
  const short = Math.max(0, d.price - d.balance);
  if (d.left < d.max && short > 0) {
    openDialog(
      h('h3', { text: 'Niet genoeg Sparks' }),
      h('p', { class: 'sub', text: `Een streak-hersteller kost ${spaSparks(d.price)}. Je hebt ${spaSparks(d.balance)}, dus je mist nog ${spaSparks(short)}.` }),
      h('p', { class: 'hint', text: 'Sparks verdien je met quests.' }),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' }),
        h('button', { class: 'glow', type: 'button', text: 'Sparks verdienen', onclick: () => { closeDialog(); NAV.sparks = 'quests'; renderSidebar(); showMain('main'); } })));
    return;
  }
  openDialog(
    h('h3', { text: 'Kopen kan nu niet' }),
    h('p', { class: 'sub', text: d.why || 'Je kunt nu geen streak-hersteller kopen.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'glow', type: 'button', onclick: closeDialog, text: 'Oké' })));
}
function srhAsk() {
  const d = SRH.d; if (!d) return;
  if (!d.canBuy) { srhCant(d); return; }
  const go = h('button', { class: 'glow', type: 'button', text: 'Kopen voor ' + spaSparks(d.price) });
  go.onclick = async () => {
    if (SRH.busy) return;
    SRH.busy = true; go.disabled = true; go.textContent = 'Bezig…';
    try {
      const r = await pbCall('/api/streak-restorers', { action: 'buy', pay: d.price });
      SRH.d = r; if (SHOP.data) SHOP.data.balance = r.balance;
      closeDialog(); toast(`Streak-hersteller gekocht! Je hebt er nu ${r.left}.`);
    } catch (e) { closeDialog(); toast(e?.message || 'Kopen mislukt.'); srhLoad(); }
    SRH.busy = false; shopPaint();
  };
  openDialog(
    h('h3', { text: 'Streak-hersteller kopen?' }),
    h('p', { class: 'sub', text: `Je betaalt ${spaSparks(d.price)}; je saldo wordt daarna ${spaSparks(d.balance - d.price)}. Je hebt dan ${d.left + 1} hersteller${d.left + 1 === 1 ? '' : 's'}.` }),
    h('p', { class: 'hint', text: 'Een hersteller blijft bewaard tot je hem gebruikt. Heb je Prime, dan gebruik je eerst je gratis herstellers.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}
// vanaf de Streakr-pagina: naar Sparks -> Shop, bij de herstellers
function goRestorerShop() {
  if (!sparksVisible() || !spaPb()) { toast('Sparks staat nog niet voor jou aan.'); return; }
  SRH.focus = true; NAV.sparks = 'shop';
  if (S.tab === 'sparks') { renderSidebar(); showMain('main'); } else setTab('sparks');
}
// Admin -> Sparks > Shop: de prijs van een streak-hersteller
function srhAdmin() {
  const box = h('div', { class: 'panel spa-form srh-admin' });
  const inp = h('input', { class: 'inp', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Prijs van een streak-hersteller in Sparks' });
  const go = h('button', { class: 'glow sm', type: 'button', text: 'Opslaan', disabled: true });
  go.onclick = async () => {
    const n = Number(inp.value);
    if (inp.value === '' || !Number.isInteger(n) || n < 1) { toast('De prijs is een geheel getal vanaf 1.'); return; }
    go.disabled = true;
    try { await pbCall('/api/streak-restorers', { action: 'price', price: n }); toast('Prijs opgeslagen.'); if (SRH.d) SRH.d.price = n; }
    catch (e) { toast(e?.message || 'Opslaan mislukt.'); }
    go.disabled = false;
  };
  box.append(h('h4', { class: 'spa-dec-h', text: 'Streak-hersteller' }),
    h('p', { class: 'hint', text: 'Iedereen kan streak-herstellers kopen in de shop, zolang hij er (gratis met Prime + gekocht) minder dan 5 heeft. Standaard kost er een 500 Sparks.' }),
    spaField('Prijs van een streak-hersteller (Sparks)', inp), h('div', { class: 'intro-acts' }, go));
  pbCall('/api/streak-restorers', { action: 'info' }).then(d => { inp.value = String(d.price); go.disabled = false; })
    .catch(() => { box.replaceChildren(h('p', { class: 'hint', text: 'Streak-herstellers kopen: zet eerst de server-update pb136 op PocketBase.' })); });
  return box;
}

// Inventory: al je items; uitrusten of afleggen; sorteren op zeldzaamheid, naam of categorie
const INV_SORTS = [['rarity', 'Zeldzaamheid (hoog → laag)'], ['rarity-up', 'Zeldzaamheid (laag → hoog)'], ['name', 'Naam (A → Z)'], ['category', 'Categorie'], ['new', 'Laatst gekocht']];
function invSorted(list) {
  const byName = (a, b) => a.name.localeCompare(b.name, 'nl', { sensitivity: 'base' });
  const cat = (x) => SHOP_CATS.findIndex(c => c.id === x.category);
  const f = {
    rarity: (a, b) => rarRank(b.rarity) - rarRank(a.rarity) || byName(a, b),
    'rarity-up': (a, b) => rarRank(a.rarity) - rarRank(b.rarity) || byName(a, b),
    name: byName,
    category: (a, b) => cat(a) - cat(b) || rarRank(b.rarity) - rarRank(a.rarity) || byName(a, b),
    new: (a, b) => (b.boughtAt || 0) - (a.boughtAt || 0) || byName(a, b)
  }[SHOP.sort] || byName;
  return [...list].sort(f);
}
function invCard(it) {
  const btn = h('button', { class: (it.equipped ? 'ghost' : 'glow') + ' sm', type: 'button', text: it.equipped ? 'Afleggen' : 'Uitrusten', disabled: SHOP.busy });
  btn.onclick = async () => {
    const r = await shopAct(it.equipped ? 'unequip' : 'equip', it.id);
    if (r) toast(it.equipped ? it.name + ' afgelegd.' : it.name + ' uitgerust.');
  };
  return h('div', { class: 'panel shop-card inv-card rar-' + it.rarity + (it.equipped ? ' equipped' : '') },
    shopArt(it),
    h('div', { class: 'qst-top' }, rarTag(it.rarity), it.equipped ? h('span', { class: 'lg-chip ok', text: 'Uitgerust' }) : null),
    h('b', { class: 'qst-t', text: it.name }),
    h('small', { class: 'shop-cat', text: shopCat(it.category).t + (it.creator ? ' · door ' + (it.creator === S.me?.uid ? 'jou' : it.creatorName || 'een gebruiker') : '') }),
    h('div', { class: 'shop-foot' }, h('small', { class: 'shop-short', text: it.boughtAt ? 'Gekocht ' + dayLabel(new Date(it.boughtAt)).toLowerCase() : '' }), btn));
}
function buildInventory() {
  const box = h('div', { class: 'qst shop' });
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Je inventory werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' }));
    const d = SHOP.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: SHOP.err || 'Inventory laden…' }));
    const sort = h('select', { class: 'inp shop-sort', 'aria-label': 'Sorteren' }, ...INV_SORTS.map(([v, t]) => h('option', { value: v, text: t })));
    sort.value = SHOP.sort;
    sort.onchange = () => { SHOP.sort = sort.value; paint(); };
    const list = invSorted(d.owned.filter(x => SHOP.cat === 'all' || x.category === SHOP.cat));
    const toShop = h('button', { class: 'glow sm', type: 'button', text: 'Naar de shop', onclick: () => { NAV.sparks = 'shop'; renderSidebar(); showMain('main'); } });
    box.replaceChildren(...[shopBalance(),
      !d.owned.length ? h('div', { class: 'panel shop-empty' }, h('p', { class: 'hint', text: 'Je hebt nog geen items. Koop er een in de shop met je Sparks.' }), toShop) : null,
      d.owned.length ? h('div', { class: 'shop-tools' }, shopCatBar(d.owned, paint), h('label', { class: 'shop-sortl' }, h('small', { text: 'Sorteren op' }), sort)) : null,
      d.owned.length && !list.length ? h('p', { class: 'hint', text: 'Je hebt nog geen items in deze categorie.' }) : null,
      list.length ? h('div', { class: 'shop-grid' }, ...list.map(invCard)) : null,
      d.owned.length ? h('p', { class: 'hint', text: 'Per categorie kun je één item tegelijk uitrusten. Wat de items doen, komt er per categorie bij in de volgende updates.' }) : null].filter(Boolean));
  };
  SHOP.paints.add(paint);
  paint(); shopLoad();
  return box;
}

/* =====================  Sparks stap 17: leaderboard  =====================
   Twee lijsten, globaal en van altijd (geen week- of maandstand): meeste Sparks (het huidige saldo, net als de Sparks-badge) en meeste voltooide quests.
   Alleen de top 20 is te zien; de stand van iedereen blijft op de server bewaard (sparks.sparks_balance / quests_completed), zodat wie stijgt er vanzelf in komt.
   POST /api/sparks-leaderboard -> { top, sparks: [{ uid, name, value, rank }], quests: [...], me: { sparks: { value, rank }, quests: { ... } } }.
   Wordt één keer per keer laden van de pagina opgehaald (geen live updates), net als de Streakr top 10. Er is geen schakelaar: niet uit te zetten of te verbergen. */
const LB = { data: null, err: '', p: null };
const LB_KINDS = [
  { id: 'sparks', title: 'Meeste Sparks', ic: I.diamond, unit: (n) => spaSparks(n), none: 'Nog niemand heeft Sparks.' },
  { id: 'quests', title: 'Meeste quests', ic: I.quests, unit: (n) => nlNum(n) + (n === 1 ? ' quest' : ' quests'), none: 'Nog niemand heeft een quest voltooid.' }
];
function lbLoad() {
  if (LB.data || LB.p || !spaPb() || !S.me) return LB.p;
  LB.p = pbCall('/api/sparks-leaderboard', {}).then((d) => {
    if (!Array.isArray(d?.sparks) || !Array.isArray(d?.quests)) throw new Error('Onverwacht antwoord van de server.');
    LB.data = d; LB.err = '';
    loadProfiles([...d.sparks, ...d.quests].map(x => x.uid));
  }).catch((e) => { LB.err = e?.status === 404 ? 'Het leaderboard staat nog niet op de server (server-update Sparks stap 17 nodig).' : (e?.message || 'Het leaderboard laden mislukt.'); })   // mislukt: bij de volgende keer openen opnieuw proberen
    .finally(() => { LB.p = null; });
  return LB.p;
}
function buildLeaderboard() {
  const box = h('div', { class: 'qst lb' });
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Het leaderboard werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' }));
    const d = LB.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: LB.err || 'Leaderboard laden…' }));
    const top = d.top || 20, me = S.me?.uid;
    const board = (k) => {
      const list = d[k.id] || [], my = d.me?.[k.id] || { value: 0, rank: null };
      const row = (x) => {
        const name = PROF[x.uid]?.username || x.name || 'Onbekend';
        return h('button', { class: 'lb-row' + (x.uid === me ? ' mine' : '') + (x.rank <= 3 ? ' p' + x.rank : ''), type: 'button', title: name + ': ' + k.unit(x.value), onclick: () => openProfile(x.uid) },
          h('span', { class: 'lb-rank', text: String(x.rank) }), avatar(x.uid, name, 34, true), h('b', { class: 'lb-name', text: name }), h('span', { class: 'lb-val', text: k.unit(x.value) }));
      };
      return h('section', { class: 'panel lb-board' },
        h('h3', { class: 'lb-h' }, h('span', { class: 'lb-ic', html: k.ic }), k.title, h('small', { text: 'top ' + top })),
        list.length ? h('div', { class: 'lb-list' }, ...list.map(row)) : h('p', { class: 'hint', text: k.none }),
        h('p', { class: 'lb-me' }, h('span', { text: 'Jij: ' }), h('b', { text: my.rank ? '#' + my.rank : 'buiten de top ' + top }), ' · ' + k.unit(my.value || 0)));
    };
    box.replaceChildren(h('div', { class: 'lb-grid' }, ...LB_KINDS.map(board)),
      h('p', { class: 'hint', text: 'Het leaderboard telt alles sinds het begin en wordt bijgewerkt als je de pagina opnieuw laadt. Bij een gelijke stand deel je dezelfde plek.' }));
  };
  paint();
  if (!LB.data) lbLoad()?.then(() => { if (box.isConnected) paint(); });
  return box;
}

/* v2.0.4 pb169: Sparks -> Plus & Prime. Kopen met Sparks (1 week tot 1 jaar), zelf kiezen of het vanzelf verlengt, één keer een gratis proefperiode,
   codes inwisselen en meedoen aan lotingen. Alles gaat via POST /api/plans (lib/plans169.js); de server bepaalt de prijs en zet je abonnement. */
const PLN = { data: null, err: '', busy: false, tier: 'plus', period: 'm1', auto: true, trial: false, code: '' };
const PLN_P = { w1: '1 week', m1: '1 maand', m3: '3 maanden', m6: '6 maanden', y1: '1 jaar' };
const PLN_RANK = { free: 0, plus: 1, prime: 2 };
const plnDate = (ms) => new Date(ms).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
const plnLeft = (ms) => { const d = Math.ceil((ms - Date.now()) / 864e5); return d <= 1 ? 'nog minder dan een dag' : 'nog ' + d + ' dagen'; };
async function plnLoad() {
  if (!spaPb() || PLN.busy) return;
  try { PLN.data = await pbCall('/api/plans', { action: 'info' }); PLN.err = ''; } catch (e) { PLN.err = e?.message || 'Laden mislukt.'; }
  PLN.paint?.();
}
async function plnAct(body, okMsg) {
  if (PLN.busy) return null;
  PLN.busy = true; PLN.paint?.();
  let r = null;
  try {
    r = await pbCall('/api/plans', body); PLN.data = r; PLN.err = '';
    if (SHOP.data && Number.isFinite(r.balance)) SHOP.data.balance = r.balance;
    if (QST.data && Number.isFinite(r.balance)) QST.data.balance = r.balance;
    toast(r.done || okMsg || 'Gelukt.');
  } catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  PLN.busy = false; PLN.paint?.();
  return r;
}
function buildSparkPlans() {
  const box = h('div', { class: 'pln' });
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Plus en Prime kopen werkt alleen met PocketBase.' }));
    const d = PLN.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: PLN.err || 'Laden…' }));
    const mine = d.mine && d.mine.status !== 'ended' ? d.mine : null, perm = d.perm || 'free';
    const cur = mine && PLN_RANK[mine.tier] > PLN_RANK[perm] ? mine.tier : perm;
    const busy = PLN.busy;
    const out = [];

    // 1. jouw abonnement
    {
      const ic = h('img', { class: 'pln-tic', src: TIERS[cur].icon, alt: '' });
      let title = TIERS[cur].name, text;
      if (mine) text = (mine.status === 'trial' ? 'Proefperiode tot ' : 'Tot ') + plnDate(mine.until) + ' (' + plnLeft(mine.until) + ').';
      else if (perm !== 'free') text = 'Via een aanvraag. Dit blijft gewoon staan.';
      else text = 'Je gebruikt het gratis Infinitum.';
      const rows = [h('div', { class: 'pln-me-h' }, ic, h('span', { class: 'item-text' }, h('b', { text: title }), h('small', { text })),
        h('span', { class: 'pln-bal', title: 'Je saldo' }, '✦ ', h('b', { text: nlNum(d.balance || 0) })))];
      if (mine && mine.period) {
        const trial = mine.status === 'trial', pr = d.prices?.[mine.tier]?.[mine.period];
        const price = pr ? spaSparks(pr.pay) : 'de prijs van dat moment';
        const what = trial ? (mine.keep ? `Na de proefperiode betaal je ${price} voor ${PLN_P[mine.period]}${mine.auto ? ', en daarna verlengt het steeds vanzelf' : ''}.` : 'Opgezegd: je betaalt niets en houdt het tot het einde van de proefperiode.')
          : mine.keep ? `Op ${plnDate(mine.until)} verlengt het vanzelf: ${price} voor ${PLN_P[mine.period]}.` : 'Het verlengt niet vanzelf. Je houdt het tot de einddatum.';
        const cb = h('input', { type: 'checkbox' }); cb.checked = !!mine.auto; cb.disabled = busy;
        cb.addEventListener('change', () => plnAct({ action: 'auto', on: cb.checked }));
        rows.push(h('p', { class: 'pln-what', text: what }),
          h('div', { class: 'pln-me-acts' },
            h('label', { class: 'tog pln-tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'Vanzelf verlengen' })), cb, h('i')),
            (trial ? mine.keep : mine.keep || mine.auto) ? h('button', { class: 'ghost sm', type: 'button', text: 'Opzeggen', disabled: busy,
              onclick: () => { if (confirm(trial ? 'Proefperiode opzeggen? Je betaalt niets en houdt ' + TIERS[mine.tier].name + ' tot ' + plnDate(mine.until) + '.' : 'Opzeggen? Je houdt ' + TIERS[mine.tier].name + ' tot ' + plnDate(mine.until) + ' en er gaan geen Sparks meer af.')) plnAct({ action: 'cancel' }); } }) : null));
      } else if (mine) rows.push(h('p', { class: 'pln-what', text: mine.source === 'giveaway' ? 'Gewonnen in een loting. Het stopt vanzelf op de einddatum.' : 'Via een code. Het stopt vanzelf op de einddatum.' }));
      out.push(h('section', { class: 'panel pln-me' }, ...rows));
    }

    if (!d.on) { out.push(h('p', { class: 'hint', text: 'Plus en Prime kopen met Sparks staat op dit moment uit.' })); }
    else {
      // 2. kiezen
      if (d.sale) out.push(h('div', { class: 'pln-sale' }, h('b', { text: d.sale.pct + '% korting' }),
        h('span', { text: ' op ' + [d.sale.plus ? 'Plus' : '', d.sale.prime ? 'Prime' : ''].filter(Boolean).join(' en ') + ', nog tot ' + plnDate(d.sale.until) + '.' })));
      const can = (t) => PLN_RANK[t] > PLN_RANK[perm] && !(mine && PLN_RANK[mine.tier] > PLN_RANK[t]);
      if (!can(PLN.tier)) PLN.tier = can('plus') ? 'plus' : 'prime';
      if (!d.periods.includes(PLN.period)) PLN.period = d.periods.includes('m1') ? 'm1' : d.periods[0];
      const tierCard = (t) => {
        const m1 = d.prices[t].m1 || Object.values(d.prices[t])[0], ok = can(t);
        return h('button', { class: 'pln-tier' + (PLN.tier === t ? ' on' : '') + ' t-' + t, type: 'button', disabled: !ok || busy, 'aria-pressed': String(PLN.tier === t),
          onclick: () => { PLN.tier = t; if (!d.trial[t]) PLN.trial = false; paint(); } },
          h('img', { src: TIERS[t].icon, alt: '' }), h('b', { text: TIERS[t].name }),
          h('small', { text: !ok ? (cur === t ? 'Heb je al' : 'Je hebt al iets hogers') : 'vanaf ' + spaSparks(Math.min(...Object.values(d.prices[t]).map(x => x.perMonth))) + ' per maand' }),
          m1 && ok && m1.sale ? h('span', { class: 'pln-tag', text: '−' + m1.sale + '%' }) : null);
      };
      const tiers = h('div', { class: 'pln-tiers' }, tierCard('plus'), tierCard('prime'));
      const base = d.prices[PLN.tier]?.m1?.perMonth || d.base[PLN.tier];
      const perCard = (p) => {
        const x = d.prices[PLN.tier][p];
        const save = p !== 'w1' && p !== 'm1' && x.perMonth < base ? Math.round((1 - x.perMonth / base) * 100) : 0;
        return h('button', { class: 'pln-per' + (PLN.period === p ? ' on' : ''), type: 'button', disabled: busy, 'aria-pressed': String(PLN.period === p), onclick: () => { PLN.period = p; paint(); } },
          h('b', { text: PLN_P[p] }),
          h('span', { class: 'pln-price' }, x.sale ? h('s', { text: nlNum(x.full) }) : null, h('strong', { text: '✦ ' + nlNum(x.pay) })),
          h('small', { text: p === 'w1' ? x.days + ' dagen' : spaSparks(x.perMonth) + ' per maand' }),
          save ? h('span', { class: 'pln-tag ok', text: 'bespaar ' + save + '%' }) : null);
      };
      const pers = h('div', { class: 'pln-pers' }, ...d.periods.map(perCard));
      const x = d.prices[PLN.tier][PLN.period];
      const trialOk = !!d.trial[PLN.tier] && !mine;
      if (!trialOk) PLN.trial = false;
      const autoCb = h('input', { type: 'checkbox' }); autoCb.checked = PLN.auto; autoCb.disabled = busy;
      autoCb.addEventListener('change', () => { PLN.auto = autoCb.checked; paint(); });
      const trialCb = h('input', { type: 'checkbox' }); trialCb.checked = PLN.trial; trialCb.disabled = busy;
      trialCb.addEventListener('change', () => { PLN.trial = trialCb.checked; paint(); });
      const short = Math.max(0, x.pay - (d.balance || 0));
      const sum = PLN.trial
        ? `Je krijgt ${TIERS[PLN.tier].name} meteen, ${d.trial.days} dagen gratis. Daarna gaat er ${spaSparks(x.pay)} af voor ${PLN_P[PLN.period]}${PLN.auto ? ' en verlengt het steeds vanzelf' : ''}. Opzeggen in de proefperiode = niets betalen.`
        : mine && mine.tier === PLN.tier ? `Je betaalt nu ${spaSparks(x.pay)}: ${PLN_P[PLN.period]} komt erbij, na ${plnDate(mine.until)}.`
        : mine && PLN_RANK[PLN.tier] > PLN_RANK[mine.tier] ? `Je betaalt nu ${spaSparks(x.pay)} voor ${PLN_P[PLN.period]} ${TIERS[PLN.tier].name}. De tijd die je nog had met ${TIERS[mine.tier].name} gaat niet verloren: die komt er naar verhouding bij.`
        : `Je betaalt nu ${spaSparks(x.pay)} voor ${PLN_P[PLN.period]} ${TIERS[PLN.tier].name}.` + (PLN.auto ? ` Daarna verlengt het steeds vanzelf, tot je opzegt.` : ' Daarna stopt het vanzelf.');
      const buy = h('button', { class: 'glow', type: 'button', disabled: busy || (!PLN.trial && short > 0) || !can(PLN.tier),
        text: busy ? 'Even geduld…' : PLN.trial ? 'Start ' + d.trial.days + ' dagen gratis' : 'Koop voor ✦ ' + nlNum(x.pay),
        onclick: () => {
          if (!PLN.trial && !confirm(`${TIERS[PLN.tier].name} voor ${PLN_P[PLN.period]} kopen voor ${spaSparks(x.pay)}?`)) return;
          plnAct({ action: 'buy', tier: PLN.tier, period: PLN.period, auto: PLN.auto, trial: PLN.trial, pay: x.pay });
        } });
      out.push(h('section', { class: 'panel pln-pick' },
        h('h3', { class: 'pln-h', text: 'Kies je abonnement' }), tiers,
        h('h3', { class: 'pln-h', text: 'Hoe lang?' }), pers,
        h('div', { class: 'pln-opts' },
          h('label', { class: 'tog pln-tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'Vanzelf verlengen' }), h('small', { text: 'Aan het eind gaan dezelfde Sparks er weer af. Opzeggen kan altijd.' })), autoCb, h('i')),
          trialOk ? h('label', { class: 'tog pln-tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'Eerste ' + (d.trial.days === 7 ? 'week' : d.trial.days + ' dagen') + ' gratis' }), h('small', { text: 'Eén keer per account. Je betaalt pas na de proefperiode.' })), trialCb, h('i')) : null),
        h('p', { class: 'pln-sum', text: sum }),
        !PLN.trial && short > 0 ? h('p', { class: 'pln-short', text: `Je hebt ${spaSparks(d.balance || 0)}: je mist nog ${spaSparks(short)}. Verdien er meer met Quests.` }) : null,
        h('div', { class: 'pln-acts' }, buy,
          h('button', { class: 'linkish', type: 'button', text: 'Wat zit erin?', onclick: () => openPlans() }))));
    }

    // 3. code
    {
      const inp = h('input', { class: 'inp pln-code', maxlength: 24, placeholder: 'Bijv. KERST25', autocomplete: 'off', 'aria-label': 'Code', value: PLN.code });
      inp.addEventListener('input', () => { PLN.code = inp.value; });
      const go = () => { const c = inp.value.trim(); if (!c) { toast('Vul een code in.'); return; } plnAct({ action: 'redeem', code: c }).then(r => { if (r) PLN.code = ''; paint(); }); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      out.push(h('section', { class: 'panel pln-box' },
        h('h3', { class: 'pln-h', text: 'Heb je een code?' }),
        h('p', { class: 'hint', text: 'Soms delen we codes bij een event. Daarmee krijg je gratis Plus of Prime.' }),
        h('div', { class: 'pln-row' }, inp, h('button', { class: 'ghost', type: 'button', text: 'Inwisselen', disabled: busy, onclick: go }))));
    }

    // 4. lotingen
    if (d.giveaways?.length || d.results?.length) {
      const ga = (g) => h('div', { class: 'pln-ga' + (g.in ? ' in' : '') },
        h('img', { src: TIERS[g.tier].icon, alt: '' }),
        h('span', { class: 'item-text' }, h('b', { text: g.title }), g.text ? h('small', { class: 'pln-ga-t', text: g.text }) : null,
          h('small', { text: `${g.winners} × ${g.days} dagen ${TIERS[g.tier].name} · trekking ${plnDate(g.endsAt)} · ${g.entries} ${g.entries === 1 ? 'deelnemer' : 'deelnemers'}` })),
        g.in ? h('button', { class: 'ghost sm', type: 'button', text: 'Je doet mee ✓', title: 'Niet meer meedoen', disabled: busy, onclick: () => { if (confirm('Niet meer meedoen aan deze loting?')) plnAct({ action: 'leave', id: g.id }); } })
          : h('button', { class: 'glow sm', type: 'button', text: 'Doe mee', disabled: busy, onclick: () => plnAct({ action: 'enter', id: g.id }) }));
      const res = (g) => h('div', { class: 'pln-res' + (g.won ? ' won' : '') }, h('b', { text: g.title }),
        h('small', { text: g.status === 'cancelled' ? 'Gaat niet door' : g.won ? `Gewonnen: ${g.days} dagen ${TIERS[g.tier].name}! 🎉` : 'Niet gewonnen, volgende keer beter.' }));
      out.push(h('section', { class: 'panel pln-box' },
        h('h3', { class: 'pln-h', text: 'Lotingen' }),
        ...(d.giveaways.length ? d.giveaways.map(ga) : [h('p', { class: 'hint', text: 'Er loopt nu geen loting.' })]),
        ...(d.results?.length ? [h('small', { class: 'pln-sub', text: 'Uitslagen' }), ...d.results.map(res)] : [])));
    }
    box.replaceChildren(...out);
  };
  PLN.paint = () => { if (box.isConnected) paint(); };
  paint();
  plnLoad();
  return box;
}

/* Admin -> Abonnementen (pb169): prijzen, korting per duur, tijdelijke actie, proefperiode, codes en lotingen. POST /api/plans-admin (moderators). */
const PLNA = { d: null, err: '', busy: false, paint: null };
async function plnaCall(body, msg) {
  if (PLNA.busy) return false;
  PLNA.busy = true; PLNA.paint?.();
  let ok = false;
  try { PLNA.d = await pbCall('/api/plans-admin', body); PLNA.err = ''; ok = true; if (msg) toast(msg); } catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  PLNA.busy = false; PLNA.paint?.();
  return ok;
}
const plnaLocal = (ms) => { const d = new Date(ms - new Date().getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
const plnaMs = (v) => { const t = new Date(v).getTime(); return Number.isFinite(t) ? t : 0; };
/* =====================  v2.1.0 pb174: Admin -> Bestanden  =====================
   Alle geüploade bestanden (POST /api/files-admin): tellers, zoeken en filteren, gevaarlijke bestanden apart,
   bekijken/afspelen, naar het bericht, langer bewaren en verwijderen. DM-bestanden: alleen naam, grootte, wie en wanneer (privacy). */
const FLA = { d: null, err: '', busy: false, paint: null, f: { q: '', user: '', kind: 'all', where: 'all', risky: false, sort: 'new', page: 1 } };
async function flaCall(body, msg) {
  if (FLA.busy) return false;
  FLA.busy = true; FLA.paint?.();
  let ok = false;
  try { const d = await pbCall('/api/files-admin', { ...FLA.f, ...body }); FLA.d = d; FLA.f.page = d.page || 1; FLA.err = ''; ok = true; if (msg || d.done) toast(msg || d.done); }
  catch (e) { FLA.err = e?.message || 'Laden lukte niet.'; if (FLA.d) toast(FLA.err); }
  FLA.busy = false; FLA.paint?.();
  return ok;
}
const FLA_KINDS = [['all', 'Alle soorten'], ['audio', 'Muziek en geluid'], ['video', 'Video'], ['image', 'Afbeeldingen'], ['doc', 'Documenten'], ['archive', 'Archieven (zip)'], ['other', 'Overig']];
const flaAgo = (ts) => { const m = Math.max(0, Math.floor((Date.now() - ts) / 60000)); return m < 1 ? 'zojuist' : m < 60 ? m + ' min geleden' : m < 1440 ? Math.floor(m / 60) + ' uur geleden' : Math.floor(m / 1440) + ' dagen geleden'; };
function flaGoMsg(it) {
  if (!it.sid) return;
  applyOpen(`server:${it.sid}:${it.cid || GENERAL}`);
  if (!it.mid) return;
  let n = 0;
  const t = setInterval(() => { const el = document.querySelector(`#msgList .msg[data-mid="${CSS.escape(it.mid)}"]`); if (el || ++n > 20) { clearInterval(t); if (el) jumpTo(it.mid); else toast('Het bericht staat te ver terug om te tonen.'); } }, 250);
}
function flaDelete(it) {
  openDialog(h('h3', { text: 'Bestand verwijderen?' }),
    h('p', { class: 'sub', text: '“' + it.name + '” (' + fmtBytes(it.size) + ', van @' + it.uname + ') wordt meteen verwijderd. In de chat staat dan “Verwijderd door een moderator”. Dit kun je niet ongedaan maken.' }),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow danger', type: 'button', onclick: () => { closeDialog(); flaCall({ action: 'delete', id: it.id }); }, text: 'Verwijderen' })));
}
function buildFilesAdmin() {
  const box = h('div', { class: 'adm-cards fla' });
  const sel = (val, opts, label, fn) => { const s = h('select', { class: 'inp fla-sel', 'aria-label': label }, ...opts.map(([v, t]) => h('option', { value: v, text: t }))); s.value = val; s.addEventListener('change', () => fn(s.value)); return s; };
  let qT = 0;
  const reload = () => { FLA.f.page = 1; flaCall({ action: 'list' }); };
  const qIn = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op bestandsnaam…', value: FLA.f.q, 'aria-label': 'Zoek op bestandsnaam' });
  const uIn = h('input', { class: 'inp', type: 'search', placeholder: '@gebruiker', value: FLA.f.user, 'aria-label': 'Zoek op gebruiker' });
  const typed = () => { clearTimeout(qT); qT = setTimeout(() => { FLA.f.q = qIn.value.trim(); FLA.f.user = uIn.value.trim(); reload(); }, 350); };
  qIn.addEventListener('input', typed); uIn.addEventListener('input', typed);
  const filters = h('div', { class: 'fla-filters' }, qIn, uIn,
    sel(FLA.f.kind, FLA_KINDS, 'Soort', (v) => { FLA.f.kind = v; reload(); }),
    sel(FLA.f.where, [['all', 'DM’s en servers'], ['chan', 'Alleen servers'], ['dm', 'Alleen DM’s']], 'Waar', (v) => { FLA.f.where = v; reload(); }),
    sel(FLA.f.sort, [['new', 'Nieuwste eerst'], ['big', 'Grootste eerst'], ['exp', 'Verloopt het eerst']], 'Sorteren', (v) => { FLA.f.sort = v; reload(); }));
  const statsBox = h('div'), riskTabs = h('div', { class: 'fla-tabs' }), listBox = h('div', { class: 'fla-list' }), pager = h('div', { class: 'fla-pager' });
  const tile = (n, t, s, tone) => h('div', { class: 'ov-tile ' + (tone || '') }, h('b', { text: n }), h('span', { text: t }), h('small', { text: s }));
  const row = (it) => {
    const icon = it.risky ? FILE_WARN : FILE_ICON, ext = (it.name.match(/\.([A-Za-z0-9]{1,6})$/) || [])[1] || '';
    const left = it.forever ? 'voor altijd bewaard' : it.kept ? 'langer bewaard · ' + fileLeft(it) : fileLeft(it);
    const f = { id: it.id, name: it.name, size: it.size, risky: it.risky, exp: it.exp, path: it.path };
    let player = null;
    if (it.path && !it.risky) player = AUDIO_EXT.test(it.name) ? (PLAYERS.get('a:' + fileUrl(f)) || (() => { const p = audioPlayer(fileUrl(f), it.name); PLAYERS.set('a:' + fileUrl(f), p); return p; })())
      : VIDEO_EXT.test(it.name) ? (PLAYERS.get('v:' + fileUrl(f)) || (() => { const p = videoPlayer(fileUrl(f)); PLAYERS.set('v:' + fileUrl(f), p); return p; })()) : null;
    const keepBtn = h('button', { class: 'ghost sm', type: 'button', disabled: FLA.busy, text: 'Bewaren ▾', onclick: (e) => {
      e.stopPropagation(); const r = zsrect(e.currentTarget);
      openCtx(r.left, r.bottom + 4, [
        { icon: I.star, label: '7 dagen (vanaf nu)', run: () => flaCall({ action: 'keep', id: it.id, days: 7 }) },
        { icon: I.star, label: '30 dagen (vanaf nu)', run: () => flaCall({ action: 'keep', id: it.id, days: 30 }) },
        { icon: I.star, label: 'Voor altijd', run: () => flaCall({ action: 'keep', id: it.id, days: 0 }) },
        ...(it.kept ? [{ icon: I.x, label: 'Normaal (3 dagen na uploaden)', run: () => flaCall({ action: 'keep', id: it.id, days: -1 }) }] : [])]);
    } });
    return h('div', { class: 'fla-row' + (it.risky ? ' risky' : '') },
      h('span', { class: 'fla-ic', html: icon }, ext ? h('small', { text: ext.toUpperCase() }) : null),
      h('div', { class: 'fla-main' },
        h('b', { text: it.name, title: it.name }),
        h('small', { text: fmtBytes(it.size) + ' · @' + it.uname + ' · ' + flaAgo(it.at) + ' · ' + left }),
        h('small', { class: 'fla-where' }, it.scope === 'dm' ? h('span', { class: 'fla-lock', text: '🔒 ' + it.where + ' — privé, niet te openen' }) : h('span', { text: it.where }),
          it.risky ? h('span', { class: 'fla-warn', text: ' · kan gevaarlijk zijn' }) : null, it.used ? null : h('span', { class: 'fla-warn', text: ' · (nog) niet in een bericht' })),
        player),
      h('div', { class: 'fla-acts' },
        it.path ? h('button', { class: 'ghost sm', type: 'button', text: 'Downloaden', onclick: () => downloadChatFile(f) }) : null,
        it.sid ? h('button', { class: 'ghost sm', type: 'button', text: 'Naar bericht', onclick: () => flaGoMsg(it) }) : null,
        keepBtn,
        h('button', { class: 'ghost sm danger', type: 'button', disabled: FLA.busy, text: 'Verwijderen', onclick: () => flaDelete(it) })));
  };
  const paint = () => {
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Werkt alleen met PocketBase.' }));
    const d = FLA.d;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: FLA.err || 'Laden…' }));
    const st = d.stats;
    statsBox.replaceChildren(h('div', { class: 'ov-tiles' },
      tile(nlNum(st.count), 'Bestanden', 'staan nu op de server'), tile(fmtBytes(st.bytes), 'Opslag', 'samen', st.bytes > 5 * 1024 ** 3 ? 'warn' : ''),
      tile(nlNum(st.chan.count), 'In servers', fmtBytes(st.chan.bytes)), tile(nlNum(st.dm.count), 'In DM’s', fmtBytes(st.dm.bytes)),
      tile(nlNum(st.risky), 'Gevaarlijk', 'krijgen een waarschuwing', st.risky ? 'warn' : 'ok'), tile(nlNum(st.kept), 'Langer bewaard', 'door een moderator')),
      st.top.length ? h('div', { class: 'fla-top' }, h('b', { text: 'Gebruikt de meeste opslag' }),
        ...st.top.map((u, i) => h('button', { class: 'fla-top-u', type: 'button', title: 'Alleen bestanden van @' + u.uname, onclick: () => { uIn.value = u.uname; FLA.f.user = u.uname; reload(); } },
          h('span', { text: (i + 1) + '. @' + u.uname }), h('small', { text: u.count + ' · ' + fmtBytes(u.bytes) })))) : null);
    riskTabs.replaceChildren(
      h('button', { class: 'fla-tab' + (FLA.f.risky ? '' : ' on'), type: 'button', text: 'Alle bestanden', onclick: () => { FLA.f.risky = false; reload(); } }),
      h('button', { class: 'fla-tab warn' + (FLA.f.risky ? ' on' : ''), type: 'button', text: 'Gevaarlijke bestanden' + (st.risky ? ' (' + st.risky + ')' : ''), onclick: () => { FLA.f.risky = true; reload(); } }));
    listBox.replaceChildren(...(d.items.length ? d.items.map(row) : [h('p', { class: 'hint', text: FLA.f.q || FLA.f.user || FLA.f.kind !== 'all' || FLA.f.where !== 'all' || FLA.f.risky ? 'Geen bestanden gevonden met deze filters.' : 'Er staan nog geen bestanden op de server.' })]));
    pager.replaceChildren(...(d.pages > 1 ? [
      h('button', { class: 'ghost sm', type: 'button', disabled: d.page <= 1 || FLA.busy, text: '← Vorige', onclick: () => { FLA.f.page = d.page - 1; flaCall({ action: 'list' }); } }),
      h('small', { text: 'Pagina ' + d.page + ' van ' + d.pages + ' · ' + nlNum(d.total) + ' bestanden' }),
      h('button', { class: 'ghost sm', type: 'button', disabled: d.page >= d.pages || FLA.busy, text: 'Volgende →', onclick: () => { FLA.f.page = d.page + 1; flaCall({ action: 'list' }); } })] : [h('small', { text: nlNum(d.total) + ' bestand' + (d.total === 1 ? '' : 'en') })]));
    if (!box.childNodes.length || box.firstChild?.classList?.contains('hint')) box.replaceChildren(
      h('div', { class: 'adm-card' }, h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: FILE_ICON }), h('span', { class: 'item-text' }, h('b', { text: 'Overzicht' }), h('small', { text: 'Bestanden verlopen na 3 dagen, tenzij een moderator ze langer bewaart.' }))), statsBox),
      h('div', { class: 'adm-card' }, h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: I.search || FILE_ICON }), h('span', { class: 'item-text' }, h('b', { text: 'Bestanden' }), h('small', { text: 'Zoek, filter en beheer.' }))), riskTabs, filters, listBox, pager));
    box.classList.toggle('busy', FLA.busy);
  };
  FLA.paint = paint;
  paint();
  flaCall({ action: 'list' });
  return box;
}

/* =====================  v2.2.0 pb178: Admin -> Servers  =====================
   Moderators zien alle servers (POST /api/inspect-list) en kunnen een server inspecteren (POST /api/inspect-start):
   1 keer per week per server, de inspectie duurt 1 uur en de maker krijgt een melding.
   Tijdens de inspectie: alle kanalen (ook verborgen kanalen, gemarkeerd als je lid bent) en berichten (/api/inspect-data),
   en berichten verwijderen die de regels breken (/api/inspect-delete). */
const SIA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/></svg>';
const SIA = { list: null, q: '', err: '', busy: false, d: null, sid: '', cid: '', paint: null, tick: 0 };
const siaLeft = (until) => { const m = Math.max(0, Math.ceil((until - Date.now()) / 60000)); return m + ' min'; };
const siaWhen = (ms) => { const d = new Date(ms); return `${dayLabel(d)} ${tf.format(d)}`; };
async function siaLoad() {
  SIA.busy = true; SIA.paint?.();
  try { const r = await pbCall('/api/inspect-list', { q: SIA.q }); SIA.list = r.servers || []; SIA.err = ''; }
  catch (e) { SIA.err = e?.message || 'Laden lukte niet.'; }
  SIA.busy = false; SIA.paint?.();
}
async function siaOpen(sid, cid, older, sub) {   // sub (pb179): { post } of { ticket } = één post/ticket in een ideeën- of ticketkanaal openen
  SIA.busy = true; SIA.paint?.();
  try {
    const r = await pbCall('/api/inspect-data', { sid, cid: cid || '', before: older ? SIA.d?.cursor || '' : '', ...(sub || {}) });
    if (older && SIA.d && SIA.d.cid === r.cid) r.messages = [...r.messages, ...SIA.d.messages];
    SIA.d = r; SIA.sid = sid; SIA.cid = r.cid; SIA.err = ''; SIA.older = !!older;
  } catch (e) {
    toast(e?.message || 'Laden lukte niet.');
    if (!older && !sub) { SIA.d = null; SIA.sid = ''; siaLoad(); }
  }
  SIA.busy = false; SIA.paint?.();
}
// pb180: meeluisteren in een spraakkanaal
function siaListen(d, ch) {
  const go = async () => {
    closeDialog();
    if (CALLS.inCall()) { toast('Beëindig eerst je gesprek.'); return; }
    try {
      const r = await pbCall('/api/inspect-listen', { sid: SIA.sid, cid: d.cid });
      await VOICE.join(SIA.sid, d.cid, { listen: true, until: r.until, name: ch?.name || 'spraak', sname: d.server?.name || '' });
    } catch (e) { toast(e?.message || 'Meeluisteren lukte niet.'); }
    SIA.paint?.();
  };
  openDialog(h('h3', { text: 'Meeluisteren?' }),
    h('p', { class: 'sub', text: `Je luistert mee in “${ch?.name || 'spraakkanaal'}”: je hoort iedereen en ziet gedeelde schermen. Je microfoon blijft uit.` }),
    h('div', { class: 'ins-rule' },
      h('p', { text: 'Iedereen in het kanaal ziet een balk “Er luistert nu een moderator mee” en krijgt een melding. In de lijst sta je als “Moderator”, zonder je naam of profielfoto.' }),
      h('p', { text: 'Het meeluisteren stopt vanzelf na 15 minuten (of eerder als de inspectie afloopt).' })),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow', type: 'button', onclick: go, text: 'Meeluisteren' })));
}
function siaListenEnd(sid, cid) {
  pbCall('/api/inspect-listen', { sid, cid, on: false }).catch(() => {});
  if (SIA.d && SIA.sid === sid && SIA.cid === cid) siaOpen(sid, cid);
}
function siaStart(s) {
  const go = async () => {
    closeDialog(); SIA.busy = true; SIA.paint?.();
    try { await pbCall('/api/inspect-start', { sid: s.id }); SIA.busy = false; await siaOpen(s.id, ''); }
    catch (e) { SIA.busy = false; toast(e?.message || 'Inspecteren lukte niet.'); siaLoad(); }
  };
  if (s.live) { go(); return; }   // loopt nog: gewoon verder kijken
  openDialog(h('h3', { text: 'Server inspecteren?' }),
    h('p', { class: 'sub', text: `Je bekijkt “${s.name}” van @${s.ownerName} 1 uur lang: alle kanalen (ook verborgen kanalen) en berichten. Je kunt berichten verwijderen die de regels breken.` }),
    h('div', { class: 'ins-rule' },
      h('p', { text: 'De maker krijgt een melding dat een moderator in de server heeft gekeken (jouw naam staat er niet bij).' }),
      h('p', { text: 'Je kunt deze server daarna pas over een week weer inspecteren. Andere servers kan je gewoon inspecteren.' })),
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow', type: 'button', onclick: go, text: 'Inspecteren' })));
}
// pb179: ook posts, reacties, tickets en ticketberichten (m.coll); een post of ticket neemt alles eronder mee
const SIA_WHAT = { forumPosts: ['Post', 'De post van @{n} en alle reacties eronder worden voor iedereen verwijderd.', 'Post verwijderd.'], forumComments: ['Reactie', 'De reactie van @{n} wordt voor iedereen verwijderd.', 'Reactie verwijderd.'],
  tickets: ['Ticket', 'Het ticket van @{n} en alle berichten erin worden verwijderd.', 'Ticket verwijderd.'], ticketMessages: ['Bericht', 'Het bericht van @{n} in dit ticket wordt verwijderd.', 'Bericht verwijderd.'] };
function siaDelete(m) {
  const w = SIA_WHAT[m.coll] || ['Bericht', 'Het bericht van @{n} wordt voor iedereen verwijderd.', 'Bericht verwijderd.'];
  const quote = m.title ? m.title + (m.text ? ' — ' + m.text : '') : m.text;
  openDialog(h('h3', { text: w[0] + ' verwijderen?' }),
    h('p', { class: 'sub', text: w[1].replace('{n}', m.name || 'onbekend') + ' Dit kun je niet ongedaan maken.' }),
    quote ? h('p', { class: 'ins-quote', text: quote.length > 300 ? quote.slice(0, 300) + '…' : quote }) : null,
    h('div', { class: 'dlg-actions' },
      h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }),
      h('button', { class: 'glow danger', type: 'button', text: 'Verwijderen', onclick: async () => {
        closeDialog();
        try {
          await pbCall('/api/inspect-delete', { sid: SIA.sid, mid: m.id, coll: m.coll || 'channelMessages' });
          toast(w[2]);
          if (SIA.d?.thread?.id === m.id) { await siaOpen(SIA.sid, SIA.cid); return; }   // de open post/het open ticket is weg: terug naar de lijst
          if (SIA.d) { SIA.d.messages = SIA.d.messages.filter(x => x.id !== m.id); if (SIA.d.items) SIA.d.items = SIA.d.items.filter(x => x.id !== m.id); }
          SIA.paint?.();
        }
        catch (e) { toast(e?.message || 'Verwijderen lukte niet.'); }
      } })));
}
function buildServersAdmin() {
  const box = h('div', { class: 'adm-cards sia' });
  let qT = 0;
  const qIn = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op servernaam of maker…', value: SIA.q, 'aria-label': 'Zoek servers' });
  qIn.addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { SIA.q = qIn.value.trim(); siaLoad(); }, 350); });
  const card = (ic, title, sub, ...kids) => h('div', { class: 'adm-card' },
    h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), sub ? h('small', { text: sub }) : null)), ...kids);
  const srvRow = (s) => {
    const state = s.live ? h('span', { class: 'sia-st live', text: 'Inspectie loopt · nog ' + siaLeft(s.live) })
      : s.nextAt ? h('span', { class: 'sia-st wait', text: 'Weer mogelijk ' + siaWhen(s.nextAt) }) : null;
    return h('div', { class: 'fla-row sia-row' },
      srvAvatar(s, 40),
      h('div', { class: 'fla-main' },
        h('b', { text: s.name || 'Server', title: s.name }),
        h('small', { text: `van @${s.ownerName} · ${s.members} ${s.members === 1 ? 'lid' : 'leden'}` + (s.member ? ' · jij bent lid' : '') + (s.official ? ' · officieel' : '') + (s.lastAt ? ' · laatst door jou: ' + siaWhen(s.lastAt) : '') }),
        state),
      h('div', { class: 'fla-acts' },
        h('button', { class: s.live ? 'glow sm' : 'ghost sm', type: 'button', disabled: SIA.busy || (!!s.nextAt && !s.live), text: s.live ? 'Verder kijken' : s.nextAt ? 'Deze week gedaan' : 'Inspecteren', onclick: () => siaStart(s) })));
  };
  const msgRow = (m) => {
    const when = m.createdAt ? siaWhen(m.createdAt) : '';
    const img = m.image?.url ? safeImg(m.image.url) : '';
    return h('div', { class: 'sia-msg' },
      avatar(m.uid, m.name, 34, true),
      h('div', { class: 'sia-mb' },
        h('div', { class: 'sia-mh' }, h('b', { text: m.name || 'Onbekend' }), h('small', { text: when + (m.editedAt ? ' · bewerkt' : '') })),
        m.replyTo?.name ? h('small', { class: 'sia-reply', text: '↪ antwoord op @' + m.replyTo.name + (m.replyTo.text ? ': ' + String(m.replyTo.text).slice(0, 80) : '') }) : null,
        m.text ? h('p', { class: 'sia-txt', text: m.text }) : null,
        img ? h('a', { href: img, target: '_blank', rel: 'noopener noreferrer' }, h('img', { class: 'sia-img', src: img, alt: 'Afbeelding', loading: 'lazy' })) : null,
        m.file?.name ? h('small', { class: 'sia-file' }, h('span', { html: FILE_ICON }), ' ' + m.file.name + (m.file.removed ? ' (verwijderd)' : '')) : null),
      h('button', { class: 'icon-btn sia-del', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': 'Bericht verwijderen', onclick: () => siaDelete(m) }));
  };
  const paintInspect = () => {
    const d = SIA.d, sv = d.server;
    const back = h('button', { class: 'ghost sm', type: 'button', onclick: () => { SIA.d = null; SIA.sid = ''; siaLoad(); }, html: I.back + 'Alle servers' });
    const chans = h('div', { class: 'sia-chans', role: 'list' }, ...d.channels.map(c => h('button', {
      class: 'sia-ch' + (c.cid === d.cid ? ' on' : '') + (sv.member && c.hidden ? ' hid' : ''), type: 'button', role: 'listitem', disabled: SIA.busy,
      title: sv.member && c.hidden ? 'Verborgen voor jou: dit kanaal zie je normaal niet' : c.name, onclick: () => siaOpen(SIA.sid, c.cid) },
      h('span', { class: 'sia-ci', html: chIcon(c) }), h('span', { class: 'sia-cn', text: c.name }),
      sv.member && c.hidden ? h('span', { class: 'sia-hid', html: VIC.eyeOff, title: 'Verborgen voor jou' }) : null)));
    const cur = d.channels.find(c => c.cid === d.cid);
    const fo = cur?.type === 'forum', tix = cur?.type === 'tickets';
    // pb179: ideeën- en ticketkanalen: eerst de lijst met posts/tickets, klik = openen met reacties/berichten
    const itemRow = (it) => h('div', { class: 'sia-item' },
      h('button', { class: 'sia-it-main', type: 'button', disabled: SIA.busy, onclick: () => siaOpen(SIA.sid, d.cid, false, fo ? { post: it.id } : { ticket: it.id }) },
        h('b', { text: it.title }),
        it.text ? h('small', { class: 'sia-it-txt', text: it.text }) : null,
        h('small', { text: `@${it.name || 'onbekend'} · ${it.createdAt ? siaWhen(it.createdAt) : ''} · ${it.count} ${fo ? (it.count === 1 ? 'reactie' : 'reacties') : (it.count === 1 ? 'bericht' : 'berichten')}` + (it.status ? ' · ' + it.status : '') })),
      h('button', { class: 'icon-btn sia-del', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': (fo ? 'Post' : 'Ticket') + ' verwijderen', onclick: () => siaDelete(it) }));
    let msgs;
    if (d.kind === 'posts' || d.kind === 'tickets') {
      msgs = h('div', { class: 'sia-msgs sia-items' }, ...(d.items?.length ? d.items.map(itemRow) : [h('p', { class: 'hint', text: fo ? 'Nog geen posts in dit kanaal.' : 'Nog geen tickets in dit kanaal.' })]));
    } else if (d.kind === 'voice') {
      // pb180: spraakkanaal: wie zit erin, en meeluisteren (max. 15 minuten, de anderen zien een balk en krijgen een melding)
      const lis = VOICE.listening(), here = !!lis && lis.sid === SIA.sid && lis.cid === d.cid;
      if (here) msgs = h('div', { class: 'sia-msgs sia-voice' }, VOICE.room({ id: SIA.sid, name: sv.name, members: [] }, { id: d.cid, name: cur?.name || 'spraak' }, { canJoin: false, canMod: false, canActOn: () => false }));
      else {
        const ppl = d.items || [];
        msgs = h('div', { class: 'sia-msgs sia-voice' },
          ppl.length ? h('div', { class: 'sia-vlist' }, ...ppl.map(p => h('div', { class: 'sia-vp' },
            p.mod ? h('span', { class: 'avatar vmod-av', style: '--s:34px', html: I.shield }) : avatar(p.uid, p.name, 34, true),
            h('b', { text: p.name + (p.me ? ' (jij)' : '') }),
            h('small', { text: [p.mod ? 'luistert mee' : '', p.muted ? 'gedempt' : '', p.deaf ? 'geluid uit' : '', p.sharing ? 'deelt scherm' : ''].filter(Boolean).join(' · ') }))))
            : h('p', { class: 'hint', text: 'Er zit nu niemand in dit spraakkanaal.' }),
          h('div', { class: 'sia-vacts' },
            h('button', { class: 'glow', type: 'button', disabled: SIA.busy || !ppl.some(p => !p.me && !p.mod), html: VIC.speaker + '<span>Meeluisteren</span>', onclick: () => siaListen(d, cur) }),
            h('button', { class: 'ghost sm', type: 'button', disabled: SIA.busy, text: 'Vernieuwen', onclick: () => siaOpen(SIA.sid, d.cid) })),
          h('small', { class: 'hint', text: lis ? 'Je luistert nu al mee in een ander kanaal; dat stopt dan.' : 'Hooguit 15 minuten, zonder microfoon. Je hoort het geluid en ziet gedeelde schermen. Iedereen in het kanaal ziet een balk “Er luistert nu een moderator mee” en krijgt een melding; jouw naam zien ze niet.' }));
      }
    } else if (d.kind === 'thread' && d.thread) {
      const t = d.thread;
      msgs = h('div', { class: 'sia-msgs' },
        h('button', { class: 'ghost sm sia-tback', type: 'button', html: I.back + (fo ? 'Alle posts' : 'Alle tickets'), onclick: () => siaOpen(SIA.sid, d.cid) }),
        h('div', { class: 'sia-thread' },
          h('div', { class: 'sia-mh' }, h('b', { text: t.title }), h('small', { text: `@${t.name || 'onbekend'} · ${t.createdAt ? siaWhen(t.createdAt) : ''}` + (t.status ? ' · ' + t.status : '') }),
            h('button', { class: 'icon-btn sia-del', type: 'button', html: I.trash, title: 'Verwijderen', 'aria-label': (fo ? 'Post' : 'Ticket') + ' verwijderen', onclick: () => siaDelete(t) })),
          t.text ? h('p', { class: 'sia-txt', text: t.text }) : null,
          ...(t.images || []).map(u => safeImg(u)).filter(Boolean).map(u => h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, h('img', { class: 'sia-img', src: u, alt: 'Afbeelding', loading: 'lazy' })))),
        ...(d.messages.length ? d.messages.map(msgRow) : [h('p', { class: 'hint', text: fo ? 'Nog geen reacties.' : 'Nog geen berichten in dit ticket.' })]));
    } else {
      msgs = h('div', { class: 'sia-msgs' },
        d.more ? h('button', { class: 'ghost sm sia-more', type: 'button', disabled: SIA.busy, text: 'Oudere berichten laden', onclick: () => siaOpen(SIA.sid, d.cid, true) }) : null,
        ...(d.messages.length ? d.messages.map(msgRow) : [h('p', { class: 'hint', text: cur ? 'Geen berichten in dit kanaal.' : 'Deze server heeft nog geen kanalen.' })]));
    }
    box.replaceChildren(card(I.shield, 'Inspectie: ' + sv.name, `van @${sv.ownerName} · ${sv.members} ${sv.members === 1 ? 'lid' : 'leden'}` + (sv.member ? ' · jij bent lid: verborgen kanalen hebben een oogje' : ''),
      h('div', { class: 'sia-bar' }, back, h('span', { class: 'sia-st live', text: 'Nog ' + siaLeft(d.until) + ' om te kijken' })),
      h('div', { class: 'sia-view' }, chans,
        h('div', { class: 'sia-pane' },
          cur ? h('div', { class: 'sia-ph' }, h('span', { html: chIcon(cur) }), h('b', { text: cur.name }), sv.member && cur.hidden ? h('small', { class: 'sia-hidtag', text: 'verborgen voor jou' }) : null) : null,
          msgs))));
    if (!SIA.busy) { const el = box.querySelector('.sia-msgs'); if (el) el.scrollTop = SIA.older || (d.kind && d.kind !== 'msgs') ? 0 : el.scrollHeight; }   // na 'oudere berichten' bovenaan blijven
  };
  const paint = () => {
    if (!box.isConnected && box.childNodes.length) { clearInterval(SIA.tick); return; }
    box.classList.toggle('busy', SIA.busy);
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Werkt alleen met PocketBase.' }));
    if (SIA.d) return paintInspect();
    const list = SIA.list;
    const rows = !list ? [h('p', { class: 'hint', text: SIA.err || 'Laden…' })]
      : list.length ? list.map(srvRow) : [h('p', { class: 'hint', text: SIA.q ? 'Geen servers gevonden.' : 'Er zijn nog geen servers.' })];
    box.replaceChildren(card(SIA_ICON, 'Alle servers' + (list ? ' — ' + list.length : ''), 'Inspecteer een server om te controleren of de veiligheidsregels worden nageleefd.',
      qIn, h('div', { class: 'fla-list' }, ...rows)));
  };
  SIA.paint = () => { const f = document.activeElement === qIn; paint(); if (f) qIn.focus(); };
  clearInterval(SIA.tick);
  SIA.tick = setInterval(() => { if (!box.isConnected) { clearInterval(SIA.tick); return; } if (SIA.d && Date.now() > SIA.d.until) { toast('Je inspectie is afgelopen.'); SIA.d = null; SIA.sid = ''; siaLoad(); return; } if (!SIA.busy) { const t = box.querySelector('.sia-bar .sia-st'); if (t && SIA.d) t.textContent = 'Nog ' + siaLeft(SIA.d.until) + ' om te kijken'; } }, 30000);
  paint();
  if (SIA.d && SIA.sid) siaOpen(SIA.sid, SIA.cid); else siaLoad();
  return box;
}

function buildPlansAdmin() {
  const box = h('div', { class: 'adm-cards plna' });
  const card = (ic, title, sub, ...kids) => h('div', { class: 'adm-card' },
    h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: ic }), h('span', { class: 'item-text' }, h('b', { text: title }), sub ? h('small', { text: sub }) : null)), ...kids);
  const numIn = (v, min, max, label, w) => h('input', { class: 'inp plna-num', type: 'number', min, max, step: 1, value: String(v), 'aria-label': label, style: w ? 'width:' + w : null });
  const tog = (label, sub, on, fn) => { const cb = h('input', { type: 'checkbox' }); cb.checked = !!on; cb.disabled = PLNA.busy; cb.addEventListener('change', () => fn(cb.checked)); return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: label }), sub ? h('small', { text: sub }) : null), cb, h('i')); };
  const paint = () => {
    if (!box.isConnected && box.childNodes.length) return;
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'Werkt alleen met PocketBase.' }));
    const d = PLNA.d;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: PLNA.err || 'Laden…' }));
    const st = d.settings, busy = PLNA.busy, now = Date.now();
    const tile = (n, t, s, tone) => h('div', { class: 'ov-tile ' + (tone || '') }, h('b', { text: nlNum(n) }), h('span', { text: t }), h('small', { text: s }));
    const saleLive = st.sale.pct > 0 && st.sale.until > now;

    // 1. overzicht
    const pill = h('span', { class: 'intro-pill ' + (st.on ? 'on' : 'off'), text: st.on ? 'Aan' : 'Uit' });
    const ov = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: I.star }), h('span', { class: 'item-text' }, h('b', { text: 'Plus en Prime met Sparks' }), h('small', { text: st.on ? 'Iedereen met Sparks kan Plus en Prime kopen.' : 'Kopen staat uit. Lopende abonnementen lopen gewoon door.' })), pill),
      h('div', { class: 'ov-tiles' }, tile(d.stats.plus, 'Plus gekocht', 'loopt nu', 'ok'), tile(d.stats.prime, 'Prime gekocht', 'loopt nu', 'ok'), tile(d.stats.trial, 'In proefperiode', 'nog niet betaald', ''),
        tile(d.stats.spent30, 'Sparks uitgegeven', 'laatste 30 dagen', '')),
      h('div', { class: 'intro-acts' }, h('button', { class: st.on ? 'ghost' : 'glow', type: 'button', disabled: busy, text: st.on ? 'Kopen uitzetten' : 'Kopen aanzetten',
        onclick: () => plnaCall({ action: 'settings', on: !st.on }, st.on ? 'Kopen staat uit.' : 'Kopen staat aan.') })));

    // 2. prijzen
    const base = { plus: numIn(st.plus, 1, 1000000, 'Maandprijs Plus'), prime: numIn(st.prime, 1, 1000000, 'Maandprijs Prime') };
    const disc = {}, off = {};
    const prev = h('div', { class: 'plna-prev' });
    const calc = () => {
      const nice = (n) => n >= 100 ? Math.round(n / 5) * 5 : Math.round(n);
      const M = { w1: 0.25, m1: 1, m3: 3, m6: 6, y1: 12 };
      prev.replaceChildren(h('div', { class: 'plna-prow head' }, h('span'), ...['plus', 'prime'].map(t => h('b', { text: TIERS[t].name }))),
        ...d.periods.map(p => h('div', { class: 'plna-prow' + (off[p].checked ? '' : ' off') }, h('span', { text: PLN_P[p] }),
          ...['plus', 'prime'].map(t => h('span', { text: off[p].checked ? '✦ ' + nlNum(Math.max(1, nice((+base[t].value || 0) * M[p] * (1 - (+disc[p].value || 0) / 100)))) : 'uit' })))));
    };
    const rows = d.periods.map(p => {
      disc[p] = numIn(st.disc[p], -100, 90, 'Korting ' + PLN_P[p], '80px'); off[p] = h('input', { type: 'checkbox' }); off[p].checked = !st.off[p];
      disc[p].addEventListener('input', calc); off[p].addEventListener('change', calc);
      return h('div', { class: 'plna-per' }, h('label', { class: 'up-check' }, off[p], h('b', { text: PLN_P[p] })), h('span', { class: 'plna-pct', title: 'Korting in procent (negatief = duurder)' }, disc[p], h('small', { text: '% korting' })));
    });
    base.plus.addEventListener('input', calc); base.prime.addEventListener('input', calc); calc();
    const savePrices = h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Prijzen opslaan', onclick: () => {
      const o = {}, ds = {}; for (const p of d.periods) { o[p] = !off[p].checked; ds[p] = Math.round(+disc[p].value); }
      plnaCall({ action: 'settings', plus: Math.round(+base.plus.value), prime: Math.round(+base.prime.value), disc: ds, off: o }, 'Prijzen opgeslagen.');
    } });
    const prices = card(I.diamond || I.star, 'Prijzen', 'Een maandprijs per abonnement, en per duur een korting. Een negatieve korting maakt het duurder (zo kost een week naar verhouding meer).',
      h('div', { class: 'plna-base' }, h('label', {}, h('small', { text: 'Plus per maand' }), base.plus), h('label', {}, h('small', { text: 'Prime per maand' }), base.prime)),
      h('div', { class: 'plna-pers' }, ...rows), prev, h('div', { class: 'intro-acts' }, savePrices));

    // 3. actie
    const pct = numIn(saleLive ? st.sale.pct : 20, 1, 90, 'Actie-korting', '90px');
    const until = h('input', { class: 'inp', type: 'datetime-local', value: plnaLocal(saleLive ? st.sale.until : now + 7 * 864e5), 'aria-label': 'Actie tot' });
    const sp = h('input', { type: 'checkbox' }); sp.checked = saleLive ? st.sale.plus : true;
    const sP = h('input', { type: 'checkbox' }); sP.checked = saleLive ? st.sale.prime : true;
    const sale = card(I.flag || I.star, 'Actie', saleLive ? `Nu ${st.sale.pct}% korting tot ${plnDate(st.sale.until)}.` : 'Er loopt nu geen actie. Een actie geeft tijdelijk korting bovenop de gewone prijzen.',
      h('div', { class: 'plna-base' }, h('label', {}, h('small', { text: 'Korting (%)' }), pct), h('label', {}, h('small', { text: 'Tot en met' }), until)),
      h('div', { class: 'plna-checks' }, h('label', { class: 'up-check' }, sp, h('b', { text: 'Plus' })), h('label', { class: 'up-check' }, sP, h('b', { text: 'Prime' }))),
      h('div', { class: 'intro-acts' },
        h('button', { class: 'glow', type: 'button', disabled: busy, text: saleLive ? 'Actie aanpassen' : 'Actie starten', onclick: () => plnaCall({ action: 'settings', sale: { pct: Math.round(+pct.value), until: plnaMs(until.value), plus: sp.checked, prime: sP.checked } }, 'Actie opgeslagen.') }),
        saleLive ? h('button', { class: 'ghost', type: 'button', disabled: busy, text: 'Actie stoppen', onclick: () => plnaCall({ action: 'settings', sale: { pct: 0 } }, 'Actie gestopt.') }) : null));

    // 4. proefperiode
    const tdays = numIn(st.trial.days, 1, 31, 'Dagen proefperiode', '80px');
    const tp = h('input', { type: 'checkbox' }); tp.checked = st.trial.plus;
    const tP = h('input', { type: 'checkbox' }); tP.checked = st.trial.prime;
    const trial = card(I.check, 'Proefperiode', 'Eén keer per account (minstens 7 dagen oud). Bij het kopen kiezen mensen "eerste week gratis" en betalen ze pas daarna.',
      tog('Proefperiode aan', '', st.trial.on, (v) => plnaCall({ action: 'settings', trial: { on: v } }, v ? 'Proefperiode aan.' : 'Proefperiode uit.')),
      h('div', { class: 'plna-base' }, h('label', {}, h('small', { text: 'Dagen' }), tdays)),
      h('div', { class: 'plna-checks' }, h('label', { class: 'up-check' }, tp, h('b', { text: 'Plus' })), h('label', { class: 'up-check' }, tP, h('b', { text: 'Prime' }))),
      h('div', { class: 'intro-acts' }, h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Opslaan', onclick: () => plnaCall({ action: 'settings', trial: { days: Math.round(+tdays.value), plus: tp.checked, prime: tP.checked } }, 'Proefperiode opgeslagen.') })));

    // 5. codes
    const cCode = h('input', { class: 'inp', maxlength: 24, placeholder: 'KERST25', autocomplete: 'off', 'aria-label': 'Code' });
    const cTier = h('select', { class: 'inp', 'aria-label': 'Abonnement' }, h('option', { value: 'plus', text: 'Plus' }), h('option', { value: 'prime', text: 'Prime' }));
    const cDays = numIn(7, 1, 366, 'Dagen', '80px'), cMax = numIn(100, 0, 100000, 'Hoe vaak (0 = onbeperkt)', '90px');
    const cUntil = h('input', { class: 'inp', type: 'datetime-local', value: plnaLocal(now + 14 * 864e5), 'aria-label': 'Geldig tot' });
    const cNote = h('input', { class: 'inp', maxlength: 120, placeholder: 'Waarvoor (alleen voor admins)', autocomplete: 'off', 'aria-label': 'Notitie' });
    const codeRow = (c) => {
      const dead = (c.until && c.until <= now) || (c.maxUses && c.uses >= c.maxUses);
      return h('div', { class: 'plna-item' + (c.active && !dead ? '' : ' off') },
        h('code', { text: c.code }),
        h('span', { class: 'item-text' }, h('b', { text: `${c.days} dagen ${TIERS[c.tier].name}` }),
          h('small', { text: `${c.uses}${c.maxUses ? ' / ' + c.maxUses : ''} keer gebruikt` + (c.until ? ' · tot ' + plnDate(c.until) : '') + (dead ? ' · voorbij' : '') + (c.note ? ' · ' + c.note : '') })),
        h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Kopiëren', onclick: () => navigator.clipboard?.writeText(c.code).then(() => toast('Code gekopieerd.')) }),
        h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: c.active ? 'Uitzetten' : 'Aanzetten', onclick: () => plnaCall({ action: 'code-active', id: c.id, active: !c.active }) }),
        c.uses ? null : h('button', { class: 'icon-btn', type: 'button', html: I.trash, title: 'Weghalen', 'aria-label': 'Code weghalen', disabled: busy, onclick: () => { if (confirm('Code ' + c.code + ' weghalen?')) plnaCall({ action: 'code-delete', id: c.id }, 'Code weggehaald.'); } }));
    };
    const codes = card(I.key || ADM_IC.key, 'Codes', 'Maak een code die mensen kunnen inwisselen bij Sparks → Plus & Prime. Iedereen kan een code één keer gebruiken.',
      h('div', { class: 'plna-form' },
        h('label', {}, h('small', { text: 'Code' }), cCode), h('label', {}, h('small', { text: 'Abonnement' }), cTier), h('label', {}, h('small', { text: 'Dagen' }), cDays),
        h('label', {}, h('small', { text: 'Hoe vaak (0 = onbeperkt)' }), cMax), h('label', {}, h('small', { text: 'Geldig tot' }), cUntil), h('label', { class: 'wide' }, h('small', { text: 'Notitie' }), cNote)),
      h('div', { class: 'intro-acts' }, h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Code maken', onclick: async () => {
        if (await plnaCall({ action: 'code-save', code: cCode.value.trim(), tier: cTier.value, days: Math.round(+cDays.value), maxUses: Math.round(+cMax.value), until: plnaMs(cUntil.value), note: cNote.value.trim() }, 'Code gemaakt.')) cCode.value = '';
      } })),
      ...(d.codes.length ? [h('div', { class: 'plna-list' }, ...d.codes.map(codeRow))] : [h('p', { class: 'hint', text: 'Nog geen codes.' })]));

    // 6. lotingen
    const gTitle = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Kerstloting', autocomplete: 'off', 'aria-label': 'Naam' });
    const gText = h('input', { class: 'inp', maxlength: 300, placeholder: 'Korte uitleg voor iedereen (mag leeg)', autocomplete: 'off', 'aria-label': 'Uitleg' });
    const gTier = h('select', { class: 'inp', 'aria-label': 'Abonnement' }, h('option', { value: 'plus', text: 'Plus' }), h('option', { value: 'prime', text: 'Prime' }));
    const gDays = numIn(30, 1, 366, 'Dagen', '80px'), gWin = numIn(3, 1, 1000, 'Winnaars', '80px');
    const gEnd = h('input', { class: 'inp', type: 'datetime-local', value: plnaLocal(now + 7 * 864e5), 'aria-label': 'Trekking' });
    const gaRow = (g) => h('div', { class: 'plna-item' + (g.status === 'open' ? '' : ' off') },
      h('img', { class: 'plna-gic', src: TIERS[g.tier].icon, alt: '' }),
      h('span', { class: 'item-text' }, h('b', { text: g.title }),
        h('small', { text: `${g.winners} × ${g.days} dagen ${TIERS[g.tier].name} · ${g.entries} ${g.entries === 1 ? 'deelnemer' : 'deelnemers'} · ` + (g.status === 'open' ? 'trekking ' + plnDate(g.endsAt) : g.status === 'drawn' ? 'getrokken' : 'gestopt') }),
        g.won?.length ? h('small', { class: 'plna-won', text: 'Winnaars: ' + g.won.map(w => w.name).join(', ') }) : null),
      g.status === 'open' ? h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Nu trekken', onclick: () => { if (confirm('Nu de winnaars trekken? Dit kan niet terug.')) plnaCall({ action: 'ga-draw', id: g.id }, 'Getrokken.'); } }) : null,
      g.status === 'open' ? h('button', { class: 'ghost sm', type: 'button', disabled: busy, text: 'Stoppen', onclick: () => { if (confirm('Deze loting stoppen? Deelnemers krijgen een melding.')) plnaCall({ action: 'ga-cancel', id: g.id }, 'Loting gestopt.'); } }) : null);
    const gas = card(I.bell, 'Lotingen', 'Iedereen kan meedoen met één knop. Op de einddatum kiest de server willekeurig de winnaars; zij krijgen een melding.',
      h('div', { class: 'plna-form' },
        h('label', { class: 'wide' }, h('small', { text: 'Naam' }), gTitle), h('label', { class: 'wide' }, h('small', { text: 'Uitleg' }), gText),
        h('label', {}, h('small', { text: 'Abonnement' }), gTier), h('label', {}, h('small', { text: 'Dagen' }), gDays), h('label', {}, h('small', { text: 'Winnaars' }), gWin), h('label', {}, h('small', { text: 'Trekking' }), gEnd)),
      h('div', { class: 'intro-acts' }, h('button', { class: 'glow', type: 'button', disabled: busy, text: 'Loting starten', onclick: async () => {
        if (await plnaCall({ action: 'ga-save', title: gTitle.value.trim(), text: gText.value.trim(), tier: gTier.value, days: Math.round(+gDays.value), winners: Math.round(+gWin.value), endsAt: plnaMs(gEnd.value) }, 'Loting gestart.')) { gTitle.value = ''; gText.value = ''; }
      } })),
      ...(d.giveaways.length ? [h('div', { class: 'plna-list' }, ...d.giveaways.map(gaRow))] : [h('p', { class: 'hint', text: 'Nog geen lotingen.' })]));

    box.replaceChildren(ov, prices, sale, trial, codes, gas);
  };
  PLNA.paint = () => { if (box.isConnected) paint(); };
  paint();
  if (spaPb()) plnaCall({ action: 'get' });
  return box;
}

/* Admin -> Sparks > Shop: items maken, bewerken, aan/uit zetten en verwijderen (POST /api/shop-admin, alleen moderators).
   Een item verwijderen kan alleen zolang niemand het heeft; anders zet je het uit (wie het kocht houdt het). */
const SHPA = { data: null, err: '', busy: false, loading: false, edit: null, paint: null };
async function shpaLoad() {
  if (!spaPb() || SHPA.loading || SHPA.busy) return;
  SHPA.loading = true;
  try { const r = await pbCall('/api/shop-admin', { action: 'list' }); if (!Array.isArray(r?.items)) throw new Error('De server kent de shop nog niet: zet eerst de server-update van Sparks stap 9 (pb105) op PocketBase.'); SHPA.data = r; SHPA.err = ''; }
  catch (e) { if (!SHPA.data) SHPA.err = e?.status === 404 ? 'De server kent de shop nog niet: zet eerst de server-update van Sparks stap 9 (pb105) op PocketBase.' : (e?.message || 'Laden mislukt.'); }
  SHPA.loading = false;
  SHPA.paint?.();
}
async function shpaSave(body, msg, after) {
  if (SHPA.busy) return false;
  SHPA.busy = true;
  try { const r = await pbCall('/api/shop-admin', body); if (!Array.isArray(r?.items)) throw new Error('Onverwacht antwoord van de server.'); SHPA.data = r; SHPA.busy = false; after?.(); SHPA.paint?.(); if (msg) toast(msg); SHOP.data = null; return true; }   // de shop zelf laadt opnieuw als je hem opent
  catch (e) { SHPA.busy = false; toast(e?.message || 'Opslaan mislukt.'); return false; }
}
function shpaForm(it) {
  const name = h('input', { class: 'inp', maxlength: 60, placeholder: 'Bijv. Gouden rand', autocomplete: 'off', 'aria-label': 'Naam' }); name.value = it?.name || '';
  const cat = h('select', { class: 'inp', 'aria-label': 'Categorie' }, ...SHOP_CATS.map(c => h('option', { value: c.id, text: c.t }))); cat.value = it?.category || SHOP_CATS[0].id;
  const tp = tierPicker(SHPA.data?.tiers, it?.tier, it?.rarity || 'common', () => paintPrev()), rar = tp.rs;   // pb176: eerst het abonnement, dan een zeldzaamheid die daarbij past
  const price = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Prijs in Sparks' }); price.value = it ? String(it.price) : '';
  const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 2, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = it?.description || '';
  const data = h('textarea', { class: 'inp mono shpa-data', rows: 4, spellcheck: 'false', placeholder: '{ }', 'aria-label': 'Effect-data (JSON)' });
  data.value = it && it.data && Object.keys(it.data).length ? JSON.stringify(it.data, null, 2) : '';
  const on = h('input', { type: 'checkbox' }); on.checked = it ? !!it.active : false;
  // afbeelding/preview: uploaden zoals een foto in de chat (Cloudinary); het adres gaat naar de server
  let image = it?.image || '';
  const prev = h('div', { class: 'shpa-prev' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const up = h('button', { class: 'ghost sm', type: 'button', text: 'Afbeelding kiezen', onclick: () => file.click() });
  const rm = h('button', { class: 'ghost sm', type: 'button', text: 'Weghalen', onclick: () => { image = ''; paintPrev(); } });
  // stap 10+: per categorie uitleg over de effect-data, een sjabloon, en een live voorbeeld van het effect
  const help = h('small', { class: 'hint shpa-help' });
  const tpl = h('button', { class: 'ghost sm', type: 'button', text: 'Sjabloon invullen', onclick: () => {
    const t = FX_TEMPLATES[cat.value]; if (!t) return;
    if (data.value.trim() && !confirm('De effect-data vervangen door het sjabloon?')) return;
    data.value = JSON.stringify(t, null, 2); paintPrev();
  } });
  const dataNow = () => { try { const v = JSON.parse(data.value || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return null; } };
  const paintPrev = () => {
    prev.className = 'shpa-prev rar-' + rar.value;
    const d = dataNow();
    prev.replaceChildren(shopArt({ image, category: cat.value, data: d || {} }));
    rm.hidden = !image; up.textContent = image ? 'Andere afbeelding' : 'Afbeelding kiezen';
    const fx = !!FX_PREVIEW[cat.value];
    up.hidden = fx; rm.hidden = fx || !image;   // met een effect is het voorbeeld het effect zelf
    tpl.hidden = !FX_TEMPLATES[cat.value];
    help.textContent = (FX_HELP[cat.value] ? 'Effect-data: ' + FX_HELP[cat.value] : 'Voor deze categorie doet de effect-data nog niets; dat komt in een volgende stap.') + (d === null ? ' (Nu geen geldige JSON.)' : '');
  };
  cat.onchange = paintPrev; data.addEventListener('input', paintPrev);
  file.onchange = async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type || '')) { toast('Kies een afbeelding (jpg, png, webp of gif).'); return; }
    up.disabled = true; up.textContent = 'Uploaden…';
    try { const p = await prepareImage(f); image = await uploadMedia(p.blob, p.type); }
    catch (e) { toast(e?.message || 'Uploaden mislukt.'); }
    up.disabled = false; paintPrev();
  };
  paintPrev();
  const go = h('button', { class: 'glow sm', type: 'button', text: it ? 'Opslaan' : 'Item aanmaken' });
  const cancel = h('button', { class: 'ghost sm', type: 'button', text: 'Annuleren', onclick: () => { SHPA.edit = null; SHPA.paint?.(); } });
  go.onclick = async () => {
    const n = name.value.trim(), pr = Number(price.value);
    if (!n) { toast('Geef het item een naam.'); return; }
    if (price.value === '' || !Number.isInteger(pr) || pr < 0) { toast('De prijs is een geheel getal vanaf 0.'); return; }
    let eff = {};
    if (data.value.trim()) {
      try { eff = JSON.parse(data.value); } catch { toast('Effect-data is geen geldige JSON.'); return; }
      if (!eff || typeof eff !== 'object' || Array.isArray(eff)) { toast('Effect-data moet een JSON-object zijn, bijv. { "kleur": "#ff00aa" }.'); return; }
    }
    go.disabled = cancel.disabled = true;
    const ok = await shpaSave({ action: 'save', id: it?.id, name: n, category: cat.value, price: pr, rarity: rar.value, tier: tp.tier(), image, description: desc.value.trim(), data: eff, active: on.checked },
      it ? 'Item opgeslagen.' : 'Item aangemaakt.', () => { SHPA.edit = null; });
    if (!ok) go.disabled = cancel.disabled = false;
  };
  return h('div', { class: 'panel spa-form shpa-form' },
    h('div', { class: 'shpa-top' }, h('div', { class: 'shpa-img' }, prev, h('div', { class: 'spa-acts' }, up, rm), file),
      h('div', { class: 'shpa-main' }, spaField('Naam', name), h('div', { class: 'spa-row' }, spaField('Categorie', cat), spaField('Abonnement', tp.ts), spaField('Zeldzaamheid', rar), spaField('Prijs (Sparks)', price)))),
    spaField('Omschrijving', desc),
    spaField('Effect-data (JSON; mag leeg)', data), h('div', { class: 'shpa-fx' }, help, tpl),
    h('label', { class: 'up-check rs-opt' }, on, h('span', { class: 'item-text' }, h('b', { text: 'In de shop' }), h('small', { text: 'Uit: het item bestaat wel, maar staat niet in de shop. Wie het al heeft, houdt het.' }))),
    h('div', { class: 'intro-acts' }, go, cancel));
}
function shpaCard(it) {
  if (SHPA.edit === it.id) return shpaForm(it);
  const tog = h('button', { class: 'ghost sm', type: 'button', text: it.active ? 'Zet uit' : 'Zet aan',
    onclick: () => shpaSave({ action: 'active', id: it.id, active: !it.active }, it.active ? 'Item staat niet meer in de shop.' : 'Item staat in de shop.') });
  const edit = h('button', { class: 'ghost sm', type: 'button', text: 'Bewerken', onclick: () => { SHPA.edit = it.id; SHPA.paint?.(); } });
  const del = h('button', { class: 'ghost sm danger', type: 'button', text: 'Verwijderen', disabled: it.owners > 0, title: it.owners ? 'Iemand heeft dit item al: zet het uit in plaats van het te verwijderen.' : '',
    onclick: () => { if (confirm(`Item “${it.name}” verwijderen?`)) shpaSave({ action: 'delete', id: it.id }, 'Item verwijderd.'); } });
  return h('div', { class: 'panel shop-card spa-card rar-' + it.rarity + (it.active ? '' : ' off') },
    shopArt(it),
    h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(it.rarity), tierTag(it.tier)), h('span', { class: 'lg-chip' + (it.active ? ' ok' : ''), text: it.active ? 'In de shop' : 'Uit' })),
    h('b', { class: 'qst-t', text: it.name }),
    it.creator ? h('small', { class: 'shop-by', text: 'Ontwerp van ' + (it.creatorName || 'een gebruiker') + ' · maker verdiende ' + spaSparks(it.earned || 0) }) : null,
    it.sale ? h('small', { class: 'shop-by', text: '−' + it.sale.pct + '% tot ' + new Date(it.sale.until).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : null,
    h('div', { class: 'qst-foot' }, h('small', { text: it.owners === 1 ? '1 eigenaar' : nlNum(it.owners) + ' eigenaren' }), h('span', { class: 'qst-rw', text: shopPrice(it.price) })),
    SHPA.sale === it.id ? shpaSaleForm(it) : null,
    h('div', { class: 'cl-act' }, tog, edit, h('button', { class: 'ghost sm', type: 'button', text: it.sale ? 'Korting' : 'Korting geven', onclick: () => { SHPA.sale = SHPA.sale === it.id ? null : it.id; SHPA.paint?.(); } }), del));
}
// editor: korting voor iedereen op één item, een aantal dagen (of uren) lang; 0% haalt de korting eraf
function shpaSaleForm(it) {
  const pct = h('input', { class: 'inp', type: 'number', min: 5, max: 90, step: 1, inputmode: 'numeric', 'aria-label': 'Korting in procent' }); pct.value = String(it.sale?.pct || 25);
  const days = h('input', { class: 'inp', type: 'number', min: 1, max: 2160, step: 1, inputmode: 'numeric', 'aria-label': 'Hoe lang, in uren' }); days.value = '72';
  const go = h('button', { class: 'glow sm', type: 'button', text: 'Korting zetten', onclick: () => {
    const p = Number(pct.value), hrs = Number(days.value);
    if (!Number.isInteger(p) || p < 5 || p > 90) { toast('Korting: 5 tot 90 procent.'); return; }
    if (!Number.isInteger(hrs) || hrs < 1 || hrs > 2160) { toast('Duur: 1 tot 2160 uur (90 dagen).'); return; }
    shpaSave({ action: 'sale', id: it.id, pct: p, until: Date.now() + hrs * 36e5 }, 'Korting staat aan: −' + p + '% voor ' + hrs + ' uur.', () => { SHPA.sale = null; });
  } });
  return h('div', { class: 'cr-sale' }, spaField('Korting (%)', pct), spaField('Hoe lang (uren)', days),
    h('div', { class: 'cl-act' }, go, it.sale ? h('button', { class: 'ghost sm', type: 'button', text: 'Korting eraf', onclick: () => shpaSave({ action: 'sale', id: it.id, pct: 0 }, 'Korting weggehaald.', () => { SHPA.sale = null; }) }) : null));
}
function buildSparksShopAdmin() {
  const box = h('div', { class: 'spa' });
  SHPA.edit = null; SHPA.srh = null;
  const paint = () => {
    const d = SHPA.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(SHPA.err));
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'Items voor de shop. Alles is cosmetisch. Er zitten standaard geen items in. Een nieuw item staat standaard uit: zet het aan als het klaar is. De zeldzaamheid loopt van Common (laag) via Uncommon, Rare, Epic, Mythic en Legendary tot Sparkling (hoogst). De effect-data is voor de volgende stappen, waarin we de categorieën één voor één bouwen.' }),
      SHPA.srh || (SHPA.srh = srhAdmin()),   // pb136: prijs van een streak-hersteller
      SHPA.edit === 'new' ? shpaForm(null) : h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuw item', onclick: () => { SHPA.edit = 'new'; paint(); } }),
        d.items.some(x => x.data?._test === true) ? h('button', { class: 'ghost sm danger', type: 'button', text: 'Testitems weghalen', onclick: () => {
          const n = d.items.filter(x => x.data?._test === true).length;
          if (!confirm(`${n === 1 ? 'Het testitem' : 'Alle ' + n + ' testitems'} (met "_test": true in de effect-data) weghalen? Wie er een kocht, krijgt de Sparks terug.`)) return;
          shpaSave({ action: 'remove-tests' }, 'Testitems weggehaald.');
        } }) : null),
      !d.items.length ? h('p', { class: 'hint', text: 'Er zijn nog geen items.' }) : null,
      ...SHOP_CATS.map(c => { const list = d.items.filter(x => x.category === c.id); return list.length ? h('div', { class: 'shpa-cat' }, h('h4', { class: 'spa-dec-h', text: c.t + ' — ' + list.length }), h('div', { class: 'shop-grid' }, ...list.map(shpaCard))) : null; })].filter(Boolean));
  };
  SHPA.paint = paint;
  paint(); shpaLoad();
  return box;
}

/* =====================  Cosmetica uit de shop: effecten (Sparks stap 10+)  =====================
   Wat een item doet, staat in zijn effect-data (JSON, in te stellen in Admin -> Sparks > Shop). Hier wordt die data gelezen.
   Veiligheid: alleen kleuren (#rgb of #rrggbb), getallen binnen grenzen en vaste keuzes komen in CSS terecht; nooit vrije tekst.
   Leesbaarheid: tekstkleuren worden gecontroleerd op contrast (WCAG, minstens 4,5:1) en zo nodig vervangen door wit of bijna-zwart. */
const FX_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const fxHex = (v, d) => { if (typeof v !== 'string' || !FX_HEX.test(v.trim())) return d; const x = v.trim().toLowerCase(); return x.length === 4 ? '#' + x[1] + x[1] + x[2] + x[2] + x[3] + x[3] : x; };
const fxRgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const fxLum = (hex) => { const [r, g, b] = fxRgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const fxContrast = (a, b) => { const x = fxLum(a), y = fxLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const fxMix = (a, b, t) => { const p = fxRgb(a), q = fxRgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const fxNum = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const FX_DARK = '#12142a', FX_LIGHT = '#ffffff';
// een tekstkleur die leesbaar is op álle achtergrondkleuren in `bgs` (bij een verloop: beide kanten)
function fxReadable(want, bgs, min = 4.5) {
  const worst = (c) => Math.min(...bgs.map(b => fxContrast(c, b)));
  if (want && worst(want) >= min) return want;
  return worst(FX_LIGHT) >= worst(FX_DARK) ? FX_LIGHT : FX_DARK;
}
// een accentkleur die zichtbaar blijft (minstens 3:1); anders de tekstkleur
const fxAccent = (want, bgs, text) => (want && Math.min(...bgs.map(b => fxContrast(want, b))) >= 3 ? want : text);

/* ---------- v2.0.0 pb125: tekeningen uit de tekenstudio (Sparks -> Maken) ----------
   Elk item mag een eigen tekening hebben: effect-data `art` (bij een profielthema ook `art2` voor de banner) = { u, f, fps, a, s }:
   u = het plaatje (PNG/WebP op Cloudinary; in de editor zelf ook een blob:-adres voor het voorbeeld), f = aantal frames naast elkaar in dat plaatje,
   fps = frames per seconde, a = standaardanimatie (ART_ANIM), s = de duur van die animatie in seconden.
   De tekening ligt als laag (.fx-art) in het element: achter de inhoud (backgrounds) of erover (rand, badge-icoon). Frames lopen met CSS (steps),
   dus zonder JavaScript per frame. Bij "minder beweging" en in de prestatiemodus staat alles stil op het eerste frame.
   Veiligheid: alleen adressen die ART_URL (of in de editor ART_LOCAL) volgen komen in de CSS; geen aanhalingstekens of haakjes mogelijk. */
const ART_ANIM = ['geen', 'puls', 'zweven', 'draaien', 'schudden', 'glans', 'regenboog', 'knipperen', 'stuiteren'];
const ART_ANIM_T = { geen: 'Geen', puls: 'Puls', zweven: 'Zweven', draaien: 'Draaien', schudden: 'Schudden', glans: 'Glans', regenboog: 'Regenboog', knipperen: 'Knipperen', stuiteren: 'Stuiteren' };
const ART_URL = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]{1,60}\/image\/upload\/[A-Za-z0-9_\/.,-]{1,240}\.(png|webp)$/;
const ART_LOCAL = /^blob:https?:\/\/[A-Za-z0-9.:\[\]_-]+\/[A-Za-z0-9-]{8,64}$/;
// per plek: [breedte, hoogte] van het tekenvlak, en of de tekening de plek vult (fill) of bedekt (cover, bijsnijden mag)
const ART_SLOT = {
  // pb153: 2x zo veel pixels als eerst, zodat je fijn kunt tekenen (oude tekeningen en concepten houden hun eigen maat)
  pt: { w: 720, h: 960, t: 'Achtergrond van je profiel' }, ban: { w: 1200, h: 400, t: 'Banner' }, sch: { w: 1920, h: 1200, t: 'Achtergrond van de app' },
  bd: { w: 512, h: 512, t: 'Rand om je avatar', fill: true, over: true }, cb: { w: 960, h: 320, t: 'Achtergrond van je chatwolkjes' },
  ms: { w: 1200, h: 360, t: 'Achtergrond van je muziekkaartje' }, sa: { w: 1200, h: 240, t: 'Achtergrond van je chat in de chatlijst' },
  sb: { w: 128, h: 128, t: 'Icoon van je Sparks-badge', fill: true, over: true }
};
const ART_MEMO = new WeakMap();
function artClean(v) {
  if (!v || typeof v !== 'object') return null;
  if (ART_MEMO.has(v)) return ART_MEMO.get(v);
  const u = typeof v.u === 'string' ? v.u : '';
  const r = ART_URL.test(u) || ART_LOCAL.test(u) ? { u, f: Math.round(fxNum(v.f, 1, 24, 1)), fps: Math.round(fxNum(v.fps, 1, 24, 8)), a: ART_ANIM.includes(v.a) ? v.a : 'geen', s: fxNum(v.s, 1, 20, 4) } : null;
  ART_MEMO.set(v, r);
  return r;
}
// de laag met de tekening; slot = een sleutel uit ART_SLOT
function artLayer(a, slot) {
  const S2 = ART_SLOT[slot] || { w: 1, h: 1 };
  const el = h('i', { class: 'fx-art fx-a-' + a.a + (a.f > 1 ? ' fx-fr-on' : '') + (S2.fill ? ' fill' : '') + (S2.over ? ' over' : '') + (S2.px ? ' px' : ''), 'aria-hidden': 'true', 'data-slot': slot },
    h('i', { class: 'fx-fr' }, h('i', { class: 'fx-strip' })));
  const st = el.style;
  st.setProperty('--art', `url("${a.u}")`); st.setProperty('--n', a.f); st.setProperty('--fd', (a.f / a.fps).toFixed(3) + 's');
  st.setProperty('--as', a.s + 's'); st.setProperty('--ar', (S2.w / S2.h).toFixed(4));
  return el;
}
// de tekening van plek `slot` op element `host` zetten, vervangen of (a = null) weghalen
function artSet(host, slot, a) {
  if (!host) return;
  const old = host.querySelector(`:scope > .fx-art[data-slot="${slot}"]`);
  if (!a) { if (old) { old.remove(); if (!host.querySelector(':scope > .fx-art')) host.classList.remove('fx-host'); } return; }
  const key = JSON.stringify(a);
  if (old && old.dataset.k === key) return;
  const el = artLayer(a, slot); el.dataset.k = key;
  if (old) old.replaceWith(el); else host.prepend(el);
  host.classList.add('fx-host');
}

/* ---------- pb152: opmaak (lettertype, tekst-effect, hoeken, rand, plek) ----------
   Velden in de effect-data (allemaal mogen weg; de server controleert ze): lettertype, teksteffect, effectkleur, hoeken (0-24 px), randdikte (0-4 px), randkleur, plek.
   tyApply zet klassen en CSS-variabelen op het element; styles.css (zoek "ty-") doet de rest. */
const TY_FONTS = { standaard: '', sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: 'ui-monospace, Menlo, Consolas, monospace',
  rond: 'ui-rounded, "Nunito", "Varela Round", "Arial Rounded MT Bold", system-ui, sans-serif', hand: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive', dik: '"Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif' };
const TY_FONT_KEYS = Object.keys(TY_FONTS);
const TY_FX = ['geen', 'gloed', 'schaduw', 'omlijning', 'verloop'];
const TY_PLEK = { profile_theme: ['links', 'midden', 'rechts'], music_skin: ['links', 'rechts'], sparks_badge: ['links', 'rechts'] };
const TY_CLS = ['ty-f', 'ty-r', 'ty-b', ...TY_FX.map(x => 'ty-' + x)];
const TY_VARS = ['--ty-f', '--ty-c', '--ty-r', '--ty-bw', '--ty-bc'];
// d = effect-data; acc = kleur die past als er geen effectkleur is gekozen
function tyClean(d, acc, cat) {
  if (!d || typeof d !== 'object') return null;
  const el = cat ? elClean(cat, d.el) : null;   // pb153: opmaak per onderdeel
  const font = TY_FONTS[d.lettertype] || '', fx = TY_FX.includes(d.teksteffect) ? d.teksteffect : 'geen';
  const r = d.hoeken === undefined ? null : Math.round(fxNum(d.hoeken, 0, 24, 12)), bw = d.randdikte === undefined ? null : Math.round(fxNum(d.randdikte, 0, 4, 1));
  const t = { font, fx, c: fxHex(d.effectkleur, acc || '#ffffff'), r, bw, bc: fxHex(d.randkleur, acc || '#ffffff'), plek: typeof d.plek === 'string' ? d.plek : '', cat, el };
  return font || fx !== 'geen' || r !== null || bw ? t : { ...t, none: true };
}
// verloop = de tekst zelf in een verloop (alleen op de titels die dat kunnen: zie styles.css); `noGrad` voor plekken waar dat niet kan
function tyApply(el, t, noGrad) {
  if (!el) return el;
  el.classList.remove(...TY_CLS);
  for (const k of TY_VARS) el.style.removeProperty(k);
  tyEl(el, t?.cat, t?.el);   // pb153
  if (!t || t.none) return el;
  const st = el.style;
  if (t.font) { el.classList.add('ty-f'); st.setProperty('--ty-f', t.font); }
  if (t.fx !== 'geen' && !(noGrad && t.fx === 'verloop')) { el.classList.add('ty-' + t.fx); st.setProperty('--ty-c', t.c); }
  if (t.r !== null) { el.classList.add('ty-r'); st.setProperty('--ty-r', t.r + 'px'); }
  if (t.bw) { el.classList.add('ty-b'); st.setProperty('--ty-bw', t.bw + 'px'); st.setProperty('--ty-bc', t.bc); }
  return el;
}

/* ---------- pb153: elk onderdeel van een item los opmaken ----------
   Effect-data el = { onderdeel: { eigenschap: waarde } }. Welke onderdelen er zijn, staat per categorie in EL_DEF: [id, naam, soort, selectors (, selectors
   in het voorbeeld)]; de soort bepaalt welke eigenschappen kunnen (EL_KIND). tyEl zet één klasse op het item en schrijft de regels (alleen gecontroleerde
   kleuren, getallen en keuzes) in één <style>; zo blijven ze staan als de app de kinderen opnieuw tekent. Dezelfde lijsten staan in creator53.js (server). */
const EL_AN = ['geen', 'puls', 'zweven', 'draaien', 'wiebelen', 'knipperen', 'stuiteren'];
const EL_FX = ['geen', 'gloed', 'schaduw', 'omlijning'];
const EL_P = {
  uit: ['bool', 'Verbergen'], kl: ['color', 'Kleur'], kl2: ['color', 'Tweede kleur (verloop in de tekst)'], bg: ['color', 'Achtergrond'], bg2: ['color', 'Tweede achtergrondkleur (verloop)'],
  lt: ['font', 'Lettertype'], dk: ['bool', 'Dik'], sc: ['bool', 'Schuin'], la: ['num', 'Letterafstand', -2, 10, 1, ' px'],
  fx: ['enum', 'Effect', EL_FX], fc: ['color', 'Kleur van het effect'], hk: ['num', 'Ronde hoeken', 0, 60, 1, ' px'], rd: ['num', 'Rand', 0, 8, 1, ' px'], rk: ['color', 'Randkleur'],
  op: ['num', 'Dekking', 10, 100, 5, '%'], gr: ['num', 'Grootte', 40, 250, 5, '%'], x: ['num', 'Naar links / rechts', -1000, 1000, 1, ' px'], y: ['num', 'Omhoog / omlaag', -1000, 1000, 1, ' px'],   // pb166: overal heen (was ±150)
  dr: ['num', 'Draaien', -180, 180, 1, '°'], an: ['enum', 'Animatie', EL_AN], as: ['num', 'Snelheid van de animatie', 0.5, 10, 0.5, ' s'],
  br: ['num', 'Breedte', 1, 12, 0.5, ' px'], ho: ['num', 'Hoogte', 20, 200, 5, '%']   // pb181: voor losse streepjes (equalizer)
};
const EL_KIND = {
  txt: ['uit', 'kl', 'kl2', 'lt', 'dk', 'sc', 'la', 'fx', 'fc', 'op', 'gr', 'x', 'y', 'dr', 'an', 'as'],
  box: ['uit', 'bg', 'bg2', 'kl', 'hk', 'rd', 'rk', 'fx', 'fc', 'op', 'gr', 'x', 'y', 'dr', 'an', 'as'],
  both: ['uit', 'bg', 'bg2', 'kl', 'lt', 'dk', 'sc', 'la', 'hk', 'rd', 'rk', 'fx', 'fc', 'op', 'gr', 'x', 'y', 'dr', 'an', 'as'],
  root: ['bg', 'bg2', 'hk', 'rd', 'rk', 'fx', 'fc', 'op', 'an', 'as'],
  rtxt: ['kl', 'lt', 'dk', 'sc', 'la', 'fx', 'fc'],
  bar: ['uit', 'kl', 'br', 'ho', 'hk', 'fx', 'fc', 'op', 'gr', 'x', 'y', 'dr', 'an', 'as']   // pb181: één streepje (Kleur = de kleur van het streepje)
};
const EL_DEF = {
  profile_theme: [['kaart', 'Kaart', 'root', ['']], ['banner', 'Banner', 'box', ['.pf-banner', '.pt-mini-ban']], ['avatar', 'Avatar', 'box', ['.pf-row > .avatar', '.pt-mini-av']],
    ['naam', 'Naam', 'txt', ['> h3', '.pt-mini-txt > b']], ['status', 'Status', 'txt', ['.pf-state', '.pt-mini-txt > small']], ['bio', 'Bio', 'txt', ['.pf-bio']],
    ['muziek', 'Muziek', 'box', ['.pf-track', '.pt-mini-chip:first-child']], ['kopjes', 'Kopjes', 'txt', ['.pf-sec h4']], ['badges', 'Badges', 'box', ['.pf-badges .chips > *', '.pt-mini-chip + .pt-mini-chip']],
    ['knoppen', 'Knoppen', 'both', ['.dlg-actions button']],
    // pb166: alles los te slepen. Deze staan ná kopjes/knoppen: wat je hier instelt wint (en bij aanklikken in Alles krijg je deze, de kleinste)
    ['links', 'Links', 'box', ['.pf-links .chips > *']], ['kopbadges', 'Kopje Badges', 'txt', ['.pf-badges h4']], ['kopmuziek', 'Kopje Muziek', 'txt', ['.pf-music h4']], ['koplinks', 'Kopje Links', 'txt', ['.pf-links h4']],
    ['vakmuziek', 'Vak Muziek', 'box', ['.pf-music']], ['vakbadges', 'Vak Badges', 'box', ['.pf-badges']], ['vaklinks', 'Vak Links', 'box', ['.pf-links']],   // pb167: het hele blok (met het vak erachter)
    ['potlood', 'Potlood (bewerken)', 'box', ['.pf-edit']], ['uitleg', 'Uitlegtekst', 'txt', ['.pf-hint']],
    ['bericht', 'Knop Bericht', 'both', ['.dlg-actions .pf-msg']], ['vriend', 'Knop Vriend', 'both', ['.dlg-actions .pf-friend']], ['sluiten', 'Knop Sluiten', 'both', ['.dlg-actions .pf-close']]],
  site_theme: [['zijbalk', 'Zijbalk', 'box', ['.sidebar'], ['.sch-side']], ['kopbalk', 'Kopbalk', 'both', ['.topbar', '.chat-head'], ['.sch-top']],
    ['mijn', 'Jouw berichten', 'both', ['.msg.mine .bubble'], ['.sch-msg.mine > span']], ['ander', 'Berichten van anderen', 'both', ['.msg:not(.mine) .bubble'], ['.sch-msg:not(.mine) > span']],
    ['invoer', 'Typvak', 'both', ['.composer .box'], ['.sch-inp']], ['knoppen', 'Knoppen', 'both', ['.glow', '.btn-ok'], ['.sch-btn']], ['tabs', 'Tabbladen', 'box', ['#tabs .tab'], []]],
  profile_border: [['ring', 'Ring', 'box', ['::after']], ['foto', 'Avatar', 'box', ['> *']]],
  chat_bubble: [['wolk', 'Wolkje', 'root', ['']], ['tekst', 'Tekst', 'rtxt', ['']], ['links', 'Links', 'txt', ['a']], ['bewerkt', '(bewerkt)', 'txt', ['.edited']]],
  music_skin: [['kaart', 'Kaart', 'root', ['']], ['hoes', 'Hoes', 'box', ['.pf-art']], ['titel', 'Titel', 'txt', ['.pf-track-t > b']], ['artiest', 'Artiest', 'txt', ['.pf-track-t > small']],
    ['balk', 'Balk', 'box', ['.pf-bar']], ['voortgang', 'Voortgang', 'box', ['.pf-bar > i']], ['tijd', 'Tijd', 'txt', ['.pf-times']], ['equalizer', 'Equalizer', 'box', ['.ms-eq']], ['knop', 'Knop', 'box', ['.pf-go']],
    // pb181: elk streepje van de equalizer en elke tijd los (staan ná Equalizer en Tijd: wat je hier instelt wint, en aanklikken in Alles kiest deze)
    ['streep1', 'Streepje 1', 'bar', ['.ms-eq > i:nth-child(1)']], ['streep2', 'Streepje 2', 'bar', ['.ms-eq > i:nth-child(2)']],
    ['streep3', 'Streepje 3', 'bar', ['.ms-eq > i:nth-child(3)']], ['streep4', 'Streepje 4', 'bar', ['.ms-eq > i:nth-child(4)']],
    ['tijdnu', 'Tijd (nu)', 'txt', ['.pf-times > :first-child']], ['tijdtot', 'Tijd (totaal)', 'txt', ['.pf-times > :last-child']]],
  sidebar_anim: [['rij', 'Je chat', 'root', ['']], ['avatar', 'Avatar', 'box', ['.avatar']], ['naam', 'Naam', 'txt', ['.item-text > b']], ['bericht', 'Laatste bericht', 'txt', ['.item-text > small']]],
  sparks_badge: [['badge', 'Badge', 'root', ['']], ['icoon', 'Icoon', 'box', ['.bd-ic']], ['naam', 'Naam', 'txt', ['> b']], ['saldo', 'Saldo', 'txt', ['> small']]]
};
// pb181c: onderdelen die binnen een ander onderdeel vallen. In Alles kies je het geheel (één blokje); op het tekenvlak van dat geheel klik en sleep je ze los.
const EL_SUB = { music_skin: { equalizer: ['streep1', 'streep2', 'streep3', 'streep4'] } };
const EL_SUBOF = Object.fromEntries(Object.entries(EL_SUB).map(([c, m]) => [c, Object.fromEntries(Object.entries(m).flatMap(([p, l]) => l.map(x => [x, p])))]));
// pb153b: onderdelen waar je in de grote editor op kunt tekenen. pb155: [breedte, hoogte] = de echte maat van het onderdeel (CSS-pixels, zoals in het
// voorbeeld); het tekenvlak is groter: er zit EL_PADF ruimte omheen (EL_PAD), en wat je daar tekent steekt op het echte item buiten het onderdeel uit.
// Zelfde onderdelen als EL_ART in creator53.js (de server kijkt alleen naar welke onderdelen het zijn).
const EL_ART = {
  profile_theme: { naam: [200, 28], status: [200, 18], bio: [320, 60], muziek: [320, 72], kopjes: [120, 16], badges: [90, 26], knoppen: [120, 38], links: [90, 26] },
  site_theme: { zijbalk: [310, 756], kopbalk: [1256, 68], mijn: [300, 44], ander: [300, 44], invoer: [800, 48], knoppen: [120, 38], tabs: [99, 40] },
  chat_bubble: { links: [120, 18], bewerkt: [60, 14] },
  music_skin: { hoes: [52, 52], titel: [153, 21], artiest: [153, 18], balk: [153, 4], voortgang: [153, 4], tijd: [153, 11], equalizer: [16, 14], knop: [17, 18] },
  sidebar_anim: { naam: [158, 21], bericht: [158, 18] },
  sparks_badge: { naam: [51, 21], saldo: [60, 17] }
};
// ruimte rond het onderdeel (CSS-pixels aan elke kant): een kwart van de lange kant, minstens 16 en hoogstens 60
const EL_PAD = (cat, id) => { const r = EL_ART[cat]?.[id]; return r ? Math.max(16, Math.min(60, Math.round(Math.max(r[0], r[1]) / 4))) : 0; };
// het tekenvlak: K tekenpixels per CSS-pixel (scherp genoeg om op in te zoomen), en het onderdeel zelf als vak (box) daarin
function elCanvas(cat, id, size) {
  const [cw, ch] = size || EL_ART[cat][id], p = EL_PAD(cat, id), K = Math.min(4, 2400 / Math.max(cw + 2 * p, ch + 2 * p));
  const w = Math.round((cw + 2 * p) * K), hh = Math.round((ch + 2 * p) * K);
  return { w, h: hh, box: { x: Math.round(p * K), y: Math.round(p * K), w: Math.round(cw * K), h: Math.round(ch * K) } };
}
const elSlot = (cat, id) => 'e:' + cat + ':' + id;
for (const [cat, m] of Object.entries(EL_ART)) for (const id of Object.keys(m)) ART_SLOT[elSlot(cat, id)] = { ...elCanvas(cat, id), t: (EL_DEF[cat].find(d => d[0] === id) || [, id])[1], el: id, cat };
// pb153b: waar het item begint in het voorbeeld (FX_PREVIEW), en welke elementen bij welk onderdeel horen (voor aanklikken in de editor)
const EL_ROOT = { profile_theme: '.pt-mini', site_theme: '.sch-mini', profile_border: '.bd-mini > .avatar', chat_bubble: '.cb-row.mine .bubble', music_skin: '.pf-track',
  sidebar_anim: '.sa-row.on', sparks_badge: '.sb-badge' };
function elTargets(root, cat, real) {
  const out = [];
  for (const [id, , , live, mini] of EL_DEF[cat] || []) for (const x of (cat === 'site_theme' && !real ? mini : live) || []) {
    if (x === '' || x.startsWith('::')) { out.push([id, root]); continue; }
    try { root.querySelectorAll(x.startsWith('>') ? ':scope ' + x : x).forEach(n => out.push([id, n])); } catch { /* selector die hier niet kan */ }
  }
  return out;
}
// de schone el van de effect-data (alleen bekende onderdelen en eigenschappen met geldige waarden), of null
function elClean(cat, raw) {
  const defs = EL_DEF[cat];
  if (!defs || !raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (cat === 'profile_theme' && raw.badges && !raw.links) raw = { ...raw, links: raw.badges };   // pb166: vroeger was 'badges' ook de links; oude items houden zo hun links-opmaak
  const out = {};
  for (const [id, , kind] of defs) {
    const s = raw[id]; if (!s || typeof s !== 'object') continue;
    const o = {};
    if (EL_ART[cat]?.[id] && s.art) { const a = artClean(s.art); if (a) o.art = a; }   // pb153b: de tekening op dit onderdeel
    for (const k of EL_KIND[kind]) {
      const v = s[k], p = EL_P[k]; if (v === undefined || v === null || v === '') continue;
      if (p[0] === 'bool') { if (v === true) o[k] = true; }
      else if (p[0] === 'color') { const c = fxHex(v, ''); if (c) o[k] = c; }
      else if (p[0] === 'font') { if (TY_FONTS[v]) o[k] = v; }
      else if (p[0] === 'enum') { if (p[2].includes(v) && v !== 'geen') o[k] = v; }
      else if (typeof v === 'number' && isFinite(v) && v >= p[2] && v <= p[3]) o[k] = Math.round(v / p[4]) * p[4];
    }
    if (Object.keys(o).length) out[id] = o;
  }
  return Object.keys(out).length ? out : null;
}
// de CSS-regels voor één onderdeel (s is al schoon)
function elDecl(kind, s, pad) {
  if (s.uit) return ['display:none'];
  const d = [], txt = kind === 'txt' || kind === 'rtxt' || kind === 'both', boxy = kind !== 'txt' && kind !== 'rtxt', c = s.fc || s.kl || '#ffffff';
  if (s.bg) d.push('background:' + (s.bg2 ? `linear-gradient(135deg, ${s.bg}, ${s.bg2})` : s.bg));
  // pb155: de tekening als border-image: achter de tekst, over de achtergrond, en `pad` px rondom buiten het onderdeel (wordt niet afgeknipt door het
  // onderdeel zelf). De strook heeft f frames naast elkaar; de slice kiest frame 0 (de animatie ty-bi-f loopt ze langs).
  if (s.art) d.push(`border-image-source:url("${s.art.u}")`, `border-image-slice:${elSlice(s.art.f, 0)}`, 'border-image-width:0', `border-image-outset:${pad || 0}px`, 'border-image-repeat:stretch');
  if (s.kl && s.kl2 && txt && !s.bg) d.push(`background:linear-gradient(90deg, ${s.kl}, ${s.kl2})`, '-webkit-background-clip:text', 'background-clip:text', 'color:transparent', '-webkit-text-fill-color:transparent');
  else if (s.kl) d.push('color:' + s.kl, '-webkit-text-fill-color:' + s.kl);
  if (s.lt && TY_FONTS[s.lt]) d.push('font-family:' + TY_FONTS[s.lt]);
  if (s.dk) d.push('font-weight:800');
  if (s.sc) d.push('font-style:italic');
  if (s.la !== undefined) d.push(`letter-spacing:${s.la}px`);
  if (s.fx === 'gloed') d.push(boxy ? `box-shadow:0 0 16px ${c}` : `text-shadow:0 0 6px ${c}, 0 0 14px ${c}`);
  if (s.fx === 'schaduw') d.push(boxy ? `box-shadow:0 8px 22px -6px ${c}` : `text-shadow:2px 2px 0 ${c}, 3px 4px 8px rgb(0 0 0 / .35)`);
  if (s.fx === 'omlijning') { if (boxy) d.push(`outline:2px solid ${c}`, 'outline-offset:2px'); else d.push(`-webkit-text-stroke:1px ${c}`, 'paint-order:stroke fill'); }
  if (s.hk !== undefined) d.push(`border-radius:${s.hk}px`);
  if (s.art && s.rd && s.fx !== 'omlijning') d.push(`outline:${s.rd}px solid ${s.rk || 'currentColor'}`, `outline-offset:-${s.rd}px`);   // (een border-image vervangt de rand)
  else if (s.rd !== undefined) d.push(s.rd ? `border:${s.rd}px solid ${s.rk || 'currentColor'}` : 'border:0');
  else if (s.rk) d.push('border-color:' + s.rk);
  if (s.op !== undefined) d.push('opacity:' + s.op / 100);
  if (s.gr !== undefined) d.push('scale:' + s.gr / 100);
  if (s.x !== undefined || s.y !== undefined) d.push(`translate:${s.x || 0}px ${s.y || 0}px`);
  if (s.dr !== undefined) d.push(`rotate:${s.dr}deg`);
  if (s.br !== undefined) d.push('flex:none', `width:${s.br}px`);   // pb181
  if (s.ho !== undefined) d.push(`height:${s.ho}%`);
  return d;
}
// border-image-slice voor frame i van f (de strook: f frames naast elkaar); `fill` = ook het midden tekenen
const elSlice = (f, i) => `0 ${+((f - 1 - i) / f * 100).toFixed(4)}% 0 ${+(i / f * 100).toFixed(4)}% fill`;
const EL_FR = new Set();
function elFrames(f) {   // de keyframes ty-bi-f (één keer per aantal frames)
  if (EL_FR.has(f)) return;
  EL_FR.add(f);
  document.head.append(h('style', { text: `@keyframes ty-bi-${f} { from { border-image-slice: ${elSlice(f, 0)} } to { border-image-slice: ${elSlice(f, f - 1)} } }` }));
}
function elCss(cls, cat, el, html) {
  const root = html ? 'html.' + cls : '.' + cls, out = [];
  const sel = (base, x) => x === '' ? base : x.startsWith('::') ? base + x : base + ' ' + x;
  for (const [id, , kind, live, mini] of EL_DEF[cat]) {
    const s = el[id]; if (!s) continue;
    const list = html || !mini ? live : mini;
    if (!list.length) continue;
    const d = elDecl(kind, s, EL_PAD(cat, id));
    if (d.length) out.push(list.map(x => sel(root, x)).join(', ') + ' { ' + d.map(x => x + ' !important').join('; ') + ' }');
    const an = [];
    if (s.an) an.push(`ty-an-${s.an} ${s.as || 3}s ${s.an === 'draaien' ? 'linear' : 'ease-in-out'} infinite`);
    if (s.art?.f > 1) { an.push(`ty-bi-${s.art.f} ${(s.art.f / s.art.fps).toFixed(3)}s steps(${s.art.f}, jump-none) infinite`); elFrames(s.art.f); }   // pb155: de frames van de tekening
    if (an.length && !s.uit) {   // bewegen: niet in de prestatiemodus en niet bij "minder beweging"
      const mroot = html ? `html.${cls}:not([data-perf="1"])` : `html:not([data-perf="1"]) .${cls}`;
      out.push(`@media (prefers-reduced-motion: no-preference) { ${list.map(x => sel(mroot, x)).join(', ')} { animation: ${an.join(', ')} !important } }`);
    }
  }
  return out.join('\n');
}
const TYEL = new Map();
let TYEL_N = 0;
function tyEl(root, cat, el) {
  if (!root?.classList) return;
  for (const c of [...root.classList]) if (c.startsWith('tyel-')) root.classList.remove(c);
  if (!el || !EL_DEF[cat]) return;
  const html = root === document.documentElement, key = cat + (html ? '!' : '') + JSON.stringify(el);
  let cls = TYEL.get(key);
  if (!cls) {
    let st = document.getElementById('tyElCss');
    if (!st || TYEL.size > 1500) { st?.remove(); TYEL.clear(); st = h('style', { id: 'tyElCss' }); document.head.append(st); }   // (de editor maakt er veel bij het schuiven)
    cls = 'tyel-' + (++TYEL_N); TYEL.set(key, cls);
    st.append(document.createTextNode(elCss(cls, cat, el, html) + '\n'));
  }
  root.classList.add(cls);
}

/* ---------- stap 10: profielthema's ----------
   Effect-data: { achtergrond, achtergrond2 (verloop, mag weg), hoek (0-360), accent, tekst, patroon (geen|stippen|strepen|ruit|sterren|golven), banner, banner2 }
   Het uitgeruste thema staat (door de server gezet) in users.cosmetics.profile_theme en is dus voor iedereen zichtbaar op jouw profiel. */
const PT_PATTERNS = ['geen', 'stippen', 'strepen', 'ruit', 'sterren', 'golven'];
function ptClean(d) {
  if (!d || typeof d !== 'object') return null;
  const bg1 = fxHex(d.achtergrond, ''); if (!bg1) return null;
  const bg2 = fxHex(d.achtergrond2, bg1), angle = Math.round(fxNum(d.hoek, 0, 360, 160));
  const bgs = [bg1, bg2, fxMix(bg1, bg2, .5)];
  const text = fxReadable(fxHex(d.tekst, ''), bgs);
  const light = fxLum(fxMix(bg1, bg2, .5)) > .4;
  const accent = fxAccent(fxHex(d.accent, ''), bgs, text);
  const ban1 = fxHex(d.banner, ''), ban2 = fxHex(d.banner2, ban1);
  return { bg: `linear-gradient(${angle}deg, ${bg1}, ${bg2})`, bg1, text, muted: fxMix(text, fxMix(bg1, bg2, .5), .32), accent, light,
    pattern: PT_PATTERNS.includes(d.patroon) ? d.patroon : 'geen', banner: ban1 ? `linear-gradient(135deg, ${ban1}, ${ban2})` : '',
    art: artClean(d.art), art2: artClean(d.art2),   // pb125: eigen tekeningen (achtergrond en banner)
    ty: tyClean(d, accent, 'profile_theme'), plek: TY_PLEK.profile_theme.includes(d.plek) ? d.plek : 'links' };   // pb152: opmaak
}
const ptOf = (prof) => ptClean(prof?.cosmetics?.profile_theme?.data);
// het thema op een element zetten (de profielkaart in de dialoog, of de mini-kaart in de shop); de kinderen erven de kleuren via de CSS-variabelen
function applyProfileTheme(el, t) {
  if (!t) return el;
  el.classList.add('pt', 'pt-pat-' + t.pattern);
  el.classList.toggle('pt-light', t.light);
  el.classList.remove('pt-av-midden', 'pt-av-rechts');
  if (t.plek !== 'links') el.classList.add('pt-av-' + t.plek);   // pb152: plek van je avatar
  tyApply(el, t.ty);
  const s = el.style;
  s.setProperty('--pt-bg', t.bg); s.setProperty('--pt-accent', t.accent);
  s.setProperty('--text', t.text); s.setProperty('--muted', t.muted); s.setProperty('--ring', t.bg1);
  artSet(el, 'pt', t.art);
  return el;
}
// mini-profielkaart als voorbeeld (shop, inventory, beheer): jouw eigen naam en foto met het thema erop
function ptMini(data, big) {
  const t = ptClean(data);
  const name = S.profile?.username || 'Jij';
  const ban = h('div', { class: 'pt-mini-ban' });
  ban.style.background = t?.banner || gradFor((S.me?.uid || 'x') + 'b');
  if (t?.art2) artSet(ban, 'ban', t.art2);
  const card = h('div', { class: 'pt-mini' + (big ? ' big' : '') },
    ban,
    h('div', { class: 'pt-mini-av' }, avatar(S.me?.uid || 'x', name, big ? 52 : 30, true, true)),
    h('div', { class: 'pt-mini-txt' }, h('b', { text: name }), h('small', { text: S.profile?.status || 'Online' })),
    h('div', { class: 'pt-mini-chips' }, h('span', { class: 'pt-mini-chip', text: '♪ Muziek' }), big ? h('span', { class: 'pt-mini-chip', text: 'Badge' }) : null));
  if (!t) card.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige thema-data' }));
  return applyProfileTheme(card, t);
}

/* ---------- stap 11: kleurenschema's voor de app ----------
   Effect-data: { modus (donker|licht), achtergrond, achtergrond2 (verloop, mag weg), hoek (0-360), paneel, tekst, accent, accent2 }
   Alleen jij ziet je schema: het staat als uitgerust item in jouw inventory (op de server, dus op al je apparaten gelijk) en komt nergens anders terecht.
   De kleuren gaan als CSS-variabelen op <html> (styles.css: --text, --panel, --p-rgb, --sf-rgb, --bg-rgb, enz.); "licht" zet ook data-theme=light,
   zodat de bestaande regels voor de lichte modus meedoen. Een kopie in localStorage zorgt dat web.html het bij het opstarten meteen toepast (geen flits). */
const SCH_CACHE = 'infinitum-scheme';
const SCH = (() => { try { const c = JSON.parse(localStorage.getItem(SCH_CACHE) || 'null'); if (c && typeof c.uid === 'string') return { uid: c.uid, id: c.id || '', name: c.name || '', data: c.data }; } catch {} return { uid: '', id: '', name: '', data: null }; })();
const schKey = (x) => x ? (x.id || '') + JSON.stringify(x.data || null) : '';
const fxRgbStr = (hex) => fxRgb(hex).join(' ');
// een kleur net zo lang naar `toward` schuiven tot hij genoeg contrast heeft met alle achtergronden
function fxEnsure(c, bgs, min, toward) {
  for (let t = 0; t <= 1.001; t += .1) { const x = t ? fxMix(c, toward, t) : c; if (Math.min(...bgs.map(b => fxContrast(x, b))) >= min) return x; }
  return toward;
}
function schClean(d) {
  if (!d || typeof d !== 'object') return null;
  const bg1 = fxHex(d.achtergrond, ''); if (!bg1) return null;
  const bg2 = fxHex(d.achtergrond2, bg1), angle = Math.round(fxNum(d.hoek, 0, 360, 160)), mid = fxMix(bg1, bg2, .5);
  const wantLight = d.modus === 'licht' ? true : d.modus === 'donker' ? false : fxLum(mid) > .4;
  const panel = fxHex(d.paneel, fxMix(mid, wantLight ? '#ffffff' : '#000000', wantLight ? .75 : .45));
  const light = fxLum(panel) > .4;   // de werkelijke modus volgt het paneel (daar staat bijna alle tekst op)
  // panelen zijn doorschijnend: tekst moet leesbaar zijn op het paneel zelf én op het paneel boven beide kanten van de achtergrond
  const surf = [panel, fxMix(bg1, panel, .72), fxMix(bg2, panel, .72)];
  const text = fxReadable(fxHex(d.tekst, ''), surf);
  const muted = fxEnsure(fxMix(text, panel, .42), surf, 4.5, text);
  const far = light ? '#000000' : '#ffffff';
  const p = fxEnsure(fxHex(d.accent, light ? '#5b3fd6' : '#7c5cff'), surf, 3, far);
  const k = fxEnsure(fxHex(d.accent2, p), surf, 3, far);
  const g1 = fxMix(p, '#000000', .14), g3 = fxMix(p, k, .65);
  const onP = fxReadable('', [g1, p, g3, k]);
  const deep = light ? fxMix(panel, '#ffffff', .55) : fxMix(fxMix(bg1, panel, .3), '#000000', .55);
  const tx = fxRgbStr(text), perf = document.documentElement.dataset.perf === '1';
  return { light, base: bg1, bg: `linear-gradient(${angle}deg, ${bg1}, ${bg2})`, vars: {
    '--text': text, '--muted': muted, '--p': p, '--k': k, '--p-rgb': fxRgbStr(p), '--k-rgb': fxRgbStr(k),
    '--g1': g1, '--g2': p, '--g3': g3, '--on-p': onP,
    '--panel': `rgb(${fxRgbStr(panel)} / ${perf ? .95 : light ? .76 : .74})`, '--sf-rgb': fxRgbStr(panel), '--bg-rgb': fxRgbStr(deep),
    '--line': `rgb(${tx} / ${light ? .15 : .1})`, '--soft': `rgb(${tx} / .06)`, '--soft-h': `rgb(${tx} / .12)`,
    '--field': `rgb(${fxRgbStr(deep)} / ${light ? .92 : .8})`, '--ring': panel, '--sch-bg': `linear-gradient(${angle}deg, ${bg1}, ${bg2})`, '--sch-base': bg1, ...schTy(d) }, art: artClean(d.art), el: elClean('site_theme', d.el) };
}
// pb152: lettertype en hoeken van de hele app (alleen als ze gekozen zijn)
function schTy(d) {
  const o = {}, f = TY_FONTS[d.lettertype];
  if (f) o['--font'] = f;
  if (d.hoeken !== undefined) { const r = Math.round(fxNum(d.hoeken, 0, 24, 16)); o['--r'] = r + 'px'; o['--rb'] = Math.round(r * .75) + 'px'; }
  return o;
}
const SCH_VARS = ['--text', '--muted', '--p', '--k', '--p-rgb', '--k-rgb', '--g1', '--g2', '--g3', '--on-p', '--panel', '--sf-rgb', '--bg-rgb', '--line', '--soft', '--soft-h', '--field', '--ring', '--sch-bg', '--sch-base', '--font', '--r', '--rb'];
// zet het schema van de ingelogde gebruiker op de pagina (of haalt het weg); aangeroepen vanuit applyAppearance, dus na het gewone thema
function applyScheme() {
  const r = document.documentElement;
  // nog niet ingelogd (opstarten): de bewaarde kopie houden; uitloggen wist hem (teardown), een ander account past niet
  const t = BACKEND === 'pocketbase' && SCH.uid && (!S.me || SCH.uid === S.me.uid) ? schClean(SCH.data) : null;
  for (const k of SCH_VARS) r.style.removeProperty(k);
  schArt(t?.art || null);
  tyEl(r, 'site_theme', t?.el || null);   // pb153
  if (!t) { delete r.dataset.scheme; return null; }
  for (const [k, v] of Object.entries(t.vars)) r.style.setProperty(k, v);
  r.dataset.scheme = '1';
  r.dataset.theme = t.light ? 'light' : 'dark';
  return t;
}
// pb125: een getekende achtergrond achter de hele app (een vast element onder alles)
function schArt(a) {
  let box = document.getElementById('schArt');
  if (!a) { box?.remove(); return; }
  if (!box) { box = h('div', { id: 'schArt', class: 'sch-art', 'aria-hidden': 'true' }); document.body.prepend(box); }
  artSet(box, 'sch', a);
}
// het uitgeruste schema uit de shop-gegevens (null = geen); onthouden voor de volgende keer opstarten
function schemeSet(item) {
  const uid = S.me?.uid || '';
  SCH.uid = item ? uid : ''; SCH.id = item?.id || ''; SCH.name = item?.name || ''; SCH.data = item?.data || null;
  const t = item ? schClean(item.data) : null;
  try { if (t) localStorage.setItem(SCH_CACHE, JSON.stringify({ uid, id: SCH.id, name: SCH.name, data: SCH.data, vars: t.vars, light: t.light })); else localStorage.removeItem(SCH_CACHE); } catch {}
  applyAppearance();
}
// mini-voorbeeld van de app met het schema (shop, inventory, beheer)
function schMini(data, big) {
  const t = schClean(data);
  const line = (w, on) => h('i', { class: 'sch-ln' + (on ? ' on' : ''), style: `width:${w}%` });
  const el = h('div', { class: 'sch-mini' + (big ? ' big' : '') },
    h('div', { class: 'sch-side' }, h('div', { class: 'sch-me' }, h('i', { class: 'sch-av' }), line(60)), line(80, true), line(66), line(74)),
    h('div', { class: 'sch-main' },
      h('div', { class: 'sch-top' }, h('b', { text: '# algemeen' })),
      h('div', { class: 'sch-msg' }, h('span', { text: 'Hoi! 👋' })),
      h('div', { class: 'sch-msg mine' }, h('span', { text: 'Mooie kleuren' })),
      h('div', { class: 'sch-bar' }, h('i', { class: 'sch-inp', text: 'Bericht…' }), h('span', { class: 'sch-btn', text: 'Stuur' }))));
  if (!t) { el.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige schema-data' })); return el; }
  for (const [k, v] of Object.entries(t.vars)) el.style.setProperty(k, v);
  el.classList.toggle('light', t.light);
  artSet(el, 'sch', t.art);
  tyEl(el, 'site_theme', t.el);   // pb153
  return el;
}

/* ---------- stap 12: profielranden ----------
   Effect-data: { kleur, kleur2 (verloop, mag weg) of kleuren (lijst van 2-6, rondom), dikte (1-6, bij een avatar van 40px), gloed (0-12), animatie (geen|puls|draai), snelheid (2-20 s) }
   De rand staat (door de server gezet) in users.cosmetics.profile_border en is dus voor iedereen zichtbaar, overal waar jouw avatar staat:
   alle avatars lopen via avatar()/paintAvatar() (en paintBig op het profiel), dus de rand zit op één plek.
   De rand ligt binnen de avatar (::after met een masker): hij wordt nergens afgeknipt en de maat van de avatar verandert niet.
   Prestaties: per gebruiker wordt de data één keer omgerekend (WeakMap); animatie en gloed alleen vanaf 28px, niet in de prestatiemodus en niet bij "minder beweging". */
const BD_ANIM = ['geen', 'puls', 'draai'];
const BD_MEMO = new WeakMap();
function bdClean(d) {
  if (!d || typeof d !== 'object') return null;
  if (BD_MEMO.has(d)) return BD_MEMO.get(d);
  let cols = Array.isArray(d.kleuren) ? d.kleuren.map(c => fxHex(c, '')).filter(Boolean).slice(0, 6) : [];
  if (cols.length < 2) { const c1 = fxHex(d.kleur, ''); cols = c1 ? [c1, fxHex(d.kleur2, c1)] : []; }
  const r = !cols.length ? null : {
    cols, c1: cols[0], width: fxNum(d.dikte, 1, 6, 2.5), glow: Math.round(fxNum(d.gloed, 0, 12, 0)),
    anim: BD_ANIM.includes(d.animatie) ? d.animatie : 'geen', speed: fxNum(d.snelheid, 2, 20, 4),
    ring: d.kleuren && cols.length > 2 ? 'conic' : 'linear', art: artClean(d.art), el: elClean('profile_border', d.el) };
  BD_MEMO.set(d, r);
  return r;
}
const BD_CLS = ['av-bd', 'av-bd-glow', 'av-bd-puls', 'av-bd-draai'];
const BD_FIX = new WeakMap();   // voorbeeld-avatars (shop): die houden hun eigen rand, ook als refreshAvatars alles opnieuw tekent
// de rand van gebruiker `uid` op avatar-element `el` (of weghalen); `data` alleen voor voorbeelden in de shop
function avBorder(el, uid, data) {
  if (!FX_READY) return;
  if (data === undefined && BD_FIX.has(el)) data = BD_FIX.get(el);
  const b = bdClean(data !== undefined ? data : uid ? PROF[uid]?.cosmetics?.profile_border?.data : null);
  if (!b || b.art) { if (el.classList.contains('av-bd')) { el.classList.remove(...BD_CLS); for (const k of ['--bd', '--bd1', '--bdw', '--bdg', '--bdt']) el.style.removeProperty(k); } }
  tyEl(el, 'profile_border', b?.el || null);   // pb153
  artSet(el, 'bd', b?.art || null);   // pb125: een getekende rand ligt over de avatar (in plaats van de gekleurde ring)
  if (!b || b.art) return;
  const size = parseFloat(el.style.getPropertyValue('--s')) || 40;
  const w = Math.max(1.5, Math.min(size * .14, b.width * size / 40));
  const moving = size >= 28 && b.anim !== 'geen';
  const st = el.style;
  st.setProperty('--bd', b.anim === 'draai' || b.ring === 'conic' ? `conic-gradient(from var(--a), ${b.cols.join(', ')}, ${b.cols[0]})` : `linear-gradient(135deg, ${b.cols.join(', ')})`);
  st.setProperty('--bd1', b.c1); st.setProperty('--bdw', w.toFixed(1) + 'px');
  st.setProperty('--bdg', Math.round(b.glow * Math.min(1.6, size / 40)) + 'px'); st.setProperty('--bdt', b.speed + 's');
  el.classList.add('av-bd');
  el.classList.toggle('av-bd-glow', b.glow > 0 && size >= 28);
  el.classList.toggle('av-bd-puls', moving && b.anim === 'puls');
  el.classList.toggle('av-bd-draai', moving && b.anim === 'draai');
}
// voorbeeld in de shop: jouw avatar met de rand, groot en klein (zoals in de chatlijst)
function bdMini(data, big) {
  const name = S.profile?.username || 'Jij', me = S.me?.uid || 'x';
  const mk = (n) => { const a = avatar(me, name, n, true, true); BD_FIX.set(a, data || null); avBorder(a, null); return a; };
  const el = h('div', { class: 'bd-mini' + (big ? ' big' : '') }, mk(big ? 96 : 54), h('div', { class: 'bd-mini-row' }, mk(big ? 40 : 26), mk(big ? 28 : 20)));
  if (!bdClean(data)) el.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige rand-data' }));
  return el;
}

/* ---------- stap 13: chatwolk-achtergrond ----------
   Effect-data: { kleur, kleur2 (verloop, mag weg), hoek (0-360) }
   Staat (door de server gezet) in users.cosmetics.chat_bubble en geldt voor jouw berichten in DM's en servers (niet voor foto's, uitnodigingen en losse emoji).
   Iedereen ziet jouw wolkjes zoals jij ze ziet: vol in de kleur, met een tekstkleur die er leesbaar op is (wit of donker).
   Zonder item blijft alles standaard (je eigen wolkjes in het accent, die van anderen doorzichtig). */
const CB_MEMO = new WeakMap();
function cbClean(d) {
  if (!d || typeof d !== 'object') return null;
  if (CB_MEMO.has(d)) return CB_MEMO.get(d);
  const c1 = fxHex(d.kleur, '');
  const r = c1 ? { c1, c2: fxHex(d.kleur2, c1), angle: Math.round(fxNum(d.hoek, 0, 360, 135)), art: artClean(d.art), ty: tyClean(d, fxHex(d.kleur2, c1), 'chat_bubble') } : null;
  CB_MEMO.set(d, r);
  return r;
}
// de gewone achtergrond van de app bij de kijker (benadering: het paneel van het schema, wit, of donker); ook voor stap 15 en 16
function cbBase() {
  const r = document.documentElement;
  if (r.dataset.scheme) { const v = getComputedStyle(r).getPropertyValue('--sf-rgb').trim().split(/\s+/).map(Number); if (v.length === 3 && v.every(Number.isFinite)) return '#' + v.map(x => x.toString(16).padStart(2, '0')).join(''); }
  return r.dataset.theme === 'light' ? '#ffffff' : '#1b1f3b';
}
const cbText = () => fxHex(getComputedStyle(document.documentElement).getPropertyValue('--text').trim(), '');
// b = schone data (of null = gewoon wolkje)
function cbApply(el, b) {
  const st = el.style;
  st.removeProperty('background'); st.removeProperty('color');
  el.classList.remove('cbg');
  artSet(el, 'cb', b?.art || null);
  tyApply(el, b?.ty, true);   // pb152: opmaak (geen verloop-tekst: berichten kunnen links en code bevatten)
  if (!b) return;
  st.background = `linear-gradient(${b.angle}deg, ${b.c1}, ${b.c2})`;
  st.color = fxReadable(FX_LIGHT, [b.c1, b.c2, fxMix(b.c1, b.c2, .5)]);
  el.classList.add('cbg');
}
function paintBubble(el) {
  if (!FX_READY) return;
  cbApply(el, cbClean(PROF[el.dataset.bub]?.cosmetics?.chat_bubble?.data));
}
// voorbeeld in de shop: jouw bericht met de kleur (zo ziet iedereen het), naast een gewoon bericht van iemand anders
function cbMini(data, big) {
  const b = cbClean(data);
  const row = (cls, label, text, on) => { const bb = h('span', { class: 'bubble', text }); if (on) cbApply(bb, b); return h('div', { class: 'cb-row ' + cls }, h('small', { text: label }), bb); };
  const el = h('div', { class: 'cb-mini' + (big ? ' big' : '') },
    row('theirs', 'Iemand anders', 'Hoi! Hoe gaat het?', false),
    row('mine', 'Jij (zo ziet iedereen het)', 'Goed! Mooie kleur, toch?', true));
  if (!b) el.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige kleur' }));
  return el;
}

/* ---------- stap 14: muziekstatus-skins ----------
   Effect-data: { achtergrond, achtergrond2 (verloop, mag weg), hoek (0-360), tekst, accent, rand, equalizer (true/false) }
   Staat (door de server gezet) in users.cosmetics.music_skin en is voor iedereen zichtbaar die jouw muziekstatus ziet:
   het kaartje op je profiel, het kaartje in de pop-up van het muzieknootje (gesprekken, calls, streams) en het nootje zelf.
   Alleen de kleuren veranderen (CSS-variabelen op het kaartje); links, het puntjesmenu, het web-icoon, de service-iconen en de offline-instelling
   blijven van lastfm.js. Titel en artiest blijven leesbaar: tekst minstens 4,5:1, accent minstens 3:1 (anders bijgesteld).
   Equalizer: vier balkjes die alleen bewegen terwijl er iets speelt; stil bij pauze, in de prestatiemodus en bij "minder beweging". */
const MS_MEMO = new WeakMap();
function msClean(d) {
  if (!d || typeof d !== 'object') return null;
  if (MS_MEMO.has(d)) return MS_MEMO.get(d);
  const bg1 = fxHex(d.achtergrond, '');
  let r = null;
  if (bg1) {
    const bg2 = fxHex(d.achtergrond2, bg1), angle = Math.round(fxNum(d.hoek, 0, 360, 135)), mid = fxMix(bg1, bg2, .5), bgs = [bg1, bg2, mid];
    const text = fxReadable(fxHex(d.tekst, ''), bgs);
    const accent = fxEnsure(fxHex(d.accent, text), bgs, 3, text);
    r = { bg: `linear-gradient(${angle}deg, ${bg1}, ${bg2})`, text, muted: fxEnsure(fxMix(text, mid, .38), bgs, 4.5, text), accent,
      border: fxHex(d.rand, fxMix(accent, mid, .45)), track: fxMix(mid, text, .2), eq: d.equalizer === true, art: artClean(d.art),
      ty: { ...tyClean(d, accent, 'music_skin'), bc: fxHex(d.rand, fxMix(accent, mid, .45)) }, plek: d.plek === 'rechts' ? 'rechts' : 'links' };   // pb152: opmaak (rand in de randkleur) en plek van de hoes
  }
  MS_MEMO.set(d, r);
  return r;
}
const MS_VARS = ['--ms-bg', '--ms-tx', '--ms-mu', '--ms-ac', '--ms-bd', '--ms-tr'];
function msVars(el, s) {
  for (const k of MS_VARS) el.style.removeProperty(k);
  el.classList.toggle('ms', !!s);
  if (!s) return;
  const st = el.style;
  st.setProperty('--ms-bg', s.bg); st.setProperty('--ms-tx', s.text); st.setProperty('--ms-mu', s.muted);
  st.setProperty('--ms-ac', s.accent); st.setProperty('--ms-bd', s.border); st.setProperty('--ms-tr', s.track);
}
const msEq = (playing) => h('span', { class: 'ms-eq' + (playing ? '' : ' paused'), 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'));
// het kaartje met het nummer (profiel en pop-up); a = de muziekstatus (voor pauze), data alleen voor het voorbeeld in de shop
function skinTrack(card, uid, a, data) {
  if (!FX_READY) return;
  if (uid) card.dataset.ms = uid;
  if (a) card._msPl = a.pl !== false;
  const s = msClean(data !== undefined ? data : PROF[uid]?.cosmetics?.music_skin?.data);
  msVars(card, s);
  artSet(card, 'ms', s?.art || null);
  tyApply(card, s?.ty); card.classList.toggle('ms-hoes-rechts', s?.plek === 'rechts');   // pb152
  const eq = card.querySelector(':scope > .ms-eq');
  if (!s?.eq) { eq?.remove(); return; }
  if (eq) { eq.classList.toggle('paused', card._msPl === false); return; }
  card.insertBefore(msEq(card._msPl !== false), card.querySelector(':scope > .pf-go'));
}
// het muzieknootje (gesprekken, calls, streams)
function skinCm(el, uid) {
  if (!FX_READY) return;
  msVars(el, msClean(PROF[uid]?.cosmetics?.music_skin?.data));
}
// voorbeeld in de shop: een kaartje zoals op je profiel, en het nootje
function msMini(data, big) {
  const card = h('div', { class: 'pf-track ms-demo' },
    h('div', { class: 'pf-art ph', text: '♪' }),
    h('div', { class: 'pf-track-t' }, h('b', { text: 'Titel van het nummer' }), h('small', { text: 'Artiest' }),
      h('div', { class: 'pf-prog' }, h('div', { class: 'pf-bar' }, h('i', { style: 'width:38%' })), h('div', { class: 'pf-times' }, h('span', { text: '1:24' }), h('span', { text: '3:41' })))),
    h('span', { class: 'pf-go', 'aria-hidden': 'true', text: '⋯' }));
  skinTrack(card, null, { pl: true }, data || null);
  const note = h('span', { class: 'cm inl', text: '♪' });
  msVars(note, msClean(data));
  const el = h('div', { class: 'ms-mini' + (big ? ' big' : '') }, card, h('div', { class: 'ms-mini-row' }, h('small', { text: 'In gesprekken en streams' }), note));
  if (!msClean(data)) el.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige skin-data' }));
  return el;
}
/* ---------- stap 15: sidebar-animaties ----------
   Effect-data: { type (gloed|glinster|verloop|golf), kleur, kleur2 (mag weg), snelheid (1-10 s) }
   Staat (door de server gezet) in users.cosmetics.sidebar_anim. Het effect zit op de ACHTERGROND van jouw chat in de chatlijst van anderen,
   en op je eigen kaart linksboven (zodat je zelf ziet wat anderen zien). Het ligt als doorzichtige laag (::after) over de gewone achtergrond,
   dus "geselecteerd" en hover blijven zichtbaar, en naam en laatste bericht blijven leesbaar (anders past de app de tekstkleur aan).
   Licht voor prestaties en batterij: alleen CSS. Een animatie loopt één keer als de chat voor het eerst verschijnt (SA_SEEN) en daarna alleen
   terwijl iemand er met de muis op staat (of hem met het toetsenbord kiest). Bij "minder beweging" en in de prestatiemodus staat het stil. */
const SA_TYPES = ['gloed', 'glinster', 'verloop', 'golf'];
const SA_MEMO = new WeakMap();
const SA_SEEN = new Map();   // sleutel -> wanneer het effect voor het eerst verscheen
function saClean(d) {
  if (!d || typeof d !== 'object') return null;
  if (SA_MEMO.has(d)) return SA_MEMO.get(d);
  const c1 = fxHex(d.kleur, '');
  const r = c1 && SA_TYPES.includes(d.type) ? { type: d.type, c1, c2: fxHex(d.kleur2, ''), speed: fxNum(d.snelheid, 1, 10, 3), art: artClean(d.art), ty: tyClean(d, c1, 'sidebar_anim') } : null;
  SA_MEMO.set(d, r);
  return r;
}
const SA_VARS = ['--sa1', '--sa2', '--sa-hi', '--sa-ln', '--sat', '--sa-d', '--text', '--muted'];
// a = schone data (of null = gewone achtergrond); key = voor wie de "eerste keer"-animatie geldt
function saApply(el, a, key) {
  el.classList.remove('sa', ...SA_TYPES.map(t => 'sa-' + t), 'sa-in');
  for (const k of SA_VARS) el.style.removeProperty(k);
  artSet(el, 'sa', a?.art || null);
  tyApply(el, a?.ty);   // pb152: lettertype en tekst-effect van je naam
  if (!a) return;
  const base = cbBase(), light = fxLum(base) > .4, al = light ? .2 : .26;
  const c2 = a.c2 || fxMix(a.c1, light ? '#000000' : '#ffffff', .35);
  const rgba = (c, x) => `rgb(${fxRgbStr(c)} / ${x})`;
  const st = el.style;
  st.setProperty('--sa1', rgba(a.c1, al)); st.setProperty('--sa2', rgba(c2, al));
  st.setProperty('--sa-hi', rgba(a.type === 'glinster' && a.c2 ? a.c2 : '#ffffff', light ? .55 : .3));
  st.setProperty('--sa-ln', rgba(a.c1, light ? .5 : .55)); st.setProperty('--sat', a.speed + 's');
  // tekst leesbaar houden op de gekleurde achtergrond
  const bgs = [fxMix(base, a.c1, al), fxMix(base, c2, al)], text = cbText() || (light ? FX_DARK : FX_LIGHT);
  if (Math.min(...bgs.map(b => fxContrast(text, b))) < 4.5) st.setProperty('--text', fxReadable(text, bgs));
  const tx = el.style.getPropertyValue('--text') || text, mu = fxHex(getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(), '');
  if (!mu || Math.min(...bgs.map(b => fxContrast(mu, b))) < 4.5) st.setProperty('--muted', fxEnsure(fxMix(tx, fxMix(bgs[0], bgs[1], .5), .4), bgs, 4.5, tx));
  el.classList.add('sa', 'sa-' + a.type);
  if (!key) return;
  // de chatlijst wordt vaak opnieuw getekend: een nieuwe chat loopt verder waar de eerste-keer-animatie was, en daarna nooit meer vanzelf
  const t0 = SA_SEEN.get(key) ?? Date.now(), gone = Date.now() - t0;
  SA_SEEN.set(key, t0);
  if (gone >= a.speed * 1000) return;
  st.setProperty('--sa-d', -gone + 'ms');
  el.classList.add('sa-in');
  const done = (e) => { if (!String(e.animationName).startsWith('sa-')) return; el.classList.remove('sa-in'); el.removeEventListener('animationend', done); };   // (niet die van de chat zelf)
  el.addEventListener('animationend', done);
}
// de chat van gebruiker `uid` in de chatlijst, of je eigen kaart linksboven
function saItem(el, uid) {
  if (!FX_READY) return;
  el.dataset.sa = uid;
  saApply(el, saClean(PROF[uid]?.cosmetics?.sidebar_anim?.data), (el.classList.contains('me') ? 'me:' : '') + uid);
}
// voorbeeld in de shop: een stukje chatlijst met jouw chat (beweegt als je de muis op het voorbeeld zet)
function saMini(data, big) {
  const a = saClean(data), name = S.profile?.username || 'Jij', me = S.me?.uid || 'x';
  const row = (n, uid, txt, on) => { const r = h('div', { class: 'sa-row' + (on ? ' on' : '') }, avatar(uid, n, big ? 34 : 24, uid === me, true), h('span', { class: 'item-text' }, h('b', { text: n }), h('small', { text: txt }))); if (on) saApply(r, a, null); return r; };
  const el = h('div', { class: 'sa-mini' + (big ? ' big' : '') }, row('anna', 'sa-a', 'Hoi!', false), row(name, me, 'Zo zien anderen jouw chat', true), row('ben', 'sa-b', 'Tot zo', false));
  if (!a) el.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige animatie-data' }));
  return el;
}

/* ---------- stap 16: Sparks-badge ----------
   Effect-data: { kleur, kleur2 (verloop, mag weg), glans (true/false) }
   Staat (door de server gezet) in users.cosmetics.sparks_badge. Wie er een draagt, krijgt een badge op zijn profiel met zijn Sparks-saldo en,
   als hij in de top 20 staat, zijn plek in het leaderboard. Die cijfers komen van de server (POST /api/sparks-badge): het saldo is anders privé.
   Alleen zichtbaar voor wie Sparks zelf ziet, en alleen als de badge aan staat (Admin -> Sparks, config/sparks.badge; standaard aan). */
const SB_MEMO = new WeakMap();
const SB_CACHE = new Map();   // uid -> { at, p }: niet bij elk profiel opnieuw vragen
const SB_TTL = 60000;
function sbClean(d) {
  if (!d || typeof d !== 'object') return null;
  if (SB_MEMO.has(d)) return SB_MEMO.get(d);
  const c1 = fxHex(d.kleur, '');
  const r = c1 ? { c1, c2: fxHex(d.kleur2, c1), shine: d.glans === true, art: artClean(d.art), ty: tyClean(d, c1, 'sparks_badge'), plek: d.plek === 'rechts' ? 'rechts' : 'links' } : null;
  SB_MEMO.set(d, r);
  return r;
}
const sbOn = () => BACKEND === 'pocketbase' && sparksVisible() && SPK.badge !== false;
const sbNum = (n) => Number(n).toLocaleString('nl-NL');
function sbFetch(uid) {
  const c = SB_CACHE.get(uid);
  if (c && Date.now() - c.at < SB_TTL) return c.p;
  const p = pbCall('/api/sparks-badge', { uid }).catch(() => null);
  SB_CACHE.set(uid, { at: Date.now(), p });
  return p;
}
// de kleuren op de badge; de tekst blijft leesbaar (de badge is een doorzichtig vlak in de kleur, net als de andere badges)
function sbStyle(el, b) {
  el.classList.toggle('sb-shine', !!b?.shine);
  const ic = el.querySelector('.bd-ic');
  artSet(ic, 'sb', b?.art || null);   // pb125: een getekend icoon in plaats van ✦
  ic?.classList.toggle('sb-art', !!b?.art);
  tyApply(el, b?.ty); el.classList.toggle('sb-ic-rechts', b?.plek === 'rechts');   // pb152
  if (!b) return;
  el.style.setProperty('--c', fxEnsure(b.c1, [cbBase()], 3, cbText() || FX_LIGHT));
  el.style.setProperty('--sb2', b.c2);
  el.style.setProperty('--sbg', `linear-gradient(120deg, rgb(${fxRgbStr(b.c1)} / .22), rgb(${fxRgbStr(b.c2)} / .22))`);
}
const sbLine = (r) => sbNum(r.balance) + (r.rank ? ' · #' + r.rank : '');
const sbTitle = (r) => r ? `${sbNum(r.balance)} Sparks · ${r.rank ? 'plek ' + r.rank + ' in het leaderboard' : 'buiten de top ' + (r.top || 20)}` : 'Sparks-badge';
function sbPanel(name, r) {
  return h('div', { class: 'who cm-menu mus-pop sb-pop', role: 'dialog', popover: 'manual', 'aria-label': 'Sparks van ' + name },
    h('div', { class: 'who-h', text: 'Sparks van ' + name }),
    h('div', { class: 'mus-stats' },
      h('div', { class: 'mus-s' }, h('b', { text: sbNum(r.balance) }), h('small', { text: 'Sparks' })),
      h('div', { class: 'mus-s' }, h('b', { text: r.rank ? '#' + r.rank : '–' }), h('small', { text: r.rank ? 'in het leaderboard' : 'buiten de top ' + (r.top || 20) }))),
    h('div', { class: 'cm-why' }, h('span', { text: 'Het leaderboard telt het huidige Sparks-saldo. Een plek tonen we alleen in de top ' + (r.top || 20) + '.' })));
}
// de badge op een profiel (badgeChips); null = geen badge
function sbBadge(uid, prof) {
  const b = sbClean(prof?.cosmetics?.sparks_badge?.data);
  if (!b || !sbOn()) return null;
  const small = h('small', { text: '…' });
  const el = h('button', { class: 'badge sb-badge', type: 'button', title: 'Sparks-badge', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', hidden: true },
    h('span', { class: 'bd-ic', text: '✦' }), h('b', { text: 'Sparks' }), small);
  sbStyle(el, b);
  let res = null;
  sbFetch(uid).then((r) => {
    if (!r || typeof r.balance !== 'number') { el.remove(); return; }   // geen badge meer, uitgezet, of een oudere server
    res = r; small.textContent = sbLine(r); el.title = sbTitle(r) + ' (klik voor details)'; el.hidden = false;
  });
  el.addEventListener('click', (e) => { e.stopPropagation(); if (res) LFM.openPanel(el, () => sbPanel(prof?.username || 'deze persoon', res)); });
  return el;
}
// voorbeeld in de shop: de badge zoals op je profiel, met voorbeeldcijfers
function sbMini(data, big) {
  const b = sbClean(data);
  const mk = (line) => { const el = h('span', { class: 'badge sb-badge' }, h('span', { class: 'bd-ic', text: '✦' }), h('b', { text: 'Sparks' }), h('small', { text: line })); sbStyle(el, b); return el; };
  const el = h('div', { class: 'sb-mini' + (big ? ' big' : '') }, mk('1.250 · #3'), mk('85'), h('small', { text: 'In de top 20 met je plek, daarbuiten alleen je saldo' }));
  if (!b) el.append(h('small', { class: 'pt-mini-bad', text: 'Geen geldige badge-data' }));
  return el;
}

/* Sjablonen en uitleg voor de effect-data per categorie (Admin -> Sparks > Shop) */
const FX_TEMPLATES = {
  profile_theme: { achtergrond: '#1b1040', achtergrond2: '#43206e', hoek: 160, accent: '#ff7ce0', tekst: '#ffffff', patroon: 'sterren', banner: '#7c5cff', banner2: '#ff62d3' },
  site_theme: { modus: 'donker', achtergrond: '#06201f', achtergrond2: '#0b3b3a', hoek: 160, paneel: '#0a1f22', tekst: '#e8fffb', accent: '#2dd4bf', accent2: '#38bdf8' },
  profile_border: { kleur: '#ffd166', kleur2: '#ff6b6b', dikte: 3, gloed: 6, animatie: 'puls', snelheid: 3 },
  chat_bubble: { kleur: '#0ea5e9', kleur2: '#6366f1', hoek: 135 },
  music_skin: { achtergrond: '#2e1065', achtergrond2: '#831843', hoek: 135, tekst: '#ffffff', accent: '#f0abfc', rand: '#f472b6', equalizer: true },
  sidebar_anim: { type: 'verloop', kleur: '#34d399', kleur2: '#a78bfa', snelheid: 4 },
  sparks_badge: { kleur: '#7c3aed', kleur2: '#ec4899', glans: true }
};
const FX_HELP = {
  profile_theme: 'achtergrond en achtergrond2 (verloop; laat achtergrond2 weg voor één kleur), hoek (0–360), accent, tekst, patroon (geen, stippen, strepen, ruit, sterren of golven), banner en banner2 (alleen als iemand geen eigen banner heeft). Kleuren als #rrggbb. Is de tekst niet goed leesbaar, dan kiest de app zelf wit of donker.',
  site_theme: 'modus (donker of licht), achtergrond en achtergrond2 (verloop achter de app; laat achtergrond2 weg voor één kleur), hoek (0–360), paneel (kleur van zijbalk, menu’s en vensters; mag weg), tekst, accent (knoppen, je eigen berichten) en accent2 (meldingen, het verloop). Kleuren als #rrggbb. De app houdt tekst en accenten altijd leesbaar: te weinig contrast wordt vanzelf bijgesteld.',
  profile_border: 'kleur en kleur2 (verloop; laat kleur2 weg voor één kleur), of kleuren: een lijst van 2 tot 6 kleuren rondom (bijv. ["#ff0000", "#00ff00", "#0000ff"]); dikte (1–6, bij een avatar van 40 px; kleine avatars krijgen naar verhouding een dunnere rand), gloed (0–12), animatie (geen, puls of draai) en snelheid (2–20 seconden per rondje). Kleuren als #rrggbb. Animatie en gloed zie je alleen bij grotere avatars, niet in de prestatiemodus en niet bij "minder beweging".',
  chat_bubble: 'kleur en kleur2 (verloop; laat kleur2 weg voor één kleur) en hoek (0–360). Kleuren als #rrggbb. De tekstkleur kiest de app zelf (wit of donker), zodat het altijd leesbaar is. Iedereen ziet jouw wolkjes in deze kleur.',
  music_skin: 'achtergrond en achtergrond2 (verloop; laat achtergrond2 weg voor één kleur), hoek (0–360), tekst, accent (voortgangsbalk, hoesje zonder plaatje, equalizer), rand en equalizer (true of false: bewegende balkjes terwijl er iets speelt). Kleuren als #rrggbb. Titel en artiest blijven altijd leesbaar: is de tekst te zwak, dan kiest de app zelf wit of donker. De equalizer staat stil bij pauze, in de prestatiemodus en bij "minder beweging".',
  sidebar_anim: 'type (gloed, glinster, verloop of golf), kleur, kleur2 (tweede kleur voor verloop en golf, of de glans van glinster; mag weg) en snelheid (1–10 seconden). Kleuren als #rrggbb. Het kleurt de achtergrond van jouw chat in de chatlijst van anderen, en je eigen kaart linksboven. De kleur ligt er doorzichtig over, zodat naam en laatste bericht leesbaar blijven. Bewegen doet het alleen even als de chat verschijnt en terwijl iemand er met de muis op staat; bij "minder beweging" en in de prestatiemodus blijft het stil.',
  sparks_badge: 'kleur en kleur2 (verloop; laat kleur2 weg voor één kleur) en glans (true of false: een glans die over de badge schuift als je er met de muis op staat). Kleuren als #rrggbb. Saldo en plek komen van de server; in de top 20 staat je plek erbij, daarbuiten alleen je saldo.'
};
// het voorbeeld van een item: bij een categorie met een effect het effect zelf, anders het plaatje of het icoon
// wat een item doet als je het uitrust (in het voorbeeld in de shop)
const FX_WHAT = {
  profile_theme: 'Uitgerust kleurt dit thema je profielkaart; iedereen die je profiel opent, ziet het.',
  site_theme: 'Uitgerust geeft dit schema de hele app deze kleuren, alleen voor jou: anderen zien hun eigen kleuren. Afleggen zet alles terug.',
  profile_border: 'Uitgerust staat deze rand om je avatar, overal waar die staat (profiel, chatlijst, berichten, servers, calls); iedereen ziet hem.',
  chat_bubble: 'Uitgerust krijgen jouw berichten in DM’s en servers deze kleur, voor jou en voor iedereen die ze leest.',
  music_skin: 'Uitgerust krijgt je muziekstatus deze look: het kaartje op je profiel, de pop-up van het muzieknootje in gesprekken, calls en streams, en het nootje zelf. Iedereen die je muziek ziet, ziet de skin.',
  sidebar_anim: 'Uitgerust krijgt de achtergrond van jouw chat in de chatlijst van anderen dit effect, en ook je eigen kaart linksboven. Het beweegt even als het verschijnt en als iemand er met de muis op staat; verder blijft het rustig.',
  sparks_badge: 'Uitgerust staat er een Sparks-badge op je profiel met je saldo en, als je in de top 20 staat, je plek in het leaderboard. Klikken toont de details.'
};
const FX_PREVIEW = { profile_theme: (it, big) => ptMini(it.data, big), site_theme: (it, big) => schMini(it.data, big), profile_border: (it, big) => bdMini(it.data, big), chat_bubble: (it, big) => cbMini(it.data, big), music_skin: (it, big) => msMini(it.data, big), sidebar_anim: (it, big) => saMini(it.data, big), sparks_badge: (it, big) => sbMini(it.data, big) };
var FX_READY = true;   // (var: paintAvatar kan al eerder bestaan dan dit blok; tot hier tekent die nog geen randen)

/* =====================  Sparks: de editor (v1.3.4 pb118)  =====================
   Sparks -> Maken: zelf een item ontwerpen, voor alle 7 categorieën, binnen wat de effecten kunnen (dezelfde velden en grenzen als de server, zie
   pb_hooks/lib/creator53.js SCHEMA). Je kiest kleuren, verlopen, patronen en animaties en ziet meteen een voorbeeld; daarna kies je naam, zeldzaamheid en prijs
   (binnen de grenzen van de categorie) en stuur je het in. Twee moderators keuren het (net als de aanvragen; bij 1-1 beslist de derde). Goedgekeurd = in de shop:
   de maker krijgt een deel van elke verkoop (standaard 25%) en betaalt zelf minder voor zijn eigen item (standaard 50%). Beide in te stellen in Admin -> Sparks > Editor.
   POST /api/shop-create (info, submit, withdraw) en POST /api/shop-review (alleen moderators: list, vote, settings). */
const CR = { data: null, err: '', loading: false, busy: false, edit: null };
const RV = { data: null, err: '', loading: false, busy: false, paint: null, notes: {} };
// de bouwstenen per categorie: [veld, soort, label, ...]; soorten: color (verplicht), color2 (mag uit), range, enum, bool, ring (1-6 kleuren rondom)
const ED_SCHEMA = {
  profile_theme: [['achtergrond', 'color', 'Achtergrond'], ['achtergrond2', 'color2', 'Tweede kleur (verloop)'], ['hoek', 'range', 'Richting van het verloop', 0, 360, 1, '°'],
    ['tekst', 'color', 'Tekst'], ['accent', 'color', 'Accent'], ['patroon', 'enum', 'Patroon', PT_PATTERNS], ['banner', 'color', 'Banner'], ['banner2', 'color2', 'Tweede bannerkleur']],
  site_theme: [['modus', 'enum', 'Modus', ['donker', 'licht']], ['achtergrond', 'color', 'Achtergrond'], ['achtergrond2', 'color2', 'Tweede kleur (verloop)'], ['hoek', 'range', 'Richting van het verloop', 0, 360, 1, '°'],
    ['paneel', 'color2', 'Panelen (zijbalk, menu’s)'], ['tekst', 'color', 'Tekst'], ['accent', 'color', 'Accent (knoppen, je berichten)'], ['accent2', 'color2', 'Tweede accent']],
  profile_border: [['kleuren', 'ring', 'Kleuren rondom'], ['dikte', 'range', 'Dikte', 1, 6, 0.5, ''], ['gloed', 'range', 'Gloed', 0, 12, 1, ''], ['animatie', 'enum', 'Animatie', BD_ANIM],
    ['snelheid', 'range', 'Snelheid (seconden per rondje)', 2, 20, 0.5, ' s']],
  chat_bubble: [['kleur', 'color', 'Kleur'], ['kleur2', 'color2', 'Tweede kleur (verloop)'], ['hoek', 'range', 'Richting van het verloop', 0, 360, 1, '°']],
  music_skin: [['achtergrond', 'color', 'Achtergrond'], ['achtergrond2', 'color2', 'Tweede kleur (verloop)'], ['hoek', 'range', 'Richting van het verloop', 0, 360, 1, '°'], ['tekst', 'color', 'Tekst'],
    ['accent', 'color', 'Accent (balk, equalizer)'], ['rand', 'color2', 'Rand'], ['equalizer', 'bool', 'Equalizer', 'Bewegende balkjes terwijl er muziek speelt']],
  sidebar_anim: [['type', 'enum', 'Effect', SA_TYPES], ['kleur', 'color', 'Kleur'], ['kleur2', 'color2', 'Tweede kleur'], ['snelheid', 'range', 'Snelheid', 1, 10, 0.5, ' s']],
  sparks_badge: [['kleur', 'color', 'Kleur'], ['kleur2', 'color2', 'Tweede kleur (verloop)'], ['glans', 'bool', 'Glans', 'Een glans die over de badge schuift als iemand er met de muis op staat']]
};
// pb152: opmaak per categorie (zelfde velden als creator53.js SCHEMA op de server)
{
  const F = ['lettertype', 'font', 'Lettertype'], X = (fx) => [['teksteffect', 'enum', 'Tekst-effect', fx], ['effectkleur', 'color2', 'Kleur van het effect']];
  const R = ['hoeken', 'range2', 'Ronde hoeken', 0, 24, 1, ' px', 12], B = [['randdikte', 'range2', 'Rand', 1, 4, 1, ' px', 1], ['randkleur', 'color2', 'Kleur van de rand']];
  const P = (cat, label) => ['plek', 'enum', label, TY_PLEK[cat]], S = ['_ty', 'sec', 'Opmaak'];
  const add = { profile_theme: [S, F, ...X(TY_FX), R, ...B, P('profile_theme', 'Plek van je avatar')], site_theme: [S, F, ['hoeken', 'range2', 'Ronde hoeken (panelen)', 0, 24, 1, ' px', 16]],
    chat_bubble: [S, F, ...X(TY_FX.filter(x => x !== 'verloop')), R, ...B], music_skin: [S, F, ...X(TY_FX), R, B[0], P('music_skin', 'Plek van de hoes')],
    sidebar_anim: [S, F, ...X(TY_FX)], sparks_badge: [S, F, ...X(TY_FX), R, ...B, P('sparks_badge', 'Plek van het icoon')] };
  for (const [c, l] of Object.entries(add)) ED_SCHEMA[c].push(...l);
  for (const c of Object.keys(ED_SCHEMA)) ED_SCHEMA[c].push(['el', 'el', 'Onderdelen']);   // pb153: elk onderdeel los opmaken
}
// pb125: waar een tekening kan komen per categorie: [veld in de effect-data, plek in ART_SLOT]
const CR_SLOTS = { profile_theme: [['art', 'pt'], ['art2', 'ban']], site_theme: [['art', 'sch']], profile_border: [['art', 'bd']], chat_bubble: [['art', 'cb']],
  music_skin: [['art', 'ms']], sidebar_anim: [['art', 'sa']], sparks_badge: [['art', 'sb']] };
// pb125: welke kleuren onder een tekening liggen (achtergrond en tweede kleur): die volgen de tekening, voor leesbare tekst
const CR_BASE = { pt: ['achtergrond', 'achtergrond2'], sch: ['achtergrond', 'achtergrond2'], cb: ['kleur', 'kleur2'], ms: ['achtergrond', 'achtergrond2'], sa: ['kleur', 'kleur2'] };
let STU = null;
const studio = () => STU || (STU = createStudio({ h, toast, ANIM: ART_ANIM, ANIM_T: ART_ANIM_T }));
const ED_STATUS = { pending: ['In behandeling', ''], approved: ['In de shop', ' ok'], rejected: ['Afgekeurd', ' bad'], withdrawn: ['Ingetrokken', ''] };
const crRand = () => '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
// het ontwerp (zoals de editor het bijhoudt) -> effect-data voor de server; de kleurenring wordt kleur/kleur2 (+ kleuren bij 3 of meer)
function crData(cat, v) {
  const out = {};
  for (const [k, t] of ED_SCHEMA[cat]) {
    if (t === 'ring') { const r = v.kleuren || []; out.kleur = r[0]; if (r[1]) out.kleur2 = r[1]; if (r.length > 2) out.kleuren = r.slice(0, 6); }
    else if (t === 'color2') { if (v[k]) out[k] = v[k]; }
    else if (t === 'font') { if (v[k] && v[k] !== 'standaard') out[k] = v[k]; }   // pb152
    else if (t === 'sec') continue;
    else if (t === 'el') { const c = elClean(cat, v.el); if (c) out.el = c; }   // pb153
    else if (v[k] !== undefined && v[k] !== '') out[k] = v[k];
  }
  for (const [k] of crSlots(cat)) {
    if (!v[k]) continue;
    if (k[0] === '@') { const id = k.slice(1); out.el = out.el || {}; out.el[id] = { ...(out.el[id] || {}), art: v[k] }; }   // pb153b: tekening op een onderdeel
    else out[k] = v[k];   // pb125: de tekening(en)
  }
  return out;
}
// effect-data (sjabloon of een eerder ontwerp) -> wat de editor bijhoudt
function crFrom(cat, d) {
  const v = {};
  for (const [k, t, , a, b] of ED_SCHEMA[cat]) {
    if (t === 'ring') v.kleuren = Array.isArray(d.kleuren) && d.kleuren.length > 2 ? d.kleuren.slice(0, 6) : [fxHex(d.kleur, '#ffd166'), ...(d.kleur2 ? [fxHex(d.kleur2, '#ff6b6b')] : [])];
    else if (t === 'color') v[k] = fxHex(d[k], '#7c5cff');
    else if (t === 'color2') v[k] = fxHex(d[k], '');
    else if (t === 'range') v[k] = fxNum(d[k], a, b, a);
    else if (t === 'range2') v[k] = typeof d[k] === 'number' ? fxNum(d[k], a, b, a) : '';   // pb152: '' = niet gekozen (standaard)
    else if (t === 'font') v[k] = TY_FONT_KEYS.includes(d[k]) ? d[k] : 'standaard';
    else if (t === 'enum') v[k] = a.includes(d[k]) ? d[k] : a[0];
    else if (t === 'bool') v[k] = d[k] === true;
    else if (t === 'el') v.el = elClean(cat, d.el) || {};   // pb153
  }
  for (const [k] of CR_SLOTS[cat] || []) { const a = artClean(d[k]); if (a && ART_URL.test(a.u)) v[k] = { ...a }; }   // pb125: een eerder geüploade tekening
  for (const [id, s] of Object.entries(v.el || {})) {   // pb153b: tekeningen op onderdelen staan in de editor los, als '@onderdeel'
    if (!s.art) continue;
    if (ART_URL.test(s.art.u)) v['@' + id] = { ...s.art };
    delete s.art; if (!Object.keys(s).length) delete v.el[id];
  }
  return v;
}
// pb125: tekeningen die nog alleen in je browser staan (blob:) uploaden; geeft de effect-data met de echte adressen terug
async function crUpload(cat, v) {
  const data = crData(cat, v);
  for (const [k] of crSlots(cat)) {
    const ek = k[0] === '@' ? k.slice(1) : '', a = ek ? data.el?.[ek]?.art : data[k];   // pb153b: ook de tekeningen op onderdelen
    if (!a || !a.u.startsWith('blob:')) continue;
    const blob = await (await fetch(a.u)).blob();
    if (blob.size > MAX_UP) throw new Error('Je tekening is te groot om te uploaden (max. 10 MB). Gebruik minder frames.');
    const url = await uploadMedia(blob, 'image/png');
    if (!ART_URL.test(url)) throw new Error('De opslag gaf geen PNG-plaatje terug. Vraag een beheerder om de upload-instelling van Cloudinary te controleren.');
    if (ek) data.el[ek].art = { ...a, u: url }; else data[k] = { ...a, u: url };
    v[k] = { ...a, u: url };   // bij een tweede poging niet opnieuw uploaden
  }
  return data;
}
async function crLoad(force) {
  if (!spaPb() || !S.me || CR.loading || (CR.data && !force)) return;
  CR.loading = true;
  try { const r = await pbCall('/api/shop-create', { action: 'info' }); if (!r?.settings) throw new Error('Onverwacht antwoord van de server.'); CR.data = r; CR.err = ''; }
  catch (e) { CR.err = e?.status === 404 ? 'De editor staat nog niet op de server (server-update nodig).' : (e?.message || 'Laden mislukt.'); }
  CR.loading = false;
}
const crCat = (id) => SHOP_CATS.find(c => c.id === id) || { id, t: id, ic: I.shop };
// pb126: de prijs die je mag kiezen = waar de grenzen van de categorie en de zeldzaamheid overlappen (anders die van de zeldzaamheid); zie lib/creator53.js rangeFor
function crRange(st, cat, rar) {
  const c = st.prices[cat] || [0, 100000], r = st.rarities?.[rar];
  if (!r) return c;
  const lo = Math.max(c[0], r.min), hi = Math.min(c[1], r.max);
  return lo <= hi ? [lo, hi] : [r.min, r.max];
}
const crArt = (cat, data, big) => shopArt({ category: cat, data, image: '', rarity: 'common' }, big);

/* ---------- pb156: de echte weergave in de editor ----------
   Alles, het voorbeeld rechtsboven, de stap Gegevens en het onderdeel op zijn tekenvlak laten het ontwerp zien zoals het echt in Infinitum staat:
   je eigen profielvenster, een echte chat, de echte zijbalk of het hele scherm. Dat gebeurt in een eigen documentje (iframe, zelfde site) met
   dezelfde CSS als de app, zodat ook regels voor de hele pagina (licht/donker, het kleurenschema) precies kloppen. De inhoud bouwt de app zelf
   (pfNodes, avatar, chatwolk, enz.); je eigen uitgeruste items blijven staan, alleen het ontwerp van deze categorie komt erover.
   Een scène heeft een vaste maat (SCENE_SIZE, profiel: de hoogte van het venster) en wordt verkleind getoond (scale). */
const SCENE_SIZE = { site_theme: [1280, 800], chat_bubble: [760, 560], sidebar_anim: [340, 520] };
const SCENE_PF = ['profile_theme', 'profile_border', 'sparks_badge', 'music_skin'];
const SCENE_ROOT = { profile_theme: '#dlg > .dlg-in', profile_border: '.pf-row > .avatar', sparks_badge: '.sb-badge', music_skin: '.pf-track',
  chat_bubble: '.bubble.cr-me', sidebar_anim: '.item.cr-me', site_theme: ':root' };
// fn() bouwen terwijl jouw profiel even het ontwerp van categorie `cat` draagt (alles gaat in één keer, dus niemand anders ziet het)
function crWith(cat, data, fn) {
  const me = S.me?.uid;
  if (!me || cat === 'site_theme') return fn();
  const made = !PROF[me], p = PROF[me] || (PROF[me] = { ...(S.profile || {}) });
  const old = p.cosmetics;
  p.cosmetics = { ...(old || {}), [cat]: { data } };
  try { return fn(); } finally { if (made) delete PROF[me]; else p.cosmetics = old; }
}
const crFriend = () => { const f = accepted()[0]; return f ? { uid: otherId(f), name: otherName(f) } : { uid: 'cr-vriend', name: 'Sam' }; };
// je profiel zoals het in een scène staat: met een voorbeeldnummer en -bio als die er niet zijn (anders kun je die onderdelen niet zien)
function crProfData() {
  const me = S.me?.uid || 'x', d = { ...(PROF[me] || S.profile || {}) };
  if (!d.username) d.username = S.profile?.username || 'Jij';
  if (!d.bio) d.bio = 'Hier staat je bio.';
  if (!LFM.activityOf?.(me, d, true)) d.activity = { k: 'music', t: 'Titel van het nummer', a: 'Artiest', at: Date.now() - 84000, d: 221000, p: 0, pl: true };
  return d;
}
function crSceneProfile(cat, data) {
  const me = S.me?.uid || 'x';
  return crWith(cat, data, () => {
    const d = crProfData(), din = h('div', { class: 'dlg-in' }, ...pfNodes(me, d, { mine: true }));
    // pb166: anderen zien bij jou Vriend toevoegen of Bericht: hier allebei als voorbeeld, zodat je ze ook kunt zien en slepen
    din.querySelector('.dlg-actions .pf-close')?.before(h('button', { class: 'btn-ok pf-friend', type: 'button', text: 'Vriend toevoegen' }), h('button', { class: 'btn-ok pf-msg', type: 'button', text: 'Bericht' }));
    const pt = ptOf(d); if (pt) applyProfileTheme(din, pt);
    if (cat === 'sparks_badge') {   // de badge zoals op je profiel (achteraan bij Badges), met voorbeeldcijfers: de echte komen van de server
      const b = sbClean(data), old = din.querySelector('.sb-badge');
      const el = b ? h('button', { class: 'badge sb-badge', type: 'button' }, h('span', { class: 'bd-ic', text: '✦' }), h('b', { text: 'Sparks' }), h('small', { text: '1.250 · #12' })) : null;
      if (el) sbStyle(el, b);
      if (old) { if (el) old.replaceWith(el); else old.remove(); }
      else if (el) { const chips = din.querySelector('.pf-badges .chips'); if (chips) chips.append(el); else din.querySelector('.pf-bio, .pf-state')?.after(h('div', { class: 'pf-sec pf-badges' }, h('h4', { text: 'Badges' }), h('div', { class: 'chips' }, el))); }
    }
    return h('dialog', { id: 'dlg', class: 'wide cr-scene-dlg', open: '' }, din);
  });
}
function crSceneItem(uid, name, last, extra) {
  return h('button', { class: 'item' + (extra || ''), type: 'button' }, h('span', { class: 'av-wrap', style: '--s:42px' }, avatar(uid, name, 42, true, true), h('i', { class: 'dot s-online' })),
    h('span', { class: 'item-text' }, h('b', { text: name }), h('small', { text: last })));
}
function crSceneSidebar(cat, data, full) {
  const me = S.me?.uid || 'x', myName = S.profile?.username || 'Jij', fr = crFriend();
  const meCard = document.querySelector('.sidebar > .me')?.cloneNode(true) || h('div', { class: 'me' }, h('span', { class: 'av-wrap', style: '--s:46px' }, avatar(me, myName, 46, true, true)), h('div', { class: 'me-text' }, h('span', { class: 'me-name', text: myName })));
  const list = h('div', { class: 'side-list', id: 'sideList' });
  if (cat === 'sidebar_anim') {   // zo zien anderen jouw chat in hun lijst (en jij je eigen kaart linksboven)
    const mine = crSceneItem(me, myName, 'Zo zien anderen jouw chat', ' cr-me');
    const a = saClean(data); saApply(mine, a); saApply(meCard, a);
    list.append(crSceneItem(fr.uid, fr.name, 'Hoi! 👋'), mine, crSceneItem('cr-b', 'Robin', 'Tot zo'));
  } else list.append(crSceneItem(fr.uid, fr.name, 'Jij: Goed! En jij?', ' active'), crSceneItem('cr-b', 'Robin', 'Tot zo'), crSceneItem('cr-c', 'Noor', 'Haha ja'));
  return h('aside', { class: 'sidebar panel' }, meCard, h('div', { class: 'flowline' }), h('h3', { class: 'side-title', text: 'Directe berichten' }), list,
    h('div', { class: 'app-ver', text: 'Infinitum' }));
}
function crSceneChat(cat, data) {
  const me = S.me?.uid || 'x', fr = crFriend();
  const t = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' }).format(new Date());
  const bub = (uid, ...kids) => { const b = h('div', { class: 'bubble' }, ...kids); b.dataset.bub = uid; crWith(cat, data, () => paintBubble(b)); return b; };
  const msg = (mine, b, first) => h('div', { class: 'msg ' + (mine ? 'mine' : 'theirs') + (first ? '' : ' grouped') },
    !mine ? h('div', { class: 'msg-av' }, first ? avatar(fr.uid, fr.name, 34, true, true) : null) : null,
    h('div', { class: 'msg-body' }, first ? h('div', { class: 'meta' }, !mine ? h('b', { text: fr.name }) : null, h('time', { text: t })) : null, h('div', { class: 'bwrap' }, b)));
  const special = bub(me, 'Kijk, mijn nieuwe chatwolk! ', h('a', { href: 'https://infinitum.chat', target: '_blank', rel: 'noopener', text: 'infinitum.chat' }), h('small', { class: 'edited', text: ' (bewerkt)' }));
  special.classList.add('cr-me');
  return h('main', { class: 'main panel', id: 'main' },
    h('div', { class: 'chat-head', id: 'chatHead' }, h('span', { class: 'av-wrap', style: '--s:42px' }, avatar(fr.uid, fr.name, 42, true, true), h('i', { class: 'dot s-online' })),
      h('div', { class: 'grow' }, h('h2', { text: fr.name }), h('small', { text: 'Online' }))),
    h('div', { class: 'msgs', id: 'msgList' }, h('div', { class: 'day', text: 'Vandaag' }),
      msg(false, bub(fr.uid, 'Hoi! Hoe gaat het? 👋'), true), msg(false, bub(fr.uid, 'Heb je mijn bericht gezien?'), false),
      msg(true, bub(me, 'Goed! En met jou?'), true), msg(true, special, false)),
    h('div', { class: 'composer' }, h('button', { class: 'icon-btn attach add-btn', type: 'button', html: I.plus || '+' }), h('button', { class: 'icon-btn attach emoji-btn', type: 'button', html: I.smile || '☺' }),
      h('div', { class: 'box' }, h('textarea', { rows: 1, placeholder: 'Bericht aan ' + fr.name, tabindex: '-1' })), h('button', { class: 'glow send', type: 'button', html: I.send || '➤' })));
}
function crSceneApp(cat, data) {
  const top = document.querySelector('.topbar')?.cloneNode(true) || h('header', { class: 'topbar panel' }, h('nav', { class: 'tabs', id: 'tabs' }, h('button', { class: 'tab active', text: "DM's" })));
  top.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'dms'));
  top.querySelectorAll('[hidden]').forEach(n => n.hidden = true);
  return h('div', { id: 'app', class: 'app', 'data-view': 'main', 'data-chat': '1' }, top, crSceneSidebar(cat, data), crSceneChat(cat, data));
}
function crScene(cat, opt = {}) {
  const [W0, H0] = SCENE_SIZE[cat] || [588, 0];
  const frame = h('iframe', { class: 'cr-scene-f', title: 'Voorbeeld', tabindex: '-1', 'aria-hidden': 'true' });
  const box = h('div', { class: 'cr-scene' + (opt.cls ? ' ' + opt.cls : '') }, frame);
  let doc = null, data = null, W = W0, H = H0 || 640, sc = 1, waits = [], loaded = null;
  frame.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><base href="' + new URL('.', location.href).href.replace(/"/g, '%22') + '"></head><body></body></html>';
  frame.addEventListener('load', () => {
    doc = frame.contentDocument;
    const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => { const n = doc.createElement('link'); n.rel = 'stylesheet'; n.href = l.href; doc.head.append(n); return new Promise(r => { n.onload = n.onerror = r; }); });
    const fix = doc.createElement('style');
    fix.textContent = 'html, body { overflow: hidden !important; } body { min-height: 0; } dialog.cr-scene-dlg { position: relative; inset: auto; margin: 24px auto; max-height: none; animation: none; overflow: visible; }'
      + ' .msgs { overflow: hidden; } *, *::before, *::after { transition: none !important; }'
      + ' .cr-scene-chat, .cr-scene-side { height: 100vh; box-sizing: border-box; padding: 12px; display: grid; } .cr-scene-chat > *, .cr-scene-side > * { min-height: 0; }'
      + (opt.only ? ' html:root, html:root body, html:root body::before, html:root body::after, #schArt { background: transparent !important; } * { visibility: hidden !important; } .stu-live-on, .stu-live-on * { visibility: visible !important; } ' : '');
    doc.head.append(fix);
    loaded = Promise.all(links).then(() => doc.fonts?.ready);
    loaded.then(() => { paint(); for (const r of waits.splice(0)) r(); });
  });
  function rootAttrs() {
    const r = doc.documentElement, m = document.documentElement;
    for (const a of [...r.attributes]) r.removeAttribute(a.name);
    for (const a of m.attributes) r.setAttribute(a.name, a.value);
    r.classList.remove('stu-open', 'fx-try');
    r.style.setProperty('--vh1', H / 100 + 'px'); r.style.setProperty('--vw1', W / 100 + 'px');
    for (const k of ['--app-h', '--ios-h']) r.style.setProperty(k, H + 'px');
    r.style.setProperty('--app-top', '0px');
    // pb181c: het documentje is alleen doorzichtig als het iframe en het document hetzelfde kleurschema hebben. 'normal' kan dat niet garanderen: op het
    // iframe volgt het de pagina (meta "dark light", dus donker als je computer donker staat), in het documentje is het licht. Dan tekent Chrome het wit.
    let cs = opt.only ? 'light' : getComputedStyle(m).colorScheme;
    if (!cs || cs === 'normal' || cs.includes(' ')) cs = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    r.style.setProperty('color-scheme', cs, 'important'); frame.style.colorScheme = cs;   // (zelfde als de pagina, anders tekent de browser het documentje ondoorzichtig)
    if (cat !== 'site_theme') return;
    for (const k of SCH_VARS) r.style.removeProperty(k);
    for (const c of [...r.classList]) if (c.startsWith('tyel-')) r.classList.remove(c);
    const t = schClean(data);
    doc.getElementById('schArt')?.remove();
    if (!t) { delete r.dataset.scheme; return; }
    for (const [k, v] of Object.entries(t.vars)) r.style.setProperty(k, v);
    r.dataset.scheme = '1'; r.dataset.theme = t.light ? 'light' : 'dark';
    if (t.el) { r.classList.add('tyel-scene'); doc.getElementById('crElCss').textContent = elCss('tyel-scene', 'site_theme', t.el, true); }
    if (t.art) { const a = h('div', { id: 'schArt', class: 'sch-art', 'aria-hidden': 'true' }); artSet(a, 'sch', t.art); doc.body.prepend(a); }
  }
  function syncCss() {   // de regels die de app zelf maakt (opmaak per onderdeel, frames van tekeningen, enz.)
    doc.head.querySelectorAll('style.cr-dyn').forEach(n => n.remove());
    for (const st of document.querySelectorAll('head > style')) { const n = doc.createElement('style'); n.className = 'cr-dyn'; n.textContent = st.textContent; doc.head.append(n); }
    const own = doc.createElement('style'); own.className = 'cr-dyn'; own.id = 'crElCss'; doc.head.append(own);
  }
  function paint() {
    if (!doc || !data) return;
    const content = SCENE_PF.includes(cat) ? crSceneProfile(cat, data) : cat === 'chat_bubble' ? h('div', { class: 'cr-scene-chat' }, crSceneChat(cat, data))
      : cat === 'sidebar_anim' ? h('div', { class: 'cr-scene-side' }, crSceneSidebar(cat, data)) : crSceneApp(cat, data);
    if (cat === 'site_theme') { const t = schClean(data); if (t?.el) elCss('tyel-scene', 'site_theme', t.el, true); }   // (maakt de keyframes van de frames aan)
    syncCss();   // pas na het bouwen: dan staan ook de nieuwe regels voor de opmaak per onderdeel erin
    doc.body.replaceChildren();
    if (!SCENE_SIZE[cat]) W = Math.max(320, Math.min(W0, innerWidth));   // profiel: op een telefoon is je profiel ook smaller, dus de echte breedte van je scherm
    rootAttrs();
    if (opt.only) for (const n of [doc.documentElement, doc.body]) n.style.setProperty('background', 'transparent', 'important');   // pb181b: nooit een dichte achtergrond over je tekening
    doc.body.append(content);
    if (!H0) { H = Math.ceil(content.getBoundingClientRect().height + 48); doc.documentElement.style.setProperty('--vh1', H / 100 + 'px'); }
    frame.style.width = W + 'px'; frame.style.height = H + 'px';
    fit();
    opt.onPaint?.(api);
  }
  function fit(s) {
    if (s) sc = s;
    else if (opt.fit) sc = opt.fit(W, H) || sc;
    frame.style.transform = `scale(${sc})`;
    box.style.width = W * sc + 'px'; box.style.height = H * sc + 'px';
  }
  const api = {
    el: box, frame, cat,
    render(d) { data = d; if (doc && loaded) loaded.then(() => paint()); return new Promise(r => { if (doc && loaded) loaded.then(r); else waits.push(r); }); },
    doc: () => doc, size: () => [W, H], scale: () => sc, fit,
    root: () => doc && (cat === 'site_theme' ? doc.documentElement : doc.querySelector(SCENE_ROOT[cat])),
    targets() { const r = api.root(); return r ? elTargets(r, cat, true) : []; },
    // van een punt op het scherm naar het element in de scène
    at(x, y) { const fr = frame.getBoundingClientRect(); return doc?.elementFromPoint((x - fr.left) / sc, (y - fr.top) / sc) || null; },
    rect(n) { const fr = frame.getBoundingClientRect(), r = n.getBoundingClientRect(); return { left: fr.left + r.left * sc, top: fr.top + r.top * sc, width: r.width * sc, height: r.height * sc }; }
  };
  return api;
}
// de echte maat (CSS-pixels) van onderdeel `id` in de scène, of null
async function crMeasure(cat, data, id) {
  const sc = crScene(cat), probe = h('div', { class: 'cr-scene-probe', 'aria-hidden': 'true' }, sc.el);
  document.body.append(probe);
  try {
    await Promise.race([sc.render(data), new Promise(r => setTimeout(r, 4000))]);
    const t = sc.targets().find(([i]) => i === id)?.[1];
    if (!t) return null;
    for (const x of ['translate', 'scale', 'rotate']) t.style.setProperty(x, 'none', 'important');
    const r = t.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2 ? [Math.round(r.width), Math.round(r.height)] : null;
  } finally { probe.remove(); }
}
// een scène die zich aanpast aan de breedte van waar hij staat (voorbeeld rechtsboven, stap Gegevens)
function crSceneFit(cat, maxH) {
  const sc = crScene(cat, { cls: 'fit', fit: (W, H) => { const pw = sc.el.parentElement?.clientWidth || 260; return Math.min(1, pw / W, maxH ? maxH / H : 9); } });
  new ResizeObserver(() => sc.fit()).observe(sc.el);
  return sc;
}
/* pb126: concepten. Je ontwerp wordt in deze browser bewaard (IndexedDB), met de lagen en frames uit de tekenstudio: na elke wijziging (na 1,5 s rust),
   bij Klaar in de studio en elke paar seconden terwijl je tekent. Op de pagina Maken staan ze onder Concepten (Verder of Verwijderen); maximaal DRAFT_MAX,
   de oudste valt eraf. Na insturen verdwijnt het concept. Alleen in je eigen browser: niets gaat naar de server. */
const DRAFT_MAX = 10;
let draftDbP = null;
const draftDb = () => draftDbP || (draftDbP = new Promise((res, rej) => {
  const r = indexedDB.open('inf-drafts', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('d', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => { draftDbP = null; rej(r.error); };
}));
async function draftTx(mode, fn) {
  const db = await draftDb();
  return new Promise((res, rej) => { const t = db.transaction('d', mode), q = fn(t.objectStore('d')); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error || new Error('Opslaan in je browser lukte niet.')); });
}
async function draftList() {
  const me = S.me?.uid || '';
  try { return ((await draftTx('readonly', s => s.getAll())) || []).filter(d => d.uid === me).sort((a, b) => b.at - a.at); } catch { return []; }
}
const draftDel = (id) => draftTx('readwrite', s => s.delete(id)).catch(() => {});
// E = CR.edit; over = { veld: project } (een project dat nog open staat in de studio)
async function draftSave(E, over) {
  if (!E?.cat || !S.me?.uid) return;
  if (!E.did) E.did = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const proj = { ...(E.proj || {}), ...(over || {}) }, sp = {}, v = {}, arts = {};
  for (const [k, x] of Object.entries(E.v || {})) {
    if (x && typeof x === 'object' && !Array.isArray(x) && x.u) {
      if (x.u.startsWith('blob:')) { try { arts[k] = { ...x, u: await (await fetch(x.u)).blob() }; } catch {} }
      else v[k] = x;
    } else v[k] = x;
  }
  for (const [k, P] of Object.entries(proj)) if (P) { try { sp[k] = await studio().serialize(P); } catch {} }
  const rec = { id: E.did, uid: S.me.uid, at: Date.now(), cat: E.cat, name: E.name || '', description: E.description || '', rarity: E.rarity, tier: E.tier, price: E.price, v, arts, proj: sp };
  try {
    await draftTx('readwrite', s => s.put(rec));
    const all = await draftList();
    for (const d of all.slice(DRAFT_MAX)) await draftDel(d.id);
    CR.drafts = null;
  } catch { /* geen opslag in deze browser (bijv. privé venster): dan geen concepten */ }
}
// een concept weer openen in de editor
async function draftOpen(d) {
  const v = { ...d.v }, proj = {};
  for (const [k, o] of Object.entries(d.proj || {})) { try { proj[k] = await studio().deserialize(o); } catch {} }
  for (const k of new Set([...Object.keys(d.arts || {}), ...Object.keys(proj)])) {
    let a = null;
    if (proj[k]) { try { a = await studio().artFrom(proj[k]); } catch {} }   // het plaatje opnieuw maken uit de lagen (ook wat je nog niet op Klaar had gezet)
    if (!a && d.arts?.[k]) a = { ...d.arts[k], u: URL.createObjectURL(d.arts[k].u) };
    if (a) v[k] = a;
  }
  return { cat: d.cat, v, proj, name: d.name, description: d.description, rarity: d.rarity, tier: d.tier, price: d.price, did: d.id };
}
function buildCreate() {
  const box = h('div', { class: 'qst cr' });
  const paint = () => {
    if (!box.isConnected && box.dataset.on) return;
    box.dataset.on = '1';
    if (!spaPb()) return box.replaceChildren(h('p', { class: 'hint', text: 'De editor werkt alleen met PocketBase. Open Infinitum zonder ?backend=firestore.' }));
    const d = CR.data;
    if (!d) return box.replaceChildren(h('p', { class: 'hint', text: CR.err || 'Laden…' }));
    const st = d.settings, pending = d.subs.filter(s => s.status === 'pending').length, full = pending >= d.pendingMax;
    // pb126: de concepten (worden apart geladen uit je browser)
    if (!CR.drafts && !CR.draftsLoading) { CR.draftsLoading = true; draftList().then(l => { CR.drafts = l; CR.draftsLoading = false; if (box.isConnected) paint(); }); }
    (CR.draftUrls || []).forEach(u => URL.revokeObjectURL(u)); CR.draftUrls = [];
    const draftCard = (dr) => {
      const data = crData(dr.cat, dr.v);
      for (const [k, a] of Object.entries(dr.arts || {})) { const u = URL.createObjectURL(a.u); CR.draftUrls.push(u); data[k] = { ...a, u }; }
      return h('div', { class: 'panel shop-card cr-sub cr-draft rar-' + (dr.rarity || 'common') },
        crArt(dr.cat, data),
        h('b', { class: 'qst-t', text: dr.name || 'Naamloos' }),
        h('small', { class: 'shop-cat', text: crCat(dr.cat).t + ' · bewaard ' + new Date(dr.at).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }),
        h('div', { class: 'cl-act' },
          h('button', { class: 'glow sm', type: 'button', text: 'Verder', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; const E = await draftOpen(dr); b.disabled = false; crStudio(E, paint); } }),
          h('button', { class: 'ghost sm', type: 'button', text: 'Verwijderen', onclick: async () => { if (!confirm('Dit concept verwijderen?')) return; await draftDel(dr.id); CR.drafts = null; paint(); } })));
    };
    const drafts = CR.drafts || [];
    const subCard = (s) => {
      const [lbl, cls] = ED_STATUS[s.status] || [s.status, ''];
      const votes = s.status === 'pending' ? (s.yes + s.no ? 'Bekeken door ' + (s.yes + s.no) + ' moderator' + (s.yes + s.no === 1 ? '' : 's') : 'Nog niet bekeken') : '';
      return h('div', { class: 'panel shop-card cr-sub rar-' + s.rarity },
        crArt(s.category, s.data),
        h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(s.rarity), tierTag(s.tier)), h('span', { class: 'lg-chip' + cls, text: lbl })),
        h('b', { class: 'qst-t', text: s.name }),
        h('small', { class: 'shop-cat', text: crCat(s.category).t + ' · ' + shopPrice(s.price) + (votes ? ' · ' + votes : '') }),
        s.status === 'rejected' && s.note ? h('p', { class: 'cr-why', text: 'Reden: ' + s.note }) : null,
        h('div', { class: 'cl-act' },
          s.status === 'pending' ? h('button', { class: 'ghost sm', type: 'button', text: 'Intrekken', disabled: CR.busy, onclick: () => crAct({ action: 'withdraw', id: s.id }, 'Ontwerp ingetrokken.', paint) }) : null,
          s.status === 'rejected' || s.status === 'withdrawn' ? h('button', { class: 'ghost sm', type: 'button', text: 'Opnieuw bewerken', disabled: full,
            onclick: () => crStudio({ cat: s.category, v: crFrom(s.category, s.data), proj: {}, name: s.name, description: s.description, rarity: s.rarity, tier: s.tier, price: s.price }, paint) }) : null));
    };
    const itemCard = (it) => h('div', { class: 'panel shop-card rar-' + it.rarity + (it.active ? '' : ' off') },
      crArt(it.category, it.data),
      h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(it.rarity), tierTag(it.tier)), h('span', { class: 'qst-rw', text: shopPrice(it.price) })),
      h('b', { class: 'qst-t', text: it.name }),
      h('small', { class: 'shop-cat', text: nlNum(it.sold) + ' keer verkocht · ' + spaSparks(it.earned) + ' verdiend' + (it.active ? '' : ' · staat uit') }));
    box.replaceChildren(...[
      h('div', { class: 'qst-sum' }, h('span', {}, 'Jij krijgt ', h('b', { text: st.royalty + '%' }), ' van elke verkoop'), h('span', {}, 'Je eigen items: ', h('b', { text: st.discount + '% korting' }))),
      h('div', { class: 'panel cr-intro' },
        h('p', { text: 'Ontwerp je eigen item: een profielthema, kleurenschema, rand, chatwolk, muziekskin, sidebar-animatie of Sparks-badge. Teken het helemaal zelf in de tekenstudio (met lagen, je eigen afbeeldingen en animaties), of kies kleuren en effecten. Je ziet meteen hoe het eruitziet en bepaalt zelf de prijs. Twee moderators kijken ernaar; keuren ze het goed, dan komt het in de shop en verdien je Sparks als iemand het koopt.' }),
        h('div', { class: 'spa-acts' }, h('button', { class: 'glow sm', type: 'button', text: 'Nieuw ontwerp', disabled: full, onclick: () => crStudio(null, paint) }),
          full ? h('small', { class: 'hint', text: 'Je hebt al ' + d.pendingMax + ' ontwerpen in behandeling. Wacht tot die beoordeeld zijn.' }) : null)),
      drafts.length ? h('h3', { class: 'qst-h', text: 'Concepten' }) : null,
      drafts.length ? h('p', { class: 'hint cr-draft-hint', text: 'Je ontwerpen die je nog niet hebt ingestuurd. Ze staan alleen in deze browser.' }) : null,
      drafts.length ? h('div', { class: 'shop-grid' }, ...drafts.map(draftCard)) : null,
      d.items.length ? h('h3', { class: 'qst-h', text: 'Jouw items in de shop' }) : null,
      d.items.length ? h('div', { class: 'shop-grid' }, ...d.items.map(itemCard)) : null,
      d.subs.length ? h('h3', { class: 'qst-h', text: 'Jouw ontwerpen' }) : null,
      d.subs.length ? h('div', { class: 'shop-grid' }, ...d.subs.map(subCard)) : null].filter(Boolean));
  };
  paint();
  if (!CR.data) crLoad().then(() => { if (box.isConnected) paint(); });
  return box;
}
async function crAct(body, msg, paint) {
  if (CR.busy) return false;
  CR.busy = true; paint();
  let ok = false;
  try { const r = await pbCall('/api/shop-create', body); if (!r?.settings) throw new Error('Onverwacht antwoord van de server.'); CR.data = r; ok = true; if (msg) toast(msg); }
  catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  CR.busy = false; paint();
  return ok;
}
/* pb151: de editor is één scherm met de tekenstudio erin. Nieuw ontwerp opent de studio met de vraag wat je wilt maken; bovenaan staan de stappen
   1 Ontwerpen (tekenen en rechts de kleuren en effecten), 2 Gegevens (naam, omschrijving, zeldzaamheid, prijs) en 3 Insturen. Een profielthema heeft twee
   tekeningen (achtergrond en banner): de wisselknop bovenaan kiest welke je tekent; het voorbeeld toont ze samen. Onder het tekenvlak liggen de kleuren van het item. */
const CR_UNDER = { pt: ['achtergrond', 'achtergrond2'], ban: ['banner', 'banner2'], sch: ['achtergrond', 'achtergrond2'], cb: ['kleur', 'kleur2'],
  ms: ['achtergrond', 'achtergrond2'], sa: ['kleur', 'kleur2'], sb: ['kleur', 'kleur2'] };
const CR_SLOT_T = { pt: 'Achtergrond', ban: 'Banner', sch: 'Achtergrond', bd: 'Rand', cb: 'Wolkje', ms: 'Kaart', sa: 'Je chat', sb: 'Icoon' };
// pb153b: alle tekenvlakken van een categorie: die van het item zelf (CR_SLOTS) en één per onderdeel (veld '@onderdeel' in het ontwerp)
const crSlots = (cat) => [...(CR_SLOTS[cat] || []), ...Object.keys(EL_ART[cat] || {}).map(id => ['@' + id, elSlot(cat, id)])];
function crUnder(slot, v) {
  const es = ART_SLOT[slot]?.el;   // pb153b: onder een onderdeel ligt zijn eigen achtergrond (als je die koos)
  if (es) { const s = v.el?.[es] || {}; return s.bg ? (s.bg2 ? `linear-gradient(135deg, ${s.bg}, ${s.bg2})` : s.bg) : ''; }
  if (slot === 'bd') { const me = S.me?.uid || 'x', pic = safeImg(PROF[me]?.avatar); return pic ? `center / cover no-repeat url("${pic}")` : gradFor(me); }
  const u = CR_UNDER[slot], a = u && v[u[0]];
  if (!a) return '';
  return v[u[1]] ? `linear-gradient(${typeof v.hoek === 'number' && slot !== 'ban' ? v.hoek : 135}deg, ${a}, ${v[u[1]]})` : a;
}
function crNew(cat, tpl) {
  const st = CR.data.settings;
  const rar0 = CR.data.rarities[0] || 'common';
  return { cat, v: crFrom(cat, crTplData(cat, tpl)), proj: {}, name: '', description: '', rarity: rar0, price: crRange(st, cat, rar0)[0] };
}
/* pb152: sjablonen om mee te beginnen. d = kleuren en opmaak (over FX_TEMPLATES heen), o = onderdelen per tekening-veld (zie CR_SLOTS):
   [soort, eigenschappen] zoals studio().addObj ze kent, met x/y/w/h als deel van het vlak (rel); font = naam uit studio().FONTS; anim/as = animatie van het onderdeel */
const CR_TPL = {
  profile_theme: [
    { t: 'Sterrennacht', d: { achtergrond: '#0b1030', achtergrond2: '#2a1458', hoek: 170, tekst: '#ffffff', accent: '#ffd166', patroon: 'sterren', banner: '#1e1b4b', banner2: '#7c3aed', lettertype: 'serif', teksteffect: 'gloed', effectkleur: '#a78bfa', hoeken: 22, plek: 'midden' },
      o: { art: [['vorm', { vorm: 'maan', x: .6, y: .05, w: .3, sq: true, f1: '#fde68a', fx: 'gloed', fxc: '#fde68a', anim: 'zweven', as: 6 }], ['vorm', { vorm: 'vonk', x: .1, y: .2, w: .1, sq: true, f1: '#ffffff', anim: 'knipperen', as: 2 }],
        ['vorm', { vorm: 'vonk', x: .8, y: .56, w: .07, sq: true, f1: '#c4b5fd', anim: 'knipperen', as: 3 }]],
        art2: [['vorm', { vorm: 'vonk', x: .08, y: .3, w: .06, sq: true, f1: '#ffffff', anim: 'knipperen', as: 2 }], ['vorm', { vorm: 'vonk', x: .85, y: .5, w: .05, sq: true, f1: '#fde68a', anim: 'knipperen', as: 3 }]] } },
    { t: 'Zonsondergang', d: { achtergrond: '#f97316', achtergrond2: '#7c3aed', hoek: 180, tekst: '#ffffff', accent: '#fde047', patroon: 'geen', banner: '#fb923c', banner2: '#db2777', lettertype: 'rond', teksteffect: 'schaduw', effectkleur: '#7c2d12', hoeken: 18 },
      o: { art: [['vorm', { vorm: 'oval', x: .25, y: .58, w: .5, sq: true, f1: '#fde047', f2: '#fb923c', fa: 90, fx: 'gloed', fxc: '#fb923c', anim: 'puls', as: 5 }], ['vorm', { vorm: 'rect', x: 0, y: .8, w: 1, h: .2, f1: '#6d28d9', f2: '#1e1b4b', fa: 90 }]],
        art2: [['vak', { soort: 'tekst', txt: 'Je motto', x: .05, y: .3, w: .55, h: .4 }], ['vak', { soort: 'beeld', x: .76, y: .2, s: .6 }]] } },   // pb152b: vakken om zelf in te vullen
    { t: 'Neon', d: { achtergrond: '#05010f', achtergrond2: '#0f172a', hoek: 160, tekst: '#e0f2fe', accent: '#22d3ee', patroon: 'ruit', banner: '#0891b2', banner2: '#db2777', lettertype: 'mono', teksteffect: 'omlijning', effectkleur: '#db2777', hoeken: 6, randdikte: 2, randkleur: '#22d3ee', plek: 'rechts' },
      o: { art: [['vorm', { vorm: 'bliksem', x: .6, y: .06, w: .3, sq: 1.4, f1: '#22d3ee', fx: 'gloed', fxc: '#22d3ee', anim: 'knipperen', as: 2 }]],
        art2: [['tekst', { txt: 'GG', x: .06, y: .3, h: .4, font: 'Dik', f1: '#ffffff', fx: 'gloed', fxc: '#db2777', anim: 'puls', as: 3 }]] } }],
  site_theme: [
    { t: 'Oceaan', d: { modus: 'donker', achtergrond: '#03141f', achtergrond2: '#0b3550', hoek: 160, paneel: '#062433', tekst: '#e0f7ff', accent: '#38bdf8', accent2: '#2dd4bf', lettertype: 'rond', hoeken: 20 },
      o: { art: [['vorm', { vorm: 'oval', x: .9, y: .8, w: .05, sq: true, f1: '#38bdf8', anim: 'zweven', as: 6 }], ['vorm', { vorm: 'oval', x: .94, y: .72, w: .025, sq: true, f1: '#2dd4bf', anim: 'zweven', as: 4 }]] } },
    { t: 'Bos (licht)', d: { modus: 'licht', achtergrond: '#ecfdf5', achtergrond2: '#d1fae5', hoek: 160, paneel: '#ffffff', tekst: '#064e3b', accent: '#059669', accent2: '#65a30d', lettertype: 'serif', hoeken: 10 } },
    { t: 'Terminal', d: { modus: 'donker', achtergrond: '#000000', achtergrond2: '#031a09', hoek: 180, paneel: '#020d05', tekst: '#bbf7d0', accent: '#22c55e', accent2: '#a3e635', lettertype: 'mono', hoeken: 2 } }],
  profile_border: [
    { t: 'Goud', d: { kleuren: ['#fde68a', '#f59e0b', '#b45309'], dikte: 3, gloed: 6, animatie: 'puls', snelheid: 3 } },
    { t: 'Regenboog', d: { kleuren: ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'], dikte: 3.5, gloed: 4, animatie: 'draai', snelheid: 4 } },
    { t: 'IJs', d: { kleuren: ['#e0f2fe', '#7dd3fc', '#818cf8'], dikte: 2.5, gloed: 8, animatie: 'geen', snelheid: 4 } }],
  chat_bubble: [
    { t: 'Snoep', d: { kleur: '#f472b6', kleur2: '#a78bfa', hoek: 120, lettertype: 'rond', hoeken: 22 }, o: { art: [['vak', { soort: 'beeld', x: .86, y: .14, s: .5 }]] } },
    { t: 'Nacht', d: { kleur: '#1e1b4b', kleur2: '#312e81', hoek: 135, lettertype: 'serif', teksteffect: 'gloed', effectkleur: '#818cf8', hoeken: 16, randdikte: 1, randkleur: '#818cf8' },
      o: { art: [['vorm', { vorm: 'vonk', x: .9, y: .1, w: .06, sq: true, f1: '#ffffff', anim: 'knipperen', as: 2 }], ['vorm', { vorm: 'vonk', x: .04, y: .66, w: .04, sq: true, f1: '#c7d2fe', anim: 'knipperen', as: 3 }]] } },
    { t: 'Terminal', d: { kleur: '#022c22', kleur2: '#064e3b', hoek: 180, lettertype: 'mono', hoeken: 4, randdikte: 1, randkleur: '#34d399' } }],
  music_skin: [
    { t: 'Vinyl', d: { achtergrond: '#111827', achtergrond2: '#1f2937', hoek: 135, tekst: '#f9fafb', accent: '#f43f5e', rand: '#f43f5e', equalizer: true, lettertype: 'dik', hoeken: 18 },
      o: { art: [['sticker', { emoji: '🎵', x: .86, y: .2, w: .09, sq: true, anim: 'zweven', as: 3 }]] } },
    { t: 'Zomer', d: { achtergrond: '#fde68a', achtergrond2: '#fb923c', hoek: 135, tekst: '#431407', accent: '#c2410c', rand: '#c2410c', equalizer: true, lettertype: 'rond', teksteffect: 'schaduw', effectkleur: '#fef3c7', hoeken: 24, plek: 'rechts' },
      o: { art: [['vorm', { vorm: 'oval', x: .02, y: -.3, w: .2, sq: true, f1: '#fef08a', fx: 'gloed', fxc: '#fde047', anim: 'puls', as: 4 }]] } },
    { t: 'Neon', d: { achtergrond: '#0f0326', achtergrond2: '#3b0764', hoek: 135, tekst: '#fdf4ff', accent: '#e879f9', rand: '#e879f9', equalizer: true, lettertype: 'mono', teksteffect: 'gloed', effectkleur: '#e879f9', hoeken: 8, randdikte: 2 } }],
  sidebar_anim: [
    { t: 'Goudglinster', d: { type: 'glinster', kleur: '#f59e0b', kleur2: '#fde68a', snelheid: 3, lettertype: 'serif', teksteffect: 'gloed', effectkleur: '#fbbf24' } },
    { t: 'Golf', d: { type: 'golf', kleur: '#06b6d4', kleur2: '#3b82f6', snelheid: 4, lettertype: 'rond' }, o: { art: [['vak', { soort: 'beeld', x: .86, y: .2, s: .6 }]] } },
    { t: 'Vuur', d: { type: 'verloop', kleur: '#ef4444', kleur2: '#f97316', snelheid: 3, lettertype: 'dik', teksteffect: 'schaduw', effectkleur: '#7f1d1d' },
      o: { art: [['vorm', { vorm: 'vlam', x: .9, y: .15, w: .07, sq: 1.3, f1: '#facc15', f2: '#f97316', fa: 90, anim: 'puls', as: 2 }]] } }],
  sparks_badge: [
    { t: 'Kristal', d: { kleur: '#06b6d4', kleur2: '#a855f7', glans: true, lettertype: 'mono', hoeken: 6, randdikte: 1, randkleur: '#67e8f9' },
      o: { art: [['vorm', { vorm: 'diamant', x: .08, y: .12, w: .84, sq: .8, f1: '#67e8f9', f2: '#a855f7', fa: 135, anim: 'glans', as: 3 }]] } },
    { t: 'Vuur', d: { kleur: '#f97316', kleur2: '#ef4444', glans: false, lettertype: 'dik', teksteffect: 'schaduw', effectkleur: '#450a0a', plek: 'rechts' },
      o: { art: [['vorm', { vorm: 'vlam', x: .14, y: .06, w: .72, sq: 1.2, f1: '#facc15', f2: '#ef4444', fa: 90, anim: 'puls', as: 2 }]] } },
    { t: 'Hartje', d: { kleur: '#ec4899', kleur2: '#f472b6', glans: true, lettertype: 'rond', hoeken: 24 },
      o: { art: [['vorm', { vorm: 'hart', x: .08, y: .1, w: .84, sq: .84, f1: '#f472b6', f2: '#be185d', fa: 135, anim: 'puls', as: 2 }]] } }]
};
// de effect-data van een sjabloon (geen sjabloon = de standaardkleuren)
const crTplData = (cat, tpl) => ({ ...Object.fromEntries(Object.entries(FX_TEMPLATES[cat] || {}).filter(([k]) => k !== '_test')), ...(tpl?.d || {}) });
// de tekeningen van een sjabloon als studio-projecten: { veld: project }
function crTplProj(cat, tpl, still) {   // still: zonder animaties (snel, voor het voorbeeld in de keuzelijst)
  const out = {}, F = studio().FONTS;
  for (const [k, slot] of CR_SLOTS[cat] || []) {
    const list = tpl?.o?.[k]; if (!list?.length) continue;
    const S2 = ART_SLOT[slot], P = studio().newProject(S2.w, S2.h, S2.px);
    for (const [t, d0] of list) { const d = { rel: true, ...d0 }; if (d.font) d.font = (F.find(f => f[0] === d.font) || F[0])[1]; if (still) delete d.anim; studio().addObj(P, t, d); }
    out[k] = P;
  }
  return out;
}
// een nieuw ontwerp vanuit een sjabloon (of leeg): de onderdelen staan meteen in de studio
function crFromTpl(cat, tpl) {
  const E = crNew(cat, tpl);
  E.proj = crTplProj(cat, tpl);
  return E;
}
/* pb152b: stijl-knoppen. Een stijl is een palet (zoals studio().smartPalette het maakt: bg1/bg2 achtergrond, c1/c2 kleuren, accent, text, fx effectkleur, dark)
   met een lettertype (font), tekst-effect (tfx) en ronde hoeken (r). crApplyPal zet het op de velden die de categorie heeft; crRestyler maakt de onderdelen passend. */
const CR_STYLES = [
  { t: 'Neon', dark: true, bg1: '#05010f', bg2: '#1a0b2e', c1: '#22d3ee', c2: '#f0abfc', accent: '#22d3ee', text: '#e0f2fe', fx: '#db2777', font: 'mono', tfx: 'gloed', r: 6 },
  { t: 'Pastel', dark: false, bg1: '#fdf2f8', bg2: '#e0e7ff', c1: '#f9a8d4', c2: '#a5b4fc', accent: '#a855f7', text: '#4c1d95', fx: '#fbcfe8', font: 'rond', tfx: 'geen', r: 22 },
  { t: 'Retro', dark: false, bg1: '#fef3c7', bg2: '#fed7aa', c1: '#ea580c', c2: '#0d9488', accent: '#b45309', text: '#431407', fx: '#fdba74', font: 'dik', tfx: 'schaduw', r: 10 },
  { t: 'Goud', dark: true, bg1: '#140f05', bg2: '#3b2a08', c1: '#fbbf24', c2: '#fde68a', accent: '#f59e0b', text: '#fef3c7', fx: '#f59e0b', font: 'serif', tfx: 'gloed', r: 14 },
  { t: 'Oceaan', dark: true, bg1: '#03141f', bg2: '#0b3550', c1: '#38bdf8', c2: '#2dd4bf', accent: '#38bdf8', text: '#e0f7ff', fx: '#0369a1', font: 'rond', tfx: 'schaduw', r: 18 },
  { t: 'Natuur', dark: false, bg1: '#ecfdf5', bg2: '#d9f99d', c1: '#16a34a', c2: '#84cc16', accent: '#15803d', text: '#14532d', fx: '#bbf7d0', font: 'serif', tfx: 'geen', r: 12 },
  { t: 'Minimaal', dark: false, bg1: '#ffffff', bg2: '', c1: '#111827', c2: '#6b7280', accent: '#111827', text: '#111827', fx: '#e5e7eb', font: 'sans', tfx: 'geen', r: 4 },
  { t: 'Candy', dark: false, bg1: '#fce7f3', bg2: '#ddd6fe', c1: '#ec4899', c2: '#8b5cf6', accent: '#db2777', text: '#831843', fx: '#ffffff', font: 'rond', tfx: 'omlijning', r: 24 }
];
const crMix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
function crApplyPal(cat, v, p) {
  const sch = Object.fromEntries(ED_SCHEMA[cat].map(x => [x[0], x]));
  const set = (k, val) => { if (sch[k] && val !== undefined) v[k] = val; };
  set('modus', p.dark ? 'donker' : 'licht');
  set('achtergrond', p.bg1); set('achtergrond2', p.bg2 || ''); set('tekst', p.text); set('accent', p.accent); set('accent2', p.c2);
  set('banner', p.c1); set('banner2', p.c2); set('paneel', crMix(p.bg1, p.text, p.dark ? .07 : .03));
  set('kleur', p.c1); set('kleur2', p.c2); set('rand', p.accent);
  if (sch.kleuren) v.kleuren = [...new Set([p.c1, p.accent, p.c2])];
  if (sch.lettertype && p.font) v.lettertype = p.font;
  if (sch.teksteffect && p.tfx) { v.teksteffect = sch.teksteffect[3].includes(p.tfx) ? p.tfx : 'gloed'; v.effectkleur = v.teksteffect === 'geen' ? '' : p.fx; }
  if (sch.hoeken && typeof p.r === 'number') v.hoeken = p.r;
  if (sch.randkleur && v.randdikte !== '') v.randkleur = p.accent;
}
// de onderdelen passend maken: vormen krijgen de kleuren van het palet, tekst een leesbare kleur op wat eronder ligt en het lettertype van de stijl
function crRestyler(v, p) {
  const S = studio(), font = { sans: 'Sans', serif: 'Serif', mono: 'Mono', rond: 'Rond', hand: 'Handschrift', dik: 'Dik' }[p.font];
  const F = font && S.FONTS.find(f => f[0] === font), cols = [p.c1, p.accent, p.c2];
  return (slot) => (o, l, i) => {
    const u = CR_UNDER[slot], base = (u && v[u[0]]) || p.bg1;
    if (o.t === 'tekst') {
      o.f1 = S.contrast(p.text, base) >= 4.5 ? p.text : [p.accent, '#ffffff', '#111827'].sort((a, b) => S.contrast(b, base) - S.contrast(a, base))[0];
      o.f2 = ''; if (F) o.font = F[1];
      if (o.fx !== 'geen') o.fxc = p.fx;
    } else if (o.t === 'vorm') {
      o.f1 = cols[i % 3]; if (o.f2) o.f2 = cols[(i + 1) % 3];
      if (o.fx !== 'geen') o.fxc = o.f1;
      if (o.sw) o.sc = p.accent;
    }
  };
}
const crRow = (label, ...kids) => h('label', { class: 'cr-f' }, h('span', { class: 'cr-l', text: label }), ...kids);
// de knoppen voor de kleuren en effecten van een categorie; on() na elke wijziging
function crCtrls(E, on) {
  const colorIn = (val, cb) => { const i = h('input', { type: 'color', class: 'cr-col', value: val || '#7c5cff' }); i.addEventListener('input', () => cb(i.value)); return i; };
  // pb152b: passende kleuren naast een kleurveld: bij tekst leesbare kleuren op de achtergrond, anders kleuren die bij de rest passen
  const S = studio(), bgKey = ['achtergrond', 'kleur'].find(x => E.v[x]);
  const sugs = (k) => {
    const bg = E.v[bgKey] || '#1b1f3b', ref = k === bgKey || k === 'achtergrond2' || k === 'kleur2' ? (E.v.accent || E.v.banner || E.v.kleur2 || bg) : bg;
    const l = k === 'tekst' ? ['#ffffff', '#111827', ...S.harmony(bg)].filter(c => S.contrast(c, bg) >= 4.5) : S.harmony(ref);
    return [...new Set(l)].filter(c => c !== E.v[k]).slice(0, 4);
  };
  let rows = [];
  const fillSug = ([k, el]) => el.replaceChildren(...sugs(k).map(c => h('button', { class: 'cr-sug', type: 'button', style: 'background:' + c, title: 'Past erbij: ' + c, 'aria-label': 'Kleur ' + c,
    onclick: () => { E.v[k] = c; draw(); on(); } })));
  const sugRow = (k) => { const el = h('span', { class: 'cr-sugs', role: 'group', 'aria-label': 'Past erbij' }); rows.push([k, el]); fillSug([k, el]); return el; };
  const sugAll = () => rows.forEach(fillSug);
  const ctrl = ([k, t, label, a, b, step, unit, def]) => {
    if (t === 'color') { const i = colorIn(E.v[k], (c) => { E.v[k] = c; on(); }); i.addEventListener('change', sugAll); return crRow(label, sugRow(k), i); }
    if (t === 'color2') {
      const cb = h('input', { type: 'checkbox' }); cb.checked = !!E.v[k];
      const ci = colorIn(E.v[k] || crRand(), (c) => { E.v[k] = c; cb.checked = true; on(); });
      cb.addEventListener('change', () => { E.v[k] = cb.checked ? ci.value : ''; on(); });
      return crRow(label, h('span', { class: 'cr-opt' }, cb, ci));
    }
    if (t === 'range') {
      const out = h('output', { class: 'cr-val' }), inp = h('input', { type: 'range', class: 'vol-range', min: a, max: b, step, value: E.v[k], 'aria-label': label });
      const show = () => { out.textContent = String(+inp.value).replace('.', ',') + unit; inp.style.setProperty('--p', ((inp.value - a) / (b - a) * 100) + '%'); };
      inp.addEventListener('input', () => { E.v[k] = +inp.value; show(); on(); }); show();
      return crRow(label, inp, out);
    }
    if (t === 'sec') return h('h4', { class: 'cr-sec', text: label });   // pb152: kopje
    if (t === 'enum' || t === 'font') return crRow(label, h('div', { class: 'cr-chips' }, ...(t === 'font' ? TY_FONT_KEYS : a).map(x => h('button', { class: 'shop-chip' + (E.v[k] === x ? ' on' : ''), type: 'button', text: x[0].toUpperCase() + x.slice(1),
      style: t === 'font' && TY_FONTS[x] ? 'font-family:' + TY_FONTS[x] : null,
      onclick: (ev) => { E.v[k] = x; ev.currentTarget.parentNode.querySelectorAll('.shop-chip').forEach(c => c.classList.toggle('on', c === ev.currentTarget)); on(); } }))));
    if (t === 'range2') {   // pb152: een schuif die je eerst aanzet (uit = standaard)
      const cb = h('input', { type: 'checkbox', 'aria-label': label + ' aan' }); cb.checked = E.v[k] !== '';
      const out = h('output', { class: 'cr-val' }), inp = h('input', { type: 'range', class: 'vol-range', min: a, max: b, step, value: E.v[k] === '' ? def : E.v[k], 'aria-label': label });
      const show = () => { out.textContent = cb.checked ? inp.value + unit : 'standaard'; inp.style.setProperty('--p', ((inp.value - a) / (b - a) * 100) + '%'); inp.classList.toggle('off', !cb.checked); };
      inp.addEventListener('input', () => { cb.checked = true; E.v[k] = +inp.value; show(); on(); });
      cb.addEventListener('change', () => { E.v[k] = cb.checked ? +inp.value : ''; show(); on(); }); show();
      return crRow(label, h('span', { class: 'cr-opt rg' }, cb, inp), out);
    }
    if (t === 'bool') {
      const cb = h('input', { type: 'checkbox' }); cb.checked = !!E.v[k];
      cb.addEventListener('change', () => { E.v[k] = cb.checked; on(); });
      return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: label }), h('small', { text: a || '' })), cb, h('i'));
    }
    if (t === 'el') return crEl(E, on);   // pb153
    if (t === 'ring') {
      const list = h('div', { class: 'cr-ring' });
      const draw = () => list.replaceChildren(...E.v.kleuren.map((c, i) => h('span', { class: 'cr-ring-it' }, colorIn(c, (x) => { E.v.kleuren[i] = x; on(); }),
        E.v.kleuren.length > 1 ? h('button', { class: 'icon-btn sm', type: 'button', html: I.x, title: 'Kleur weghalen', 'aria-label': 'Kleur weghalen', onclick: () => { E.v.kleuren.splice(i, 1); draw(); on(); } }) : null)),
        E.v.kleuren.length < 6 ? h('button', { class: 'ghost sm', type: 'button', html: I.plus + '<span>Kleur</span>', onclick: () => { E.v.kleuren.push(crRand()); draw(); on(); } }) : null);
      draw();
      return crRow(label, list, h('small', { class: 'cr-hint', text: '1 tot 6 kleuren. Vanaf 3 loopt het verloop rond je avatar.' }));
    }
    return null;
  };
  const box = h('div', { class: 'cr-ctrls' });
  const draw = () => { rows = []; box.replaceChildren(...ED_SCHEMA[E.cat].map(ctrl)); };
  draw();
  return { box, draw };
}
// pb153: het paneel Onderdelen: kies een onderdeel en zet per eigenschap iets aan (uit = zoals het ontwerp het al doet)
const EL_START = { la: 0, hk: 12, rd: 2, op: 100, gr: 100, x: 0, y: 0, dr: 0, as: 3, br: 2.5, ho: 100 };
function crEl(E, on) {
  const defs = EL_DEF[E.cat]; if (!defs) return null;
  if (!E.v.el || typeof E.v.el !== 'object') E.v.el = {};
  if (!defs.some(d => d[0] === E.elSel)) E.elSel = defs[0][0];
  const chips = h('div', { class: 'cr-chips cr-el-list', role: 'group', 'aria-label': 'Onderdelen' }), props = h('div', { class: 'cr-el-props' });
  const cur = () => E.v.el[E.elSel] || {};
  const set = (k, v) => {
    const s = { ...cur() };
    if (v === undefined) delete s[k]; else s[k] = v;
    if (Object.keys(s).length) E.v.el[E.elSel] = s; else delete E.v.el[E.elSel];
    drawChips(); if (reset) reset.disabled = !E.v.el[E.elSel]; on();
  };
  let reset = null;
  const drawChips = () => chips.replaceChildren(...defs.map(([id, label]) => h('button', { class: 'shop-chip' + (id === E.elSel ? ' on' : '') + (E.v.el[id] ? ' cr-el-set' : ''), type: 'button',
    'aria-pressed': String(id === E.elSel), title: E.v.el[id] ? label + ' (aangepast)' : label, text: label, onclick: () => { E.elSel = id; drawChips(); drawProps(); } })));
  const prop = (k) => {
    const [t, label, a, b, step, unit] = EL_P[k], s = cur();
    if (t === 'bool') {
      const cb = h('input', { type: 'checkbox' }); cb.checked = s[k] === true;
      cb.addEventListener('change', () => { set(k, cb.checked || undefined); if (k === 'uit') drawProps(); });
      return h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: label })), cb, h('i'));
    }
    if (t === 'color') {
      const cb = h('input', { type: 'checkbox', 'aria-label': label + ' aan' }); cb.checked = !!s[k];
      const ci = h('input', { type: 'color', class: 'cr-col', value: s[k] || E.v.accent || E.v.kleur || '#7c5cff', 'aria-label': label });
      ci.addEventListener('input', () => { cb.checked = true; set(k, ci.value); });
      cb.addEventListener('change', () => set(k, cb.checked ? ci.value : undefined));
      return crRow(label, h('span', { class: 'cr-opt' }, cb, ci));
    }
    if (t === 'num') {
      const has = s[k] !== undefined, cb = h('input', { type: 'checkbox', 'aria-label': label + ' aan' }); cb.checked = has;
      const out = h('output', { class: 'cr-val' }), inp = h('input', { type: 'range', class: 'vol-range', min: a, max: b, step, value: has ? s[k] : EL_START[k], 'aria-label': label });
      const show = () => { out.textContent = cb.checked ? String(+inp.value).replace('.', ',') + unit : 'standaard'; inp.style.setProperty('--p', ((inp.value - a) / (b - a) * 100) + '%'); inp.classList.toggle('off', !cb.checked); };
      inp.addEventListener('input', () => { cb.checked = true; show(); set(k, +inp.value); });
      cb.addEventListener('change', () => { show(); set(k, cb.checked ? +inp.value : undefined); }); show();
      return crRow(label, h('span', { class: 'cr-opt rg' }, cb, inp), out);
    }
    const list = t === 'font' ? TY_FONT_KEYS : a, now = s[k] || (t === 'font' ? 'standaard' : 'geen');
    return crRow(label, h('div', { class: 'cr-chips' }, ...list.map(x => h('button', { class: 'shop-chip' + (now === x ? ' on' : ''), type: 'button', text: x[0].toUpperCase() + x.slice(1),
      style: t === 'font' && TY_FONTS[x] ? 'font-family:' + TY_FONTS[x] : null,
      onclick: (ev) => { ev.currentTarget.parentNode.querySelectorAll('.shop-chip').forEach(c => c.classList.toggle('on', c === ev.currentTarget)); set(k, x === 'standaard' || x === 'geen' ? undefined : x); } }))));
  };
  const drawProps = () => {
    const def = defs.find(d => d[0] === E.elSel), s = cur();
    const keys = s.uit ? ['uit'] : EL_KIND[def[2]];
    const canDraw = !!EL_ART[E.cat]?.[E.elSel];
    props.replaceChildren(...(canDraw ? [h('button', { class: 'ghost sm cr-el-draw', type: 'button', text: (E.v['@' + E.elSel] ? 'Verder tekenen op ' : 'Tekenen op ') + def[1].toLowerCase(),
      title: 'Opent een eigen tekenvlak voor dit onderdeel; je tekening komt achter de tekst', onclick: () => CR.openEl?.('@' + E.elSel) })] : []),
      ...keys.map(prop), reset = h('button', { class: 'ghost sm cr-el-reset', type: 'button', text: def[1] + ' herstellen', disabled: !E.v.el[E.elSel],
      onclick: () => { delete E.v.el[E.elSel]; drawChips(); drawProps(); on(); } }));
  };
  drawChips(); drawProps();
  return h('div', { class: 'cr-el' }, h('h4', { class: 'cr-sec', text: 'Onderdelen' }),
    h('small', { class: 'cr-hint', text: 'Kies een onderdeel en pas het los aan: kleur, lettertype, grootte, plek, draaien, animatie en meer. Wat uit staat, blijft zoals de rest van je ontwerp.' }),
    chips, props);
}
function crStudio(E0, paint) {
  CR.close?.();
  const STEPS = [[1, 'Ontwerpen'], [2, 'Gegevens'], [3, 'Insturen']];
  let E = null, step = 1, cur = '', stus = {}, keepOld = new Set(), saveT = 0, popOpen = false, fx = null, ended = false;
  const body = h('div', { class: 'crs-body' });
  const page = h('div', { class: 'crs-page' }); page.hidden = true;
  const fxBox = h('div', { class: 'stu-sec crs-fx' });
  const catBtn = h('button', { class: 'ghost sm crs-cat', type: 'button', onclick: () => openPop() });
  const stepsEl = h('nav', { class: 'crs-steps', 'aria-label': 'Stappen' });
  const slotsEl = h('div', { class: 'crs-slots', role: 'group', 'aria-label': 'Wat teken je' });
  const prevBtn = h('button', { class: 'ghost sm', type: 'button', text: 'Vorige', onclick: () => go(step - 1) });
  const nextBtn = h('button', { class: 'glow sm', type: 'button', text: 'Volgende', onclick: () => go(step + 1) });
  // pb155: Preview: je ontwerp even in de echte app (je profiel, je scherm, een chat of je zijbalk)
  const tryBtn = h('button', { class: 'ghost sm crs-try', type: 'button', text: 'Preview', title: 'Bekijk hoe je ontwerp er echt uitziet in Infinitum (alleen voor jou)', onclick: () => tryIt() });
  async function tryIt() {
    if (!E) return;
    const me = E;
    stus[cur]?.pause(); await syncArt(cur);
    if (me !== E) return;
    fxTry(E.cat, crData(E.cat, E.v), (E.name || '').trim() || 'je ontwerp', () => { if (me === E && step === 1 && stus[cur]) { stus[cur].extra(fxBox); stus[cur].resume(); } });
  }
  const top = h('div', { class: 'crs-top' },
    h('button', { class: 'ghost sm', type: 'button', text: 'Sluiten', title: 'Je ontwerp blijft bewaard bij Concepten', onclick: () => finish() }),
    catBtn, stepsEl, slotsEl, h('div', { class: 'crs-nav' }, tryBtn, prevBtn, nextBtn));
  const pop = h('div', { class: 'crs-pop' }); pop.hidden = true;
  // pb153b: Alles: het echte item groot; een onderdeel aanklikken kiest het, slepen verplaatst het, scrollen maakt het groter of kleiner, dubbelklikken = erop tekenen
  const allStage = h('div', { class: 'crs-all-stage' }), allSide = h('div', { class: 'crs-all-side' });
  const all = h('div', { class: 'crs-all' }, h('div', { class: 'crs-all-main' },
    h('p', { class: 'stu-hint crs-all-hint', text: 'Klik een onderdeel aan om het te kiezen. Sleep om het te verplaatsen, scroll om het groter of kleiner te maken, dubbelklik om erop te tekenen.' }), allStage), allSide);
  all.hidden = true;
  const host = h('div', { class: 'crs', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sparks-editor' }, top, h('div', { class: 'crs-main' }, body, all, page, pop));
  let allZoom = 1, allDrag = null, allRaf = 0, allFx = 0, allSc = null, allNew = false, allSeen = '';
  // pb156: Alles = de echte weergave (scène); een doorzichtige laag erboven vangt klikken, slepen en scrollen op
  const allLayer = h('div', { class: 'crs-all-hit', 'aria-hidden': 'true' });
  function drawAll() {
    if (cur !== '*' || !E) return;
    if (!allSc || allSc.cat !== E.cat || !allSc.el.isConnected) {
      if (!allSc || allSc.cat !== E.cat) allSc = crScene(E.cat, { fit: (W, H) => { const b = allStage.getBoundingClientRect(); return !b.width ? 1 : b.width < 600 ? Math.max(.15, Math.min(2.5, (b.width - 24) / W)) : Math.max(.15, Math.min(2.5, (b.width - 40) / W, (b.height - 40) / H)); }, onPaint: () => requestAnimationFrame(() => {
        allMark();
        if (allNew) { allNew = false; const n = allSc.doc()?.querySelector(SCENE_ROOT[E.cat]); if (n) allShow(n, true); }   // pb156: op een telefoon past niet alles: meteen naar het item zelf schuiven
      }) }), allNew = true;
      allStage.replaceChildren(allSc.el, allLayer);
    }
    allSc.render(crData(E.cat, E.v)).then(() => { allZoom = allSc.scale(); });
  }
  function allHit(t) {
    if (!t || !allSc) return null;
    let best = null;
    for (const [id, n] of allSc.targets()) {
      if (!n.contains(t) || EL_SUBOF[E.cat]?.[id]) continue;   // pb181c: streepjes horen bij de equalizer (één blokje)
      const r = n.getBoundingClientRect(), a = r.width * r.height;
      if (!best || a <= best[2]) best = [id, n, a];   // pb166: even groot (kopjes / Kopje Badges): het onderdeel dat later in de lijst staat, het preciezere
    }
    return best;
  }
  // kaders om het gekozen onderdeel (en waar de muis is) als losse laag erboven
  function allMark(hover) {
    if (!allSc) return;
    for (const n of allStage.querySelectorAll(':scope > .crs-all-box')) n.remove();
    const b = allStage.getBoundingClientRect();
    const box = (n, cls) => { const r = allSc.rect(n); if (!r.width && !r.height) return;
      allStage.append(h('i', { class: 'crs-all-box ' + cls, 'aria-hidden': 'true', style: `left:${r.left - b.left + allStage.scrollLeft - 3}px;top:${r.top - b.top + allStage.scrollTop - 3}px;width:${r.width + 6}px;height:${r.height + 6}px` })); };
    for (const [id, n] of allSc.targets()) { if (id === E.elSel) { box(n, 'sel'); if (allSeen !== id) { allSeen = id; allShow(n); } } else if (hover && n === hover) box(n, 'hov'); }
  }
  // het onderdeel in beeld schuiven als het vak te klein is (telefoon); midden = altijd in het midden zetten
  function allShow(n, midden) {
    const b = allStage.getBoundingClientRect(), r = allSc.rect(n);
    if (!r.height || allStage.scrollHeight <= allStage.clientHeight) return;
    if (!midden && r.top >= b.top && r.bottom <= b.bottom) return;
    allStage.scrollTop += r.top - b.top - Math.max(8, (b.height - r.height) / 2);
  }
  const elKind = (id) => (EL_DEF[E.cat].find(d => d[0] === id) || [])[2];
  function allPick(id) { E.elSel = id; fx?.draw(); allMark(); allSide.querySelector('.cr-el')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  const allSet = (id, k, v) => { E.v.el = E.v.el || {}; E.v.el[id] = { ...(E.v.el[id] || {}), [k]: v }; };
  const allSoon = () => { cancelAnimationFrame(allRaf); allRaf = requestAnimationFrame(() => drawAll()); clearTimeout(allFx); allFx = setTimeout(() => { fx?.draw(); fxChanged(); }, 400); };
  allStage.addEventListener('pointermove', (e) => {
    if (!allDrag) { const x = allHit(allSc?.at(e.clientX, e.clientY)); allMark(x?.[1]); return; }
    const c = (v) => Math.max(-1000, Math.min(1000, Math.round(v)));   // pb166: overal heen
    allSet(allDrag.id, 'x', c(allDrag.x0 + (e.clientX - allDrag.sx) / allZoom)); allSet(allDrag.id, 'y', c(allDrag.y0 + (e.clientY - allDrag.sy) / allZoom));
    allSoon();
  });
  let allLast = { id: '', t: 0 };
  allStage.addEventListener('pointerdown', (e) => {
    const x = allHit(allSc?.at(e.clientX, e.clientY)); if (!x) return;
    e.preventDefault();
    if (allLast.id === x[0] && e.timeStamp - allLast.t < 400) { allLast = { id: '', t: 0 }; allOpen(x[0]); return; }   // dubbelklik (of dubbeltik)
    allLast = { id: x[0], t: e.timeStamp };
    if (x[0] !== E.elSel) allPick(x[0]);
    if (!EL_KIND[elKind(x[0])].includes('x')) return;
    const st = E.v.el?.[x[0]] || {};
    allDrag = { id: x[0], sx: e.clientX, sy: e.clientY, x0: st.x || 0, y0: st.y || 0 };
    allStage.setPointerCapture(e.pointerId);
  });
  const allEnd = () => { if (!allDrag) return; allDrag = null; clearTimeout(allFx); fx?.draw(); fxChanged(); };
  allStage.addEventListener('pointerup', allEnd); allStage.addEventListener('pointercancel', allEnd);
  allStage.addEventListener('wheel', (e) => {
    const x = allHit(allSc?.at(e.clientX, e.clientY)); if (!x || !EL_KIND[elKind(x[0])].includes('gr')) return;
    e.preventDefault();
    if (x[0] !== E.elSel) allPick(x[0]);
    const g = E.v.el?.[x[0]]?.gr ?? 100;
    allSet(x[0], 'gr', Math.max(40, Math.min(250, g + (e.deltaY < 0 ? 5 : -5)))); allSoon();
  }, { passive: false });
  function allOpen(id) {
    if (EL_ART[E.cat]?.[id]) openSlot('@' + id);
    else if (E.cat === 'profile_theme' && id === 'banner') openSlot('art2');
    else if (elKind(id) === 'root' || E.cat === 'profile_border') openSlot(slots()[0][0]);
    else toast('Op dit onderdeel kun je niet tekenen; je kunt het wel opmaken rechts bij Onderdelen.');
  }
  // pb155: het echte onderdeel op zijn eigen tekenvlak (alleen dat onderdeel is te zien, op de plek van het vak). Met het gereedschap Onderdelen klik
  // je het aan; dan komt er een balk zoals in Canva: lettertype, kleur, achtergrond, dik, schuin, effect en grootte. Het tekenen zelf blijft eronder.
  let lives = {}, elBoxes = {};
  // pb181b: wat in de balk staat (in deze volgorde, alleen wat het soort onderdeel kan); de rest staat rechts bij Onderdelen
  const LIVE_KEYS = ['lt', 'kl', 'bg', 'dk', 'sc', 'br', 'ho', 'fx', 'gr'];
  function liveMount(k) {
    const api = stus[k], S2 = elBoxes[k] || ART_SLOT[slots().find(x => x[0] === k)?.[1]];
    if (!api?.stage || !S2?.el) return;
    const id = S2.el, def = EL_DEF[E.cat].find(d => d[0] === id), b = S2.box;
    const holder = h('div', { class: 'stu-live', tabindex: '0', role: 'button', 'aria-label': def[1] + ': klik om op te maken', title: def[1] + (EL_SUB[E.cat]?.[id] ? ': klik (met het gereedschap Onderdelen) op een streepje om het los aan te passen of te slepen, of ernaast voor het geheel' : ': klik (met het gereedschap Onderdelen) om lettertype, kleur en grootte te kiezen'),
      style: `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px` });
    const bar = h('div', { class: 'stu-livebar', role: 'toolbar', 'aria-label': 'Opmaak van ' + def[1].toLowerCase() }); bar.hidden = true;
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'dblclick']) bar.addEventListener(t, (e) => e.stopPropagation());
    api.stage.append(holder); api.wrap.append(bar);
    let on = false;
    // pb181c: tid = wat je hier aan het opmaken bent: het onderdeel zelf, of een stukje erin (een streepje van de equalizer)
    const subs = EL_SUB[E.cat]?.[id] || [];
    let tid = id;
    const tdef = () => EL_DEF[E.cat].find(d => d[0] === tid);
    const mark = h('i', { class: 'stu-live-mark', 'aria-hidden': 'true' }); mark.hidden = true;
    const cur = () => E.v.el?.[tid] || {};
    const setEl = (key, v, more) => {
      E.v.el = E.v.el || {};
      const s0 = { ...cur(), ...(more || {}) };
      if (v === undefined) delete s0[key]; else s0[key] = v;
      if (Object.keys(s0).length) E.v.el[tid] = s0; else delete E.v.el[tid];
      E.elSel = tid; fx?.draw(); fxChanged();
    };
    // pb156: het onderdeel komt uit de echte weergave (scène met alleen dat onderdeel zichtbaar), verschoven en vergroot tot het precies in het vak valt
    const sc = crScene(E.cat, { only: true, onPaint: () => placeIn() });
    sc.el.classList.add('stu-live-sc');
    holder.append(sc.el, mark);
    function placeIn() {
      const t = sc.targets().find(([i]) => i === id)?.[1];
      const hid = !!E.v.el?.[id]?.uit;
      holder.classList.toggle('uit', hid);   // pb181b: verborgen: geen (reuzen)weergave, alleen een melding in het vak
      if (!t || hid) { sc.el.style.visibility = 'hidden'; mark.hidden = true; return drawBar(); }
      t.classList.add('stu-live-on');
      const ts = t.style;
      for (const x of ['translate', 'scale', 'rotate', 'border-image', 'animation']) ts.setProperty(x, 'none', 'important');   // (plek en grootte gelden voor het hele onderdeel met tekening)
      if (getComputedStyle(t).backgroundClip !== 'text') ts.setProperty('background', 'transparent', 'important');   // de achtergrond ligt al onder het tekenvlak
      const r = t.getBoundingClientRect(), tw = r.width || 1, th = r.height || 1, f = Math.min(b.w / tw, b.h / th);
      sc.fit(1);
      sc.el.style.visibility = '';
      sc.el.style.transform = `translate(${b.w / 2 - (r.left + tw / 2) * f}px, ${b.h / 2 - (r.top + th / 2) * f}px) scale(${f})`;
      drawMark(); drawBar();
    }
    // pb181c: de stukjes (streepjes) op het scherm, en een kader om het gekozen stukje
    function subRects() {
      const fr = sc.frame.getBoundingClientRect(), z = fr.width / (sc.frame.offsetWidth || 1);
      return sc.targets().filter(([i]) => subs.includes(i)).map(([i, n]) => { const r = n.getBoundingClientRect(), p = n.parentElement.getBoundingClientRect(), dy = parseFloat(getComputedStyle(n).translate.split(' ')[1]) || 0;   // (hoogte van de hele kolom: het streepje zelf springt op en neer)
        return [i, { l: fr.left + r.left * z, t: fr.top + (p.top + dy) * z, w: r.width * z, h: p.height * z }, z]; });
    }
    function subAt(x, y) {
      let best = null;
      for (const [i, r, z] of subRects()) {
        const dx = Math.max(r.l - x, 0, x - r.l - r.w), dy = Math.max(r.t - y, 0, y - r.t - r.h), d = Math.hypot(dx, dy);
        if (d <= 6 && (!best || d < best[1])) best = [i, d, z];   // (een paar pixels speling: de streepjes zijn smal)
      }
      return best;
    }
    function drawMark() {
      const r = tid !== id && on && subRects().find(([i]) => i === tid)?.[1];
      mark.hidden = !r; if (!r) return;
      const hr = holder.getBoundingClientRect(), k = hr.width / b.w || 1;
      Object.assign(mark.style, { left: (r.l - hr.left) / k + 'px', top: (r.t - hr.top) / k + 'px', width: r.w / k + 'px', height: r.h / k + 'px' });
    }
    function draw() { sc.render(crData(E.cat, E.v)); }
    // pb181b: een eenvoudige balk met alleen de belangrijkste dingen van dit soort onderdeel (zelfde waarden als Onderdelen rechts; Meer… = de rest daar).
    // De balk wordt één keer gebouwd en daarna alleen bijgewerkt: zo blijft de kleurenkiezer open terwijl je sleept.
    let barSync = null;
    function drawBar() {
      if (!on) { bar.hidden = true; return; }
      if (!barSync) barSync = buildBar(LIVE_KEYS.filter(k => EL_KIND[tdef()[2]].includes(k)));
      barSync(); bar.hidden = false; place();
    }
    function buildBar(keys) {
      const syncs = [], idle = (n) => document.activeElement !== n;
      const def = tdef(), kids = [h('b', { class: 'stu-lb-t', text: def[1] })];
      for (const key of keys) {
        const [t, label, a, b, step, unit] = EL_P[key];
        if (t === 'bool') {
          const chip = h('button', { class: 'shop-chip stu-lb-' + key, type: 'button', text: key === 'dk' ? 'B' : 'I', title: label, onclick: () => setEl(key, cur()[key] ? undefined : true) });
          syncs.push(() => { const v = !!cur()[key]; chip.classList.toggle('on', v); chip.setAttribute('aria-pressed', String(v)); });
          kids.push(chip);
        } else if (t === 'color') {
          const txt = def[2] === 'txt' || def[2] === 'rtxt' || def[2] === 'both', name = key === 'bg' ? 'Achtergrond' : txt ? 'Tekstkleur' : 'Kleur';
          const dflt = () => key === 'bg' ? (E.v.accent || E.v.kleur || '#7c5cff') : txt ? (E.v.tekst || '#ffffff') : (E.v.accent || E.v.kleur || '#7c5cff');
          const ci = h('input', { type: 'color', class: 'cr-col', 'aria-label': name, title: name });
          ci.addEventListener('input', () => setEl(key, ci.value));
          syncs.push(() => { const v = cur()[key] || dflt(); if (idle(ci) && ci.value !== v) ci.value = v; });
          kids.push(h('label', { class: 'stu-lb-c' }, h('span', { text: name }), ci));
        } else if (t === 'num') {
          const name = { gr: 'Grootte', br: 'Breedte', ho: 'Hoogte', hk: 'Hoeken' }[key] || label, d = key === 'br' ? 0.5 : key === 'hk' ? 2 : 10;
          const out = h('output'), val = () => cur()[key] ?? EL_START[key];
          const go = (sgn) => { const v = Math.max(a, Math.min(b, Math.round((val() + sgn * d) / step) * step)); setEl(key, v === EL_START[key] && key !== 'hk' ? undefined : v); };
          const minus = h('button', { class: 'ghost sm', type: 'button', text: '−', 'aria-label': name + ' kleiner', onclick: () => go(-1) });
          const plus = h('button', { class: 'ghost sm', type: 'button', text: '+', 'aria-label': name + ' groter', onclick: () => go(1) });
          syncs.push(() => { const v = val(); out.textContent = String(v).replace('.', ',') + unit.trim(); minus.disabled = v <= a; plus.disabled = v >= b; });
          kids.push(h('span', { class: 'stu-lb-gr', role: 'group', 'aria-label': name, title: name }, h('small', { text: name }), minus, out, plus));
        } else {
          const list = t === 'font' ? TY_FONT_KEYS : a, none = t === 'font' ? 'standaard' : 'geen';
          const se = h('select', { class: 'inp sm', 'aria-label': label, title: label }, ...list.map(v => h('option', { value: v, text: v === 'geen' ? 'Geen ' + label.toLowerCase() : v[0].toUpperCase() + v.slice(1),
            style: t === 'font' && TY_FONTS[v] ? 'font-family:' + TY_FONTS[v] : null })));
          se.addEventListener('change', () => setEl(key, se.value === none ? undefined : se.value));
          syncs.push(() => { if (idle(se)) se.value = cur()[key] || none; });
          kids.push(se);
        }
      }
      kids.push(h('button', { class: 'ghost sm', type: 'button', text: 'Meer…', title: 'Alle instellingen van dit onderdeel (rechts bij Onderdelen)',
        onclick: () => { if (E.elSel !== tid) { E.elSel = tid; fx?.draw(); } fxBox.querySelector('.cr-el')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }));
      bar.replaceChildren(...kids);
      return () => syncs.forEach(f => f());
    }
    function place() {
      if (bar.hidden) return;
      bar.classList.remove('dock');
      const hr = holder.getBoundingClientRect(), wr = api.wrap.getBoundingClientRect(), bw = bar.offsetWidth, bh = bar.offsetHeight;
      let top = hr.top - wr.top - bh - 10;
      if (top < 6) top = hr.bottom - wr.top + 10;
      if (top + bh > wr.height - 6) { bar.classList.add('dock'); bar.style.left = bar.style.top = ''; return; }   // (geen plek, zoals op een telefoon: één rij bovenin om door te schuiven)
      bar.style.left = Math.max(6, Math.min(wr.width - bw - 6, hr.left - wr.left + hr.width / 2 - bw / 2)) + 'px';
      bar.style.top = Math.max(6, top) + 'px';
    }
    function sel(v) {
      if (on === v) return;
      on = v; holder.classList.toggle('on', v);
      if (v && E.elSel !== tid) { E.elSel = tid; fx?.draw(); }   // pb181: rechts bij Onderdelen staat dan hetzelfde onderdeel als in de balk
      drawMark(); drawBar();
    }
    function pick(t) { if (t === tid) return; tid = t; barSync = null; if (on) { E.elSel = tid; fx?.draw(); } drawMark(); drawBar(); }
    // pb181c: klik op een streepje = dat streepje (slepen verplaatst het); ergens anders in het vak = het hele onderdeel
    let drag = null, dragRaf = 0;
    holder.addEventListener('pointerdown', (e) => {
      if (api.tool() !== 'obj') return;
      e.stopPropagation(); e.preventDefault();
      const hit = subs.length ? subAt(e.clientX, e.clientY) : null;
      pick(hit ? hit[0] : id); sel(true);
      if (!hit) return;
      const s0 = cur();
      drag = { sx: e.clientX, sy: e.clientY, x0: s0.x || 0, y0: s0.y || 0, z: hit[2], moved: false };
      holder.setPointerCapture(e.pointerId);
    });
    holder.addEventListener('pointermove', (e) => {
      if (!drag) return;
      e.stopPropagation();
      const c = (v) => Math.max(-1000, Math.min(1000, Math.round(v)));
      const x = c(drag.x0 + (e.clientX - drag.sx) / drag.z), y = c(drag.y0 + (e.clientY - drag.sy) / drag.z);
      if (!drag.moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 3) return;
      drag.moved = true; drag.x = x; drag.y = y;
      cancelAnimationFrame(dragRaf); dragRaf = requestAnimationFrame(() => setEl('x', drag?.x || undefined, { y: drag?.y }));
    });
    const dragEnd = () => { drag = null; };
    holder.addEventListener('pointerup', dragEnd); holder.addEventListener('pointercancel', dragEnd);
    holder.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel(!on); } });
    api.wrap.addEventListener('pointerdown', (e) => { if (!holder.contains(e.target)) sel(false); });
    lives[k] = { draw, place, tool: (t) => { if (t !== 'obj') sel(false); } };
    draw();
  }
  const slots = () => (E && crSlots(E.cat)) || [];
  const draftSoon = () => { if (!E) return; E.touched = true; clearTimeout(saveT); const me = E; saveT = setTimeout(() => { if (CR.edit === me) draftSave(me); }, 1500); };
  function drawTop() {
    catBtn.replaceChildren(...(E ? [h('span', { text: crCat(E.cat).t }), h('span', { class: 'crs-caret', text: '▾' })] : [h('span', { text: 'Kies wat je maakt' })]));
    catBtn.disabled = step !== 1;
    stepsEl.replaceChildren(...STEPS.map(([n, t]) => h('button', { class: 'crs-step' + (n === step ? ' on' : '') + (n < step ? ' did' : ''), type: 'button', disabled: !E,
      'aria-current': n === step ? 'step' : null, onclick: () => go(n) }, h('i', { text: String(n) }), h('span', { text: t }))));
    const sl = slots(), chip = (k, t, tip) => h('button', { class: 'shop-chip' + (k === cur ? ' on' : '') + (E?.v[k] ? ' crs-drawn' : ''), type: 'button', 'aria-pressed': String(k === cur),
      text: t, title: tip, onclick: () => openSlot(k) });
    // pb153b: Alles (het hele item, onderdelen aanklikken en verslepen), de tekenvlakken van het item en één per onderdeel
    slotsEl.hidden = step !== 1 || !E;
    slotsEl.replaceChildren(chip('*', 'Alles', 'Het hele item: klik een onderdeel aan, sleep het of scroll om het groter of kleiner te maken'),
      ...sl.filter(([k]) => k[0] !== '@').map(([k, slot]) => chip(k, CR_SLOT_T[slot] || ART_SLOT[slot].t, ART_SLOT[slot].t)),
      ...(sl.some(([k]) => k[0] === '@') ? [h('span', { class: 'crs-slots-l', text: 'Tekenen op:' })] : []),
      ...sl.filter(([k]) => k[0] === '@').map(([k, slot]) => chip(k, ART_SLOT[slot].t, 'Teken op ' + ART_SLOT[slot].t.toLowerCase() + ' (komt achter de tekst)')));
    prevBtn.hidden = step === 1; nextBtn.hidden = step === 3 || !E; tryBtn.hidden = !E;
  }
  // de tekening van een slot (k) uit de studio halen voor het voorbeeld, het concept en het insturen
  async function syncArt(k, base) {
    const api = stus[k]; if (!api || !E) return;
    const me = E;
    E.proj[k] = api.P;
    if (keepOld.has(k) && studio().isEmpty(api.P)) return;   // je oude tekening kon niet geopend worden en je hebt niets nieuws getekend: de oude blijft
    let a = null; try { a = await studio().artFrom(api.P); } catch {}
    if (me !== E) return;
    const old = E.v[k]?.u;
    if (a) E.v[k] = a; else delete E.v[k];
    if (old?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(old), 3000);
    // bedekt de tekening (bijna) de hele achtergrond, dan de basiskleur gelijk maken aan de tekening: zo kiest de app een leesbare tekstkleur
    const slot = (CR_SLOTS[E.cat] || []).find(x => x[0] === k)?.[1], b = CR_BASE[slot];
    if (base && a && b) {
      const m = studio().avgColor(api.P);
      if (m.hex && m.cover > .5 && E.v[b[0]] !== m.hex) { E.v[b[0]] = m.hex; E.v[b[1]] = ''; fx?.draw(); fxChanged(); toast('De achtergrondkleur past nu bij je tekening, zodat tekst erop leesbaar blijft.'); }
    }
  }
  function fxChanged() {
    for (const [k, slot] of slots()) stus[k]?.setUnder(crUnder(slot, E.v));
    stus[cur]?.refresh(); draftSoon();
    lives[cur]?.draw();   // pb155
    if (cur === '*' && !allDrag) drawAll();   // pb153b
  }
  function drawFx() {
    fx = crCtrls(E, fxChanged);
    fxBox.replaceChildren(h('div', { class: 'crs-fx-h' }, h('h4', { text: 'Kleuren en effecten' }),
      h('span', { class: 'crs-fx-acts' }, h('button', { class: 'ghost sm', type: 'button', text: 'Verras me', title: 'Een nieuw kleurenpalet dat bij elkaar past, met lettertype en effect', onclick: () => surprise() }),
        h('button', { class: 'ghost sm cr-ai-btn', type: 'button', text: '✦ AI', title: 'Laat de AI-ontwerper een ontwerp maken', onclick: () => openAI(E.cat) }))),
      h('div', { class: 'cr-styles', role: 'group', 'aria-label': 'Stijlen' }, ...CR_STYLES.map(p => h('button', { class: 'shop-chip cr-style', type: 'button', title: 'Stijl ' + p.t + ': kleuren, lettertype en effect',
        onclick: () => applyLook(p) }, h('i', { style: `background:linear-gradient(135deg, ${p.bg1} 0 45%, ${p.c1} 45% 72%, ${p.c2} 72%)` }), h('span', { text: p.t })))),
      h('small', { class: 'stu-hint', text: E.cat === 'profile_border' ? 'De kleurenring zit om je avatar; wat je tekent komt eroverheen.' : 'Deze kleuren liggen onder je tekening (je ziet ze op het tekenvlak) en gelden voor de tekst en waar je niets tekent.' }), fx.box);
  }
  // pb152b: een stijl (of Verras me) op het hele ontwerp: de kleuren en opmaak, en alle onderdelen in alle tekeningen (onderdelen: Ctrl+Z maakt het ongedaan)
  async function applyLook(p, scene) {
    if (!E) return;
    const me = E, fn = crRestyler(E.v, p);
    if (scene && stus[cur] && studio().isEmpty(stus[cur].P) && !stus[cur].P.layers.some(l => l.obj)) stus[cur].addMany(scene);
    crApplyPal(E.cat, E.v, p);
    fx.draw(); fxChanged();
    for (const [k, slot] of slots()) {
      if (stus[k]) { stus[k].restyle(fn(slot)); if (k !== cur) syncArt(k); continue; }
      if (!E.proj[k]) continue;
      studio().restyleProject(E.proj[k], fn(slot));
      let a = null; try { a = await studio().artFrom(E.proj[k]); } catch {}
      if (me !== E || stus[k]) { if (a) URL.revokeObjectURL(a.u); return; }
      const old = E.v[k]?.u;
      if (a) E.v[k] = a; else delete E.v[k];
      if (old?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(old), 3000);
    }
    stus[cur]?.refresh();
  }
  function surprise() {
    const pick = (l) => l[Math.floor(Math.random() * l.length)];
    const p = { ...studio().smartPalette(), font: pick(TY_FONT_KEYS.filter(x => x !== 'standaard')), tfx: pick(['geen', 'gloed', 'schaduw', 'omlijning']), r: Math.round(Math.random() * 24) };
    const slot = slots().find(x => x[0] === cur)?.[1], sc = slot && slot !== 'bd' && slot !== 'sb' ? pick(studio().SCENES) : null;
    const empty = sc && stus[cur] && studio().isEmpty(stus[cur].P) && !stus[cur].P.layers.some(l => l.obj);
    applyLook(p, empty ? sc[1] : null);
    toast('Verrassing: een ' + p.kind + ' kleurenpalet' + (empty ? ' met de scène ' + sc[0] : '') + '. Klik nog eens voor een ander.');
  }
  async function openSlot(k) {
    if (!E || k === cur && (stus[k] || k === '*')) return;
    const me = E, prev = cur;
    cur = k; drawTop();
    if (prev && stus[prev]) { stus[prev].pause(); syncArt(prev).then(() => { stus[cur]?.refresh(); drawTop(); if (cur === '*') drawAll(); }); }
    all.hidden = k !== '*' || step !== 1; body.hidden = k === '*' || step !== 1;   // pb153b
    if (k === '*') { allSide.replaceChildren(fxBox); drawAll(true); return; }
    if (stus[k]) { stus[k].extra(fxBox); stus[k].resume(); return; }
    const slot = slots().find(x => x[0] === k)[1], c0 = E.v[k];
    let S2 = ART_SLOT[slot], project = E.proj[k] || null;
    if (S2.el) {   // pb156: het tekenvlak van een onderdeel heeft de echte maat van dat onderdeel (gemeten in de echte weergave), met ruimte eromheen
      const m = await crMeasure(E.cat, crData(E.cat, E.v), S2.el);
      if (me !== E || cur !== k || ended) return;
      S2 = { ...S2, ...elCanvas(E.cat, S2.el, m) };
      if (project) {   // een eerder begonnen tekening houdt haar maat; het vak volgt de echte verhouding
        const p = EL_PAD(E.cat, S2.el), [cw, ch] = m || EL_ART[E.cat][S2.el], kx = project.w / (cw + 2 * p), ky = project.h / (ch + 2 * p);
        S2 = { ...S2, w: project.w, h: project.h, box: { x: Math.round(p * kx), y: Math.round(p * ky), w: Math.round(cw * kx), h: Math.round(ch * ky) } };
      }
      elBoxes[k] = S2;
    }
    if (!project && c0?.u) {
      try { project = await studio().fromImage(c0.u, S2.w, S2.h, c0.f, { fps: c0.fps, a: c0.a, s: c0.s, px: S2.px }); }
      catch { keepOld.add(k); toast('Je eerdere tekening kon ik niet openen om verder te tekenen. Je begint met een leeg vlak; teken je niets, dan blijft de oude staan.'); }
    }
    if (me !== E || cur !== k || ended) return;
    let pvSc = null;
    stus[k] = studio().open({ mount: body, extra: fxBox, tool: 'obj', title: S2.t, w: S2.w, h: S2.h, px: S2.px, project, maxFrames: Math.min(24, Math.floor(12288 / S2.w)),
      box: S2.box, boxLabel: S2.box ? S2.t + ' (teken er gerust omheen: dat steekt straks uit)' : '',   // pb155
      onPlace: () => lives[k]?.place(), onTool: (t) => lives[k]?.tool(t),
      kind: slot === 'bd' ? 'border' : slot === 'sb' ? 'icon' : 'bg',
      guide: slot === 'bd' ? 'avatar' : '', under: crUnder(slot, E.v),
      onEscape: () => { if (popOpen) closePop(); },
      onAutosave: async () => { me.touched = true; await syncArt(k); if (CR.edit === me) draftSave(me); },
      preview: (art) => { pvSc = pvSc || crSceneFit(me.cat, 460); pvSc.render(crData(me.cat, { ...me.v, [k]: art })); return pvSc.el; },   // pb156: de echte weergave
      noAnim: !!S2.el,   // pb153b: op een onderdeel geen "animatie van alles" (het onderdeel zelf beweeg je bij Onderdelen)
      // pb152b: de kleuren van je ontwerp (voor Past erbij) en wat onder dit vlak ligt (voor de leesbaarheid van tekst)
      palette: () => [me.v.accent, me.v.banner, me.v.kleur, me.v.kleur2, me.v.accent2, me.v.tekst, ...(me.v.kleuren || [])].filter(Boolean),
      bg: () => { if (S2.el) { const s = me.v.el?.[S2.el]; return s?.bg ? [s.bg, s.bg2].filter(Boolean) : []; } const u = CR_UNDER[slot]; return u ? [me.v[u[0]], me.v[u[1]]].filter(Boolean) : []; } });
    E.proj[k] = stus[k].P;
    liveMount(k);   // pb155
    if (step !== 1) stus[k].pause();
  }
  function destroyStudios() { for (const api of Object.values(stus)) api.destroy(); stus = {}; lives = {}; elBoxes = {}; cur = ''; keepOld = new Set(); }
  function start(E1) {
    destroyStudios();
    E = E1; CR.edit = E; E.proj = E.proj || {}; step = 1;
    CR.openEl = (k) => openSlot(k);   // pb153b: Tekenen op een onderdeel (vanuit het paneel Onderdelen)
    if (!CR.data.rarities.includes(E.rarity)) E.rarity = CR.data.rarities[0] || 'common';
    if (!tierFits(CR.data.settings.tiers, E.tier, E.rarity)) E.tier = tierForRar(CR.data.settings.tiers, E.rarity);   // pb176
    drawFx(); showPage(); openSlot(slots()[0][0]);
  }
  // naar stap n; bij het verlaten van stap 1 de tekening ophalen (en de basiskleur laten volgen)
  async function go(n) {
    if (!E || n < 1 || n > 3 || n === step) return;
    if (step === 1) { stus[cur]?.pause(); await syncArt(cur, true); }
    step = n;
    if (step === 1) { if (stus[cur]) { stus[cur].extra(fxBox); stus[cur].resume(); } else if (cur === '*') { allSide.replaceChildren(fxBox); drawAll(true); } else openSlot(cur || slots()[0][0]); }
    showPage();
  }
  function showPage() {
    drawTop();
    page.hidden = step === 1; body.hidden = step !== 1 || cur === '*'; all.hidden = step !== 1 || cur !== '*';
    if (step === 2) page.replaceChildren(pageData());
    else if (step === 3) page.replaceChildren(pageSend());
    else page.replaceChildren();
  }
  const preview = () => { const sc = crSceneFit(E.cat, 560); sc.render(crData(E.cat, E.v));   // pb156: de echte weergave
    return h('div', { class: 'panel cr-pv' }, h('b', { text: 'Voorbeeld' }), h('div', { class: 'cr-pv-art' }, sc.el), h('p', { class: 'hint', text: FX_WHAT[E.cat] || '' })); };
  function pageData() {
    const st = CR.data.settings;
    let range = crRange(st, E.cat, E.rarity);
    const name = h('input', { class: 'inp', maxlength: 40, placeholder: 'Bijv. Zonsondergang', autocomplete: 'off', 'aria-label': 'Naam' }); name.value = E.name || '';
    name.addEventListener('input', () => { E.name = name.value; draftSoon(); });
    const desc = h('textarea', { class: 'inp', maxlength: 240, rows: 3, placeholder: 'Omschrijving (mag leeg)', 'aria-label': 'Omschrijving' }); desc.value = E.description || '';
    desc.addEventListener('input', () => { E.description = desc.value; draftSoon(); });
    // pb176: eerst voor wie het is (Gratis, Infinitum+ of Prime), dan een zeldzaamheid die daarbij hoort
    const tp = tierPicker(st.tiers, E.tier, E.rarity, (t, r) => { E.tier = t; E.rarity = r; setRange(); showP(true); }, CR.data.rarities);
    E.tier = tp.tier(); E.rarity = tp.rar();
    const tierHint = h('small', { class: 'hint', text: 'Gratis: iedereen kan het kopen. Infinitum+ of Prime: alleen leden met dat abonnement (Prime kan ook Plus-items kopen). Hoe hoger het abonnement, hoe zeldzamer.' });
    const price = h('input', { type: 'range', class: 'vol-range', step: 1, 'aria-label': 'Prijs' });
    const pLabel = h('span', { class: 'cr-l' }), pOut = h('output', { class: 'cr-val' }), earn = h('small', { class: 'hint' });
    const setRange = () => { range = crRange(st, E.cat, E.rarity); price.min = range[0]; price.max = range[1]; price.value = Math.min(range[1], Math.max(range[0], E.price || range[0])); pLabel.textContent = 'Prijs (' + shopPrice(range[0]) + ' tot ' + shopPrice(range[1]) + ')'; };
    const showP = (user) => {
      const p = +price.value; E.price = p; pOut.textContent = shopPrice(p);
      price.style.setProperty('--p', (range[1] > range[0] ? (p - range[0]) / (range[1] - range[0]) * 100 : 0) + '%');
      if (user) draftSoon();
      earn.textContent = 'Per verkoop krijg jij ' + spaSparks(Math.floor(p * st.royalty / 100)) + ' (' + st.royalty + '%). Zelf betaal je ' + shopPrice(Math.round(p * (100 - st.discount) / 100)) + '.';
    };
    price.addEventListener('input', () => showP(true)); setRange(); showP(false);
    setTimeout(() => { if (name.isConnected && !name.value) name.focus(); }, 0);
    return h('div', { class: 'crs-pg' }, preview(),
      h('div', { class: 'panel cr-pane' }, h('b', { text: 'Gegevens' }),
        crRow('Naam', name), crRow('Omschrijving', desc), crRow('Voor wie', tp.ts), crRow('Zeldzaamheid', tp.rs), tierHint,
        h('label', { class: 'cr-f' }, pLabel, price, pOut), earn,
        h('small', { class: 'hint cr-draft-note', text: 'Je ontwerp wordt automatisch bewaard bij Concepten (alleen in deze browser).' })));
  }
  function pageSend() {
    const st = CR.data.settings, n = (E.name || '').trim(), full = CR.data.subs.filter(s => s.status === 'pending').length >= CR.data.pendingMax;
    const [lo, hi] = crRange(st, E.cat, E.rarity), p = Math.min(hi, Math.max(lo, E.price || lo));
    const drawn = slots().filter(([k]) => E.v[k]).map(([, slot]) => ART_SLOT[slot].t);
    const vak = slots().reduce((n, [k]) => n + (stus[k] ? stus[k].vakken() : E.proj[k] ? studio().countVak(E.proj[k]) : 0), 0);   // pb152b
    const send = h('button', { class: 'glow', type: 'button', text: 'Insturen', disabled: CR.busy || n.length < 2 || full });
    send.onclick = async () => {
      send.disabled = true;
      let data;
      try { send.textContent = 'Uploaden…'; data = await crUpload(E.cat, E.v); }
      catch (e) { toast(e?.message || 'Uploaden van je tekening mislukte.'); send.disabled = false; send.textContent = 'Insturen'; return; }
      send.textContent = 'Insturen…';
      const me = E;
      const ok = await crAct({ action: 'submit', name: n, description: (E.description || '').trim(), category: E.cat, rarity: E.rarity, tier: E.tier, price: p, data }, 'Ingestuurd! Moderators gaan ernaar kijken; je krijgt een melding als er een besluit is.', () => {});
      if (!ok) { send.disabled = false; send.textContent = 'Insturen'; return; }
      clearTimeout(saveT); CR.edit = null;
      if (me.did) await draftDel(me.did);
      CR.drafts = null; teardown(); paint();
    };
    const rarT = RARITY.find(r => r.id === E.rarity)?.t || E.rarity;
    const line = (k, v) => h('div', { class: 'crs-sum-r' }, h('span', { text: k }), h('b', { text: v }));
    return h('div', { class: 'crs-pg' }, preview(),
      h('div', { class: 'panel cr-pane' }, h('b', { text: 'Klaar om in te sturen?' }),
        h('div', { class: 'crs-sum' },
          line('Naam', n || '—'), line('Soort', crCat(E.cat).t), line('Voor wie', SHOP_TIERS.find(t => t.id === E.tier)?.t || 'Gratis'), line('Zeldzaamheid', rarT), line('Prijs', shopPrice(p)),
          line('Jij krijgt per verkoop', spaSparks(Math.floor(p * st.royalty / 100))), line('Tekening', drawn.length ? drawn.join(' en ') : 'Geen, alleen kleuren')),
        n.length < 2 ? h('p', { class: 'cr-why' }, 'Je ontwerp heeft nog geen naam. ', h('button', { class: 'ghost sm', type: 'button', text: 'Naam geven', onclick: () => go(2) })) : null,
        vak ? h('p', { class: 'cr-why' }, (vak === 1 ? 'Er staat nog 1 leeg vak' : 'Er staan nog ' + vak + ' lege vakken') + ' in je ontwerp. Lege vakken komen niet in het item: vul ze, of haal ze weg als je ze niet nodig hebt. ',
          h('button', { class: 'ghost sm', type: 'button', text: 'Vakken invullen', onclick: () => go(1) })) : null,
        full ? h('p', { class: 'cr-why', text: 'Je hebt al ' + CR.data.pendingMax + ' ontwerpen in behandeling. Wacht tot die beoordeeld zijn; je ontwerp blijft bewaard bij Concepten.' }) : null,
        h('p', { class: 'hint', text: 'Twee moderators kijken ernaar. Keuren ze het goed, dan komt het in de shop en verdien je Sparks als iemand het koopt.' }),
        h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Terug naar ontwerpen', onclick: () => go(1) }), send)));
  }
  // de vraag wat je wilt maken (bij Nieuw ontwerp, of via de knop met de soort bovenaan)
  function openPop() {
    if (step !== 1) return;
    popOpen = true; pop.hidden = false;
    const st = CR.data.settings;
    pop.replaceChildren(h('div', { class: 'panel crs-pop-box', role: 'dialog', 'aria-label': 'Wat wil je maken?' },
      h('div', { class: 'crs-pop-h' }, h('b', { text: 'Wat wil je maken?' }), h('button', { class: 'ghost sm', type: 'button', text: E ? 'Annuleren' : 'Sluiten', onclick: () => E ? closePop() : finish() })),
      E ? h('p', { class: 'hint', text: 'Kies je iets anders, dan begin je een nieuw ontwerp. Wat je nu hebt, blijft bewaard bij Concepten.' }) : null,
      h('div', { class: 'cr-cats' }, ...SHOP_CATS.map(c => h('button', { class: 'panel cr-cat' + (E?.cat === c.id ? ' on' : ''), type: 'button', onclick: () => pick(c.id) },
        crArt(c.id, FX_TEMPLATES[c.id] || {}), h('b', { text: c.t }),
        h('small', { text: (() => { const rs = CR.data.rarities.map(r => crRange(st, c.id, r)); return rs.length ? shopPrice(Math.min(...rs.map(x => x[0]))) + ' tot ' + shopPrice(Math.max(...rs.map(x => x[1]))) : ''; })() }))))));
    pop.querySelector('.cr-cat')?.focus();
  }
  function closePop() { popOpen = false; pop.hidden = true; pop.replaceChildren(); for (const u of tplUrls.splice(0)) URL.revokeObjectURL(u); }
  async function pick(cat) {
    if (E && E.cat === cat) return closePop();
    openTpl(cat);
  }
  // pb152: tweede vraag in de pop-up: met welk sjabloon begin je (of leeg)
  let tplUrls = [];
  function openTpl(cat) {
    const card = (tpl) => {
      const pv = h('div', { class: 'crs-tpl-pv' }, crArt(cat, crTplData(cat, tpl)));
      if (tpl?.o) (async () => {   // het voorbeeld met de onderdelen erop (de tekening wordt even in de browser gemaakt)
        const d = crTplData(cat, tpl);
        for (const [k, P] of Object.entries(crTplProj(cat, tpl, true))) { try { const a = await studio().artFrom(P); if (a) { tplUrls.push(a.u); d[k] = a; } } catch {} }
        if (pv.isConnected) pv.replaceChildren(crArt(cat, d));
      })();
      return h('button', { class: 'panel cr-cat crs-tpl' + (tpl ? '' : ' leeg'), type: 'button', onclick: () => choose(tpl) }, pv, h('b', { text: tpl ? tpl.t : 'Leeg beginnen' }),
        h('small', { text: tpl ? (tpl.o ? 'Kleuren, opmaak en onderdelen' : 'Kleuren en opmaak') : 'Standaardkleuren, niets getekend' }));
    };
    const choose = (tpl) => useTpl(cat, tpl);
    const ai = h('button', { class: 'panel cr-cat crs-tpl ai', type: 'button', onclick: () => openAI(cat) }, h('div', { class: 'crs-tpl-pv cr-ai-pv' }, h('span', { text: '✦' })),
      h('b', { text: 'AI-ontwerper' }), h('small', { text: 'Beschrijf wat je wilt' }));
    pop.replaceChildren(h('div', { class: 'panel crs-pop-box', role: 'dialog', 'aria-label': 'Kies een sjabloon' },
      h('div', { class: 'crs-pop-h' }, h('button', { class: 'ghost sm', type: 'button', text: '← Andere soort', onclick: () => openPop() }), h('b', { text: crCat(cat).t + ': kies een sjabloon' }),
        h('button', { class: 'ghost sm', type: 'button', text: E ? 'Annuleren' : 'Sluiten', onclick: () => E ? closePop() : finish() })),
      h('p', { class: 'hint', text: 'Een sjabloon is een begin: alles (kleuren, opmaak en onderdelen) kun je daarna aanpassen, verslepen of weghalen.' }),
      h('div', { class: 'cr-cats' }, card(null), ...(CR_TPL[cat] || []).map(card), ai)));
    pop.querySelector('.crs-tpl')?.focus();
  }
  // een nieuw ontwerp beginnen vanuit een sjabloon (of leeg, of wat de AI maakte)
  async function useTpl(cat, tpl, name) {
    pop.querySelectorAll('button, textarea').forEach(b => { b.disabled = true; });
    if (E) await saveNow();
    if (ended) return;
    const E1 = crFromTpl(cat, tpl);
    if (name) { E1.name = name; E1.touched = true; }
    closePop(); start(E1);
    // de tekeningen die nog niet in de studio open staan (zoals de banner) alvast maken, voor het voorbeeld en het insturen
    for (const [k, P] of Object.entries(E1.proj)) {
      if (stus[k]) continue;
      let a = null; try { a = await studio().artFrom(P); } catch {}
      if (a && E === E1 && !stus[k] && !E1.v[k]) E1.v[k] = a; else if (a) URL.revokeObjectURL(a.u);
    }
  }
  /* pb152b: de AI-ontwerper. Je beschrijft wat je wilt; de server vraagt Google Gemini om een ontwerp in dezelfde vorm als een sjabloon
     (kleuren, opmaak en onderdelen), controleert het en rekent pas af als er een bruikbaar ontwerp is. Daarna kun je alles nog aanpassen. */
  function openAI(cat) {
    popOpen = true; pop.hidden = false;
    let info = null, busy = false, last = '';
    const ta = h('textarea', { class: 'inp', maxlength: 300, rows: 3, placeholder: 'Bijv. een rustige oceaan bij nacht met zwevende kwallen en zachte blauwe kleuren', 'aria-label': 'Wat wil je?' });
    const cost = h('p', { class: 'hint cr-ai-cost', text: 'Even kijken wat het kost…' });
    const make = h('button', { class: 'glow', type: 'button', text: 'Ontwerp maken', disabled: true });
    const res = h('div', { class: 'cr-ai-res' });
    const can = () => info && info.on && info.left !== 0 && info.balance >= info.cost;
    const showInfo = () => {
      make.disabled = busy || !can() || Array.from(ta.value.trim()).length < 3;
      if (!info) return;
      const t = !info.on ? 'De AI-ontwerper staat nu uit.'
        : info.left === 0 ? 'Je hebt de AI-ontwerper vandaag al vaak genoeg gebruikt. Morgen kan het weer.'
        : (info.cost === 0 ? 'Gratis: je hebt nog ' + info.free + ' gratis ' + (info.free === 1 ? 'ontwerp' : 'ontwerpen') + ' (Prime, per 24 uur).'
          : 'Een ontwerp kost ' + spaSparks(info.cost) + '. Je hebt er ' + nlNum(info.balance) + '.' + (info.balance < info.cost ? ' Dat is te weinig.' : '') + (info.tier === 'free' ? ' Met Plus is het goedkoper, met Prime heb je er elke dag een paar gratis.' : ''))
          + (info.left > 0 ? ' Vandaag kun je nog ' + info.left + ' keer.' : '') + ' Je betaalt alleen als er een ontwerp uit komt.';
      cost.textContent = t;
    };
    ta.addEventListener('input', showInfo);
    const preview = (tpl) => {
      const pv = h('div', { class: 'crs-tpl-pv' }, crArt(cat, crTplData(cat, tpl)));
      (async () => {
        const d = crTplData(cat, tpl);
        for (const [k, P] of Object.entries(crTplProj(cat, tpl, true))) { try { const a = await studio().artFrom(P); if (a) { tplUrls.push(a.u); d[k] = a; } } catch {} }
        if (pv.isConnected) pv.replaceChildren(crArt(cat, d));
      })();
      return pv;
    };
    const run = async () => {
      const q = ta.value.trim();
      if (busy || !can() || Array.from(q).length < 3) return;
      busy = true; last = q; make.textContent = 'Bezig met ontwerpen…'; showInfo();
      res.replaceChildren(h('p', { class: 'hint', text: 'De AI denkt na. Dit duurt meestal een paar seconden.' }));
      try {
        const r = await pbCall('/api/shop-ai', { action: 'make', category: cat, prompt: q });
        if (!r?.design) throw new Error('Onverwacht antwoord van de server.');
        if (r.info) info = r.info;
        const tpl = { t: r.design.name || 'AI-ontwerp', d: r.design.d || {}, o: r.design.o || {} };
        if (!pop.isConnected || pop.hidden) return;
        res.replaceChildren(h('div', { class: 'panel cr-ai-out' }, preview(tpl),
          h('div', { class: 'cr-ai-meta' }, h('b', { text: tpl.t }), h('small', { class: 'hint', text: r.paid ? 'Betaald: ' + spaSparks(r.paid) + '.' : 'Dit was gratis.' }),
            h('small', { class: 'hint', text: 'Bij Gebruiken begin je met dit ontwerp; alles kun je daarna nog aanpassen.' }),
            h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', text: 'Nog een keer', onclick: () => { ta.value = last; run(); } }),
              h('button', { class: 'glow', type: 'button', text: 'Gebruiken', onclick: () => useTpl(cat, tpl, tpl.t) })))));
      } catch (e) {   // pb152c: de fout ook in het venster zelf, zodat je hem niet mist
        res.replaceChildren(h('p', { class: 'cr-why cr-ai-err', role: 'alert', text: e?.message || 'Dat lukte niet.' }));
      }
      busy = false; make.textContent = 'Ontwerp maken'; showInfo();
    };
    make.onclick = run;
    pop.replaceChildren(h('div', { class: 'panel crs-pop-box cr-ai', role: 'dialog', 'aria-label': 'AI-ontwerper' },
      h('div', { class: 'crs-pop-h' }, h('button', { class: 'ghost sm', type: 'button', text: '← Sjablonen', onclick: () => openTpl(cat) }), h('b', { text: '✦ AI-ontwerper' }),
        h('button', { class: 'ghost sm', type: 'button', text: E ? 'Annuleren' : 'Sluiten', onclick: () => E ? closePop() : finish() })),
      h('p', { class: 'hint', text: 'Beschrijf wat je wilt: kleuren, sfeer, dingen die erop moeten. De AI maakt een ontwerp met kleuren, opmaak en onderdelen, dat je daarna zelf nog kunt aanpassen.'
        + (E ? ' Gebruik je het, dan begin je een nieuw ontwerp; wat je nu hebt, blijft bewaard bij Concepten.' : '') }),
      ta, h('small', { class: 'hint cr-ai-priv', text: 'Wat je hier typt gaat naar Google Gemini; typ geen persoonlijke gegevens.' }), cost,
      h('div', { class: 'dlg-actions' }, make), res));
    ta.focus();
    pbCall('/api/shop-ai', { action: 'info' }).then(r => { info = r; showInfo(); }).catch(e => { cost.textContent = e?.message || 'De AI-ontwerper is nu niet bereikbaar.'; });
  }
  // het concept nu bewaren (als je iets hebt gedaan)
  async function saveNow() {
    clearTimeout(saveT);
    if (!E) return;
    if (Object.values(stus).some(a => a.dirty())) E.touched = true;
    if (stus[cur]) await syncArt(cur);
    if ((E.touched || E.did) && CR.edit === E) await draftSave(E);
  }
  function teardown() {
    if (ended) return;
    ended = true; clearTimeout(saveT); destroyStudios();
    document.removeEventListener('keydown', key);
    host.remove(); document.documentElement.classList.remove('stu-open');
    if (CR.close === teardown) CR.close = null;
  }
  async function finish() {
    await saveNow();
    CR.edit = null; CR.drafts = null; teardown(); paint();
  }
  const key = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && popOpen) { e.preventDefault(); E ? closePop() : finish(); } };
  document.addEventListener('keydown', key);
  CR.close = teardown;
  document.body.append(host); document.documentElement.classList.add('stu-open');
  if (E0) start(E0); else { drawTop(); openPop(); }
}

/* ---------- Admin -> Sparks > Editor: ontwerpen beoordelen en de instellingen ---------- */
async function rvLoad() {
  if (!spaPb() || RV.loading) return;
  RV.loading = true;
  try { const r = await pbCall('/api/shop-review', { action: 'list' }); if (!Array.isArray(r?.pending)) throw new Error('Onverwacht antwoord van de server.'); RV.data = r; RV.err = ''; }
  catch (e) { RV.err = e?.status === 404 ? 'De editor staat nog niet op de server: zet eerst de server-update op PocketBase.' : (e?.message || 'Laden mislukt.'); }
  RV.loading = false; RV.paint?.();
}
async function rvSave(body, msg) {
  if (RV.busy) return false;
  RV.busy = true; RV.paint?.();
  let ok = false;
  try { const r = await pbCall('/api/shop-review', body); if (!Array.isArray(r?.pending)) throw new Error('Onverwacht antwoord van de server.'); RV.data = r; ok = true; if (msg) toast(msg); SHOP.data = null; CR.data = null; }
  catch (e) { toast(e?.message || 'Dat lukte niet.'); }
  RV.busy = false; RV.paint?.();
  return ok;
}
/* pb152b: Admin -> Sparks > Editor: de AI-ontwerper (aan/uit, prijzen per abonnement, gratis beurten voor Prime, maximum per dag) */
function crAiAdmin() {
  const box = h('div', { class: 'panel spa-form cr-set cr-ai-set' });
  let cfg = null, busy = false, err = '';
  const num = (v, label) => { const i = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': label }); i.value = String(v); return i; };
  const paint = () => {
    if (!cfg) return box.replaceChildren(h('small', { class: 'hint', text: err || 'AI-instellingen laden…' }));
    const on = h('input', { type: 'checkbox', 'aria-label': 'AI-ontwerper aan' }); on.checked = cfg.on;
    const f = { costFree: num(cfg.costFree, 'Prijs gratis account'), costPlus: num(cfg.costPlus, 'Prijs Plus'), primeFree: num(cfg.primeFree, 'Gratis per 24 uur voor Prime'),
      costPrime: num(cfg.costPrime, 'Prijs Prime daarna'), dailyMax: num(cfg.dailyMax, 'Maximum per 24 uur') };
    const save = h('button', { class: 'glow sm', type: 'button', text: 'AI-instellingen opslaan', disabled: busy, onclick: async () => {
      const body = { action: 'settings', on: on.checked, ...Object.fromEntries(Object.entries(f).map(([k, i]) => [k, Number(i.value)])) };
      if (Object.values(body).some(v => typeof v === 'number' && (!Number.isInteger(v) || v < 0))) { toast('Vul overal een heel getal in (0 of meer).'); return; }
      busy = true; paint();
      try { const r = await pbCall('/api/shop-ai', body); if (r?.cfg) cfg = r.cfg; toast('AI-instellingen opgeslagen.'); } catch (e) { toast(e?.message || 'Dat lukte niet.'); }
      busy = false; paint();
    } });
    box.replaceChildren(
      h('label', { class: 'tog' }, h('span', { class: 'tog-text' }, h('b', { text: 'AI-ontwerper aan' }), h('small', { text: 'Gebruikers kunnen in de editor een ontwerp laten maken door Google Gemini.' })), on, h('i')),
      h('small', { class: 'hint', text: cfg.key ? 'Sleutel staat op de server. Model: ' + cfg.model + '.' : 'Er staat nog geen GEMINI_API_KEY op de server: zolang die er niet is, staat de AI-ontwerper voor iedereen uit.' }),
      spaField('Prijs voor een gratis account (Sparks)', f.costFree), spaField('Prijs voor Plus (Sparks)', f.costPlus),
      spaField('Prime: gratis ontwerpen per 24 uur', f.primeFree), spaField('Prime: prijs daarna (Sparks)', f.costPrime),
      spaField('Maximum per persoon per 24 uur (0 = geen maximum)', f.dailyMax),
      h('small', { class: 'hint', text: 'Er wordt alleen betaald als er een bruikbaar ontwerp uit komt. Mislukte pogingen tellen niet mee.' }),
      h('div', { class: 'intro-acts' }, save));
  };
  pbCall('/api/shop-ai', { action: 'info' }).then(r => { cfg = r?.cfg || null; err = cfg ? '' : 'Alleen moderators zien deze instellingen.'; paint(); })
    .catch(e => { err = (e?.message || 'Laden mislukte.') + ' (Staat de server-update van de AI-ontwerper erop?)'; paint(); });
  paint();
  return box;
}
function buildCreatorAdmin() {
  const box = h('div', { class: 'spa' });
  const aiBox = crAiAdmin();
  const paint = () => {
    const d = RV.data;
    if (!spaPb() || !d) return box.replaceChildren(spaNote(RV.err));
    const me = S.me.uid;
    const card = (s) => {
      const mine = s.uid === me, note = h('input', { class: 'inp', maxlength: 200, placeholder: 'Reden (verplicht bij afkeuren)', 'aria-label': 'Reden' }); note.value = RV.notes[s.id] || '';
      note.addEventListener('input', () => { RV.notes[s.id] = note.value; });
      const vote = async (v) => {
        const t = note.value.trim();
        if (v === 'reject' && t.length < 5) { toast('Schrijf bij afkeuren een korte reden voor de maker (minstens 5 tekens).'); note.focus(); return; }
        if (await rvSave({ action: 'vote', id: s.id, v, note: t }, v === 'approve' ? 'Goedgekeurd.' : 'Afgekeurd.')) delete RV.notes[s.id];
      };
      return h('div', { class: 'panel cr-rv rar-' + s.rarity },
        h('div', { class: 'cr-rv-art' }, crArt(s.category, s.data, true)),
        h('div', { class: 'cr-rv-main' },
          h('div', { class: 'qst-top' }, h('span', { class: 'shop-tags' }, rarTag(s.rarity), tierTag(s.tier)), h('span', { class: 'qst-rw', text: shopPrice(s.price) })),
          h('b', { class: 'qst-t', text: s.name }),
          h('small', { class: 'shop-cat', text: crCat(s.category).t + ' · door ' + s.makerName + ' · ' + dayLabel(new Date(s.at)).toLowerCase() }),
          s.description ? h('p', { class: 'cr-why', text: s.description }) : null,
          (() => {   // pb126: zeldzaamheid en prijs aanpassen (de maker krijgt een melding)
            const tp = tierPicker(d.settings.tiers, s.tier, s.rarity, () => show()), sel = tp.rs;   // pb176: abonnement + zeldzaamheid
            tp.ts.classList.add('sm'); sel.classList.add('sm');
            const pi = h('input', { class: 'inp sm', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': 'Prijs' }); pi.value = String(s.price);
            const hint = h('small', { class: 'hint' });
            const show = () => { const r = crRange(d.settings, s.category, sel.value); hint.textContent = 'Normaal bij deze zeldzaamheid: ' + shopPrice(r[0]) + ' tot ' + shopPrice(r[1]) + '.'; };
            show();
            return h('div', { class: 'cr-rv-edit' }, tp.ts, sel, pi, h('button', { class: 'ghost sm', type: 'button', text: 'Aanpassen', disabled: RV.busy,
              onclick: () => { const v = Number(pi.value); if (!Number.isInteger(v) || v < 0) { toast('Vul een prijs in (een heel getal).'); pi.focus(); return; } rvSave({ action: 'edit', id: s.id, rarity: sel.value, tier: tp.tier(), price: v }, 'Aangepast. De maker krijgt een melding.'); } }), hint);
          })(),
          h('div', { class: 'cr-votes' }, ...(s.votes.length ? s.votes.map(v => h('span', { class: 'lg-chip' + (v.v === 'approve' ? ' ok' : ' bad'), title: v.note || '', text: (v.by === me ? 'Jij' : v.byName) + ': ' + (v.v === 'approve' ? 'voor' : 'tegen') + (v.v === 'reject' && v.note ? ' (' + v.note + ')' : '') })) : [h('small', { text: 'Nog geen stemmen.' })])),
          mine ? h('small', { class: 'hint', text: 'Jouw eigen ontwerp: telt als jouw goedkeuring. De volgende moderator beslist (bij 1-1 de derde).' })
            : s.mine ? h('small', { class: 'hint', text: 'Je hebt al gestemd. ' + (s.yes === 1 && s.no === 1 ? 'Het is 1-1: een derde moderator beslist.' : 'Er is nog een stem nodig.') })
            : h('div', { class: 'cr-rv-act' }, note, h('button', { class: 'glow sm', type: 'button', text: 'Goedkeuren', disabled: RV.busy, onclick: () => vote('approve') }),
              h('button', { class: 'ghost sm danger', type: 'button', text: 'Afkeuren', disabled: RV.busy, onclick: () => vote('reject') }))));
    };
    // instellingen
    const st = d.settings;
    const num = (v, label) => { const i = h('input', { class: 'inp', type: 'number', min: 0, step: 1, inputmode: 'numeric', 'aria-label': label }); i.value = String(v); return i; };
    const roy = num(st.royalty, 'Aandeel van de maker in procent'), disc = num(st.discount, 'Korting voor de maker in procent');
    const pr = Object.fromEntries(SHOP_CATS.map(c => [c.id, [num(st.prices[c.id][0], 'Minimumprijs ' + c.t), num(st.prices[c.id][1], 'Maximumprijs ' + c.t)]]));
    // pb126: per zeldzaamheid: mogen makers hem kiezen, en voor welke prijs
    const rr = Object.fromEntries(RARITY.map(r => { const x = st.rarities?.[r.id] || { on: r.id !== 'sparkling', min: 0, max: 100000 }; const cb = h('input', { type: 'checkbox', 'aria-label': r.t + ' mag gekozen worden' }); cb.checked = x.on; return [r.id, [cb, num(x.min, 'Minimumprijs ' + r.t), num(x.max, 'Maximumprijs ' + r.t)]]; }));
    // pb176: per abonnement de laagste en hoogste zeldzaamheid (een oudere server stuurt `tiers` niet mee: dan staat dit er niet)
    const rarSel = (v, label) => { const x = h('select', { class: 'inp', 'aria-label': label }, ...RARITY.map((r, i) => h('option', { value: String(i), text: r.t }))); x.value = String(v); return x; };
    const tr = st.tiers ? Object.fromEntries(SHOP_TIERS.map(t => [t.id, [rarSel(st.tiers[t.id][0], 'Laagste zeldzaamheid ' + t.t), rarSel(st.tiers[t.id][1], 'Hoogste zeldzaamheid ' + t.t)]])) : null;
    if (tr) tr.free[0].disabled = true;   // Gratis begint altijd bij Common
    const saveSt = h('button', { class: 'glow sm', type: 'button', text: 'Instellingen opslaan', disabled: RV.busy, onclick: () => {
      const prices = Object.fromEntries(SHOP_CATS.map(c => [c.id, pr[c.id].map(i => Number(i.value))]));
      const rarities = Object.fromEntries(RARITY.map(r => [r.id, { on: rr[r.id][0].checked, min: Number(rr[r.id][1].value), max: Number(rr[r.id][2].value) }]));
      const tiers = tr ? Object.fromEntries(SHOP_TIERS.map(t => [t.id, tr[t.id].map(x => Number(x.value))])) : null;
      rvSave({ action: 'settings', royalty: Number(roy.value), discount: Number(disc.value), prices, ...(st.rarities ? { rarities } : {}), ...(tiers ? { tiers } : {}) }, 'Instellingen van de editor opgeslagen.');
    } });
    box.replaceChildren(...[
      h('p', { class: 'hint', text: 'Gebruikers kunnen bij Sparks -> Maken zelf items ontwerpen. Een ontwerp komt pas in de shop als twee moderators het goedkeuren; zijn ze het oneens, dan beslist een derde. Een moderator die zelf iets instuurt, keurt het daarmee al goed: de volgende moderator beslist (bij afkeuren de derde). Bij afkeuren krijgt de maker de reden in zijn meldingen.' }),
      h('h4', { class: 'spa-dec-h', text: 'Te beoordelen — ' + d.pending.length }),
      d.pending.length ? h('div', { class: 'cr-rv-list' }, ...d.pending.map(card)) : h('p', { class: 'hint', text: 'Er wacht niets op een beoordeling.' }),
      h('h4', { class: 'spa-dec-h', text: 'Instellingen' }),
      h('div', { class: 'panel spa-form cr-set' },
        spaField('Aandeel van de maker per verkoop (%)', roy), spaField('Korting voor de maker op zijn eigen items (%)', disc),
        h('small', { class: 'hint', text: 'De rest van de prijs verdwijnt gewoon. De maker kiest zijn prijs tussen het minimum en maximum van de categorie:' }),
        h('div', { class: 'cr-set-grid' }, h('b', { text: 'Categorie' }), h('b', { text: 'Min' }), h('b', { text: 'Max' }),
          ...SHOP_CATS.flatMap(c => [h('span', { text: c.t }), pr[c.id][0], pr[c.id][1]])),
        st.rarities ? h('small', { class: 'hint', text: 'Zeldzaamheden die makers mogen kiezen (iedereen, niet alleen moderators), met de prijs per zeldzaamheid. Een maker kiest zijn prijs waar de grenzen van de categorie en de zeldzaamheid overlappen; overlappen ze niet, dan gelden die van de zeldzaamheid.' }) : null,
        st.rarities ? h('div', { class: 'cr-set-grid rar' }, h('b', { text: 'Zeldzaamheid' }), h('b', { text: 'Min' }), h('b', { text: 'Max' }),
          ...RARITY.flatMap(r => [h('label', { class: 'cr-set-rar' }, rr[r.id][0], rarTag(r.id)), rr[r.id][1], rr[r.id][2]])) : null,
        tr ? h('small', { class: 'hint', text: 'Abonnementen: elk item in de shop (ook die van moderators) is voor Gratis, Infinitum+ of Prime. Kies per abonnement de laagste en hoogste zeldzaamheid. Kopen kan alleen met dat abonnement of hoger, en zonder abonnement kan niemand iets boven het maximum van Gratis kopen. Wat iemand al heeft, houdt hij.' }) : null,
        tr ? h('div', { class: 'cr-set-grid' }, h('b', { text: 'Abonnement' }), h('b', { text: 'Laagste' }), h('b', { text: 'Hoogste' }),
          ...SHOP_TIERS.flatMap(t => [h('span', { text: t.t }), tr[t.id][0], tr[t.id][1]])) : null,
        h('div', { class: 'intro-acts' }, saveSt)),
      h('h4', { class: 'spa-dec-h', text: 'AI-ontwerper' }), aiBox,
      d.decided.length ? h('h4', { class: 'spa-dec-h', text: 'Laatst beslist' }) : null,
      d.decided.length ? h('div', { class: 'cr-done' }, ...d.decided.map(s => h('div', { class: 'cr-done-it' },
        h('span', { class: 'lg-chip' + (s.status === 'approved' ? ' ok' : ' bad'), text: s.status === 'approved' ? 'In de shop' : 'Afgekeurd' }),
        h('b', { text: s.name }), h('small', { text: crCat(s.category).t + ' · door ' + s.makerName + (s.status === 'rejected' && s.note ? ' · ' + s.note : '') })))) : null].filter(Boolean));
  };
  RV.paint = paint;
  paint(); rvLoad();
  return box;
}


/* =====================  account, apparaten, vergeten, voorwaarden (v0.10)  =====================
   Apparaten: sessions/{uid}/devices/{apparaat-id}  { name, createdAt, lastActive, revoked }
   "Uitloggen" op een ander apparaat zet revoked = true; dat apparaat luistert naar zijn eigen document en logt zichzelf uit
   (meteen als het online is, anders zodra de app weer opent). Legal: legal/{terms|privacy|rules} { text, updatedAt, by }. */
const DEV = { id: null, unsub: null, timer: null, list: [], loaded: false, retry: false, err: '' };
const deviceId = () => {
  try {
    let id = localStorage.getItem('infinitum-device');
    if (!/^[A-Za-z0-9-]{16,64}$/.test(id || '')) { id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 14) + 'xxxx'); localStorage.setItem('infinitum-device', id); }
    return id;
  } catch { return 'tmp-' + Math.random().toString(36).slice(2, 18).padEnd(16, 'x'); }
};
function deviceName() {
  const u = navigator.userAgent;
  const br = /Edg\//.test(u) ? 'Edge' : /OPR\/|Opera/.test(u) ? 'Opera' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'Browser';
  const os = /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS X|Macintosh/.test(u) ? 'macOS' : /Linux|CrOS/.test(u) ? 'Linux' : 'onbekend systeem';
  return `${br} op ${os}${isStandalone() ? ' (app)' : ''}`.slice(0, 60);
}
const devRef = (uid, id) => doc(db, 'sessions', uid, 'devices', id);

async function deviceStart(user) {
  DEV.id = deviceId();
  const ref = devRef(user.uid, DEV.id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data().revoked) {
      await deleteDoc(ref).catch(() => {});
      await signOut(auth);
      $('#aErr').textContent = 'Je bent op dit apparaat uitgelogd vanaf een ander apparaat.';
      return false;
    }
    await setDoc(ref, { name: deviceName(), createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(), lastActive: serverTimestamp(), revoked: false });
  } catch (e) { console.warn('Apparaatlijst:', e); return true; }   // een fout hier mag inloggen nooit blokkeren
  DEV.unsub = onSnapshot(ref, s => { if (s.exists() && s.data().revoked) deviceKicked(); }, () => {});
  DEV.timer = setInterval(() => updateDoc(ref, { lastActive: serverTimestamp() }).catch(() => {}), 30 * 60 * 1000);
  return true;
}
function deviceStop() { DEV.loaded = false; DEV.retry = false; DEV.err = ''; DEV.unsub?.(); DEV.unsub = null; clearInterval(DEV.timer); DEV.timer = null; }
async function deviceLogout() {
  const uid = S.me?.uid; deviceStop();
  if (uid && DEV.id) { try { await deleteDoc(devRef(uid, DEV.id)); } catch {} }
}
async function deviceKicked() {
  const uid = S.me?.uid; deviceStop();
  if (uid) { try { await deleteDoc(devRef(uid, DEV.id)); } catch {} }
  await signOut(auth);
  $('#aErr').textContent = 'Je bent op dit apparaat uitgelogd vanaf een ander apparaat.';
}

function devicesBox() {
  const box = h('div', { class: 'dev-list' });
  const uid = S.me.uid;
  const paint = () => {
    if (!box.isConnected && box.dataset.ok) return;
    box.dataset.ok = '1';
    const list = [...DEV.list].sort((a, b) => (b.lastActive?.toMillis?.() || 0) - (a.lastActive?.toMillis?.() || 0));
    const others = list.filter(d => d.id !== DEV.id && !d.revoked);
    const rows = list.map(d => {
      const me = d.id === DEV.id, last = d.lastActive?.toDate?.();
      const btn = me ? h('span', { class: 'dev-now', text: 'Dit apparaat' })
        : d.revoked ? h('button', { class: 'ghost sm', type: 'button', text: 'Verwijderen', onclick: () => deleteDoc(devRef(uid, d.id)).catch(e => toast(fbErr(e))) })
        : h('button', { class: 'ghost sm', type: 'button', text: 'Uitloggen', onclick: (ev) => { ev.target.disabled = true; updateDoc(devRef(uid, d.id), { revoked: true }).catch(e => { toast(fbErr(e)); ev.target.disabled = false; }); } });
      return h('div', { class: 'dev-row' },
        h('span', { class: 'dev-ic', html: /Android|iOS/.test(d.name || '') ? I.phone : I.monitor }),
        h('span', { class: 'item-text' }, h('b', { text: d.name || 'Onbekend apparaat' }),
          h('small', { text: d.revoked ? 'Uitloggen aangevraagd; gebeurt zodra het apparaat online is' : (last ? 'Laatst actief: ' + dayLabel(last) + ' ' + tf.format(last) : 'Zojuist') })),
        btn);
    });
    box.replaceChildren(...(rows.length ? rows : [h('p', { class: 'hint', text: DEV.err || (DEV.loaded ? 'Dit apparaat wordt aangemeld…' : 'Laden…') })]),
      ...(others.length ? [h('button', { class: 'ghost sm', type: 'button', text: 'Alle andere apparaten uitloggen', onclick: async () => {
        try { const b = writeBatch(db); others.forEach(d => b.update(devRef(uid, d.id), { revoked: true })); await b.commit(); } catch (e) { toast(fbErr(e)); }
      } })] : []),
      h('p', { class: 'hint', text: 'Een apparaat dat je uitlogt, wordt uitgelogd zodra het online is of de app opent. Denk je dat iemand anders bij je account kan? Wijzig dan ook je wachtwoord.' }));
  };
  S.unsub.devs?.();
  S.unsub.devs = onSnapshot(collection(db, 'sessions', uid, 'devices'), snap => {
    DEV.list = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); DEV.loaded = true; paint();
    // dit apparaat staat er nog niet in (bijv. de aanmelding bij het inloggen mislukte): nu alsnog aanmelden, en een echte fout tonen
    if (!snap.metadata.hasPendingWrites && !DEV.list.some(d => d.id === DEV.id) && !DEV.retry) {
      DEV.retry = true;
      setDoc(devRef(uid, DEV.id || deviceId()), { name: deviceName(), createdAt: serverTimestamp(), lastActive: serverTimestamp(), revoked: false })
        .catch(e => { DEV.err = 'Dit apparaat kon niet worden aangemeld: ' + fbErr(e); paint(); });
    }
  }, e => box.replaceChildren(h('p', { class: 'hint', text: fbErr(e) })));
  return box;
}

/* --- account vergeten (Firebase stuurt zelf de mail; jij hebt geen eigen mailserver nodig) --- */
function openForgot(prefill) {
  const mail = h('input', { class: 'inp', type: 'email', autocomplete: 'email', placeholder: 'jij@voorbeeld.nl', value: prefill || '' });
  const msg = h('p', { class: 'acc-note' }), go = h('button', { class: 'glow', type: 'button', text: 'Stuur herstelmail' });
  go.onclick = async () => {
    const e = mail.value.trim();
    if (!e) { msg.textContent = 'Vul je e-mailadres in.'; return; }
    go.disabled = true; msg.className = 'acc-note';
    try { await sendPasswordResetEmail(auth, e); }
    catch (ex) { if (ex.code !== 'auth/user-not-found') { msg.textContent = authErr(ex) || 'Versturen mislukt.'; go.disabled = false; return; } }
    msg.className = 'acc-ok';
    msg.textContent = 'Als dit adres bij een account hoort, is er een mail met een herstellink onderweg. Kijk ook in je spam.';
    go.disabled = false;
  };
  openDialog(h('h3', { text: 'Account of wachtwoord vergeten' }),
    h('p', { class: 'sub', text: 'Vul het e-mailadres van je account in. Je krijgt een link waarmee je een nieuw wachtwoord kiest. Log je in met Google, dan kun je je wachtwoord via Google herstellen.' }),
    h('div', { class: 'acc-form' }, mail, msg),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' }), go));
}

/* --- account: e-mail, wachtwoord, verwijderen --- */
const hasPassword = () => !!auth.currentUser?.providerData.some(p => p.providerId === 'password');
async function reauth(pass) {
  const u = auth.currentUser;
  if (hasPassword()) {
    if (!pass) throw { code: 'x', message: 'Vul je huidige wachtwoord in.' };
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pass));
  } else await reauthenticateWithPopup(u, googleProvider);
}
const accErr = (ex) => ex?.code === 'x' ? ex.message : ex?.code === 'auth/requires-recent-login' ? 'Log opnieuw in en probeer het nog eens.' : authErr(ex) || 'Er ging iets mis.';

function accountItems(item) {
  const u = auth.currentUser, pw = hasPassword();
  const out = [];
  const field = (ph, type = 'password', ac = 'off') => h('input', { class: 'inp', type, placeholder: ph, autocomplete: ac, maxlength: 128 });
  const form = (msg, btn, ...inputs) => h('div', { class: 'acc-form' }, ...inputs, msg, btn);
  if (!pw) {
    out.push(item('account e-mail wachtwoord google', true, h('p', { class: 'set-lbl', text: 'Inloggen met Google' }),
      h('p', { class: 'acc-note', text: `Je logt in met Google (${u?.email || ''}). Je e-mailadres en wachtwoord beheer je in je Google-account.` })));
  } else {
    const nm = field('Nieuw e-mailadres', 'email', 'email'), cp = field('Huidig wachtwoord', 'password', 'current-password');
    const m1 = h('p', { class: 'acc-note', text: `Nu: ${u.email}` }), b1 = h('button', { class: 'ghost', type: 'button', text: 'E-mailadres wijzigen' });
    b1.onclick = async () => {
      m1.className = 'acc-note'; b1.disabled = true;
      try {
        const e = nm.value.trim(); if (!/^\S+@\S+\.\S+$/.test(e)) throw { code: 'x', message: 'Dit e-mailadres klopt niet.' };
        await reauth(cp.value); await verifyBeforeUpdateEmail(auth.currentUser, e);
        m1.className = 'acc-ok'; m1.textContent = `We hebben een bevestigingsmail naar ${e} gestuurd. Klik op de link erin; daarna log je in met het nieuwe adres.`; nm.value = cp.value = '';
      } catch (ex) { m1.textContent = accErr(ex); } finally { b1.disabled = false; }
    };
    out.push(item('account e-mail wijzigen', false, h('p', { class: 'set-lbl', text: 'E-mailadres' }), form(m1, b1, nm, cp)));

    const c2 = field('Huidig wachtwoord', 'password', 'current-password'), n2 = field('Nieuw wachtwoord (minimaal 6 tekens)', 'password', 'new-password'), r2 = field('Herhaal nieuw wachtwoord', 'password', 'new-password');
    const m2 = h('p', { class: 'acc-note' }), b2 = h('button', { class: 'ghost', type: 'button', text: 'Wachtwoord wijzigen' });
    b2.onclick = async () => {
      m2.className = 'acc-note'; b2.disabled = true;
      try {
        if (n2.value.length < 6) throw { code: 'x', message: 'Kies een wachtwoord van minimaal 6 tekens.' };
        if (n2.value !== r2.value) throw { code: 'x', message: 'De twee nieuwe wachtwoorden zijn niet gelijk.' };
        await reauth(c2.value); await updatePassword(auth.currentUser, n2.value);
        m2.className = 'acc-ok'; m2.textContent = 'Je wachtwoord is gewijzigd.'; c2.value = n2.value = r2.value = '';
      } catch (ex) { m2.textContent = accErr(ex); } finally { b2.disabled = false; }
    };
    out.push(item('account wachtwoord wijzigen', false, h('p', { class: 'set-lbl', text: 'Wachtwoord' }), form(m2, b2, c2, n2, r2)));
  }
  const del = h('button', { class: 'btn-danger', type: 'button', text: 'Account verwijderen', onclick: openDeleteAccount });
  const el = item('account verwijderen opzeggen', true, h('p', { class: 'set-lbl', text: 'Account verwijderen' }),
    h('p', { class: 'acc-note', text: 'Verwijdert je profiel, vriendschappen, berichten en servers die jij hebt gemaakt. Dit kan niet ongedaan worden gemaakt.' }), del);
  el.classList.add('acc-danger');
  out.push(el);
  return out;
}

function openDeleteAccount() {
  const name = S.profile?.username || '';
  const conf = h('input', { class: 'inp', autocomplete: 'off', placeholder: `Typ "${name}" om te bevestigen` });
  const pass = hasPassword() ? h('input', { class: 'inp', type: 'password', autocomplete: 'current-password', placeholder: 'Je wachtwoord' }) : null;
  const err = h('p', { class: 'err' }), go = h('button', { class: 'btn-danger', type: 'button', text: 'Definitief verwijderen' });
  go.onclick = async () => {
    err.textContent = '';
    if (conf.value.trim().toLowerCase() !== name.toLowerCase()) { err.textContent = 'Typ je gebruikersnaam precies zoals hij er staat.'; return; }
    go.disabled = true;
    try { await deleteAccount(pass?.value || ''); closeDialog(); }
    catch (ex) { err.textContent = accErr(ex); go.disabled = false; }
  };
  openDialog(h('h3', { text: 'Account verwijderen?' }),
    h('p', { class: 'sub', text: 'Dit is definitief. Je profiel, vriendschappen, berichten en je eigen servers worden verwijderd.' }),
    h('div', { class: 'acc-form' }, conf, pass, err),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}

async function deleteAccount(pass) {
  const user = auth.currentUser, uid = user.uid;
  const lower = S.profile?.usernameLower || String(S.profile?.username || '').toLowerCase();
  await reauth(pass);                     // verplicht: Firebase wil een recente login voor het verwijderen
  try { await presenceGoOffline(); } catch {}
  teardown();                             // luisteraars stoppen, anders schrijven ze nog naar je (bijna verwijderde) account
  if (BACKEND === 'pocketbase') {         // stap 10: de server ruimt alles in één keer op (profiel, naam, instellingen, berichten, vriendschappen, servers)
    const res = await pbDeleteAccount();
    if (res && res.failed && res.failed.length) console.warn('Verwijderen: niet alles gelukt', res.failed);
  } else {
    const gone = [doc(db, 'users', uid), doc(db, 'settings', uid), doc(db, 'presenceSettings', uid), doc(db, 'presence', uid), doc(db, 'presence', uid + '_m'), devRef(uid, DEV.id || deviceId())];
    if (lower) gone.unshift(doc(db, 'usernames', lower));
    for (const r of gone) { try { await deleteDoc(r); } catch (e) { console.warn('Verwijderen', r.path, e); } }
  }
  await deleteUser(user);                 // Firestore: de Cloud Function ruimt daarna de rest op (berichten, vriendschappen, servers)
  toast('Je account is verwijderd.');
}

/* --- admin: voorwaarden bewerken zit in js/admin-tools.js (ADMT.buildLegalEditor) --- */

/* =====================  blokkeren en melden (v0.18)  =====================
   blocks/<jouw uid>_<hun uid>  { blocker, blocked, blockedName, createdAt }   (alleen jij leest ze; de ander merkt niets)
     Blokkeren verwijdert de vriendschap (en dus de DM-chat), de ander kan je geen verzoek meer sturen (firestore.rules) en berichten
     van een geblokkeerde in servers worden verborgen (met "Toch tonen"). Deblokkeren: onderaan bij Friends.
   reports/<m_<melder>_<bericht> | u_<melder>_<gebruiker>>  { type: message|user, reporterUid, reporterName, targetUid, targetName, reasons[], note,
     ctx{ kind, mid, chatId|sid+sname+cid+cname, text, img, at, before[{n,t}] }, status: open|review|done,
     + door moderators: plan, planBy, reviewBy, noteCount, outcome, outcomeNote, handledBy, handledByName, handledAt, updatedAt }
   reports/<id>/notes/<id>  { by, byName, text, plan, createdAt }   (reacties van moderators onderling, alleen admins)
   Alleen moderators lezen meldingen. De gemelde ziet nooit wie meldde; de melder krijgt een anonieme melding bij het besluit. */
const REPORT_REASONS = ['Spam of reclame', 'Beledigen, pesten of intimideren', 'Haat of discriminatie', 'Ongepaste of schokkende inhoud',
  'Oplichting of verdacht gedrag', 'Doen alsof je iemand anders bent', 'Persoonlijke gegevens van anderen delen', 'Iets anders'];
const RPT_PLANS = { investigate: 'Ik ga dit onderzoeken', watch: 'In de gaten houden', delete: 'Bericht verwijderen', warn: 'De persoon waarschuwen',
  timeout: 'Time-out geven', ban: 'Ban geven', none: 'Geen actie nodig' };
const RPT_OUTCOMES = { action: 'Er is actie ondernomen', none: 'Geen overtreding gevonden', evidence: 'Onvoldoende bewijs', dup: 'Al eerder afgehandeld' };
const RPT_STATUS = { open: 'Open', review: 'In behandeling', done: 'Afgehandeld' };
const RPT_BEFORE = 20, RPT_AFTER = 10, RPT_TAKEOVER_MS = 30 * 60000;   // pb160: berichtgeschiedenis bij een melding, en na 30 minuten overnemen
const RPT = { ctxOpen: new Set(), open: [], done: [], doneReady: false, expanded: new Set(), notes: {}, noteUnsub: {}, paint: null, dirty: false, acted: {}, view: 'open' };   // pb159: acted = wat je in stap 2 deed

async function blockUser(uid, name) {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'blocks', S.me.uid + '_' + uid), { blocker: S.me.uid, blocked: uid, blockedName: String(name || 'Onbekend').slice(0, 20), createdAt: serverTimestamp() });
    const fr = S.friendships.find(f => f.id === pairId(S.me.uid, uid));
    if (fr) batch.delete(doc(db, 'friendships', fr.id));   // vriend, of open verzoek, weg
    await batch.commit();
    if (fr) { try { STK.onUnfriend(fr.id); } catch {} }
    toast(`${name || 'Gebruiker'} is geblokkeerd.`);
    return true;
  } catch (e) { toast(fbErr(e)); return false; }
}
async function unblockUser(uid) {
  try { await deleteDoc(doc(db, 'blocks', S.me.uid + '_' + uid)); toast('Deblokkeerd. Jullie zijn geen vrienden meer; stuur zo nodig een nieuw verzoek.'); }
  catch (e) { toast(fbErr(e)); }
}
function confirmBlock(uid, name) {
  if (!uid || uid === S.me.uid) return;
  const n = String(name || 'Deze gebruiker');
  const go = h('button', { class: 'btn-no', type: 'button', text: 'Blokkeren' });
  go.onclick = async () => { go.disabled = true; if (await blockUser(uid, n)) closeDialog(); else go.disabled = false; };
  openDialog(h('h3', { text: `${n} blokkeren?` }),
    h('p', { class: 'sub', text: 'Jullie zijn dan geen vrienden meer en ' + n + ' kan je geen vriendschapsverzoek of berichten meer sturen. In servers worden berichten van deze persoon voor jou verborgen. De ander krijgt hier geen melding van. Je kunt dit altijd ongedaan maken onder Friends.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}
function removeFriend(f) {
  const n = otherName(f);
  const go = h('button', { class: 'btn-no', type: 'button', text: 'Verwijderen' });
  go.onclick = async () => {
    go.disabled = true;
    try { await deleteDoc(doc(db, 'friendships', f.id)); STK.onUnfriend(f.id); closeDialog(); toast(`${n} is geen vriend meer.`); }
    catch (e) { toast(fbErr(e)); go.disabled = false; }
  };
  openDialog(h('h3', { text: `${n} verwijderen als vriend?` }),
    h('p', { class: 'sub', text: 'De chat verdwijnt voor jullie allebei. Je kunt later opnieuw een verzoek sturen. Wil je niet meer lastiggevallen worden, kies dan Blokkeren.' }),
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}
// menu bij een persoon (chatkop): profiel, verwijderen, blokkeren, melden
function openUserMenu(x, y, uid, name) {
  const f = accepted().find(a => otherId(a) === uid);
  openCtx(Math.max(8, x), y, [
    { icon: I.user, label: 'Profiel bekijken', run: () => openProfile(uid) },
    f ? { icon: I.trash, label: 'Vriend verwijderen', danger: true, run: () => removeFriend(f) } : null,
    isBlocked(uid) ? { icon: I.ban, label: 'Deblokkeren', run: () => unblockUser(uid) } : { icon: I.ban, label: 'Blokkeren', danger: true, run: () => confirmBlock(uid, name) },
    { icon: I.flag, label: 'Gebruiker melden', danger: true, run: () => openReportUser(uid, name) }
  ].filter(Boolean));
}
function renderBlockList() {
  const box = $('#blockList'); if (!box) return;
  if (!BLK.list.length) { box.replaceChildren(); return; }
  box.replaceChildren(h('h3', { class: 'sec', text: `Geblokkeerd — ${BLK.list.length}` }),
    ...BLK.list.map(b => h('div', { class: 'row' }, avatar(b.blocked, PROF[b.blocked]?.username || b.blockedName, 42, true),
      h('span', { class: 'item-text' }, h('b', { text: PROF[b.blocked]?.username || b.blockedName || 'Onbekend' }), h('small', { text: 'geblokkeerd' })),
      h('div', { class: 'row-actions' }, h('button', { class: 'ghost sm', type: 'button', text: 'Deblokkeren', onclick: () => unblockUser(b.blocked) })))));
  loadProfiles(BLK.list.map(b => b.blocked));
}

// --- melden ---
function msgCtx(m) {
  const c = S.chat, list = Object.values(c.byId || {}).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  const i = list.findIndex(x => x.id === m.id);
  // pb160: tot 20 berichten ervoor en 10 erna (moderators zien er standaard 3 en klikken op Meer bekijken)
  const one = (x) => ({ n: String(PROF[x.uid]?.username || x.name || 'Onbekend').slice(0, 20), t: snippet(x.invite ? '✉️ Serveruitnodiging' : x.image && !x.text ? '[foto]' : x.text, 200) });
  const before = list.slice(Math.max(0, i - RPT_BEFORE), Math.max(0, i)).map(one), after = i < 0 ? [] : list.slice(i + 1, i + 1 + RPT_AFTER).map(one);
  const ctx = { kind: c.type, mid: String(m.id), text: String(m.invite ? '✉️ Serveruitnodiging' : m.text || '').slice(0, 500), img: m.image ? (safeMedia(m.image.url) || '').slice(0, 500) : '', at: m.createdAt?.toMillis?.() || Date.now(), before };
  if (after.length) ctx.after = after;
  if (c.type === 'dm') ctx.chatId = String(c.id);
  else { const s = serverInfo(c.id); ctx.sid = String(c.id); ctx.sname = String(s?.name || '').slice(0, 40); ctx.cid = String(c.cid || GENERAL); ctx.cname = String(chanById(s, c.cid)?.name || 'algemeen').slice(0, 40); }
  return ctx;
}
function openReportMessage(m) {
  const name = String(PROF[m.uid]?.username || m.name || 'Onbekend').slice(0, 20);
  openReportDialog({ type: 'message', uid: m.uid, name, ctx: msgCtx(m) });
}
const openReportUser = (uid, name) => openReportDialog({ type: 'user', uid, name: String(name || 'Onbekend').slice(0, 20) });

function openReportDialog({ type, uid, name, ctx }) {
  if (!uid || uid === S.me.uid) return;
  const boxes = REPORT_REASONS.map(t => { const cb = h('input', { type: 'checkbox', value: t }); return h('label', { class: 'up-check' }, cb, h('span', { text: t })); });
  const note = h('textarea', { class: 'inp', rows: 3, maxlength: 300, placeholder: 'Wat is er gebeurd? (optioneel, maar helpt de moderators)' });
  const blockCb = h('input', { type: 'checkbox' }); blockCb.checked = false;
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-no', type: 'button', text: 'Melden' });
  boxes.forEach(l => l.firstChild.addEventListener('change', () => { if (boxes.filter(b => b.firstChild.checked).length > 3) { l.firstChild.checked = false; err.textContent = 'Kies maximaal 3 redenen.'; } else err.textContent = ''; }));
  go.onclick = async () => {
    err.textContent = '';
    const reasons = boxes.map(l => l.firstChild).filter(c => c.checked).map(c => c.value);
    if (!reasons.length) { err.textContent = 'Kies minstens één reden.'; return; }
    go.disabled = true;
    try {
      const id = type === 'message' ? `m_${S.me.uid}_${ctx.mid}` : `u_${S.me.uid}_${uid}`;
      const data = { type, reporterUid: S.me.uid, reporterName: String(S.profile?.username || 'Onbekend').slice(0, 20), targetUid: uid, targetName: name,
        reasons, note: note.value.trim().slice(0, 300), status: 'open', createdAt: serverTimestamp() };
      if (type === 'message') data.ctx = ctx;
      try { await setDoc(doc(db, 'reports', id), data); }
      catch (e) {   // pb160: een server van voor pb160 accepteert maar 3 berichten ervoor en niets erna: dan zo versturen
        if (type !== 'message' || !/kloppen niet/.test(String(e?.message))) throw e;
        const { after, ...rest } = ctx; data.ctx = { ...rest, before: (ctx.before || []).slice(-3) };
        await setDoc(doc(db, 'reports', id), data);
      }
      if (blockCb.checked) await blockUser(uid, name);
      closeDialog();
      toast('Bedankt, je melding is verstuurd naar de moderators. De gemelde persoon ziet niet dat jij dit was.');
    } catch (e) {
      err.textContent = String(e?.code || '').includes('permission-denied') ? 'Dit kon niet worden verstuurd. Heb je dit al gemeld? Dan kijken de moderators er al naar.' : fbErr(e);
      go.disabled = false;
    }
  };
  const quote = type === 'message' ? h('div', { class: 'rpt-quote' }, h('small', { text: `Bericht van ${name}` }), h('p', { text: ctx.img && isMediaText(ctx.text) ? ctx.text : snippet(ctx.text, 240) })) : null;
  openDialog(h('h3', { text: type === 'message' ? 'Bericht melden' : `${name} melden` }),
    h('p', { class: 'sub', text: 'Alleen moderators zien je melding. De gemelde persoon hoort nooit dat jij het was.' + (type === 'message' ? ' Het bericht en tot 20 berichten ervoor en 10 erna worden meegestuurd, zodat moderators kunnen zien wat er speelde.' : '') }),
    quote, h('label', { class: 'lbl', text: 'Reden (maximaal 3)' }), h('div', { class: 'mod-reasons' }, boxes),
    h('label', { class: 'lbl', text: 'Toelichting' }), note,
    h('label', { class: 'up-check' }, blockCb, h('span', { text: `${name} ook blokkeren` })), err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}

// --- moderators: luisteren naar openstaande meldingen (alleen voor moderators, zoals bij aanvragen) ---
function syncRptWatch() {
  const want = isMod();
  if (want && !S.unsub.rpt) {
    let primed = false;
    S.unsub.rpt = onSnapshot(query(collection(db, 'reports'), where('status', 'in', ['open', 'review']), limit(100)), snap => {
      RPT.open = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
      if (primed) for (const ch of snap.docChanges()) {
        if (ch.type !== 'added' || ch.doc.metadata.hasPendingWrites) continue;
        const d = ch.doc.data();
        inform('Nieuwe melding', `${d.reporterName || 'Iemand'} meldde ${d.type === 'message' ? 'een bericht van' : ''} ${d.targetName || 'een gebruiker'} — bekijk het bij Admin.`, () => { MODV.tab = 'reports'; RPT.view = 'open'; goPage('admin', 'mod'); });
      }
      primed = true;
      renderPremiumBadge(); adminView?.render();
    }, () => {});
  } else if (!want && S.unsub.rpt) {
    S.unsub.rpt(); S.unsub.rpt = null; RPT.open = []; renderPremiumBadge(); adminView?.render();
  }
}
function rptNotes(id, on) {
  if (on && !RPT.noteUnsub[id]) {
    RPT.noteUnsub[id] = onSnapshot(query(collection(db, 'reports', id, 'notes'), orderBy('createdAt')), snap => {
      RPT.notes[id] = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); RPT.paint?.();
    }, e => toast(fbErr(e)));
  } else if (!on && RPT.noteUnsub[id]) { RPT.noteUnsub[id](); delete RPT.noteUnsub[id]; delete RPT.notes[id]; }
}
function stopRptPanel() {
  S.unsub.rptdone?.(); S.unsub.rptdone = null; RPT.done = []; RPT.doneReady = false; RPT.paint = null;
  for (const id of Object.keys(RPT.noteUnsub)) rptNotes(id, false);
}

async function rptUpdate(r, upd, note) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', r.id), { ...upd, updatedAt: serverTimestamp() });
  if (note) batch.set(doc(collection(db, 'reports', r.id, 'notes')), { by: S.me.uid, byName: String(S.profile?.username || 'Moderator').slice(0, 20), text: note.text, plan: note.plan || '', createdAt: serverTimestamp() });
  await batch.commit();
}
const myName = () => String(S.profile?.username || 'Moderator').slice(0, 20);
async function rptReact(r, plan, text) {
  const upd = { noteCount: (r.noteCount || 0) + 1 };
  if (rptLockedForMe(r)) plan = '';   // pb160: een ander heeft de melding: alleen reageren, geen plan
  if (plan) { upd.plan = plan; upd.planBy = myName(); }
  if (r.status === 'open') { upd.status = 'review'; upd.reviewBy = myName(); }
  await rptUpdate(r, upd, { text, plan });
}
/* pb159: een melding afhandelen in 3 stappen, in één venster: 1 Oppakken -> 2 Modereren -> 3 Afronden.
   Wat je in een stap invult of doet blijft bovenaan zichtbaar in de volgende stap. Stap 2 zet ook een reactie bij de melding,
   zodat andere moderators (en jij later) zien wat er gedaan is. */
const RPT_STEPS = ['Oppakken', 'Modereren', 'Afronden'];
const rptStep = (r) => r.status === 'done' ? 4 : r.status === 'open' ? 1 : RPT.acted[r.id] ? 3 : 2;
function rptStepper(cur) {
  return h('ol', { class: 'rpt-steps', 'aria-label': 'Stappen' }, RPT_STEPS.map((t, i) => {
    const n = i + 1, st = n < cur ? 'done' : n === cur ? 'now' : 'todo';
    return h('li', { class: 'rpt-step ' + st, 'aria-current': st === 'now' ? 'step' : null }, h('span', { class: 'rpt-step-n', html: st === 'done' ? I.check : String(n) }), h('span', { text: t }));
  }));
}
function rptEvidence(r, compact) {
  const c = r.ctx || {};
  if (r.type !== 'message') return null;
  const where = c.kind === 'dm' ? 'Direct bericht' : c.kind === 'server' ? `Server ${c.sname || ''} · #${c.cname || 'algemeen'}` : '';
  // pb160: standaard de 3 berichten ervoor; Meer bekijken toont alles wat is meegestuurd (tot 20 ervoor en 10 erna)
  const before = Array.isArray(c.before) ? c.before : [], after = Array.isArray(c.after) ? c.after : [];
  const line = (b, cls) => h('p', { class: cls }, h('b', { text: String(b.n || '?') + ': ' }), String(b.t || ''));
  const box = h('div', { class: 'rpt-ev' });
  const paint = () => {
    const open = RPT.ctxOpen.has(r.id), shown = open ? before : before.slice(-3);
    const hidden = before.length - shown.length + (open ? 0 : after.length);
    box.replaceChildren(
      h('small', { text: `${where}${c.at ? ' · ' + modWhen(+c.at) : ''}` }),
      ...(open && before.length > 3 ? [h('small', { class: 'rpt-sep', text: `${before.length} berichten ervoor` })] : []),
      ...shown.map(b => line(b, 'rpt-before')),
      h('p', { class: 'rpt-hit' }, h('b', { text: (r.targetName || '?') + ': ' }), c.img && isMediaText(c.text) ? c.text : String(c.text || '')),
      ...(c.img && safeMedia(c.img) ? [h('img', { class: 'rpt-img', src: thumbUrl(safeMedia(c.img)), alt: 'Gemelde foto', loading: 'lazy' })] : []),
      ...(open && after.length ? [h('small', { class: 'rpt-sep', text: 'Daarna' }), ...after.map(b => line(b, 'rpt-before rpt-after'))] : []),
      ...(before.length > 3 || after.length ? [h('button', { class: 'linkish rpt-more', type: 'button', text: open ? 'Minder bekijken' : `Meer bekijken (${hidden} bericht${hidden === 1 ? '' : 'en'})`,
        onclick: () => { if (open) RPT.ctxOpen.delete(r.id); else RPT.ctxOpen.add(r.id); paint(); } })] : []),
      ...(c.kind === 'dm' && !compact ? [h('small', { class: 'hint', text: 'Dit is een privégesprek: het bewijs is door de melder meegestuurd en kan niet door jullie worden gecontroleerd.' })] : []));
  };
  paint();
  return box;
}

/* pb160: één moderator tegelijk. Wie een melding oppakt heeft hem (reviewUid); anderen kunnen alleen reageren of vragen om hem over te nemen.
   Gebeurt er 30 minuten na die vraag niets, dan mag de vrager hem zonder toestemming overnemen (de server controleert dit ook). */
const rptMs = (v) => v?.toMillis?.() ?? (v ? Date.parse(String(v).replace(' ', 'T')) || 0 : 0);
const rptHolder = (r) => r.status === 'review' ? String(r.reviewUid || '') : '';
const rptLockedForMe = (r) => !!rptHolder(r) && rptHolder(r) !== S.me.uid;
async function rptTakeover(r, action, btn) {
  if (action === 'force' && !confirm(`Deze melding overnemen van ${r.reviewBy || 'de andere moderator'}? Die krijgt daar een melding van.`)) return;
  if (btn) btn.disabled = true;
  try {
    const res = await pbCall('/api/report-takeover', { id: r.id, action });
    if (res?.nid) pushPing({ type: 'inbox', nid: res.nid });
    const now = { toMillis: () => Date.now() }, loc = RPT.open.find(x => x.id === r.id) || r, none = { takeoverUid: '', takeoverName: '', takeoverAt: null };
    if (action === 'ask') Object.assign(loc, { takeoverUid: S.me.uid, takeoverName: myName(), takeoverAt: now });
    else if (action === 'refuse') Object.assign(loc, none, { reviewAt: now });
    else Object.assign(loc, { reviewUid: loc.takeoverUid, reviewBy: loc.takeoverName, reviewAt: now }, none);
    toast({ ask: `Gevraagd. ${r.reviewBy || 'De moderator'} krijgt een melding.`, refuse: 'Je gaat zelf verder met deze melding.', accept: 'De melding is overgedragen.', force: 'Je hebt de melding overgenomen.' }[action]);
    RPT.paint?.(true); MODV.top?.();
  } catch (e) { toast(fbErr(e)); if (btn) btn.disabled = false; }
}
function rptLockBox(r) {
  const holder = rptHolder(r);
  if (!holder || !spaPb()) return null;
  const btn = (text, cls, action) => { const b = h('button', { class: cls + ' sm', type: 'button', text }); b.onclick = () => rptTakeover(r, action, b); return b; };
  if (holder === S.me.uid) {
    if (!r.takeoverUid) return null;
    return h('div', { class: 'rpt-lock ask' }, h('span', { class: 'rpt-lock-ic', html: I.user }),
      h('span', { class: 'item-text' }, h('b', { text: `${r.takeoverName || 'Een moderator'} wil deze melding overnemen` }),
        h('small', { text: 'Geef hem vrij, of ga zelf verder. Doe je 30 minuten niets, dan mag die moderator hem overnemen.' })),
      h('div', { class: 'rpt-lock-acts' }, btn(`Geef aan ${r.takeoverName || 'moderator'}`, 'btn-ok', 'accept'), btn('Ik ga zelf verder', 'ghost', 'refuse')));
  }
  const at = rptMs(r.takeoverAt), left = at + RPT_TAKEOVER_MS - Date.now(), quiet = rptMs(r.reviewAt) <= at;
  let sub, act = null;
  if (r.takeoverUid === S.me.uid) {
    if (left > 0) sub = `Je vroeg om hem over te nemen. Gebeurt er niets, dan kun je hem over ${Math.max(1, Math.ceil(left / 60000))} min zelf overnemen.`;
    else if (quiet) { sub = 'Er is 30 minuten na je vraag niets met de melding gebeurd. Je mag hem nu overnemen.'; act = btn('Nu overnemen', 'btn-ok', 'force'); }
    else { sub = `${r.reviewBy || 'De moderator'} is na je vraag nog met de melding bezig geweest.`; act = btn('Opnieuw vragen', 'ghost', 'ask'); }
  } else if (r.takeoverUid) sub = `${r.takeoverName || 'Een andere moderator'} heeft al gevraagd om hem over te nemen.`;
  else { sub = 'Je kunt reageren, maar niet afhandelen. Wil je hem zelf doen? Vraag om hem over te nemen.'; act = btn('Vragen om over te nemen', 'ghost', 'ask'); }
  return h('div', { class: 'rpt-lock' }, h('span', { class: 'rpt-lock-ic', html: I.lock }),
    h('span', { class: 'item-text' }, h('b', { text: `In behandeling bij ${r.reviewBy || 'een andere moderator'}` }), h('small', { text: sub })),
    act ? h('div', { class: 'rpt-lock-acts' }, act) : null);
}

async function openRptFlow(r) {
  const c = r.ctx || {}, target = { uid: r.targetUid, username: r.targetName };
  const canDel = r.type === 'message' && c.kind === 'server' && c.sid === OFFICIAL;
  const isMine = target.uid === S.me.uid || isModUid(target.uid);
  let step = Math.min(rptStep(r), 3), took = r.status !== 'open' ? { by: r.reviewBy || 'een moderator', plan: r.plan } : null;
  const err = h('p', { class: 'err' });
  const stepEl = h('div'), recap = h('div', { class: 'rpt-recap' });
  const go = h('button', { class: 'btn-ok', type: 'button' });

  // stap 1: oppakken (met een optioneel plan en een reactie voor de andere moderators)
  const planSel = h('select', { class: 'inp', 'aria-label': 'Wat ga je doen?' }, h('option', { value: '', text: 'Nog geen plan' }), ...Object.entries(RPT_PLANS).map(([k, t]) => h('option', { value: k, text: t })));
  const planNote = h('textarea', { class: 'inp', rows: 2, maxlength: 500, placeholder: 'Reactie voor de andere moderators (optioneel)' });
  const p1 = h('div', { class: 'rpt-pane' },
    h('div', { class: 'chips' }, (r.reasons || []).map(x => h('span', { class: 'upg-chip', text: String(x) }))),
    r.note ? h('div', { class: 'upg-f' }, h('small', { text: 'Toelichting van de melder' }), h('p', { text: r.note })) : null,
    rptEvidence(r),
    r.status === 'open'
      ? h('div', {}, h('p', { class: 'hint', text: 'Neem de melding in behandeling. Andere moderators zien dan dat jij ermee bezig bent.' }),
        h('label', { class: 'lbl', text: 'Plan (optioneel)' }), planSel, h('label', { class: 'lbl', text: 'Reactie (optioneel)' }), planNote)
      : h('p', { class: 'hint', text: `Deze melding is al in behandeling bij ${r.reviewBy || 'een moderator'}.` }));

  // in stap 2 en 3 kun je de melding zelf nog openklappen
  const peek = h('details', { class: 'rpt-peek' }, h('summary', { text: 'Melding bekijken' }),
    h('div', { class: 'chips' }, (r.reasons || []).map(x => h('span', { class: 'upg-chip', text: String(x) }))),
    r.note ? h('div', { class: 'upg-f' }, h('small', { text: 'Toelichting van de melder' }), h('p', { text: r.note })) : null, rptEvidence(r, true));

  // stap 2: modereren (het formulier wordt pas gebouwd als je hier komt, want dan halen we de stand op)
  const p2 = h('div', { class: 'rpt-pane' }, h('p', { class: 'hint', text: 'Stand ophalen…' }));
  let form = null, delCb = null, formAsked = false;
  const buildP2 = async () => {
    if (formAsked) return; formAsked = true;
    if (isMine) { p2.replaceChildren(h('p', { class: 'hint', text: 'Je kunt jezelf of een andere moderator niet modereren. Ga verder zonder straf.' })); paint(); return; }
    let st = null;
    try { st = await loadModState(target.uid); } catch (e) { p2.replaceChildren(h('p', { class: 'err', text: fbErr(e) })); formAsked = false; return; }
    form = buildModForm(target, st, { none: true, pre: ['warn', 'timeout', 'ban', 'none'].includes(r.plan) ? r.plan : undefined });
    form.onChange = paint;
    delCb = canDel ? h('input', { type: 'checkbox' }) : null;
    if (delCb) delCb.checked = r.plan === 'delete';
    p2.replaceChildren(
      h('p', { class: 'sub', text: `${r.targetName || 'Gebruiker'}: ${modStandText(st)}.` }),
      h('label', { class: 'lbl', text: 'Wat doe je met deze persoon?' }), ...form.nodes,
      ...(delCb ? [h('label', { class: 'up-check rpt-del' }, delCb, h('span', { text: 'Ook het gemelde bericht uit de officiële server verwijderen' }))] : []));
    paint();
  };

  // stap 3: afronden; de uitkomst staat al goed op basis van stap 2
  const radios = Object.entries(RPT_OUTCOMES).map(([k, t]) => { const rd = h('input', { type: 'radio', name: 'rptout', value: k }); return h('label', { class: 'up-check rs-opt' }, rd, h('span', { class: 'item-text' }, h('b', { text: t }))); });
  const outcome = () => radios.map(l => l.firstChild).find(x => x.checked)?.value || 'action';
  const setOutcome = (k) => radios.forEach(l => { l.firstChild.checked = l.firstChild.value === k; });
  const msg = h('textarea', { class: 'inp', rows: 3, maxlength: 200, placeholder: 'Bericht aan de melder (optioneel)' });
  const notify = h('input', { type: 'checkbox' }); notify.checked = true;
  const p3 = h('div', { class: 'rpt-pane' },
    h('label', { class: 'lbl', text: 'Uitkomst' }), ...radios, h('label', { class: 'lbl', text: 'Bericht aan de melder' }), msg,
    h('label', { class: 'up-check' }, notify, h('span', { text: 'Stuur de melder een melding (anoniem, zonder jouw naam)' })));
  const acted0 = RPT.acted[r.id];
  setOutcome(acted0 && acted0.kind === 'none' && !acted0.deleted ? 'none' : 'action');

  // bovenaan: wat er in de vorige stappen is gedaan, zodat je het niet hoeft te onthouden
  const paintRecap = () => {
    const acted = RPT.acted[r.id], lines = [];
    if (step > 1) lines.push(['1', took ? `Opgepakt door ${took.by}${took.plan ? ' · plan: ' + (RPT_PLANS[took.plan] || took.plan) : ''}.` : 'Opgepakt.']);
    if (step > 2) lines.push(['2', acted ? modSumText(acted) : 'Al eerder gedaan; zie de reacties van moderators bij de melding.']);
    recap.hidden = !lines.length;
    recap.replaceChildren(h('small', { text: 'Wat je al hebt gedaan' }), ...lines.map(([n, t]) => h('p', {}, h('b', { text: `Stap ${n}: ` }), t)));
  };
  const paint = () => {
    stepEl.replaceChildren(rptStepper(step));
    p1.hidden = step !== 1; p2.hidden = step !== 2; p3.hidden = step !== 3; peek.hidden = step === 1;
    paintRecap();
    if (step === 1) { go.textContent = r.status === 'open' ? 'In behandeling nemen' : 'Verder'; go.className = 'btn-ok'; }
    else if (step === 2) { go.textContent = form ? form.label() : 'Verder zonder straf'; go.className = form ? form.cls() : 'btn-ok'; go.disabled = !form && !isMine; if (!form) buildP2(); }
    else { go.textContent = 'Afronden'; go.className = 'btn-ok'; go.disabled = false; }
  };
  go.onclick = async () => {
    err.textContent = ''; go.disabled = true;
    try {
      if (step === 1) {
        if (r.status === 'open') {
          const text = planNote.value.trim().slice(0, 500), plan = planSel.value;
          if (text) await rptReact(r, plan, text);
          else await rptUpdate(r, { status: 'review', reviewBy: myName(), ...(plan ? { plan, planBy: myName() } : {}) });
          r.status = 'review'; r.reviewUid = S.me.uid; took = { by: 'jou', plan };
        }
        step = 2;
      } else if (step === 2) {
        const s = form ? await form.run() : { kind: 'none' };
        if (!s) { go.disabled = false; return; }   // geannuleerd (bijv. de ban niet bevestigd)
        if (delCb?.checked) {
          try { await deleteDoc(doc(chanMsgCol(c.sid, c.cid), c.mid)); s.deleted = true; } catch (e) { toast('Bericht verwijderen mislukt: ' + fbErr(e)); }
        }
        RPT.acted[r.id] = s;
        const plan = { warn: 'warn', timeout: 'timeout', ban: 'ban', none: s.deleted ? 'delete' : 'none' }[s.kind] || (s.deleted ? 'delete' : '');
        try { await rptReact(r, plan, modSumText(s).slice(0, 500)); } catch (e) { console.warn('Reactie bij melding niet opgeslagen:', e); }
        setOutcome(s.kind === 'none' && !s.deleted ? 'none' : 'action');
        step = 3;
      } else {
        const text = msg.value.trim().slice(0, 200), out = outcome();
        const batch = writeBatch(db);
        batch.update(doc(db, 'reports', r.id), { status: 'done', outcome: out, outcomeNote: text, handledBy: S.me.uid, handledByName: myName(), handledAt: serverTimestamp(), updatedAt: serverTimestamp() });
        let nref = null;
        if (notify.checked && r.reporterUid) {
          nref = doc(collection(db, 'notifications'));
          batch.set(nref, modNotifDoc(r.reporterUid, 'report_result', 'Je melding is behandeld',
            `Bedankt voor je melding over ${r.targetName || 'een gebruiker'}. ${RPT_OUTCOMES[out]}.${text ? '\n\n' + text : ''}`));
        }
        await batch.commit();
        if (nref) pushPing({ type: 'inbox', nid: nref.id });
        delete RPT.acted[r.id];
        closeDialog(); toast('Melding afgerond.');
        return;
      }
    } catch (e) { err.textContent = e?.message && !e?.code ? e.message : fbErr(e); }
    go.disabled = false;
    paint();
  };
  openDialog(h('h3', { text: 'Melding afhandelen' }),
    h('p', { class: 'sub', text: `${r.type === 'message' ? 'Bericht van' : 'Gebruiker'} ${r.targetName || 'onbekend'} · gemeld door ${r.reporterName || 'onbekend'} · ${fmtWhen(r.createdAt)}` }),
    stepEl, recap, peek, p1, p2, p3, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' }), go));
  dlg.classList.add('wide');
  paint();
}

function rptCard(r) {
  const open = RPT.expanded.has(r.id), notes = RPT.notes[r.id] || [];
  const done = r.status === 'done', step = rptStep(r);
  const ta = h('textarea', { class: 'inp', rows: 2, maxlength: 500, placeholder: 'Reageer voor de andere moderators…' });
  const sel = h('select', { class: 'inp', 'aria-label': 'Wat ga je doen?' }, h('option', { value: '', text: 'Alleen reageren (geen plan)' }), ...Object.entries(RPT_PLANS).map(([k, t]) => h('option', { value: k, text: 'Plan: ' + t })));
  const send = h('button', { class: 'ghost sm', type: 'button', text: 'Reageren' });
  send.onclick = async () => {
    const text = ta.value.trim();
    if (text.length < 3) { toast('Schrijf een korte reactie (minimaal 3 tekens).'); return; }
    send.disabled = true;
    try { await rptReact(r, sel.value, text); ta.value = ''; } catch (e) { toast(fbErr(e)); }
    send.disabled = false;
  };
  const locked = !done && rptLockedForMe(r);
  if (locked) sel.hidden = true;
  const acts = done
    ? [h('button', { class: 'ghost sm', type: 'button', text: 'Heropenen', onclick: () => rptUpdate(r, { status: 'open', handledAt: deleteField(), handledBy: deleteField(), handledByName: deleteField(), outcome: deleteField(), outcomeNote: deleteField() }).catch(e => toast(fbErr(e))) })]
    : locked ? [] : [h('button', { class: 'btn-ok sm', type: 'button', text: `Stap ${step}: ${RPT_STEPS[step - 1]}`, onclick: () => openRptFlow(r) })];
  return h('div', { class: 'upg-card rpt-card' + (done ? ' is-done' : '') },
    h('div', { class: 'upg-top' },
      avatar(r.targetUid, r.targetName, 44, true),
      h('span', { class: 'item-text' },
        h('b', { text: (r.type === 'message' ? 'Bericht van ' : 'Gebruiker ') + (r.targetName || 'Onbekend') }),
        h('small', { text: `Gemeld door ${r.reporterName || 'onbekend'} · ${fmtWhen(r.createdAt)} · user-ID ${r.targetUid}` })),
      h('span', { class: 'rpt-st ' + r.status, text: RPT_STATUS[r.status] || r.status })),
    rptStepper(step),
    done ? null : rptLockBox(r),
    h('div', { class: 'chips' }, (r.reasons || []).map(x => h('span', { class: 'upg-chip', text: String(x) }))),
    r.note ? h('div', { class: 'upg-f' }, h('small', { text: 'Toelichting van de melder' }), h('p', { text: r.note })) : null,
    rptEvidence(r, true),
    r.plan || (r.reviewBy && !locked) || done ? h('p', { class: 'rpt-plan' },
      done ? `Afgehandeld door ${r.handledByName || 'moderator'}: ${RPT_OUTCOMES[r.outcome] || ''}${r.outcomeNote ? ' — ' + r.outcomeNote : ''}`
        : [r.reviewBy && !locked ? `In behandeling bij ${r.reviewBy}. ` : '', r.plan ? `Plan (${r.planBy || 'moderator'}): ${RPT_PLANS[r.plan] || r.plan}` : ''].join('')) : null,
    h('div', { class: 'rpt-acts' }, ...acts,
      h('button', { class: 'linkish', type: 'button', text: open ? 'Reacties verbergen' : `Reacties van moderators${r.noteCount ? ` (${r.noteCount})` : ''}`,
        onclick: () => { if (open) { RPT.expanded.delete(r.id); rptNotes(r.id, false); } else { RPT.expanded.add(r.id); rptNotes(r.id, true); } RPT.paint?.(true); } })),
    open ? h('div', { class: 'rpt-notes' },
      ...(!notes.length ? [h('p', { class: 'hint', text: r.noteCount ? 'Laden…' : 'Nog geen reacties.' })] : notes.map(n => h('div', { class: 'rpt-note' },
        h('b', { text: n.byName || 'Moderator' }), h('small', { text: ` · ${fmtWhen(n.createdAt)}` }), n.plan ? h('span', { class: 'upg-chip', text: 'Plan: ' + (RPT_PLANS[n.plan] || n.plan) }) : null, h('p', { text: n.text })))),
      done ? null : h('div', { class: 'rpt-reply' }, ta, sel, send)) : null);
}

function buildReportsPanel() {
  const box = h('div');
  const inField = () => box.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const paint = (force) => {
    if (!force && inField()) { RPT.dirty = true; return; }   // niet opnieuw tekenen terwijl een moderator typt
    RPT.dirty = false;
    const open = [...RPT.open].sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
    const done = [...RPT.done].sort((a, b) => (b.handledAt?.toMillis?.() || 0) - (a.handledAt?.toMillis?.() || 0));
    const seg = (id, t) => h('button', { class: 'mod-seg-b' + (RPT.view === id ? ' on' : ''), type: 'button', text: t, onclick: () => { RPT.view = id; paint(true); } });
    box.replaceChildren(
      h('div', { class: 'mod-seg', role: 'group', 'aria-label': 'Welke rapporten' }, seg('open', `Open — ${open.length}`), seg('done', `Afgehandeld${RPT.doneReady ? ' — ' + done.length : ''}`)),
      ...(RPT.view === 'done'
        ? (!RPT.doneReady ? [h('p', { class: 'hint', text: 'Laden…' })] : !done.length ? [h('p', { class: 'hint', text: 'Nog niets afgehandeld.' })] : done.map(rptCard))
        : [h('p', { class: 'hint', text: 'Werk een melding af in 3 stappen: 1 oppakken, 2 de persoon modereren (of niet), 3 afronden met een bericht aan de melder. Wat je invult blijft in het venster zichtbaar. De oudste melding staat bovenaan.' }),
          ...(open.length ? open.map(rptCard) : [h('p', { class: 'hint', text: 'Er zijn geen openstaande meldingen.' })])]));
    refreshAvatars();
    MODV.top?.();
  };
  box.addEventListener('focusout', () => setTimeout(() => { if (RPT.dirty && !inField()) paint(); }, 0));
  RPT.paint = paint;
  for (const id of RPT.expanded) rptNotes(id, true);
  S.unsub.rptdone?.();
  S.unsub.rptdone = onSnapshot(query(collection(db, 'reports'), orderBy('handledAt', 'desc'), limit(30)), snap => {
    RPT.done = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).filter(r => r.status === 'done'); RPT.doneReady = true; paint();
  }, e => toast(fbErr(e)));
  paint();
  return box;
}

/* =====================  Admin-pagina (knop "Admin", alleen voor moderators)  =====================
   Zijbalk: Aanvragen (formulieren van upgrade.html beoordelen), Mensen (beheren + profiel resetten), Tabel (functies per versie). */
// pb158: eigen icoontjes: het vlammetje van het Streakr-tabblad en een echte tabel (geen vinkje)
const ADM_FLAME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2.2 1.2.8 2 1.6 2.4C10.3 8.6 10.6 5.8 12 3z"/></svg>';
const ADM_TABLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 14.5h18M9 9.5V20"/></svg>';
const ADM_SECS = [
  { id: 'overview', title: 'Overzicht', d: 'Alles in één oogopslag', ic: ADM_IC.dash, sub: 'Hoeveel mensen, wat er openstaat en waar je direct naartoe kunt.' },
  { id: 'requests', title: 'Aanvragen', d: 'Upgrade-aanvragen beoordelen', ic: I.star, sub: 'Formulieren van mensen die een abonnement willen. Keur ze goed of wijs ze af; de gebruiker krijgt een melding met jouw reactie.' },
  { id: 'people', title: 'Mensen', d: 'User-ID’s, beheren en resetten', ic: I.user, sub: 'Alle Infinitum-gebruikers met hun user-ID. Via ⋮ wijzig je het abonnement (Plus/Prime), reset je een profiel, modereer je of wis je een account met alle data.' },
  { id: 'mod', title: 'Moderatie', d: 'Rapporten, straffen, logboek en spam', ic: I.shield, sub: 'Alles over moderatie op één plek: wat er openstaat, iemand direct modereren, wie nu een straf heeft, en daaronder Rapporten, Mensen, Logboek en Spam.' },
  { id: 'legal', title: 'Voorwaarden', d: 'Voorwaarden, privacy en huisregels', ic: I.lock, sub: 'Pas de teksten aan die gebruikers zien bij het inloggen en in de instellingen. De datum bovenaan wordt bij het opslaan automatisch bijgewerkt.' },
  { id: 'storage', title: 'Opslag', d: 'Gebruik, opruimen en beheer', ic: ADM_IC.db, sub: BACKEND === 'pocketbase' ? 'Hoe groot PocketBase is, wat er in de database staat, wat Cloudinary gebruikt, en opruimen met één klik. Accounts wis je bij Mensen.' : 'Wat Firebase en Cloudinary gebruiken, wat er in de database staat, en opruimen met één klik. Accounts wis je bij Mensen.' },
  { id: 'files', title: 'Bestanden', d: 'Geüploade bestanden en opslag', ic: FILE_ICON, sub: 'Alle bestanden die mensen in de chat sturen. Bekijk, speel af, bewaar langer of verwijder. Bestanden uit DM’s zie je alleen met naam en grootte.' },
  { id: 'servers', title: 'Servers', d: 'Servers inspecteren op de regels', ic: SIA_ICON, sub: 'Alle servers op Infinitum. Inspecteer een server om te controleren of de veiligheidsregels worden nageleefd: je ziet dan 1 uur lang alle kanalen (ook verborgen kanalen) en berichten, en kunt berichten verwijderen. Per server 1 keer per week; de maker krijgt een melding.' },
  { id: 'streakr', title: 'Streakr', d: 'Streaks aanpassen en foto’s', ic: ADM_FLAME, sub: 'Streaks van iemand aanpassen of herstellen, en hoe streakr-foto’s worden opgeslagen.' },
  { id: 'sparks', title: 'Sparks', d: 'Zichtbaarheid, quests, events, shop en editor', ic: ADM_IC.spark, sub: 'Kies bovenaan een onderdeel. Alles is cosmetisch: Sparks geven geen voordeel in de app.' },
  { id: 'plans', title: 'Abonnementen', d: 'Plus en Prime met Sparks', ic: I.star, sub: 'Prijzen, acties, proefperiode, codes en lotingen voor Plus en Prime met Sparks. Wat iemand via een aanvraag kreeg, blijft altijd staan.' },
  { id: 'map', title: 'Kaart', d: 'Wie Kaart gebruikt, cijfers en limieten', ic: I.pin, sub: 'Wie het Kaart-tabblad ziet, wie Kaart gebruikt en hoe, en de limieten. Locatie is persoonsgegevens: je ziet hier nooit wáár iemand is.' },
  { id: 'intro', title: 'Video', d: 'Welkomstvideo voor nieuwe bezoekers', ic: I.image, sub: 'Een video of pagina die iedereen één keer ziet als hij voor het eerst op Infinitum komt. Zet hem aan of uit en pas de link aan: bij een nieuwe link zien mensen hem opnieuw.' },
  { id: 'site', title: 'Downloads', d: 'Downloadlinks voor de homepage', ic: I.download || I.image, sub: 'De knoppen voor Windows en macOS op de homepage. Plak hier de link naar het installatiebestand (bijv. een GitHub-release). Laat je een link leeg, dan staat daar “Binnenkort beschikbaar”. De webversie (/web) staat er altijd.' },
  { id: 'table', title: 'Tabel', d: 'Functies per versie', ic: ADM_TABLE, sub: 'Welke functie bij welk abonnement hoort. Dit is de tabel die gebruikers zien bij de abonnementen.' },
  { id: 'pin', title: 'Pincode', d: 'Je pincode voor Admin wijzigen', ic: ADM_IC.key, sub: 'Elke moderator heeft een eigen pincode om Admin te openen, zodat niemand zomaar iets kan doen op een computer waar jij bent ingelogd. Je vult hem elke keer opnieuw in als je Admin opent. De standaard pincode is 123456: verander hem hier.' }
];
const fmtWhen = (t) => { const d = t?.toDate?.(); return d ? `${dayLabel(d)} ${tf.format(d)}` : ''; };

const UPG_PURPOSE = { server: 'Eigen servers beheren en uitbreiden', style: 'Profiel en achtergrond persoonlijker maken', try: 'De extra functies uitproberen', support: 'Infinitum steunen en helpen verbeteren', other: 'Iets anders (zie opmerking)' };
function upgCard(r) {
  const f = r.form || null, prof = PROF[r.uid];
  const since = prof?.createdAt?.toDate?.();
  const cur = TIERS[tierKey(prof)]?.name;
  const field = (label, value) => value ? h('div', { class: 'upg-f' }, h('small', { text: label }), h('p', { text: value })) : null;
  const tally = subTally(r), votes = Object.values(subVotes(r)), voted = hasVoted(r), tie = tally.yes === 1 && tally.no === 1;
  const ok = h('button', { class: 'btn-ok', type: 'button', text: tie ? 'Goedkeuren (jij beslist)' : tally.yes === 1 ? 'Definitief goedkeuren (2/2)' : 'Goedkeuren' });
  const no = h('button', { class: 'btn-no', type: 'button', text: tie ? 'Afwijzen (jij beslist)' : tally.no === 1 ? 'Definitief afwijzen (2/2)' : 'Afwijzen' });
  const note = h('input', { class: 'inp', maxlength: 200, autocomplete: 'off', placeholder: 'Reactie aan de gebruiker (verplicht bij afwijzen)' });
  ok.onclick = () => decideRequest(r, true, [ok, no], note.value);
  no.onclick = () => decideRequest(r, false, [ok, no], note.value);
  const feats = Array.isArray(f?.features) ? f.features.filter(x => typeof x === 'string').slice(0, 12) : [];
  return h('div', { class: 'upg-card' },
    h('div', { class: 'upg-top' },
      avatar(r.uid, r.username, 44, true),
      h('span', { class: 'item-text' },
        h('b', { text: (r.username || 'Onbekend') + (r.uid === S.me.uid ? ' (jij)' : '') }),
        h('small', { text: [cur ? `nu ${cur}` : '', since ? `account sinds ${dateFmt.format(since)}` : '', fmtWhen(r.requestedAt)].filter(Boolean).join(' · ') })),
      h('span', { class: 'upg-tier t-' + r.tier, text: TIERS[r.tier]?.name || 'Abonnement' })),
    h('div', { class: 'upg-need ' + (voted ? 'is-voted' : 'is-open') }, h('span', { html: voted ? I.check : I.star }),
      voted ? 'Jij hebt gestemd' : 'Jouw stem is nodig', h('small', { text: ` · stemmen ${tally.total}/2` })),
    f ? h('div', { class: 'upg-form' },
      field('Waar wil de gebruiker het vooral voor gebruiken?', UPG_PURPOSE[f.purpose]),
      field('Waarom wil de gebruiker upgraden?', f.reason),
      feats.length ? h('div', { class: 'upg-f' }, h('small', { text: 'Wil vooral gebruiken' }), h('div', { class: 'chips' }, feats.map(x => h('span', { class: 'upg-chip', text: x })))) : null,
      field('Opmerking', f.extra))
      : h('p', { class: 'hint', text: 'Bij deze aanvraag is geen formulier ingevuld.' }),
    h('div', { class: 'upg-votes' },
      h('p', { class: 'hint', text: tie ? 'Gelijke stand (1-1): een derde moderator beslist.' : !tally.total ? 'Nog door niemand beoordeeld. Twee stemmen dezelfde kant op beslissen.' : `Stand: ${tally.yes} voor · ${tally.no} tegen. Twee stemmen dezelfde kant op beslissen.` }),
      votes.length ? h('ul', { class: 'upg-vlist' }, votes.map(x => h('li', { class: x.v === 'approve' ? 'yes' : 'no' },
        h('b', { text: x.byName || 'Moderator' }), ` ${x.v === 'approve' ? 'keurde goed' : 'wees af'}`, x.note ? h('small', { text: ` — ${x.note}` }) : null))) : null),
    voted
      ? h('p', { class: 'hint', text: 'Jij hebt al gestemd. ' + (tally.total >= 2 && !tie ? '' : 'Een andere moderator moet deze aanvraag nu beoordelen.') })
      : h('div', { class: 'upg-act' }, note, ok, no));
}

// pb159: netter: uitleg bovenaan, en Open / Beoordeeld als twee knoppen in plaats van één lange lijst
function buildRequests() {
  const out = [];
  const pend = othersPending().sort((a, b) => (a.requestedAt?.toMillis?.() || 0) - (b.requestedAt?.toMillis?.() || 0));
  loadProfiles(pend.map(r => r.uid));
  const done = [...UPG.done].sort((a, b) => (b.decidedAt?.toMillis?.() || 0) - (a.decidedAt?.toMillis?.() || 0));
  const mine = pend.filter(r => !hasVoted(r)).length;
  const seg = (id, t) => h('button', { class: 'mod-seg-b' + ((UPG.view || 'open') === id ? ' on' : ''), type: 'button', text: t, onclick: () => { UPG.view = id; adminView?.render(); } });
  out.push(h('div', { class: 'req-head' },
    h('div', { class: 'mod-seg', role: 'group', 'aria-label': 'Welke aanvragen' }, seg('open', `Open — ${pend.length}`), seg('done', `Beoordeeld${UPG.ready ? ' — ' + done.length : ''}`)),
    h('p', { class: 'hint', text: (mine ? `${mine} aanvra${mine === 1 ? 'ag wacht' : 'gen wachten'} op jouw stem. ` : 'Je hebt overal al gestemd. ') + 'Twee moderators die dezelfde kant op stemmen beslissen; bij 1-1 beslist een derde. De gebruiker krijgt jullie reactie als melding.' })));
  if ((UPG.view || 'open') === 'open') {
    if (!pend.length) out.push(h('p', { class: 'hint', text: 'Er zijn geen openstaande aanvragen.' }));
    pend.forEach(r => out.push(upgCard(r)));
    return out;
  }
  if (!UPG.ready) out.push(h('p', { class: 'hint', text: 'Laden…' }));
  else if (!done.length) out.push(h('p', { class: 'hint', text: 'Nog niets beoordeeld.' }));
  for (const r of done) {
    out.push(h('div', { class: 'row upg-done' },
      avatar(r.uid, r.username, 36, true),
      h('span', { class: 'item-text' },
        h('b', { text: r.username || 'Onbekend' }),
        h('small', { text: `${TIERS[r.tier]?.name || ''} · ${fmtWhen(r.decidedAt)}` + (r.note ? ` · ${r.note}` : '') })),
      h('span', { class: 'upg-st ' + r.status, text: r.status === 'approved' ? 'Goedgekeurd' : 'Afgewezen' })));
  }
  return out;
}

// profiel en/of gebruikersnaam van iemand resetten, met een verplichte reactie die de gebruiker als melding krijgt
function openResetDialog(u) {
  const label = (cb, t, d) => h('label', { class: 'up-check rs-opt' }, cb, h('span', { class: 'item-text' }, h('b', { text: t }), h('small', { text: d })));
  const cbName = h('input', { type: 'checkbox' }), cbProf = h('input', { type: 'checkbox' });
  const msg = h('textarea', { class: 'inp', rows: 3, maxlength: 200, placeholder: 'Reactie aan de gebruiker, bijv. waarom je dit doet (verplicht)' });
  const err = h('p', { class: 'err' });
  const go = h('button', { class: 'btn-ok', type: 'button', text: 'Resetten' });
  go.onclick = async () => {
    err.textContent = '';
    const text = msg.value.trim();
    if (!cbName.checked && !cbProf.checked) { err.textContent = 'Kies wat je wilt resetten.'; return; }
    if (text.length < 5) { err.textContent = 'Schrijf een korte reactie voor de gebruiker (minimaal 5 tekens).'; return; }
    go.disabled = true;
    try { await resetProfile(u, { name: cbName.checked, prof: cbProf.checked, text }); closeDialog(); }
    catch (e) { err.textContent = fbErr(e); go.disabled = false; }
  };
  openDialog(
    h('h3', { text: `${u.username || 'Gebruiker'} resetten` }),
    h('p', { class: 'sub', text: 'De gebruiker krijgt hiervan een melding met jouw reactie.' }),
    label(cbName, 'Gebruikersnaam', 'Wordt vervangen door een automatische naam (gebruiker1234). De gebruiker kan zelf later weer een naam kiezen.'),
    label(cbProf, 'Profiel', 'Wist profielfoto, banner, bio, links en status.'),
    h('label', { class: 'lbl', text: 'Reactie' }), msg, err,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Annuleren' }), go));
}

async function resetProfile(u, { name, prof, text }) {
  if (BACKEND === 'pocketbase') {   // PocketBase: de server doet het (zonder de schrijfregels van gewone gebruikers in de weg)
    const r = await pbCall('/api/profile-reset', { uid: u.uid, name: !!name, prof: !!prof, text });
    if (r && r.nid) pushPing({ type: 'inbox', nid: r.nid });
    toast(`${u.username || 'Gebruiker'} is gereset.`);
    return;
  }
  const batch = writeBatch(db), upd = {}, did = [];
  if (prof) {
    Object.assign(upd, { avatar: '', banner: '', bio: '', links: [], status: '' });
    did.push('je profielfoto, banner, bio, links en status zijn gewist');
  }
  if (name) {
    let nn = '';
    for (let i = 0; i < 8 && !nn; i++) {
      const cand = 'gebruiker' + (1000 + Math.floor(Math.random() * 9000));
      if (!(await getDoc(doc(db, 'usernames', cand))).exists()) nn = cand;
    }
    if (!nn) throw new Error('Kon geen vrije gebruikersnaam vinden. Probeer het nog eens.');
    const old = u.usernameLower || String(u.username || '').toLowerCase();
    if (old) batch.delete(doc(db, 'usernames', old));
    batch.set(doc(db, 'usernames', nn), { uid: u.uid });
    Object.assign(upd, { username: nn, usernameLower: nn });
    did.push(`je gebruikersnaam is nu ${nn}`);
  }
  batch.update(doc(db, 'users', u.uid), upd);
  const nref = doc(collection(db, 'notifications'));
  batch.set(nref, notifDoc(u.uid, 'profile_reset', 'Je profiel is aangepast door een moderator',
    `${text}\n\nWat er is aangepast: ${did.join('; ')}.`));
  await batch.commit();
  pushPing({ type: 'inbox', nid: nref.id });
  toast(`${u.username || 'Gebruiker'} is gereset.`);
}

/* ---------- pincode voor Admin ---------- */
const pinNeeded = () => BACKEND === 'pocketbase' && !!S.me;   // ook als de badges nog laden: wie geen moderator is, wordt toch uit Admin gestuurd
const pinLockedNow = () => pinNeeded() && !PIN.ok;

/* Een pincodeveld dat Chrome niet als wachtwoord ziet (dus geen "wachtwoord opslaan?" en geen invullen): gewoon een tekstveld
   waarvan CSS de tekens als bolletjes toont. */
const pinField = (label, extra) => h('input', Object.assign({ class: 'inp pin-hide', type: 'text', name: 'x' + Math.random().toString(36).slice(2, 8), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: 64, inputmode: 'text', 'aria-label': label, 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other' }, extra || {}));

/* ---------- vingerafdruk / gezicht (WebAuthn), per apparaat en per browser ----------
   Aanzetten: de browser maakt een sleutel in Touch ID / Face ID / Windows Hello / vingerafdruk (met verplichte controle van jou), en dit apparaat
   krijgt een eigen geheim. Op de server staat alleen een hash van dat geheim (modPins.devices); in de browser (localStorage, dus alleen dit apparaat
   en deze browser) staan het geheim en de sleutel-id. Ontgrendelen: eerst vraagt de browser om je vingerafdruk/gezicht, daarna stuurt de app het geheim naar de server. */
const BIO_IC = svg('<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>');
const bioKey = () => 'infinitum.modbio.' + (S.me?.uid || '');
function bioGet() { try { const j = JSON.parse(localStorage.getItem(bioKey()) || 'null'); return j && j.id && j.token && j.cred ? j : null; } catch (_) { return null; } }
function bioSet(v) { try { if (v) localStorage.setItem(bioKey(), JSON.stringify(v)); else localStorage.removeItem(bioKey()); } catch (_) { /* opslag geblokkeerd: dan werkt het alleen niet */ } }
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let bioAvail = null;
async function bioSupported() {
  if (bioAvail !== null) return bioAvail;
  try { bioAvail = !!(window.isSecureContext && window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
  catch (_) { bioAvail = false; }
  return bioAvail;
}
function deviceLabel() {
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'apparaat';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return br + ' op ' + os;
}
const bioCancelled = (e) => e && (e.name === 'NotAllowedError' || e.name === 'AbortError');
async function bioEnable(pin) {
  const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: 'Infinitum' },
    user: { id: new TextEncoder().encode(S.me.uid).slice(0, 64), name: String(S.profile?.username || 'moderator'), displayName: String(S.profile?.username || 'Moderator') },
    challenge: rnd(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000, attestation: 'none' } });
  if (!cred) throw new Error('Er is geen vingerafdruk of gezicht ingesteld op dit apparaat.');
  const token = b64u(rnd(32));
  const r = await pbCall('/api/mod-pin', { action: 'device-add', pin, token, name: deviceLabel() });
  bioSet({ id: r.id, token, cred: b64u(cred.rawId) });
}
async function bioUnlock() {
  const b = bioGet(); if (!b) throw new Error('Vingerafdruk of gezicht staat niet aan op dit apparaat.');
  await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64u(b.cred), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  try { return await pbCall('/api/mod-pin', { action: 'device', id: b.id, token: b.token }); }
  catch (e) { if (/niet meer geregistreerd/.test(String(e?.message))) bioSet(null); throw e; }
}

function renderPinGate() {
  stopRptPanel();
  $('#app').setAttribute('data-lock', ''); setView('main');   // pb162: de hele pagina is het pincodescherm, de zijbalk met onderdelen is weg
  adminView = null; syncSubsWatch();
  const inp = pinField('Pincode', { class: 'inp pin-hide pin-inp', placeholder: 'Pincode' });
  const err = h('p', { class: 'err pin-err', role: 'alert' });
  const go = h('button', { class: 'glow wide', type: 'button' }, h('span', { html: I.lock }), 'Ontgrendelen');
  const bioBtn = h('button', { class: 'glow wide pin-bio', type: 'button', hidden: true }, h('span', { html: BIO_IC }), 'Vingerafdruk of gezicht');
  const or = h('p', { class: 'pin-or', hidden: true, text: 'of met je pincode' });
  const card = h('div', { class: 'pin-card panel' },
    h('span', { class: 'pin-ic', html: I.lock }),
    h('h3', { text: 'Admin is vergrendeld' }),
    h('p', { class: 'sub', text: 'Vul je pincode in om verder te gaan.' }),
    bioBtn, or, inp, err, go);
  let busy = false;
  const finish = (r) => {
    PIN.ok = true; PIN.isDefault = !!r.isDefault;
    if (PIN.isDefault) { NAV.admin = 'pin'; toast('Je gebruikt nog de standaardpincode 123456. Kies hier een eigen pincode.'); }
    renderSidebar(); renderAdmin();
    setView(PIN.isDefault ? 'main' : 'list');   // pb162: na het ontgrendelen op de telefoon eerst de lijst met onderdelen (op de computer staat alles naast elkaar)
  };
  const fail = (e) => {
    busy = false; go.disabled = bioBtn.disabled = false;
    err.textContent = fbErr(e);
    if (!bioGet()) { bioBtn.hidden = true; or.hidden = true; }
    inp.value = ''; inp.focus();
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  };
  const submit = async () => {
    if (busy) return;
    const pin = inp.value;
    if (!pin) { inp.focus(); return; }
    busy = true; go.disabled = bioBtn.disabled = true; err.textContent = '';
    try { finish(await pbCall('/api/mod-pin', { action: 'check', pin })); } catch (e) { fail(e); }
  };
  const tryBio = async (quiet) => {
    if (busy) return;
    busy = true; go.disabled = bioBtn.disabled = true; err.textContent = '';
    try { finish(await bioUnlock()); }
    catch (e) {
      if (bioCancelled(e)) { busy = false; go.disabled = bioBtn.disabled = false; if (!quiet) err.textContent = 'Geannuleerd. Probeer het opnieuw of gebruik je pincode.'; inp.focus(); return; }
      fail(e);
    }
  };
  go.addEventListener('click', submit);
  bioBtn.addEventListener('click', () => tryBio(false));
  inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); });
  $('#main').replaceChildren(h('div', { class: 'pane adminpg pin-page' }, h('div', { class: 'pin-wrap' }, card)));
  if (bioGet()) {   // dit apparaat heeft vingerafdruk/gezicht aan: meteen vragen, en de pincode blijft eronder staan
    bioSupported().then((yes) => {
      if (!yes || !bioGet() || !card.isConnected) return;
      bioBtn.hidden = or.hidden = false;
      tryBio(true);
    });
  }
  setTimeout(() => { if (!bioGet()) inp.focus(); }, 60);
}

function buildPinPanel() {
  const o = pinField('Oude pincode'), n1 = pinField('Nieuwe pincode'), n2 = pinField('Nieuwe pincode nogmaals');
  const err = h('p', { class: 'err', role: 'alert' });
  const go = h('button', { class: 'glow', type: 'button', text: 'Pincode wijzigen' });
  const save = async () => {
    err.textContent = '';
    if (!o.value) { err.textContent = 'Vul je oude pincode in.'; o.focus(); return; }
    if (n1.value.length < 6) { err.textContent = 'Een nieuwe pincode heeft minimaal 6 tekens.'; n1.focus(); return; }
    if (n1.value !== n2.value) { err.textContent = 'De twee nieuwe pincodes komen niet overeen.'; n2.focus(); return; }
    go.disabled = true;
    try {
      await pbCall('/api/mod-pin', { action: 'change', old: o.value, new1: n1.value, new2: n2.value });
      PIN.isDefault = false; o.value = n1.value = n2.value = '';
      const hadBio = !!bioGet(); bioSet(null);   // de server zet alle apparaten uit bij een nieuwe pincode
      toast(hadBio ? 'Je pincode is gewijzigd. Vingerafdruk of gezicht staat nu uit: zet het opnieuw aan.' : 'Je pincode is gewijzigd.');
      renderAdmin();
    } catch (e) { err.textContent = fbErr(e); }
    go.disabled = false;
  };
  go.addEventListener('click', save);
  for (const el of [o, n1, n2]) el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') save(); });

  // vingerafdruk / gezicht: alleen tonen als dit apparaat het kan
  const bioBox = h('div', { class: 'pin-bio-box' });
  const paintBio = async () => {
    const yes = await bioSupported();
    let devices = [];
    try { devices = (await pbCall('/api/mod-pin', { action: 'device-list' })).devices || []; } catch (_) { devices = null; }
    const mine = bioGet();
    if (mine && devices && !devices.some(d => d.id === mine.id)) { bioSet(null); }   // staat niet meer op de server
    const on = !!bioGet();
    if (!bioBox.isConnected && !bioBox.parentNode) return;
    const err2 = h('p', { class: 'err', role: 'alert' });
    const rows = [h('h4', { class: 'plans-sec', text: 'Vingerafdruk of gezicht' })];
    if (!yes) {
      rows.push(h('p', { class: 'hint', text: on ? 'Staat aan, maar dit apparaat of deze browser ondersteunt het nu niet. Gebruik je pincode.' : 'Dit apparaat of deze browser ondersteunt geen vingerafdruk of gezicht (Touch ID, Face ID, Windows Hello). Je pincode blijft werken.' }));
    } else if (!on) {
      const pin = pinField('Je pincode', { placeholder: 'Je pincode' });
      const en = h('button', { class: 'glow', type: 'button' }, h('span', { html: BIO_IC }), 'Aanzetten op dit apparaat');
      const doEnable = async () => {
        err2.textContent = '';
        if (!pin.value) { err2.textContent = 'Vul eerst je pincode in.'; pin.focus(); return; }
        en.disabled = true;
        try { await bioEnable(pin.value); toast('Vingerafdruk of gezicht staat aan op dit apparaat.'); paintBio(); }
        catch (e) { err2.textContent = bioCancelled(e) ? 'Geannuleerd: er is niets aangezet.' : fbErr(e); en.disabled = false; }
      };
      en.addEventListener('click', doEnable);
      pin.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') doEnable(); });
      rows.push(h('p', { class: 'hint', text: 'Open Admin dan met je vingerafdruk of gezicht in plaats van je pincode. Dit geldt alleen voor dit apparaat en deze browser; je pincode blijft altijd werken.' }), pin, err2, en);
    } else {
      const off = h('button', { class: 'ghost', type: 'button', text: 'Uitzetten op dit apparaat' });
      off.addEventListener('click', async () => {
        off.disabled = true;
        try { await pbCall('/api/mod-pin', { action: 'device-remove', id: bioGet().id }); bioSet(null); toast('Vingerafdruk of gezicht staat uit op dit apparaat.'); paintBio(); }
        catch (e) { err2.textContent = fbErr(e); off.disabled = false; }
      });
      rows.push(h('p', { class: 'pin-on', text: 'Staat aan op dit apparaat.' }), err2, off);
    }
    if (devices && devices.length) {
      rows.push(h('h4', { class: 'plans-sec', text: 'Apparaten met vingerafdruk of gezicht' }),
        ...devices.map(d => h('div', { class: 'row pin-dev' },
          h('span', { class: 'item-text' }, h('b', { text: d.name + (bioGet()?.id === d.id ? ' (dit apparaat)' : '') }), h('small', { text: 'Aangezet op ' + new Date(d.at).toLocaleDateString('nl-NL') })),
          h('button', { class: 'ghost sm', type: 'button', text: 'Uitzetten', onclick: async (ev) => {
            ev.currentTarget.disabled = true;
            try { await pbCall('/api/mod-pin', { action: 'device-remove', id: d.id }); if (bioGet()?.id === d.id) bioSet(null); paintBio(); }
            catch (e) { toast(fbErr(e)); ev.currentTarget.disabled = false; }
          } }))));
    }
    bioBox.replaceChildren(...rows);
  };
  setTimeout(paintBio, 0);

  return h('div', { class: 'pin-form' },
    PIN.isDefault ? h('div', { class: 'pin-warn' }, h('b', { text: 'Je gebruikt nog de standaardpincode.' }), h('small', { text: 'Iedereen kent 123456. Kies hieronder een eigen pincode van minimaal 6 tekens (cijfers, letters of tekens).' })) : null,
    h('label', { class: 'lbl', text: 'Oude pincode' }), o,
    h('label', { class: 'lbl', text: 'Nieuwe pincode (minimaal 6 tekens)' }), n1,
    h('label', { class: 'lbl', text: 'Nieuwe pincode nogmaals' }), n2,
    err, go,
    h('p', { class: 'hint', text: 'Na 5 foute pogingen is je pincode 5 minuten geblokkeerd. Admin vergrendelt zichzelf zodra je het verlaat, uitlogt of de pagina ververst: je vult je pincode (of vingerafdruk) elke keer opnieuw in. Een nieuwe pincode zet vingerafdruk en gezicht op alle apparaten weer uit.' }),
    bioBox);
}

function renderAdmin() {
  if (pinLockedNow()) { renderPinGate(); return; }
  $('#app').removeAttribute('data-lock');
  const sec = ADM_SECS.find(x => x.id === NAV.admin) || ADM_SECS[0];
  const body = h('div', { class: 'adm-pane' });
  const search = h('input', { class: 'inp', type: 'search', placeholder: 'Zoek op gebruikersnaam of user-ID…', autocomplete: 'off', 'aria-label': 'Zoek een gebruiker' });
  const fbBar = h('div', { class: 'fb-bar' },
    h('a', { class: 'glow sm fb-link', href: FIREBASE_OVERVIEW, target: '_blank', rel: 'noopener noreferrer', text: 'Firebase-inlogaccounts ↗' }),
    h('small', { text: 'Hier beheer je de inlogaccounts. De gegevens zelf staan in PocketBase.' }));
  const count = h('h4', { class: 'plans-sec' });
  const list = h('div', { class: 'pp-grid' });
  const reqBox = h('div');
  let dirty = false;

  const paintPeople = () => {
    const q = search.value.trim().toLowerCase();
    const rows = SUBS.list.filter(u => !q || String(u.username || '').toLowerCase().includes(q) || String(u.uid).toLowerCase().includes(q))
      .sort((a, b) => TIER_ORDER.indexOf(tierKey(b)) - TIER_ORDER.indexOf(tierKey(a)) || String(a.username).localeCompare(String(b.username)));
    count.textContent = `Mensen — ${rows.length}${q ? ' gevonden' : ''}`;
    if (!SUBS.ready) list.replaceChildren(h('p', { class: 'hint', text: 'Laden…' }));
    else if (!rows.length) list.replaceChildren(h('p', { class: 'hint', text: 'Niemand gevonden.' }));
    else list.replaceChildren(...rows.slice(0, 100).map(subscriberRow),
      ...(rows.length > 100 ? [h('p', { class: 'hint', text: 'De eerste 100 worden getoond. Gebruik het zoekveld om iemand te vinden.' })] : []));
  };
  search.addEventListener('input', paintPeople);

  const inField = () => body.contains(document.activeElement) && document.activeElement !== search && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const render = () => {
    if (sec.id === 'table' || sec.id === 'legal' || sec.id === 'streakr' || sec.id === 'sparks' || sec.id === 'intro' || sec.id === 'site' || sec.id === 'pin' || sec.id === 'plans' || sec.id === 'files' || sec.id === 'servers') return;
    if (sec.id === 'map') return;
    if (sec.id === 'storage') { if (SUBS.ready) ADMT.paintStorage?.(); return; }
    if (sec.id === 'overview') { ADMT.paintOverview(); return; }
    if (sec.id === 'mod') { MODV.paint?.(); RPT.paint?.(); return; }
    if (inField()) { dirty = true; return; }   // niet opnieuw tekenen terwijl een moderator typt
    dirty = false;
    if (sec.id === 'requests') reqBox.replaceChildren(...buildRequests());
    else paintPeople();
  };
  body.addEventListener('focusout', () => setTimeout(() => { if (dirty && !inField()) render(); }, 0));

  if (sec.id === 'requests') body.append(reqBox);
  else if (sec.id === 'people') body.append(fbBar, search, count, list);
  else if (sec.id === 'legal') body.append(ADMT.buildLegalEditor());
  else if (sec.id === 'overview') body.append(ADMT.buildOverview((id) => { if (id === 'reports') { MODV.tab = 'reports'; id = 'mod'; } NAV.admin = id; renderSidebar(); showMain('main'); }));
  else if (sec.id === 'storage') body.append(ADMT.buildStorage());
  else if (sec.id === 'mod') body.append(buildModPanel());
  else if (sec.id === 'streakr') body.append(STK.buildAdmin());
  else if (sec.id === 'sparks') body.append(buildSparksAllAdmin());
  else if (sec.id === 'map') body.append(buildMapAdmin());
  else if (sec.id === 'intro') body.append(buildIntroAdmin());
  else if (sec.id === 'plans') body.append(buildPlansAdmin());
  else if (sec.id === 'files') body.append(buildFilesAdmin());   // v2.1.0 pb174
  else if (sec.id === 'servers') body.append(buildServersAdmin());   // v2.2.0 pb178
  else if (sec.id === 'site') body.append(buildSiteAdmin());
  else if (sec.id === 'pin') body.append(buildPinPanel());
  else body.append(buildFeatureEditor(() => renderAdmin()));

  if (sec.id !== 'mod') { stopRptPanel(); clearInterval(MODV.tick); MODV.top = null; }
  adminView = { render };
  $('#main').replaceChildren(h('div', { class: 'pane adminpg' }, pageHead(sec.title, sec.sub), body));
  syncSubsWatch();
  render();
}

$('#adminBtn').addEventListener('click', () => togglePage('admin'));
$('#inboxBtn').innerHTML = I.bell + '<span class="bell-t">Meldingen</span><span class="unread" id="inboxBadge" hidden></span>';
$('#inboxBtn').addEventListener('click', () => togglePage('inbox'));

function openPlans() {
  if (!S.me) return;
  const body = h('div');
  // niet opnieuw tekenen terwijl iemand in een invoerveld typt (anders raakt de tekst kwijt als er live data binnenkomt)
  const inField = () => body.contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
  plansView = {
    editing: false, editor: null, dirty: false,
    render() { if (inField()) { this.dirty = true; return; } this.dirty = false; body.replaceChildren(...buildPlans()); }
  };
  body.addEventListener('focusout', () => setTimeout(() => { if (plansView?.dirty && !inField()) plansView.render(); }, 0));
  openDialog(
    h('h3', { text: 'Infinitum Upgrade' }),
    h('p', { class: 'sub', text: 'Vergelijk de versies en vraag een abonnement aan via een kort formulier.' }),
    body,
    h('div', { class: 'dlg-actions' }, h('button', { class: 'ghost', type: 'button', onclick: closeDialog, text: 'Sluiten' })));
  dlg.classList.add('plans');
  plansView.render();
  syncSubsWatch();
}
$('#premiumBtn').addEventListener('click', openPlans);

/* =====================  Welkomstvideo (v1.0, pb161)  =====================
   config/intro = { enabled, url, rev }. Is hij aan en heb je (url + rev) nog niet gezien, dan krijg je de video één keer te zien.
   Nieuwe link of "Opnieuw tonen" (rev + 1) in Admin -> Video: iedereen ziet hem weer.
   pb161: ingelogd onthoudt de server (POST /api/intro, collectie introViews) per account dat je hem zag, dus ook op een ander apparaat of na het wissen van je browser.
   Nog niet ingelogd: per browser (localStorage); log je daarna in, dan gaat dat mee naar je account. */
const INTRO_KEY = 'infinitum-intro-seen';
const INTRO = { shown: false, busy: false };
const introUrlOk = (u) => /^https:\/\/[^\s"'<>]{4,290}$/.test(String(u || ''));
const introTag = (c) => `${c.url}#${Math.max(0, Math.floor(Number(c.rev) || 0))}`;
const introSeen = () => { try { return localStorage.getItem(INTRO_KEY) || ''; } catch { return ''; } };
const introMine = () => spaPb() && !!auth.currentUser && S.started;   // ingelogd met een PocketBase-sessie: de server onthoudt het
const introMark = (tag) => {
  try { localStorage.setItem(INTRO_KEY, tag); } catch {}
  if (introMine()) pbCall('/api/intro', { action: 'seen', tag }).catch(() => {});
};
function openIntro(url, preview, label = 'Welkomstvideo', onClose) {
  document.querySelector('.intro-wrap')?.remove();
  let closed = false;
  const close = () => { if (closed) return; closed = true; wrap.remove(); document.removeEventListener('keydown', onKey); if (onClose) { try { onClose(); } catch (e) { console.error(e); } } };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const frame = h('iframe', { class: 'intro-frame', src: url, title: label, allow: 'autoplay; fullscreen; encrypted-media', allowfullscreen: '', referrerpolicy: 'no-referrer', sandbox: 'allow-scripts allow-same-origin allow-popups allow-presentation' });
  // Aan het einde van de video staat een knop "terug naar home" die BINNEN dit kader naar de homepagina navigeert (terwijl de adresbalk blijft staan).
  // Zodra het kader naar iets anders navigeert dan de video, sluiten we het dus en zit je weer op de pagina waar je vandaan kwam.
  let loads = 0;
  const sameDoc = () => { try { return frame.contentWindow.location.href.split('#')[0] === new URL(url, location.href).href.split('#')[0]; } catch { return false; } };
  frame.addEventListener('load', () => {
    if (++loads === 1) { try { frame.contentWindow.addEventListener('pagehide', close); } catch {} return; }   // zelfde site: sluit al bij het wegnavigeren, nog voor de homepagina laadt
    if (!sameDoc()) close();   // vangnet (ook voor een andere site)
  });
  // Bij de echte welkomstvideo en de uitlegvideo's staat er geen knop van Infinitum bovenop; alleen in het voorbeeld (admin) blijft 'Sluiten'.
  const btn = preview ? h('button', { class: 'glow intro-close', type: 'button', text: 'Sluiten', onclick: close }) : null;
  const wrap = h('div', { class: 'intro-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, ...(btn ? [frame, btn] : [frame]));
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  if (btn) btn.focus(); else frame.focus();
}
// Wordt aangeroepen bij het openen van de pagina en na het inloggen (startListeners).
async function introCheck() {
  if (INTRO.busy) return;
  INTRO.busy = true;
  try {
    try { await auth.authStateReady?.(); } catch {}   // eerst weten of je ingelogd bent, anders zou een ingelogde gebruiker de video op een nieuw apparaat nog eens zien
    if (auth.currentUser && !S.started) return;      // ingelogd maar de sessie loopt nog op: startListeners roept dit straks opnieuw aan
    let c = null;
    try { const s = await getDoc(doc(db, 'config', 'intro')); c = s.exists() ? s.data() : null; } catch { return; }   // niet leesbaar zonder inloggen? Dan na het inloggen opnieuw
    if (!c || c.enabled !== true || !introUrlOk(c.url)) return;
    const tag = introTag(c), local = introSeen() === tag;
    if (introMine()) {
      let r = null;
      try { r = await pbCall('/api/intro', { action: 'me' }); } catch {}
      if (r?.seen) { try { localStorage.setItem(INTRO_KEY, tag); } catch {} return; }   // al gezien (misschien op een ander apparaat)
      if (local || INTRO.shown) { introMark(tag); return; }                               // net in deze browser gezien (voor het inloggen): naar je account
    } else if (local || INTRO.shown) return;
    await new Promise((res) => { const wait = () => document.querySelector('.cookie-wrap') ? setTimeout(wait, 700) : res(); wait(); });   // eerst het cookievenster afhandelen
    if (INTRO.shown) return;
    INTRO.shown = true;
    introMark(tag);
    openIntro(c.url, false);
  } finally { INTRO.busy = false; }
}

/* Admin -> Video (pb161): status, cijfers (wie hem zag), instellen en opnieuw tonen. */
const INTRO_IC = { play: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>'),
  set: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  redo: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>') };
function buildIntroAdmin() {
  const box = h('div', { class: 'adm-cards intro-adm2' });
  let cur = { enabled: false, url: '', rev: 0 }, saving = false, loaded = false, stats = null, statsErr = false;
  const loadStats = async () => {
    if (!spaPb()) return;
    try { stats = await pbCall('/api/intro', { action: 'stats' }); statsErr = false; } catch { statsErr = true; }
    paint();
  };
  const save = async (next, msg) => {
    if (saving) return; saving = true; paint();
    try {
      await setDoc(doc(db, 'config', 'intro'), { enabled: next.enabled, url: next.url, rev: next.rev, updatedAt: serverTimestamp(), by: S.me.uid });
      cur = next; toast(msg);
    } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
    saving = false; paint(); loadStats();
  };
  const ago = (ms) => fmtWhen({ toDate: () => new Date(ms) });
  const paint = () => {
    const live = cur.enabled && introUrlOk(cur.url);
    const state = !loaded ? ['Laden…', ''] : live ? ['Aan', 'on'] : cur.url ? ['Uit', 'off'] : ['Geen video', 'off'];
    const pill = h('span', { class: 'intro-pill ' + state[1], text: state[0] });

    // 1. status en cijfers
    const tiles = [];
    if (spaPb() && stats && !statsErr) {
      const pct = stats.accounts ? Math.round(stats.seen / stats.accounts * 100) : 0;
      const tile = (n, t, d, tone) => h('div', { class: 'ov-tile ' + tone }, h('b', { text: String(n) }), h('span', { text: t }), h('small', { text: d }));
      tiles.push(h('div', { class: 'ov-tiles intro-tiles' },
        tile(stats.seen, 'Hebben hem gezien', stats.accounts ? `${pct}% van ${stats.accounts} accounts` : 'deze video', 'ok'),
        tile(Math.max(0, stats.accounts - stats.seen), 'Nog niet gezien', live ? 'krijgen hem bij hun volgende bezoek' : 'video staat uit', live ? 'warn' : ''),
        tile(stats.ever, 'Ooit een video gezien', 'ook een eerdere link of versie', '')));
      tiles.push(h('div', { class: 'intro-bar', role: 'img', 'aria-label': `${pct}% heeft de video gezien` }, h('i', { style: `width:${pct}%` })));
      if (stats.recent?.length) tiles.push(h('div', { class: 'intro-recent' }, h('small', { text: 'Laatst bekeken door' }),
        h('div', { class: 'intro-ppl' }, ...stats.recent.map(p => h('span', { class: 'intro-p' }, avatar(p.uid, p.name, 22, true), h('b', { text: p.name }), h('small', { text: ago(p.at) }))))));
    } else if (spaPb() && statsErr) tiles.push(h('p', { class: 'hint', text: 'De cijfers konden niet geladen worden. Staat de nieuwste serverversie erop?' }));
    else if (spaPb() && loaded) tiles.push(h('p', { class: 'hint', text: 'Cijfers laden…' }));
    const statusCard = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: INTRO_IC.play }),
        h('span', { class: 'item-text' }, h('b', { text: 'Welkomstvideo' }), h('small', { text: live ? 'Wie hem nog niet zag, krijgt hem één keer te zien.' : 'Niemand krijgt nu een video te zien.' })), pill),
      ...(cur.url ? [h('div', { class: 'intro-cur' }, h('small', { text: 'Huidige link' }), h('a', { href: cur.url, target: '_blank', rel: 'noopener noreferrer', text: cur.url }),
        h('small', { class: 'intro-ver', text: `versie ${cur.rev + 1}` }))] : []),
      ...tiles);

    // 2. instellen
    const cb = h('input', { type: 'checkbox' }); cb.checked = cur.enabled; cb.disabled = saving || !loaded;
    const url = h('input', { class: 'inp', type: 'url', maxlength: 290, placeholder: 'https://… (leeg laten = geen video)', autocomplete: 'off', 'aria-label': 'Link naar de video' }); url.value = cur.url; url.disabled = saving || !loaded;
    const sub = h('small');
    const go = h('button', { class: 'glow', type: 'button', text: saving ? 'Opslaan…' : 'Opslaan', disabled: saving || !loaded });
    const subText = () => {
      const u = url.value.trim();
      sub.textContent = !u ? 'Geen link ingevuld: niemand krijgt een video te zien.' : cb.checked ? 'Aan: iedereen die hem nog niet zag, krijgt hem te zien.' : 'Uit: niemand krijgt de video te zien.';
      go.disabled = saving || !loaded || (cb.checked === cur.enabled && u === cur.url);
    };
    cb.addEventListener('change', subText); url.addEventListener('input', subText); subText();
    const bad = (u) => u !== '' && !introUrlOk(u);
    go.onclick = () => {
      const u = url.value.trim();
      if (bad(u)) { toast('De link moet met https:// beginnen.'); return; }
      // Geen link = geen video: dan staat hij ook uit, en niemand krijgt iets te zien.
      const on = cb.checked && u !== '';
      save({ enabled: on, url: u, rev: cur.rev }, !u ? 'Opgeslagen. Geen link: niemand krijgt een video.' : u !== cur.url && on ? 'Opgeslagen. Nieuwe link: iedereen ziet de video opnieuw.' : 'Opgeslagen.');
    };
    const prev = h('button', { class: 'ghost', type: 'button', text: 'Voorbeeld bekijken', onclick: () => { const u = url.value.trim(); if (!introUrlOk(u)) { toast('Vul eerst een geldige https-link in.'); return; } openIntro(u, true); } });
    const setCard = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: INTRO_IC.set }),
        h('span', { class: 'item-text' }, h('b', { text: 'Instellen' }), h('small', { text: 'Verander je de link, dan zien ook mensen die de vorige al zagen de nieuwe.' }))),
      h('label', { class: 'up-check rs-opt' }, cb, h('span', { class: 'item-text' }, h('b', { text: 'Video tonen aan wie hem nog niet zag' }), sub)),
      h('label', { class: 'intro-lbl' }, h('small', { text: 'Link naar de video' }), url),
      h('div', { class: 'intro-acts' }, go, prev));

    // 3. opnieuw tonen
    const again = h('button', { class: 'ghost', type: 'button', text: 'Opnieuw tonen aan iedereen', disabled: saving || !loaded || !live,
      onclick: () => { if (!confirm('Iedereen, ook wie de video al zag, krijgt hem bij het volgende bezoek nog een keer te zien. Doorgaan?')) return; save({ ...cur, rev: cur.rev + 1 }, 'Klaar: iedereen ziet de video opnieuw.'); } });
    const againCard = h('div', { class: 'adm-card' },
      h('div', { class: 'adm-card-h' }, h('span', { class: 'set-ic', html: INTRO_IC.redo }),
        h('span', { class: 'item-text' }, h('b', { text: 'Opnieuw tonen' }), h('small', { text: 'Video aangepast maar de link is hetzelfde gebleven? Laat hem dan iedereen nog een keer zien.' }))),
      h('div', { class: 'intro-acts' }, again),
      h('p', { class: 'hint intro-note', text: 'Wat iemand zag, wordt per account op de server onthouden: ook op een ander apparaat of na het wissen van de browser ziet hij hem niet nog eens. Bezoekers die nog niet ingelogd zijn: per browser, en bij het inloggen gaat dat mee naar hun account.' }));
    box.replaceChildren(statusCard, setCard, againCard);
  };
  paint();
  getDoc(doc(db, 'config', 'intro')).then(s => { if (s.exists()) { const d = s.data(); cur = { enabled: d.enabled === true, url: String(d.url || ''), rev: Math.max(0, Math.floor(Number(d.rev) || 0)) }; } loaded = true; paint(); })
    .catch(() => { loaded = true; paint(); });
  loadStats();
  return box;
}

/* v1.0 pb59: Admin -> Downloads. Links die de homepage (index.html) voor de knoppen Windows en macOS gebruikt. Opslag: config/site { windowsUrl, macUrl, version } */
function buildSiteAdmin() {
  const box = h('div', { class: 'panel intro-adm' });
  let cur = { windowsUrl: '', macUrl: '', version: '' }, saving = false, loaded = false;
  const urlOk = (u) => u === '' || /^https:\/\/[^\s"'<>]{4,390}$/.test(u);
  const save = async (next) => {
    if (saving) return; saving = true; paint();
    try {
      await setDoc(doc(db, 'config', 'site'), { windowsUrl: next.windowsUrl, macUrl: next.macUrl, version: next.version, updatedAt: serverTimestamp(), by: S.me.uid });
      cur = next; toast('Opgeslagen. De homepage gebruikt de nieuwe links meteen (of binnen een minuut).');
    } catch (e) { toast(e?.code ? fbErr(e) : (e?.message || 'Opslaan mislukt.')); }
    saving = false; paint();
  };
  const paint = () => {
    const mk = (label, key, ph) => {
      const inp = h('input', { class: 'inp', type: 'url', maxlength: 400, placeholder: ph, autocomplete: 'off', 'aria-label': label }); inp.value = cur[key]; inp.disabled = saving || !loaded;
      return { inp, row: h('label', { class: 'intro-lbl' }, h('small', { text: label }), inp) };
    };
    const win = mk('Link voor Windows', 'windowsUrl', 'https://… (leeg = Binnenkort beschikbaar)');
    const mac = mk('Link voor macOS', 'macUrl', 'https://… (leeg = Binnenkort beschikbaar)');
    const ver = h('input', { class: 'inp', type: 'text', maxlength: 40, placeholder: 'bijv. 1.0.0 (mag leeg)', autocomplete: 'off', 'aria-label': 'Versie van de desktopapp' }); ver.value = cur.version; ver.disabled = saving || !loaded;
    const go = h('button', { class: 'glow', type: 'button', text: 'Opslaan', disabled: saving || !loaded });
    go.onclick = () => {
      const w = win.inp.value.trim(), m = mac.inp.value.trim();
      if (!urlOk(w) || !urlOk(m)) { toast('Een link moet met https:// beginnen.'); return; }
      save({ windowsUrl: w, macUrl: m, version: ver.value.trim().slice(0, 40) });
    };
    const open = h('a', { class: 'ghost', href: './', target: '_blank', rel: 'noopener', text: 'Homepage bekijken' });
    box.replaceChildren(
      h('p', { class: 'hint', text: 'Dit zijn de downloadknoppen op de homepage. Een gewone link naar het bestand werkt het best (bijv. de “Releases”-pagina van je GitHub-repo of een direct .exe/.dmg-bestand).' }),
      win.row, mac.row,
      h('label', { class: 'intro-lbl' }, h('small', { text: 'Versie (staat onder de knoppen)' }), ver),
      h('div', { class: 'intro-acts' }, go, open),
      h('p', { class: 'hint', text: 'Telefoon, tablet en Chromebook gebruiken de webversie (/web); daar is geen link voor nodig.' }));
  };
  paint();
  getDoc(doc(db, 'config', 'site')).then(s => { if (s.exists()) { const d = s.data(); cur = { windowsUrl: String(d.windowsUrl || ''), macUrl: String(d.macUrl || ''), version: String(d.version || '') }; } loaded = true; paint(); })
    .catch(() => { loaded = true; paint(); });
  return box;
}

/* =====================  Support-tickets (v1.2)  ===================== */
const FORUM = createForum({
  h, S, I, toast, fbErr, avatar, pbCall, pushPing, db, collection, query, limit, onSnapshot, dayLabel, tf, miniComposer, rich: (t) => richText(t),
  canSend: (s, ch) => canSend(s, ch), canMod: (s, ch) => canMod(s, ch), isVisible, openCtx, copyText,
  rrOn, bindWho: (el, key, info) => bindWho(el, key, info, true), prepareImage, uploadMedia, thumbUrl: (u) => thumbUrl(u), safeMedia: (u) => safeMedia(u), openLightbox: (u) => openLightbox(u),
  // v1.2.2: zelfde menu en emoji-reacties als in de gewone chat
  openReact: (m, x, y, save) => openPicker(m, x, y, save), reactionsEl: (m, save) => reactionsEl(m, save),
  forward: (text) => openForward({ text }), serverName: (sid) => serverInfo(sid)?.name || '',
  report: ({ uid, name, ctx }) => openReportDialog({ type: 'message', uid, name: String(PROF[uid]?.username || name || 'Onbekend').slice(0, 20), ctx }),
  isBlocked: (u) => isBlocked(u), block: (u, n) => isBlocked(u) ? unblockUser(u) : confirmBlock(u, PROF[u]?.username || n),
  clearNotes: (ids) => { for (const id of ids) deleteDoc(doc(db, 'notifications', id)).catch(() => {}); },
  onChange: () => { renderUnread(); scheduleSidebar(); }
});
// v1.2.2 pb97: polls in serverkanalen (js/polls.js)
const POLLS = createPolls({
  h, S, I, toast, fbErr, avatar, pbCall, db, collection, query, where, orderBy, limit, onSnapshot, tf, openCtx,
  openDialog: (...n) => openDialog(...n), closeDialog: () => closeDialog(), tgl: (...a) => tgl(...a),
  nameOf: (uid) => PROF[uid]?.username || 'iemand',
  enabled: () => BACKEND === 'pocketbase',
  onChange: () => repaintChat()
});
// v1.2.2 pb101: berichten inplannen (js/sched.js) en GIF's (js/gif.js)
function schedTarget(c = S.chat) {
  if (!c) return null;
  if (c.type === 'dm') return { kind: 'dm', chat: c.id, name: dmInfo(c.id)?.name || 'je vriend' };
  const s = serverInfo(c.id), cid = c.cid || GENERAL, ch = chanById(s, cid);
  if (ch && ['voice', 'tickets', 'forum'].includes(ch.type)) return { bad: 'In dit soort kanaal kun je geen berichten inplannen.' };
  return { kind: 'chan', chan: c.id + '_' + cid, sid: c.id, cid, name: (s?.name || 'server') + ' #' + (ch?.name || 'algemeen') };
}
const SCHED = createSched({
  h, S, toast, fbErr, pbCall, db, collection, query, where, orderBy, limit, onSnapshot,
  openDialog: (...n) => openDialog(...n), closeDialog: () => closeDialog(),
  enabled: () => BACKEND === 'pocketbase',
  current: () => schedTarget(),
  prepText: async (t) => { if (hasShortcode(t)) { try { await loadEmoji(); return replaceShortcodes(t); } catch { /* tekst blijft zoals getypt */ } } return t; },
  mentions: (t, text) => parseMentions(serverInfo(t.sid), text),
  sendNow: (t, text) => sendMessage(text, null, false, t.kind === 'dm' ? { type: 'dm', id: t.chat, col: collection(db, 'chats', t.chat, 'messages') } : { type: 'server', id: t.sid, cid: t.cid, col: chanMsgCol(t.sid, t.cid) }),
  targetName: (it) => { if (it.kind === 'dm') return dmInfo(it.chat)?.name || 'je vriend'; const i = it.chan.indexOf('_'); return serverInfo(it.chan.slice(0, i))?.name || 'een server'; }
});
const EMB = createEmbeds({   // v1.3.4: linkvoorbeelden
  h,
  workerUrl: () => (PUSH_URL ? PUSH_URL.replace(/\/$/, '') : ''),
  token: () => auth.currentUser.getIdToken(),
  // v2.0.5: geeft de Worker een fout (bijv. 404: /embed bestaat daar nog niet), dan ziet een moderator dat één keer
  onProblem: (status) => { if (isMod() && (status === 404 || status === 401 || status === 403)) toast(status === 404 ? 'Linkvoorbeelden: de Worker kent /embed niet. Zet de nieuwste worker.js online.' : 'Linkvoorbeelden: de Worker weigert (inloggen mislukt, ' + status + ').'); }
});
const GIFS = createGifs({
  h, S, toast, pbCall, db, collection, query, where, orderBy, limit, onSnapshot,
  workerUrl: () => (PUSH_URL ? PUSH_URL.replace(/\/$/, '') : ''),
  token: () => auth.currentUser.getIdToken()
});
function repaintChat() { const c = S.chat; if (c?.type === 'server' && c.lastMsgs && $('#msgList')) renderMessages(c.lastMsgs); }
const TICKETS = createTickets({
  h, S, I, toast, fbErr, avatar, pbCall, pushPing, db, collection, query, orderBy, onSnapshot, notify, dayLabel, tf,
  hasPerm, serverInfo, chanById, isVisible, rrOn, miniComposer, rich: (t) => richText(t),
  enabled: () => BACKEND === 'pocketbase',
  onChange: () => { renderUnread(); scheduleSidebar(); },
  goTo: (sid, cid, tid) => goTicket(sid, cid, tid)
});

applyAppearance();
setMode('login');
introCheck();

/* =====================  Admin-schermen (v0.37)  ===================== */
const ADMT = createAdminTools({
  h, I, S, db, auth, toast, fbErr, avatar, fmtWhen, SUBS, RPT, needsMe,
  modCount: () => creditUids().length,
  LEGAL_DOCS, LEGAL_DEFAULT, loadLegal, renderLegalText, doc, setDoc, serverTimestamp,
  openDialog, closeDialog, dlg,
  workerUrl: () => (PUSH_URL ? PUSH_URL.replace(/\/$/, '') : ''),
  afterWipe: (uid) => { delete PROF[uid]; adminView?.render(); }
});

/* =====================  Bellen (v0.19)  ===================== */
const VOICE = createVoice({
  h, S, auth, avatar, toast, fbErr, tierAtLeast, askUpgrade,
  musicBadge: (uid, extra) => LFM.callBadge(uid, extra),   // v0.36
  workerUrl: () => (PUSH_URL ? PUSH_URL.replace(/\/$/, '') : ''),
  inCall: () => CALLS.inCall(),
  onChange: () => scheduleSidebar(),
  goTo: (sid, cid) => gotoVoice(sid, cid, false),
  openListen: () => toast('Je luistert mee via Admin → Servers.'),   // pb180
  onListenEnd: (sid, cid) => siaListenEnd(sid, cid)
});
const CALLS = createCalls({
  inVoice: () => VOICE.active(),
  goDm: (id) => { if (!id || !dmInfo(id)) return; S.activeDm = id; S.tab = 'dms'; renderTabs(); renderSidebar(true); showMain(); },   // v2.0.2 pb144: klik op het balkje
  musicBadge: (uid, extra) => LFM.callBadge(uid, extra),   // v0.36
  h, $, S, auth, avatar, toast, tierAtLeast, askUpgrade, pushPing, fbErr,
  isBlocked, isDnd: () => manualState() === 'dnd',
  workerUrl: () => (PUSH_URL ? PUSH_URL.replace(/\/$/, '') : '')
});

/* =====================  Muziekstatus via Discord (Lanyard), ListenBrainz of Last.fm (v0.36, bronnen pb59)  ===================== */
const LFM = createLastfm({
  h, S, PROF, CFG, saveSet, db, doc, updateDoc, deleteField, runTransaction, auth, toast, fbErr, openDialog, closeDialog, dlg,
  pbCall: BACKEND === 'pocketbase' ? pbCall : null,   // pb147: Spotify via de server
  pbBeacon: BACKEND === 'pocketbase' ? pbBeacon : null,   // pb149: bij het sluiten de server laten overnemen
  workerUrl: () => (PUSH_URL ? PUSH_URL.replace(/\/$/, '') : ''),
  openIntro: (...a) => openIntro(...a),
  presState: (u) => presState(u),
  invisible: () => activeManual() === 'invisible',
  rerender: () => { if (S.tab === 'settings') renderSettings(); },
  skinTrack: (card, uid, a) => skinTrack(card, uid, a), skinCm: (el, uid) => skinCm(el, uid)   // Sparks stap 14
});

/* =====================  Streakr (v0.13)  ===================== */
const STK = createStreakr({
  h, $, S, PROF, avatar, dotted, toast, loadProfiles, watch, fbErr, notify, pushPing,
  accepted, otherId, otherName, tierAtLeast, askUpgrade, openDialog, closeDialog,
  safeMedia, CLD_BASE, uploadMedia, modStatus, modLockText,
  dmInfo, sendDm: (fid, text, reply) => sendMessage(text, reply || null, false, { type: 'dm', id: fid, col: collection(db, 'chats', fid, 'messages') }),
  isMobile: IS_MOBILE, cloudOn: !!(CLOUDINARY_CLOUD && CLOUDINARY_PRESET),
  setTab: (t) => setTab(t), scheduleSidebar: () => scheduleSidebar(),
  sparksOn: () => sparksVisible() && spaPb(), goRestorerShop: () => goRestorerShop(),   // pb136: herstellers kopen met Sparks
  adminUsers: () => SUBS.list,   // v0.1: Admin -> Streakr: mensen zoeken
  goDm: (id) => { S.activeDm = id; S.tab = 'dms'; renderTabs(); renderSidebar(true); showMain(); }
});
