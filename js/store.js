/*
 * Folio.ci — stockage.
 * Supabase quand config.js est rempli ; sinon « mode démo » dans le navigateur (localStorage).
 * Les deux modes exposent la même API, utilisée par l'éditeur et les pages publiques.
 */
(function () {
  'use strict';
  var cfg = window.FOLIO_CONFIG || {};
  var hasSupabase = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase && window.supabase.createClient);
  var RESERVED = ['app', 'admin', 'api', 'www', 'login', 'p', 'index', 'aide', 'help', 'folio', 'js', 'css', 'img', 'assets', 'supabase', 'compte', 'tarifs'];
  var SLUG_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

  function slugify(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  }
  function slugProblem(slug) {
    if (!SLUG_RE.test(slug)) return 'De 3 à 30 caractères : lettres minuscules, chiffres et tirets, sans tiret au début ni à la fin.';
    if (RESERVED.indexOf(slug) !== -1) return 'Cette adresse est réservée. Choisissez-en une autre.';
    return '';
  }

  // Réduit une photo à 1000 px de côté maximum, en JPEG, avant l'envoi.
  function resizeImage(file, max) {
    max = max || 1000;
    return new Promise(function (resolve, reject) {
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { reject(new Error('Choisissez une image JPEG, PNG ou WebP.')); return; }
      if (file.size > 15 * 1024 * 1024) { reject(new Error('Image trop lourde (15 Mo maximum).')); return; }
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Impossible de lire cette image.')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Impossible de lire cette image.')); };
      img.src = url;
    });
  }
  function blobToDataUrl(b) {
    return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(b); });
  }

  /* ---------------- mode démo ---------------- */
  var DEMO_KEY = 'folio-demo-account';
  function demoRead() { try { return JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); } catch (e) { return null; } }
  function demoWrite(v) { try { localStorage.setItem(DEMO_KEY, JSON.stringify(v)); return true; } catch (e) { return false; } }
  var demo = {
    mode: 'demo',
    session: function () { return Promise.resolve({ user: { id: 'demo', email: 'mode démo' } }); },
    onAuth: function () {},
    signIn: function () { return Promise.resolve(); }, signUp: function () { return Promise.resolve(); },
    signOut: function () { return Promise.resolve(); }, resetPassword: function () { return Promise.resolve(); },
    loadMine: function () { return Promise.resolve(demoRead()); },
    saveMine: function (rec) {
      if (!demoWrite(rec)) return Promise.reject(new Error('Le navigateur refuse d’enregistrer (mémoire pleine ou navigation privée). Retirez une photo et réessayez.'));
      return Promise.resolve(rec);
    },
    slugAvailable: function () { return Promise.resolve(true); },
    uploadPhoto: function (file) { return resizeImage(file, 700).then(blobToDataUrl); },
    loadPublic: function (slug) {
      var r = demoRead(); return Promise.resolve(r && r.slug === slug ? r : null);
    }
  };

  /* ---------------- Supabase ---------------- */
  var sb = null, cloud = null;
  if (hasSupabase) {
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    var COLS = 'slug, style, data, published, updated_at';
    function fail(r) { if (r.error) throw new Error(r.error.message); return r.data; }
    cloud = {
      mode: 'supabase', client: sb,
      session: function () { return sb.auth.getSession().then(function (r) { return r.data.session; }); },
      onAuth: function (cb) { sb.auth.onAuthStateChange(function (_e, s) { cb(s); }); },
      signUp: function (email, pw) {
        return sb.auth.signUp({ email: email, password: pw, options: { emailRedirectTo: location.href.split('#')[0] } }).then(fail);
      },
      signIn: function (email, pw) { return sb.auth.signInWithPassword({ email: email, password: pw }).then(fail); },
      signOut: function () { return sb.auth.signOut(); },
      resetPassword: function (email) { return sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] }).then(fail); },
      loadMine: function () {
        return sb.auth.getUser().then(function (u) {
          var user = u.data.user; if (!user) return null;
          return sb.from('portfolios').select(COLS).eq('user_id', user.id).maybeSingle().then(fail);
        });
      },
      saveMine: function (rec) {
        return sb.auth.getUser().then(function (u) {
          var user = u.data.user; if (!user) throw new Error('Session expirée : reconnectez-vous.');
          return sb.from('portfolios').upsert({ user_id: user.id, slug: rec.slug, style: rec.style, data: rec.data, published: !!rec.published }, { onConflict: 'user_id' })
            .select(COLS).single().then(function (r) {
              if (r.error && /duplicate key|unique/i.test(r.error.message)) throw new Error('Cette adresse est déjà prise. Choisissez-en une autre.');
              return fail(r);
            });
        });
      },
      slugAvailable: function (slug) {
        return sb.rpc('slug_available', { wanted: slug }).then(fail);
      },
      uploadPhoto: function (file) {
        return Promise.all([sb.auth.getUser(), resizeImage(file, 1000)]).then(function (v) {
          var user = v[0].data.user; if (!user) throw new Error('Session expirée : reconnectez-vous.');
          var path = user.id + '/' + Date.now() + '.jpg';
          return sb.storage.from('photos').upload(path, v[1], { contentType: 'image/jpeg', upsert: false }).then(function (r) {
            if (r.error) throw new Error(r.error.message);
            return sb.storage.from('photos').getPublicUrl(path).data.publicUrl;
          });
        });
      },
      loadPublic: function (slug) {
        return sb.from('portfolios').select(COLS).eq('slug', slug).eq('published', true).maybeSingle().then(fail);
      }
    };
  }

  window.FolioStore = Object.assign({}, cloud || demo, { slugify: slugify, slugProblem: slugProblem, isDemo: !cloud });
})();
