"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  FileText,
  Users,
  Clock,
  AlertTriangle,
  Scale,
  UserCheck,
  ClipboardList,
  MessageSquare,
  FolderOpen,
  BarChart3,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { KpiCard } from "@/components/kpi-card";
import type { CebasData } from "@/lib/cebas-data";

/* ══════════════════════════ Paleta ═══════════════════════════ */

const COLORS = [
  "hsl(221 83% 53%)",   // azul primário
  "hsl(262 83% 58%)",   // roxo
  "hsl(173 58% 39%)",   // verde-água
  "hsl(43 96% 56%)",    // amarelo
  "hsl(12 76% 61%)",    // coral
  "hsl(199 89% 48%)",   // ciano
  "hsl(330 81% 60%)",   // rosa
  "hsl(142 71% 45%)",   // verde
  "hsl(280 65% 60%)",   // lilás
  "hsl(25 95% 53%)",    // laranja
];

/* ══════════════════════════ Seção genérica ═══════════════════ */

function Section({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <h2 className="mb-3 text-sm font-semibold tracking-tight">{title}</h2>
      {children}
    </div>
  );
}

/* ══════════════════════ Gráfico de barras horizontal ═════════ */

function HorizontalBarChart({
  data,
  dataKey = "valor",
  nameKey = "nome",
  color = COLORS[0],
  height = 300,
}: {
  data: { nome: string; valor: number }[];
  dataKey?: string;
  nameKey?: string;
  color?: string;
  height?: number;
}) {
  const chartConfig: ChartConfig = {
    [dataKey]: { label: "Quantidade", color },
  };

  return (
    <ChartContainer config={chartConfig} className="w-full" style={{ height }}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" tickLine={false} axisLine={false} />
        <YAxis
          type="category"
          dataKey={nameKey}
          width={140}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11 }}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey={dataKey} fill={`var(--color-${dataKey})`} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

/* ═════════════════════ Gráfico de barras vertical ════════════ */

function VerticalBarChart({
  data,
  dataKey = "valor",
  nameKey = "nome",
  color = COLORS[0],
  height = 300,
}: {
  data: { nome: string; valor: number }[];
  dataKey?: string;
  nameKey?: string;
  color?: string;
  height?: number;
}) {
  const chartConfig: ChartConfig = {
    [dataKey]: { label: "Quantidade", color },
  };

  return (
    <ChartContainer config={chartConfig} className="w-full" style={{ height }}>
      <BarChart data={data} margin={{ bottom: 24 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey={nameKey}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11 }}
          angle={-30}
          textAnchor="end"
        />
        <YAxis tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey={dataKey} fill={`var(--color-${dataKey})`} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

/* ═════════════════════ Gráfico de pizza/donut ════════════════ */

function DonutChart({
  data,
  height = 280,
}: {
  data: { nome: string; quantidade: number }[];
  height?: number;
}) {
  const chartConfig: ChartConfig = Object.fromEntries(
    data.map((d, i) => [d.nome, { label: d.nome, color: COLORS[i % COLORS.length] }]),
  );

  return (
    <ChartContainer config={chartConfig} className="w-full" style={{ height }}>
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey="nome" />} />
        <Pie
          data={data}
          dataKey="quantidade"
          nameKey="nome"
          innerRadius="50%"
          outerRadius="80%"
          strokeWidth={2}
          label={({ name, percent }) => {
            if (name == null || percent == null) return name;
            return `${name} ${(percent * 100).toFixed(0)}%`;
          }}
          labelLine={false}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}

/* ══════════════════════════ Dashboard ════════════════════════ */

export default function CebasDashboard({ data }: { data: CebasData }) {
  const { kpis, kpis2 } = data;

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Atualização ─── */}
      {data.atualizadoEm && (
        <p className="text-xs text-muted-foreground">
          {data.atualizadoEm}
        </p>
      )}

      {/* ═══════════ KPIs — linha 1 ═══════════ */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard
          icone={FileText}
          rotulo="Processos acompanhados"
          valor={kpis.processosAcompanhados}
        />
        <KpiCard
          icone={Users}
          rotulo="Ativos"
          valor={kpis.ativos}
          sub={kpis.ativosNota}
        />
        <KpiCard
          icone={Clock}
          rotulo="Aguardando distribuição"
          valor={kpis.aguardandoDistribuicao}
          sub={kpis.aguardandoDistribuicaoNota}
        />
        <KpiCard
          icone={AlertTriangle}
          rotulo="Diligência >60 dias"
          valor={kpis.diligencia60d}
          sub={kpis.diligencia60dNota}
        />
        <KpiCard
          icone={Scale}
          rotulo="Decisões de mérito"
          valor={kpis.decisoesMerito}
          sub={kpis.decisoesMeritoNota}
        />
      </div>

      {/* ═══════════ KPIs — linha 2 ═══════════ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          icone={UserCheck}
          rotulo="Ativos com analista"
          valor={kpis2.ativosComAnalista}
        />
        <KpiCard
          icone={ClipboardList}
          rotulo="Distribuição registrada"
          valor={kpis2.comDistribuicao}
        />
        <KpiCard
          icone={MessageSquare}
          rotulo="Com diligência aberta"
          valor={kpis2.comDiligencia}
        />
        <KpiCard
          icone={FolderOpen}
          rotulo="Desfecho administrativo"
          valor={kpis2.comDesfecho}
        />
      </div>

      {/* ═══════════ Distribuição por analista ═══════════ */}
      <Section title="Distribuição por analista">
        <Card className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Analista</TableHead>
                <TableHead className="text-right">Ativos</TableHead>
                <TableHead className="text-right">Distribuição</TableHead>
                <TableHead className="text-right">Diligência aberta</TableHead>
                <TableHead className="text-right">{">"}60 dias</TableHead>
                <TableHead className="text-right">Resposta</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.analistas.map((a) => (
                <TableRow key={a.nome}>
                  <TableCell className="font-medium">{a.nome}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.ativos}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.distribuicao}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.diligencia}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.diligencia60d}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.resposta}</TableCell>
                </TableRow>
              ))}
              {/* Totalização */}
              <TableRow className="border-t-2 font-semibold">
                <TableCell>TOTAL</TableCell>
                <TableCell className="text-right tabular-nums">
                  {data.analistas.reduce((s, a) => s + a.ativos, 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {data.analistas.reduce((s, a) => s + a.distribuicao, 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {data.analistas.reduce((s, a) => s + a.diligencia, 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {data.analistas.reduce((s, a) => s + a.diligencia60d, 0)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {data.analistas.reduce((s, a) => s + a.resposta, 0)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Card>
      </Section>

      {/* ═══════════ Etapas e Tramitação (gráficos lado a lado) ═══════════ */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Etapa dos processos">
          <Card className="p-4">
            <HorizontalBarChart
              data={data.chartEtapas}
              color={COLORS[0]}
              height={Math.max(200, data.chartEtapas.length * 40)}
            />
          </Card>
        </Section>

        <Section title="Tempo de tramitação">
          <Card className="p-4">
            <HorizontalBarChart
              data={data.chartTempoTramitacao}
              color={COLORS[2]}
              height={Math.max(200, data.chartTempoTramitacao.length * 40)}
            />
          </Card>
        </Section>
      </div>

      {/* ═══════════ Diligências ═══════════ */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Diligências">
          <Card className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Indicador</TableHead>
                  <TableHead className="text-right">Quantidade</TableHead>
                  <TableHead className="text-right">%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.diligencias.map((d) => (
                  <TableRow key={d.indicador}>
                    <TableCell className="font-medium">{d.indicador}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.quantidade}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.percentual}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </Section>

        <Section title="Tempo de diligência aberta">
          <Card className="p-4">
            <VerticalBarChart
              data={data.chartTempoDiligencia}
              color={COLORS[4]}
            />
          </Card>
        </Section>
      </div>

      {/* ═══════════ Resultados e Pós-decisão ═══════════ */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Resultados">
          <Card className="p-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Decisões de mérito</span>
                <p className="text-2xl font-bold tabular-nums">{data.resultados.decisoes}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Desfecho administrativo</span>
                <p className="text-2xl font-bold tabular-nums">{data.resultados.desfechoAdmin}</p>
              </div>
              <div>
                <span className="text-green-600 dark:text-green-400">Deferimentos</span>
                <p className="text-lg font-semibold tabular-nums">
                  {data.resultados.deferimentos}{" "}
                  <span className="text-xs text-muted-foreground">({data.resultados.deferimentosPct})</span>
                </p>
              </div>
              <div>
                <span className="text-red-600 dark:text-red-400">Indeferimentos</span>
                <p className="text-lg font-semibold tabular-nums">
                  {data.resultados.indeferimentos}{" "}
                  <span className="text-xs text-muted-foreground">({data.resultados.indeferimentosPct})</span>
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Encaminhados por competência</span>
                <p className="text-lg font-semibold tabular-nums">{data.resultados.encaminhados}</p>
              </div>
            </div>
          </Card>
        </Section>

        <Section title="Pós-decisão">
          <Card className="p-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Em prazo recursal</span>
                <p className="text-2xl font-bold tabular-nums">{data.posDecisao.prazoRecursal}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Prazo encerrado s/ recurso</span>
                <p className="text-lg font-semibold tabular-nums">
                  {data.posDecisao.prazoEncerrado}{" "}
                  <span className="text-xs text-muted-foreground">({data.posDecisao.prazoEncerradoPct})</span>
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Recursos protocolados</span>
                <p className="text-lg font-semibold tabular-nums">{data.posDecisao.recursosProtocolados}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Aguardando decisão</span>
                <p className="text-lg font-semibold tabular-nums">{data.posDecisao.aguardandoDecisao}</p>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Com decisão</span>
                <p className="text-lg font-semibold tabular-nums">{data.posDecisao.comDecisao}</p>
              </div>
            </div>
          </Card>
        </Section>
      </div>

      {/* ═══════════ Perfil (3 donut charts) ═══════════ */}
      <div className="grid gap-6 md:grid-cols-3">
        <Section title="Tipo de requerimento">
          <Card className="p-4">
            <DonutChart data={data.tipoRequerimento} height={240} />
          </Card>
        </Section>

        <Section title="Motivo de recebimento">
          <Card className="p-4">
            <DonutChart data={data.motivoRecebimento} height={240} />
          </Card>
        </Section>

        <Section title="Macrorregião">
          <Card className="p-4">
            <DonutChart data={data.macroregiao} height={240} />
          </Card>
        </Section>
      </div>

      {/* ═══════════ UF com diligência >60 dias ═══════════ */}
      <Section title="UF com diligência acima de 60 dias">
        <Card className="p-4">
          <HorizontalBarChart
            data={data.chartUfDiligencia60d}
            color={COLORS[4]}
            height={Math.max(200, data.chartUfDiligencia60d.length * 36)}
          />
        </Card>
      </Section>

      {/* ═══════════ Requerimentos por ano ═══════════ */}
      <Section title="Requerimentos por ano">
        <Card className="p-4">
          <VerticalBarChart
            data={data.chartRequerimentosPorAno}
            color={COLORS[0]}
          />
        </Card>
      </Section>

      {/* ═══════════ Pendências de qualidade ═══════════ */}
      <Section title="Pendências de qualidade">
        <div className="grid grid-cols-2 gap-3 mb-4">
          <KpiCard
            icone={AlertTriangle}
            rotulo="Ocorrências"
            valor={data.pendencias.ocorrencias}
          />
          <KpiCard
            icone={BarChart3}
            rotulo="Processos com pendência"
            valor={data.pendencias.processosComPendencia}
          />
        </div>

        <Card className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo de pendência</TableHead>
                <TableHead className="text-right">Quantidade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.pendencias.itens.map((p) => (
                <TableRow key={p.descricao}>
                  <TableCell>{p.descricao}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.quantidade}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </Section>
    </div>
  );
}
