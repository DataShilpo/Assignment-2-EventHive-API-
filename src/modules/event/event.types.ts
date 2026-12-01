export type EventRow = {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string; // NUMERIC comes back from pg as a string, e.g. "1500.00"
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
};

export type EventWithOrganizer = Omit<EventRow, "created_at" | "updated_at"> & {
  organizer: { id: number; name: string; email: string };
  created_at: Date;
  updated_at: Date;
};
