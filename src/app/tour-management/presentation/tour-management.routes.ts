import {Routes} from '@angular/router';

const tourList = () => import('./views/tour-list/tour-list').then(m => m.TourList)
const tourForm = () => import('./views/tour-form/tour-form').then(m => m.TourForm)
const tourScheduleList = () => import('./views/tour-schedule-list/tour-schedule-list').then(m => m.TourScheduleList)
const tourScheduleForm = () => import('./views/tour-schedule-form/tour-schedule-form').then(m => m.TourScheduleForm)
const checkpointList = () => import('./views/checkpoint-list/checkpoint-list').then(m => m.CheckpointList)
const checkpointForm = () => import('./views/checkpoint-form/checkpoint-form').then(m => m.CheckpointForm)
const participantForm = () => import('./views/participant-form/participant-form').then(m => m.ParticipantForm)
const participantList = () => import('./views/participant-list/participant-list').then(m => m.ParticipantList)

export const tourManagementRoutes: Routes = [
  { path: 'tours', loadComponent: tourList },
  { path: 'tours/new', loadComponent: tourForm },
  { path: 'tours/:id/edit', loadComponent: tourForm },
  { path: 'tours/:id/checkpoints', loadComponent: checkpointList },
  { path: 'tours/:id/checkpoints/new', loadComponent: checkpointForm },
  { path: 'tour-schedules', loadComponent: tourScheduleList },
  { path: 'tour-schedules/new', loadComponent: tourScheduleForm },
  { path: 'tour-schedules/:id/participants', loadComponent: participantList },
  { path: 'tour-schedules/:id/participants/new', loadComponent: participantForm },
  { path: 'tour-schedules/:id/edit', loadComponent: tourScheduleForm },
  { path: '', redirectTo: '/management/tours', pathMatch: 'full' },
];
