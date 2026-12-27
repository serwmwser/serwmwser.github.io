// Подпись под сообщением в мессенджере: дата и время отправки.
export function messageStamp(t: number, ru: boolean) {
  const d = new Date(t);
  const loc = ru ? "ru-RU" : "en-US";
  const date = d.toLocaleDateString(loc, { day: "2-digit", month: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
  return `${date}, ${time}`;
}
