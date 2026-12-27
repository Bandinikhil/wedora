import { normalizeName } from "@/lib/wedding";
import { Icon } from "@/features/weddings/shared";

const styles: Record<string, [string, string, string, string]> = {
  "satyanarayana pooja": ["temple", "bg-champagne", "Family prayers", "Family prayers"],
  engagement: ["diamond", "bg-rose-tint", "Exchange of rings", "Exchange of rings"],
  baraat: ["music_note", "bg-lavender-mist", "Wedding procession", "Wedding procession"],
  roka: ["favorite", "bg-rose-tint", "Family gathering", "Family gathering"],
  haldi: ["wb_sunny", "bg-champagne", "Morning turmeric & blessing ceremony", "Turmeric & blessing ceremony"],
  mehndi: ["spa", "bg-sage-tint text-primary", "Henna gathering with family & friends", "Henna gathering"],
  sangeet: ["music_note", "bg-lavender-mist", "Evening of music, dance & dinner", "Music, dance & dinner"],
  wedding: ["favorite", "bg-rose-tint", "Baraat, pheras & main ceremony", "Main ceremony & pheras"],
  reception: [
    "celebration",
    "bg-warm-surface",
    "Evening dinner & formal celebration",
    "Evening dinner celebration",
  ],
};
export function styleFor(name: string) {
  const key = normalizeName(name);
  const [icon, tint, description, short] = Object.hasOwn(styles, key)
    ? styles[key]
    : ["event", "bg-sage-tint", "Custom celebration", "Custom celebration"];
  return { icon, tint, description, short };
}
export function EventIcon({ name }: { name: string }) {
  const { icon, tint } = styleFor(name);
  return (
    <span className={"inline-grid size-10 shrink-0 place-items-center rounded-md " + tint}>
      <Icon name={icon} size={21} />
    </span>
  );
}

export function timeLabel(time: string | null) {
  if (!time) return "Time undecided";
  const [hour, minute] = time.split(":");
  return (Number(hour) % 12 || 12) + ":" + minute + (Number(hour) < 12 ? " AM" : " PM");
}
export function timeRange(event: { time: string | null; endTime: string | null }) {
  return timeLabel(event.time) + (event.endTime ? " – " + timeLabel(event.endTime) : "");
}
export function weekday(date: string) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(new Date(date));
}
