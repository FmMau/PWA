import { context } from '../services/apiService.js';
export default class Router {
  constructor(routes, rootElement) {
    this.routes = routes;
    this.root = rootElement;

    window.addEventListener("popstate", () => this.render());
    window.addEventListener("hashchange", () => this.render());
    window.addEventListener('auth-change', () => this.render());

    document.addEventListener("click", (event) => {
      const link = event.target.closest("[data-link]");
      if (!link) return;
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      this.navigate(link.getAttribute("href"));
    });
  }

  navigate(path) {
    window.history.pushState({}, "", path.startsWith("#") ? path : `#${path}`);
    this.render();
  }

  matchRoute(path) {
    for (const route of this.routes) {
      const routeParts = route.path.split("/").filter(Boolean);
      const pathParts = path.split("/").filter(Boolean);

      if (routeParts.length !== pathParts.length) {
        continue;
      }

      const params = {};
      let matches = true;

      for (let i = 0; i < routeParts.length; i++) {
        const routePart = routeParts[i];
        const pathPart = pathParts[i];

        if (routePart.startsWith(":")) {
          const paramName = routePart.slice(1);
          params[paramName] = pathPart;
        } else if (routePart !== pathPart) {
          matches = false;
          break;
        }
      }

      if (matches) {
        return { route, params };
      }
    }

    return null;
  }

  async render() {
    this.cleanup?.();
    this.cleanup = null;
    const revision = this.revision = (this.revision || 0) + 1;
    const hash = window.location.hash.slice(1) || '/';
    const separator = hash.indexOf('?');
    let path = separator < 0 ? hash : hash.slice(0, separator);
    let query = new URLSearchParams(separator < 0 ? '' : hash.slice(separator + 1));
    const { session } = await context();
    if (revision !== this.revision) return;
    const publicRoute = ['/login', '/registro'].includes(path);
    const authenticated = !!(session?.token && session?.user?.id);
    if (!authenticated && !publicRoute) {
      path = '/login';
      history.replaceState({}, '', '#/login');
      query = new URLSearchParams();
    } else if (authenticated && publicRoute) {
      path = '/';
      history.replaceState({}, '', '#/');
      query = new URLSearchParams();
    }
    document.body.classList.toggle('auth-page', ['/login', '/registro'].includes(path));
    const titles = {
      '/': 'Inicio',
      '/mapa': 'Mapa del agua',
      '/perfil': 'Mi perfil',
      '/aquahome': 'AquaHome',
      '/reportes': 'Reportes',
      '/suministro': 'Suministro por colonia',
      '/pipas': 'Pipas',
      '/mis-pedidos': 'Mis solicitudes de pipa',
      '/estadisticas': 'Datos de la comunidad',
      '/notificaciones': 'Notificaciones',
      '/operador': 'Operador de pipa',
      '/disponibles': 'Pedidos disponibles',
    };
    document.querySelectorAll('.sidebar-nav a, .topbar a[data-link]').forEach(link => {
      if (link.getAttribute('href') === `#${path}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const title = document.querySelector('.topbar-title');
    if (title) title.textContent = titles[path] || 'Tu comunidad, conectada';

    this.root.innerHTML = `
      <div class="loading">
        <div class="loading-circle"></div>
        <p>Cargando información...</p>
      </div>
    `;

    // Para simular un retraso al cargar y poder ver la animación
    //await new Promise((resolve) => setTimeout(resolve, 500));

    const match = this.matchRoute(path);

    if (!match) {
      const { default: NotFoundView } = await import(
        "../views/NotFoundView.js"
      );

      if (revision !== this.revision) return;
      this.root.innerHTML = NotFoundView();
      document.body.classList.remove('route-pending');
      return;
    }

    const viewModule = match.route.load ? await match.route.load() : match.route.view;
    if (revision !== this.revision) return;

    if (
      typeof viewModule === "object" &&
      typeof viewModule.template === "function"
    ) {
      this.root.innerHTML = viewModule.template(match.params);
      document.body.classList.remove('route-pending');
      document.title = `AquaPaz · ${titles[path] || 'Tu comunidad, conectada'}`;

      if (typeof viewModule.init === "function") {
        const cleanup = await viewModule.init(this.root, { ...match.params, query });
        if (typeof cleanup === 'function') {
          if (revision === this.revision) this.cleanup = cleanup;
          else cleanup();
        }
      }

    } else {
      const html = await viewModule(match.params);
      if (revision !== this.revision) return;
      this.root.innerHTML = html;
      document.body.classList.remove('route-pending');
      document.title = `AquaPaz — ${path}`;
    }
  }

  init() {
    this.render();
  }
}
