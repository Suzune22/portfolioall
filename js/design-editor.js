/*
 * Folio.ci — mode Design de l'éditeur.
 * Sélection au clic dans l'aperçu, réglages par élément (typographie, animation), décorations
 * déplaçables à la souris, ligne de temps de l'en-tête, gestion des sections.
 * Toutes les valeurs passent ensuite par FolioRender.DESIGN.sanitize avant le rendu.
 */
(function () {
  'use strict';
  var E = window.FolioEditor, R = window.FolioRender, D = R.DESIGN, esc = R.esc;
  var $ = function (id) { return document.getElementById(id); };
  var mode = 'content', sel = 'name';
  var HERO = D.targets.filter(function (t) { return t[3] === 'hero'; });

  // On n'assainit qu'une fois par objet : les références gardées pendant un glisser restent valables.
  var cleanRef = null;
  function design() {
    var r = E.rec();
    if (r.data.design !== cleanRef || !cleanRef) { r.data.design = D.sanitize(r.data.design); cleanRef = r.data.design; }
    return r.data.design;
  }
  function target(key) { return D.targets.filter(function (t) { return t[0] === key; })[0]; }
  function deco(id) { return design().deco.filter(function (x) { return x.id === id; })[0]; }
  // Réglages de l'élément sélectionné. Un élément seulement consulté n'est pas enregistré :
  // il ne l'est qu'à la première modification (commit), pour ne rien écraser du style.
  var draft = {};
  function current(key) {
    key = key || sel;
    var d = design();
    if (key.indexOf('deco:') === 0) return deco(key.slice(5));
    if (d.el[key]) return d.el[key];
    if (!draft[key]) {
      var o = {}; o[key] = {};
      if (d.timeline && D.timeline[key]) o[key].anim = { in: key === 'name' ? 'lettres' : 'monte', delay: D.timeline[key][0], dur: D.timeline[key][1] };
      draft[key] = D.sanitize({ el: o }).el[key];
    }
    return draft[key];
  }
  function commit(key) {
    key = key || sel; var d = design();
    if (key.indexOf('deco:') !== 0 && !d.el[key] && draft[key]) { d.el[key] = draft[key]; delete draft[key]; }
  }
  function update() { E.changed(); }

  /* ---------------- bascule Contenu / Design ---------------- */
  function setMode(m) {
    mode = m;
    document.body.classList.toggle('mode-design', m === 'design');
    $('modeContent').setAttribute('aria-selected', m === 'content'); $('modeDesign').setAttribute('aria-selected', m === 'design');
    $('contentPanel').hidden = m === 'design'; $('designPanel').hidden = m !== 'design'; $('timeline').hidden = m !== 'design';
    if (m === 'design') { renderPanel(); renderTimeline(); }
    E.preview();
  }
  $('modeContent').onclick = function () { setMode('content'); };
  $('modeDesign').onclick = function () { setMode('design'); };

  /* ---------------- script injecté dans l'aperçu (mode Design seulement) ---------------- */
  function previewScript() {
    if (mode !== 'design') return '';
    return '<style>[data-ed]{cursor:pointer}[data-ed]:hover{outline:2px dashed rgba(240,120,0,.7);outline-offset:4px}' +
      '.folio-sel{outline:2px solid #f07800!important;outline-offset:4px}.deco{pointer-events:auto!important;cursor:move}.deco .deco-in{pointer-events:auto}</style>' +
      '<script>(function(){var sel=' + JSON.stringify(sel) + ';function mark(){[].forEach.call(document.querySelectorAll(".folio-sel"),function(e){e.classList.remove("folio-sel")});' +
      'var q=sel.indexOf("deco:")===0?"[data-deco=\\""+sel.slice(5)+"\\"] .deco-in":"[data-ed=\\""+sel+"\\"]";var e=document.querySelector(q);if(e)e.classList.add("folio-sel");}' +
      'addEventListener("load",mark);addEventListener("message",function(m){if(m.data&&typeof m.data.folioSel==="string"){sel=m.data.folioSel;mark();}});' +
      'document.addEventListener("click",function(e){var t=e.target.closest&&e.target.closest("[data-ed]");e.preventDefault();if(t&&!t.classList.contains("deco"))parent.postMessage({folioSelect:t.getAttribute("data-ed")},"*");},true);' +
      'var drag=null;document.addEventListener("pointerdown",function(e){var d=e.target.closest&&e.target.closest(".deco");if(!d)return;e.preventDefault();var h=d.closest(".hero").getBoundingClientRect();' +
      'drag={d:d,h:h,moved:false};d.setPointerCapture&&d.setPointerCapture(e.pointerId);parent.postMessage({folioSelect:d.getAttribute("data-ed")},"*");});' +
      'document.addEventListener("pointermove",function(e){if(!drag)return;drag.moved=true;var x=(e.clientX-drag.h.left)/drag.h.width*100,y=(e.clientY-drag.h.top)/drag.h.height*100;' +
      'x=Math.max(-10,Math.min(110,x));y=Math.max(-10,Math.min(110,y));drag.d.style.left=x+"%";drag.d.style.top=y+"%";drag.x=x;drag.y=y;});' +
      'document.addEventListener("pointerup",function(){if(drag&&drag.moved)parent.postMessage({folioMove:{id:drag.d.getAttribute("data-deco"),x:Math.round(drag.x*10)/10,y:Math.round(drag.y*10)/10}},"*");drag=null;});' +
      '})()<\/script>';
  }
  addEventListener('message', function (e) {
    if (e.source !== E.frame().contentWindow || !e.data) return;
    if (typeof e.data.folioSelect === 'string') select(e.data.folioSelect);
    if (e.data.folioMove) { var x = deco(e.data.folioMove.id); if (x) { x.x = e.data.folioMove.x; x.y = e.data.folioMove.y; renderPanel(); update(); } }
  });
  function select(key) {
    var ok = key.indexOf('deco:') === 0 ? !!deco(key.slice(5)) : !!target(key);
    if (!ok) return;
    sel = key; renderPanel(); renderTimeline();
    try { E.frame().contentWindow.postMessage({ folioSel: sel }, '*'); } catch (err) { /* aperçu pas encore prêt */ }
  }

  /* ---------------- panneau de propriétés ---------------- */
  function options(list, value) {
    return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  function range(prop, label, v, min, max, step, unit) {
    return '<label class="field"><span>' + label + ' : <output>' + v + (unit || '') + '</output></span><input type="range" data-prop="' + prop + '" data-unit="' + (unit || '') + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" /></label>';
  }
  function select_(prop, label, list, v) { return '<label class="field"><span>' + label + '</span><select data-prop="' + prop + '">' + options(list, v) + '</select></label>'; }
  function animFields(a, isName) {
    var ins = D.animIn.filter(function (x) { return x[0] !== 'lettres' || isName; });
    return '<fieldset><legend>Animation</legend><div class="opts">' +
      select_('anim.in', 'Entrée', ins, a.in) + select_('anim.ease', 'Accélération', Object.keys(D.eases).map(function (k) { return [k, D.eases[k][0]]; }), a.ease) +
      range('anim.delay', 'Délai', a.delay, 0, 4000, 50, ' ms') + range('anim.dur', 'Durée', a.dur, 100, 4000, 50, ' ms') +
      select_('anim.loop', 'Effet en boucle', D.animLoop, a.loop) + range('anim.loopDur', 'Durée d’une boucle', a.loopDur, 400, 12000, 100, ' ms') +
      '</div><button type="button" class="btn ghost small" data-act="replay">▶ Rejouer l’animation</button></fieldset>';
  }
  function renderPanel() {
    if (mode !== 'design') return;
    var d = design(), h = '';
    h += '<section class="step"><h2>Éléments</h2><p class="hint">Cliquez sur un élément ici ou directement dans l’aperçu.</p><div class="el-list">' +
      D.targets.map(function (t) { return '<button type="button" class="el-chip' + (sel === t[0] ? ' on' : '') + '" data-sel="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<h3 class="sub">Décorations</h3><div class="el-list">' + d.deco.map(function (x) {
        return '<button type="button" class="el-chip deco-chip' + (sel === 'deco:' + x.id ? ' on' : '') + '" data-sel="deco:' + x.id + '">' + (x.kind === 'forme' ? esc(D.shapes[x.shape][0]) : '« ' + esc(x.text || 'Texte') + ' »') + '</button>';
      }).join('') + '<button type="button" class="el-chip add" data-act="addText">+ Texte ou emoji</button><button type="button" class="el-chip add" data-act="addShape">+ Forme</button></div></section>';

    var c = current(), isDeco = sel.indexOf('deco:') === 0, t = target(sel);
    h += '<section class="step props"><h2>' + (isDeco ? 'Décoration' : esc(t[1])) + '</h2>';
    if (isDeco) {
      h += '<div class="opts">' + select_('kind', 'Type', [['texte', 'Texte ou emoji'], ['forme', 'Forme']], c.kind) +
        (c.kind === 'texte' ? '<label class="field"><span>Texte</span><input data-prop="text" maxlength="40" value="' + esc(c.text) + '" placeholder="Ex. ✨ ou Bienvenue" /></label>' + select_('font', 'Police', [['', 'Celle du style']].concat(D.fonts.map(function (f) { return [f, f]; })), c.font)
          : select_('shape', 'Forme', Object.keys(D.shapes).map(function (k) { return [k, D.shapes[k][0]]; }), c.shape)) +
        '<label class="field"><span>Couleur</span><input type="color" data-prop="color" value="' + c.color + '" /></label>' +
        select_('layer', 'Plan', [['devant', 'Devant le texte'], ['derriere', 'Derrière le texte']], c.layer) +
        range('size', 'Taille', c.size, 8, 400, 1, ' px') + range('rot', 'Rotation', c.rot, -180, 180, 1, '°') + range('opacity', 'Opacité', c.opacity, 0.05, 1, 0.05, '') +
        range('x', 'Position horizontale', c.x, -10, 110, 0.5, ' %') + range('y', 'Position verticale', c.y, -10, 110, 0.5, ' %') +
        '</div><p class="hint">Astuce : faites glisser la décoration directement dans l’aperçu.</p>' +
        animFields(c.anim, false) + '<button type="button" class="btn ghost small danger" data-act="delDeco">Supprimer cette décoration</button>';
    } else {
      if (t[4]) {
        h += '<fieldset><legend>Texte</legend><div class="opts">' +
          select_('font', 'Police', [['', 'Celle du style']].concat(D.fonts.map(function (f) { return [f, f]; })), c.font) +
          select_('weight', 'Graisse', [[0, 'Celle du style'], [300, 'Fine'], [400, 'Normale'], [600, 'Semi-grasse'], [700, 'Grasse'], [800, 'Très grasse'], [900, 'Noire']], c.weight) +
          range('size', 'Taille (0 = celle du style)', c.size, 0, 220, 1, ' px') + range('spacing', 'Espacement des lettres', c.spacing, -10, 40, 1, '') +
          '<label class="field"><span>Couleur</span><span class="color-row"><input type="color" data-prop="color" value="' + (c.color || '#888888') + '" /><button type="button" class="link" data-act="clearColor">' + (c.color ? 'Couleur du style' : 'Aucune couleur forcée') + '</button></span></label>' +
          select_('align', 'Alignement', [['', 'Celui du style'], ['left', 'À gauche'], ['center', 'Centré'], ['right', 'À droite']], c.align) +
          '</div><div class="toggles"><label><input type="checkbox" data-prop="upper"' + (c.upper ? ' checked' : '') + ' /> Majuscules</label>' +
          '<label><input type="checkbox" data-prop="italic"' + (c.italic ? ' checked' : '') + ' /> Italique</label></div></fieldset>';
      } else {
        h += '<fieldset><legend>Taille</legend><div class="opts">' + range('size', 'Largeur (0 = celle du style)', c.size, 0, 600, 5, ' px') + '</div></fieldset>';
      }
      h += animFields(c.anim, sel === 'name') + '<button type="button" class="link" data-act="resetEl">Revenir aux réglages du style pour cet élément</button>';
    }
    h += '</section>';

    h += '<section class="step"><h2>Sections</h2><p class="hint">Réordonnez, renommez ou masquez les sections de votre page.</p><ol class="sec-list">' +
      d.sections.map(function (s, i) {
        var def = D.sections.filter(function (x) { return x[0] === s.id; })[0];
        return '<li data-i="' + i + '"><span class="grip" aria-hidden="true">⋮⋮</span><input data-sec="title" value="' + esc(s.title) + '" placeholder="' + esc(def[1]) + '" maxlength="40" aria-label="Titre de la section ' + esc(def[1]) + '" />' +
          '<label class="vis"><input type="checkbox" data-sec="visible"' + (s.hidden ? '' : ' checked') + ' /> Visible</label>' +
          '<button type="button" data-sec="up" aria-label="Monter">↑</button><button type="button" data-sec="down" aria-label="Descendre">↓</button></li>';
      }).join('') + '</ol></section>';
    var panel = $('designPanel'), y = panel.scrollTop;
    panel.innerHTML = h; panel.scrollTop = y;
  }

  function setProp(obj, path, value) {
    var p = path.split('.'); if (p.length === 2) obj[p[0]][p[1]] = value; else obj[p[0]] = value;
  }
  $('designPanel').addEventListener('input', function (e) {
    var prop = e.target.getAttribute('data-prop'), c;
    if (prop) {
      c = current();
      var v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
      if (/^(weight)$/.test(prop)) v = +v;
      setProp(c, prop, v); commit();
      if (/^anim\./.test(prop)) { c.anim.custom = true; if (sel.indexOf('deco:') !== 0 && target(sel)[3] === 'hero') design().timeline = true; }
      var out = e.target.parentNode.querySelector('output');
      if (out) out.textContent = e.target.value + (e.target.getAttribute('data-unit') || '');
      if (prop === 'kind' || prop === 'text' && e.type === 'change') renderPanel();
      renderTimeline(); update(); return;
    }
    var sp = e.target.getAttribute('data-sec');
    if (sp) {
      var li = e.target.closest('li'), s = design().sections[+li.getAttribute('data-i')];
      if (sp === 'title') s.title = e.target.value.slice(0, 40);
      if (sp === 'visible') s.hidden = !e.target.checked;
      update();
    }
  });
  $('designPanel').addEventListener('change', function (e) {
    var p = e.target.getAttribute('data-prop');
    if (p === 'kind' || p === 'text') renderPanel();
  });
  $('designPanel').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var s = b.getAttribute('data-sel'), act = b.getAttribute('data-act'), sp = b.getAttribute('data-sec'), d = design();
    if (s) return select(s);
    if (act === 'addText' || act === 'addShape') {
      if (d.deco.length >= 24) return;
      var id = 'd' + Date.now().toString(36).slice(-8);
      d.deco.push(act === 'addText'
        ? { id: id, kind: 'texte', text: '✨', size: 64, x: 85, y: 18, color: '#f2b45a', anim: { in: 'rebond', delay: 600, dur: 900, loop: 'flotte', loopDur: 3000 } }
        : { id: id, kind: 'forme', shape: 'etoile', size: 90, x: 12, y: 80, color: '#f07800', opacity: 0.8, layer: 'derriere', anim: { in: 'zoom', delay: 400, dur: 900, loop: 'tourne', loopDur: 12000 } });
      E.rec().data.design = D.sanitize(d); sel = 'deco:' + id; renderPanel(); renderTimeline(); update(); return;
    }
    if (act === 'delDeco') { d.deco = d.deco.filter(function (x) { return 'deco:' + x.id !== sel; }); sel = 'name'; renderPanel(); renderTimeline(); update(); return; }
    if (act === 'clearColor') { current().color = ''; commit(); renderPanel(); update(); return; }
    if (act === 'resetEl') { delete d.el[sel]; delete draft[sel]; renderPanel(); renderTimeline(); update(); return; }
    if (act === 'replay') { replay(); return; }
    if (sp === 'up' || sp === 'down') {
      var i = +b.closest('li').getAttribute('data-i'), j = sp === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= d.sections.length) return;
      d.sections.splice(j, 0, d.sections.splice(i, 1)[0]); renderPanel(); update();
    }
  });

  /* ---------------- ligne de temps (en-tête + décorations) ---------------- */
  function tracks() {
    var d = design(), rows = HERO.map(function (t) {
      var e = d.el[t[0]], def = D.timeline[t[0]];
      var explicit = e && (e.anim.custom || e.anim.in !== 'aucune'), a = explicit ? e.anim : null;
      var on = explicit ? a.in !== 'aucune' : d.timeline;
      return { key: t[0], label: t[1], delay: a ? a.delay : def[0], dur: a ? a.dur : def[1], on: on, loop: a && a.loop !== 'aucune' };
    });
    d.deco.forEach(function (x) { rows.push({ key: 'deco:' + x.id, label: x.kind === 'forme' ? D.shapes[x.shape][0] : (x.text || 'Texte'), delay: x.anim.delay, dur: x.anim.dur, on: x.anim.in !== 'aucune', loop: x.anim.loop !== 'aucune' }); });
    return rows;
  }
  function total(rows) { return Math.max(4000, Math.ceil((Math.max.apply(null, rows.map(function (r) { return r.delay + r.dur; })) + 600) / 1000) * 1000); }
  function renderTimeline() {
    if (mode !== 'design') return;
    var rows = tracks(), T = total(rows), d = design(), ticks = '';
    for (var s = 0; s <= T / 1000; s++) ticks += '<span style="left:' + (s * 1000 / T * 100) + '%">' + s + ' s</span>';
    $('timeline').innerHTML =
      '<div class="tl-head"><b>Ligne de temps</b><span class="hint">' + (d.timeline ? 'Glissez une barre pour décaler l’apparition, tirez son bord droit pour la durée.' : 'Les entrées viennent du style. Glissez une barre pour régler vous-même le minutage.') + '</span>' +
      '<button type="button" class="btn primary small" id="tlPlay">▶ Rejouer</button></div>' +
      '<div class="tl-body"><div class="tl-ruler">' + ticks + '</div>' +
      rows.map(function (r) {
        return '<div class="tl-row' + (sel === r.key ? ' on' : '') + '" data-key="' + esc(r.key) + '"><button type="button" class="tl-label" data-key="' + esc(r.key) + '">' + esc(r.label) + '</button>' +
          '<div class="tl-track"><div class="tl-bar' + (r.on ? '' : ' off') + (r.loop ? ' loop' : '') + '" data-key="' + esc(r.key) + '" style="left:' + (r.delay / T * 100) + '%;width:' + Math.max(1.5, r.dur / T * 100) + '%">' +
          '<i class="tl-grip" data-key="' + esc(r.key) + '"></i></div></div></div>';
      }).join('') + '<div class="tl-playhead" id="tlHead"></div></div>';
    $('tlPlay').onclick = replay;
    $('timeline').setAttribute('data-total', T);
  }
  function animFor(key) {
    if (key.indexOf('deco:') === 0) { var da = deco(key.slice(5)).anim; da.custom = true; if (da.in === 'aucune') da.in = 'fondu'; return da; }
    var d = design(), wasOn = d.timeline; d.timeline = true;
    var c = current(key);
    if (!wasOn && c.anim.in === 'aucune' && !c.anim.custom) { c.anim.in = key === 'name' ? 'lettres' : 'monte'; c.anim.delay = D.timeline[key][0]; c.anim.dur = D.timeline[key][1]; }
    if (c.anim.in === 'aucune') c.anim.in = key === 'name' ? 'lettres' : 'monte';
    c.anim.custom = true; commit(key);
    return c.anim;
  }
  var tl = null;
  $('timeline').addEventListener('pointerdown', function (e) {
    var key = e.target.getAttribute('data-key'); if (!key) return;
    if (e.target.classList.contains('tl-label')) { select(key); return; }
    var bar = e.target.closest('.tl-bar'); if (!bar) return;
    e.preventDefault();
    var track = bar.parentNode.getBoundingClientRect(), T = +$('timeline').getAttribute('data-total'), a = animFor(key);
    tl = { key: key, bar: bar, resize: e.target.classList.contains('tl-grip'), x0: e.clientX, d0: a.delay, l0: a.dur, ms: T / track.width, a: a, moved: false };
    bar.setPointerCapture(e.pointerId); bar.classList.remove('off');
    if (sel !== key) { sel = key; try { E.frame().contentWindow.postMessage({ folioSel: sel }, '*'); } catch (err) {} }
  });
  $('timeline').addEventListener('pointermove', function (e) {
    if (!tl) return; tl.moved = true;
    var dms = Math.round((e.clientX - tl.x0) * tl.ms / 50) * 50, T = +$('timeline').getAttribute('data-total');
    if (tl.resize) tl.a.dur = Math.max(100, Math.min(4000, tl.l0 + dms)); else tl.a.delay = Math.max(0, Math.min(4000, tl.d0 + dms));
    tl.bar.style.left = (tl.a.delay / T * 100) + '%'; tl.bar.style.width = Math.max(1.5, tl.a.dur / T * 100) + '%';
  });
  function endDrag() { if (!tl) return; var moved = tl.moved; tl = null; renderPanel(); renderTimeline(); if (moved) update(); }
  $('timeline').addEventListener('pointerup', endDrag); $('timeline').addEventListener('pointercancel', endDrag);

  function replay() {
    E.preview();
    var head = $('tlHead'); if (!head) return;
    var T = +$('timeline').getAttribute('data-total');
    head.style.transition = 'none'; head.style.left = '0'; head.style.opacity = '1'; void head.offsetWidth;
    setTimeout(function () { head.style.transition = 'left ' + T + 'ms linear'; head.style.left = '100%'; }, 120);
    clearTimeout(replay.t); replay.t = setTimeout(function () { head.style.opacity = '0'; }, T + 300);
  }

  window.FolioDesign = {
    previewScript: previewScript,
    refresh: function () { $('modeTabs').hidden = false; draft = {}; cleanRef = null; if (sel.indexOf('deco:') === 0 && !deco(sel.slice(5))) sel = 'name'; renderPanel(); renderTimeline(); }
  };
  if (E.rec()) window.FolioDesign.refresh();
})();
