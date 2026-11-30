/*
 * teste-opcoes-escolha.js — a tela de Preferências não apaga uma escolha feita no painel.
 *
 * Achado no teste ao vivo da 1.10.0 (30/11/2026). Desde a 1.10.0 o PAINEL também grava
 * Preferências: a visibilidade da juntada, guardada no resumo ("guardar esta escolha").
 * A tela de Preferências, ao salvar, grava o formulário inteiro com o que mostrava ao
 * abrir. Uma aba aberta ANTES da escolha do painel mostrava a visibilidade vazia e, ao
 * salvar qualquer outra coisa, gravava a visibilidade vazia por cima: a escolha sumia.
 *
 * Agora:
 *  1. a escolha gravada fora da aba aparece marcada nela na hora (storage.onChanged);
 *  2. ao salvar, escolha sem nada marcado NÃO apaga a guardada (botão de opção não se
 *     desmarca na tela: "nada marcado" é "não escolhido nesta aba");
 *  3. escolha marcada na tela continua sendo gravada normalmente.
 *
 * Reprova a 1.10.0 de 27/11 (e a da manhã de 30/11): lá a aba não acompanha e o salvar
 * grava `null`.
 *
 * Dados fictícios. Rodar: node teste-opcoes-escolha.js
 * Versão antiga: CRATOS_SRC=<pasta> node teste-opcoes-escolha.js
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const SRC = process.env.CRATOS_SRC || path.join(__dirname, "..", "src");
const falhas = [];
const oks = [];
function checar(cond, desc) { (cond ? oks : falhas).push(desc); }
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 150));

const CATALOGO = { modulos: [
  { nome: "juntada", rotulo: "Juntada", config: {
      visibilidade: { tipo: "escolha", padrao: null, rotulo: "Visibilidade às partes", opcoes: [
        { valor: "ambos", rotulo: "Polo ativo e polo passivo" }, { valor: "ativo", rotulo: "Só o polo ativo" },
        { valor: "passivo", rotulo: "Só o polo passivo" }, { valor: "nenhum", rotulo: "Nenhuma parte" } ] },
      lembrete: { tipo: "toggle", padrao: { ativo: false }, rotulo: "Uma opção qualquer da mesma tela" },
  } },
] };

function abrirPreferencias(mem) {
  const dom = new JSDOM(`<!doctype html><body><div id="modulos"></div><div id="sobre"></div></body>`,
    { url: "moz-extension://x/opcoes/opcoes.html", runScripts: "outside-only" });
  const w = dom.window;
  const ouvintes = [];
  w.browser = {
    runtime: {
      sendMessage: async (m) => (m && m.tipo === "catalogo") ? CATALOGO : {},
      getManifest: () => ({ version: "1.10.0" }),
    },
    storage: {
      local: {
        get: async (k) => {
          if (k == null) return Object.assign({}, mem);
          if (Array.isArray(k)) { const o = {}; k.forEach((x) => (o[x] = mem[x])); return o; }
          return { [k]: mem[k] };
        },
        set: async (o) => {
          const mud = {};
          for (const k of Object.keys(o)) { mud[k] = { oldValue: mem[k], newValue: o[k] }; mem[k] = JSON.parse(JSON.stringify(o[k])); }
          ouvintes.slice().forEach((f) => { try { f(mud, "local"); } catch (e) { /* nada */ } });
        },
        remove: async () => {},
      },
      onChanged: { addListener: (f) => ouvintes.push(f), removeListener() {} },
    },
  };
  for (const k of ["log", "warn", "error", "debug", "info"]) w.console[k] = () => {};
  w.eval(fs.readFileSync(path.join(SRC, "comum", "storage.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(SRC, "opcoes", "opcoes.js"), "utf8"));
  return { w, d: w.document, mem };
}
const marcado = (d) => { const r = d.querySelector('[data-chave="visibilidade"] input[type=radio]:checked'); return r ? r.value : null; };

(async () => {

/* ── 1. a aba aberta acompanha a escolha feita no painel ─────────────────────── */
{
  const e = abrirPreferencias({ "cratos:config": { juntada: { lembrete: { ativo: false } } } });
  await tick();
  if (!e.d.querySelector('[data-chave="visibilidade"]')) {
    console.log("\n=== teste-opcoes-escolha.js ===\n  FALHA  as Preferências não montaram o campo de visibilidade.\n\n0 passaram\n");
    process.exit(1);
  }
  checar(marcado(e.d) === null, "Preferências abertas antes da escolha: visibilidade sem nada marcado (sem padrão de fábrica)");
  /* o painel guarda "ambos" no resumo da juntada, com a aba de Preferências aberta */
  await e.w.browser.storage.local.set({ "cratos:config": { juntada: { lembrete: { ativo: false }, visibilidade: "ambos" } } });
  await tick(30);
  checar(marcado(e.d) === "ambos", "⛔ a escolha guardada pelo painel aparece marcada na aba já aberta, na hora");
  /* a pessoa muda outra coisa na mesma aba e salva */
  e.d.querySelector('[data-chave="lembrete"][data-tipo="toggle"]').checked = true;
  e.d.getElementById("cx-salvar").click();
  await tick();
  const j = (e.mem["cratos:config"] || {}).juntada || {};
  checar(j.visibilidade === "ambos" && j.lembrete && j.lembrete.ativo === true,
    "salvar a aba depois disso mantém \"ambos\" e grava a outra mudança");
}

/* ── 2. o aviso do painel não chegou (aba aberta antes): salvar não apaga ─────── */
{
  const e = abrirPreferencias({ "cratos:config": { juntada: { lembrete: { ativo: false } } } });
  await tick();
  /* a escolha entra no armazenamento SEM disparar o aviso para esta aba */
  e.mem["cratos:config"] = { juntada: { lembrete: { ativo: false }, visibilidade: "ativo" } };
  e.d.querySelector('[data-chave="lembrete"][data-tipo="toggle"]').checked = true;
  e.d.getElementById("cx-salvar").click();
  await tick();
  const j = (e.mem["cratos:config"] || {}).juntada || {};
  checar(j.visibilidade === "ativo",
    "⛔ aba antiga sem nada marcado, ao salvar, NÃO apaga a visibilidade guardada (era o defeito)");
  checar(j.lembrete && j.lembrete.ativo === true, "e a outra mudança da aba é gravada");
}

/* ── 3. escolha marcada na própria tela continua sendo gravada ───────────────── */
{
  const e = abrirPreferencias({ "cratos:config": { juntada: { visibilidade: "ambos" } } });
  await tick();
  checar(marcado(e.d) === "ambos", "aberta depois da escolha: a tela mostra a escolha guardada");
  e.d.querySelector('[data-chave="visibilidade"] input[value="passivo"]').checked = true;
  e.d.getElementById("cx-salvar").click();
  await tick();
  checar(((e.mem["cratos:config"] || {}).juntada || {}).visibilidade === "passivo",
    "trocar a escolha na tela e salvar grava a nova escolha");
}

/* ── 4. sem escolha em lugar nenhum: continua sem padrão ─────────────────────── */
{
  const e = abrirPreferencias({ "cratos:config": {} });
  await tick();
  e.d.getElementById("cx-salvar").click();
  await tick();
  const v = ((e.mem["cratos:config"] || {}).juntada || {}).visibilidade;
  checar(v == null, "nada escolhido em lugar nenhum: salvar não inventa visibilidade (A2: sem padrão de fábrica)");
}

console.log("\n=== teste-opcoes-escolha.js ===");
oks.forEach((d) => console.log("  ok   " + d));
falhas.forEach((d) => console.log("  FALHA " + d));
console.log(`\n${oks.length} passaram, ${falhas.length} falharam (${oks.length + falhas.length} asserções)\n`);
process.exit(falhas.length ? 1 : 0);

})();
