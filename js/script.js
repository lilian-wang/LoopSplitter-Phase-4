/*-------------------------- 
  Constants
  --------------------------*/
const STORAGE_KEY = "lootSplitterState";

const DefaultPartySize = 1;

// Rarity multipliers that modify final value
const RarityMultiplier = Object.freeze({
    common: 1.0,
    uncommon: 1.2,
    rare: 1.5,
    epic: 2.0,
    legendary: 3.0
});

const GuildTaxThreshold = 1000;
const GuildTaxRate = 0.10;

const StudentId = 'lilianW';

/*-------------------------- 
  Application State
  --------------------------*/
// Global loot array that persists across the entire application
// Each loot item is stored an object with: { lootName, lootValue, lootRarity }
let loot = [];

// Current party size
let partySize = DefaultPartySize;

/*-------------------------- 
  DOM references
  --------------------------*/
const DOM = {
    partySize: document.getElementById('partySize'),
    partyError: document.getElementById('partyError'),
    nameInput: document.getElementById('lootName'),
    valueInput: document.getElementById('lootValue'),
    quantityInput: document.getElementById('lootQuantity'),
    raritySelect: document.getElementById('lootRarity'),
    lootError: document.getElementById('lootError'),
    splitBtn: document.getElementById('splitBtn'),
    splitError: document.getElementById('splitError'),
    splitResult: document.getElementById('splitResult'),
    serverResult: document.getElementById('serverResult'),
    totalLootDiv: document.getElementById('totalLoot'),
    noLootMsg: document.getElementById('noLootMessage'),
    lootRows: document.getElementById('lootRows')
};

/*-------------------------- 
  Helpers
  --------------------------*/
// Format a number as currency with two decimal places
function money(n) {
    return Number(n).toFixed(2);
}

// Render the loot list dynamically using a loop
function renderLoot(renderData) {
    DOM.lootRows.innerHTML = '';

    // Empty loot case
    if (renderData.length === 0) {
        DOM.noLootMsg.classList.remove('hidden');
    } else {
        DOM.noLootMsg.classList.add('hidden');

        // Build a list dynamically
        // Create .loot-row and .loot-cell elements
        for (let i = 0; i < renderData.length; i++) {
            const { lootName, lootValue, lootQuantity, lootRarity, finalValue, isNew } = renderData[i];
            const Row = document.createElement('div');
            const NameCell = document.createElement('div');
            const NameLine = document.createElement('div');
            const RarityLine = document.createElement('div');
            const ValueCell = document.createElement('div');
            const BaseLine = document.createElement('div');
            const FinalLine = document.createElement('div');
            const QuantityCell = document.createElement('div');
            const ActionCell = document.createElement('div');
            const RemoveBtn = document.createElement('button');

            // Capitalize rarity for display purposes
            const Rarity = lootRarity.charAt(0).toUpperCase() + lootRarity.slice(1);

            Row.className = `loot-row collapse-up rarity-${lootRarity}`;

            // If this is the newly added loot, animate it
            if (isNew) {
                Row.classList.add('fade-in');
            }
            
            NameCell.className = `loot-cell loot-name-cell`;
            NameCell.setAttribute('role', 'cell');
            NameLine.className = `loot-name`;
            NameLine.innerText = lootName;
            RarityLine.className = 'loot-rarity';
            RarityLine.innerText = Rarity;
            
            ValueCell.className = 'loot-cell loot-value-cell';
            ValueCell.setAttribute('role', 'cell');
            BaseLine.classList = 'loot-value-base';
            BaseLine.innerText = `Base: ${money(lootValue)}`;
            FinalLine.classList = 'loot-value-final';
            FinalLine.innerText = `Final: ${money(finalValue)}`;
            
            QuantityCell.className = 'loot-cell loot-quantity-cell';
            QuantityCell.setAttribute('role', 'cell');
            QuantityCell.innerText = lootQuantity;
            
            ActionCell.className = 'loot-cell loot-remove-cell loot-actions';
            ActionCell.setAttribute('role', 'cell');
            
            RemoveBtn.className = 'remove-btn';
            RemoveBtn.innerText = 'Remove';
            RemoveBtn.setAttribute('aria-label', `Remove ${lootName} from loot list`);
            RemoveBtn.addEventListener('click', function () {
                removeLoot(i);
            });

            // Stack name + rarity
            NameCell.appendChild(NameLine);
            NameCell.appendChild(RarityLine);

            // Stack base + value
            ValueCell.appendChild(BaseLine);
            ValueCell.appendChild(FinalLine);
            
            ActionCell.appendChild(RemoveBtn);

            // Append cells to row
            Row.appendChild(NameCell);
            Row.appendChild(ValueCell);
            Row.appendChild(QuantityCell);
            Row.appendChild(ActionCell);

            DOM.lootRows.appendChild(Row);
        }
    }
}

// Validate structure is an object with { loot, partySize }
function validateStructure(structure) {
    const validatedStructure = { loot: [] };

    if (Array.isArray(structure.loot)) {
        structure.loot.forEach(item => {
            if (typeof item.lootName === 'string' && item.lootName.trim() !== '' 
                && !isNaN(item.lootValue) && item.lootValue >= 0 
                && !isNaN(item.lootQuantity) && item.lootQuantity >= 1
                && typeof item.lootRarity === 'string' && RarityMultiplier.hasOwnProperty(item.lootRarity)) {
                    validatedStructure.loot.push(item);
                }
        });
    }

    validatedStructure.partySize = 
        typeof structure.partySize === 'number' && structure.partySize > 0 
        ? structure.partySize : DefaultPartySize;
    
    return validatedStructure;
}

/*-------------------------- 
  Core Functions
  --------------------------*/
function syncToServer() {
    let content = '';

    const Payload = {
        studentId: StudentId,
        state: {
            loot: loot,
            partySize: partySize
        }
    };

    // Clear previous messages
    DOM.serverResult.classList.remove('success', 'error');
    DOM.serverResult.textContent = '';

    fetch(`https://goldtop.hopto.org/save/${StudentId}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(Payload)
    })
    .then(response => response.json())
    .then(data => {
        if (data.status === 'saved') {
            content = 'Sync succeeded';

            DOM.serverResult.classList.add('success');
            DOM.serverResult.textContent = content;
        }  
    })
    .catch(error => {
        content = 'Sync failed';

        DOM.serverResult.classList.add('error');
        DOM.serverResult.textContent = content;
    })
}

function loadFromServer() {
    let validated = {};
    let content = '';

    // Clear previous messages
    DOM.serverResult.classList.remove('success', 'error');
    DOM.serverResult.textContent = '';

    fetch(`https://goldtop.hopto.org/load/${StudentId}`)
    .then(response => {
        if (!response.ok) {
            throw new Error('Non-200 response');
        }

        return response.json();
    })
    .then(data => {
        // Handle "empty" response
        if (data.status === 'empty') {
            content = 'No data exists';
            DOM.serverResult.textContent = content;
            return;
        } 
        
        // Must be "loaded" to proceed
        if (data.status !== 'loaded') {
            throw new Error('Invalid status');
        }
        
        // Validate studentId
        if (data.studentId !== StudentId) {
            throw new Error('Invalid studentId');
        }

         // Validate state object exists 
        if (!data.state || typeof data.state !== 'object') {
            throw new Error('Invalid state object');
        }

        // Validate loot array and partySize exists
        if (!Array.isArray(data.state.loot) || typeof data.state.partySize !== 'number')
        {
            throw new Error('Invalid state properties');
        }

        // Deep validation
        validated = validateStructure({ loot: data.state.loot, partySize: data.state.partySize });

        // If validation produced loot array
        if (validated && Array.isArray(validated.loot)) {
            
            // Assign loot and partySize
            loot = validated.loot;
            partySize = validated.partySize;

            // Save -> updateUI
            saveState();
            updateUI();

            content = 'Load succeeded';

            DOM.serverResult.classList.add('success');
            DOM.serverResult.textContent = content;
        }
    })
    .catch(error => {
        content = 'Load failed';

        DOM.serverResult.classList.add('error');
        DOM.serverResult.textContent = content;
    })
}

// Read the Storage information and write it to JSON
function restoreState() {
    let state = {};
    let restoredState = {};

    try {
        state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    }
    catch {
        // ignore corrupted storage
    }

    restoredState = validateStructure(state);

    return {
        loot: restoredState.loot,
        partySize: restoredState.partySize
    }
}

// Save the State information to the Storage information
function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ loot, partySize }));
}

// Clear the State information and remove the Storage information
function resetState() {
    loot = [];
    partySize = 1;
    localStorage.removeItem(STORAGE_KEY);
    DOM.partySize.value = 1;
    updateUI();
}

// Remove a loot
function removeLoot(i) {
    const row = DOM.lootRows.children[i];

    // Collapse the row
    row.classList.add('collapsing');

    // Wait for collapse animation, then remove loot
    setTimeout(() => {
        loot.splice(i, 1);
        saveState();
        updateUI();
    }, 250)
}

// Perform all rendering and all total calculation
function updateUI() {
    let totalLoot = 0;
    let totalAfterTax = 0;
    let guildTax = 0;
    let validState = true;
    let totalHtml = '';
    let renderData = [];

    DOM.splitError.textContent = '';
    DOM.splitResult.classList.add('hidden');
    DOM.totalLootDiv.classList.add('hidden');

    //-------------------------------
    // 1. Calculate totals
    //-------------------------------
    // Loop through all loot items and accumulate their final values
    for (let i = 0; i < loot.length; i++) {
        totalLoot += loot[i].lootValue * loot[i].lootQuantity * (RarityMultiplier[loot[i].lootRarity] ?? 1);
    }

    // Apply guild tax only if total exceeds the threshold
    if (totalLoot > GuildTaxThreshold) {
        guildTax = totalLoot * GuildTaxRate;
    }

    // Final total after tax deduction
    totalAfterTax = totalLoot - guildTax;

    //-------------------------------
    // 2. Render loot list
    //-------------------------------
    renderData = loot.map(item => ({
        ...item,
        finalValue: item.lootValue * (RarityMultiplier[item.lootRarity] ?? 1)
    }));

    renderLoot(renderData);

    // Update the running total
    totalHtml = `Total Loot: $${money(totalLoot)}`;

    if (guildTax > 0) {
        totalHtml += `
            <br>Guild Tax Applied: $${money(guildTax)}
            <br>Remaining Total: $${money(totalAfterTax)}
        `;
    }

    //-------------------------------
    // 3. Enable/disable Split button
    //-------------------------------
    validState = partySize > 0 && loot.length > 0;
    DOM.splitBtn.disabled = !validState;

    //-------------------------------
    // 4. Show/hide results
    //-------------------------------
    // Show the party size
    DOM.partySize.value = partySize;
    
    if (loot.length === 0) {
        let splitError = 'No loot to split.'

        DOM.splitError.textContent = splitError;
    } else {
        // Show the running total
        DOM.totalLootDiv.innerHTML = totalHtml;
        DOM.totalLootDiv.classList.remove('hidden');
        
        // Show the split results
        if (validState) {
            const Html = `
                Total Loot: $${money(totalAfterTax)}<br>
                Loot Per Party Member: $${money(totalAfterTax/partySize)}<br>
            `;

            DOM.splitResult.innerHTML = Html; 
            DOM.splitResult.classList.remove('hidden');
        }
    }
}

// Add a new loot with full validation
function addLoot() {
    let error = '';

    // Read all form fields
    const Name = DOM.nameInput.value.trim();
    const Value = parseFloat(DOM.valueInput.value.trim());
    const Quantity = parseInt(DOM.quantityInput.value.trim(), 10);
    const Rarity = DOM.raritySelect.value;

    // Validation for required fields
    if (Name === '') {
        error = 'Loot name cannot be empty.';

        DOM.nameInput.setAttribute('aria-invalid', 'true');
        DOM.nameInput.setAttribute('aria-describedby', 'lootError');
    } else if (isNaN(Value) || Value < 0) {
        error = 'Loot value must be greater than or equal to 0.'

        DOM.valueInput.setAttribute('aria-invalid', 'true');
        DOM.valueInput.setAttribute('aria-describedby', 'lootError');
    } else if (isNaN(Quantity) || Quantity < 1) {
        error = 'Loot quantity must be at least 1.';

        DOM.quantityInput.setAttribute('aria-invalid', 'true');
        DOM.quantityInput.setAttribute('aria-describedby', 'lootError');
    }

    if (error !== '') {
        DOM.lootError.textContent = error;
    } else {
        // Push a new loot object into the memory
        loot.push({
            lootName: Name, 
            lootValue: Value, 
            lootQuantity: Quantity,
            lootRarity: Rarity,
            isNew: true // Flag for animation
        });

        // Save entire object into the localStorage
        saveState();

        // Reset form fields
        DOM.nameInput.value = '';
        DOM.nameInput.removeAttribute('aria-invalid');
        DOM.nameInput.removeAttribute('aria-describedby');
        DOM.valueInput.value = '';
        DOM.valueInput.removeAttribute('aria-invalid');
        DOM.valueInput.removeAttribute('aria-describedby');
        DOM.quantityInput.value = 1;
        DOM.quantityInput.removeAttribute('aria-invalid');
        DOM.quantityInput.removeAttribute('aria-describedby');
        DOM.raritySelect.value = 'common';

        DOM.lootError.textContent = '';

        // Automatically re-render the list, update totals, and recalculate split when loot changes
        updateUI();

        // After first render, remove isNew flag so future updates don't animate
        loot.forEach(item => delete item.isNew);
    }
}

/*-------------------------- 
  Initialize page behavior
  --------------------------*/
document.addEventListener('DOMContentLoaded', () => {
    // Restore state from localStorage
    const state = restoreState();

    loot = state.loot;
    partySize = state.partySize;

    updateUI();

    DOM.partySize.addEventListener('input', function (e) {
        let error = '';

        partySize = Number(e.target.value);

        if (isNaN(partySize) || partySize < 1) {
            error = 'Party size must be at least 1.';
        } else {
            saveState();
        }
        
        DOM.partyError.textContent = error;

        updateUI();
    });

    // Add Loot button: prevent page reload and call addLoot()
    document.getElementById('lootForm').addEventListener('submit', function(e) {
        e.preventDefault();
        addLoot();
    });

    // To be deprecated: UI is automatically updated to state change
    // Split Loot button
    document.getElementById('splitBtn').addEventListener('click', updateUI);

    document.getElementById('resetBtn').addEventListener('click', resetState);
    document.getElementById('syncBtn').addEventListener('click', syncToServer);
    document.getElementById('loadBtn').addEventListener('click', loadFromServer);
});