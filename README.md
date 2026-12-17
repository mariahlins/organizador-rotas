# Organizador de Rotas — Rota Escolar

App: https://mariahlins.github.io/organizador-rotas/

PWA para transporte escolar (turnos manhã e tarde): cadastro das crianças, rota do dia exportada para o Google Maps, avisos aos pais pelo WhatsApp e controle de mensalidades.

## Funcionalidades

- **Rota do dia**: 4 viagens (manhã/tarde × ida/volta), ordem manual ou por distância, faltas do dia, marcação de embarcou/entregue.
- **Google Maps**: abre a rota com todas as paradas em ordem (até 10 por link; divide em partes se passar). Exporta CSV para o Google My Maps com o nome de cada criança.
- **WhatsApp**: mensagens prontas e editáveis ("estou chegando", "já está na escola", "entregue"…) e cobrança com chave Pix.
- **Pagamentos**: por mês, com recebido, a receber e atrasados.
- **Offline e instalável** (PWA). Dados salvos no próprio aparelho, com backup/restauração em JSON.

## Rodar

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/
npm run preview  # testa o build
```
