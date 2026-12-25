// GoatCounter events: no cookies, no personal data. Page views come from the count.js tag, which vite.config.ts adds to
// production builds only and which ignores localhost, so in development these calls do nothing.
// Only the names below are ever sent, never what somebody wrote, drew or showed the camera.
type Count = (o: { path: string; title: string; event: boolean }) => void;
declare global { interface Window { goatcounter?: { count?: Count } } }

const fired = new Set<string>();
/** Count something once per page load, e.g. countOnce('wrote', '...') as /the-rain-knows/wrote. */
export function countOnce(name: string, title: string, tries = 10) {
  if (!import.meta.env.PROD || fired.has(name)) return; const count = window.goatcounter?.count;
  if (!count) { if (tries) setTimeout(() => countOnce(name, title, tries - 1), 1000); return; } // the script loads when it likes, or is blocked
  fired.add(name); count({ path: `/the-rain-knows/${name}`, title: `The Rain Knows: ${title}`, event: true });
}

/** The rain has no end to reach, so count the minutes it was on screen. */
export function countMinutes() {
  let min = 0; const id = setInterval(() => { if (document.hidden) return; min++; if ([1, 5, 15].includes(min)) countOnce(`watched-${min}-min`, `watched ${min} min`); if (min >= 15) clearInterval(id); }, 60_000);
}

let last = -1;
/** Report the film's playhead. Seeking past a mark does not count, only playing through it. */
export function countProgress(t: number, dur: number) {
  const was = last; last = t; if (was < 0 || t <= was || t - was > 1.5) return;
  for (const m of [20, 40, 60, 80, 100]) { const at = m === 100 ? dur - .6 : dur * m / 100; if (was < at && t >= at) countOnce(`making/progress-${m}`, `making-of ${m}%`); }
}
