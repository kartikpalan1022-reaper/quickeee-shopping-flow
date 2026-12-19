import type { DeliverySlot } from "@/lib/types";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function istCalendarDay(now: Date): Date {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()),
  );
}

function isoDate(day: Date): string {
  const year = day.getUTCFullYear();
  const month = String(day.getUTCMonth() + 1).padStart(2, "0");
  const date = String(day.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

const SLOT_DEFINITIONS = [
  { id: "d1-am", dayOffset: 1, window: "10 AM – 1 PM", windowLabel: "Morning" },
  { id: "d1-pm", dayOffset: 1, window: "5 PM – 8 PM", windowLabel: "Evening" },
  { id: "d2-am", dayOffset: 2, window: "10 AM – 1 PM", windowLabel: "Morning" },
  { id: "d2-pm", dayOffset: 2, window: "5 PM – 8 PM", windowLabel: "Evening" },
] as const;

/** Four mocked delivery windows for tomorrow and the day after, in IST. */
export function getDeliverySlots(now: Date = new Date()): DeliverySlot[] {
  const today = istCalendarDay(now);
  return SLOT_DEFINITIONS.map((definition) => {
    const day = new Date(today.getTime() + definition.dayOffset * DAY_MS);
    const dayLabel = dayFormatter.format(day);
    return {
      id: definition.id,
      dayLabel,
      window: definition.window,
      label: `${dayLabel} · ${definition.window}`,
      estimatedDeliveryDate: isoDate(day),
    };
  });
}

export function getSlotById(
  slotId: string,
  now: Date = new Date(),
): DeliverySlot | null {
  return getDeliverySlots(now).find((slot) => slot.id === slotId) ?? null;
}
