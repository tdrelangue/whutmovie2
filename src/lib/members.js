import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { authenticateUser, clearSessionCookie, createSession, deleteSession, getCurrentUser, hashPassword, setSessionCookie, verifyPassword } from "./auth";
import { cleanUsername } from "./account-rules";

// Visitors' accounts. They live in their own table with their own cookie, so
// nothing that checks for an admin (auth.js) can ever accept a visitor.

const MEMBER_COOKIE = "whutmovie_member";
const ADMIN_COOKIE = "whutmovie_session";
const MEMBER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

/** Signs a visitor in on this browser. */
async function startMemberSession(memberId) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + MEMBER_SESSION_MS);
  await prisma.memberSession.create({ data: { memberId, tokenHash: hashToken(token), expiresAt } });
  (await cookies()).set(MEMBER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
}

async function currentMember() {
  const token = (await cookies()).get(MEMBER_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.memberSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { member: { select: { id: true, username: true } } },
  });
  return session && session.expiresAt > new Date() ? session.member : null;
}

/**
 * Who is signed in on the public site: an admin, a visitor, or nobody.
 * Never use this to protect admin pages: that's requireAdmin() in auth.js.
 * @returns {Promise<{ id: string, username: string, isAdmin: boolean } | null>}
 */
export async function getViewer() {
  const admin = await getCurrentUser();
  if (admin) return { id: admin.id, username: admin.username, isAdmin: true };
  const member = await currentMember();
  return member ? { ...member, isAdmin: false } : null;
}

/** Signs this browser out of both kinds of account. */
export async function signOut() {
  const store = await cookies();
  const adminToken = store.get(ADMIN_COOKIE)?.value;
  const memberToken = store.get(MEMBER_COOKIE)?.value;
  if (adminToken) await deleteSession(adminToken);
  if (memberToken) await prisma.memberSession.deleteMany({ where: { tokenHash: hashToken(memberToken) } });
  await clearSessionCookie();
  store.delete(MEMBER_COOKIE);
}

/**
 * Creates a visitor's account and signs it in.
 * @param {{ username: string, password: string }} account already checked by readNewAccount
 * @returns {Promise<boolean>} false when the username is taken
 */
export async function signUp({ username, password }) {
  const admin = await prisma.adminUser.findFirst({ where: { username: { equals: username, mode: "insensitive" } }, select: { id: true } });
  if (admin) return false;
  const passwordHash = await hashPassword(password);
  let member;
  try {
    member = await prisma.member.create({ data: { username, passwordHash } });
  } catch (error) {
    if (error?.code === "P2002") return false; // unique username
    throw error;
  }
  await signOut();
  await startMemberSession(member.id);
  return true;
}

/**
 * One sign-in for both kinds of account: admins first, then visitors.
 * @returns {Promise<boolean>} false when the username or password is wrong
 */
export async function signIn(username, password) {
  const admin = await authenticateUser(username.trim(), password);
  if (admin) {
    await signOut();
    const { token, expiresAt } = await createSession(admin.id);
    await setSessionCookie(token, expiresAt);
    return true;
  }
  const member = await prisma.member.findUnique({ where: { username: cleanUsername(username) } });
  if (!member || !(await verifyPassword(password, member.passwordHash))) return false;
  await signOut();
  await startMemberSession(member.id);
  return true;
}

/**
 * Deletes a visitor's account with its sessions and watchlist.
 * @returns {Promise<boolean>} false when the password is wrong
 */
export async function deleteMember(memberId, password) {
  const member = await prisma.member.findUnique({ where: { id: memberId } });
  if (!member || !(await verifyPassword(password, member.passwordHash))) return false;
  await prisma.member.delete({ where: { id: memberId } });
  await signOut();
  return true;
}
