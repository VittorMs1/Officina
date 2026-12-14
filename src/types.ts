export type ModuleId =
  | 'hoje'
  | 'dashboard'
  | 'ordens'
  | 'clientes'
  | 'estoque'
  | 'financeiro'
  | 'configuracoes';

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

/** Every way money comes in or out of the till (OS payments + bank methods). */
export type FinanceMethod = PaymentMethod | 'Transferência' | 'Boleto';

export interface AuthUser {
  id: string;
  nome: string;
  email: string;
  cargo: 'Administrador' | 'Recepção' | 'Mecânico Líder';
}

export interface Mechanic {
  id: string;
  nome: string;
  especialidade?: string;
  telefone?: string;
  /** Percentual próprio de comissão sobre mão de obra; quando vazio, usa a comissão padrão da oficina. */
  comissaoPercent?: number;
  ativo: boolean;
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
  /** Mecânico que executou este serviço (quando vazio, herda o responsável da OS). */
  mecanico?: string;
}

export interface OSPartItem {
  pecaId: string;
  codigo: string;
  nome: string;
  quantidade: number;
  valorUnitario: number;
  /** Cost price frozen when the OS is closed, so margins don't drift with later restocks. */
  custoUnitario?: number;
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
  formaPagamento?: FinanceMethod;
  /** How the closed OS was paid (down payment + installments). */
  pagamento?: OSPaymentPlan;
  desconto?: number; // valor em R$
  garantiaDias?: number;
  kmEntrada?: number;
  nivelCombustivel?: FuelLevel;
  observacoesEntrada?: string;
  servicos: OSServiceItem[];
  pecas: OSPartItem[];
  /** Fotos do veículo na entrada e do serviço (arquivos na pasta do programa). */
  fotos?: OSPhoto[];
  /** Cada vez que a OS fechada foi reaberta (com estorno). */
  reaberturas?: OSReopening[];
}

export interface OSReopening {
  em: string; // ISO datetime
  por: string;
  motivo: string;
}

/** Serviço rápido configurado pela oficina (Configurações → Serviços rápidos). */
export interface ServicePreset {
  id: string;
  descricao: string;
  valor: number;
  /** Itens do estoque incluídos junto com o serviço. */
  pecas: Array<{ pecaId: string; quantidade: number }>;
}

export type OSPhotoKind = 'entrada' | 'servico';

export interface OSPhoto {
  id: string;
  /** Nome do arquivo na pasta de fotos (ex.: foto-1733580000000-ab12.jpg). */
  arquivo: string;
  tipo: OSPhotoKind;
  legenda?: string;
  criadoEm: string; // ISO datetime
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
  formaPagamento: FinanceMethod;
  valor: number;
  osNumero?: string;
}

export interface OSInstallment {
  numero: number;
  valor: number;
  vencimento: string; // YYYY-MM-DD
  forma: FinanceMethod;
}

/** Paid at closing (`entrada`) plus what goes to contas a receber (`parcelas`). */
export interface OSPaymentPlan {
  entrada: number;
  formaEntrada: FinanceMethod;
  parcelas: OSInstallment[];
}

export interface CashClosingItem {
  forma: FinanceMethod;
  esperado: number;
  contado: number;
}

/** End-of-day till check: what the system expected vs. what was counted. */
export interface CashClosing {
  id: string;
  data: string; // YYYY-MM-DD (day being closed)
  fechadoEm: string; // ISO datetime
  responsavel: string;
  fundoTroco: number;
  itens: CashClosingItem[];
  observacao?: string;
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

/** Details of the workshop using GestorAuto; printed on receipts and messages. */
export interface WorkshopProfile {
  nome: string;
  endereco: string;
  cnpj: string;
  telefone: string;
  email: string;
  /** Logo as a data URL (resized on upload to keep storage small). */
  logo?: string;
}

/** Workshop-wide settings edited in Configurações. */
export interface SystemPreferences {
  /** Cash on hand before the first recorded entry. */
  saldoInicialCaixa: number;
  /** Warranty pre-selected when closing an OS. */
  garantiaPadraoDias: number;
}
