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
