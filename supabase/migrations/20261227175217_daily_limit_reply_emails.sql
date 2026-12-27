-- Daily limit on the emails that tell the author of a Social post about a reply. It
-- counts for the person who replies. Past it, the reply still posts and the author
-- still sees the notification in the app.
INSERT INTO public.usage_limits (kind, daily_limit, description) VALUES
  ('reply_email', 20, 'Emails that tell the author of a Social post about a reply, counted for the person who replies');
