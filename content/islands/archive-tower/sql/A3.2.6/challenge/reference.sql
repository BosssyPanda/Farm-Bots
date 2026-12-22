CREATE TABLE helper_info (helper TEXT PRIMARY KEY, helper_barn TEXT);
INSERT INTO helper_info
SELECT DISTINCT helper, helper_barn FROM job_book;
ALTER TABLE job_book DROP COLUMN helper_barn;
CREATE TABLE task_info (task TEXT PRIMARY KEY, task_pay INTEGER);
INSERT INTO task_info
SELECT DISTINCT task, task_pay FROM job_book;
ALTER TABLE job_book DROP COLUMN task_pay;
