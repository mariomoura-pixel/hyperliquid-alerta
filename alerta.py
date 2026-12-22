"""Alerta Hyperliquid -> Telegram.
Condições (cripto perp, fora do top 50 CoinGecko, RSI14 15m > 80):
  A) está no top 10 de valorização 24h
  B) está no top 10 de valorização 15m
Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (GitHub secrets; sem eles = só imprime), SOURCE_TAG, RSI_MIN (default 80)."""
import json, os, time, urllib.request, urllib.parse, concurrent.futures as cf
API="https://api.hyperliquid.xyz/info"
RSI_MIN=float(os.environ.get("RSI_MIN","80"))
def post(b):
    for a in range(6):
        try:
            r=urllib.request.Request(API,data=json.dumps(b).encode(),headers={"Content-Type":"application/json"})
            return json.load(urllib.request.urlopen(r,timeout=30))
        except Exception:
            time.sleep(2*(a+1))
    return None
def rsi(c,p=14):
    if len(c)<p+1: return None
    g=sum(max(c[i]-c[i-1],0) for i in range(1,p+1))/p
    l=sum(max(c[i-1]-c[i],0) for i in range(1,p+1))/p
    for i in range(p+1,len(c)):
        d=c[i]-c[i-1]; g=(g*(p-1)+max(d,0))/p; l=(l*(p-1)+max(-d,0))/p
    return 100.0 if l==0 else 100-100/(1+g/l)
base=lambda n: n[1:] if n.startswith("k") and n[1:2].isupper() else n
now=int(time.time()*1000)
meta,ctxs=post({"type":"metaAndAssetCtxs"})
A=[]
for u,c in zip(meta["universe"],ctxs):
    if u.get("isDelisted") or not float(c["prevDayPx"]): continue
    px=float(c["midPx"] or c["markPx"])
    A.append(dict(name=u["name"],px=px,vol=float(c["dayNtlVlm"]),chg24=(px/float(c["prevDayPx"])-1)*100))
# Top 50 CoinGecko por market cap: lido de top50.txt (o workflow atualiza-o 1x por dia)
TOP50_FILE=os.environ.get("TOP50_FILE","top50.txt")
if not os.path.exists(TOP50_FILE):
    req=urllib.request.Request("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1",headers={"User-Agent":"alert-script"})
    for a in range(5):
        try:
            open(TOP50_FILE,"w").write(",".join(x["symbol"].upper() for x in json.load(urllib.request.urlopen(req,timeout=30)))); break
        except Exception:
            if a==4: raise
            time.sleep(15*(a+1))
top50=set(open(TOP50_FILE).read().strip().split(","))
def chg15(a):
    k=post({"type":"candleSnapshot","req":{"coin":a["name"],"interval":"1m","startTime":now-15*60000,"endTime":now}})
    a["chg15"]=(a["px"]/float(k[0]["o"])-1)*100 if k else None
    return a
with cf.ThreadPoolExecutor(4) as ex: A=list(ex.map(chg15,A))
top24={a["name"] for a in sorted(A,key=lambda a:-a["chg24"])[:10]}
top15={a["name"] for a in sorted([a for a in A if a["chg15"] is not None],key=lambda a:-a["chg15"])[:10]}
cand=[a for a in A if a["name"] in top24|top15 and base(a["name"]) not in top50]
for a in cand:
    k=post({"type":"candleSnapshot","req":{"coin":a["name"],"interval":"15m","startTime":now-150*900000,"endTime":now}})
    a["rsi15"]=rsi([float(x["c"]) for x in k]) if k else None
hits=[a for a in cand if a["rsi15"] and a["rsi15"]>RSI_MIN and a["chg15"] is not None]
# Pausa por ativo: o mesmo ativo só volta a ser enviado passada PAUSA_MIN minutos,
# a não ser que o RSI tenha subido pelo menos RSI_SUBIDA pontos desde o último alerta.
STATE_FILE=os.environ.get("STATE_FILE","")
PAUSA_MIN=float(os.environ.get("PAUSA_MIN","60")); RSI_SUBIDA=float(os.environ.get("RSI_SUBIDA","5"))
estado={}
if STATE_FILE and os.path.exists(STATE_FILE):
    try: estado=json.load(open(STATE_FILE))
    except Exception: estado={}
def pode_enviar(a):
    e=estado.get(a["name"])
    return not e or now-e["t"]>=PAUSA_MIN*60000 or a["rsi15"]>=e["rsi"]+RSI_SUBIDA
retidos=[a["name"] for a in hits if not pode_enviar(a)]
hits=[a for a in hits if pode_enviar(a)]
if retidos: print(f"Em pausa (já alertados há menos de {PAUSA_MIN:g} min): {retidos}")
ts=time.strftime("%d/%m/%Y %H:%M UTC",time.gmtime(now/1000))
def bloco(a):
    tags=" · ".join(t for t,S in (("Top 10 em 24h",top24),("Top 10 em 15m",top15)) if a["name"] in S)
    return (f"<b>{a['name']}</b> — RSI 15m <b>{a['rsi15']:.1f}</b>\n"
            f"🏷 {tags}\n"
            f"💵 Preço: {a['px']:g} USD\n"
            f"⏱ 15m: <b>{a['chg15']:+.2f}%</b>   📅 24h: <b>{a['chg24']:+.2f}%</b>\n"
            f"💧 Volume 24h: ${a['vol']/1e6:.2f}M\n"
            f"🔗 <a href=\"https://app.hyperliquid.xyz/trade/{a['name']}\">Abrir na Hyperliquid</a>")
msgs=[]
if hits:
    msgs.append(f"🚨 <b>ALERTA RSI &gt; {RSI_MIN:g} — Hyperliquid</b>\nAtivos fora do top 50 · gráfico de 15 minutos\n\n"
                +"\n\n".join(bloco(a) for a in sorted(hits,key=lambda a:-a['rsi15']))
                +f"\n\n🕐 {ts}\n⚠️ Não é recomendação de investimento.")
print(f"{ts} | candidatos fora top50: {[(a['name'],round(a['rsi15'] or 0,1)) for a in cand]}")
# extrai só o token/ID do texto do secret (tolera espaços, tabs, quebras ou o nome colado junto)
import re
_t=re.search(r"\d{6,}:[A-Za-z0-9_-]{30,}",os.environ.get("TELEGRAM_BOT_TOKEN") or "")
tok=_t.group(0) if _t else ""
_c=re.findall(r"-?\d{5,}",os.environ.get("TELEGRAM_CHAT_ID") or "")
chats=list(dict.fromkeys(_c))  # um ou mais IDs (pessoa ou grupo), separados por virgula
chat=",".join(chats)
def enviar(m):
    global FALHOU
    for cid in chats:
      for tentativa in range(1,5):  # falhas de rede momentâneas: tenta até 4 vezes
        try:
          urllib.request.urlopen(f"https://api.telegram.org/bot{tok}/sendMessage",data=urllib.parse.urlencode({"chat_id":cid,"text":m,"parse_mode":"HTML","disable_web_page_preview":"true"}).encode(),timeout=30)
          if tentativa>1: print(f"Enviado à tentativa {tentativa} para o destino {cid[:3]}…")
          break
        except Exception as e:  # uma falha num destino não impede o envio aos outros
          print(f"ERRO no envio para o destino {cid[:3]}… (tentativa {tentativa}/4): {e}".replace(tok,"***"))
          if getattr(e,"code",None)==400 or tentativa==4: FALHOU=True; break
          time.sleep(5*tentativa)
FALHOU=False
if os.environ.get("TELEGRAM_BOT_TOKEN") and not tok: print("AVISO: o secret TELEGRAM_BOT_TOKEN não contém um token válido do Telegram")
if os.environ.get("TELEGRAM_CHAT_ID") and not chat: print("AVISO: o secret TELEGRAM_CHAT_ID não contém um ID numérico")
TAG=os.environ.get("SOURCE_TAG","")
for m in msgs:
    if TAG: m=f"{TAG}\n"+m      # identifica a origem (ex.: 🐙 [GitHub]) em todos os alertas
    print(m)
    if tok and chats: enviar(m)
if os.environ.get("TEST_SEND")=="1":
    top=max(cand,key=lambda a:a["rsi15"] or 0) if cand else None
    estado=(f"Maior RSI 15m fora do top 50 agora: <b>{top['name']}</b> {top['rsi15']:.1f}" if top else "Sem candidatos agora.")
    m=(f"🧪 <b>Teste de envio a partir do GitHub</b>\nLigação GitHub → Telegram a funcionar.\n"
       f"{estado}\nAlertas reais agora: {len(hits)}\n🕐 {ts}")
    if TAG: m=f"{TAG}\n"+m
    print(m)
    if tok and chats: enviar(m)
if not msgs: print("Sem alertas.")
if STATE_FILE and hits and tok and chats and not FALHOU:
    for a in hits: estado[a["name"]]={"t":now,"rsi":round(a["rsi15"],1)}
    estado={k:v for k,v in estado.items() if now-v["t"]<24*3600000}
    json.dump(estado,open(STATE_FILE,"w"))
if FALHOU: raise SystemExit(1)
