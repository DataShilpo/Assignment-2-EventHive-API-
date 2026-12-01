export type UserRole = "attendee" | "organizer";

export type UserRow = {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
};

/** User without the password hash (safe to return). */
export type PublicUser = Omit<UserRow, "password">;
