// Widget de iPhone: ganhos acumulados na Hyperliquid.
// Corre na app gratuita Scriptable (App Store). Só leitura: usa apenas o endereço público da conta.
// NUNCA introduzir aqui chaves privadas nem a frase de recuperação: não são precisas.

const API = "https://api.hyperliquid.xyz/info";
const CHAVE = "hyperliquid-ganhos-endereco";
const PERIODOS = [["24 h", "day"], ["7 dias", "week"], ["30 dias", "month"]];
const VERDE = new Color("#3DD9A4"), VERMELHO = new Color("#FF7A7A");
const TEXTO = new Color("#F2F6F5"), SUAVE = new Color("#9DB0AC"), FUNDO = new Color("#0D1F1D");

// ---------- dados ----------
async function pedir(corpo) {
  const r = new Request(API);
  r.method = "POST";
  r.headers = { "Content-Type": "application/json" };
  r.body = JSON.stringify(corpo);
  r.timeoutInterval = 15;
  const texto = await r.loadString();
  const estado = r.response ? r.response.statusCode : 0;
  if (estado !== 200) throw new Error("Hyperliquid respondeu " + estado);
  return JSON.parse(texto);
}

function numero(x) {
  const n = typeof x === "string" && x.trim() !== "" ? Number(x) : NaN;
  if (!Number.isFinite(n)) throw new Error("Valor inesperado da Hyperliquid");
  return n;
}

// Só devolve dados completos; perante algo inesperado falha, em vez de mostrar um valor errado.
function extrair(portfolio) {
  const mapa = new Map(portfolio);
  const serie = k => {
    const h = mapa.get(k) && mapa.get(k).pnlHistory;
    if (!Array.isArray(h) || !h.length) throw new Error("Sem dados de ganhos (" + k + ")");
    return h.map(([t, v]) => [t, numero(v)]);
  };
  const ultimo = s => s[s.length - 1][1];
  const total = serie("allTime");
  const conta = mapa.get("allTime").accountValueHistory;
  return {
    total: ultimo(total),
    periodos: PERIODOS.map(([nome, k]) => [nome, ultimo(serie(k))]),
    saldo: conta && conta.length ? numero(conta[conta.length - 1][1]) : null,
    historico: total,
    hora: total[total.length - 1][0],
  };
}

function ficheiro() {
  const fm = FileManager.local();
  return [fm, fm.joinPath(fm.documentsDirectory(), "hyperliquid-ganhos.json")];
}

// Sem rede, mostra os últimos valores conhecidos DESTA conta, assinalados como antigos.
async function obter(endereco) {
  const [fm, caminho] = ficheiro();
  try {
    const dados = extrair(await pedir({ type: "portfolio", user: endereco }));
    try { fm.writeString(caminho, JSON.stringify({ endereco, dados })); } catch (e) { console.warn(String(e)); }
    return { ...dados, antigo: false };
  } catch (erro) {
    let guardado = null;
    try { guardado = JSON.parse(fm.readString(caminho)); } catch (e) {}
    if (guardado && guardado.endereco === endereco) return { ...guardado.dados, antigo: true };
    throw erro;
  }
}

// ---------- formatação ----------
function dinheiro(v, { sinal = true, casas = 2 } = {}) {
  const abs = Math.abs(v).toFixed(casas);
  const zero = Number(abs) === 0;
  const [int, dec] = abs.split(".");
  const s = zero ? "" : v < 0 ? "-" : sinal ? "+" : "";
  return s + int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (dec ? "," + dec : "") + " $";
}
const inteiro = v => dinheiro(v, { casas: Math.abs(v) < 100 ? 2 : 0 });
const cor = v => (Math.abs(v) < 0.005 ? TEXTO : v > 0 ? VERDE : VERMELHO);

function quando(d) {
  const f = new DateFormatter();
  f.dateFormat = d.antigo ? "dd/MM HH:mm" : "HH:mm";
  return (d.antigo ? "Sem ligação · " : "") + f.string(new Date(d.hora));
}

// ---------- desenho ----------
function texto(pilha, s, fonte, c) {
  const t = pilha.addText(s);
  t.font = fonte;
  if (c) t.textColor = c;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.5;
  return t;
}

function grafico(historico, w, h) {
  const g = new DrawContext();
  g.size = new Size(w, h);
  g.opaque = false;
  g.respectScreenScale = true;
  const vs = historico.map(p => p[1]);
  const min = Math.min(0, ...vs), max = Math.max(0, ...vs);
  const t0 = historico[0][0], t1 = historico[historico.length - 1][0];
  const x = t => (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * (w - 4)) + 2;
  const y = v => (max === min ? h / 2 : h - 3 - ((v - min) / (max - min)) * (h - 6));
  const linha = (pontos, c, larg) => {
    const p = new Path();
    pontos.forEach(([a, b], i) => (i ? p.addLine(new Point(a, b)) : p.move(new Point(a, b))));
    g.addPath(p);
    g.setStrokeColor(c);
    g.setLineWidth(larg);
    g.strokePath();
  };
  linha([[0, y(0)], [w, y(0)]], new Color("#9DB0AC", 0.35), 1);
  linha(historico.map(([t, v]) => [x(t), y(v)]), cor(vs[vs.length - 1]), 2);
  return g.getImage();
}

function linhaPeriodo(pilha, nome, v, tam) {
  const l = pilha.addStack();
  l.centerAlignContent();
  texto(l, nome, Font.systemFont(tam), SUAVE);
  l.addSpacer();
  texto(l, inteiro(v), Font.mediumMonospacedSystemFont(tam), cor(v));
}

function construir(d, familia) {
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  w.url = "https://app.hyperliquid.xyz/portfolio";

  if (familia === "accessoryInline") {
    texto(w, "HL " + inteiro(d.total) + (d.antigo ? " (antigo)" : ""), Font.systemFont(12));
    return w;
  }
  if (familia === "accessoryCircular") {
    texto(w, d.antigo ? "antigo" : "HL", Font.systemFont(9)).centerAlignText();
    texto(w, inteiro(d.total), Font.boldSystemFont(13)).centerAlignText();
    return w;
  }
  if (familia === "accessoryRectangular") {
    texto(w, "Ganhos Hyperliquid", Font.systemFont(11));
    texto(w, dinheiro(d.total), Font.boldSystemFont(17));
    texto(w, d.antigo ? quando(d) : "24 h " + inteiro(d.periodos[0][1]), Font.systemFont(11));
    return w;
  }

  w.backgroundColor = FUNDO;
  w.setPadding(14, 14, 12, 14);
  const pequeno = familia === "small";
  const topo = w.addStack();
  texto(topo, pequeno ? "Ganhos totais" : "Hyperliquid · Ganhos totais", Font.mediumSystemFont(12), SUAVE);
  if (!pequeno) { topo.addSpacer(); texto(topo, quando(d), Font.systemFont(11), SUAVE); }
  w.addSpacer(3);
  texto(w, dinheiro(d.total), Font.boldSystemFont(pequeno ? 22 : 28), cor(d.total));

  if (pequeno) {
    w.addSpacer();
    for (const [n, v] of d.periodos) { linhaPeriodo(w, n, v, 11); w.addSpacer(2); }
    texto(w, quando(d), Font.systemFont(9), SUAVE);
    return w;
  }
  w.addSpacer();
  const grande = familia !== "medium";
  const alto = grande ? 130 : 48;
  if (grande) {
    w.addImage(grafico(d.historico, 300, alto)).imageSize = new Size(300, alto);
    w.addSpacer();
    for (const [n, v] of d.periodos) { linhaPeriodo(w, n, v, 14); w.addSpacer(6); }
    if (d.saldo !== null) {
      const l = w.addStack();
      texto(l, "Saldo da conta", Font.systemFont(14), SUAVE);
      l.addSpacer();
      texto(l, dinheiro(d.saldo, { sinal: false }), Font.mediumMonospacedSystemFont(14), TEXTO);
    }
    return w;
  }
  const corpo = w.addStack();
  corpo.centerAlignContent();
  corpo.addImage(grafico(d.historico, 140, alto)).imageSize = new Size(140, alto);
  corpo.addSpacer(14);
  const col = corpo.addStack();
  col.layoutVertically();
  for (const [n, v] of d.periodos) { linhaPeriodo(col, n, v, 12); col.addSpacer(2); }
  return w;
}

function aviso(mensagem) {
  const w = new ListWidget();
  w.backgroundColor = FUNDO;
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);
  const t = w.addText(mensagem);
  t.font = Font.systemFont(12);
  t.textColor = TEXTO;
  t.minimumScaleFactor = 0.6;
  return w;
}

// ---------- configuração (só dentro da app) ----------
async function mensagem(titulo, corpo) {
  const a = new Alert();
  a.title = titulo;
  a.message = corpo;
  a.addAction("OK");
  await a.presentAlert();
}

async function pedirEndereco() {
  const a = new Alert();
  a.title = "Endereço da conta";
  a.message = "Cola o endereço público (0x… com 42 caracteres). Nunca a chave privada.";
  a.addTextField("0x…", "");
  a.addAction("Guardar");
  a.addCancelAction("Cancelar");
  if ((await a.presentAlert()) === -1) return null;
  let e = a.textFieldValue(0).trim().toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(e)) {
    await mensagem("Endereço inválido", "Tem de começar por 0x e ter 42 caracteres. Nada foi guardado.");
    return null;
  }
  let papel;
  try {
    papel = await pedir({ type: "userRole", user: e });
  } catch (erro) {
    await mensagem("Não foi possível confirmar", erro.message + ". Nada foi guardado; tenta de novo.");
    return null;
  }
  if (papel.role === "missing") {
    await mensagem("Conta não encontrada", "A Hyperliquid não conhece este endereço. Nada foi guardado.");
    return null;
  }
  // Uma "API wallet" não tem ganhos próprios: usa-se a conta principal a que pertence.
  if (papel.role === "agent") {
    e = papel.data.user.toLowerCase();
    await mensagem("Endereço de API wallet", "Vou usar a conta principal: " + e);
  }
  Keychain.set(CHAVE, e);
  return e;
}

async function principal() {
  let endereco = Keychain.contains(CHAVE) ? Keychain.get(CHAVE) : null;

  if (config.runsInApp) {
    if (endereco) {
      const m = new Alert();
      m.title = "Ganhos Hyperliquid";
      m.message = "Conta " + endereco.slice(0, 6) + "…" + endereco.slice(-4);
      m.addAction("Ver widget");
      m.addAction("Mudar endereço");
      m.addCancelAction("Fechar");
      const r = await m.presentSheet();
      if (r === -1) return;
      if (r === 1) endereco = await pedirEndereco();
    } else endereco = await pedirEndereco();
    if (!endereco) return;
    try {
      await construir(await obter(endereco), "medium").presentMedium();
    } catch (erro) {
      await mensagem("Não foi possível obter os ganhos", erro.message);
    }
    return;
  }

  let w;
  if (!endereco) w = aviso("Abre a app Scriptable e corre este script para indicares o endereço da conta.");
  else {
    try { w = construir(await obter(endereco), config.widgetFamily || "small"); }
    catch (erro) { w = aviso("Ganhos indisponíveis: " + erro.message); }
  }
  Script.setWidget(w);
}

await principal();
Script.complete();
