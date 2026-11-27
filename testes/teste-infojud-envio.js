/*
 * teste-infojud-envio.js — o "Enviar" do e-CAC só é automático por escolha (1.10.0).
 *
 * Parecer da STI de 27/11/2026, item A1: a 1.9.9 incluía e ENVIAVA sozinha os pedidos
 * ao INFOJUD. O comportamento vem do InfoJOB (aprovado pela CSI, Solicitação 29898,
 * versão 2.2.4). Na 1.10.0 ele passa a ser OPCIONAL e vem DESLIGADO:
 *  1. Preferência "enviarAutomatico" no módulo INFOJUD, padrão { ativo: false };
 *  2. desligada: monta os pedidos e PARA — faixa pede à pessoa que confira e envie;
 *     o overlay sai para ela poder clicar;
 *  3. ligada: clica em "Enviar", como antes;
 *  4. o único `await clicarEnviar()` do registro fica atrás da Preferência.
 *
 * Reprova a 1.9.9 (não há a Preferência nem a guarda).
 *
 * Rodar: node teste-infojud-envio.js
 * Versão antiga: CRATOS_SRC=<pasta> node teste-infojud-envio.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const falhas = [];
const oks = [];
function checar(cond, desc) { (cond ? oks : falhas).push(desc); }

const fonte = fs.readFileSync(path.join(SRC, "conteudo", "ecac-infojud.js"), "utf8");
const modulo = fs.readFileSync(path.join(SRC, "modulos", "infojud.js"), "utf8");

/* ── 1. a Preferência, desligada de fábrica ─────────────────────────────── */
{
  const ctx = { console: { log() {}, warn() {} }, Registro: { adicionar() {} } };
  vm.createContext(ctx);
  vm.runInContext(modulo + "\nglobalThis.__M = ModuloInfojud;", ctx);
  const esp = ctx.__M.config.enviarAutomatico;
  checar(esp && esp.tipo === "toggle" && esp.padrao && esp.padrao.ativo === false,
    "⛔ Preferência \"Enviar os pedidos automaticamente\" existe e vem DESLIGADA de fábrica");
  const ef = ctx.__M.configEfetiva({});
  checar(ef.enviarAutomatico && ef.enviarAutomatico.ativo === false,
    "quem nunca abriu as Preferências roda com o envio automático desligado (config efetiva)");
  checar(ctx.__M.configEfetiva({ enviarAutomatico: { ativo: true } }).enviarAutomatico.ativo === true,
    "quem ligou nas Preferências fica com o envio automático");
}

/* ── 2. as funções novas, isoladas do content script ─────────────────────── */
const pega = (nome) => (fonte.match(new RegExp("function " + nome + "\\([^)]*\\) \\{[\\s\\S]*?\\n\\}")) || [""])[0];
{
  const codigo = pega("envioAutomaticoLigado") + "\n" + pega("aguardarEnvioDaPessoa");
  const faixas = [];
  const overlay = [];
  const ctx = {
    console: { log() {} },
    CratosFaixa: { alertar: (m, t) => faixas.push(t) },
    CratosOverlay: { esconder: () => overlay.push("esconder") },
  };
  vm.createContext(ctx);
  let ok = true;
  try { vm.runInContext(codigo + "\nglobalThis.__e = envioAutomaticoLigado; globalThis.__a = aguardarEnvioDaPessoa;", ctx); }
  catch (e) { ok = false; }
  checar(ok && typeof ctx.__e === "function" && typeof ctx.__a === "function", "o content script tem a guarda do envio e a parada para a pessoa");
  if (ok && typeof ctx.__e === "function") {
    checar(ctx.__e({}) === false && ctx.__e({ enviarAutomatico: { ativo: false } }) === false && ctx.__e(null) === false,
      "sem a Preferência, ou desligada: NÃO envia");
    checar(ctx.__e({ enviarAutomatico: { ativo: true } }) === true, "ligada: envia");
    ctx.__a({ nomeAbrev: "FULANO FICTICIO" }, true);
    ctx.__a({ nomeAbrev: "BELTRANA FICTICIA" }, false);
    checar(/pedidos de FULANO FICTICIO estão na tela/.test(faixas[0]) && /clique em ENVIAR — o envio é seu/.test(faixas[0]) &&
      /próximo lote desta parte/.test(faixas[0]) && /próxima parte/.test(faixas[1]),
      "a faixa pede à pessoa que confira e clique em ENVIAR, e diz o que vem depois (próximo lote / próxima parte)");
    checar(overlay.length === 2, "o overlay sai, para a pessoa poder clicar");
  }
}

/* ── 3. no fluxo do registro, o clique fica atrás da Preferência ──────────── */
{
  const chamadas = fonte.match(/await clicarEnviar\(\);/g) || [];
  const guardado = /if \(envioAutomaticoLigado\(fila\.config\)\) \{\s*await clicarEnviar\(\);\s*\} else \{\s*aguardarEnvioDaPessoa\(parte, temMaisLotes\);/.test(fonte);
  checar(chamadas.length === 1 && guardado,
    "⛔ o único `await clicarEnviar()` do registro só roda com a Preferência ligada; senão, para e espera a pessoa");
}

console.log("\n=== teste-infojud-envio.js ===");
oks.forEach((d) => console.log("  ok   " + d));
falhas.forEach((d) => console.log("  FALHA " + d));
console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
process.exit(falhas.length ? 1 : 0);
