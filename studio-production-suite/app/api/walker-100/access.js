import { ADMIN_SESSION_COOKIE, isAdminSessionValid } from '../../../lib/admin-auth';
import { readSession, walker100Enabled, WALKER100_COOKIE } from '../../../lib/walker100';

export function isAdmin(request) {
  return isAdminSessionValid(request.cookies.get(ADMIN_SESSION_COOKIE)?.value || '');
}

// Open when the page switch is on; signed-in admins can always test it.
export async function surveyOpen(request) {
  if (await walker100Enabled()) return true;
  return isAdmin(request);
}

export function sessionFrom(request) {
  return readSession(request.cookies.get(WALKER100_COOKIE)?.value || '');
}
