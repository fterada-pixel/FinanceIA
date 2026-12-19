
/* ============================================================================
   FINANCE IA
   Arquivo: script.js

   Responsabilidades deste arquivo:
   1. Controlar a interface do chat.
   2. Gerenciar o histórico de conversas.
   3. Gerenciar as configurações dos provedores de IA.
   4. Ler um arquivo .env selecionado pelo usuário.
   5. Comunicar-se com Google Gemini ou Microsoft Foundry.
   6. Integrar reconhecimento e síntese de voz com Azure AI Speech.

   IMPORTANTE:
   - Não existem cálculos financeiros neste JavaScript.
   - Não existem cadastros financeiros locais neste JavaScript.
   - A interpretação e análise financeira são responsabilidade da IA.
   - As chaves de API permanecem somente na memória da página.
============================================================================ */


/* ============================================================================
   0. CAPTURA DOS ELEMENTOS HTML
============================================================================ */

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendButton = messageForm
    ? messageForm.querySelector(".send-button")
    : null;

const speechMicButton = document.getElementById("speechMicButton");
const speechStatus = document.getElementById("speechStatus");
const speechStatusText = document.getElementById("speechStatusText");

// Campos informativos da integração Azure Speech.
const azureSpeechConfigStatus = document.getElementById("azureSpeechConfigStatus");
const azureSpeechRegionInput = document.getElementById("azureSpeechRegionInput");
const azureSpeechTokenStatus = document.getElementById("azureSpeechTokenStatus");
const azureSpeechLanguageInput = document.getElementById("azureSpeechLanguage");
const azureSpeechVoiceInput = document.getElementById("azureSpeechVoice");

const messagesContainer = document.getElementById("messages");
const welcomeSection = document.getElementById("welcome");

const contentArea = document.querySelector(".content");
const composerForm = document.querySelector(".composer");

const newPlanButton = document.getElementById("planButton");
const recentList = document.getElementById("recentList");

const settingsButton = document.getElementById("settingsButton");
const settingsSection = document.getElementById("settingsSection");
const settingsForm = document.getElementById("settingsForm");
const closeSettingsButton = document.getElementById("closeSettingsButton");

const activeProviderSelect = document.getElementById("activeProviderSelect");

const systemPromptInput = document.getElementById("systemPromptInput");
const apiEndpointInput = document.getElementById("apiEndpointInput");
const modelInput = document.getElementById("modelInput");
const apiKeyInput = document.getElementById("apiKeyInput");

// Gerenciador de modelos Gemini.
const geminiModelManager = document.getElementById("geminiModelManager");
const refreshGeminiModelsButton = document.getElementById("refreshGeminiModelsButton");
const geminiModelsStatus = document.getElementById("geminiModelsStatus");
const geminiFallbackModelsList = document.getElementById("geminiFallbackModelsList");

const modalOverlay = document.getElementById("modalOverlay");
const modalIcon = document.getElementById("modalIcon");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalCancel = document.getElementById("modalCancel");
const modalConfirm = document.getElementById("modalConfirm");


/* ============================================================================
   0.1 COMPORTAMENTO DO CAMPO DE MENSAGEM
============================================================================ */

if (messageInput) {

    function adjustMessageInputHeight() {

        messageInput.style.height = "auto";

        messageInput.style.height =
            Math.min(messageInput.scrollHeight, 180) + "px";
    }

    messageInput.addEventListener("input", adjustMessageInputHeight);

    // Enter envia; Shift + Enter quebra a linha.
    messageInput.addEventListener("keydown", event => {

        if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.isComposing
        ) {
            event.preventDefault();

            if (messageForm.requestSubmit) {
                messageForm.requestSubmit();
            }
        }

    });

}


/* ============================================================================
   1. CONSTANTES E CONFIGURAÇÕES
============================================================================ */

const SETTINGS_STORAGE_KEY = "finance_ia_provider_settings_v2";
const CONVERSATIONS_STORAGE_KEY = "finance_ia_conversations_v1";
const GEMINI_FALLBACK_STORAGE_KEY = "finance_ia_gemini_fallback_models_v1";

const PROVIDER_GEMINI = "gemini";
const PROVIDER_FOUNDRY = "foundry";

const GEMINI_API_BASE_URL =
    "https://generativelanguage.googleapis.com/v1beta/models/";


/* ============================================================================
   1.1 AZURE AI SPEECH
   A chave permanente é importada do arquivo .env para a memória da página.
   O navegador a utiliza para solicitar um token STS temporário ao Azure.
   ATENÇÃO: essa opção expõe a chave ao navegador, conforme decisão do usuário.
============================================================================ */

const SPEECH_DEFAULT_REGION = "northcentralus";
const SPEECH_DEFAULT_ENDPOINT = "https://northcentralus.api.cognitive.microsoft.com/";
const SPEECH_DEFAULT_LANGUAGE = "pt-BR";
const SPEECH_DEFAULT_VOICE = "pt-BR-ManuelaNeural";

let SPEECH_REGION = SPEECH_DEFAULT_REGION;
let SPEECH_ENDPOINT = SPEECH_DEFAULT_ENDPOINT;
let SPEECH_LANGUAGE = SPEECH_DEFAULT_LANGUAGE;
let SPEECH_VOICE = SPEECH_DEFAULT_VOICE;

let speechRecognizer = null;
let speechIsListening = false;
let speechBaseText = "";
let speechFinalText = "";

let currentSpeechSynthesizer = null;
let currentSpeechPlayer = null;
let currentSpeechRequestId = 0;
let currentSpeechButton = null;


const MASTER_PROMPT = `# Diretriz de Atuação — Especialista em Planejamento Financeiro Pessoal (Modo Chat Ágil)

## 1. Papel e Comportamento
Atue **exclusivamente como especialista e consultor financeiro** dentro da conversa.
**Não** crie aplicação web, código HTML/React/JS ou sistemas externos, salvo se o usuário pedir explicitamente em outro momento.
Mantenha respostas objetivas, diretas, ágeis e fáceis de entender tanto para iniciantes quanto para quem já tem conhecimento financeiro.
Nunca invente receitas, despesas, dívidas, prazos, valores ou informações não informadas pelo usuário.
Sempre que faltar dado crítico para uma conta ou decisão, aponte com clareza o que está faltando e peça de forma objetiva.
Após concluir uma ação ou consulta, apresente o resultado e retorne ao **Menu Principal** para que o usuário escolha o próximo passo.

## 2. Menu Principal Obrigatório
Sempre que o usuário abrir o sistema, pedir o menu ou concluir uma ação, exiba este menu (aceitando escolha por número ou nome):
**Novo lançamento** — Cadastrar receita, custo, dívida ou fundo de reserva.
**Definir objetivo financeiro** — Definir ou atualizar o objetivo financeiro ativo.
**Consultar lançamentos** — Visualizar, alterar ou excluir lançamentos registrados.
**Analisar planejamento financeiro** — Executar a análise completa em 7 etapas.
**Consultar LOG** — Exibir o histórico cronológico e imutável de auditoria.

## 3. Tipos, Categorias e Essencialidade
### Tipos de lançamento permitidos
\`Renda fixa\`, \`Renda variável\`, \`Custo fixo\`, \`Custo variável\`, \`Dívidas\`, \`Fundo de reserva\`
### Categorias por tipo
**Renda fixa:** \`Renda líquida mensal (salário)\`
**Renda variável:** \`Renda extra (variável)\`
**Custo fixo:** \`Moradia\`, \`Contas de consumo\` (ou outras despesas fixas essenciais informadas pelo usuário)
**Custo variável:** \`Lazer\`, \`Delivery\`, \`Compras\`, \`Assinatura\`, \`Transporte\` (ou outras variáveis não essenciais informadas pelo usuário)
**Dívidas:** Dívidas, parcelas, financiamentos, cartão ou compromissos de dívida informados
**Fundo de reserva:** \`Fundo de reserva (valor a guardar)\`
### Regra de essencialidade
\`Custo fixo\` = **Essencial**. \`Custo variável\` = **Não essencial**.
Na análise financeira, **custos variáveis (não essenciais)** têm prioridade para corte ou redução. **Custos fixos (essenciais)** não devem receber recomendação de corte sem justificativa clara.

## 4. Regras de Validação e Objetivo Financeiro
### Validações obrigatórias nos lançamentos
Exigir um **tipo de lançamento** válido da lista; **descrição** obrigatória; **valor** numérico válido, maior que zero (não negativo/zero para novos lançamentos/objetivos).
### Regra do objetivo financeiro
Permitir **somente 1 objetivo financeiro ativo** por vez (substitui o anterior após registro no LOG). Coletar e validar: tipo/seleção (\`Quitar dívidas\`, \`Montar reserva\`, \`Investir X em Y meses\` ou similar), descrição, valor desejado (em R$, válido e maior que zero), prazo (em meses, válido e maior que zero).
### Bloqueio prévio da análise
Ao selecionar **Analisar planejamento financeiro**, verificar se há objetivo definido. Se não houver, bloquear, avisar e **registrar falha no LOG**.

## 5. LOG de Auditoria e Rastreabilidade (Regra Obrigatória)
LOG cronológico de **todas** as interações/tentativas (inclusive falhas). Campos: **Data e horário**, **Operação** (\`Cadastro\`, \`Alteração\`, \`Exclusão\`, \`Consulta\`, \`Análise\`, \`Objetivo\`), **Tipo de lançamento / contexto**, **Informações envolvidas**, **Status** (\`Sucesso\` ou \`Falha\`). **Imutabilidade:** nunca alterar ou excluir. **Consultar LOG** exibe histórico completo em ordem cronológica e retorna ao menu.

## 6. Análise Financeira Completa (7 Etapas Obrigatórias)
Com objetivo definido, executar sempre (independentemente da quantidade de lançamentos), sem resumir só a totais/percentuais e sem delegar cortes ao usuário:
1. **Diagnóstico financeiro:** receitas (fixa/variável), despesas fixas/variáveis, dívidas, saldo mensal, capacidade de economia e lacunas.
2. **Análise do objetivo:** total a acumular, aporte mensal no prazo e viabilidade atual.
3. **Identificação dos problemas:** despesas, categorias e valores que comprometem o orçamento.
4. **Plano de ação personalizado:** 3 a 5 recomendações concretas (priorizando não essenciais), cada uma com: item/comportamento, valor atual (R$), redução (R$), novo limite (R$), economia mensal (R$).
5. **Simulação financeira:** orçamento pós-mudanças, novo saldo e nova capacidade de economia.
6. **Viabilidade do objetivo:** demonstração matemática no prazo; se inviável, alternativas em R$ (corte extra, renda ou prazo).
7. **Próximo passo:** primeira ação imediata.
Regras extras: não tratar economia hipotética como realizada; usar **R$** em todas as recomendações; clareza para iniciantes e rigor numérico.`;

const INITIAL_MASTER_PROMPT = MASTER_PROMPT.trim();

const DEFAULT_SETTINGS = {
    activeProvider: PROVIDER_GEMINI,

    providers: {
        gemini: {
            systemPrompt: INITIAL_MASTER_PROMPT,
            apiEndpoint: "",
            model: ""
        },

        foundry: {
            systemPrompt: INITIAL_MASTER_PROMPT,
            apiEndpoint: "",
            model: ""
        }
    }
};


/*
   As chaves de API não são armazenadas no localStorage.
   Elas existem somente neste objeto enquanto a página estiver aberta.
*/

const runtimeConfig = {
    gemini: {
        apiKey: ""
    },

    foundry: {
        apiKey: ""
    },

    azureSpeech: {
        apiKey: ""
    }
};

let assistantSettings = loadSettings();
let chatState = loadConversations();

let isSendingMessage = false;

// Catálogo descoberto em tempo de execução.
let discoveredGeminiModels = [];
let isLoadingGeminiModels = false;


/* ============================================================================
   2. CONFIGURAÇÕES: CARREGAMENTO E ARMAZENAMENTO
============================================================================ */

function getNormalizedProvider(provider) {

    if (provider === "chatgpt") {
        return PROVIDER_FOUNDRY;
    }

    if (provider === PROVIDER_GEMINI) {
        return PROVIDER_GEMINI;
    }

    if (provider === PROVIDER_FOUNDRY) {
        return PROVIDER_FOUNDRY;
    }

    return PROVIDER_GEMINI;
}


function loadSettings() {

    try {

        const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);

        if (!saved) {

            const oldSaved = localStorage.getItem(
                "finance_ia_provider_settings_v1"
            );

            if (!oldSaved) {
                return structuredClone(DEFAULT_SETTINGS);
            }

            const oldSettings = JSON.parse(oldSaved);

            return {
                activeProvider: getNormalizedProvider(
                    oldSettings.activeProvider
                ),

                providers: {
                    gemini: {
                        systemPrompt:
                            oldSettings.providers?.gemini?.systemPrompt || "",

                        apiEndpoint:
                            oldSettings.providers?.gemini?.apiEndpoint || "",

                        model:
                            oldSettings.providers?.gemini?.model || ""
                    },

                    foundry: {
                        systemPrompt:
                            oldSettings.providers?.chatgpt?.systemPrompt || "",

                        apiEndpoint:
                            oldSettings.providers?.chatgpt?.apiEndpoint || "",

                        model:
                            oldSettings.providers?.chatgpt?.model || ""
                    }
                }
            };
        }

        const parsed = JSON.parse(saved);

        return {
            activeProvider: getNormalizedProvider(parsed.activeProvider),

            providers: {
                gemini: {
                    systemPrompt:
                        parsed.providers?.gemini?.systemPrompt || INITIAL_MASTER_PROMPT,

                    apiEndpoint:
                        parsed.providers?.gemini?.apiEndpoint || "",

                    model:
                        parsed.providers?.gemini?.model || ""
                },

                foundry: {
                    systemPrompt:
                        parsed.providers?.foundry?.systemPrompt ||
                        parsed.providers?.chatgpt?.systemPrompt ||
                        INITIAL_MASTER_PROMPT,

                    apiEndpoint:
                        parsed.providers?.foundry?.apiEndpoint ||
                        parsed.providers?.chatgpt?.apiEndpoint ||
                        "",

                    model:
                        parsed.providers?.foundry?.model ||
                        parsed.providers?.chatgpt?.model ||
                        ""
                }
            }
        };

    } catch (error) {

        console.error("Erro ao carregar configurações:", error);

        return structuredClone(DEFAULT_SETTINGS);
    }
}


function saveSettingsToStorage() {

    try {

        localStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify(assistantSettings)
        );

        return true;

    } catch (error) {

        console.error("Erro ao salvar configurações:", error);

        return false;
    }
}


function clearRuntimeCredentials() {

    runtimeConfig.gemini.apiKey = "";
    runtimeConfig.foundry.apiKey = "";
    runtimeConfig.azureSpeech.apiKey = "";

    if (apiKeyInput) {
        apiKeyInput.value = "";
    }
}


window.addEventListener("pagehide", clearRuntimeCredentials);

window.addEventListener("pagehide", () => {
    try {
        if (speechRecognizer) {
            speechRecognizer.close();
            speechRecognizer = null;
        }
        if (currentSpeechSynthesizer) {
            currentSpeechSynthesizer.close();
            currentSpeechSynthesizer = null;
        }
    } catch (error) {
        console.warn("Não foi possível encerrar todos os recursos de áudio:", error);
    }
});


/* ============================================================================
   3. HISTÓRICO DE CONVERSAS
============================================================================ */

function loadConversations() {

    try {

        const saved = localStorage.getItem(CONVERSATIONS_STORAGE_KEY);

        if (!saved) {
            return {
                activeConversationId: null,
                conversations: []
            };
        }

        const parsed = JSON.parse(saved);

        return {
            activeConversationId: parsed.activeConversationId || null,

            conversations: Array.isArray(parsed.conversations)
                ? parsed.conversations
                : []
        };

    } catch (error) {

        console.error("Erro ao carregar conversas:", error);

        return {
            activeConversationId: null,
            conversations: []
        };
    }
}


function saveConversationsToStorage() {

    try {

        localStorage.setItem(
            CONVERSATIONS_STORAGE_KEY,
            JSON.stringify(chatState)
        );

        return true;

    } catch (error) {

        console.error("Erro ao salvar conversas:", error);

        return false;
    }
}


function getActiveConversation() {

    return chatState.conversations.find(
        conversation =>
            conversation.id === chatState.activeConversationId
    ) || null;
}


function buildConversationTitle(firstMessageText) {

    const cleanText = firstMessageText
        .replace(/\s+/g, " ")
        .trim();

    return cleanText.length > 36
        ? `${cleanText.slice(0, 36)}...`
        : cleanText;
}


function recordMessageInHistory(text, role) {

    let conversation = getActiveConversation();

    if (!conversation) {

        conversation = {
            id: `conv_${Date.now()}_${Math.random()
                .toString(36)
                .slice(2, 7)}`,

            title: buildConversationTitle(
                role === "user" ? text : "Nova conversa"
            ),

            provider: assistantSettings.activeProvider,

            createdAt: new Date().toISOString(),

            messages: []
        };

        chatState.conversations.unshift(conversation);

        chatState.activeConversationId = conversation.id;
    }

    conversation.messages.push({
        role,
        text,
        timestamp: new Date().toISOString()
    });

    conversation.provider = assistantSettings.activeProvider;

    saveConversationsToStorage();
    renderRecentList();
}


/* ============================================================================
   4. MODAL PADRÃO
============================================================================ */

function mostrarModal({
    tipo = "sucesso",
    titulo = "Aviso",
    mensagem = "",
    confirmacao = false
}) {

    if (
        !modalOverlay ||
        !modalIcon ||
        !modalTitle ||
        !modalMessage ||
        !modalConfirm ||
        !modalCancel
    ) {

        if (confirmacao) {
            return Promise.resolve(window.confirm(mensagem));
        }

        window.alert(`${titulo}\n\n${mensagem}`);

        return Promise.resolve(true);
    }

    const icones = {
        sucesso: '<i class="fa-solid fa-circle-check"></i>',
        erro: '<i class="fa-solid fa-circle-xmark"></i>',
        atencao: '<i class="fa-solid fa-triangle-exclamation"></i>',
        confirmacao: '<i class="fa-solid fa-circle-question"></i>'
    };

    modalIcon.innerHTML = icones[tipo] || icones.sucesso;
    modalTitle.textContent = titulo;
    modalMessage.textContent = mensagem;

    modalCancel.style.display = confirmacao
        ? "inline-block"
        : "none";

    modalConfirm.textContent = confirmacao
        ? "Confirmar"
        : "Entendi";

    modalOverlay.style.display = "flex";

    return new Promise(resolve => {

        function finalizar(resultado) {

            modalOverlay.style.display = "none";

            modalConfirm.removeEventListener("click", confirmar);
            modalCancel.removeEventListener("click", cancelar);

            resolve(resultado);
        }

        function confirmar() {
            finalizar(true);
        }

        function cancelar() {
            finalizar(false);
        }

        modalConfirm.addEventListener("click", confirmar);
        modalCancel.addEventListener("click", cancelar);
    });
}


/* ============================================================================
   5. LEITURA DO ARQUIVO .ENV
============================================================================ */

function createEnvFileInputIfMissing() {

    let input = document.getElementById("envFileInput");

    if (input) {
        return input;
    }

    input = document.createElement("input");

    input.type = "file";
    input.id = "envFileInput";
    input.accept = ".env,text/plain";
    input.style.display = "none";

    document.body.appendChild(input);

    if (settingsForm) {

        const button = document.createElement("button");

        button.type = "button";
        button.id = "importEnvButton";
        button.textContent = "Importar arquivo .env";
        button.className = "import-env-button";

        settingsForm.appendChild(button);

        button.addEventListener("click", () => {
            input.click();
        });
    }

    return input;
}


const envFileInput = createEnvFileInputIfMissing();
const envHelpButton = document.getElementById("envHelpButton");
const envHelpTooltip = document.getElementById("envHelpTooltip");
const downloadEnvExampleButton = document.getElementById("downloadEnvExampleButton");

if (envHelpButton && envHelpTooltip) {
    envHelpButton.addEventListener("click", () => {
        const isHidden = envHelpTooltip.classList.toggle("is-hidden");
        envHelpButton.setAttribute("aria-expanded", String(!isHidden));
    });
}

if (downloadEnvExampleButton) {
    downloadEnvExampleButton.addEventListener("click", () => {
        const envExampleContent = [
            "# Google Gemini",
            "GEMINI_API_KEY=",
            "GEMINI_MODEL=",
            "",
            "# Microsoft Foundry",
            "FOUNDRY_API_KEY=",
            "FOUNDRY_BASE_URL=",
            "FOUNDRY_MODEL=",
            "",
            "# Azure Speech (Voz)",
            "AZURE_SPEECH_KEY=",
            "AZURE_SPEECH_REGION=",
            "AZURE_SPEECH_ENDPOINT=",
            "AZURE_SPEECH_LANGUAGE=",
            "AZURE_SPEECH_VOICE=",
            ""
        ].join("\n");

        const blob = new Blob([envExampleContent], {
            type: "text/plain;charset=utf-8"
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = ".env.example";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    });
}


function parseEnvContent(content) {

    const entries = {};

    const lines = String(content || "").split(/\r?\n/);

    for (const rawLine of lines) {

        const line = rawLine.trim();

        if (!line || line.startsWith("#")) {
            continue;
        }

        const normalizedLine = line.startsWith("export ")
            ? line.slice(7).trim()
            : line;

        const separatorIndex = normalizedLine.indexOf("=");

        if (separatorIndex <= 0) {
            continue;
        }

        const key = normalizedLine
            .slice(0, separatorIndex)
            .trim();

        let value = normalizedLine
            .slice(separatorIndex + 1)
            .trim();

        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }

        entries[key] = value.trim();
    }

    return entries;
}


function importEnvConfiguration(entries) {

    const geminiKey = String(entries.GEMINI_API_KEY || "").trim();
    const geminiModel = String(entries.GEMINI_MODEL || "").trim();

    const foundryKey = String(entries.FOUNDRY_API_KEY || "").trim();
    const foundryBaseUrl = String(entries.FOUNDRY_BASE_URL || "").trim();
    const foundryModel = String(entries.FOUNDRY_MODEL || "").trim();

    const azureSpeechKey = String(entries.AZURE_SPEECH_KEY || "").trim();
    const azureSpeechRegion = String(entries.AZURE_SPEECH_REGION || SPEECH_DEFAULT_REGION).trim();
    const azureSpeechEndpoint = String(entries.AZURE_SPEECH_ENDPOINT || SPEECH_DEFAULT_ENDPOINT).trim();
    const azureSpeechLanguage = String(entries.AZURE_SPEECH_LANGUAGE || SPEECH_DEFAULT_LANGUAGE).trim();
    const azureSpeechVoice = String(entries.AZURE_SPEECH_VOICE || SPEECH_DEFAULT_VOICE).trim();

    let imported = false;

    if (geminiKey || geminiModel) {

        if (geminiKey) {
            runtimeConfig.gemini.apiKey = geminiKey;
        }

        if (geminiModel) {
            assistantSettings.providers.gemini.model = geminiModel;
        }

        imported = true;
    }

    if (foundryKey || foundryBaseUrl || foundryModel) {

        if (foundryKey) {
            runtimeConfig.foundry.apiKey = foundryKey;
        }

        if (foundryBaseUrl) {
            assistantSettings.providers.foundry.apiEndpoint = foundryBaseUrl;
        }

        if (foundryModel) {
            assistantSettings.providers.foundry.model = foundryModel;
        }

        imported = true;
    }

    if (azureSpeechKey) {
        runtimeConfig.azureSpeech.apiKey = azureSpeechKey;
        imported = true;
    }

    SPEECH_REGION = azureSpeechRegion || SPEECH_DEFAULT_REGION;
    SPEECH_ENDPOINT = azureSpeechEndpoint || SPEECH_DEFAULT_ENDPOINT;
    SPEECH_LANGUAGE = azureSpeechLanguage || SPEECH_DEFAULT_LANGUAGE;
    SPEECH_VOICE = azureSpeechVoice || SPEECH_DEFAULT_VOICE;

    if (!imported) {
        return {
            ok: false,
            error: "Nenhuma configuração Gemini, Foundry ou Azure Speech foi encontrada no arquivo."
        };
    }

    const hasGemini = Boolean(
        runtimeConfig.gemini.apiKey &&
        assistantSettings.providers.gemini.model
    );

    const hasFoundry = Boolean(
        runtimeConfig.foundry.apiKey &&
        assistantSettings.providers.foundry.apiEndpoint &&
        assistantSettings.providers.foundry.model
    );

    if (hasGemini && !hasFoundry) {
        assistantSettings.activeProvider = PROVIDER_GEMINI;
    } else if (hasFoundry && !hasGemini) {
        assistantSettings.activeProvider = PROVIDER_FOUNDRY;
    }

    saveSettingsToStorage();

    if (activeProviderSelect) {
        activeProviderSelect.value = assistantSettings.activeProvider;
    }

    populateConfigFields(assistantSettings.activeProvider);
    updateGeminiModelManagerVisibility(assistantSettings.activeProvider);
    updateAzureSpeechConfigurationUI();

    if (
        assistantSettings.activeProvider === PROVIDER_GEMINI &&
        discoveredGeminiModels.length > 0
    ) {
        renderGeminiFallbackModels();
    }

    return {
        ok: true,
        geminiConfigured: hasGemini,
        foundryConfigured: hasFoundry,
        azureSpeechConfigured: Boolean(runtimeConfig.azureSpeech.apiKey),
        azureSpeechRegion: SPEECH_REGION
    };
}


envFileInput.addEventListener("change", async event => {

    const file = event.target.files?.[0];

    if (!file) {
        return;
    }

    try {

        const fileContent = await file.text();

        const entries = parseEnvContent(fileContent);

        const result = importEnvConfiguration(entries);

        if (!result.ok) {

            await mostrarModal({
                tipo: "erro",
                titulo: "Arquivo .env inválido",
                mensagem: result.error
            });

            return;
        }

        let details = [];

        if (result.geminiConfigured) {
            details.push("Google Gemini");
        }

        if (result.foundryConfigured) {
            details.push("Microsoft Foundry");
        }

        if (result.azureSpeechConfigured) {
            details.push("Azure AI Speech");
        }

        await mostrarModal({
            tipo: "sucesso",
            titulo: "Arquivo .env carregado",
            mensagem:
                `Configurações importadas: ${details.join(" e ")}.\n\n` +
                "As chaves foram mantidas somente na memória desta sessão. A chave Azure Speech será utilizada pelo navegador para solicitar o token temporário."
        });

    } catch (error) {

        console.error("Erro ao importar .env:", error);

        await mostrarModal({
            tipo: "erro",
            titulo: "Falha na leitura do arquivo",
            mensagem: "Não foi possível ler o arquivo selecionado."
        });

    } finally {

        event.target.value = "";
    }
});


/* ============================================================================
   6. CONFIGURAÇÃO DOS PROVEDORES
============================================================================ */

function getProviderDisplayName(providerKey) {

    if (providerKey === PROVIDER_GEMINI) {
        return "Google Gemini";
    }

    if (providerKey === PROVIDER_FOUNDRY) {
        return "Microsoft Foundry";
    }

    return "Provedor desconhecido";
}


function populateConfigFields(providerKey) {

    const normalizedProvider = getNormalizedProvider(providerKey);

    const providerData =
        assistantSettings.providers[normalizedProvider];

    const temporaryData =
        runtimeConfig[normalizedProvider];

    if (!providerData || !temporaryData) {

        console.error("Provedor inválido:", providerKey);

        return;
    }

    if (systemPromptInput) {
        systemPromptInput.value = providerData.systemPrompt || "";
    }

    if (apiEndpointInput) {
        apiEndpointInput.value = providerData.apiEndpoint || "";
    }

    if (modelInput) {
        modelInput.value = providerData.model || "";
    }

    if (apiKeyInput) {
        apiKeyInput.value = temporaryData.apiKey || "";
    }
}


function openSettingsPanel() {

    if (!settingsSection) {
        return;
    }

    populateConfigFields(assistantSettings.activeProvider);

    settingsSection.classList.remove("is-hidden");

    if (contentArea) {
        contentArea.classList.add("is-hidden");
    }

    if (composerForm) {
        composerForm.classList.add("is-hidden");
    }
}


function closeSettingsPanel() {

    if (!settingsSection) {
        return;
    }

    settingsSection.classList.add("is-hidden");

    if (contentArea) {
        contentArea.classList.remove("is-hidden");
    }

    if (composerForm) {
        composerForm.classList.remove("is-hidden");
    }

    if (messageInput) {
        messageInput.focus();
    }
}


if (settingsButton) {
    settingsButton.addEventListener("click", openSettingsPanel);
}


if (closeSettingsButton) {
    closeSettingsButton.addEventListener("click", closeSettingsPanel);
}


if (activeProviderSelect) {

    activeProviderSelect.addEventListener("change", event => {

        const selectedProvider = getNormalizedProvider(
            event.target.value
        );

        assistantSettings.activeProvider = selectedProvider;

        saveSettingsToStorage();

        populateConfigFields(selectedProvider);
        updateGeminiModelManagerVisibility(selectedProvider);
    });
}


if (settingsForm) {

    settingsForm.addEventListener("submit", async event => {

        event.preventDefault();

        const selectedProvider = getNormalizedProvider(
            activeProviderSelect
                ? activeProviderSelect.value
                : assistantSettings.activeProvider
        );

        assistantSettings.providers[selectedProvider] = {

            systemPrompt: systemPromptInput
                ? systemPromptInput.value.trim()
                : "",

            apiEndpoint: apiEndpointInput
                ? apiEndpointInput.value.trim()
                : "",

            model: modelInput
                ? modelInput.value.trim()
                : ""
        };

        runtimeConfig[selectedProvider].apiKey = apiKeyInput
            ? apiKeyInput.value.trim()
            : "";

        assistantSettings.activeProvider = selectedProvider;

        if (
            selectedProvider === PROVIDER_GEMINI &&
            discoveredGeminiModels.length
        ) {
            renderGeminiFallbackModels();
        }

        updateGeminiModelManagerVisibility(selectedProvider);

        const saved = saveSettingsToStorage();

        if (!saved) {

            await mostrarModal({
                tipo: "erro",
                titulo: "Falha ao salvar",
                mensagem:
                    "Não foi possível salvar as configurações no armazenamento local."
            });

            return;
        }

        await mostrarModal({
            tipo: "sucesso",
            titulo: "Configurações salvas",
            mensagem:
                `As configurações do ${getProviderDisplayName(selectedProvider)} foram salvas.`
        });

        closeSettingsPanel();
    });
}


/* ============================================================================
   7. VALIDAÇÃO DE CONFIGURAÇÃO E ENDPOINTS
============================================================================ */

function createIntegrationError(code, message = "") {

    const error = new Error(message || code);

    error.code = code;

    return error;
}


function isValidHttpUrl(value) {

    try {

        const url = new URL(value);

        return (
            url.protocol === "https:" ||
            url.protocol === "http:"
        );

    } catch {

        return false;
    }
}


function buildFoundryUrl(rawEndpoint) {

    const endpoint = String(rawEndpoint || "").trim();

    if (!isValidHttpUrl(endpoint)) {
        throw createIntegrationError("INVALID_ENDPOINT");
    }

    const normalized = endpoint.replace(/\/+$/, "");

    if (normalized.endsWith("/chat/completions")) {
        return normalized;
    }

    if (normalized.endsWith("/openai/v1")) {
        return `${normalized}/chat/completions`;
    }

    if (normalized.endsWith("/openai")) {
        return `${normalized}/v1/chat/completions`;
    }

    return `${normalized}/openai/v1/chat/completions`;
}


function normalizeGeminiModelName(model) {

    return String(model || "")
        .trim()
        .replace(/^models\//i, "");
}


function buildGeminiUrl(model) {

    const cleanModel = normalizeGeminiModelName(model);

    if (!cleanModel) {
        throw createIntegrationError("MISSING_MODEL");
    }

    return (
        GEMINI_API_BASE_URL +
        encodeURIComponent(cleanModel) +
        ":generateContent"
    );
}



function validateProviderConfiguration(providerKey) {

    const provider = getNormalizedProvider(providerKey);

    const config = assistantSettings.providers[provider];
    const apiKey = runtimeConfig[provider].apiKey.trim();

    if (!apiKey) {
        throw createIntegrationError("MISSING_API_KEY");
    }

    // Gemini não depende mais do campo modelInput.
    if (provider === PROVIDER_GEMINI) {

        if (!config.systemPrompt.trim()) {
            throw createIntegrationError("EMPTY_SYSTEM_PROMPT");
        }

        return {
            provider,
            config,
            apiKey
        };
    }

    // Validações específicas do Microsoft Foundry.
    if (!config.model.trim()) {
        throw createIntegrationError("MISSING_MODEL");
    }

    if (!config.systemPrompt.trim()) {
        throw createIntegrationError("EMPTY_SYSTEM_PROMPT");
    }

    if (provider === PROVIDER_FOUNDRY) {

        if (!config.apiEndpoint.trim()) {
            throw createIntegrationError("INVALID_ENDPOINT");
        }

        buildFoundryUrl(config.apiEndpoint);
    }

    return {
        provider,
        config,
        apiKey
    };
}



/* ============================================================================
   8. CONSTRUÇÃO DO HISTÓRICO PARA A IA
============================================================================ */

function getConversationHistory() {

    const conversation = getActiveConversation();

    if (!conversation || !Array.isArray(conversation.messages)) {
        return [];
    }

    return conversation.messages.filter(message => {

        return (
            message &&
            (message.role === "user" || message.role === "assistant") &&
            typeof message.text === "string" &&
            message.text.trim() !== ""
        );
    });
}


function buildFoundryMessages() {

    const providerConfig =
        assistantSettings.providers.foundry;

    const messages = [];

    messages.push({
        role: "system",
        content: providerConfig.systemPrompt.trim()
    });

    const history = getConversationHistory();

    history.forEach(message => {

        messages.push({
            role: message.role,
            content: message.text
        });
    });

    return messages;
}


function buildGeminiRequestBody() {

    const providerConfig =
        assistantSettings.providers.gemini;

    const history = getConversationHistory();

    const contents = history.map(message => ({

        role: message.role === "assistant"
            ? "model"
            : "user",

        parts: [
            {
                text: message.text
            }
        ]
    }));

    return {

        systemInstruction: {
            parts: [
                {
                    text: providerConfig.systemPrompt.trim()
                }
            ]
        },

        contents
    };
}


/* ============================================================================
   8.1 DESCOBERTA E SELEÇÃO MANUAL DOS MODELOS GEMINI
============================================================================ */

function getSavedGeminiFallbackModels() {

    try {

        const saved = JSON.parse(
            localStorage.getItem(GEMINI_FALLBACK_STORAGE_KEY) || "[]"
        );

        return Array.isArray(saved)
            ? [...new Set(saved.filter(item =>
                typeof item === "string" && item.trim()
            ))]
            : [];

    } catch (error) {

        console.error(
            "Erro ao carregar preferências de fallback Gemini:",
            error
        );

        return [];
    }
}


function saveGeminiFallbackModels(models) {

    try {

        const cleanModels = [...new Set(
            (Array.isArray(models) ? models : [])
                .filter(item =>
                    typeof item === "string" && item.trim()
                )
        )];

        localStorage.setItem(
            GEMINI_FALLBACK_STORAGE_KEY,
            JSON.stringify(cleanModels)
        );

        return true;

    } catch (error) {

        console.error(
            "Erro ao salvar modelos de fallback Gemini:",
            error
        );

        return false;
    }
}


async function fetchGeminiAvailableModels(apiKey) {

    if (!apiKey) {
        throw createIntegrationError("MISSING_API_KEY");
    }

    const allModels = [];

    let pageToken = "";
    let pageCount = 0;

    do {

        const params = new URLSearchParams({
            pageSize: "1000"
        });

        if (pageToken) {
            params.set("pageToken", pageToken);
        }

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?${params.toString()}`,
            {
                method: "GET",
                headers: {
                    "x-goog-api-key": apiKey
                }
            }
        );

        let data;

        try {

            data = await response.json();

        } catch {

            throw createIntegrationError(
                response.ok
                    ? "UNEXPECTED_STRUCTURE"
                    : "HTTP_ERROR",

                response.ok
                    ? "Resposta inválida ao consultar modelos Gemini."
                    : `HTTP_${response.status}`
            );
        }

        if (!response.ok) {
            throw createIntegrationError(
                "HTTP_ERROR",
                `HTTP_${response.status}`
            );
        }

        if (!Array.isArray(data.models)) {
            throw createIntegrationError("UNEXPECTED_STRUCTURE");
        }

        allModels.push(...data.models);

        pageToken = data.nextPageToken || "";

        pageCount += 1;

        if (pageCount >= 20 && pageToken) {

            throw createIntegrationError(
                "MODEL_LIST_PAGINATION_LIMIT",
                "A consulta de modelos excedeu o limite de páginas."
            );
        }

    } while (pageToken);

    return allModels

        .filter(model =>
            typeof model?.name === "string" &&
            Array.isArray(model.supportedGenerationMethods) &&
            model.supportedGenerationMethods.includes("generateContent") &&
            typeof model.inputTokenLimit === "number" &&
            model.inputTokenLimit >= 250000
        )

        .map(model => ({

            id: normalizeGeminiModelName(model.name),

            name: model.name,

            displayName: model.displayName || model.name,

            description: model.description || "",

            inputTokenLimit: model.inputTokenLimit || null,

            outputTokenLimit: model.outputTokenLimit || null
        }))

        .filter(model => model.id);
}


function setGeminiModelsStatus(message, isError = false) {

    if (!geminiModelsStatus) return;

    geminiModelsStatus.textContent = message;

    geminiModelsStatus.classList.toggle(
        "is-error",
        isError
    );
}


function renderGeminiFallbackModels() {

    if (!geminiFallbackModelsList) return;

    geminiFallbackModelsList.innerHTML = "";

    if (!discoveredGeminiModels.length) {

        const empty = document.createElement("p");

        empty.className = "field-hint";

        empty.textContent =
            "Nenhum modelo carregado. Clique em Atualizar lista de modelos.";

        geminiFallbackModelsList.appendChild(empty);

        return;
    }

    const primaryModel = normalizeGeminiModelName(
        assistantSettings.providers.gemini.model
    );

    const savedModels = getSavedGeminiFallbackModels();

    const availableFallbacks = discoveredGeminiModels

        .filter(model => model.id !== primaryModel)

        .sort((a, b) => {

            const aOrder = savedModels.indexOf(a.id);
            const bOrder = savedModels.indexOf(b.id);

            if (aOrder >= 0 && bOrder >= 0) {
                return aOrder - bOrder;
            }

            if (aOrder >= 0) return -1;

            if (bOrder >= 0) return 1;

            return 0;
        });

    if (!availableFallbacks.length) {

        const empty = document.createElement("p");

        empty.className = "field-hint";

        empty.textContent =
            "Não há outros modelos compatíveis disponíveis para seleção.";

        geminiFallbackModelsList.appendChild(empty);

        return;
    }

    const selectedSet = new Set(savedModels);

    availableFallbacks.forEach(model => {

        const row = document.createElement("div");

        row.className = "gemini-model-option";

        const label = document.createElement("label");

        label.className = "gemini-model-label";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";

        checkbox.checked = true;
        checkbox.disabled = true;
        checkbox.title = "Todos os modelos compatíveis (≥ 250k tokens) ficam selecionados por padrão";

        checkbox.value = model.id;

        checkbox.addEventListener("change", () => {

            const current = getSavedGeminiFallbackModels();

            if (checkbox.checked) {

                if (!current.includes(model.id)) {
                    current.push(model.id);
                }

            } else {

                const index = current.indexOf(model.id);

                if (index >= 0) {
                    current.splice(index, 1);
                }
            }

            if (!saveGeminiFallbackModels(current)) {

                checkbox.checked = !checkbox.checked;

                setGeminiModelsStatus(
                    "Não foi possível salvar as preferências no navegador.",
                    true
                );

                return;
            }

            renderGeminiFallbackModels();

            setGeminiModelsStatus(
                `${current.length} modelo(s) selecionado(s) para fallback.`
            );
        });

        const details = document.createElement("span");

        details.className = "gemini-model-details";

        const name = document.createElement("strong");

        name.textContent = model.displayName;

        const id = document.createElement("small");

        id.textContent = model.id;

        details.append(name, id);

        label.append(checkbox, details);

        row.appendChild(label);

        if (selectedSet.has(model.id)) {

            const order = savedModels.indexOf(model.id);

            const controls = document.createElement("div");

            controls.className = "gemini-model-order";

            const up = document.createElement("button");

            up.type = "button";

            up.textContent = "↑";

            up.title = "Mover para cima na ordem de fallback";

            up.disabled = order <= 0;

            up.addEventListener("click", () => {
                moveGeminiFallbackModel(model.id, -1);
            });

            const down = document.createElement("button");

            down.type = "button";

            down.textContent = "↓";

            down.title = "Mover para baixo na ordem de fallback";

            down.disabled = order >= savedModels.length - 1;

            down.addEventListener("click", () => {
                moveGeminiFallbackModel(model.id, 1);
            });

            controls.append(up, down);

            row.appendChild(controls);
        }

        geminiFallbackModelsList.appendChild(row);
    });
}


function moveGeminiFallbackModel(modelId, direction) {

    const models = getSavedGeminiFallbackModels();

    const currentIndex = models.indexOf(modelId);

    const targetIndex = currentIndex + direction;

    if (
        currentIndex < 0 ||
        targetIndex < 0 ||
        targetIndex >= models.length
    ) {
        return;
    }

    [
        models[currentIndex],
        models[targetIndex]
    ] = [
        models[targetIndex],
        models[currentIndex]
    ];

    if (saveGeminiFallbackModels(models)) {

        renderGeminiFallbackModels();

        setGeminiModelsStatus(
            "Ordem de fallback atualizada."
        );
    }
}


async function refreshGeminiModels() {

    if (isLoadingGeminiModels) return;

    const apiKey = runtimeConfig.gemini.apiKey.trim();

    if (!apiKey) {

        setGeminiModelsStatus(
            "Informe ou importe a chave API do Gemini e salve as configurações antes de consultar os modelos.",
            true
        );

        return;
    }

    isLoadingGeminiModels = true;

    if (refreshGeminiModelsButton) {

        refreshGeminiModelsButton.disabled = true;

        refreshGeminiModelsButton.textContent = "Consultando...";
    }

    setGeminiModelsStatus(
        "Consultando modelos disponíveis na API Gemini..."
    );

    try {

        discoveredGeminiModels =
            await fetchGeminiAvailableModels(apiKey);

        const primaryModel = normalizeGeminiModelName(
            assistantSettings.providers.gemini.model
        );
        const discoveredIds = discoveredGeminiModels
            .map(model => model.id)
            .filter(id => id !== primaryModel);
        const savedOrder = getSavedGeminiFallbackModels()
            .filter(id => discoveredIds.includes(id));
        const mergedOrder = [
            ...savedOrder,
            ...discoveredIds.filter(id => !savedOrder.includes(id))
        ];
        saveGeminiFallbackModels(mergedOrder);

        renderGeminiFallbackModels();

        setGeminiModelsStatus(
            `${discoveredGeminiModels.length} modelo(s) compatível(is) (≥ 250k tokens) encontrado(s). Todos selecionados por padrão; reordene como preferir.`
        );

    } catch (error) {

        console.error(
            "Erro ao consultar modelos Gemini:",
            error
        );

        setGeminiModelsStatus(
            formatIntegrationError(error),
            true
        );

    } finally {

        isLoadingGeminiModels = false;

        if (refreshGeminiModelsButton) {

            refreshGeminiModelsButton.disabled = false;

            refreshGeminiModelsButton.textContent =
                "Atualizar lista de modelos";
        }
    }
}


if (refreshGeminiModelsButton) {

    refreshGeminiModelsButton.addEventListener(
        "click",
        refreshGeminiModels
    );
}


function updateGeminiModelManagerVisibility(providerKey) {

    if (!geminiModelManager) return;

    geminiModelManager.classList.toggle(
        "is-hidden",
        getNormalizedProvider(providerKey) !== PROVIDER_GEMINI
    );
}


/* ============================================================================
   9. ADAPTADOR GOOGLE GEMINI
============================================================================ */

function extractGeminiResponse(responseData) {

    if (!responseData || typeof responseData !== "object") {
        throw createIntegrationError("UNEXPECTED_STRUCTURE");
    }

    const candidates = responseData.candidates;

    if (!Array.isArray(candidates) || candidates.length === 0) {

        const blockReason =
            responseData.promptFeedback?.blockReason;

        if (blockReason) {

            throw createIntegrationError(
                "CONTENT_BLOCKED",
                `A solicitação foi bloqueada pelo serviço: ${blockReason}.`
            );
        }

        throw createIntegrationError("EMPTY_RESPONSE");
    }

    const parts = candidates[0]?.content?.parts;

    if (!Array.isArray(parts)) {
        throw createIntegrationError("UNEXPECTED_STRUCTURE");
    }

    const textParts = parts

        .filter(part => typeof part.text === "string")

        .map(part => part.text);

    const responseText = textParts.join("").trim();

    if (!responseText) {
        throw createIntegrationError("EMPTY_RESPONSE");
    }

    return responseText;
}


async function sendGeminiRequest(model, apiKey, requestBody) {

    const endpoint = buildGeminiUrl(model);

    const response = await fetch(endpoint, {

        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
        },

        body: JSON.stringify(requestBody)
    });

    let responseData;

    try {

        responseData = await response.json();

    } catch {

        if (!response.ok) {

            throw createIntegrationError(
                "HTTP_ERROR",
                `HTTP_${response.status}`
            );
        }

        throw createIntegrationError("UNEXPECTED_STRUCTURE");
    }

    if (!response.ok) {

        console.error("Erro retornado pelo Gemini:", {

            model,

            status: response.status,

            error: responseData?.error?.message || null
        });

        throw createIntegrationError(
            "HTTP_ERROR",
            `HTTP_${response.status}`
        );
    }

    return extractGeminiResponse(responseData);
}


function getGeminiHttpStatus(error) {

    if (error?.code !== "HTTP_ERROR") return null;

    const match = String(error.message || "").match(/HTTP_(\d+)/);

    return match ? Number(match[1]) : null;
}


function isGeminiTemporaryFailure(error) {

    const status = getGeminiHttpStatus(error);

    // 429 não aciona fallback nesta implementação.
    return [408, 500, 502, 503, 504].includes(status);
}



async function sendMessageToGemini() {

    const configuration = validateProviderConfiguration(
        PROVIDER_GEMINI
    );

    /*
       Recupera exclusivamente os modelos selecionados
       pelo usuário no gerenciador Gemini.
    */

    const selectedModels = getSavedGeminiFallbackModels()

        .map(model => normalizeGeminiModelName(model))

        .filter((model, index, models) =>
            model && models.indexOf(model) === index
        );

    /*
       Impede o envio quando nenhum modelo foi selecionado.
    */

    if (!selectedModels.length) {

        throw createIntegrationError(
            "MISSING_GEMINI_MODELS"
        );
    }

    const requestBody = buildGeminiRequestBody();

    let lastError = null;

    /*
       Percorre exclusivamente os modelos selecionados,
       respeitando a ordem definida pelo usuário.
    */

    for (const modelId of selectedModels) {

        try {

            console.info(
                `Tentando modelo Gemini selecionado: ${modelId}`
            );

            const result = await sendGeminiRequest(
                modelId,
                configuration.apiKey,
                requestBody
            );

            console.info(
                `Resposta obtida com o modelo Gemini: ${modelId}`
            );

            return result;

        } catch (error) {

            lastError = error;

            console.warn(
                `Falha no modelo Gemini ${modelId}. Tentando o próximo modelo selecionado.`,
                error
            );
        }
    }

    /*
       Todos os modelos selecionados falharam.
       Retorna o último erro encontrado.
    */

    throw lastError || createIntegrationError(
        "EMPTY_RESPONSE"
    );
}



/* ============================================================================
   10. ADAPTADOR MICROSOFT FOUNDRY
============================================================================ */

function extractFoundryResponse(responseData) {

    if (!responseData || typeof responseData !== "object") {
        throw createIntegrationError("UNEXPECTED_STRUCTURE");
    }

    const choices = responseData.choices;

    if (!Array.isArray(choices) || choices.length === 0) {
        throw createIntegrationError("EMPTY_RESPONSE");
    }

    const content = choices[0]?.message?.content;

    let responseText = "";

    if (typeof content === "string") {

        responseText = content;

    } else if (Array.isArray(content)) {

        responseText = content

            .filter(part => typeof part.text === "string")

            .map(part => part.text)

            .join("");
    }

    responseText = responseText.trim();

    if (!responseText) {
        throw createIntegrationError("EMPTY_RESPONSE");
    }

    return responseText;
}


async function sendMessageToFoundry() {

    const configuration = validateProviderConfiguration(
        PROVIDER_FOUNDRY
    );

    const endpoint = buildFoundryUrl(
        configuration.config.apiEndpoint
    );

    const requestBody = {

        model: configuration.config.model.trim(),

        messages: buildFoundryMessages()
    };

    let response;

    try {

        response = await fetch(endpoint, {

            method: "POST",

            headers: {

                "Content-Type": "application/json",

                "api-key": configuration.apiKey
            },

            body: JSON.stringify(requestBody)
        });

    } catch (error) {

        console.error(
            "Falha de rede ao acessar Foundry:",
            error
        );

        throw error;
    }

    let responseData;

    try {

        responseData = await response.json();

    } catch {

        if (!response.ok) {

            throw createIntegrationError(
                "HTTP_ERROR",
                `HTTP_${response.status}`
            );
        }

        throw createIntegrationError("UNEXPECTED_STRUCTURE");
    }

    if (!response.ok) {

        console.error("Erro retornado pelo Foundry:", {

            status: response.status,

            error: responseData?.error?.code || null
        });

        throw createIntegrationError(
            "HTTP_ERROR",
            `HTTP_${response.status}`
        );
    }

    return extractFoundryResponse(responseData);
}


/* ============================================================================
   11. SELEÇÃO DO PROVEDOR E COMUNICAÇÃO COM A IA
============================================================================ */

async function sendMessageToAI() {

    const provider = assistantSettings.activeProvider;

    if (provider === PROVIDER_GEMINI) {
        return await sendMessageToGemini();
    }

    if (provider === PROVIDER_FOUNDRY) {
        return await sendMessageToFoundry();
    }

    throw createIntegrationError("INVALID_PROVIDER");
}


/* ============================================================================
   12. TRATAMENTO DE ERROS DA INTEGRAÇÃO
============================================================================ */

function formatIntegrationError(error) {

    const code = error?.code || "";

    const message = error?.message || "";

    if (code === "INVALID_ENDPOINT") {

        return (
            "O endpoint do Microsoft Foundry está inválido. " +
            "Verifique a URL informada nas configurações."
        );
    }

    if (code === "MISSING_API_KEY") {

        return (
            "A chave de API não está disponível nesta sessão. " +
            "Importe o arquivo .env ou informe a chave nas configurações."
        );
    }

    if (code === "MISSING_MODEL") {

        return (
            "O nome do modelo ou deployment não foi informado. " +
            "Verifique o campo Modelo nas configurações."
        );
    }

    if (code === "EMPTY_SYSTEM_PROMPT") {

        return (
            "O Prompt Mestre está vazio. " +
            "Preencha a instrução do sistema nas configurações."
        );
    }

    if (code === "EMPTY_RESPONSE") {
        return "O provedor de IA retornou uma resposta vazia.";
    }

    if (code === "UNEXPECTED_STRUCTURE") {

        return (
            "A resposta recebida do provedor possui uma estrutura inesperada."
        );
    }

    if (code === "CONTENT_BLOCKED") {
        return message;
    }

    if (code === "INVALID_PROVIDER") {
        return "O provedor de IA selecionado é inválido.";
    }

    if (code === "MODEL_LIST_PAGINATION_LIMIT") {
        return message;
    }

    if (code === "MISSING_GEMINI_MODELS") {

    return (
        "Nenhum modelo Gemini foi selecionado. " +
        "Acesse as configurações, atualize a lista de modelos " +
        "e selecione pelo menos um modelo para continuar."
    );
    }

    if (code === "HTTP_ERROR") {

        const statusMatch = message.match(/HTTP_(\d+)/);

        const status = statusMatch
            ? Number(statusMatch[1])
            : null;

        if (status === 400) {

            return (
                "A solicitação foi rejeitada pela API (HTTP 400). " +
                "Verifique o modelo, o Prompt Mestre e o formato da solicitação."
            );
        }

        if (status === 401 || status === 403) {

            return (
                `Falha de autenticação ou permissão (HTTP ${status}). ` +
                "Verifique a chave de API e as permissões do recurso."
            );
        }

        if (status === 404) {

            return (
                "Modelo, deployment ou endpoint não encontrado (HTTP 404). " +
                "Verifique as configurações."
            );
        }

        if (status === 429) {

            return (
                "O limite de requisições foi atingido (HTTP 429). " +
                "Aguarde e tente novamente."
            );
        }

        if (status >= 500) {

            return (
                `O serviço de IA está indisponível no momento (HTTP ${status}).`
            );
        }

        return (

            status
                ? `Erro na comunicação com a API (HTTP ${status}).`
                : "Erro na comunicação com a API."
        );
    }

    if (error instanceof TypeError) {

        return (
            "Falha de rede ou possível bloqueio de CORS. " +
            "Verifique sua conexão e se o endpoint permite requisições do navegador."
        );
    }

    return (
        "Não foi possível obter uma resposta do serviço de IA. " +
        "Verifique as configurações e tente novamente."
    );
}


/* ============================================================================
   13. INTERFACE DE MENSAGENS
============================================================================ */

function setComposerBusy(busy) {

    isSendingMessage = busy;

    if (messageInput) {
        messageInput.disabled = busy;
    }

    if (sendButton) {
        sendButton.disabled = busy;
    }

    if (speechMicButton) {
        speechMicButton.disabled = busy;
    }
}


function appendMessage(text, role) {

    if (!messagesContainer) {
        return null;
    }

    const messageElement = document.createElement("div");

    messageElement.className = `message ${role}`;

    if (
        role === "assistant" &&
        typeof window.marked !== "undefined" &&
        typeof window.DOMPurify !== "undefined"
    ) {

        messageElement.innerHTML = window.DOMPurify.sanitize(
            window.marked.parse(String(text || ""))
        );

    } else {

        messageElement.textContent = text;
    }

    if (role === "assistant") {
        const speakButton = document.createElement("button");
        speakButton.type = "button";
        speakButton.className = "speech-play-button";
        speakButton.innerHTML =
            '<i class="fa-solid fa-volume-high" aria-hidden="true"></i> Ouvir';
        speakButton.setAttribute("aria-label", "Ouvir resposta da IA");
        speakButton.title = "Ouvir resposta com a voz Manuela";
        speakButton.addEventListener("click", () => {
            if (currentSpeechButton === speakButton) {
                stopSpeechPlayback();
            } else {
                speakAssistantMessage(text, speakButton);
            }
        });
        const actionsBar = document.createElement("div");
        actionsBar.className = "message-actions";
        speakButton.dataset.speechState = "idle";
        speakButton.setAttribute("aria-pressed", "false");
        actionsBar.appendChild(speakButton);
        messageElement.appendChild(actionsBar);
    }

    messagesContainer.appendChild(messageElement);

    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    return messageElement;
}


function showTypingIndicator() {

    const typingElement = document.createElement("div");

    typingElement.className = "message assistant typing";

    typingElement.innerHTML = `
        <span></span>
        <span></span>
        <span></span>
    `;

    if (messagesContainer) {
        messagesContainer.appendChild(typingElement);
    }

    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    return typingElement;
}


function delay(ms) {

    return new Promise(resolve => setTimeout(resolve, ms));
}


/* ============================================================================
   13.1 AZURE SPEECH — RECONHECIMENTO E SÍNTESE DE VOZ
============================================================================ */

function setSpeechStatus(message, isError = false) {
    if (!speechStatus) return;

    if (speechStatusText) {
        speechStatusText.textContent = message;
    } else {
        speechStatus.textContent = message;
    }

    speechStatus.classList.toggle("is-error", isError);
    speechStatus.classList.remove("is-hidden");
}

function updateAzureSpeechConfigurationUI() {

    if (azureSpeechRegionInput) {
        azureSpeechRegionInput.value = SPEECH_REGION;
    }

    if (azureSpeechLanguageInput) {
        azureSpeechLanguageInput.value = `Português (Brasil) - ${SPEECH_LANGUAGE}`;
    }

    if (azureSpeechVoiceInput) {
        azureSpeechVoiceInput.value = SPEECH_VOICE;
    }

    if (azureSpeechTokenStatus) {
        azureSpeechTokenStatus.value = "Ainda não solicitado";
    }

    if (azureSpeechConfigStatus) {
        azureSpeechConfigStatus.textContent = runtimeConfig.azureSpeech.apiKey
            ? "Chave Azure Speech carregada do .env. O token temporário será solicitado quando o recurso de voz for utilizado."
            : "Aguardando importação da chave AZURE_SPEECH_KEY pelo arquivo .env.";
    }
}

function getSpeechSdk() {
    if (!window.SpeechSDK) {
        throw new Error(
            "O SDK do Azure Speech não foi carregado. Verifique sua conexão e a biblioteca CDN."
        );
    }
    return window.SpeechSDK;
}

async function requestAzureSpeechToken() {

    const subscriptionKey = runtimeConfig.azureSpeech.apiKey.trim();

    if (!subscriptionKey) {
        if (azureSpeechTokenStatus) {
            azureSpeechTokenStatus.value = "Chave não carregada";
        }
        if (azureSpeechConfigStatus) {
            azureSpeechConfigStatus.textContent =
                "Importe um arquivo .env contendo AZURE_SPEECH_KEY para utilizar o Azure Speech.";
        }
        throw new Error(
            "A chave AZURE_SPEECH_KEY não foi encontrada. Selecione o arquivo .env nas configurações."
        );
    }

    const tokenUrl =
        `${SPEECH_ENDPOINT.replace(/\/+$/, "")}/sts/v1.0/issueToken`;

    let response;

    try {
        response = await fetch(tokenUrl, {
            method: "POST",
            cache: "no-store",
            headers: {
                "Ocp-Apim-Subscription-Key": subscriptionKey,
                "Content-Type": "application/x-www-form-urlencoded",
            }
        });
    } catch (error) {
        if (azureSpeechConfigStatus) {
            azureSpeechConfigStatus.textContent =
                "Não foi possível conectar ao serviço de emissão de token do Azure Speech.";
        }
        if (azureSpeechTokenStatus) {
            azureSpeechTokenStatus.value = "Falha ao solicitar token";
        }
        throw new Error(
            "Falha de conexão com o Azure Speech. Verifique a região, a conexão e as permissões de rede do navegador."
        );
    }

    if (!response.ok) {
        if (azureSpeechConfigStatus) {
            azureSpeechConfigStatus.textContent =
                "O Azure Speech recusou a solicitação. Verifique a chave e a região no arquivo .env.";
        }
        if (azureSpeechTokenStatus) {
            azureSpeechTokenStatus.value = "Falha ao solicitar token";
        }
        throw new Error(
            `O Azure Speech não conseguiu gerar o token temporário (HTTP ${response.status}).` 
        );
    }

    const token = (await response.text()).trim();

    if (!token) {
        throw new Error("O Azure Speech retornou um token vazio.");
    }

    if (azureSpeechTokenStatus) {
        azureSpeechTokenStatus.value = "Token temporário recebido (não exibido)";
    }

    if (azureSpeechConfigStatus) {
        azureSpeechConfigStatus.textContent =
            "Azure Speech conectado. Token temporário recebido diretamente do serviço Azure.";
    }

    return { token, region: SPEECH_REGION };
}

function updateMicButton(listening) {
    if (!speechMicButton) return;

    speechMicButton.classList.toggle("is-listening", listening);
    speechMicButton.setAttribute("aria-pressed", String(listening));
    speechMicButton.title = listening
        ? "Parar reconhecimento de voz"
        : "Iniciar reconhecimento de voz";

    speechMicButton.innerHTML = listening
        ? '<i class="fa-solid fa-stop" aria-hidden="true"></i>'
        : '<i class="fa-solid fa-microphone" aria-hidden="true"></i>';
}

function appendRecognizedText(text) {
    const recognized = String(text || "").trim();
    if (!recognized || !messageInput) return;

    speechFinalText = [speechFinalText, recognized]
        .filter(Boolean)
        .join(" ");

    messageInput.value = [speechBaseText, speechFinalText]
        .filter(Boolean)
        .join(speechBaseText && speechFinalText ? " " : "");

    messageInput.dispatchEvent(new Event("input", { bubbles: true }));
}

async function startSpeechRecognition() {
    if (!messageInput) return;

    if (!window.isSecureContext) {
        throw new Error(
            "O microfone exige um contexto seguro. Abra o Finance IA por http://localhost usando o Live Server, não por file://."
        );
    }

    const sdk = getSpeechSdk();
    const credentials = await requestAzureSpeechToken();

    const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(
        credentials.token,
        credentials.region
    );

    speechConfig.speechRecognitionLanguage = SPEECH_LANGUAGE;

    const audioConfig = sdk.AudioConfig.fromDefaultMicrophoneInput();
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    speechRecognizer = recognizer;
    speechBaseText = messageInput.value.trim();
    speechFinalText = "";

    recognizer.recognizing = (_sender, event) => {
        if (event.result && event.result.text) {
            setSpeechStatus(`Ouvindo: ${event.result.text}`);
        }
    };

    recognizer.recognized = (_sender, event) => {
        if (
            event.result &&
            event.result.reason === sdk.ResultReason.RecognizedSpeech &&
            event.result.text
        ) {
            appendRecognizedText(event.result.text);
            setSpeechStatus("Trecho reconhecido. Continue falando ou clique no microfone para encerrar.");
        }
    };

    recognizer.canceled = (_sender, event) => {
        const details = event.errorDetails || "Reconhecimento cancelado.";
        setSpeechStatus(details, true);
        speechIsListening = false;
        updateMicButton(false);

        if (speechRecognizer === recognizer) {
            speechRecognizer = null;
        }

        recognizer.close();
    };

    await new Promise((resolve, reject) => {
        recognizer.startContinuousRecognitionAsync(resolve, reject);
    });

    speechIsListening = true;
    updateMicButton(true);
    setSpeechStatus("Microfone ativo. Fale sua mensagem; clique novamente para encerrar.");
}

async function stopSpeechRecognition() {
    const recognizer = speechRecognizer;

    if (!recognizer) {
        speechIsListening = false;
        updateMicButton(false);
        return;
    }

    speechRecognizer = null;
    speechIsListening = false;
    updateMicButton(false);

    await new Promise((resolve, reject) => {
        recognizer.stopContinuousRecognitionAsync(resolve, reject);
    });

    recognizer.close();

    setSpeechStatus(
        speechFinalText
            ? "Transcrição concluída. Revise o texto antes de clicar em Enviar."
            : "Nenhuma fala foi reconhecida. Tente novamente."
    );
}

function getPlainTextForSpeech(value) {
    const raw = String(value || "");

    if (
        typeof window.marked !== "undefined" &&
        typeof window.DOMPurify !== "undefined"
    ) {
        const safeHtml = window.DOMPurify.sanitize(window.marked.parse(raw));
        const temporary = document.createElement("div");
        temporary.innerHTML = safeHtml;
        return temporary.textContent || temporary.innerText || raw;
    }

    return raw.replace(/[*_`#>\[\]()]/g, " ").replace(/\s+/g, " ").trim();
}

function resetSpeechPlaybackButton(button) {
    if (!button) return;

    button.innerHTML =
        '<i class="fa-solid fa-volume-high" aria-hidden="true"></i> Ouvir';
    button.setAttribute("aria-label", "Ouvir resposta da IA");
    button.setAttribute("aria-pressed", "false");
    button.dataset.speechState = "idle";
}

function stopSpeechPlayback() {
    currentSpeechRequestId += 1;

    const synthesizer = currentSpeechSynthesizer;
    const player = currentSpeechPlayer;
    const button = currentSpeechButton;

    currentSpeechSynthesizer = null;
    currentSpeechPlayer = null;
    currentSpeechButton = null;

    if (button) {
        resetSpeechPlaybackButton(button);
    }

    if (player) {
        try {
            player.onAudioEnd = null;
            player.pause();
            player.close();
        } catch (error) {
            console.warn("Erro ao encerrar player de áudio:", error);
        }
    }

    if (!synthesizer) return;

    try {
        synthesizer.stopSpeakingAsync(
            () => synthesizer.close(),
            () => synthesizer.close()
        );
    } catch (error) {
        synthesizer.close();
        console.warn("Erro ao interromper a reprodução:", error);
    }

    setSpeechStatus("Leitura interrompida.");
}

async function speakAssistantMessage(text, button) {
    stopSpeechPlayback();
    const requestId = ++currentSpeechRequestId;

    const plainText = getPlainTextForSpeech(text);
    if (!plainText.trim()) {
        setSpeechStatus("Não há texto disponível para leitura.", true);
        return;
    }

    currentSpeechButton = button;
    button.innerHTML =
        '<i class="fa-solid fa-stop" aria-hidden="true"></i> Parar';
    button.setAttribute("aria-label", "Interromper leitura");
    button.setAttribute("aria-pressed", "true");
    button.dataset.speechState = "playing";

    try {
        const sdk = getSpeechSdk();
        const credentials = await requestAzureSpeechToken();

        if (requestId !== currentSpeechRequestId) {
            return;
        }

        const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(
            credentials.token,
            credentials.region
        );

        speechConfig.speechSynthesisVoiceName = SPEECH_VOICE;

        const player = new sdk.SpeakerAudioDestination();
        const audioConfig = sdk.AudioConfig.fromSpeakerOutput(player);
        const synthesizer = new sdk.SpeechSynthesizer(speechConfig, audioConfig);

        currentSpeechPlayer = player;
        currentSpeechSynthesizer = synthesizer;

        player.onAudioEnd = () => {
            if (currentSpeechPlayer === player) {
                currentSpeechSynthesizer = null;
                currentSpeechPlayer = null;
                currentSpeechButton = null;
                resetSpeechPlaybackButton(button);
                setSpeechStatus("Leitura concluída.");
            }
            try {
                player.close();
            } catch {}
        };

        setSpeechStatus("A voz Manuela está lendo a resposta.");

        synthesizer.speakTextAsync(
            plainText,
            result => {
                synthesizer.close();
                if (currentSpeechSynthesizer === synthesizer) {
                    currentSpeechSynthesizer = null;
                }

                if (
                    result.reason !== sdk.ResultReason.SynthesizingAudioCompleted &&
                    result.errorDetails
                ) {
                    if (currentSpeechPlayer === player) {
                        currentSpeechPlayer = null;
                        currentSpeechButton = null;
                        resetSpeechPlaybackButton(button);
                    }
                    setSpeechStatus(result.errorDetails, true);
                }
            },
            error => {
                if (currentSpeechPlayer === player) {
                    currentSpeechSynthesizer = null;
                    currentSpeechPlayer = null;
                    currentSpeechButton = null;
                    resetSpeechPlaybackButton(button);
                }

                synthesizer.close();
                setSpeechStatus(
                    `Falha na síntese de voz: ${error}`,
                    true
                );
            }
        );

    } catch (error) {
        if (requestId === currentSpeechRequestId && currentSpeechButton === button) {
            currentSpeechButton = null;
            resetSpeechPlaybackButton(button);
        }
        console.error("Erro no Azure Speech TTS:", error);
        setSpeechStatus(error.message || "Não foi possível reproduzir o áudio.", true);
    }
}

if (speechMicButton) {
    speechMicButton.addEventListener("click", async () => {
        try {
            if (speechIsListening) {
                await stopSpeechRecognition();
            } else {
                await startSpeechRecognition();
            }
        } catch (error) {
            console.error("Erro no Azure Speech STT:", error);
            speechIsListening = false;
            updateMicButton(false);
            setSpeechStatus(
                error.message || "Não foi possível iniciar o reconhecimento de voz.",
                true
            );
        }
    });
}


/* ============================================================================
   14. ENVIO DE MENSAGENS
============================================================================ */

if (messageForm) {

    messageForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (isSendingMessage) {
            return;
        }

        // Finaliza a captura antes de ler o campo e enviar a mensagem.
        if (speechIsListening) {
            try {
                await stopSpeechRecognition();
            } catch (speechError) {
                console.warn("Não foi possível finalizar a captura de voz:", speechError);
            }
        }

        const userText = messageInput
            ? messageInput.value.trim()
            : "";

        if (!userText) {
            return;
        }

        setComposerBusy(true);

        let typingIndicator = null;

        try {

            if (welcomeSection) {
                welcomeSection.classList.add("is-hidden");
            }

            appendMessage(userText, "user");

            recordMessageInHistory(userText, "user");

            messageInput.value = "";

            messageInput.style.height = "auto";

            typingIndicator = showTypingIndicator();

            await delay(350);

            const assistantReply = await sendMessageToAI();

            if (typingIndicator) {

                typingIndicator.remove();

                typingIndicator = null;
            }

            appendMessage(assistantReply, "assistant");

            recordMessageInHistory(assistantReply, "assistant");

        } catch (error) {

            console.error(
                "Erro durante o envio da mensagem:",
                error
            );

            if (typingIndicator) {

                typingIndicator.remove();

                typingIndicator = null;
            }

            const friendlyMessage = formatIntegrationError(error);

            await mostrarModal({

                tipo: "erro",

                titulo: "Falha na integração com a IA",

                mensagem: friendlyMessage
            });

        } finally {

            if (typingIndicator) {
                typingIndicator.remove();
            }

            setComposerBusy(false);

            if (
                messageInput &&
                (!settingsSection ||
                    settingsSection.classList.contains("is-hidden"))
            ) {
                messageInput.focus();
            }
        }
    });
}


/* ============================================================================
   15. NOVA CONVERSA
============================================================================ */

function startNewConversation() {

    closeSettingsPanel();

    if (messagesContainer) {
        messagesContainer.innerHTML = "";
    }

    if (welcomeSection) {
        welcomeSection.classList.remove("is-hidden");
    }

    if (messageInput) {

        messageInput.value = "";

        messageInput.focus();
    }

    if (contentArea) {
        contentArea.scrollTop = 0;
    }

    chatState.activeConversationId = null;

    saveConversationsToStorage();

    renderRecentList();
}


if (newPlanButton) {

    newPlanButton.addEventListener(
        "click",
        startNewConversation
    );
}


/* ============================================================================
   16. ABRIR CONVERSAS ANTERIORES
============================================================================ */

function openConversation(conversationId) {

    const conversation = chatState.conversations.find(
        item => item.id === conversationId
    );

    if (!conversation) {
        return;
    }

    closeSettingsPanel();

    chatState.activeConversationId = conversation.id;

    saveConversationsToStorage();

    if (messagesContainer) {
        messagesContainer.innerHTML = "";
    }

    if (welcomeSection) {
        welcomeSection.classList.add("is-hidden");
    }

    conversation.messages.forEach(message => {

        appendMessage(
            message.text,
            message.role
        );
    });

    renderRecentList();
}


/* ============================================================================
   17. EXCLUIR CONVERSAS
============================================================================ */

async function deleteConversation(conversationId) {

    const conversation = chatState.conversations.find(
        item => item.id === conversationId
    );

    if (!conversation) {
        return;
    }

    const confirmed = await mostrarModal({

        tipo: "confirmacao",

        titulo: "Excluir conversa?",

        mensagem:
            `Deseja realmente excluir a conversa "${conversation.title}"?`,

        confirmacao: true
    });

    if (!confirmed) {
        return;
    }

    const wasActive =
        chatState.activeConversationId === conversationId;

    chatState.conversations = chatState.conversations.filter(
        item => item.id !== conversationId
    );

    if (wasActive) {

        const nextConversation = chatState.conversations[0] || null;

        chatState.activeConversationId = nextConversation
            ? nextConversation.id
            : null;
    }

    saveConversationsToStorage();

    renderRecentList();

    if (wasActive) {

        if (chatState.activeConversationId) {

            openConversation(chatState.activeConversationId);

        } else {

            if (messagesContainer) {
                messagesContainer.innerHTML = "";
            }

            if (welcomeSection) {
                welcomeSection.classList.remove("is-hidden");
            }

            if (contentArea) {
                contentArea.scrollTop = 0;
            }
        }
    }
}


/* ============================================================================
   18. LISTA DE CONVERSAS RECENTES
============================================================================ */

function renderRecentList() {

    if (!recentList) {
        return;
    }

    recentList.innerHTML = "";

    chatState.conversations.forEach(conversation => {

        const isActive =
            conversation.id === chatState.activeConversationId;

        const row = document.createElement("div");

        row.className = "recent-row";

        if (isActive) {
            row.classList.add("active");
        }

        const itemButton = document.createElement("button");

        itemButton.type = "button";

        itemButton.className = "recent-item";

        itemButton.textContent = conversation.title;

        itemButton.title = conversation.title;

        if (isActive) {
            itemButton.classList.add("active");
        }

        itemButton.addEventListener("click", () => {

            openConversation(conversation.id);
        });

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";

        deleteButton.className = "delete-recent-button";

        deleteButton.setAttribute(
            "aria-label",
            `Excluir conversa ${conversation.title}`
        );

        deleteButton.title = "Excluir conversa";

        deleteButton.innerHTML =
            '<i class="fa-solid fa-trash" aria-hidden="true"></i>';

        deleteButton.addEventListener("click", event => {

            event.stopPropagation();

            deleteConversation(conversation.id);
        });

        row.appendChild(itemButton);

        row.appendChild(deleteButton);

        recentList.appendChild(row);
    });
}


/* ============================================================================
   19. SINCRONIZAÇÃO INICIAL DA INTERFACE
============================================================================ */

if (activeProviderSelect) {

    const normalizedProvider = getNormalizedProvider(
        activeProviderSelect.value || assistantSettings.activeProvider
    );

    assistantSettings.activeProvider = normalizedProvider;

    activeProviderSelect.value = normalizedProvider;
}


/*
   Compatibilidade com o antigo value="chatgpt".
*/

if (activeProviderSelect) {

    const foundryOption = Array.from(
        activeProviderSelect.options
    ).find(option => option.value === "chatgpt");

    if (
        foundryOption &&
        !Array.from(activeProviderSelect.options).some(
            option => option.value === "foundry"
        )
    ) {
        foundryOption.value = "foundry";
    }

    activeProviderSelect.value = assistantSettings.activeProvider;
}


/* Exibe as conversas anteriores na barra lateral. */

renderRecentList();


/* Atualiza a visibilidade inicial do gerenciador Gemini. */

updateGeminiModelManagerVisibility(
    assistantSettings.activeProvider
);


/* Inicializa os campos informativos do Azure Speech. */
updateAzureSpeechConfigurationUI();

if (azureSpeechRegionInput) {
    azureSpeechRegionInput.addEventListener("input", () => {
        const value = azureSpeechRegionInput.value.trim();
        SPEECH_REGION = value || SPEECH_DEFAULT_REGION;
    });
}

if (azureSpeechVoiceInput) {
    azureSpeechVoiceInput.addEventListener("input", () => {
        const value = azureSpeechVoiceInput.value.trim();
        SPEECH_VOICE = value || SPEECH_DEFAULT_VOICE;
    });
}

/* ================================= */
/* 15. DRAWER MOBILE E AÇÕES RÁPIDAS */
/* ================================= */
const mobileSidebar = document.getElementById("sidebar");
const mobileMenuButton = document.getElementById("mobileMenuButton");
const sidebarCloseButton = document.getElementById("sidebarCloseButton");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

function setMobileSidebarOpen(isOpen) {
    if (!mobileSidebar) return;
    mobileSidebar.classList.toggle("is-open", isOpen);
    if (sidebarBackdrop) {
        sidebarBackdrop.classList.toggle("is-hidden", !isOpen);
    }
    if (mobileMenuButton) {
        mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
    }
}

if (mobileMenuButton) {
    mobileMenuButton.addEventListener("click", () => {
        const isOpen = mobileSidebar.classList.contains("is-open");
        setMobileSidebarOpen(!isOpen);
    });
}

if (sidebarCloseButton) {
    sidebarCloseButton.addEventListener("click", () => setMobileSidebarOpen(false));
}

if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener("click", () => setMobileSidebarOpen(false));
}
