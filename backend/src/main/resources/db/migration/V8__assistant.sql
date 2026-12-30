create table ai_conversations (
 id bigint auto_increment primary key,
 user_id bigint not null,
 plant_id bigint,
 created_at timestamp default current_timestamp,
 foreign key(user_id) references users(id) on delete cascade,
 foreign key(plant_id) references plants(id) on delete cascade
);
create table ai_turns (
 id bigint auto_increment primary key,
 conversation_id bigint not null,
 question text not null,
 answer text not null,
 created_at timestamp default current_timestamp,
 foreign key(conversation_id) references ai_conversations(id) on delete cascade
);
