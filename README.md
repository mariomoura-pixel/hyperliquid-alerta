# Alerta Hyperliquid RSI → Telegram

De 5 em 5 minutos (GitHub Actions) verifica os perpétuos de cripto da Hyperliquid e envia
mensagem para o Telegram quando um ativo **fora do top 50 da CoinGecko** tem **RSI(14) 15m > 80**
e está no **top 10 de valorização em 24h ou em 15m**. O mesmo ativo só é repetido passada 1 hora,
salvo se o RSI subir 5 pontos ou mais desde o último alerta.

- Script: `alerta.py` · Workflow: `.github/workflows/alerta.yml`
- Segredos (Settings → Secrets and variables → Actions): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
- O top 50 da CoinGecko é pedido só 1x por dia (cache do GitHub Actions).
- Correr manualmente: separador **Actions** → *Alerta Hyperliquid RSI* → **Run workflow**.

Não é recomendação de investimento.

## Widget para iPhone: ganhos acumulados

`widget/hyperliquid-ganhos.js` mostra os ganhos totais da conta e os das últimas 24 h, 7 e 30 dias.
Funciona no ecrã principal (pequeno, médio, grande) e no ecrã bloqueado.

1. Instalar a app gratuita **Scriptable** (App Store).
2. Na Scriptable, tocar em **+**, colar o conteúdo do ficheiro e dar-lhe o nome *Ganhos Hyperliquid*.
3. Tocar em ▶ e colar o endereço público da conta (`0x…`). **Nunca a chave privada.**
4. No ecrã principal: premir sem largar → Editar → Adicionar widget → **Scriptable** → escolher o tamanho.
5. Premir o widget → **Editar widget** → em *Script*, escolher *Ganhos Hyperliquid*.

- O endereço fica só no iPhone (Keychain); não é guardado neste repositório.
- Os valores são os do Portfolio da Hyperliquid, em dólares. Incluem posições ainda abertas, por isso
  não equivalem a mais-valias realizadas e **não servem para contabilidade ou impostos**.
- O widget pede atualização a cada 15 minutos, mas é o iOS que decide quando a faz.
- Testes: `node widget/teste.js`
