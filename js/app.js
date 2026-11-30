/* Folio.ci — éditeur de portfolio. */
(function () {
  'use strict';
  var S = window.FolioStore, R = window.FolioRender, cfg = window.FOLIO_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var PUBLIC_BASE = location.origin + cfg.BASE_PATH;

  // Champs des listes répétables : [clé, libellé, type]
  var LISTS = {
    links:        { title: 'Liens (LinkedIn, GitHub, site…)', add: 'Ajouter un lien', fields: [['label', 'Nom du lien'], ['url', 'Adresse (https://…)']] },
    experience:   { title: 'Expérience', add: 'Ajouter une expérience', fields: [['title', 'Poste ou stage'], ['org', 'Entreprise ou organisme'], ['period', 'Période'], ['details', 'Ce que vous y avez fait', 'area']] },
    education:    { title: 'Formation', add: 'Ajouter une formation', fields: [['title', 'Diplôme'], ['org', 'Établissement'], ['period', 'Période']] },
    projects:     { title: 'Projets', add: 'Ajouter un projet', fields: [['title', 'Nom du projet'], ['kind', 'Type (outil, rapport, étude…)'], ['description', 'Description', 'area'], ['url', 'Lien vers le projet (facultatif)'], ['image', 'Image', 'image']] },
    certificates: { title: 'Certificats', add: 'Ajouter un certificat', fields: [['title', 'Intitulé'], ['org', 'Organisme'], ['year', 'Année'], ['url', 'Lien vers le certificat (facultatif)']] },
    languages:    { title: 'Langues', add: 'Ajouter une langue', fields: [['name', 'Langue'], ['level', 'Niveau']] },
    engagement:   { title: 'Engagement', add: 'Ajouter un engagement', fields: [['role', 'Rôle'], ['org', 'Association ou organisation']] }
  };
  var TEXT_KEYS = ['name', 'title', 'location', 'kicker', 'about', 'email', 'phone'];

  var rec = null;          // { slug, style, data, published }
  var dirty = false, saving = false, saveTimer = null, previewTimer = null;

  function blank() {
    var d = { name: '', title: '', location: '', kicker: '', about: '', photo: '', email: '', phone: '', skills: [] };
    Object.keys(LISTS).forEach(function (k) { d[k] = []; });
    return d;
  }
  function setMsg(el, text, kind) { el.textContent = text || ''; el.className = 'msg' + (kind ? ' ' + kind : ''); }

  /* ---------------- connexion ---------------- */
  var signupMode = false;
  function showAuth() { $('authView').hidden = false; $('editorView').hidden = true; $('logoutBtn').hidden = true; $('viewBtn').hidden = true; $('who').textContent = ''; }
  function setAuthTab(signup) {
    signupMode = signup;
    $('tabLogin').setAttribute('aria-selected', !signup); $('tabSignup').setAttribute('aria-selected', signup);
    $('authSubmit').textContent = signup ? 'Créer mon compte' : 'Se connecter';
    $('authPw').autocomplete = signup ? 'new-password' : 'current-password';
    $('forgotBtn').hidden = signup; setMsg($('authMsg'), '');
  }
  $('tabLogin').onclick = function () { setAuthTab(false); };
  $('tabSignup').onclick = function () { setAuthTab(true); };
  $('authForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('authEmail').value.trim(), pw = $('authPw').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg($('authMsg'), 'Saisissez une adresse e-mail valide.', 'err');
    if (pw.length < 8) return setMsg($('authMsg'), 'Le mot de passe doit faire au moins 8 caractères.', 'err');
    $('authSubmit').disabled = true; setMsg($('authMsg'), signupMode ? 'Création du compte…' : 'Connexion…');
    (signupMode ? S.signUp(email, pw) : S.signIn(email, pw)).then(function (res) {
      if (signupMode && !(res && res.session)) setMsg($('authMsg'), 'Compte créé. Ouvrez l’e-mail de confirmation que nous venons d’envoyer, puis revenez vous connecter.', 'ok');
      else start();
    }).catch(function (err) {
      var m = /invalid login/i.test(err.message) ? 'E-mail ou mot de passe incorrect.' : /already registered/i.test(err.message) ? 'Un compte existe déjà avec cet e-mail. Connectez-vous.' : err.message;
      setMsg($('authMsg'), m, 'err');
    }).then(function () { $('authSubmit').disabled = false; });
  });
  $('forgotBtn').onclick = function () {
    var email = $('authEmail').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg($('authMsg'), 'Saisissez d’abord votre e-mail ci-dessus.', 'err');
    S.resetPassword(email).then(function () { setMsg($('authMsg'), 'Si un compte existe, un e-mail de réinitialisation vient d’être envoyé.', 'ok'); })
      .catch(function (err) { setMsg($('authMsg'), err.message, 'err'); });
  };
  $('logoutBtn').onclick = function () { S.signOut().then(function () { location.reload(); }); };

  /* ---------------- éditeur ---------------- */
  function buildStyles() {
    $('styleList').innerHTML = R.STYLE_IDS.map(function (id) {
      var st = R.STYLES[id];
      return '<button type="button" class="style-card" role="radio" data-style="' + id + '" aria-checked="false">' +
        '<span class="sw">' + st.swatch.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' +
        '<b>' + R.esc(st.name) + '</b><small>' + R.esc(st.desc) + '</small></button>';
    }).join('') +
      '<button type="button" class="style-card custom" role="radio" data-style="custom" aria-checked="false">' +
      '<span class="sw" id="customSwatch"></span><b>✦ Mon style</b><small>Composez vos couleurs, polices et animations.</small></button>';
    $('styleList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-style]'); if (!b) return;
      var id = b.getAttribute('data-style');
      // Premier passage sur « Mon style » : on part du style choisi juste avant.
      if (id === 'custom' && !rec.data.custom) rec.data.custom = R.CUSTOM.preset(R.CUSTOM.presets.indexOf(rec.style) !== -1 ? rec.style : 'nuit');
      rec.style = id; syncStyles(); changed();
    });
    buildStudio();
  }
  function syncStyles() {
    document.querySelectorAll('.style-card').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-style') === rec.style); });
    $('studio').hidden = rec.style !== 'custom';
    if (rec.style === 'custom') syncStudio();
    var c = R.CUSTOM.sanitize(rec.data.custom);
    $('customSwatch').innerHTML = rec.data.custom ? [c.bg, c.bg2, c.accent, c.accent2].map(function (x) { return '<i style="background:' + x + '"></i>'; }).join('')
      : '<i class="rainbow"></i>';
  }

  /* ---------------- Studio de style ---------------- */
  function buildStudio() {
    var C = R.CUSTOM, h = '';
    h += '<div class="studio-head"><b>Studio de style</b><label class="mini">Partir de <select id="st-preset"><option value="">choisir…</option>' +
      C.presets.map(function (p) { return '<option value="' + p + '">' + R.esc(R.STYLES[p].name) + '</option>'; }).join('') + '</select></label></div>';
    h += '<fieldset><legend>Couleurs</legend><div class="colors">' + C.colors.map(function (k) {
      return '<label class="color"><input type="color" id="st-' + k[0] + '" data-c="' + k[0] + '" /><span>' + R.esc(k[1]) + '</span></label>';
    }).join('') + '</div></fieldset>';
    var fontOpts = C.fonts.map(function (f) { return '<option value="' + R.esc(f) + '" style="font-family:\'' + R.esc(f) + '\'">' + R.esc(f) + '</option>'; }).join('');
    h += '<fieldset><legend>Polices et formes</legend><div class="opts">' +
      '<label class="field"><span>Titres</span><select id="st-fontTitle" data-o="fontTitle">' + fontOpts + '</select></label>' +
      '<label class="field"><span>Texte</span><select id="st-fontText" data-o="fontText">' + fontOpts + '</select></label>' +
      '<label class="field"><span>Arrondi des coins : <output id="st-radius-out"></output></span><input type="range" id="st-radius" data-o="radius" min="0" max="28" step="1" /></label>' +
      '</div></fieldset>';
    var groups = [['Mise en page', ['layout', 'upper', 'photoShape']], ['Animations', ['bgFx', 'nameFx', 'typing', 'photoFx', 'reveal', 'speed']], ['Cartes et détails', ['cardStyle', 'border', 'hover', 'skills', 'titleFx', 'cursor']]];
    groups.forEach(function (g) {
      h += '<fieldset><legend>' + g[0] + '</legend><div class="opts">' + g[1].map(function (key) {
        var o = C.options.filter(function (x) { return x[0] === key; })[0];
        return '<label class="field"><span>' + R.esc(o[1]) + '</span><select id="st-' + key + '" data-o="' + key + '">' +
          o[2].map(function (ch) { return '<option value="' + ch[0] + '">' + R.esc(ch[1]) + '</option>'; }).join('') + '</select></label>';
      }).join('') + '</div></fieldset>';
    });
    h += '<div class="studio-foot"><button type="button" class="btn ghost small" id="st-random">🎲 Style au hasard</button></div>';
    $('studio').innerHTML = h;

    $('studio').addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-c') || e.target.getAttribute('data-o'); if (!k || !rec.data.custom) return;
      rec.data.custom[k] = k === 'radius' ? +e.target.value : e.target.value;
      if (k === 'radius') $('st-radius-out').textContent = e.target.value + ' px';
      if (e.target.getAttribute('data-c')) syncStyles();
      changed();
    });
    $('st-preset').addEventListener('change', function (e) {
      if (!e.target.value) return;
      rec.data.custom = R.CUSTOM.preset(e.target.value); e.target.value = ''; syncStyles(); changed();
    });
    $('st-random').onclick = function () {
      var c = {}, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
      R.CUSTOM.options.forEach(function (o) { c[o[0]] = pick(o[2])[0]; });
      var dark = Math.random() < 0.5, hue = Math.floor(Math.random() * 360);
      var hsl = function (h, s, l) { s /= 100; l /= 100; var f = function (n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
      c.bg = dark ? hsl(hue, 45, 8) : hsl(hue, 30, 95); c.bg2 = dark ? hsl(hue, 45, 16) : hsl(hue, 25, 88);
      c.ink = dark ? hsl(hue, 20, 94) : hsl(hue, 30, 12); c.accent = hsl((hue + 180) % 360, 80, dark ? 62 : 45); c.accent2 = hsl((hue + 40) % 360, 85, dark ? 64 : 48);
      c.fontTitle = pick(R.CUSTOM.fonts); c.fontText = pick(['Inter', 'Plus Jakarta Sans', 'Nunito', 'Source Serif 4', 'Poppins', 'Sora']);
      c.radius = pick([0, 6, 12, 18, 24]); c.reveal = pick(['monte', 'zoom', 'glisse', 'flou']);
      rec.data.custom = R.CUSTOM.sanitize(c); syncStyles(); changed();
    };
  }
  function syncStudio() {
    var c = rec.data.custom = R.CUSTOM.sanitize(rec.data.custom);
    R.CUSTOM.colors.forEach(function (k) { $('st-' + k[0]).value = c[k[0]]; });
    R.CUSTOM.options.forEach(function (o) { $('st-' + o[0]).value = c[o[0]]; });
    $('st-fontTitle').value = c.fontTitle; $('st-fontText').value = c.fontText;
    $('st-radius').value = c.radius; $('st-radius-out').textContent = c.radius + ' px';
  }

  function listHtml(key) {
    var L = LISTS[key], items = rec.data[key] || [];
    return '<div class="list-head"><h3>' + R.esc(L.title) + '</h3></div>' +
      items.map(function (it, i) {
        return '<div class="item" data-i="' + i + '">' + L.fields.map(function (f) {
          var v = it[f[0]] || '', id = 'l-' + key + '-' + i + '-' + f[0];
          if (f[2] === 'area') return '<label class="field"><span>' + R.esc(f[1]) + '</span><textarea id="' + id + '" data-f="' + f[0] + '" rows="2" maxlength="600">' + R.esc(v) + '</textarea></label>';
          if (f[2] === 'image') return '<div class="field img-field"><span>' + R.esc(f[1]) + '</span>' + (v ? '<img src="' + R.esc(R.safeImg(v)) + '" alt="" />' : '') +
            '<label class="btn ghost small file">' + (v ? 'Changer' : 'Ajouter une image') + '<input type="file" accept="image/jpeg,image/png,image/webp" data-img="' + f[0] + '" /></label>' +
            (v ? '<button type="button" class="link" data-clear="' + f[0] + '">Retirer</button>' : '') + '</div>';
          return '<label class="field"><span>' + R.esc(f[1]) + '</span><input id="' + id + '" data-f="' + f[0] + '" maxlength="300" value="' + R.esc(v) + '" /></label>';
        }).join('') +
        '<div class="item-tools"><button type="button" data-act="up" aria-label="Monter">↑</button><button type="button" data-act="down" aria-label="Descendre">↓</button>' +
        '<button type="button" data-act="del" class="del">Supprimer</button></div></div>';
      }).join('') +
      '<button type="button" class="btn ghost small add" data-act="add">+ ' + R.esc(L.add) + '</button>';
  }
  function renderLists() {
    document.querySelectorAll('[data-list]').forEach(function (box) { box.innerHTML = listHtml(box.getAttribute('data-list')); });
  }
  function bindLists() {
    document.querySelectorAll('[data-list]').forEach(function (box) {
      var key = box.getAttribute('data-list');
      box.addEventListener('input', function (e) {
        var f = e.target.getAttribute('data-f'), item = e.target.closest('.item'); if (!f || !item) return;
        rec.data[key][+item.getAttribute('data-i')][f] = e.target.value; changed();
      });
      box.addEventListener('click', function (e) {
        var act = e.target.getAttribute('data-act'), clear = e.target.getAttribute('data-clear');
        var arr = rec.data[key], item = e.target.closest('.item'), i = item ? +item.getAttribute('data-i') : -1;
        if (act === 'add') { var o = {}; LISTS[key].fields.forEach(function (f) { o[f[0]] = ''; }); arr.push(o); }
        else if (act === 'del') arr.splice(i, 1);
        else if (act === 'up' && i > 0) arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
        else if (act === 'down' && i < arr.length - 1) arr.splice(i + 1, 0, arr.splice(i, 1)[0]);
        else if (clear) arr[i][clear] = '';
        else return;
        box.innerHTML = listHtml(key); changed();
        if (act === 'add') { var last = box.querySelector('.item:last-of-type input, .item:last-of-type textarea'); if (last) last.focus(); }
      });
      box.addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-img'); if (!k) return;
        var i = +e.target.closest('.item').getAttribute('data-i'), file = e.target.files[0]; if (!file) return;
        status('Envoi de l’image…');
        S.uploadPhoto(file).then(function (url) { rec.data[key][i][k] = url; box.innerHTML = listHtml(key); changed(); })
          .catch(function (err) { status(err.message, 'err'); });
      });
    });
  }

  function fillForm() {
    TEXT_KEYS.forEach(function (k) { $('f-' + k).value = rec.data[k] || ''; });
    $('f-skills').value = (rec.data.skills || []).join(', ');
    $('f-slug').value = rec.slug || '';
    $('f-published').checked = !!rec.published;
    renderLists(); syncStyles(); syncPhoto(); syncPublish();
  }
  TEXT_KEYS.forEach(function (k) {
    $('f-' + k).addEventListener('input', function (e) { rec.data[k] = e.target.value; changed(); });
  });
  $('f-skills').addEventListener('input', function (e) {
    rec.data.skills = e.target.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 40); changed();
  });

  function syncPhoto() {
    var url = R.safeImg(rec.data.photo);
    $('photoPrev').innerHTML = url ? '<img src="' + R.esc(url) + '" alt="Votre photo" />' : '<span>' + R.esc((rec.data.name || '?').charAt(0).toUpperCase()) + '</span>';
    $('photoRemove').hidden = !url;
  }
  $('photoInput').addEventListener('change', function (e) {
    var file = e.target.files[0]; if (!file) return;
    status('Envoi de la photo…');
    S.uploadPhoto(file).then(function (url) { rec.data.photo = url; syncPhoto(); changed(); })
      .catch(function (err) { status(err.message, 'err'); });
    e.target.value = '';
  });
  $('photoRemove').onclick = function () { rec.data.photo = ''; syncPhoto(); changed(); };

  /* ---------------- adresse et publication ---------------- */
  var slugTimer = null;
  $('slugPrefix').textContent = PUBLIC_BASE.replace(/^https?:\/\//, '');
  $('f-slug').addEventListener('input', function (e) {
    var v = S.slugify(e.target.value); if (v !== e.target.value) e.target.value = v;
    rec.slug = v; syncPublish(); clearTimeout(slugTimer);
    var p = S.slugProblem(v); if (p) return setMsg($('slugMsg'), p, 'err');
    setMsg($('slugMsg'), 'Vérification…');
    slugTimer = setTimeout(function () {
      S.slugAvailable(v).then(function (ok) {
        if (rec.slug !== v) return;
        setMsg($('slugMsg'), ok ? 'Adresse disponible.' : 'Cette adresse est déjà prise.', ok ? 'ok' : 'err');
        if (ok) changed();
      }).catch(function () { setMsg($('slugMsg'), 'Vérification impossible pour le moment.', 'err'); });
    }, 400);
  });
  $('f-published').addEventListener('change', function (e) { rec.published = e.target.checked; syncPublish(); changed(); });
  function syncPublish() {
    var url = PUBLIC_BASE + (rec.slug || '');
    $('viewBtn').href = url; $('viewBtn').hidden = !(rec.published && rec.slug && !S.slugProblem(rec.slug));
    $('publishBtn').textContent = rec.published ? 'Enregistrer et mettre à jour' : 'Publier ma page';
  }
  $('publishBtn').onclick = function () {
    var p = S.slugProblem(rec.slug || ''); if (p) { setMsg($('pubMsg'), p, 'err'); $('f-slug').focus(); return; }
    if (!String(rec.data.name || '').trim()) { setMsg($('pubMsg'), 'Indiquez au moins votre nom avant de publier.', 'err'); $('f-name').focus(); return; }
    rec.published = true; $('f-published').checked = true; syncPublish();
    save(true).then(function (ok) {
      if (!ok) return;
      var url = PUBLIC_BASE + rec.slug;
      $('pubMsg').className = 'msg ok';
      $('pubMsg').innerHTML = 'Votre page est en ligne : <a href="' + R.esc(url) + '" target="_blank" rel="noopener">' + R.esc(url.replace(/^https?:\/\//, '')) + '</a>' +
        (S.isDemo ? ' (mode démo : visible seulement dans ce navigateur)' : '');
    });
  };
  $('sampleBtn').onclick = function () {
    var hasContent = String(rec.data.name || rec.data.about || '').trim();
    if (hasContent && $('sampleBtn').getAttribute('data-confirm') !== '1') {
      $('sampleBtn').setAttribute('data-confirm', '1'); $('sampleBtn').textContent = 'Remplacer mon contenu ? Cliquer pour confirmer';
      setTimeout(function () { $('sampleBtn').removeAttribute('data-confirm'); $('sampleBtn').textContent = 'Remplir avec l’exemple'; }, 4000);
      return;
    }
    rec.data = Object.assign(blank(), JSON.parse(JSON.stringify(window.FOLIO_SAMPLE)));
    $('sampleBtn').removeAttribute('data-confirm'); $('sampleBtn').textContent = 'Remplir avec l’exemple';
    fillForm(); changed();
  };

  /* ---------------- enregistrement et aperçu ---------------- */
  function status(t, kind) { var el = $('saveState'); el.textContent = t || ''; el.className = 'save-state' + (kind ? ' ' + kind : ''); }
  /* Historique pour Annuler / Rétablir : un instantané par groupe de modifications rapprochées. */
  var past = [], future = [], histTimer = null, lastSnap = null;
  function snap() { return JSON.stringify({ style: rec.style, data: rec.data }); }
  function recordHistory() {
    clearTimeout(histTimer);
    histTimer = setTimeout(function () {
      var now = snap(); if (now === lastSnap) return;
      if (lastSnap) { past.push(lastSnap); if (past.length > 80) past.shift(); }
      lastSnap = now; future = []; syncUndo();
    }, 400);
  }
  function restore(json) {
    var v = JSON.parse(json); rec.style = v.style; rec.data = v.data; lastSnap = json;
    fillForm(); dirty = true; status('Modifications non enregistrées…'); preview();
    clearTimeout(saveTimer); saveTimer = setTimeout(function () { save(false); }, 1500);
    if (window.FolioDesign) window.FolioDesign.refresh(); syncUndo();
  }
  function undo() { clearTimeout(histTimer); var now = snap(); if (now !== lastSnap && lastSnap) { past.push(lastSnap); lastSnap = now; } if (!past.length) return; future.push(lastSnap); restore(past.pop()); }
  function redo() { if (!future.length) return; past.push(lastSnap); restore(future.pop()); }
  function syncUndo() { $('undoBtn').disabled = !past.length; $('redoBtn').disabled = !future.length; }
  $('undoBtn').onclick = undo; $('redoBtn').onclick = redo;
  addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || $('editorView').hidden) return;
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'color') return;
    e.preventDefault(); e.shiftKey ? redo() : undo();
  });

  function changed() {
    recordHistory();
    dirty = true; status('Modifications non enregistrées…');
    clearTimeout(previewTimer); previewTimer = setTimeout(preview, 250);
    clearTimeout(saveTimer); saveTimer = setTimeout(function () { save(false); }, 1500);
  }
  function save(explicit) {
    clearTimeout(saveTimer);
    if (S.slugProblem(rec.slug || '')) { status('Choisissez une adresse valide (étape 5) pour que vos modifications soient enregistrées.', 'warn'); return Promise.resolve(false); }
    if (saving) { saveTimer = setTimeout(function () { save(explicit); }, 600); return Promise.resolve(false); }
    saving = true; status('Enregistrement…');
    return S.saveMine({ slug: rec.slug, style: rec.style, data: rec.data, published: rec.published })
      .then(function () { dirty = false; status('Enregistré.', 'ok'); return true; })
      .catch(function (err) { status(err.message, 'err'); if (explicit) setMsg($('pubMsg'), err.message, 'err'); return false; })
      .then(function (ok) { saving = false; return ok; });
  }
  // L'aperçu est isolé (sandbox) : il signale sa position de défilement, et on la lui rend après chaque rechargement.
  var previewY = 0;
  addEventListener('message', function (e) {
    if (e.source === $('preview').contentWindow && e.data && typeof e.data.folioScroll === 'number') previewY = e.data.folioScroll;
  });
  function preview() {
    var keep = '<script>(function(){var y=' + Math.round(previewY) + ';if(y)addEventListener("load",function(){scrollTo(0,y)});' +
      'var t;addEventListener("scroll",function(){clearTimeout(t);t=setTimeout(function(){parent.postMessage({folioScroll:scrollY},"*")},120)})})()<\/script>';
    var extra = window.FolioDesign ? window.FolioDesign.previewScript() : '';
    $('preview').srcdoc = R.html(rec.data, rec.style).replace('</body>', keep + extra + '</body>');
  }
  // Accès pour le mode Design (js/design-editor.js).
  window.FolioEditor = {
    rec: function () { return rec; }, changed: changed, preview: preview, frame: function () { return $('preview'); },
    resetScroll: function () { previewY = 0; }
  };
  addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  $('pvDesk').onclick = function () { $('frameWrap').classList.remove('mobile'); $('pvDesk').setAttribute('aria-pressed', true); $('pvMob').setAttribute('aria-pressed', false); };
  $('pvMob').onclick = function () { $('frameWrap').classList.add('mobile'); $('pvMob').setAttribute('aria-pressed', true); $('pvDesk').setAttribute('aria-pressed', false); };

  /* ---------------- démarrage ---------------- */
  var started = false;
  function start() {
    S.session().then(function (session) {
      if (!session) { showAuth(); return; }
      if (started) return; started = true;
      $('authView').hidden = true; $('editorView').hidden = false;
      $('who').textContent = S.isDemo ? 'Mode démo' : session.user.email;
      $('logoutBtn').hidden = S.isDemo;
      return S.loadMine().then(function (r) {
        var wanted = new URLSearchParams(location.search).get('style');
        if (r) rec = { slug: r.slug, style: r.style, data: Object.assign(blank(), r.data || {}), published: !!r.published };
        else {
          var base = S.slugify(String(session.user.email || '').split('@')[0]);
          rec = { slug: S.slugProblem(base) ? '' : base, style: 'nuit', data: blank(), published: false };
        }
        if (wanted && R.STYLES[wanted] && !r) rec.style = wanted;
        fillForm(); preview(); lastSnap = snap(); syncUndo();
        if (window.FolioDesign) window.FolioDesign.refresh();
        if (!r) status('Commencez par votre nom et votre photo : l’aperçu se met à jour à droite.');
      });
    }).catch(function (err) { showAuth(); setMsg($('authMsg'), err.message, 'err'); });
  }

  $('demoBanner').hidden = !S.isDemo;
  buildStyles(); bindLists();
  S.onAuth(function (session) { if (session && !started) start(); });
  start();
})();
