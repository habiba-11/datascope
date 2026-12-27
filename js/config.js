// Settings for the online database (how to set it up: README.md, "Database, teacher login and privacy").
// enabled:        true = children's work goes online by itself, and the teacher
//                 logs in with email + password. (false: work stays in each
//                 browser, and the teacher dashboard can only show DEMO data.)
// url:            your Supabase "Project URL", e.g. 'https://abcdefgh.supabase.co'
// publishableKey: your Supabase PUBLISHABLE key ('sb_publishable_...').
//                 It is meant to be public: the database rules decide what it may do.
//                 NEVER put the secret key ('sb_secret_...') or the database password here.
export const BACKEND = {
  enabled: true,
  url: 'https://auzqfqphiycppiwjplkl.supabase.co',
  publishableKey: 'sb_publishable_GM3Wy-nPH7WIeP2aaL16gA_XYK8--vh',
};

// Features that can be switched off for a pilot group:
// wardrobe:   false hides "Dress Pip", and Pip always wears his explorer hat and magnifier.
// richScenes: false gives a plain background with nothing moving, for slow school laptops.
export const FEATURES = {
  wardrobe: true,
  richScenes: true,
};

// True when the database is switched on AND filled in.
export function backendReady() {
  return BACKEND.enabled && BACKEND.url !== '' && BACKEND.publishableKey !== '';
}
