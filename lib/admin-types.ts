import type { MotoCategory, Variant, MotoColor } from "@/data/motorcycles";

/** A bike as the admin dashboard sees it — includes the DB id + flags.
 *  Lives in its own module (no "server-only") so client components can
 *  import the types without pulling in the server data layer. */
export type AdminBike = {
  id: string;
  slug: string;
  name: string;
  category: MotoCategory;
  year: number;
  shortDesc: string;
  description: string;
  variants: Variant[];
  images: string[];
  colors: MotoColor[];
  features: string[];
  featured: boolean;
  isNew: boolean;
  sortOrder: number;
};

export type BikeInput = Omit<AdminBike, "id" | "slug" | "sortOrder"> &
  Partial<Pick<AdminBike, "sortOrder">>;

export type LogAction = "create" | "update" | "delete";
export type LogEntry = { id: string; action: LogAction; bikeName: string; at: string };
