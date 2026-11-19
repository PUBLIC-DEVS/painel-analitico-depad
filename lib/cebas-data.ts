/**
 * Camada de dados do dashboard CEBAS (server-side).
 *
 * Fonte: planilha "BASE CEBAS - CONSOLIDADA FINAL v3.xlsx" no SharePoint,
 * atualizada a cada 15 min por um fluxo Power Automate + Office Script.
 *
 * Duas abas lidas:
 *   • "PAINEL GERENCIAL"  → KPIs, tabelas de analistas/diligências/resultados/perfil/pendências
 *   • "CEBAS_CHART_DATA"  → dados tabulares limpos para os gráficos (etapas, tramitação, UF…)
 *
 * Em dev (USE_LOCAL_FILES / sem login) retorna dados de demonstração.
 */

import { unstable_cache } from "next/cache";
import { auth } from "@/auth";
import { config } from "@/config";

/* ════════════════════════════════ Tipos ════════════════════════════════ */

export interface CebasKpis {
  processosAcompanhados: number;
  ativos: number;
  ativosNota: string;
  aguardandoDistribuicao: number;
  aguardandoDistribuicaoNota: string;
  diligencia60d: number;
  diligencia60dNota: string;
  decisoesMerito: number;
  decisoesMeritoNota: string;
}

export interface CebasKpis2 {
  ativosComAnalista: number;
  comDistribuicao: number;
  comDiligencia: number;
  comDesfecho: number;
}

export interface AnalistaRow {
  nome: string;
  ativos: number;
  distribuicao: number;
  diligencia: number;
  diligencia60d: number;
  resposta: number;
}

export interface DiligenciaRow {
  indicador: string;
  quantidade: number;
  percentual: string;
}

export interface ResultadosData {
  decisoes: number;
  deferimentos: number;
  deferimentosPct: string;
  indeferimentos: number;
  indeferimentosPct: string;
  desfechoAdmin: number;
  encaminhados: number;
}

export interface PosDecisaoData {
  prazoRecursal: number;
  prazoEncerrado: number;
  prazoEncerradoPct: string;
  recursosProtocolados: number;
  aguardandoDecisao: number;
  comDecisao: number;
}

export interface PerfilItem {
  nome: string;
  quantidade: number;
}

export interface PendenciasData {
  ocorrencias: number;
  processosComPendencia: number;
  itens: { descricao: string; quantidade: number }[];
}

export interface ChartItem {
  nome: string;
  valor: number;
}

export interface CebasData {
  atualizadoEm: string;
  kpis: CebasKpis;
  kpis2: CebasKpis2;
  analistas: AnalistaRow[];
  diligencias: DiligenciaRow[];
  resultados: ResultadosData;
  posDecisao: PosDecisaoData;
  tipoRequerimento: PerfilItem[];
  motivoRecebimento: PerfilItem[];
  macroregiao: PerfilItem[];
  pendencias: PendenciasData;
  // Dados para gráficos (fonte: aba oculta CEBAS_CHART_DATA)
  chartEtapas: ChartItem[];
  chartTempoTramitacao: ChartItem[];
  chartTempoDiligencia: ChartItem[];
  chartResultados: ChartItem[];
  chartUfDiligencia60d: ChartItem[];
  chartRequerimentosPorAno: ChartItem[];
}

/* ═══════════════════════════ Infra Graph API ═══════════════════════════ */

// Arquivo "BASE CEBAS - CONSOLIDADA FINAL v3.xlsx" no SharePoint.
// Por padrão é lido pelo link de compartilhamento (Graph /shares), sem precisar do GUID.
// Plano B: se CEBAS_FILE_ID (uniqueId, sem chaves) estiver definido no ambiente, ele tem prioridade.
const CEBAS_SHARE_URL =
  "https://mdsgov.sharepoint.com/:x:/s/EquipeDEPAD/IQAQwX7AAZJsQaibASWkP8ngARosZsfxc6Vj4LVW07QY-Kc";
const CEBAS_FILE_ID = process.env.CEBAS_FILE_ID ?? "";

// Codificação exigida pela Graph para links de compartilhamento: "u!" + base64url sem padding.
const shareId = (url: string) =>
  "u!" + Buffer.from(url, "utf8").toString("base64").replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-");

const cebasBase = () =>
  CEBAS_FILE_ID
    ? `https://graph.microsoft.com/v1.0/sites/` +
      `${config.sharepoint.hostname},52f29331-c2f3-49dd-a449-d2c173ec9eba,5f34bf7f-2136-4760-b81b-72e398af492d` +
      `/drive/items/${CEBAS_FILE_ID}`
    : `https://graph.microsoft.com/v1.0/shares/${shareId(CEBAS_SHARE_URL)}/driveItem`;

const cebasEndpoint = (aba: string) =>
  `${cebasBase()}/workbook/worksheets('${encodeURIComponent(aba)}')/usedRange?$select=text`;

/** Lê uma aba inteira da planilha CEBAS e devolve o grid completo (sem pular header). */
async function lerAbaCebas(token: string, aba: string): Promise<string[][]> {
  const res = await fetch(cebasEndpoint(aba), {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: 900 }, // 15 min — bate com a frequência do Power Automate
  });
  if (!res.ok)
    throw new Error(
      `Graph ${res.status} (CEBAS/${aba}): ${(await res.text()).slice(0, 200)}`,
    );
  const json: { text: string[][] } = await res.json();
  return json.text;
}

/* ═══════════════════════════ Helpers de parse ══════════════════════════ */

const num = (v?: string) => {
  if (!v) return 0;
  const n = parseFloat(v.replace(/[^\d,.\-]/g, "").replace(",", "."));
  return isNaN(n) ? 0 : n;
};

/**
 * Lê uma célula do grid. `row` e `col` são 1-based (igual ao Excel).
 * Ex.: cell(g, 8, 1) → A8; cell(g, 8, 15) → O8.
 */
const cell = (g: string[][], row: number, col: number) =>
  (g[row - 1]?.[col - 1] ?? "").trim();

const numCell = (g: string[][], row: number, col: number) => num(cell(g, row, col));

/**
 * Procura a primeira row (0-based) onde `col` (0-based) contém `text`.
 * Busca case-insensitive. Retorna -1 se não achar.
 */
function findRow(g: string[][], col: number, text: string): number {
  const lower = text.toLowerCase();
  for (let r = 0; r < g.length; r++) {
    if ((g[r]?.[col] ?? "").trim().toLowerCase().includes(lower)) return r;
  }
  return -1;
}

/**
 * Detecta quais colunas da `headerRow` (0-based) têm conteúdo e devolve seus
 * índices 0-based, na ordem em que aparecem. Útil para tabelas com colunas
 * espaçadas por merges.
 */
function headerCols(g: string[][], headerRow: number): number[] {
  const row = g[headerRow] ?? [];
  const cols: number[] = [];
  for (let c = 0; c < row.length; c++) {
    if (row[c]?.trim()) cols.push(c);
  }
  return cols;
}

/**
 * Lê uma seção tabular vertical do CEBAS_CHART_DATA.
 * `keyCol` e `valCol` são 0-based. Lê a partir de `startRow` (0-based, padrão 1
 * para pular o header) até encontrar uma célula vazia na coluna-chave.
 */
function readChartSection(
  g: string[][],
  keyCol: number,
  valCol: number,
  startRow = 1,
): ChartItem[] {
  const items: ChartItem[] = [];
  for (let r = startRow; r < g.length; r++) {
    const nome = (g[r]?.[keyCol] ?? "").trim();
    if (!nome) break;
    items.push({ nome, valor: num(g[r]?.[valCol]) });
  }
  return items;
}

/* ═══════════════════════ Parse PAINEL GERENCIAL ════════════════════════ */

/**
 * Extrai KPIs, tabelas e dados de perfil do grid do PAINEL GERENCIAL.
 *
 * As posições das células vêm do mapeamento feito sobre a planilha v3.
 * Se o layout mudar, basta ajustar os números de row/col abaixo.
 *
 * Referência rápida das posições (Excel 1-based):
 *   KPI row 1:  labels row 6, valores row 8, notas row 11
 *   KPI row 2:  labels row 14, valores row 15
 *   Analistas:  header row 22, dados rows 23–29
 *   Diligências: header row 41, dados rows 42–47
 *   Resultados:  esquerda A83:D88, pós-decisão K83:N88
 *   Perfil:      header row 101, dados rows 102–106
 *   Pendências:  header row 145, tabela rows 149–157
 */
function parsePainelGerencial(
  g: string[][],
): Omit<
  CebasData,
  | "chartEtapas"
  | "chartTempoTramitacao"
  | "chartTempoDiligencia"
  | "chartResultados"
  | "chartUfDiligencia60d"
  | "chartRequerimentosPorAno"
> {
  // ─── Timestamp de atualização (célula M4 ou adjacente) ───
  const atualizadoEm = cell(g, 4, 13) || cell(g, 4, 14) || "";

  // ─── KPIs — linha 1 (valores na row 8, notas na row 11) ───
  //   A8 = processos acompanhados     D8 = ativos
  //   H8 = aguardando distribuição     K8 = diligência aberta >60d
  //   O8 = decisões de mérito
  const kpis: CebasKpis = {
    processosAcompanhados: numCell(g, 8, 1),
    ativos: numCell(g, 8, 4),
    ativosNota: cell(g, 11, 4),
    aguardandoDistribuicao: numCell(g, 8, 8),
    aguardandoDistribuicaoNota: cell(g, 11, 8),
    diligencia60d: numCell(g, 8, 11),
    diligencia60dNota: cell(g, 11, 11),
    decisoesMerito: numCell(g, 8, 15),
    decisoesMeritoNota: cell(g, 11, 15),
  };

  // ─── KPIs — linha 2 (valores na row 15) ───
  //   A15 = ativos com analista        E15 = com distribuição registrada
  //   I15 = com diligência aberta      M15 = com desfecho administrativo
  const kpis2: CebasKpis2 = {
    ativosComAnalista: numCell(g, 15, 1),
    comDistribuicao: numCell(g, 15, 5),
    comDiligencia: numCell(g, 15, 9),
    comDesfecho: numCell(g, 15, 13),
  };

  // ─── Distribuição por analista (header row 22, dados rows 23–29) ───
  // Colunas podem estar espaçadas (merged cells). Detecta via header.
  const analistaHeaderRow = 21; // 0-based = row 22
  const analistaCols = headerCols(g, analistaHeaderRow);
  // Esperamos 6 colunas: nome, ativos, distribuição, diligência, >60d, resposta

  const analistas: AnalistaRow[] = [];
  for (let r = 22; r <= 29; r++) {
    // 0-based
    const row = g[r];
    if (!row) continue;
    const nome = (row[analistaCols[0]] ?? "").trim();
    if (!nome || nome.toUpperCase() === "TOTAL") continue;
    analistas.push({
      nome,
      ativos: num(row[analistaCols[1]]),
      distribuicao: num(row[analistaCols[2]]),
      diligencia: num(row[analistaCols[3]]),
      diligencia60d: num(row[analistaCols[4]]),
      resposta: num(row[analistaCols[5]]),
    });
  }

  // ─── Diligências (header row 41, dados rows 42–47) ───
  const diligHeaderRow = 40; // 0-based
  const diligCols = headerCols(g, diligHeaderRow);

  const diligencias: DiligenciaRow[] = [];
  for (let r = 41; r <= 46; r++) {
    const row = g[r];
    if (!row) continue;
    const indicador = (row[diligCols[0]] ?? "").trim();
    if (!indicador) continue;
    diligencias.push({
      indicador,
      quantidade: num(row[diligCols[1]]),
      percentual: (row[diligCols[2]] ?? "").trim(),
    });
  }

  // ─── Resultados (rows 84–88, colunas A–D) ───
  const resultados: ResultadosData = {
    decisoes: numCell(g, 84, 2),
    deferimentos: numCell(g, 85, 2),
    deferimentosPct: cell(g, 85, 3),
    indeferimentos: numCell(g, 86, 2),
    indeferimentosPct: cell(g, 86, 3),
    desfechoAdmin: numCell(g, 87, 2),
    encaminhados: numCell(g, 88, 2),
  };

  // ─── Pós-decisão (rows 84–88, colunas K–N) ───
  const posDecisao: PosDecisaoData = {
    prazoRecursal: numCell(g, 84, 12),
    prazoEncerrado: numCell(g, 85, 12),
    prazoEncerradoPct: cell(g, 85, 13),
    recursosProtocolados: numCell(g, 86, 12),
    aguardandoDecisao: numCell(g, 87, 12),
    comDecisao: numCell(g, 88, 12),
  };

  // ─── Perfil (header row 101, dados rows 102–106) ───
  // Tipo de requerimento (A–C), Motivo de recebimento (E–G), Macrorregião (I–K)
  const perfilStart = 101; // 0-based = row 102

  const tipoRequerimento: PerfilItem[] = [];
  const motivoRecebimento: PerfilItem[] = [];
  const macroregiao: PerfilItem[] = [];

  for (let r = perfilStart; r < perfilStart + 5; r++) {
    const row = g[r];
    if (!row) break;

    // Tipo de requerimento (A=0, valor em C=2 ou B=1)
    const tipoNome = (row[0] ?? "").trim();
    if (tipoNome) {
      tipoRequerimento.push({
        nome: tipoNome,
        quantidade: num(row[2]) || num(row[1]),
      });
    }

    // Motivo de recebimento (E=4, valor em G=6 ou F=5)
    const motivoNome = (row[4] ?? "").trim();
    if (motivoNome) {
      motivoRecebimento.push({
        nome: motivoNome,
        quantidade: num(row[6]) || num(row[5]),
      });
    }

    // Macrorregião (I=8, valor em K=10 ou J=9)
    const regiaoNome = (row[8] ?? "").trim();
    if (regiaoNome) {
      macroregiao.push({
        nome: regiaoNome,
        quantidade: num(row[10]) || num(row[9]),
      });
    }
  }

  // ─── Pendências de qualidade ───
  // A145 = "OCORRÊNCIAS\n373", E145 = "PROCESSOS COM ALGUMA PENDÊNCIA\n314"
  const ocText = cell(g, 145, 1);
  const ppText = cell(g, 145, 5);
  const ocorrencias = num(ocText.split("\n").pop());
  const processosComPendencia = num(ppText.split("\n").pop());

  const pendItens: { descricao: string; quantidade: number }[] = [];
  for (let r = 148; r <= 157; r++) {
    // 0-based
    const row = g[r];
    if (!row) break;
    const desc = (row[0] ?? "").trim();
    if (!desc) break;
    pendItens.push({ descricao: desc, quantidade: num(row[6]) });
  }

  return {
    atualizadoEm,
    kpis,
    kpis2,
    analistas,
    diligencias,
    resultados,
    posDecisao,
    tipoRequerimento,
    motivoRecebimento,
    macroregiao,
    pendencias: { ocorrencias, processosComPendencia, itens: pendItens },
  };
}

/* ═══════════════════════ Parse CEBAS_CHART_DATA ═══════════════════════ */

/**
 * Extrai os dados de gráfico da aba oculta CEBAS_CHART_DATA.
 *
 * Layout da aba (pares de colunas lado a lado, 0-based):
 *   A(0)–B(1):  analista / ativos (já coberto pela tabela do PAINEL GERENCIAL)
 *   E(4)–F(5):  tempo de diligência
 *   H(7)–I(8):  etapa
 *   K(10)–L(11): tempo de tramitação
 *   N(13)–O(14): resultado
 *   Q(16)–R(17): UF com diligência >60 dias
 *   T(19)–U(20): requerimentos por ano
 */
function parseChartData(g: string[][]): Pick<
  CebasData,
  | "chartEtapas"
  | "chartTempoTramitacao"
  | "chartTempoDiligencia"
  | "chartResultados"
  | "chartUfDiligencia60d"
  | "chartRequerimentosPorAno"
> {
  return {
    chartTempoDiligencia: readChartSection(g, 4, 5),
    chartEtapas: readChartSection(g, 7, 8),
    chartTempoTramitacao: readChartSection(g, 10, 11),
    chartResultados: readChartSection(g, 13, 14),
    chartUfDiligencia60d: readChartSection(g, 16, 17),
    chartRequerimentosPorAno: readChartSection(g, 19, 20),
  };
}

/* ════════════════════════ Fetch cacheado ═══════════════════════════════ */

const fetchCebasData = unstable_cache(
  async (token: string): Promise<CebasData> => {
    const [painelGrid, chartGrid] = await Promise.all([
      lerAbaCebas(token, "PAINEL GERENCIAL"),
      lerAbaCebas(token, "CEBAS_CHART_DATA"),
    ]);

    const painelData = parsePainelGerencial(painelGrid);
    const charts = parseChartData(chartGrid);

    return { ...painelData, ...charts };
  },
  ["depad-cebas-data"],
  { revalidate: 900, tags: ["cebas-data"] },
);

/* ════════════════════════ Export principal ═════════════════════════════ */

/** Dados completos do painel CEBAS. Graph em produção; mock no dev. */
export async function getCebasData(): Promise<CebasData> {
  if (config.dashboard.useLocalFiles) return MOCK_DATA;
  const session = await auth();
  const token = session?.user?.accessToken;
  if (token) return fetchCebasData(token);
  if (config.dashboard.devPreview) return MOCK_DATA;
  throw new Error("Sessão ou token não encontrado (CEBAS)");
}

/* ═══════════════════════ Dados de demonstração ════════════════════════ */

const MOCK_DATA: CebasData = {
  atualizadoEm: "Dados de demonstração",
  kpis: {
    processosAcompanhados: 546,
    ativos: 363,
    ativosNota: "66,5% do total",
    aguardandoDistribuicao: 30,
    aguardandoDistribuicaoNota: "8,3% dos ativos",
    diligencia60d: 132,
    diligencia60dNota: "72,9% das diligências",
    decisoesMerito: 102,
    decisoesMeritoNota: "12 deferimentos | 90 indeferimentos",
  },
  kpis2: {
    ativosComAnalista: 324,
    comDistribuicao: 305,
    comDiligencia: 181,
    comDesfecho: 46,
  },
  analistas: [
    { nome: "DÉBORA", ativos: 95, distribuicao: 88, diligencia: 45, diligencia60d: 38, resposta: 0 },
    { nome: "NILSON", ativos: 131, distribuicao: 121, diligencia: 76, diligencia60d: 61, resposta: 0 },
    { nome: "RENATA", ativos: 68, distribuicao: 66, diligencia: 45, diligencia60d: 26, resposta: 0 },
    { nome: "KAROLINE", ativos: 29, distribuicao: 29, diligencia: 14, diligencia60d: 7, resposta: 0 },
    { nome: "SHIRLEY", ativos: 1, distribuicao: 1, diligencia: 1, diligencia60d: 0, resposta: 0 },
    { nome: "NALVA", ativos: 0, distribuicao: 0, diligencia: 0, diligencia60d: 0, resposta: 0 },
  ],
  diligencias: [
    { indicador: "Aberta", quantidade: 181, percentual: "49,86%" },
    { indicador: "Até 30 dias", quantidade: 33, percentual: "" },
    { indicador: "31–60 dias", quantidade: 15, percentual: "" },
    { indicador: ">60 dias", quantidade: 132, percentual: "72,93%" },
    { indicador: "Data futura", quantidade: 1, percentual: "" },
    { indicador: "Resposta recebida", quantidade: 0, percentual: "" },
  ],
  resultados: {
    decisoes: 102,
    deferimentos: 12,
    deferimentosPct: "11,8%",
    indeferimentos: 90,
    indeferimentosPct: "88,2%",
    desfechoAdmin: 46,
    encaminhados: 30,
  },
  posDecisao: {
    prazoRecursal: 0,
    prazoEncerrado: 80,
    prazoEncerradoPct: "88,9%",
    recursosProtocolados: 10,
    aguardandoDecisao: 10,
    comDecisao: 0,
  },
  tipoRequerimento: [
    { nome: "Concessão", quantidade: 424 },
    { nome: "Renovação", quantidade: 120 },
    { nome: "Outros", quantidade: 2 },
  ],
  motivoRecebimento: [
    { nome: "DEPAD", quantidade: 198 },
    { nome: "Competência de julgamento", quantidade: 340 },
    { nome: "Manifestação", quantidade: 3 },
    { nome: "Outros", quantidade: 5 },
  ],
  macroregiao: [
    { nome: "Norte", quantidade: 18 },
    { nome: "Nordeste", quantidade: 79 },
    { nome: "Centro-Oeste", quantidade: 46 },
    { nome: "Sudeste", quantidade: 250 },
    { nome: "Sul", quantidade: 153 },
  ],
  pendencias: {
    ocorrencias: 373,
    processosComPendencia: 314,
    itens: [
      { descricao: "Pendência tipo 1", quantidade: 123 },
      { descricao: "Pendência tipo 2", quantidade: 118 },
      { descricao: "Pendência tipo 3", quantidade: 32 },
      { descricao: "Pendência tipo 4", quantidade: 29 },
      { descricao: "Pendência tipo 5", quantidade: 19 },
      { descricao: "Pendência tipo 6", quantidade: 17 },
      { descricao: "Pendência tipo 7", quantidade: 12 },
      { descricao: "Pendência tipo 8", quantidade: 9 },
    ],
  },
  chartEtapas: [
    { nome: "Aguardando distribuição", valor: 30 },
    { nome: "Em análise", valor: 142 },
    { nome: "Aguardando resposta da entidade", valor: 177 },
    { nome: "Resposta recebida", valor: 0 },
    { nome: "Em supervisão/coordenação", valor: 2 },
    { nome: "Em preparação para decisão", valor: 3 },
    { nome: "Situação a revisar", valor: 9 },
  ],
  chartTempoTramitacao: [
    { nome: "Até 90 dias", valor: 11 },
    { nome: "91–180 dias", valor: 21 },
    { nome: "181–365 dias", valor: 48 },
    { nome: "1–2 anos", valor: 94 },
    { nome: "2–3 anos", valor: 116 },
    { nome: ">3 anos", valor: 73 },
  ],
  chartTempoDiligencia: [
    { nome: "Até 30 dias", valor: 33 },
    { nome: "31–60 dias", valor: 15 },
    { nome: ">60 dias", valor: 132 },
    { nome: "Data futura", valor: 1 },
  ],
  chartResultados: [
    { nome: "Deferimentos", valor: 12 },
    { nome: "Indeferimentos", valor: 90 },
  ],
  chartUfDiligencia60d: [
    { nome: "SP", valor: 22 },
    { nome: "RS", valor: 19 },
    { nome: "MG", valor: 17 },
    { nome: "RJ", valor: 12 },
    { nome: "SC", valor: 10 },
    { nome: "GO", valor: 9 },
    { nome: "PR", valor: 8 },
    { nome: "CE", valor: 7 },
  ],
  chartRequerimentosPorAno: [
    { nome: "2018", valor: 1 },
    { nome: "2019", valor: 0 },
    { nome: "2020", valor: 2 },
    { nome: "2021", valor: 10 },
    { nome: "2022", valor: 116 },
    { nome: "2023", valor: 122 },
    { nome: "2024", valor: 138 },
    { nome: "2025", valor: 105 },
    { nome: "2026", valor: 52 },
  ],
};
