-- Normalize legacy 'HO' / 'Guwahati (HO)' / 'ghy' branch labels in public.customer_data to 'Guwahati'
-- and add a BEFORE INSERT OR UPDATE trigger so older cached clients can never re-introduce 'HO'.

update public.customer_data
set entry_location = 'Guwahati'
where lower(trim(coalesce(entry_location, ''))) in ('ho', 'guwahati (ho)', 'ghy');

create or replace function public.normalize_customer_entry_location()
returns trigger
language plpgsql
as $$
declare
  clean_loc text;
begin
  clean_loc := lower(trim(coalesce(new.entry_location, '')));
  if clean_loc in ('ho', 'guwahati (ho)', 'ghy') then
    new.entry_location := 'Guwahati';
  elsif clean_loc <> '' then
    new.entry_location := trim(new.entry_location);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_normalize_customer_entry_location on public.customer_data;
create trigger trg_normalize_customer_entry_location
  before insert or update of entry_location
  on public.customer_data
  for each row
  execute function public.normalize_customer_entry_location();
