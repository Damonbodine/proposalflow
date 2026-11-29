import { QueryCtx, MutationCtx } from "./_generated/server";

/**
 * The signed-in user's record, only if an Admin has activated it.
 * Returns null instead of throwing, for queries that fall back to empty results.
 */
export async function getActiveUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user || !user.isActive) return null;
  return user;
}

/** Like getActiveUser, but throws. */
export async function requireActiveUser(ctx: QueryCtx | MutationCtx) {
  const user = await getActiveUser(ctx);
  if (!user) throw new Error("Your account is not active yet.");
  return user;
}

/** An active user with one of the given roles, or throws. */
export async function requireRole(
  ctx: QueryCtx | MutationCtx,
  roles: ("Admin" | "BusinessOwner" | "SalesRep")[]
) {
  const user = await requireActiveUser(ctx);
  if (!roles.includes(user.role)) throw new Error("You don't have permission to do that.");
  return user;
}
