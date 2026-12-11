create table if not exists players (
  id text primary key,
  identity_key text unique not null,
  display_name text not null,
  named boolean not null default false,
  avatar_preset text not null default 'a0',
  avatar_image text,
  coins integer not null default 100,
  wins integer not null default 0,
  games_played integer not null default 0,
  sound_on boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token text primary key,
  player_id text not null references players(id),
  created_at timestamptz not null default now()
);

create table if not exists friendships (
  id text primary key,
  from_id text not null references players(id),
  to_id text not null references players(id),
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  unique (from_id, to_id)
);

create table if not exists rooms (
  id text primary key,
  code text unique not null,
  name text not null,
  host_id text not null,
  max_players integer not null,
  coin_cost integer not null,
  status text not null default 'waiting',
  state text,
  version integer not null default 0,
  pot integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists room_seats (
  room_id text not null references rooms(id),
  player_id text not null,
  seat integer not null,
  is_bot boolean not null default false,
  display_name text not null,
  avatar_preset text not null default 'a0',
  avatar_image text,
  joined_at timestamptz not null default now(),
  primary key (room_id, player_id)
);

create table if not exists chat_messages (
  id text primary key,
  room_id text not null,
  player_id text not null,
  kind text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists invites (
  id text primary key,
  room_id text not null,
  from_id text not null,
  to_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists rooms_status_idx on rooms (status, updated_at desc);
create index if not exists chat_room_idx on chat_messages (room_id, created_at desc);
create index if not exists invites_to_idx on invites (to_id, created_at desc);
