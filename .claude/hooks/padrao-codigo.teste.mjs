import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comparar, extrairMetodos, verificar } from './padrao-codigo.mjs';

const regras = (texto, linguagem = 'cs', excecoes) => verificar(texto, linguagem, excecoes).map((a) => `${a.regra}:${a.nome}`);
const classe = (corpo) => `public class ProjetoService\n{\n${corpo}\n}\n`;
const metodo = (nome, linhas) => `    public void ${nome}()\n    {\n${'        Rodar();\n'.repeat(linhas - 3)}    }`;

test('50 linhas passam e 51 não', () => {
  assert.deepEqual(regras(classe(metodo('Salvar', 50))), []);
  assert.deepEqual(regras(classe(metodo('Salvar', 51))), ['tamanho:Salvar']);
});

test('nome: infinitivo, sem preposição, com Async e verbo de plataforma', () => {
  const nomes = (nome) => regras(classe(`    public async Task<Resultado<int>> ${nome}(Guid id, CancellationToken ct = default) =>\n        await Rodar(id);`));
  assert.deepEqual(nomes('ObterItemAsync'), []);
  assert.deepEqual(nomes('ObterPorIdAsync'), ['preposicao:ObterPorIdAsync']);
  assert.deepEqual(nomes('Agora'), ['infinitivo:Agora']);
  assert.deepEqual(nomes('DoLembrete'), ['infinitivo:DoLembrete']);
  assert.deepEqual(nomes('AddInfraData'), []);
  assert.deepEqual(nomes('RevokeAccessAsync'), []);
});

test('construtor, override, chamada, exceção e declaração de record ficam de fora', () => {
  assert.deepEqual(regras(classe('    public ProjetoService(int a) { }\n    public override string Resumo() => "x";\n    void Rodar()\n    {\n        return Agora(1);\n        await Coisa(2);\n        var x = new Mapa(3);\n    }')), []);
  assert.deepEqual(regras('public sealed record PrecoInformado(string Chave);\n'), []);
  assert.deepEqual(regras(classe('    static int Falha(int a) => a;'), 'cs', new Set(['Falha'])), []);
});

test('método de interface é cobrado', () => {
  assert.deepEqual(regras('public interface IRepositorio\n{\n    Task<Item?> UltimoItemAsync(Guid id);\n    void Remover(Item item);\n}\n'), ['infinitivo:UltimoItemAsync']);
});

test('chave dentro de texto, comentário e texto cru não confunde o tamanho', () => {
  const corpo = '    void Montar()\n    {\n        var a = "}"; // }\n        var b = $"""\n            <p>{a} } </p>\n            """;\n        /* } */\n    }';
  assert.equal(extrairMetodos(classe(corpo), 'cs')[0].linhas, 8);
});

test('record: só leitura vira aviso; entidade, serviço e exceção não', () => {
  assert.deepEqual(regras('public class PrecoDto\n{\n    public int A { get; init; }\n    public int B { get; }\n}\n'), ['record:PrecoDto']);
  assert.deepEqual(regras('public class Preco\n{\n    public int A { get; private set; }\n}\n'), []);
  assert.deepEqual(regras('public class Tela\n{\n    public int A { get; }\n    public void Abrir() { }\n}\n'), []);
  assert.deepEqual(regras('public class FalhaException : Exception\n{\n    public int A { get; }\n}\n'), []);
});

test('TypeScript: função, método, seta, modelo e regex', () => {
  const ts = "export function passosDaPeca(a: string): { b: number }[] {\n  return `${a ? `}` : '}'}`.split(/[}/]/);\n}\nexport const calcularTotal = (x: number): number => x;\nclass A {\n  ngOnInit(): void {\n    chamar(1);\n  }\n  private salvarTudo<T>(x: T) {\n    if (x) { return; }\n  }\n}\nexport const authGuard = () => true;\n";
  assert.deepEqual(extrairMetodos(ts, 'ts').map((m) => [m.nome, m.linhas]), [['passosDaPeca', 3], ['ngOnInit', 3], ['salvarTudo', 3], ['calcularTotal', 1], ['authGuard', 1]]);
  assert.deepEqual(regras(ts, 'ts'), ['infinitivo:passosDaPeca', 'preposicao:passosDaPeca']);
});

test('comparação: novo, tocado, crescido e intocado', () => {
  const antes = verificar(classe(`${metodo('Grande', 60)}\n    void Agora() { A(); }\n    void Ontem() { }`), 'cs');
  const { novos, tocados } = comparar(verificar(classe(`${metodo('Grande', 61)}\n    void Agora() { B(); }\n    void Ontem() { }\n    void Hoje() { }`), 'cs'), antes);
  assert.deepEqual(novos.map((a) => `${a.regra}:${a.nome}`), ['tamanho:Grande', 'infinitivo:Hoje']);
  assert.deepEqual(tocados.map((a) => a.nome), ['Grande', 'Agora']);
});
