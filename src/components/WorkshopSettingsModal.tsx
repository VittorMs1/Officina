import React, { useState } from 'react';
import { AlertCircle, Building2, ImagePlus, Trash2, X } from 'lucide-react';
import { WorkshopProfile } from '../types';

interface WorkshopSettingsModalProps {
  profile: WorkshopProfile;
  onSave: (profile: WorkshopProfile) => void;
  onClose: () => void;
}

/** Longest side of the stored logo; enough for a crisp receipt header. */
const LOGO_MAX_SIDE = 320;
const LOGO_MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Reads an image file and returns a downscaled PNG data URL. */
function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode'));
      img.onload = () => {
        const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

const inputClass =
  'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

export function WorkshopSettingsModal({
  profile,
  onSave,
  onClose,
}: WorkshopSettingsModalProps) {
  const [form, setForm] = useState<WorkshopProfile>(profile);
  const [error, setError] = useState('');

  const set = (field: keyof WorkshopProfile) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Escolha um arquivo de imagem (PNG, JPG ou SVG).');
      return;
    }
    if (file.size > LOGO_MAX_FILE_BYTES) {
      setError('A imagem é muito grande. Use um arquivo de até 5 MB.');
      return;
    }
    try {
      const logo = await resizeLogo(file);
      setForm((prev) => ({ ...prev, logo }));
      setError('');
    } catch {
      setError('Não foi possível ler essa imagem. Tente outro arquivo.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) {
      setError('Informe o nome da oficina.');
      return;
    }
    onSave({
      nome: form.nome.trim(),
      endereco: form.endereco.trim(),
      cnpj: form.cnpj.trim(),
      telefone: form.telefone.trim(),
      email: form.email.trim(),
      logo: form.logo,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building2 className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dados da Oficina
              </h2>
              <p className="text-xs text-slate-500">
                Aparecem no recibo, no orçamento e nas mensagens de WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Logo */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {form.logo ? (
                <img
                  src={form.logo}
                  alt="Logo da oficina"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <ImagePlus className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="space-y-2">
              <div className="text-xs text-slate-600">
                Logo da oficina (opcional). Sai no topo do recibo.
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                  {form.logo ? 'Trocar logo' : 'Enviar logo'}
                  <input
                    id="workshop-logo"
                    type="file"
                    accept="image/*"
                    onChange={handleLogo}
                    className="sr-only"
                  />
                </label>
                {form.logo && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logo: undefined }))}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="workshop-nome" className="block text-xs font-medium text-slate-700 mb-1">
              Nome da oficina *
            </label>
            <input
              id="workshop-nome"
              type="text"
              value={form.nome}
              onChange={set('nome')}
              placeholder="Ex.: Auto Center Silva"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="workshop-endereco" className="block text-xs font-medium text-slate-700 mb-1">
              Endereço
            </label>
            <input
              id="workshop-endereco"
              type="text"
              value={form.endereco}
              onChange={set('endereco')}
              placeholder="Rua, número — bairro, cidade"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="workshop-cnpj" className="block text-xs font-medium text-slate-700 mb-1">
                CNPJ
              </label>
              <input
                id="workshop-cnpj"
                type="text"
                value={form.cnpj}
                onChange={set('cnpj')}
                placeholder="00.000.000/0000-00"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="workshop-telefone" className="block text-xs font-medium text-slate-700 mb-1">
                Telefone / WhatsApp
              </label>
              <input
                id="workshop-telefone"
                type="tel"
                value={form.telefone}
                onChange={set('telefone')}
                placeholder="(00) 00000-0000"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="workshop-email" className="block text-xs font-medium text-slate-700 mb-1">
              E-mail
            </label>
            <input
              id="workshop-email"
              type="email"
              value={form.email}
              onChange={set('email')}
              placeholder="contato@suaoficina.com.br"
              className={inputClass}
            />
          </div>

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
              className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              Salvar dados
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
