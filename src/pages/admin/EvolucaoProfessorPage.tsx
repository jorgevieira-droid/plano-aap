import { useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Download, Loader2, TrendingUp, TrendingDown, Minus, FileSpreadsheet, ChevronDown, ChevronUp, Info, UserSearch, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { EvolucaoMatrix } from '@/components/evolucao/EvolucaoMatrix';
import { EvolucaoLineChart } from '@/components/evolucao/EvolucaoLineChart';
import type { DynamicAvaliacao, DimensionGroup } from '@/components/evolucao/EvolucaoLineChart';
import { usePersistedState } from '@/hooks/usePersistedState';
import { useEvolucaoProfessor, type EvolucaoEvento, type Fonte, type FonteKey } from '@/hooks/useEvolucaoProfessor';
import { mediaNotas, nomesParecidos, tendencia, type Tendencia } from '@/lib/evolucaoProfessor';

const TODOS = 'todos';
const PROGRAMA_LABELS: Record<string, string> = {
  escolas: 'Programa de Escolas',
  regionais: 'Regionais de Ensino',
  redes_municipais: 'Redes Municipais',
};
const GROUP_PALETTE = ['217, 80%, 55%', '38, 92%, 50%', '142, 65%, 45%', '280, 60%, 55%', '190, 70%, 45%', '0, 70%, 55%', '320, 60%, 50%'];
const ptSort = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
const fmtData = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const fmtNota = (n: number | null) => (n === null ? '—' : n.toFixed(1).replace('.', ','));

function TendenciaBadge({ t }: { t: Tendencia | null }) {
  if (!t) return <span className="text-xs text-muted-foreground">Uma ação no período</span>;
  const map = {
    subiu: { Icon: TrendingUp, label: 'Subiu', cls: 'text-success' },
    manteve: { Icon: Minus, label: 'Manteve', cls: 'text-muted-foreground' },
    caiu: { Icon: TrendingDown, label: 'Caiu', cls: 'text-destructive' },
  }[t];
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-medium ${map.cls}`}>
      <map.Icon className="w-4 h-4" /> {map.label}
    </span>
  );
}

export default function EvolucaoProfessorPage() {
  const { roleTier } = useAuth();
  const { data, isLoading, isError, refetch } = useEvolucaoProfessor();
  const [programa, setPrograma] = usePersistedState<string>('evolucao-professor:programa', TODOS);
  const [escolaId, setEscolaId] = usePersistedState<string>('evolucao-professor:escola', TODOS);
  const [professorChave, setProfessorChave] = usePersistedState<string>('evolucao-professor:professor', '');
  const [dataInicio, setDataInicio] = usePersistedState<string>('evolucao-professor:de', '');
  const [dataFim, setDataFim] = usePersistedState<string>('evolucao-professor:ate', '');
  const [fonteFiltro, setFonteFiltro] = usePersistedState<string>('evolucao-professor:fonte', TODOS);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [exportando, setExportando] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  const eventos = useMemo(() => data?.eventos ?? [], [data]);
  const fontes = useMemo(() => data?.fontes ?? [], [data]);
  const fonteMap = useMemo(() => new Map<FonteKey, Fonte>(fontes.map((f) => [f.key, f])), [fontes]);

  const porPrograma = useMemo(
    () => (programa === TODOS ? eventos : eventos.filter((e) => e.programas.includes(programa))),
    [eventos, programa],
  );
  const programas = useMemo(
    () => Array.from(new Set(eventos.flatMap((e) => e.programas))).sort((a, b) => ptSort(PROGRAMA_LABELS[a] || a, PROGRAMA_LABELS[b] || b)),
    [eventos],
  );
  const escolas = useMemo(() => {
    const m = new Map<string, string>();
    porPrograma.forEach((e) => e.escolaId && m.set(e.escolaId, e.escolaNome));
    return Array.from(m, ([id, nome]) => ({ id, nome })).sort((a, b) => ptSort(a.nome, b.nome));
  }, [porPrograma]);
  const professores = useMemo(() => {
    const m = new Map<string, { chave: string; nome: string; escolaId: string | null; escolaNome: string; total: number }>();
    porPrograma
      .filter((e) => escolaId === TODOS || e.escolaId === escolaId)
      .forEach((e) => {
        const p = m.get(e.professorChave);
        if (p) p.total += 1;
        else m.set(e.professorChave, { chave: e.professorChave, nome: e.professorNome, escolaId: e.escolaId, escolaNome: e.escolaNome, total: 1 });
      });
    return Array.from(m.values()).sort((a, b) => ptSort(a.nome, b.nome) || ptSort(a.escolaNome, b.escolaNome));
  }, [porPrograma, escolaId]);

  const professor = professores.find((p) => p.chave === professorChave) || null;

  const doProfessor = useMemo(
    () =>
      professor
        ? porPrograma.filter(
            (e) => e.professorChave === professor.chave && (!dataInicio || e.data >= dataInicio) && (!dataFim || e.data <= dataFim),
          )
        : [],
    [porPrograma, professor, dataInicio, dataFim],
  );

  const mediaDe = (e: EvolucaoEvento) => mediaNotas(e.notas, fonteMap.get(e.fonte)?.scaleMin ?? 1);

  const resumoPorFonte = useMemo(
    () =>
      fontes
        .map((fonte) => {
          const evs = doProfessor.filter((e) => e.fonte === fonte.key);
          const medias = evs.map((e) => mediaNotas(e.notas, fonte.scaleMin));
          const primeira = medias[0] ?? null;
          const ultima = medias[medias.length - 1] ?? null;
          return { fonte, evs, primeira, ultima, t: evs.length >= 2 ? tendencia(primeira, ultima) : null };
        })
        .filter((r) => r.evs.length > 0),
    [fontes, doProfessor],
  );

  const linhaDoTempo = useMemo(
    () => [...doProfessor].filter((e) => fonteFiltro === TODOS || e.fonte === fonteFiltro).reverse(),
    [doProfessor, fonteFiltro],
  );

  const parecidos = useMemo(
    () => (professor ? nomesParecidos(professor, professores) : []),
    [professor, professores],
  );

  if (!['admin', 'manager', 'operational'].includes(roleTier)) return <Navigate to="/unauthorized" replace />;

  const toggle = (id: string) =>
    setAbertos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const nomeArquivo = () => `evolucao_professor_${(professor?.nome || '').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`;

  const exportarExcel = () => {
    if (!professor || doProfessor.length === 0) return;
    const colunas = resumoPorFonte.flatMap(({ fonte, evs }) =>
      fonte.criterios.filter((c) => evs.some((e) => e.notas[c.key] !== undefined)).map((c) => ({ fonte, c })),
    );
    const rows = doProfessor.map((e) => {
      const fonte = fonteMap.get(e.fonte)!;
      const row: Record<string, string | number> = {
        Data: fmtData(e.data),
        Formulário: fonte.label,
        Escala: `${fonte.scaleMin} a ${fonte.scaleMax}`,
        Professor: e.professorNome,
        Escola: e.escolaNome,
        'Quem acompanhou': e.autorNome,
        'Média da ação': mediaDe(e) === null ? '' : Number(mediaDe(e)!.toFixed(2)),
      };
      colunas.forEach(({ fonte: f, c }) => {
        row[`[${f.label}] ${c.label}`] = f.key === e.fonte && e.notas[c.key] !== undefined ? e.notas[c.key] : '';
      });
      return row;
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Evolução');
    XLSX.writeFile(wb, `${nomeArquivo()}.xlsx`);
  };

  const carregarLogo = async (loader: () => Promise<{ default: string }>) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = (await loader()).default;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        setTimeout(reject, 3000);
      });
      return img;
    } catch {
      return null;
    }
  };

  const exportarPdf = async () => {
    if (!professor || !pdfRef.current) return;
    setExportando(true);
    try {
      const [logo, bussola] = await Promise.all([
        carregarLogo(() => import('@/assets/pe-logo-branco-horizontal.png')),
        carregarLogo(() => import('@/assets/logo-bussola-branco.png')),
      ]);
      const W = 210, H = 297, margin = 8, headerH = 20;
      const contentW = W - margin * 2;
      const startY = headerH + 4;
      const availH = H - startY - margin;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const periodo = dataInicio || dataFim ? `${dataInicio ? fmtData(dataInicio) : 'início'} a ${dataFim ? fmtData(dataFim) : 'hoje'}` : 'Todo o período';

      const header = () => {
        pdf.setFillColor(26, 58, 92);
        pdf.rect(0, 0, W, headerH, 'F');
        let x = margin;
        for (const img of [logo, bussola]) {
          if (!img) continue;
          const w = 8 * (img.naturalWidth / img.naturalHeight);
          pdf.addImage(img, 'PNG', x, (headerH - 8) / 2, w, 8);
          x += w + 3;
        }
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Evolução do Professor', x + 1, 8);
        pdf.setFontSize(7);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`${professor.nome} | ${professor.escolaNome} | ${periodo}`, x + 1, 13);
        const gerado = `Gerado em ${new Date().toLocaleDateString('pt-BR')}`;
        pdf.text(gerado, W - margin - pdf.getTextWidth(gerado), 13);
      };

      const sections = Array.from(pdfRef.current.querySelectorAll<HTMLElement>('[data-pdf-section]'));
      let first = true;
      let y = startY;
      for (const el of sections) {
        const canvas = await html2canvas(el, { scale: 1.5, useCORS: true, logging: false, backgroundColor: '#ffffff' });
        const mmPerPx = contentW / canvas.width;
        const fullH = canvas.height * mmPerPx;
        if (first) { header(); first = false; }
        else if (y + Math.min(fullH, availH) > H - margin) { pdf.addPage(); header(); y = startY; }
        let srcY = 0;
        while (srcY < canvas.height) {
          const roomPx = (H - margin - y) / mmPerPx;
          const slicePx = Math.min(roomPx, canvas.height - srcY);
          const slice = document.createElement('canvas');
          slice.width = canvas.width;
          slice.height = slicePx;
          slice.getContext('2d')?.drawImage(canvas, 0, srcY, canvas.width, slicePx, 0, 0, canvas.width, slicePx);
          pdf.addImage(slice.toDataURL('image/jpeg', 0.85), 'JPEG', margin, y, contentW, slicePx * mmPerPx);
          srcY += slicePx;
          y += slicePx * mmPerPx + 4;
          if (srcY < canvas.height) { pdf.addPage(); header(); y = startY; }
        }
      }
      pdf.save(`${nomeArquivo()}.pdf`);
      toast.success('PDF exportado com sucesso!');
    } catch (error) {
      console.error('Erro ao gerar PDF:', error);
      toast.error('Erro ao gerar PDF. Tente novamente.');
    } finally {
      setExportando(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-3">
          <AlertTriangle className="w-10 h-10 text-warning" />
          <p className="text-sm text-muted-foreground">Não foi possível carregar os acompanhamentos.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar novamente</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col lg:flex-row lg:items-end gap-4 justify-between" data-tour="evo-header">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 flex-1 min-w-0" data-tour="evo-filters">
          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-muted-foreground">Programa</label>
            <Select value={programa} onValueChange={(v) => { setPrograma(v); setEscolaId(TODOS); setProfessorChave(''); }}>
              <SelectTrigger aria-label="Programa"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos os programas</SelectItem>
                {programas.map((p) => <SelectItem key={p} value={p}>{PROGRAMA_LABELS[p] || p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-muted-foreground">Escola</label>
            <Select value={escolaId} onValueChange={(v) => { setEscolaId(v); setProfessorChave(''); }}>
              <SelectTrigger aria-label="Escola"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todas as escolas</SelectItem>
                {escolas.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 min-w-0">
            <label className="text-sm font-medium text-muted-foreground">Professor</label>
            <Select value={professor ? professorChave : ''} onValueChange={setProfessorChave} disabled={professores.length === 0}>
              <SelectTrigger aria-label="Professor">
                <SelectValue placeholder={professores.length ? 'Selecione o professor' : 'Nenhum professor com notas'} />
              </SelectTrigger>
              <SelectContent>
                {professores.map((p) => (
                  <SelectItem key={p.chave} value={p.chave}>
                    {p.nome}{escolaId === TODOS ? ` — ${p.escolaNome}` : ''} ({p.total})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label htmlFor="evo-de" className="text-sm font-medium text-muted-foreground">De</label>
            <Input id="evo-de" type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="evo-ate" className="text-sm font-medium text-muted-foreground">Até</label>
            <Input id="evo-ate" type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportarExcel} disabled={!professor || doProfessor.length === 0} className="gap-2">
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </Button>
          <Button onClick={exportarPdf} disabled={exportando || !professor || doProfessor.length === 0} className="gap-2" data-tour="evo-export-btn">
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Exportar PDF
          </Button>
        </div>
      </div>

      {!professor ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <UserSearch className="w-12 h-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground mb-2">Selecione um professor</h3>
            <p className="text-sm text-muted-foreground/70 max-w-md">
              A lista traz os professores identificados em ações com notas: Apoio Presencial, Visita Técnica — Microciclos,
              Acompanhamento Professor Tutor e Observações de Aula. O número ao lado do nome é a quantidade de ações.
            </p>
          </CardContent>
        </Card>
      ) : doProfessor.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <h3 className="text-lg font-medium text-muted-foreground mb-2">Sem ações no período</h3>
            <p className="text-sm text-muted-foreground/70 max-w-md">Ajuste as datas para ver os acompanhamentos de {professor.nome}.</p>
          </CardContent>
        </Card>
      ) : (
        <div ref={pdfRef} className="space-y-6">
          {/* Resumo */}
          <Card data-pdf-section>
            <CardHeader className="pb-3">
              <CardTitle className="text-xl break-words">{professor.nome}</CardTitle>
              <p className="text-sm text-muted-foreground">{professor.escolaNome}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">Acompanhamentos no período</div>
                  <div className="text-2xl font-bold">{doProfessor.length}</div>
                </div>
                <div className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">Primeiro</div>
                  <div className="text-2xl font-bold">{fmtData(doProfessor[0].data)}</div>
                </div>
                <div className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">Último</div>
                  <div className="text-2xl font-bold">{fmtData(doProfessor[doProfessor.length - 1].data)}</div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {resumoPorFonte.map(({ fonte, evs, primeira, ultima, t }) => (
                  <div key={fonte.key} className="rounded-lg border p-3 space-y-2" data-testid={`resumo-${fonte.key}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium break-words min-w-0">{fonte.label}</div>
                      <Badge variant="secondary" className="shrink-0">{evs.length} {evs.length === 1 ? 'ação' : 'ações'}</Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm flex-wrap">
                      <span><span className="text-muted-foreground">Primeira:</span> <strong>{fmtNota(primeira)}</strong></span>
                      <span><span className="text-muted-foreground">Última:</span> <strong>{fmtNota(ultima)}</strong></span>
                      <TendenciaBadge t={t} />
                    </div>
                    <div className="text-xs text-muted-foreground">Escala de {fonte.scaleMin} a {fonte.scaleMax}</div>
                  </div>
                ))}
              </div>
              {parecidos.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
                  <Info className="w-4 h-4 mt-0.5 shrink-0 text-warning" />
                  <span className="min-w-0 break-words">
                    Há nomes parecidos nesta escola que podem ser a mesma pessoa e aparecem separados: <strong>{parecidos.join(', ')}</strong>.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Linha do tempo */}
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <CardTitle className="text-lg">Linha do tempo</CardTitle>
              <div className="w-full sm:w-72">
                <Select value={fonteFiltro} onValueChange={setFonteFiltro}>
                  <SelectTrigger aria-label="Tipo de formulário"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS}>Todos os formulários</SelectItem>
                    {[...resumoPorFonte].sort((a, b) => ptSort(a.fonte.label, b.fonte.label)).map(({ fonte }) => (
                      <SelectItem key={fonte.key} value={fonte.key}>{fonte.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {linhaDoTempo.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma ação deste formulário no período.</p>
              ) : (
                <ol className="relative border-l border-border ml-2 space-y-4">
                  {linhaDoTempo.map((e) => {
                    const fonte = fonteMap.get(e.fonte)!;
                    const aberto = abertos.has(e.id);
                    const avaliados = fonte.criterios.filter((c) => e.notas[c.key] !== undefined);
                    return (
                      <li key={e.id} className="ml-4" data-testid="evento-linha-do-tempo">
                        <span className="absolute -left-[5px] mt-2 h-2.5 w-2.5 rounded-full bg-primary" />
                        <div className="rounded-lg border p-3">
                          <button type="button" onClick={() => toggle(e.id)} className="w-full flex items-start justify-between gap-3 text-left" aria-expanded={aberto}>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold">{fmtData(e.data)}</span>
                                <Badge variant="outline">{fonte.label}</Badge>
                              </div>
                              <div className="text-xs text-muted-foreground mt-1 break-words">
                                Acompanhado por {e.autorNome} · {avaliados.length} {avaliados.length === 1 ? 'questão avaliada' : 'questões avaliadas'}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right">
                                <div className="text-lg font-bold leading-none">{fmtNota(mediaDe(e))}</div>
                                <div className="text-[10px] text-muted-foreground">de {fonte.scaleMax}</div>
                              </div>
                              {aberto ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                          </button>
                          {aberto && (
                            <div className="mt-3 pt-3 border-t space-y-3">
                              <ul className="space-y-1.5">
                                {avaliados.map((c) => (
                                  <li key={c.key} className="flex items-start justify-between gap-3 text-sm">
                                    <span className="min-w-0 break-words">{c.label}</span>
                                    <span className="shrink-0 font-semibold">{e.notas[c.key]}</span>
                                  </li>
                                ))}
                              </ul>
                              {e.textos.map((t, i) => (
                                <div key={i} className="text-sm">
                                  <div className="text-xs font-medium text-muted-foreground">{t.label}</div>
                                  <p className="whitespace-pre-wrap break-words">{t.valor}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* Evolução por formulário (cada um na sua escala) */}
          {resumoPorFonte.map(({ fonte, evs }) => {
            const criterios = fonte.criterios.filter((c) => evs.some((e) => e.notas[c.key] !== undefined));
            const labels: Record<string, string> = {};
            criterios.forEach((c) => { labels[c.key] = c.label; });
            const keys = criterios.map((c) => c.key);
            const groups: DimensionGroup[] = Array.from(new Set(criterios.map((c) => c.grupo))).map((name, i) => ({
              name,
              keys: criterios.filter((c) => c.grupo === name).map((c) => c.key),
              color: GROUP_PALETTE[i % GROUP_PALETTE.length],
            }));
            // Meio-dia evita que a data volte um dia ao ser exibida no fuso do Brasil.
            const avaliacoes: DynamicAvaliacao[] = evs.map((e) => ({ id: e.id, data: `${e.data.slice(0, 10)}T12:00:00`, ratings: e.notas, textFields: {} }));
            const zero = fonte.scaleMin === 0;
            return (
              <div key={fonte.key} className="space-y-4" data-tour={`evo-${fonte.key}`}>
                <div data-pdf-section>
                  <EvolucaoLineChart
                    avaliacoes={avaliacoes}
                    dimensoesLabels={labels}
                    dimensoesKeys={keys}
                    scaleMax={fonte.scaleMax}
                    groups={groups}
                    title={`${fonte.label} — média por ação (escala ${fonte.scaleMin} a ${fonte.scaleMax})`}
                    itemLabel={fonte.itemLabel}
                    includeZeroValues={zero}
                  />
                </div>
                <div data-pdf-section>
                  <EvolucaoMatrix
                    avaliacoes={avaliacoes}
                    dimensoesLabels={labels}
                    dimensoesKeys={keys}
                    scaleMax={fonte.scaleMax}
                    title={`${fonte.label} — questão por data`}
                    itemLabel={fonte.itemLabel}
                    includeZeroValues={zero}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
