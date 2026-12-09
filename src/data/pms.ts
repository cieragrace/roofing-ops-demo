import type { PM } from "./types";

function pm(name: string, territory: string, phoneTail: string): PM {
  const [firstName, lastName] = name.split(" ");
  return {
    id: name.toLowerCase().replace(/[^a-z]+/g, "-"),
    name,
    firstName,
    initials: `${firstName[0]}${lastName[0]}`,
    territory,
    email: `${firstName.toLowerCase()}@example.com`,
    phone: `(303) 555-${phoneTail}`,
  };
}

/** Project managers (fictional). Order is the display order on charts. */
export const pms: PM[] = [
  pm("Marisol Vance", "West metro", "0111"),
  pm("Theo Lindqvist", "North metro", "0112"),
  pm("Priya Raman", "West metro", "0113"),
  pm("Declan Okafor", "South metro", "0114"),
  pm("Hannah Whitlock", "Foothills", "0115"),
  pm("Jonah Castellan", "South metro", "0116"),
  pm("Renee Abernathy", "North metro", "0117"),
  pm("Caleb Sorensen", "Foothills", "0118"),
];

export const pmById: Record<string, PM> = Object.fromEntries(pms.map((p) => [p.id, p]));
