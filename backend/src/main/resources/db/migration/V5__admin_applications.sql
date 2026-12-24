create table admin_applications (
  id bigint auto_increment primary key,
  applicant_id bigint not null,
  reason varchar(1000) not null,
  status varchar(16) not null default 'PENDING',
  submitted_at timestamp not null default current_timestamp,
  reviewed_by bigint,
  reviewed_at timestamp null,
  feedback varchar(500),
  foreign key (applicant_id) references users(id),
  foreign key (reviewed_by) references users(id),
  check (status in ('PENDING','APPROVED','REJECTED')),
  check (reviewed_by is null or reviewed_by <> applicant_id)
);
create index application_owner on admin_applications(applicant_id,status);
create index application_queue on admin_applications(status,submitted_at);
