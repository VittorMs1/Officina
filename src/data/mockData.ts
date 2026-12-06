import {
  Client,
  FinancialEntry,
  Mechanic,
  MonthlyCashflow,
  Part,
  ServiceOrder,
} from '../types';

function daysOffsetISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function monthsAgoLabel(monthsAgo: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  return MONTH_SHORT_PT[d.getMonth()];
}

export const INITIAL_MECHANICS: Mechanic[] = [
  {
    id: 'mec-1',
    nome: 'Carlos Eduardo',
    especialidade: 'Motor e Revisão Geral',
    telefone: '(85) 99124-3011',
    ativo: true,
  },
  {
    id: 'mec-2',
    nome: 'Rafael Mendes',
    especialidade: 'Freios, Alinhamento e Suspensão',
    telefone: '(85) 99248-5520',
    ativo: true,
  },
  {
    id: 'mec-3',
    nome: 'Tiago Nascimento',
    especialidade: 'Injeção Eletrônica e Scanner',
    telefone: '(85) 99612-8840',
    ativo: true,
  },
  {
    id: 'mec-4',
    nome: 'Bruno Ferreira',
    especialidade: 'Elétrica e Ar-Condicionado',
    telefone: '(85) 99805-1492',
    ativo: true,
  },
];

export const MECHANICS = INITIAL_MECHANICS.map((m) => m.nome);

export const PART_CATEGORIES = [
  'Lubrificantes',
  'Filtros',
  'Freios',
  'Motor e Correias',
  'Ignição',
  'Elétrica',
  'Suspensão',
];

export const FINANCE_CATEGORIES_ENTRADA = [
  'Ordem de Serviço',
  'Serviços Avulsos',
  'Venda de Peças',
  'Outras Receitas',
];

/** Cash on hand before the first recorded entry. */
export const SALDO_INICIAL_CAIXA = 14800.0;

export const FINANCE_CATEGORIES_SAIDA = [
  'Compra de Peças',
  'Aluguel',
  'Energia Elétrica',
  'Salários',
  'Ferramentas e Equipamentos',
  'Despesas Administrativas',
];

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'cli-1',
    nome: 'Marcelo Almeida Santos',
    telefone: '(85) 98421-3309',
    documento: '348.912.408-22',
    email: 'marcelo.almeida@email.com',
    veiculos: [
      {
        id: 'vei-1',
        marca: 'Chevrolet',
        modelo: 'Onix LT 1.0 Turbo',
        ano: 2022,
        placa: 'FGR4B82',
        kmAtual: 46800,
        proximaRevisaoKm: 56000,
        proximaRevisaoData: daysOffsetISO(120),
      },
      {
        id: 'vei-7',
        marca: 'Fiat',
        modelo: 'Argo Drive 1.0',
        ano: 2021,
        placa: 'EKO2C19',
        kmAtual: 52300,
        proximaRevisaoKm: 52000, // revisão vencida por KM
        proximaRevisaoData: daysOffsetISO(-5),
      },
    ],
  },
  {
    id: 'cli-2',
    nome: 'Patrícia Oliveira Lima',
    telefone: '(85) 99104-7751',
    documento: '412.605.188-90',
    email: 'patricia.lima@email.com',
    veiculos: [
      {
        id: 'vei-2',
        marca: 'Hyundai',
        modelo: 'HB20 Comfort 1.0',
        ano: 2021,
        placa: 'BRA3E14',
        kmAtual: 61400,
        proximaRevisaoKm: 71000,
        proximaRevisaoData: daysOffsetISO(180),
      },
    ],
  },
  {
    id: 'cli-3',
    nome: 'Roberto Carlos Nogueira',
    telefone: '(85) 97630-1184',
    documento: '219.874.538-04',
    email: 'roberto.nogueira@email.com',
    veiculos: [
      {
        id: 'vei-3',
        marca: 'Toyota',
        modelo: 'Corolla XEi 2.0',
        ano: 2020,
        placa: 'GHT7A95',
        kmAtual: 84200,
        proximaRevisaoKm: 85000, // revisão próxima (800 km)
        proximaRevisaoData: daysOffsetISO(10),
      },
    ],
  },
  {
    id: 'cli-4',
    nome: 'Fernanda Cristina Souza',
    telefone: '(85) 96518-4920',
    documento: '389.110.748-15',
    email: 'fernanda.souza@email.com',
    veiculos: [
      {
        id: 'vei-4',
        marca: 'Volkswagen',
        modelo: 'Gol 1.6 MSI',
        ano: 2019,
        placa: 'DKM9J31',
        kmAtual: 98500,
        proximaRevisaoKm: 108000,
        proximaRevisaoData: daysOffsetISO(150),
      },
    ],
  },
  {
    id: 'cli-5',
    nome: 'Construtora Horizonte Ltda',
    telefone: '(85) 98842-6012',
    documento: '27.481.903/0001-56',
    email: 'frota@horizonteltda.com.br',
    veiculos: [
      {
        id: 'vei-5',
        marca: 'Fiat',
        modelo: 'Strada Freedom 1.3',
        ano: 2023,
        placa: 'STF5D47',
        kmAtual: 38900,
        proximaRevisaoKm: 40000,
        proximaRevisaoData: daysOffsetISO(12), // revisão próxima
      },
    ],
  },
  {
    id: 'cli-6',
    nome: 'Eduardo Henrique Duarte',
    telefone: '(85) 99375-8840',
    documento: '295.443.818-67',
    email: 'eduardo.duarte@email.com',
    veiculos: [
      {
        id: 'vei-6',
        marca: 'Jeep',
        modelo: 'Compass Longitude T270',
        ano: 2022,
        placa: 'JCP8H63',
        kmAtual: 54100,
        proximaRevisaoKm: 64000,
        proximaRevisaoData: daysOffsetISO(160),
      },
    ],
  },
];

export const INITIAL_PARTS: Part[] = [
  {
    id: 'pec-1',
    codigo: 'LUB-5W30',
    nome: 'Óleo 5W30 Sintético (1L)',
    categoria: 'Lubrificantes',
    quantidade: 28,
    estoqueMinimo: 10,
    precoCusto: 32.0,
    precoVenda: 58.0,
  },
  {
    id: 'pec-2',
    codigo: 'FLT-0102',
    nome: 'Filtro de Óleo Blindado',
    categoria: 'Filtros',
    quantidade: 14,
    estoqueMinimo: 6,
    precoCusto: 18.5,
    precoVenda: 42.0,
  },
  {
    id: 'pec-3',
    codigo: 'FRD-2040',
    nome: 'Pastilha de Freio Dianteira (Jogo)',
    categoria: 'Freios',
    quantidade: 3,
    estoqueMinimo: 5,
    precoCusto: 95.0,
    precoVenda: 185.0,
  },
  {
    id: 'pec-4',
    codigo: 'MTR-3110',
    nome: 'Kit Correia Dentada + Tensor',
    categoria: 'Motor e Correias',
    quantidade: 2,
    estoqueMinimo: 4,
    precoCusto: 175.0,
    precoVenda: 340.0,
  },
  {
    id: 'pec-5',
    codigo: 'IGN-4088',
    nome: 'Jogo de Velas de Ignição (4 un.)',
    categoria: 'Ignição',
    quantidade: 9,
    estoqueMinimo: 4,
    precoCusto: 78.0,
    precoVenda: 155.0,
  },
  {
    id: 'pec-6',
    codigo: 'FRD-5015',
    nome: 'Fluido de Freio DOT 4 (500ml)',
    categoria: 'Freios',
    quantidade: 12,
    estoqueMinimo: 5,
    precoCusto: 22.0,
    precoVenda: 48.0,
  },
  {
    id: 'pec-7',
    codigo: 'FLT-0218',
    nome: 'Filtro de Ar do Motor',
    categoria: 'Filtros',
    quantidade: 11,
    estoqueMinimo: 5,
    precoCusto: 24.0,
    precoVenda: 55.0,
  },
  {
    id: 'pec-8',
    codigo: 'ELE-6060',
    nome: 'Bateria Automotiva 60Ah Selada',
    categoria: 'Elétrica',
    quantidade: 5,
    estoqueMinimo: 3,
    precoCusto: 290.0,
    precoVenda: 480.0,
  },
];

// Datas relativas à data atual para funcionar nas visões Dia, Semana e Mês
export const INITIAL_SERVICE_ORDERS: ServiceOrder[] = [
  {
    id: 'os-1007',
    numero: 'OS-1007',
    clienteId: 'cli-1',
    veiculoId: 'vei-7',
    mecanico: 'Bruno Ferreira',
    descricaoProblema:
      'Orçamento para revisão dos 50.000 km: troca de óleo, velas, filtros e limpeza de bicos.',
    status: 'Orçamento',
    dataAbertura: daysOffsetISO(0),
    dataPrevisaoEntrega: daysOffsetISO(2),
    kmEntrada: 52300,
    nivelCombustivel: '1/2',
    observacoesEntrada: 'Cliente solicitou orçamento detalhado pelo WhatsApp antes de liberar.',
    servicos: [
      { id: 'srv-13', descricao: 'Mão de obra revisão 50.000 km', valor: 210.0 },
      { id: 'srv-14', descricao: 'Limpeza de bicos injetores', valor: 130.0 },
    ],
    pecas: [
      {
        pecaId: 'pec-1',
        codigo: 'LUB-5W30',
        nome: 'Óleo 5W30 Sintético (1L)',
        quantidade: 3,
        valorUnitario: 58.0,
      },
      {
        pecaId: 'pec-5',
        codigo: 'IGN-4088',
        nome: 'Jogo de Velas de Ignição (4 un.)',
        quantidade: 1,
        valorUnitario: 155.0,
      },
    ],
  },
  {
    id: 'os-1006',
    numero: 'OS-1006',
    clienteId: 'cli-1',
    veiculoId: 'vei-1',
    mecanico: 'Carlos Eduardo',
    descricaoProblema:
      'Revisão programada de 45.000 km com troca de óleo, filtros e inspeção de freios.',
    status: 'Em Andamento',
    dataAbertura: daysOffsetISO(-1),
    dataPrevisaoEntrega: daysOffsetISO(0), // Entrega hoje
    kmEntrada: 46800,
    nivelCombustivel: '1/2',
    observacoesEntrada: 'Lataria íntegra; estepe, macaco e triângulo conferidos.',
    servicos: [
      {
        id: 'srv-1',
        descricao: 'Mão de obra revisão 45.000 km',
        valor: 220.0,
        mecanico: 'Carlos Eduardo',
      },
      {
        id: 'srv-2',
        descricao: 'Alinhamento e balanceamento 4 rodas',
        valor: 140.0,
        mecanico: 'Rafael Mendes',
      },
    ],
    pecas: [
      {
        pecaId: 'pec-1',
        codigo: 'LUB-5W30',
        nome: 'Óleo 5W30 Sintético (1L)',
        quantidade: 4,
        valorUnitario: 58.0,
      },
      {
        pecaId: 'pec-2',
        codigo: 'FLT-0102',
        nome: 'Filtro de Óleo Blindado',
        quantidade: 1,
        valorUnitario: 42.0,
      },
      {
        pecaId: 'pec-7',
        codigo: 'FLT-0218',
        nome: 'Filtro de Ar do Motor',
        quantidade: 1,
        valorUnitario: 55.0,
      },
    ],
  },
  {
    id: 'os-1005',
    numero: 'OS-1005',
    clienteId: 'cli-6',
    veiculoId: 'vei-6',
    mecanico: 'Rafael Mendes',
    descricaoProblema:
      'Ruído metálico nas rodas dianteiras ao frear e pedal levemente esponjoso.',
    status: 'Em Andamento',
    dataAbertura: daysOffsetISO(-2),
    dataPrevisaoEntrega: daysOffsetISO(1),
    kmEntrada: 54100,
    nivelCombustivel: '3/4',
    observacoesEntrada: 'Pequeno risco superficial no para-choque dianteiro direito.',
    servicos: [
      { id: 'srv-3', descricao: 'Substituição de pastilhas dianteiras', valor: 180.0 },
      { id: 'srv-4', descricao: 'Sangria e troca do fluido de freio', valor: 110.0 },
    ],
    pecas: [
      {
        pecaId: 'pec-3',
        codigo: 'FRD-2040',
        nome: 'Pastilha de Freio Dianteira (Jogo)',
        quantidade: 1,
        valorUnitario: 185.0,
      },
      {
        pecaId: 'pec-6',
        codigo: 'FRD-5015',
        nome: 'Fluido de Freio DOT 4 (500ml)',
        quantidade: 2,
        valorUnitario: 48.0,
      },
    ],
  },
  {
    id: 'os-1004',
    numero: 'OS-1004',
    clienteId: 'cli-4',
    veiculoId: 'vei-4',
    mecanico: 'Tiago Nascimento',
    descricaoProblema:
      'Troca preventiva do kit de correia dentada aos 98.000 km e falha leve na partida a frio.',
    status: 'Aguardando Peça',
    dataAbertura: daysOffsetISO(-4),
    dataPrevisaoEntrega: daysOffsetISO(-1), // Atrasada
    kmEntrada: 98500,
    nivelCombustivel: '1/4',
    observacoesEntrada: 'Sem avarias novas; cliente deixou chave reserva.',
    servicos: [
      { id: 'srv-5', descricao: 'Troca de kit correia dentada e sincronismo', valor: 380.0 },
      { id: 'srv-6', descricao: 'Diagnóstico computadorizado via scanner', valor: 90.0 },
    ],
    pecas: [
      {
        pecaId: 'pec-4',
        codigo: 'MTR-3110',
        nome: 'Kit Correia Dentada + Tensor',
        quantidade: 1,
        valorUnitario: 340.0,
      },
      {
        pecaId: 'pec-5',
        codigo: 'IGN-4088',
        nome: 'Jogo de Velas de Ignição (4 un.)',
        quantidade: 1,
        valorUnitario: 155.0,
      },
    ],
  },
  {
    id: 'os-1003',
    numero: 'OS-1003',
    clienteId: 'cli-5',
    veiculoId: 'vei-5',
    mecanico: 'Bruno Ferreira',
    descricaoProblema:
      'Veículo sem carga na partida pela manhã; cliente relata luz de bateria piscando.',
    status: 'Aberta',
    dataAbertura: daysOffsetISO(0),
    dataPrevisaoEntrega: daysOffsetISO(1),
    kmEntrada: 38900,
    nivelCombustivel: 'Cheio',
    observacoesEntrada: 'Veículo chegou via guincho; caçamba com caixa de ferramentas.',
    servicos: [
      { id: 'srv-7', descricao: 'Teste de alternador e sistema de carga', valor: 95.0 },
      { id: 'srv-8', descricao: 'Substituição de bateria e limpeza de bornes', valor: 65.0 },
    ],
    pecas: [
      {
        pecaId: 'pec-8',
        codigo: 'ELE-6060',
        nome: 'Bateria Automotiva 60Ah Selada',
        quantidade: 1,
        valorUnitario: 480.0,
      },
    ],
  },
  {
    id: 'os-1002',
    numero: 'OS-1002',
    clienteId: 'cli-3',
    veiculoId: 'vei-3',
    mecanico: 'Carlos Eduardo',
    descricaoProblema:
      'Revisão completa de 80.000 km: troca de óleo, filtros, velas e fluido de freio.',
    status: 'Fechada',
    dataAbertura: daysOffsetISO(-6),
    dataPrevisaoEntrega: daysOffsetISO(-4),
    dataFechamento: daysOffsetISO(-4),
    formaPagamento: 'Cartão de Crédito',
    garantiaDias: 90,
    kmEntrada: 84200,
    nivelCombustivel: '1/2',
    servicos: [
      {
        id: 'srv-9',
        descricao: 'Revisão completa de 80.000 km',
        valor: 420.0,
        mecanico: 'Carlos Eduardo',
      },
      {
        id: 'srv-10',
        descricao: 'Limpeza de corpo de borboleta e injeção',
        valor: 160.0,
        mecanico: 'Tiago Nascimento',
      },
    ],
    pecas: [
      {
        pecaId: 'pec-1',
        codigo: 'LUB-5W30',
        nome: 'Óleo 5W30 Sintético (1L)',
        quantidade: 5,
        valorUnitario: 58.0,
      },
      {
        pecaId: 'pec-2',
        codigo: 'FLT-0102',
        nome: 'Filtro de Óleo Blindado',
        quantidade: 1,
        valorUnitario: 42.0,
      },
      {
        pecaId: 'pec-5',
        codigo: 'IGN-4088',
        nome: 'Jogo de Velas de Ignição (4 un.)',
        quantidade: 1,
        valorUnitario: 155.0,
      },
      {
        pecaId: 'pec-6',
        codigo: 'FRD-5015',
        nome: 'Fluido de Freio DOT 4 (500ml)',
        quantidade: 1,
        valorUnitario: 48.0,
      },
    ],
  },
  {
    id: 'os-1001',
    numero: 'OS-1001',
    clienteId: 'cli-2',
    veiculoId: 'vei-2',
    mecanico: 'Rafael Mendes',
    descricaoProblema:
      'Troca de óleo de rotina e verificação de pastilhas dianteiras.',
    status: 'Fechada',
    dataAbertura: daysOffsetISO(-1),
    dataPrevisaoEntrega: daysOffsetISO(0),
    dataFechamento: daysOffsetISO(0),
    formaPagamento: 'PIX',
    garantiaDias: 90,
    kmEntrada: 61400,
    nivelCombustivel: '3/4',
    servicos: [
      { id: 'srv-11', descricao: 'Troca de óleo e filtros', valor: 120.0 },
      { id: 'srv-12', descricao: 'Troca de pastilhas de freio dianteiras', valor: 150.0 },
    ],
    pecas: [
      {
        pecaId: 'pec-1',
        codigo: 'LUB-5W30',
        nome: 'Óleo 5W30 Sintético (1L)',
        quantidade: 4,
        valorUnitario: 58.0,
      },
      {
        pecaId: 'pec-2',
        codigo: 'FLT-0102',
        nome: 'Filtro de Óleo Blindado',
        quantidade: 1,
        valorUnitario: 42.0,
      },
      {
        pecaId: 'pec-3',
        codigo: 'FRD-2040',
        nome: 'Pastilha de Freio Dianteira (Jogo)',
        quantidade: 1,
        valorUnitario: 185.0,
      },
    ],
  },
];

export const INITIAL_FINANCIAL_ENTRIES: FinancialEntry[] = [
  {
    id: 'fin-11',
    data: daysOffsetISO(0),
    dataVencimento: daysOffsetISO(2),
    status: 'Pendente',
    descricao: 'Boleto Fornecedor — Lote de filtros e correias (AutoPeças Ceará)',
    tipo: 'Saida',
    categoria: 'Compra de Peças',
    formaPagamento: 'Boleto',
    valor: 1380.0,
  },
  {
    id: 'fin-10',
    data: daysOffsetISO(-2),
    dataVencimento: daysOffsetISO(5),
    status: 'Pendente',
    descricao: 'Faturamento Frota (30 dias) — Construtora Horizonte Ltda',
    tipo: 'Entrada',
    categoria: 'Ordem de Serviço',
    formaPagamento: 'Boleto',
    valor: 1850.0,
  },
  {
    id: 'fin-7',
    data: daysOffsetISO(0),
    status: 'Pago',
    descricao: 'Fechamento OS-1001 — Patrícia Oliveira Lima (HB20 Comfort 1.0)',
    tipo: 'Entrada',
    categoria: 'Ordem de Serviço',
    formaPagamento: 'PIX',
    valor: 729.0,
    osNumero: 'OS-1001',
  },
  {
    id: 'fin-1',
    data: daysOffsetISO(-1),
    status: 'Pago',
    descricao: 'Serviço avulso — Alinhamento e balanceamento (Fiat Argo)',
    tipo: 'Entrada',
    categoria: 'Serviços Avulsos',
    formaPagamento: 'Cartão de Débito',
    valor: 180.0,
  },
  {
    id: 'fin-2',
    data: daysOffsetISO(-2),
    status: 'Pago',
    descricao: 'Reposição de estoque — Distribuidora AutoPeças Sul',
    tipo: 'Saida',
    categoria: 'Compra de Peças',
    formaPagamento: 'Boleto',
    valor: 2450.0,
  },
  {
    id: 'fin-3',
    data: daysOffsetISO(-3),
    status: 'Pago',
    descricao: 'Revisão e troca de embreagem — Cliente Balcão (VW Fox)',
    tipo: 'Entrada',
    categoria: 'Serviços Avulsos',
    formaPagamento: 'Cartão de Crédito',
    valor: 1640.0,
  },
  {
    id: 'fin-4',
    data: daysOffsetISO(-4),
    status: 'Pago',
    descricao: 'Fechamento OS-1002 — Roberto Carlos Nogueira (Corolla XEi 2.0)',
    tipo: 'Entrada',
    categoria: 'Ordem de Serviço',
    formaPagamento: 'Cartão de Crédito',
    valor: 1115.0,
    osNumero: 'OS-1002',
  },
  {
    id: 'fin-5',
    data: daysOffsetISO(-8),
    status: 'Pago',
    descricao: 'Conta de Energia Elétrica — Galpão Oficina',
    tipo: 'Saida',
    categoria: 'Energia Elétrica',
    formaPagamento: 'Boleto',
    valor: 890.0,
  },
  {
    id: 'fin-6',
    data: daysOffsetISO(-10),
    status: 'Pago',
    descricao: 'Diagnóstico de injeção e higienização A/C (Honda Civic)',
    tipo: 'Entrada',
    categoria: 'Serviços Avulsos',
    formaPagamento: 'PIX',
    valor: 520.0,
  },
  {
    id: 'fin-8',
    data: daysOffsetISO(-14),
    status: 'Pago',
    descricao: 'Aluguel mensal do galpão comercial',
    tipo: 'Saida',
    categoria: 'Aluguel',
    formaPagamento: 'Transferência',
    valor: 3600.0,
  },
  {
    id: 'fin-9',
    data: daysOffsetISO(-16),
    status: 'Pago',
    descricao: 'Manutenção preventiva frota local (3 veículos)',
    tipo: 'Entrada',
    categoria: 'Ordem de Serviço',
    formaPagamento: 'PIX',
    valor: 4980.0,
  },
];

// Histórico dos 5 meses anteriores para compor o gráfico de 6 meses (o 6º mês é o mês atual dinâmico)
export const HISTORICAL_CASHFLOW: MonthlyCashflow[] = [
  { mes: monthsAgoLabel(5), entradas: 14200, saidas: 8900 },
  { mes: monthsAgoLabel(4), entradas: 16800, saidas: 9400 },
  { mes: monthsAgoLabel(3), entradas: 15400, saidas: 9100 },
  { mes: monthsAgoLabel(2), entradas: 18900, saidas: 10200 },
  { mes: monthsAgoLabel(1), entradas: 17650, saidas: 9850 },
];
