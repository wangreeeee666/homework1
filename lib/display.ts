export const dateText = (value: Date) =>
  new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(value);
export const dateParts = (value: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
export function availability(capacity: number, used: number, deadline: Date) {
  if (deadline <= new Date()) return "报名截止";
  return used >= capacity ? "名额已满" : "余 " + (capacity - used) + " 席";
}
