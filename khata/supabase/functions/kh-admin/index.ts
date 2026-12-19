// kh-admin: the only place that creates, changes or deletes Khata logins. Runs with the service role
// (inside Supabase only; that key never reaches the browser). Every action except status/bootstrap
// needs a signed-in, active admin.
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGINS = ["https://khata.tanvirtarif.com"];
const EMAIL_DOMAIN = "khata.tanvirtarif.com";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
class Fail extends Error { constructor(m: string, public status = 400) { super(m); } }
const USER_RE = /^[a-z0-9_]{3,30}$/;
const emailOf = (u: string) => `${u}@${EMAIL_DOMAIN}`;
function cleanName(v: unknown) { return String(v ?? "").trim().slice(0, 60); }
function checkPassword(p: unknown) {
  const s = String(p ?? "");
  if (s.length < 8) throw new Fail("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে");
  if (s.length > 72) throw new Fail("পাসওয়ার্ড ৭২ অক্ষরের বেশি হতে পারবে না");
  return s;
}
async function log(user_id: string | null, username: string, action: string, details = "") {
  await db.from("kh_log").insert({ user_id, username, action, details: details.slice(0, 300) });
}
async function profileByName(username: string) {
  const { data, error } = await db.from("kh_profiles").select("*").eq("username", username).maybeSingle();
  if (error) throw error;
  return data;
}
async function requireAdmin(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) throw new Fail("AUTH: আবার লগইন করুন", 401);
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data.user) throw new Fail("AUTH: আবার লগইন করুন", 401);
  const { data: p } = await db.from("kh_profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!p || !p.active) throw new Fail("AUTH: আবার লগইন করুন", 401);
  if (!p.is_admin) throw new Fail("শুধু অ্যাডমিনের জন্য", 403);
  return p;
}
async function createLogin(username: string, password: string, displayName: string, isAdmin: boolean) {
  const attrs = { email: emailOf(username), password, email_confirm: true, app_metadata: { kh: true }, user_metadata: { username } };
  let r = await db.auth.admin.createUser(attrs);
  if (r.error && /already|exists|registered/i.test(r.error.message)) {
    // a leftover login with no profile (e.g. a stray self sign-up): remove it and try once more
    const { data: orphan } = await db.rpc("kh_orphan_user_id", { p_email: emailOf(username) });
    if (orphan) { await db.auth.admin.deleteUser(orphan); r = await db.auth.admin.createUser(attrs); }
  }
  if (r.error || !r.data.user) throw new Fail(r.error ? r.error.message : "লগইন বানানো গেল না");
  const id = r.data.user.id;
  const { error } = await db.from("kh_profiles").insert({ id, username, display_name: displayName || username, is_admin: isAdmin, active: true });
  if (error) { await db.auth.admin.deleteUser(id); throw new Fail(/duplicate/.test(error.message) ? "এই ইউজারনেম আগেই আছে" : error.message); }
  const s = await db.rpc("kh_seed_user", { p_user: id });
  if (s.error) throw s.error;
  return id;
}
const pub = (p: any) => ({ username: p.username, displayName: p.display_name, active: p.active, isAdmin: p.is_admin, lastLogin: p.last_login || "", createdAt: p.created_at });

const actions: Record<string, (req: Request, b: any) => Promise<unknown>> = {
  async status() {
    const { count, error } = await db.from("kh_profiles").select("id", { count: "exact", head: true }).eq("is_admin", true);
    if (error) throw error;
    return { needsSetup: !count };
  },
  async bootstrap(_req, b) {
    const { count } = await db.from("kh_profiles").select("id", { count: "exact", head: true }).eq("is_admin", true);
    if (count) throw new Fail("অ্যাডমিন আগেই তৈরি হয়েছে। লগইন করুন।", 409);
    const username = String(b.username || "").trim().toLowerCase();
    if (!USER_RE.test(username)) throw new Fail("ইউজারনেম: ৩-৩০ অক্ষর, ছোট হাতের ইংরেজি, সংখ্যা বা _");
    const password = checkPassword(b.password);
    const id = await createLogin(username, password, cleanName(b.displayName), true);
    await log(id, username, "setupAdmin");
    return { username };
  },
  async saveUser(req, b) {
    const admin = await requireAdmin(req);
    const d = b.user || {};
    const username = String(d.username || "").trim().toLowerCase();
    if (!USER_RE.test(username)) throw new Fail("ইউজারনেম: ৩-৩০ অক্ষর, ছোট হাতের ইংরেজি, সংখ্যা বা _");
    if (b.isNew) {
      if (await profileByName(username)) throw new Fail("এই ইউজারনেম আগেই আছে");
      const password = checkPassword(d.password);
      await createLogin(username, password, cleanName(d.displayName), false);
      await log(admin.id, admin.username, "adminCreateUser", username);
      return { user: pub(await profileByName(username)) };
    }
    const p = await profileByName(username);
    if (!p) throw new Fail("ইউজার পাওয়া যায়নি", 404);
    const patch: Record<string, unknown> = {};
    if (d.displayName !== undefined) patch.display_name = cleanName(d.displayName);
    if (d.active !== undefined) {
      if (p.is_admin && !d.active) throw new Fail("অ্যাডমিনকে বন্ধ করা যায় না");
      patch.active = !!d.active;
      const r = await db.auth.admin.updateUserById(p.id, { ban_duration: d.active ? "none" : "876000h" });
      if (r.error) throw r.error;
      if (!d.active) await db.rpc("kh_end_sessions", { p_user: p.id });
    }
    if (d.password) {
      const r = await db.auth.admin.updateUserById(p.id, { password: checkPassword(d.password) });
      if (r.error) throw r.error;
      await db.rpc("kh_end_sessions", { p_user: p.id });
    }
    if (Object.keys(patch).length) {
      const { error } = await db.from("kh_profiles").update(patch).eq("id", p.id);
      if (error) throw error;
    }
    await log(admin.id, admin.username, d.password ? "adminResetPassword" : "adminUpdateUser", username);
    return { user: pub(await profileByName(username)) };
  },
  async deleteUser(req, b) {
    const admin = await requireAdmin(req);
    const p = await profileByName(String(b.username || ""));
    if (!p) throw new Fail("ইউজার পাওয়া যায়নি", 404);
    if (p.is_admin) throw new Fail("অ্যাডমিনকে মোছা যায় না");
    if (b.deleteData) {
      const r = await db.auth.admin.deleteUser(p.id); // profile and all data go with it (cascade)
      if (r.error) throw r.error;
    } else {
      await db.auth.admin.updateUserById(p.id, { ban_duration: "876000h" });
      await db.rpc("kh_end_sessions", { p_user: p.id });
      await db.from("kh_profiles").update({ active: false }).eq("id", p.id);
    }
    await log(admin.id, admin.username, "adminDeleteUser", p.username + (b.deleteData ? " (+data)" : " (login off, data kept)"));
    return {};
  },
};

Deno.serve(async (req) => {
  const h = { ...cors(req), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return new Response(JSON.stringify({ ok: false, error: "POST only" }), { status: 405, headers: h });
  try {
    const len = Number(req.headers.get("content-length") || 0);
    if (len > 20000) throw new Fail("অনুরোধ অনেক বড়", 413);
    const b = await req.json().catch(() => ({}));
    const fn = actions[String(b.action || "")];
    if (!fn) throw new Fail("Unknown action", 404);
    return new Response(JSON.stringify({ ok: true, data: await fn(req, b) }), { headers: h });
  } catch (e) {
    const status = e instanceof Fail ? e.status : 500;
    const msg = e instanceof Fail ? e.message : "সার্ভারে সমস্যা হয়েছে";
    if (!(e instanceof Fail)) console.error(e);
    return new Response(JSON.stringify({ ok: false, error: msg }), { status, headers: h });
  }
});
