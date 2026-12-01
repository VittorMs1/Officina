/**
 * User accounts: sign-in, password hashing and management.
 *
 * Passwords are stored as PBKDF2-SHA256 hashes with a random salt. Accounts
 * saved by older versions (plain `senha`) still work and are upgraded to a
 * hash on their next successful sign-in.
 */

import { AuthUser } from '../types';
import { DATA_KEYS, readData, writeData } from './dataStore';

export type Cargo = AuthUser['cargo'];
export const CARGOS: Cargo[] = ['Administrador', 'Recepção', 'Mecânico Líder'];

export const DEFAULT_EMAIL = 'admin@gestorauto.com.br';
export const DEFAULT_PASSWORD = 'admin123';
export const MIN_PASSWORD_LENGTH = 6;

const PBKDF2_ITERATIONS = 120_000;

export interface StoredAccount {
  id: string;
  nome: string;
  email: string;
  cargo: Cargo;
  senhaHash?: string; // base64
  salt?: string; // base64
  iteracoes?: number;
  /** Plain password from versions before 0.3.0 — removed on next sign-in. */
  senha?: string;
  /** `false` blocks sign-in. Missing means active. */
  ativo?: boolean;
  /** Must choose a new password right after signing in. */
  trocarSenha?: boolean;
  /** Still using the factory password shown on the login screen. */
  senhaPadrao?: boolean;
  criadoEm?: string;
  ultimoAcesso?: string;
}

export class AccountError extends Error {}

/* -------------------------------------------------------------------------- */
/*                                  Hashing                                   */
/* -------------------------------------------------------------------------- */

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new AccountError('Este computador não oferece criptografia segura para senhas.');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256
  );
  return toBase64(new Uint8Array(bits));
}

async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {
    senhaHash: await derive(password, salt, PBKDF2_ITERATIONS),
    salt: toBase64(salt),
    iteracoes: PBKDF2_ITERATIONS,
  };
}

/** Constant-time comparison of two base64 strings. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyPassword(account: StoredAccount, password: string): Promise<boolean> {
  if (account.senhaHash && account.salt) {
    const hash = await derive(
      password,
      fromBase64(account.salt),
      account.iteracoes ?? PBKDF2_ITERATIONS
    );
    return safeEqual(hash, account.senhaHash);
  }
  return account.senha !== undefined && account.senha === password;
}

/** Applies a new password, dropping any legacy plain-text one. */
async function withPassword(
  account: StoredAccount,
  password: string,
  flags: { trocarSenha: boolean; senhaPadrao?: boolean }
): Promise<StoredAccount> {
  const { senha: _legacy, ...rest } = account;
  return {
    ...rest,
    ...(await hashPassword(password)),
    trocarSenha: flags.trocarSenha,
    senhaPadrao: flags.senhaPadrao ?? false,
  };
}

/* -------------------------------------------------------------------------- */
/*                                  Storage                                   */
/* -------------------------------------------------------------------------- */

export function loadAccounts(): StoredAccount[] {
  const parsed = readData<StoredAccount[] | null>(DATA_KEYS.accounts, null);
  return Array.isArray(parsed) ? parsed : [];
}

function saveAccounts(accounts: StoredAccount[]): void {
  writeData(DATA_KEYS.accounts, accounts);
}

export function findAccount(id: string): StoredAccount | undefined {
  return loadAccounts().find((a) => a.id === id);
}

export const isActive = (a: StoredAccount) => a.ativo !== false;

export function toAuthUser(a: StoredAccount): AuthUser {
  return { id: a.id, nome: a.nome, email: a.email, cargo: a.cargo };
}

/** The login screen shows the factory credentials only while they still work. */
export function shouldShowDefaultCredentials(): boolean {
  const accounts = loadAccounts();
  return accounts.length === 0 || accounts.some((a) => a.senhaPadrao && isActive(a));
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function newId(): string {
  return `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/* -------------------------------------------------------------------------- */
/*                                  Sign-in                                   */
/* -------------------------------------------------------------------------- */

export async function authenticate(
  emailInput: string,
  password: string
): Promise<StoredAccount> {
  const email = normalizeEmail(emailInput);
  const accounts = loadAccounts();
  const invalid = new AccountError(
    'E-mail ou senha inválidos. Verifique os dados informados e tente novamente.'
  );

  // Brand-new installation: the factory admin creates the first real account.
  if (accounts.length === 0) {
    if (email !== DEFAULT_EMAIL || password !== DEFAULT_PASSWORD) throw invalid;
    const admin = await withPassword(
      {
        id: 'usr-admin',
        nome: 'Administrador',
        email: DEFAULT_EMAIL,
        cargo: 'Administrador',
        criadoEm: new Date().toISOString(),
      },
      password,
      { trocarSenha: true, senhaPadrao: true }
    );
    admin.ultimoAcesso = new Date().toISOString();
    saveAccounts([admin]);
    return admin;
  }

  const account = accounts.find((a) => normalizeEmail(a.email) === email);
  if (!account || !(await verifyPassword(account, password))) throw invalid;
  if (!isActive(account)) {
    throw new AccountError('Este usuário está desativado. Fale com o administrador da oficina.');
  }

  let updated: StoredAccount = account;
  if (!account.senhaHash) {
    // Upgrade a pre-0.3.0 plain-text password to a hash.
    const usingFactory = email === DEFAULT_EMAIL && password === DEFAULT_PASSWORD;
    updated = await withPassword(account, password, {
      trocarSenha: account.trocarSenha || usingFactory,
      senhaPadrao: usingFactory,
    });
  }
  updated = { ...updated, ultimoAcesso: new Date().toISOString() };
  saveAccounts(accounts.map((a) => (a.id === updated.id ? updated : a)));
  return updated;
}

/* -------------------------------------------------------------------------- */
/*                                 Passwords                                  */
/* -------------------------------------------------------------------------- */

export function validateNewPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password === DEFAULT_PASSWORD) return 'Escolha uma senha diferente da senha padrão.';
  return null;
}

/**
 * Changes the user's own password. Pass `currentPassword` when changing it
 * voluntarily; it's skipped right after sign-in (forced change).
 */
export async function changeOwnPassword(
  id: string,
  newPassword: string,
  currentPassword?: string
): Promise<StoredAccount> {
  const problem = validateNewPassword(newPassword);
  if (problem) throw new AccountError(problem);

  const accounts = loadAccounts();
  const account = accounts.find((a) => a.id === id);
  if (!account) throw new AccountError('Usuário não encontrado.');
  if (currentPassword !== undefined && !(await verifyPassword(account, currentPassword))) {
    throw new AccountError('A senha atual está incorreta.');
  }
  if (await verifyPassword(account, newPassword)) {
    throw new AccountError('A nova senha precisa ser diferente da atual.');
  }

  const updated = await withPassword(account, newPassword, { trocarSenha: false });
  saveAccounts(accounts.map((a) => (a.id === id ? updated : a)));
  return updated;
}

/** Admin sets a temporary password; the user must change it on next sign-in. */
export async function resetPassword(id: string, temporaryPassword: string): Promise<StoredAccount[]> {
  const problem = validateNewPassword(temporaryPassword);
  if (problem) throw new AccountError(problem);
  const accounts = loadAccounts();
  const account = accounts.find((a) => a.id === id);
  if (!account) throw new AccountError('Usuário não encontrado.');
  const updated = await withPassword(account, temporaryPassword, { trocarSenha: true });
  const next = accounts.map((a) => (a.id === id ? updated : a));
  saveAccounts(next);
  return next;
}

/** Easy-to-dictate temporary password, e.g. "oficina-4821". */
export function suggestTemporaryPassword(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 9000;
  return `oficina-${1000 + n}`;
}

/* -------------------------------------------------------------------------- */
/*                                Management                                  */
/* -------------------------------------------------------------------------- */

function assertEmailFree(accounts: StoredAccount[], email: string, exceptId?: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AccountError('Informe um e-mail válido.');
  if (accounts.some((a) => a.id !== exceptId && normalizeEmail(a.email) === email)) {
    throw new AccountError('Já existe um usuário com esse e-mail.');
  }
}

function activeAdmins(accounts: StoredAccount[]) {
  return accounts.filter((a) => isActive(a) && a.cargo === 'Administrador');
}

export async function createAccount(input: {
  nome: string;
  email: string;
  cargo: Cargo;
  senhaTemporaria: string;
}): Promise<StoredAccount[]> {
  const accounts = loadAccounts();
  const nome = input.nome.trim();
  const email = normalizeEmail(input.email);
  if (!nome) throw new AccountError('Informe o nome do usuário.');
  assertEmailFree(accounts, email);
  const problem = validateNewPassword(input.senhaTemporaria);
  if (problem) throw new AccountError(problem);

  const account = await withPassword(
    { id: newId(), nome, email, cargo: input.cargo, criadoEm: new Date().toISOString() },
    input.senhaTemporaria,
    { trocarSenha: true }
  );
  const next = [...accounts, account];
  saveAccounts(next);
  return next;
}

export function updateAccount(
  id: string,
  changes: { nome: string; email: string; cargo: Cargo }
): StoredAccount[] {
  const accounts = loadAccounts();
  const account = accounts.find((a) => a.id === id);
  if (!account) throw new AccountError('Usuário não encontrado.');
  const nome = changes.nome.trim();
  const email = normalizeEmail(changes.email);
  if (!nome) throw new AccountError('Informe o nome do usuário.');
  assertEmailFree(accounts, email, id);

  const losingAdmin = account.cargo === 'Administrador' && changes.cargo !== 'Administrador';
  if (losingAdmin && isActive(account) && activeAdmins(accounts).length === 1) {
    throw new AccountError('É preciso ter pelo menos um administrador ativo.');
  }

  const next = accounts.map((a) => (a.id === id ? { ...a, nome, email, cargo: changes.cargo } : a));
  saveAccounts(next);
  return next;
}

export function setAccountActive(id: string, ativo: boolean, currentUserId: string): StoredAccount[] {
  const accounts = loadAccounts();
  const account = accounts.find((a) => a.id === id);
  if (!account) throw new AccountError('Usuário não encontrado.');
  if (!ativo) {
    if (id === currentUserId) throw new AccountError('Você não pode desativar o seu próprio usuário.');
    if (account.cargo === 'Administrador' && activeAdmins(accounts).length === 1) {
      throw new AccountError('É preciso ter pelo menos um administrador ativo.');
    }
  }
  const next = accounts.map((a) => (a.id === id ? { ...a, ativo } : a));
  saveAccounts(next);
  return next;
}
