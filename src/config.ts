import type { SupabaseConfig } from "./comment-store.ts";

// Where comments are saved. Both values are meant to be public: Supabase's
// "Project URL" and "Publishable key". Never put a secret key here.
// While this is null, comments are a preview saved in each visitor's own browser.
export const supabase: SupabaseConfig | null = null;
