import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { AuthUser } from '../types';
import {
  AccountError,
  Cargo,
  CARGOS,
  createAccount,
  isActive,
  loadAccounts,
  resetPassword,
  setAccountActive,
  StoredAccount,
  suggestTemporaryPassword,
  toAuthUser,
  updateAccount,
} from '../data/accounts';
import { ChangePasswordModal } from './ChangePasswordModal';

interface UsersSectionProps {
  currentUser: AuthUser;
  onCurrentUserUpdated: (user: AuthUser) => void;
}

const inputClass =
  'w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

const CARGO_HELP: Record<Cargo, string> = {
  Administrador: 'Acesso total, inclusive usuários e configurações',
  Recepção: 'Atendimento, OS, clientes e financeiro',
  'Mecânico Líder': 'Ordens de serviço e estoque',
};

function formatLastAccess(iso?: string): string {
  if (!iso) return 'Nunca entrou';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `Último acesso: ${d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Shows the e-mail + temporary password to hand over to the user. */
function CredentialsHandOff({
  email,
  password,
  onClose,
}: {
  email: string;
  password: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = `Acesso ao GestorAuto\nE-mail: ${email}\nSenha provisória: ${password}`;
  return (
    <div className="p-6 space-y-4">
      <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Passe estes dados para o usuário. No primeiro acesso ele vai criar uma senha só dele.
        </span>
      </div>
      <dl className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm space-y-1.5">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">E-mail</dt>
          <dd className="font-mono text-slate-900 break-all">{email}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">Senha provisória</dt>
          <dd className="font-mono font-semibold text-slate-900">{password}</dd>
        </div>
      </dl>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined);
          }}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
        >
          Concluir
        </button>
      </div>
    </div>
  );
}

function TemporaryPasswordField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label htmlFor="user-temp-pw" className="block text-xs font-medium text-slate-700 mb-1">
        Senha provisória
      </label>
      <div className="flex gap-2">
        <input
          id="user-temp-pw"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} font-mono`}
        />
        <button
          type="button"
          onClick={() => onChange(suggestTemporaryPassword())}
          className="px-3 text-slate-600 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
          title="Gerar outra"
          aria-label="Gerar outra senha"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
      <p className="text-[11px] text-slate-500 mt-1">
        O usuário troca por uma senha própria no primeiro acesso.
      </p>
    </div>
  );
}

function UserFormModal({
  account,
  onClose,
  onSaved,
}: {
  /** Undefined = creating a new user. */
  account?: StoredAccount;
  onClose: () => void;
  onSaved: (accounts: StoredAccount[]) => void;
}) {
  const editing = Boolean(account);
  const [nome, setNome] = useState(account?.nome ?? '');
  const [email, setEmail] = useState(account?.email ?? '');
  const [cargo, setCargo] = useState<Cargo>(account?.cargo ?? 'Recepção');
  const [senha, setSenha] = useState(() => suggestTemporaryPassword());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      if (account) {
        onSaved(updateAccount(account.id, { nome, email, cargo }));
        onClose();
      } else {
        const next = await createAccount({ nome, email, cargo, senhaTemporaria: senha });
        onSaved(next);
        setCreated({ email: email.trim().toLowerCase(), password: senha });
      }
    } catch (err) {
      setError(err instanceof AccountError ? err.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={editing ? 'Editar usuário' : 'Novo usuário'} onClose={onClose}>
      {created ? (
        <CredentialsHandOff email={created.email} password={created.password} onClose={onClose} />
      ) : (
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <ErrorBox message={error} />
          <div>
            <label htmlFor="user-nome" className="block text-xs font-medium text-slate-700 mb-1">
              Nome
            </label>
            <input
              id="user-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: João Silva"
              className={inputClass}
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="user-email" className="block text-xs font-medium text-slate-700 mb-1">
              E-mail (usado para entrar)
            </label>
            <input
              id="user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="joao@oficina.com.br"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="user-cargo" className="block text-xs font-medium text-slate-700 mb-1">
              Cargo
            </label>
            <select
              id="user-cargo"
              value={cargo}
              onChange={(e) => setCargo(e.target.value as Cargo)}
              className={inputClass}
            >
              {CARGOS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">{CARGO_HELP[cargo]}</p>
          </div>
          {!editing && <TemporaryPasswordField value={senha} onChange={setSenha} />}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Salvando…' : editing ? 'Salvar' : 'Criar usuário'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

function ResetPasswordModal({
  account,
  onClose,
  onSaved,
}: {
  account: StoredAccount;
  onClose: () => void;
  onSaved: (accounts: StoredAccount[]) => void;
}) {
  const [senha, setSenha] = useState(() => suggestTemporaryPassword());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      onSaved(await resetPassword(account.id, senha));
      setDone(true);
    } catch (err) {
      setError(err instanceof AccountError ? err.message : 'Não foi possível redefinir a senha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`Redefinir senha de ${account.nome}`} onClose={onClose}>
      {done ? (
        <CredentialsHandOff email={account.email} password={senha} onClose={onClose} />
      ) : (
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-slate-600">
            Use quando o usuário esquecer a senha. A senha antiga deixa de funcionar na hora.
          </p>
          <ErrorBox message={error} />
          <TemporaryPasswordField value={senha} onChange={setSenha} />
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Salvando…' : 'Redefinir senha'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

export function UsersSection({ currentUser, onCurrentUserUpdated }: UsersSectionProps) {
  const [accounts, setAccounts] = useState<StoredAccount[]>(loadAccounts);
  const [changingOwn, setChangingOwn] = useState(false);
  const [ownChanged, setOwnChanged] = useState(false);
  const [editing, setEditing] = useState<StoredAccount | 'new' | null>(null);
  const [resetting, setResetting] = useState<StoredAccount | null>(null);
  const [error, setError] = useState('');

  const isAdmin = currentUser.cargo === 'Administrador';
  const me = accounts.find((a) => a.id === currentUser.id);

  const applyAccounts = (next: StoredAccount[]) => {
    setAccounts(next);
    const updatedMe = next.find((a) => a.id === currentUser.id);
    if (updatedMe) onCurrentUserUpdated(toAuthUser(updatedMe));
  };

  const toggleActive = (account: StoredAccount) => {
    setError('');
    try {
      applyAccounts(setAccountActive(account.id, !isActive(account), currentUser.id));
    } catch (err) {
      setError(err instanceof AccountError ? err.message : 'Não foi possível alterar o usuário.');
    }
  };

  const sorted = [...accounts].sort(
    (a, b) => Number(isActive(b)) - Number(isActive(a)) || a.nome.localeCompare(b.nome, 'pt-BR')
  );

  return (
    <div className="space-y-5">
      {/* My account */}
      <section className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Minha conta</h3>
        </div>
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-semibold shrink-0">
              {currentUser.nome.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">{currentUser.nome}</div>
              <div className="text-xs text-slate-500 truncate">
                {currentUser.email} · {currentUser.cargo}
              </div>
              {ownChanged && (
                <div className="text-xs text-emerald-700 mt-0.5">Senha alterada com sucesso.</div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setOwnChanged(false);
              setChangingOwn(true);
            }}
            disabled={!me}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <KeyRound className="w-4 h-4" />
            Trocar minha senha
          </button>
        </div>
      </section>

      {/* Team */}
      <section className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Usuários do sistema</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cada pessoa da equipe com o seu próprio acesso.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              Novo usuário
            </button>
          )}
        </div>

        {!isAdmin ? (
          <p className="p-6 text-sm text-slate-500">
            Somente administradores podem criar ou alterar usuários.
          </p>
        ) : (
          <div className="p-6 space-y-4">
            <ErrorBox message={error} />
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {sorted.map((account) => {
                const active = isActive(account);
                const isMe = account.id === currentUser.id;
                return (
                  <li
                    key={account.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 ${
                      active ? '' : 'opacity-60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium text-slate-900">{account.nome}</span>
                        {isMe && (
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5">
                            você
                          </span>
                        )}
                        <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                          {account.cargo}
                        </span>
                        {!active && (
                          <span className="text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
                            desativado
                          </span>
                        )}
                        {active && account.trocarSenha && (
                          <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                            senha provisória
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {account.email} · {formatLastAccess(account.ultimoAcesso)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditing(account)}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                        title="Editar"
                        aria-label={`Editar ${account.nome}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => setResetting(account)}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                          title="Redefinir senha"
                          aria-label={`Redefinir senha de ${account.nome}`}
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                      )}
                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => toggleActive(account)}
                          className={`p-2 rounded-lg ${
                            active
                              ? 'text-slate-500 hover:text-red-600 hover:bg-red-50'
                              : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                          }`}
                          title={active ? 'Desativar acesso' : 'Reativar acesso'}
                          aria-label={`${active ? 'Desativar' : 'Reativar'} ${account.nome}`}
                        >
                          {active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="text-[11px] text-slate-500">
              Usuários desativados não conseguem entrar, mas o histórico deles é mantido.
            </p>
          </div>
        )}
      </section>

      {changingOwn && (
        <ChangePasswordModal
          userId={currentUser.id}
          forced={false}
          onCancel={() => setChangingOwn(false)}
          onDone={() => {
            setChangingOwn(false);
            setOwnChanged(true);
            setAccounts(loadAccounts());
          }}
        />
      )}
      {editing && (
        <UserFormModal
          account={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={applyAccounts}
        />
      )}
      {resetting && (
        <ResetPasswordModal
          account={resetting}
          onClose={() => setResetting(null)}
          onSaved={applyAccounts}
        />
      )}
    </div>
  );
}
