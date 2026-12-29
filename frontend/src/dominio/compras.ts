import { calcularLitrosBacia, medirBacia } from './bacia';
import { sifaoDe } from './sifao';
import { AREIAS, COMPRESSOR_W, especieDe, mudasDe, tocaDe } from './aquario';
import { medidasDaLajota, TIJOLOS } from './tijolos';
import { calcularMateriaisChurrasqueira, medirGrelha } from './churrasqueira';
import { MOLDE_ISOPOR, RODS, ROT, SEMENTEIRA, VASO_MAT } from './constantes';
import { litrosDeAreia, pack, pesoNaAgua, pumpOf, vol } from './calculos';
import { route } from './canos';
import { furInfo, porId } from './geometria';
import { litrosDoRecheio, medidasDaSementeira } from './sementeira';
import { contarMadeiraPronta, medirDesmontavel, verificarDesmontavel, listarComprasDesmontavel } from './mesa-desmontavel';
import { PES, PES_FERRO, temPes } from './pes';
import { medidasDoBruto, planoDoBruto } from './bruto';
import { MATERIAIS_BRUTOS } from './materiais-brutos';
import { isoporDoMolde, materiaisDoTanque, tabuasDoMolde } from './tanque';
import type { ItemDeCompra, Parte, Peca, Resultado } from './tipos';
import { fmt } from './util';

/** Lista de compras a partir do resultado do cálculo (= buyItems do protótipo). */
export function itensDeCompra(r: Resultado): ItemDeCompra[] {
  const ctx = r.projeto, c = ctx.cfg, it: ItemDeCompra[] = [];
  const add = (key: string, name: string, qty: number, unit: string, detail: string) => { if (qty > 0) it.push({ key, name, qty, unit, detail }); };
  add(`tabua|${c.th}x${c.tw}x${c.tt}`, 'Tábua', r.tb.length, 'peça', `${fmt(c.th)} × ${fmt(c.tw)} × ${fmt(c.tt)} cm`);
  add(`caibro|${c.ch}x${c.cs}`, 'Caibro', r.cb.length, 'peça', `${fmt(c.ch)} cm, seção ${fmt(c.cs)} × ${fmt(c.cs)} cm`);
  r.cbs.forEach(s => add(`madeira|${c.ch}|${s.a}x${s.b}`, `Madeira ${fmt(s.a)} × ${fmt(s.b)} cm`, s.bins.length, 'peça', s.partes.some(p => verificarDesmontavel(p.o!)) ? `${fmt(c.ch)} cm, para ${[...new Set(s.partes.map(p => p.o!.name))].join(', ')}` : `${fmt(c.ch)} cm, para ${s.partes.every(p => p.name?.startsWith('Pingadeira')) ? 'as pingadeiras' : s.partes.some(p => p.name?.startsWith('Pingadeira')) ? 'as estacas e as pingadeiras' : 'as estacas'} dos andares`));
  {
    // "Montar a partir de" (Hortiva): só o que falta além do que a pessoa já tem.
    const g: Record<string, { nome: string; q: number; m: string; n: string[] }> = {};
    r.objs.forEach(o => planoDoBruto(ctx, o)?.grupos.forEach(({ material: m, faltam }) => {
      if (!faltam) return;
      const x = (g[`bruto|${m.t}|${m.L}x${m.W}x${m.e}`] ??= { nome: MATERIAIS_BRUTOS[m.t].nome, q: 0, m: medidasDoBruto(m), n: [] });
      x.q += faltam; x.n.push(o.name);
    }));
    Object.entries(g).forEach(([k, x]) => add(k, x.nome, x.q, 'peça', `${x.m}, para ${x.n.join(', ')}; já descontado o que você tem`));
  }
  const grp = (type: string, kf: (o: any) => string, nf: (o: any) => string) => {
    const g: Record<string, { o: any; n: string[]; q: number }> = {};
    r.objs.filter(o => o.type === type).forEach(o => { const k = kf(o); (g[k] = g[k] || { o, n: [], q: 0 }).q++; g[k].n.push(o.name); });
    Object.entries(g).forEach(([k, v]) => add(k, nf(v.o), v.q, 'un.', v.n.join(', ')));
  };
  grp('aquario', o => 'aquario|' + Math.round(vol(o)), o => `Aquário de ${fmt(vol(o), 0)} L`);
  grp('bacia', o => `bacia|${o.L}x${o.W}x${o.H}`, o => `Bacia de plástico de ${fmt(calcularLitrosBacia(medirBacia(o), medirBacia(o).H), 0)} L (${fmt(+o.L)} × ${fmt(+o.W)} × ${fmt(+o.H)} cm)`);
  grp('caixad', o => 'caixad|' + Math.round(vol(o)), o => `Caixa d'água de ${fmt(vol(o), 0)} L`);
  grp('tambor', o => 'tambor|' + Math.round(vol(o)), o => `Tambor de ${fmt(vol(o), 0)} L`);
  grp('bomba', o => 'bomba|' + o.vz, o => { const p = pumpOf(o.vz); return `Bomba submersível ${p[0]} L/h (sobe ${fmt(p[1])} m, ${p[2]} W)`; });
  {
    const g: Record<string, { q: number; n: string[] }> = {};
    r.objs.filter(o => o.type === 'lajota').forEach(o => { const k = TIJOLOS[o.tijolo] ? String(o.tijolo) : 'furado19', x = (g[k] ??= { q: 0, n: [] }); x.q += medidasDaLajota(o).total; x.n.push(o.name); });
    const churrasqueiras = r.objs.filter(o => o.type === 'churrasqueira'), qs = churrasqueiras.map(calcularMateriaisChurrasqueira);
    churrasqueiras.forEach((o, i) => { const x = (g['macico'] ??= { q: 0, n: [] }); x.q += qs[i].tijolos; x.n.push(`${o.name} (já com a perda)`); });
    const cal = qs.reduce((s, q) => s + q.cal, 0), refrataria = qs.reduce((s, q) => s + q.refrataria, 0);
    add('cal', 'Cal hidratada CH III para argamassa', Math.ceil(cal / 20), 'saco de 20 kg', `uns ${fmt(cal, 0)} kg, para a base da churrasqueira`);
    add('refrataria', 'Argamassa refratária para churrasqueira', Math.ceil(refrataria), 'kg', 'para o piso da brasa e as paredes; siga a junta e a cura da embalagem');
    Object.entries(g).forEach(([k, x]) => add('tijolo|' + k, TIJOLOS[k].compra, x.q, 'un.', x.n.join(', ')));
  }
  {
    // Peças de dentro do aquário e do tanque (Hortiva).
    const ar: Record<string, { kg: number; l: number; n: string[] }> = {}, pl: Record<string, { q: number; e: string; n: string[] }> = {};
    r.objs.filter(o => o.type === 'areia').forEach(o => { const k = AREIAS[o.cor] ? o.cor : 'clara', g = (ar[k] ??= { kg: 0, l: 0, n: [] }); g.kg += pesoNaAgua(ctx, o); g.l += litrosDeAreia(ctx, o); g.n.push(o.name); });
    Object.entries(ar).forEach(([k, g]) => add('areiaaq|' + k, `Areia fina para aquário, ${AREIAS[k][0].toLowerCase()}`, Math.ceil(g.kg), 'kg', `uns ${fmt(g.l, 1)} L, lavada e que não solte pó nem altere o pH: ${g.n.join(', ')}`));
    r.objs.filter(o => o.type === 'plantagua').forEach(o => { const e = especieDe(o), g = (pl[e.compra] ??= { q: 0, e: String(o.especie), n: [] }); g.q += o.especie === 'lemna' ? 1 : mudasDe(o); g.n.push(o.name); });
    Object.entries(pl).forEach(([nome, g]) => add('plantaaq|' + g.e, nome, g.q, g.e === 'lemna' ? 'porção' : 'muda', g.n.join(', ')));
    const es = r.objs.filter(o => o.type === 'esponja').length;
    add('esponjafiltro', 'Filtro de esponja para aquário', es, 'un.', 'pequeno, de até 100 L');
    add('compressorar', `Compressor de ar para aquário (${COMPRESSOR_W} W)`, es, 'un.', 'um para cada filtro de esponja');
    add('mangueiraar', 'Mangueira de ar de 4 mm', es * 2, 'm', 'com válvula de retenção, para a água não voltar ao compressor');
  }
  {
    const sifoes = r.objs.filter(o => o.type === 'sifao'), n = sifoes.length;
    const metros = Math.ceil(Math.max(0, ...sifoes.map(o => sifaoDe(r.projeto, o)?.mangueira ?? 0)) / 10) / 10;
    add('sifao', 'Sifão para aquário, com tubo e mangueira', n ? 1 : 0, 'un.', `${metros ? `mangueira de pelo menos ${fmt(metros, 1)} m; ` : ''}com bomba de apertar é mais fácil de começar. Um serve para todos os aquários`);
    add('baldeaq', 'Balde de 15 a 20 L', n ? 1 : 0, 'un.', 'só para o aquário, sem uso com sabão');
  }
  grp('tronco', o => 'tronco|' + Math.round(+o.L || 25), o => `Tronco para aquário de uns ${Math.round(+o.L || 25)} cm`);
  grp('toca', o => `toca|${o.tipo}|${Math.round(+o.L || 15)}`, o => `${tocaDe(o).compra}, uns ${Math.round(+o.L || 15)} cm`);
  grp('aquecedor', o => 'aquecedor|' + (+o.W || 100), o => `Aquecedor com termostato de ${+o.W || 100} W`);
  grp('churrasqueira', o => { const g = medirGrelha(o); return `grelha|${g.L}x${g.W}`; }, o => { const g = medirGrelha(o); return `Grelha para churrasqueira de até ${fmt(g.L)} × ${fmt(g.W)} cm`; });
  grp('vaso', o => o.formato === 'pet' ? 'vaso|pet' : `vaso|${o.formato === 'quadrado' ? 'quadrado' : 'redondo'}|${Math.round(+o.D || 30)}|${VASO_MAT[o.mat] ? o.mat : 'plastico'}`,
    o => o.formato === 'pet' ? 'Garrafa PET de 2 L para vaso' : `Vaso ${o.formato === 'quadrado' ? 'quadrado' : 'redondo'} de ${(VASO_MAT[o.mat] || VASO_MAT['plastico'])[0]} de ${Math.round(+o.D || 30)} cm`);
  grp('palete', o => `palete|${+o.L}x${+o.W}x${+o.H}`, o => `Palete de madeira de ${fmt(+o.L)} × ${fmt(+o.W)} × ${fmt(+o.H)} cm`);
  grp('caixote', o => `caixote|${+o.L}x${+o.W}x${+o.H}`, o => `Caixote de madeira de ${fmt(+o.L)} × ${fmt(+o.W)} × ${fmt(+o.H)} cm`);
  grp('tampo', o => `tampo|${+o.L}x${+o.W}x${+o.H}`, o => `Painel de madeira para tampo de ${fmt(+o.L)} × ${fmt(+o.W)} × ${fmt(+o.H)} cm`);
  {
    // Num subconjunto (só o que falta), conta também a união com as peças que já estão prontas.
    const verificarEmpilhavel = (o: Peca): boolean => o.type === 'caixote' || o.type === 'palete', todas = ctx.objs.filter(verificarEmpilhavel).length, prontas = todas - r.objs.filter(verificarEmpilhavel).length;
    add('uniao', 'Parafuso de união com porca (M6 × 40 mm)', (Math.max(0, todas - 1) - Math.max(0, prontas - 1)) * 4, 'un.', 'para prender os caixotes e paletes uns nos outros');
    const m2 = r.objs.filter(o => (o.type === 'tampo' || (verificarDesmontavel(o) && contarMadeiraPronta(o).tabuas < medirDesmontavel(o).tabuas)) && o.cor !== 'sem').reduce((s, o) => s + 2 * o.L * o.W / 1e4, 0);
    add('verniz', 'Verniz marítimo para madeira', Math.ceil(m2 * 3 / 10), 'litro', 'três demãos nos dois lados do tampo, a uns 10 m² por litro');
  }
  listarComprasDesmontavel(r.objs, fmt).forEach(i => add(i.key, i.name, i.qty, i.unit, i.detail));
  grp('suspenso', o => 'suspenso|' + (+o.D || 25), o => `Vaso suspenso de ${+o.D || 25} cm`);
  {
    const su = r.objs.filter(o => o.type === 'suspenso'), tt = su.filter(o => o.fix !== 'parede').length;
    add('gancho', 'Gancho de teto com corda', tt, 'un.', 'para os vasos pendurados no teto');
    add('maofrancesa', 'Suporte de parede (mão francesa)', su.length - tt, 'un.', 'para os vasos presos na parede');
  }
  {
    const cr = r.objs.filter(o => o.type === 'chuveiro' && o.forma !== 'furado'), g: Record<string, string[]> = {};
    cr.forEach(o => { const k = +o.diam || 15; (g[k] = g[k] || []).push(o.name); });
    Object.entries(g).forEach(([k, n]) => add('chuveiro|' + k, `Chuveiro (crivo) de ${k} cm`, n.length, 'un.', n.join(', ')));
    const fu = r.objs.filter(o => o.type === 'chuveiro' && o.forma === 'furado'), te: Record<string, number> = {}, tp: Record<string, number> = {}, br: Record<string, number> = {};
    fu.forEach(o => { const f = furInfo(ctx, o); te[f.dm] = (te[f.dm] || 0) + 1; tp[f.dm] = (tp[f.dm] || 0) + 2; br[+o.furo || 3] = 1; });
    Object.entries(te).forEach(([d, q]) => add('te|' + d, `Tê de ${d} mm`, q, 'un.', 'onde o cano chega no meio do cano com furos'));
    Object.entries(tp).forEach(([d, q]) => add('tampao|' + d, `Tampão (cap) de ${d} mm`, q, 'un.', 'nas duas pontas do cano com furos'));
    Object.keys(br).forEach(m => add('broca|' + m, `Broca de ${m} mm`, 1, 'un.', 'para furar o cano'));
  }
  {
    const ts = r.objs.filter(o => o.type === 'timer');
    add('timerciclo', 'Timer cíclico de tomada', ts.length, 'un.', `digital, que liga e desliga em minutos: ${ts.map(o => o.name).join(', ')}`);
    const sol: Record<string, number> = {};
    ts.forEach(t => { const pp = porId(ctx, t.cano), rt = pp && route(ctx, pp); if (rt && !rt.needPump) sol[pp!.dm] = (sol[pp!.dm] || 0) + 1; });
    Object.entries(sol).forEach(([d, q]) => add('solenoide|' + d, `Válvula solenoide de ${d} mm`, q, 'un.', 'abre o cano quando o timer liga, nos canos em que a água desce sem bomba'));
  }
  {
    const g: Record<string, { q: number; n: string[] }> = {};
    r.objs.filter(o => ROT.includes(o.type) && RODS[o.rod] && !temPes(o)).forEach(o => { const k = o.rod; (g[k] = g[k] || { q: 0, n: [] }).q += RODS[k].base ? 1 : Math.max(4, +o.nrod || 4); g[k].n.push(o.name); });
    Object.entries(g).forEach(([k, v]) => add('rod|' + k, RODS[k].buy, v.q, 'un.', v.n.join(', ')));
  }
  {
    // Base de ferro do tanque ou do aquário (Hortiva): barras de 6 m por perfil. A de madeira já entra no plano de corte.
    const g: Record<string, Parte[]> = {};
    r.all.filter(p => p.k === 'metalon').forEach(p => (g[String(p.sec![0] * 10)] ??= []).push(p));
    Object.entries(g).forEach(([k, ps]) => {
      const cortes = ps.flatMap(p => Array.from({ length: Math.ceil(p.len! / PES.barra) }, (_, i) => ({ len: Math.min(PES.barra, p.len! - i * PES.barra) })));
      add('metalon|' + k, PES_FERRO[k].rotulo, pack(cortes, PES.barra, 0.3).length, 'barra de 6 m', `base com pés: ${[...new Set(ps.map(p => p.o!.name))].join(', ')}`);
    });
    const bases = r.objs.filter(temPes);
    add('sapata', 'Sapata niveladora ou calço de borracha', bases.reduce((s, o) => s + r.all.filter(p => p.o === o && p.name === 'Pé da base').length, 0), 'un.', 'uma embaixo de cada pé da base');
    add('eva', 'Manta de EVA ou isopor de 1 cm', Math.ceil(bases.reduce((s, o) => s + o.L * o.W, 0) / 1e4), 'm²', 'entre a base e o fundo, para apoiar por igual');
  }
  r.pb.forEach(p => add('cano|' + p.dm, `Cano ${p.dm} mm`, p.bins.length, 'barra', `barras de ${fmt(c.pb)} cm`));
  Object.entries(r.elbD).forEach(([d, q]) => add('joelho|' + d, `Joelho de 90° de ${d} mm`, q, 'un.', 'nas curvas dos canos'));
  Object.entries(r.luvD).forEach(([d, q]) => add('luva|' + d, `Luva de emenda de ${d} mm`, q, 'un.', 'onde um trecho passa do tamanho da barra'));
  const fl: Record<string, number> = {};
  r.pipes.filter(p => p.r).forEach(p => fl[p.o.dm] = (fl[p.o.dm] || 0) + 1);
  Object.entries(fl).forEach(([d, q]) => add('flange|' + d, `Flange ou adaptador de ${d} mm`, q, 'un.', 'onde cada cano sai do recipiente'));
  const hin: Record<string, number> = {};
  r.hinge.forEach(p => { const k = p.o!.hl === 'dentro' ? 'por dentro' : 'por fora'; hin[k] = (hin[k] || 0) + 1; });
  add('dobradica', 'Dobradiça', r.hinge.length, 'un.', Object.entries(hin).map(([k, q]) => `${q} ${k}`).join(', '));
  const lw: Record<string, number> = {};
  r.lights.forEach(o => lw[o.W] = (lw[o.W] || 0) + 1);
  Object.entries(lw).forEach(([w, q]) => add('refletor|' + w, `Refletor LED de ${w} W`, q, 'un.', 'branco frio para as plantas'));
  if (r.lights.length) {
    add('fio', 'Fio extensor', Math.ceil(r.cable / 100), 'metro', 'do teto ou da parede até a tomada, com folga');
    add('timer', 'Timer de tomada', 1, 'un.', 'para as luzes ficarem 12 a 14 horas ligadas');
  }
  add('ferro', 'Ferro para arco', Math.ceil(r.ferro / 100), 'metro', 'vergalhão ou tubo dobrado');
  add('barbante', 'Barbante ou arame', Math.ceil(r.fio / 100), 'metro', 'para a trepadeira subir no arco');
  {
    // Molde de isopor do tanque (Hortiva): soma às placas da mesma espessura que já estão no projeto.
    const e = String(MOLDE_ISOPOR.e), molde = Math.ceil(r.objs.filter(o => o.type === 'tanque').reduce((s, o) => s + isoporDoMolde(o), 0) / (c.ipw * c.iph) - 1e-9);
    const placas: Record<string, number> = molde ? { ...r.isoBy, [e]: (r.isoBy[e] || 0) + molde } : r.isoBy;
    Object.entries(placas).forEach(([k, q]) => add(`isopor|${k}|${c.ipw}x${c.iph}`, `Placa de isopor de ${k} cm`, q, 'placa',
      `${fmt(c.ipw)} × ${fmt(c.iph)} cm, contando as cortadas nas bordas${molde && k === e ? `; ${molde} para o molde do tanque, em estimativa` : ''}`));
  }
  add('pet', 'Garrafa PET de 2 L', r.pets, 'un.', 'para a torre');
  {
    const js = r.objs.filter(o => o.type === 'jardim');
    let pn = 0, cp = 0, pv = 0, rows = 0;
    js.forEach(o => {
      const n = Math.max(1, Math.round(o.n));
      if (o.tipo === 'ripas' || o.tipo === 'ripasc') pn += Math.ceil(o.L / 30 - 0.01) * Math.ceil(o.H / 50 - 0.01);
      if (o.tipo === 'ripasc') cp += n * Math.max(1, Math.round(o.col));
      if (o.tipo === 'pvc') { pv += n * o.L; rows += n; }
    });
    add('painelripas', 'Painel de ripas de madeira 50 × 30 cm', pn, 'un.', 'vendido pronto, para montar lado a lado');
    add('cachepo', 'Cachepô de madeira para painel', cp, 'un.', 'encaixa nas ripas');
    add('cano|100', 'Cano de esgoto 100 mm', Math.ceil(pv / (+c.pb || 600)), 'barra', `${fmt(pv, 0)} cm para o jardim de PVC`);
    add('tampao|100', 'Tampão (cap) de 100 mm', rows * 2, 'un.', 'nas pontas de cada cano do jardim');
    add('abracadeira|100', 'Abraçadeira ou suporte para cano de 100 mm', rows * 2, 'un.', 'para prender os canos do jardim');
  }
  {
    // Tanque de cimento (Hortiva): os materiais de todos os tanques somados, em estimativa. Cimento e areia somam os da churrasqueira.
    const ts = r.objs.filter(o => o.type === 'tanque'), qs = r.objs.filter(o => o.type === 'churrasqueira').map(o => ({ o, ...calcularMateriaisChurrasqueira(o) })).filter(q => q.cimento > 0);
    const nomes = [...ts, ...qs.map(q => q.o)].map(o => o.name).join(', ');
    const soma = (k: keyof ReturnType<typeof materiaisDoTanque>): number => ts.reduce((s, o) => s + materiaisDoTanque(o)[k], 0);
    const cimento = qs.reduce((s, q) => s + q.cimento, soma('cimento')), areia = qs.reduce((s, q) => s + q.areia, soma('areia')), leve = soma('leve');
    add('cimento', 'Cimento', Math.ceil(cimento / 50), 'saco de 50 kg', `uns ${fmt(cimento, 0)} kg para ${nomes}`);
    add('areia', 'Areia média lavada', Math.ceil(areia / 20), 'saco de 20 L', `uns ${fmt(areia, 0)} L para a massa`);
    add('leve', 'Vermiculita ou isopor em pérolas', Math.ceil(leve / 100), 'saco de 100 L', `uns ${fmt(leve, 0)} L para a massa leve`);
    add('telatanque', 'Tela metálica de malha fina', Math.ceil(soma('tela')), 'm²', 'armação das paredes e do fundo do tanque, em duas camadas no ferrocimento');
    add('impermeabilizante', 'Impermeabilizante atóxico, próprio para água potável', Math.ceil(soma('imper')), 'kg', 'por dentro do tanque, depois da cura');
    add('lonamolde', 'Lona plástica', Math.ceil(soma('lona')), 'm²', 'entre o molde e a massa, para desmoldar');
    const cortes = ts.flatMap(o => tabuasDoMolde(ctx, o)).flatMap(l => {
      const n = Math.ceil(l / c.th - 1e-9);
      return Array.from({ length: n }, (_, k) => ({ len: Math.min(c.th, l - k * c.th) }));
    });
    add(`moldetabua|${c.th}x${c.tw}x${c.tt}`, 'Tábua para o molde', pack(cortes, c.th, (+c.kerf || 0) / 10).length, 'peça', `${fmt(c.th)} × ${fmt(c.tw)} × ${fmt(c.tt)} cm; dá para reaproveitar depois de desmoldar`);
  }
  {
    // Sementeiras usadas como filtro (Hortiva): as bandejas por medida e os recheios somados.
    const med = (o: any): string => { const m = medidasDaSementeira(o); return `${fmt(m.L)} × ${fmt(m.W)} × ${fmt(m.H)} cm`; };
    grp('sementeira', o => { const m = medidasDaSementeira(o); return `${o.forma === 'jardineira' ? 'jardineira' : 'sementeira'}|${m.L}x${m.W}x${m.H}`; }, o => `${o.forma === 'jardineira' ? 'Jardineira (floreira) de plástico' : 'Sementeira (bandeja)'} de ${med(o)}`);
    const de = (k: string) => r.objs.filter(o => o.type === 'sementeira' && o.recheio === k), divididas = de('partes'), litros = (k: string): number => de(k).reduce((s, o) => s + litrosDoRecheio(o), 0) + (k === 'argila' || k === 'midia' ? divididas.reduce((s, o) => s + litrosDoRecheio(o) / 3, 0) : 0);
    const la = [...de('la'), ...divididas].reduce((s, o) => { const m = medidasDaSementeira(o); return s + m.L * m.W / 1e4 / (o.recheio === 'partes' ? 3 : 1) * Math.ceil(m.camada / SEMENTEIRA.manta - 1e-9); }, 0);
    add('lafiltro', 'Lã de filtro (manta de 3 cm)', Math.ceil(la), 'm²', `uns ${fmt(la)} m², contando as camadas`);
    add('argila', 'Argila expandida', Math.ceil(litros('argila') / 50), 'saco de 50 L', `uns ${fmt(litros('argila'), 0)} L para o filtro`);
    add('divisoria', 'Placa rígida de PVC ou plástico de 3 a 5 mm, para as divisórias', 2 * divididas.length, 'un.', divididas.length ? `uns ${fmt(+divididas[0].W, 0)} × ${fmt(+divididas[0].H, 0)} cm cada uma, para cortar no formato` : '');
    add('tampao', 'Tampão de borracha ou bujão com anel de vedação', divididas.length, 'jogo', 'um para cada furo de drenagem que não for usado');
    add('siliconeaq', 'Silicone para aquário, acético e sem fungicida', Math.ceil(divididas.length / 4), 'tubo', 'para calafetar as divisórias; em polipropileno ele só veda, não segura');
    add('midiabio', 'Mídia biológica de cerâmica (anéis)', Math.ceil(litros('midia')), 'L', 'para as bactérias que limpam a água');
    add('pedras', 'Pedras para filtro, lavadas', Math.ceil(litros('pedras') / 10), 'saco de 10 L', `uns ${fmt(litros('pedras'), 0)} L para o filtro`);
  }
  add('pote', 'Vaso pequeno', r.potes, 'un.', 'para o painel');
  add('terra', 'Terra adubada', Math.ceil(r.lit / 20), 'saco de 20 L', `${fmt(r.lit, 0)} L, cerca de ${fmt(r.lit * 1.3, 0)} kg molhada`);
  return it;
}
