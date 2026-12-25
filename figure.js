// Draws a jointed person from the angles in data.js.
const RAD = Math.PI / 180, GROUND = 184, W = 220;
const go = (p, a, l) => [p[0] + Math.cos(a * RAD) * l, p[1] + Math.sin(a * RAD) * l];

function solve(pose, flip) {
  const f = pose.v === 'f', z = pose.z || 1, j = {};
  j.hip = [0, 0];
  j.mid = go(j.hip, pose.t[0], 25);
  j.top = go(j.mid, pose.t[1], 25);
  j.head = go(j.top, pose.h, 21);
  const s = go(j.top, pose.t[1] + 180, 4), q = pose.t[1] + 90, w = f ? 13 : 0;
  j.As = go(s, q, w); j.Bs = go(s, q, -w);
  j.Lp = [f ? 7 : 0, 0]; j.Rp = [f ? -7 : 0, 0];
  for (const k of 'AB') { j[k + 'e'] = go(j[k + 's'], pose[k][0], 25); j[k + 'h'] = go(j[k + 'e'], pose[k][1], 24); }
  for (const k of 'LR') { j[k + 'k'] = go(j[k + 'p'], pose[k][0], 36); j[k + 'a'] = go(j[k + 'k'], pose[k][1], 36); j[k + 't'] = go(j[k + 'a'], pose[k][2], 10); }
  j.palm = pose.hand === undefined ? j.Bh : go(j.Bh, pose.hand, 9);
  // Rest the lowest point on the floor and centre the figure.
  const pts = Object.entries(j), pad = k => k === 'head' ? 11 : k === 'hip' ? 11 : /[pk]$/.test(k) ? 7 : 5;
  const x0 = Math.min(...pts.map(([k, p]) => p[0] - pad(k))), x1 = Math.max(...pts.map(([k, p]) => p[0] + pad(k)));
  const y0 = Math.min(...pts.map(([k, p]) => p[1] - pad(k))), y1 = Math.max(...pts.map(([k, p]) => p[1] + pad(k)));
  const dx = W / 2 - (x0 + x1) / 2 * z - (pose.wall ? 8 : 0);
  const dy = z > 1.4 || pose.crop ? 26 - y0 * z : (pose.mat ? 100 - (y0 + y1) / 2 : GROUND - y1 * z);
  for (const k in j) { const x = j[k][0] * z + dx; j[k] = [flip ? W - x : x, j[k][1] * z + dy]; }
  j.z = [z, 0];
  const wx = x1 * z + dx + 2;
  return { j, pose, crop: z > 1.4 || pose.crop, flip: !!flip, wall: pose.wall ? (flip ? W - wx : wx) : null };
}
const mix = (a, b, t) => { const j = {}; for (const k in b.j) j[k] = [a.j[k][0] + (b.j[k][0] - a.j[k][0]) * t, a.j[k][1] + (b.j[k][1] - a.j[k][1]) * t]; return { ...b, j }; };

function paint(fig, puff = 0) {
  const { j, pose, flip, wall } = fig, z = j.z[0], n = v => v.toFixed(1), P = p => n(p[0]) + ' ' + n(p[1]);
  const line = (c, w, ...p) => `<path d="M${p.map(P).join('L')}" class="${c}" stroke-width="${n(w * z)}"/>`;
  const leg = (k, far) => line('sk' + far, 8, j[k + 'a'], j[k + 't']) + line('lg' + far, 12, j[k + 'k'], j[k + 'a']) + line('lg' + far, pose.v === 'f' ? 14.5 : 16, j[k + 'p'], j[k + 'k']);
  const arm = (k, far) => line('sk' + far, 7.5, j[k + 'e'], j[k + 'h'], ...(k === 'B' ? [j.palm] : [])) + line('sk' + far, 8.5, j[k + 's'], j[k + 'e']) + line('tp' + far, 10.5, j[k + 's'], [0, 1].map(i => j[k + 's'][i] * .6 + j[k + 'e'][i] * .4));
  const f = pose.v === 'f', dir = flip ? -1 : 1, ang = Math.atan2(j.head[1] - j.top[1], j.head[0] - j.top[0]) / RAD + 90;
  const lying = !f && Math.abs(Math.abs(ang) - 90) < 25 && Math.sign(ang) === -dir || ang > 240;
  let bg = '';
  if (pose.mat) bg += `<rect x="18" y="8" width="184" height="184" rx="14" class="mat"/>`;
  else if (!fig.crop) bg += `<path d="M-600 ${GROUND}H900V900H-600Z" class="floor"/>`;
  if (wall !== null) bg += `<rect x="${flip ? -200 : n(wall)}" y="-900" width="${n(flip ? wall + 200 : 400)}" height="${GROUND + 900}" class="wall"/>`;
  if (pose.chair) { const x = j.hip[0], y = j.hip[1] + 9; bg += `<g class="chair" transform="translate(${n(x)} ${n(y)}) scale(${dir} 1)"><path d="M-16 -52V${n(GROUND - y)}M-16 4H24V${n(GROUND - y)}"/></g>`; }
  const tw = (f ? 25 : 21) + puff;
  const body = f
    ? `<path d="M${P(j.Rp)}Q${P(j.mid)} ${P(j.Bs)}L${P(j.As)}Q${P(j.mid)} ${P(j.Lp)}Z" class="tp" stroke-width="${n(12 * z)}" style="fill:var(--top)"/>` + line('tp', tw - 1, j.mid, j.mid)
    : `<path d="M${P(j.hip)}Q${P(j.mid)} ${P(j.top)}" class="tp" stroke-width="${n(tw * z)}"/>`;
  const hips = f ? line('lg', 16, j.Lp, j.Rp) : line('lg', 21, j.hip, j.hip);
  const head = line('sk', 9, j.top, j.head) + `<g transform="translate(${P(j.head)}) rotate(${n(ang)}) scale(${n(dir * z)} ${n(z)})">` +
    (f ? `<circle cy="-15" r="5.5" class="hr"/><circle r="11" class="hd"/><path d="M-11.6 1C-13-15 13-15 11.6 1C8-5 1-7-4-7C-7-6-10-3-11.6 1Z" class="hr"/>`
       : `<circle cx="${lying ? 0 : -11}" cy="${lying ? -14 : -8}" r="5.5" class="hr"/><circle r="11" class="hd"/><circle cx="11" cy="1.5" r="2" class="hd"/><path d="M6-10.5C-4-16-15-7-11 5C-9 9-5 9-4 5C-3 0-1-3 3-4C6-5 8-7 6-10.5Z" class="hr"/>`) + '</g>';
  const arms = f && arm('B', '') + arm('A', '');
  const top = f ? (pose.behind ? arms : '') + body + hips + leg('R', '') + leg('L', '') + head + (pose.behind ? '' : arms)
    : leg('R', ' far') + (pose.back ? arm('A', ' far') : arm('B', ' far')) + body + hips + leg('L', '') + head + (pose.back ? arm('B', '') : arm('A', ''));
  return bg + top;
}
const figure = (id, flip, cls = '') => `<svg viewBox="0 0 ${W} 200" class="fig ${cls}" aria-hidden="true">${paint(solve(STRETCHES[id].pose, flip))}</svg>`;
