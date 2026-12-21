-- Direct navigation to an unambiguous published title.
create index if not exists resources_published_title_lookup
  on resources (lower(title), slug) where status = 'published';
