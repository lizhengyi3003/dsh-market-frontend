import {defineStore} from 'pinia';
import {ref} from 'vue';
import {api} from '../api/client';

export const useSession = defineStore('session', () => {
  const authenticated = ref(false);
  const bootstrap = ref(false);
  const user = ref<{id: string; email: string} | null>(null);
  const permissions = ref<string[]>([]);
  async function check() {
    try {
      const session = await api<{
        authenticated: boolean;
        bootstrap: boolean;
        user: {id: string; email: string} | null;
        permissions: string[];
      }>('/auth/session');
      authenticated.value = true;
      bootstrap.value = session.bootstrap;
      user.value = session.user;
      permissions.value = session.permissions;
    } catch {
      authenticated.value = false;
      bootstrap.value = false;
      user.value = null;
      permissions.value = [];
    }
  }
  async function login(
    email: string | undefined,
    password: string,
    verification?: {email: string; challengeId: string; code: string},
  ) {
    await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({email, password, ...verification}),
    });
    await check();
  }
  async function logout() {
    await api('/auth/logout', {method: 'POST'});
    authenticated.value = false;
    bootstrap.value = false;
    user.value = null;
    permissions.value = [];
  }
  return {authenticated, bootstrap, user, permissions, check, login, logout};
});
