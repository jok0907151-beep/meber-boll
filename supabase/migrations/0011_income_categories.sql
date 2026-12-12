-- 0011: เพิ่มหมวดหมู่รายรับให้ครบทุกประเภทเงินของชมรม (idempotent)

insert into categories(name, type)
select v.name, 'income'
from (values
  ('ค่าสนามรายวัน'),
  ('เงินรักษาสมาชิก'),
  ('เงินทำบุญ'),
  ('รายได้กิจกรรม'),
  ('รายรับอื่น ๆ')
) as v(name)
where not exists (
  select 1 from categories c where c.name = v.name and c.type = 'income'
);
