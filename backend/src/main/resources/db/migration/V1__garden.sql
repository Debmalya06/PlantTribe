create table users(
id bigint auto_increment primary key, username varchar(50) unique not null,email varchar(200) unique not null,
first_name varchar(80),last_name varchar(80),phone_number varchar(24),password varchar(100) not null,
role varchar(16) not null,active boolean default true,verified boolean default false,
timezone varchar(60) default 'Asia/Kolkata',email_alerts boolean default false,image_url varchar(600),bio varchar(500),revision int default 0);
create table tokens(digest char(64) primary key,user_id bigint not null,kind varchar(16),expires timestamp,foreign key(user_id) references users(id));
create table addresses(id bigint auto_increment primary key,user_id bigint,details varchar(500),foreign key(user_id) references users(id));
create table plants(id bigint auto_increment primary key,user_id bigint not null,name varchar(120),description text, plant_type varchar(30),planting_date date,expected_harvest_date date,current_stage varchar(30), location varchar(150),watering_frequency int check(watering_frequency>0),care_instructions text,fertilizer_schedule varchar(200),fertilizer_days int check(fertilizer_days>0),image_url varchar(600),foreign key(user_id) references users(id));
create table activity(id bigint auto_increment primary key,user_id bigint,plant_id bigint,kind varchar(40),details text,image_url varchar(600),created_at timestamp default current_timestamp,foreign key(user_id) references users(id),foreign key(plant_id) references plants(id) on delete cascade);
create table reminders(id bigint auto_increment primary key,plant_id bigint,kind varchar(100),due date,notified boolean default false,unique(plant_id,kind), foreign key(plant_id) references plants(id) on delete cascade);
create index due_idx on reminders(due);
create table categories(name varchar(80) primary key);
insert into categories values ('Seeds'),('Indoor plants'),('Outdoor plants'),('Flowering plants'),('Vegetable plants'),('Organic fertilisers'),('Compost'),('Soil and potting mix'),('Gardening tools'),('Pots and planters'),('Agricultural accessories');
create table products(id bigint auto_increment primary key,seller_id bigint not null,name varchar(120),description text,price decimal(12,2) not null check(price>0),quantity int not null check(quantity>=0),category varchar(80),image_url varchar(600),unit varchar(40),status varchar(20) default 'ACTIVE',created_at timestamp default current_timestamp,updated_at timestamp default current_timestamp,foreign key(category) references categories(name),foreign key(seller_id) references users(id));
create table product_images(id bigint auto_increment primary key,product_id bigint,image_url varchar(600),foreign key(product_id) references products(id));
create table cart_items(id bigint auto_increment primary key,user_id bigint,product_id bigint,quantity int check(quantity>0),unique(user_id,product_id),foreign key(user_id) references users(id),foreign key(product_id) references products(id));
create table wishlist(id bigint auto_increment primary key,user_id bigint,product_id bigint,unique(user_id,product_id),foreign key(user_id) references users(id),foreign key(product_id) references products(id));
create table reviews(id bigint auto_increment primary key,user_id bigint,product_id bigint,rating int check(rating between 1 and 5),details varchar(500),unique(user_id,product_id),foreign key(user_id) references users(id),foreign key(product_id) references products(id));
create table orders(id bigint auto_increment primary key,user_id bigint,address varchar(500),total decimal(14,2),status varchar(24) default 'PENDING_PAYMENT',payment_status varchar(20) default 'PENDING',gateway_id varchar(100) unique,payment_id varchar(100) unique,created_at timestamp default current_timestamp,foreign key(user_id) references users(id));
create table order_items(id bigint auto_increment primary key,order_id bigint,product_id bigint,quantity int,price decimal(12,2),name varchar(120),foreign key(order_id) references orders(id),foreign key(product_id) references products(id));
create table fulfilments(order_id bigint,seller_id bigint,status varchar(24),tracking varchar(200),primary key(order_id,seller_id),foreign key(order_id) references orders(id),foreign key(seller_id) references users(id));
create table guides(id bigint auto_increment primary key,title varchar(150),details text);
create table audit_logs(id bigint auto_increment primary key,user_id bigint,details varchar(500),created_at timestamp default current_timestamp,foreign key(user_id) references users(id));
