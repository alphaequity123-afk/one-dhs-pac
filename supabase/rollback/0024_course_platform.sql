-- Roll back migration 0024: removes the course store of the One DSD course platform, with every draft, version and
-- media record in it. Files already in the media bucket under platform/ are left where they are.
-- Run by hand (psql or the database console). It is not applied by scripts/db/migrate.ts.
drop table if exists platform_course_versions;
drop table if exists platform_courses;
drop table if exists platform_media;
