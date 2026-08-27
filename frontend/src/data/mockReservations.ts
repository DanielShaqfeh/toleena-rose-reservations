import type { Reservation, ReservationStatus, ReservationType } from "../types/reservation";

const CLIENT_NAMES = [
  "Layla Haddad",
  "Omar Nasser",
  "Sarah Ahmed",
  "Yousef Khalil",
  "Rania Saleh",
  "Karim Fares",
  "Dina Mansour",
  "Ahmad Zayed",
  "Noor Habib",
  "Fadi Kassem",
  "Maya Sultan",
  "Tariq Odeh",
  "Hala Barakat",
  "Samer Rifai",
  "Lina Qasem",
  "Ziad Homsi",
  "Reem Darwish",
  "Bilal Saad",
  "Yasmin Fakhoury",
  "Nabil Chami",
];

const TYPES: ReservationType[] = ["morning", "night", "fullDay", "party", "eidAdha"];
const STATUS_WEIGHTS: { status: ReservationStatus; weight: number }[] = [
  { status: "confirmed", weight: 4 },
  { status: "completed", weight: 4 },
  { status: "pending", weight: 3 },
  { status: "cancelled", weight: 1 },
  { status: "noShow", weight: 1 },
];

const TYPE_TIMES: Record<ReservationType, { entryTime: string; exitTime: string }> = {
  morning: { entryTime: "10:00 AM", exitTime: "4:00 PM" },
  night: { entryTime: "5:00 PM", exitTime: "11:00 PM" },
  fullDay: { entryTime: "10:00 AM", exitTime: "11:00 AM (+1 day)" },
  party: { entryTime: "6:00 PM", exitTime: "12:00 AM" },
  eidAdha: { entryTime: "9:00 AM", exitTime: "9:00 PM" },
};

const TYPE_BASE_PRICE: Record<ReservationType, number> = {
  morning: 180,
  night: 210,
  fullDay: 320,
  party: 380,
  eidAdha: 450,
};

const NOTE_EXAMPLES = [
  "Requested extra towels and pool floats.",
  "Celebrating a birthday — bringing a cake.",
  "Vegetarian catering requested.",
  "Please prepare early check-in if possible.",
  "Group includes elderly guests, ground-floor access needed.",
  "Client asked for a quieter chalet away from the pool area.",
  "Repeat client — VIP treatment requested.",
  "Bringing extra decorations for a proposal.",
];

function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick<T>(rng: () => number, entries: { status: T; weight: number }[]): T {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let roll = rng() * total;
  for (const entry of entries) {
    if (roll < entry.weight) return entry.status;
    roll -= entry.weight;
  }
  return entries[entries.length - 1].status;
}

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function partySizeFor(type: ReservationType, rng: () => number) {
  if (type === "eidAdha") return 15 + Math.floor(rng() * 30);
  if (type === "party") return 8 + Math.floor(rng() * 25);
  return 2 + Math.floor(rng() * 8);
}

function phoneFor(rng: () => number) {
  const prefix = rng() > 0.5 ? "79" : "77";
  const rest = Array.from({ length: 7 }, () => Math.floor(rng() * 10)).join("");
  return `+962 ${prefix} ${rest.slice(0, 3)} ${rest.slice(3)}`;
}

function amountPaidFor(status: ReservationStatus, totalPrice: number, rng: () => number) {
  if (status === "completed") return totalPrice;
  if (status === "cancelled") return 0;
  if (status === "noShow") return Math.round((totalPrice * (0.2 + rng() * 0.2)) / 5) * 5;
  if (status === "confirmed") return Math.round((totalPrice * (0.5 + rng() * 0.5)) / 5) * 5;
  return Math.round((totalPrice * (0.2 + rng() * 0.3)) / 5) * 5; // pending
}

function notesFor(rng: () => number) {
  return rng() > 0.7 ? NOTE_EXAMPLES[Math.floor(rng() * NOTE_EXAMPLES.length)] : "";
}

function ticketIssuedDateFor(status: ReservationStatus, dateStr: string, rng: () => number) {
  const issueChance = status === "confirmed" ? 0.65 : status === "pending" ? 0.15 : 0.5;
  if (rng() > issueChance) return null;

  const daysBefore = 1 + Math.floor(rng() * 10);
  const issued = new Date(`${dateStr}T00:00:00`);
  issued.setDate(issued.getDate() - daysBefore);
  return `${issued.getFullYear()}-${pad(issued.getMonth() + 1)}-${pad(issued.getDate())}`;
}

function generate(): Reservation[] {
  const rng = mulberry32(20260819);
  const reservations: Reservation[] = [];

  // Spread reservations across May 2026 through October 2026, centered on "today" (Aug 19, 2026).
  const months = [5, 6, 7, 8, 9, 10];

  let counter = 1;
  for (const month of months) {
    const daysInMonth = new Date(2026, month, 0).getDate();
    const countThisMonth = 6 + Math.floor(rng() * 6);

    const usedDays = new Set<number>();
    for (let i = 0; i < countThisMonth; i++) {
      let day = 1 + Math.floor(rng() * daysInMonth);
      let attempts = 0;
      while (usedDays.has(day) && attempts < 5) {
        day = 1 + Math.floor(rng() * daysInMonth);
        attempts++;
      }
      usedDays.add(day);

      const type = TYPES[Math.floor(rng() * TYPES.length)];
      // Guarantee at least one cancelled and one no-show example per month.
      const status = i === 0 ? "cancelled" : i === 1 ? "noShow" : weightedPick(rng, STATUS_WEIGHTS);
      const priceBeforeDiscount = TYPE_BASE_PRICE[type];
      const hasDiscount = rng() > 0.7;
      const discountAmount = hasDiscount ? Math.round((priceBeforeDiscount * (0.05 + rng() * 0.15)) / 5) * 5 : 0;
      const { entryTime, exitTime } = TYPE_TIMES[type];
      const totalPrice = priceBeforeDiscount - discountAmount;
      const date = `2026-${pad(month)}-${pad(day)}`;

      reservations.push({
        id: `RSV-${counter.toString().padStart(4, "0")}`,
        clientName: CLIENT_NAMES[Math.floor(rng() * CLIENT_NAMES.length)],
        clientPhone: phoneFor(rng),
        type,
        date,
        entryTime,
        exitTime,
        numberOfPeople: partySizeFor(type, rng),
        status,
        priceBeforeDiscount,
        discountAmount,
        totalPrice,
        amountPaid: amountPaidFor(status, totalPrice, rng),
        notes: notesFor(rng),
        ticketIssuedDate: ticketIssuedDateFor(status, date, rng),
      });
      counter++;
    }
  }

  return reservations.sort((a, b) => a.date.localeCompare(b.date));
}

export const MOCK_RESERVATIONS: Reservation[] = generate();
