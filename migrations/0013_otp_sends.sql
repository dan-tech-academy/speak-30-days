-- One row for each sign-in mail asked for in the last day, so that POST /api/auth/request can limit how many go to
-- one address and how many one network asks for (lib/sign-in-limits.ts). `email` turns NULL when the mail could not be
-- sent, which then counts for the network only. `network` is the visitor's IPv4 address or IPv6 /64, readable so that
-- an abusive one can be blocked at Cloudflare, and NULL when the request names no address. Each new mail deletes the
-- rows older than a day.
CREATE TABLE otp_sends (
  email TEXT,
  network TEXT,
  sent_at INTEGER NOT NULL
);

CREATE INDEX otp_sends_by_email ON otp_sends(email, sent_at);
CREATE INDEX otp_sends_by_network ON otp_sends(network, sent_at);
CREATE INDEX otp_sends_by_time ON otp_sends(sent_at);
