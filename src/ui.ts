export const app = document.getElementById('app')!;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export function $<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = app): T {
  return root.querySelector(selector) as T;
}

/** 画面を切り替えるときに、前の画面の購読やタイマーを止める */
type Cleanup = () => void;
let cleanups: Cleanup[] = [];
export const onLeave = (fn: Cleanup) => cleanups.push(fn);
export function leave() {
  cleanups.forEach((fn) => fn());
  cleanups = [];
}

export function message(title: string, body = '', action = '') {
  app.innerHTML = `
    <main class="page center">
      <h1 class="title">${esc(title)}</h1>
      ${body ? `<p class="lead">${esc(body)}</p>` : ''}
      ${action}
    </main>`;
}

export const footer = `
  <footer class="footer">
    <a href="https://crssrds.jp/" target="_blank" rel="noopener noreferrer">© crossroads inc.</a>
  </footer>`;

/** 数字を掲げている間に画面が暗くならないようにする */
export async function keepScreenOn() {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    onLeave(() => lock?.release());
  } catch {
    // 対応していない端末では何もしない
  }
}
