// Cria as fixtures de teste em src/dominio/testes/fixtures/ usando o PRÓPRIO protótipo
// (addObj, isoTile e a lógica do botão "kit"), para que o formato seja o do protótipo.
// Como rodar: cd frontend && node ferramentas/gabarito/criar-fixtures.mjs  (depois rode gerar.mjs)
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { abrir, RAIZ } from './harness.mjs';

const dir = path.join(RAIZ, 'frontend/src/dominio/testes/fixtures');
mkdirSync(dir, { recursive: true });
const CFG_BASE = { rw: 300, rd: 200, rh: 260, th: 300, tw: 30, tt: 2.5, tp: 35, ch: 300, cs: 5, cp: 25, pb: 600, pp: 40, hp: 8, kerf: 3, ipw: 100, iph: 50, ipp: 15 };

async function novo(cfg = {}) {
  const { sim } = await abrir({ cfg: { ...CFG_BASE, ...cfg }, seq: 0, objs: [] });
  const S = sim.getS();
  const add = (t, extra) => sim.addObj(t, extra);
  const salvar = nome => {
    const fixture = JSON.parse(JSON.stringify({ cfg: S.cfg, seq: S.seq, objs: S.objs, quotes: S.quotes }));
    writeFileSync(path.join(dir, nome + '.json'), JSON.stringify(fixture, null, 2) + '\n');
    console.log(`fixture ${nome}: ${fixture.objs.length} peças`);
  };
  return { sim, S, add, salvar };
}

// exemplo: função example() do protótipo
{
  const { sim } = await abrir(null);
  const e = sim.example();
  delete e.sel;
  writeFileSync(path.join(dir, 'exemplo.json'), JSON.stringify(e, null, 2) + '\n');
  console.log('fixture exemplo');
}

// aquaponia: mesma lógica do botão "kit" (sem peça selecionada)
{
  const { sim, add, salvar } = await novo();
  const { TAMB, PUMPS, box, minFlow } = sim;
  const tank = add('caixad', { name: 'Tanque dos peixes', vol: 310, D: 103, A: 61, x: 10, z: 20, y: 40 });
  let x = tank.x + box(tank).w + 10;
  const z = tank.z;
  const tb = (name, func, i) => { const r = TAMB[i], o = add('tambor', { name, func, vol: r[0], D: r[1], A: r[2], x, z, y: 0 }); x += r[1] + 10; return o; };
  const d = tb('Decantador', 'decant', 7), f = tb('Filtro biológico', 'filtro', 4), s = tb('Sump', 'sump', 3);
  const p = (name, de, para, dm, saida) => add('cano', { name, de, para, dm, saida });
  p('Tanque para decantador', tank.id, d.id, 40, 'topo'); p('Decantador para filtro', d.id, f.id, 40, 'topo'); p('Filtro para sump', f.id, s.id, 40, 'topo'); p('Retorno ao tanque', s.id, tank.id, 25, 'fundo');
  const need = box(tank).y1 / 100 + 0.3, pm = PUMPS.find(q => q[1] >= need && q[0] >= minFlow(s)) || PUMPS[PUMPS.length - 1];
  add('bomba', { name: 'Bomba do sump', em: s.id, vz: pm[0] });
  salvar('aquaponia');
}

// andares: bancada com 2 prateleiras e estante com 3 andares
{
  const { add, salvar } = await novo({ rw: 400 });
  const b = add('bancada', { name: 'Bancada de 2 prateleiras', L: 120, W: 50, H: 90, nprat: 2, x: 0, z: 0 });
  const e = add('estante', { name: 'Estante de 3 andares', L: 80, W: 35, H: 150, andares: 3, x: 200, z: 0 });
  add('caixa', { name: 'Caixa alta na prateleira 1 (não cabe)', L: 60, W: 30, H: 35, apoio: b.id, apoioN: 0, x: 0, z: 0 });
  add('aquario', { name: 'Aquário na prateleira 2', vol: 20, L: 40, W: 25, H: 25, apoio: b.id, apoioN: 1, x: 0, z: 0 });
  add('caixa', { name: 'Canteiro no tampo', L: 100, W: 40, H: 20, pes: 0, apoio: b.id, apoioN: 2, x: 0, z: 0 });
  add('caixa', { name: 'Caixa baixa no andar 1', L: 60, W: 30, H: 20, pes: 0, apoio: e.id, apoioN: 0, x: 0, z: 0 });
  add('aquario', { name: 'Aquário no andar 2', vol: 20, L: 40, W: 25, H: 25, apoio: e.id, apoioN: 1, x: 0, z: 0 });
  add('tambor', { name: 'Tambor no andar 1 (não cabe)', func: 'agua', vol: 200, D: 58, A: 93, apoio: e.id, apoioN: 0, x: 0, z: 0 });
  add('caixa', { name: 'Caixa no último andar', L: 60, W: 30, H: 20, pes: 0, apoio: e.id, apoioN: 2, x: 0, z: 0 });
  add('luz', { name: 'Luz da estante', sobre: e.id, W: 40 });
  salvar('andares');
}

// paredes: janela, jardim de ripas, suspenso e luz na parede, isopor cobrindo o fundo com recorte
{
  const { sim, add, salvar } = await novo();
  add('janela', { name: 'Janela do fundo', parede: 'fundo', pos: 90, L: 120, H: 100, y: 100 });
  add('jardim', { name: 'Jardim de ripas', tipo: 'ripas', L: 60, H: 100, n: 3, parede: 'fundo', pos: 230, y: 80, x: 230, z: 0 });
  add('suspenso', { name: 'Vaso na parede', fix: 'parede', parede: 'fundo', pos: 20, D: 25, y: 120 });
  add('luz', { name: 'Luz da parede', fix: 'parede', parede: 'fundo', pos: 150, y: 210, W: 30 });
  add('suspenso', { name: 'Vaso no teto', fix: 'teto', D: 30, corda: 40, x: 100, z: 100 });
  sim.isoTile('fundo');
  sim.isoTile('teto');
  salvar('paredes');
}

// canos: descida, subida sem bomba, subida com bomba fraca, saída pelo topo, chuveiros e timers
{
  const { add, salvar } = await novo({ rw: 600, rd: 300 });
  const tb = (name, x, z, y) => add('tambor', { name, x, z, y });
  const t1 = tb('Alto', 20, 20, 100), t2 = tb('Baixo', 120, 20, 0);
  const t3 = tb('Chão', 220, 20, 0), t4 = tb('Elevado', 320, 20, 100);
  const t5 = tb('Origem da bomba fraca', 20, 120, 0), t6 = tb('Destino alto', 120, 120, 150);
  const t7 = tb('Meia altura', 220, 120, 60), t8 = tb('Chão 2', 320, 120, 0);
  const c1 = add('cano', { name: 'Desce sem bomba', de: t1.id, para: t2.id, dm: 40 });
  const c2 = add('cano', { name: 'Sobe sem bomba', de: t3.id, para: t4.id, dm: 32 });
  add('bomba', { name: 'Bomba fraca', em: t5.id, vz: 300 });
  const c3 = add('cano', { name: 'Sobe com bomba fraca', de: t5.id, para: t6.id, dm: 25 });
  const c4 = add('cano', { name: 'Saída pelo topo', de: t7.id, para: t8.id, dm: 50, saida: 'topo' });
  add('chuveiro', { name: 'Chuveiro de crivo', forma: 'crivo', cano: c2.id, diam: 20, alt: 30 });
  add('chuveiro', { name: 'Cano furado', forma: 'furado', cano: c4.id, comp: '', esp: 10, furo: 4 });
  add('timer', { name: 'Timer da subida', cano: c3.id, cada: 60, dura: 5 });
  add('timer', { name: 'Timer da descida', cano: c1.id, cada: 120, dura: 10 });
  salvar('canos');
}

// rodízios: cada tipo, uma peça sobrecarregada e o tambor no carrinho tartaruga
{
  const { add, salvar } = await novo({ rw: 700, rd: 300 });
  const c = add('caixa', { name: 'Canteiro pesado em gel', rod: 'gel50', nrod: 4, x: 10, z: 10 });
  add('aquario', { name: 'Aquário em PVC', vol: 50, L: 60, W: 30, H: 30, rod: 'pvc75', nrod: 6, x: 200, z: 10 });
  add('bancada', { name: 'Bancada industrial', rod: 'ind50', nrod: 8, x: 300, z: 10 });
  add('caixa', { name: 'Vaso sobre a bancada', L: 40, W: 30, H: 30, pes: 0, apoio: 'o3', apoioN: 1, x: 0, z: 0 });
  add('estante', { name: 'Estante leve em gel', L: 60, W: 30, H: 120, andares: 2, rod: 'gel50', nrod: 4, x: 450, z: 10 });
  add('tambor', { name: 'Tambor no carrinho', rod: 'tart', x: 10, z: 120 });
  add('caixad', { name: "Caixa d'água no carrinho", rod: 'tart', x: 120, z: 120 });
  add('tambor', { name: 'Tambor sobrecarregado', rod: 'pvc75', nrod: 4, x: 250, z: 120 });
  add('bancada', { name: 'Bancada com rodízio inválido', rod: 'zzz', x: 400, z: 120 });
  add('caixa', { name: 'Canteiro sem rodízio', x: 520, z: 120 });
  add('luz', { name: 'Luz sobre o canteiro pesado', sobre: c.id, W: 60 });
  salvar('rodizios');
}

// limites: avisos de limites, arcos, emenda, bomba sem recipiente, timer que não desliga
{
  const { add, salvar } = await novo({ rw: 600 });
  add('caixa', { name: 'Canteiro fora do cômodo', L: 150, W: 40, H: 35, x: 500, z: 10 });
  const b = add('bancada', { name: 'Bancada do arco', L: 100, W: 50, H: 90, nprat: 0, x: 10, z: 100 });
  add('arco', { name: 'Arco alto demais', host: b.id, alt: 200 });
  add('arco', { name: 'Arco sem peça', host: '' });
  add('arco', { name: 'Arco de ferro', host: b.id, mat: 'ferro', alt: 100, dir: 'larg' });
  add('caixa', { name: 'Canteiro comprido (emenda)', L: 400, W: 40, H: 35, x: 0, z: 10 });
  add('bomba', { name: 'Bomba sem recipiente', em: '' });
  const t1 = add('tambor', { name: 'Tambor A', x: 150, z: 100, y: 100 }), t2 = add('tambor', { name: 'Tambor B', x: 220, z: 100, y: 0 });
  const c = add('cano', { name: 'Cano do timer', de: t1.id, para: t2.id, dm: 40 });
  add('timer', { name: 'Timer eterno', cano: c.id, cada: 10, dura: 10 });
  add('cano', { name: 'Cano sem saída nem chegada', de: '', para: '' });
  add('timer', { name: 'Timer sem cano', cano: '' });
  add('luz', { name: 'Luz fraca', W: 5, fix: 'teto', x: 100, z: 100, y: 100 });
  salvar('limites');
}

// migracao: projeto antigo (sem quotes, st, dob; prat; isopor piso e frente; jardim painel)
{
  const antigo = {
    cfg: { rw: 350, rd: 220, rh: 250 },
    seq: 12,
    objs: [
      { id: 'o1', type: 'bancada', name: 'Bancada antiga', L: 120, W: 50, H: 90, prat: true, x: 10, z: 10, y: 0 },
      { id: 'o2', type: 'bancada', name: 'Bancada sem prateleira', L: 100, W: 50, H: 90, prat: false, x: 150, z: 10, y: 0 },
      { id: 'o3', type: 'isopor', name: 'Isopor do piso', parede: 'piso', L: 100, H: 100, e: 2, pos: 0, pos2: 0 },
      { id: 'o4', type: 'isopor', name: 'Isopor da frente', parede: 'frente', L: 100, H: 100, e: 2, pos: 0, pos2: 0 },
      { id: 'o5', type: 'jardim', name: 'Painel no fundo', tipo: 'painel', L: 60, H: 100, n: 3, col: 2, x: 200, z: 0, y: 80, rot: 0 },
      { id: 'o6', type: 'jardim', name: 'Painel na esquerda', tipo: 'painel', L: 60, H: 100, n: 3, col: 2, x: 0, z: 50, y: 50, rot: 90 },
      { id: 'o7', type: 'jardim', name: 'Painel na direita', tipo: 'painel', L: 60, H: 100, n: 3, col: 2, x: 330, z: 80, y: 50, rot: 90 },
      { id: 'o8', type: 'caixa', name: 'Canteiro com dobradiças', L: 150, W: 40, H: 35, hq: 2, x: 20, z: 120, y: 0 },
      { id: 'o9', type: 'tambor', name: 'Tambor antigo', D: 58, A: 93, x: 250, z: 120, y: 0 },
      { id: 'o10', type: 'bomba', name: 'Bomba antiga', em: 'o9', vz: 500 },
      { id: 'o11', type: 'caixa', name: 'Canteiro sem campos novos', L: 100, W: 40, H: 30, x: 200, z: 150, y: 0 },
    ],
  };
  writeFileSync(path.join(dir, 'migracao.json'), JSON.stringify(antigo, null, 2) + '\n');
  console.log('fixture migracao');
}

// canos-faces: faces de saída e chegada (ap/bp), alturas manuais (ry), curvas manuais (wx/wz, ax/az/bx/bz)
{
  const { add, salvar } = await novo({ rw: 700, rd: 400 });
  const tb = (name, x, z, y = 0) => add('tambor', { name, x, z, y });
  const cx = (name, x, z, y = 0) => add('caixa', { name, x, z, y, L: 100, W: 60, H: 50 });
  const a1 = tb('Origem 1', 20, 20), b1 = cx('Destino 1', 150, 20);
  add('cano', { name: 'Lateral para lateral', de: a1.id, para: b1.id, dm: 40, ap: [0, 30, 0, 1, 0, 0], bp: [-20, 25, 0, -1, 0, 0] });
  const a2 = tb('Origem 2', 20, 120), b2 = cx('Destino 2', 150, 120);
  add('cano', { name: 'Por cima para por cima', de: a2.id, para: b2.id, dm: 32, ap: [0, 200, 0, 0, 1, 0], bp: [10, 200, 0, 0, 1, 0] });
  const a3 = tb('Origem 3', 20, 220, 90), b3 = cx('Destino 3', 150, 220);
  add('cano', { name: 'Por baixo e depois lateral', de: a3.id, para: b3.id, dm: 25, ap: [0, 0, 20, 0, -1, 0], bp: [0, 30, 20, 0, 0, -1] });
  const a4 = tb('Origem 4', 300, 20), b4 = tb('Destino 4', 420, 20, 40);
  const p4 = add('bomba', { name: 'Bomba 4', em: a4.id, vz: 1500 });
  add('cano', { name: 'Bomba com saída por cima', de: a4.id, para: b4.id, dm: 40, ap: [0, 100, 0, 0, 1, 0], bp: [0, 20, 0, 1, 0, 0] });
  const a5 = tb('Origem 5', 300, 120), b5 = tb('Destino 5', 420, 120);
  add('cano', { name: 'Altura manual acima', de: a5.id, para: b5.id, dm: 40, saida: 'topo', ry: 220 });
  const a6 = tb('Origem 6', 300, 220, 100), b6 = tb('Destino 6', 420, 220);
  add('cano', { name: 'Altura manual abaixo', de: a6.id, para: b6.id, dm: 40, ry: 20 });
  const a7 = tb('Origem 7', 550, 20), b7 = tb('Destino 7', 550, 150);
  add('cano', { name: 'Curva manual wx e wz', de: a7.id, para: b7.id, dm: 50, wx: 520, wz: 90, ry: 60 });
  const a8 = tb('Origem 8', 550, 260), b8 = tb('Destino 8', 550, 330);
  add('cano', { name: 'Deslocamentos nas pontas', de: a8.id, para: b8.id, dm: 40, ax: 10, az: -8, bx: -9, bz: 7 });
  const a9 = tb('Origem 9', 20, 320, 60), b9 = cx('Destino 9', 150, 320);
  const c9 = add('cano', { name: 'Com chuveiro furado de comprimento manual', de: a9.id, para: b9.id, dm: 40, ap: [0, 10, 0, 1, 0, 0] });
  add('chuveiro', { name: 'Cano furado manual', forma: 'furado', cano: c9.id, comp: 80, esp: 8, furo: 5 });
  add('chuveiro', { name: 'Chuveiro sem cano', forma: 'furado', cano: '', comp: '' });
  salvar('canos-faces');
}

// obstaculos: tudo o que ocupa as paredes, para o isopor recortar; mais móveis com hardware
{
  const { add, salvar } = await novo({ rw: 600, rd: 400, rh: 260 });
  const paredes = ['fundo', 'esq', 'dir'];
  // jardins em cada parede (pvc, ripas e ripasc ficam presos à parede; pet fica no piso encostado)
  paredes.forEach((par, i) => {
    add('jardim', { name: `Jardim pvc ${par}`, tipo: 'pvc', L: 60, H: 70, n: 3, parede: par, pos: 20 + i * 5, y: 150 });
    add('jardim', { name: `Jardim ripas ${par}`, tipo: 'ripas', L: 50, H: 80, n: 2, parede: par, pos: 120, y: 20 });
    add('jardim', { name: `Jardim ripasc ${par}`, tipo: 'ripasc', L: 80, H: 90, n: 2, col: 2, parede: par, pos: 200, y: 100 });
    add('janela', { name: `Janela correr ${par}`, tipo: 'correr', grade: 'sim', parede: par, pos: 300, L: 90, H: 70, y: 40 });
    add('janela', { name: `Janela basculante ${par}`, tipo: 'basculante', grade: 'sim', parede: par, pos: 300, L: 90, H: 70, y: 130 });
    add('janela', { name: `Janela maximar ${par}`, tipo: 'maximar', grade: 'nao', parede: par, pos: 200, L: 70, H: 60, y: 190 });
    add('janela', { name: `Janela fixa ${par}`, tipo: 'fixa', grade: 'sim', parede: par, pos: 100, L: 60, H: 40, y: 200 });
    add('janela', { name: `Janela fixa sem grade ${par}`, tipo: 'fixa', grade: 'nao', parede: par, pos: 10, L: 50, H: 40, y: 200 });
    add('luz', { name: `Luz ${par}`, fix: 'parede', parede: par, pos: 250 + i * 10, y: 230, W: 30 });
    add('suspenso', { name: `Vaso ${par}`, fix: 'parede', parede: par, pos: 350, D: 25, y: 100 });
  });
  // jardim pet no piso, encostado em cada parede, e um girado pendurado no rodízio
  add('jardim', { name: 'Jardim pet fundo', tipo: 'pet', L: 60, H: 100, n: 4, x: 400, z: 0, y: 20, rot: 0 });
  add('jardim', { name: 'Jardim pet esquerda', tipo: 'pet', L: 60, H: 100, n: 3, x: 0, z: 250, y: 20, rot: 90 });
  add('jardim', { name: 'Jardim pet direita', tipo: 'pet', L: 60, H: 100, n: 3, x: 580, z: 250, y: 20, rot: 90 });
  add('jardim', { name: 'Jardim pet com rodízio', tipo: 'pet', L: 60, H: 100, n: 2, x: 300, z: 300, y: 0, rod: 'gel50', nrod: 4 });
  // luz no teto sem peça e vaso no teto
  add('luz', { name: 'Luz solta no teto', fix: 'teto', sobre: '', x: 300, z: 200, y: 240 });
  add('suspenso', { name: 'Vaso preso ao teto', fix: 'teto', D: 25, corda: 30, x: 300, z: 100 });
  // bancada com 3 prateleiras, estante de 1 andar
  const b = add('bancada', { name: 'Bancada de 3 prateleiras', L: 140, W: 50, H: 100, nprat: 3, x: 20, z: 300 });
  add('estante', { name: 'Estante de 1 andar', L: 70, W: 35, H: 120, andares: 1, x: 200, z: 300 });
  add('caixa', { name: 'Vaso na terceira prateleira', L: 40, W: 30, H: 15, pes: 0, apoio: b.id, apoioN: 2, x: 0, z: 0 });
  // canteiros com tampa e dobradiças: tampa e porta, por fora e por dentro
  [['tampa', 'fora'], ['tampa', 'dentro'], ['esq', 'fora'], ['dir', 'dentro']].forEach(([hb, hl], i) => {
    add('caixa', { name: `Canteiro com tampa ${hb} ${hl}`, tampa: true, dob: true, hq: 3, hb, hl, x: 330 + (i % 2) * 130, z: 280 + Math.floor(i / 2) * 60, L: 120, W: 40, H: 30 });
  });
  add('bancada', { name: 'Bancada com porta', dob: true, hq: 2, hb: 'dir', hl: 'fora', x: 450, z: 150 });
  // isopor grande em cada superfície (para o recorte)
  paredes.forEach(par => add('isopor', { name: `Isopor ${par}`, parede: par, L: par === 'fundo' ? 600 : 400, H: 260, pos: 0, y: 0 }));
  add('isopor', { name: 'Isopor do chão', parede: 'chao', L: 150, H: 80, pos: 10, pos2: 20 });
  add('isopor', { name: 'Isopor do teto', parede: 'teto', L: 220, H: 130, pos: 30, pos2: 40 });
  salvar('obstaculos');
}

// cotacao: peças em vários status, com dependentes (bomba, arco, luz, canos, chuveiro e timer)
{
  const { add, salvar } = await novo({ rw: 600, rd: 300 });
  const c1 = add('caixa', { name: 'Canteiro status 1', st: 1, x: 10, z: 10 });
  const c2 = add('bancada', { name: 'Bancada status 2', st: 2, x: 200, z: 10 });
  const t1 = add('tambor', { name: 'Tambor status 1', st: 1, x: 10, z: 120, y: 80 });
  const t2 = add('tambor', { name: 'Tambor status 3', st: 3, x: 120, z: 120 });
  const t3 = add('tambor', { name: 'Tambor status 2', st: 2, x: 230, z: 120 });
  add('bomba', { name: 'Bomba do tambor 1', em: t1.id, vz: 800 });
  add('bomba', { name: 'Bomba do tambor 3', em: t2.id, vz: 800 });
  add('arco', { name: 'Arco do canteiro', host: c1.id });
  add('arco', { name: 'Arco da bancada', host: c2.id });
  add('luz', { name: 'Luz do canteiro', sobre: c1.id });
  add('luz', { name: 'Luz da bancada', sobre: c2.id });
  const k1 = add('cano', { name: 'Cano 1 para 2', de: t1.id, para: t2.id, dm: 40 });
  const k2 = add('cano', { name: 'Cano 2 para 3', de: t2.id, para: t3.id, dm: 40 });
  add('chuveiro', { name: 'Chuveiro do cano 1', cano: k1.id });
  add('timer', { name: 'Timer do cano 2', cano: k2.id, cada: 60, dura: 5 });
  add('aquario', { name: 'Aquário status 1', st: 1, x: 350, z: 10 });
  salvar('cotacao');
}


// legado: projeto de versões antigas, com campos ausentes e valores no limite (os padrões do protótipo entram em ação)
{
  const { add, salvar } = await novo({ rw: 1500, rd: 400, rh: 260, pb: 300, ipw: '', iph: '' });
  const sem = (o, ...campos) => { campos.forEach(k => delete o[k]); return o; };
  // canteiros: sem fundo, sem cantos, com 0 e 1 caibro, quase sem altura, dobradiças sem quantidade
  add('caixa', { name: 'Canteiro sem fundo nem cantos', fundo: false, cantos: false, pes: 1, x: 10, z: 10 });
  add('caixa', { name: 'Canteiro sem caibros', pes: 0, x: 200, z: 10, L: 100, W: 40, H: 30 });
  add('caixa', { name: 'Canteiro raso', H: 2, x: 320, z: 10, L: 100, W: 40 });
  add('caixa', { name: 'Canteiro com dobradiça sem quantidade', dob: true, hq: 0, x: 440, z: 10, L: 100, W: 40, H: 30 });
  // arcos: no canteiro, na direção da largura, sem altura informada
  const b = add('bancada', { name: 'Bancada dos arcos', x: 600, z: 10, nprat: 0 });
  add('arco', { name: 'Arco na largura', host: b.id, dir: 'larg', alt: 90 });
  sem(add('arco', { name: 'Arco sem altura', host: b.id }), 'alt');
  // tambor de função desconhecida e peças de apoio profundas
  add('tambor', { name: 'Tambor de função antiga', func: 'zzz', x: 800, z: 10 });
  let base = add('caixa', { name: 'Base da pilha', x: 900, z: 10, L: 100, W: 40, H: 20, pes: 0 });
  for (let i = 1; i <= 8; i++) base = add('caixa', { name: `Canteiro empilhado ${i}`, L: 100, W: 40, H: 20, pes: 0, apoio: base.id, apoioN: 0, x: 900, z: 10 });
  const aq = add('aquario', { name: 'Aquário de base', x: 1050, z: 10, L: 60, W: 30, H: 30, vol: 50 });
  add('caixa', { name: 'Canteiro sobre o aquário', L: 50, W: 25, H: 10, pes: 0, apoio: aq.id, apoioN: 0, x: 0, z: 0 });
  add('luz', { name: 'Luz sobre o aquário', sobre: aq.id, fix: 'teto', W: 40 });
  sem(add('luz', { name: 'Luz sem distância', sobre: aq.id }), 'dist');
  // suspensos e luzes de parede sem posição, vaso sem diâmetro e sem corda
  sem(add('suspenso', { name: 'Vaso sem diâmetro', fix: 'teto', x: 1200, z: 100 }), 'D', 'corda');
  ['fundo', 'esq', 'dir'].forEach(par => {
    sem(add('suspenso', { name: `Vaso ${par} sem posição`, fix: 'parede', parede: par, y: '' }), 'pos', 'D');
    sem(add('luz', { name: `Luz ${par} sem posição`, fix: 'parede', parede: par, y: '' }), 'pos');
    sem(add('janela', { name: `Janela ${par} sem medidas`, parede: par, y: '' }), 'pos', 'L', 'H', 'grade');
  });
  // jardins sem parede, sem número e sem colunas
  const j1 = add('jardim', { name: 'Jardim sem parede', tipo: 'ripasc', x: 400, y: 20, n: 0, L: 40, H: 30 });
  delete j1.parede;
  sem(add('jardim', { name: 'Jardim PVC sem parede', tipo: 'pvc', x: 700, parede: 'fundo', L: 50, H: 50 }), 'parede');
  add('jardim', { name: 'Jardim ripasc sem colunas', tipo: 'ripasc', parede: 'esq', pos: 50, y: 20, col: 0, n: 1, L: 30, H: 20 });
  // isopor sem parede (antigo, por rotação) e com espessura ausente
  sem(add('isopor', { name: 'Isopor antigo no fundo', x: 20 }), 'parede', 'pos', 'pos2', 'e');
  sem(add('isopor', { name: 'Isopor antigo na esquerda', rot: 90, z: 30 }), 'parede', 'pos', 'pos2', 'e');
  // chuveiros sem diâmetro, furo e altura e canos que passam do comprimento da barra
  const t1 = add('tambor', { name: 'Origem longa', x: 10, z: 300, y: 0 }), t2 = add('tambor', { name: 'Destino longo', x: 1300, z: 300, y: 0 });
  const k = add('cano', { name: 'Cano longo', de: t1.id, para: t2.id, dm: 40, saida: 'topo' });
  sem(add('chuveiro', { name: 'Chuveiro sem medidas', cano: k.id }), 'diam', 'alt');
  const t3 = add('tambor', { name: 'Origem do furado', x: 10, z: 200, y: 80 }), t4 = add('tambor', { name: 'Destino do furado', x: 300, z: 200, y: 0 });
  const k2 = add('cano', { name: 'Cano do furado', de: t3.id, para: t4.id, dm: 32 });
  sem(add('chuveiro', { name: 'Furado sem medidas', forma: 'furado', cano: k2.id }), 'furo', 'esp', 'comp');
  // rodízios sem quantidade
  sem(add('caixa', { name: 'Canteiro em rodízio sem quantidade', rod: 'pvc75', x: 1100, z: 200, L: 100, W: 40, H: 30 }), 'nrod');
  salvar('legado');
}
process.exit(0);
