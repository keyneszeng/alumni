import { createRouter, createWebHistory } from 'vue-router';
import LoginView from '../views/LoginView.vue';
import AdminLayout from '../layout/AdminLayout.vue';
import DashboardView from '../views/DashboardView.vue';
import RegistryAuthView from '../views/RegistryAuthView.vue';
import ContentCmsView from '../views/ContentCmsView.vue';
import TicketManageView from '../views/TicketManageView.vue';
import MallManageView from '../views/MallManageView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'Login', component: LoginView },
    {
      path: '/',
      component: AdminLayout,
      redirect: '/dashboard',
      children: [
        { path: 'dashboard', name: 'Dashboard', component: DashboardView },
        { path: 'registry-auth', name: 'RegistryAuth', component: RegistryAuthView },
        { path: 'cms', name: 'ContentCms', component: ContentCmsView },
        { path: 'tickets', name: 'TicketManage', component: TicketManageView },
        { path: 'mall', name: 'MallManage', component: MallManageView }
      ]
    }
  ]
});

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('admin_token');
  if (to.path !== '/login' && !token) return next('/login');
  next();
});

export default router;
