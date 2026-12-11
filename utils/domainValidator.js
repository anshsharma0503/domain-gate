export const ALLOWED_DOMAIN = 'hbplus.fit';
export const DOMAIN_ERROR = 'Access restricted. Please login using your official domain email.';

export function hasAllowedDomain(email) {
  if (typeof email !== 'string' || /\s/.test(email)) return false;
  const parts = email.toLowerCase().split('@');
  return parts.length === 2 && parts[0].length > 0 && parts[1] === ALLOWED_DOMAIN;
}

export function isVerifiedMember(user) {
  if (!user?.email_confirmed_at || !hasAllowedDomain(user.email)) return false;
  return user.identities?.some(({ provider, identity_data: data }) =>
    provider === 'google' && data?.email_verified === true &&
    typeof data.email === 'string' && data.email.toLowerCase() === user.email.toLowerCase()
  ) === true;
}
