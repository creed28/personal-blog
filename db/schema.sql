create table if not exists comments (
  id           bigint generated always as identity primary key,
  post_slug    text        not null check (char_length(post_slug) between 1 and 200),
  author_email text        not null check (char_length(author_email) between 3 and 254),
  body         text        not null check (char_length(body) between 1 and 2000),
  ip_hash      text,
  hidden       boolean     not null default false,
  created_at   timestamptz not null default now()
);

drop index if exists comments_parent_id_idx;
drop index if exists comments_unsubscribe_token_idx;
drop index if exists comments_author_email_idx;
alter table comments drop column if exists parent_id;
alter table comments drop column if exists author_name;
alter table comments drop column if exists notify_replies;
alter table comments drop column if exists unsubscribe_token;
delete from comments where author_email is null;
alter table comments alter column author_email set not null;
alter table comments drop constraint if exists comments_author_email_check;
alter table comments
  add constraint comments_author_email_check
  check (char_length(author_email) between 3 and 254);

create index if not exists comments_post_slug_created_at_idx
  on comments (post_slug, created_at);

create index if not exists comments_ip_hash_created_at_idx
  on comments (ip_hash, created_at);
