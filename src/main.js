import Router from "./router/router.js";
import { LoginView, RegisterView } from './views/AuthView.js';
import { initReportSync } from './pwa/reportSync.js';
import { context as apiContext, writeSetting } from './services/apiService.js';
import { initConnectionStatus } from './pwa/connectionStatus.js';
import { registerSW } from "./pwa/registerSW.js";
import { initInstallPrompt } from "./pwa/installPrompt.js";
import { initInstallButton } from "./pwa/installButton.js";
import { initNotificationButton } from './pwa/notificationButton.js';
import { unsubscribeFromPush } from './pwa/pushSubscription.js';
window.addEventListener("load", registerSW, { once: true });

import { initTheme } from "./utils/theme.js";
import {
  registerVisit,
} from "./utils/visitCookie.js";

const routes = [
  { path: '/mapa', load: () => import("./views/MapView.js").then(module => module.default) },
  { path: '/perfil', load: () => import("./views/ProfileView.js").then(module => module.default) },
  { path: '/aquahome', load: () => import("./views/AquaHomeView.js").then(module => module.default) },
  {
    path: '/mis-pedidos',
    load: () => import("./views/CitizenTrucksView.js").then(module => module.default),
  },
  { path: '/login', view: LoginView },
  { path: '/registro', view: RegisterView },
  { path: '/notificaciones', load: () => import("./views/NotificationsView.js").then(module => module.default) },
  { path: '/operador', load: () => import("./views/apiViews.js").then(module => module.OperatorView) },
  { path: '/disponibles', load: () => import("./views/OffersView.js").then(module => module.default) },
  {
    path: "/",
    load: () => import("./views/DashboardView.js").then(module => module.default),
  },
  {
    path: "/reportes",
    load: () => import("./views/ReportsView.js").then(module => module.default),
  },
  {
    path: "/suministro",
    load: () => import("./views/SupplyView.js").then(module => module.default),
  },
  {
    path: "/pipas",
    load: () => import("./views/TrucksView.js").then(module => module.default),
  },
  {
    path: "/estadisticas",
    load: () => import("./views/StatisticsView.js").then(module => module.default),
  },
  {
    path: "/item/:id",
    load: () => import("./views/ItemDetailView.js").then(module => module.default),
  },
];

const app = document.getElementById("app");

const router = new Router(routes, app);

registerVisit();
initTheme();
initConnectionStatus();
initInstallPrompt();
initInstallButton();
initNotificationButton();
router.init();
initReportSync();
async function updateAccountHeader() {
  const {session} = await apiContext();
  const profile = document.querySelector('.user-info');
  if (profile) {
    const name = profile.querySelector('strong');
    const detail = profile.querySelector('div > span');
    if (name) name.textContent = session?.user.nombre || 'Sin sesión';
    if (detail) detail.textContent = session?.user.colonia || 'Conecta tu cuenta';
    const avatar = profile.querySelector('.user-avatar');
    if (avatar) avatar.textContent = session?.user.nombre?.trim().charAt(0).toUpperCase() || 'A';
  }
}
window.addEventListener('auth-change', updateAccountHeader);
window.addEventListener('profile-change', updateAccountHeader);
updateAccountHeader().catch(console.error);
document.querySelector('.notification-button').addEventListener('click', () => router.navigate('/notificaciones'));

document.getElementById('logout-button').addEventListener('click', async () => {
  try { await unsubscribeFromPush(); }
  catch (error) { alert(`No se pudo desvincular este dispositivo: ${error.message}`); return; }
  await writeSetting('session', null);
  window.dispatchEvent(new Event('auth-change'));
});
