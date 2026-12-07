// Copies the Supabase browser library into /public so the site serves it itself (no outside CDN, stricter security).
import { mkdirSync, copyFileSync } from "fs";
mkdirSync("public/vendor", { recursive: true });
copyFileSync("node_modules/@supabase/supabase-js/dist/umd/supabase.js", "public/vendor/supabase.js");
console.log("vendor files ready");
