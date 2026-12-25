create table reports (
 id bigint auto_increment primary key,
 user_id bigint not null,
 product_id bigint not null,
 reason varchar(500) not null,
 resolved boolean default false,
 created_at timestamp default current_timestamp,
 foreign key(user_id) references users(id),
 foreign key(product_id) references products(id)
);
