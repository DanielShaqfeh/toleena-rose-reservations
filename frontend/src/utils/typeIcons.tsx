import type { ReactElement, SVGProps } from "react";
import type { ReservationType } from "../types/reservation";
import { MoonIcon, SleepingBedIcon, SparklesIcon, StarIcon, SunIcon } from "../components/icons";

// One glance-able icon per package type — mirrors the "sun for morning"
// mental model wherever package types are listed (the calendar's day-cell
// badges, the settings pricing cards, and anywhere else that benefits from
// a quick visual instead of reading the label).
export const TYPE_ICONS: Record<ReservationType, (props: SVGProps<SVGSVGElement>) => ReactElement> = {
  morning: SunIcon,
  night: MoonIcon,
  fullDay: SleepingBedIcon,
  party: SparklesIcon,
  eidAdha: StarIcon,
};
