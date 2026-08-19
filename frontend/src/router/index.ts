import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import type { Papel } from '@/types';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'landing', component: () => import('@/views/LandingView.vue') },
    { path: '/p/:slug', name: 'loja', component: () => import('@/views/LojaView.vue') },
    { path: '/p/:slug/checkout', name: 'checkout', component: () => import('@/views/CheckoutView.vue') },
    { path: '/p/:slug/pedido/:codigo', name: 'acompanhar', component: () => import('@/views/AcompanharPedidoView.vue') },
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
    { path: '/painel', name: 'painel', component: () => import('@/views/PainelView.vue'), meta: { papeis: ['staff', 'admin', 'root'] as Papel[] } },
    { path: '/admin', name: 'admin', component: () => import('@/views/AdminView.vue'), meta: { papeis: ['admin', 'root'] as Papel[] } },
    { path: '/root', name: 'root', component: () => import('@/views/RootView.vue'), meta: { papeis: ['root'] as Papel[] } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

const destinoPorPapel: Record<Papel, string> = {
  root: '/root',
  admin: '/admin',
  staff: '/painel',
  cliente: '/',
};

router.beforeEach(async (rota) => {
  const auth = useAuthStore();
  if (auth.token && !auth.usuario) {
    await auth.carregarUsuario();
  }

  const papeis = rota.meta.papeis as Papel[] | undefined;
  if (papeis) {
    if (!auth.usuario) return { path: '/login', query: { redirecionar: rota.fullPath } };
    if (!papeis.includes(auth.usuario.papel)) {
      return { path: destinoPorPapel[auth.usuario.papel] ?? '/' };
    }
  }
  return true;
});

export default router;
