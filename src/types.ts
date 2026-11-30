export type ModuleId =
  | 'dashboard'
  | 'ordens'
  | 'clientes'
  | 'estoque'
  | 'financeiro';

export type OSStatus =
  | 'Orçamento'
  | 'Aberta'
  | 'Em Andamento'
  | 'Aguardando Peça'
  | 'Fechada';

export type PaymentMethod =
  | 'PIX'
  | 'Cartão de Crédito'
  | 'Cartão de Débito'
  | 'Dinheiro';

export interface AuthUser {
  id: string;
  nome: string;
  email: string;
  cargo: 'Administrador' | 'Recepção' | 'Mecânico Líder';
}

export interface Vehicle {
  id: string;
  marca: string;
  modelo: string;
  ano: number;
  placa: string;
  kmAtual: number;
  proximaRevisaoKm?: number;
  proximaRevisaoData?: string; // YYYY-MM-DD
}

export interface Client {
  id: string;
  nome: string;
  telefone: string;
  documento: string; // CPF ou CNPJ
  email?: string;
  veiculos: Vehicle[];
}

export interface Part {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  quantidade: number;
  estoqueMinimo: number;
  precoCusto: number;
  precoVenda: number;
}

export interface OSServiceItem {
  id: string;
  descricao: string;
  valor: number;
}

export interface OSPartItem {
  pecaId: string;
  codigo: string;
  nome: string;
  quantidade: number;
  valorUnitario: number;
}

export type FuelLevel = 'Reserva' | '1/4' | '1/2' | '3/4' | 'Cheio';

export interface ServiceOrder {
  id: string;
  numero: string;
  clienteId: string;
  veiculoId: string;
  mecanico: string;
  descricaoProblema: string;
  status: OSStatus;
  dataAbertura: string; // YYYY-MM-DD
  dataPrevisaoEntrega?: string; // YYYY-MM-DD
  dataFechamento?: string; // YYYY-MM-DD
  formaPagamento?: PaymentMethod;
  desconto?: number; // valor em R$
  garantiaDias?: number;
  kmEntrada?: number;
  nivelCombustivel?: FuelLevel;
  observacoesEntrada?: string;
  servicos: OSServiceItem[];
  pecas: OSPartItem[];
}

export interface RestockPayload {
  partId: string;
  quantidadeAdicional: number;
  custoUnitario: number;
  fornecedor: string;
  formaPagamento: FinancialEntry['formaPagamento'];
  lancarNoFinanceiro: boolean;
}

export type FinancialType = 'Entrada' | 'Saida';
export type FinancialStatus = 'Pago' | 'Pendente';

export interface FinancialEntry {
  id: string;
  data: string; // YYYY-MM-DD (data do pagamento ou lançamento)
  dataVencimento?: string; // YYYY-MM-DD (para contas pendentes / boletos)
  status: FinancialStatus;
  descricao: string;
  tipo: FinancialType;
  categoria: string;
  formaPagamento: PaymentMethod | 'Transferência' | 'Boleto';
  valor: number;
  osNumero?: string;
}

export interface MonthlyCashflow {
  mes: string;
  entradas: number;
  saidas: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning';
}
