export interface ClockParts {
  hours: string;
  minutes: string;
  seconds: string;
  dateLabel: string;
  dateShortLabel: string;
  isoDateTime: string;
  ariaLabel: string;
}

const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

const TURKISH_MONTHS_SHORT = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

const TURKISH_WEEKDAYS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

const TURKISH_WEEKDAYS_SHORT = [
  'Paz',
  'Pzt',
  'Sal',
  'Çar',
  'Per',
  'Cum',
  'Cmt',
] as const;

function pad2(value: number): string {
  return String(Math.floor(Math.max(0, value))).padStart(2, '0');
}

export function formatDigitalClockParts(date: Date): ClockParts {
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());

  const day = date.getDate();
  const monthIdx = date.getMonth();
  const weekdayIdx = date.getDay();

  const dateLabel = `${day} ${TURKISH_MONTHS[monthIdx]} · ${TURKISH_WEEKDAYS[weekdayIdx]}`;
  const dateShortLabel = `${day} ${TURKISH_MONTHS_SHORT[monthIdx]} ${TURKISH_WEEKDAYS_SHORT[weekdayIdx]}`;

  return {
    hours,
    minutes,
    seconds,
    dateLabel,
    dateShortLabel,
    isoDateTime: date.toISOString(),
    ariaLabel: `Saat ${hours}:${minutes}:${seconds}, ${day} ${TURKISH_MONTHS[monthIdx]} ${TURKISH_WEEKDAYS[weekdayIdx]}`,
  };
}

export function formatTurkishDate(date: Date): string {
  return `${date.getDate()} ${TURKISH_MONTHS[date.getMonth()]} ${TURKISH_WEEKDAYS[date.getDay()]}`;
}
