
import { Routes } from '@angular/router';
import { Home } from './features/home/home';
import { Movimientos } from './features/movimientos/movimientos';
import { Facturas } from './features/facturas/facturas';
import { Informes } from './features/informes/informes';
import { Login } from './features/login/login';

/**
 * Rutas públicas de ContaLite.
 *
 * Cualquier visitante puede navegar por todas las páginas
 * sin necesidad de iniciar sesión.
 *
 * Las operaciones que modifican datos se protegerán
 * posteriormente desde los servicios.
 */
export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home },
  { path: 'movimientos', component: Movimientos },
  { path: 'facturas', component: Facturas },
  { path: 'informes', component: Informes },
  { path: 'login', component: Login },
  { path: '**', redirectTo: 'home' }
];
