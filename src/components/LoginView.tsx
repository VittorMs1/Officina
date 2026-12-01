import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { AuthUser } from '../types';

export interface StoredAccount {
  id: string;
  nome: string;
  email: string;
  senha: string;
  cargo: AuthUser['cargo'];
}

const ACCOUNTS_STORAGE_KEY = 'mvs_auth_accounts_v1';

const DEFAULT_ACCOUNTS: StoredAccount[] = [
  {
    id: 'usr-admin',
    nome: 'Marcos Vinicius (Admin)',
    email: 'admin@mvs.com.br',
    senha: 'mvs1234',
    cargo: 'Administrador',
  },
];

function loadAccounts(): StoredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return DEFAULT_ACCOUNTS;
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_ACCOUNTS;
  } catch {
    return DEFAULT_ACCOUNTS;
  }
}

interface LoginViewProps {
  onLoginSuccess: (user: AuthUser) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !senha.trim()) {
      setError('Informe seu e-mail e senha para acessar o sistema.');
      return;
    }

    const accounts = loadAccounts();
    const match = accounts.find(
      (acc) =>
        acc.email.toLowerCase() === normalizedEmail && acc.senha === senha
    );

    if (!match) {
      setError(
        'E-mail ou senha inválidos. Verifique os dados informados e tente novamente.'
      );
      return;
    }

    onLoginSuccess({
      id: match.id,
      nome: match.nome,
      email: match.email,
      cargo: match.cargo,
    });
  };

  const handleFillDefault = () => {
    setEmail('admin@mvs.com.br');
    setSenha('mvs1234');
    setError('');
    setInfo('Credenciais padrão preenchidas. Clique em Entrar para acessar.');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-black text-slate-900">
      {/* Logo oficial como plano de fundo (fundo preto da imagem se funde à página) */}
      <div
        aria-hidden="true"
        className="login-brand-bg absolute inset-0 pointer-events-none"
      />

      {/* Login card: abaixo da logo em telas menores, à direita em telas largas */}
      <main className="relative min-h-screen flex flex-col items-center px-4 pt-[200px] pb-24 xl:pt-0 xl:pb-0 xl:justify-center xl:items-end xl:pr-[8vw]">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
            <div className="px-6 pt-6 pb-4 border-b border-slate-100">
              <h2 className="text-lg font-bold font-display text-slate-900">
                Acesso ao Sistema
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Informe suas credenciais para abrir o painel operacional.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {info && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{info}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  E-mail *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@mvs.com.br"
                    autoComplete="email"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Senha *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Ocultar senha' : 'Ver senha'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                Entrar no Painel
              </button>

              <div className="pt-3 border-t border-slate-100">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-600 leading-relaxed">
                    <span className="font-semibold text-slate-800 block">
                      Acesso padrão da oficina:
                    </span>
                    <span className="font-mono">admin@mvs.com.br</span> ·{' '}
                    <span className="font-mono">mvs1234</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleFillDefault}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    Preencher
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </main>

      <footer className="absolute bottom-0 inset-x-0 px-6 py-4 text-[11px] text-slate-500 text-center xl:text-left xl:px-[4vw]">
        Araripe Macedo, 567 — Jóquei Clube · CNPJ 46.215.635/0001-07 ·
        Tel./WhatsApp (85) 92181-5134
      </footer>
    </div>
  );
}
