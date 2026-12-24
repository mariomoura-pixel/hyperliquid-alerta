// node widget/teste.js  — simula a Scriptable e confirma os textos mostrados.
const fs = require("fs"), path = require("path"), assert = require("assert");
const codigo = fs.readFileSync(path.join(__dirname, "hyperliquid-ganhos.js"), "utf8");
const AF = Object.getPrototypeOf(async function () {}).constructor;
const A = "0x" + "a".repeat(40), M = "0x" + "b".repeat(40);
const s = v => ({ pnlHistory: [[1e12, "0.0"], [1.1e12, v]], accountValueHistory: [[1.1e12, "5000.5"]] });
const P = (t = "1234567.891") => [["day", s("-1234.5")], ["week", s("0.0")], ["month", s("55.5")], ["allTime", s(t)]];

async function correr({ familia = "medium", resposta = P(), estado = 200, falha = false, cofre = { v: A }, disco = {}, app, campo } = {}) {
  const textos = [], avisos = []; let widget = null;
  const no = () => new Proxy({}, { get: (o, k) => k in o ? o[k] : k === "addText" ? t => (textos.push(t), no()) :
    /^(addStack|addImage)$/.test(k) ? () => no() : k === "then" ? undefined : () => {} });
  const Vazio = function () { return no(); };
  const g = {
    Color: function (h) { this.h = h; }, Font: new Proxy({}, { get: () => () => ({}) }),
    Size: Vazio, Point: function (x, y) { assert(Number.isFinite(x) && Number.isFinite(y)); }, Path: Vazio, DrawContext: Vazio, ListWidget: Vazio,
    DateFormatter: function () { this.string = () => "HORA"; },
    Request: function () { this.loadString = async () => { if (falha) throw new Error("rede");
      this.response = { statusCode: estado }; const c = JSON.parse(this.body);
      return JSON.stringify(c.type === "userRole" ? app : resposta); }; },
    FileManager: { local: () => ({ documentsDirectory: () => "", joinPath: (a, b) => b,
      writeString: (p, t) => { disco.t = t; }, readString: () => disco.t }) },
    Keychain: { contains: () => !!cofre.v, get: () => cofre.v, set: (k, v) => { cofre.v = v; } },
    Alert: function () { return { addAction() {}, addCancelAction() {}, addTextField() {}, textFieldValue: () => campo,
      presentAlert: async function () { avisos.push(this.title); return 0; }, presentSheet: async () => 0 }; },
    config: { runsInApp: !!app, widgetFamily: familia }, Script: { setWidget: w => { widget = w; }, complete() {} },
  };
  await new AF(...Object.keys(g), codigo)(...Object.values(g));
  return { textos, avisos, widget, cofre, disco };
}

(async () => {
  for (const f of ["small", "medium", "large", "accessoryRectangular"]) {
    const { textos } = await correr({ familia: f });
    assert(textos.includes("+1.234.567,89 $"), f); assert(textos.some(t => t.includes("-1.235 $")) || textos.some(t => t.includes("-1.234 $")), f);
  }
  assert((await correr({ familia: "large" })).textos.includes("5.000,50 $"));
  assert((await correr({ familia: "accessoryInline" })).textos.includes("HL +1.234.568 $"));
  assert((await correr({ resposta: P("-0.001") })).textos.includes("0,00 $"));
  const { disco } = await correr();
  assert((await correr({ falha: true, disco })).textos.some(t => t.startsWith("Sem ligação")));
  // nunca mostrar valores guardados de outra conta, nem inventar valores
  assert((await correr({ falha: true, disco, cofre: { v: M } })).textos[0].startsWith("Ganhos indisponíveis"));
  for (const mau of [[], P("abc"), P(null)]) assert((await correr({ resposta: mau })).textos[0].startsWith("Ganhos indisponíveis"));
  assert((await correr({ estado: 429 })).textos[0].includes("429"));
  assert((await correr({ cofre: {} })).textos[0].startsWith("Abre a app"));
  // configuração
  let r = await correr({ cofre: {}, app: { role: "agent", data: { user: M } }, campo: A }); assert.equal(r.cofre.v, M);
  r = await correr({ cofre: {}, app: { role: "missing" }, campo: A }); assert(!r.cofre.v);
  r = await correr({ cofre: {}, app: { role: "user" }, campo: "f".repeat(64) }); assert(!r.cofre.v && r.avisos.includes("Endereço inválido"));
  // dados reais, se indicados: node widget/teste.js ficheiro.json
  if (process.argv[2]) console.log((await correr({ familia: "large", resposta: JSON.parse(fs.readFileSync(process.argv[2])) })).textos);
  console.log("Testes OK");
})().catch(e => { console.error(e); process.exit(1); });
