alter table users add column previous_role varchar(16) null;
alter table users add constraint valid_previous_role
  check (previous_role is null or (role = 'ADMIN' and previous_role in ('GARDENER', 'FARMER')));
