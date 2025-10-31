function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    console.log('Enter pressionado no campo de texto focado!');
    // Aqui vamos adicionar a lógica de modificar a mensagem depois
    // Por enquanto, só previne o default pra testar (comente se quiser enviar normal)
    // e.preventDefault();
  }
}

function attachListeners(mainElement) {
  console.log('Anexando listener ao campo de texto');
  const editorElement = mainElement.querySelector('div[data-testid="conversation-compose-box-input"]') ||
                        mainElement.querySelector('div[contenteditable="true"][role="textbox"]') ||
                        mainElement.querySelector('div[data-lexical-editor]');
  
  if (editorElement) {
    console.log('Campo de texto encontrado:', editorElement);
    editorElement.addEventListener('keydown', handleKeydown, { capture: true });
  } else {
    console.log('Campo de texto NÃO encontrado! Verifique seletores.');
  }
}

function setupObserver() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE && typeof node.querySelector === 'function' && (node.id === 'main' || node.querySelector('#main'))) {
          console.log('Main detectado via observer');
          attachListeners(document.querySelector('#main') || node);
        }
      });
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function waitForMain() {
  const mainElement = document.querySelector('#main') || document.querySelector('main[data-testid="conversation-panel-wrapper"]');
  if (mainElement) {
    console.log('Main encontrado via polling');
    attachListeners(mainElement);
  } else {
    setTimeout(waitForMain, 500);
  }
}

// Inicia
setupObserver();
waitForMain();