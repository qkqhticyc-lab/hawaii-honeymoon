alter table public.travel_expenses
  add column if not exists posted_krw bigint
  constraint travel_expenses_posted_krw_range check (posted_krw between 1 and 9999999999999);
comment on column public.travel_expenses.posted_krw is 'Optional KRW billed for a USD card purchase. The original amount stays in USD.';
