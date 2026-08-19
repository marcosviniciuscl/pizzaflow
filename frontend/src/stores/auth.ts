import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getMe, login as apiLogin } from '@/api';
import type { Usuario } from '@/types';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('pizzaflow_token'));
  const usuario = ref<Usuario | null>(null);
  const carregando = ref(false);

  const autenticado = computed(() => !!token.value);

  async function login(email: string, senha: string) {
    carregando.value = true;
    try {
      const dados = await apiLogin(email, senha);
      token.value = dados.token;
      usuario.value = dados.usuario;
      localStorage.setItem('pizzaflow_token', dados.token);
      return dados.usuario;
    } finally {
      carregando.value = false;
    }
  }

  async function carregarUsuario() {
    if (!token.value) return null;
    try {
      usuario.value = await getMe();
    } catch {
      logout();
    }
    return usuario.value;
  }

  function logout() {
    token.value = null;
    usuario.value = null;
    localStorage.removeItem('pizzaflow_token');
  }

  return { token, usuario, carregando, autenticado, login, logout, carregarUsuario };
});
