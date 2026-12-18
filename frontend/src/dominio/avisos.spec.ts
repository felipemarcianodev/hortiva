import { peca, projetoCom } from './auxiliar';
import { calcular } from './calcular';
import { pumpOf, vol } from './calculos';
import { route } from './canos';
import { fmt } from './util';
import { validar } from './calcular';
import { peso } from './calculos';

const textos = (p: ReturnType<typeof projetoCom>) => validar(p).map(a => a.texto);
const ex = (...extra: Array<Record<string, unknown>>) => [
  peca('o1', 'tambor', { name: 'Tambor', x: 200, z: 20 }),
  peca('o2', 'jardim', { name: 'Jardim', x: 235, z: 0, y: 100, H: 140, n: 5 }),
  ...extra,
];

describe('avisos de canos', () => {
  it('avisa quando o cano não tem saída ou chegada', () => {
    const p = projetoCom(peca('o1', 'cano', { name: 'Cano solto' }));
    expect(validar(p)).toEqual([{ pecaId: 'o1', nivel: 'aviso', texto: 'Cano solto: escolha de onde sai e onde chega.' }]);
  });

  it('avisa quando a água sobe sem bomba', () => {
    const p = projetoCom(...ex(peca('o3', 'cano', { name: 'Subida', de: 'o1', para: 'o2', dm: 20 })));
    expect(textos(p)).toContain('Subida: a água precisa subir nesse caminho, então adicione uma bomba submersível dentro de Tambor.');
  });

  it('avisa quando a bomba não vence a altura', () => {
    const p = projetoCom(...ex(peca('o3', 'cano', { name: 'Subida', de: 'o1', para: 'o2', dm: 20 }), peca('o4', 'bomba', { em: 'o1', vz: 300 })));
    const rota = route(calcular(p).projeto, calcular(p).projeto.objs.find(o => o.id === 'o3')!)!;
    const need = rota.lift + 0.3;
    expect(rota.needPump).toBe(true);
    expect(textos(p)).toContain(`Subida: a bomba de 300 L/h sobe até ${fmt(0.8)} m, mas precisa vencer uns ${fmt(need)} m. Escolha uma mais forte.`);
  });

  it('não avisa quando a bomba é forte o bastante', () => {
    const p = projetoCom(...ex(peca('o3', 'cano', { name: 'Subida', de: 'o1', para: 'o2', dm: 20 }), peca('o4', 'bomba', { em: 'o1', vz: 3000 })));
    expect(textos(p).filter(t => t.includes('Subida'))).toEqual([]);
  });
});

describe('avisos de bomba', () => {
  it('avisa quando a vazão é pequena para o recipiente', () => {
    const p = projetoCom(peca('o1', 'tambor', { name: 'Tambor', x: 100, z: 50 }), peca('o2', 'bomba', { name: 'Bomba', em: 'o1', vz: 100 }));
    const minimo = Math.ceil(vol(p.objs[0]));
    expect(minimo).toBe(200);
    expect(textos(p)).toContain('Bomba: a vazão é pequena para Tambor, o mínimo é 200 L/h.');
  });

  it('avisa quando a bomba não está em recipiente', () => {
    const p = projetoCom(peca('o1', 'bomba', { name: 'Bomba' }));
    expect(textos(p)).toEqual(['Bomba: escolha em qual recipiente ela fica.']);
  });

  it('usa a primeira bomba da tabela quando a vazão não existe', () => {
    expect(pumpOf(123)).toEqual([300, 0.8, 5]);
  });
});

describe('avisos de rodízio', () => {
  it('avisa quando o rodízio comum não aguenta', () => {
    const p = projetoCom(peca('o1', 'tambor', { name: 'Tambor', x: 100, z: 50, rod: 'gel50', nrod: 4 }));
    const kg = peso(p, p.objs[0]);
    const por = kg / 3;
    expect(por).toBeGreaterThan(40);
    expect(textos(p)).toContain(`Tambor: cheio pesa uns ${fmt(kg, 0)} kg, então cada rodízio precisa aguentar ${fmt(por, 0)} kg (contando que um fica meio no ar), e o escolhido aguenta 40 kg.`);
  });

  it('avisa quando o carrinho não aguenta', () => {
    const p = projetoCom(peca('o1', 'tambor', { name: 'Tambor', x: 100, z: 50, rod: 'tart', vol: 1000, D: 80, A: 100 }));
    const kg = peso(p, p.objs[0]);
    expect(kg).toBeGreaterThan(300);
    expect(textos(p)).toContain(`Tambor: cheio pesa uns ${fmt(kg, 0)} kg e o carrinho aguenta 300 kg.`);
  });

  it('não avisa quando o rodízio aguenta', () => {
    const p = projetoCom(peca('o1', 'caixa', { name: 'Canteiro', x: 10, z: 10, rod: 'ind50', pes: 0 }));
    expect(textos(p)).toEqual([]);
  });
});

describe('avisos de posição', () => {
  it('avisa quando a peça passa dos limites do cômodo', () => {
    const p = projetoCom(peca('o1', 'caixa', { name: 'Canteiro', x: 250, z: 10 }));
    expect(validar(p)).toEqual([{ pecaId: 'o1', nivel: 'aviso', texto: 'Canteiro passa dos limites do cômodo.' }]);
  });

  it('avisa quando a peça não cabe no vão do andar', () => {
    const p = projetoCom(
      peca('o1', 'estante', { name: 'Estante', x: 10, z: 10 }),
      peca('o2', 'caixa', { name: 'Canteiro', H: 100, L: 60, apoio: 'o1', apoioN: 0 }),
    );
    expect(textos(p)).toContain('Canteiro não cabe no andar 1 de Estante: o vão é de 64 cm e a peça tem 105 cm.');
  });
});

describe('avisos de arco', () => {
  it('avisa quando o arco não está preso em canteiro ou bancada', () => {
    const p = projetoCom(peca('o1', 'arco', { name: 'Arco' }));
    expect(textos(p)).toEqual(['Arco: escolha o canteiro ou a bancada onde ele fica preso.']);
  });

  it('avisa quando o arco passa do teto', () => {
    const p = projetoCom(peca('o1', 'caixa', { name: 'Canteiro', x: 10, z: 10 }), peca('o2', 'arco', { name: 'Arco', host: 'o1', alt: 250 }));
    expect(textos(p)).toEqual(['Arco passa do teto.']);
  });
});

describe('avisos de chuveiro e timer', () => {
  it('avisa quando o chuveiro não tem cano', () => {
    expect(textos(projetoCom(peca('o1', 'chuveiro', { name: 'Chuveiro' })))).toEqual(['Chuveiro: escolha o cano em que ele fica.']);
  });

  it('avisa quando o timer não tem cano', () => {
    expect(textos(projetoCom(peca('o1', 'timer', { name: 'Timer' })))).toEqual(['Timer: escolha o cano em que ele fica ligado.']);
  });

  it('avisa quando o timer nunca desliga', () => {
    const p = projetoCom(...ex(peca('o3', 'cano', { name: 'Retorno', de: 'o2', para: 'o1' }), peca('o4', 'timer', { name: 'Timer', cano: 'o3', cada: 5, dura: 10 })));
    expect(textos(p)).toContain('Timer: o tempo ligado precisa ser menor que o intervalo, senão ele nunca desliga.');
  });
});

describe('avisos de emenda', () => {
  it('avisa quando a tábua é maior que a barra, sem peça associada', () => {
    const p = projetoCom(peca('o1', 'caixa', { name: 'Canteiro', L: 400, x: 0, z: 10, pes: 0 }));
    const avisos = validar(p);
    expect(avisos.filter(a => a.pecaId === null).map(a => a.texto)).toContain('Canteiro: Fundo de 400 cm é maior que o comprimento da tábua e precisa de emenda.');
  });

  it('avisa quando o caibro é maior que a barra', () => {
    const p = projetoCom(peca('o1', 'bancada', { name: 'Bancada', L: 350, x: 0, z: 0 }));
    expect(textos(p)).toContain('Bancada: Travessa de 340 cm é maior que o comprimento do caibro e precisa de emenda.');
  });
});
