import { stackServerApp } from '@/stack';
import { isAdminUser } from './admin';

/**
 * The signed-in user and whether that user is an admin.
 *
 * A layout does not protect the page under it: Next.js can render the page
 * without the layout. So each admin page that reads the database on the server
 * calls this itself.
 */
export async function getAdminSession() {
  const user = await stackServerApp.getUser();
  return { user, isAdmin: isAdminUser(user) };
}
