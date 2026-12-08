// A short message over the foot of the screen for things that happen outside any one page (a file
// saved, a download that failed), read out by screen readers. A new one replaces the last.
let timer = 0;

export function announce(message: string, ms = 4000): void {
  let el = document.getElementById('app-announce');
  if (!el) {
    el = document.createElement('div');
    el.id = 'app-announce';
    el.className = 'app-announce';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = message;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => el.remove(), ms);
}
