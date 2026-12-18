import { peca, projetoCom } from './auxiliar';
import { place } from './posicionamento';

describe('place de peças de projetos antigos (sem parede)', () => {
  it('isopor antigo sem parede e sem rotação vira placa do fundo, na posição X', () => {
    const p = projetoCom(peca('o1', 'isopor', { x: 40, z: 15 }));
    const antigo = p.objs[0] as any;
    antigo.parede = '';
    place(p, antigo);
    expect(antigo).toMatchObject({ parede: 'fundo', pos: 40, pos2: 0, x: 40, z: 0, rot: 0 });
  });

  it('isopor antigo girado em 90 graus vira placa da parede da esquerda, na posição Z', () => {
    const p = projetoCom(peca('o1', 'isopor', { x: 0, z: 30, rot: 90 }));
    const antigo = p.objs[0] as any;
    antigo.parede = '';
    place(p, antigo);
    expect(antigo).toMatchObject({ parede: 'esq', pos: 30, x: 0, z: 30, rot: 90 });
  });

  it('jardim vertical sem parede é preso à parede do fundo, na posição X', () => {
    const p = projetoCom(peca('o1', 'jardim', { tipo: 'ripas', x: 120, y: 30 }));
    const j = p.objs[0] as any;
    j.parede = '';
    place(p, j);
    expect(j).toMatchObject({ parede: 'fundo', pos: 120, x: 120, z: 0, rot: 0 });
  });

  it('janela sem medidas usa 120 x 100 cm e fica rente à parede', () => {
    const p = projetoCom(peca('o1', 'janela', { parede: 'dir', pos: 50, L: '', H: '' }));
    const j = p.objs[0] as any;
    place(p, j);
    expect(j).toMatchObject({ W: 6, x: 294, z: 50, rot: 90 });
  });

  it('vaso suspenso de parede sem posição fica encostado no canto', () => {
    const p = projetoCom(peca('o1', 'suspenso', { fix: 'parede', parede: 'dir', pos: '', D: '', y: '' }));
    const s = p.objs[0] as any;
    place(p, s);
    expect(s).toMatchObject({ x: 300 - 25 - 3, z: 0, y: 0 });
  });
});
