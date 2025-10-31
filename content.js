// ====== Funções utilitárias ======
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ====== Substitui o conteúdo do editor ======
async function modifyMessage(editorElement, savedName) {
  if (!savedName) return;

  const currentText = editorElement.innerText.trim();
  if (!currentText) return;

  // Evita duplicar prefixo
  if (currentText.startsWith(`*${savedName}:*`)) return;

  const formattedMessage = `*${savedName}:*\n${currentText}`;

  editorElement.focus();

  // Remove o conteúdo atual simulando backspaces (método reconhecido pelo Lexical)
  const textLength = currentText.length;
  for (let i = 0; i < textLength; i++) {
    const deleteEvent = new InputEvent("beforeinput", {
      inputType: "deleteContentBackward",
      bubbles: true,
      cancelable: true,
    });
    editorElement.dispatchEvent(deleteEvent);
  }

  // Insere o texto novo simulando digitação real
  const insertEvent = new InputEvent("beforeinput", {
    inputType: "insertText",
    data: formattedMessage,
    bubbles: true,
    cancelable: true,
  });
  editorElement.dispatchEvent(insertEvent);

  // Força atualização visual e interna
  const inputEvent = new InputEvent("input", { bubbles: true });
  editorElement.dispatchEvent(inputEvent);

}

// ====== Controle de envio ======
let isSimulating = false;

async function handleKeydown(e, editorElement, savedName) {
  if (isSimulating) return;

  if (e.key === "Enter" && !e.shiftKey) {
    console.log("Enter pressionado – modificando mensagem");
    e.preventDefault();
    e.stopImmediatePropagation();

    await modifyMessage(editorElement, savedName);

    // Simula o envio com Enter após inserir prefixo
    setTimeout(() => {
      console.log("Simulando envio da mensagem");
      isSimulating = true;
      editorElement.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
      );
      setTimeout(() => (isSimulating = false), 100);
    }, 120);
  }
}

// ====== Vincula listeners ======
function attachListeners(mainElement, savedName) {
  console.log("Anexando listeners...");

  function bindEditor(editorElement) {
    if (!editorElement) return;
    console.log("Campo de texto encontrado!");
    editorElement.addEventListener(
      "keydown",
      (e) => handleKeydown(e, editorElement, savedName),
      { capture: true }
    );
  }

  // Procura o campo inicial
  let editorElement = mainElement.querySelector(
    'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
  );

  if (editorElement) {
    bindEditor(editorElement);
  } else {
    console.log("Campo de texto inicial não encontrado, aguardando...");
  }

  // Observa recriações do campo (ex: após enviar áudio)
  const innerObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          node.matches?.('div[contenteditable="true"][data-lexical-editor][role="textbox"]')
        ) {
          console.log("Novo campo de texto detectado – reanexando listener!");
          bindEditor(node);
        }

        // Cobre casos em que o campo vem aninhado em outro elemento
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function"
        ) {
          const nested = node.querySelector(
            'div[contenteditable="true"][data-lexical-editor][role="textbox"]'
          );
          if (nested) {
            console.log("Campo recriado dentro de nó filho – reanexando listener!");
            bindEditor(nested);
          }
        }
      }
    }
  });

  innerObserver.observe(mainElement, { childList: true, subtree: true });
}

// ====== Detecta quando o painel principal aparece ======
function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          typeof node.querySelector === "function" &&
          (node.id === "main" || node.querySelector("#main"))
        ) {
          console.log("Main detectado via observer");
          chrome.storage.local.get(["savedName"], (result) => {
            const savedName = result.savedName || "Atendente";
            const mainEl = document.querySelector("#main") || node;
            attachListeners(mainEl, savedName);
          });
        }
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

// ====== Polling de segurança caso o observer falhe ======
function waitForMain() {
  const mainElement =
    document.querySelector("#main") ||
    document.querySelector('main[data-testid="conversation-panel-wrapper"]');

  if (mainElement) {
    console.log("Main encontrado via polling");
    chrome.storage.local.get(["savedName"], (result) => {
      const savedName = result.savedName || "Atendente";
      attachListeners(mainElement, savedName);
    });
  } else {
    setTimeout(waitForMain, 500);
  }
}

// ====== Inicializa ======
setupObserver();
waitForMain();
