"use client";
export const dynamic = 'force-dynamic';

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import { Id } from "@convex/_generated/dataModel";
import { RoleGuard } from "@/components/auth/role-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROLES = ["Admin", "BusinessOwner", "SalesRep"] as const;
type Role = (typeof ROLES)[number];

const ROLE_LABELS: Record<Role, string> = {
  Admin: "Admin",
  BusinessOwner: "Business Owner",
  SalesRep: "Sales Rep",
};

function UsersTable() {
  const users = useQuery(api.users.list, {});
  const me = useQuery(api.users.getCurrentUser);
  const adminUpdate = useMutation(api.users.adminUpdate);
  const [error, setError] = useState<string | null>(null);

  const save = (args: { userId: Id<"users">; role?: Role; isActive?: boolean }) => {
    setError(null);
    adminUpdate(args).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not update user");
    });
  };

  if (users === undefined) return null;

  const sorted = [...users].sort((a, b) => Number(a.isActive) - Number(b.isActive));

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((u) => {
            const isMe = u._id === me?._id;
            return (
              <TableRow key={u._id}>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>
                  {isMe ? (
                    <Badge variant="outline">{ROLE_LABELS[u.role]}</Badge>
                  ) : (
                    <select
                      aria-label={`Role for ${u.name}`}
                      className="h-8 rounded-md border bg-background px-2 text-sm"
                      value={u.role}
                      onChange={(e) => save({ userId: u._id, role: e.target.value as Role })}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={u.isActive ? "secondary" : "outline"}>
                    {u.isActive ? "Active" : "Waiting for access"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {!isMe && (
                    <Button
                      size="sm"
                      variant={u.isActive ? "outline" : "default"}
                      onClick={() => save({ userId: u._id, isActive: !u.isActive })}
                    >
                      {u.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export default function UsersSettingsPage() {
  return (
    <RoleGuard allowedRoles={["Admin"]}>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Users</h1>
          <p className="text-muted-foreground">Activate new sign-ups and set each person&apos;s role</p>
        </div>
        <UsersTable />
      </div>
    </RoleGuard>
  );
}
