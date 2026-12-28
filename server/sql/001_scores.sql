CREATE TABLE IF NOT EXISTS scores (
  id bigint generated always as identity primary key,
  game text not null,
  username text not null,
  score integer not null check (score >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game, username)
);