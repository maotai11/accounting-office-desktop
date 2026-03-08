export type BaseTaskStatus = 'pending' | 'in_progress' | 'completed' | 'filed';
export type EffectiveTaskStatus = BaseTaskStatus | 'overdue';

export const CLOSED_STATUSES: BaseTaskStatus[] = ['completed', 'filed'];

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map((part) => Number(part));
  return new Date(year, (month || 1) - 1, day || 1);
}

function startOfToday(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getEffectiveTaskStatus(
  status: BaseTaskStatus,
  dueDate: string | null,
  now: Date = new Date()
): EffectiveTaskStatus {
  if (!dueDate || CLOSED_STATUSES.includes(status)) {
    return status;
  }

  const due = parseDateOnly(dueDate);
  if (due.getTime() < startOfToday(now).getTime()) {
    return 'overdue';
  }

  return status;
}

export function isUpcomingDue(
  status: BaseTaskStatus,
  dueDate: string | null,
  now: Date = new Date(),
  upcomingDays = 7
): boolean {
  if (!dueDate || CLOSED_STATUSES.includes(status)) {
    return false;
  }

  const due = parseDateOnly(dueDate);
  const today = startOfToday(now);
  const max = new Date(today);
  max.setDate(max.getDate() + upcomingDays);

  return due.getTime() >= today.getTime() && due.getTime() <= max.getTime();
}
