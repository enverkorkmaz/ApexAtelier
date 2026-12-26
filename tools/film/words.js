// What is written on the picture. Big lines: [from, to, text, small text, place]. Labels: [from, to, part, name, detail, dx, dy].
export const LINES = [
  [0.4, 2.6, 'You know the outside.', '', 'left'], [3.2, 5.5, 'Now see everything inside.', '', 'corner'],
  [6.7, 8.8, 'Apex Atelier', 'A 2026 Formula 1 car, built from the inside out', 'centre'],
  [26.0, 28.3, 'It runs.', '', 'corner'], [28.6, 30.6, 'Cut it open while it does.', '', 'corner'],
  [48.9, 50.4, 'Every part in its place.', '', 'left'], [50.9, 53.8, 'Flaps that lie flat for the straights.', '', 'left'],
  [54.1, 56.5, 'Click any part. Read what it does.', '', 'over'], [56.6, 58.7, 'Cut it open.', '', 'over'], [58.8, 60.4, 'Take it apart with one slider.', '', 'over'],
  [60.8, 64.3, 'Put it in the wind tunnel.', '', 'low'], [64.7, 67.8, 'Red where the air pushes. Blue where it pulls.', '', 'low'],
  [68.7, 75, 'Apex Atelier', 'Runs in your browser. Free and open source.', 'end'],
];
export const LABELS = [
  [9.0, 10.3, 'crankshaft', 'Crankshaft', 'Three crank pins', -250, 120], [10.95, 11.8, 'piston', 'Pistons', 'Six of them, rings included', 300, -170],
  [12.9, 13.9, 'block', 'Cylinder banks', '1.6 litres in a 90° V6', 330, 90], [14.5, 15.3, 'intakeValves', '24 valves', 'Closed by air springs', 430, -120],
  [15.6, 16.6, 'camshafts', 'Four camshafts', 'Driven by gears', 300, -170], [18.3, 19.4, 'exhaustHeaders', 'Exhaust headers', 'One set for each bank', -320, 150],
  [19.8, 20.8, 'turbineHousing', 'Turbocharger', 'Close behind the block', 430, 200], [22.8, 24.0, 'mguStator', 'Electric motor', '350 kW', 260, 190], [24.5, 25.45, 'batteryCells', 'Battery', '216 cells', 260, 180],
  [33.7, 34.4, 'survivalCell', 'Survival cell', 'Carbon, around the driver', -100, -230], [35.05, 36.0, 'radiators', 'Coolers', 'Three on each side', 170, 330],
  [36.7, 38.45, 'gears', 'GEAR', 'Eight real gear pairs', 60, 300], [40.1, 41.1, 'driveShafts', 'Drive shafts', 'To the rear wheels', 90, 230], [43.0, 43.7, 'steeringWheel', 'Cockpit', 'Seat, belts, wheel and pedals', -330, -170], [43.75, 44.7, 'halo', 'Halo', 'Protects the driver’s head', 230, -190],
];
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return 1 - (1 - x) ** 3; };
const css = `*{margin:0;box-sizing:border-box}html,body{width:1920px;height:1080px;background:transparent;overflow:hidden;font-family:"Inter Display",Inter;color:#f3f1ec}
.line{position:absolute;font-weight:600;letter-spacing:-.022em;line-height:1.06}.line small{display:block;font-weight:400;letter-spacing:-.005em;color:#c4c1bb}
.left{left:110px;top:118px;font-size:92px}.corner{left:110px;top:84px;font-size:76px;width:560px}.centre{left:0;right:0;top:300px;text-align:center;font-size:132px}.centre small{font-size:42px;margin-top:22px}
.over{left:0;right:0;top:44px;text-align:center;font-size:56px}.low{left:0;right:0;bottom:70px;text-align:center;font-size:64px}.end{left:110px;top:92px;font-size:128px}.end small{font-size:42px;margin-top:20px}.end b{display:block;margin-top:20px;font-size:40px;font-weight:500;letter-spacing:0;color:#ff7a40}
svg{position:absolute;inset:0}.tag{position:absolute;white-space:nowrap}.tag h2{font-size:46px;font-weight:600;letter-spacing:-.015em;line-height:1.1}.tag p{font-size:30px;color:#c4c1bb;margin-top:5px}
#fade{position:absolute;inset:0;background:#000}`;
export function start() { document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`); document.body.innerHTML = '<svg width="1920" height="1080"></svg><div id="words"></div><div id="fade"></div>'; }
/** spots: part name to [x, y] from 0 to 1. */
export function write(t, spots) {
  let html = '', draw = '';
  for (const [a, b, text, small, place] of LINES) if (t >= a && t < b) {
    const on = ease((t - a) / 0.45), off = place === 'end' ? 0 : ease((t - b + 0.22) / 0.22), up = (1 - on) * 26 - off * 10;
    const late = ease((t - a - 0.35) / 0.5), url = place === 'end' ? `<b style="opacity:${ease((t - a - 0.9) / 0.5)}">github.com/enverkorkmaz/ApexAtelier</b>` : '';
    html += `<div class="line ${place}" style="opacity:${on * (1 - off)};transform:translateY(${up}px)">${text}${small ? `<small style="opacity:${late}">${small}</small>` : ''}${url}</div>`;
  }
  for (const [a, b, id, name, detail, dx, dy] of LABELS) if (t >= a && t < b && spots[id]) {
    const on = ease((t - a) / 0.35), off = ease((t - b + 0.18) / 0.18), alpha = on * (1 - off), x = spots[id][0] * 1920, y = spots[id][1] * 1080, gear = 1 + Math.min(7, Math.max(0, Math.floor((t - 36.7) / 0.22)));
    const X = Math.min(1500, Math.max(420, x + dx)), Y = Math.min(960, Math.max(110, y + dy)), k = dx < 0 ? -1 : 1, title = name === 'GEAR' ? `Gear ${gear}` : name;
    draw += `<g opacity="${alpha}" stroke="#f3f1ec" stroke-width="2.5" fill="none"><path d="M${x} ${y}L${x + (X - x) * on} ${y + (Y - y) * on}h${k * 46 * on}"/><circle cx="${x}" cy="${y}" r="7" fill="#ff6a2b" stroke="none"/></g>`;
    html += `<div class="tag" style="opacity:${alpha};top:${Y - 27}px;${k > 0 ? `left:${X + 62}px` : `right:${1920 - X + 62}px;text-align:right`}"><h2>${title}</h2><p>${detail}</p></div>`;
  }
  document.querySelector('svg').innerHTML = draw; document.getElementById('words').innerHTML = html;
  document.getElementById('fade').style.opacity = Math.min(0.996, Math.max(1 - t / 0.4, (t - 73.5) / 0.45, 0));
}
