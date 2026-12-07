# promptory setup (free tiers)

public/ = website. api/ = 3 secure server files. supabase.sql = database.

LOCAL
1. Open this folder in VS Code. Terminal: npm install
2. Supabase: new project > SQL Editor > paste supabase.sql > Run once.
   Authentication > Sign In / Providers > Email: turn OFF "Confirm email"; set minimum password length to 8.
3. Put the Project URL and anon key in public/config.js.
4. Copy .env.example to .env and fill it (Razorpay TEST keys, Brevo key, verified sender email).
5. Terminal: npx vercel dev (log in when asked). Open the address it prints.

GO LIVE (free)
6. Push to GitHub (.env is ignored). Vercel > Add New Project > import the repo > add the 7 variables from .env.example > Deploy.
7. Razorpay (Test Mode) > Webhooks: https://YOURSITE.vercel.app/api/webhook, event payment.captured, secret = RZP_WEBHOOK_SECRET.
8. Supabase > Authentication > URL Configuration: Site URL = your Vercel address.

TEST
Buy with a Razorpay test card/UPI: prompt unlocks, email arrives. A second account must NOT see the text.
Press F12 > Console: if anything is blocked by "Content Security Policy", send me the message.

SECURITY BUILT IN
- Prompt text lives in a locked table; only buyers can read it (row level security).
- Prices and "who paid" are decided by the server and Razorpay signatures, never the browser.
- Service key and Razorpay secret exist only in Vercel/.env.
- Strict browser rules (CSP), no inline scripts, all user text escaped, security headers on every page.
- Login rate limit by Supabase; order and verify calls are rate limited per user.
- Before real money: Razorpay KYC, a refund policy and privacy page.
