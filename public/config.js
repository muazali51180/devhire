// DevHire Supabase configuration.
//
// To connect a real database:
//   1. Create a free project at https://supabase.com
//   2. Run supabase/schema.sql in the SQL Editor
//   3. Paste the Project URL and anon (publishable) key below
//      (Dashboard → Settings → API)
//
// The anon key is safe to expose in the browser — row-level security
// policies in schema.sql make sure every user only sees their own rows.
//
// Leave the placeholders as they are and DevHire runs in demo mode:
// seeded sample data, saved to localStorage, no account needed.
window.DEVHIRE_SUPABASE = {
  url: 'YOUR_SUPABASE_URL', // e.g. https://abcdefgh.supabase.co
  anonKey: 'YOUR_SUPABASE_ANON_KEY',
};
