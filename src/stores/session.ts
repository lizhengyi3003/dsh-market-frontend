import {defineStore} from 'pinia';
import {ref} from 'vue';
import {api} from '../api/client';

export const useSession = defineStore('session', () => {
  const authenticated = ref(false);
  async function check() {
    try {
      await api('/auth/session');
      authenticated.value = true;
    } catch {
      authenticated.value = false;
    }
  }
  async function login(
    password: string,
    verification?: {email: string; challengeId: string; code: string},
  ) {
    await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({password, ...verification}),
    });
    authenticated.value = true;
  }
  async function logout() {
    await api('/auth/logout', {method: 'POST'});
    authenticated.value = false;
  }
  return {authenticated, check, login, logout};
});
