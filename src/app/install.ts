// Installing the game as an app of its own. The browser decides when it offers this; we keep the offer until the button is pressed.
import { signal } from '@preact/signals';
interface Offer extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; }
let offer: Offer | null = null;
const app = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: window-controls-overlay)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** app: running installed. ready: one click away. done: just installed. how: has to be done from the browser's own menu. */
export const install = signal<'app' | 'ready' | 'done' | 'how'>(app() ? 'app' : 'how');
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Offer; install.value = 'ready'; });
addEventListener('appinstalled', () => { offer = null; install.value = 'done'; void navigator.storage?.persist?.(); });
export async function installNow() { const o = offer; if (!o) return; offer = null; try { await o.prompt(); if ((await o.userChoice).outcome === 'dismissed') install.value = 'how'; } catch { install.value = 'how'; } }
/** Where this browser keeps the command, in its own words. */
export function howTo(ua = navigator.userAgent): string {
  if (/Edg\//.test(ua)) return 'In Edge, open the … menu, then Apps, then “Install this site as an app”. If you see “Open in March of Epochs”, it is already installed.';
  if (/Firefox\//.test(ua)) return 'Firefox may not install games like this one. Open this page in Chrome or Edge and use the button there.';
  if (/Chrome\//.test(ua)) return 'In Chrome, open the ⋮ menu, then “Cast, save and share”, then “Install page as app”. If you see “Open in March of Epochs”, it is already installed.';
  if (/Safari\//.test(ua) && /Mac/.test(ua)) return 'In Safari, open the File menu, then “Add to Dock”. Games saved in Safari do not move over to the app.';
  return 'Open this page in Chrome or Edge to install it.';
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => undefined); }); // asking again is what brings the copy up to date
