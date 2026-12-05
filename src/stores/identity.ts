import {defineStore} from 'pinia';
import {ref} from 'vue';
import {api} from '../api/client';
export interface UserIdentity {
  id: string;
  email: string;
  role: 'user' | 'admin';
}
export const useIdentity = defineStore('identity', () => {
  const user = ref<UserIdentity | null>(null);
  const ready = ref(false);
  async function check() {
    try {
      user.value = (
        await api<{user: UserIdentity | null}>('/identity/session')
      ).user;
    } catch {
      user.value = null;
    } finally {
      ready.value = true;
    }
  }
  async function login(input: {
    email: string;
    challengeId: string;
    code: string;
  }) {
    user.value = (
      await api<{user: UserIdentity}>('/identity/login', {
        method: 'POST',
        body: JSON.stringify(input),
      })
    ).user;
  }
  async function logout() {
    await api('/identity/logout', {method: 'POST'});
    user.value = null;
  }
  return {user, ready, check, login, logout};
});
