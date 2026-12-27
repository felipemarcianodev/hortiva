import { peca, projetoCom } from './auxiliar';
import { FIELDS } from './constantes';
import type { SuperficieTocada } from './edicao';
import {
  acaoDoEditor, adicionarPeca, adicionarPeloBotao, alterarCampo, alterarConfig, alterarStatus, alterarTamanho, alternarNaCotacao,
  aplicarPatch, colocarEm, giravel, movivelPorPasso, criarNaSuperficie, duplicarPeca, elegiveisDaEscolha, escolherModoDaCotacao, escolherPonta, excluirPeca,
  executarAcaoDaSuperficie, executarAcaoDoMenuDaPeca, isoporNasTresParedes, kitDeAquaponia, mudaOComodo, opcoesDoMenuDaPeca,
  opcoesDoMenuDaSuperficie, placasNasParedes, textoDaEscolha,
} from './edicao';

const get = (p: { objs: any[] }, id: string): any => p.objs.find(o => o.id === id);

describe('adicionarPeca e botões do painel', () => {
  it('cria o canteiro no centro do cômodo com id a partir de seq e não muta a entrada', () => {
    const p = projetoCom();
    const r = adicionarPeca(p, 'caixa');
    expect(p.objs).toHaveLength(0);
    expect(r.objs[0]).toMatchObject({ id: 'o101', name: 'Canteiro 1', x: 75, z: 80, st: 1 });
    expect(r.sel).toBe('o101');
    expect(r.seq).toBe(101);
  });

  it('bomba sem recipiente avisa e devolve o mesmo projeto', () => {
    const p = projetoCom();
    const r = adicionarPeloBotao(p, 'bomba');
    expect(r.aviso).toContain('Adicione antes um aquário');
    expect(r.projeto).toBe(p);
  });

  it('bomba escolhe a menor vazão que atende o recipiente selecionado', () => {
    const p = projetoCom(peca('o1', 'tambor', { vol: 200 }), peca('o2', 'tambor', { vol: 200 }));
    const r = adicionarPeloBotao(p, 'bomba', 'o2');
    expect(r.projeto.objs.at(-1)).toMatchObject({ type: 'bomba', em: 'o2', vz: 300 });
  });

  it('cano liga as duas primeiras peças do piso; luz fica em cima da peça selecionada', () => {
    const p = projetoCom(peca('o1', 'caixa'), peca('o2', 'tambor'));
    const c = adicionarPeloBotao(p, 'cano').projeto.objs.at(-1) as any;
    expect(c).toMatchObject({ type: 'cano', de: 'o1', para: 'o2' });
    const l = adicionarPeloBotao(p, 'luz', 'o2').projeto.objs.at(-1) as any;
    expect(l).toMatchObject({ sobre: 'o2', y: 200, x: 140, z: 93 });
  });

  it('janela, jardim e suspenso nascem com as posições do protótipo', () => {
    const p = projetoCom();
    expect(adicionarPeloBotao(p, 'janela').projeto.objs[0]).toMatchObject({ pos: 90 });
    expect(adicionarPeloBotao(p, 'jardim').projeto.objs[0]).toMatchObject({ parede: 'fundo', pos: 120, y: 60 });
    expect(adicionarPeloBotao(p, 'suspenso').projeto.objs[0]).toMatchObject({ x: 138, z: 88 });
  });

  it('arco prende na peça selecionada ou na primeira caixa', () => {
    const p = projetoCom(peca('o1', 'caixa'), peca('o2', 'bancada'));
    expect((adicionarPeloBotao(p, 'arco', 'o2').projeto.objs.at(-1) as any).host).toBe('o2');
    expect((adicionarPeloBotao(p, 'arco', null).projeto.objs.at(-1) as any).host).toBe('o1');
  });

  it('chuveiro, cano com furos e timer exigem um cano com rota e não repetem no mesmo cano', () => {
    const vazio = projetoCom();
    expect(adicionarPeloBotao(vazio, 'chuveiro').aviso).toBe('Adicione antes um cano ligando duas peças.');
    const p = projetoCom(
      peca('o1', 'tambor', { x: 10, z: 10 }), peca('o2', 'caixa', { x: 100, z: 10, name: 'Canteiro A' }),
      peca('o3', 'cano', { de: 'o1', para: 'o2', name: 'Cano 1' }),
    );
    const c = adicionarPeloBotao(p, 'chuveiro').projeto;
    expect(c.objs.at(-1)).toMatchObject({ type: 'chuveiro', cano: 'o3', name: 'Chuveiro de Canteiro A' });
    expect(adicionarPeloBotao(c, 'chuveiro').aviso).toBe('Cano 1 já tem um chuveiro.');
    const f = adicionarPeloBotao(p, 'furado').projeto.objs.at(-1) as any;
    expect(f).toMatchObject({ type: 'chuveiro', forma: 'furado', name: 'Cano com furos de Canteiro A' });
    const t = adicionarPeloBotao(p, 'timer').projeto;
    expect(adicionarPeloBotao(t, 'timer').aviso).toBe('Cano 1 já tem um timer.');
  });
});

describe('colocarEm', () => {
  it('apoia a peça no último nível da peça de baixo, centralizada', () => {
    const p = projetoCom(peca('o1', 'bancada', { x: 20, z: 10, L: 120, W: 50, H: 90, nprat: 0 }));
    const r = colocarEm(p, 'caixa', 'o1').projeto;
    const n = r.objs.at(-1) as any;
    expect(n).toMatchObject({ type: 'caixa', apoio: 'o1', apoioN: 0, x: 5 });
    expect(n.y).toBeGreaterThan(0);
    expect(r.sel).toBe(n.id);
  });

  it('luz, bomba e companhia passam pelo botão da própria peça', () => {
    const p = projetoCom(peca('o1', 'tambor', { vol: 200 }));
    const r = colocarEm(p, 'bomba', 'o1').projeto;
    expect(r.objs.at(-1)).toMatchObject({ type: 'bomba', em: 'o1' });
    expect(colocarEm(p, 'caixa', 'inexistente').projeto).toBe(p);
  });
});

describe('criarNaSuperficie', () => {
  const piso: SuperficieTocada = { kind: 'piso', p: [100, 0, 100] };
  const fundo: SuperficieTocada = { kind: 'parede', wall: 'fundo', p: [150, 100, 0] };
  
  it('canteiro no piso arredonda de 5 em 5 cm', () => {
    const r = criarNaSuperficie(projetoCom(), 'caixa', piso).projeto;
    expect(r.objs[0]).toMatchObject({ type: 'caixa', x: 25, z: 80 });
  });

  it('luz, janela e vaso suspenso na parede do fundo', () => {
    const p = projetoCom();
    expect(criarNaSuperficie(p, 'luz', fundo).projeto.objs[0]).toMatchObject({ fix: 'parede', parede: 'fundo', pos: 140, y: 100 });
    expect(criarNaSuperficie(p, 'janela', fundo).projeto.objs[0]).toMatchObject({ pos: 90, y: 50 });
    expect(criarNaSuperficie(p, 'suspenso', fundo).projeto.objs[0]).toMatchObject({ pos: 138, y: 90 });
  });

  it('luz e vaso no teto, jardim na parede', () => {
    const p = projetoCom();
    expect(criarNaSuperficie(p, 'luzteto', piso).projeto.objs[0]).toMatchObject({ fix: 'teto', x: 90, z: 93, y: 200 });
    expect(criarNaSuperficie(p, 'susteto', piso).projeto.objs[0]).toMatchObject({ fix: 'teto', x: 88, z: 88 });
    expect(criarNaSuperficie(p, 'jardim', fundo).projeto.objs[0]).toMatchObject({ type: 'jardim', parede: 'fundo', pos: 120, y: 50 });
  });

  it('placa de isopor única no piso, na parede e no teto', () => {
    const p = projetoCom();
    expect(criarNaSuperficie(p, 'iso1', piso).projeto.objs[0]).toMatchObject({ parede: 'chao', L: 100, H: 50, pos: 50, pos2: 75 });
    expect(criarNaSuperficie(p, 'iso1', fundo).projeto.objs[0]).toMatchObject({ parede: 'fundo', pos: 100, y: 75 });
    expect(criarNaSuperficie(p, 'isoteto1', piso).projeto.objs[0]).toMatchObject({ parede: 'teto', pos: 50, pos2: 75 });
  });

  it('isopor inteiro pede confirmação quando já há placas e apaga com a variante "!"', () => {
    const p = criarNaSuperficie(projetoCom(), 'isofull', piso).projeto;
    expect(p.objs.length).toBeGreaterThan(1);
    expect(criarNaSuperficie(p, 'isofull', piso).confirmar).toBe('conf');
    const t = criarNaSuperficie(projetoCom(), 'isotetofull', piso).projeto;
    expect(criarNaSuperficie(t, 'isotetofull', piso).confirmar).toBe('confteto');
    const novo = criarNaSuperficie(t, 'isotetofull!', piso).projeto;
    expect(novo.objs).toHaveLength(t.objs.length);
    expect(criarNaSuperficie(p, 'isofull!', piso).projeto.objs).toHaveLength(p.objs.length);
  });

  it('recortar o isopor em volta das peças e cano pedem escolha', () => {
    const p = projetoCom(peca('o1', 'janela', { pos: 100, L: 100, y: 100, H: 100 }), peca('o2', 'isopor', { L: 300, H: 260, pos: 0, y: 0 }));
    const r = criarNaSuperficie(p, 'isocutall', fundo).projeto;
    expect(r.objs.some(o => o.id === 'o2')).toBe(false);
    const c = criarNaSuperficie(projetoCom(), 'cano', fundo);
    expect(c.escolha).toEqual({ pecaId: 'o101', campo: 'de' });
  });

  it('executarAcaoDaSuperficie trata sel:, new: e close', () => {
    const p = projetoCom(peca('o1', 'caixa'));
    expect(executarAcaoDaSuperficie(p, 'sel:o1', fundo).projeto.sel).toBe('o1');
    expect(executarAcaoDaSuperficie(p, 'new:luz', fundo).projeto.objs).toHaveLength(2);
    expect(executarAcaoDaSuperficie(p, 'close', fundo).projeto).toBe(p);
  });
});

describe('ações do editor', () => {
  it('excluir limpa as referências e leva embora bomba, chuveiro e arco órfãos', () => {
    const p = projetoCom(
      peca('o1', 'tambor'), peca('o2', 'caixa'), peca('o3', 'cano', { de: 'o1', para: 'o2' }),
      peca('o4', 'bomba', { em: 'o1' }), peca('o5', 'arco', { host: 'o2' }), peca('o6', 'chuveiro', { cano: 'o3' }), peca('o7', 'luz', { sobre: 'o2' }),
    );
    const r = excluirPeca(p, 'o1');
    expect(r.objs.map(o => o.id)).toEqual(['o2', 'o3', 'o5', 'o6', 'o7']);
    expect(get(r, 'o3').de).toBe('');
    const r2 = excluirPeca(p, 'o2');
    expect(r2.objs.map(o => o.id)).toEqual(['o1', 'o3', 'o4', 'o6', 'o7']);
    expect(get(r2, 'o7').sobre).toBe('');
    expect(r2.sel).toBe('o1');
    expect(excluirPeca(projetoCom(peca('o1', 'caixa')), 'o1').sel).toBeUndefined();
  });

  it('duplicar desloca 10 cm e acrescenta (cópia)', () => {
    const r = duplicarPeca(projetoCom(peca('o1', 'caixa', { x: 5, name: 'A' })), 'o1');
    expect(r.objs[1]).toMatchObject({ id: 'o101', name: 'A (cópia)', x: 15 });
    expect(r.sel).toBe('o101');
  });

  it('mover, subir, girar', () => {
    const p = projetoCom(peca('o1', 'caixa', { x: 5, y: 10, apoio: 'o9' }));
    expect(get(acaoDoEditor(p, 'o1', '-x').projeto, 'o1').x).toBe(0);
    expect(get(acaoDoEditor(p, 'o1', '+z').projeto, 'o1').z).toBe(5);
    const s = get(acaoDoEditor(p, 'o1', '+y').projeto, 'o1');
    expect(s).toMatchObject({ y: 15, apoio: '' });
    expect(get(acaoDoEditor(p, 'o1', 'rot').projeto, 'o1').rot).toBe(90);
    expect(get(acaoDoEditor(acaoDoEditor(p, 'o1', 'rot').projeto, 'o1', 'rot').projeto, 'o1').rot).toBe(0);
    expect(acaoDoEditor(p, 'o1', 'zzz').projeto).toBe(p);
    expect(acaoDoEditor(p, 'nada', 'rot').projeto).toBe(p);
  });

  it('níveis acima e abaixo trocam o andar da peça de apoio', () => {
    const p = projetoCom(peca('o1', 'estante', { x: 0, z: 0 }), peca('o2', 'caixa', { x: 0, z: 0, apoio: 'o1', apoioN: 1 }));
    expect(get(acaoDoEditor(p, 'o2', 'lv+').projeto, 'o2').apoioN).toBe(2);
    expect(get(acaoDoEditor(p, 'o2', 'lv-').projeto, 'o2').apoioN).toBe(0);
    expect(get(acaoDoEditor(p, 'o2', 'lv-').projeto, 'o2').y).toBeLessThan(get(p, 'o2').y + 1000);
  });

  it('ligar um cano e tocar nas pontas pedem escolha', () => {
    const p = projetoCom(peca('o1', 'caixa', { name: 'Canteiro' }), peca('o2', 'cano', { de: 'o1', para: '' }));
    const a = acaoDoEditor(p, 'o1', 'pipe');
    expect(a.projeto.objs.at(-1)).toMatchObject({ type: 'cano', de: 'o1', name: 'Cano de Canteiro' });
    expect(a.escolha).toEqual({ pecaId: 'o101', campo: 'para' });
    expect(acaoDoEditor(p, 'o2', 'pick-de').escolha).toEqual({ pecaId: 'o2', campo: 'de' });
    expect(textoDaEscolha('de')).toContain('sai');
    expect(textoDaEscolha('para')).toContain('chega');
  });

  it('isopor: mover ao longo, subir, cobrir tudo e recortar', () => {
    const p = projetoCom(peca('o1', 'janela', { pos: 100, L: 100, y: 100, H: 100 }), peca('o2', 'isopor', { L: 300, H: 260, pos: 0, y: 0, name: 'Placa' }));
    expect(get(acaoDoEditor(p, 'o2', '+x').projeto, 'o2').pos).toBe(5);
    expect(get(acaoDoEditor(p, 'o2', '-x').projeto, 'o2').pos).toBe(0);
    expect(get(acaoDoEditor(p, 'o2', '+y').projeto, 'o2').y).toBe(5);
    expect(get(acaoDoEditor(p, 'o2', 'rot').projeto, 'o2').rot).toBe(90);
    const c = acaoDoEditor(p, 'o2', 'isocut').projeto;
    expect(c.objs.some(o => o.id === 'o2')).toBe(false);
    const f = acaoDoEditor(p, 'o2', 'full').projeto;
    expect(f.objs.filter(o => o.type === 'isopor').length).toBeGreaterThan(10);
  });
});

describe('alterarCampo', () => {
  it('números viram número, com mínimo 1 nos tamanhos e 0 nos pés', () => {
    const p = projetoCom(peca('o1', 'caixa'));
    expect(get(alterarCampo(p, 'o1', 'L', '200', 'number'), 'o1').L).toBe(200);
    expect(get(alterarCampo(p, 'o1', 'L', '', 'number'), 'o1').L).toBe(1);
    expect(get(alterarCampo(p, 'o1', 'pes', '-3', 'number'), 'o1').pes).toBe(0);
    expect(get(alterarCampo(p, 'o1', 'name', 'Horta', 'texto'), 'o1').name).toBe('Horta');
    expect(get(alterarCampo(p, 'o1', 'st', '3', 'texto'), 'o1').st).toBe('3');
    expect(alterarCampo(p, 'nada', 'L', '1', 'number')).toBe(p);
  });

  it('caixa de seleção; dobradiças ligam com 2; prateleiras de 0 a 3', () => {
    const p = projetoCom(peca('o1', 'bancada'));
    const r = get(alterarCampo(p, 'o1', 'dob', true, 'checkbox'), 'o1');
    expect(r).toMatchObject({ dob: true, hq: 2 });
    expect(get(alterarCampo(p, 'o1', 'nprat', '9', 'number'), 'o1').nprat).toBe(3);
  });

  it('campo automático (numo) aceita vazio', () => {
    const p = projetoCom(peca('o1', 'cano', { ry: 50 }));
    expect(get(alterarCampo(p, 'o1', 'ry', '', 'number'), 'o1').ry).toBe('');
    expect(get(alterarCampo(p, 'o1', 'ry', '70', 'number'), 'o1').ry).toBe(70);
  });

  it('medida de aquário volta para tamanho personalizado; mudar a altura solta o apoio', () => {
    const p = projetoCom(peca('o1', 'aquario', { vol: 50, apoio: 'o2' }), peca('o2', 'bancada'));
    expect(get(alterarCampo(p, 'o1', 'L', '70', 'number'), 'o1').vol).toBe('');
    expect(get(alterarCampo(p, 'o1', 'y', '20', 'number'), 'o1').apoio).toBe('');
  });

  it('apoio: vai para o centro da peça de baixo e na altura do nível; vazio volta ao chão', () => {
    const p = projetoCom(peca('o1', 'caixa', { x: 0, z: 0 }), peca('o2', 'bancada', { x: 20, z: 20, L: 120, W: 50, H: 90, nprat: 0 }));
    const r = get(alterarCampo(p, 'o1', 'apoio', 'o2:0', 'texto'), 'o1');
    expect(r).toMatchObject({ apoio: 'o2', apoioN: 0, x: 5, z: 25 });
    expect(r.y).toBeGreaterThan(0);
    const c = get(alterarCampo(alterarCampo(p, 'o1', 'apoio', 'o2:0', 'texto'), 'o1', 'apoio', '', 'texto'), 'o1');
    expect(c).toMatchObject({ apoio: '', y: 0 });
  });

  it('trocar o recipiente da bomba sobe a vazão para a mínima', () => {
    const p = projetoCom(peca('o1', 'tambor', { vol: 200 }), peca('o2', 'tambor', { vol: 20 }), peca('o3', 'bomba', { em: 'o2', vz: 300 }));
    expect(get(alterarCampo(p, 'o3', 'em', 'o1', 'texto'), 'o3').vz).toBe(300);
    const g = projetoCom(peca('o1', 'tambor', { vol: 500 }), peca('o3', 'bomba', { em: '', vz: 300 }));
    expect(get(alterarCampo(g, 'o3', 'em', 'o1', 'texto'), 'o3').vz).toBe(500);
  });

  it('tamanho pronto, status, patch e config', () => {
    const p = projetoCom(peca('o1', 'tambor'), peca('o2', 'caixa'));
    expect(get(alterarTamanho(p, 'o1', '0'), 'o1')).toMatchObject({ vol: 20, D: 28, A: 38 });
    expect(get(alterarTamanho(p, 'o1', ''), 'o1').vol).toBe('');
    expect(alterarTamanho(p, 'o2', '0')).toBe(p);
    expect(get(alterarStatus(p, 'o1', '4'), 'o1').st).toBe(4);
    expect(alterarStatus(p, 'x', 4)).toBe(p);
    expect(get(aplicarPatch(p, 'o2', { x: 40, apoio: '' }), 'o2')).toMatchObject({ x: 40, apoio: '' });
    expect(aplicarPatch(p, 'x', {})).toBe(p);
    expect(alterarConfig(p, 'rw', '400').cfg.rw).toBe(400);
    expect(alterarConfig(p, 'rw', '0').cfg.rw).toBe(0.1);
    expect(alterarConfig(p, 'kerf', '0').cfg.kerf).toBe(0);
    expect(alterarConfig(p, 'rw', 'abc')).toBe(p);
    expect(alterarConfig(p, 'rw', '-4')).toBe(p);
    expect(mudaOComodo('rh')).toBe(true);
    expect(mudaOComodo('th')).toBe(false);
  });

  it('escolher ponta recusa a mesma peça nas duas pontas', () => {
    const p = projetoCom(peca('o1', 'caixa'), peca('o2', 'tambor'), peca('o3', 'cano', { de: 'o1', para: '' }));
    expect(escolherPonta(p, 'o3', 'para', 'o1').aviso).toBe('Escolha uma peça diferente da outra ponta');
    const r = escolherPonta(p, 'o3', 'para', 'o2');
    expect(get(r.projeto, 'o3').para).toBe('o2');
    expect(r.projeto.sel).toBe('o3');
    expect(escolherPonta(p, 'x', 'de', 'o1').projeto).toBe(p);
    expect(elegiveisDaEscolha(p)).toEqual(['o1', 'o2']);
  });
});

describe('isopor em tudo e kit de aquaponia', () => {
  it('cobre as três paredes e conta as placas já existentes', () => {
    const r = isoporNasTresParedes(projetoCom());
    expect(placasNasParedes(r)).toBe(r.objs.length);
    expect(r.objs.some(o => o.parede === 'esq')).toBe(true);
    expect(r.objs.some(o => o.parede === 'dir')).toBe(true);
    expect(isoporNasTresParedes(r).objs).toHaveLength(r.objs.length);
  });

  it('kit cria tanque, decantador, filtro, sump, quatro canos e a bomba', () => {
    const r = kitDeAquaponia(projetoCom());
    expect(r.objs.map(o => o.type)).toEqual(['caixad', 'tambor', 'tambor', 'tambor', 'cano', 'cano', 'cano', 'cano', 'bomba']);
    expect(r.objs[0]).toMatchObject({ name: 'Tanque dos peixes', vol: 310, x: 10, z: 20, y: 40 });
    expect(r.objs[1]).toMatchObject({ name: 'Decantador', func: 'decant', vol: 200, x: 123 });
    expect(r.objs[2]).toMatchObject({ name: 'Filtro biológico', vol: 100, x: 123 + 58 + 10 });
    expect(r.objs[3]).toMatchObject({ name: 'Sump', vol: 60 });
    expect(r.objs[7]).toMatchObject({ name: 'Retorno ao tanque', dm: 25, saida: 'fundo' });
    expect(r.objs[8]).toMatchObject({ name: 'Bomba do sump', vz: 800 });
    expect(r.sel).toBe(r.objs[0].id);
  });

  it('kit usa o aquário ou a caixa d\'água selecionada', () => {
    const p = projetoCom(peca('o1', 'aquario', { x: 0, z: 5 }));
    const r = kitDeAquaponia(p, 'o1');
    expect(r.objs).toHaveLength(9);
    expect(r.sel).toBe('o1');
  });
});

describe('cotação', () => {
  it('alterna a peça, cota só uma e escolhe o modo', () => {
    const p = projetoCom(peca('o1', 'caixa'), peca('o2', 'tambor'));
    expect(alternarNaCotacao(p, 'o1').quotes).toMatchObject({ mode: 'custom', ids: ['o2'] });
    expect(alternarNaCotacao(p, 'o1', true).quotes.ids).toEqual(['o1']);
    const c = alternarNaCotacao(alternarNaCotacao(p, 'o1'), 'o1');
    expect(c.quotes.ids).toEqual(['o2', 'o1']);
    expect(escolherModoDaCotacao(p, 'none').quotes).toMatchObject({ mode: 'custom', ids: [] });
    expect(escolherModoDaCotacao(p, 'st1').quotes.mode).toBe('st1');
  });
});

describe('menu de contexto da superfície', () => {
  it('piso: dez peças, isopor e itens do teto', () => {
    const m = opcoesDoMenuDaSuperficie(projetoCom(), { kind: 'piso', p: [0, 0, 0] });
    expect(m.titulo).toBe('Piso: colocar aqui');
    const rot = m.itens.filter(i => i.tipo === 'item').map(i => i.rotulo);
    expect(rot.slice(0, 10)).toEqual(['Canteiro', 'Vaso', 'Bancada', 'Estante', 'Aquário', 'Tanque de cimento', 'Sementeira (filtro)', 'Caixa d\'água', 'Tambor', 'Jardim vertical']);
    expect(rot).toContain('Isopor no teto inteiro');
    expect(m.itens.some(i => i.tipo === 'titulo' && i.rotulo === 'No teto, acima daqui')).toBe(true);
  });

  it('parede: jardim some na direita; edição da placa tocada e recorte só quando cabem', () => {
    const p = projetoCom(peca('o1', 'isopor', { parede: 'fundo', L: 100, H: 100 }), peca('o2', 'janela', { parede: 'fundo', pos: 10 }));
    const f = opcoesDoMenuDaSuperficie(p, { kind: 'parede', wall: 'fundo', p: [1, 1, 0], iso: 'o1' });
    const rf = f.itens.map(i => i.rotulo);
    expect(f.titulo).toBe('Parede do fundo: colocar aqui');
    expect(rf).toContain('Editar a placa de isopor tocada');
    expect(rf).toContain('Jardim vertical');
    expect(rf).toContain('Recortar o isopor em volta das peças');
    const d = opcoesDoMenuDaSuperficie(projetoCom(), { kind: 'parede', wall: 'dir', p: [1, 1, 0] });
    expect(d.itens.map(i => i.rotulo)).not.toContain('Jardim vertical');
    expect(d.itens.map(i => i.rotulo)).not.toContain('Recortar o isopor em volta das peças');
  });

  it('confirmação de isopor tem texto no singular e no plural', () => {
    const um = projetoCom(peca('o1', 'isopor', { parede: 'chao' }));
    const m = opcoesDoMenuDaSuperficie(um, { kind: 'piso', p: [0, 0, 0] }, 'conf');
    expect(m).toMatchObject({ titulo: 'Piso', dica: 'Já tem 1 placa de isopor aqui. Quer apagar ela e cobrir tudo com placas novas?' });
    expect(m.itens[0]).toMatchObject({ acao: 'new:isofull!', perigo: true });
    const dois = projetoCom(peca('o1', 'isopor', { parede: 'teto' }), peca('o2', 'isopor', { parede: 'teto' }));
    const t = opcoesDoMenuDaSuperficie(dois, { kind: 'parede', wall: 'esq', p: [0, 0, 0] }, 'confteto');
    expect(t.titulo).toBe('Teto');
    expect(t.dica).toContain('tem 2 placas');
    expect(t.itens[0].acao).toBe('new:isotetofull!');
    const pa = opcoesDoMenuDaSuperficie(dois, { kind: 'parede', wall: 'esq', p: [0, 0, 0] }, 'conf');
    expect(pa.titulo).toBe('Parede da esquerda');
  });
});

describe('menu de contexto da peça', () => {
  const projeto = () => projetoCom(peca('o1', 'caixa', { name: 'Canteiro' }), peca('o2', 'tambor', { vol: 200 }));

  it('canteiro: colocar aqui, interruptores, cotação, duplicar e excluir', () => {
    const m = opcoesDoMenuDaPeca(projeto(), 'o1')!;
    expect(m.titulo).toBe('Canteiro');
    expect(m.itens[0]).toMatchObject({ rotulo: 'Status', direita: 'Cotando', submenu: true });
    const rot = m.itens.filter(i => i.tipo === 'item').map(i => i.rotulo);
    expect(rot).toEqual(['Status', 'Colocar aqui', 'Fundo de madeira', 'Sarrafos nos cantos', 'Tampa', 'Andares de bancada', 'Plantas no desenho', 'Frutífera', 'Transformar em vaso', 'Rodízios', 'Dobradiças', 'Ligar um cano daqui', 'Girar',
      'Cotação', 'Duplicar', 'Excluir']);
    expect(m.itens.find(i => i.rotulo === 'Cotação')).toMatchObject({ acao: 'sub:cot', direita: 'Na cotação', submenu: true });
    // submenu "Cotação ›" (Hortiva): as três ações e o Voltar
    const cot = opcoesDoMenuDaPeca(projeto(), 'o1', 'cot')!;
    expect(cot.titulo).toBe('Cotação: Canteiro');
    expect(cot.itens.filter(i => i.tipo === 'item').map(i => i.acao)).toEqual(['q', 'q1', 'qa', 'back']);
    expect(cot.itens[0].rotulo).toBe('Tirar da cotação');
    const fora = executarAcaoDoMenuDaPeca(projeto(), 'o1', 'q1').projeto;
    expect(opcoesDoMenuDaPeca(fora, 'o2', 'cot')!.itens[0].rotulo).toBe('Incluir na cotação');
    expect(opcoesDoMenuDaPeca(fora, 'o2')!.itens.find(i => i.acao === 'sub:cot')?.direita).toBe('Fora');
    expect(m.itens.find(i => i.rotulo === 'Fundo de madeira')).toMatchObject({ acao: 'tog:fundo', direita: 'Sim' });
    expect(m.itens.find(i => i.rotulo === 'Excluir')?.perigo).toBe(true);
    expect(m.itens.find(i => i.rotulo === 'Rodízios')?.direita).toBeUndefined();
  });

  it('submenus: status, colocar aqui, tamanho e vazão da bomba', () => {
    const p = projetoCom(peca('o1', 'tambor', { vol: 500 }), peca('o2', 'bomba', { em: 'o1', vz: 300 }), peca('o3', 'caixa'));
    const st = opcoesDoMenuDaPeca(p, 'o1', 'st')!;
    expect(st.titulo).toBe('Status de Tambor');
    // agrupado por etapa, sem número
    expect(st.itens[0]).toMatchObject({ tipo: 'titulo', rotulo: 'Compra' });
    expect(st.itens[1]).toMatchObject({ rotulo: 'Cotando', acao: 'st:1', marcado: true });
    expect(st.itens.filter(i => i.tipo === 'titulo').map(i => i.rotulo)).toEqual(['Compra', 'Montagem', 'Uso']);
    expect(st.itens.filter(i => i.acao?.startsWith('st:'))).toHaveLength(8);
    expect(st.itens.at(-1)?.acao).toBe('back');
    const put = opcoesDoMenuDaPeca(p, 'o3', 'put')!;
    expect(put.itens.map(i => i.rotulo).slice(0, 3)).toEqual(['Vaso em cima', 'Luz em cima', 'Arco para trepadeira']);
    const pre = opcoesDoMenuDaPeca(p, 'o1', 'pre')!;
    expect(pre.itens.find(i => i.marcado)).toBeUndefined();
    const vz = opcoesDoMenuDaPeca(p, 'o2', 'vz')!;
    expect(vz.itens[0]).toMatchObject({ rotulo: '300 L/h, sobe 0,8 m (fraca)', desabilitado: true });
    expect(vz.itens[4]).toMatchObject({ marcado: false });
    const principal = opcoesDoMenuDaPeca(p, 'o1', 'inexistente')!;
    expect(principal.titulo).toBe('Tambor');
    expect(principal.itens.map(i => i.rotulo)).toContain('Tamanho');
    expect(opcoesDoMenuDaPeca(p, 'nada')).toBeNull();
  });

  it('bomba já colocada some do "Colocar aqui" do tambor', () => {
    const p = projetoCom(peca('o1', 'tambor', { vol: 200 }), peca('o2', 'bomba', { em: 'o1' }));
    const put = opcoesDoMenuDaPeca(p, 'o1', 'put')!;
    expect(put.itens.filter(i => i.tipo === 'item').map(i => i.rotulo)).toEqual(['Luz em cima', '‹ Voltar']);
    expect(put.itens.map(i => i.acao)).not.toContain('put:bomba');
  });

  it('cano, luz, chuveiro, timer, janela, suspenso, jardim, bancada, estante, arco e isopor têm as linhas do protótipo', () => {
    const p = projetoCom(
      peca('o1', 'tambor', { x: 10, z: 10 }), peca('o2', 'caixa', { x: 150, z: 10 }),
      peca('o3', 'cano', { de: 'o1', para: 'o2', ry: 40 }), peca('o4', 'luz'), peca('o5', 'chuveiro', { forma: 'furado', alt: 25 }),
      peca('o6', 'timer'), peca('o7', 'janela'), peca('o8', 'suspenso', { fix: 'parede' }), peca('o9', 'suspenso'), peca('o10', 'jardim'),
      peca('o11', 'bancada'), peca('o12', 'estante'), peca('o13', 'arco'), peca('o14', 'isopor'), peca('o15', 'isopor', { parede: 'teto' }),
      peca('o16', 'chuveiro', { forma: 'crivo', alt: 30 }),
    );
    const r = (id: string): (string | undefined)[] => opcoesDoMenuDaPeca(p, id)!.itens.filter(i => i.tipo === 'item').map(i => i.rotulo);
    expect(r('o3')).toEqual(expect.arrayContaining(['Tocar na saída no 3D', 'Saída', 'Diâmetro', 'Subir a passagem 10 cm', 'Descer a passagem 10 cm', 'Voltar ao traçado automático']));
    expect(r('o3')).not.toContain('Incluir na cotação');
    expect(r('o4')).toEqual(expect.arrayContaining(['Potência', 'Presa em']));
    expect(r('o5')).toEqual(expect.arrayContaining(['Tipo', 'Distância entre furos', 'Furo', 'Altura acima da peça']));
    expect(r('o16')).toContain('Tamanho do crivo');
    expect(r('o6')).toEqual(expect.arrayContaining(['Liga a cada', 'Fica ligado']));
    expect(r('o7')).toEqual(expect.arrayContaining(['Tipo', 'Grade', 'Qual parede']));
    expect(r('o8')).toContain('Qual parede');
    expect(r('o9')).toContain('Corda até o teto');
    expect(r('o10')).toEqual(expect.arrayContaining(['Tipo', 'Níveis']));
    expect(r('o11')).toContain('Prateleiras embaixo');
    expect(r('o12')).toContain('Andares');
    expect(r('o13')).toEqual(expect.arrayContaining(['Material', 'Sentido']));
    expect(r('o14')).toEqual(expect.arrayContaining(['Onde', 'Espessura', 'Recortar em volta das peças', 'Cobrir a parede toda']));
    expect(r('o15')).not.toContain('Recortar em volta das peças');
    expect(opcoesDoMenuDaPeca(p, 'o5', 'alt')!.itens.some(i => i.marcado)).toBe(false);
    expect(opcoesDoMenuDaPeca(p, 'o5')!.itens.find(i => i.rotulo === 'Altura acima da peça')?.direita).toBe('25 cm');
  });

  it('níveis só aparecem quando a peça de baixo tem vários', () => {
    const p = projetoCom(peca('o1', 'estante'), peca('o2', 'caixa', { apoio: 'o1', apoioN: 0 }));
    expect(opcoesDoMenuDaPeca(p, 'o2')!.itens.map(i => i.rotulo)).toEqual(expect.arrayContaining(['Nível acima', 'Nível abaixo']));
  });

  it('executar: status, interruptor, vazão, tamanho pronto, passagem do cano e traçado automático', () => {
    const p = projetoCom(
      peca('o1', 'caixa', { dob: false }), peca('o2', 'tambor', { vol: 200 }), peca('o3', 'cano', { de: 'o2', para: 'o1', ry: 50, ax: 3 }),
      peca('o4', 'bomba', { em: 'o2', vz: 500 }), peca('o5', 'suspenso', { fix: 'teto' }), peca('o6', 'luz'),
    );
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'st:5').projeto, 'o1').st).toBe(5);
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'tog:dob').projeto, 'o1')).toMatchObject({ dob: true, hq: 2 });
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'tog:tampa').projeto, 'o1').tampa).toBe(true);
    expect(get(executarAcaoDoMenuDaPeca(p, 'o4', 'set:vz:800').projeto, 'o4').vz).toBe(800);
    expect(get(executarAcaoDoMenuDaPeca(p, 'o2', 'pre:0').projeto, 'o2')).toMatchObject({ vol: 20, D: 28 });
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'set:L:200').projeto, 'o1').L).toBe(200);
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'set:rot:90').projeto, 'o1').rot).toBe(90);
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'set:rod:pvc75').projeto, 'o1').rod).toBe('pvc75');
    expect(get(executarAcaoDoMenuDaPeca(p, 'o5', 'set:fix:parede').projeto, 'o5')).toMatchObject({ fix: 'parede', parede: 'fundo' });
    expect(get(executarAcaoDoMenuDaPeca(p, 'o3', 'rauto').projeto, 'o3').ry).toBeUndefined();
    expect(get(executarAcaoDoMenuDaPeca(p, 'o3', 'rauto').projeto, 'o3').ax).toBeUndefined();
    const sobe = get(executarAcaoDoMenuDaPeca(p, 'o3', 'ry:10').projeto, 'o3').ry;
    const desce = get(executarAcaoDoMenuDaPeca(p, 'o3', 'ry:-10').projeto, 'o3').ry;
    expect(sobe - desce).toBe(20);
    expect(get(executarAcaoDoMenuDaPeca(p, 'o1', 'pre:0').projeto, 'o1')).toEqual(get(p, 'o1'));
  });

  it('executar: m:, add:, put:, cotação e peça inexistente', () => {
    const p = projetoCom(peca('o1', 'caixa'), peca('o2', 'tambor', { vol: 200 }));
    expect(executarAcaoDoMenuDaPeca(p, 'o1', 'm:dup').projeto.objs).toHaveLength(3);
    expect(executarAcaoDoMenuDaPeca(p, 'o1', 'm:del').projeto.objs).toHaveLength(1);
    expect(executarAcaoDoMenuDaPeca(p, 'o2', 'add:bomba').projeto.objs.at(-1)).toMatchObject({ type: 'bomba', em: 'o2' });
    expect(executarAcaoDoMenuDaPeca(p, 'o1', 'put:luz').projeto.objs.at(-1)).toMatchObject({ type: 'luz', sobre: 'o1' });
    expect(executarAcaoDoMenuDaPeca(p, 'o1', 'q').projeto.quotes.ids).toEqual(['o2']);
    expect(executarAcaoDoMenuDaPeca(p, 'o1', 'q1').projeto.quotes.ids).toEqual(['o1']);
    expect(executarAcaoDoMenuDaPeca(p, 'o1', 'qa').projeto.quotes.mode).toBe('all');
    expect(executarAcaoDoMenuDaPeca(p, 'nada', 'q').projeto).toBe(p);
  });
});

describe('mover com passo (botões e setas do Hortiva)', () => {
  it('o passo vale para as peças e para o isopor; sem passo continua 5 cm', () => {
    const p = projetoCom(peca('t1', 'tambor', { x: 50, z: 50 }), peca('i1', 'isopor', { parede: 'fundo', pos: 20, y: 10 }));
    expect(get(acaoDoEditor(p, 't1', '+x', 1).projeto, 't1').x).toBe(51);
    expect(get(acaoDoEditor(p, 't1', '-z', 25).projeto, 't1').z).toBe(25);
    expect(get(acaoDoEditor(p, 't1', '+x').projeto, 't1').x).toBe(55);
    expect(get(acaoDoEditor(p, 'i1', '+x', 10).projeto, 'i1').pos).toBe(30);
    expect(get(acaoDoEditor(p, 'i1', '-y', 25).projeto, 'i1').y).toBe(0);
  });

  it('quem anda pelas setas e quem gira', () => {
    expect(movivelPorPasso(peca('a', 'tambor') as any)).toBe(true);
    expect(movivelPorPasso(peca('a', 'isopor') as any)).toBe(true);
    expect(movivelPorPasso(peca('a', 'luz') as any)).toBe(true);
    expect(movivelPorPasso(peca('a', 'luz', { fix: 'parede' }) as any)).toBe(false);
    expect(movivelPorPasso(peca('a', 'luz', { sobre: 'c1' }) as any)).toBe(false);
    expect(movivelPorPasso(peca('a', 'cano') as any)).toBe(false);
    expect(giravel(peca('a', 'bancada') as any)).toBe(true);
    expect(giravel(peca('a', 'luz') as any)).toBe(false);
    // Sem efeito, sem botão: vaso e jardim preso na parede.
    for (const [t, extra, gira] of [['vaso', {}, false], ['vaso', { formato: 'pet' }, false], ['vaso', { formato: 'quadrado' }, false], ['jardim', {}, false], ['jardim', { tipo: 'pet' }, true]] as const) {
      const p = projetoCom(peca('a', t, extra)), girado = acaoDoEditor(p, 'a', 'rot').projeto;
      expect([t, extra, giravel(p.objs[0]), get(girado, 'a').rot]).toEqual([t, extra, gira, gira ? 90 : 0]);
      expect(JSON.stringify(opcoesDoMenuDaPeca(p, 'a')).includes('m:rot')).toBe(gira);
    }
  });

  it('peça redonda gira pelos quatro lados; as outras voltam a 0° depois de 90°', () => {
    for (const t of ['tambor', 'caixad', 'aquario', 'tanque', 'caixa'] as const) {
      let p = projetoCom(peca('a', t));
      const voltas = Array.from({ length: 4 }, () => { p = acaoDoEditor(p, 'a', 'rot').projeto; return get(p, 'a').rot; });
      expect([t, ...voltas]).toEqual([t, ...(t === 'tambor' || t === 'caixad' ? [90, 180, 270, 0] : [90, 0, 90, 0])]);
      expect(FIELDS[t].find(f => f[0] === 'rot')![3]).toHaveLength(t === 'tambor' || t === 'caixad' ? 4 : 2);
    }
  });
});
