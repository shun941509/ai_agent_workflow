import type {User} from './auth';

export function studioOperatorIds() {
  return process.env.STUDIO_ADMIN_IDS?.split(',') ?? [];
}

export function isStudioOperator(user: User) {
  return Boolean(user.login && studioOperatorIds().includes(user.id));
}
