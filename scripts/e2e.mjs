// End-to-end test: run against an EMPTY database.
//   npm run dev            (in one terminal)
//   npm run test:e2e       (in another)
// Optional: BASE_URL=http://localhost:5000 npm run test:e2e
const BASE = (process.env.BASE_URL ?? "http://localhost:5000") + "/api/v1";
let pass = 0, fail = 0;
const failures = [];

const call = async (method, path, { token, raw, body } = {}) => {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = raw ? token : `Bearer ${token}`;
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
};
const check = (name, cond, extra = "") => {
  if (cond) pass++; else { fail++; failures.push(name + (extra ? "  -> " + extra : "")); }
};
const eq = (name, actual, expected) => check(name, JSON.stringify(actual) === JSON.stringify(expected), `got ${JSON.stringify(actual)} expected ${JSON.stringify(expected)}`);

const future = (ms) => new Date(Date.now() + ms).toISOString();
const evBody = (o = {}) => ({ title: "TypeScript Advanced Architecture", description: "Deep dive into enterprise TS patterns.", category: "tech", date: "2026-12-10T10:00:00.000Z", location: "Dhaka Tech Hub", total_seats: 50, price: 1500.0, ...o });

// ---------- AUTH ----------
let r = await call("POST", "/auth/signup", { body: { name: "Sarah Connor", email: "Sarah@EventHive.com", password: "securePassword123", role: "organizer" } });
eq("signup organizer 201", r.status, 201);
eq("signup message", r.json?.message, "User registered successfully");
eq("signup keys", Object.keys(r.json?.data ?? {}).sort(), ["created_at", "email", "id", "name", "role", "updated_at"]);
eq("signup email lowercased", r.json?.data?.email, "sarah@eventhive.com");
check("signup no password", !("password" in (r.json?.data ?? {})));
const org1 = r.json.data;

r = await call("POST", "/auth/signup", { body: { name: "Org Two", email: "org2@eventhive.com", password: "password123", role: "organizer" } });
const org2 = r.json.data;
r = await call("POST", "/auth/signup", { body: { name: "Alice", email: "alice@eventhive.com", password: "password123" } });
eq("signup default role attendee", r.json?.data?.role, "attendee");
const alice = r.json.data;
r = await call("POST", "/auth/signup", { body: { name: "Bob", email: "bob@eventhive.com", password: "password123", role: "attendee" } });
const bob = r.json.data;

r = await call("POST", "/auth/signup", { body: { name: "Dup", email: "sarah@eventhive.com", password: "password123" } });
eq("signup duplicate 409", r.status, 409);
r = await call("POST", "/auth/signup", { body: { name: "X", email: "not-an-email", password: "123", role: "admin" } });
eq("signup invalid 400", r.status, 400);
eq("signup invalid shape", [r.json?.success, r.json?.message, Array.isArray(r.json?.errors)], [false, "Validation Error", true]);
check("signup errors have field+message", r.json?.errors?.every((e) => e.field && e.message), JSON.stringify(r.json?.errors));
r = await call("POST", "/auth/signup", { body: {} });
eq("signup empty body 400", r.status, 400);

const login = async (email, password) => call("POST", "/auth/login", { body: { email, password } });
r = await login("sarah@eventhive.com", "securePassword123");
eq("login 200", r.status, 200);
eq("login message", r.json?.message, "Login successful");
eq("login user keys", Object.keys(r.json?.data?.user ?? {}).sort(), ["email", "id", "name", "role"]);
const tOrg1 = r.json.data.token;
const tOrg2 = (await login("org2@eventhive.com", "password123")).json.data.token;
const tAlice = (await login("alice@eventhive.com", "password123")).json.data.token;
const tBob = (await login("bob@eventhive.com", "password123")).json.data.token;
const wrongPw = await login("sarah@eventhive.com", "wrong");
const noUser = await login("ghost@eventhive.com", "wrong");
eq("login wrong pw 401", wrongPw.status, 401);
eq("login unknown 401", noUser.status, 401);
eq("login same message", wrongPw.json?.message, noUser.json?.message);
r = await call("POST", "/auth/login", { body: { email: "bad" } });
eq("login validation 400", r.status, 400);

// ---------- EVENTS ----------
r = await call("POST", "/events", { body: evBody() });
eq("create event no token 401", r.status, 401);
r = await call("POST", "/events", { token: tAlice, body: evBody() });
eq("create event attendee 403", r.status, 403);
r = await call("POST", "/events", { token: tOrg1, body: evBody({ total_seats: 0 }) });
eq("create event seats 0 -> 400", r.status, 400);
r = await call("POST", "/events", { token: tOrg1, body: evBody({ price: -5 }) });
eq("create event negative price -> 400", r.status, 400);
r = await call("POST", "/events", { token: tOrg1, body: evBody({ price: 10.999 }) });
eq("create event 3 decimals -> 400", r.status, 400);
r = await call("POST", "/events", { token: tOrg1, body: { title: "x" } });
eq("create event missing fields -> 400", r.status, 400);
r = await call("POST", "/events", { token: tOrg1, body: evBody({ organizer_id: org2.id, available_seats: 1 }) });
eq("create event 201", r.status, 201);
eq("create event message", r.json?.message, "Event created successfully");
eq("create: organizer from token", r.json?.data?.organizer_id, org1.id);
eq("create: available = total", r.json?.data?.available_seats, 50);
eq("create: price string", r.json?.data?.price, "1500.00");
eq("create: date iso", r.json?.data?.date, "2026-12-10T10:00:00.000Z");
eq("create: keys", Object.keys(r.json?.data ?? {}).sort(), ["available_seats", "category", "created_at", "date", "description", "id", "location", "organizer_id", "price", "title", "total_seats", "updated_at"]);
const ev1 = r.json.data;
// raw token header (without Bearer)
r = await call("POST", "/events", { token: tOrg2, raw: true, body: evBody({ title: "Rock Night", description: "Live music 100% fun", category: "music", price: 0 }) });
eq("create with raw token 201", r.status, 201);
eq("free event price", r.json?.data?.price, "0.00");
const ev2 = r.json.data;

r = await call("GET", "/events");
eq("list 200", r.status, 200);
eq("list newest first", r.json?.data?.map((e) => e.id), [ev2.id, ev1.id]);
r = await call("GET", "/events?search=typescript");
eq("search title ci", r.json?.data?.map((e) => e.id), [ev1.id]);
r = await call("GET", "/events?search=LIVE%20MUSIC");
eq("search description ci", r.json?.data?.map((e) => e.id), [ev2.id]);
r = await call("GET", "/events?search=100%25");
eq("search literal %", r.json?.data?.map((e) => e.id), [ev2.id]);
r = await call("GET", "/events?search=%25");
eq("search lone % is literal", r.json?.data?.map((e) => e.id), [ev2.id]);
r = await call("GET", "/events?search=zzzzzz");
eq("search none -> []", [r.status, r.json?.data], [200, []]);
r = await call("GET", "/events?search='; DROP TABLE events;--");
eq("sql injection attempt harmless", [r.status, r.json?.data], [200, []]);
r = await call("GET", "/events?search=");
eq("empty search = all", r.json?.data?.length, 2);

r = await call("GET", `/events/${ev1.id}`);
eq("get one 200", r.status, 200);
eq("get one organizer", r.json?.data?.organizer, { id: org1.id, name: "Sarah Connor", email: "sarah@eventhive.com" });
eq("get one has organizer_id", r.json?.data?.organizer_id, org1.id);
r = await call("GET", "/events/abc");
eq("get one invalid id 400", r.status, 400);
r = await call("GET", "/events/999999");
eq("get one missing 404", r.status, 404);
r = await call("GET", "/events/99999999999");
eq("get one huge id 400", r.status, 400);

// update
r = await call("PATCH", `/events/${ev1.id}`, { body: { title: "x" } });
eq("update no token 401", r.status, 401);
r = await call("PATCH", `/events/${ev1.id}`, { token: tAlice, body: { title: "x" } });
eq("update attendee 403", r.status, 403);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg2, body: { title: "x" } });
eq("update other organizer 403", r.status, 403);
r = await call("PATCH", "/events/999999", { token: tOrg1, body: { title: "x" } });
eq("update missing 404", r.status, 404);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: {} });
eq("update empty body 400", r.status, 400);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { organizer_id: 99 } });
eq("update only-unknown fields 400", r.status, 400);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { total_seats: -1 } });
eq("update invalid seats 400", r.status, 400);
// --- check order: exists (404) first, then permission (403), then body validation (400)
r = await call("PATCH", "/events/999999", { token: tAlice, body: { title: "x" } });
eq("attendee update nonexistent -> 404 (exists first)", r.status, 404);
r = await call("DELETE", "/events/999999", { token: tAlice });
eq("attendee delete nonexistent -> 404 (exists first)", r.status, 404);
r = await call("PATCH", `/events/${ev1.id}`, { token: tAlice, body: {} });
eq("attendee update existing + empty body -> 403 (permission before body)", r.status, 403);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg2, body: { total_seats: -1 } });
eq("other organizer + invalid body -> 403", r.status, 403);
r = await call("PATCH", "/events/999999", { token: tOrg1, body: {} });
eq("owner role + nonexistent + empty body -> 404", r.status, 404);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { total_seats: -1 } });
eq("owner invalid body shape", [r.status, r.json?.success, r.json?.message, r.json?.errors?.[0]?.field], [400, false, "Validation Error", "total_seats"]);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: {} });
eq("owner empty body field", [r.status, r.json?.errors?.[0]?.field], [400, "body"]);
for (const bad of ["0", "-1", "1.5", "1e3", "%201", "abc", "99999999999"]) {
  const x = await call("GET", `/events/${bad}`);
  eq(`invalid id '${bad}' -> 400`, x.status, 400);
}
const before = ev1.updated_at;
await new Promise((s) => setTimeout(s, 20));
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { title: "TypeScript Masterclass", total_seats: 60 } });
eq("update 200", r.status, 200);
eq("update title", r.json?.data?.title, "TypeScript Masterclass");
eq("update seats", [r.json?.data?.total_seats, r.json?.data?.available_seats], [60, 60]);
eq("update untouched price", r.json?.data?.price, "1500.00");
check("updated_at refreshed", new Date(r.json?.data?.updated_at) > new Date(before));

// ---------- BOOKINGS ----------
r = await call("POST", "/bookings", { body: { event_id: ev1.id, tickets_booked: 1 } });
eq("book no token 401", r.status, 401);
r = await call("POST", "/bookings", { token: "garbage", body: { event_id: ev1.id, tickets_booked: 1 } });
eq("book bad token 401", r.status, 401);
r = await call("POST", "/bookings", { token: tOrg1, body: { event_id: ev1.id, tickets_booked: 1 } });
eq("organizer books own event 403", r.status, 403);
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: 999999, tickets_booked: 1 } });
eq("book missing event 404", r.status, 404);
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: ev1.id, tickets_booked: 0 } });
eq("book 0 tickets 400", r.status, 400);
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: ev1.id, tickets_booked: 1.5 } });
eq("book fractional tickets 400", r.status, 400);
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: ev1.id } });
eq("book missing tickets 400", r.status, 400);
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: ev1.id, tickets_booked: 61 } });
eq("book too many 400", r.status, 400);
eq("book too many message", r.json?.message, "Insufficient available seats for this event");

r = await call("POST", "/bookings", { token: tAlice, body: { event_id: ev1.id, tickets_booked: 2 } });
eq("book 201", r.status, 201);
eq("book message", r.json?.message, "Tickets booked successfully");
eq("book total_price", r.json?.data?.total_price, "3000.00");
eq("book status", r.json?.data?.status, "confirmed");
eq("book attendee from token", r.json?.data?.attendee_id, alice.id);
eq("book keys", Object.keys(r.json?.data ?? {}).sort(), ["attendee_id", "created_at", "event_id", "id", "status", "tickets_booked", "total_price", "updated_at"]);
const bk1 = r.json.data;
r = await call("GET", `/events/${ev1.id}`);
eq("seats decremented", r.json?.data?.available_seats, 58);

// organizer (org2) can book someone else's event
r = await call("POST", "/bookings", { token: tOrg2, body: { event_id: ev1.id, tickets_booked: 1 } });
eq("organizer books other's event 201", r.status, 201);
const bkOrg2 = r.json.data;
r = await call("POST", "/bookings", { token: tBob, body: { event_id: ev2.id, tickets_booked: 3 } });
eq("free event booking price", r.json?.data?.total_price, "0.00");

// past event
r = await call("POST", "/events", { token: tOrg1, body: evBody({ title: "Past Event", date: "2020-01-01T10:00:00.000Z" }) });
eq("can create past event", r.status, 201);
const evPast = r.json.data;
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: evPast.id, tickets_booked: 1 } });
eq("book past event 400", r.status, 400);

// list bookings
r = await call("GET", "/bookings", { token: tAlice });
eq("my bookings 200", r.status, 200);
eq("my bookings only own", r.json?.data?.map((b) => b.id), [bk1.id]);
eq("my bookings shape", r.json?.data?.[0], { id: bk1.id, event: { id: ev1.id, title: "TypeScript Masterclass", date: "2026-12-10T10:00:00.000Z", location: "Dhaka Tech Hub" }, tickets_booked: 2, total_price: "3000.00", status: "confirmed", created_at: bk1.created_at });
r = await call("GET", "/bookings", { token: tBob });
eq("bob sees only his", r.json?.data?.length, 1);
r = await call("GET", "/bookings", { token: tOrg1 });
eq("empty list -> []", [r.status, r.json?.data], [200, []]);
r = await call("GET", "/bookings");
eq("my bookings no token 401", r.status, 401);

// update vs sold
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { total_seats: 2 } });
eq("shrink below sold (3) -> 400", r.status, 400);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { total_seats: 3 } });
eq("shrink to exactly sold ok", [r.status, r.json?.data?.available_seats], [200, 0]);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { total_seats: 60, price: 2000 } });
eq("grow: available = 60 - 3", r.json?.data?.available_seats, 57);
r = await call("PATCH", `/events/${ev1.id}`, { token: tOrg1, body: { title: "Renamed again" } });
eq("no total_seats keeps available", r.json?.data?.available_seats, 57);
r = await call("GET", "/bookings", { token: tAlice });
eq("price change doesn't touch old bookings", r.json?.data?.[0]?.total_price, "3000.00");

// delete with confirmed bookings
r = await call("DELETE", `/events/${ev1.id}`, { token: tOrg1 });
eq("delete w/ confirmed bookings 400", r.status, 400);
r = await call("DELETE", `/events/${ev1.id}`, { token: tOrg2 });
eq("delete other's event 403", r.status, 403);
r = await call("DELETE", `/events/${ev1.id}`, { token: tAlice });
eq("delete attendee 403", r.status, 403);
r = await call("DELETE", "/events/999999", { token: tOrg1 });
eq("delete missing 404", r.status, 404);

// cancel
r = await call("PATCH", "/bookings/abc/cancel", { token: tAlice });
eq("cancel invalid id 400", r.status, 400);
r = await call("PATCH", "/bookings/999999/cancel", { token: tAlice });
eq("cancel missing 404", r.status, 404);
r = await call("PATCH", `/bookings/${bk1.id}/cancel`, { token: tBob });
eq("cancel other's booking 403", r.status, 403);
r = await call("PATCH", `/bookings/${bk1.id}/cancel`);
eq("cancel no token 401", r.status, 401);
r = await call("PATCH", `/bookings/${bk1.id}/cancel`, { token: tAlice });
eq("cancel 200", r.status, 200);
eq("cancel message", r.json?.message, "Booking cancelled successfully");
eq("cancel status", r.json?.data?.status, "cancelled");
check("cancel updated_at refreshed", new Date(r.json?.data?.updated_at) > new Date(bk1.updated_at));
r = await call("GET", `/events/${ev1.id}`);
eq("seats restored", r.json?.data?.available_seats, 59);
r = await call("PATCH", `/bookings/${bk1.id}/cancel`, { token: tAlice });
eq("cancel twice 409", r.status, 409);
r = await call("GET", "/bookings", { token: tAlice });
eq("cancelled booking still listed", r.json?.data?.[0]?.status, "cancelled");

// cancel after event started
r = await call("POST", "/events", { token: tOrg1, body: evBody({ title: "Starts soon", date: future(2500) }) });
const evSoon = r.json.data;
r = await call("POST", "/bookings", { token: tAlice, body: { event_id: evSoon.id, tickets_booked: 1 } });
eq("book soon event 201", r.status, 201);
const bkSoon = r.json.data;
await new Promise((s) => setTimeout(s, 3000));
r = await call("PATCH", `/bookings/${bkSoon.id}/cancel`, { token: tAlice });
eq("cancel after start 400", r.status, 400);

// cancel remaining confirmed ones then delete event (cascade)
await call("PATCH", `/bookings/${bkOrg2.id}/cancel`, { token: tOrg2 });
r = await call("GET", "/bookings", { token: tBob });
const bobBk = r.json.data[0];
r = await call("GET", `/events/${ev1.id}`);
eq("all seats back", r.json?.data?.available_seats, 60);
r = await call("DELETE", `/events/${ev1.id}`, { token: tOrg1 });
eq("delete w/ only cancelled bookings 200", [r.status, r.json?.message, r.json?.data], [200, "Event deleted successfully", null]);
r = await call("GET", `/events/${ev1.id}`);
eq("deleted event 404", r.status, 404);
r = await call("GET", "/bookings", { token: tAlice });
eq("cascade removed cancelled bookings", r.json?.data?.map((b) => b.id).includes(bk1.id), false);

// ---------- CONCURRENCY ----------
r = await call("POST", "/events", { token: tOrg1, body: evBody({ title: "Last seats", total_seats: 5, price: 10 }) });
const evRace = r.json.data;
const results = await Promise.all(Array.from({ length: 12 }, () => call("POST", "/bookings", { token: tAlice, body: { event_id: evRace.id, tickets_booked: 1 } })));
const ok = results.filter((x) => x.status === 201).length;
const rejected = results.filter((x) => x.status === 400).length;
eq("race: exactly 5 succeed", ok, 5);
eq("race: 7 rejected", rejected, 7);
r = await call("GET", `/events/${evRace.id}`);
eq("race: available_seats 0 (not negative)", r.json?.data?.available_seats, 0);

// concurrent cancel of same booking -> one 200, rest 409
const raceBookings = (await call("GET", "/bookings", { token: tAlice })).json.data.filter((b) => b.event.id === evRace.id);
const target = raceBookings[0];
const cancels = await Promise.all(Array.from({ length: 5 }, () => call("PATCH", `/bookings/${target.id}/cancel`, { token: tAlice })));
eq("race cancel: one 200", cancels.filter((x) => x.status === 200).length, 1);
eq("race cancel: others 409", cancels.filter((x) => x.status === 409).length, 4);
r = await call("GET", `/events/${evRace.id}`);
eq("race cancel: seats restored once", r.json?.data?.available_seats, 1);

// misc
r = await fetch(BASE + "/nope");
eq("unknown route 404", r.status, 404);
r = await fetch(BASE + "/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{oops" });
eq("bad json 400", r.status, 400);

console.log(`\nPASSED: ${pass}   FAILED: ${fail}`);
if (fail) { console.log("\nFAILURES:"); failures.forEach((f) => console.log(" - " + f)); }
process.exit(fail ? 1 : 0);
