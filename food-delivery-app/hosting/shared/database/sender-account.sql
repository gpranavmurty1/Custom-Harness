-- The backup sender's account. It has no password: only the program of the same name on this computer
-- can use it. It may copy the database, but not read or change a table through an instruction.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'food-sender') THEN
    CREATE ROLE "food-sender" LOGIN REPLICATION;
  END IF;
END
$$;
