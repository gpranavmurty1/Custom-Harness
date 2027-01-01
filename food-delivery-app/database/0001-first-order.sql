-- kind: adds
-- Everything U1 remembers. Each table names the block that owns it: no other block may read it.
-- Links between two blocks are checked at the end of a change (deferred), so that the block that
-- refuses can do so in its own words first.

-- Menu ------------------------------------------------------------------------------------------

CREATE TABLE dish_group (
  dish_group_id text PRIMARY KEY,
  name          text NOT NULL,
  position      integer NOT NULL CHECK (position >= 1)
);

CREATE TABLE dish (
  dish_id       text PRIMARY KEY,
  dish_group_id text NOT NULL REFERENCES dish_group,
  name          text NOT NULL,
  description   text,
  price         integer NOT NULL CHECK (price >= 1),
  sold_out      boolean NOT NULL DEFAULT false,
  on_menu       boolean NOT NULL DEFAULT true
);
CREATE INDEX dish_by_group ON dish (dish_group_id);

INSERT INTO dish_group (dish_group_id, name, position) VALUES
  ('mains', 'Mains', 1),
  ('sides', 'Breads and sides', 2);

INSERT INTO dish (dish_id, dish_group_id, name, description, price) VALUES
  ('paneer-tikka', 'mains', 'Paneer Tikka', 'Paneer grilled with peppers and spices', 220),
  ('dal-makhani', 'mains', 'Dal Makhani', 'Black lentils cooked slowly with butter', 180),
  ('butter-naan', 'sides', 'Butter Naan', 'Soft bread from the tandoor', 40),
  ('sweet-lassi', 'sides', 'Sweet Lassi', NULL, 80);

-- RestaurantSettings ----------------------------------------------------------------------------

CREATE TABLE restaurant_profile (
  restaurant_id text PRIMARY KEY CHECK (restaurant_id = 'restaurant'),
  name          text NOT NULL,
  phone_number  text NOT NULL CHECK (phone_number ~ '^[0-9]{10}$')
);

-- Made up. A call to this number does not work.
INSERT INTO restaurant_profile (restaurant_id, name, phone_number)
VALUES ('restaurant', 'Test Kitchen', '0000000000');

-- Staff -----------------------------------------------------------------------------------------

CREATE TABLE staff_member (
  staff_id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username           text NOT NULL UNIQUE
                     CHECK (char_length(username) BETWEEN 3 AND 40 AND username = lower(btrim(username))),
  role               text NOT NULL CHECK (role IN ('administrator', 'rider')),
  protected_password text NOT NULL,
  password_set_at    timestamptz NOT NULL,
  removed_at         timestamptz,
  is_temporary       boolean NOT NULL DEFAULT false
);

CREATE TABLE sign_in (
  sign_in_copy   bytea PRIMARY KEY,
  staff_id       integer NOT NULL REFERENCES staff_member,
  started_at     timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL CHECK (ends_at >= started_at + interval '12 hours'),
  ended_early_at timestamptz
);
CREATE INDEX sign_in_by_staff ON sign_in (staff_id);
CREATE INDEX sign_in_by_end ON sign_in (ends_at);

CREATE TABLE sign_in_limit (
  limit_key       text PRIMARY KEY,
  kind            text NOT NULL CHECK (kind IN ('device', 'username')),
  wrong_try_times timestamptz[] NOT NULL DEFAULT '{}',
  wait_until      timestamptz
);

CREATE TABLE known_device (
  device_copy bytea NOT NULL,
  staff_id    integer NOT NULL REFERENCES staff_member,
  ends_at     timestamptz NOT NULL,
  PRIMARY KEY (device_copy, staff_id)
);
CREATE INDEX known_device_by_staff ON known_device (staff_id);
CREATE INDEX known_device_by_end ON known_device (ends_at);

-- Ordering --------------------------------------------------------------------------------------

CREATE TABLE order_number_counter (
  only_row    boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  last_number integer NOT NULL CHECK (last_number >= 1000)
);
INSERT INTO order_number_counter (last_number) VALUES (1000);

CREATE TABLE orders (
  order_number         integer PRIMARY KEY CHECK (order_number >= 1001),
  checkout_key_copy    bytea NOT NULL UNIQUE,
  viewing_key_locked   text NOT NULL UNIQUE,
  step                 text NOT NULL DEFAULT 'placed' CHECK (step IN
                         ('placed', 'kitchenTold', 'riderAssigned', 'onItsWay', 'delivered', 'notDelivered', 'cancelled')),
  total                integer NOT NULL CHECK (total >= 1),
  placed_at            timestamptz NOT NULL,
  seen_at              timestamptz,
  finished_at          timestamptz,
  told_kitchen         boolean NOT NULL DEFAULT false,
  entered_in_till      boolean NOT NULL DEFAULT false,
  is_test              boolean NOT NULL DEFAULT false,
  not_delivered_reason text CHECK (not_delivered_reason IN ('customerAbsent', 'refusedToPay', 'problemOnOurSide')),
  CONSTRAINT reason_exactly_when_not_delivered
    CHECK ((step = 'notDelivered') = (not_delivered_reason IS NOT NULL)),
  CONSTRAINT finished_exactly_when_it_has_a_result
    CHECK ((step IN ('delivered', 'notDelivered', 'cancelled')) = (finished_at IS NOT NULL))
);
CREATE INDEX orders_active ON orders (placed_at, order_number) WHERE finished_at IS NULL;
CREATE INDEX orders_finished ON orders (finished_at DESC) WHERE finished_at IS NOT NULL;
CREATE INDEX orders_by_step ON orders (step);

CREATE TABLE order_line (
  order_line_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number  integer NOT NULL REFERENCES orders,
  dish_id       text NOT NULL REFERENCES dish DEFERRABLE INITIALLY DEFERRED,
  dish_name     text NOT NULL,
  unit_price    integer NOT NULL CHECK (unit_price >= 1),
  quantity      integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  UNIQUE (order_number, dish_id)
);

-- Everything here except the time of consent is locked by the program before it arrives.
CREATE TABLE customer_details (
  order_number         integer PRIMARY KEY REFERENCES orders,
  name                 text NOT NULL,
  mobile_number        text NOT NULL,
  mobile_number_search text NOT NULL,
  address              text NOT NULL,
  pin_code             text NOT NULL,
  landmark             text,
  cancellation_reason  text,
  consent_given_at     timestamptz
);
CREATE INDEX customer_details_by_mobile_number ON customer_details (mobile_number_search);

CREATE TABLE order_event (
  order_event_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number   integer NOT NULL REFERENCES orders,
  what_happened  text NOT NULL CHECK (what_happened IN
                   ('placed', 'seen', 'kitchenTold', 'riderAssigned', 'riderChanged', 'pickedUp', 'delivered',
                    'notDelivered', 'cancelled', 'resultUndone', 'resultCorrected', 'tillMarkChanged',
                    'testMarkChanged', 'detailsRemoved')),
  happened_at    timestamptz NOT NULL,
  position       integer NOT NULL CHECK (position >= 1),
  done_by        text NOT NULL CHECK (done_by IN ('customer', 'app') OR done_by ~ '^[0-9]+$'),
  from_rider_id  integer REFERENCES staff_member DEFERRABLE INITIALLY DEFERRED,
  to_rider_id    integer REFERENCES staff_member DEFERRABLE INITIALLY DEFERRED,
  old_result     text CHECK (old_result IN ('delivered', 'notDelivered')),
  new_result     text CHECK (new_result IN ('delivered', 'notDelivered')),
  new_value      boolean,
  UNIQUE (order_number, position),
  CONSTRAINT riders_only_where_they_belong CHECK (
    CASE what_happened
      WHEN 'riderAssigned' THEN to_rider_id IS NOT NULL AND from_rider_id IS NULL
      WHEN 'riderChanged'  THEN to_rider_id IS NOT NULL AND from_rider_id IS NOT NULL
      WHEN 'resultUndone'  THEN (to_rider_id IS NULL) = (from_rider_id IS NULL)
      ELSE to_rider_id IS NULL AND from_rider_id IS NULL
    END),
  CONSTRAINT results_only_where_they_belong CHECK (
    (old_result IS NOT NULL) = (what_happened IN ('resultUndone', 'resultCorrected'))
    AND (new_result IS NOT NULL) = (what_happened = 'resultCorrected')),
  CONSTRAINT value_only_for_marks CHECK (
    (new_value IS NOT NULL) = (what_happened IN ('tillMarkChanged', 'testMarkChanged')))
);

CREATE TABLE change_receipt (
  request_key         text PRIMARY KEY,
  staff_id            integer NOT NULL REFERENCES staff_member DEFERRABLE INITIALLY DEFERRED,
  order_number        integer NOT NULL REFERENCES orders,
  action              text NOT NULL,
  content_fingerprint text NOT NULL,
  step_after          text NOT NULL CHECK (step_after IN
                        ('placed', 'kitchenTold', 'riderAssigned', 'onItsWay', 'delivered', 'notDelivered', 'cancelled')),
  saved_at            timestamptz NOT NULL
);
CREATE INDEX change_receipt_by_time ON change_receipt (saved_at);

-- Delivery --------------------------------------------------------------------------------------

CREATE TABLE delivery_assignment (
  assignment_id  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number   integer NOT NULL REFERENCES orders DEFERRABLE INITIALLY DEFERRED,
  rider_id       integer NOT NULL REFERENCES staff_member DEFERRABLE INITIALLY DEFERRED,
  assigned_at    timestamptz NOT NULL,
  picked_up_at   timestamptz,
  ended_at       timestamptz,
  ended_because  text CHECK (ended_because IN ('delivered', 'notDelivered', 'cancelled', 'givenToAnother')),
  cash_collected integer CHECK (cash_collected >= 1),
  CONSTRAINT ended_completely CHECK ((ended_at IS NULL) = (ended_because IS NULL)),
  CONSTRAINT cash_exactly_when_delivered
    CHECK ((cash_collected IS NOT NULL) = (coalesce(ended_because, '') = 'delivered'))
);
CREATE UNIQUE INDEX one_current_rider ON delivery_assignment (order_number) WHERE ended_at IS NULL;
CREATE INDEX delivery_assignment_by_order ON delivery_assignment (order_number, assigned_at DESC);
CREATE INDEX delivery_assignment_by_rider ON delivery_assignment (rider_id, ended_at);

-- Staff, continued: a hold belongs to an order --------------------------------------------------

CREATE TABLE rider_hold (
  order_number integer PRIMARY KEY REFERENCES orders DEFERRABLE INITIALLY DEFERRED,
  staff_id     integer NOT NULL REFERENCES staff_member,
  held_at      timestamptz NOT NULL
);
CREATE INDEX rider_hold_by_staff ON rider_hold (staff_id);

-- Platform --------------------------------------------------------------------------------------

CREATE TABLE practice_order_mark (
  only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  last_at  timestamptz NOT NULL
);

CREATE TABLE daily_job_run (
  job          text NOT NULL,
  business_day date NOT NULL,
  finished_at  timestamptz NOT NULL,
  PRIMARY KEY (job, business_day)
);

-- Rules that need more than one row -------------------------------------------------------------

-- An order is saved with its dishes, its total and its first line of history, or not at all.
CREATE FUNCTION check_order_is_complete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT FROM order_line WHERE order_number = NEW.order_number) THEN
    RAISE EXCEPTION 'An order needs at least one line' USING ERRCODE = 'check_violation', CONSTRAINT = 'order_has_a_line';
  END IF;
  IF NEW.total <> (SELECT sum(unit_price * quantity) FROM order_line WHERE order_number = NEW.order_number) THEN
    RAISE EXCEPTION 'The total does not match the lines' USING ERRCODE = 'check_violation', CONSTRAINT = 'total_matches_lines';
  END IF;
  IF NOT EXISTS (SELECT FROM order_event WHERE order_number = NEW.order_number) THEN
    RAISE EXCEPTION 'An order needs a history' USING ERRCODE = 'check_violation', CONSTRAINT = 'order_has_a_history';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER order_is_complete AFTER INSERT ON orders
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_is_complete();

CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% may not be changed or deleted here', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
END $$;
CREATE TRIGGER history_never_changes BEFORE UPDATE OR DELETE ON order_event
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER lines_never_change BEFORE UPDATE OR DELETE ON order_line
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER total_never_changes BEFORE UPDATE ON orders
  FOR EACH ROW WHEN (NEW.total <> OLD.total OR NEW.placed_at <> OLD.placed_at) EXECUTE FUNCTION refuse_change();
CREATE TRIGGER assignments_are_never_deleted BEFORE DELETE ON delivery_assignment
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
