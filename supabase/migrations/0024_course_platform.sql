-- The course store for the One DSD course platform (docs/COURSE-PLATFORM.md, docs/SLIDE-BUILDER.md). Both applications
-- share this database, and the platform belongs to One DSD alone: every row carries unit 'dsd', and every query reads
-- and writes only those rows. Courses are written by the owner behind the owner sign-in. Nothing here records anything
-- about a learner.
--
-- platform_courses: one row for each course. `draft` is the working copy the builder saves a moment after each change;
-- `revision` goes up by one with each save, so a save made from an older window is noticed before it overwrites newer
-- work. A deleted course keeps its row, with `deleted_at` set, until the owner restores it.
create table if not exists platform_courses (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{2,63}$'),
  unit text not null default 'dsd' check (unit = 'dsd'),
  kind text not null check (kind in ('slides', 'lessons')),
  slug text not null check (slug ~ '^[a-z0-9-]{3,60}$'),
  title text not null check (char_length(title) between 1 and 200),
  draft jsonb not null,
  revision integer not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- The version learners see, once a course is published (package d).
  shown_version integer check (shown_version >= 1),
  unique (unit, slug)
);
create index if not exists platform_courses_list on platform_courses (unit, kind, updated_at desc);

-- platform_course_versions: numbered copies that never change once written. A published version is what learners see;
-- a review version is what a review round shows.
create table if not exists platform_course_versions (
  course_id text not null references platform_courses (id) on delete cascade,
  number integer not null check (number >= 1),
  document jsonb not null,
  purpose text not null check (purpose in ('published', 'review')),
  created_at timestamptz not null default now(),
  primary key (course_id, number)
);

-- platform_media: each uploaded file, stored once in the media bucket under platform/<sha256>.<ext>. The description,
-- transcript and decorative mark are where each use of the file starts from.
create table if not exists platform_media (
  id bigint generated always as identity primary key,
  unit text not null default 'dsd' check (unit = 'dsd'),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  kind text not null check (kind in ('picture', 'audio', 'video', 'captions', 'document')),
  type text not null check (type ~ '^[a-z]+/[a-z0-9.+-]+$'),
  bytes bigint not null check (bytes >= 0),
  width integer check (width > 0),
  height integer check (height > 0),
  seconds double precision check (seconds > 0),
  name text not null check (char_length(name) between 1 and 200),
  alt text,
  decorative boolean not null default false,
  transcript text,
  created_at timestamptz not null default now(),
  unique (unit, sha256)
);
