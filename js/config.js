/*
 * Configuration de Folio.ci.
 * Collez ici l'URL et la clé publique (anon / publishable) de votre projet Supabase
 * (Supabase → Project Settings → API). Ces deux valeurs sont publiques par conception :
 * la sécurité vient des règles RLS de supabase/schema.sql.
 * Tant qu'elles sont vides, le site fonctionne en « mode démo » : les données restent dans le navigateur.
 */
window.FOLIO_CONFIG = {
  SUPABASE_URL: 'https://asibcowjcstpudcagthy.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_6GaglJ85xLIDTBApdapV9g_dhGoF4zt',
  // Chemin du site : '/portfolioall/' sur GitHub Pages, '/' avec un nom de domaine (ex. folio.ci).
  BASE_PATH: '/portfolioall/'
};
window.FOLIO_HOME = location.origin + window.FOLIO_CONFIG.BASE_PATH;
