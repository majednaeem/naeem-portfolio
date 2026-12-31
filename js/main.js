/* Page behaviour: menu, scroll tours, robot arm panel, email form. */
(function () {
  const $ = id => document.getElementById(id), root = document.documentElement;

  // Menu
  const nav = $('nav'), burger = $('burger');
  const setMenu = open => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
  burger.onclick = () => setMenu(!nav.classList.contains('open'));
  nav.addEventListener('click', e => { if (e.target.closest('nav a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  const links = [...document.querySelectorAll('#menu a')], targets = links.map(a => document.querySelector(a.hash));

  // Email form: hands the message to the visitor's own mail app
  $('mail').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target.elements;
    location.href = 'mailto:majedulnaeem@gmail.com?subject=' + encodeURIComponent(f.subject.value) + '&body=' + encodeURIComponent(f.body.value + '\n\n' + f.name.value);
  });

  // Award photos
  const viewer = $('viewer'), show = { set: '', count: 1, at: 1 };
  function photo(i) {
    show.at = (i - 1 + show.count) % show.count + 1;
    $('v-img').src = 'assets/awards/' + show.set + '-' + show.at + '.jpg';
    $('v-img').alt = $('v-title').textContent + ', photo ' + show.at;
    $('v-count').textContent = show.count > 1 ? show.at + ' of ' + show.count : '';
  }
  document.querySelectorAll('.shot').forEach(b => { b.onclick = () => {
    const name = b.querySelector('b'), result = b.querySelector('strong');
    show.set = b.dataset.set; show.count = +b.dataset.count;
    $('v-title').textContent = name ? name.textContent + ': ' + result.textContent : 'World Robot Olympiad 2025, Singapore';
    viewer.classList.toggle('one', show.count === 1); photo(1); viewer.showModal();
  }; });
  $('v-prev').onclick = () => photo(show.at - 1);
  $('v-next').onclick = () => photo(show.at + 1);
  $('v-close').onclick = () => viewer.close();
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') photo(show.at - 1); if (e.key === 'ArrowRight') photo(show.at + 1); });

  // The small robot crosses the numbers as the page scrolls, and the numbers count up once
  const track = $('track'), rover = $('rover'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  function drive() {
    const r = track.getBoundingClientRect(), p = calm.matches ? 0.5 : Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height)));
    rover.style.transform = 'translateX(' + (p * (rover.parentNode.clientWidth + 172) - 129) + 'px)';
  }
  const count = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return; count.disconnect(); if (calm.matches) return;
    track.querySelectorAll('dd').forEach(dd => {
      const goal = parseInt(dd.textContent, 10), t0 = performance.now();
      (function tick(now) { const k = Math.min(1, Math.max(0, (now - t0) / 1100)); dd.textContent = Math.round(goal * (1 - Math.pow(1 - k, 3))) + '+'; if (k < 1) requestAnimationFrame(tick); })(t0);
    });
  }, { threshold: 0.4 });
  count.observe(track);

  // Scroll tours
  const tours = [...document.querySelectorAll('.tour')].map(el => {
    const n = +el.dataset.steps, items = [...el.querySelectorAll('.steps li')], dots = document.createElement('div');
    el.style.setProperty('--n', n); dots.className = 'dots'; dots.setAttribute('aria-hidden', 'true'); dots.innerHTML = '<i></i>'.repeat(n);
    el.querySelector('.steps').after(dots);
    const tour = { el, n, items, dots: [...dots.children], at: -1, stage: null };
    const range = () => el.offsetHeight - el.querySelector('.stage').offsetHeight;
    items.forEach((li, i) => { li.querySelector('button').onclick = () => { if (range() > 0) scrollTo({ top: el.offsetTop + range() * (i + 0.5) / n }); }; });
    tour.update = () => {
      const r = range(), p = r > 0 ? Math.max(0, Math.min(1, (scrollY - el.offsetTop) / r)) : 0, i = Math.min(n - 1, Math.floor(p * n));
      if (tour.stage) { tour.stage.progress = p; tour.stage.dirty = true; }
      if (i === tour.at) return; tour.at = i;
      items.forEach((li, k) => { li.classList.toggle('on', k === i); li.querySelector('button').setAttribute('aria-current', k === i ? 'step' : 'false'); });
      tour.dots.forEach((d, k) => d.classList.toggle('on', k === i));
    };
    return tour;
  });
  let heroStage = null;
  function onScroll() {
    nav.classList.toggle('solid', scrollY > 40);
    let here = -1; targets.forEach((t, i) => { if (t.offsetTop <= scrollY + innerHeight * 0.4) here = i; });
    if (innerHeight + scrollY >= document.body.scrollHeight - 4) here = links.length - 1;
    links.forEach((a, i) => a.classList.toggle('here', i === here));
    if (heroStage) { heroStage.progress = Math.min(1, scrollY / innerHeight); heroStage.dirty = true; }
    drive();
    tours.forEach(t => t.update()); if (window.Stages) Stages.kick();
  }
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);

  // 3D
  function has3D() { try { return !!(window.THREE && window.Stages && document.createElement('canvas').getContext('webgl2')); } catch (e) { return false; } }
  if (!has3D()) { root.classList.add('no3d'); onScroll(); return; }

  // Robot arm panel: the sliders follow the arm until the visitor takes over
  const arm = RobotArm.create(), done = [...$('done').children], state = $('state'), auto = $('auto'), knobs = ['turn', 'reach', 'height'];
  const unit = { turn: v => Math.round(v) + '°', reach: v => Math.round(v * 20) + ' cm', height: v => Math.round(v * 20) + ' cm' }, write = (el, v) => { if (el.textContent !== v) el.textContent = v; };
  function onArm(a) {
    write(state, a.word()); done.forEach((d, i) => { d.style.opacity = i < a.placed ? 1 : 0.16; });
    const at = { turn: a.tip.a * 180 / Math.PI, reach: a.tip.r, height: a.tip.y };
    knobs.forEach(id => { if (!a.manual) $(id).value = at[id]; write($(id + '-v'), unit[id](a.manual ? +$(id).value : at[id])); });
  }
  const refresh = () => { if (heroStage) { heroStage.dirty = true; Stages.kick(); } };
  function take() { arm.take(Object.fromEntries(knobs.map(id => [id, +$(id).value]))); auto.hidden = false; refresh(); }
  knobs.forEach(id => { $(id).addEventListener('pointerdown', take); $(id).addEventListener('input', take); });
  auto.onclick = () => { arm.resume(); auto.hidden = true; $('turn').focus({ preventScroll: true }); refresh(); };
  $('tuner').addEventListener('submit', e => e.preventDefault());

  // Name tags that point at parts of the current skill's scene
  const svg = document.querySelector('#skills .labels svg');
  const labels = [...document.querySelectorAll('.lab')].map(el => {
    const nums = key => el.dataset[key].split(',').map(Number), [ox, oy] = nums('off'), line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); svg.append(line);
    return { skill: +el.dataset.skill, at: nums('at'), follow: 'follow' in el.dataset, place(x, y, show) {
      el.style.opacity = line.style.opacity = show; if (!show) return;
      const W = svg.clientWidth, H = svg.clientHeight, w = el.offsetWidth, k = W <= 860 ? 0.45 : Math.min(1, W / 1500);
      const lx = Math.max(8, Math.min(W - w - 8, x + ox * k - w / 2)), ly = Math.max(84, Math.min(H - 24, y + oy * k));
      el.style.transform = `translate(${lx}px,${ly - 14}px)`;
      line.setAttribute('x1', x); line.setAttribute('y1', y); line.setAttribute('x2', lx + w / 2); line.setAttribute('y2', ly);
    } };
  });

  const fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('700 40px Saira'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
  fonts.catch(() => {}).then(() => {
    const S = Stages;
    heroStage = new S.Stage($('c-hero'), s => S.hero(s, arm, onArm));
    tours[0].stage = new S.Stage($('c-skills'), s => S.skills(s, labels));
    const cards = [...document.querySelectorAll('.card')].map(card => ({
      canvas: card.querySelector('canvas'),
      labels: [...card.querySelectorAll('.pin')].map(pin => {
        const [px, py] = pin.dataset.at.split(',').map(Number), svg = card.querySelector('svg'), line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); svg.append(line);
        return (x, y, w, h) => {
          const pw = pin.offsetWidth, ph = pin.offsetHeight, lx = Math.max(8, Math.min(w - pw - 8, px * w - pw / 2)), ly = py * h;
          pin.style.transform = `translate(${lx}px,${ly}px)`; pin.style.opacity = 1;
          line.setAttribute('x1', lx + pw / 2); line.setAttribute('y1', ly + ph / 2); line.setAttribute('x2', x); line.setAttribute('y2', y);
        };
      })
    }));
    new S.Cards(cards);
    tours[1].stage = new S.Stage($('c-volunteering'), S.island);
    onScroll();
  });
  onScroll();
})();
