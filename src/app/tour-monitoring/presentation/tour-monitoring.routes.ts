import { Routes } from '@angular/router';
import { monitoringRoleGuard } from './guards/monitoring-role.guard';

const activeTourList = () =>
  import('./views/active-tour-list/active-tour-list').then((m) => m.ActiveTourList);
const activeTourForm = () =>
  import('./views/active-tour-form/active-tour-form').then((m) => m.ActiveTourForm);
const liveMonitoring = () =>
  import('./views/live-monitoring/live-monitoring').then((m) => m.LiveMonitoring);
const guideCurrentTour = () =>
  import('./views/guide-current-tour/guide-current-tour').then((m) => m.GuideCurrentTour);
const touristTourProgress = () =>
  import('./views/tourist-tour-progress/tourist-tour-progress').then(
    (m) => m.TouristTourProgress,
  );
const adminMonitoringDashboard = () =>
  import('./views/admin-monitoring-dashboard/admin-monitoring-dashboard').then(
    (m) => m.AdminMonitoringDashboard,
  );

/**
 * Lazy-loaded route tree for the `tour-monitoring` bounded context with role guards.
 */
export const tourMonitoringRoutes: Routes = [
  {
    path: 'guide',
    canActivate: [monitoringRoleGuard(['GUIDE', 'ADMIN'])],
    loadComponent: guideCurrentTour,
    title: 'TourMate - My Current Tour (Guide)',
  },
  {
    path: 'tourist',
    canActivate: [monitoringRoleGuard(['TOURIST', 'ADMIN'])],
    loadComponent: touristTourProgress,
    title: 'TourMate - My Tour Progress',
  },
  {
    path: 'admin',
    canActivate: [monitoringRoleGuard(['ADMIN'])],
    loadComponent: adminMonitoringDashboard,
    title: 'TourMate - Active Tours Control Center',
  },
  {
    path: 'admin/:id',
    canActivate: [monitoringRoleGuard(['ADMIN'])],
    loadComponent: adminMonitoringDashboard,
    title: 'TourMate - Tour Execution Detail',
  },
  { path: 'live', loadComponent: liveMonitoring, title: 'TourMate - Live monitoring' },
  { path: 'live/:id', loadComponent: liveMonitoring, title: 'TourMate - Live monitoring' },
  { path: 'active-tours', loadComponent: activeTourList },
  { path: 'active-tours/new', loadComponent: activeTourForm },
  { path: 'active-tours/:id/edit', loadComponent: activeTourForm },
  { path: '', redirectTo: '/monitoring/active-tours', pathMatch: 'full' },
];
