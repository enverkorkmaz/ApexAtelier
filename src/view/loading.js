// The wait while the engine is built, shown as a race start: five red lights come on one by one as the work
// really advances, then all go out and the engine runs.
// What each step says, and about how long it takes in tenths of a second.
export const STEPS = {
  studio: ['Setting up the lamps', 'Lambalar kuruluyor', 6],
  nose: ['Moulding the nose', 'Burun kalıplanıyor', 2, 'car'],
  body: ['Laying up the bodywork', 'Karbon gövde seriliyor', 3, 'car'],
  floor: ['Fitting the floor', 'Taban takılıyor', 1, 'car'],
  wings: ['Setting the wings', 'Kanatlar ayarlanıyor', 2, 'car'],
  halo: ['Bolting on the halo', 'Halo sabitleniyor', 1, 'car'],
  wheels: ['Warming the tyres', 'Lastikler ısıtılıyor', 4, 'car'],
  suspension: ['Aligning the suspension', 'Süspansiyon ayarlanıyor', 4, 'car'],
  gearbox: ['Meshing eight gears', 'Sekiz vites oturtuluyor', 4, 'car'],
  cockpit: ['Fitting the seat', 'Koltuk oturtuluyor', 2, 'car'],
  lines: ['Running brake pipes and cables', 'Fren boruları ve kablolar döşeniyor', 1, 'car'],
  crank: ['Balancing the crankshaft', 'Krank mili dengeleniyor', 3],
  gears: ['Cutting the gears', 'Dişliler kesiliyor', 2],
  cylinders: ['Boring the cylinders', 'Silindirler işleniyor', 7],
  heads: ['Seating 24 valves', '24 supap yerine oturuyor', 4],
  plenum: ['Curing the carbon', 'Karbon pişiriliyor', 1],
  cover: ['Closing the front cover', 'Ön kapak kapatılıyor', 4],
  pumps: ['Filling oil and water', 'Yağ ve su dolduruluyor', 7],
  windings: ['Bending the copper windings', 'Bakır sargılar bükülüyor', 1],
  battery: ['Laying up the battery case', 'Batarya kutusu hazırlanıyor', 2],
  cells: ['Stacking 216 cells', '216 hücre diziliyor', 2],
  cooling: ['Brazing the radiators', 'Radyatörler lehimleniyor', 2],
  turbo: ['Spinning up the turbo', 'Turbo döndürülüyor', 3],
  bolts: ['Tightening the bolts', 'Cıvatalar sıkılıyor', 11],
  polish: ['Polishing the metal', 'Metaller parlatılıyor', 12],
  start: ['Ready to start', 'Çalışmaya hazır', 5],
};
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
// A hidden tab draws nothing, so do not wait for a picture for ever.
const painted = () => Promise.race([new Promise((done) => requestAnimationFrame(() => setTimeout(done))), pause(60)]);

/** `car`: the steps that only the whole car needs count as well. */
export function startLights(lang, instant, car) {
  const list = Object.entries(STEPS).filter(([, s]) => car || s[3] !== 'car');
  const box = document.getElementById('loading'), lamps = [...box.querySelectorAll('i')], bar = box.querySelector('b'), [text, percent] = [box.querySelector('span'), box.querySelector('output')];
  const total = list.reduce((sum, [, s]) => sum + s[2], 0);
  const failed = () => { text.textContent = ['Could not start. Please reload the page.', 'Açılamadı. Sayfayı yenile.'][lang]; percent.textContent = ''; };
  addEventListener('error', failed); addEventListener('unhandledrejection', failed);
  const asText = (k) => (lang ? `%${Math.round(k * 100)}` : `${Math.round(k * 100)}%`);
  let before = 0;
  const step = async (key) => {
    let from = 0;
    for (const [k, s] of list) { if (k === key) break; from += s[2] / total; }
    const share = STEPS[key][2] / total;
    // A step named again has got a little further.
    before = before < from ? from : before + (from + share - before) * 0.25;
    text.textContent = STEPS[key][lang];
    percent.textContent = asText(before);
    bar.style.transform = `scaleX(${before + share * 0.6})`; // glides on while the step keeps the page busy
    lamps.forEach((l, i) => l.classList.toggle('on', before >= (i + 1) / 5 - 0.04));
    await painted();
  };
  return {
    step,
    /** Works through a generator, showing each step it names, and returns its result. */
    async run(steps) {
      for (;;) { const { done, value } = steps.next(); if (done) return value; await step(value); }
    },
    /** Lights out. */
    async out() {
      removeEventListener('error', failed); removeEventListener('unhandledrejection', failed);
      if (!instant) {
        for (const l of lamps) l.classList.add('on');
        bar.style.transform = 'none'; percent.textContent = asText(1);
        await pause(250);
        for (const l of lamps) l.classList.remove('on');
        await pause(60);
        box.classList.add('gone');
        pause(600).then(() => box.remove());
      } else box.remove();
    },
  };
}
