export const taskStatusLabel: Record<string, string> = {
  pending: '待辦',
  in_progress: '進行中',
  completed: '已完成',
  filed: '已申報',
  overdue: '逾期'
};

export const taskStatusColor: Record<string, string> = {
  pending: 'default',
  in_progress: 'processing',
  completed: 'success',
  filed: 'blue',
  overdue: 'error'
};

export function formatDate(value: string | null): string {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString('zh-TW');
}

export function formatDateTimeZh(value: string | null): string {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString('zh-TW', { hour12: false });
}

export function monthOptions() {
  return Array.from({ length: 12 }, (_v, index) => ({
    value: index + 1,
    label: `${index + 1} 月`
  }));
}

export function yearOptions(centerYear = new Date().getFullYear(), range = 3) {
  const options: Array<{ value: number; label: string }> = [];
  for (let year = centerYear - range; year <= centerYear + range; year += 1) {
    options.push({ value: year, label: `${year} 年` });
  }
  return options;
}
