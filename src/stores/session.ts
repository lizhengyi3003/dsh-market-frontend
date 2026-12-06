import {defineStore} from 'pinia';
import {ref} from 'vue';
import {api} from '../api/client';
import {clearPrivateQueries} from '../api/query-client';

export const useSession = defineStore('session', () => {
  const authenticated = ref(false);
  const user = ref<{id: string; email: string} | null>(null);
  const permissions = ref<string[]>([]);
  async function check() {
    try {
      const session = await api<{
        authenticated: boolean;
        user: {id: string; email: string} | null;
        permissions: string[];
      }>('/auth/session');
      authenticated.value =
        session.authenticated &&
        Boolean(session.user) &&
        session.permissions.length > 0;
      user.value = session.user;
      permissions.value = session.permissions;
    } catch {
      authenticated.value = false;
      user.value = null;
      permissions.value = [];
    }
  }
  async function login(
    email: string | undefined,
    password: string,
    verification?: {email: string; challengeId: string; code: string},
  ) {
    await clearPrivateQueries('admin');
    await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({email, password, ...verification}),
    });
    await check();
  }
  async function logout() {
    await api('/auth/logout', {method: 'POST'});
    authenticated.value = false;
    user.value = null;
    permissions.value = [];
    await clearPrivateQueries('admin');
  }
  return {authenticated, user, permissions, check, login, logout};
});
