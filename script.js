document.addEventListener("DOMContentLoaded", function () {
    console.log("Script cargado - Iniciando aplicación...");

    // ========== ELEMENTOS DEL DOM ==========
    const messageInput = document.getElementById("messageInput");
    const analyzeBtn = document.getElementById("analyzeBtn");
    const clearBtn = document.getElementById("clearBtn");
    const resultsContainer = document.getElementById("resultsContainer");
    const summaryContent = document.getElementById("summaryContent");

    // Verificar que todos los elementos existan
    if (
        !messageInput ||
        !analyzeBtn ||
        !clearBtn ||
        !resultsContainer ||
        !summaryContent
    ) {
        console.error("ERROR: No se encontraron todos los elementos del DOM");
        alert("Error al cargar la aplicación. Recarga la página.");
        return;
    }

    console.log("Elementos del DOM encontrados correctamente");

    // ========== CONFIGURACIÓN ==========
    const HEART_EMOJIS = [
        "🤍",
        "💜",
        "💛",
        "💚",
        "💙",
        "🧡",
        "❤️",
        "🖤",
        "🩵",
        "🩷",
        "🤎",
        "🩶",
        "♥️",
    ];

    // ========== VARIABLES DE ESTADO ==========
    let lastResults = null;
    let lastPodiums = null;
    let exportButtonAdded = false;

    // ========== FUNCIONES BÁSICAS ==========

    function detectHeartEmoji(text, startIndex) {
        if (!text || startIndex >= text.length) return "";

        const searchLength = Math.min(10, text.length - startIndex);
        const searchText = text.substring(
            startIndex,
            startIndex + searchLength,
        );

        // Buscar en orden de prioridad
        for (const emoji of HEART_EMOJIS) {
            if (searchText.indexOf(emoji) !== -1) {
                return emoji;
            }
        }

        return "";
    }

    function findAllHearts(text) {
        const found = [];
        for (const emoji of HEART_EMOJIS) {
            if (text.indexOf(emoji) !== -1) {
                found.push(emoji);
            }
        }
        return found;
    }

    function cleanName(name) {
        if (!name) return "";

        // Eliminar caracteres problemáticos pero mantener emojis
        let cleaned = name;

        // Eliminar caracteres de control específicos
        cleaned = cleaned.replace(/[\u200B-\u200D\uFEFF\u202E]/g, "");

        // Eliminar símbolos no deseados (pero mantener puntos y espacios)
        cleaned = cleaned.replace(
            /[\[\]{}()<>~`!@#$%^&*_+=|\\:;"',?U+2068U+2069]/g,
            " ",
        );

        // Reducir múltiples espacios a uno solo
        cleaned = cleaned.replace(/\s+/g, " ").trim();

        return cleaned || name;
    }

    // ========== FUNCIÓN PRINCIPAL DE ANÁLISIS ==========

    function analyzeMessages() {
        console.log("Iniciando análisis...");

        const messages = messageInput.value;
        if (!messages || !messages.trim()) {
            alert("Por favor, ingresa algunos mensajes para analizar.");
            return;
        }

        const lines = messages.split("\n");
        const results = {};
        const podiumTotals = {};

        // Inicializar podios
        HEART_EMOJIS.forEach((emoji) => {
            podiumTotals[emoji] = 0;
        });

        let processedLines = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;

            const lineLower = line.toLowerCase();

            // DETECTAR PODIOS
            if (lineLower.includes("podio")) {
                const podiumMatch = line.match(/podio\s*([+-]?)\s*(\d+)/i);
                if (podiumMatch) {
                    const sign = podiumMatch[1] || "+";
                    const points = parseInt(podiumMatch[2]);
                    const finalPoints = sign === "+" ? points : -points;

                    const hearts = findAllHearts(line);
                    const houseEmoji = hearts.length > 0 ? hearts[0] : "🩵";

                    podiumTotals[houseEmoji] += finalPoints;
                    processedLines++;
                    continue;
                }
            }

            // DETECTAR PUNTOS NORMALES
            const pointMatch = line.match(/([+-])\s*(\d+)/);
            if (!pointMatch) continue;

            const sign = pointMatch[1];
            const points = parseInt(pointMatch[2]);
            const finalPoints = sign === "+" ? points : -points;

            const pointIndex = line.indexOf(pointMatch[0]);
            const afterSignIndex = pointIndex + pointMatch[0].length;

            // Obtener emoji
            const emoji = detectHeartEmoji(line, afterSignIndex);
            if (!emoji) continue;

            // BUSCAR NOMBRE (versión simple y confiable)
            let name = "";

            const atMatch = line.match(/@([^\s\n]+)/);
            if (atMatch) {
                name = cleanName(atMatch[1]);
            }

            if (!name || name.length < 1) {
                console.log(`Línea ${i + 1}: No se pudo extraer nombre`);
                continue;
            }

            // REGISTRAR RESULTADO
            if (!results[name]) {
                results[name] = {
                    totals: {},
                    details: [],
                };
            }

            if (!results[name].totals[emoji]) {
                results[name].totals[emoji] = 0;
            }
            results[name].totals[emoji] += finalPoints;

            results[name].details.push({
                points: finalPoints,
                emoji: emoji,
                raw: line.trim(),
            });

            processedLines++;
        }

        console.log(
            `Análisis completado. Líneas procesadas: ${processedLines}`,
        );
        console.log("Resultados:", results);

        // Guardar para exportación
        lastResults = results;
        lastPodiums = podiumTotals;

        // Mostrar resultados
        displayResults(results, podiumTotals);

        // Asegurar botón de exportación
        addExportButton();
    }

    // ========== MOSTRAR RESULTADOS ==========

    function displayResults(results, podiumTotals) {
        // Limpiar contenedores
        resultsContainer.innerHTML = "";
        summaryContent.innerHTML = "";

        if (Object.keys(results).length === 0) {
            resultsContainer.innerHTML =
                '<div class="result-item">No se encontraron patrones válidos en los mensajes.</div>';
            summaryContent.innerHTML =
                "No se pudieron extraer datos de los mensajes.";
            return;
        }

        // Ordenar resultados
        const sortedResults = Object.entries(results).sort((a, b) => {
            const totalA = Object.values(a[1].totals).reduce(
                (sum, val) => sum + val,
                0,
            );
            const totalB = Object.values(b[1].totals).reduce(
                (sum, val) => sum + val,
                0,
            );
            return totalB - totalA;
        });

        // Estadísticas
        let peopleCount = 0;
        let totalAllPoints = 0;
        const globalTotals = {};

        // Crear elementos para cada persona
        for (const [name, data] of sortedResults) {
            peopleCount++;
            const totalPerson = Object.values(data.totals).reduce(
                (sum, val) => sum + val,
                0,
            );
            totalAllPoints += totalPerson;

            // Actualizar totales globales
            for (const [emoji, points] of Object.entries(data.totals)) {
                globalTotals[emoji] = (globalTotals[emoji] || 0) + points;
            }

            // Crear elemento
            const resultItem = document.createElement("div");
            resultItem.className = "result-item";
            resultItem.style.borderLeftColor =
                totalPerson >= 0 ? "#560bad" : "#ff4081";

            // Elementos por emoji
            const emojiElements = Object.entries(data.totals)
                .map(([emoji, points]) => {
                    const pointColor =
                        points >= 0 ? "" : 'style="color: #ff4081;"';
                    return `<div class="points-type"><span class="points-value" ${pointColor}>${points}</span> <span class="emoji-icon">${emoji}</span></div>`;
                })
                .join("");

            // Detalles
            const detailItems = data.details
                .slice(0, 5)
                .map((d) => {
                    const sign = d.points >= 0 ? "+" : "";
                    const color =
                        d.points >= 0 ? "" : 'style="color: #ff4081;"';
                    return `<span class="point-item" ${color}>${sign}${d.points}${d.emoji}</span>`;
                })
                .join(" ");

            const moreItems =
                data.details.length > 5
                    ? `<span class="point-item">... y ${data.details.length - 5} más</span>`
                    : "";

            const totalDisplay =
                totalPerson >= 0
                    ? `<div class="total-all">Total: ${totalPerson}</div>`
                    : `<div class="total-all" style="color: #ff4081;">Total: ${totalPerson}</div>`;

            resultItem.innerHTML = `
                    <div class="person-name">${name}</div>
                    <div class="total-points">${emojiElements}</div>
                    ${totalDisplay}
                    <div class="points-detail">${detailItems}${moreItems}</div>
                `;

            resultsContainer.appendChild(resultItem);
        }

        // Podios
        let podiumSection = "";
        let totalPodiumPoints = 0;
        let hasPodiums = false;

        const activePodiums = Object.entries(podiumTotals).filter(
            ([emoji, points]) => points !== 0,
        );

        if (activePodiums.length > 0) {
            hasPodiums = true;
            podiumSection = `
                    <div class="summary" style="margin-top: 20px; border-left-color: #FFD700;">
                        <div class="summary-title" style="color: #FFD700;">🏆 Puntos de Podio por Casa</div>
                        <div class="summary-content">
                `;

            activePodiums.forEach(([emoji, points]) => {
                totalPodiumPoints += points;
                const sign = points >= 0 ? "+" : "";
                podiumSection += `
                        <div class="summary-item">
                            <strong>Casa ${emoji}:</strong> ${sign}${points}
                        </div>
                    `;
            });

            podiumSection += `
                        </div>
                        <div style="margin-top: 15px; font-weight: bold;">
                            <strong>Total Podios:</strong> ${totalPodiumPoints >= 0 ? "+" : ""}${totalPodiumPoints}
                        </div>
                    </div>
                `;
        }

        // Resumen general
        const globalEmojiSummary = Object.entries(globalTotals)
            .filter(([_, points]) => points !== 0)
            .sort((a, b) => b[1] - a[1])
            .map(([emoji, points]) => {
                const sign = points >= 0 ? "+" : "";
                return `<div class="summary-item"><strong>Total ${emoji}:</strong> ${sign}${points}</div>`;
            })
            .join("");

        const grandTotal = totalAllPoints + totalPodiumPoints;

        summaryContent.innerHTML = `
                <div class="summary-content">
                    <div class="summary-item">
                        <strong>Personas encontradas:</strong> ${peopleCount}
                    </div>
                    ${globalEmojiSummary}
                    <div class="summary-item">
                        <strong>Total personas:</strong> ${totalAllPoints >= 0 ? "+" : ""}${totalAllPoints}
                    </div>
                    ${hasPodiums ? `<div class="summary-item"><strong>Total podios:</strong> ${totalPodiumPoints >= 0 ? "+" : ""}${totalPodiumPoints}</div>` : ""}
                    <div class="summary-item" style="background-color: rgba(157, 78, 221, 0.1); font-weight: bold;">
                        <strong>TOTAL GENERAL:</strong> ${grandTotal >= 0 ? "+" : ""}${grandTotal}
                    </div>
                    <div class="summary-item">
                        <strong>Promedio por persona:</strong> ${peopleCount > 0 ? Math.round(totalAllPoints / peopleCount) : 0}
                    </div>
                </div>
                ${podiumSection}
            `;
    }

    // ========== SISTEMA DE EXPORTACIÓN ==========

    function addExportButton() {
        if (exportButtonAdded) return;

        // Verificar si ya existe
        if (document.getElementById("exportBtn")) {
            exportButtonAdded = true;
            return;
        }

        const buttonGroup = document.querySelector(".button-group");
        if (!buttonGroup) return;

        const exportBtn = document.createElement("button");
        exportBtn.id = "exportBtn";
        exportBtn.className = "analyze-btn";
        exportBtn.innerHTML = "📥 Exportar a TXT";
        exportBtn.style.backgroundColor = "#28a745";
        exportBtn.style.marginTop = "10px";

        exportBtn.addEventListener("click", function () {
            exportToTxt();
        });

        buttonGroup.appendChild(exportBtn);
        exportButtonAdded = true;
        console.log("Botón de exportación agregado");
    }

    function exportToTxt() {
        if (!lastResults || Object.keys(lastResults).length === 0) {
            alert(
                "No hay resultados para exportar. Primero analiza los mensajes.",
            );
            return;
        }

        try {
            // Crear contenido
            let content = `ANÁLISIS DE PUNTOS - ${new Date().toLocaleString()}\n`;
            content += "=".repeat(60) + "\n\n";

            content += "RESULTADOS:\n";
            content += "=".repeat(60) + "\n\n";

            // Ordenar resultados
            const sortedResults = Object.entries(lastResults).sort((a, b) => {
                const totalA = Object.values(a[1].totals).reduce(
                    (sum, val) => sum + val,
                    0,
                );
                const totalB = Object.values(b[1].totals).reduce(
                    (sum, val) => sum + val,
                    0,
                );
                return totalB - totalA;
            });

            sortedResults.forEach(([name, data], index) => {
                const totalPerson = Object.values(data.totals).reduce(
                    (sum, val) => sum + val,
                    0,
                );
                content += `${index + 1}. ${name}: ${totalPerson} puntos\n`;

                // Detalles por emoji
                Object.entries(data.totals).forEach(([emoji, points]) => {
                    const sign = points >= 0 ? "+" : "";
                    content += `   ${sign}${points} ${emoji}\n`;
                });

                content += "\n";
            });

            // Podios si hay
            if (lastPodiums) {
                const activePodiums = Object.entries(lastPodiums).filter(
                    ([_, points]) => points !== 0,
                );
                if (activePodiums.length > 0) {
                    content += "PODIOS:\n";
                    content += "=".repeat(60) + "\n\n";

                    activePodiums.forEach(([emoji, points]) => {
                        const sign = points >= 0 ? "+" : "";
                        content += `Casa ${emoji}: ${sign}${points}\n`;
                    });

                    content += "\n";
                }
            }

            // Crear y descargar archivo
            const blob = new Blob([content], {
                type: "text/plain;charset=utf-8",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");

            const now = new Date();
            const filename = `analisis_${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}_${now.getHours()}-${now.getMinutes()}.txt`;

            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            console.log("Archivo exportado:", filename);
        } catch (error) {
            console.error("Error al exportar:", error);
            alert("Error al exportar los datos.");
        }
    }

    // ========== FUNCIONES AUXILIARES ==========

    function clearContent() {
        messageInput.value = "";
        resultsContainer.innerHTML = "";
        summaryContent.innerHTML = "Esperando análisis de datos...";
        lastResults = null;
        lastPodiums = null;
        console.log("Contenido limpiado");
    }

    // ========== INICIALIZACIÓN ==========

    function init() {
        console.log("Inicializando aplicación...");

        // Configurar eventos
        analyzeBtn.addEventListener("click", analyzeMessages);
        clearBtn.addEventListener("click", clearContent);

        // Análisis automático al cargar si hay contenido
        setTimeout(() => {
            if (messageInput.value.trim()) {
                console.log(
                    "Contenido detectado, analizando automáticamente...",
                );
                analyzeMessages();
            } else {
                console.log("Sin contenido inicial");
            }
        }, 1000);

        console.log("Aplicación inicializada correctamente");
    }

    // Iniciar la aplicación
    init();
});
