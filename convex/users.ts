import { query, mutation, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { getActiveUser, requireActiveUser, requireRole } from "./authHelpers";

const roleValidator = v.union(
  v.literal("Admin"),
  v.literal("BusinessOwner"),
  v.literal("SalesRep")
);

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .first();
    return user;
  },
});

export const getUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    if (!(await getActiveUser(ctx))) return null;
    const user = await ctx.db.get(args.userId);
    return user;
  },
});

export const list = query({
  args: {
    role: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const currentUser = await getActiveUser(ctx);
    if (!currentUser || currentUser.role !== "Admin") {
      return [];
    }
    let users;
    if (args.role !== undefined) {
      users = await ctx.db
        .query("users")
        .withIndex("by_role", (q) => q.eq("role", args.role as any))
        .collect();
    } else {
      users = await ctx.db.query("users").collect();
    }
    if (args.isActive !== undefined) {
      users = users.filter((u) => u.isActive === args.isActive);
    }
    return users;
  },
});

export const updateProfile = mutation({
  args: {
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    companyName: v.optional(v.string()),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Always the caller's own record; there is no way to name another user.
    const user = await requireActiveUser(ctx);
    const { ...fields } = args;
    const updates = Object.fromEntries(
      Object.entries(fields).filter(([_, val]) => val !== undefined)
    );
    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(user._id, { ...updates, updatedAt: Date.now() });
    }
  },
});

// Creates the signed-in user's own record on first sign-in. Identity comes from
// the verified Clerk session, never from the browser. New accounts are inactive
// Sales Reps until an Admin activates them under Settings > Users.
export const ensureCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Authentication required. Please sign in to continue.");
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .first();
    if (existing) return existing._id;
    const now = Date.now();
    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      name: identity.name ?? identity.givenName ?? identity.email ?? "New user",
      email: identity.email ?? "",
      avatarUrl: identity.pictureUrl ?? undefined,
      role: "SalesRep",
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Admin only: change another user's role or activate/deactivate them.
export const adminUpdate = mutation({
  args: {
    userId: v.id("users"),
    role: v.optional(roleValidator),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const me = await requireRole(ctx, ["Admin"]);
    if (args.userId === me._id) {
      throw new Error("You can't change your own role or access.");
    }
    const target = await ctx.db.get(args.userId);
    if (!target) throw new Error("The requested user was not found.");
    const updates: { role?: "Admin" | "BusinessOwner" | "SalesRep"; isActive?: boolean } = {};
    if (args.role !== undefined) updates.role = args.role;
    if (args.isActive !== undefined) updates.isActive = args.isActive;
    await ctx.db.patch(args.userId, { ...updates, updatedAt: Date.now() });
    await ctx.db.insert("auditLogs", {
      userId: me._id,
      action: "Update",
      entityType: "users",
      entityId: args.userId,
      details: JSON.stringify(updates),
      createdAt: Date.now(),
    });
  },
});

// Lets AI actions (which can't read the database directly) check the caller.
// Returns the active caller's id and role, or null.
export const getActiveCaller = internalQuery({
  args: {},
  handler: async (ctx) => {
    const user = await getActiveUser(ctx);
    return user ? { _id: user._id, role: user.role } : null;
  },
});

// Bootstrap the first Admin in a fresh deployment. Not callable from the
// browser; run it from the Convex CLI after that person has signed in once:
//   npx convex run users:activateAdmin '{"email":"admin@example.com"}' --prod
export const activateAdmin = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const matches = (await ctx.db.query("users").take(1000)).filter(
      (u) => u.email.toLowerCase() === args.email.toLowerCase()
    );
    if (matches.length !== 1) {
      throw new Error(`Expected one user with that email, found ${matches.length}`);
    }
    await ctx.db.patch(matches[0]._id, { role: "Admin", isActive: true, updatedAt: Date.now() });
    return matches[0]._id;
  },
});
