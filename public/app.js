// CardSnap - Business Card Scanner PWA
// State
let cards = [];
let editingIndex = null;
let deferredPrompt = null;

// DOM Elements
const fileInput = document.getElementById('fileInput');
const cameraBtn = document.getElementById('cameraBtn');
const uploadBtn = document.getElementById('uploadBtn');
const captureArea = document.getElementById('captureArea');
const cardsList = document.getElementById('cardsList');
const cardsContainer = document.getElementById('cardsContainer');
const cardCount = document.getElementById('cardCount');
const selectedCount = document.getElementById('selectedCount');
const processingOverlay = document.getElementById('processingOverlay');
const editModal = document.getElementById('editModal');
const actionBar = document.getElementById('actionBar');
const installPrompt = document.getElementById('installPrompt');

// Initialize
document.addEventListener('DOMContentLoaded', init);

function init() {
    // Load saved cards from localStorage
    loadCards();
    
    // Event Listeners
    cameraBtn.addEventListener('click', () => {
        fileInput.setAttribute('capture', 'environment');
        fileInput.click();
    });
    
    uploadBtn.addEventListener('click', () => {
        fileInput.removeAttribute('capture');
        fileInput.click();
    });
    
    fileInput.addEventListener('change', handleFileSelect);
    
    // Drag and drop
    captureArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        captureArea.classList.add('dragover');
    });
    
    captureArea.addEventListener('dragleave', () => {
        captureArea.classList.remove('dragover');
    });
    
    captureArea.addEventListener('drop', handleDrop);
    
    // Modal
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('saveCardBtn').addEventListener('click', saveCard);
    document.getElementById('deleteCardBtn').addEventListener('click', deleteCard);
    document.getElementById('clearAllBtn').addEventListener('click', clearAllCards);
    
    // Export buttons
    document.getElementById('exportCSV').addEventListener('click', exportCSV);
    document.getElementById('exportExcel').addEventListener('click', exportExcel);
    document.getElementById('exportVCard').addEventListener('click', exportVCard);
    
    // Install prompt
    document.getElementById('installDismiss').addEventListener('click', () => {
        installPrompt.classList.remove('active');
    });
    
    document.getElementById('installAccept').addEventListener('click', installApp);
    
    // PWA Install
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        setTimeout(() => {
            installPrompt.classList.add('active');
        }, 3000);
    });
    
    // Register service worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('SW registered'))
            .catch(err => console.log('SW registration failed:', err));
    }
}

// File Handling
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) processImage(file);
    fileInput.value = '';
}

function handleDrop(e) {
    e.preventDefault();
    captureArea.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        processImage(file);
    }
}

async function processImage(file) {
    showProcessing(true);
    
    try {
        // Convert to base64
        const base64 = await fileToBase64(file);
        
        // Create thumbnail
        const thumbnail = await createThumbnail(file);
        
        // Send to API for OCR
        const response = await fetch('/api/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: base64 })
        });
        
        if (!response.ok) throw new Error('Scan failed');
        
        const data = await response.json();
        
        // Add card
        const card = {
            id: Date.now(),
            thumbnail,
            fullImage: base64,
            ...data
        };
        
        cards.push(card);
        saveCards();
        renderCards();
        showToast('Card scanned successfully!');
        
    } catch (error) {
        console.error('Error processing image:', error);
        showToast('Failed to scan card. Try again.');
    } finally {
        showProcessing(false);
    }
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function createThumbnail(file, maxWidth = 300) {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = () => {
            const ratio = maxWidth / img.width;
            canvas.width = maxWidth;
            canvas.height = img.height * ratio;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        
        img.src = URL.createObjectURL(file);
    });
}

// Card Management
function loadCards() {
    const saved = localStorage.getItem('cardsnap_cards');
    if (saved) {
        cards = JSON.parse(saved);
        renderCards();
    }
}

function saveCards() {
    localStorage.setItem('cardsnap_cards', JSON.stringify(cards));
}

function renderCards() {
    cardsContainer.innerHTML = '';
    
    if (cards.length === 0) {
        cardsList.classList.remove('has-cards');
        actionBar.classList.remove('active');
        return;
    }
    
    cardsList.classList.add('has-cards');
    actionBar.classList.add('active');
    cardCount.textContent = cards.length;
    selectedCount.textContent = cards.length;
    
    cards.forEach((card, index) => {
        const el = document.createElement('div');
        el.className = 'card-item fade-in';
        el.innerHTML = `
            <img class="card-thumb" src="${card.thumbnail}" alt="Card">
            <div class="card-info">
                <div class="card-name">${card.name || 'Unknown'}</div>
                <div class="card-company">${card.company || ''}</div>
                <div class="card-email">${card.email || card.phone || ''}</div>
            </div>
        `;
        el.addEventListener('click', () => openEditModal(index));
        cardsContainer.appendChild(el);
    });
}

function clearAllCards() {
    if (confirm('Delete all scanned cards?')) {
        cards = [];
        saveCards();
        renderCards();
        showToast('All cards cleared');
    }
}

// Edit Modal
function openEditModal(index) {
    editingIndex = index;
    const card = cards[index];
    
    document.getElementById('editPreviewImg').src = card.thumbnail;
    document.getElementById('editName').value = card.name || '';
    document.getElementById('editCompany').value = card.company || '';
    document.getElementById('editTitle').value = card.title || '';
    document.getElementById('editPhone').value = card.phone || '';
    document.getElementById('editMobile').value = card.mobile || '';
    document.getElementById('editEmail').value = card.email || '';
    document.getElementById('editWebsite').value = card.website || '';
    document.getElementById('editAddress').value = card.address || '';
    document.getElementById('editNotes').value = card.notes || '';
    
    editModal.classList.add('active');
}

function closeModal() {
    editModal.classList.remove('active');
    editingIndex = null;
}

function saveCard() {
    if (editingIndex === null) return;
    
    cards[editingIndex] = {
        ...cards[editingIndex],
        name: document.getElementById('editName').value,
        company: document.getElementById('editCompany').value,
        title: document.getElementById('editTitle').value,
        phone: document.getElementById('editPhone').value,
        mobile: document.getElementById('editMobile').value,
        email: document.getElementById('editEmail').value,
        website: document.getElementById('editWebsite').value,
        address: document.getElementById('editAddress').value,
        notes: document.getElementById('editNotes').value
    };
    
    saveCards();
    renderCards();
    closeModal();
    showToast('Card updated');
}

function deleteCard() {
    if (editingIndex === null) return;
    
    if (confirm('Delete this card?')) {
        cards.splice(editingIndex, 1);
        saveCards();
        renderCards();
        closeModal();
        showToast('Card deleted');
    }
}

// Export Functions
function exportCSV() {
    if (cards.length === 0) {
        showToast('No cards to export');
        return;
    }
    
    const headers = ['Name', 'Company', 'Title', 'Phone', 'Mobile', 'Email', 'Website', 'Address', 'Notes'];
    const rows = cards.map(card => [
        card.name || '',
        card.company || '',
        card.title || '',
        card.phone || '',
        card.mobile || '',
        card.email || '',
        card.website || '',
        card.address || '',
        card.notes || ''
    ].map(field => `"${field.replace(/"/g, '""')}"`).join(','));
    
    const csv = [headers.join(','), ...rows].join('\n');
    downloadFile(csv, 'business_cards.csv', 'text/csv');
    showToast('CSV exported!');
}

async function exportExcel() {
    if (cards.length === 0) {
        showToast('No cards to export');
        return;
    }
    
    showProcessing(true);
    
    try {
        const response = await fetch('/api/export-excel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cards })
        });
        
        if (!response.ok) throw new Error('Export failed');
        
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'business_cards.xlsx';
        a.click();
        URL.revokeObjectURL(url);
        
        showToast('Excel exported with thumbnails!');
    } catch (error) {
        console.error('Export error:', error);
        showToast('Export failed. Try again.');
    } finally {
        showProcessing(false);
    }
}

function exportVCard() {
    if (cards.length === 0) {
        showToast('No cards to export');
        return;
    }
    
    const vcards = cards.map(card => {
        const lines = [
            'BEGIN:VCARD',
            'VERSION:3.0',
            `FN:${card.name || 'Unknown'}`,
            `N:${(card.name || '').split(' ').reverse().join(';')};;;`
        ];
        
        if (card.company) lines.push(`ORG:${card.company}`);
        if (card.title) lines.push(`TITLE:${card.title}`);
        if (card.phone) lines.push(`TEL;TYPE=WORK:${card.phone}`);
        if (card.mobile) lines.push(`TEL;TYPE=CELL:${card.mobile}`);
        if (card.email) lines.push(`EMAIL:${card.email}`);
        if (card.website) lines.push(`URL:${card.website}`);
        if (card.address) lines.push(`ADR;TYPE=WORK:;;${card.address.replace(/\n/g, ', ')};;;;`);
        if (card.notes) lines.push(`NOTE:${card.notes}`);
        
        lines.push('END:VCARD');
        return lines.join('\r\n');
    });
    
    const vcf = vcards.join('\r\n');
    downloadFile(vcf, 'contacts.vcf', 'text/vcard');
    showToast('vCard exported! Open file to add to contacts.');
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// UI Helpers
function showProcessing(show) {
    processingOverlay.classList.toggle('active', show);
}

function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => toast.remove(), 3000);
}

// PWA Install
function installApp() {
    if (!deferredPrompt) return;
    
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(choice => {
        if (choice.outcome === 'accepted') {
            showToast('Thanks for installing!');
        }
        deferredPrompt = null;
        installPrompt.classList.remove('active');
    });
}
