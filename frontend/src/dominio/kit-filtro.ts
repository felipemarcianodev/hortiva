/** Montagem pronta do filtro de sementeiras (Hortiva): lã, lã, argila e um reservatório de água livre, em pilha ou lado a lado. */
import { PLACE, PUMPS } from './constantes';
import { minFlow, vazaoNaAltura } from './calculos';
import { route } from './canos';
import { verificarAguaVista } from './aquario';
import { aguasDe, box, placeOn } from './geometria';
import { adicionarPeca } from './isopor';
import { capacidadeDeVazao } from './sementeira';
import type { Peca, Projeto } from './tipos';

export type ArranjoDoFiltro = 'vertical' | 'horizontal' | 'jardineira';

const verificarTanque = (o: Peca): boolean => verificarAguaVista(o) || o.type === 'caixad';
type Lado = 'direita' | 'esquerda' | 'frente' | 'fundo';

/** Lugar do filtro ao lado do tanque: o primeiro lado em que cabe no cômodo sem bater em outra peça do piso. */
function lugar(S: Projeto, tank: Peca, w: number, d: number): { x: number; z: number; lado: Lado } {
  const B = box(S, tank), c = S.cfg, G = 12, dentro = (v: number, max: number): number => Math.max(0, Math.min(v, max));
  const opcoes: Array<{ x: number; z: number; lado: Lado }> = [
    { x: B.x0 + B.w + G, z: dentro(B.z0, c.rd - d), lado: 'direita' },
    { x: dentro(B.x0, c.rw - w), z: B.z0 + B.d + G, lado: 'frente' },
    { x: B.x0 - G - w, z: dentro(B.z0, c.rd - d), lado: 'esquerda' },
    { x: dentro(B.x0, c.rw - w), z: B.z0 - G - d, lado: 'fundo' },
  ];
  const cabe = (p: { x: number; z: number }): boolean => p.x >= 0 && p.z >= 0 && p.x + w <= c.rw && p.z + d <= c.rd;
  const livre = (p: { x: number; z: number }): boolean => !S.objs.some(o => {
    if (o === tank || !PLACE.includes(o.type) || o.apoio) return false;
    const b = box(S, o);
    return b.x0 < p.x + w && b.x0 + b.w > p.x && b.z0 < p.z + d && b.z0 + b.d > p.z;
  });
  return opcoes.find(p => cabe(p) && livre(p)) ?? opcoes.find(cabe) ?? opcoes[0];
}

/**
 * Monta o filtro em `S` (muta) e devolve o tanque. Um só nível de bomba basta: com o tanque mais alto que o filtro, a água
 * desce até ele e a bomba do reservatório a devolve; com o tanque baixo, o filtro vai para uma bancada, a bomba do tanque
 * manda a água para cima e ela volta sozinha do reservatório.
 */
export function montarFiltro(S: Projeto, arranjo: ArranjoDoFiltro, selecionada?: Peca): Peca {
  if (arranjo === 'jardineira') return montarJardineira(S, selecionada);
  const tank = selecionada && verificarTanque(selecionada) ? selecionada
    : S.objs.find(verificarTanque) ?? adicionarPeca(S, 'tanque', { name: 'Tanque dos peixes', H: 40, x: 10, z: 20 });
  const T = box(S, tank), emPilha = arranjo === 'vertical', H = 18, HR = 25, VAO = 14, MARGEM = 4;
  const L = emPilha ? 60 : 45, W = emPilha ? 40 : 35, passo = L + VAO;
  const larguraDaBancada = emPilha ? L + 10 : 2 * L + VAO + MARGEM + VAO / 2, larguraTotal = emPilha ? larguraDaBancada : 2 * larguraDaBancada;
  // Altura da bandeja que recebe a água primeiro, a partir da base do filtro.
  const entrada = emPilha ? HR + 3 * H : H, tanqueAlto = T.y1 - 5 >= entrada + 1;
  const { x, z, lado } = lugar(S, tank, larguraTotal, W + 10), base = tanqueAlto ? 0 : Math.max(40, Math.ceil(T.y1 + 10));

  const bancadas: Peca[] = [];
  if (!tanqueAlto) for (let i = 0; i < (emPilha ? 1 : 2); i++)
    bancadas.push(adicionarPeca(S, 'bancada', { name: emPilha ? 'Bancada do filtro' : `Bancada do filtro ${i + 1}`, L: larguraDaBancada, W: W + 10, H: base, nprat: 0, x: x + i * larguraDaBancada, z, y: 0 }));

  const reservatorio = { name: 'Reservatório do filtro', recheio: 'vazia', H: HR, camada: emPilha ? 20 : 8 };
  const camadas = [reservatorio, { name: 'Argila expandida', recheio: 'argila', H, camada: 9 }, { name: 'Lã de filtro 2', recheio: 'la', H, camada: 9 }, { name: 'Lã de filtro 1', recheio: 'la', H, camada: 9 }];
  // Da saída para a entrada: o reservatório fica embaixo da pilha ou na ponta mais perto do tanque.
  const espelhado = lado === 'esquerda', bandejas: Peca[] = [];
  camadas.forEach((c, i) => {
    const casa = espelhado ? 3 - i : i, sobre = emPilha ? bandejas[i - 1] ?? bancadas[0] : bancadas[Math.floor(casa / 2)];
    const y = emPilha ? base + bandejas.reduce((s, b) => s + b.H, 0) : base;
    bandejas.push(adicionarPeca(S, 'sementeira', { ...c, L, W, y, x: emPilha ? x + 5 : x + MARGEM + casa * passo, z: z + 5, ...(sobre ? { apoio: sobre.id, apoioN: 0 } : { apoio: '' }) }));
  });

  const cano = (name: string, de: Peca, para: Peca, extra: Record<string, unknown>): Peca => adicionarPeca(S, 'cano', { name, de: de.id, para: para.id, ...extra });
  if (!emPilha) {
    // Canos curtos entre as bandejas, cada saída um pouco mais baixa que a anterior, para a água correr sozinha.
    const s = espelhado ? 1 : -1, saidas = [0, 10, 11.5, 13];
    for (let i = 3; i > 0; i--) cano(`${bandejas[i].name} para ${bandejas[i - 1].name}`, bandejas[i], bandejas[i - 1], { dm: 32, saida: 'topo', ap: [s * L / 2, saidas[i], 0, s, 0, 0], bp: [-s * L / 2, 5, 0, -s, 0, 0] });
  }
  const primeira = bandejas[3], fim = bandejas[0], desvio = Math.round(T.w / 4);
  const ida = cano('Tanque para o filtro', tank, primeira, tanqueAlto ? { dm: 40, saida: 'topo', ax: -desvio } : { dm: 25, ax: -desvio });
  const altura = emPilha ? 19 : 8.5;
  const face: Record<Lado, number[]> = { direita: [-L / 2, altura, 0, -1, 0, 0], esquerda: [L / 2, altura, 0, 1, 0, 0], frente: [0, altura, -W / 2, 0, 0, -1], fundo: [0, altura, W / 2, 0, 0, 1] };
  const volta = cano('Volta ao tanque', fim, tank, tanqueAlto ? { dm: 25, bx: desvio } : { dm: 40, saida: 'topo', bx: desvio, ap: face[lado] });

  // Bomba: a menor que vence a altura e ainda entrega a vazão mínima do tanque lá em cima.
  const origem = tanqueAlto ? fim : tank, sobe = route(S, tanqueAlto ? volta : ida)!, minima = Math.max(minFlow(tank), minFlow(origem));
  const serve = PUMPS.find(p => p[1] >= sobe.lift + 0.3 && vazaoNaAltura(p[0], sobe.lift) >= minima) ?? PUMPS[PUMPS.length - 1];
  const existente = S.objs.find(o => o.type === 'bomba' && o.em === origem.id);
  if (existente) existente.vz = Math.max(+existente.vz || 0, serve[0]);
  else adicionarPeca(S, 'bomba', { name: tanqueAlto ? 'Bomba do reservatório' : 'Bomba do tanque', em: origem.id, vz: serve[0] });
  return tank;
}

/** Floreira de plástico de 8,5 L, com 41,5 cm de base. */
export const JARDINEIRA = { L: 47.5, W: 17.5, H: 15.5 };

/**
 * Uma jardineira dividida em 3 (manta, argila e mídia biológica), sobre duas ripas na parte de trás do tanque. A água sobe
 * pela bomba, entra na ponta da manta, atravessa as três partes e desce por um cano em pé, direto no tanque.
 */
function montarJardineira(S: Projeto, selecionada?: Peca): Peca {
  const tank = selecionada && verificarAguaVista(selecionada) ? selecionada
    : S.objs.find(verificarAguaVista) ?? adicionarPeca(S, 'tanque', { name: 'Tanque dos peixes', L: 50, W: 50, H: 50, x: 10, z: 20 });
  const T = box(S, tank), v = aguasDe(S, tank)[0] ?? { cx: T.cx, cz: T.cz, mx: T.w / 2, mz: T.d / 2 }, { L, W } = JARDINEIRA, deLado = v.mz > v.mx, curva = tank.type === 'bacia' ? 8 : 0;
  // Na bacia, a borda é curva: a jardineira entra um pouco, para as ripas pegarem dos dois lados.
  const j = adicionarPeca(S, 'sementeira', { name: 'Jardineira do filtro', ...JARDINEIRA, forma: 'jardineira', recheio: 'partes', camada: 9, ripas: true, rot: deLado ? 90 : 0, apoio: tank.id, apoioN: 0,
    x: deLado ? T.x0 + curva : v.cx - L / 2, z: deLado ? v.cz - L / 2 : T.z0 + curva });
  placeOn(S, j);
  const J = box(S, j), ponta = L / 2 - 6;
  // Pontos do cano a partir do centro do tanque: a subida passa na frente da jardineira e a descida fica embaixo da última parte.
  const sobe = deLado ? { ax: J.x0 + W + 4 - T.cx, az: v.cz - ponta - T.cz } : { ax: v.cx - ponta - T.cx, az: J.z0 + W + 4 - T.cz };
  const desce = deLado ? { bx: J.cx - T.cx, bz: v.cz + ponta - T.cz } : { bx: v.cx + ponta - T.cx, bz: J.cz - T.cz };
  const ida = adicionarPeca(S, 'cano', { name: 'Subida para o filtro', de: tank.id, para: j.id, dm: 20, ...sobe, ...(deLado ? { bz: -ponta } : { bx: -ponta }) });
  adicionarPeca(S, 'cano', { name: 'Volta ao tanque', de: j.id, para: tank.id, dm: 25, saida: 'topo', ...(deLado ? { az: ponta } : { ax: ponta }), ...desce });

  // Bomba: a menor que vence a altura; o registro segura a vazão no que o recheio deixa passar.
  const alto = route(S, ida)!.lift, limite = capacidadeDeVazao(j) * 0.95, minima = Math.min(limite, minFlow(tank));
  const serve = PUMPS.find(p => p[1] >= alto + 0.3 && vazaoNaAltura(p[0], alto) >= minima) ?? PUMPS[PUMPS.length - 1];
  let b = S.objs.find(o => o.type === 'bomba' && o.em === tank.id);
  if (b) b.vz = Math.max(+b.vz || 0, serve[0]);
  else b = adicionarPeca(S, 'bomba', { name: 'Bomba do tanque', em: tank.id, vz: serve[0] });
  const irmas = S.objs.filter(o => o.type === 'cano' && o.de === tank.id && route(S, o)?.needPump).length, q = vazaoNaAltura(b.vz, alto) / Math.max(1, irmas);
  if (q > limite) b.reg = Math.max(5, Math.floor(limite / q * 20) * 5);
  return tank;
}
