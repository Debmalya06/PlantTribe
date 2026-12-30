create table doctor_budget (id int primary key, reserved int not null);
insert into doctor_budget values (1,0);
create table doctor_requests (
 user_id bigint not null, photo_hash char(64) not null,
 result text, created_at timestamp default current_timestamp,
 primary key(user_id, photo_hash)
);
