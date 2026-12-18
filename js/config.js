// Where the live data lives. Leave url empty to run without a backend (everything stays in this browser).
// After creating the Supabase project, paste its Project URL and anon public key here.
// The anon key is meant to be public; what visitors may read or write is enforced by the rules in supabase/schema.sql.
export const SUPABASE = {
  url: '',
  anonKey: '',
};

// Only this email can log in as the owner (must match is_owner() in supabase/schema.sql).
export const OWNER_EMAIL = 'gxgu2003@gmail.com';
