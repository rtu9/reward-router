CREATE TABLE ci_identity (
  user_id text PRIMARY KEY,
  email text NOT NULL UNIQUE
);
CREATE TABLE ci_identity_role (
  user_id text NOT NULL REFERENCES ci_identity(user_id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('authenticated', 'admin')),
  PRIMARY KEY (user_id, role)
);
INSERT INTO ci_identity (user_id, email) VALUES ('ci-user-0001', 'ci-user@reward-router.invalid');
INSERT INTO ci_identity_role (user_id, role) VALUES
  ('ci-user-0001', 'authenticated'),
  ('ci-user-0001', 'admin');
