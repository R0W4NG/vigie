import type { PublicUser, User } from '../models/types';

import { readJson, removeKey, writeJson } from './storage';

// ============================================================================
// Comptes utilisateurs locaux (amélioration de l'exercice 6).
// Ex6 : SHA-256 simple. Ici : PBKDF2 (100 000 itérations) + "sel" aléatoire par utilisateur.
//  - Le sel empêche de reconnaître deux mots de passe identiques.
//  - Les 100 000 itérations rendent très lent le test de millions de mots de passe.
// Le mot de passe en clair n'est jamais enregistré.
// ============================================================================

const USERS_KEY = 'users';
const SESSION_KEY = 'session';
const ITERATIONS = 100_000;

const toHex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const fromHex = (hex: string) => new Uint8Array(hex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));

export const hashPassword = async (password: string, saltHex: string) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromHex(saltHex), iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return toHex(bits);
};

/** Comparaison en temps constant (ne révèle pas à quel caractère la comparaison échoue) */
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const normalize = (username: string) => username.trim().toLowerCase();

const toPublic = ({ salt: _salt, passwordHash: _hash, ...user }: User): PublicUser => user;

const getUsers = () => readJson<User[]>(USERS_KEY, []);

// ----- Validation des champs -----

export type AuthError =
  | 'auth.errors.required'
  | 'auth.errors.usernameFormat'
  | 'auth.errors.emailFormat'
  | 'auth.errors.passwordWeak'
  | 'auth.errors.passwordMismatch'
  | 'auth.errors.userExists'
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.wrongPassword';

export const validateUsername = (u: string) => /^[a-z0-9._-]{3,20}$/i.test(u.trim());
export const validateEmail = (e: string) => e.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
/** Au moins 8 caractères, une lettre et un chiffre */
export const validatePassword = (p: string) => p.length >= 8 && /[a-z]/i.test(p) && /\d/.test(p);

// ----- Actions -----

export const register = async (input: {
  username: string;
  displayName: string;
  email: string;
  password: string;
  investorProfile: User['investorProfile'];
}): Promise<PublicUser> => {
  const users = await getUsers();
  const username = normalize(input.username);
  if (users.some((u) => u.username === username)) throw new Error('auth.errors.userExists');

  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const user: User = {
    username,
    displayName: input.displayName.trim() || input.username.trim(),
    email: input.email.trim(),
    investorProfile: input.investorProfile,
    salt,
    passwordHash: await hashPassword(input.password, salt),
    createdAt: Date.now(),
  };
  await writeJson(USERS_KEY, [...users, user]);
  return toPublic(user);
};

export const login = async (username: string, password: string): Promise<PublicUser> => {
  const users = await getUsers();
  const user = users.find((u) => u.username === normalize(username));
  // Même message d'erreur si l'utilisateur n'existe pas ou si le mot de passe est faux :
  // on ne révèle pas quels identifiants existent.
  if (!user || !safeEqual(await hashPassword(password, user.salt), user.passwordHash)) {
    throw new Error('auth.errors.invalidCredentials');
  }
  return toPublic(user);
};

export const updateProfile = async (
  username: string,
  changes: Pick<User, 'displayName' | 'email' | 'investorProfile'>,
): Promise<PublicUser> => {
  const users = await getUsers();
  const index = users.findIndex((u) => u.username === username);
  if (index < 0) throw new Error('auth.errors.invalidCredentials');
  users[index] = { ...users[index], ...changes, displayName: changes.displayName.trim(), email: changes.email.trim() };
  await writeJson(USERS_KEY, users);
  return toPublic(users[index]);
};

export const changePassword = async (username: string, current: string, next: string) => {
  const users = await getUsers();
  const index = users.findIndex((u) => u.username === username);
  const user = users[index];
  if (!user || !safeEqual(await hashPassword(current, user.salt), user.passwordHash)) {
    throw new Error('auth.errors.wrongPassword');
  }
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  users[index] = { ...user, salt, passwordHash: await hashPassword(next, salt) };
  await writeJson(USERS_KEY, users);
};

/** Supprime le compte ET toutes ses données */
export const deleteAccount = async (username: string) => {
  const users = await getUsers();
  await writeJson(
    USERS_KEY,
    users.filter((u) => u.username !== username),
  );
  await removeKey(`data:${username}`);
  await clearSession();
};

// ----- Session ("rester connecté") -----

export const saveSession = (username: string) => writeJson(SESSION_KEY, { username });
export const clearSession = () => removeKey(SESSION_KEY);

export const restoreSession = async (): Promise<PublicUser | null> => {
  const session = await readJson<{ username: string } | null>(SESSION_KEY, null);
  if (!session) return null;
  const user = (await getUsers()).find((u) => u.username === session.username);
  return user ? toPublic(user) : null;
};
