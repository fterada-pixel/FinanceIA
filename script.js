// ============================================================================
// 0. CAPTURA DE ELEMENTOS DO DOM
// ============================================================================

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendButton = messageForm ? messageForm.querySelector(".send-button") : null;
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

const envFileInput = document.getElementById("envFileInput");
const systemPromptInput = document.getElementById("systemPromptInput");
const apiEndpointInput = document.getElementById("apiEndpointInput");
const modelInput = document.getElementById("modelInput");
const apiKeyInput = document.getElementById("apiKeyInput");
const testModeToggle = document.getElementById("testModeToggle");

const modalOverlay = document.getElementById("modalOverlay");
const modalIcon = document.getElementById("modalIcon");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalCancel = document.getElementById("modalCancel");
const modalConfirm = document.getElementById("modalConfirm");


// ============================================================================
// 1. CONSTANTES DE ARMAZENAMENTO E ESTADO INICIAL
// ============================================================================

const SETTINGS_STORAGE_KEY = "finance_ia_provider_settings_v1";
const CONVERSATIONS_STORAGE_KEY = "finance_ia_conversations_v1";
const FINANCIAL_DATA_STORAGE_KEY = "finance_ia_financial_data_v1";

// Categorias oficiais permitidas por tipo de lançamento (Seção 6.2).
// Dívidas permanece sem categorias automáticas até confirmação da estrutura oficial.
const TRANSACTION_CATEGORIES_BY_TYPE = {
    "Renda fixa": ["Renda líquida mensal (salário)"],
    "Renda variável": ["Renda extra"],
    "Custo fixo": ["Moradia", "Contas de consumo"],
    "Custo variável": ["Lazer", "Delivery", "Compras", "Assinaturas", "Transporte"],
    "Dívidas": [],
    "Fundo de reserva": ["Valor a guardar"]
};

const MENU_TEXT = [
    "Menu principal — Escolha uma opção ou escreva livremente:",
    "1. Cadastrar lançamento financeiro",
    "2. Cadastrar objetivo financeiro",
    "3. Consultar lançamentos",
    "4. Analisar planejamento financeiro",
    "5. Consultar LOG"
].join("\n");


function getDefaultSettings() {
    return {
        activeProvider: "gemini",
        testMode: true,
        providers: {
            gemini: {
                systemPrompt: "",
                apiEndpoint: "",
                model: ""
            },
            chatgpt: {
                systemPrompt: "",
                apiEndpoint: "",
                model: ""
            }
        }
    };
}


function loadSettings() {
    try {
        const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!saved) {
            return getDefaultSettings();
        }

        const parsed = JSON.parse(saved);
        const defaults = getDefaultSettings();

        return {
            activeProvider: parsed.activeProvider || defaults.activeProvider,
            testMode: typeof parsed.testMode === "boolean"
                ? parsed.testMode
                : defaults.testMode,
            providers: {
                gemini: {
                    systemPrompt: parsed.providers?.gemini?.systemPrompt || "",
                    apiEndpoint: parsed.providers?.gemini?.apiEndpoint || "",
                    model: parsed.providers?.gemini?.model || ""
                },
                chatgpt: {
                    systemPrompt: parsed.providers?.chatgpt?.systemPrompt || "",
                    apiEndpoint: parsed.providers?.chatgpt?.apiEndpoint || "",
                    model: parsed.providers?.chatgpt?.model || ""
                }
            }
        };
    } catch (error) {
        console.error("Erro ao carregar configurações:", error);
        return getDefaultSettings();
    }
}


function saveSettingsToStorage() {
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(assistantSettings));
        return true;
    } catch (error) {
        console.error("Erro ao salvar configurações:", error);
        return false;
    }
}


// Credenciais mantidas exclusivamente em memória durante a execução.
const runtimeConfig = {
    gemini: {
        apiKey: ""
    },
    chatgpt: {
        apiKey: ""
    }
};


function clearRuntimeCredentials() {
    runtimeConfig.gemini.apiKey = "";
    runtimeConfig.chatgpt.apiKey = "";
}

window.addEventListener("beforeunload", clearRuntimeCredentials);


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
        localStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(chatState));
        return true;
    } catch (error) {
        console.error("Erro ao salvar conversas:", error);
        return false;
    }
}


function getDefaultFinancialData() {
    return {
        transactions: [],
        objective: null,
        auditLogs: []
    };
}


function loadFinancialData() {
    try {
        const saved = localStorage.getItem(FINANCIAL_DATA_STORAGE_KEY);
        if (!saved) {
            return getDefaultFinancialData();
        }

        const parsed = JSON.parse(saved);
        const defaults = getDefaultFinancialData();

        return {
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : defaults.transactions,
            objective: parsed.objective && typeof parsed.objective === "object" ? parsed.objective : null,
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : defaults.auditLogs
        };
    } catch (error) {
        console.error("Erro ao carregar dados financeiros:", error);
        return getDefaultFinancialData();
    }
}


function saveFinancialDataToStorage() {
    try {
        localStorage.setItem(FINANCIAL_DATA_STORAGE_KEY, JSON.stringify(financialData));
        return true;
    } catch (error) {
        console.error("Erro ao salvar dados financeiros:", error);
        return false;
    }
}


let assistantSettings = loadSettings();
let chatState = loadConversations();
let financialData = loadFinancialData();
let isSendingMessage = false;

// Estado conversacional transitório para fluxos guiados por mensagens.
let conversationalFlowState = {
    mode: null, // "transaction" | "objective" | null
    draft: {}
};


// ============================================================================
// 2. AUDITORIA BÁSICA E LOG (SEÇÃO 9)
// ============================================================================

function sanitizeAuditPayload(payload) {
    if (!payload || typeof payload !== "object") return null;

    const forbiddenKeys = ["apikey", "api_key", "token", "secret", "password", "authorization"];
    let clone;
    try {
        clone = JSON.parse(JSON.stringify(payload));
    } catch {
        return null;
    }

    function scrub(node) {
        if (!node || typeof node !== "object") return;
        for (const key of Object.keys(node)) {
            if (forbiddenKeys.includes(key.toLowerCase())) {
                delete node[key];
            } else {
                scrub(node[key]);
            }
        }
    }

    scrub(clone);
    return clone;
}


function recordAuditLog({
    operation,
    operationType,
    data = null,
    result = "",
    status = "sucesso"
}) {
    const entry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        operation: String(operation || "operacao"),
        operationType: String(operationType || "sistema"),
        data: sanitizeAuditPayload(data),
        result: String(result || ""),
        status: status === "falha" ? "falha" : "sucesso"
    };

    financialData.auditLogs.unshift(entry);
    const persisted = saveFinancialDataToStorage();

    if (!persisted) {
        console.error("Falha ao persistir registro de auditoria no localStorage.");
    }

    return entry;
}


function formatAuditLogsForDisplay() {
    const disclaimer =
        "Aviso de integridade: O armazenamento em localStorage é adequado apenas para auditoria básica em ambiente local/desenvolvimento e não é inviolável (usuário com acesso ao navegador pode editar dados locais; auditoria protegida exige backend).";

    if (!Array.isArray(financialData.auditLogs) || financialData.auditLogs.length === 0) {
        return `${disclaimer}\n\nNenhum registro de LOG encontrado até o momento.\n\n${MENU_TEXT}`;
    }

    const lines = financialData.auditLogs.slice(0, 20).map((log, index) => {
        const dt = new Date(log.timestamp);
        const formattedDate = Number.isNaN(dt.getTime()) ? log.timestamp : dt.toLocaleString("pt-BR");
        return `${index + 1}. [${log.status.toUpperCase()}] ${formattedDate} | ${log.operation} (${log.operationType}) — ${log.result}`;
    });

    return `${disclaimer}\n\nRegistros de LOG (até 20 mais recentes):\n${lines.join("\n")}\n\n${MENU_TEXT}`;
}


// ============================================================================
// 3. CAMADA FINANCEIRA: VALIDAÇÃO, ARMAZENAMENTO E CÁLCULOS (SEÇÕES 6 E 7)
// ============================================================================

function parsePtNumber(rawValue) {
    if (typeof rawValue === "number") {
        return Number.isFinite(rawValue) ? rawValue : NaN;
    }
    if (rawValue === undefined || rawValue === null) return NaN;

    const str = String(rawValue)
        .trim()
        .replace(/R\$/gi, "")
        .replace(/\s+/g, "");

    if (!str) return NaN;

    // Suporta formato brasileiro (1.250,50) e formato ponto decimal (1250.50).
    let normalized = str;
    if (str.includes(",") && str.includes(".")) {
        normalized = str.replace(/\./g, "").replace(",", ".");
    } else if (str.includes(",")) {
        normalized = str.replace(",", ".");
    }

    const num = Number(normalized);
    return Number.isFinite(num) ? num : NaN;
}


function formatCurrencyBRL(value) {
    const safe = Number.isFinite(value) ? value : 0;
    return safe.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}


/**
 * Normaliza valores para base mensal de acordo com a periodicidade.
 * - monthly: valor * 1
 * - weekly: valor * (52 / 12) (4,3333 semanas médias por mês)
 * - biweekly: valor * (26 / 12) (2,1667 quinzenas médias por mês)
 * - annual: valor / 12
 * - once / pontual: não recorrente mensal (0 na recorrência mensal; tratado como lançamento pontual)
 */
function normalizeAmountToMonthly(amount, frequency = "monthly") {
    const safeAmount = Number.isFinite(amount) ? amount : 0;
    const freq = String(frequency || "monthly").toLowerCase();

    if (freq === "weekly" || freq === "semanal") {
        return safeAmount * (52 / 12);
    }
    if (freq === "biweekly" || freq === "quinzenal") {
        return safeAmount * (26 / 12);
    }
    if (freq === "annual" || freq === "anual") {
        return safeAmount / 12;
    }
    if (freq === "once" || freq === "pontual") {
        return 0;
    }
    return safeAmount;
}


function validateTransactionInput(input = {}) {
    const type = String(input.type || "").trim();
    const category = String(input.category || "").trim();
    const description = String(input.description || "").trim();
    const hasRawAmount = input.amount !== undefined && input.amount !== null && String(input.amount).trim() !== "";
    const amount = parsePtNumber(input.amount);
    const frequency = String(input.frequency || "monthly").trim() || "monthly";
    const date = input.date ? String(input.date).trim() : new Date().toISOString();

    const missingFields = [];
    if (!type) missingFields.push("Tipo");
    if (!category) missingFields.push("Categoria");
    if (!description) missingFields.push("Descrição");
    if (!hasRawAmount) missingFields.push("Valor");

    if (missingFields.length > 0) {
        return {
            ok: false,
            missingFields,
            error: `Campos obrigatórios ausentes: ${missingFields.join(", ")}.`
        };
    }

    if (!Object.prototype.hasOwnProperty.call(TRANSACTION_CATEGORIES_BY_TYPE, type)) {
        return {
            ok: false,
            error: `Tipo de lançamento inválido: "${type}".`
        };
    }

    if (type === "Dívidas") {
        return {
            ok: false,
            error: "A estrutura de categorias para Dívidas ainda precisa ser confirmada antes do cadastro."
        };
    }

    if (!Number.isFinite(amount) || amount < 0) {
        return {
            ok: false,
            error: "O valor do lançamento deve ser um número válido e não negativo."
        };
    }

    const allowedCategories = TRANSACTION_CATEGORIES_BY_TYPE[type];
    if (!allowedCategories.includes(category)) {
        return {
            ok: false,
            error: `A categoria "${category}" não é compatível com o tipo "${type}".`
        };
    }

    return {
        ok: true,
        value: {
            id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            type,
            category,
            description,
            amount,
            frequency,
            date,
            createdAt: new Date().toISOString()
        }
    };
}


function addFinancialTransaction(input) {
    const validation = validateTransactionInput(input);
    if (!validation.ok) {
        recordAuditLog({
            operation: "cadastrar_lancamento",
            operationType: "lancamento",
            data: input,
            result: validation.error,
            status: "falha"
        });
        return {
            ok: false,
            error: validation.error,
            missingFields: validation.missingFields || []
        };
    }

    financialData.transactions.push(validation.value);
    const saved = saveFinancialDataToStorage();

    if (!saved) {
        recordAuditLog({
            operation: "cadastrar_lancamento",
            operationType: "lancamento",
            data: validation.value,
            result: "Falha ao persistir lançamento no localStorage.",
            status: "falha"
        });
        return {
            ok: false,
            error: "Não foi possível confirmar a persistência do lançamento no armazenamento local."
        };
    }

    recordAuditLog({
        operation: "cadastrar_lancamento",
        operationType: "lancamento",
        data: validation.value,
        result: `Lançamento "${validation.value.description}" (${formatCurrencyBRL(validation.value.amount)}) salvo.`,
        status: "sucesso"
    });

    return { ok: true, transaction: validation.value };
}


function validateObjectiveInput(input = {}) {
    const type = String(input.type || "Objetivo financeiro").trim() || "Objetivo financeiro";
    const description = String(input.description || "").trim();
    const hasTarget = input.targetAmount !== undefined && input.targetAmount !== null && String(input.targetAmount).trim() !== "";
    const targetAmount = parsePtNumber(input.targetAmount);

    const hasTerm = input.termMonths !== undefined && input.termMonths !== null && String(input.termMonths).trim() !== "";
    const termMonths = parsePtNumber(input.termMonths);

    const hasCurrentBalance = input.currentBalance !== undefined && input.currentBalance !== null && String(input.currentBalance).trim() !== "";
    const currentBalance = hasCurrentBalance ? parsePtNumber(input.currentBalance) : 0;

    const missingFields = [];
    if (!description) missingFields.push("Descrição");
    if (!hasTarget) missingFields.push("Valor desejado");
    if (!hasTerm) missingFields.push("Prazo");

    if (missingFields.length > 0) {
        return {
            ok: false,
            missingFields,
            error: `Campos obrigatórios do objetivo ausentes: ${missingFields.join(", ")}.`
        };
    }

    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
        return {
            ok: false,
            error: "O valor desejado do objetivo deve ser maior que zero."
        };
    }

    if (!Number.isFinite(termMonths) || termMonths <= 0) {
        return {
            ok: false,
            error: "O prazo do objetivo (em meses) deve ser maior que zero."
        };
    }

    if (!Number.isFinite(currentBalance) || currentBalance < 0) {
        return {
            ok: false,
            error: "O saldo atual do objetivo deve ser um número válido e não negativo."
        };
    }

    return {
        ok: true,
        value: {
            id: `obj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            type,
            description,
            targetAmount,
            termMonths,
            currentBalance,
            updatedAt: new Date().toISOString()
        }
    };
}


async function saveFinancialObjective(input) {
    const validation = validateObjectiveInput(input);
    if (!validation.ok) {
        recordAuditLog({
            operation: "cadastrar_objetivo",
            operationType: "objetivo",
            data: input,
            result: validation.error,
            status: "falha"
        });
        return {
            ok: false,
            error: validation.error,
            missingFields: validation.missingFields || []
        };
    }

    if (financialData.objective) {
        const confirmed = await mostrarModal({
            tipo: "confirmacao",
            titulo: "Objetivo já cadastrado",
            mensagem: `Já existe o objetivo "${financialData.objective.description}" (${formatCurrencyBRL(financialData.objective.targetAmount)}). Deseja substituí-lo por "${validation.value.description}"?`,
            confirmacao: true
        });

        if (!confirmed) {
            recordAuditLog({
                operation: "substituir_objetivo",
                operationType: "objetivo",
                data: { existing: financialData.objective, proposed: validation.value },
                result: "Substituição de objetivo cancelada pelo usuário.",
                status: "falha"
            });
            return {
                ok: false,
                cancelled: true,
                error: "Objetivo anterior mantido. A substituição foi cancelada."
            };
        }
    }

    financialData.objective = validation.value;
    const saved = saveFinancialDataToStorage();

    if (!saved) {
        recordAuditLog({
            operation: "cadastrar_objetivo",
            operationType: "objetivo",
            data: validation.value,
            result: "Falha ao persistir objetivo no localStorage.",
            status: "falha"
        });
        return {
            ok: false,
            error: "Não foi possível confirmar a persistência do objetivo no armazenamento local."
        };
    }

    recordAuditLog({
        operation: "cadastrar_objetivo",
        operationType: "objetivo",
        data: validation.value,
        result: `Objetivo "${validation.value.description}" salvo com sucesso.`,
        status: "sucesso"
    });

    return { ok: true, objective: validation.value };
}


/**
 * Calcula indicadores determinísticos a partir dos lançamentos e objetivo armazenados.
 * Regras:
 * - Receitas mensais normalizadas = Renda fixa + Renda variável (normalizados para base mensal).
 * - Custos fixos mensais normalizados = tipo "Custo fixo".
 * - Custos variáveis mensais normalizados = tipo "Custo variável".
 * - Dívidas = soma de lançamentos do tipo "Dívidas".
 * - Reserva mensal = lançamentos do tipo "Fundo de reserva" normalizados para base mensal.
 * - Saldo mensal = Receitas mensais - (Custos fixos mensais + Custos variáveis mensais + Dívidas mensais).
 * - Capacidade de economia = Saldo mensal (quando positivo; 0 quando negativo).
 */
function calculateFinancialIndicators() {
    const txs = Array.isArray(financialData.transactions) ? financialData.transactions : [];

    let totalIncomeMonthly = 0;
    let totalFixedCostsMonthly = 0;
    let totalVariableCostsMonthly = 0;
    let totalDebts = 0;
    let totalReserveMonthly = 0;
    let totalOneTimeAmount = 0;

    const variableByCategory = {};

    for (const tx of txs) {
        const amount = Number(tx.amount) || 0;
        const freq = tx.frequency || "monthly";
        const isOneTime = String(freq).toLowerCase() === "once" || String(freq).toLowerCase() === "pontual";
        if (isOneTime) {
            totalOneTimeAmount += amount;
        }

        const monthlyValue = isOneTime ? amount : normalizeAmountToMonthly(amount, freq);

        if (tx.type === "Renda fixa" || tx.type === "Renda variável") {
            totalIncomeMonthly += monthlyValue;
        } else if (tx.type === "Custo fixo") {
            totalFixedCostsMonthly += monthlyValue;
        } else if (tx.type === "Custo variável") {
            totalVariableCostsMonthly += monthlyValue;
            const cat = tx.category || "Outros";
            variableByCategory[cat] = (variableByCategory[cat] || 0) + monthlyValue;
        } else if (tx.type === "Dívidas") {
            totalDebts += amount;
        } else if (tx.type === "Fundo de reserva") {
            totalReserveMonthly += monthlyValue;
        }
    }

    const monthlyBalance = totalIncomeMonthly - (totalFixedCostsMonthly + totalVariableCostsMonthly + totalDebts);
    const savingsCapacity = Math.max(0, monthlyBalance);

    let objectiveAnalysis = null;
    const obj = financialData.objective;
    if (obj) {
        const target = Number(obj.targetAmount) || 0;
        const current = Number(obj.currentBalance) || 0;
        const months = Number(obj.termMonths) || 0;
        const remainingToAccumulate = Math.max(0, target - current);
        const requiredMonthly = months > 0 ? remainingToAccumulate / months : 0;
        const isMathematicallyViable = months > 0 && savingsCapacity >= requiredMonthly;

        objectiveAnalysis = {
            description: obj.description,
            type: obj.type,
            targetAmount: target,
            currentBalance: current,
            termMonths: months,
            remainingToAccumulate,
            requiredMonthly,
            isMathematicallyViable,
            monthlyGap: Math.max(0, requiredMonthly - savingsCapacity)
        };
    }

    // Identifica despesas variáveis ordenadas por impacto no orçamento.
    const expenseProblems = Object.entries(variableByCategory)
        .map(([category, monthlyValue]) => ({
            category,
            monthlyValue,
            shareOfIncome: totalIncomeMonthly > 0 ? (monthlyValue / totalIncomeMonthly) * 100 : 0
        }))
        .sort((a, b) => b.monthlyValue - a.monthlyValue);

    return {
        transactionCount: txs.length,
        totalIncomeMonthly,
        totalFixedCostsMonthly,
        totalVariableCostsMonthly,
        totalDebts,
        totalReserveMonthly,
        totalOneTimeAmount,
        monthlyBalance,
        savingsCapacity,
        objectiveAnalysis,
        expenseProblems
    };
}


/**
 * Gera relatório estruturado nas 7 etapas obrigatórias (Seção 6.6)
 * com base exclusivamente nos dados e cálculos determinísticos do JavaScript.
 */
function buildSevenStepFinancialReport() {
    const ind = calculateFinancialIndicators();
    const missingItems = [];

    if (ind.totalIncomeMonthly <= 0) {
        missingItems.push("receitas cadastradas");
    }
    if (ind.totalFixedCostsMonthly <= 0 && ind.totalVariableCostsMonthly <= 0) {
        missingItems.push("custos/despesas cadastrados");
    }
    if (!ind.objectiveAnalysis) {
        missingItems.push("objetivo financeiro ativo cadastrado");
    }

    const headerNote = missingItems.length > 0
        ? `Atenção: dados incompletos para análise completa (${missingItems.join(", ")}). Os indicadores abaixo refletem apenas os registros existentes.\n\n`
        : "";

    // Etapa 1 — Diagnóstico financeiro
    const step1 = [
        "Etapa 1 — Diagnóstico financeiro",
        `- Total de receitas (mensal): ${formatCurrencyBRL(ind.totalIncomeMonthly)}`,
        `- Total de custos fixos (mensal): ${formatCurrencyBRL(ind.totalFixedCostsMonthly)}`,
        `- Total de custos variáveis (mensal): ${formatCurrencyBRL(ind.totalVariableCostsMonthly)}`,
        `- Total de dívidas: ${formatCurrencyBRL(ind.totalDebts)}`,
        `- Saldo mensal: ${formatCurrencyBRL(ind.monthlyBalance)}`,
        `- Capacidade de economia: ${formatCurrencyBRL(ind.savingsCapacity)}`
    ].join("\n");

    // Etapa 2 — Análise do objetivo
    let step2;
    if (ind.objectiveAnalysis) {
        const oa = ind.objectiveAnalysis;
        step2 = [
            "Etapa 2 — Análise do objetivo",
            `- Objetivo: ${oa.description} (Meta: ${formatCurrencyBRL(oa.targetAmount)} | Saldo atual: ${formatCurrencyBRL(oa.currentBalance)})`,
            `- Valor que precisa ser acumulado: ${formatCurrencyBRL(oa.remainingToAccumulate)}`,
            `- Valor que precisa ser guardado por mês: ${formatCurrencyBRL(oa.requiredMonthly)}`,
            `- Prazo disponível: ${oa.termMonths} meses`,
            `- Viabilidade do objetivo: ${oa.isMathematicallyViable ? "Matematicamente viável com a capacidade atual" : "Abaixo da capacidade mensal atual"}`
        ].join("\n");
    } else {
        step2 = [
            "Etapa 2 — Análise do objetivo",
            "- Nenhum objetivo financeiro ativo cadastrado até o momento. Cadastre um objetivo (opção 2 do menu) para calcular o aporte mensal necessário."
        ].join("\n");
    }

    // Etapa 3 — Identificação dos problemas
    const step3Lines = ["Etapa 3 — Identificação dos problemas"];
    if (ind.expenseProblems.length === 0) {
        step3Lines.push("- Nenhuma despesa variável registrada para avaliar impacto no orçamento.");
    } else {
        for (const prob of ind.expenseProblems) {
            step3Lines.push(
                `- Categoria: ${prob.category} | Gasto mensal: ${formatCurrencyBRL(prob.monthlyValue)} | Impacto sobre receitas: ${prob.shareOfIncome.toFixed(1)}%`
            );
        }
    }
    const step3 = step3Lines.join("\n");

    // Etapa 4 — Plano de ação (priorizando despesas não essenciais registradas)
    const step4Lines = ["Etapa 4 — Plano de ação"];
    const nonEssentialCandidates = ind.expenseProblems.filter(
        (p) => ["Lazer", "Delivery", "Compras", "Assinaturas"].includes(p.category)
    );

    if (nonEssentialCandidates.length === 0) {
        step4Lines.push("- Dados insuficientes de despesas não essenciais registradas para sugerir cortes concretos sem inventar hábitos.");
    } else {
        const selected = nonEssentialCandidates.slice(0, 5);
        for (const item of selected) {
            const suggestedCut = item.monthlyValue * 0.2;
            const newLimit = item.monthlyValue - suggestedCut;
            step4Lines.push(
                `- ${item.category}: gasto atual ${formatCurrencyBRL(item.monthlyValue)} | redução sugerida de 20% (${formatCurrencyBRL(suggestedCut)}) | novo limite ${formatCurrencyBRL(newLimit)} | economia mensal estimada ${formatCurrencyBRL(suggestedCut)}`
            );
        }
    }
    const step4 = step4Lines.join("\n");

    // Etapa 5 — Simulação do orçamento
    const estimatedSavings = nonEssentialCandidates
        .slice(0, 5)
        .reduce((acc, item) => acc + item.monthlyValue * 0.2, 0);
    const simulatedVariable = Math.max(0, ind.totalVariableCostsMonthly - estimatedSavings);
    const simulatedBalance = ind.totalIncomeMonthly - (ind.totalFixedCostsMonthly + simulatedVariable + ind.totalDebts);

    const step5 = [
        "Etapa 5 — Simulação do orçamento",
        `- Orçamento atual (saldo mensal): ${formatCurrencyBRL(ind.monthlyBalance)}`,
        `- Reduções hipotéticas aplicadas: ${formatCurrencyBRL(estimatedSavings)}`,
        `- Orçamento simulado (saldo mensal estimado): ${formatCurrencyBRL(simulatedBalance)}`,
        `- Economia estimada: ${formatCurrencyBRL(estimatedSavings)}`
    ].join("\n");

    // Etapa 6 — Viabilidade matemática
    let step6;
    if (ind.objectiveAnalysis) {
        const oa = ind.objectiveAnalysis;
        const simulatedCapacity = Math.max(0, simulatedBalance);
        if (oa.isMathematicallyViable) {
            step6 = [
                "Etapa 6 — Viabilidade matemática",
                `- Cálculo: capacidade atual ${formatCurrencyBRL(ind.savingsCapacity)} >= necessário mensal ${formatCurrencyBRL(oa.requiredMonthly)} (${formatCurrencyBRL(oa.remainingToAccumulate)} / ${oa.termMonths} meses).`,
                "- Conclusão: o objetivo é matematicamente viável no prazo informado."
            ].join("\n");
        } else {
            const suggestedMonths = simulatedCapacity > 0
                ? Math.ceil(oa.remainingToAccumulate / simulatedCapacity)
                : null;
            step6 = [
                "Etapa 6 — Viabilidade matemática",
                `- Cálculo: necessário mensal ${formatCurrencyBRL(oa.requiredMonthly)} (${formatCurrencyBRL(oa.remainingToAccumulate)} / ${oa.termMonths} meses) vs. capacidade atual ${formatCurrencyBRL(ind.savingsCapacity)} (déficit de ${formatCurrencyBRL(oa.monthlyGap)}/mês).`,
                "- Alternativas: (a) ajustar o prazo" + (suggestedMonths ? ` para ~${suggestedMonths} meses com capacidade simulada de ${formatCurrencyBRL(simulatedCapacity)}/mês` : "") + ", (b) reduzir o valor desejado ou (c) aumentar a capacidade de economia."
            ].join("\n");
        }
    } else {
        step6 = [
            "Etapa 6 — Viabilidade matemática",
            "- Sem objetivo ativo cadastrado para validar viabilidade matemática."
        ].join("\n");
    }

    // Etapa 7 — Próximo passo
    let nextStepText = "Registre suas receitas e despesas mensais usando a opção 1 do menu.";
    if (missingItems.includes("objetivo financeiro ativo cadastrado")) {
        nextStepText = "Cadastre seu objetivo financeiro ativo (descrição, valor desejado e prazo em meses) usando a opção 2 do menu.";
    } else if (ind.objectiveAnalysis && !ind.objectiveAnalysis.isMathematicallyViable) {
        nextStepText = "Escolha entre ampliar o prazo do objetivo ou reduzir uma despesa não essencial registrada e registrar o novo lançamento.";
    } else if (ind.savingsCapacity > 0) {
        nextStepText = `Destine mensalmente ${formatCurrencyBRL(ind.objectiveAnalysis ? ind.objectiveAnalysis.requiredMonthly : ind.savingsCapacity)} para o objetivo e registre o aporte em Fundo de reserva.`;
    }

    const step7 = [
        "Etapa 7 — Próximo passo",
        `- ${nextStepText}`
    ].join("\n");

    return `${headerNote}${step1}\n\n${step2}\n\n${step3}\n\n${step4}\n\n${step5}\n\n${step6}\n\n${step7}`;
}


function formatTransactionsConsultation(filterType = null) {
    const txs = Array.isArray(financialData.transactions) ? financialData.transactions : [];
    const filtered = filterType
        ? txs.filter((t) => String(t.type).toLowerCase() === String(filterType).toLowerCase())
        : txs;

    const lines = [];
    if (filtered.length === 0) {
        lines.push(filterType
            ? `Nenhum lançamento encontrado para "${filterType}".`
            : "Nenhum lançamento financeiro registrado até o momento."
        );
    } else {
        lines.push(filterType ? `Lançamentos — ${filterType}:` : "Todos os lançamentos registrados:");
        filtered.forEach((tx, idx) => {
            lines.push(
                `${idx + 1}. [${tx.type}] ${tx.category} — ${tx.description}: ${formatCurrencyBRL(tx.amount)} (${tx.frequency || "monthly"})`
            );
        });
    }

    if (financialData.objective) {
        const obj = financialData.objective;
        lines.push(
            `\nObjetivo ativo: ${obj.description} (${obj.type}) — Meta: ${formatCurrencyBRL(obj.targetAmount)} | Saldo atual: ${formatCurrencyBRL(obj.currentBalance)} | Prazo: ${obj.termMonths} meses`
        );
    } else {
        lines.push("\nObjetivo ativo: nenhum cadastrado.");
    }

    return lines.join("\n");
}


// ============================================================================
// 4. FLUXO CONVERSACIONAL, MENU E INTERPRETAÇÃO (SEÇÕES 6 E 8)
// ============================================================================

function getAllValidCategories() {
    return Object.entries(TRANSACTION_CATEGORIES_BY_TYPE).flatMap(([type, cats]) =>
        cats.map((category) => ({ type, category }))
    );
}


function inferTransactionFromFreeText(text) {
    const lower = text.toLowerCase();
    const amountMatch = text.match(/(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)/i);
    const amount = amountMatch ? parsePtNumber(amountMatch[1]) : NaN;

    let type = null;
    let category = null;

    if (lower.includes("salário") || lower.includes("salario") || lower.includes("renda fixa")) {
        type = "Renda fixa";
        category = "Renda líquida mensal (salário)";
    } else if (lower.includes("renda extra") || lower.includes("freela") || lower.includes("renda variável") || lower.includes("renda variavel")) {
        type = "Renda variável";
        category = "Renda extra";
    } else if (lower.includes("aluguel") || lower.includes("condomínio") || lower.includes("condominio") || lower.includes("moradia")) {
        type = "Custo fixo";
        category = "Moradia";
    } else if (lower.includes("luz") || lower.includes("água") || lower.includes("agua") || lower.includes("internet") || lower.includes("contas de consumo")) {
        type = "Custo fixo";
        category = "Contas de consumo";
    } else if (lower.includes("lazer") || cinemaOrBar(lower)) {
        type = "Custo variável";
        category = "Lazer";
    } else if (lower.includes("delivery") || lower.includes("ifood") || lower.includes("lanche") || lower.includes("pizza")) {
        type = "Custo variável";
        category = "Delivery";
    } else if (lower.includes("assinatura") || lower.includes("netflix") || lower.includes("spotify") || lower.includes("streaming")) {
        type = "Custo variável";
        category = "Assinaturas";
    } else if (lower.includes("uber") || lower.includes("ônibus") || lower.includes("onibus") || lower.includes("combustível") || lower.includes("combustivel") || lower.includes("transporte")) {
        type = "Custo variável";
        category = "Transporte";
    } else if (lower.includes("compras") || lower.includes("shopping")) {
        type = "Custo variável";
        category = "Compras";
    } else if (lower.includes("reserva") || lower.includes("guardar")) {
        type = "Fundo de reserva";
        category = "Valor a guardar";
    }

    const description = text
        .replace(/(?:r\$\s*)?\d+(?:[.,]\d{1,2})?/gi, "")
        .replace(/\b(cadastrar|registrar|lançar|lancar|receita|despesa|gasto|valor|de|no|na|em)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

    return {
        type,
        category,
        description: description || null,
        amount: Number.isFinite(amount) ? amount : null
    };
}


function cinemaOrBar(lower) {
    return lower.includes("cinema") || lower.includes("passeio") || lower.includes("bar");
}


function getMissingTransactionPrompt(draft) {
    const allowedSummary = Object.entries(TRANSACTION_CATEGORIES_BY_TYPE)
        .filter(([t]) => t !== "Dívidas")
        .map(([t, cats]) => `${t} (${cats.join(", ")})`)
        .join("; ");

    if (!draft.type) {
        return `Qual é o tipo do lançamento? Opções: Renda fixa, Renda variável, Custo fixo, Custo variável ou Fundo de reserva. (Categorias permitidas: ${allowedSummary})`;
    }
    if (!draft.category) {
        const cats = TRANSACTION_CATEGORIES_BY_TYPE[draft.type] || [];
        return `Qual é a categoria para "${draft.type}"? Opções válidas: ${cats.join(", ")}.`;
    }
    if (!draft.description) {
        return "Qual é a descrição do lançamento (ex.: Aluguel, Conta de luz, Salário)?";
    }
    if (draft.amount === undefined || draft.amount === null || !Number.isFinite(Number(draft.amount)) || Number(draft.amount) < 0) {
        return "Qual é o valor numérico (não negativo) do lançamento?";
    }
    return null;
}


function getMissingObjectivePrompt(draft) {
    if (!draft.description) {
        return "Qual é a descrição do objetivo financeiro (ex.: Montar fundo de reserva)?";
    }
    if (draft.targetAmount === undefined || draft.targetAmount === null || !Number.isFinite(Number(draft.targetAmount)) || Number(draft.targetAmount) <= 0) {
        return "Qual é o valor desejado para esse objetivo (em R$)?";
    }
    if (draft.termMonths === undefined || draft.termMonths === null || !Number.isFinite(Number(draft.termMonths)) || Number(draft.termMonths) <= 0) {
        return "Qual é o prazo para atingir o objetivo (em meses)?";
    }
    return null;
}


function consumeConversationalStep(userText) {
    const trimmed = userText.trim();

    if (conversationalFlowState.mode === "transaction") {
        const inferred = inferTransactionFromFreeText(trimmed);
        const draft = conversationalFlowState.draft;

        if (!draft.type && inferred.type) draft.type = inferred.type;
        if (!draft.category && inferred.category) draft.category = inferred.category;
        if (!draft.description && inferred.description) draft.description = inferred.description;
        if ((draft.amount === undefined || draft.amount === null) && inferred.amount !== null) {
            draft.amount = inferred.amount;
        }

        // Se o usuário respondeu diretamente ao campo que faltava:
        if (!draft.type) {
            const matchedType = Object.keys(TRANSACTION_CATEGORIES_BY_TYPE).find(
                (t) => t.toLowerCase() === trimmed.toLowerCase()
            );
            if (matchedType) draft.type = matchedType;
        } else if (!draft.category) {
            const cats = TRANSACTION_CATEGORIES_BY_TYPE[draft.type] || [];
            const matchedCat = cats.find((c) => c.toLowerCase() === trimmed.toLowerCase());
            if (matchedCat) {
                draft.category = matchedCat;
            }
        } else if (!draft.description) {
            draft.description = trimmed;
        } else if (draft.amount === undefined || draft.amount === null) {
            const parsedVal = parsePtNumber(trimmed);
            if (Number.isFinite(parsedVal) && parsedVal >= 0) {
                draft.amount = parsedVal;
            }
        }

        const nextPrompt = getMissingTransactionPrompt(draft);
        if (nextPrompt) {
            return { handled: true, reply: nextPrompt };
        }

        const res = addFinancialTransaction(draft);
        conversationalFlowState = { mode: null, draft: {} };

        if (!res.ok) {
            return {
                handled: true,
                reply: `Não foi possível cadastrar o lançamento: ${res.error}\n\n${MENU_TEXT}`
            };
        }

        return {
            handled: true,
            reply: `Lançamento cadastrado com sucesso: [${res.transaction.type}] ${res.transaction.category} — ${res.transaction.description} (${formatCurrencyBRL(res.transaction.amount)}).\n\n${MENU_TEXT}`
        };
    }

    if (conversationalFlowState.mode === "objective") {
        const draft = conversationalFlowState.draft;

        if (!draft.description) {
            draft.description = trimmed;
        } else if (draft.targetAmount === undefined || draft.targetAmount === null) {
            const target = parsePtNumber(trimmed);
            if (Number.isFinite(target) && target > 0) {
                draft.targetAmount = target;
            }
        } else if (draft.termMonths === undefined || draft.termMonths === null) {
            const term = parsePtNumber(trimmed);
            if (Number.isFinite(term) && term > 0) {
                draft.termMonths = term;
            }
        } else if (draft.currentBalance === undefined || draft.currentBalance === null) {
            const bal = parsePtNumber(trimmed);
            if (Number.isFinite(bal) && bal >= 0) {
                draft.currentBalance = bal;
            }
        }

        const nextPrompt = getMissingObjectivePrompt(draft);
        if (nextPrompt) {
            return { handled: true, reply: nextPrompt };
        }

        return { handled: true, finalizeObjective: true };
    }

    return { handled: false };
}


async function handleLocalFinancialIntent(userText) {
    const stepResult = consumeConversationalStep(userText);
    if (stepResult.handled && stepResult.finalizeObjective) {
        const res = await saveFinancialObjective(conversationalFlowState.draft);
        conversationalFlowState = { mode: null, draft: {} };

        if (!res.ok) {
            return `${res.error}\n\n${MENU_TEXT}`;
        }

        return `Objetivo financeiro salvo: "${res.objective.description}" — Meta de ${formatCurrencyBRL(res.objective.targetAmount)} em ${res.objective.termMonths} meses (Saldo atual: ${formatCurrencyBRL(res.objective.currentBalance)}).\n\n${MENU_TEXT}`;
    }

    if (stepResult.handled) {
        return stepResult.reply;
    }

    const clean = userText.trim();
    const lower = clean.toLowerCase();

    if (clean === "1" || lower.includes("cadastrar lançamento") || lower.includes("cadastrar lancamento") || lower.includes("novo lançamento")) {
        const inferred = inferTransactionFromFreeText(clean);
        conversationalFlowState = {
            mode: "transaction",
            draft: {
                type: inferred.type || null,
                category: inferred.category || null,
                description: clean === "1" ? null : inferred.description,
                amount: inferred.amount
            }
        };
        const prompt = getMissingTransactionPrompt(conversationalFlowState.draft);
        return prompt || "Informe os dados do lançamento.";
    }

    if (clean === "2" || lower.includes("cadastrar objetivo") || lower.includes("novo objetivo")) {
        conversationalFlowState = {
            mode: "objective",
            draft: {
                type: "Objetivo financeiro",
                description: null,
                targetAmount: null,
                termMonths: null,
                currentBalance: 0
            }
        };
        return getMissingObjectivePrompt(conversationalFlowState.draft);
    }

    if (clean === "3" || lower.includes("consultar lançamentos") || lower.includes("consultar lancamentos") || lower.includes("ver lançamentos")) {
        recordAuditLog({
            operation: "consultar_lancamentos",
            operationType: "consulta",
            data: { count: financialData.transactions.length },
            result: "Consulta de lançamentos executada.",
            status: "sucesso"
        });
        return `${formatTransactionsConsultation()}\n\n${MENU_TEXT}`;
    }

    if (clean === "4" || lower.includes("analisar planejamento") || lower.includes("análise financeira") || lower.includes("analise financeira") || lower.includes("analisar finanças")) {
        const report = buildSevenStepFinancialReport();
        recordAuditLog({
            operation: "analisar_planejamento_financeiro",
            operationType: "analise",
            data: { transactionCount: financialData.transactions.length, hasObjective: Boolean(financialData.objective) },
            result: "Análise financeira em 7 etapas gerada com base nos dados armazenados.",
            status: "sucesso"
        });
        return `${report}\n\n${MENU_TEXT}`;
    }

    if (clean === "5" || lower.includes("consultar log") || lower.includes("auditoria") || lower.includes("ver log")) {
        recordAuditLog({
            operation: "consultar_log",
            operationType: "auditoria",
            data: { totalLogs: financialData.auditLogs.length },
            result: "Consulta de LOG executada.",
            status: "sucesso"
        });
        return formatAuditLogsForDisplay();
    }

    if (lower === "menu" || lower.includes("ajuda") || lower.includes("opções") || lower.includes("opcoes") || lower.includes("olá") || lower.includes("ola") || lower.includes("oi")) {
        return MENU_TEXT;
    }

    // Se a mensagem livre contém valor e intenção de gasto/receita, tenta iniciar cadastro guiado.
    const freeInference = inferTransactionFromFreeText(clean);
    if (freeInference.amount !== null || freeInference.type !== null) {
        conversationalFlowState = {
            mode: "transaction",
            draft: {
                type: freeInference.type,
                category: freeInference.category,
                description: freeInference.description,
                amount: freeInference.amount
            }
        };
        const missingPrompt = getMissingTransactionPrompt(conversationalFlowState.draft);
        if (!missingPrompt) {
            const added = addFinancialTransaction(conversationalFlowState.draft);
            conversationalFlowState = { mode: null, draft: {} };
            if (added.ok) {
                return `Lançamento registrado: [${added.transaction.type}] ${added.transaction.category} — ${added.transaction.description} (${formatCurrencyBRL(added.transaction.amount)}).\n\n${MENU_TEXT}`;
            }
            return `${added.error}\n\n${MENU_TEXT}`;
        }
        return missingPrompt;
    }

    return null;
}


function buildDeterministicFinancialContextForPrompt() {
    const indicators = calculateFinancialIndicators();
    return JSON.stringify({
        indicators,
        objective: financialData.objective,
        transactionsCount: financialData.transactions.length,
        transactions: financialData.transactions.slice(-30)
    });
}


// ============================================================================
// 5. MODAL PADRÃO DO SISTEMA
// ============================================================================

function mostrarModal({
    tipo = "sucesso",
    titulo = "Aviso",
    mensagem = "",
    confirmacao = false
}) {
    const icones = {
        sucesso: '<i class="fa-solid fa-circle-check"></i>',
        erro: '<i class="fa-solid fa-circle-xmark"></i>',
        atencao: '<i class="fa-solid fa-triangle-exclamation"></i>',
        confirmacao: '<i class="fa-solid fa-circle-question"></i>'
    };

    modalIcon.innerHTML = icones[tipo] || icones.sucesso;
    modalTitle.textContent = titulo;
    modalMessage.textContent = mensagem;

    modalCancel.style.display = confirmacao ? "inline-block" : "none";
    modalConfirm.textContent = confirmacao ? "Confirmar" : "Entendi";
    modalOverlay.style.display = "flex";

    return new Promise((resolve) => {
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


// ============================================================================
// 6. MODO DE TESTES / RESPOSTAS SIMULADAS
// ============================================================================

async function sendTestModeResponse(userText) {
    const typingIndicator = showTypingIndicator();
    const waitingTime = Math.floor(Math.random() * 600 + 500);
    await delay(waitingTime);
    typingIndicator.remove();

    const localReply = await handleLocalFinancialIntent(userText);
    const replyText = localReply || `Modo de testes ativo.\n\n${MENU_TEXT}`;

    appendMessage(replyText, "assistant");
    recordMessageInHistory(replyText, "assistant");
}


// ============================================================================
// 7. LEITURA DE .ENV E COMUNICAÇÃO COM MICROSOFT FOUNDRY
// ============================================================================

function getProviderDisplayName(providerKey) {
    if (providerKey === "gemini") return "Google Gemini";
    if (providerKey === "chatgpt") return "Microsoft Foundry";
    return providerKey;
}


function isValidHttpUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:";
    } catch {
        return false;
    }
}


function parseEnvContent(content) {
    const entries = {};
    const lines = String(content || "").split(/\r?\n/);

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        const normalizedLine = line.startsWith("export ")
            ? line.slice(7).trim()
            : line;

        const eqIndex = normalizedLine.indexOf("=");
        if (eqIndex <= 0) continue;

        const key = normalizedLine.slice(0, eqIndex).trim();
        let val = normalizedLine.slice(eqIndex + 1).trim();

        if (
            (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
            (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
        ) {
            val = val.slice(1, -1);
        }

        entries[key] = val.trim();
    }

    const baseUrl = entries.FOUNDRY_BASE_URL || "";
    const apiKey = entries.FOUNDRY_API_KEY || "";
    const model = entries.FOUNDRY_MODEL || "";

    const missing = [];
    if (!baseUrl) missing.push("FOUNDRY_BASE_URL");
    if (!apiKey) missing.push("FOUNDRY_API_KEY");
    if (!model) missing.push("FOUNDRY_MODEL");

    if (missing.length > 0) {
        return {
            ok: false,
            error: `Variáveis obrigatórias ausentes ou vazias no .env: ${missing.join(", ")}.`
        };
    }

    if (!isValidHttpUrl(baseUrl)) {
        return {
            ok: false,
            error: "A variável FOUNDRY_BASE_URL deve conter uma URL HTTP ou HTTPS válida."
        };
    }

    return {
        ok: true,
        data: {
            foundryBaseUrl: baseUrl,
            foundryApiKey: apiKey,
            foundryModel: model
        }
    };
}


function buildChatCompletionsUrl(rawEndpoint) {
    const trimmed = String(rawEndpoint || "").trim();
    if (!isValidHttpUrl(trimmed)) {
        return "";
    }

    const normalized = trimmed.replace(/\/+$/, "");
    if (normalized.endsWith("/chat/completions")) {
        return normalized;
    }

    return `${normalized}/chat/completions`;
}


function buildConversationMessages(providerKey, currentUserText) {
    const messages = [];
    const systemPrompt = (assistantSettings.providers?.[providerKey]?.systemPrompt || "").trim();
    const deterministicContext = buildDeterministicFinancialContextForPrompt();

    const combinedSystem = [
        systemPrompt,
        `Dados financeiros verificáveis calculados em JavaScript (não recalcule nem invente valores): ${deterministicContext}`,
        `Menu oficial do Finance IA:\n${MENU_TEXT}`
    ].filter(Boolean).join("\n\n");

    if (combinedSystem) {
        messages.push({
            role: "system",
            content: combinedSystem
        });
    }

    const activeConv = getActiveConversation();
    if (activeConv && Array.isArray(activeConv.messages)) {
        for (const item of activeConv.messages) {
            if (item && (item.role === "user" || item.role === "assistant") && typeof item.text === "string") {
                messages.push({
                    role: item.role,
                    content: item.text
                });
            }
        }
    }

    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== "user" || lastMsg.content !== currentUserText) {
        messages.push({
            role: "user",
            content: currentUserText
        });
    }

    return messages;
}


function extractAssistantText(payload) {
    if (!payload || typeof payload !== "object") {
        const err = new Error("UNEXPECTED_STRUCTURE");
        err.code = "UNEXPECTED_STRUCTURE";
        throw err;
    }

    const choices = payload.choices;
    if (!Array.isArray(choices) || choices.length === 0) {
        const err = new Error("UNEXPECTED_STRUCTURE");
        err.code = "UNEXPECTED_STRUCTURE";
        throw err;
    }

    const firstChoice = choices[0];
    const content = firstChoice?.message?.content ?? firstChoice?.text;

    if (typeof content !== "string") {
        const err = new Error("UNEXPECTED_STRUCTURE");
        err.code = "UNEXPECTED_STRUCTURE";
        throw err;
    }

    const cleanContent = content.trim();
    if (!cleanContent) {
        const err = new Error("EMPTY_RESPONSE");
        err.code = "EMPTY_RESPONSE";
        throw err;
    }

    return cleanContent;
}


function formatIntegrationError(error, statusCode = null) {
    const code = error?.code || error?.message || "";

    if (code === "INVALID_ENDPOINT") {
        return "O endpoint configurado é inválido. Informe uma URL HTTP/HTTPS válida nas configurações.";
    }
    if (code === "MISSING_API_KEY") {
        return "A chave de API não está disponível na sessão atual. Importe um arquivo .env ou informe a chave nas configurações.";
    }
    if (code === "MISSING_DEPLOYMENT") {
        return "O nome do deployment (FOUNDRY_MODEL) não foi informado nas configurações.";
    }
    if (code === "EMPTY_SYSTEM_PROMPT") {
        return "O prompt do sistema está vazio. Preencha a instrução do sistema nas configurações antes de enviar.";
    }
    if (code === "EMPTY_RESPONSE") {
        return "O serviço retornou uma resposta vazia.";
    }
    if (code === "UNEXPECTED_STRUCTURE") {
        return "A resposta recebida do serviço possui uma estrutura inesperada.";
    }

    if (typeof statusCode === "number") {
        if (statusCode === 401 || statusCode === 403) {
            return `Falha de autenticação ou permissão (HTTP ${statusCode}). Verifique a chave de API e as permissões do recurso.`;
        }
        if (statusCode === 404) {
            return "Recurso ou deployment não encontrado (HTTP 404). Verifique o endpoint e o nome do deployment.";
        }
        if (statusCode === 429) {
            return "Limite de requisições atingido ou deployment temporariamente indisponível (HTTP 429).";
        }
        if (statusCode >= 500) {
            return `O serviço de IA está indisponível no momento (HTTP ${statusCode}).`;
        }
        return `Erro na comunicação com a API (HTTP ${statusCode}).`;
    }

    if (error instanceof TypeError) {
        return "Falha de rede ou bloqueio de CORS ao conectar com o endpoint configurado. Verifique a conectividade e a política CORS do recurso.";
    }

    return "Não foi possível obter resposta do serviço de IA no momento.";
}


async function sendMessageToFoundry(userText) {
    const providerKey = assistantSettings.activeProvider;
    const providerConfig = assistantSettings.providers?.[providerKey] || {};
    const apiKey = (runtimeConfig?.[providerKey]?.apiKey || "").trim();
    const deploymentName = (providerConfig.model || "").trim();
    const systemPrompt = (providerConfig.systemPrompt || "").trim();
    const endpointUrl = buildChatCompletionsUrl(providerConfig.apiEndpoint);

    if (!endpointUrl) {
        const err = new Error("INVALID_ENDPOINT");
        err.code = "INVALID_ENDPOINT";
        throw err;
    }

    if (!apiKey) {
        const err = new Error("MISSING_API_KEY");
        err.code = "MISSING_API_KEY";
        throw err;
    }

    if (providerKey === "chatgpt" && !deploymentName) {
        const err = new Error("MISSING_DEPLOYMENT");
        err.code = "MISSING_DEPLOYMENT";
        throw err;
    }

    if (!systemPrompt) {
        const err = new Error("EMPTY_SYSTEM_PROMPT");
        err.code = "EMPTY_SYSTEM_PROMPT";
        throw err;
    }

    const requestBody = {
        model: deploymentName || providerKey,
        messages: buildConversationMessages(providerKey, userText)
    };

    let response;
    try {
        response = await fetch(endpointUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`
            },
            body: JSON.stringify(requestBody)
        });
    } catch (networkError) {
        console.error("Erro de rede/CORS na chamada ao provedor de IA:", networkError.name);
        throw networkError;
    }

    let responseData = null;
    try {
        responseData = await response.json();
    } catch (parseError) {
        if (!response.ok) {
            const httpErr = new Error(`HTTP_${response.status}`);
            httpErr.statusCode = response.status;
            throw httpErr;
        }
        console.error("Falha ao interpretar JSON da resposta da IA:", parseError.name);
        const structErr = new Error("UNEXPECTED_STRUCTURE");
        structErr.code = "UNEXPECTED_STRUCTURE";
        throw structErr;
    }

    if (!response.ok) {
        console.error("Erro HTTP na resposta da IA:", {
            status: response.status,
            errorCode: responseData?.error?.code || null
        });
        const httpErr = new Error(`HTTP_${response.status}`);
        httpErr.statusCode = response.status;
        throw httpErr;
    }

    return extractAssistantText(responseData);
}


// ============================================================================
// 8. MENSAGENS E ÁREA DE CONVERSA
// ============================================================================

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
    const messageElement = document.createElement("div");
    messageElement.className = `message ${role}`;
    messageElement.textContent = text;
    messagesContainer.appendChild(messageElement);

    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    return messageElement;
}


function startNewConversation() {
    closeSettingsPanel();
    conversationalFlowState = { mode: null, draft: {} };

    messagesContainer.innerHTML = "";
    welcomeSection.classList.remove("is-hidden");

    messageInput.value = "";
    messageInput.focus();

    if (contentArea) {
        contentArea.scrollTop = 0;
    }

    chatState.activeConversationId = null;
    saveConversationsToStorage();
    renderRecentList();
}


messageForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isSendingMessage) return;

    const text = messageInput.value.trim();
    if (!text) {
        recordAuditLog({
            operation: "enviar_mensagem",
            operationType: "validacao",
            data: null,
            result: "Tentativa de envio de mensagem vazia bloqueada.",
            status: "falha"
        });
        return;
    }

    setComposerBusy(true);

    try {
        welcomeSection.classList.add("is-hidden");
        appendMessage(text, "user");
        recordMessageInHistory(text, "user");
        messageInput.value = "";

        if (assistantSettings.testMode) {
            await sendTestModeResponse(text);
            return;
        }

        // Em modo real, operações determinísticas de menu/cadastro/consulta/LOG/7 etapas
        // podem ser resolvidas ou apoiadas pelo JavaScript; demais mensagens vão ao Foundry.
        const localResult = await handleLocalFinancialIntent(text);
        if (localResult) {
            const typingIndicator = showTypingIndicator();
            await delay(250);
            typingIndicator.remove();
            appendMessage(localResult, "assistant");
            recordMessageInHistory(localResult, "assistant");
            return;
        }

        const typingIndicator = showTypingIndicator();

        try {
            const assistantReply = await sendMessageToFoundry(text);
            typingIndicator.remove();
            appendMessage(assistantReply, "assistant");
            recordMessageInHistory(assistantReply, "assistant");

            recordAuditLog({
                operation: "comunicacao_ia",
                operationType: "integracao_ia",
                data: { provider: assistantSettings.activeProvider },
                result: "Resposta recebida do provedor de IA.",
                status: "sucesso"
            });
        } catch (error) {
            typingIndicator.remove();

            const friendlyMessage = formatIntegrationError(
                error,
                error?.statusCode ?? null
            );

            recordAuditLog({
                operation: "comunicacao_ia",
                operationType: "integracao_ia",
                data: {
                    provider: assistantSettings.activeProvider,
                    statusCode: error?.statusCode ?? null,
                    errorCode: error?.code || error?.name || "erro"
                },
                result: friendlyMessage,
                status: "falha"
            });

            await mostrarModal({
                tipo: "erro",
                titulo: "Falha na integração com a IA",
                mensagem: friendlyMessage
            });
        }
    } finally {
        setComposerBusy(false);
        if (messageInput && settingsSection?.classList.contains("is-hidden")) {
            messageInput.focus();
        }
    }
});


if (newPlanButton) {
    newPlanButton.addEventListener("click", startNewConversation);
}


function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}


function showTypingIndicator() {
    const typingElement = document.createElement("div");
    typingElement.className = "message assistant typing";
    typingElement.innerHTML = `
        <span></span>
        <span></span>
        <span></span>
    `;

    messagesContainer.appendChild(typingElement);

    if (contentArea) {
        contentArea.scrollTop = contentArea.scrollHeight;
    }

    return typingElement;
}


// ============================================================================
// 9. HISTÓRICO DE CONVERSAS E BARRA LATERAL
// ============================================================================

function getActiveConversation() {
    return (
        chatState.conversations.find(
            (conv) => conv.id === chatState.activeConversationId
        ) || null
    );
}


function buildConversationTitle(firstMessageText) {
    const cleanText = firstMessageText.replace(/\s+/g, " ").trim();
    return cleanText.length > 36
        ? `${cleanText.slice(0, 36)}...`
        : cleanText;
}


function recordMessageInHistory(text, role) {
    let conversation = getActiveConversation();

    if (!conversation) {
        conversation = {
            id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            title: buildConversationTitle(text),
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

    saveConversationsToStorage();
    renderRecentList();
}


function openConversation(conversationId) {
    const conversation = chatState.conversations.find((c) => c.id === conversationId);
    if (!conversation) return;

    closeSettingsPanel();
    chatState.activeConversationId = conversation.id;
    saveConversationsToStorage();

    messagesContainer.innerHTML = "";
    welcomeSection.classList.add("is-hidden");

    conversation.messages.forEach((msg) => {
        appendMessage(msg.text, msg.role);
    });

    renderRecentList();
}


async function deleteConversation(conversationId) {
    const conversation = chatState.conversations.find((c) => c.id === conversationId);
    if (!conversation) return;

    const confirmed = await mostrarModal({
        tipo: "confirmacao",
        titulo: "Excluir conversa?",
        mensagem: `Deseja realmente excluir a conversa "${conversation.title}"?`,
        confirmacao: true
    });

    if (!confirmed) return;

    const wasActive = chatState.activeConversationId === conversationId;
    chatState.conversations = chatState.conversations.filter(
        (c) => c.id !== conversationId
    );

    if (wasActive) {
        const nextConversation = chatState.conversations[0] || null;
        chatState.activeConversationId = nextConversation ? nextConversation.id : null;

        saveConversationsToStorage();
        renderRecentList();

        if (nextConversation) {
            openConversation(nextConversation.id);
        } else {
            messagesContainer.innerHTML = "";
            welcomeSection.classList.remove("is-hidden");
            if (contentArea) {
                contentArea.scrollTop = 0;
            }
        }
        return;
    }

    saveConversationsToStorage();
    renderRecentList();
}


function renderRecentList() {
    if (!recentList) return;

    recentList.innerHTML = "";

    chatState.conversations.forEach((conv) => {
        const isActive = conv.id === chatState.activeConversationId;

        const row = document.createElement("div");
        row.className = "recent-row";
        if (isActive) {
            row.classList.add("active");
        }

        const itemButton = document.createElement("button");
        itemButton.type = "button";
        itemButton.className = "recent-item";
        itemButton.textContent = conv.title;
        itemButton.title = conv.title;
        if (isActive) {
            itemButton.classList.add("active");
        }

        itemButton.addEventListener("click", () => {
            openConversation(conv.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-recent-button";
        deleteButton.setAttribute("aria-label", `Excluir conversa ${conv.title}`);
        deleteButton.title = "Excluir conversa";
        deleteButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';

        deleteButton.addEventListener("click", (event) => {
            event.stopPropagation();
            deleteConversation(conv.id);
        });

        row.appendChild(itemButton);
        row.appendChild(deleteButton);
        recentList.appendChild(row);
    });
}


// ============================================================================
// 10. PAINEL DE CONFIGURAÇÕES MULTI-IA (GEMINI E MICROSOFT FOUNDRY)
// ============================================================================

function populateConfigFields(providerKey) {
    const providerData = assistantSettings.providers[providerKey];
    const temporaryData = runtimeConfig[providerKey];

    if (!providerData || !temporaryData) {
        console.error("Configuração de provedor inválida:", providerKey);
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
    if (!settingsSection) return;

    const currentProvider = assistantSettings.activeProvider;
    populateConfigFields(currentProvider);

    if (testModeToggle) {
        testModeToggle.checked = assistantSettings.testMode;
    }

    settingsSection.classList.remove("is-hidden");
    if (contentArea) contentArea.classList.add("is-hidden");
    if (composerForm) composerForm.classList.add("is-hidden");
}


function closeSettingsPanel() {
    if (!settingsSection) return;

    settingsSection.classList.add("is-hidden");
    if (contentArea) contentArea.classList.remove("is-hidden");
    if (composerForm) composerForm.classList.remove("is-hidden");
    if (messageInput) messageInput.focus();
}


if (settingsButton) {
    settingsButton.addEventListener("click", openSettingsPanel);
}

if (closeSettingsButton) {
    closeSettingsButton.addEventListener("click", closeSettingsPanel);
}


if (envFileInput) {
    envFileInput.addEventListener("change", async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        try {
            const text = await file.text();
            const parsedEnv = parseEnvContent(text);

            if (!parsedEnv.ok) {
                recordAuditLog({
                    operation: "importar_env",
                    operationType: "configuracao",
                    data: { fileName: file.name },
                    result: parsedEnv.error,
                    status: "falha"
                });

                await mostrarModal({
                    tipo: "erro",
                    titulo: "Arquivo .env inválido",
                    mensagem: parsedEnv.error
                });
                event.target.value = "";
                return;
            }

            const { foundryBaseUrl, foundryApiKey, foundryModel } = parsedEnv.data;

            assistantSettings.activeProvider = "chatgpt";
            assistantSettings.providers.chatgpt = {
                systemPrompt: assistantSettings.providers.chatgpt?.systemPrompt || "",
                apiEndpoint: foundryBaseUrl,
                model: foundryModel
            };

            runtimeConfig.chatgpt.apiKey = foundryApiKey;
            const saved = saveSettingsToStorage();

            if (activeProviderSelect) {
                activeProviderSelect.value = "chatgpt";
            }

            populateConfigFields("chatgpt");

            recordAuditLog({
                operation: "importar_env",
                operationType: "configuracao",
                data: {
                    fileName: file.name,
                    endpoint: foundryBaseUrl,
                    model: foundryModel,
                    persisted: saved
                },
                result: "Configurações do .env carregadas (chave mantida apenas em memória).",
                status: saved ? "sucesso" : "falha"
            });

            await mostrarModal({
                tipo: "sucesso",
                titulo: ".env carregado",
                mensagem: "Endpoint e deployment salvos. A chave da API foi carregada apenas na memória desta sessão."
            });
        } catch (error) {
            console.error("Erro ao ler arquivo .env:", error);
            recordAuditLog({
                operation: "importar_env",
                operationType: "configuracao",
                data: { fileName: file.name },
                result: "Falha ao ler arquivo .env.",
                status: "falha"
            });

            await mostrarModal({
                tipo: "erro",
                titulo: "Falha na leitura do .env",
                mensagem: "Não foi possível ler o arquivo selecionado."
            });
        } finally {
            event.target.value = "";
        }
    });
}


if (activeProviderSelect) {
    activeProviderSelect.addEventListener("change", (event) => {
        const selectedProvider = event.target.value;

        if (!assistantSettings.providers[selectedProvider] ||
            !runtimeConfig[selectedProvider]) {
            mostrarModal({
                tipo: "erro",
                titulo: "Provedor inválido",
                mensagem: "O provedor selecionado não é válido."
            });
            return;
        }

        assistantSettings.activeProvider = selectedProvider;
        saveSettingsToStorage();

        if (settingsSection &&
            !settingsSection.classList.contains("is-hidden")) {
            populateConfigFields(selectedProvider);
        }
    });
}


if (settingsForm) {
    settingsForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const selectedProvider = activeProviderSelect
            ? activeProviderSelect.value
            : assistantSettings.activeProvider;

        if (!assistantSettings.providers[selectedProvider] ||
            !runtimeConfig[selectedProvider]) {
            mostrarModal({
                tipo: "erro",
                titulo: "Provedor inválido",
                mensagem: "Selecione um provedor de IA válido."
            });
            return;
        }

        assistantSettings.providers[selectedProvider] = {
            systemPrompt: systemPromptInput ? systemPromptInput.value.trim() : "",
            apiEndpoint: apiEndpointInput ? apiEndpointInput.value.trim() : "",
            model: modelInput ? modelInput.value.trim() : ""
        };

        runtimeConfig[selectedProvider].apiKey =
            apiKeyInput ? apiKeyInput.value.trim() : "";

        assistantSettings.activeProvider = selectedProvider;

        if (testModeToggle) {
            assistantSettings.testMode = testModeToggle.checked;
        }

        const saved = saveSettingsToStorage();

        recordAuditLog({
            operation: "salvar_configuracoes",
            operationType: "configuracao",
            data: {
                provider: selectedProvider,
                endpoint: assistantSettings.providers[selectedProvider].apiEndpoint,
                model: assistantSettings.providers[selectedProvider].model,
                testMode: assistantSettings.testMode
            },
            result: saved ? "Configurações salvas." : "Falha ao salvar configurações.",
            status: saved ? "sucesso" : "falha"
        });

        const providerLabel = getProviderDisplayName(selectedProvider);

        mostrarModal({
            tipo: "sucesso",
            titulo: "Configurações salvas!",
            mensagem: `As configurações do ${providerLabel} foram salvas com sucesso.`
        });

        closeSettingsPanel();
    });
}


// ============================================================================
// 11. SINCRONIZAÇÃO INICIAL DA INTERFACE
// ============================================================================

if (activeProviderSelect) {
    activeProviderSelect.value = assistantSettings.activeProvider;
}

renderRecentList();
