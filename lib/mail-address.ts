/**
 * A mail address setting such as `EMAIL_FROM` or `EMAIL_REPLY_TO`, "30speaks.app <noreply@30speaks.app>" or a
 * bare address, as the Email binding takes it: the display name and the address apart when there is a name.
 */
export function mailAddress(value: string): string | EmailAddress {
  const named = /^(.+?)\s*<([^>]+)>$/.exec(value);
  return named ? { name: named[1].trim(), email: named[2].trim() } : value;
}
