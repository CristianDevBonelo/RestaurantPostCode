import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { activateSystem, createLocalRole, createLocalUser, fetchLocalSession, loginLocalSession, logoutLocalSession, updateLocalSessionProfile, updateLocalUser } from './auth-api';
import { useNotifications } from './notifications';
import type { ActivationStatus, LocalRole, LocalSession, LocalUser, OperationalActor, PermissionKey } from './types';

interface AuthContextValue {
  activation: ActivationStatus;
  session: LocalSession | null;
  users: LocalUser[];
  roles: LocalRole[];
  actor: OperationalActor;
  isLoading: boolean;
  isSigningIn: boolean;
  backendMessage: string | null;
  activate: (input: { activationCode: string }) => Promise<{ ok: boolean; message: string }>;
  signIn: (input: { userId: string; pin: string }) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<{ ok: boolean; message: string }>;
  createRole: (input: { name: string; actor: OperationalActor; permissions: PermissionKey[] }) => Promise<{ ok: boolean; message: string }>;
  createUser: (input: { name: string; email: string; roleId: string; pin: string; shiftLabel?: string; avatarUrl?: string }) => Promise<{ ok: boolean; message: string }>;
  updateUser: (userId: string, input: { name: string; email: string; roleId: string; pin?: string; status: LocalUser['status']; shiftLabel?: string; avatarUrl?: string }) => Promise<{ ok: boolean; message: string }>;
  updateProfile: (input: { avatarUrl?: string }) => Promise<{ ok: boolean; message: string }>;
  can: (permission: PermissionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { notifyResult } = useNotifications();
  const [activation, setActivation] = useState<ActivationStatus>({ activated: false });
  const [session, setSession] = useState<LocalSession | null>(null);
  const [users, setUsers] = useState<LocalUser[]>([]);
  const [roles, setRoles] = useState<LocalRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [backendMessage, setBackendMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        const payload = await fetchLocalSession();
        if (cancelled) {
          return;
        }
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setBackendMessage(error instanceof Error ? error.message : 'No se pudo cargar la sesión local.');
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, []);

  const actor = session?.user.actor ?? 'administrador';
  const activePermissions = session ? (roles.find((role) => role.id === session.user.roleId)?.permissions ?? []) : [];

  const value = useMemo<AuthContextValue>(() => ({
    activation,
    session,
    users,
    roles,
    actor,
    isLoading,
    isSigningIn,
    backendMessage,
    activate: async ({ activationCode }) => {
      setIsSigningIn(true);
      try {
        const payload = await activateSystem({ activationCode });
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Sistema activado.' };
        notifyResult(result, { successTitle: 'Sistema activado' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo activar el sistema local.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error de activación' });
        return result;
      } finally {
        setIsSigningIn(false);
      }
    },
    signIn: async ({ userId, pin }) => {
      setIsSigningIn(true);
      try {
        const payload = await loginLocalSession({ userId, pin });
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Sesión iniciada.' };
        notifyResult(result, { successTitle: 'Sesión iniciada' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo iniciar sesión local.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error de acceso' });
        return result;
      } finally {
        setIsSigningIn(false);
      }
    },
    signOut: async () => {
      try {
        const payload = await logoutLocalSession();
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Sesión cerrada.' };
        notifyResult(result, { successTitle: 'Sesión cerrada' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo cerrar la sesión local.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error de sesión' });
        return result;
      }
    },
    createRole: async (input) => {
      try {
        const payload = await createLocalRole(input);
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Rol creado.' };
        notifyResult(result, { successTitle: 'Rol creado' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo crear el rol.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error al crear rol' });
        return result;
      }
    },
    createUser: async (input) => {
      try {
        const payload = await createLocalUser(input);
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Usuario creado.' };
        notifyResult(result, { successTitle: 'Usuario creado' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo crear el usuario.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error al crear usuario' });
        return result;
      }
    },
    updateUser: async (userId, input) => {
      try {
        const payload = await updateLocalUser(userId, input);
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Usuario actualizado.' };
        notifyResult(result, { successTitle: 'Usuario actualizado' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo actualizar el usuario.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error al actualizar usuario' });
        return result;
      }
    },
    updateProfile: async (input) => {
      try {
        const payload = await updateLocalSessionProfile(input);
        setActivation(payload.activation);
        setSession(payload.session);
        setUsers(payload.users);
        setRoles(payload.roles);
        setBackendMessage(null);
        const result = { ok: true, message: payload.message ?? 'Perfil actualizado.' };
        notifyResult(result, { successTitle: 'Perfil actualizado' });
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'No se pudo actualizar el perfil.';
        setBackendMessage(message);
        const result = { ok: false, message };
        notifyResult(result, { errorTitle: 'Error de perfil' });
        return result;
      }
    },
    can: (permission) => activePermissions.includes(permission),
  }), [activation, activePermissions, actor, backendMessage, isLoading, isSigningIn, roles, session, users]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}