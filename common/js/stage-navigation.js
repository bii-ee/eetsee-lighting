// Навігація розділів та відновлення положення прокручування.
export function createStageNavigation(tabs, show) {
  const valid = new Set(tabs.filter(t => !t.disabled).map(t => t.dataset.stage));
  const key = s => `lighting:stage-scroll:${location.pathname}:${s}`;
  const fromHash = () => valid.has(location.hash.slice(1)) ? location.hash.slice(1) : 'experiment';
  const initial = fromHash();
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  const read = s => { try { return Math.max(0, Number(sessionStorage.getItem(key(s))) || 0); } catch { return 0; } };
  const initialY = reload ? read(initial) : 0;
  let stage = null, busy = false, pending = null, running = null;
  const save = () => { if (stage && !busy) try { sessionStorage.setItem(key(stage), String(window.scrollY)); } catch {} };
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const notice = document.createElement('p');
  notice.className = 'panel'; notice.hidden = true; notice.setAttribute('role', 'alert');
  tabs[0]?.closest('nav')?.after(notice);
  function setAddress(s) { const url = new URL(location.href); url.hash = s; history.replaceState(history.state, '', url); }
  async function drain() {
    while (pending) {
      const {next, y} = pending; pending = null; notice.hidden = true;
      try {
        await show(next);
        stage = next; setAddress(stage);
        // Відновлення прокручування після компонування розділу.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        window.scrollTo({top:y, behavior:'instant'});
      } catch (error) {
        console.error(error);
        notice.textContent = 'Не вдалося відкрити розділ. Спробуйте ще раз або оновіть сторінку.';
        notice.hidden = false;
        if (stage) setAddress(stage);
      }
    }
  }
  function open(next, y = 0) {
    if (!valid.has(next)) return Promise.resolve();
    pending = {next, y};
    if (busy) return running;
    save(); busy = true;
    running = drain().finally(() => { busy = false; running = null; save(); });
    return running;
  }
  for (const tab of tabs) if (!tab.disabled) tab.addEventListener('click', () => open(tab.dataset.stage));
  window.addEventListener('hashchange', () => open(fromHash()));
  window.addEventListener('scroll', save, {passive:true});
  window.addEventListener('pagehide', save);
  return {start:() => open(initial, initialY), open};
}
