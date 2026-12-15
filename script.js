
/* ============================================================================
   FINANCE IA
   Arquivo: script.js

   Responsabilidades deste arquivo:
   1. Controlar a interface do chat.
   2. Gerenciar o histórico de conversas.
   3. Gerenciar as configurações dos provedores de IA.
   4. Ler um arquivo .env selecionado pelo usuário.
   5. Comunicar-se com Google Gemini ou Microsoft Foundry.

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

    // Ajusta automaticamente a altura do campo.
    function adjustMessageInputHeight() {

        messageInput.style.height = "auto";

        messageInput.style.height =
            Math.min(messageInput.scrollHeight, 180) + "px";
    }

    // Ajusta a altura enquanto o usuário digita.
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

const PROVIDER_GEMINI = "gemini";
const PROVIDER_FOUNDRY = "foundry";

const GEMINI_API_BASE_URL =
    "https://generativelanguage.googleapis.com/v1beta/models/";

const DEFAULT_SETTINGS = {
    activeProvider: PROVIDER_GEMINI,

    providers: {
        gemini: {
            systemPrompt: "",
            apiEndpoint: "",
            model: ""
        },

        foundry: {
            systemPrompt: "",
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
    }
};

let assistantSettings = loadSettings();
let chatState = loadConversations();

let isSendingMessage = false;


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
            /*
               Compatibilidade com a versão anterior das configurações.
            */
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
                        parsed.providers?.gemini?.systemPrompt || "",

                    apiEndpoint:
                        parsed.providers?.gemini?.apiEndpoint || "",

                    model:
                        parsed.providers?.gemini?.model || ""
                },

                foundry: {
                    systemPrompt:
                        parsed.providers?.foundry?.systemPrompt ||
                        parsed.providers?.chatgpt?.systemPrompt ||
                        "",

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
        /*
           Somente configurações não sensíveis são persistidas.

           A chave de API não faz parte de assistantSettings.
        */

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

    if (apiKeyInput) {
        apiKeyInput.value = "";
    }
}


/*
   Limpa as chaves quando a página estiver sendo encerrada ou ocultada
   definitivamente pelo navegador.

   Isso não garante proteção absoluta da chave no navegador.
*/

window.addEventListener("pagehide", clearRuntimeCredentials);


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

    /*
       Mantém o provedor utilizado na conversa.
    */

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
    /*
       Caso os elementos do modal não estejam disponíveis no HTML,
       apresenta uma mensagem nativa do navegador.
    */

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

/*
   O navegador não lê automaticamente arquivos .env do computador.

   Por isso, o usuário precisa selecionar o arquivo manualmente.
*/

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

    /*
       Cria um botão de importação caso o HTML ainda não tenha um.
    */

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
    const geminiKey = entries.GEMINI_API_KEY || "";
    const geminiModel = entries.GEMINI_MODEL || "";

    const foundryKey = entries.FOUNDRY_API_KEY || "";
    const foundryBaseUrl = entries.FOUNDRY_BASE_URL || "";
    const foundryModel = entries.FOUNDRY_MODEL || "";

    let imported = false;

    /*
       Configuração Gemini.

       Só atualiza o provedor quando há informações para ele.
    */

    if (geminiKey || geminiModel) {
        if (geminiKey) {
            runtimeConfig.gemini.apiKey = geminiKey;
        }

        if (geminiModel) {
            assistantSettings.providers.gemini.model = geminiModel;
        }

        imported = true;
    }

    /*
       Configuração Microsoft Foundry.
    */

    if (foundryKey || foundryBaseUrl || foundryModel) {
        if (foundryKey) {
            runtimeConfig.foundry.apiKey = foundryKey;
        }

        if (foundryBaseUrl) {
            assistantSettings.providers.foundry.apiEndpoint =
                foundryBaseUrl;
        }

        if (foundryModel) {
            assistantSettings.providers.foundry.model =
                foundryModel;
        }

        imported = true;
    }

    if (!imported) {
        return {
            ok: false,
            error:
                "Nenhuma configuração Gemini ou Foundry foi encontrada no arquivo."
        };
    }

    /*
       Se somente um provedor foi configurado, seleciona esse provedor.
       Se os dois foram configurados, mantém o provedor atual.
    */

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

    return {
        ok: true,
        geminiConfigured: hasGemini,
        foundryConfigured: hasFoundry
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

        await mostrarModal({
            tipo: "sucesso",
            titulo: "Arquivo .env carregado",
            mensagem:
                `Configurações importadas: ${details.join(" e ")}.\n\n` +
                "As chaves de API foram mantidas somente na memória desta sessão."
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


/*
   Mudança de provedor no seletor.
*/

if (activeProviderSelect) {
    activeProviderSelect.addEventListener("change", event => {
        const selectedProvider = getNormalizedProvider(
            event.target.value
        );

        assistantSettings.activeProvider = selectedProvider;

        saveSettingsToStorage();

        populateConfigFields(selectedProvider);
    });
}


/*
   Salvamento das configurações.

   A chave é atualizada somente no objeto runtimeConfig.
*/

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


/*
   Microsoft Foundry:

   Aceita como entrada:
   - https://recurso.openai.azure.com/openai/v1
   - https://recurso.openai.azure.com/openai/v1/
   - https://recurso.openai.azure.com/openai/v1/chat/completions

   Evita duplicar /chat/completions.
*/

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


/*
   Gemini utiliza o endpoint generateContent.

   O modelo é informado no caminho da URL.
*/

function buildGeminiUrl(model) {
    const cleanModel = String(model || "").trim();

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

/*
   O histórico interno utiliza:
   - user
   - assistant

   Cada provedor recebe uma estrutura diferente.

   A mensagem atual já foi registrada no histórico antes da chamada.
*/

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


/*
   Estrutura de mensagens para Microsoft Foundry.

   Formato:
   [
       { role: "system", content: "..." },
       { role: "user", content: "..." },
       { role: "assistant", content: "..." }
   ]
*/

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


/*
   Estrutura de mensagens para Gemini.

   O Gemini utiliza:
   - systemInstruction
   - contents
   - parts
   - role "user" ou "model"

   O papel assistant do histórico é convertido para model.
*/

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


async function sendMessageToGemini() {
    const configuration = validateProviderConfiguration(
        PROVIDER_GEMINI
    );

    const endpoint = buildGeminiUrl(
        configuration.config.model
    );

    const requestBody = buildGeminiRequestBody();

    let response;

    try {
        response = await fetch(endpoint, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": configuration.apiKey
            },

            body: JSON.stringify(requestBody)
        });

    } catch (error) {
        console.error("Falha de rede ao acessar Gemini:", error);

        throw error;
    }

    let responseData;

    try {
        responseData = await response.json();

    } catch (error) {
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

    /*
       A resposta pode ser uma string ou uma lista de partes,
       dependendo do formato retornado pelo modelo.
    */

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
        console.error("Falha de rede ao acessar Foundry:", error);

        throw error;
    }

    let responseData;

    try {
        responseData = await response.json();

    } catch (error) {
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
        /*
           Mensagens do usuário (ou fallback caso as bibliotecas não estejam carregadas)
           permanecem como texto puro.
        */
        messageElement.textContent = text;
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
   14. ENVIO DE MENSAGENS
============================================================================ */

if (messageForm) {
    messageForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (isSendingMessage) {
            return;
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
            /*
               Exibe a mensagem do usuário na interface.
            */

            if (welcomeSection) {
                welcomeSection.classList.add("is-hidden");
            }

            appendMessage(userText, "user");

            /*
               Registra a mensagem antes de montar o histórico enviado à IA.
            */

            recordMessageInHistory(userText, "user");

            messageInput.value = "";
            messageInput.style.height = "auto";
            /*
               Indicador visual de processamento.
            */

            typingIndicator = showTypingIndicator();

            /*
               Pequeno intervalo visual para evitar uma resposta instantânea
               quando a API responde muito rapidamente.
            */

            await delay(350);

            /*
               Toda mensagem é encaminhada ao provedor de IA.

               Não há interpretação financeira local.
               Não há resposta simulada.
               Não há menu financeiro processado pelo JavaScript.
            */

            const assistantReply = await sendMessageToAI();

            if (typingIndicator) {
                typingIndicator.remove();
                typingIndicator = null;
            }

            appendMessage(assistantReply, "assistant");

            recordMessageInHistory(assistantReply, "assistant");

        } catch (error) {
            console.error("Erro durante o envio da mensagem:", error);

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
    newPlanButton.addEventListener("click", startNewConversation);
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
        appendMessage(message.text, message.role);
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
    /*
       O código também aceita o valor antigo "chatgpt" no HTML.
       Internamente, ele será tratado como "foundry".
    */

    const normalizedProvider = getNormalizedProvider(
        activeProviderSelect.value || assistantSettings.activeProvider
    );

    assistantSettings.activeProvider = normalizedProvider;

    activeProviderSelect.value = normalizedProvider;
}


/*
   Se o seletor HTML ainda utiliza value="chatgpt", tenta localizar
   a opção correspondente e atualiza seu valor para "foundry".

   O HTML recomendado deve utilizar:
   <option value="gemini">Google Gemini</option>
   <option value="foundry">Microsoft Foundry</option>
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


/*
   Exibe as conversas anteriores na barra lateral.
*/

renderRecentList();
