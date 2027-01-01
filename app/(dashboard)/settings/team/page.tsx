'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { authApi } from '@/lib/auth';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/ops-api';
import { usersApi, type ManagedUser } from '@/lib/users-api';
import { createUserSchema, type CreateUserFormData } from '@/lib/validations/auth.schema';
import { AccessDrawer } from '@/components/team/access-drawer';
import { accessSummary } from '@/lib/access';
import { Loader2, Trash2, Users } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';

export default function TeamSettingsPage() {
  const router = useRouter();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [permUser, setPermUser] = useState<ManagedUser | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await usersApi.list();
      setUsers(list);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const u = authApi.getUser();
    if (!u || u.role !== 'ADMIN') {
      router.replace('/dashboard');
      return;
    }
    load();
  }, [router, load]);

  const onCreate = async (data: CreateUserFormData) => {
    setCreating(true);
    try {
      const made = await usersApi.create(data);
      reset();
      setCreateOpen(false);
      // A new person starts with almost nothing open, so choose that right away.
      setPermUser(made);
      await load();
    } catch (e) {
      toast.error(errorMessage(e, 'The user was not created.'));
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (u: ManagedUser) => {
    try {
      await usersApi.setStatus(u.id, !u.isActive);
      await load();
    } catch {
      /* toast optional */
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await usersApi.remove(deleteId);
      setDeleteId(null);
      await load();
    } catch {
      setDeleteId(null);
    }
  };

  const teamHeaderActions = useMemo(
    () => (
      <Button type="button" onClick={() => setCreateOpen(true)}>
        Add user
      </Button>
    ),
    [],
  );

  usePageHeader({
    title: 'Team',
    description: 'Create users and choose which tabs and sub-tabs each of them can open.',
    actions: teamHeaderActions,
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 py-6 md:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
          <CardDescription>Sub-accounts under your organization</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12 text-gray-500 dark:text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-gray-600 dark:text-muted-foreground py-8 text-center">No team members yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-border text-left text-gray-600 dark:text-muted-foreground">
                    <th className="pb-2 pr-4">Name</th>
                    <th className="pb-2 pr-4">Email</th>
                    <th className="pb-2 pr-4">Access</th>
                    <th className="pb-2 pr-4">Status</th>
                    <th className="pb-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-gray-100 dark:border-border">
                      <td className="py-3 pr-4 font-medium text-foreground">{u.name}</td>
                      <td className="py-3 pr-4 text-gray-700 dark:text-muted-foreground">{u.email}</td>
                      <td className="py-3 pr-4 text-gray-700 dark:text-muted-foreground">{accessSummary(u)}</td>
                      <td className="py-3 pr-4">
                        <label className="inline-flex items-center gap-2 cursor-pointer text-foreground">
                          <input
                            type="checkbox"
                            checked={u.isActive}
                            onChange={() => toggleActive(u)}
                            className="rounded border-gray-300 dark:border-border dark:bg-background"
                          />
                          <span>{u.isActive ? 'Active' : 'Inactive'}</span>
                        </label>
                      </td>
                      <td className="py-3 text-right space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPermUser(u)}
                        >
                          Choose access
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-red-600 dark:text-red-400 dark:border-red-900/50 dark:hover:bg-red-950/35"
                          onClick={() => setDeleteId(u.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add team member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="team-name">Name</Label>
              <Input id="team-name" {...register('name')} />
              {errors.name && (
                <p className="text-sm text-red-600 dark:text-red-400">{errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-email">Email</Label>
              <Input id="team-email" type="email" {...register('email')} />
              {errors.email && (
                <p className="text-sm text-red-600 dark:text-red-400">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-password">Password</Label>
              <Input id="team-password" type="password" {...register('password')} />
              {errors.password && (
                <p className="text-sm text-red-600 dark:text-red-400">{errors.password.message}</p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creating…' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {permUser ? (
        <AccessDrawer
          person={permUser}
          onClose={() => setPermUser(null)}
          onSaved={() => {
            setPermUser(null);
            void load();
          }}
        />
      ) : null}

      <Dialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete user?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 dark:text-muted-foreground">This cannot be undone.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
