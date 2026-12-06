import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  Wrench,
  X,
} from 'lucide-react';
import { Mechanic, ServiceOrder } from '../types';
import { getOSMechanics } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface MechanicsSectionProps {
  mechanics: Mechanic[];
  serviceOrders: ServiceOrder[];
  defaultCommissionRate: number;
  onAddMechanic: (data: Omit<Mechanic, 'id'>) => void;
  onUpdateMechanic: (id: string, data: Omit<Mechanic, 'id'>) => void;
  onToggleActive: (id: string) => void;
  onDeleteMechanic: (id: string) => void;
}

const inputClass =
  'w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

const SPECIALTY_SUGGESTIONS = [
  'Mecânica Geral',
  'Motor e Revisão',
  'Freios e Suspensão',
  'Alinhamento e Balanceamento',
  'Injeção e Scanner',
  'Elétrica e Ar-Condicionado',
];

function MechanicFormModal({
  mechanic,
  existingNames,
  defaultCommissionRate,
  onClose,
  onSave,
}: {
  mechanic?: Mechanic;
  existingNames: string[];
  defaultCommissionRate: number;
  onClose: () => void;
  onSave: (data: Omit<Mechanic, 'id'>) => void;
}) {
  const editing = Boolean(mechanic);
  const [nome, setNome] = useState(mechanic?.nome ?? '');
  const [especialidade, setEspecialidade] = useState(
    mechanic?.especialidade ?? ''
  );
  const [telefone, setTelefone] = useState(mechanic?.telefone ?? '');
  const [comissao, setComissao] = useState(
    mechanic?.comissaoPercent !== undefined
      ? String(mechanic.comissaoPercent)
      : ''
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nome.trim();
    if (cleanName.length < 2) {
      setError('Informe o nome completo do mecânico.');
      return;
    }

    const isDuplicate = existingNames.some(
      (n) => n.toLowerCase() === cleanName.toLowerCase()
    );
    if (isDuplicate) {
      setError('Já existe um mecânico cadastrado com esse nome.');
      return;
    }

    let parsedCommission: number | undefined;
    if (comissao.trim() !== '') {
      const val = parseFloat(comissao.replace(',', '.'));
      if (Number.isNaN(val) || val < 0 || val > 100) {
        setError('Informe um percentual de comissão entre 0% e 100%.');
        return;
      }
      parsedCommission = val;
    }

    onSave({
      nome: cleanName,
      especialidade: especialidade.trim() || undefined,
      telefone: telefone.trim() || undefined,
      comissaoPercent: parsedCommission,
      ativo: mechanic ? mechanic.ativo : true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editing ? 'Editar mecânico' : 'Novo mecânico'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="mec-nome"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Nome *
            </label>
            <input
              id="mec-nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Carlos Eduardo"
              className={inputClass}
              autoFocus
            />
          </div>

          <div>
            <label
              htmlFor="mec-especialidade"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Especialidade (opcional)
            </label>
            <input
              id="mec-especialidade"
              type="text"
              value={especialidade}
              onChange={(e) => setEspecialidade(e.target.value)}
              placeholder="Ex.: Motor, Freios, Injeção Eletrônica..."
              className={inputClass}
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {SPECIALTY_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setEspecialidade(item)}
                  className="px-2 py-0.5 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded transition-colors"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="mec-telefone"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Telefone / WhatsApp
              </label>
              <input
                id="mec-telefone"
                type="tel"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(00) 00000-0000"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="mec-comissao"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Comissão própria (%)
              </label>
              <input
                id="mec-comissao"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={comissao}
                onChange={(e) => setComissao(e.target.value)}
                placeholder={`Padrão (${defaultCommissionRate}%)`}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Deixe a comissão em branco para usar o percentual padrão da oficina (
            {defaultCommissionRate}%).
          </p>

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
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              {editing ? 'Salvar alterações' : 'Cadastrar mecânico'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MechanicsSection({
  mechanics,
  serviceOrders,
  defaultCommissionRate,
  onAddMechanic,
  onUpdateMechanic,
  onToggleActive,
  onDeleteMechanic,
}: MechanicsSectionProps) {
  const [editing, setEditing] = useState<Mechanic | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Mechanic | null>(null);

  const osCountByMechanic = useMemo(() => {
    const counts = new Map<string, number>();
    for (const os of serviceOrders) {
      for (const name of getOSMechanics(os)) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return counts;
  }, [serviceOrders]);

  const sorted = useMemo(
    () =>
      [...mechanics].sort(
        (a, b) =>
          Number(b.ativo) - Number(a.ativo) ||
          a.nome.localeCompare(b.nome, 'pt-BR')
      ),
    [mechanics]
  );

  const activeCount = mechanics.filter((m) => m.ativo).length;

  return (
    <div className="space-y-5">
      <section className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Equipe de mecânicos
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Mecânicos ativos aparecem na abertura de OS, na divisão de serviços e no cálculo de comissões.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Novo mecânico
          </button>
        </div>

        <div className="p-6 space-y-4">
          {sorted.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50 px-4">
              <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                <Wrench className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900">
                Nenhum mecânico cadastrado ainda
              </h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Cadastre os mecânicos da oficina para apontá-los nas Ordens de Serviço e acompanhar a comissão individual no Dashboard.
              </p>
              <button
                type="button"
                onClick={() => setEditing('new')}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeiro mecânico
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  <strong className="font-mono text-slate-800">
                    {activeCount}
                  </strong>{' '}
                  ativo(s) de{' '}
                  <strong className="font-mono text-slate-800">
                    {mechanics.length}
                  </strong>{' '}
                  cadastrado(s)
                </span>
                <span>
                  Comissão padrão da oficina:{' '}
                  <strong className="font-mono text-slate-800">
                    {defaultCommissionRate}%
                  </strong>
                </span>
              </div>

              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {sorted.map((mech) => {
                  const osCount = osCountByMechanic.get(mech.nome) ?? 0;
                  return (
                    <li
                      key={mech.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 ${
                        mech.ativo ? '' : 'opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${
                            mech.ativo
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {mech.nome.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-slate-900">
                              {mech.nome}
                            </span>
                            {mech.comissaoPercent !== undefined ? (
                              <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 font-mono tabular-nums">
                                Comissão {mech.comissaoPercent}%
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 font-mono tabular-nums">
                                Padrão ({defaultCommissionRate}%)
                              </span>
                            )}
                            {!mech.ativo && (
                              <span className="text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">
                                inativo
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            {mech.especialidade && (
                              <span>{mech.especialidade}</span>
                            )}
                            {mech.telefone && (
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {mech.telefone}
                              </span>
                            )}
                            <span className="font-mono tabular-nums text-slate-400">
                              {osCount} OS vinculada(s)
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => setEditing(mech)}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                          title="Editar mecânico"
                          aria-label={`Editar ${mech.nome}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleActive(mech.id)}
                          className={`p-2 rounded-lg ${
                            mech.ativo
                              ? 'text-slate-500 hover:text-amber-700 hover:bg-amber-50'
                              : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                          }`}
                          title={
                            mech.ativo
                              ? 'Desativar mecânico'
                              : 'Reativar mecânico'
                          }
                          aria-label={`${mech.ativo ? 'Desativar' : 'Reativar'} ${mech.nome}`}
                        >
                          {mech.ativo ? (
                            <UserX className="w-4 h-4" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(mech)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          title="Excluir mecânico"
                          aria-label={`Excluir ${mech.nome}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <p className="text-[11px] text-slate-500">
                Mecânicos inativos não aparecem para novas OS, mas continuam no histórico de OS antigas e nos relatórios passados.
              </p>
            </>
          )}
        </div>
      </section>

      {editing && (
        <MechanicFormModal
          mechanic={editing === 'new' ? undefined : editing}
          existingNames={mechanics
            .filter((m) => editing === 'new' || m.id !== editing.id)
            .map((m) => m.nome)}
          defaultCommissionRate={defaultCommissionRate}
          onClose={() => setEditing(null)}
          onSave={(data) => {
            if (editing === 'new') {
              onAddMechanic(data);
            } else {
              onUpdateMechanic(editing.id, data);
            }
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Excluir ${deleting.nome}?`}
          description={
            (osCountByMechanic.get(deleting.nome) ?? 0) > 0
              ? `Este mecânico possui ${osCountByMechanic.get(deleting.nome)} OS vinculada(s). As OS já registradas manterão o nome dele no histórico, mas ele sairá do cadastro. Se preferir apenas ocultar para novas OS, use "Desativar".`
              : 'Este mecânico será removido do cadastro da oficina.'
          }
          confirmLabel="Excluir mecânico"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            onDeleteMechanic(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}
