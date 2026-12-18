// Where the live data lives. Leave url empty to run without a backend (everything stays in this browser).
// Project URL + publishable key (Supabase → Project Settings → API Keys).
// The publishable key is meant to be public; what visitors may read or write is enforced by the rules in supabase/schema.sql.
export const SUPABASE = {
  url: 'https://swpopljvfliedgsfefya.supabase.co',
  anonKey: 'sb_publishable_Zp2Z09q8s1CSIfg8OThLqQ_nMuIEwgt',
};

// Only this email can log in as the owner (must match is_owner() in supabase/schema.sql).
export const OWNER_EMAIL = 'gxgu2003@gmail.com';
