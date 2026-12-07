-- Run once in Supabase > SQL Editor > New query
create table prompts (
  id text primary key,
  cat text not null,
  title text not null,
  description text not null,
  price_inr int not null check (price_inr >= 1),
  active boolean default true
);
create table prompt_secrets (
  prompt_id text primary key references prompts(id) on delete cascade,
  body text not null
);
create table purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt_id text not null references prompts(id),
  payment_id text unique not null,
  created_at timestamptz default now(),
  unique (user_id, prompt_id)
);
alter table prompts enable row level security;
alter table prompt_secrets enable row level security;
alter table purchases enable row level security;

-- Public can read the shop window only. Nobody can insert/update from the browser.
create policy "public read" on prompts for select using (active);
create policy "own purchases" on purchases for select using (auth.uid() = user_id);
create policy "buyers read secret" on prompt_secrets for select using (exists (
  select 1 from purchases p where p.prompt_id = prompt_secrets.prompt_id and p.user_id = auth.uid()));

-- Sample prompts: replace with your own tested ones
insert into prompts (id, cat, title, description, price_inr) values
('p1','Business','Cold email that gets replies','Short, personal outreach emails in 5 steps.',199),
('p2','Study','Explain it like a tutor','Turn any topic into a simple lesson with a quiz.',99),
('p3','Social','30 days of Instagram ideas','A month of post ideas for any niche.',149);
insert into prompt_secrets (prompt_id, body) values
('p1','Act as a B2B sales writer. Write a 90-word cold email to [ROLE] at [COMPANY]. Open with one specific observation, name one problem, offer one clear next step. No buzzwords. Give 3 subject lines.'),
('p2','Act as a patient tutor. Teach me [TOPIC] in simple words. Use one real-life example, a 5-line summary, then ask me 5 quiz questions one at a time and correct me.'),
('p3','You are a social media strategist. For the niche [NICHE], give me 30 Instagram post ideas, one per day, each with a hook line, format (reel/carousel/photo) and a call to action.');
