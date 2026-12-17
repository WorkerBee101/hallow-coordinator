// Copy this file to config.js and fill in your Supabase project's values
// (Supabase dashboard > Project Settings > API). The anon key is meant to be public:
// the database's access rules (supabase/schema.sql) decide what each signed-in neighbor can see.
window.HUB_CONFIG = {
  url: 'https://YOUR-PROJECT-ID.supabase.co',
  key: 'YOUR-ANON-PUBLIC-KEY',
  name: 'Shepherd & Friant',  // the neighborhood name shown at the top
  giphyKey: ''                // optional: free GIPHY API key for GIF search (developers.giphy.com). Leave blank for stickers only.
};
