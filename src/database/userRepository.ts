import * as Crypto from 'expo-crypto';
import { getDatabase, initializeDatabase } from './database';
import type { User, CreateUserInput, UpdateUserInput, AuthenticatedUser } from '../types/user';
import { generateSalt, hashPassword, verifyPassword } from '../services/passwordService';

function toUser(row: any): User {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function ensureAdminUser(): Promise<void> {
  await initializeDatabase();
  const db = await getDatabase();
  const count = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) as c FROM users');
  
  if (count && count.c === 0) {
    const salt = await generateSalt();
    const hash = await hashPassword('admin123', salt);
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO users (id, name, username, password_hash, password_salt, role, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, 'Administrador', 'admin', hash, salt, 'admin', 1, now, now]
    );
  }
}

export async function getAllUsers(): Promise<User[]> {
  await initializeDatabase();
  const db = await getDatabase();
  const rows = await db.getAllAsync<any>('SELECT * FROM users ORDER BY created_at ASC');
  return rows.map(toUser);
}

export async function getUserById(id: string): Promise<User | null> {
  await initializeDatabase();
  const db = await getDatabase();
  const row = await db.getFirstAsync<any>('SELECT * FROM users WHERE id = ?', [id]);
  return row ? toUser(row) : null;
}

export async function getUserByUsername(username: string): Promise<User | null> {
  await initializeDatabase();
  const db = await getDatabase();
  const row = await db.getFirstAsync<any>('SELECT * FROM users WHERE LOWER(username) = LOWER(?)', [username]);
  return row ? toUser(row) : null;
}

export async function countActiveAdmins(): Promise<number> {
  await initializeDatabase();
  const db = await getDatabase();
  const res = await db.getFirstAsync<{ c: number }>("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND is_active = 1");
  return res?.c ?? 0;
}

export async function createUser(input: CreateUserInput): Promise<User> {
  if (!input.name.trim()) throw new Error("El nombre es obligatorio");
  if (!input.username.trim() || input.username.includes(' ')) throw new Error("El usuario es obligatorio y no debe tener espacios");
  if (input.password.length < 6) throw new Error("La contraseña debe tener mínimo 6 caracteres");
  if (!['admin', 'cashier', 'inventory'].includes(input.role)) throw new Error("Rol inválido");

  await initializeDatabase();
  const db = await getDatabase();

  const existing = await db.getFirstAsync<{ id: string }>('SELECT id FROM users WHERE LOWER(username) = LOWER(?)', [input.username]);
  if (existing) throw new Error("El nombre de usuario ya está en uso");

  const salt = await generateSalt();
  const hash = await hashPassword(input.password, salt);
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO users (id, name, username, password_hash, password_salt, role, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.name.trim(), input.username.trim(), hash, salt, input.role, 1, now, now]
  );

  return { id, name: input.name.trim(), username: input.username.trim(), role: input.role, isActive: true, createdAt: now, updatedAt: now };
}

export async function updateUser(input: UpdateUserInput): Promise<User> {
  if (!input.name.trim()) throw new Error("El nombre es obligatorio");
  if (!input.username.trim() || input.username.includes(' ')) throw new Error("El usuario es obligatorio y no debe tener espacios");
  if (!['admin', 'cashier', 'inventory'].includes(input.role)) throw new Error("Rol inválido");

  await initializeDatabase();
  const db = await getDatabase();

  const currentUser = await getUserById(input.id);
  if (!currentUser) throw new Error("Usuario no encontrado");

  const existing = await db.getFirstAsync<{ id: string }>('SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?', [input.username, input.id]);
  if (existing) throw new Error("El nombre de usuario ya está en uso");

  if (currentUser.role === 'admin' && input.role !== 'admin' && currentUser.isActive) {
    const admins = await countActiveAdmins();
    if (admins <= 1) throw new Error("No puedes cambiar el rol del único administrador activo.");
  }

  const now = new Date().toISOString();

  if (input.password && input.password.length >= 6) {
    const salt = await generateSalt();
    const hash = await hashPassword(input.password, salt);
    await db.runAsync(
      'UPDATE users SET name = ?, username = ?, role = ?, is_active = ?, password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?',
      [input.name.trim(), input.username.trim(), input.role, input.isActive ? 1 : 0, hash, salt, now, input.id]
    );
  } else {
    await db.runAsync(
      'UPDATE users SET name = ?, username = ?, role = ?, is_active = ?, updated_at = ? WHERE id = ?',
      [input.name.trim(), input.username.trim(), input.role, input.isActive ? 1 : 0, now, input.id]
    );
  }

  return (await getUserById(input.id))!;
}

export async function changeUserPassword(id: string, newPassword: string): Promise<void> {
  if (newPassword.length < 6) throw new Error("La contraseña debe tener mínimo 6 caracteres");
  await initializeDatabase();
  const db = await getDatabase();
  
  const salt = await generateSalt();
  const hash = await hashPassword(newPassword, salt);
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?',
    [hash, salt, now, id]
  );
}

export async function deactivateUser(id: string): Promise<void> {
  const user = await getUserById(id);
  if (!user) throw new Error("Usuario no encontrado");

  if (user.role === 'admin' && user.isActive) {
    const admins = await countActiveAdmins();
    if (admins <= 1) throw new Error("No puedes desactivar al único administrador activo.");
  }

  await initializeDatabase();
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync('UPDATE users SET is_active = 0, updated_at = ? WHERE id = ?', [now, id]);
}

export async function activateUser(id: string): Promise<void> {
  await initializeDatabase();
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync('UPDATE users SET is_active = 1, updated_at = ? WHERE id = ?', [now, id]);
}

export async function authenticateUser(username: string, password: string): Promise<AuthenticatedUser> {
  await ensureAdminUser();

  await initializeDatabase();
  const db = await getDatabase();
  
  const row = await db.getFirstAsync<any>('SELECT * FROM users WHERE LOWER(username) = LOWER(?)', [username]);
  
  if (!row) {
    throw new Error("Usuario o contraseña incorrectos");
  }

  if (row.is_active !== 1) {
    throw new Error("Usuario o contraseña incorrectos");
  }

  const isValid = await verifyPassword(password, row.password_salt, row.password_hash);
  if (!isValid) {
    throw new Error("Usuario o contraseña incorrectos");
  }

  return toUser(row);
}
