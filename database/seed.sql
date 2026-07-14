-- Seed data for QueryForge demo, matching the sample inputs from the project doc.
USE sql_query_generator;

DROP TABLE IF EXISTS Employee;
CREATE TABLE Employee (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  department VARCHAR(50) NOT NULL,
  salary DECIMAL(10,2) NOT NULL,
  hire_date DATE
);

DROP TABLE IF EXISTS Students;
CREATE TABLE Students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  course VARCHAR(50),
  cgpa DECIMAL(3,2)
);

INSERT INTO Employee (name, department, salary, hire_date) VALUES
('Aarav Sharma', 'IT', 65000, '2021-03-15'),
('Priya Nair', 'IT', 58000, '2020-07-01'),
('Rohan Gupta', 'Finance', 72000, '2019-11-20'),
('Sneha Iyer', 'HR', 45000, '2022-01-10'),
('Vikram Singh', 'IT', 81000, '2018-05-30'),
('Anjali Mehta', 'Finance', 39000, '2023-02-14'),
('Karan Patel', 'Marketing', 52000, '2021-09-09'),
('Divya Reddy', 'IT', 47000, '2022-06-18'),
('Arjun Rao', 'HR', 61000, '2020-12-01'),
('Neha Joshi', 'Marketing', 55000, '2021-04-25');

INSERT INTO Students (name, course, cgpa) VALUES
('Ishaan Verma', 'Computer Science', 9.21),
('Aditi Kapoor', 'Electronics', 8.95),
('Rahul Desai', 'Computer Science', 9.45),
('Meera Pillai', 'Mechanical', 8.40),
('Sanjay Kulkarni', 'Computer Science', 8.88),
('Tanvi Shah', 'Civil', 7.95),
('Yash Malhotra', 'Electronics', 9.05),
('Pooja Bhatt', 'Mechanical', 8.20),
('Aman Tiwari', 'Computer Science', 9.60),
('Riya Chawla', 'Civil', 8.10);
