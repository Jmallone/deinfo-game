document.addEventListener('DOMContentLoaded', () => {
    // === REFERÊNCIAS DE UI ===
    const playerStabilityValueUI = document.getElementById('player-stability-value');
    const playerStabilityBarUI = document.getElementById('player-stability');
    const opponentStabilityValueUI = document.getElementById('opponent-stability-value');
    const opponentStabilityBarUI = document.getElementById('opponent-stability');
    const playerHandUI = document.getElementById('player-hand');
    const opponentHandUI = document.getElementById('opponent-hand');
    const deckCountUI = document.getElementById('deck-count');
    const playerPaUI = document.getElementById('player-pa-value');
    const playerIntelUI = document.getElementById('player-intel-value');
    const roundNumberUI = document.getElementById('round-number');
    const endTurnButton = document.getElementById('end-turn-button');
    const gameMessageUI = document.getElementById('game-message');
    const opponentPlayedCardsUI = document.getElementById('opponent-played-cards');
    const playerPlayedCardsUI = document.getElementById('player-played-cards');
    const cardShopModal = document.getElementById('card-shop-modal');
    const shopCardsContainer = document.getElementById('shop-cards-container');
    const skipShopButton = document.getElementById('skip-shop-button');
    const centerTooltip = document.getElementById('center-tooltip');
    const centerTooltipContent = document.getElementById('center-tooltip-content');
    const logList = document.getElementById('log-list');

    // === ESTADO DO JOGO ===
    let allCards = [];
    let playerDeck = [], opponentDeck = [];
    let playerHand = [], opponentHand = [];
    let playerStability = 100, opponentStability = 100;
    let round = 1, playerPA = 2, opponentPA = 1;
    let playerIntel = 10, opponentIntel = 10;
    let isPlayerTurn = true;
    let opponentAttackCardOnField = null;

    const playerPersistentAttacks = [];
    const opponentPersistentAttacks = [];

    // Flags para loja e ofertas especiais
    let shopOpenCount = 0;
    let hasUsedClearFieldOffer = false;
    let isFirstOpponentTurn = true;

    // === LÓGICA DE INICIALIZAÇÃO ===
    async function setupGame() {
        const response = await fetch('cards-pt_BR.json');
        allCards = await response.json();
        const attackCards = allCards.filter(c => c.type === 'Ataque');
        const defenseCards = allCards.filter(c => c.type === 'Defesa');
        playerDeck = shuffle([...getRandomCards(attackCards, 9), ...getRandomCards(defenseCards, 6)]);
        opponentDeck = shuffle([...getRandomCards(attackCards, 9), ...getRandomCards(defenseCards, 6)]);
        for (let i = 0; i < 5; i++) { drawCard(playerDeck, playerHand); drawCard(opponentDeck, opponentHand); }
        ensureMixedHand(playerHand, playerDeck);
        ensureMixedHand(opponentHand, opponentDeck);
        ensureOpponentOpeningAttacks();
        updateUI();
        gameMessageUI.textContent = "Seu turno. Jogue uma carta.";
        endTurnButton.disabled = false;
    }

    // === FUNÇÕES AUXILIARES ===
    function shuffle(array) { return array.sort(() => Math.random() - 0.5); }
    function getRandomCards(cardArray, count) { return shuffle([...cardArray]).slice(0, count); }
    function drawCard(deck, hand) { if (deck.length > 0) hand.push(deck.pop()); }
    function handHasType(hand, type) { return hand.some(c => c.type === type); }
    function ensureMixedHand(hand, deck) {
        const hasAttack = handHasType(hand, 'Ataque');
        const hasDefense = handHasType(hand, 'Defesa');
        if (hasAttack && hasDefense) return;
        const neededType = hasAttack ? 'Defesa' : 'Ataque';
        const deckIndex = deck.findIndex(c => c.type === neededType);
        if (deckIndex !== -1) { const replaced = hand.pop(); const [pulled] = deck.splice(deckIndex, 1); hand.push(pulled); deck.push(replaced); shuffle(deck); }
    }
    function ensureOpponentOpeningAttacks() {
        // Garante pelo menos 2 cartas de Ataque com custo 2 na mão do oponente
        const isCost2Attack = (c) => c.type === 'Ataque' && Number(c.cost) === 2;
        let countInHand = opponentHand.filter(isCost2Attack).length;
        // Traz do deck
        while (countInHand < 2) {
            const idxInDeck = opponentDeck.findIndex(isCost2Attack);
            if (idxInDeck !== -1) {
                const [pulled] = opponentDeck.splice(idxInDeck, 1);
                // Remove a última carta da mão para manter tamanho
                const replaced = opponentHand.pop();
                if (replaced) opponentDeck.push(replaced);
                opponentHand.push(pulled);
                countInHand++;
            } else {
                break;
            }
        }
        // Se ainda não houver 2, injeta diretamente do conjunto total como fallback
        while (countInHand < 2) {
            const fallback = allCards.find(isCost2Attack);
            if (!fallback) break;
            opponentHand.push(fallback);
            countInHand++;
        }
    }
    function getSkewedDefenseIntel() { const roll = Math.random(); if (roll < 0.8) return Math.random() < 0.5 ? 0 : 1; else return 2 + Math.floor(Math.random() * 4); }
    function getSkewedDefenseHeal() { const roll = Math.random(); if (roll < 0.8) return Math.random() < 0.5 ? 0 : 1; else return 2 + Math.floor(Math.random() * 2); }

    // === LOG ===
    function appendLogBlueRemovesRed(blueCard, redCard) {
        if (!logList) return;
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        entry.setAttribute('data-tooltip', `${blueCard.name}: ${blueCard.description || ''}\n${redCard.name}: ${redCard.description || ''}`);
        const blueSpan = document.createElement('span'); blueSpan.className = 'blue-name'; blueSpan.textContent = blueCard.name; blueSpan.title = blueCard.description || '';
        const redSpan = document.createElement('span'); redSpan.className = 'red-name'; redSpan.textContent = redCard.name; redSpan.title = redCard.description || '';
        entry.appendChild(blueSpan); entry.appendChild(document.createTextNode(' → ')); entry.appendChild(redSpan);
        logList.appendChild(entry); logList.scrollTop = logList.scrollHeight;
    }

    // === ATUALIZAÇÃO E RENDERIZAÇÃO DA UI ===
    function updateUI() {
        playerStabilityValueUI.textContent = playerStability;
        playerStabilityBarUI.style.width = `${playerStability}%`;
        opponentStabilityValueUI.textContent = opponentStability;
        opponentStabilityBarUI.style.width = `${opponentStability}%`;
        renderPlayerHand(); renderOpponentHand();
        deckCountUI.textContent = playerDeck.length;
        playerPaUI.textContent = playerPA;
        playerIntelUI.textContent = playerIntel;
        roundNumberUI.textContent = round;
    }

    function renderPlayerHand() {
        playerHandUI.innerHTML = '';
        playerHand.forEach((card, index) => { const cardDiv = createCardElement(card); cardDiv.addEventListener('click', () => onPlayerCardClick(card, index)); playerHandUI.appendChild(cardDiv); });
    }
    function renderOpponentHand() {
        opponentHandUI.innerHTML = '';
        document.getElementById('opponent-card-count').textContent = opponentHand.length;
        for (let i = 0; i < opponentHand.length; i++) { const cardDiv = document.createElement('div'); cardDiv.className = 'card card-back'; opponentHandUI.appendChild(cardDiv); }
    }

    function createCardElement(card) {
        const div = document.createElement('div'); div.className = `card card-${card.type.toLowerCase()}`; div.dataset.id = card.id; div.dataset.parentTactic = card.parent_tactic; div.setAttribute('data-tooltip', card.description);
        div.innerHTML = `
            <div class="card-header">
                <span class="card-name">${card.name}</span>
                <span class="card-cost" title="Custo em PA">⚡${card.cost}</span>
            </div>
            <p class="card-description">${card.description}</p>
            <p class="card-power">Poder: ${card.power}</p>
        `; return div;
    }

    // === JOGABILIDADE ===
    function canPlayNow() { return isPlayerTurn; }
    function onPlayerCardClick(card, index) { if (!canPlayNow()) return; const cardElement = playerHandUI.children[index]; if (cardElement.classList.contains('highlight')) { playCounter(card, index, opponentAttackCardOnField); } else { playCard(card, index); } }

    function playCard(card, index) {
        if (playerPA < card.cost) { alert('Pontos de Ação insuficientes!'); return; }
        playerPA -= card.cost; const cardElement = createCardElement(card); playerHand.splice(index, 1);
        if (card.type === 'Ataque') { playerPlayedCardsUI.appendChild(cardElement); playerPersistentAttacks.push({ card, element: cardElement }); gameMessageUI.textContent = `Você colocou "${card.name}" em campo (dano contínuo).`; updateUI(); }
        else { playerPlayedCardsUI.appendChild(cardElement); const removedCount = removePlayerDefenseClearsOpponent(card); const intelGain = getSkewedDefenseIntel(); const healGain = getSkewedDefenseHeal(); playerIntel += intelGain; playerStability = Math.min(100, playerStability + healGain); setTimeout(() => { applyCardEffect(card, 'player'); playerPlayedCardsUI.removeChild(cardElement); if (removedCount > 0) { gameMessageUI.textContent = `Sua defesa removeu ${removedCount} carta(s) vermelha(s). (+💰${intelGain}, +${healGain} Estabilidade)`; } else { gameMessageUI.textContent = `Defesa aplicada. (+💰${intelGain}, +${healGain} Estabilidade)`; } updateUI(); checkGameOver(); }, 800); }
    }

    function applyCardEffect(card, caster) { const power = parseInt(card.power, 10); if (card.type === 'Ataque') { if (caster === 'player') opponentStability = Math.max(0, opponentStability + power); else playerStability = Math.max(0, playerStability + power); } else { if (caster === 'player') playerStability = Math.min(100, playerStability + power); else opponentStability = Math.min(100, opponentStability + power); } }

    function removePlayerDefenseClearsOpponent(defenseCard) {
        const tactic = defenseCard.parent_tactic; const toRemove = opponentPersistentAttacks.filter(({ card }) => card.parent_tactic === tactic);
        toRemove.forEach(({ element, card }) => { if (element && element.parentNode) opponentPlayedCardsUI.removeChild(element); appendLogBlueRemovesRed(defenseCard, card); });
        const remaining = opponentPersistentAttacks.filter(({ card }) => card.parent_tactic !== tactic); const removedCount = opponentPersistentAttacks.length - remaining.length; opponentPersistentAttacks.length = 0; remaining.forEach(item => opponentPersistentAttacks.push(item)); return removedCount;
    }
    function removeOpponentDefenseClearsPlayer(defenseCard) {
        const tactic = defenseCard.parent_tactic; const toRemove = playerPersistentAttacks.filter(({ card }) => card.parent_tactic === tactic);
        toRemove.forEach(({ element, card }) => { if (element && element.parentNode) playerPlayedCardsUI.removeChild(element); appendLogBlueRemovesRed(defenseCard, card); });
        const remaining = playerPersistentAttacks.filter(({ card }) => card.parent_tactic !== tactic); const removedCount = playerPersistentAttacks.length - remaining.length; playerPersistentAttacks.length = 0; remaining.forEach(item => playerPersistentAttacks.push(item)); return removedCount;
    }

    function highlightCountersInHand(targetCard) { const targetTactic = targetCard.dataset.parentTactic; let hasAny = false; Array.from(playerHandUI.children).forEach((cardElement, index) => { const handCard = playerHand[index]; if (handCard.type === 'Defesa' && handCard.parent_tactic === targetTactic) { hasAny = true; cardElement.classList.add('highlight'); } }); if (!hasAny) { showNoCounterTooltip(targetTactic); } }
    function removeHighlights() { Array.from(playerHandUI.children).forEach(c => c.classList.remove('highlight')); hideCenterTooltip(); }
    function showNoCounterTooltip(targetTactic) { const possibleDefenses = allCards.filter(c => c.type === 'Defesa' && c.parent_tactic === targetTactic).slice(0, 8); const list = possibleDefenses.map(c => `- ${c.name}`).join('<br>'); const title = 'Não existe cartas Blue para contra-atacar.'; const subtitle = possibleDefenses.length > 0 ? '<br><br>Cartas que poderiam contra-atacar:' : ''; centerTooltipContent.innerHTML = `${title}${subtitle}<br>${list}`; centerTooltip.style.display = 'flex'; }
    function hideCenterTooltip() { centerTooltip.style.display = 'none'; centerTooltipContent.innerHTML = ''; }
    function attachHoverForOpponentAttack(cardElement) { cardElement.addEventListener('mouseover', () => highlightCountersInHand(cardElement)); cardElement.addEventListener('mouseout', () => { removeHighlights(); }); }

    function playCounter(counterCard, counterIndex, targetCardElement) {
        if (playerPA < counterCard.cost) { alert('Pontos de Ação insuficientes para contra-atacar!'); return; }
        playerPA -= counterCard.cost;
        playerIntel += 5;
        gameMessageUI.textContent = `Você neutralizou "${targetCardElement.querySelector('.card-name').textContent}"! (+💰5 Intel)`;
        opponentPlayedCardsUI.removeChild(targetCardElement);
        playerHand.splice(counterIndex, 1);
        opponentAttackCardOnField = null;
        removeHighlights();
        updateUI();
    }
    
    // === TURNOS E IA ===
    endTurnButton.addEventListener('click', () => { if (isPlayerTurn) endPlayerTurn(); });

    function endPlayerTurn() {
        let totalDamage = 0; playerPersistentAttacks.forEach(({ card }) => { const p = parseInt(card.power, 10); if (p < 0) totalDamage += Math.abs(p) / 2; }); if (totalDamage > 0) { opponentStability = Math.max(0, opponentStability - Math.floor(totalDamage)); }
        updateUI(); isPlayerTurn = false; gameMessageUI.textContent = "Turno do Oponente..."; endTurnButton.disabled = true; removeHighlights(); setTimeout(opponentTurn, 1200);
    }

    function opponentTurn() {
        // PA do primeiro turno do oponente garante 2 para permitir ataques custo 2
        opponentPA = isFirstOpponentTurn ? 2 : round;
        isFirstOpponentTurn = false;
        const playableCards = opponentHand.filter(c => c.cost <= opponentPA);
        let cardToPlay = null;
        if (playableCards.length > 0) { if (playerPersistentAttacks.length > 0 && playableCards.some(c => c.type === 'Defesa')) cardToPlay = playableCards.find(c => c.type === 'Defesa'); else if (playableCards.some(c => c.type === 'Ataque')) cardToPlay = playableCards.find(c => c.type === 'Ataque'); else cardToPlay = playableCards[0]; }
        if (cardToPlay) {
            opponentPA -= cardToPlay.cost; const cardIndex = opponentHand.findIndex(c => c.id === cardToPlay.id); opponentHand.splice(cardIndex, 1);
            const cardElement = createCardElement(cardToPlay); opponentPlayedCardsUI.appendChild(cardElement); gameMessageUI.textContent = `Oponente jogou "${cardToPlay.name}"!`; updateUI();
            if (cardToPlay.type === 'Ataque') { opponentPersistentAttacks.push({ card: cardToPlay, element: cardElement }); opponentAttackCardOnField = cardElement; attachHoverForOpponentAttack(cardElement); }
            else {
                setTimeout(() => {
                    const removedCount = removeOpponentDefenseClearsPlayer(cardToPlay);
                    const oppIntelGain = getSkewedDefenseIntel();
                    const oppHealGain = getSkewedDefenseHeal();
                    opponentIntel += oppIntelGain;
                    applyCardEffect(cardToPlay, 'opponent');
                    opponentStability = Math.min(100, opponentStability + oppHealGain);
                    opponentPlayedCardsUI.removeChild(cardElement);
                    if (removedCount > 0) {
                        const power = parseInt(cardToPlay.power, 10) || 0;
                        const totalHeal = oppHealGain + Math.max(0, power);
                        gameMessageUI.textContent = `A defesa do oponente removeu ${removedCount} da(s) sua(s) carta(s) vermelha(s). (+💰${oppIntelGain}, +${totalHeal} Estabilidade)`;
                    }
                    updateUI();
                }, 800);
            }
        } else { gameMessageUI.textContent = "Oponente não jogou nenhuma carta."; }
        let totalDamage = 0; opponentPersistentAttacks.forEach(({ card }) => { const p = parseInt(card.power, 10); if (p < 0) totalDamage += Math.abs(p) / 2; }); if (totalDamage > 0) { playerStability = Math.max(0, playerStability - Math.floor(totalDamage)); } updateUI();

        if (Math.random() < 0.1) { const affordable = allCards.filter(c => (2 * Math.max(1, c.cost)) <= opponentIntel); if (affordable.length > 0) { const chosen = affordable[Math.floor(Math.random() * affordable.length)]; const price = Math.max(1, chosen.cost * 2); opponentIntel -= price; opponentHand.push(chosen); } }

        drawCard(opponentDeck, opponentHand); startPlayerTurn();
    }

    function startPlayerTurn() {
        round++; playerPA = Math.min(10, round); isPlayerTurn = true; gameMessageUI.textContent = "Seu turno. Jogue uma carta."; endTurnButton.disabled = false; updateUI(); checkGameOver();
        if ((round % 5) === 0) { showCardShop(); }
    }

    function checkGameOver() { if (playerStability <= 0) { alert('Você Perdeu! A nação foi desestabilizada.'); location.reload(); } else if (opponentStability <= 0) { alert('Você Venceu! O oponente foi neutralizado.'); location.reload(); } }

    // === LOJA DE CARTAS POR TURNO ===
    function pickShopCardsEnsuringCounter(baseSelection, minCounterNeeded) {
        const opponentTacticsInField = new Set(opponentPersistentAttacks.map(({ card }) => card.parent_tactic));
        let selection = [...baseSelection];
        const counters = allCards.filter(c => c.type === 'Defesa' && opponentTacticsInField.has(c.parent_tactic));
        if (minCounterNeeded && counters.length > 0) {
            const alreadyHasCounter = selection.some(c => c.type === 'Defesa' && opponentTacticsInField.has(c.parent_tactic));
            if (!alreadyHasCounter) {
                const forced = counters[Math.floor(Math.random() * counters.length)];
                selection[selection.length - 1] = forced; // garante pelo menos 1
            }
        }
        return selection;
    }

    function showCardShop() {
        gameMessageUI.textContent = "Loja aberta: compre 1 carta para a mão (opcional)."; cardShopModal.style.display = 'flex'; shopCardsContainer.innerHTML = '';
        shopOpenCount++;
        const baseSelection = getRandomCards(allCards, 3);
        const ensureCounter = shopOpenCount >= 3; // a partir da 3ª vez, garante counter
        const shopSelection = pickShopCardsEnsuringCounter(baseSelection, ensureCounter);
        const opponentTacticsInField = new Set(opponentPersistentAttacks.map(({ card }) => card.parent_tactic));
        shopSelection.forEach(card => {
            const cardElement = createCardElement(card);
            const intelCost = Math.max(1, card.cost * 2);
            if (card.type === 'Defesa' && opponentTacticsInField.has(card.parent_tactic)) { cardElement.classList.add('shop-card-highlight'); const badge = document.createElement('div'); badge.className = 'counter-badge'; badge.textContent = 'Counter'; cardElement.appendChild(badge); }
            const buyBtn = document.createElement('button'); buyBtn.className = 'buy-button'; buyBtn.textContent = `Comprar (💰${intelCost})`;
            buyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (playerIntel >= intelCost) { playerIntel -= intelCost; playerHand.push(card); updateUI(); alert(`Você comprou "${card.name}"!`); closeCardShop(); }
                else {
                    if (!hasUsedClearFieldOffer) {
                        const confirmClear = confirm('Intel insuficiente. Deseja LIMPAR TODO O SEU CAMPO e comprar esta carta? (1 vez)');
                        if (confirmClear) { while (playerPersistentAttacks.length) { const item = playerPersistentAttacks.pop(); if (item.element && item.element.parentNode) playerPlayedCardsUI.removeChild(item.element); } hasUsedClearFieldOffer = true; playerHand.push(card); updateUI(); alert(`Campo limpo! Você obteve "${card.name}".`); closeCardShop(); }
                    } else { alert('Créditos insuficientes. A oferta especial já foi usada.'); }
                }
            });
            cardElement.appendChild(buyBtn);
            shopCardsContainer.appendChild(cardElement);
        });

        if (Math.random() < 0.5) {
            const counterInShop = shopSelection.find(c => c.type === 'Defesa' && opponentTacticsInField.has(c.parent_tactic));
            const choice = counterInShop || shopSelection[0];
            const price = Math.max(1, choice.cost * 2);
            if (opponentIntel >= price) { opponentIntel -= price; opponentHand.push(choice); }
        }
    }

    function closeCardShop() { cardShopModal.style.display = 'none'; updateUI(); }
    skipShopButton.addEventListener('click', closeCardShop);

    setupGame();
});