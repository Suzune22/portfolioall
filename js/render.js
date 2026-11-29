/*
 * Folio.ci — moteur de rendu.
 * FolioRender.html(data, styleId) renvoie une page HTML complète et autonome.
 * Tout le contenu saisi par l'utilisateur passe par esc() ou safeUrl() : jamais de HTML brut.
 */
(function (root) {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Liens : http(s), mailto, tel uniquement. Images : https ou data:image (mode démo).
  function safeUrl(u) {
    u = String(u || '').trim();
    if (/^https?:\/\//i.test(u) || /^mailto:[^\s]+$/i.test(u) || /^tel:[+\d\s().-]+$/i.test(u)) return u;
    if (/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u)) return 'https://' + u; // « monsite.com » → https://monsite.com
    return '';
  }
  function safeImg(u) {
    u = String(u || '').trim();
    if (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u)) return u;
    return '';
  }
  function list(a) { return Array.isArray(a) ? a.filter(function (x) { return x && typeof x === 'object' ? Object.keys(x).some(function (k) { return String(x[k] || '').trim(); }) : String(x || '').trim(); }) : []; }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('') || '?';
  }
  function linkOpen(url) {
    var u = safeUrl(url);
    if (!u) return null;
    var ext = /^https?:/i.test(u);
    return '<a href="' + esc(u) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>';
  }

  var FONTS = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Inter:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Source+Serif+4:wght@400;600&family=Sora:wght@400;600;800&family=JetBrains+Mono:wght@400;600&family=DM+Serif+Display&family=Nunito:wght@400;600;700&display=swap';

  /* ---------- les 5 styles ---------- */
  var STYLES = {
    nuit: {
      name: 'Nuit étoilée', desc: 'Bleu nuit, étoiles filantes, cartes en verre.',
      swatch: ['#0b1748', '#1a3388', '#5b8cff', '#f4f6ff'],
      css: ':root{--bg:#0b1748;--bg2:#1a3388;--ink:#f4f6ff;--muted:#c3cbef;--accent:#5b8cff;--accent2:#7cc4ff;--card:rgba(40,62,150,.38);--line:rgba(180,200,255,.24);--display:"Plus Jakarta Sans",system-ui,sans-serif;--body:"Plus Jakarta Sans",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:16px;color-scheme:dark}' +
        'body{background:radial-gradient(55% 45% at 85% 8%,rgba(80,140,255,.5),transparent 70%),radial-gradient(50% 45% at 8% 55%,rgba(120,80,255,.38),transparent 70%),linear-gradient(180deg,#0d1c58,#1a3388 50%,#0f2268);background-attachment:fixed}' +
        '.hero h1 .first{background:linear-gradient(90deg,#3d7bff,#7cc4ff);-webkit-background-clip:text;background-clip:text;color:transparent}' +
        '.card{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}.photo{border-radius:50%;box-shadow:0 0 0 6px rgba(91,140,255,.25),0 30px 60px -20px rgba(0,0,0,.6)}',
      decor: 'stars'
    },
    minimal: {
      name: 'Minimal', desc: 'Blanc, net, beaucoup d’espace.',
      swatch: ['#ffffff', '#f2f2ef', '#111111', '#2b59ff'],
      css: ':root{--bg:#ffffff;--bg2:#f4f4f1;--ink:#111;--muted:#5f6268;--accent:#2b59ff;--accent2:#2b59ff;--card:#fff;--line:#e4e4e0;--display:"Inter",system-ui,sans-serif;--body:"Inter",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:10px;color-scheme:light}' +
        'body{background:var(--bg)}.hero h1{letter-spacing:-.045em}.card{box-shadow:none}.section-title{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-family:var(--mono);font-weight:600}' +
        '.photo{border-radius:14px;filter:grayscale(.15)}.btn.primary{border-radius:999px}',
      decor: ''
    },
    editorial: {
      name: 'Éditorial', desc: 'Papier crème, grands titres à empattements, esprit magazine.',
      swatch: ['#f5f0e6', '#ebe2d0', '#1d1a16', '#b3402a'],
      css: ':root{--bg:#f5f0e6;--bg2:#ebe2d0;--ink:#1d1a16;--muted:#5d554a;--accent:#b3402a;--accent2:#b3402a;--card:#fbf8f1;--line:#d8cdb8;--display:"Fraunces",Georgia,serif;--body:"Source Serif 4",Georgia,serif;--mono:"JetBrains Mono",monospace;--radius:2px;color-scheme:light}' +
        'body{background:var(--bg)}.hero{border-bottom:3px double var(--ink);padding-bottom:40px}.hero h1{font-weight:700;font-size:clamp(3rem,9vw,6rem);line-height:.95}.hero h1 .first{font-style:italic;font-weight:500}' +
        '.section-title{font-style:italic;border-bottom:1px solid var(--ink);padding-bottom:8px}.card{border-color:var(--line);box-shadow:none}.photo{border-radius:2px;filter:sepia(.18) contrast(1.05)}.kicker{color:var(--accent)}',
      decor: ''
    },
    neon: {
      name: 'Néon', desc: 'Noir profond, grille, lueurs cyan et magenta.',
      swatch: ['#07070d', '#12121f', '#22e6ff', '#ff3dbb'],
      css: ':root{--bg:#07070d;--bg2:#12121f;--ink:#eef0ff;--muted:#9a9bb8;--accent:#22e6ff;--accent2:#ff3dbb;--card:rgba(20,20,36,.85);--line:rgba(34,230,255,.22);--display:"Sora",system-ui,sans-serif;--body:"Sora",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:6px;color-scheme:dark}' +
        'body{background:linear-gradient(rgba(34,230,255,.06) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(34,230,255,.06) 1px,transparent 1px) 0 0/40px 40px,radial-gradient(60% 50% at 80% 0%,rgba(255,61,187,.18),transparent 70%),var(--bg);background-attachment:fixed}' +
        '.hero h1 .first{color:var(--accent);text-shadow:0 0 18px rgba(34,230,255,.6)}.section-title{font-family:var(--mono);text-transform:uppercase;letter-spacing:.08em}.section-title::before{content:"> ";color:var(--accent2)}' +
        '.card{box-shadow:0 0 0 1px rgba(34,230,255,.15),0 0 30px -12px rgba(34,230,255,.4)}.card:hover{box-shadow:0 0 0 1px var(--accent2),0 0 34px -8px rgba(255,61,187,.55)}.photo{border-radius:6px;box-shadow:0 0 0 2px var(--accent),0 0 40px rgba(34,230,255,.45)}.btn.primary{color:#07070d}',
      decor: ''
    },
    nature: {
      name: 'Nature', desc: 'Tons terre et olive, formes douces.',
      swatch: ['#f1ece1', '#dfe5d0', '#2f3a24', '#c0612b'],
      css: ':root{--bg:#f1ece1;--bg2:#e4e8d6;--ink:#26301d;--muted:#5b6550;--accent:#5d7a3a;--accent2:#c0612b;--card:#fbf8f0;--line:#d9d6c5;--display:"DM Serif Display",Georgia,serif;--body:"Nunito",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:22px;color-scheme:light}' +
        'body{background:radial-gradient(40% 35% at 100% 0%,rgba(93,122,58,.18),transparent 70%),radial-gradient(35% 30% at 0% 100%,rgba(192,97,43,.14),transparent 70%),var(--bg);background-attachment:fixed}' +
        '.hero h1 .first{color:var(--accent)}.photo{border-radius:46% 54% 42% 58%/55% 45% 55% 45%;box-shadow:0 24px 50px -24px rgba(47,58,36,.5)}.chip{background:var(--bg2);border-color:transparent}.kicker{color:var(--accent2)}',
      decor: ''
    }
  };
  var STYLE_IDS = Object.keys(STYLES);

  var BASE_CSS =
    '*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;color:var(--ink);font-family:var(--body);font-size:17px;line-height:1.65;padding-inline:20px;overflow-x:hidden}' +
    'img{max-width:100%;display:block}a{color:inherit}h1,h2,h3{margin:0;font-family:var(--display);line-height:1.1;text-wrap:balance}' +
    ':focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}' +
    '.wrap{max-width:1040px;margin-inline:auto}.hero{display:grid;grid-template-columns:1.3fr .7fr;gap:40px;align-items:center;padding-block:70px 50px}' +
    '@media(max-width:760px){.hero{grid-template-columns:1fr;padding-top:40px}.hero .photo-wrap{order:-1;max-width:220px}}' +
    '.kicker{font-family:var(--mono);font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}' +
    '.hero h1{font-size:clamp(2.6rem,7vw,4.4rem);font-weight:800;letter-spacing:-.03em;margin-top:10px}.headline{font-size:1.25rem;font-weight:600;margin-top:14px}' +
    '.loc{color:var(--muted);margin-top:6px;font-size:.98rem}.about{color:var(--muted);max-width:60ch;margin:18px 0 0;white-space:pre-line}' +
    '.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}.btn{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:var(--radius);font-weight:700;font-size:15px;text-decoration:none;border:1px solid var(--line);color:var(--ink);background:transparent;transition:transform .15s}' +
    '.btn:hover{transform:translateY(-2px)}.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}' +
    '.photo-wrap{justify-self:center;width:100%;max-width:320px}.photo{width:100%;aspect-ratio:1;object-fit:cover;background:var(--bg2)}' +
    '.photo.placeholder{display:grid;place-items:center;font-family:var(--display);font-size:4rem;color:var(--accent)}' +
    'section{padding-block:34px}.section-title{font-size:1.8rem;font-weight:700;margin-bottom:20px}' +
    '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}' +
    '.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:20px;transition:transform .2s,box-shadow .2s;min-width:0}' +
    'a.card{display:block;text-decoration:none}a.card:hover{transform:translateY(-3px)}' +
    '.card h3{font-size:1.15rem;font-weight:700;font-family:var(--body)}.card .meta{color:var(--muted);font-size:.93rem;margin-top:4px}' +
    '.card .when{font-family:var(--mono);font-size:12.5px;color:var(--accent2);margin-top:8px;display:block}.card p{color:var(--muted);font-size:.96rem;margin:10px 0 0;white-space:pre-line}' +
    '.card .thumb{margin:-20px -20px 16px;aspect-ratio:16/9;overflow:hidden;border-radius:var(--radius) var(--radius) 0 0;background:var(--bg2)}.card .thumb img{width:100%;height:100%;object-fit:cover}' +
    '.card .go{font-size:.9rem;font-weight:700;color:var(--accent);margin-top:12px;display:inline-block}' +
    '.timeline{display:flex;flex-direction:column;gap:14px}' +
    '.chips{display:flex;flex-wrap:wrap;gap:9px}.chip{padding:8px 15px;border-radius:999px;border:1px solid var(--line);background:var(--card);font-size:.95rem}' +
    '.langs{display:flex;flex-wrap:wrap;gap:12px}.langs .card{padding:14px 18px;min-width:170px}' +
    'footer{padding-block:50px 40px;text-align:center;color:var(--muted);font-size:14px}footer a{color:var(--accent)}' +
    '.contact-list{display:flex;flex-wrap:wrap;gap:10px}' +
    '@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important;scroll-behavior:auto!important}}';

  var STARS_JS =
    '<canvas id="sky" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none"></canvas><script>(function(){' +
    'var c=document.getElementById("sky"),x=c.getContext("2d"),s=[],m=[],W,H,r=matchMedia("(prefers-reduced-motion: reduce)").matches;' +
    'function z(){var d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0);s=[];for(var i=0;i<W*H/5000;i++)s.push([Math.random()*W,Math.random()*H,Math.random()*1.2+.2,Math.random()*6,Math.random()*.02+.004]);}' +
    'function f(){x.clearRect(0,0,W,H);for(var i=0;i<s.length;i++){var t=s[i];t[3]+=t[4];x.globalAlpha=.35+.5*(.5+.5*Math.sin(t[3]));x.fillStyle="#e6ecff";x.beginPath();x.arc(t[0],t[1],t[2],0,6.3);x.fill();}' +
    'if(Math.random()<.006&&m.length<2)m.push([Math.random()*W*.8+W*.2,Math.random()*H*.4,0]);for(var j=m.length-1;j>=0;j--){var q=m[j];q[2]+=14;x.globalAlpha=.8;x.strokeStyle="#fff";x.lineWidth=1.3;x.beginPath();x.moveTo(q[0]-Math.max(0,q[2]-120)*.8,q[1]+Math.max(0,q[2]-120)*.55);x.lineTo(q[0]-q[2]*.8,q[1]+q[2]*.55);x.stroke();if(q[2]>900)m.splice(j,1);}' +
    'x.globalAlpha=1;if(!r)requestAnimationFrame(f);}z();addEventListener("resize",z);f();})();<\/script>';

  function section(title, inner) {
    return inner ? '<section><h2 class="section-title">' + esc(title) + '</h2>' + inner + '</section>' : '';
  }

  function body(d) {
    var name = String(d.name || '').trim() || 'Votre nom';
    var parts = name.split(/\s+/);
    var first = parts.shift(), rest = parts.join(' ');
    var photo = safeImg(d.photo);
    var links = list(d.links).map(function (l) {
      var o = linkOpen(l.url); return o ? o.replace('<a ', '<a class="btn" ') + esc(l.label || l.url) + '</a>' : '';
    }).join('');
    var email = String(d.email || '').trim(), phone = String(d.phone || '').trim();
    var cta = (email ? '<a class="btn primary" href="mailto:' + esc(email) + '">Me contacter</a>' : '') + links;

    var hero =
      '<header class="hero"><div>' +
      (d.kicker ? '<div class="kicker">' + esc(d.kicker) + '</div>' : '') +
      '<h1><span class="first">' + esc(first) + '</span>' + (rest ? ' ' + esc(rest) : '') + '</h1>' +
      (d.title ? '<div class="headline">' + esc(d.title) + '</div>' : '') +
      (d.location ? '<div class="loc">' + esc(d.location) + '</div>' : '') +
      (d.about ? '<p class="about">' + esc(d.about) + '</p>' : '') +
      (cta ? '<div class="cta">' + cta + '</div>' : '') +
      '</div><div class="photo-wrap">' +
      (photo ? '<img class="photo" src="' + esc(photo) + '" alt="' + esc(name) + '">' : '<div class="photo placeholder" aria-hidden="true">' + esc(initials(name)) + '</div>') +
      '</div></header>';

    var exp = list(d.experience).map(function (e) {
      return '<div class="card"><h3>' + esc(e.title) + '</h3>' + (e.org ? '<div class="meta">' + esc(e.org) + '</div>' : '') +
        (e.period ? '<span class="when">' + esc(e.period) + '</span>' : '') + (e.details ? '<p>' + esc(e.details) + '</p>' : '') + '</div>';
    }).join('');
    var edu = list(d.education).map(function (e) {
      return '<div class="card"><h3>' + esc(e.title) + '</h3>' + (e.org ? '<div class="meta">' + esc(e.org) + '</div>' : '') +
        (e.period ? '<span class="when">' + esc(e.period) + '</span>' : '') + '</div>';
    }).join('');
    var projects = list(d.projects).map(function (p) {
      var img = safeImg(p.image), o = linkOpen(p.url);
      var inner = (img ? '<div class="thumb"><img src="' + esc(img) + '" alt="" loading="lazy"></div>' : '') +
        (p.kind ? '<span class="kicker">' + esc(p.kind) + '</span>' : '') + '<h3>' + esc(p.title) + '</h3>' +
        (p.description ? '<p>' + esc(p.description) + '</p>' : '') + (o ? '<span class="go">Voir le projet ↗</span>' : '');
      return o ? o.replace('<a ', '<a class="card" ') + inner + '</a>' : '<div class="card">' + inner + '</div>';
    }).join('');
    var certs = list(d.certificates).map(function (c) {
      var o = linkOpen(c.url);
      var inner = '<h3>' + esc(c.title) + '</h3>' + (c.org ? '<div class="meta">' + esc(c.org) + '</div>' : '') +
        (c.year ? '<span class="when">' + esc(c.year) + '</span>' : '') + (o ? '<span class="go">Voir le certificat ↗</span>' : '');
      return o ? o.replace('<a ', '<a class="card" ') + inner + '</a>' : '<div class="card">' + inner + '</div>';
    }).join('');
    var skills = list(d.skills).map(function (s) { return '<span class="chip">' + esc(s) + '</span>'; }).join('');
    var langs = list(d.languages).map(function (l) {
      return '<div class="card"><h3>' + esc(l.name) + '</h3>' + (l.level ? '<span class="when">' + esc(l.level) + '</span>' : '') + '</div>';
    }).join('');
    var eng = list(d.engagement).map(function (e) {
      return '<div class="card"><h3>' + esc(e.role) + '</h3>' + (e.org ? '<div class="meta">' + esc(e.org) + '</div>' : '') + '</div>';
    }).join('');

    var contact = '';
    if (email || phone || links) {
      contact = '<div class="contact-list">' +
        (email ? '<a class="btn primary" href="mailto:' + esc(email) + '">' + esc(email) + '</a>' : '') +
        (phone ? '<a class="btn" href="tel:' + esc(phone.replace(/[^\d+]/g, '')) + '">' + esc(phone) + '</a>' : '') + links + '</div>';
    }

    return '<main class="wrap">' + hero +
      section('Expérience', exp ? '<div class="grid">' + exp + '</div>' : '') +
      section('Formation', edu ? '<div class="grid">' + edu + '</div>' : '') +
      section('Projets', projects ? '<div class="grid">' + projects + '</div>' : '') +
      section('Certificats', certs ? '<div class="grid">' + certs + '</div>' : '') +
      section('Compétences', skills ? '<div class="chips">' + skills + '</div>' : '') +
      section('Langues', langs ? '<div class="langs">' + langs + '</div>' : '') +
      section('Engagement', eng ? '<div class="grid">' + eng + '</div>' : '') +
      section('Contact', contact) +
      '</main><footer>© ' + esc(name) + ' · Portfolio créé avec <a href="' + esc(root.FOLIO_HOME || 'https://suzune22.github.io/portfolioall/') + '" target="_blank" rel="noopener">Folio.ci</a></footer>';
  }

  function html(data, styleId) {
    var d = data || {};
    var st = STYLES[styleId] || STYLES.nuit;
    var title = (String(d.name || '').trim() || 'Portfolio') + (d.title ? ' — ' + d.title : '');
    var desc = String(d.about || d.title || '').slice(0, 160);
    return '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
      '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '">' +
      '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '">' +
      (safeImg(d.photo) && /^https:/.test(d.photo) ? '<meta property="og:image" content="' + esc(d.photo) + '">' : '') +
      '<link rel="stylesheet" href="' + FONTS + '">' +
      '<style>' + BASE_CSS + st.css + '</style></head><body>' +
      (st.decor === 'stars' ? STARS_JS : '') + body(d) + '</body></html>';
  }

  root.FolioRender = { html: html, STYLES: STYLES, STYLE_IDS: STYLE_IDS, esc: esc, safeUrl: safeUrl, safeImg: safeImg };
})(typeof window !== 'undefined' ? window : globalThis);
