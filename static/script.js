// Global variables
let expenseChart = null;
let incomeChart = null;

// DOM Content Loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    loadInitialData();
});

function initializeApp() {
    // Set default dates
    const today = new Date().toISOString().split('T')[0];
    const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    
    // Set date inputs
    const dateInputs = ['startDate', 'endDate', 'filterStartDate', 'filterEndDate'];
    dateInputs.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            if (id === 'startDate' || id === 'filterStartDate') {
                element.value = firstDayOfMonth;
            } else if (id === 'endDate' || id === 'filterEndDate') {
                element.value = today;
            }
        }
    });
    
    // Update active nav link
    updateActiveNavLink();
}

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const page = this.getAttribute('data-page');
            navigateToPage(page);
        });
    });
    
    // Forms
    const transactionForm = document.getElementById('transactionForm');
    if (transactionForm) {
        transactionForm.addEventListener('submit', handleTransactionSubmit);
    }
    
    // Buttons
    const updateStatsBtn = document.getElementById('updateStats');
    if (updateStatsBtn) {
        updateStatsBtn.addEventListener('click', loadStats);
    }
    
    const exportDataBtn = document.getElementById('exportData');
    if (exportDataBtn) {
        exportDataBtn.addEventListener('click', exportData);
    }
    
    const refreshTodayBtn = document.getElementById('refreshToday');
    if (refreshTodayBtn) {
        refreshTodayBtn.addEventListener('click', loadTodayTransactions);
    }
    
    const applyFiltersBtn = document.getElementById('applyFilters');
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', loadAllTransactions);
    }
    
    const clearFiltersBtn = document.getElementById('clearFilters');
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', clearFilters);
    }
    
    // Mobile menu toggle
    const navToggle = document.querySelector('.nav-toggle');
    if (navToggle) {
        navToggle.addEventListener('click', toggleMobileMenu);
    }
}

function updateActiveNavLink() {
    const currentPath = window.location.pathname;
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (currentPath === '/' && link.getAttribute('data-page') === 'entry') {
            link.classList.add('active');
        } else if (currentPath === '/stats' && link.getAttribute('data-page') === 'stats') {
            link.classList.add('active');
        } else if (currentPath === '/history' && link.getAttribute('data-page') === 'history') {
            link.classList.add('active');
        }
    });
}

function navigateToPage(page) {
    let url = '/';
    if (page === 'stats') url = '/stats';
    if (page === 'history') url = '/history';
    
    window.location.href = url;
}

function toggleMobileMenu() {
    const navMenu = document.querySelector('.nav-menu');
    navMenu.style.display = navMenu.style.display === 'flex' ? 'none' : 'flex';
}

// Toast notifications
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Format INR currency
function formatINR(amount) {
    return '₹' + parseFloat(amount).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// API Functions
async function apiCall(endpoint, options = {}) {
    try {
        const response = await fetch(endpoint, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('API call failed:', error);
        showToast('Error: ' + error.message, 'error');
        throw error;
    }
}

// Transaction Functions
async function handleTransactionSubmit(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    const data = {
        date: formData.get('date'),
        amount: parseFloat(formData.get('amount')),
        category: formData.get('category'),
        description: formData.get('description'),
        type: formData.get('type')
    };
    
    try {
        const button = form.querySelector('button[type="submit"]');
        const originalText = button.innerHTML;
        button.innerHTML = '<div class="loading"></div> Saving...';
        button.disabled = true;
        
        await apiCall('/api/transactions', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        showToast('Transaction added successfully!');
        form.reset();
        document.getElementById('date').value = new Date().toISOString().split('T')[0];
        document.getElementById('expense').checked = true;
        
        // Reload today's transactions
        if (document.getElementById('todayTransactions')) {
            loadTodayTransactions();
        }
        
    } catch (error) {
        // Error handled in apiCall
    } finally {
        const button = form.querySelector('button[type="submit"]');
        button.innerHTML = '<i class="fas fa-save"></i> Save Transaction';
        button.disabled = false;
    }
}

async function loadTodayTransactions() {
    const container = document.getElementById('todayTransactions');
    if (!container) return;
    
    try {
        const today = new Date().toISOString().split('T')[0];
        const transactions = await apiCall(`/api/transactions?date=${today}`);
        displayTransactions(transactions, container, true);
    } catch (error) {
        container.innerHTML = '<div class="empty-state">Error loading transactions</div>';
    }
}

async function loadAllTransactions() {
    const container = document.getElementById('allTransactions');
    const countElement = document.getElementById('totalCount');
    if (!container) return;
    
    try {
        const filters = getFilters();
        const queryParams = new URLSearchParams();
        
        if (filters.date) queryParams.append('date', filters.date);
        if (filters.type) queryParams.append('type', filters.type);
        if (filters.startDate) queryParams.append('start_date', filters.startDate);
        if (filters.endDate) queryParams.append('end_date', filters.endDate);
        
        const transactions = await apiCall(`/api/transactions?${queryParams}`);
        displayTransactions(transactions, container, false);
        
        if (countElement) {
            countElement.textContent = transactions.length;
        }
    } catch (error) {
        container.innerHTML = '<div class="empty-state">Error loading transactions</div>';
    }
}

function getFilters() {
    return {
        date: document.getElementById('filterDate')?.value || '',
        type: document.getElementById('filterType')?.value || '',
        startDate: document.getElementById('filterStartDate')?.value || '',
        endDate: document.getElementById('filterEndDate')?.value || ''
    };
}

function clearFilters() {
    const filters = ['filterDate', 'filterType', 'filterStartDate', 'filterEndDate'];
    filters.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            if (element.tagName === 'SELECT') {
                element.value = '';
            } else {
                element.value = '';
            }
        }
    });
    loadAllTransactions();
}

function displayTransactions(transactions, container, showDelete = true) {
    if (!transactions || transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-receipt"></i>
                <h3>No transactions found</h3>
                <p>Add your first transaction to get started!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = transactions.map(transaction => `
        <div class="transaction-item ${transaction.type}" data-id="${transaction.id}">
            <div class="transaction-info">
                <div class="transaction-category">
                    ${getCategoryIcon(transaction.category)} ${transaction.category}
                </div>
                <div class="transaction-description">
                    ${transaction.description || 'No description'}
                </div>
                <div class="transaction-date">
                    ${formatDate(transaction.date)}
                </div>
            </div>
            <div class="transaction-amount">
                ${transaction.type === 'income' ? '+' : '-'}${formatINR(transaction.amount)}
            </div>
            ${showDelete ? `
            <div class="transaction-actions">
                <button class="btn-icon delete-transaction" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            ` : ''}
        </div>
    `).join('');
    
    // Add delete event listeners
    if (showDelete) {
        container.querySelectorAll('.delete-transaction').forEach(button => {
            button.addEventListener('click', async function() {
                const transactionItem = this.closest('.transaction-item');
                const transactionId = transactionItem.dataset.id;
                
                if (confirm('Are you sure you want to delete this transaction?')) {
                    try {
                        await apiCall(`/api/transactions/${transactionId}`, {
                            method: 'DELETE'
                        });
                        
                        showToast('Transaction deleted successfully!');
                        transactionItem.style.animation = 'slideIn 0.3s ease-out reverse';
                        setTimeout(() => {
                            transactionItem.remove();
                            if (container.children.length === 0) {
                                displayTransactions([], container, showDelete);
                            }
                        }, 300);
                    } catch (error) {
                        // Error handled in apiCall
                    }
                }
            });
        });
    }
}

// Stats Functions
async function loadStats() {
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    
    if (!startDate || !endDate) {
        showToast('Please select both start and end dates', 'warning');
        return;
    }
    
    try {
        const stats = await apiCall(`/api/stats?start_date=${startDate}&end_date=${endDate}`);
        updateStatsDisplay(stats);
        createCharts(stats);
    } catch (error) {
        // Error handled in apiCall
    }
}

function updateStatsDisplay(stats) {
    // Update summary cards
    const totalIncomeElement = document.getElementById('totalIncome');
    const totalExpensesElement = document.getElementById('totalExpenses');
    const netBalanceElement = document.getElementById('netBalance');
    
    if (totalIncomeElement) totalIncomeElement.textContent = formatINR(stats.total_income);
    if (totalExpensesElement) totalExpensesElement.textContent = formatINR(stats.total_expenses);
    if (netBalanceElement) {
        netBalanceElement.textContent = formatINR(stats.balance);
        netBalanceElement.style.color = stats.balance >= 0 ? 'var(--success)' : 'var(--danger)';
    }
    
    // Update category breakdown
    updateCategoryBreakdown(stats);
}

function updateCategoryBreakdown(stats) {
    const container = document.getElementById('categoryBreakdown');
    if (!container) return;
    
    const allCategories = { ...stats.expenses_by_category, ...stats.income_by_category };
    
    if (Object.keys(allCategories).length === 0) {
        container.innerHTML = '<div class="empty-state">No category data available</div>';
        return;
    }
    
    const categories = Object.entries(allCategories)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10); // Show top 10 categories
    
    container.innerHTML = categories.map(([category, amount]) => `
        <div class="category-item">
            <div class="category-name">
                ${getCategoryIcon(category)} ${category}
            </div>
            <div class="category-amount">
                ${formatINR(amount)}
            </div>
        </div>
    `).join('');
}

function createCharts(stats) {
    createExpenseChart(stats.expenses_by_category);
    createIncomeChart(stats.income_by_category);
}

function createExpenseChart(expensesByCategory) {
    const ctx = document.getElementById('expensePieChart');
    if (!ctx) return;
    
    // Destroy existing chart
    if (expenseChart) {
        expenseChart.destroy();
    }
    
    const categories = Object.keys(expensesByCategory);
    const amounts = Object.values(expensesByCategory);
    
    if (categories.length === 0) {
        ctx.parentElement.innerHTML = '<div class="empty-state">No expense data available</div>';
        return;
    }
    
    // Get category colors
    const backgroundColors = categories.map(category => getCategoryColor(category));
    
    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: amounts,
                backgroundColor: backgroundColors,
                borderColor: '#ffffff',
                borderWidth: 2,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const value = context.parsed;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${context.label}: ${formatINR(value)} (${percentage}%)`;
                        }
                    }
                }
            },
            animation: {
                animateScale: true,
                animateRotate: true
            }
        }
    });
}

function createIncomeChart(incomeByCategory) {
    const ctx = document.getElementById('incomeBarChart');
    if (!ctx) return;
    
    // Destroy existing chart
    if (incomeChart) {
        incomeChart.destroy();
    }
    
    const categories = Object.keys(incomeByCategory);
    const amounts = Object.values(incomeByCategory);
    
    if (categories.length === 0) {
        ctx.parentElement.innerHTML = '<div class="empty-state">No income data available</div>';
        return;
    }
    
    // Get category colors
    const backgroundColors = categories.map(category => getCategoryColor(category));
    
    incomeChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categories,
            datasets: [{
                label: 'Income',
                data: amounts,
                backgroundColor: backgroundColors,
                borderColor: backgroundColors.map(color => color.replace('0.8', '1')),
                borderWidth: 1,
                borderRadius: 8,
                borderSkipped: false,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${formatINR(context.parsed.y)}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatINR(value);
                        }
                    }
                }
            },
            animation: {
                duration: 1000,
                easing: 'easeInOutQuart'
            }
        }
    });
}

// Export Functions
async function exportData() {
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    
    if (!startDate || !endDate) {
        showToast('Please select both start and end dates', 'warning');
        return;
    }
    
    const format = confirm('Export as JSON? Click OK for JSON, Cancel for CSV.') ? 'json' : 'csv';
    
    const url = `/api/export?start_date=${startDate}&end_date=${endDate}&format=${format}`;
    window.open(url, '_blank');
}

// Utility Functions
function getCategoryIcon(categoryName) {
    // This would ideally come from the database
    const iconMap = {
        'Food': '🍕',
        'Transport': '🚗',
        'Entertainment': '🎬',
        'Shopping': '🛍️',
        'Bills': '📄',
        'Healthcare': '🏥',
        'Education': '📚',
        'Travel': '✈️',
        'Gifts': '🎁',
        'Salary': '💰',
        'Freelance': '💼',
        'Investments': '📈',
        'Other': '📦'
    };
    
    return iconMap[categoryName] || '📦';
}

function getCategoryColor(categoryName) {
    // This would ideally come from the database
    const colorMap = {
        'Food': '#FF6B6B',
        'Transport': '#4ECDC4',
        'Entertainment': '#45B7D1',
        'Shopping': '#96CEB4',
        'Bills': '#FFEAA7',
        'Healthcare': '#DDA0DD',
        'Education': '#98D8C8',
        'Travel': '#F7DC6F',
        'Gifts': '#BB8FCE',
        'Salary': '#48BB78',
        'Freelance': '#4299E1',
        'Investments': '#9F7AEA',
        'Other': '#85C1E9'
    };
    
    return colorMap[categoryName] || '#85C1E9';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function loadInitialData() {
    // Load data based on current page
    if (window.location.pathname === '/') {
        loadTodayTransactions();
    } else if (window.location.pathname === '/stats') {
        loadStats();
    } else if (window.location.pathname === '/history') {
        loadAllTransactions();
    }
}

// Handle page visibility changes
document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
        loadInitialData();
    }
});

// Service Worker for PWA (optional)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js')
            .then(function(registration) {
                console.log('SW registered: ', registration);
            })
            .catch(function(registrationError) {
                console.log('SW registration failed: ', registrationError);
            });
    });
}