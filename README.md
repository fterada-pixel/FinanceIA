# FinanceIA

Assistente web de planejamento financeiro pessoal construído em HTML, CSS e JavaScript vanilla, com suporte a múltiplos provedores de IA (Google Gemini e Microsoft Foundry) e recursos de voz (reconhecimento e síntese de fala) via Azure Speech.

## Arquitetura

- **`index.html`**: Estrutura da interface (barra lateral de configurações, área de chat, controles de entrada e áudio).
- **`style.css`**: Estilização responsiva, tema escuro/dourado, modais/tooltips e estados de foco/acessibilidade.
- **`script.js`**: Arquivo JavaScript único da aplicação:
  - Define a constante fixa `MASTER_PROMPT` com a diretriz mestre do assistente financeiro, carregada por padrão na inicialização.
  - Gerenciamento de configurações e persistência local (`localStorage`, sem armazenar chaves de API).
  - Importação e parsing de arquivo `.env` em memória.
  - Integração com **Google Gemini** (incluindo listagem de modelos com janela `>= 250k` tokens e ordenação de fallback) e **Microsoft Foundry**.
  - Integração com **Azure Speech SDK** para transcrição de microfone (STT) e leitura em voz alta das respostas (TTS).

## Como funciona

1. Na inicialização, o sistema carrega o `MASTER_PROMPT` padrão de `script.js` e restaura preferências não sensíveis do `localStorage`.
2. O usuário pode importar um arquivo `.env` pelo painel de configurações (ou preencher os campos manualmente) para fornecer as credenciais em memória durante a sessão.
3. No provedor Gemini, o botão **Atualizar lista de modelos** consulta a API, filtra modelos compatíveis com `generateContent` e janela de entrada `>= 250.000` tokens, marca todos como selecionados por padrão e permite reordenar a prioridade de fallback.
4. As mensagens enviadas são respondidas pelo provedor ativo e podem ser ouvidas/interrompidas com o botão **Ouvir / Parar** via Azure Speech.

## Variáveis de ambiente (`.env`)

Crie um arquivo `.env` no formato `CHAVE=valor` (uma variável por linha) e importe-o na interface:

- **Google Gemini**
  - `GEMINI_API_KEY`: Chave da API do Google Gemini.
  - `GEMINI_MODEL`: Modelo principal (ex.: `gemini-2.5-flash`).
- **Microsoft Foundry**
  - `FOUNDRY_API_KEY`: Chave da API do Microsoft Foundry.
  - `FOUNDRY_BASE_URL`: URL base do recurso/endpoint.
  - `FOUNDRY_MODEL`: Nome do deployment/modelo.
- **Azure Speech (Voz)**
  - `AZURE_SPEECH_KEY`: Chave do recurso Azure Speech.
  - `AZURE_SPEECH_REGION`: Região do recurso (ex.: `brazilsouth`).
  - `AZURE_SPEECH_ENDPOINT` *(opcional)*: Endpoint customizado.
  - `AZURE_SPEECH_LANGUAGE` *(opcional)*: Idioma de reconhecimento/síntese.
  - `AZURE_SPEECH_VOICE` *(opcional)*: Nome da voz neural.

## Como rodar

Por ser uma aplicação estática em HTML/CSS/JS vanilla, basta servir os arquivos via qualquer servidor HTTP local (ou abrir `index.html` no navegador):

```bash
npx serve .
```

Ou com Python:

```bash
python -m http.server 8000
```

Acesse `http://localhost:8000` (ou a porta exibida) e importe seu arquivo `.env` nas configurações.
