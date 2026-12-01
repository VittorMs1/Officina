import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { AccountError, changeOwnPassword, MIN_PASSWORD_LENGTH } from '../data/accounts';

interface ChangePasswordModalProps {
  userId: string;
  /**
   * Forced change right after signing in with a temporary/factory password:
   * no "current password" field and no way to close without changing.
   */
  forced: boolean;
  onDone: () => void;
  onCancel?: () => void;
  /** Lets a forced user leave (sign out) instead of choosing a password now. */
  onSignOut?: () => void;
}

const inputClass =
  'w-full px-3 py-2 pr-10 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-700 mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
          aria-label={visible ? 'Ocultar senha' : 'Ver senha'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export function ChangePasswordModal({
  userId,
  forced,
  onDone,
  onCancel,
  onSignOut,
}: ChangePasswordModalProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    if (!forced && !current) {
      setError('Informe a sua senha atual.');
      return;
    }
    if (next !== confirm) {
      setError('A confirmação não é igual à nova senha.');
      return;
    }
    setSaving(true);
    try {
      await changeOwnPassword(userId, next, forced ? undefined : current);
      onDone();
    } catch (err) {
      setSaving(false);
      setError(err instanceof AccountError ? err.message : 'Não foi possível trocar a senha.');
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              {forced ? 'Crie a sua senha' : 'Trocar minha senha'}
            </h2>
          </div>
          {!forced && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {forced && (
            <p className="text-sm text-slate-600 leading-relaxed">
              Você entrou com uma senha provisória. Para proteger os dados da oficina, escolha
              agora uma senha só sua.
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!forced && (
            <PasswordInput
              id="pw-current"
              label="Senha atual"
              value={current}
              onChange={setCurrent}
              autoComplete="current-password"
              autoFocus
            />
          )}
          <PasswordInput
            id="pw-new"
            label={`Nova senha (mínimo ${MIN_PASSWORD_LENGTH} caracteres)`}
            value={next}
            onChange={setNext}
            autoComplete="new-password"
            autoFocus={forced}
          />
          <PasswordInput
            id="pw-confirm"
            label="Repita a nova senha"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
          />

          <div className="flex items-center justify-between gap-3 pt-2">
            {forced && onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Sair
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-3">
              {!forced && onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? 'Salvando…' : 'Salvar senha'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
