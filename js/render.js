/*
 * Folio.ci — moteur de rendu.
 * FolioRender.html(data, styleId) renvoie une page HTML complète et autonome.
 * Tout le contenu saisi par l'utilisateur passe par esc(), safeUrl() ou safeImg() : jamais de HTML brut.
 * Chaque style a sa mise en scène (décor, mise en page, animations) ; le contenu est le même pour tous.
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
    if (/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(u)) return 'https://' + u;
    return '';
  }
  function safeImg(u) {
    u = String(u || '').trim();
    if (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u)) return u;
    return '';
  }
  function list(a) {
    return Array.isArray(a) ? a.filter(function (x) {
      return x && typeof x === 'object' ? Object.keys(x).some(function (k) { return String(x[k] || '').trim(); }) : String(x || '').trim();
    }) : [];
  }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('') || '?';
  }
  function linkOpen(url, cls) {
    var u = safeUrl(url);
    if (!u) return null;
    return '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + esc(u) + '"' + (/^https?:/i.test(u) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>';
  }
  // Nom découpé en mots puis en lettres (chaque lettre échappée), pour les animations lettre par lettre.
  function nameHtml(name) {
    var i = 0;
    return name.split(/\s+/).map(function (w, wi) {
      return '<span class="wd' + (wi === 0 ? ' first' : '') + '" style="--w:' + wi + '">' + Array.from(w).map(function (ch) {
        return '<span class="ch" style="--i:' + (i++) + '">' + esc(ch) + '</span>';
      }).join('') + '</span>';
    }).join(' ');
  }

  var FONTS = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Inter:wght@400;500;600;800;900&family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,800;1,9..144,500;1,9..144,700&family=Source+Serif+4:wght@400;600&family=Sora:wght@400;600;800&family=JetBrains+Mono:wght@400;600&family=DM+Serif+Display:ital@0;1&family=Nunito:wght@400;600;700&display=swap';

  /* ====================== base commune ====================== */
  var BASE_CSS =
    '*{box-sizing:border-box}html{scroll-behavior:smooth;overflow-x:clip}body{margin:0;color:var(--ink);font-family:var(--body);font-size:17px;line-height:1.65;padding-inline:20px;overflow-x:hidden}' +
    'img{max-width:100%;display:block}a{color:inherit}h1,h2,h3{margin:0;font-family:var(--display);line-height:1.08;text-wrap:balance}' +
    ':focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}' +
    '.wrap{max-width:1060px;margin-inline:auto;position:relative}' +
    '.hero{display:grid;grid-template-columns:1.25fr .75fr;grid-template-areas:"top photo" "body photo";column-gap:44px;align-items:center;padding-block:76px 56px}' +
    '.hero-top{grid-area:top;align-self:end}.hero-body{grid-area:body;align-self:start}.photo-wrap{grid-area:photo}' +
    '@media(max-width:760px){.hero{grid-template-columns:1fr;grid-template-areas:"photo" "top" "body";padding-top:40px}.photo-wrap{max-width:230px}}' +
    '.kicker{font-family:var(--mono);font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}' +
    '.name{font-size:clamp(2.7rem,7.4vw,4.8rem);font-weight:800;letter-spacing:-.035em;margin-top:10px}.wd{display:inline-block;white-space:nowrap}.ch{display:inline-block}' +
    '.headline{font-size:1.28rem;font-weight:600;margin-top:16px}.loc{color:var(--muted);margin-top:6px}.about{color:var(--muted);max-width:60ch;margin:18px 0 0;white-space:pre-line}' +
    '.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}' +
    '.btn{display:inline-flex;align-items:center;gap:8px;padding:11px 19px;border-radius:var(--radius);font-weight:700;font-size:15px;text-decoration:none;border:1px solid var(--line);color:var(--ink);background:transparent;transition:transform .2s,box-shadow .2s,background .2s}' +
    '.btn:hover{transform:translateY(-3px)}.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}' +
    '.photo-wrap{justify-self:center;width:100%;max-width:330px;position:relative}.photo{width:100%;aspect-ratio:1;object-fit:cover;background:var(--bg2);position:relative;z-index:1}' +
    '.photo.placeholder{display:grid;place-items:center;font-family:var(--display);font-size:4.4rem;color:var(--accent)}.orbit{display:none}' +
    '@media(max-width:760px){.photo-wrap{max-width:230px}}' +
    'section{padding-block:38px}.section-title{font-size:1.9rem;font-weight:800;margin-bottom:22px;position:relative;display:inline-block}' +
    '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}' +
    '.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:20px;transition:transform .35s cubic-bezier(.2,.7,.2,1),box-shadow .35s,border-color .35s;min-width:0;position:relative}' +
    'a.card{display:block;text-decoration:none}.card:hover{transform:translateY(-5px)}' +
    '.card h3{font-size:1.15rem;font-weight:700;font-family:var(--body)}.card .meta{color:var(--muted);font-size:.93rem;margin-top:4px}' +
    '.card .when{font-family:var(--mono);font-size:12.5px;color:var(--accent2);margin-top:8px;display:block}.card p{color:var(--muted);font-size:.96rem;margin:10px 0 0;white-space:pre-line}' +
    '.card .thumb{margin:-20px -20px 16px;aspect-ratio:16/9;overflow:hidden;border-radius:var(--radius) var(--radius) 0 0;background:var(--bg2)}.card .thumb img{width:100%;height:100%;object-fit:cover;transition:transform .6s}.card:hover .thumb img{transform:scale(1.06)}' +
    '.card .go{font-size:.9rem;font-weight:700;color:var(--accent);margin-top:12px;display:inline-block}' +
    '.chips{display:flex;flex-wrap:wrap;gap:9px}.chip{padding:8px 15px;border-radius:999px;border:1px solid var(--line);background:var(--card);font-size:.95rem;white-space:nowrap}' +
    '.marquee{display:none;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}' +
    '.marquee .track{display:flex;gap:12px;width:max-content;animation:marq 28s linear infinite}.marquee:hover .track{animation-play-state:paused}@keyframes marq{to{transform:translateX(-50%)}}' +
    '.langs{display:flex;flex-wrap:wrap;gap:12px}.langs .card{padding:14px 18px;min-width:170px}' +
    '.contact-list{display:flex;flex-wrap:wrap;gap:10px}' +
    'footer{padding-block:50px 40px;text-align:center;color:var(--muted);font-size:14px;position:relative}footer a{color:var(--accent)}' +
    // entrée de la page (sans script) puis apparition au défilement (avec script)
    '.hero-top,.hero-body,.photo-wrap{animation:rise .9s cubic-bezier(.2,.7,.2,1) both}.hero-body{animation-delay:.25s}.photo-wrap{animation-delay:.15s}' +
    '@keyframes rise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}' +
    '.js .rv{opacity:0;transform:translateY(30px);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1);transition-delay:calc(var(--d,0) * 90ms)}' +
    '.js .rv.in{opacity:1;transform:none}' +
    '@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}.js .rv{opacity:1;transform:none}}';

  // Apparition au défilement, inclinaison des cartes, curseur : commun à tous les styles.
  var COMMON_JS = '<script>(function(){var R=matchMedia("(prefers-reduced-motion: reduce)").matches,H=matchMedia("(hover:hover) and (pointer:fine)").matches,B=document.body;' +
    'var els=[].slice.call(document.querySelectorAll(".rv"));' +
    'if(R||!("IntersectionObserver" in window)){els.forEach(function(e){e.classList.add("in")});}else{var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target);}})},{threshold:.1,rootMargin:"0px 0px -5% 0px"});els.forEach(function(e){io.observe(e)});}' +
    'if(!R&&H&&B.getAttribute("data-tilt")){document.addEventListener("pointermove",function(ev){var c=ev.target.closest&&ev.target.closest(".card");if(!c)return;var r=c.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width-.5,y=(ev.clientY-r.top)/r.height-.5;c.style.transform="perspective(800px) rotateY("+(x*9).toFixed(1)+"deg) rotateX("+(-y*9).toFixed(1)+"deg) translateY(-5px)";c.style.setProperty("--mx",(x+.5)*100+"%");c.style.setProperty("--my",(y+.5)*100+"%");});' +
    'document.addEventListener("pointerout",function(ev){var c=ev.target.closest&&ev.target.closest(".card");if(c&&!c.contains(ev.relatedTarget))c.style.transform="";});}' +
    'var cur=document.querySelector(".cursor");if(cur&&H&&!R){var tx=0,ty=0,cx=0,cy=0;addEventListener("pointermove",function(e){tx=e.clientX;ty=e.clientY;cur.style.opacity=1;});' +
    '(function f(){cx+=(tx-cx)*.18;cy+=(ty-cy)*.18;cur.style.transform="translate("+cx+"px,"+cy+"px)";requestAnimationFrame(f)})();' +
    'document.addEventListener("pointerover",function(e){cur.classList.toggle("big",!!(e.target.closest&&e.target.closest("a,.card,button")))});}' +
    '})();<\/script>';

  var STARS =
    '<canvas id="sky" aria-hidden="true" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none"></canvas><script>(function(){' +
    'var c=document.getElementById("sky"),x=c.getContext("2d"),s=[],m=[],W,H,r=matchMedia("(prefers-reduced-motion: reduce)").matches;' +
    'function z(){var d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0);s=[];for(var i=0;i<W*H/4200;i++)s.push([Math.random()*W,Math.random()*H,Math.random()*1.3+.2,Math.random()*6,Math.random()*.025+.004]);}' +
    'function f(){x.clearRect(0,0,W,H);for(var i=0;i<s.length;i++){var t=s[i];t[3]+=t[4];x.globalAlpha=.3+.6*(.5+.5*Math.sin(t[3]));x.fillStyle="#e6ecff";x.beginPath();x.arc(t[0],t[1],t[2],0,6.3);x.fill();}' +
    'if(Math.random()<.012&&m.length<3)m.push([Math.random()*W*.8+W*.2,Math.random()*H*.45,0]);for(var j=m.length-1;j>=0;j--){var q=m[j];q[2]+=15;var g=x.createLinearGradient(q[0]-Math.max(0,q[2]-140)*.8,q[1]+Math.max(0,q[2]-140)*.55,q[0]-q[2]*.8,q[1]+q[2]*.55);g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(255,255,255,.9)");x.globalAlpha=1;x.strokeStyle=g;x.lineWidth=1.5;x.beginPath();x.moveTo(q[0]-Math.max(0,q[2]-140)*.8,q[1]+Math.max(0,q[2]-140)*.55);x.lineTo(q[0]-q[2]*.8,q[1]+q[2]*.55);x.stroke();if(q[2]>950)m.splice(j,1);}' +
    'x.globalAlpha=1;if(!r)requestAnimationFrame(f);}z();addEventListener("resize",z);f();})();<\/script>';

  function leaf(i) {
    var left = [6, 18, 31, 44, 57, 69, 81, 93][i], dur = [14, 18, 16, 21, 15, 19, 17, 22][i], del = [0, -6, -11, -3, -9, -14, -5, -17][i], sz = [18, 14, 22, 16, 20, 13, 17, 15][i];
    var col = ['#5d7a3a', '#8aa05a', '#c0612b', '#6f8f44', '#d69a4a', '#4f6b30', '#a3b26a', '#b5562a'][i];
    return '<svg class="leaf" viewBox="0 0 24 24" style="left:' + left + '%;width:' + sz + 'px;animation-duration:' + dur + 's;animation-delay:' + del + 's"><path fill="' + col + '" d="M5 19C5 9 11 4 21 3c-1 10-6 16-16 16Z"/><path d="M5 19 15 9" stroke="rgba(0,0,0,.25)" stroke-width="1.2" fill="none"/></svg>';
  }

  /* ====================== les 5 styles ====================== */
  var STYLES = {
    nuit: {
      name: 'Nuit étoilée', desc: 'Ciel animé, étoiles filantes, photo en orbite, cartes en verre qui s’inclinent.',
      swatch: ['#0b1748', '#1a3388', '#5b8cff', '#f4f6ff'], tilt: true,
      css: ':root{--bg:#0b1748;--bg2:#1a3388;--ink:#f4f6ff;--muted:#c3cbef;--accent:#5b8cff;--accent2:#7cc4ff;--on-accent:#fff;--card:rgba(40,62,150,.38);--line:rgba(180,200,255,.24);--display:"Plus Jakarta Sans",system-ui,sans-serif;--body:"Plus Jakarta Sans",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:16px;color-scheme:dark}' +
        'body{background:radial-gradient(55% 45% at 85% 8%,rgba(80,140,255,.5),transparent 70%),radial-gradient(50% 45% at 8% 55%,rgba(120,80,255,.38),transparent 70%),linear-gradient(180deg,#0d1c58,#1a3388 50%,#0f2268);background-attachment:fixed}' +
        '.name .ch{animation:starIn .8s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(.2s + var(--i) * 45ms)}@keyframes starIn{from{opacity:0;transform:translateY(.6em) scale(.6);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}' +
        '.name .first .ch{color:#7cc4ff;text-shadow:0 0 22px rgba(124,196,255,.55)}' +
        '.photo{border-radius:50%;box-shadow:0 0 0 6px rgba(91,140,255,.25),0 30px 60px -20px rgba(0,0,0,.6);animation:float 6s ease-in-out infinite}@keyframes float{50%{transform:translateY(-12px)}}' +
        '.orbit{display:block;position:absolute;inset:-9%;border:1.5px dashed rgba(124,196,255,.5);border-radius:50%;animation:spin 22s linear infinite}.orbit b{position:absolute;top:50%;left:-7px;width:14px;height:14px;border-radius:50%;background:#f2b45a;box-shadow:0 0 18px #f2b45a}' +
        '@keyframes spin{to{transform:rotate(360deg)}}' +
        '.card{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overflow:hidden}.card::before{content:"";position:absolute;inset:0;background:radial-gradient(300px circle at var(--mx,50%) var(--my,50%),rgba(124,196,255,.18),transparent 60%);opacity:0;transition:opacity .3s;pointer-events:none}.card:hover::before{opacity:1}' +
        '.section-title::after{content:"";position:absolute;left:0;bottom:-6px;height:3px;width:100%;background:linear-gradient(90deg,#3d7bff,#7cc4ff);border-radius:3px;transform:scaleX(0);transform-origin:left;transition:transform .9s .2s}.section-title.in::after{transform:none}' +
        '.btn.primary{box-shadow:0 10px 30px -8px rgba(91,140,255,.8);animation:pulse 2.6s ease-in-out infinite}@keyframes pulse{50%{box-shadow:0 10px 40px -2px rgba(124,196,255,.95)}}',
      top: STARS
    },
    minimal: {
      name: 'Minimal', desc: 'Nom géant lettre par lettre, traits qui se dessinent, compétences en bandeau défilant.',
      swatch: ['#ffffff', '#f2f2ef', '#111111', '#2b59ff'],
      css: ':root{--bg:#ffffff;--bg2:#f4f4f1;--ink:#111;--muted:#5f6268;--accent:#2b59ff;--accent2:#2b59ff;--on-accent:#fff;--card:#fff;--line:#e4e4e0;--display:"Inter",system-ui,sans-serif;--body:"Inter",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:0px;color-scheme:light}' +
        'body{background:var(--bg)}.name{font-size:clamp(3.2rem,11vw,7.5rem);font-weight:900;letter-spacing:-.06em;line-height:.92}' +
        '.name .wd{overflow:hidden;padding-bottom:.06em}.name .ch{animation:up .9s cubic-bezier(.7,0,.2,1) both;animation-delay:calc(.1s + var(--i) * 40ms)}@keyframes up{from{transform:translateY(105%)}to{transform:none}}' +
        '.name .first .ch{color:var(--accent)}' +
        '.photo{border-radius:0;filter:grayscale(1) contrast(1.1);transition:filter .6s}.photo:hover{filter:none}.photo-wrap::after{content:"";position:absolute;inset:14px -14px -14px 14px;border:2px solid var(--accent);z-index:0;transition:inset .4s}.photo-wrap:hover::after{inset:0}' +
        '.section-title{font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);font-family:var(--mono);font-weight:600;display:block;padding-bottom:12px}' +
        '.section-title::after{content:"";position:absolute;left:0;bottom:0;height:1px;width:100%;background:var(--ink);transform:scaleX(0);transform-origin:left;transition:transform 1.2s cubic-bezier(.7,0,.2,1)}.section-title.in::after{transform:none}' +
        '.card{border:0;border-top:1px solid var(--line);padding:20px 0;background:none}.card:hover{transform:translateX(8px)}.card h3{font-size:1.25rem}.card .thumb{margin:0 0 14px;border-radius:0}' +
        '.chips{display:none}.marquee{display:block}.marquee .chip{border:0;background:none;font-size:clamp(1.6rem,4vw,2.6rem);font-weight:800;letter-spacing:-.03em;padding:0}.marquee .chip::after{content:" ✳";color:var(--accent);margin-left:12px}' +
        '.btn{border-radius:999px}.btn.primary:hover{box-shadow:6px 6px 0 var(--ink)}' +
        '.cursor{position:fixed;left:-20px;top:-20px;width:40px;height:40px;border-radius:50%;background:#fff;mix-blend-mode:difference;pointer-events:none;z-index:50;opacity:0;transition:width .25s,height .25s,left .25s,top .25s}.cursor.big{width:80px;height:80px;left:-40px;top:-40px}',
      top: '<div class="cursor" aria-hidden="true"></div>'
    },
    editorial: {
      name: 'Éditorial', desc: 'Une de magazine, titres qui montent, lettrine, photo qui zoome, fil défilant.',
      swatch: ['#f5f0e6', '#ebe2d0', '#1d1a16', '#b3402a'],
      css: ':root{--bg:#f5f0e6;--bg2:#ebe2d0;--ink:#1d1a16;--muted:#5d554a;--accent:#b3402a;--accent2:#b3402a;--on-accent:#fff;--card:#fbf8f1;--line:#d8cdb8;--display:"Fraunces",Georgia,serif;--body:"Source Serif 4",Georgia,serif;--mono:"JetBrains Mono",monospace;--radius:2px;color-scheme:light}' +
        'body{background:var(--bg)}' +
        '.masthead{display:flex;justify-content:space-between;gap:10px;border-bottom:3px double var(--ink);padding:18px 0 10px;font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;animation:rise .8s both}' +
        '.hero{grid-template-columns:1.1fr .9fr;grid-template-areas:"top top" "body photo";padding-top:36px;border-bottom:1px solid var(--ink)}' +
        '@media(max-width:760px){.hero{grid-template-columns:1fr;grid-template-areas:"top" "photo" "body"}}' +
        '.name{font-size:clamp(3.4rem,12vw,8.4rem);font-weight:800;line-height:.9;letter-spacing:-.04em;margin-bottom:26px}.name .first{font-style:italic;font-weight:500;color:var(--accent)}' +
        '.name .wd{overflow:hidden;vertical-align:bottom;padding-bottom:.08em}.name .wd .ch{animation:up 1s cubic-bezier(.7,0,.2,1) both;animation-delay:calc(.15s + var(--w) * 180ms)}@keyframes up{from{transform:translateY(110%)}to{transform:none}}' +
        '.headline{font-family:var(--display);font-style:italic;font-size:1.6rem;font-weight:500}' +
        '.about{font-size:1.12rem;color:var(--ink);column-count:1}.about::first-letter{float:left;font-family:var(--display);font-size:4.6em;line-height:.8;padding:.06em .1em 0 0;color:var(--accent);font-weight:800}' +
        '.photo{border-radius:2px;filter:sepia(.2) contrast(1.05);animation:kb 18s ease-in-out infinite alternate}.photo-wrap{overflow:hidden;max-width:420px;border:1px solid var(--ink);padding:8px;background:var(--card)}@keyframes kb{to{transform:scale(1.1) translate(-2%,-2%)}}' +
        '.photo-wrap::after{content:"Portrait";display:block;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);padding-top:8px}' +
        '.section-title{font-style:italic;font-weight:700;font-size:2.4rem;display:block;padding-bottom:10px}' +
        '.section-title::after{content:"";position:absolute;left:0;bottom:0;height:1px;width:100%;background:var(--ink);transform:scaleX(0);transform-origin:left;transition:transform 1.1s cubic-bezier(.7,0,.2,1)}.section-title.in::after{transform:none}' +
        '.card{box-shadow:none;transform-origin:top center}.card:hover{transform:perspective(700px) rotateX(5deg) translateY(-4px);box-shadow:0 18px 30px -20px rgba(0,0,0,.5)}.card h3{font-family:var(--display);font-size:1.4rem;font-weight:700}' +
        '.kicker{color:var(--accent)}.btn{font-family:var(--mono);text-transform:uppercase;letter-spacing:.06em;font-size:13px}' +
        '.chips{display:none}.marquee{display:block;background:var(--ink);color:var(--bg);padding:12px 0;-webkit-mask-image:none;mask-image:none}.marquee .chip{border:0;background:none;color:var(--bg);font-family:var(--display);font-style:italic;font-size:1.3rem}.marquee .chip::before{content:"●";color:var(--accent);margin-right:14px;font-style:normal;font-size:.7em;vertical-align:middle}'
    },
    neon: {
      name: 'Néon', desc: 'Sol en grille qui avance, nom en glitch, titre tapé au clavier, bordures lumineuses.',
      swatch: ['#07070d', '#12121f', '#22e6ff', '#ff3dbb'], tilt: true,
      css: ':root{--bg:#07070d;--bg2:#12121f;--ink:#eef0ff;--muted:#9a9bb8;--accent:#22e6ff;--accent2:#ff3dbb;--on-accent:#07070d;--card:rgba(16,16,30,.92);--line:rgba(34,230,255,.22);--display:"Sora",system-ui,sans-serif;--body:"Sora",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:6px;color-scheme:dark}' +
        'body{background:radial-gradient(60% 45% at 80% 0%,rgba(255,61,187,.22),transparent 70%),radial-gradient(50% 40% at 0% 30%,rgba(34,230,255,.14),transparent 70%),var(--bg);background-attachment:fixed}' +
        '.synth{position:fixed;left:-50%;right:-50%;bottom:-10vh;height:55vh;z-index:-1;pointer-events:none;transform:perspective(320px) rotateX(62deg);transform-origin:bottom;' +
        'background:linear-gradient(rgba(255,61,187,.55) 2px,transparent 2px) 0 0/100% 44px,linear-gradient(90deg,rgba(34,230,255,.45) 2px,transparent 2px) 0 0/60px 100%;animation:grid 1.6s linear infinite;-webkit-mask-image:linear-gradient(transparent,#000 60%);mask-image:linear-gradient(transparent,#000 60%)}@keyframes grid{to{background-position:0 44px,0 0}}' +
        '.scan{position:fixed;inset:0;z-index:40;pointer-events:none;background:repeating-linear-gradient(transparent 0 2px,rgba(0,0,0,.18) 2px 4px);mix-blend-mode:multiply}' +
        '.name{position:relative;text-transform:uppercase;letter-spacing:-.01em}.name .first{color:var(--accent);text-shadow:0 0 18px rgba(34,230,255,.7)}' +
        '.name::before,.name::after{content:attr(data-text);position:absolute;inset:0;pointer-events:none;opacity:0}.name::before{color:var(--accent2);animation:gl1 4s steps(1) infinite}.name::after{color:var(--accent);animation:gl2 4s steps(1) infinite}' +
        '@keyframes gl1{0%,88%,100%{opacity:0}89%{opacity:.85;transform:translate(-4px,1px);clip-path:inset(0 0 55% 0)}91%{opacity:.85;transform:translate(3px,-1px);clip-path:inset(45% 0 0 0)}93%{opacity:0}}' +
        '@keyframes gl2{0%,88%,100%{opacity:0}90%{opacity:.85;transform:translate(4px,-1px);clip-path:inset(30% 0 35% 0)}92%{opacity:.85;transform:translate(-3px,2px);clip-path:inset(0 0 70% 0)}94%{opacity:0}}' +
        '.headline{font-family:var(--mono);color:var(--accent)}.headline .typed{display:inline-block;max-width:100%;overflow:hidden;white-space:nowrap;vertical-align:bottom;border-right:2px solid var(--accent2);width:calc(var(--n) * 1ch + 2px);animation:type 2.2s steps(var(--n)) .6s both,caret .8s step-end infinite}' +
        '.headline::before{content:"$ ";color:var(--accent2)}@keyframes type{from{width:0}}@keyframes caret{50%{border-color:transparent}}' +
        '@media(max-width:760px){.headline .typed{display:inline;white-space:normal;width:auto;border-right:0;animation:none}}' +
        '.photo{border-radius:6px;box-shadow:0 0 0 2px var(--accent),0 0 40px rgba(34,230,255,.45);filter:saturate(1.2) contrast(1.05)}.photo-wrap::before{content:"";position:absolute;inset:-12px;border:1px solid var(--accent2);border-radius:8px;animation:flick 3s infinite}@keyframes flick{0%,100%{opacity:1}47%{opacity:1}48%{opacity:.2}50%{opacity:1}}' +
        '.section-title{font-family:var(--mono);text-transform:uppercase;letter-spacing:.08em;font-size:1.4rem}.section-title::before{content:"> ";color:var(--accent2)}' +
        '.card{border:1px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from var(--a,0deg),var(--accent),var(--accent2),transparent 40%,var(--accent)) border-box;animation:rot 6s linear infinite}' +
        '@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}@keyframes rot{to{--a:360deg}}' +
        '.card:hover{box-shadow:0 0 34px -6px rgba(255,61,187,.6)}.card h3{font-family:var(--mono)}' +
        '.chip{font-family:var(--mono);border-color:var(--accent);color:var(--accent);background:rgba(34,230,255,.06);border-radius:4px}.chip::before{content:"#";color:var(--accent2)}.chips .chip{animation:blinkIn .6s both}@keyframes blinkIn{0%{opacity:0}30%{opacity:1}45%{opacity:.15}60%{opacity:1}}' +
        '.btn{font-family:var(--mono);text-transform:uppercase;font-size:13px;letter-spacing:.06em}.btn.primary{box-shadow:0 0 24px rgba(34,230,255,.6)}.btn:hover{box-shadow:0 0 24px rgba(255,61,187,.6)}',
      top: '<div class="synth" aria-hidden="true"></div><div class="scan" aria-hidden="true"></div>'
    },
    nature: {
      name: 'Nature', desc: 'Formes qui ondulent, feuilles qui tombent, photo qui respire, vagues sous les titres.',
      swatch: ['#f1ece1', '#dfe5d0', '#2f3a24', '#c0612b'],
      css: ':root{--bg:#f1ece1;--bg2:#e4e8d6;--ink:#26301d;--muted:#5b6550;--accent:#5d7a3a;--accent2:#c0612b;--on-accent:#fff;--card:rgba(251,248,240,.85);--line:#d9d6c5;--display:"DM Serif Display",Georgia,serif;--body:"Nunito",system-ui,sans-serif;--mono:"JetBrains Mono",monospace;--radius:24px;color-scheme:light}' +
        'body{background:var(--bg)}' +
        '.blobs{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}.blobs i{position:absolute;display:block;filter:blur(2px);opacity:.55;animation:morph 14s ease-in-out infinite alternate,drift 22s ease-in-out infinite alternate}' +
        '.blobs i:nth-child(1){width:46vmax;height:46vmax;right:-14vmax;top:-16vmax;background:#c9d6ad}.blobs i:nth-child(2){width:34vmax;height:34vmax;left:-12vmax;bottom:-10vmax;background:#efc9a6;animation-duration:18s,26s}.blobs i:nth-child(3){width:20vmax;height:20vmax;left:40%;top:45%;background:#dfe5d0;animation-duration:11s,30s}' +
        '@keyframes morph{0%{border-radius:42% 58% 63% 37%/45% 38% 62% 55%}50%{border-radius:63% 37% 41% 59%/58% 61% 39% 42%}100%{border-radius:38% 62% 55% 45%/40% 55% 45% 60%}}@keyframes drift{to{transform:translate(4vmax,3vmax) rotate(25deg)}}' +
        '.leaf{position:fixed;top:-40px;z-index:-1;pointer-events:none;animation:fall linear infinite;opacity:.85}@keyframes fall{0%{transform:translate(0,-5vh) rotate(0)}25%{transform:translate(40px,25vh) rotate(90deg)}50%{transform:translate(-30px,55vh) rotate(180deg)}75%{transform:translate(35px,80vh) rotate(260deg)}100%{transform:translate(-10px,110vh) rotate(360deg)}}' +
        '.name .first{color:var(--accent);font-style:italic}.name .ch{animation:wave 1s cubic-bezier(.3,1.6,.5,1) both;animation-delay:calc(.2s + var(--i) * 50ms)}@keyframes wave{from{opacity:0;transform:translateY(.7em) rotate(8deg)}to{opacity:1;transform:none}}' +
        '.photo{border-radius:46% 54% 42% 58%/55% 45% 55% 45%;box-shadow:0 24px 50px -24px rgba(47,58,36,.5);animation:morph 9s ease-in-out infinite alternate}' +
        '.photo-wrap::before{content:"";position:absolute;inset:-6% -8% -4% -4%;background:#c9d6ad;border-radius:58% 42% 50% 50%/45% 55% 45% 55%;animation:morph 12s ease-in-out infinite alternate-reverse}' +
        '.section-title .wave{display:block;width:120px;height:14px;margin-top:6px}.section-title .wave path{stroke:var(--accent2);stroke-width:3;fill:none;stroke-linecap:round;stroke-dasharray:160;stroke-dashoffset:160;transition:stroke-dashoffset 1.4s .2s}.section-title.in .wave path{stroke-dashoffset:0}' +
        '.card{box-shadow:0 18px 40px -30px rgba(47,58,36,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}.card:hover{transform:translateY(-6px) rotate(-.6deg)}' +
        '.chip{background:var(--bg2);border-color:transparent;border-radius:999px 999px 999px 4px}.chips .chip{animation:pop .7s cubic-bezier(.3,1.6,.5,1) both}@keyframes pop{from{opacity:0;transform:scale(.4)}}' +
        '.kicker{color:var(--accent2)}.btn.primary:hover{box-shadow:0 12px 24px -10px rgba(93,122,58,.8)}',
      top: '<div class="blobs" aria-hidden="true"><i></i><i></i><i></i></div><div aria-hidden="true">' + [0, 1, 2, 3, 4, 5, 6, 7].map(leaf).join('') + '</div>'
    }
  };
  var STYLE_IDS = Object.keys(STYLES);

  var WAVE = '<svg class="wave" viewBox="0 0 120 14" aria-hidden="true"><path d="M2 7c10-8 18 8 28 0s18-8 28 0 18 8 28 0 18-8 28 0"/></svg>';

  /* ====================== style personnalisé (« Mon style ») ======================
   * L'utilisateur ne saisit jamais de CSS : il choisit parmi des options fermées.
   * sanitizeCustom() n'accepte que des couleurs #rrggbb, des valeurs de listes et des nombres bornés ;
   * tout le reste est remplacé par la valeur par défaut. */
  var CUSTOM_FONTS = {
    'Plus Jakarta Sans': '"Plus Jakarta Sans",system-ui,sans-serif', 'Inter': '"Inter",system-ui,sans-serif',
    'Sora': '"Sora",system-ui,sans-serif', 'Bricolage Grotesque': '"Bricolage Grotesque",system-ui,sans-serif',
    'Poppins': '"Poppins",system-ui,sans-serif', 'Nunito': '"Nunito",system-ui,sans-serif',
    'Fraunces': '"Fraunces",Georgia,serif', 'Playfair Display': '"Playfair Display",Georgia,serif',
    'DM Serif Display': '"DM Serif Display",Georgia,serif', 'Source Serif 4': '"Source Serif 4",Georgia,serif',
    'Bebas Neue': '"Bebas Neue",Impact,sans-serif', 'Caveat': '"Caveat",cursive', 'JetBrains Mono': '"JetBrains Mono",monospace'
  };
  var CUSTOM_FONT_URL = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800&family=Poppins:wght@400;600;800&family=Playfair+Display:ital,wght@0,600;0,800;1,600&family=Bebas+Neue&family=Caveat:wght@600;700&display=swap';

  // [clé, libellé, choix [valeur, libellé], valeur par défaut]
  var CUSTOM_OPTIONS = [
    ['layout', 'Disposition', [['classique', 'Classique'], ['centre', 'Centrée'], ['magazine', 'Magazine']], 'classique'],
    ['bgFx', 'Fond animé', [['aucun', 'Aucun'], ['etoiles', 'Étoiles filantes'], ['grille', 'Grille néon'], ['formes', 'Formes qui ondulent'], ['feuilles', 'Feuilles qui tombent'], ['bulles', 'Bulles'], ['degrade', 'Dégradé qui bouge']], 'etoiles'],
    ['nameFx', 'Animation du nom', [['aucun', 'Aucune'], ['lettres', 'Lettre par lettre'], ['eclat', 'Éclat'], ['vague', 'Vague'], ['mots', 'Mot par mot'], ['glitch', 'Glitch']], 'lettres'],
    ['typing', 'Titre', [['non', 'Fixe'], ['oui', 'Tapé au clavier']], 'non'],
    ['upper', 'Nom', [['non', 'Normal'], ['oui', 'En majuscules']], 'non'],
    ['photoShape', 'Forme de la photo', [['cercle', 'Cercle'], ['arrondi', 'Arrondie'], ['carre', 'Carrée'], ['organique', 'Organique']], 'cercle'],
    ['photoFx', 'Animation de la photo', [['aucun', 'Aucune'], ['flotte', 'Flotte'], ['orbite', 'Orbite'], ['respire', 'Respire'], ['zoom', 'Zoom lent'], ['neon', 'Néon']], 'flotte'],
    ['reveal', 'Apparition au défilement', [['monte', 'Monte'], ['zoom', 'Zoom'], ['glisse', 'Glisse'], ['flou', 'Flou'], ['aucun', 'Aucune']], 'monte'],
    ['cardStyle', 'Cartes', [['verre', 'Verre'], ['plein', 'Pleines'], ['ligne', 'Simple trait']], 'verre'],
    ['border', 'Bordure des cartes', [['simple', 'Simple'], ['lumineuse', 'Lumineuse qui tourne'], ['aucune', 'Aucune']], 'simple'],
    ['hover', 'Survol des cartes', [['souleve', 'Se soulèvent'], ['incline', 'S’inclinent en 3D'], ['bascule', 'Basculent'], ['lueur', 'Lueur'], ['aucun', 'Rien']], 'souleve'],
    ['skills', 'Compétences', [['pastilles', 'Pastilles'], ['bandeau', 'Bandeau défilant'], ['galets', 'Galets']], 'pastilles'],
    ['titleFx', 'Titres de section', [['trait', 'Trait qui se dessine'], ['vague', 'Vague'], ['terminal', 'Terminal'], ['aucun', 'Simples']], 'trait'],
    ['cursor', 'Curseur', [['normal', 'Normal'], ['cercle', 'Cercle qui suit']], 'normal'],
    ['speed', 'Vitesse des animations', [['lent', 'Lente'], ['normal', 'Normale'], ['rapide', 'Rapide']], 'normal']
  ];
  var CUSTOM_COLORS = [['bg', 'Fond', '#0b1748'], ['bg2', 'Fond secondaire', '#1a3388'], ['ink', 'Texte', '#f4f6ff'], ['accent', 'Accent', '#5b8cff'], ['accent2', 'Accent 2', '#f2b45a']];
  var CUSTOM_DEFAULTS = { fontTitle: 'Plus Jakarta Sans', fontText: 'Plus Jakarta Sans', radius: 16 };
  CUSTOM_OPTIONS.forEach(function (o) { CUSTOM_DEFAULTS[o[0]] = o[3]; });
  CUSTOM_COLORS.forEach(function (c) { CUSTOM_DEFAULTS[c[0]] = c[2]; });

  // Points de départ, inspirés des 5 styles.
  var CUSTOM_PRESETS = {
    nuit: {},
    minimal: { bg: '#ffffff', bg2: '#f2f2ef', ink: '#111111', accent: '#2b59ff', accent2: '#2b59ff', fontTitle: 'Inter', fontText: 'Inter', radius: 0, bgFx: 'aucun', nameFx: 'lettres', photoShape: 'carre', photoFx: 'aucun', cardStyle: 'ligne', border: 'aucune', skills: 'bandeau', cursor: 'cercle' },
    editorial: { bg: '#f5f0e6', bg2: '#ebe2d0', ink: '#1d1a16', accent: '#b3402a', accent2: '#b3402a', fontTitle: 'Fraunces', fontText: 'Source Serif 4', radius: 2, layout: 'magazine', bgFx: 'aucun', nameFx: 'mots', photoShape: 'carre', photoFx: 'zoom', cardStyle: 'plein', hover: 'bascule', skills: 'bandeau' },
    neon: { bg: '#07070d', bg2: '#12121f', ink: '#eef0ff', accent: '#22e6ff', accent2: '#ff3dbb', fontTitle: 'Sora', fontText: 'Sora', radius: 6, bgFx: 'grille', nameFx: 'glitch', typing: 'oui', upper: 'oui', photoShape: 'arrondi', photoFx: 'neon', border: 'lumineuse', hover: 'incline', titleFx: 'terminal' },
    nature: { bg: '#f1ece1', bg2: '#dfe5d0', ink: '#26301d', accent: '#5d7a3a', accent2: '#c0612b', fontTitle: 'DM Serif Display', fontText: 'Nunito', radius: 24, bgFx: 'feuilles', nameFx: 'vague', photoShape: 'organique', photoFx: 'respire', cardStyle: 'plein', skills: 'galets', titleFx: 'vague' }
  };

  function sanitizeCustom(c) {
    c = c && typeof c === 'object' ? c : {};
    var out = {};
    CUSTOM_OPTIONS.forEach(function (o) {
      var ok = o[2].some(function (ch) { return ch[0] === c[o[0]]; });
      out[o[0]] = ok ? c[o[0]] : o[3];
    });
    CUSTOM_COLORS.forEach(function (k) { out[k[0]] = /^#[0-9a-f]{6}$/i.test(c[k[0]]) ? c[k[0]].toLowerCase() : k[2]; });
    out.fontTitle = CUSTOM_FONTS[c.fontTitle] ? c.fontTitle : CUSTOM_DEFAULTS.fontTitle;
    out.fontText = CUSTOM_FONTS[c.fontText] ? c.fontText : CUSTOM_DEFAULTS.fontText;
    var r = parseInt(c.radius, 10); out.radius = isNaN(r) ? CUSTOM_DEFAULTS.radius : Math.max(0, Math.min(28, r));
    return out;
  }
  function presetCustom(id) { return sanitizeCustom(Object.assign({}, CUSTOM_DEFAULTS, CUSTOM_PRESETS[id] || {})); }

  function lum(hex) {
    var v = [1, 3, 5].map(function (i) { var x = parseInt(hex.substr(i, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }

  function buildCustom(raw) {
    var c = sanitizeCustom(raw), dark = lum(c.bg) < 0.4, sp = { lent: 1.6, normal: 1, rapide: 0.6 }[c.speed];
    var t = function (s) { return (s * sp).toFixed(2) + 's'; };
    var css = ':root{--bg:' + c.bg + ';--bg2:' + c.bg2 + ';--ink:' + c.ink + ';--accent:' + c.accent + ';--accent2:' + c.accent2 +
      ';--muted:color-mix(in srgb,' + c.ink + ' 72%,' + c.bg + ');--line:color-mix(in srgb,' + c.ink + ' 18%,transparent)' +
      ';--on-accent:' + (lum(c.accent) > 0.45 ? '#111111' : '#ffffff') +
      ';--card:' + (c.cardStyle === 'verre' ? (dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.6)') : c.cardStyle === 'plein' ? 'color-mix(in srgb,' + c.bg2 + ' 70%,' + c.bg + ')' : 'transparent') +
      ';--display:' + CUSTOM_FONTS[c.fontTitle] + ';--body:' + CUSTOM_FONTS[c.fontText] + ';--mono:"JetBrains Mono",monospace;--radius:' + c.radius + 'px;color-scheme:' + (dark ? 'dark' : 'light') + '}';
    css += 'body{background:radial-gradient(50% 45% at 85% 5%,color-mix(in srgb,var(--accent) 30%,transparent),transparent 70%),radial-gradient(45% 40% at 5% 60%,color-mix(in srgb,var(--accent2) 22%,transparent),transparent 70%),linear-gradient(180deg,var(--bg),var(--bg2) 55%,var(--bg));background-attachment:fixed}';
    var top = '';

    // disposition
    var shapeRadius = { cercle: '50%', arrondi: '18%', carre: '0', organique: '46% 54% 42% 58%/55% 45% 55% 45%' }[c.photoShape];
    if (c.layout === 'centre') css += '.hero{grid-template-columns:1fr;grid-template-areas:"photo" "top" "body";text-align:center;justify-items:center}.hero .about{margin-inline:auto}.hero .cta{justify-content:center}.photo-wrap{max-width:240px;margin-bottom:34px}';
    if (c.layout === 'magazine') css += '.hero{grid-template-columns:1.1fr .9fr;grid-template-areas:"top top" "body photo";border-bottom:1px solid var(--line)}.name{font-size:clamp(3.2rem,11vw,7.6rem);line-height:.92}@media(max-width:760px){.hero{grid-template-columns:1fr;grid-template-areas:"top" "photo" "body"}}';
    if (c.upper === 'oui') css += '.name{text-transform:uppercase;letter-spacing:-.01em}';
    css += '.name .first{color:var(--accent)}';

    // fond animé
    if (c.bgFx === 'etoiles') top += STARS;
    if (c.bgFx === 'grille') { top += '<div class="synth" aria-hidden="true"></div>'; css += '.synth{position:fixed;left:-50%;right:-50%;bottom:-10vh;height:55vh;z-index:-1;pointer-events:none;transform:perspective(320px) rotateX(62deg);transform-origin:bottom;background:linear-gradient(color-mix(in srgb,var(--accent2) 60%,transparent) 2px,transparent 2px) 0 0/100% 44px,linear-gradient(90deg,color-mix(in srgb,var(--accent) 50%,transparent) 2px,transparent 2px) 0 0/60px 100%;animation:grid ' + t(1.6) + ' linear infinite;-webkit-mask-image:linear-gradient(transparent,#000 60%);mask-image:linear-gradient(transparent,#000 60%)}@keyframes grid{to{background-position:0 44px,0 0}}'; }
    if (c.bgFx === 'formes') { top += '<div class="blobs" aria-hidden="true"><i></i><i></i><i></i></div>'; css += '.blobs{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}.blobs i{position:absolute;display:block;opacity:.4;filter:blur(2px);animation:morph ' + t(14) + ' ease-in-out infinite alternate,drift ' + t(22) + ' ease-in-out infinite alternate}.blobs i:nth-child(1){width:46vmax;height:46vmax;right:-14vmax;top:-16vmax;background:var(--accent)}.blobs i:nth-child(2){width:34vmax;height:34vmax;left:-12vmax;bottom:-10vmax;background:var(--accent2)}.blobs i:nth-child(3){width:20vmax;height:20vmax;left:40%;top:45%;background:var(--bg2)}@keyframes drift{to{transform:translate(4vmax,3vmax) rotate(25deg)}}'; }
    if (c.bgFx === 'feuilles') { top += '<div aria-hidden="true">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return leaf(i).replace(/fill="#[0-9a-f]{6}"/, 'style="fill:var(--' + (i % 2 ? 'accent2' : 'accent') + ')"'); }).join('') + '</div>'; css += '.leaf{position:fixed;top:-40px;z-index:-1;pointer-events:none;animation-name:fall;animation-timing-function:linear;animation-iteration-count:infinite;opacity:.8}@keyframes fall{0%{transform:translate(0,-5vh) rotate(0)}25%{transform:translate(40px,25vh) rotate(90deg)}50%{transform:translate(-30px,55vh) rotate(180deg)}75%{transform:translate(35px,80vh) rotate(260deg)}100%{transform:translate(-10px,110vh) rotate(360deg)}}'; }
    if (c.bgFx === 'bulles') { top += '<div class="bubbles" aria-hidden="true">' + [8, 19, 27, 38, 51, 63, 72, 84, 93].map(function (l, i) { return '<i style="left:' + l + '%;width:' + (14 + (i * 7) % 30) + 'px;height:' + (14 + (i * 7) % 30) + 'px;animation-delay:-' + (i * 1.7).toFixed(1) + 's"></i>'; }).join('') + '</div>'; css += '.bubbles{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}.bubbles i{position:absolute;bottom:-60px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--accent) 60%,transparent);background:color-mix(in srgb,var(--accent2) 14%,transparent);animation:bub ' + t(13) + ' ease-in infinite}@keyframes bub{0%{transform:translate(0,0)}50%{transform:translate(18px,-55vh)}100%{transform:translate(-12px,-115vh);opacity:.2}}'; }
    if (c.bgFx === 'degrade') css += 'body{background:linear-gradient(120deg,var(--bg),var(--bg2),color-mix(in srgb,var(--accent) 35%,var(--bg)),var(--bg2),var(--bg));background-size:400% 400%;animation:grad ' + t(18) + ' ease infinite}@keyframes grad{50%{background-position:100% 50%}}';
    css += '@keyframes morph{0%{border-radius:42% 58% 63% 37%/45% 38% 62% 55%}50%{border-radius:63% 37% 41% 59%/58% 61% 39% 42%}100%{border-radius:38% 62% 55% 45%/40% 55% 45% 60%}}';

    // animation du nom
    var chAnim = { lettres: 'up ' + t(0.9) + ' cubic-bezier(.7,0,.2,1) both', eclat: 'starIn ' + t(0.8) + ' cubic-bezier(.2,.7,.2,1) both', vague: 'wave ' + t(1) + ' cubic-bezier(.3,1.6,.5,1) both' }[c.nameFx];
    if (chAnim) css += '.name .ch{animation:' + chAnim + ';animation-delay:calc(.15s + var(--i) * ' + Math.round(45 * sp) + 'ms)}' + (c.nameFx === 'lettres' ? '.name .wd{overflow:hidden;padding-bottom:.06em}' : '');
    if (c.nameFx === 'mots') css += '.name .wd{overflow:hidden;vertical-align:bottom;padding-bottom:.08em}.name .wd .ch{animation:up ' + t(1) + ' cubic-bezier(.7,0,.2,1) both;animation-delay:calc(.15s + var(--w) * ' + Math.round(180 * sp) + 'ms)}';
    if (c.nameFx === 'glitch') css += '.name{position:relative}.name::before,.name::after{content:attr(data-text);position:absolute;inset:0;pointer-events:none;opacity:0}.name::before{color:var(--accent2);animation:gl1 ' + t(4) + ' steps(1) infinite}.name::after{color:var(--accent);animation:gl2 ' + t(4) + ' steps(1) infinite}' +
      '@keyframes gl1{0%,88%,100%{opacity:0}89%{opacity:.85;transform:translate(-4px,1px);clip-path:inset(0 0 55% 0)}91%{opacity:.85;transform:translate(3px,-1px);clip-path:inset(45% 0 0 0)}93%{opacity:0}}@keyframes gl2{0%,88%,100%{opacity:0}90%{opacity:.85;transform:translate(4px,-1px);clip-path:inset(30% 0 35% 0)}92%{opacity:.85;transform:translate(-3px,2px);clip-path:inset(0 0 70% 0)}94%{opacity:0}}';
    css += '@keyframes up{from{transform:translateY(110%)}to{transform:none}}@keyframes starIn{from{opacity:0;transform:translateY(.6em) scale(.6);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}@keyframes wave{from{opacity:0;transform:translateY(.7em) rotate(8deg)}to{opacity:1;transform:none}}';
    if (c.typing === 'oui') css += '.headline .typed{display:inline-block;max-width:100%;overflow:hidden;white-space:nowrap;vertical-align:bottom;border-right:2px solid var(--accent2);width:calc(var(--n) * 1ch + 2px);font-family:var(--mono);animation:type ' + t(2.2) + ' steps(var(--n)) .6s both,caret .8s step-end infinite}@keyframes type{from{width:0}}@keyframes caret{50%{border-color:transparent}}@media(max-width:760px){.headline .typed{display:inline;white-space:normal;width:auto;border-right:0;animation:none}}';

    // photo
    css += '.photo{border-radius:' + { cercle: '50%', arrondi: '18%', carre: '0', organique: '46% 54% 42% 58%/55% 45% 55% 45%' }[c.photoShape] + ';box-shadow:0 26px 50px -24px rgba(0,0,0,.55)}';
    if (c.photoFx === 'flotte') css += '.photo{animation:float ' + t(6) + ' ease-in-out infinite}@keyframes float{50%{transform:translateY(-12px)}}';
    if (c.photoFx === 'orbite') css += '.orbit{display:block;position:absolute;inset:-9%;border:1.5px dashed color-mix(in srgb,var(--accent) 60%,transparent);border-radius:50%;animation:spin ' + t(22) + ' linear infinite}.orbit b{position:absolute;top:50%;left:-7px;width:14px;height:14px;border-radius:50%;background:var(--accent2);box-shadow:0 0 18px var(--accent2)}@keyframes spin{to{transform:rotate(360deg)}}';
    if (c.photoFx === 'respire') css += '.photo{animation:morph ' + t(9) + ' ease-in-out infinite alternate}';
    if (c.photoFx === 'zoom') css += '.photo-wrap{overflow:hidden;border-radius:' + { cercle: '50%', arrondi: '18%', carre: '0', organique: '46% 54% 42% 58%/55% 45% 55% 45%' }[c.photoShape] + '}.photo{animation:kb ' + t(18) + ' ease-in-out infinite alternate}@keyframes kb{to{transform:scale(1.12)}}';
    if (c.photoFx === 'neon') css += '.photo{box-shadow:0 0 0 2px var(--accent),0 0 40px color-mix(in srgb,var(--accent) 60%,transparent)}.photo-wrap::before{content:"";position:absolute;inset:-12px;border:1px solid var(--accent2);border-radius:' + shapeRadius + ';animation:flick ' + t(3) + ' infinite}@keyframes flick{0%,47%,100%{opacity:1}48%{opacity:.2}}';

    // apparition au défilement
    var rv = { monte: 'translateY(30px)', zoom: 'scale(.9)', glisse: 'translateX(-40px)', flou: 'translateY(10px)', aucun: 'none' }[c.reveal];
    css += '.js .rv{transform:' + rv + ';transition-duration:' + t(0.8) + (c.reveal === 'flou' ? ';filter:blur(10px)' : '') + (c.reveal === 'aucun' ? ';opacity:1' : '') + '}.js .rv.in{filter:none}';

    // cartes
    if (c.cardStyle === 'verre') css += '.card{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}';
    if (c.cardStyle === 'ligne') css += '.card{background:none;border:0;border-top:1px solid var(--line);border-radius:0;padding:20px 0}.card .thumb{margin:0 0 14px;border-radius:0}';
    if (c.border === 'aucune' && c.cardStyle !== 'ligne') css += '.card{border-color:transparent}';
    if (c.border === 'lumineuse' && c.cardStyle !== 'ligne') css += '.card{border:1px solid transparent;background:linear-gradient(var(--bg2),var(--bg2)) padding-box,conic-gradient(from var(--a,0deg),var(--accent),var(--accent2),transparent 40%,var(--accent)) border-box;animation:rot ' + t(6) + ' linear infinite}@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}@keyframes rot{to{--a:360deg}}';
    if (c.hover === 'aucun') css += '.card:hover{transform:none}';
    if (c.hover === 'bascule') css += '.card{transform-origin:top center}.card:hover{transform:perspective(700px) rotateX(6deg) translateY(-4px);box-shadow:0 18px 30px -20px rgba(0,0,0,.5)}';
    if (c.hover === 'lueur') css += '.card{overflow:hidden}.card:hover{transform:none;box-shadow:0 0 0 1px var(--accent),0 0 34px -6px var(--accent)}';
    if (c.hover === 'incline') css += '.card{overflow:hidden}.card::before{content:"";position:absolute;inset:0;background:radial-gradient(300px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--accent) 22%,transparent),transparent 60%);opacity:0;transition:opacity .3s;pointer-events:none}.card:hover::before{opacity:1}';

    // compétences
    if (c.skills === 'bandeau') css += '.chips{display:none}.marquee{display:block}.marquee .track{animation-duration:' + t(28) + '}.marquee .chip{border:0;background:none;font-family:var(--display);font-size:clamp(1.5rem,4vw,2.4rem);font-weight:800;padding:0}.marquee .chip::after{content:" ✦";color:var(--accent);margin-left:12px}';
    if (c.skills === 'galets') css += '.chip{background:var(--bg2);border-color:transparent;border-radius:999px 999px 999px 4px}.chips .chip{animation:pop ' + t(0.7) + ' cubic-bezier(.3,1.6,.5,1) both}@keyframes pop{from{opacity:0;transform:scale(.4)}}';

    // titres de section
    if (c.titleFx === 'trait') css += '.section-title::after{content:"";position:absolute;left:0;bottom:-6px;height:3px;width:100%;background:linear-gradient(90deg,var(--accent),var(--accent2));border-radius:3px;transform:scaleX(0);transform-origin:left;transition:transform ' + t(0.9) + ' .2s}.section-title.in::after{transform:none}';
    if (c.titleFx === 'vague') css += '.section-title .wave{display:block;width:120px;height:14px;margin-top:6px}.section-title .wave path{stroke:var(--accent2);stroke-width:3;fill:none;stroke-linecap:round;stroke-dasharray:160;stroke-dashoffset:160;transition:stroke-dashoffset ' + t(1.4) + ' .2s}.section-title.in .wave path{stroke-dashoffset:0}';
    if (c.titleFx === 'terminal') css += '.section-title{font-family:var(--mono);text-transform:uppercase;letter-spacing:.08em;font-size:1.4rem}.section-title::before{content:"> ";color:var(--accent2)}';

    if (c.cursor === 'cercle') { top += '<div class="cursor" aria-hidden="true"></div>'; css += '.cursor{position:fixed;left:-20px;top:-20px;width:40px;height:40px;border-radius:50%;background:#fff;mix-blend-mode:difference;pointer-events:none;z-index:50;opacity:0;transition:width .25s,height .25s,left .25s,top .25s}.cursor.big{width:80px;height:80px;left:-40px;top:-40px}'; }

    return { css: css, top: top, tilt: c.hover === 'incline', fonts: CUSTOM_FONT_URL, wave: c.titleFx === 'vague', options: c };
  }


  /* ====================== mode Design : réglages par élément, sections, décorations ======================
   * data.design = { timeline, el: { clé: { police, taille, couleur, …, anim } }, sections: [...], deco: [...] }
   * Comme pour « Mon style », tout est assaini : listes fermées, couleurs #rrggbb, nombres bornés,
   * textes échappés à l'affichage. Aucun CSS ni HTML saisi par l'utilisateur. */
  // [clé, libellé, sélecteur CSS, groupe, a du texte]
  var DESIGN_TARGETS = [
    ['kicker', 'Petite mention', '.hero .kicker', 'hero', true],
    ['name', 'Nom', '.hero .name', 'hero', true],
    ['title', 'Titre', '.hero .headline', 'hero', true],
    ['loc', 'Ville', '.hero .loc', 'hero', true],
    ['about', 'À propos', '.hero .about', 'hero', true],
    ['cta', 'Boutons', '.hero .cta', 'hero', true],
    ['photo', 'Photo', '.hero .photo-wrap', 'hero', false],
    ['sectionTitle', 'Titres de section', '.section-title', 'reveal', true],
    ['card', 'Cartes', '.card', 'reveal', true],
    ['chip', 'Compétences', '.chips', 'reveal', true]
  ];
  var ANIM_IN = [['aucune', 'Aucune'], ['fondu', 'Fondu'], ['monte', 'Monte'], ['descend', 'Descend'], ['gauche', 'Arrive de gauche'], ['droite', 'Arrive de droite'], ['zoom', 'Zoom'], ['rebond', 'Rebond'], ['rotation', 'Rotation'], ['flou', 'Flou'], ['lettres', 'Lettre par lettre (nom)']];
  var ANIM_LOOP = [['aucune', 'Aucun'], ['flotte', 'Flotte'], ['pulse', 'Pulse'], ['balance', 'Balance'], ['tourne', 'Tourne'], ['clignote', 'Clignote'], ['brille', 'Brille']];
  var EASES = { douce: ['Douce', 'cubic-bezier(.2,.7,.2,1)'], rebond: ['Rebond', 'cubic-bezier(.3,1.6,.5,1)'], elastique: ['Élastique', 'cubic-bezier(.68,-0.6,.32,1.6)'], lineaire: ['Linéaire', 'linear'] };
  var SECTION_DEFS = [['experience', 'Expérience'], ['education', 'Formation'], ['projects', 'Projets'], ['certificates', 'Certificats'], ['skills', 'Compétences'], ['languages', 'Langues'], ['engagement', 'Engagement'], ['contact', 'Contact']];
  var DECO_SHAPES = {
    cercle: ['Cercle', '<circle cx="50" cy="50" r="48"/>'],
    carre: ['Carré', '<rect x="4" y="4" width="92" height="92" rx="10"/>'],
    etoile: ['Étoile', '<path d="M50 3l13.5 30.5 33 3.3-24.8 22 7.3 32.5L50 74.6 21 91.3l7.3-32.5L3.5 36.8l33-3.3z"/>'],
    triangle: ['Triangle', '<path d="M50 5 96 92H4z"/>'],
    coeur: ['Cœur', '<path d="M50 90S6 62 6 32a22 22 0 0 1 44-6 22 22 0 0 1 44 6c0 30-44 58-44 58z"/>'],
    blob: ['Forme organique', '<path d="M78 18c14 12 18 34 10 52s-28 28-48 26S6 82 4 60 14 16 34 8s30-2 44 10z"/>'],
    anneau: ['Anneau', '<circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="12"/>'],
    vague: ['Vague', '<path d="M4 50c12-18 24-18 36 0s24 18 36 0 16-12 20-6" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>']
  };
  // Ligne de temps par défaut de l'en-tête : [délai, durée] en millisecondes.
  var DEFAULT_TIMELINE = { kicker: [0, 700], name: [150, 900], photo: [300, 1000], title: [600, 800], loc: [750, 700], about: [900, 800], cta: [1100, 700] };

  function clampNum(v, lo, hi, dflt) { v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v * 10) / 10)) : dflt; }
  function pick(v, allowed, dflt) { return allowed.indexOf(v) !== -1 ? v : dflt; }
  var ANIM_IN_KEYS = ANIM_IN.map(function (a) { return a[0]; }), ANIM_LOOP_KEYS = ANIM_LOOP.map(function (a) { return a[0]; });
  function hex(v) { return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : ''; }

  function sanitizeAnim(a) {
    a = a && typeof a === 'object' ? a : {};
    return {
      in: pick(a.in, ANIM_IN_KEYS, 'aucune'), delay: clampNum(a.delay, 0, 6000, 0), dur: clampNum(a.dur, 100, 5000, 800),
      ease: EASES[a.ease] ? a.ease : 'douce', loop: pick(a.loop, ANIM_LOOP_KEYS, 'aucune'), loopDur: clampNum(a.loopDur, 400, 12000, 3000),
      custom: a.custom === true // l'utilisateur a réglé cette animation lui-même
    };
  }
  function sanitizeDesign(d) {
    d = d && typeof d === 'object' ? d : {};
    var out = { timeline: d.timeline === true, el: {}, sections: [], deco: [] };
    var el = d.el && typeof d.el === 'object' ? d.el : {};
    DESIGN_TARGETS.forEach(function (t) {
      var e = el[t[0]]; if (!e || typeof e !== 'object') return;
      out.el[t[0]] = {
        font: CUSTOM_FONTS[e.font] ? e.font : '', size: clampNum(e.size, 0, 600, 0), color: hex(e.color),
        weight: pick(Number(e.weight), [0, 300, 400, 500, 600, 700, 800, 900], 0), align: pick(e.align, ['', 'left', 'center', 'right'], ''),
        upper: e.upper === true, italic: e.italic === true, spacing: clampNum(e.spacing, -10, 40, 0), anim: sanitizeAnim(e.anim)
      };
    });
    var given = Array.isArray(d.sections) ? d.sections : [], seen = {};
    given.forEach(function (s) {
      if (!s || typeof s !== 'object') return;
      var def = SECTION_DEFS.filter(function (x) { return x[0] === s.id; })[0];
      if (!def || seen[def[0]]) return; seen[def[0]] = 1;
      out.sections.push({ id: def[0], hidden: s.hidden === true, title: String(s.title || '').slice(0, 40) });
    });
    SECTION_DEFS.forEach(function (x) { if (!seen[x[0]]) out.sections.push({ id: x[0], hidden: false, title: '' }); });
    (Array.isArray(d.deco) ? d.deco : []).slice(0, 24).forEach(function (x, i) {
      if (!x || typeof x !== 'object') return;
      out.deco.push({
        id: /^[a-z0-9]{1,12}$/.test(x.id) ? x.id : 'd' + i, kind: x.kind === 'forme' ? 'forme' : 'texte',
        text: String(x.text || '').slice(0, 40), shape: DECO_SHAPES[x.shape] ? x.shape : 'cercle', color: hex(x.color) || '#f2b45a',
        font: CUSTOM_FONTS[x.font] ? x.font : '', size: clampNum(x.size, 8, 500, 60), x: clampNum(x.x, -10, 110, 50), y: clampNum(x.y, -10, 110, 50),
        rot: clampNum(x.rot, -180, 180, 0), opacity: clampNum(x.opacity, 0.05, 1, 1), layer: x.layer === 'derriere' ? 'derriere' : 'devant', anim: sanitizeAnim(x.anim)
      });
    });
    return out;
  }

  var FX_KEYFRAMES =
    '@keyframes fx-fondu{from{opacity:0}}@keyframes fx-monte{from{opacity:0;transform:translateY(40px)}}@keyframes fx-descend{from{opacity:0;transform:translateY(-40px)}}' +
    '@keyframes fx-gauche{from{opacity:0;transform:translateX(-70px)}}@keyframes fx-droite{from{opacity:0;transform:translateX(70px)}}@keyframes fx-zoom{from{opacity:0;transform:scale(.55)}}' +
    '@keyframes fx-rebond{0%{opacity:0;transform:scale(.3)}60%{opacity:1;transform:scale(1.08)}}@keyframes fx-rotation{from{opacity:0;transform:rotate(-25deg) scale(.7)}}' +
    '@keyframes fx-flou{from{opacity:0;filter:blur(14px)}}@keyframes fx-lettres{from{transform:translateY(110%)}}' +
    // les boucles utilisent translate / scale / rotate séparés pour ne pas écraser l'entrée (transform)
    '@keyframes fx-flotte{50%{translate:0 -12px}}@keyframes fx-pulse{50%{scale:1.07}}@keyframes fx-balance{25%{rotate:-5deg}75%{rotate:5deg}}' +
    '@keyframes fx-tourne{to{rotate:360deg}}@keyframes fx-clignote{50%{opacity:.35}}@keyframes fx-brille{50%{filter:drop-shadow(0 0 16px var(--accent))}}';

  function animCss(a) {
    var parts = [];
    if (a.in !== 'aucune' && a.in !== 'lettres') parts.push('fx-' + a.in + ' ' + a.dur + 'ms ' + EASES[a.ease][1] + ' ' + a.delay + 'ms both');
    if (a.loop !== 'aucune') parts.push('fx-' + a.loop + ' ' + a.loopDur + 'ms ' + (a.loop === 'tourne' ? 'linear' : 'ease-in-out') + ' ' + (a.delay + (a.in === 'aucune' ? 0 : a.dur)) + 'ms infinite');
    return parts.length ? 'animation:' + parts.join(',') + ';' : 'animation:none;';
  }
  function sizeCss(px) { return 'font-size:clamp(' + Math.max(11, Math.round(px * 0.45)) + 'px,' + (px / 12).toFixed(2) + 'vw,' + px + 'px);'; }

  function decoHtml(x) {
    var inner = x.kind === 'forme'
      ? '<svg viewBox="0 0 100 100" width="' + x.size + '" height="' + x.size + '" style="fill:' + x.color + ';color:' + x.color + ';display:block">' + DECO_SHAPES[x.shape][1] + '</svg>'
      : '<span style="font-size:' + x.size + 'px;color:' + x.color + ';white-space:nowrap;line-height:1;font-weight:800' + (x.font ? ';font-family:' + CUSTOM_FONTS[x.font] : '') + '">' + esc(x.text || 'Texte') + '</span>';
    return '<div class="deco" data-deco="' + x.id + '" data-ed="deco:' + x.id + '" style="left:' + x.x + '%;top:' + x.y + '%;z-index:' + (x.layer === 'derriere' ? -1 : 6) + '">' +
      '<div class="deco-in" style="transform:translate(-50%,-50%) rotate(' + x.rot + 'deg);opacity:' + x.opacity + '">' + inner + '</div></div>';
  }

  function buildDesign(raw) {
    var d = sanitizeDesign(raw), css = '.hero{position:relative;isolation:isolate}.deco{position:absolute;width:0;height:0;pointer-events:none}.deco-in{position:absolute;left:0;top:0}' + FX_KEYFRAMES;
    var heroAnim = d.timeline || DESIGN_TARGETS.some(function (t) { return t[3] === 'hero' && d.el[t[0]] && d.el[t[0]].anim.in !== 'aucune'; });
    if (heroAnim) css += 'body .hero-top,body .hero-body,body .photo-wrap{animation:none}';
    DESIGN_TARGETS.forEach(function (t) {
      var key = t[0], sel = 'body ' + t[2], e = d.el[key];
      // En mode « ligne de temps », un élément sans animation réglée prend l'entrée par défaut.
      var dflt = d.timeline && DEFAULT_TIMELINE[key] ? sanitizeAnim({ in: key === 'name' ? 'lettres' : 'monte', delay: DEFAULT_TIMELINE[key][0], dur: DEFAULT_TIMELINE[key][1] }) : null;
      if (!e && dflt) e = { anim: dflt };
      else if (e && dflt && !e.anim.custom && e.anim.in === 'aucune' && e.anim.loop === 'aucune') e = Object.assign({}, e, { anim: dflt });
      if (!e) return;
      // typographie
      var txtSel = key === 'card' ? sel + ',' + sel + ' h3' : key === 'cta' ? sel + ' .btn' : key === 'chip' ? sel + ' .chip,body .marquee .chip' : sel;
      var ty = '';
      if (e.font) ty += 'font-family:' + CUSTOM_FONTS[e.font] + ';';
      if (e.size) ty += key === 'photo' ? '' : sizeCss(Math.min(e.size, 220));
      if (e.color) ty += 'color:' + e.color + ';';
      if (e.weight) ty += 'font-weight:' + e.weight + ';';
      if (e.align) ty += 'text-align:' + e.align + ';';
      if (e.upper) ty += 'text-transform:uppercase;';
      if (e.italic) ty += 'font-style:italic;';
      if (e.spacing) ty += 'letter-spacing:' + (e.spacing / 100) + 'em;';
      if (ty) css += txtSel + '{' + ty + '}';
      if (key === 'name' && e.color) css += sel + ' .first,' + sel + ' .ch{color:' + e.color + ';text-shadow:none}';
      if (key === 'name' && e.font) css += sel + ' .first{font-family:inherit}';
      if (key === 'cta' && e.align) css += sel + '{justify-content:' + { left: 'flex-start', center: 'center', right: 'flex-end' }[e.align] + '}';
      if (key === 'photo' && e.size) css += sel + '{max-width:min(' + e.size + 'px,100%)}';
      // animation
      var a = e.anim;
      if (a.in === 'aucune' && a.loop === 'aucune') return;
      if (t[3] === 'hero') {
        if (key === 'name') {
          css += sel + ' .ch{animation:none}';
          if (a.in === 'lettres') css += sel + ' .wd{overflow:hidden;padding-bottom:.06em}' + sel + ' .ch{animation:fx-lettres ' + a.dur + 'ms ' + EASES[a.ease][1] + ' calc(' + a.delay + 'ms + var(--i) * 45ms) both}';
        }
        css += sel + '{' + animCss(a) + '}';
      } else {
        css += '.js ' + t[2] + '.rv{transition:none;transform:none;filter:none}.js ' + t[2] + '.rv:not(.in){opacity:0}';
        if (a.in !== 'aucune' && a.in !== 'lettres') css += '.js ' + t[2] + '.rv.in{animation:fx-' + a.in + ' ' + a.dur + 'ms ' + EASES[a.ease][1] + ' calc(var(--d,0) * 90ms + ' + a.delay + 'ms) both}';
        if (a.loop !== 'aucune') css += '.js ' + t[2] + '.rv.in' + (key === 'chip' ? ' .chip' : '') + '{animation:' + (a.in !== 'aucune' && a.in !== 'lettres' && key !== 'chip' ? 'fx-' + a.in + ' ' + a.dur + 'ms ' + EASES[a.ease][1] + ' both,' : '') + 'fx-' + a.loop + ' ' + a.loopDur + 'ms ease-in-out ' + a.dur + 'ms infinite}';
      }
    });
    d.deco.forEach(function (x) { css += '[data-deco="' + x.id + '"]{' + animCss(x.anim) + '}'; });
    return { css: css, design: d, deco: d.deco.map(decoHtml).join('') };
  }

  function body(d, styleId, opts) {
    opts = opts || {};
    var name = String(d.name || '').trim() || 'Votre nom';
    var photo = safeImg(d.photo);
    var links = list(d.links).map(function (l) {
      var o = linkOpen(l.url, 'btn'); return o ? o + esc(l.label || l.url) + '</a>' : '';
    }).join('');
    var email = String(d.email || '').trim(), phone = String(d.phone || '').trim();
    var cta = (email ? '<a class="btn primary" href="mailto:' + esc(email) + '">Me contacter</a>' : '') + links;
    var title = String(d.title || '');

    var design = opts.design || sanitizeDesign(null);
    function section(id, t, inner) {
      var s = design.sections.filter(function (x) { return x.id === id; })[0] || {};
      if (!inner || s.hidden) return '';
      return '<section data-sec="' + id + '"><h2 class="section-title rv" data-ed="sectionTitle"><span>' + esc(String(s.title || '').trim() || t) + '</span>' + (styleId === 'nature' || opts.wave ? WAVE : '') + '</h2>' + inner + '</section>';
    }
    function cards(arr, fn) { return arr.map(function (x, i) { return fn(x).replace(/^<(a|div) class="card/, '<$1 data-ed="card" style="--d:' + (i % 4) + '" class="rv card'); }).join(''); }

    var hero =
      (styleId === 'editorial' ? '<div class="masthead"><span>N° 01</span><span>' + esc(d.kicker || 'Portfolio') + '</span><span>' + new Date().getFullYear() + '</span></div>' : '') +
      '<header class="hero">' + (opts.decoHtml || '') + '<div class="hero-top">' +
      (d.kicker && styleId !== 'editorial' ? '<div class="kicker" data-ed="kicker">' + esc(d.kicker) + '</div>' : '') +
      '<h1 class="name" data-ed="name" data-text="' + esc(name) + '">' + nameHtml(name) + '</h1></div>' +
      '<div class="hero-body">' +
      (title ? '<div class="headline" data-ed="title"><span class="typed" style="--n:' + Array.from(title).length + '">' + esc(title) + '</span></div>' : '') +
      (d.location ? '<div class="loc" data-ed="loc">' + esc(d.location) + '</div>' : '') +
      (d.about ? '<p class="about" data-ed="about">' + esc(d.about) + '</p>' : '') +
      (cta ? '<div class="cta" data-ed="cta">' + cta + '</div>' : '') +
      '</div><div class="photo-wrap" data-ed="photo"><i class="orbit" aria-hidden="true"><b></b></i>' +
      (photo ? '<img class="photo" src="' + esc(photo) + '" alt="' + esc(name) + '">' : '<div class="photo placeholder" aria-hidden="true">' + esc(initials(name)) + '</div>') +
      '</div></header>';

    var exp = cards(list(d.experience), function (e) {
      return '<div class="card"><h3>' + esc(e.title) + '</h3>' + (e.org ? '<div class="meta">' + esc(e.org) + '</div>' : '') +
        (e.period ? '<span class="when">' + esc(e.period) + '</span>' : '') + (e.details ? '<p>' + esc(e.details) + '</p>' : '') + '</div>';
    });
    var edu = cards(list(d.education), function (e) {
      return '<div class="card"><h3>' + esc(e.title) + '</h3>' + (e.org ? '<div class="meta">' + esc(e.org) + '</div>' : '') +
        (e.period ? '<span class="when">' + esc(e.period) + '</span>' : '') + '</div>';
    });
    var projects = cards(list(d.projects), function (p) {
      var img = safeImg(p.image), o = linkOpen(p.url, 'card');
      var inner = (img ? '<div class="thumb"><img src="' + esc(img) + '" alt="" loading="lazy"></div>' : '') +
        (p.kind ? '<span class="kicker">' + esc(p.kind) + '</span>' : '') + '<h3>' + esc(p.title) + '</h3>' +
        (p.description ? '<p>' + esc(p.description) + '</p>' : '') + (o ? '<span class="go">Voir le projet ↗</span>' : '');
      return o ? o + inner + '</a>' : '<div class="card">' + inner + '</div>';
    });
    var certs = cards(list(d.certificates), function (c) {
      var o = linkOpen(c.url, 'card');
      var inner = '<h3>' + esc(c.title) + '</h3>' + (c.org ? '<div class="meta">' + esc(c.org) + '</div>' : '') +
        (c.year ? '<span class="when">' + esc(c.year) + '</span>' : '') + (o ? '<span class="go">Voir le certificat ↗</span>' : '');
      return o ? o + inner + '</a>' : '<div class="card">' + inner + '</div>';
    });
    var skillList = list(d.skills);
    var chips = skillList.map(function (s, i) { return '<span class="chip" style="animation-delay:' + (i * 60) + 'ms">' + esc(s) + '</span>'; }).join('');
    var marq = skillList.map(function (s) { return '<span class="chip">' + esc(s) + '</span>'; }).join('');
    var skills = chips ? '<div class="chips rv" data-ed="chip">' + chips + '</div><div class="marquee rv" aria-hidden="true"><div class="track">' + marq + marq + marq + marq + '</div></div>' : '';
    var langs = cards(list(d.languages), function (l) {
      return '<div class="card"><h3>' + esc(l.name) + '</h3>' + (l.level ? '<span class="when">' + esc(l.level) + '</span>' : '') + '</div>';
    });
    var eng = cards(list(d.engagement), function (e) {
      return '<div class="card"><h3>' + esc(e.role) + '</h3>' + (e.org ? '<div class="meta">' + esc(e.org) + '</div>' : '') + '</div>';
    });

    var contact = '';
    if (email || phone || links) {
      contact = '<div class="contact-list rv">' +
        (email ? '<a class="btn primary" href="mailto:' + esc(email) + '">' + esc(email) + '</a>' : '') +
        (phone ? '<a class="btn" href="tel:' + esc(phone.replace(/[^\d+]/g, '')) + '">' + esc(phone) + '</a>' : '') + links + '</div>';
    }

    var inner = {
      experience: exp ? '<div class="grid">' + exp + '</div>' : '', education: edu ? '<div class="grid">' + edu + '</div>' : '',
      projects: projects ? '<div class="grid">' + projects + '</div>' : '', certificates: certs ? '<div class="grid">' + certs + '</div>' : '',
      skills: skills, languages: langs ? '<div class="langs">' + langs + '</div>' : '', engagement: eng ? '<div class="grid">' + eng + '</div>' : '', contact: contact
    };
    var labels = {}; SECTION_DEFS.forEach(function (x) { labels[x[0]] = x[1]; });
    return '<main class="wrap">' + hero +
      design.sections.map(function (s) { return section(s.id, labels[s.id], inner[s.id]); }).join('') +
      '</main><footer>© ' + esc(name) + ' · Portfolio créé avec <a href="' + esc(root.FOLIO_HOME || 'https://suzune22.github.io/portfolioall/') + '" target="_blank" rel="noopener">Folio.ci</a></footer>';
  }

  function html(data, styleId) {
    var d = data || {};
    var st;
    if (styleId === 'custom') st = buildCustom(d.custom);
    else { if (!STYLES[styleId]) styleId = 'nuit'; st = STYLES[styleId]; }
    var dz = buildDesign(d.design);
    var title = (String(d.name || '').trim() || 'Portfolio') + (d.title ? ' — ' + d.title : '');
    var desc = String(d.about || d.title || '').slice(0, 160);
    return '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
      '<title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '">' +
      '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '">' +
      (/^https:/.test(safeImg(d.photo)) ? '<meta property="og:image" content="' + esc(d.photo) + '">' : '') +
      '<link rel="stylesheet" href="' + FONTS + '">' + (st.fonts ? '<link rel="stylesheet" href="' + st.fonts + '">' : '') +
      '<script>document.documentElement.classList.add("js")<\/script>' +
      '<style>' + BASE_CSS + st.css + dz.css + '</style></head><body' + (st.tilt ? ' data-tilt="1"' : '') + '>' +
      (st.top || '') + body(d, styleId, { wave: st.wave, design: dz.design, decoHtml: dz.deco }) + COMMON_JS + '</body></html>';
  }

  root.FolioRender = {
    html: html, STYLES: STYLES, STYLE_IDS: STYLE_IDS, esc: esc, safeUrl: safeUrl, safeImg: safeImg,
    DESIGN: { targets: DESIGN_TARGETS, animIn: ANIM_IN, animLoop: ANIM_LOOP, eases: EASES, sections: SECTION_DEFS, shapes: DECO_SHAPES, timeline: DEFAULT_TIMELINE, sanitize: sanitizeDesign, fonts: Object.keys(CUSTOM_FONTS) },
    CUSTOM: { options: CUSTOM_OPTIONS, colors: CUSTOM_COLORS, fonts: Object.keys(CUSTOM_FONTS), sanitize: sanitizeCustom, preset: presetCustom, presets: Object.keys(CUSTOM_PRESETS) }
  };
})(typeof window !== 'undefined' ? window : globalThis);
