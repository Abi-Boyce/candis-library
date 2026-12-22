/* Books, covers, dice and letters. Everything is stored on this device. */
const $ = (i) => document.getElementById(i),
  W_ = window.WORDS;
const GENRE = {
  Fantasy: '#43204a',
  Romance: '#6d1b2c',
  Romantasy: '#5d1f45',
  'Science Fiction': '#123f4a',
  Mystery: '#1d2f4a',
  Thriller: '#4f1612',
  Horror: '#241c24',
  Historical: '#5b3a17',
  Contemporary: '#6a351d',
  'Young Adult': '#174a45',
  Nonfiction: '#3d411d',
  Other: '#40302a',
};
const GENRES = Object.keys(GENRE);
const CHARM = [
  [
    'Cursed',
    [
      'Hides whichever bookmark you need most.',
      'Insists on being read aloud in a goblin voice.',
      'Sighs loudly whenever you check your phone.',
    ],
  ],
  [
    'Common',
    [
      'Always smells faintly of rain and old paper.',
      'Stays cool in summer and warm in winter.',
      'Hums quietly when someone nearby is reading.',
      'Never lets your tea go cold.',
      'Turns its own pages if your hands are full of yarn.',
      'Keeps every crumb off the blanket.',
    ],
  ],
  [
    'Uncommon',
    [
      'Once a day, grants advantage on staying up too late.',
      'Glows softly when the power goes out.',
      'Untangles any thread left beside it overnight.',
      'Its villain now owes you one favor.',
      'Lets you speak with cats, but only about books.',
    ],
  ],
  [
    'Rare',
    [
      'Opens a door to its world every full moon.',
      'Its hero will answer if you call for help.',
      'Grants resistance to spoilers.',
      'Adds one extra hour to any evening.',
      'Anything crafted beside it turns out beautifully.',
    ],
  ],
  [
    'Legendary',
    [
      'A dragon guards this story now, and it only trusts you.',
      'The ending rewrites itself whenever you need a happier one.',
      'Whoever holds it can never truly be lost.',
      'One wish is folded between the last two pages.',
    ],
  ],
];
const tier = (r) => (r === 1 ? 0 : r < 10 ? 1 : r < 16 ? 2 : r < 20 ? 3 : 4);
const RANKS = [
  [0, 'Curious visitor'],
  [1, 'Candle lighter'],
  [5, 'Page of the stacks'],
  [10, 'Keeper of the keys'],
  [25, 'Royal archivist'],
  [50, 'Lorewarden'],
  [100, 'Archmage of the library'],
];
const ARRIVALS = [
  [
    1,
    'candle',
    'A candle is burning on the desk.',
    'The candle leans toward you, as if it’s reading over your shoulder.',
  ],
  [
    3,
    'cat',
    'A cat of starlight is stretching by the fire.',
    'The cat arches, purrs like a far-off storm, and goes back to its stretch.',
  ],
  [5, 'potion', 'A potion has appeared on the desk.', 'The potion swirls. The label says: one more chapter.'],
  [
    8,
    'yarn',
    'A basket of yarn has appeared on the desk.',
    'The needles click along by themselves. It might be a scarf.',
  ],
  [
    12,
    'orb',
    'A crystal ball has appeared on the desk.',
    'The mist clears. It shows you, much too late at night, still reading.',
  ],
  [
    18,
    'owl',
    'An owl of starlight is watching from the desk.',
    'The owl tilts its head. It has read that one too.',
  ],
  [
    100,
    'dragon',
    'A dragon of starlight is circling the hall.',
    'The dragon dips its head to you, and the candles flare.',
  ],
];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'),
  pick = (a) => a[(Math.random() * a.length) | 0],
  S = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const hash = (s) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
const today = () => {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
};
const get = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem('el-' + k)) ?? d;
    } catch {
      return d;
    }
  },
  put = (k, v) => {
    try {
      localStorage.setItem('el-' + k, JSON.stringify(v));
    } catch {}
  };

// ---------- storage ----------
const DB = (() => {
  let p;
  const open = () =>
    (p =
      p ||
      new Promise((ok, no) => {
        const r = indexedDB.open('enchanted-library', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('books', { keyPath: 'id' });
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      }));
  const run = async (mode, f) => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction('books', mode),
        r = f(t.objectStore('books'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
  return {
    all: () => run('readonly', (s) => s.getAll()),
    put: (b) => run('readwrite', (s) => s.put(b)),
    del: (id) => run('readwrite', (s) => s.delete(id)),
  };
})();
function clean(b) {
  if (!b || !S(b.title, 160).trim() || !/^[\w-]{1,60}$/.test(b.id)) return null;
  const roll = Math.min(20, Math.max(1, b.roll | 0));
  return {
    id: b.id,
    title: S(b.title, 160).trim(),
    author: S(b.author, 120).trim(),
    genre: Object.hasOwn(GENRE, b.genre) ? b.genre : 'Other',
    date: /^\d{4}-\d\d-\d\d$/.test(b.date) ? b.date : '',
    stars: Math.min(5, Math.max(0, b.stars | 0)),
    who: S(b.who, 120),
    note: S(b.note, 1500),
    roll,
    charm: S(b.charm, 200) || CHARM[tier(roll)][1][0],
    at: Number(b.at) || 0,
    cover: b.cover instanceof Blob ? b.cover : null,
    cv: b.cover instanceof Blob ? S(b.cv, 40) || 'c' : '',
  };
}
let seq = 0;
const fresh = (o) => {
  const roll = 1 + ((Math.random() * 20) | 0);
  return clean({
    id: 'b' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6),
    at: Date.now() + seq,
    roll,
    charm: pick(CHARM[tier(roll)][1]),
    ...o,
  });
};
let mine = [],
  peek = false,
  cur = null,
  editing = null,
  undo = null,
  landing = null,
  stars = 0,
  cover = null,
  page = 0,
  genre = null,
  shown = null;
async function save(b) {
  const i = mine.findIndex((x) => x.id === b.id);
  if (i < 0) mine.push(b);
  else mine[i] = b;
  refresh();
  try {
    await DB.put(b);
  } catch {
    toast('This browser isn’t letting the library save. Make a backup before you close it.');
  }
}
async function drop(b) {
  mine = mine.filter((x) => x.id !== b.id);
  refresh();
  try {
    await DB.del(b.id);
    toast('Removed “' + b.title + '”.', () => save(b));
  } catch {
    mine.push(b);
    refresh();
    toast('That book could not be removed. Please try again.');
  }
}

const SAMPLE = (() => {
  const A = 'Lantern,Ember,Hollow,Silver,Winter,Raven,Salt,Clockwork,Thorn,Moonlit,Paper,Glass,Crooked'.split(
      ',',
    ),
    B = 'Thief,Orchard,Court,Harbor,Oath,Garden,Kingdom,Letters,Crown,Tide,Door'.split(','),
    m = [40, 30, 32, 13, 18, 10, 8, 13, 15, 15, 8, 6];
  let i = 0;
  return GENRES.flatMap((g, k) =>
    Array.from({ length: m[k] }, () => {
      const h = hash('p' + i),
        roll = 1 + (h % 20),
        a = A[i % 13],
        b = B[(i * 5 + ((i / 13) | 0)) % 11];
      return clean({
        id: 's' + i,
        title: i % 7 === 3 ? 'How to Rob a ' + a + ' ' + b : i % 5 === 2 ? a + ' ' + b : 'The ' + a + ' ' + b,
        author: 'Invented Author',
        genre: g,
        date: '2026-' + String(1 + (h % 12)).padStart(2, '0') + '-15',
        stars: 3 + (h % 3),
        who: 'The innkeeper',
        note: 'A sample note.',
        roll,
        charm: CHARM[tier(roll)][1][h % 3],
        at: i++,
      });
    }),
  );
})();
const books = () => (peek ? SAMPLE : mine);
const newest = (a, b) => (b.date || '0').localeCompare(a.date || '0') || b.at - a.at;
const shelfOf = (g, all) => all.filter((b) => b.genre === g).sort(newest);

// ---------- covers ----------
const covers = new Map();
let cloth;
function binding(b) {
  // a cloth-bound cover with gold lettering, for books without a picture
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 300;
  c.height = 440;
  g.fillStyle = GENRE[b.genre];
  g.fillRect(0, 0, 300, 440);
  if (!cloth) {
    cloth = document.createElement('canvas');
    cloth.width = 300;
    cloth.height = 440;
    const q = cloth.getContext('2d'),
      d = q.createImageData(300, 440);
    for (let i = 0; i < 300 * 440; i++) {
      const x = i % 300,
        y = (i / 300) | 0,
        v =
          128 +
          ((x % 3 === 0 ? -16 : 6) + (y % 3 === 0 ? -16 : 6)) +
          (Math.random() - 0.5) * 46 +
          Math.sin(x * 0.021 + y * 0.013) * 12;
      d.data.set([v, v, v, 255], i * 4);
    }
    q.putImageData(d, 0, 0);
  }
  g.globalCompositeOperation = 'soft-light';
  g.drawImage(cloth, 0, 0);
  g.globalCompositeOperation = 'source-over';
  const v = g.createRadialGradient(130, 170, 60, 150, 220, 330);
  v.addColorStop(0, 'rgba(255,220,170,.10)');
  v.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = v;
  g.fillRect(0, 0, 300, 440);
  const au = g.createLinearGradient(0, 0, 300, 440);
  au.addColorStop(0, '#f0cf8d');
  au.addColorStop(0.4, '#b98740');
  au.addColorStop(0.6, '#edca86');
  au.addColorStop(1, '#a8752f');
  g.strokeStyle = g.fillStyle = au;
  g.lineWidth = 3;
  g.strokeRect(22, 18, 258, 404);
  g.lineWidth = 1;
  g.strokeRect(29, 25, 244, 390);
  const star = (x, y, r, n, q) => {
    g.beginPath();
    for (let k = 0; k < n * 2; k++) {
      const a = (k * Math.PI) / n - Math.PI / 2,
        l = k % 2 ? r * q : r;
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    g.fill();
  };
  for (const [x, y] of [
    [44, 40],
    [258, 40],
    [44, 400],
    [258, 400],
  ])
    star(x, y, 9, 4, 0.3);
  star(151, 322, 26, 8, 0.42);
  g.beginPath();
  g.arc(151, 322, 34, 0, 7);
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let s = 40,
    L;
  const wrap = () => {
    g.font = `600 ${s}px Cormorant,Georgia,serif`;
    L = [''];
    for (const w of b.title.split(/\s+/)) {
      const t = (L.at(-1) + ' ' + w).trim();
      if (g.measureText(t).width > 212 && L.at(-1)) L.push(w);
      else L[L.length - 1] = t;
    }
    return L.length * s * 1.05 > 190 || L.some((l) => g.measureText(l).width > 216);
  };
  while (wrap() && s > 17) s -= 2;
  L.slice(0, 9).forEach((l, i) => g.fillText(l, 151, 165 + (i - (L.length - 1) / 2) * s * 1.05, 216));
  if (b.author) {
    g.font = '600 20px Cormorant,Georgia,serif';
    g.fillText(b.author, 151, 382, 200);
  }
  return c;
}
function coverImage(b) {
  if (covers.size > 240) covers.delete(covers.keys().next().value);
  const k = b.id + '|' + b.cv + '|' + (b.cv ? '' : b.title + b.author + b.genre);
  if (!covers.has(k))
    covers.set(
      k,
      (async () => {
        if (b.cover) {
          const u = URL.createObjectURL(b.cover);
          try {
            const i = new Image();
            i.src = u;
            await i.decode();
            return i;
          } catch {}
        }
        await fonts;
        return binding(b);
      })(),
    );
  return covers.get(k);
}
async function show(b, box) {
  const i = await coverImage(b);
  let e;
  if (i instanceof HTMLCanvasElement) {
    e = document.createElement('canvas');
    e.width = i.width;
    e.height = i.height;
    e.getContext('2d').drawImage(i, 0, 0);
  } else {
    e = new Image();
    e.src = i.src;
    e.alt = '';
  }
  box.replaceChildren(e);
  return i.width / i.height;
}
const fonts = Promise.race([
  Promise.all([document.fonts.load('600 40px Cormorant'), document.fonts.load('24px Aurore')]),
  new Promise((r) => setTimeout(r, 3000)),
]).catch(() => {});

// ---------- small helpers ----------
function toast(t, u) {
  undo = u || null;
  $('tt').textContent = t;
  $('tu').hidden = !u;
  $('toast').hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => ($('toast').hidden = true), 6500);
}
const rank = (n) => RANKS.filter((r) => n >= r[0]).pop()[1],
  plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const covered = () => !$('shelf').hidden || !$('table').hidden || !$('list').hidden,
  busy = () => covered() || !!document.querySelector('dialog[open]') || !$('door').classList.contains('off');
function refresh() {
  const n = books().length;
  $('count').textContent = rank(n) + ', ' + plural(n, 'book');
  $('pv').hidden = !peek;
  $('peek').hidden = peek;
  LIB.hall?.update();
  if (!$('list').hidden) list();
  if (!$('shelf').hidden) shelf();
  if (!$('table').hidden) letters();
}
function news(a, z) {
  return [
    ...ARRIVALS.filter((t) => a < t[0] && z >= t[0]).map((t) => t[2]),
    ...(W_.letters.some((l) => a < l[0] && z >= l[0]) ? ['One of Eden’s letters can be opened.'] : []),
  ].join(' ');
}
// scale a picture to cover the screen, keeping things placed on it lined up
function cover_(el, w, h) {
  const W = innerWidth,
    H = innerHeight,
    s = Math.max(W / w, H / h);
  el.style.width = w * s + 'px';
  el.style.height = h * s + 'px';
  return s;
}

// ---------- a genre shelf, up close ----------
const ROW = [2.576, 2.096, 1.616, 1.136],
  TOP = 3.4,
  SPAN = 2.72,
  STEP = 0.39;
function layout() {
  const tall = innerWidth / innerHeight < 0.9,
    w = tall ? 1200 : 2200,
    h = tall ? 2400 : 1240,
    st = $('sstage');
  st.style.backgroundImage = `url(a/${tall ? 'shelf_tall' : 'shelf_wide'}.jpg)`;
  cover_(st, w, h);
  return h / w / SPAN;
}
let turn = 0;
async function shelf(newId) {
  const all = shelfOf(genre, books()),
    pages = Math.max(1, Math.ceil(all.length / 12));
  page = Math.min(page, pages - 1);
  const k = layout(),
    me = ++turn,
    part = all.slice(page * 12, page * 12 + 12);
  $('sg').textContent = genre;
  $('sn').textContent = all.length
    ? plural(all.length, 'book') + (pages > 1 ? `, shelf ${page + 1} of ${pages}` : '')
    : 'Nothing here yet';
  $('sprev').hidden = $('snext').hidden = pages < 2;
  $('sprev').disabled = !page;
  $('snext').disabled = page >= pages - 1;
  if (!part.length) {
    $('covers').innerHTML =
      `<p id="sempty">This shelf is waiting for its first ${esc(genre === 'Other' ? '' : genre.toLowerCase())} book.</p>`;
    return;
  }
  const im = await Promise.all(part.map(coverImage));
  if (me !== turn) return;
  const f = document.createDocumentFragment();
  part.forEach((b, i) => {
    const a = Math.min(1, Math.max(0.5, im[i].width / im[i].height)),
      h = Math.min(0.43, 0.325 / a),
      e = document.createElement('button');
    e.className = 'vol ' + ['', '', '', 'rare', 'leg'][tier(b.roll)] + (b.id === newId ? ' new' : '');
    e.setAttribute('aria-label', b.title);
    e.style.cssText = `left:${50 + ((i % 3) - 1) * STEP * k * 100}%;top:${((TOP - ROW[(i / 3) | 0]) / SPAN) * 100}%;width:${h * a * k * 100}%;height:${(h / SPAN) * 100}%`;
    e.onclick = () => open(b);
    show(b, e);
    f.append(e);
  });
  $('covers').replaceChildren(f);
}
function openShelf(g, id) {
  genre = g;
  const all = shelfOf(g, books()),
    i = id ? all.findIndex((b) => b.id === id) : 0;
  page = Math.max(0, (i / 12) | 0);
  $('shelf').hidden = false;
  shelf(id);
}
{
  let x0 = null,
    y0;
  $('shelf').addEventListener('pointerdown', (e) => {
    x0 = e.clientX;
    y0 = e.clientY;
  });
  $('shelf').addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const d = e.clientX - x0;
    if (Math.abs(d) > 60 && Math.abs(d) > Math.abs(e.clientY - y0) * 1.5) {
      const n = page + (d < 0 ? 1 : -1);
      if (n >= 0 && n * 12 < shelfOf(genre, books()).length) {
        page = n;
        shelf();
      }
    }
    x0 = null;
  });
  $('shelf').style.touchAction = 'none';
}
$('sprev').onclick = () => {
  page--;
  shelf();
};
$('snext').onclick = () => {
  page++;
  shelf();
};
$('sback').onclick = () => {
  $('shelf').hidden = true;
};
$('sadd').onclick = () => form(null, genre);

// ---------- letters ----------
const PLACE = [
  [-0.148, 0.25],
  [0.15, 0.235],
  [0, 0],
  [-0.145, -0.24],
  [0.148, -0.25],
];
function letters() {
  const st = $('lstage'),
    n = books().length,
    read = get('read', []);
  st.style.backgroundImage = 'url(a/letters.jpg)';
  cover_(st, 2000, 2000);
  $('table').hidden = false;
  st.innerHTML = W_.letters
    .slice(0, 5)
    .map(
      (l, i) =>
        `<button class="env ${n >= l[0] ? 'open' : ''}" data-l="${i}" style="left:${50 + (PLACE[i][0] / 1.24) * 100}%;top:${50 - (PLACE[i][1] / 1.24) * 100}%"><span>${n >= l[0] ? (read.includes(l[0]) ? 'Read again' : 'Open me') : 'At ' + plural(l[0], 'book')}</span></button>`,
    )
    .join('');
}
function paper(title, text, sign, button, done) {
  $('lt').textContent = title;
  $('ltx').textContent = text;
  $('lsg').textContent = sign;
  $('lok').textContent = button;
  paper.done = done;
  $('dlet').showModal();
  $('dlet').scrollTop = 0;
}
$('dlet').addEventListener('close', () => {
  const d = paper.done;
  paper.done = null;
  d?.();
});
$('lstage').onclick = (e) => {
  const b = e.target.closest('[data-l]');
  if (!b) return;
  const l = W_.letters[b.dataset.l];
  if (books().length < l[0]) return toast(`This seal breaks when you’ve shelved ${plural(l[0], 'book')}.`);
  paper(l[1], l[2], l[3], 'Fold it back up', () => {
    if (!peek) put('read', [...new Set([...get('read', []), l[0]])]);
    letters();
  });
};
const welcome = (done) =>
  paper(
    W_.welcome.title,
    W_.welcome.text,
    W_.welcome.sign,
    done ? 'Explore the library' : 'Fold it back up',
    done,
  );
$('again').onclick = () => welcome();
$('tback').onclick = () => {
  $('table').hidden = true;
};

// ---------- adding a book ----------
const STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.900l-6.400 3.500 1.400-7.100-5.300-5 7.200-.900z"/></svg>';
function setStars(n) {
  stars = n;
  $('stars').innerHTML = [1, 2, 3, 4, 5]
    .map(
      (i) =>
        `<button type="button" class="st ${i <= n ? 'on' : ''}" data-s="${i}" aria-label="${plural(i, 'star')}" aria-pressed="${i === n}">${STAR}</button>`,
    )
    .join('');
}
$('stars').onclick = (e) => {
  const b = e.target.closest('[data-s]');
  if (b) setStars(stars === +b.dataset.s ? 0 : +b.dataset.s);
};
function draftCover() {
  const c = $('cvp');
  $('cvl').firstChild.textContent = cover ? 'Change the cover' : 'Add the cover';
  $('cvx').hidden = !cover;
  if (cover) {
    const i = new Image();
    i.alt = 'Cover';
    i.src = URL.createObjectURL(cover);
    i.onload = () => URL.revokeObjectURL(i.src);
    c.replaceChildren(i);
  } else
    fonts.then(() => {
      if (!cover)
        c.replaceChildren(
          binding({
            title: $('ti').value.trim() || 'Your next trophy',
            author: $('au').value.trim(),
            genre: $('ge').value,
          }),
        );
    });
}
function form(b, g) {
  if (peek) {
    peek = false;
    refresh();
  }
  editing = b;
  cover = b?.cover || null;
  $('ft').textContent = b ? 'Edit this book' : 'Shelve a book';
  $('fs').textContent = b ? 'Save changes' : 'Roll for its magic';
  $('ti').value = b?.title || '';
  $('au').value = b?.author || '';
  $('ge').value = b?.genre || g || get('genre', 'Fantasy');
  $('da').value = b ? b.date : today();
  $('ch').value = b?.who || '';
  $('no').value = b?.note || '';
  setStars(b?.stars || 0);
  draftCover();
  $('dform').showModal();
  $('dform').scrollTop = 0;
}
for (const i of ['ti', 'au', 'ge'])
  $(i).addEventListener('input', () => {
    if (!cover) draftCover();
  });
$('cvx').onclick = () => {
  cover = null;
  draftCover();
};
$('f').onsubmit = (e) => {
  e.preventDefault();
  const o = {
    title: $('ti').value,
    author: $('au').value,
    genre: $('ge').value,
    date: $('da').value,
    stars,
    who: $('ch').value.trim(),
    note: $('no').value.trim(),
    cover,
    cv: cover ? (cover === editing?.cover ? editing.cv : Date.now().toString(36)) : '',
  };
  if (!o.title.trim()) return $('ti').focus();
  $('dform').close();
  put('genre', o.genre);
  if (editing) {
    save(clean({ ...editing, ...o }));
    return;
  }
  const b = fresh(o),
    n = mine.length;
  landing = b;
  save(b);
  roll(b, news(n, n + 1));
  navigator.storage?.persist?.().catch(() => {});
};
// crop: a frame the reader drags over the picture
let box = null,
  src = null;
$('cvf').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const u = URL.createObjectURL(f),
    i = $('cim');
  i.src = u;
  try {
    await i.decode();
  } catch {
    URL.revokeObjectURL(u);
    return toast('That picture couldn’t be opened. Try a screenshot or a JPG.');
  }
  src = u;
  $('dcrop').showModal();
  const w = i.clientWidth,
    h = i.clientHeight,
    a = w / h;
  let bw = w,
    bh = h;
  if (a > 0.8) {
    bh = h * 0.96;
    bw = bh * 0.66;
  }
  box = { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
  place();
};
function place() {
  const i = $('cim'),
    W = i.clientWidth,
    H = i.clientHeight;
  box.w = Math.min(W, Math.max(50, box.w));
  box.h = Math.min(H, Math.max(70, box.h));
  box.x = Math.min(W - box.w, Math.max(0, box.x));
  box.y = Math.min(H - box.h, Math.max(0, box.y));
  $('cbox').style.cssText = `left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px`;
}
$('cbox').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const size = e.target.tagName === 'B',
    s = { ...box },
    x = e.clientX,
    y = e.clientY,
    m = (v) => {
      if (v.pointerId !== e.pointerId) return;
      const dx = v.clientX - x,
        dy = v.clientY - y;
      if (size) {
        box.w = s.w + dx;
        box.h = s.h + dy;
      } else {
        box.x = s.x + dx;
        box.y = s.y + dy;
      }
      place();
    },
    u = (v) => {
      if (v.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', m);
      removeEventListener('pointerup', u);
      removeEventListener('pointercancel', u);
    };
  addEventListener('pointermove', m);
  addEventListener('pointerup', u);
  addEventListener('pointercancel', u);
});
$('cok').onclick = () => {
  const i = $('cim'),
    k = i.naturalWidth / i.clientWidth,
    h = Math.min(720, box.h * k),
    w = (h * box.w) / box.h,
    c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(i, box.x * k, box.y * k, box.w * k, box.h * k, 0, 0, c.width, c.height);
  c.toBlob(
    (b) => {
      if (b) {
        cover = b;
        draftCover();
      }
      $('dcrop').close();
    },
    'image/jpeg',
    0.86,
  );
};
$('dcrop').addEventListener('close', () => {
  if (src) {
    URL.revokeObjectURL(src);
    src = null;
    $('cim').removeAttribute('src');
  }
});

// ---------- the d20 ----------
const FR = 24;
let dice = null;
function roll(b, msg) {
  dice =
    dice ||
    Array.from({ length: FR }, (_, i) => {
      const m = new Image();
      m.src = `a/d20_${String(i).padStart(2, '0')}.webp`;
      return m;
    });
  const quick = matchMedia('(prefers-reduced-motion:reduce)').matches;
  $('rt').textContent = 'Rolling for its magic';
  $('rc').textContent = $('ru').textContent = '';
  $('dn').classList.remove('on');
  $('dn').textContent = b.roll;
  $('rok').disabled = true;
  $('droll').showModal();
  const t0 = performance.now(),
    dur = quick ? 1 : 2100;
  const go = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / dur)),
      e = 1 - (1 - k) ** 2.4,
      i = k >= 1 ? FR - 1 : Math.floor(e * (FR * 2 - 1)) % FR;
    if (dice[i].complete && $('dimg').src !== dice[i].src) $('dimg').src = dice[i].src;
    if (k < 1) return requestAnimationFrame(go);
    dice[FR - 1]
      .decode?.()
      .then(() => ($('dimg').src = dice[FR - 1].src))
      .catch(() => {});
    $('dn').classList.add('on');
    $('rt').textContent =
      (b.roll === 20 ? 'Natural 20! ' : b.roll === 1 ? 'Natural 1. ' : '') +
      CHARM[tier(b.roll)][0] +
      ' magic';
    $('rc').textContent = b.charm;
    $('ru').textContent = msg;
    $('rok').disabled = false;
    $('rok').focus();
  };
  requestAnimationFrame(go);
}
$('rok').onclick = () => $('droll').close();
$('droll').addEventListener('close', () => {
  const b = landing;
  landing = null;
  if (!b) return;
  $('list').hidden = true;
  if (!$('shelf').hidden && genre === b.genre) return openShelf(b.genre, b.id);
  $('shelf').hidden = true;
  if (LIB.hall) LIB.hall.toShelf(b.genre, () => openShelf(b.genre, b.id));
  else openShelf(b.genre, b.id);
});

// ---------- one book ----------
function open(b) {
  cur = b;
  $('bt').textContent = b.title;
  show(b, $('bcv'));
  const d =
    b.date &&
    new Date(b.date + 'T12:00').toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  $('bd').innerHTML = [
    ['Author', b.author],
    ['Genre', b.genre],
    ['Finished', d],
    ['Rating', b.stars && b.stars + ' of 5'],
    ['Favorite', b.who],
  ]
    .filter((r) => r[1])
    .map((r) => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`)
    .join('');
  $('bn').textContent = b.note;
  $('bn').hidden = !b.note;
  $('bc').innerHTML = `<b>${CHARM[tier(b.roll)][0]} magic, rolled ${b.roll}</b><br>${esc(b.charm)}`;
  $('be').hidden = $('bx').hidden = peek;
  $('dbk').showModal();
}
$('be').onclick = () => {
  $('dbk').close();
  form(cur);
};
$('bx').onclick = () => {
  $('dbk').close();
  drop(cur);
};

// ---------- catalogue ----------
let seen = null;
function list() {
  const q = $('q').value.trim().toLowerCase(),
    g = $('fg').value,
    all = books(),
    o = $('so').value,
    L = all
      .filter(
        (b) =>
          (!g || b.genre === g) &&
          (!q || [b.title, b.author, b.who, b.note].join(' ').toLowerCase().includes(q)),
      )
      .sort(
        {
          new: newest,
          old: (a, b) => newest(b, a),
          title: (a, b) => a.title.localeCompare(b.title),
          stars: (a, b) => b.stars - a.stars || newest(a, b),
          roll: (a, b) => b.roll - a.roll || newest(a, b),
        }[o],
      );
  const y = String(new Date().getFullYear()),
    yr = all.filter((b) => b.date.startsWith(y)).length,
    nx = ARRIVALS.find((t) => all.length < t[0]);
  $('lstat').textContent = all.length
    ? `${plural(all.length, 'book')}, ${yr} finished this year.${nx ? ` Something new arrives at ${nx[0]}.` : ''}`
    : '';
  $('none').hidden = !!L.length;
  $('none').textContent = all.length
    ? 'No book matches that. Try another search or genre.'
    : 'No books yet. Shelve the last one you finished, or add several at once.';
  $('rows').innerHTML = L.map(
    (b) =>
      `<li><button data-b="${b.id}"><span class="t"></span><span><b>${esc(b.title)}</b><i>${esc([b.author, b.genre, b.stars && b.stars + ' of 5'].filter(Boolean).join(', '))}</i></span></button></li>`,
  ).join('');
  seen?.disconnect();
  seen = new IntersectionObserver(
    (en) =>
      en.forEach((e) => {
        if (!e.isIntersecting) return;
        seen.unobserve(e.target);
        const b = books().find((x) => x.id === e.target.dataset.b);
        if (b) show(b, e.target.firstChild);
      }),
    { root: $('list'), rootMargin: '300px' },
  );
  $('rows')
    .querySelectorAll('button')
    .forEach((e) => seen.observe(e));
}
$('rows').onclick = (e) => {
  const t = e.target.closest('[data-b]'),
    b = t && books().find((b) => b.id === t.dataset.b);
  if (b) open(b);
};
$('cat').onclick = () => {
  $('list').hidden = false;
  list();
};
$('lback').onclick = () => ($('list').hidden = true);
for (const i of ['q', 'fg', 'so']) $(i).addEventListener('input', list);
$('many').onclick = () => {
  if (peek) {
    peek = false;
    refresh();
  }
  $('dmany').showModal();
};
$('mf').onsubmit = async (e) => {
  e.preventDefault();
  const n = mine.length,
    L = $('ml')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        const i = s.toLowerCase().lastIndexOf(' by ');
        return fresh({
          title: i > 0 ? s.slice(0, i) : s,
          author: i > 0 ? s.slice(i + 4) : '',
          genre: $('mg').value,
        });
      })
      .filter(Boolean);
  if (!L.length) return;
  $('dmany').close();
  $('ml').value = '';
  for (const b of L) await save(b);
  toast(`${plural(L.length, 'book')} shelved. ` + news(n, n + L.length));
};
// backups carry the covers too
const b64 = (b) =>
    new Promise((r) => {
      const f = new FileReader();
      f.onload = () => r(f.result);
      f.readAsDataURL(b);
    }),
  unb64 = (s) => {
    const [h, d] = s.split(','),
      a = atob(d),
      u = new Uint8Array(a.length);
    for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i);
    return new Blob([u], { type: /image\/(png|jpeg|webp)/.exec(h)?.[0] || 'image/jpeg' });
  };
$('save').onclick = async () => {
  if (!mine.length) return toast('There are no books to back up yet.');
  const data = await Promise.all(
      mine.map(async (b) => ({ ...b, cover: b.cover ? await b64(b.cover) : null })),
    ),
    f = new File(
      [JSON.stringify({ library: 1, books: data, read: get('read', []) })],
      `library-backup-${today()}.json`,
      { type: 'application/json' },
    );
  if (navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  toast('Backup made. Check your downloads.');
};
$('file').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  let L = [],
    d;
  try {
    d = JSON.parse(await f.text());
    L = (d.books || [])
      .map((b) => {
        try {
          return clean({ ...b, cover: typeof b.cover === 'string' ? unb64(b.cover) : null });
        } catch {
          return clean({ ...b, cover: null });
        }
      })
      .filter(Boolean);
  } catch {}
  if (!L.length) return toast('That file isn’t a library backup, so nothing changed.');
  peek = false;
  for (const b of L) await save(b);
  if (Array.isArray(d.read)) put('read', d.read.filter(Number.isFinite));
  toast(`${plural(L.length, 'book')} restored.`);
};

// ---------- moving around ----------
$('pls').innerHTML =
  [
    ['desk', 'The desk'],
    ['letters', 'Eden’s letters'],
    ['hearth', 'The fireside'],
    ['gallery', 'The gallery'],
    ['scope', 'The telescope'],
    ['entry', 'The doors'],
  ]
    .map((p) => `<button data-go="${p[0]}">${p[1]}</button>`)
    .join('') +
  '<h3>Shelves</h3>' +
  GENRES.map((g) => `<button data-g="${g}">${g}</button>`).join('');
$('places').onclick = () => $('dpl').showModal();
$('pls').onclick = (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  $('dpl').close();
  LIB.hall?.gaze(false);
  if (t.dataset.g) {
    if (LIB.hall) LIB.hall.toShelf(t.dataset.g, () => openShelf(t.dataset.g));
    else openShelf(t.dataset.g);
  } else LIB.hall?.go(t.dataset.go);
};
$('add').onclick = () => form();
$('skyx').onclick = () => LIB.hall.gaze(false);
$('peek').onclick = () => {
  $('dpl').close();
  peek = true;
  refresh();
};
$('pvx').onclick = () => {
  peek = false;
  refresh();
};
$('tu').onclick = () => {
  const u = undo;
  $('toast').hidden = true;
  u?.();
};
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-x]');
  if (t) t.closest('dialog').close();
});
addEventListener('resize', () => {
  if (!$('shelf').hidden) shelf();
  if (!$('table').hidden) letters();
});
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  for (const i of ['shelf', 'table', 'list'])
    if (!$(i).hidden) {
      $(i).hidden = true;
      return;
    }
  if (!$('sky').hidden) LIB.hall.gaze(false);
});
let ht;
const hint = (t) => {
  $('hint').textContent = t;
  $('hint').hidden = !t;
  clearTimeout(ht);
  if (t) ht = setTimeout(() => ($('hint').hidden = true), 7000);
};
let wt;
const LIB = (window.LIB = {
  books,
  GENRES,
  tier,
  hash,
  shelfOf,
  coverImage,
  toast,
  open,
  busy,
  covered,
  add: () => form(),
  shelf: (g) => openShelf(g),
  letters,
  waiting(v) {
    clearTimeout(wt);
    if (v) wt = setTimeout(() => ($('wait').hidden = false), 500);
    else $('wait').hidden = true;
  },
  arrived() {},
  looked() {
    $('hint').hidden = true;
  },
  creature(k) {
    toast(ARRIVALS.find((a) => a[1] === k)[3]);
  },
  gazing() {
    const n = books().length;
    $('skyt').textContent = n
      ? `Every book you finish hangs a star here. You have ${n}. Each genre draws its own constellation, and tapping a star opens its book.`
      : 'Finish a book and your first star will appear here.';
  },
  ready() {
    $('enter').disabled = false;
    $('enter').textContent = 'Step inside';
  },
  failed() {
    $('enter').disabled = false;
    $('enter').textContent = 'Open the shelves';
    LIB.hall = null;
  },
});
$('enter').onclick = () => {
  $('door').classList.add('off');
  setTimeout(() => ($('door').hidden = true), 900);
  $('hud').hidden = false;
  const tip = () => hint('Drag to look around. Tap a place to go there, or a shelf to see its books.');
  if (!LIB.hall) {
    $('list').hidden = false;
    list();
    return;
  }
  if (get('met', 0)) {
    LIB.hall.enter();
    tip();
  } else
    setTimeout(
      () =>
        welcome(() => {
          put('met', 1);
          LIB.hall.enter();
          tip();
        }),
      700,
    );
};

// ---------- installing ----------
const standalone = matchMedia('(display-mode:standalone)').matches || navigator.standalone,
  web = isSecureContext && document.querySelector('link[rel=manifest]'),
  ios =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let prompt_ = null;
if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (web && !standalone) $('inst').hidden = false;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  prompt_ = e;
  $('igo').hidden = false;
});
addEventListener('appinstalled', () => {
  $('dinst').close();
  $('inst').hidden = true;
});
$('inst').onclick = () => {
  $('isteps').innerHTML = (
    ios
      ? ['Open this page in Safari.', 'Tap the Share button.', 'Choose Add to Home Screen, then Add.']
      : prompt_
        ? ['Tap Install below.', 'Open it from your home screen.']
        : [
            'Open this page in Chrome.',
            'Open the menu in the corner.',
            'Choose Add to Home screen, then Install.',
          ]
  )
    .map((s) => `<li>${s}</li>`)
    .join('');
  $('dinst').showModal();
};
$('igo').onclick = async () => {
  const p = prompt_;
  prompt_ = null;
  $('igo').hidden = true;
  if (p) {
    p.prompt();
    await p.userChoice.catch(() => {});
  }
};

document.querySelectorAll('[data-name]').forEach((e) => (e.textContent = W_.libraryName));
{
  const o = GENRES.map((g) => `<option>${g}</option>`).join('');
  $('ge').innerHTML = $('mg').innerHTML = o;
  $('fg').innerHTML = '<option value="">All genres</option>' + o;
}
$('cred').textContent =
  'Imagined and designed by Eden. Built with HTML, CSS, JavaScript, three.js, Python and Blender. Cat sculpture by billyd, via Oded Stein’s mesh collection (CC BY 4.0), turned into points of light. Dragon from the Stanford 3D Scanning Repository. Lettering in Cormorant Garamond, Alegreya and La Belle Aurore.';
DB.all()
  .then((a) => {
    mine = a.map(clean).filter(Boolean);
    refresh();
  })
  .catch(() => refresh());
