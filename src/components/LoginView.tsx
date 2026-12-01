import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { AuthUser, WorkshopProfile } from '../types';

export interface StoredAccount {
  id: string;
  nome: string;
  email: string;
  senha: string;
  cargo: AuthUser['cargo'];
}

const ACCOUNTS_STORAGE_KEY = 'gestorauto_auth_accounts_v1';

/** First-access login for a new installation. */
const DEFAULT_EMAIL = 'admin@gestorauto.com.br';
const DEFAULT_PASSWORD = 'admin123';

const DEFAULT_ACCOUNTS: StoredAccount[] = [
  {
    id: 'usr-admin',
    nome: 'Administrador',
    email: DEFAULT_EMAIL,
    senha: DEFAULT_PASSWORD,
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
  /** Shown in the side panel footer once the workshop fills its details. */
  workshop: WorkshopProfile;
  onLoginSuccess: (user: AuthUser) => void;
}

export function LoginView({ workshop, onLoginSuccess }: LoginViewProps) {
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
    setEmail(DEFAULT_EMAIL);
    setSenha(DEFAULT_PASSWORD);
    setError('');
    setInfo('Credenciais padrão preenchidas. Clique em Entrar para acessar.');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Left Brand Panel (Desktop) */}
      <aside className="theme-original hidden lg:flex lg:w-[44%] xl:w-[42%] bg-slate-900 text-slate-100 flex-col justify-between p-12 border-r border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="text-lg font-bold font-display tracking-tight text-white">
                GestorAuto
              </div>
              <div className="text-xs text-slate-400">
                Gestão para Oficinas Mecânicas
              </div>
            </div>
          </div>

          <div className="mt-16 max-w-md space-y-5">
            <h1 className="text-3xl font-bold font-display tracking-tight text-white leading-tight">
              Controle completo do pátio, estoque e caixa em um só lugar.
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Gerencie orçamentos, ordens de serviço com checklist de entrada,
              reposição de estoque, contas a pagar e receber e comissões da
              equipe com salvamento automático.
            </p>

            <div className="pt-4 space-y-3 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span>
                  Orçamentos, previsão de entrega e envio rápido para WhatsApp
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span>
                  Baixa automática de estoque e integração direta com o caixa
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span>
                  Dados salvos automaticamente sem perda ao fechar ou atualizar
                </span>
              </div>
            </div>
          </div>
        </div>

        {workshop.nome && (
          <div className="pt-8 border-t border-slate-800 text-xs text-slate-400 space-y-1">
            <div className="flex items-center gap-2.5">
              {workshop.logo && (
                <img
                  src={workshop.logo}
                  alt=""
                  className="w-8 h-8 object-contain shrink-0"
                />
              )}
              <div className="font-semibold text-slate-200">{workshop.nome}</div>
            </div>
            {(workshop.endereco || workshop.cnpj) && (
              <div>
                {[workshop.endereco, workshop.cnpj && `CNPJ: ${workshop.cnpj}`]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
            {workshop.telefone && <div>Tel./WhatsApp: {workshop.telefone}</div>}
          </div>
        )}
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-3 justify-center">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-bold font-display text-slate-900">
                GestorAuto
              </div>
              <div className="text-xs text-slate-500">
                {workshop.nome || 'Gestão para Oficinas'}
              </div>
            </div>
          </div>

          <div className="bg-surface border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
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
                    placeholder="seu@email.com.br"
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
                      Primeiro acesso:
                    </span>
                    <span className="font-mono">{DEFAULT_EMAIL}</span> ·{' '}
                    <span className="font-mono">{DEFAULT_PASSWORD}</span>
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
    </div>
  );
}
