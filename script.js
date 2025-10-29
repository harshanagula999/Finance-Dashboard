// Simple Personal Finance Dashboard JS
// Uses localStorage for persistence and Chart.js for visualization

// Utilities
const $ = (sel) => document.querySelector(sel);
const qs = (sel) => document.querySelectorAll(sel);

const STORAGE_KEY = 'pf_transactions_v1';

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

// State
let transactions = [];

// DOM Elements
const form = document.getElementById('transaction-form');
const typeEl = document.getElementById('type');
const amountEl = document.getElementById('amount');
const categoryEl = document.getElementById('category');
const dateEl = document.getElementById('date');
const noteEl = document.getElementById('note');
const txList = document.getElementById('transactions-list');
const totalBalanceEl = document.getElementById('total-balance');
const incomeEl = document.getElementById('monthly-income');
const expenseEl = document.getElementById('monthly-expenses');
const investEl = document.getElementById('investments');

// Charts
let pieChart, lineChart, barChart;

// Init
function init(){
  load();
  if(!transactions.length){
    // seed sample data for demo (safe to remove)
    const today = new Date().toISOString().slice(0,10);
    transactions = [
      {id: uid(), type:'income', amount:50000, category:'Salary', date: today, note:'Monthly salary'},
      {id: uid(), type:'expense', amount:4500, category:'Food', date: today, note:'Dining'},
      {id: uid(), type:'expense', amount:1200, category:'Transport', date: today, note:'Taxi'},
      {id: uid(), type:'expense', amount:3000, category:'Groceries', date: today, note:'Market'},
      {id: uid(), type:'expense', amount:2500, category:'Bills', date: today, note:'Electricity'}
    ];
    save();
  }
  render();
  setupForm();
  initCharts();
  updateCharts();
}

// Storage
function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    transactions = raw ? JSON.parse(raw) : [];
  }catch(e){ transactions = []; }
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }

// Form handling
function setupForm(){
  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const type = typeEl.value;
    const amount = parseFloat(amountEl.value);
    const category = categoryEl.value;
    const date = dateEl.value;
    const note = noteEl.value.trim();
    if(!date){ alert('Please select a date.'); return; }
    if(!amount || amount <= 0){ alert('Please enter a valid amount.'); return; }
    const tx = { id: uid(), type, amount, category, date, note };
    transactions.unshift(tx);
    save();
    render();
    updateCharts();
    form.reset();
  });

  document.getElementById('clear-all').addEventListener('click', ()=>{
    if(confirm('Clear all transactions? This cannot be undone.')){
      transactions = [];
      save();
      render();
      updateCharts();
    }
  });
}

// Render UI
function render(){
  renderSummary();
  renderTransactions();
}

function renderSummary(){
  const total = transactions.reduce((s,t)=> t.type==='income' ? s + t.amount : s - t.amount , 0);
  const monthly = getMonthlySum();
  const monthlyIncome = monthly.income;
  const monthlyExpense = monthly.expense;
  const investments = transactions.filter(t=>t.category==='Investment' || t.category==='investment').reduce((s,t)=> s + t.amount, 0);

  animateCount(totalBalanceEl, total);
  animateCount(incomeEl, monthlyIncome);
  animateCount(expenseEl, monthlyExpense);
  animateCount(investEl, investments);
}

function getMonthlySum(){
  const now = new Date();
  const curMonth = now.getMonth();
  const curYear = now.getFullYear();
  let income=0, expense=0;
  transactions.forEach(t=>{
    const d = new Date(t.date);
    if(d.getMonth()===curMonth && d.getFullYear()===curYear){
      if(t.type==='income') income += t.amount;
      else expense += t.amount;
    }
  });
  return { income, expense };
}

function animateCount(el, target){
  const start = parseFloat(el.dataset.value || 0);
  const end = Math.round(target);
  el.dataset.value = end;
  let startTime = null;
  const duration = 500;
  function step(timestamp){
    if(!startTime) startTime = timestamp;
    const progress = Math.min((timestamp - startTime)/duration,1);
    const current = Math.round(start + (end - start)*progress);
    el.textContent = formatCurrency(current);
    if(progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function formatCurrency(num){
  const n = Number(num || 0);
  return '₹' + n.toLocaleString('en-IN');
}

function renderTransactions(){
  txList.innerHTML = '';
  if(!transactions.length){
    txList.innerHTML = '<div class="small">No transactions yet. Add your first one.</div>';
    return;
  }
  transactions.forEach(tx=>{
    const el = document.createElement('div');
    el.className = 'tx-item';
    el.innerHTML = `
      <div class="tx-left">
        <div class="tx-cat">${escapeHtml(tx.category.charAt(0) || 'X')}</div>
        <div class="tx-meta"><div class="small">${tx.category} • ${tx.date}</div><div class="tx-note">${escapeHtml(tx.note||'')}</div></div>
      </div>
      <div class="tx-right">
        <div class="tx-amount">${tx.type==='income' ? '+' : '-'} ${formatCurrency(tx.amount)}</div>
        <div style="margin-top:6px;text-align:right"><button class="btn" data-id="${tx.id}" onclick="removeTx('${tx.id}')">Delete</button></div>
      </div>
    `;
    txList.appendChild(el);
  });
}

// Sanitize text for basic safety
function escapeHtml(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

// Remove tx
window.removeTx = function(id){
  if(!confirm('Delete transaction?')) return;
  transactions = transactions.filter(t=>t.id !== id);
  save();
  render();
  updateCharts();
}

// Charts
function initCharts(){
  const pieCtx = document.getElementById('pieChart').getContext('2d');
  const lineCtx = document.getElementById('lineChart').getContext('2d');
  const barCtx = document.getElementById('barChart').getContext('2d');

  pieChart = new Chart(pieCtx, {
    type: 'pie',
    data: { labels:[], datasets:[{ data:[], backgroundColor:[] }] },
    options: { responsive:true, plugins:{legend:{position:'bottom'}} }
  });

  lineChart = new Chart(lineCtx, {
    type: 'line',
    data: { labels:[], datasets:[{ label:'Spending', data:[], tension:0.3, fill:false }] },
    options:{ responsive:true, plugins:{legend:{display:false}} }
  });

  barChart = new Chart(barCtx, {
    type: 'bar',
    data: { labels:[], datasets:[{ label:'Income', data:[] }, { label:'Expenses', data:[] }] },
    options:{ responsive:true, scales:{ y:{ beginAtZero:true } } }
  });
}

function updateCharts(){
  updatePie();
  updateLine();
  updateBar();
}

function updatePie(){
  const expenseTx = transactions.filter(t=> t.type==='expense');
  const grouped = {};
  expenseTx.forEach(t=>{ grouped[t.category] = (grouped[t.category]||0) + t.amount; });
  const labels = Object.keys(grouped);
  const data = labels.map(l=> grouped[l]);
  const colors = labels.map((_,i)=> pieColor(i));
  pieChart.data.labels = labels;
  pieChart.data.datasets[0].data = data;
  pieChart.data.datasets[0].backgroundColor = colors;
  pieChart.update();
}

function pieColor(i){
  const base = [
    '#0f62fe','#198754','#00b3b8','#ffb020','#6f42c1','#ef4444','#0d6efd'
  ];
  return base[i % base.length];
}

function updateLine(){
  // monthly spend per last 6 months
  const now = new Date();
  const months = [];
  for(let i=5;i>=0;i--){
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    months.push(d.toLocaleString('en-US',{ month:'short', year:'numeric' }));
  }
  const spending = months.map(m => 0);
  transactions.forEach(t=>{
    if(t.type==='expense'){
      const d = new Date(t.date);
      const label = d.toLocaleString('en-US',{ month:'short', year:'numeric' });
      const idx = months.indexOf(label);
      if(idx>=0) spending[idx] += t.amount;
    }
  });
  lineChart.data.labels = months;
  lineChart.data.datasets[0].data = spending;
  lineChart.update();
}

function updateBar(){
  // income vs expense per month for last 6 months
  const now = new Date();
  const months = [];
  for(let i=5;i>=0;i--){
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    months.push(d.toLocaleString('en-US',{ month:'short', year:'numeric' }));
  }
  const incomeData = months.map(()=>0);
  const expenseData = months.map(()=>0);
  transactions.forEach(t=>{
    const d = new Date(t.date);
    const label = d.toLocaleString('en-US',{ month:'short', year:'numeric' });
    const idx = months.indexOf(label);
    if(idx>=0){
      if(t.type==='income') incomeData[idx] += t.amount;
      else expenseData[idx] += t.amount;
    }
  });
  barChart.data.labels = months;
  barChart.data.datasets[0].data = incomeData;
  barChart.data.datasets[0].backgroundColor = '#0f62fe88';
  barChart.data.datasets[1].data = expenseData;
  barChart.data.datasets[1].backgroundColor = '#ef444488';
  barChart.update();
}

// Initialize app
init();
